// @vitest-environment jsdom
import RedeemAccessCodeForm from '@/pages/VoiceExams/RedeemAccessCodeForm';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { AxiosError, type AxiosResponse } from 'axios';
import { afterEach, expect, it, vi } from 'vitest';

const { axiosRequest } = vi.hoisted(() => ({ axiosRequest: vi.fn() }));
vi.mock('axios', async importOriginal => {
  const actual = await importOriginal<typeof import('axios')>();
  return { ...actual, default: Object.assign(axiosRequest, actual.default) };
});

afterEach(cleanup);

it('shows the reason the server gives for refusing a voice code', async () => {
  const reason = 'This code is used by more than one instructor. Ask yours for a new one.';
  axiosRequest.mockRejectedValue(
    new AxiosError('Refused', undefined, undefined, undefined, {
      status: 400,
      data: { error: reason },
    } as AxiosResponse)
  );
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RedeemAccessCodeForm title="Enter Your Access Code" description="" />
    </QueryClientProvider>
  );

  fireEvent.change(screen.getByPlaceholderText('Enter access code'), {
    target: { value: 'SHARED' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Unlock Assignment' }));

  expect(await screen.findByText(reason)).toBeTruthy();
});
