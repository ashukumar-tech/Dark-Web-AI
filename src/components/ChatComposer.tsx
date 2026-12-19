import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  ChevronDown,
  ChevronUp,
  Globe,
  Mic,
  MicOff,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Shield,
  SlidersHorizontal,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { matchSystemPromptPresetId, SYSTEM_PROMPT_PRESETS } from '../lib/storage';
import { ModelInfo, RuntimeMode, SavedModelProfile } from '../types/chat';
import { SoundwaveVisualizer } from './SoundwaveVisualizer';

interface ChatComposerProps {
  input: string;
  onInputChange: (value: string) => void;
  systemPrompt: string;
  defaultSystemPrompt: string;
  onSystemPromptChange: (value: string) => void;
  runtimeMode: RuntimeMode;
  onRuntimeModeChange: (mode: RuntimeMode) => void;
  webSearchEnabled: boolean;
  onToggleWebSearch: () => void;
  autoVoiceOutput: boolean;
  onToggleAutoVoiceOutput: () => void;
  sttSupported: boolean;
  ttsSupported: boolean;
  isListening: boolean;
  interimTranscript: string;
  speechError: string | null;
  micLevels: number[];
  isSpeaking: boolean;
  isSpeechPaused: boolean;
  ttsLevels: number[];
  onToggleListening: () => void;
  onStopListening: () => void;
  onPauseSpeech: () => void;
  onResumeSpeech: () => void;
  onStopSpeech: () => void;
  onClearSpeechError: () => void;
  isStreaming: boolean;
  onSend: () => void;
  onStop: () => void;
  currentModel: string;
  availableModels: ModelInfo[];
  onModelChange: (modelId: string) => void;
  savedModels: SavedModelProfile[];
  activeProfileId: string | null;
  onSelectSavedProfile: (profileId: string) => void;
  onOpenModelsManager: (tab?: 'models' | 'cline') => void;
  onOpenPromptTemplates: () => void;
}

