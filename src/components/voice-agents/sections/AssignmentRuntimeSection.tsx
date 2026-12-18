import React from 'react';

import { AudioLines, Workflow } from 'lucide-react';

import { useKokoroVoices, useVoiceBrainModels } from '@/hooks/queries/useVoiceAgents';

import { useVoiceAgentFormStore } from '@/stores/forms/voiceAgentFormStore';

import { cn } from '@/lib/utils';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Slider } from '@/components/ui/slider';

import {
  VoiceEagerness,
  VoiceProvider,
  VoiceRuntime,
  VoiceSttProvider,
  VoiceTurnMode,
} from '@/types/voiceAgent';

interface AssignmentRuntimeSectionProps {
  viewOnly?: boolean;
}

interface Choice<T extends string> {
  value: T;
  title: string;
  description: string;
  icon?: React.ElementType;
}

const RUNTIMES: Choice<VoiceRuntime>[] = [
  {
    value: VoiceRuntime.Pipeline,
    title: 'Standard',
    description: 'Separate speech-to-text, brain model and voice, with backup speech recognition.',
    icon: Workflow,
  },
  {
    value: VoiceRuntime.GeminiLive,
    title: 'Gemini Live',
    description: 'One Google model listens, thinks and speaks. Preview, and costs more per minute.',
    icon: AudioLines,
  },
];

const STT_ENGINES: Choice<VoiceSttProvider>[] = [
  { value: VoiceSttProvider.Mistral, title: 'Voxtral', description: 'Mistral realtime' },
  { value: VoiceSttProvider.Gemini, title: 'Gemini', description: 'Google realtime' },
];

const TURN_MODES: Choice<VoiceTurnMode>[] = [
  {
    value: VoiceTurnMode.Auto,
    title: 'Automatic',
    description: 'The agent hears when the student stops talking.',
  },
  {
    value: VoiceTurnMode.PushToTalk,
    title: 'Push to talk',
    description: 'The student presses Talk to start and to finish.',
  },
];

const DEFAULT_VOICE = 'default';

function ChoiceCards<T extends string>({
  label,
  choices,
  value,
  onChange,
  disabled,
}: {
  label: string;
  choices: Choice<T>[];
  value: T;
  onChange: (value: T) => void;
  disabled: boolean;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="grid gap-3 sm:grid-cols-2">
      {choices.map(choice => {
        const selected = choice.value === value;
        const Icon = choice.icon;
        return (
          <button
            key={choice.value}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={disabled}
            onClick={() => onChange(choice.value)}
            className={cn(
              'flex items-start gap-3 rounded-lg border p-4 text-left transition-colors',
              'focus-visible:ring-ring focus-visible:ring-2 focus-visible:outline-none',
              'disabled:cursor-not-allowed disabled:opacity-60',
              selected ? 'border-primary bg-primary/5' : 'hover:bg-muted/50'
            )}
          >
            {Icon && <Icon className="text-muted-foreground mt-0.5 size-5 shrink-0" />}
            <span className="min-w-0 flex-1 space-y-1">
              <span className="text-foreground block text-sm font-medium">{choice.title}</span>
              <span className="text-muted-foreground block text-xs">{choice.description}</span>
            </span>
            <span
              aria-hidden
              className={cn(
                'mt-0.5 size-4 shrink-0 rounded-full border',
                selected ? 'border-primary border-[5px]' : 'border-muted-foreground/40'
              )}
            />
          </button>
        );
      })}
    </div>
  );
}

const Group: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <section className="space-y-5 border-t pt-6 first:border-t-0 first:pt-0">
    <h3 className="text-muted-foreground text-xs font-medium tracking-wide uppercase">{title}</h3>
    {children}
  </section>
);

