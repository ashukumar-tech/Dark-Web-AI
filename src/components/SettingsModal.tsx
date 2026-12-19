import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Palette,
  RotateCcw,
  Trash2,
  Volume2,
  VolumeX,
  X,
  XCircle,
} from 'lucide-react';
import { buildEndpointUrl, testModelsEndpoint } from '../lib/openaiClient';
import {
  isSoundEffectsSupported,
  playMessageSend,
  playStreamComplete,
  playUiClick,
  setSoundEffectsMuted,
} from '../lib/soundEffects';
import { SPEECH_LANGUAGES } from '../lib/speech';
import { matchSystemPromptPresetId, SYSTEM_PROMPT_PRESETS } from '../lib/storage';
import {
  applyThemeToDocument,
  DEFAULT_THEME,
  NEON_ACCENT_PRESETS,
  normalizeHexColor,
  OLED_TINT_PRESETS,
} from '../lib/theme';
import { ApiSettings, ConnectionStatus, ModelInfo, ThemeSettings } from '../types/chat';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  settings: ApiSettings;
  onSaveSettings: (next: ApiSettings) => void;
  onConnectionTested: (status: ConnectionStatus, models: ModelInfo[]) => void;
  onClearAllChats: () => void;
  sessionCount: number;
  availableVoices: SpeechSynthesisVoice[];
  onOpenModelsManager: (tab?: 'models' | 'cline') => void;
  onOpenPromptTemplates: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  onClose,
  settings,
  onSaveSettings,
  onConnectionTested,
  onClearAllChats,
  sessionCount,
  availableVoices,
  onOpenModelsManager,
  onOpenPromptTemplates,
}) => {
  const [draft, setDraft] = useState<ApiSettings>(settings);
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testFeedback, setTestFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [discoveredModels, setDiscoveredModels] = useState<ModelInfo[]>([]);
  const [confirmClear, setConfirmClear] = useState(false);
  const [hexInput, setHexInput] = useState(settings.theme.accentColor);

  useEffect(() => {
    if (open) {
      setDraft(settings);
      setHexInput(settings.theme.accentColor);
      setTestFeedback(null);
      setConfirmClear(false);
    }
  }, [open, settings]);

  const handleCancel = () => {
    applyThemeToDocument(settings.theme);
    setSoundEffectsMuted(settings.soundEffectsMuted);
    onClose();
  };

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        applyThemeToDocument(settings.theme);
        setSoundEffectsMuted(settings.soundEffectsMuted);
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose, settings.theme, settings.soundEffectsMuted]);

  if (!open) return null;

  const updateDraftTheme = (nextTheme: ThemeSettings) => {
    setDraft((prev) => ({ ...prev, theme: nextTheme }));
    setHexInput(nextTheme.accentColor);
    applyThemeToDocument(nextTheme);
  };

  const handleTest = async () => {
    setTesting(true);
    setTestFeedback(null);
    const result = await testModelsEndpoint(draft);
    setTesting(false);
    onConnectionTested(result.status, result.models);

    if (result.ok) {
      setDiscoveredModels(result.models);
      if (result.models.length > 0 && !draft.model.trim()) {
        setDraft((prev) => ({ ...prev, model: result.models[0].id }));
      }
      setTestFeedback({
        ok: true,
        message: `Connected · ${result.models.length} ${
          result.models.length === 1 ? 'model' : 'models'
        } available from ${result.resolvedUrl}`,
      });
    } else {
      setTestFeedback({
        ok: false,
        message: result.error || `Failed to reach ${result.resolvedUrl}`,
      });
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSettings(draft);
    onClose();
  };

  const resolvedModelsUrl =
    draft.runtimeMode === 'demo'
      ? 'demo://local-simulator/v1/models'
      : draft.runtimeMode === 'builtin'
      ? '/api/health (Built-in AI)'
      : buildEndpointUrl(draft.baseUrl, '/models');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
    >
      <div
        className="fixed inset-0 bg-black/75 backdrop-blur-xs"
        onClick={handleCancel}
        aria-hidden="true"
      />

      <div className="relative z-10 flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-xl border border-zinc-800 bg-[#09090B]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-4">
          <div>
            <h2
              id="settings-modal-title"
              className="font-display text-base font-semibold text-white"
            >
              Endpoint & Workspace Settings
            </h2>
            <p className="mt-0.5 text-xs text-zinc-400">
              Dark Web AI by{' '}
              <a
                href="https://arnzo.com"
                target="_blank"
                rel="noopener noreferrer"
                className="text-rose-400 hover:text-rose-300"
              >
                arnzo.com
              </a>{' '}
              · Connect any OpenAI-compatible API or use Demo mode.
            </p>
          </div>
          <button
            type="button"
            onClick={handleCancel}
            aria-label="Close settings"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D48]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 space-y-5 overflow-y-auto p-5">
          {/* Mode Segmented Toggle */}
          <div>
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="block text-xs font-medium text-zinc-300">
                Runtime Mode
              </span>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenModelsManager('models');
                }}
                className="text-[11px] font-medium text-rose-400 hover:text-rose-300 whitespace-nowrap"
              >
                Manage Saved Models &amp; Cline Bridge
              </button>
            </div>
            <div className="grid grid-cols-3 gap-1 rounded-lg border border-zinc-800 bg-[#08090C] p-1">
              <button
                type="button"
                onClick={() => {
                  setDraft((prev) => ({
                    ...prev,
                    runtimeMode: 'demo',
                    demoMode: true,
                    model:
                      prev.model && prev.model !== 'gemini-helium' && prev.model !== 'gemini-4-hydrogen'
                        ? prev.model
                        : 'cipherdesk-demo-70b',
                  }));
                  setTestFeedback(null);
                }}
                className={`rounded-md px-2.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                  draft.runtimeMode === 'demo'
                    ? 'bg-[#E11D48] text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Demo Mode
              </button>
              <button
                type="button"
                onClick={() => {
                  setDraft((prev) => ({
                    ...prev,
                    runtimeMode: 'builtin',
                    demoMode: false,
                    model:
                      prev.model === 'gemini-helium' || prev.model === 'gemini-4-hydrogen'
                        ? prev.model
                        : 'gemini-helium',
                  }));
                  setTestFeedback(null);
                }}
                className={`rounded-md px-2.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                  draft.runtimeMode === 'builtin'
                    ? 'bg-[#E11D48] text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Built-in AI
              </button>
              <button
                type="button"
                onClick={() => {
                  setDraft((prev) => ({
                    ...prev,
                    runtimeMode: 'custom',
                    demoMode: false,
                  }));
                  setTestFeedback(null);
                }}
                className={`rounded-md px-2.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                  draft.runtimeMode === 'custom'
                    ? 'bg-[#E11D48] text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Custom /v1 API
              </button>
            </div>
          </div>

          {/* Base URL + Presets */}
          <div className={draft.runtimeMode !== 'custom' ? 'opacity-60 space-y-2' : 'space-y-2'}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="base-url-input"
                className="block text-xs font-medium text-zinc-300"
              >
                Base URL
              </label>
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { label: 'Ollama', url: 'http://localhost:11434/v1' },
                  { label: 'LM Studio', url: 'http://localhost:1234/v1' },
                  { label: 'vLLM / llama.cpp', url: 'http://localhost:8000/v1' },
                  { label: 'Tunnel', url: 'https://your-node.trycloudflare.com/v1' },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    disabled={draft.runtimeMode !== 'custom'}
                    onClick={() => setDraft((prev) => ({ ...prev, baseUrl: preset.url }))}
                    className="rounded border border-zinc-800 bg-[#08090C] px-2 py-0.5 text-[11px] text-zinc-400 transition-colors hover:border-zinc-700 hover:text-zinc-100 disabled:cursor-not-allowed whitespace-nowrap"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
            <input
              id="base-url-input"
              type="url"
              disabled={draft.runtimeMode !== 'custom'}
              value={draft.baseUrl}
              onChange={(e) => setDraft((prev) => ({ ...prev, baseUrl: e.target.value }))}
              placeholder="http://localhost:11434/v1"
              className="w-full rounded-lg border border-zinc-800 bg-[#08090C] px-3 py-2 font-mono text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-zinc-700 focus:outline-none focus:ring-1 focus:ring-[#E11D48] disabled:cursor-not-allowed"
            />
            <p className="font-mono text-[11px] text-zinc-500 truncate">
              Models check: {resolvedModelsUrl}
            </p>
          </div>

          {/* API Key + Security Note */}
          <div className={`space-y-2.5 ${draft.runtimeMode !== 'custom' ? 'opacity-60' : ''}`}>
            <label
              htmlFor="api-key-input"
              className="block text-xs font-medium text-zinc-300"
            >
              API Key <span className="font-normal text-zinc-500">(optional for local servers)</span>
            </label>
            <div className="relative">
              <input
                id="api-key-input"
                type={showKey ? 'text' : 'password'}
                disabled={draft.runtimeMode !== 'custom'}
                value={draft.apiKey}
                onChange={(e) => setDraft((prev) => ({ ...prev, apiKey: e.target.value }))}
                placeholder="sk-..."
                autoComplete="off"
                className="w-full rounded-lg border border-zinc-800 bg-[#08090C] py-2 pr-10 pl-3 font-mono text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-zinc-700 focus:outline-none focus:ring-1 focus:ring-[#E11D48] disabled:cursor-not-allowed"
              />
              <button
                type="button"
                disabled={draft.runtimeMode !== 'custom'}
                onClick={() => setShowKey((prev) => !prev)}
                aria-label={showKey ? 'Hide API key' : 'Show API key'}
                className="absolute top-1/2 right-2.5 -translate-y-1/2 text-zinc-400 hover:text-zinc-200 disabled:opacity-40"
              >
                {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-xs text-zinc-300">
              <input
                type="checkbox"
                disabled={draft.runtimeMode !== 'custom'}
                checked={draft.persistApiKey}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, persistApiKey: e.target.checked }))
                }
                className="h-3.5 w-3.5 rounded border-zinc-700 bg-[#08090C] accent-[#E11D48]"
              />
              <span>Remember API key in localStorage across reloads</span>
            </label>

            {/* Client-Side Security Warning */}
            <div className="flex items-start gap-2.5 rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-xs text-amber-200/90">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <div className="space-y-0.5 leading-relaxed">
                <p className="font-medium text-amber-200">Client-side security notice</p>
                <p className="text-amber-200/80">
                  Browser <code className="font-mono text-amber-100">localStorage</code> is not
                  encrypted storage. Any script running in this origin can read stored values.
                  Leave persistence unchecked on shared machines to keep your key in memory for
                  this tab session only.
                </p>
              </div>
            </div>
          </div>

          {/* Model ID + Test /v1/models */}
          <div className="space-y-2.5">
            <div className="flex items-end gap-2">
              <div className="flex-1">
                <label
                  htmlFor="model-id-input"
                  className="mb-1.5 block text-xs font-medium text-zinc-300"
                >
                  Model ID
                </label>
                <input
                  id="model-id-input"
                  type="text"
                  value={draft.model}
                  onChange={(e) => setDraft((prev) => ({ ...prev, model: e.target.value }))}
                  placeholder="llama3.2:latest or gpt-4o-mini"
                  className="w-full rounded-lg border border-zinc-800 bg-[#08090C] px-3 py-2 font-mono text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-zinc-700 focus:outline-none focus:ring-1 focus:ring-[#E11D48]"
                />
              </div>

              <button
                type="button"
                onClick={handleTest}
                disabled={testing}
                className="inline-flex h-[34px] items-center gap-1.5 rounded-lg border border-zinc-700 bg-[#121318] px-3 text-xs font-medium text-zinc-100 transition-colors hover:border-zinc-600 hover:bg-zinc-800 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                {testing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>Test /v1/models</span>
              </button>
            </div>

            {discoveredModels.length > 0 && (
              <div>
                <label
                  htmlFor="discovered-models-select"
                  className="mb-1 block text-[11px] text-zinc-400"
                >
                  Discovered models
                </label>
                <select
                  id="discovered-models-select"
                  value={draft.model}
                  onChange={(e) => setDraft((prev) => ({ ...prev, model: e.target.value }))}
                  className="w-full rounded-lg border border-zinc-800 bg-[#08090C] px-3 py-1.5 font-mono text-xs text-zinc-200 focus:border-zinc-700 focus:outline-none focus:ring-1 focus:ring-[#E11D48]"
                >
                  {discoveredModels.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.id}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {testFeedback && (
              <div
                className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-xs ${
                  testFeedback.ok
                    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                    : 'border-[#E11D48]/40 bg-[#E11D48]/10 text-rose-200'
                }`}
              >
                {testFeedback.ok ? (
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                ) : (
                  <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#E11D48]" />
                )}
                <span className="break-all">{testFeedback.message}</span>
              </div>
            )}
          </div>

          {/* Temperature & Default System Prompt */}
          <div className="grid grid-cols-1 gap-4 border-t border-zinc-800/80 pt-4">
            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <label htmlFor="temperature-range" className="font-medium text-zinc-300">
                  Temperature
                </label>
                <span className="font-mono text-zinc-400 tabular-nums">
                  {draft.temperature.toFixed(1)}
                </span>
              </div>
              <input
                id="temperature-range"
                type="range"
                min={0}
                max={1.5}
                step={0.1}
                value={draft.temperature}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    temperature: Number(e.target.value),
                  }))
                }
                className="w-full accent-[#E11D48]"
              />
            </div>

            <div>
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="default-system-prompt"
                  className="block text-xs font-medium text-zinc-300"
                >
                  Default System Prompt (for new chats)
                </label>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      handleCancel();
                      onOpenPromptTemplates();
                    }}
                    className="text-[11px] font-medium text-rose-400 hover:text-rose-300 whitespace-nowrap"
                  >
                    Security Templates
                  </button>
                  <label
                    htmlFor="default-system-preset"
                    className="text-[11px] text-zinc-400 whitespace-nowrap"
                  >
                    Persona Preset
                  </label>
                  <select
                    id="default-system-preset"
                    value={matchSystemPromptPresetId(draft.defaultSystemPrompt)}
                    onChange={(e) => {
                      const preset = SYSTEM_PROMPT_PRESETS.find(
                        (p) => p.id === e.target.value
                      );
                      if (preset) {
                        setDraft((prev) => ({
                          ...prev,
                          defaultSystemPrompt: preset.prompt,
                        }));
                      }
                    }}
                    className="rounded-md border border-zinc-800 bg-[#08090C] px-2 py-1 text-xs text-zinc-200 focus:border-zinc-700 focus:outline-none focus:ring-1 focus:ring-[#E11D48]"
                  >
                    {matchSystemPromptPresetId(draft.defaultSystemPrompt) === 'custom' && (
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
                </div>
              </div>
              <textarea
                id="default-system-prompt"
                rows={3}
                value={draft.defaultSystemPrompt}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, defaultSystemPrompt: e.target.value }))
                }
                className="w-full resize-none rounded-lg border border-zinc-800 bg-[#08090C] px-3 py-2 text-xs leading-relaxed text-zinc-200 focus:border-zinc-700 focus:outline-none focus:ring-1 focus:ring-[#E11D48]"
              />
            </div>
          </div>

          {/* Voice Input & Narration */}
          <div className="space-y-3 border-t border-zinc-800/80 pt-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-zinc-300">
                Voice Input &amp; Narration
              </span>
              <label className="flex cursor-pointer items-center gap-2 text-xs text-zinc-300">
                <input
                  type="checkbox"
                  checked={draft.autoVoiceOutput}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      autoVoiceOutput: e.target.checked,
                    }))
                  }
                  className="h-3.5 w-3.5 rounded border-zinc-700 bg-[#08090C] accent-[#E11D48]"
                />
                <span>Auto-narrate replies</span>
              </label>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="voice-lang-select"
                  className="mb-1 block text-[11px] text-zinc-400"
                >
                  Speech Language
                </label>
                <select
                  id="voice-lang-select"
                  value={draft.voiceLang}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, voiceLang: e.target.value }))
                  }
                  className="w-full rounded-lg border border-zinc-800 bg-[#08090C] px-2.5 py-1.5 text-xs text-zinc-200 focus:border-zinc-700 focus:outline-none focus:ring-1 focus:ring-[#E11D48]"
                >
                  {SPEECH_LANGUAGES.map((lang) => (
                    <option key={lang.code || 'default'} value={lang.code}>
                      {lang.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="voice-name-select"
                  className="mb-1 block text-[11px] text-zinc-400"
                >
                  Narrator Voice
                </label>
                <select
                  id="voice-name-select"
                  value={draft.voiceName}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, voiceName: e.target.value }))
                  }
                  className="w-full truncate rounded-lg border border-zinc-800 bg-[#08090C] px-2.5 py-1.5 text-xs text-zinc-200 focus:border-zinc-700 focus:outline-none focus:ring-1 focus:ring-[#E11D48]"
                >
                  <option value="">System Default Voice</option>
                  {availableVoices.map((v) => (
                    <option key={`${v.name}-${v.lang}`} value={v.name}>
                      {v.name} ({v.lang})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between text-xs">
                <label htmlFor="voice-rate-range" className="text-[11px] text-zinc-400">
                  Narration Speed
                </label>
                <span className="font-mono text-[11px] text-zinc-300 tabular-nums">
                  {draft.voiceRate.toFixed(1)}x
                </span>
              </div>
              <input
                id="voice-rate-range"
                type="range"
                min={0.7}
                max={1.5}
                step={0.1}
                value={draft.voiceRate}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    voiceRate: Number(e.target.value),
                  }))
                }
                className="w-full accent-[#E11D48]"
              />
            </div>

            {/* Subtle Cyberpunk UI Sound Effects */}
            <div className="rounded-lg border border-zinc-800/80 bg-[#08090C] p-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    {draft.soundEffectsMuted ? (
                      <VolumeX className="h-3.5 w-3.5 text-zinc-500 shrink-0" />
                    ) : (
                      <Volume2 className="h-3.5 w-3.5 text-[#E11D48] shrink-0" />
                    )}
                    <span className="text-xs font-medium text-zinc-200">
                      Cyberpunk UI Sound Effects
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-zinc-500">
                    {isSoundEffectsSupported()
                      ? 'Synthesized Web Audio tones on button clicks, prompt send, and stream completion.'
                      : 'Web Audio API is unavailable in this browser environment.'}
                  </p>
                </div>

                <button
                  type="button"
                  data-sound="silent"
                  disabled={!isSoundEffectsSupported()}
                  aria-pressed={draft.soundEffectsMuted}
                  onClick={() => {
                    const nextMuted = !draft.soundEffectsMuted;
                    setDraft((prev) => ({ ...prev, soundEffectsMuted: nextMuted }));
                    setSoundEffectsMuted(nextMuted);
                    if (!nextMuted) {
                      playUiClick();
                    }
                  }}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors disabled:opacity-40 whitespace-nowrap shrink-0 ${
                    draft.soundEffectsMuted
                      ? 'border-zinc-700 bg-[#09090B] text-zinc-400 hover:border-zinc-600 hover:text-zinc-200'
                      : 'border-[#E11D48]/60 bg-[#E11D48]/15 text-rose-200 hover:bg-[#E11D48]/25'
                  }`}
                >
                  {draft.soundEffectsMuted ? (
                    <>
                      <VolumeX className="h-3.5 w-3.5" />
                      <span>Muted</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="h-3.5 w-3.5 text-[#E11D48]" />
                      <span>Enabled</span>
                    </>
                  )}
                </button>
              </div>

              {!draft.soundEffectsMuted && isSoundEffectsSupported() && (
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-zinc-800/70 pt-2.5">
                  <span className="mr-1 text-[11px] text-zinc-500">Test cues:</span>
                  <button
                    type="button"
                    data-sound="silent"
                    onClick={() => playUiClick()}
                    className="rounded border border-zinc-800 bg-[#09090B] px-2 py-0.5 text-[11px] text-zinc-300 transition-colors hover:border-zinc-700 hover:text-white whitespace-nowrap"
                  >
                    Click
                  </button>
                  <button
                    type="button"
                    data-sound="silent"
                    onClick={() => playMessageSend()}
                    className="rounded border border-zinc-800 bg-[#09090B] px-2 py-0.5 text-[11px] text-zinc-300 transition-colors hover:border-zinc-700 hover:text-white whitespace-nowrap"
                  >
                    Send
                  </button>
                  <button
                    type="button"
                    data-sound="silent"
                    onClick={() => playStreamComplete()}
                    className="rounded border border-zinc-800 bg-[#09090B] px-2 py-0.5 text-[11px] text-zinc-300 transition-colors hover:border-zinc-700 hover:text-white whitespace-nowrap"
                  >
                    Complete
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Theme & OLED Surface Customizer */}
          <div className="space-y-4 border-t border-zinc-800/80 pt-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Palette className="h-3.5 w-3.5 text-[#E11D48]" />
                <span className="text-xs font-medium text-zinc-200">
                  Theme &amp; OLED Surface Customizer
                </span>
              </div>
              <button
                type="button"
                onClick={() => updateDraftTheme(DEFAULT_THEME)}
                className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-zinc-100 whitespace-nowrap"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Reset Theme</span>
              </button>
            </div>

            {/* Neon Accent Color Picker */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-zinc-400">Neon Accent Color</span>
                <span className="font-mono text-[11px] text-zinc-300 tabular-nums">
                  {draft.theme.accentColor}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {NEON_ACCENT_PRESETS.map((preset) => {
                  const selected =
                    draft.theme.accentColor.toUpperCase() === preset.hex.toUpperCase();
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() =>
                        updateDraftTheme({ ...draft.theme, accentColor: preset.hex })
                      }
                      aria-label={`Select ${preset.label} accent`}
                      aria-pressed={selected}
                      title={preset.label}
                      className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white neon-swatch-${preset.id} ${
                        selected
                          ? 'border-white ring-2 ring-white/30'
                          : 'border-zinc-700/80'
                      }`}
                    >
                      {selected && (
                        <Check
                          className={`h-3.5 w-3.5 ${
                            preset.id === 'cyan' ||
                            preset.id === 'emerald' ||
                            preset.id === 'lime' ||
                            preset.id === 'amber'
                              ? 'text-zinc-950'
                              : 'text-white'
                          }`}
                        />
                      )}
                    </button>
                  );
                })}

                <div className="flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-[#08090C] px-2 py-1">
                  <input
                    type="color"
                    aria-label="Pick custom neon accent color"
                    value={draft.theme.accentColor}
                    onChange={(e) =>
                      updateDraftTheme({
                        ...draft.theme,
                        accentColor: e.target.value.toUpperCase(),
                      })
                    }
                    className="h-5 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
                  />
                  <input
                    type="text"
                    aria-label="Custom neon accent hex code"
                    value={hexInput}
                    maxLength={7}
                    onChange={(e) => {
                      const raw = e.target.value;
                      setHexInput(raw);
                      if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(raw.trim())) {
                        const normalized = normalizeHexColor(raw);
                        setDraft((prev) => ({
                          ...prev,
                          theme: { ...prev.theme, accentColor: normalized },
                        }));
                        applyThemeToDocument({
                          ...draft.theme,
                          accentColor: normalized,
                        });
                      }
                    }}
                    placeholder="#E11D48"
                    className="w-[70px] bg-transparent font-mono text-[11px] text-zinc-200 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* High-Contrast OLED Background Tints */}
            <div className="space-y-2">
              <span className="block text-[11px] text-zinc-400">
                High-Contrast OLED Background Tint
              </span>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {OLED_TINT_PRESETS.map((tint) => {
                  const selected = draft.theme.oledTint === tint.id;
                  return (
                    <button
                      key={tint.id}
                      type="button"
                      onClick={() =>
                        updateDraftTheme({ ...draft.theme, oledTint: tint.id })
                      }
                      aria-pressed={selected}
                      className={`flex items-center gap-3 rounded-lg border px-3 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D48] ${
                        selected
                          ? 'border-[#E11D48] bg-[#E11D48]/10'
                          : 'border-zinc-800 bg-[#08090C] hover:border-zinc-700'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`h-7 w-7 shrink-0 rounded-md border border-zinc-700/80 oled-swatch-${tint.id}`}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-xs font-medium text-zinc-100">
                            {tint.label}
                          </span>
                          <span className="font-mono text-[10px] text-zinc-500 tabular-nums">
                            {tint.canvas}
                          </span>
                        </div>
                        <p className="truncate text-[11px] text-zinc-400">
                          {tint.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Clear Chat History */}
          {sessionCount > 0 && (
            <div className="flex items-center justify-between gap-3 border-t border-zinc-800/80 pt-4">
              <div className="text-xs text-zinc-400">
                <span>{sessionCount} saved </span>
                <span>{sessionCount === 1 ? 'conversation' : 'conversations'}</span>
                <span> in localStorage</span>
              </div>
              {confirmClear ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onClearAllChats();
                      setConfirmClear(false);
                    }}
                    className="rounded-lg bg-[#E11D48] px-2.5 py-1.5 text-xs font-medium text-white hover:bg-[#BE123C] whitespace-nowrap"
                  >
                    Confirm Delete All
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="rounded-lg border border-zinc-800 px-2.5 py-1.5 text-xs text-zinc-300 hover:bg-zinc-800 whitespace-nowrap"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 px-2.5 py-1.5 text-xs text-zinc-300 transition-colors hover:border-[#E11D48]/50 hover:text-rose-300 whitespace-nowrap"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Clear History</span>
                </button>
              )}
            </div>
          )}

          {/* Modal Footer */}
          <div className="flex items-center justify-end gap-2.5 border-t border-zinc-800 pt-4">
            <button
              type="button"
              onClick={handleCancel}
              className="rounded-lg border border-zinc-800 bg-[#08090C] px-4 py-2 text-xs font-medium text-zinc-300 transition-colors hover:border-zinc-700 hover:text-white whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#E11D48] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#BE123C] whitespace-nowrap"
            >
              Save Settings
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
