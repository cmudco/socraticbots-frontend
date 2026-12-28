// @vitest-environment jsdom
import { RouterProvider, createMemoryRouter } from 'react-router-dom';

import { METHOD } from '@/constants/requests';
import Chat from '@/pages/Chat';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { useConversationStore } from '@/stores/core/conversationStore';

const { baseRequest } = vi.hoisted(() => ({ baseRequest: vi.fn() }));
vi.mock('@/utils/baseRequest', async importOriginal => ({
  ...(await importOriginal<typeof import('@/utils/baseRequest')>()),
  baseRequest,
}));
vi.mock('@/components/chat/ChatHeader', () => ({ default: () => null }));
vi.mock('@/components/chat/notes/NotesSidebar', () => ({ default: () => null }));
vi.mock('@/components/chat/bot/BotMessageList', () => ({ default: () => null }));
vi.mock('@/components/chat/bot/BotChatInput', () => ({ default: () => <p>Chat is open</p> }));

let isActive: boolean;
let refusal: Error | null;
const openRequests = () =>
  baseRequest.mock.calls.filter(([{ method }]) => method === METHOD.POST).map(([{ url }]) => url);

const openChat = (path = '/chat/7') => {
  const router = createMemoryRouter(
    [
      { path: '/chat/:botId', element: <Chat /> },
      { path: '/', element: <p>Home</p> },
    ],
    { initialEntries: [path] }
  );
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  );
  return router;
};

beforeEach(() => {
  isActive = true;
  refusal = null;
  baseRequest.mockReset();
  baseRequest.mockImplementation(async ({ url, method }) => {
    if (url === 'users/user-info/') return { id: 1 };
    if (method === METHOD.GET) return [{ bots: [{ id: 7, title: 'Cell tutor', isActive }] }];
    if (refusal) throw refusal;
    return { dareConversationId: 'c1', botId: 7 };
  });
});

afterEach(() => {
  cleanup();
  useConversationStore.getState().clearActiveConversation();
});

it('opens an active bot', async () => {
  openChat();
  expect(await screen.findByText('Chat is open')).toBeTruthy();
  await waitFor(() => expect(useConversationStore.getState().activeConversation).toBeTruthy());
  expect(openRequests()).toEqual(['conversations/bots/7/conversations/']);
});

it('says a bot is inactive instead of opening it', async () => {
  isActive = false;
  openChat();
  expect(await screen.findByText(/This bot is currently inactive/)).toBeTruthy();
  expect(openRequests()).toEqual([]);
});

it('asks once for a bot the server refuses, says why, and can try again', async () => {
  refusal = new Error('You do not have access to this bot.');
  openChat();
  expect(await screen.findByText(refusal.message)).toBeTruthy();
  await act(() => new Promise(resolve => setTimeout(resolve, 50)));
  expect(openRequests()).toHaveLength(1);

  refusal = null;
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByText('Chat is open')).toBeTruthy();
  expect(openRequests()).toHaveLength(2);
});

it('says a bot is not available when it is not in the list, once the list has loaded', async () => {
  let showList: (groups: object[]) => void = () => {};
  const respond = baseRequest.getMockImplementation()!;
  baseRequest.mockImplementation(request =>
    request.url === 'bot-groups/' ? new Promise(resolve => (showList = resolve)) : respond(request)
  );
  openChat('/chat/99');
  await screen.findByText('Please Select a Bot');

  await act(async () => showList([]));

  expect(await screen.findByText('This bot is not available to you')).toBeTruthy();
  expect(openRequests()).toEqual([]);
});

it('closes the open bot when the address changes to one that is not available', async () => {
  const router = openChat();
  await screen.findByText('Chat is open');

  await act(() => router.navigate('/chat/99'));

  expect(screen.getByText('This bot is not available to you')).toBeTruthy();
  expect(screen.queryByText('Chat is open')).toBeNull();
  expect(useConversationStore.getState().currentBotId).toBeNull();
});

it('asks again after returning to a chat that failed to open meanwhile', async () => {
  let fail: () => void = () => {};
  const respond = baseRequest.getMockImplementation()!;
  baseRequest.mockImplementation(request =>
    request.method === METHOD.POST
      ? new Promise((_, reject) => (fail = () => reject(new Error('Server error.'))))
      : respond(request)
  );
  const router = openChat();
  await screen.findByText('Chat is open');
  await act(() => router.navigate('/'));
  await act(async () => fail());
  baseRequest.mockImplementation(respond);

  await act(() => router.navigate('/chat/7'));

  expect(await screen.findByText('Chat is open')).toBeTruthy();
  expect(openRequests()).toHaveLength(2);
});
