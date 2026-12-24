import {
  DEFAULT_BOT_FORM_VALUES,
  mapBotToFormData,
  mapFormDataToPayload,
} from '@/schemas/botFormSchema';
import { describe, expect, it } from 'vitest';

describe('mapFormDataToPayload', () => {
  it('sends emptied fields, so the backend clears them', () => {
    expect(mapFormDataToPayload(DEFAULT_BOT_FORM_VALUES)).toMatchObject({
      greeting: '',
      chatPrompt: '',
      trackingPrompt: '',
      learningGoals: '',
      accessCode: '',
    });
  });

  it('saves quick prompts in the order they were dragged into', () => {
    const { quickPrompts } = mapBotToFormData({
      quickPrompts: [
        { id: 1, title: 'Explain', prompt: 'Explain this', order: 0 },
        { id: 2, title: 'Hint', prompt: 'Give me a hint', order: 1 },
      ],
    });
    const { quickPromptsData } = mapFormDataToPayload({
      ...DEFAULT_BOT_FORM_VALUES,
      quickPrompts: quickPrompts.reverse(),
    });

    expect(quickPromptsData).toEqual([
      { title: 'Hint', prompt: 'Give me a hint', order: 0 },
      { title: 'Explain', prompt: 'Explain this', order: 1 },
    ]);
  });
});