export const ChatComposer: React.FC<ChatComposerProps> = ({
  input,
  onInputChange,
  systemPrompt,
  defaultSystemPrompt,
  onSystemPromptChange,
  runtimeMode,
  onRuntimeModeChange,
  webSearchEnabled,
  onToggleWebSearch,
  autoVoiceOutput,
  onToggleAutoVoiceOutput,
  sttSupported,
  ttsSupported,
  isListening,
  interimTranscript,
  speechError,
  micLevels,
  isSpeaking,
  isSpeechPaused,
  ttsLevels,
  onToggleListening,
  onStopListening,
  onPauseSpeech,
  onResumeSpeech,
  onStopSpeech,
  onClearSpeechError,
  isStreaming,
  onSend,
  onStop,
  currentModel,
  availableModels,
  onModelChange,
  savedModels,
  activeProfileId,
  onSelectSavedProfile,
  onOpenModelsManager,
  onOpenPromptTemplates,
}) => {
  const [systemExpanded, setSystemExpanded] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, [input]);

  const triggerSend = () => {
    if (isListening) {
      onStopListening();
    }
    if (!isStreaming && input.trim()) {
      onSend();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      triggerSend();
    }
  };

  const isCustomSystem = systemPrompt.trim() !== defaultSystemPrompt.trim();
  const activePresetId = matchSystemPromptPresetId(systemPrompt);

  const handlePresetChange = (presetId: string) => {
    const preset = SYSTEM_PROMPT_PRESETS.find((p) => p.id === presetId);
    if (preset) {
      onSystemPromptChange(preset.prompt);
    }
  };

  const showVoiceStrip = isListening || isSpeaking || Boolean(speechError);
  const activeCompactSoundwaveMode = isListening
    ? 'listening'
    : isSpeaking
    ? isSpeechPaused
      ? 'paused'
      : 'speaking'
    : 'idle';
  const activeCompactLevels = isListening ? micLevels : ttsLevels;

  return (
    <div className="shrink-0 border-t border-zinc-800/70 bg-[#08090C]/95 px-4 py-3 sm:px-6 sm:py-4">
      <div className="mx-auto w-full max-w-3xl space-y-2.5">
        {/* Quiet System Prompt Strip */}
        <div className="rounded-lg border border-zinc-800/70 bg-[#09090B]/90">
          <div className="flex items-center justify-between gap-2 px-3 py-1.5">
            <button
              type="button"
              onClick={() => setSystemExpanded((prev) => !prev)}
              aria-expanded={systemExpanded}
              className="flex min-w-0 flex-1 items-center gap-2 text-left text-xs text-zinc-400 transition-colors hover:text-zinc-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D48] rounded"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 shrink-0 text-[#E11D48]" />
              <span className="font-medium text-zinc-300 whitespace-nowrap shrink-0">
                System
              </span>
              {!systemExpanded && (
                <span className="truncate text-zinc-500">
                  {systemPrompt.trim() || 'None'}
                </span>
              )}
              {systemExpanded ? (
                <ChevronUp className="ml-auto h-3.5 w-3.5 shrink-0 text-zinc-500" />
              ) : (
                <ChevronDown className="ml-auto h-3.5 w-3.5 shrink-0 text-zinc-500" />
              )}
            </button>

            <div className="flex items-center gap-1.5 shrink-0">
              <select
                value={activePresetId}
                onChange={(e) => handlePresetChange(e.target.value)}
                aria-label="Select system persona preset"
                className="max-w-[165px] truncate rounded border border-zinc-800 bg-[#08090C] px-2 py-0.5 text-[11px] font-medium text-zinc-300 transition-colors hover:border-zinc-700 focus:border-zinc-700 focus:outline-none focus:ring-1 focus:ring-[#E11D48]"
              >
                {activePresetId === 'custom' && (
                  <option value="custom" disabled>
                    Custom Persona
                  </option>
                )}
                {SYSTEM_PROMPT_PRESETS.map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {preset.label}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={onOpenPromptTemplates}
                title="Browse cybersecurity & pentesting prompt templates"
                className="inline-flex items-center gap-1 rounded border border-zinc-800 bg-[#08090C] px-2 py-0.5 text-[11px] font-medium text-zinc-300 transition-colors hover:border-[#E11D48]/60 hover:text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#E11D48] whitespace-nowrap shrink-0"
              >
                <Shield className="h-3 w-3 text-[#E11D48]" />
                <span>Templates</span>
              </button>

              {systemExpanded && isCustomSystem && (
                <button
                  type="button"
                  onClick={() => onSystemPromptChange(defaultSystemPrompt)}
                  className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-zinc-100 whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>

          {systemExpanded && (
            <div className="border-t border-zinc-800/80 p-2.5">
              <textarea
                value={systemPrompt}
                onChange={(e) => onSystemPromptChange(e.target.value)}
                rows={2}
                placeholder="Enter a system instruction for this conversation..."
                aria-label="System prompt"
                className="w-full resize-none rounded-md border border-zinc-800 bg-[#08090C] px-2.5 py-2 text-xs leading-relaxed text-zinc-200 placeholder:text-zinc-600 focus:border-zinc-700 focus:outline-none focus:ring-1 focus:ring-[#E11D48]"
              />
            </div>
          )}
        </div>

        {/* Main Message Input */}
        <div className="rounded-xl border border-zinc-800/90 bg-[#09090B]/95 p-3 transition-colors focus-within:border-zinc-700">
          {/* Active Voice Input / Narration Soundwave Strip */}
          {showVoiceStrip && (
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800/70 pb-2 px-1">
              {isListening ? (
                <>
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <SoundwaveVisualizer
                      mode="listening"
                      levels={micLevels}
                      barCount={14}
                      size="md"
                    />
                    <div className="min-w-0 flex-1">
                      <span className="text-xs font-medium text-rose-200">
                        Listening
                      </span>
                      {interimTranscript && (
                        <span className="ml-2 truncate text-xs text-zinc-400">
                          {interimTranscript}
                        </span>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onStopListening}
                    className="inline-flex h-7 items-center gap-1.5 rounded-md border border-[#E11D48]/60 bg-[#E11D48]/15 px-2.5 text-xs font-medium text-rose-200 transition-colors hover:bg-[#E11D48]/25 whitespace-nowrap shrink-0"
                  >
                    <Square className="h-3 w-3 fill-current text-[#E11D48]" />
                    <span>Stop Mic</span>
                  </button>
                </>
              ) : isSpeaking ? (
                <>
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <SoundwaveVisualizer
                      mode={isSpeechPaused ? 'paused' : 'speaking'}
                      levels={ttsLevels}
                      barCount={14}
                      size="md"
                    />
                    <span className="text-xs font-medium text-zinc-200 truncate">
                      {isSpeechPaused ? 'Narration paused' : 'Narrating response'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={isSpeechPaused ? onResumeSpeech : onPauseSpeech}
                      className="inline-flex h-7 items-center gap-1.5 rounded-md border border-zinc-700 bg-[#08090C] px-2.5 text-xs font-medium text-zinc-200 transition-colors hover:border-zinc-600 hover:text-white whitespace-nowrap shrink-0"
                    >
                      {isSpeechPaused ? (
                        <>
                          <Play className="h-3 w-3" />
                          <span>Resume</span>
                        </>
                      ) : (
                        <>
                          <Pause className="h-3 w-3" />
                          <span>Pause</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={onStopSpeech}
                      className="inline-flex h-7 items-center gap-1.5 rounded-md border border-[#E11D48]/60 bg-[#E11D48]/15 px-2.5 text-xs font-medium text-rose-200 transition-colors hover:bg-[#E11D48]/25 whitespace-nowrap shrink-0"
                    >
                      <Square className="h-3 w-3 fill-current text-[#E11D48]" />
                      <span>Stop</span>
                    </button>
                  </div>
                </>
              ) : (
                <div className="flex w-full items-center justify-between gap-2 text-xs text-rose-200">
                  <span className="truncate">{speechError}</span>
                  <button
                    type="button"
                    onClick={onClearSpeechError}
                    aria-label="Dismiss voice notice"
                    className="rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white shrink-0"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>
          )}

          <textarea
            ref={textareaRef}
            value={input}
            onChange={(e) => onInputChange(e.target.value)}
            onKeyDown={handleKeyDown}
            rows={1}
            placeholder={
              isListening ? 'Speak now — transcribing live...' : 'Message Dark Web AI...'
            }
            aria-label="Message input"
            className="max-h-[200px] min-h-[40px] w-full resize-none bg-transparent px-1.5 py-1 text-[15px] leading-relaxed text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
          />

          <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-zinc-800/60 pt-2.5">
            <div className="flex min-w-0 flex-wrap items-center gap-1.5">
              <select
                value={runtimeMode}
                onChange={(e) => onRuntimeModeChange(e.target.value as RuntimeMode)}
                aria-label="Select runtime mode"
                className="h-7 rounded-md border border-zinc-800/90 bg-[#08090C] px-2 text-xs font-medium text-zinc-200 transition-colors hover:border-zinc-700 focus:border-zinc-700 focus:outline-none focus:ring-1 focus:ring-[#E11D48]"
              >
                <option value="demo">Demo</option>
                <option value="builtin">Built-in AI</option>
                <option value="custom">Custom /v1</option>
              </select>

              <button
                type="button"
                onClick={onToggleWebSearch}
                aria-pressed={webSearchEnabled}
                title={
                  webSearchEnabled
                    ? 'Web Search grounding enabled for real-time threat intelligence & live queries'
                    : 'Enable Web Search grounding for real-time threat intelligence & live queries'
                }
                className={`inline-flex h-7 items-center gap-1.5 rounded-md border px-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D48] whitespace-nowrap shrink-0 ${
                  webSearchEnabled
                    ? 'border-[#E11D48]/60 bg-[#E11D48]/15 text-rose-200'
                    : 'border-zinc-800/90 bg-[#08090C] text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                }`}
              >
                <Globe className={`h-3.5 w-3.5 ${webSearchEnabled ? 'text-[#E11D48]' : ''}`} />
                <span className="hidden sm:inline">Search</span>
              </button>

              <button
                type="button"
                onClick={onToggleAutoVoiceOutput}
                disabled={!ttsSupported}
                aria-pressed={autoVoiceOutput}
                title={
                  !ttsSupported
                    ? 'Voice narration is not supported in this browser'
                    : autoVoiceOutput
                    ? 'Auto-narrate assistant responses enabled'
                    : 'Auto-narrate assistant responses'
                }
                className={`inline-flex h-7 items-center gap-1.5 rounded-md border px-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D48] disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0 ${
                  autoVoiceOutput
                    ? 'border-[#E11D48]/60 bg-[#E11D48]/15 text-rose-200'
                    : 'border-zinc-800/90 bg-[#08090C] text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                }`}
              >
                {autoVoiceOutput ? (
                  <Volume2 className="h-3.5 w-3.5 text-[#E11D48]" />
                ) : (
                  <VolumeX className="h-3.5 w-3.5" />
                )}
                <span className="hidden sm:inline">Voice</span>
              </button>

              {availableModels.length > 0 || savedModels.length > 0 ? (
                <select
                  value={
                    runtimeMode === 'custom' && activeProfileId
                      ? `profile:${activeProfileId}`
                      : `model:${currentModel}`
                  }
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val.startsWith('profile:')) {
                      onSelectSavedProfile(val.slice(8));
                    } else if (val.startsWith('model:')) {
                      onModelChange(val.slice(6));
                    }
                  }}
                  aria-label="Select active model or saved profile"
                  className="max-w-[145px] sm:max-w-[190px] truncate rounded-md border border-zinc-800 bg-[#08090C] px-2 py-1 font-mono text-xs text-zinc-300 focus:border-zinc-700 focus:outline-none focus:ring-1 focus:ring-[#E11D48]"
                >
                  {savedModels.length > 0 && (
                    <optgroup label="Saved Custom Models">
                      {savedModels.map((profile) => (
                        <option key={profile.id} value={`profile:${profile.id}`}>
                          {profile.label} ({profile.modelId})
                        </option>
                      ))}
                    </optgroup>
                  )}
                  <optgroup label="Active Runtime">
                    {!availableModels.some((m) => m.id === currentModel) &&
                      currentModel &&
                      !(runtimeMode === 'custom' && activeProfileId) && (
                        <option value={`model:${currentModel}`}>{currentModel}</option>
                      )}
                    {availableModels.map((m) => (
                      <option key={m.id} value={`model:${m.id}`}>
                        {m.id}
                      </option>
                    ))}
                  </optgroup>
                </select>
              ) : (
                <span className="truncate font-mono text-xs text-zinc-400">
                  {currentModel || 'No model set'}
                </span>
              )}

              <button
                type="button"
                onClick={() => onOpenModelsManager('models')}
                title="Add multiple models or configure Cline VS Code extension"
                className="inline-flex h-7 items-center gap-1 rounded-md border border-zinc-800 bg-[#08090C] px-2 text-xs font-medium text-zinc-300 transition-colors hover:border-zinc-700 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D48] whitespace-nowrap shrink-0"
              >
                <Plus className="h-3.5 w-3.5 text-[#E11D48]" />
                <span className="hidden md:inline">Models</span>
              </button>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div
                className="hidden sm:flex items-center px-1"
                aria-hidden="true"
              >
                <SoundwaveVisualizer
                  mode={activeCompactSoundwaveMode}
                  levels={activeCompactLevels}
                  barCount={5}
                  size="sm"
                />
              </div>

              <button
                type="button"
                onClick={onToggleListening}
                disabled={!sttSupported || isStreaming}
                aria-pressed={isListening}
                aria-label={isListening ? 'Stop voice input' : 'Start voice input'}
                title={
                  !sttSupported
                    ? 'Speech recognition is unavailable in this browser'
                    : isListening
                    ? 'Stop voice input'
                    : 'Dictate message with microphone'
                }
                className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D48] disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0 ${
                  isListening
                    ? 'border-[#E11D48] bg-[#E11D48]/20 text-rose-100'
                    : 'border-zinc-800 bg-[#08090C] text-zinc-300 hover:border-zinc-700 hover:text-white'
                }`}
              >
                {isListening ? (
                  <>
                    <MicOff className="h-3.5 w-3.5 text-[#E11D48]" />
                    <span className="hidden sm:inline">Listening</span>
                  </>
                ) : (
                  <>
                    <Mic className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Speak</span>
                  </>
                )}
              </button>

              {isStreaming ? (
                <button
                  type="button"
                  onClick={onStop}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#E11D48]/60 bg-[#E11D48]/15 px-3 text-xs font-medium text-rose-200 transition-colors hover:bg-[#E11D48]/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D48] whitespace-nowrap shrink-0"
                >
                  <Square className="h-3 w-3 fill-current text-[#E11D48]" />
                  <span>Stop</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={triggerSend}
                  disabled={!input.trim()}
                  aria-label="Send message"
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#E11D48] px-3.5 text-xs font-medium text-white transition-colors hover:bg-[#BE123C] disabled:cursor-not-allowed disabled:bg-zinc-800 disabled:text-zinc-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white whitespace-nowrap shrink-0"
                >
                  <span>Send</span>
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
