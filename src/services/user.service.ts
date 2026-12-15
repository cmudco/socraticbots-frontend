import { METHOD } from '@/constants/requests';

import { clearTokens, storedRefreshToken } from '@/utils/authTokens';
import { baseRequest } from '@/utils/baseRequest';

import type { PlatformRole } from '@/types/auth';

export interface User {
  id: number;
  email: string;
  name: string;
  isCreator: boolean;
  hasSupervisorAccessForVoiceAgent: boolean;
  isVoiceTeamManager: boolean;
  platformRole?: PlatformRole;
  externalUserId: number;
  isActive: boolean;
  dateJoined: string;
  platform: string;
  chunkSize?: number;
  overlapSize?: number;
}

class UserService {
  async getUserInfo(): Promise<User> {
    return baseRequest<User>({
      url: 'users/user-info/',
      method: METHOD.GET,
    });
  }

  /** Revokes the refresh token at DARE, then signs out here even if that fails. */
  async logout(): Promise<void> {
    const refresh = storedRefreshToken();
    try {
      if (refresh) {
        await baseRequest({
          url: 'users/logout/',
          method: METHOD.POST,
          data: { refresh },
          includeAuthToken: false,
        });
      }
    } catch (error) {
      console.warn('Revoking the session failed:', error);
    } finally {
      clearTokens();
      window.location.href = '/login';
    }
  }
}

export const userService = new UserService();
