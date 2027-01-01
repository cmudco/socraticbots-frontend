import { loadEnv } from 'vite';
import type { Plugin } from 'vite';

/**
 * Lets the page load pictures, sounds, fonts and styles only from this site and DARE,
 * which stores the pictures people attach.
 *
 * A browser fetches these as soon as they are shown, and a model can be talked into
 * writing one whose address carries the chat to another site. Besides markdown
 * pictures, a diagram can do it from a label or its theme, so the page holds the rule.
 */
export const ownPicturesOnly = (): Plugin => {
  let policy = '';

  return {
    name: 'own-pictures-only',
    configResolved({ mode, envDir }) {
      const dare =
        loadEnv(mode, envDir || process.cwd()).VITE_DARE_SOCKET_URL || 'http://localhost:8000';
      const own = `'self' data: blob: ${new URL(dare).origin}`;
      policy = [
        `img-src ${own}`,
        `media-src ${own}`,
        "font-src 'self' data:",
        "style-src 'self' 'unsafe-inline'",
      ].join('; ');
    },
    transformIndexHtml: () => [
      {
        tag: 'meta',
        attrs: { 'http-equiv': 'Content-Security-Policy', content: policy },
        injectTo: 'head-prepend',
      },
    ],
  };
};
