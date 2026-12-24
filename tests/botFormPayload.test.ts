import { DEFAULT_BOT_FORM_VALUES, mapFormDataToPayload } from '@/schemas/botFormSchema';
import { describe, expect, it } from 'vitest';

describe('mapFormDataToPayload', () => {
  it('sends a removed subscription code, so the backend deletes it', () => {
    expect(mapFormDataToPayload({ ...DEFAULT_BOT_FORM_VALUES, accessCode: '' }).accessCode).toBe(
      ''
    );
  });
});
