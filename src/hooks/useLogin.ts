import { useMutation, useQueryClient } from '@tanstack/react-query';

import { authService } from '@/services/auth.service';

import { signIn } from '@/utils/authTokens';

/**
 * Hook for login mutation that works independently of the auth store
 */
export const useLogin = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ email, password }: { email: string; password: string }) =>
      signIn(() => authService.login(email, password)),
    // Refetch the user with the new session
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['userInfo'] }),
    onError: error => console.error('Login failed:', error),
  });
};
