import { create } from 'zustand';

import {
  AgentStatus,
  DEFAULT_BRAIN_MODEL,
  SpellingPatience,
  TurnEagerness,
  VoiceEagerness,
  VoiceProvider,
  VoiceRuntime,
  VoiceSttProvider,
  VoiceTurnMode,
} from '@/types/voiceAgent';
import type { VoiceAgent } from '@/types/voiceAgent';

type VoiceAgentValidationField = 'name' | 'systemPrompt';
type VoiceAgentTouchedState = Partial<{ [K in VoiceAgentValidationField]: boolean }>;
type VoiceAgentErrorState = Partial<{ [K in VoiceAgentValidationField]: string }>;
type VoiceAgentNumericField =
  | 'temperature'
  | 'maxDurationSeconds'
  | 'defaultMaxAttempts'
  | 'voiceTurnTimeoutSecs'
  | 'turnTimeout'
  | 'ttsStability'
  | 'ttsSpeed'
  | 'ttsSimilarityBoost';

const isValidationField = (field: string): field is VoiceAgentValidationField =>
  field === 'name' || field === 'systemPrompt';

export interface VoiceAgentFormState {
  // Form mode
  isSubmitting: boolean;
  showAdvanced: boolean;

  // Basic fields
  name: string;
  description: string;
  status: AgentStatus;
  accessCode: string;
  team: number | null;

  // Exam fields
  examTitle: string;
  examInstructions: string;
  defaultMaxAttempts: number;

  // AI Configuration
  systemPrompt: string;
  firstMessage: string;
  voiceId: string;
  voiceProvider: VoiceProvider;
  language: string;
  temperature: number;
  maxDurationSeconds: number;

  // Mistral-side advanced settings (consumed by the Pipecat runtime).
  voiceEagerness: VoiceEagerness;
  voiceTurnMode: VoiceTurnMode;
  voiceSttProvider: VoiceSttProvider;
  voiceRuntime: VoiceRuntime;
  voiceTurnTimeoutSecs: number;
  // Brain model for the Pipecat runtime. Distinct from the ElevenLabs-only
  // `llmModel` below, which lives inside conversationConfig.
  brainModel: string;

  // Advanced ElevenLabs Settings - Turn
  turnEagerness: TurnEagerness;
  turnTimeout: number;
  spellingPatience: SpellingPatience;

  // Advanced ElevenLabs Settings - TTS
  ttsStability: number;
  ttsSpeed: number;
  ttsSimilarityBoost: number;

  // Advanced ElevenLabs Settings - LLM
  llmModel: string;

  // Validation
  touched: VoiceAgentTouchedState;
  errors: VoiceAgentErrorState;

  // Actions
  setSubmitting: (submitting: boolean) => void;
  toggleAdvanced: () => void;
  setShowAdvanced: (show: boolean) => void;
  updateField: <K extends keyof VoiceAgentFormState>(
    field: K,
    value: VoiceAgentFormState[K]
  ) => void;
  updateNumericField: (field: VoiceAgentNumericField, value: number) => void;
  initNewAgent: () => void;
  initEditAgent: (agent: VoiceAgent) => void;
  resetForm: () => void;
  setFieldTouched: (field: VoiceAgentValidationField, touched: boolean) => void;
  validateForm: () => boolean;
  getFormData: () => VoiceAgentFormData;
}

export interface VoiceAgentFormData {
  name: string;
  description: string;
  status: AgentStatus;
  accessCode?: string;
  team?: number | null;
  examTitle: string;
  examInstructions: string;
  defaultMaxAttempts: number;
  systemPrompt: string;
  firstMessage: string;
  voiceId: string;
  voiceProvider: VoiceProvider;
  language: string;
  temperature: number;
  maxDurationSeconds: number;
  voiceEagerness: VoiceEagerness;
  voiceTurnMode: VoiceTurnMode;
  voiceSttProvider: VoiceSttProvider;
  voiceRuntime: VoiceRuntime;
  voiceTurnTimeoutSecs: number;
  llmModel: string;
  conversationConfig?: {
    turn: {
      turnEagerness: TurnEagerness;
      turnTimeout: number;
      spellingPatience: SpellingPatience;
    };
    tts: {
      voiceId: string;
      stability: number;
      speed: number;
      similarityBoost: number;
    };
    agent: {
      prompt: {
        prompt: string;
        temperature: number;
        llm?: string;
      };
      firstMessage: string;
    };
    conversation: {
      maxDurationSeconds: number;
    };
  };
}

