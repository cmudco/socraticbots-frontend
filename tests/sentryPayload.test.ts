// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it('reports a voice request by its endpoint, without its token or console output', async () => {
  vi.stubEnv('DEV', false);
  vi.stubEnv('VITE_SENTRY_DSN', 'https://key@sentry.test/1');
  // Below every sample rate, so the trace is sent too.
  vi.spyOn(Math, 'random').mockReturnValue(0);
  const sent: string[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (_url: string, init?: RequestInit) => {
      if (init?.body) sent.push(String(init.body));
      return new Response('{}');
    })
  );
  const { Sentry, captureVoiceError, initSentry } = await import('@/lib/sentry');
  initSentry();

  await Sentry.startSpan({ name: 'voice', forceTransaction: true }, () =>
    fetch('https://voice.test/sessions/yosemite/webrtc/offer?token=voice-token')
  );
  console.info('transcript line');
  captureVoiceError(new Error('Offer failed'));
  await Sentry.flush(1000);

  const payload = sent.join('\n');
  expect(payload).toContain('https://voice.test/sessions/yosemite/webrtc/offer');
  expect(payload).not.toContain('voice-token');
  expect(payload).not.toContain('transcript line');
});
