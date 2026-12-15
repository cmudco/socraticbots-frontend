import { useMutation, useQueryClient } from '@tanstack/react-query';

import { authService } from '@/services/auth.service';

import { clearTokens, saveTokens } from '@/utils/authTokens';

import type { AuthTokens } from '@/types/auth';

/**
 * Hook for login mutation that works independently of the auth store
 */
export const useLogin = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ email, password }: { email: string; password: string }) =>
      authService.login(email, password),
    onSuccess: async (tokens: AuthTokens) => {
      try {
        saveTokens(tokens);

        // Invalidate user info to trigger refetch with new token
        queryClient.invalidateQueries({ queryKey: ['userInfo'] });
      } catch (error) {
        console.error('Failed to handle login success:', error);
        throw error;
      }
    },
    onError: error => {
      console.error('Login failed:', error);
      clearTokens();
    },
  });
};
