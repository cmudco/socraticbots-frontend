// @vitest-environment jsdom
import { createElement } from 'react';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook } from '@testing-library/react';
import axios, { AxiosError } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';

interface Call {
  path: string;
  account?: string;
}

// The backend's side: whose session the browser's cookie holds, and every call.
let cookie: string | null;
let calls: Call[];
let refused: Set<string>;
let offline: boolean;
let gates: Record<string, Promise<void> | undefined>;
let issued = 0;

const tokenFor = (account: string) => {
  const iat = Date.now() / 1000;
  return `h.${btoa(JSON.stringify({ account, iat, exp: iat + 900, n: (issued += 1) }))}.s`;
};
const accountOf = (token: string): string => JSON.parse(atob(token.split('.')[1])).account;

const answer = (path: string, bearer?: string, data?: { email: string }) => {
  if (path === 'login/')
    return {
      status: 200,
      data: { access: tokenFor(data!.email) },
      setCookie: () => (cookie = data!.email),
    };
  if (path === 'token/refresh/') {
    const account = cookie;
    return account
      ? {
          status: 200,
          data: { access: tokenFor(account) },
          setCookie: () => (cookie = account),
        }
      : { status: 401 };
  }
  if (path === 'logout/') return { status: 200, setCookie: () => (cookie = null) };
  return { status: bearer && !refused.has(bearer) ? 200 : 401, data: 'ok' };
};

const backend: typeof axios.defaults.adapter = async config => {
  const path = config.url!.replace(/^.*\/users\//, '');
  const bearer = String(config.headers.Authorization ?? '').replace('Bearer ', '') || undefined;
  calls.push({ path, account: bearer && accountOf(bearer) });
  // Decided on arrival, delivered when the gate opens, as on a slow network.
  const reply = answer(path, bearer, config.data && JSON.parse(config.data));
  await gates[path];
  if (offline) throw new AxiosError('Network Error');
  if ('setCookie' in reply) reply.setCookie?.();
  const response = { data: {}, statusText: '', headers: {}, config, ...reply };
  if (config.validateStatus && !config.validateStatus(reply.status))
    throw new AxiosError('refused', undefined, config, null, response);
  return response;
};

const gate = (path: string) => {
  let open = () => {};
  gates[path] = new Promise(resolve => (open = resolve));
  return () => {
    delete gates[path];
    open();
  };
};
const settle = () => new Promise(resolve => setTimeout(resolve, 5));
const count = (path: string) => calls.filter(call => call.path === path).length;

/** A fresh copy of the modules, which is what a new tab or a reload is. */
const openTab = async () => {
  vi.resetModules();
  const session = await import('@/utils/authTokens');
  const { baseRequest } = await import('@/utils/baseRequest');
  const { authService } = await import('@/services/auth.service');
  return {
    ...session,
    request: () => baseRequest({ url: 'users/me/' }),
    login: (email: string) => session.signIn(() => authService.login(email, 'x')),
  };
};

beforeEach(() => {
  localStorage.clear();
  cookie = null;
  calls = [];
  refused = new Set();
  offline = false;
  gates = {};
  axios.defaults.adapter = backend;
  // jsdom has no Web Locks; this queues callers the way the browser does.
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
});

describe('the session', () => {
  it('keeps credentials out of localStorage and renews from the cookie on reload', async () => {
    const tab = await openTab();
    const { access } = await tab.login('ada');
    expect(JSON.stringify({ ...localStorage })).not.toContain(access);

    const reloaded = await openTab();
    expect(accountOf((await reloaded.accessToken())!)).toBe('ada');
    expect(count('token/refresh/')).toBe(1);
  });

  it('renews once for requests refused together, and retries each once', async () => {
    const tab = await openTab();
    refused.add((await tab.login('ada')).access);

    await Promise.all([tab.request(), tab.request(), tab.request()]);

    expect(count('token/refresh/')).toBe(1);
    expect(count('me/')).toBe(6);
  });

  it('is not restored by a renewal that finishes after sign-out', async () => {
    const tab = await openTab();
    refused.add((await tab.login('ada')).access);
    const deliver = gate('token/refresh/');
    const request = tab.request();
    await settle();

    const signedOut = tab.signOut();
    deliver();

    await expect(request).rejects.toThrow();
    await signedOut;
    expect(await tab.accessToken()).toBeNull();
    expect(cookie).toBeNull();
  });

  it('never replays a request under the account that signed in since', async () => {
    const tab = await openTab();
    refused.add((await tab.login('ada')).access);
    const deliver = gate('me/');
    const request = tab.request();
    await settle();

    await tab.signOut();
    await tab.login('grace');
    deliver();

    await expect(request).rejects.toThrow();
    expect(calls.filter(call => call.path === 'me/').map(call => call.account)).toEqual(['ada']);
  });

  it('is finished off on the next start when the backend missed the sign-out', async () => {
    const tab = await openTab();
    await tab.login('ada');
    offline = true;
    await expect(tab.signOut()).rejects.toThrow();
    expect(cookie).toBe('ada');

    offline = false;
    await (await openTab()).finishSignOut();
    expect(cookie).toBeNull();
  });
});

describe('a refused renewal in the app', () => {
  const mountApp = async (user?: object) => {
    const tab = await openTab();
    const { useSessionLifecycle } = await import('@/hooks/useSession');
    const { useWebSocketStore } = await import('@/stores/core/websocketStore');
    const disconnect = vi.fn();
    useWebSocketStore.setState({ disconnect });
    const leave = vi.fn();
    vi.stubGlobal('location', {
      set href(url: string) {
        leave(url);
      },
    });
    const queryClient = new QueryClient();
    if (user) queryClient.setQueryData(['userInfo'], user);
    renderHook(() => useSessionLifecycle(), {
      wrapper: ({ children }) =>
        createElement(QueryClientProvider, { client: queryClient }, children),
    });
    return { tab, queryClient, disconnect, leave };
  };

  it('signs out once: session, cached data and sockets go, then the login page', async () => {
    await (await openTab()).login('ada');
    cookie = null;
    const app = await mountApp({ email: 'ada' });

    await Promise.allSettled([app.tab.request(), app.tab.request()]);

    expect(count('token/refresh/')).toBe(1);
    expect(app.tab.hasSession()).toBe(false);
    expect(app.queryClient.getQueryData(['userInfo'])).toBeUndefined();
    expect(app.disconnect).toHaveBeenCalledTimes(1);
    expect(app.leave.mock.calls).toEqual([['/login']]);
  });

  it('leaves a page alone that opens with a session already over', async () => {
    await (await openTab()).login('ada');
    cookie = null;
    const app = await mountApp();

    await expect(app.tab.request()).rejects.toThrow();

    expect(app.tab.hasSession()).toBe(false);
    expect(app.leave).not.toHaveBeenCalled();
  });

  it('keeps the session when the backend cannot be reached', async () => {
    await (await openTab()).login('ada');
    offline = true;
    const app = await mountApp({ email: 'ada' });

    await expect(app.tab.request()).rejects.toThrow();

    expect(app.tab.hasSession()).toBe(true);
    expect(app.leave).not.toHaveBeenCalled();
  });
});
