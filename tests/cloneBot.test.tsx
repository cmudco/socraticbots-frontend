// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { AxiosError, type AxiosResponse } from 'axios';
import { expect, it, vi } from 'vitest';

import { useCloneBot } from '@/hooks/queries/useBots';

import { useToastStore } from '@/stores/ui/toastStore';

const { axiosRequest } = vi.hoisted(() => ({ axiosRequest: vi.fn() }));
vi.mock('axios', async importOriginal => {
  const actual = await importOriginal<typeof import('axios')>();
  return { ...actual, default: Object.assign(axiosRequest, actual.default) };
});

it('says why a bot could not be cloned', async () => {
  axiosRequest.mockRejectedValue(
    new AxiosError('Refused', undefined, undefined, undefined, {
      status: 400,
      data: { title: ['You already have a bot with this title.'] },
    } as unknown as AxiosResponse)
  );
  const { result } = renderHook(() => useCloneBot(), {
    wrapper: ({ children }) => (
      <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
    ),
  });

  act(() => result.current.mutate({ botGroupId: 1, botId: 7 }));

  await waitFor(() =>
    expect(useToastStore.getState().toasts.map(({ message }) => message)).toEqual([
      'Title: You already have a bot with this title.',
    ])
  );
});
