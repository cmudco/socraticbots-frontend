// @vitest-environment jsdom
import { METHOD } from '@/constants/requests';
import { QueryClient, QueryClientProvider, focusManager } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { useToastStore } from '@/stores/ui/toastStore';

import BotFilesTab from '@/components/bots/tabs/BotFilesTab';

const { baseRequest } = vi.hoisted(() => ({ baseRequest: vi.fn() }));
vi.mock('@/utils/baseRequest', async importOriginal => ({
  ...(await importOriginal<typeof import('@/utils/baseRequest')>()),
  baseRequest,
}));

interface Upload {
  names: string[];
  succeed: () => void;
  fail: () => void;
}

let uploads: Upload[];
let queryClient: QueryClient;

const openFiles = () =>
  render(
    <QueryClientProvider client={queryClient}>
      <BotFilesTab botGroupId={1} botId={7} />
    </QueryClientProvider>
  );

const choose = (container: HTMLElement, ...names: string[]) =>
  fireEvent.change(container.querySelector('input[type=file]')!, {
    target: { files: names.map(name => new File(['text'], name)) },
  });

const uploadStarts = (count: number) => waitFor(() => expect(uploads).toHaveLength(count));
const toasts = () => useToastStore.getState().toasts.map(({ message }) => message);

beforeEach(() => {
  uploads = [];
  queryClient = new QueryClient();
  useToastStore.getState().clear();
  baseRequest.mockImplementation(({ url, method, data }) => {
    if (method !== METHOD.POST) {
      return Promise.resolve(url === 'files/bots/7/' ? { files: [], count: 0 } : { id: 1 });
    }
    return new Promise((resolve, reject) =>
      uploads.push({
        names: data.getAll('files').map((file: File) => file.name),
        succeed: () => resolve({ files: [], count: 1 }),
        fail: () => reject(new Error('The file is too large.')),
      })
    );
  });
});

afterEach(() => {
  cleanup();
  focusManager.setFocused(undefined);
});

it('uploads one file at a time, and names the one that failed', async () => {
  const { container } = openFiles();
  choose(container, 'a.pdf', 'b.pdf', 'c.pdf');

  await uploadStarts(1);
  await act(async () => uploads[0].succeed());
  await uploadStarts(2);
  await waitFor(() => expect(screen.queryByText('a.pdf')).toBeNull());
  await act(async () => uploads[1].fail());
  await uploadStarts(3);
  expect(screen.getByText('c.pdf')).toBeTruthy();
  await act(async () => uploads[2].succeed());

  await waitFor(() => expect(screen.queryByText('Uploading files...')).toBeNull());
  expect(uploads.map(({ names }) => names)).toEqual([['a.pdf'], ['b.pdf'], ['c.pdf']]);
  expect(toasts()).toEqual(['"b.pdf" could not be uploaded. The file is too large.']);
});

it('finishes the uploads after leaving the page, and still shows them on return', async () => {
  const { container, unmount } = openFiles();
  choose(container, 'a.pdf', 'b.pdf');
  await uploadStarts(1);
  unmount();

  const returned = openFiles();
  expect(screen.getByText('a.pdf')).toBeTruthy();
  expect(screen.getByText('b.pdf')).toBeTruthy();
  choose(returned.container, 'c.pdf');
  await act(async () => {});
  expect(uploads).toHaveLength(1);

  returned.unmount();
  await act(async () => uploads[0].succeed());
  await uploadStarts(2);
  await act(async () => uploads[1].fail());
  await uploadStarts(3);
  await act(async () => uploads[2].succeed());
  expect(toasts()).toEqual(['"b.pdf" could not be uploaded. The file is too large.']);
});

it('keeps uploading while another browser tab is in front', async () => {
  const { container } = openFiles();
  choose(container, 'a.pdf', 'b.pdf');
  await uploadStarts(1);

  focusManager.setFocused(false);
  await act(async () => uploads[0].succeed());

  await uploadStarts(2);
  await act(async () => uploads[1].succeed());
});

it('names the files it skips', async () => {
  const { container } = openFiles();
  choose(container, 'photo.png', 'a.pdf');

  await uploadStarts(1);
  await act(async () => uploads[0].succeed());
  expect(toasts()).toEqual([
    'Skipped: photo.png. Only PDF, DOC, DOCX, and TXT files up to 100 MB are supported.',
  ]);
});
