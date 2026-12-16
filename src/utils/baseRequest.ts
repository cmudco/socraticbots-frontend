import { METHOD } from '@/constants/requests';
import axios, { AxiosError, AxiosRequestConfig, AxiosResponse } from 'axios';

import config from '@/lib/config';

import { renewToken, sessionToken } from './authTokens';
import { getErrorMessage } from './errorHandler';

const BASE_URL = config.apiUrl;

interface BaseRequestParams {
  url: string;
  method?: METHOD;
  data?: object | FormData;
  headers?: Record<string, string>;
  params?: Record<string, unknown>;
  includeAuthToken?: boolean;
  /** Lets the backend set the session cookie; only sign-in needs it. */
  withCredentials?: boolean;
  responseType?: 'json' | 'blob';
  timeoutMs?: number;
}

export class ApiRequestError extends Error {
  constructor(
    message: string,
    readonly status?: number,
    readonly code?: string
  ) {
    super(message);
    this.name = 'ApiRequestError';
  }
}

const isUnauthorized = (error: unknown): boolean =>
  error instanceof AxiosError && error.response?.status === 401;

// A token can be refused before it expires, so a 401 earns one renewal and retry.
// The renewal is for the session that sent the request: if that one ended
// meanwhile it throws, so a write is never replayed under another account.
const sendSignedIn = async (
  send: (token: string | null) => Promise<AxiosResponse>
): Promise<AxiosResponse> => {
  const session = await sessionToken();
  if (!session) return send(null);
  try {
    return await send(session.token);
  } catch (error) {
    if (!isUnauthorized(error)) throw error;
    return send(await renewToken(session.token, session.sessionId));
  }
};

interface BlobResponse {
  blob: Blob;
  filename: string;
}

export function baseRequest<T>(params: BaseRequestParams & { responseType?: 'json' }): Promise<T>;
export function baseRequest(
  params: BaseRequestParams & { responseType: 'blob' }
): Promise<BlobResponse>;

export async function baseRequest<T>({
  url,
  method = METHOD.GET,
  data,
  headers = {},
  params,
  includeAuthToken = true,
  withCredentials = false,
  responseType = 'json',
  timeoutMs,
}: BaseRequestParams): Promise<T | BlobResponse> {
  const axiosOptions: AxiosRequestConfig = {
    url: `${BASE_URL}/${url}`,
    method,
    headers: {
      'Content-Type': 'application/json',
      ...headers,
    },
    params,
    data,
    withCredentials,
    responseType: responseType === 'blob' ? 'blob' : 'json',
    timeout: timeoutMs,
  };

  const send = (token: string | null): Promise<AxiosResponse> =>
    axios({
      ...axiosOptions,
      headers: token
        ? { ...axiosOptions.headers, Authorization: `Bearer ${token}` }
        : axiosOptions.headers,
    });

  try {
    const response = includeAuthToken ? await sendSignedIn(send) : await send(null);

    if (responseType === 'blob') {
      const contentDisposition = response.headers['content-disposition'];
      let filename = 'download.pdf';
      if (contentDisposition) {
        const filenameMatch = contentDisposition.match(/filename="(.+)"/);
        if (filenameMatch) {
          filename = filenameMatch[1];
        }
      }

      return { blob: response.data, filename } as BlobResponse;
    }

    return response.data as T;
  } catch (error) {
    const errorMessage = getErrorMessage(error);
    const response = error instanceof AxiosError ? error.response : undefined;
    throw new ApiRequestError(
      errorMessage,
      response?.status,
      typeof response?.data?.code === 'string' ? response.data.code : undefined
    );
  }
}
