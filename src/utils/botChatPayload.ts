import type { Bot } from '@/types/bot';
import type { ImagePayload } from '@/types/chatAttachments';
import type { SendMessagePayload } from '@/types/socket';

import { isProgressTrackingConfigured } from './progressTracking';

/** DARE's socket uses camelCase routing keys and snake_case generation options.
 * Only signed-in chat sends these; for a visitor DARE reads the bot's settings itself.
 */
export function buildBotChatPayload(
  bot: Bot,
  message: string,
  images: ImagePayload[] = []
): SendMessagePayload {
  return {
    message,
    ...(images.length > 0 ? { images } : {}),
    sender_type: 1,
    model_id: bot.modelPreference?.chatModelDareId,
    rag_mode: bot.ragMode ?? 'advanced',
    embedding_ids: bot.dareFileIds ?? [],
    file_owner_id: bot.createdByDareId,
    web_search_enabled: Boolean(bot.webSearchEnabled),
    max_context_snippets: bot.maxContextSnippets,
    document_similarity_threshold: bot.documentSimilarityThreshold,
    is_advanced: Boolean(bot.isAdvanced),
    enable_progress: isProgressTrackingConfigured(bot),
    progress_llm_id: bot.modelPreference?.trackingModelDareId,
    socratic_history_limit: bot.chatHistoryLimit ?? 0,
    tracking_history_limit: bot.trackingHistoryLimit ?? 0,
    bot_meta: {
      title: bot.title,
      subject: bot.subject,
      topic: bot.topic,
      chat_prompt: bot.prompts?.chatPrompt,
      tracking_prompt: bot.prompts?.trackingPrompt,
      learning_goals: bot.prompts?.learningGoals,
    },
  };
}
