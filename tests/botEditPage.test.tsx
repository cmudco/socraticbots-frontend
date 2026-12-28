// @vitest-environment jsdom
import { RouterProvider, createMemoryRouter } from 'react-router-dom';

import { METHOD } from '@/constants/requests';
import BotEditPage from '@/pages/BotEditPage';
import { QueryClient, QueryClientProvider, onlineManager } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { botKeys } from '@/hooks/queries/useBots';

import { useToastStore } from '@/stores/ui/toastStore';

const { baseRequest } = vi.hoisted(() => ({ baseRequest: vi.fn() }));
vi.mock('@/utils/baseRequest', async importOriginal => ({
  ...(await importOriginal<typeof import('@/utils/baseRequest')>()),
  baseRequest,
}));

interface FakeRequest {
  url: string;
  method: METHOD;
  data: Record<string, unknown>;
}

const savedBot = (id: number, title: string) => ({
  id,
  title,
  subject: 'Biology',
  topic: 'Cells',
  isActive: true,
  accessCode: { code: 'JOIN', limit: 5 },
  maxContextSnippets: 12,
  documentSimilarityThreshold: 0,
});

const BUDGET_MESSAGE = 'Set a budget limit between $1 and $20 for the public bot.';

let bots: Record<string, unknown>[];
let writes: FakeRequest[];
let refuseWrites: Error | null;
let refuseReads: Error | null;
let queryClient: QueryClient;

const respond = ({ url, method, data }: FakeRequest): unknown => {
  if (url === 'users/user-info/') return { id: 1, isCreator: true };
  if (url === 'wallet/bots/7/usage/' || url === 'wallet/bots/8/usage/') return null;
  if (url.startsWith('files/')) return { files: [], count: 0 };
  if (url === 'bots/dare-llms/') return { models: [], wallet: null };
  if (!url.startsWith('bot-groups/1/bots/')) throw new Error(`Unexpected request: ${url}`);

  const bot = bots.find(({ id }) => url === `bot-groups/1/bots/${id}/`);
  if (method === METHOD.GET) {
    if (refuseReads) throw refuseReads;
    return bot;
  }
  writes.push({ url, method, data });
  if (refuseWrites) throw refuseWrites;
  const saved = { ...bot, ...data };
  bots = bots.map(other => (other === bot ? saved : other));
  return saved;
};

const openPage = (path: string) => {
  const router = createMemoryRouter(
    [
      { path: '/bot-groups/:botGroupId/bots/new', element: <BotEditPage /> },
      { path: '/bot-groups/:botGroupId/bots/:botId/edit', element: <BotEditPage /> },
      { path: '/bot-groups', element: <p>All groups</p> },
    ],
    { initialEntries: [path] }
  );
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  );
  return router;
};

const field = (label: string) => screen.getByLabelText<HTMLInputElement>(label);
const type = (label: string, value: string) =>
  fireEvent.change(field(label), { target: { value } });
const titleShows = (title: string) => waitFor(() => expect(field('Bot Title *').value).toBe(title));
const toasts = () => useToastStore.getState().toasts.map(({ message }) => message);
const section = (title: string) => screen.getByRole('button', { name: new RegExp(`^${title}`) });

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  );
  bots = [savedBot(7, 'Cell tutor'), savedBot(8, 'Plant tutor')];
  writes = [];
  refuseWrites = null;
  refuseReads = null;
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  baseRequest.mockImplementation(async (request: FakeRequest) => respond(request));
  useToastStore.getState().clear();
});

afterEach(() => {
  cleanup();
  onlineManager.setOnline(true);
  vi.unstubAllGlobals();
});

