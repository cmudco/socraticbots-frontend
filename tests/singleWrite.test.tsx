// @vitest-environment jsdom
import { MemoryRouter } from 'react-router-dom';

import { METHOD } from '@/constants/requests';
import { ReactQueryProvider } from '@/providers/ReactQueryProvider';
import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { useCloneBot, useCreateBot } from '@/hooks/queries/useBots';

import { useToastStore } from '@/stores/ui/toastStore';

import BotList from '@/components/bots/BotList';

const { baseRequest } = vi.hoisted(() => ({ baseRequest: vi.fn() }));
vi.mock('@/utils/baseRequest', async importOriginal => ({
  ...(await importOriginal<typeof import('@/utils/baseRequest')>()),
  baseRequest,
}));

const newBot = {
  botGroupId: 1,
  botData: { title: 'Cell tutor', subject: 'Biology', topic: 'Cells' },
  promptData: { greeting: 'Hello' },
};
const writes = () => baseRequest.mock.calls.filter(([{ method }]) => method === METHOD.POST);

beforeEach(() => {
  baseRequest.mockReset();
});

afterEach(cleanup);

it('sends a create once when its answer is lost', async () => {
  baseRequest.mockRejectedValue(new Error('Network error.'));
  const { result } = renderHook(() => useCreateBot(), { wrapper: ReactQueryProvider });

  await act(() => expect(result.current.mutateAsync(newBot)).rejects.toThrow('Network error.'));

  expect(writes()).toHaveLength(1);
});

it('reports a created bot as created when nothing else can be loaded', async () => {
  baseRequest.mockImplementation(async ({ method }) => {
    if (method === METHOD.POST) return { id: 7 };
    throw new Error('Network error.');
  });
  const { result } = renderHook(() => useCreateBot(), { wrapper: ReactQueryProvider });

  await act(() => expect(result.current.mutateAsync(newBot)).resolves.toEqual({ id: 7 }));
});

it('clones once when the button is clicked again before the clone is ready', async () => {
  const bots = [{ id: 7, title: 'Cell tutor', createdById: 1 }];
  baseRequest.mockImplementation(({ url, method }) => {
    if (method === METHOD.POST) return new Promise(() => {});
    return Promise.resolve(url === 'users/user-info/' ? { id: 1, isCreator: true } : bots);
  });
  render(
    <MemoryRouter>
      <BotList botGroupId={1} initialBots={[]} />
    </MemoryRouter>,
    { wrapper: ReactQueryProvider }
  );

  fireEvent.click(await screen.findByRole('button', { name: 'Clone' }));
  await act(() => new Promise(resolve => setTimeout(resolve, 10)));
  fireEvent.click(screen.getByRole('button', { name: 'Clone' }));
  await act(async () => {});

  expect(writes()).toHaveLength(1);
});

it('says why a bot could not be cloned', async () => {
  baseRequest.mockRejectedValue(new Error('Only the group owner can clone bots.'));
  const { result } = renderHook(() => useCloneBot(), { wrapper: ReactQueryProvider });

  await act(() =>
    expect(result.current.mutateAsync({ botGroupId: 1, botId: 7 })).rejects.toThrow()
  );

  expect(useToastStore.getState().toasts.map(({ message }) => message)).toEqual([
    'Only the group owner can clone bots.',
  ]);
});
