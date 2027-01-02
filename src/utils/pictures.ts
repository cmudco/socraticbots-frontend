import { socketConfig } from '@/config/socket.config';

/** Addresses the browser asks no site for; `streamdown:` marks a half-written picture. */
const LOCAL_PROTOCOLS = ['data:', 'blob:', 'streamdown:'];

/** Whether showing this picture asks nothing of a site other than this one and DARE. */
export const isOwnPicture = (src: string): boolean => {
  if (!URL.canParse(src, window.location.origin)) return false;
  const { protocol, origin } = new URL(src, window.location.origin);
  return (
    LOCAL_PROTOCOLS.includes(protocol) ||
    [window.location.origin, new URL(socketConfig.baseUrl).origin].includes(origin)
  );
};