const initialFormState = {
  // Basic
  name: '',
  description: '',
  status: AgentStatus.Draft,
  accessCode: '',
  team: null as number | null,

  // Exam
  examTitle: '',
  examInstructions: '',
  defaultMaxAttempts: 1,

  // AI Config
  systemPrompt: '',
  firstMessage: '',
  voiceId: '',
  voiceProvider: VoiceProvider.MistralVoice,
  language: 'en',
  temperature: 0.7,
  maxDurationSeconds: 1800,

  // Mistral advanced (sensible defaults)
  voiceEagerness: VoiceEagerness.Normal,
  voiceTurnMode: VoiceTurnMode.Auto,
  voiceSttProvider: VoiceSttProvider.Mistral,
  voiceRuntime: VoiceRuntime.Pipeline,
  voiceTurnTimeoutSecs: 7,
  brainModel: DEFAULT_BRAIN_MODEL,

  // Advanced - Turn
  turnEagerness: TurnEagerness.Normal,
  turnTimeout: 7,
  spellingPatience: SpellingPatience.Auto,

  // Advanced - TTS
  ttsStability: 0.5,
  ttsSpeed: 1.0,
  ttsSimilarityBoost: 0.75,

  // Advanced - LLM
  llmModel: '',
};

const initialValidationState = {
  touched: {} as VoiceAgentTouchedState,
  errors: {} as VoiceAgentErrorState,
};

const validateFieldValue = (field: VoiceAgentValidationField, value: string): string => {
  switch (field) {
    case 'name':
      return !value.trim() ? 'Agent name is required' : '';
    case 'systemPrompt':
      return !value.trim() ? 'System prompt is required' : '';
    default:
      return '';
  }
};