it('keeps unsaved edits when the vector settings are saved, and saves both', async () => {
  openPage('/bot-groups/1/bots/7/edit');
  await titleShows('Cell tutor');
  type('Bot Title *', 'Cell coach');

  fireEvent.click(screen.getByRole('button', { name: 'Vector Database Settings' }));
  fireEvent.change(screen.getByDisplayValue('12'), { target: { value: '20' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save Settings' }));
  await waitFor(() => expect(toasts()).toContain('Vector settings saved.'));
  expect(field('Bot Title *').value).toBe('Cell coach');

  fireEvent.click(screen.getByRole('button', { name: 'Save Changes', hidden: true }));
  await screen.findByText('All groups');
  expect(bots[0]).toMatchObject({ title: 'Cell coach', maxContextSnippets: 20 });
});

it('loads the latest saved values of each bot it opens', async () => {
  queryClient.setQueryData(botKeys.detail(1, 8), savedBot(8, 'Old plant title'));
  const router = openPage('/bot-groups/1/bots/7/edit');
  await titleShows('Cell tutor');
  type('Bot Title *', 'Cell coach');

  await act(() => router.navigate('/bot-groups/1/bots/8/edit'));
  await titleShows('Plant tutor');
});

it('opens the latest copy only, and keeps it open when the connection comes and goes', async () => {
  queryClient.setQueryData(['userInfo'], { id: 1, isCreator: true });
  queryClient.setQueryData(botKeys.detail(1, 7), savedBot(7, 'Old title'));
  onlineManager.setOnline(false);
  openPage('/bot-groups/1/bots/7/edit');
  await act(async () => {});
  expect(screen.queryByLabelText('Bot Title *')).toBeNull();

  act(() => onlineManager.setOnline(true));
  await titleShows('Cell tutor');
  type('Bot Title *', 'Cell coach');

  refuseReads = new Error('Server error.');
  act(() => onlineManager.setOnline(false));
  await act(async () => onlineManager.setOnline(true));
  await act(() => queryClient.refetchQueries());
  expect(field('Bot Title *').value).toBe('Cell coach');
});

it('offers to load again instead of opening an old copy', async () => {
  queryClient.setQueryData(botKeys.detail(1, 7), savedBot(7, 'Old title'));
  refuseReads = new Error('Server error.');
  openPage('/bot-groups/1/bots/7/edit');

  const retry = await screen.findByRole('button', { name: 'Try again' });
  expect(screen.queryByLabelText('Bot Title *')).toBeNull();

  refuseReads = null;
  fireEvent.click(retry);
  await titleShows('Cell tutor');
});

it('saves an empty redemption limit as no limit', async () => {
  openPage('/bot-groups/1/bots/7/edit');
  await titleShows('Cell tutor');

  type('Redemption Limit', '');
  fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));

  await screen.findByText('All groups');
  expect(writes[0].data.accessCodeLimit).toBe(0);
});

it.each(['-5', '1.5'])('explains why a redemption limit of %s is not saved', async limit => {
  openPage('/bot-groups/1/bots/7/edit');
  await titleShows('Cell tutor');
  type('Redemption Limit', limit);

  fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));

  const message = 'Enter a whole number, 0 or higher, as the redemption limit.';
  await waitFor(() => expect(toasts()).toEqual([message]));
  expect(screen.getByText(message)).toBeTruthy();
  expect(writes).toEqual([]);
});

it.each([
  ['raised over the maximum', { isPubliclyDeployed: true, budget: '5.00' }, '25'],
  ['cleared', { isPubliclyDeployed: true, budget: '5.00' }, ''],
])('explains why a public budget %s is not saved', async (_, saved, budget) => {
  bots[0] = { ...bots[0], ...saved };
  openPage('/bot-groups/1/bots/7/edit');
  await titleShows('Cell tutor');
  type('Budget Limit (USD)', budget);

  fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));

  await waitFor(() => expect(toasts()).toEqual([BUDGET_MESSAGE]));
  expect(writes).toEqual([]);
});

it('checks the budget when a bot is made public', async () => {
  bots[0] = { ...bots[0], isPubliclyDeployed: false, budget: '50.00' };
  openPage('/bot-groups/1/bots/7/edit');
  await titleShows('Cell tutor');
  fireEvent.click(screen.getByRole('switch', { name: 'Public Deployment' }));

  fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));

  await waitFor(() => expect(toasts()).toEqual([BUDGET_MESSAGE]));
  expect(writes).toEqual([]);
});

it.each(['50.00', '0.50'])('saves other edits to a public bot stored with $%s', async budget => {
  bots[0] = { ...bots[0], isPubliclyDeployed: true, budget };
  openPage('/bot-groups/1/bots/7/edit');
  await titleShows('Cell tutor');
  type('Bot Title *', 'Cell coach');

  fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));

  await screen.findByText('All groups');
  expect(bots[0].title).toBe('Cell coach');
});

it('saves from the stepper only when Save is clicked', async () => {
  openPage('/bot-groups/1/bots/7/edit');
  await titleShows('Cell tutor');
  fireEvent.click(screen.getByRole('button', { name: 'Stepper view' }));

  while (screen.queryByRole('button', { name: 'Next' })) {
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  }
  await act(async () => {});
  expect(writes).toEqual([]);

  fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));
  await screen.findByText('All groups');
  expect(writes).toHaveLength(1);
});

it('ignores the limit of a code that was removed', async () => {
  openPage('/bot-groups/1/bots/7/edit');
  await titleShows('Cell tutor');
  type('Redemption Limit', '-3');
  type('Subscription Code', '');

  fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));

  await screen.findByText('All groups');
  expect(writes[0].data.accessCode).toBe('');
});

it('opens the section that stops a save', async () => {
  openPage('/bot-groups/1/bots/7/edit');
  await titleShows('Cell tutor');
  type('Bot Title *', '');
  fireEvent.click(section('Basic Info'));
  await waitFor(() => expect(section('Basic Info').getAttribute('aria-expanded')).toBe('false'));

  fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));

  await waitFor(() => expect(section('Basic Info').getAttribute('aria-expanded')).toBe('true'));
  expect(toasts()).toEqual(['Title is required']);
});

it('shows why a new bot was refused and keeps what was typed', async () => {
  refuseWrites = new Error('Title: You already have a bot with this title.');
  openPage('/bot-groups/1/bots/new');
  await titleShows('');
  type('Bot Title *', 'Cell tutor');
  type('Subject *', 'Biology');
  type('Topic *', 'Cells');

  fireEvent.click(screen.getByRole('button', { name: 'Create Bot' }));

  await waitFor(() => expect(toasts()).toEqual([refuseWrites?.message]));
  expect(field('Bot Title *').value).toBe('Cell tutor');
});
