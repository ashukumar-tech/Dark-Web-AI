import React from 'react';
import {
  ArrowUpRight,
  EyeOff,
  Globe,
  Layers,
  Monitor,
  Settings2,
  Shield,
  Volume2,
} from 'lucide-react';
import { matchSystemPromptPresetId, SYSTEM_PROMPT_PRESETS } from '../lib/storage';
import { ApiSettings, RuntimeMode } from '../types/chat';
import { BrandLogo } from './BrandLogo';

interface EmptyStateProps {
  settings: ApiSettings;
  systemPrompt: string;
  ephemeralMode: boolean;
  ttsSupported: boolean;
  onRuntimeModeChange: (mode: RuntimeMode) => void;
  onSystemPromptChange: (prompt: string) => void;
  onToggleWebSearch: () => void;
  onToggleEphemeral: () => void;
  onToggleAutoVoiceOutput: () => void;
  onSelectPrompt: (prompt: string) => void;
  onOpenSettings: () => void;
  onOpenModelsManager: (tab?: 'models' | 'cline') => void;
  onOpenPromptTemplates: () => void;
  onOpenWindowsDownload: () => void;
}

const STARTER_PROMPTS = [
  {
    title: 'TypeScript SSE Streaming Client',
    description: 'Resilient fetch reader with AbortController and line buffering.',
    prompt:
      'Write a clean TypeScript SSE streaming client for an OpenAI-compatible /v1/chat/completions endpoint with AbortController support.',
  },
  {
    title: 'Expose Local Ollama via Tunnel',
    description: 'Commands and CORS headers for connecting a local node safely.',
    prompt:
      'Show how to run local Ollama and expose it safely with a Cloudflare Tunnel /v1 URL.',
  },
  {
    title: 'FastAPI OpenAI Stub Server',
    description: 'Minimal Python /v1/models and streaming completions server.',
    prompt:
      'Provide a minimal Python FastAPI server implementing /v1/models and SSE streaming /v1/chat/completions.',
  },
  {
    title: 'Architecture & Security Review',
    description: 'Checklist for handling API credentials safely in browser SPAs.',
    prompt:
      'What are the key security considerations when storing API credentials in browser localStorage versus session memory?',
  },
];

const RUNTIME_MODES: Array<{ id: RuntimeMode; label: string }> = [
  { id: 'demo', label: 'Demo' },
  { id: 'builtin', label: 'Built-in AI' },
  { id: 'custom', label: 'Custom /v1' },
];