export const AssignmentRuntimeSection: React.FC<AssignmentRuntimeSectionProps> = ({
  viewOnly = false,
}) => {
  const {
    voiceProvider,
    voiceRuntime,
    voiceSttProvider,
    voiceId,
    voiceEagerness,
    voiceTurnMode,
    voiceTurnTimeoutSecs,
    brainModel,
    updateField,
    updateNumericField,
  } = useVoiceAgentFormStore();

  const isMistral = voiceProvider === VoiceProvider.MistralVoice;
  const isStandard = voiceRuntime === VoiceRuntime.Pipeline;
  const { data: brainModels, isLoading: brainModelsLoading } = useVoiceBrainModels(
    isMistral && isStandard
  );
  const { data: kokoroVoices, isLoading: kokoroVoicesLoading } = useKokoroVoices(
    isMistral && isStandard
  );

  if (!isMistral) return null;

  const knownBrainModel = brainModels?.models.some(model => model.id === brainModel);
  // voiceId can hold an old value from another voice provider; that plays as the default voice.
  const selectedVoice = kokoroVoices?.voices.some(voice => voice.id === voiceId)
    ? voiceId
    : DEFAULT_VOICE;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Assignment Runtime</CardTitle>
        <CardDescription>How the examiner listens, thinks and speaks.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <Group title="Runtime">
          <ChoiceCards
            label="Runtime"
            choices={RUNTIMES}
            value={voiceRuntime}
            onChange={value => updateField('voiceRuntime', value)}
            disabled={viewOnly}
          />
        </Group>

        {isStandard && (
          <Group title="Listening, thinking and speaking">
            <div className="space-y-2">
              <Label>Speech-to-text</Label>
              <ChoiceCards
                label="Speech-to-text"
                choices={STT_ENGINES}
                value={voiceSttProvider}
                onChange={value => updateField('voiceSttProvider', value)}
                disabled={viewOnly}
              />
              <p className="text-muted-foreground text-xs">
                Compare both in the Speech-to-Text Lab. Backup recognition takes over if either
                stops responding.
              </p>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Brain model</Label>
                <Select
                  value={brainModel}
                  onValueChange={value => updateField('brainModel', value)}
                  disabled={viewOnly || brainModelsLoading}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder={brainModelsLoading ? 'Loading models…' : undefined} />
                  </SelectTrigger>
                  <SelectContent>
                    {brainModels?.models.map(model => (
                      <SelectItem key={model.id} value={model.id}>
                        {model.label} — {model.provider}
                      </SelectItem>
                    ))}
                    {!knownBrainModel && <SelectItem value={brainModel}>{brainModel}</SelectItem>}
                  </SelectContent>
                </Select>
                <p className="text-muted-foreground text-xs">
                  Writes the replies. Falls back to the next model if it stalls.
                </p>
              </div>

              <div className="space-y-2">
                <Label>Examiner voice</Label>
                <Select
                  value={selectedVoice}
                  onValueChange={value =>
                    updateField('voiceId', value === DEFAULT_VOICE ? '' : value)
                  }
                  disabled={viewOnly || kokoroVoicesLoading}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={DEFAULT_VOICE}>Default</SelectItem>
                    {kokoroVoices?.voices.map(voice => (
                      <SelectItem key={voice.id} value={voice.id}>
                        {voice.label} — {voice.gender}, {voice.accent}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-muted-foreground text-xs">The voice students hear.</p>
              </div>
            </div>
          </Group>
        )}

        <Group title="Conversation">
          <div className="space-y-2">
            <Label>Turn taking</Label>
            <ChoiceCards
              label="Turn taking"
              choices={TURN_MODES}
              value={voiceTurnMode}
              onChange={value => updateField('voiceTurnMode', value)}
              disabled={viewOnly}
            />
            <p className="text-muted-foreground text-xs">
              Push to talk stops background noise from cutting students off. The exam timer keeps
              running either way.
            </p>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            {isStandard && (
              <div className="space-y-2">
                <Label>Eagerness</Label>
                <Select
                  value={voiceEagerness}
                  onValueChange={value => updateField('voiceEagerness', value as VoiceEagerness)}
                  disabled={viewOnly || voiceTurnMode === VoiceTurnMode.PushToTalk}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={VoiceEagerness.Low}>Low — waits longer</SelectItem>
                    <SelectItem value={VoiceEagerness.Normal}>Normal</SelectItem>
                    <SelectItem value={VoiceEagerness.High}>High — jumps in quickly</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-muted-foreground text-xs">
                  How soon the agent replies after the student pauses.
                </p>
              </div>
            )}

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label>Turn timeout</Label>
                <span className="text-muted-foreground text-sm">{voiceTurnTimeoutSecs}s</span>
              </div>
              <Slider
                value={[voiceTurnTimeoutSecs]}
                onValueChange={([value]) => updateNumericField('voiceTurnTimeoutSecs', value)}
                min={3}
                max={20}
                step={1}
                disabled={viewOnly}
              />
              <p className="text-muted-foreground text-xs">
                Silence before the agent prompts the student (default 7s).
              </p>
            </div>
          </div>
        </Group>
      </CardContent>
    </Card>
  );
};

export default AssignmentRuntimeSection;
