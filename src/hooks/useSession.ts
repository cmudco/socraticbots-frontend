import { useCallback, useEffect } from 'react';

import { type QueryClient, useQueryClient } from '@tanstack/react-query';

import { useWebSocketStore } from '@/stores/core/websocketStore';

import {
  finishSignOut,
  signOut,
  whenSessionChangesElsewhere,
  whenSessionExpires,
} from '@/utils/authTokens';

const leaveForLogin = (queryClient: QueryClient): void => {
  useWebSocketStore.getState().disconnect();
  queryClient.clear();
  window.location.href = '/login';
};

/** Keeps the app in step with its session. Used once, at the root. */
export const useSessionLifecycle = (): void => {
  const queryClient = useQueryClient();

  useEffect(() => {
    finishSignOut().catch(error =>
      console.warn('Revoking the last session failed; it will be retried:', error)
    );
    whenSessionExpires(() => {
      // Someone who was not signed in yet is still opening a page, and it may be
      // a public one: the route decides what they see.
      if (queryClient.getQueryData(['userInfo'])) leaveForLogin(queryClient);
    });
    // Reloading starts this tab over as whoever is signed in now, if anyone.
    return whenSessionChangesElsewhere(() => window.location.reload());
  }, [queryClient]);
};

export const useLogout = (): (() => Promise<void>) => {
  const queryClient = useQueryClient();

  return useCallback(async () => {
    try {
      await signOut();
    } catch (error) {
      console.warn('Revoking the session failed; it will be retried:', error);
    }
    leaveForLogin(queryClient);
  }, [queryClient]);
};
