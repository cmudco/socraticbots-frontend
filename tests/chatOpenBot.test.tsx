// @vitest-environment jsdom
import { MemoryRouter, Route, Routes } from 'react-router-dom';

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

const openChat = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={['/chat/7']}>
        <Routes>
          <Route path="/chat/:botId" element={<Chat />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );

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
