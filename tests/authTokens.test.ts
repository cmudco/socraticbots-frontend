// @vitest-environment jsdom
import axios from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SessionExpiredError, accessToken, whenSessionExpires } from '@/utils/authTokens';

vi.mock('axios', async importOriginal => {
  const actual = await importOriginal<typeof import('axios')>();
  return { ...actual, default: { ...actual.default, post: vi.fn() } };
});

const post = vi.mocked(axios.post);

const token = (secondsLeft: number, email = 'ada@example.com') => {
  const payload = btoa(JSON.stringify({ exp: Date.now() / 1000 + secondsLeft, email }));
  return `header.${payload}.signature`;
};

// jsdom has no Web Locks; this one queues callers the way the browser does.
const installLocks = () => {
  let tail: Promise<unknown> = Promise.resolve();
  Object.defineProperty(navigator, 'locks', {
    configurable: true,
    value: {
      request: (_name: string, task: () => Promise<unknown>) => {
        const run = tail.then(task);
        tail = run.catch(() => undefined);
        return run;
      },
    },
  });
};

describe('session tokens', () => {
  beforeEach(() => {
    installLocks();
    localStorage.clear();
    post.mockReset();
  });

  afterEach(() => whenSessionExpires(() => undefined));

  it('uses an access token with time left without renewing', async () => {
    const access = token(3600);
    localStorage.setItem('access_token', access);

    expect(await accessToken()).toBe(access);
    expect(post).not.toHaveBeenCalled();
  });

  it('renews an expiring token and keeps the rotated refresh token', async () => {
    const renewed = token(3600);
    localStorage.setItem('access_token', token(30));
    localStorage.setItem('refresh_token', 'r1');
    post.mockResolvedValue({ data: { access: renewed, refresh: 'r2' } });

    expect(await accessToken()).toBe(renewed);
    expect(post).toHaveBeenCalledWith(expect.stringMatching(/\/users\/token\/refresh\/$/), {
      refresh: 'r1',
    });
    expect(localStorage.getItem('refresh_token')).toBe('r2');
  });

  it('renews once however many requests need a token at the same moment', async () => {
    const renewed = token(3600);
    localStorage.setItem('access_token', token(30));
    localStorage.setItem('refresh_token', 'r1');
    post.mockResolvedValue({ data: { access: renewed, refresh: 'r2' } });

    const tokens = await Promise.all([accessToken(), accessToken(), accessToken()]);

    expect(tokens).toEqual([renewed, renewed, renewed]);
    expect(post).toHaveBeenCalledTimes(1);
  });

  it('ends the session when the refresh token is refused', async () => {
    const expired = vi.fn();
    whenSessionExpires(expired);
    localStorage.setItem('access_token', token(30));
    localStorage.setItem('refresh_token', 'r1');
    post.mockRejectedValue(
      Object.assign(new axios.AxiosError('refused'), { response: { status: 401 } })
    );

    await expect(accessToken()).rejects.toBeInstanceOf(SessionExpiredError);
    expect(expired).toHaveBeenCalledTimes(1);
  });
});
