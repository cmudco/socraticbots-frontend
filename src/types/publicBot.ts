/**
 * Public bot types for anonymous chat functionality
 */
import type { BotQuickPrompt, BotTheme } from './bot';
import type { MessageImage } from './chatAttachments';
import type { ContextTrace } from './contextTrace';
import type { MessageDiagnostics } from './messageDetails';
import type { ChatToolCall } from './toolCalls';

/** What a signed-out visitor is told about a bot. DARE reads its settings itself. */
export interface PublicBotInfo {
  id: number;
  title: string;
  subject: string;
  topic: string;
  theme?: BotTheme;
  greeting?: string;
  quickPrompts?: BotQuickPrompt[];
  isProgressTracked?: boolean;
}

export interface PublicBotConversation {
  dareConversationId: string;
  botId: number;
  botName: string;
}

export interface PublicBotMessage extends MessageDiagnostics {
  id: string;
  message: string;
  senderType: 'USER' | 'ASSISTANT';
  senderName: string;
  isSender: boolean;
  date: string;
  streaming?: boolean;
  toolCalls?: ChatToolCall[];
  contextTrace?: ContextTrace;
  llmId?: number;
  cost?: number | string | null;
  inputTokens?: number | null;
  outputTokens?: number | null;
  feedbackType?: number | null;
  feedbackText?: string | null;
  isEdited?: boolean;
  isRegenerated?: boolean;
  originalMessage?: string | null;
  images?: MessageImage[];
}