export const useVoiceAgentFormStore = create<VoiceAgentFormState>((set, get) => ({
  isSubmitting: false,
  showAdvanced: false,
  ...initialFormState,
  ...initialValidationState,

  setSubmitting: (submitting: boolean) => set({ isSubmitting: submitting }),

  toggleAdvanced: () => set(state => ({ showAdvanced: !state.showAdvanced })),

  setShowAdvanced: (show: boolean) => set({ showAdvanced: show }),

  updateField: (field, value) => {
    const nextState: Partial<VoiceAgentFormState> = { [field]: value };

    if (typeof value === 'string' && isValidationField(field as string)) {
      nextState.errors = {
        ...get().errors,
        [field]: validateFieldValue(field as VoiceAgentValidationField, value),
      };
    }

    set(state => ({
      ...state,
      ...nextState,
    }));
  },

  updateNumericField: (field: VoiceAgentNumericField, value: number) => {
    set({ [field]: value });
  },

  initNewAgent: () =>
    set({
      isSubmitting: false,
      showAdvanced: false,
      ...initialFormState,
      ...initialValidationState,
    }),

  initEditAgent: (agent: VoiceAgent) => {
    const config = agent.conversationConfig;
    set({
      isSubmitting: false,
      showAdvanced: !!config,

      // Basic
      name: agent.name || '',
      description: agent.description || '',
      status: agent.status || AgentStatus.Draft,
      accessCode: agent.accessCodeForAdmin || '',
      team: agent.team ?? null,

      // Exam
      examTitle: agent.examTitle || '',
      examInstructions: agent.examInstructions || '',
      defaultMaxAttempts: agent.defaultMaxAttempts ?? 1,

      // AI Config
      systemPrompt: agent.systemPrompt || '',
      firstMessage: agent.firstMessage || '',
      voiceId: agent.voiceId || '',
      voiceProvider: agent.voiceProvider || VoiceProvider.MistralVoice,
      language: agent.language || 'en',
      temperature: agent.temperature ?? 0.7,
      maxDurationSeconds: agent.maxDurationSeconds ?? 1800,

      // Mistral advanced
      voiceEagerness: agent.voiceEagerness ?? VoiceEagerness.Normal,
      voiceTurnMode: agent.voiceTurnMode ?? VoiceTurnMode.Auto,
      voiceSttProvider: agent.voiceSttProvider ?? VoiceSttProvider.Mistral,
      voiceRuntime: agent.voiceRuntime ?? VoiceRuntime.Pipeline,
      voiceTurnTimeoutSecs: agent.voiceTurnTimeoutSecs ?? 7,
      brainModel: agent.llmModel || DEFAULT_BRAIN_MODEL,

      // Advanced - Turn
      turnEagerness: config?.turn?.turnEagerness ?? TurnEagerness.Normal,
      turnTimeout: config?.turn?.turnTimeout ?? 7,
      spellingPatience: config?.turn?.spellingPatience ?? SpellingPatience.Auto,

      // Advanced - TTS
      ttsStability: config?.tts?.stability ?? 0.5,
      ttsSpeed: config?.tts?.speed ?? 1.0,
      ttsSimilarityBoost: config?.tts?.similarityBoost ?? 0.75,

      // Advanced - LLM
      llmModel: config?.agent?.prompt?.llm ?? '',

      ...initialValidationState,
    });
  },

  resetForm: () =>
    set({
      isSubmitting: false,
      showAdvanced: false,
      ...initialFormState,
      ...initialValidationState,
    }),

  setFieldTouched: (field: VoiceAgentValidationField, touched: boolean) => {
    set(state => ({
      touched: {
        ...state.touched,
        [field]: touched,
      },
    }));
  },

  validateForm: (): boolean => {
    const state = get();
    const newErrors: VoiceAgentErrorState = {};

    newErrors.name = validateFieldValue('name', state.name);
    newErrors.systemPrompt = validateFieldValue('systemPrompt', state.systemPrompt);

    set({ errors: newErrors });

    return !Object.values(newErrors).some(error => error !== '');
  },

  getFormData: (): VoiceAgentFormData => {
    const state = get();

    const baseData: VoiceAgentFormData = {
      name: state.name,
      description: state.description,
      status: state.status,
      ...(state.accessCode.trim() && { accessCode: state.accessCode.trim() }),
      ...(state.team !== null && { team: state.team }),
      examTitle: state.examTitle,
      examInstructions: state.examInstructions,
      defaultMaxAttempts: state.defaultMaxAttempts,
      systemPrompt: state.systemPrompt,
      firstMessage: state.firstMessage,
      voiceId: state.voiceId,
      voiceProvider: state.voiceProvider,
      language: state.language,
      temperature: state.temperature,
      maxDurationSeconds: state.maxDurationSeconds,
      voiceEagerness: state.voiceEagerness,
      voiceTurnMode: state.voiceTurnMode,
      voiceSttProvider: state.voiceSttProvider,
      voiceRuntime: state.voiceRuntime,
      voiceTurnTimeoutSecs: state.voiceTurnTimeoutSecs,
      llmModel: state.brainModel,
    };

    // Only include conversationConfig if advanced settings are shown
    if (state.showAdvanced) {
      baseData.conversationConfig = {
        turn: {
          turnEagerness: state.turnEagerness,
          turnTimeout: state.turnTimeout,
          spellingPatience: state.spellingPatience,
        },
        tts: {
          voiceId: state.voiceId,
          stability: state.ttsStability,
          speed: state.ttsSpeed,
          similarityBoost: state.ttsSimilarityBoost,
        },
        agent: {
          prompt: {
            prompt: state.systemPrompt,
            temperature: state.temperature,
            ...(state.llmModel && { llm: state.llmModel }),
          },
          firstMessage: state.firstMessage,
        },
        conversation: {
          maxDurationSeconds: state.maxDurationSeconds,
        },
      };
    }

    return baseData;
  },
}));