export const EmptyState: React.FC<EmptyStateProps> = ({
  settings,
  systemPrompt,
  ephemeralMode,
  ttsSupported,
  onRuntimeModeChange,
  onSystemPromptChange,
  onToggleWebSearch,
  onToggleEphemeral,
  onToggleAutoVoiceOutput,
  onSelectPrompt,
  onOpenSettings,
  onOpenModelsManager,
  onOpenPromptTemplates,
  onOpenWindowsDownload,
}) => {
  const activePresetId = matchSystemPromptPresetId(systemPrompt);

  const modeSummary =
    settings.runtimeMode === 'demo'
      ? 'Private multi-model AI workspace by arnzo.com — running locally in Demo Simulator.'
      : settings.runtimeMode === 'builtin'
      ? `Connected to Built-in AI (${settings.model}) with optional real-time web grounding.`
      : `Connected to ${settings.baseUrl} using ${settings.model || 'your active model'}.`;

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col justify-center py-8 sm:py-12">
      {/* Calm Hero Header */}
      <div className="mb-8 flex flex-col gap-3">
        <div className="flex items-center gap-3.5">
          <BrandLogo size="lg" />
          <div className="min-w-0">
            <div className="flex items-baseline gap-2.5">
              <h1 className="font-display text-2xl font-semibold tracking-tight text-white sm:text-3xl text-balance">
                Dark Web AI
              </h1>
              <a
                href="https://arnzo.com"
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-medium text-zinc-400 transition-colors hover:text-[#E11D48] whitespace-nowrap"
              >
                by arnzo.com
              </a>
            </div>
            <p className="mt-1 text-sm leading-relaxed text-zinc-400">
              {modeSummary}
            </p>
          </div>
        </div>
      </div>

      {/* Streamlined Workspace Control Bar */}
      <div className="mb-6 rounded-xl border border-zinc-800/80 bg-[#09090B]/88 backdrop-blur-xs p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Segmented Engine Mode */}
          <div className="inline-flex items-center gap-1 rounded-lg border border-zinc-800/90 bg-[#08090C] p-1">
            {RUNTIME_MODES.map((m) => {
              const active = settings.runtimeMode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onRuntimeModeChange(m.id)}
                  className={`rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#E11D48] text-white'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {m.label}
                </button>
              );
            })}
          </div>

          {/* Compact Persona + Session Toggles */}
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={activePresetId}
              onChange={(e) => {
                const preset = SYSTEM_PROMPT_PRESETS.find((p) => p.id === e.target.value);
                if (preset) onSystemPromptChange(preset.prompt);
              }}
              aria-label="Select expert persona"
              className="h-8 max-w-[180px] truncate rounded-lg border border-zinc-800/90 bg-[#08090C] px-2.5 text-xs font-medium text-zinc-200 transition-colors hover:border-zinc-700 focus:border-zinc-700 focus:outline-none focus:ring-1 focus:ring-[#E11D48]"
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
              onClick={onToggleWebSearch}
              aria-pressed={settings.webSearchEnabled}
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                settings.webSearchEnabled
                  ? 'border-[#E11D48]/60 bg-[#E11D48]/15 text-rose-200'
                  : 'border-zinc-800/90 bg-[#08090C] text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
              }`}
            >
              <Globe className={`h-3.5 w-3.5 ${settings.webSearchEnabled ? 'text-[#E11D48]' : ''}`} />
              <span>Search</span>
            </button>

            <button
              type="button"
              onClick={onToggleEphemeral}
              aria-pressed={ephemeralMode}
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                ephemeralMode
                  ? 'border-[#E11D48]/60 bg-[#E11D48]/15 text-rose-200'
                  : 'border-zinc-800/90 bg-[#08090C] text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
              }`}
            >
              <EyeOff className={`h-3.5 w-3.5 ${ephemeralMode ? 'text-[#E11D48]' : ''}`} />
              <span>Ephemeral</span>
            </button>

            <button
              type="button"
              onClick={onToggleAutoVoiceOutput}
              disabled={!ttsSupported}
              aria-pressed={settings.autoVoiceOutput}
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0 ${
                settings.autoVoiceOutput
                  ? 'border-[#E11D48]/60 bg-[#E11D48]/15 text-rose-200'
                  : 'border-zinc-800/90 bg-[#08090C] text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
              }`}
            >
              <Volume2 className={`h-3.5 w-3.5 ${settings.autoVoiceOutput ? 'text-[#E11D48]' : ''}`} />
              <span>Voice</span>
            </button>
          </div>
        </div>
      </div>

      {/* Clean Starter Grid */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {STARTER_PROMPTS.map((item) => (
          <button
            key={item.title}
            type="button"
            onClick={() => onSelectPrompt(item.prompt)}
            className="group flex flex-col justify-between rounded-xl border border-zinc-800/80 bg-[#09090B]/88 backdrop-blur-xs p-4 text-left transition-colors hover:border-zinc-700 hover:bg-[#0D0E12]/95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D48]"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-sm font-medium text-zinc-100 group-hover:text-white">
                  {item.title}
                </span>
                <ArrowUpRight className="h-4 w-4 shrink-0 text-zinc-500 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#E11D48]" />
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                {item.description}
              </p>
            </div>
          </button>
        ))}
      </div>

      {/* Quiet Workspace Utilities Footer */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-800/60 pt-4 text-xs text-zinc-400">
        <div className="flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={onOpenPromptTemplates}
            className="inline-flex items-center gap-1.5 font-medium text-zinc-300 transition-colors hover:text-white whitespace-nowrap shrink-0"
          >
            <Shield className="h-3.5 w-3.5 text-[#E11D48]" />
            <span>Security Templates</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenModelsManager('models')}
            className="inline-flex items-center gap-1.5 font-medium text-zinc-300 transition-colors hover:text-white whitespace-nowrap shrink-0"
          >
            <Layers className="h-3.5 w-3.5 text-[#E11D48]" />
            <span>Models & Cline ({settings.savedModels.length})</span>
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className="inline-flex items-center gap-1.5 font-medium text-zinc-300 transition-colors hover:text-white whitespace-nowrap shrink-0"
          >
            <Settings2 className="h-3.5 w-3.5 text-zinc-400" />
            <span>Settings & Theme</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onOpenWindowsDownload}
          className="inline-flex items-center gap-1.5 font-medium text-zinc-400 transition-colors hover:text-white whitespace-nowrap shrink-0"
        >
          <Monitor className="h-3.5 w-3.5 text-[#E11D48]" />
          <span>Windows .exe</span>
        </button>
      </div>
    </div>
  );
};
