import React, { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  EyeOff,
  Layers,
  Loader2,
  Plug,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import { testModelsEndpoint } from '../lib/openaiClient';
import { PROVIDER_PRESETS } from '../lib/storage';
import {
  ApiSettings,
  ModelInfo,
  ProviderPresetId,
  SavedModelProfile,
} from '../types/chat';

interface ModelsManagerModalProps {
  open: boolean;
  initialTab?: 'models' | 'cline';
  onClose: () => void;
  settings: ApiSettings;
  onAddModels: (profiles: SavedModelProfile[], activateFirst?: boolean) => void;
  onActivateProfile: (profile: SavedModelProfile) => void;
  onDeleteProfile: (profileId: string) => void;
}

function createProfileId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `model-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export const ModelsManagerModal: React.FC<ModelsManagerModalProps> = ({
  open,
  initialTab = 'models',
  onClose,
  settings,
  onAddModels,
  onActivateProfile,
  onDeleteProfile,
}) => {
  const [activeTab, setActiveTab] = useState<'models' | 'cline'>(initialTab);
  const [provider, setProvider] = useState<ProviderPresetId>('ollama');
  const [label, setLabel] = useState('Ollama Llama 3.2');
  const [baseUrl, setBaseUrl] = useState('http://localhost:11434/v1');
  const [modelId, setModelId] = useState('llama3.2:latest');
  const [apiKey, setApiKey] = useState('');
  const [persistApiKey, setPersistApiKey] = useState(false);
  const [temperature, setTemperature] = useState(0.7);
  const [showKey, setShowKey] = useState(false);

  const [fetchingModels, setFetchingModels] = useState(false);
  const [discoveredModels, setDiscoveredModels] = useState<ModelInfo[]>([]);
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);

  const [testingProfileId, setTestingProfileId] = useState<string | null>(null);
  const [profileTestResult, setProfileTestResult] = useState<
    Record<string, { ok: boolean; message: string }>
  >({});

  // Cline bridge state
  const [clineModel, setClineModel] = useState<
    'gemini-helium' | 'gemini-4-hydrogen' | 'dark-web-ai-search'
  >('gemini-helium');
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [bridgeTesting, setBridgeTesting] = useState(false);
  const [bridgeStatus, setBridgeStatus] = useState<{ ok: boolean; message: string } | null>(
    null
  );

  useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
      setFeedback(null);
      setBridgeStatus(null);
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const originBaseUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/api/v1` : 'http://localhost:3000/api/v1';

  const handleSelectProvider = (presetId: ProviderPresetId) => {
    const preset = PROVIDER_PRESETS.find((p) => p.id === presetId);
    setProvider(presetId);
    if (!preset) return;
    setBaseUrl(
      presetId === 'cline-bridge' ? originBaseUrl : preset.defaultBaseUrl
    );
    setModelId(preset.defaultModel);
    setLabel(
      preset.defaultModel
        ? `${preset.label.split(' ')[0]} · ${preset.defaultModel.split('/').pop()}`
        : preset.label
    );
    setDiscoveredModels([]);
    setFeedback(null);
  };

  const handleFetchEndpointModels = async () => {
    setFetchingModels(true);
    setFeedback(null);
    const probeSettings: ApiSettings = {
      ...settings,
      runtimeMode: 'custom',
      demoMode: false,
      baseUrl,
      apiKey,
      model: modelId,
    };
    const result = await testModelsEndpoint(probeSettings);
    setFetchingModels(false);

    if (result.ok) {
      setDiscoveredModels(result.models);
      if (result.models.length > 0 && !modelId.trim()) {
        setModelId(result.models[0].id);
      }
      setFeedback({
        ok: true,
        message: `Fetched ${result.models.length} ${
          result.models.length === 1 ? 'model' : 'models'
        } from ${result.resolvedUrl}`,
      });
    } else {
      setFeedback({
        ok: false,
        message: result.error || `Failed to connect to ${result.resolvedUrl}`,
      });
    }
  };

  const handleAddSingleModel = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanModel = modelId.trim();
    const cleanBaseUrl = baseUrl.trim();
    if (!cleanBaseUrl || !cleanModel) {
      setFeedback({ ok: false, message: 'Base URL and Model ID are both required.' });
      return;
    }

    const profile: SavedModelProfile = {
      id: createProfileId(),
      label: label.trim() || cleanModel,
      provider,
      baseUrl: cleanBaseUrl,
      modelId: cleanModel,
      apiKey: apiKey.trim(),
      persistApiKey,
      temperature,
      createdAt: Date.now(),
    };

    onAddModels([profile], true);
    setFeedback({
      ok: true,
      message: `Added & activated "${profile.label}" (${profile.modelId}).`,
    });
  };

  const handleBatchAddDiscovered = () => {
    if (discoveredModels.length === 0) return;
    const existingKeys = new Set(
      settings.savedModels.map((m) => `${m.baseUrl.trim()}::${m.modelId.trim()}`)
    );
    const toAdd: SavedModelProfile[] = [];
    for (const item of discoveredModels.slice(0, 20)) {
      const key = `${baseUrl.trim()}::${item.id}`;
      if (existingKeys.has(key)) continue;
      toAdd.push({
        id: createProfileId(),
        label: item.id,
        provider,
        baseUrl: baseUrl.trim(),
        modelId: item.id,
        apiKey: apiKey.trim(),
        persistApiKey,
        temperature,
        createdAt: Date.now(),
      });
    }

    if (toAdd.length === 0) {
      setFeedback({ ok: false, message: 'All discovered models are already in your list.' });
      return;
    }

    onAddModels(toAdd, false);
    setFeedback({
      ok: true,
      message: `Added ${toAdd.length} discovered ${
        toAdd.length === 1 ? 'model' : 'models'
      } to your workspace list.`,
    });
  };

  const handleTestSavedProfile = async (profile: SavedModelProfile) => {
    setTestingProfileId(profile.id);
    const result = await testModelsEndpoint({
      ...settings,
      runtimeMode: 'custom',
      demoMode: false,
      baseUrl: profile.baseUrl,
      apiKey: profile.apiKey,
      model: profile.modelId,
    });
    setTestingProfileId(null);
    setProfileTestResult((prev) => ({
      ...prev,
      [profile.id]: {
        ok: result.ok,
        message: result.ok
          ? `Online · ${result.models.length} models`
          : result.error || 'Connection failed',
      },
    }));
  };

  const copyValue = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(key);
      window.setTimeout(() => setCopiedField(null), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleExportProfiles = () => {
    const safeProfiles = settings.savedModels.map((p) => ({
      ...p,
      apiKey: '',
      persistApiKey: false,
    }));
    const blob = new Blob([JSON.stringify(safeProfiles, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'dark-web-ai-models.json';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleImportProfiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      if (!Array.isArray(parsed)) {
        throw new Error('JSON must be an array of model profiles.');
      }
      const imported: SavedModelProfile[] = parsed
        .filter(
          (item): item is Partial<SavedModelProfile> & { baseUrl: string; modelId: string } =>
            Boolean(item) &&
            typeof (item as SavedModelProfile).baseUrl === 'string' &&
            typeof (item as SavedModelProfile).modelId === 'string'
        )
        .map((item) => ({
          id: createProfileId(),
          label: item.label?.trim() || item.modelId,
          provider: item.provider || 'custom',
          baseUrl: item.baseUrl.trim(),
          modelId: item.modelId.trim(),
          apiKey: '',
          persistApiKey: false,
          temperature: typeof item.temperature === 'number' ? item.temperature : 0.7,
          createdAt: Date.now(),
        }));

      if (imported.length === 0) {
        throw new Error('No valid model profiles found in JSON file.');
      }

      onAddModels(imported, false);
      setFeedback({
        ok: true,
        message: `Imported ${imported.length} model ${
          imported.length === 1 ? 'profile' : 'profiles'
        }.`,
      });
    } catch (err) {
      setFeedback({
        ok: false,
        message: err instanceof Error ? err.message : 'Unable to import JSON file.',
      });
    }
  };

  const handleTestClineBridge = async () => {
    setBridgeTesting(true);
    setBridgeStatus(null);
    try {
      const res = await fetch('/api/v1/models');
      const data = (await res.json()) as { data?: Array<{ id: string }> };
      if (!res.ok || !Array.isArray(data.data)) {
        throw new Error(`HTTP ${res.status}`);
      }
      setBridgeStatus({
        ok: true,
        message: `Bridge ready · ${data.data.length} models (${data.data
          .map((m) => m.id)
          .join(', ')})`,
      });
    } catch (err) {
      setBridgeStatus({
        ok: false,
        message: err instanceof Error ? err.message : 'Bridge check failed',
      });
    } finally {
      setBridgeTesting(false);
    }
  };

  const clineJsonSnippet = JSON.stringify(
    {
      apiProvider: 'openai',
      openAiBaseUrl: originBaseUrl,
      openAiApiKey: 'dark-web-ai',
      openAiModelId: clineModel,
    },
    null,
    2
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="models-manager-title"
    >
      <div
        className="fixed inset-0 bg-black/75 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-zinc-800 bg-[#09090B]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-4">
          <div className="min-w-0">
            <h2
              id="models-manager-title"
              className="font-display text-base font-semibold text-white"
            >
              Multi-Model Registry &amp; Cline Extension
            </h2>
            <p className="mt-0.5 text-xs text-zinc-400">
              Add multiple local or cloud OpenAI-compatible models, or connect the Cline VS Code extension.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close models manager"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D48] shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1 border-b border-zinc-800/80 bg-[#08090C] px-5 py-2">
          <button
            type="button"
            onClick={() => setActiveTab('models')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'models'
                ? 'bg-[#E11D48] text-white'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            <span>Add &amp; Switch Models ({settings.savedModels.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('cline')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'cline'
                ? 'bg-[#E11D48] text-white'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Plug className="h-3.5 w-3.5" />
            <span>Cline Extension Bridge</span>
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {activeTab === 'models' ? (
            <>
              {/* Saved Models List */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium text-zinc-200">
                    Saved Model Profiles
                  </span>
                  <div className="flex items-center gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-zinc-800 bg-[#08090C] px-2.5 py-1 text-[11px] text-zinc-300 transition-colors hover:border-zinc-700 hover:text-white whitespace-nowrap shrink-0">
                      <Upload className="h-3 w-3" />
                      <span>Import JSON</span>
                      <input
                        type="file"
                        accept="application/json,.json"
                        onChange={handleImportProfiles}
                        className="sr-only"
                      />
                    </label>
                    {settings.savedModels.length > 0 && (
                      <button
                        type="button"
                        onClick={handleExportProfiles}
                        className="inline-flex items-center gap-1 rounded-md border border-zinc-800 bg-[#08090C] px-2.5 py-1 text-[11px] text-zinc-300 transition-colors hover:border-zinc-700 hover:text-white whitespace-nowrap shrink-0"
                      >
                        <Download className="h-3 w-3" />
                        <span>Export JSON</span>
                      </button>
                    )}
                  </div>
                </div>

                {settings.savedModels.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-zinc-800 bg-[#08090C] px-4 py-4 text-xs text-zinc-400">
                    No custom models added yet. Pick a provider preset below to add Ollama, LM Studio, OpenRouter, DeepSeek, Groq, or any <code className="font-mono text-zinc-300">/v1</code> endpoint.
                  </div>
                ) : (
                  <div className="divide-y divide-zinc-800/80 rounded-lg border border-zinc-800 bg-[#08090C]">
                    {settings.savedModels.map((profile) => {
                      const isActive =
                        settings.runtimeMode === 'custom' &&
                        settings.activeProfileId === profile.id;
                      const testInfo = profileTestResult[profile.id];
                      return (
                        <div
                          key={profile.id}
                          className="flex flex-col gap-2 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="truncate text-xs font-medium text-zinc-100">
                                {profile.label}
                              </span>
                              <span className="text-zinc-600" aria-hidden="true">
                                ·
                              </span>
                              <span className="truncate font-mono text-[11px] text-zinc-400">
                                {profile.modelId}
                              </span>
                              {isActive && (
                                <>
                                  <span className="text-zinc-600" aria-hidden="true">
                                    ·
                                  </span>
                                  <span className="text-[11px] font-medium text-emerald-400 whitespace-nowrap">
                                    Active
                                  </span>
                                </>
                              )}
                            </div>
                            <p className="mt-0.5 truncate font-mono text-[11px] text-zinc-500">
                              {profile.baseUrl}
                            </p>
                            {testInfo && (
                              <p
                                className={`mt-0.5 text-[11px] ${
                                  testInfo.ok ? 'text-emerald-400' : 'text-rose-300'
                                }`}
                              >
                                {testInfo.message}
                              </p>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => void handleTestSavedProfile(profile)}
                              disabled={testingProfileId === profile.id}
                              className="inline-flex h-7 items-center gap-1 rounded-md border border-zinc-800 bg-[#09090B] px-2 text-[11px] text-zinc-300 transition-colors hover:border-zinc-700 hover:text-white disabled:opacity-50 whitespace-nowrap"
                            >
                              {testingProfileId === profile.id ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <RefreshCw className="h-3 w-3" />
                              )}
                              <span>Test</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onActivateProfile(profile)}
                              className={`inline-flex h-7 items-center rounded-md px-2.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
                                isActive
                                  ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                                  : 'bg-[#E11D48] text-white hover:bg-[#BE123C]'
                              }`}
                            >
                              {isActive ? 'Using' : 'Use Model'}
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteProfile(profile.id)}
                              aria-label={`Delete ${profile.label}`}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-zinc-800 bg-[#09090B] text-zinc-400 transition-colors hover:border-[#E11D48]/50 hover:text-rose-300"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Add New Model Form */}
              <form
                onSubmit={handleAddSingleModel}
                className="space-y-4 border-t border-zinc-800/80 pt-4"
              >
                <div>
                  <span className="mb-2 block text-xs font-medium text-zinc-200">
                    Add New Model / External Provider
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {PROVIDER_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handleSelectProvider(preset.id)}
                        className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                          provider === preset.id
                            ? 'border-[#E11D48]/60 bg-[#E11D48]/15 text-rose-200'
                            : 'border-zinc-800 bg-[#08090C] text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="add-model-label"
                      className="mb-1 block text-[11px] text-zinc-400"
                    >
                      Display Name
                    </label>
                    <input
                      id="add-model-label"
                      type="text"
                      value={label}
                      onChange={(e) => setLabel(e.target.value)}
                      placeholder="e.g. Ollama Qwen Coder"
                      className="w-full rounded-lg border border-zinc-800 bg-[#08090C] px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-zinc-700 focus:outline-none focus:ring-1 focus:ring-[#E11D48]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="add-model-url"
                      className="mb-1 block text-[11px] text-zinc-400"
                    >
                      Base URL (`/v1`)
                    </label>
                    <input
                      id="add-model-url"
                      type="url"
                      value={baseUrl}
                      onChange={(e) => setBaseUrl(e.target.value)}
                      placeholder="http://localhost:11434/v1"
                      className="w-full rounded-lg border border-zinc-800 bg-[#08090C] px-3 py-2 font-mono text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-zinc-700 focus:outline-none focus:ring-1 focus:ring-[#E11D48]"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                  <div className="flex-1">
                    <label
                      htmlFor="add-model-id"
                      className="mb-1 block text-[11px] text-zinc-400"
                    >
                      Model ID
                    </label>
                    <input
                      id="add-model-id"
                      type="text"
                      value={modelId}
                      onChange={(e) => setModelId(e.target.value)}
                      placeholder="llama3.2:latest or deepseek-chat"
                      className="w-full rounded-lg border border-zinc-800 bg-[#08090C] px-3 py-2 font-mono text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-zinc-700 focus:outline-none focus:ring-1 focus:ring-[#E11D48]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleFetchEndpointModels}
                    disabled={fetchingModels}
                    className="inline-flex h-[34px] items-center gap-1.5 rounded-lg border border-zinc-700 bg-[#121318] px-3 text-xs font-medium text-zinc-100 transition-colors hover:border-zinc-600 hover:bg-zinc-800 disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    {fetchingModels && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    <span>Fetch /models</span>
                  </button>
                </div>

                {discoveredModels.length > 0 && (
                  <div className="space-y-2 rounded-lg border border-zinc-800 bg-[#08090C] p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] text-zinc-400">
                        Click a discovered model or batch-add all ({discoveredModels.length}):
                      </span>
                      <button
                        type="button"
                        onClick={handleBatchAddDiscovered}
                        className="inline-flex items-center gap-1 rounded-md border border-[#E11D48]/50 bg-[#E11D48]/15 px-2.5 py-1 text-[11px] font-medium text-rose-200 transition-colors hover:bg-[#E11D48]/25 whitespace-nowrap shrink-0"
                      >
                        <Plus className="h-3 w-3" />
                        <span>Add All ({Math.min(discoveredModels.length, 20)})</span>
                      </button>
                    </div>
                    <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto">
                      {discoveredModels.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            setModelId(m.id);
                            setLabel(m.id);
                          }}
                          className={`rounded border px-2 py-0.5 font-mono text-[11px] transition-colors whitespace-nowrap ${
                            modelId === m.id
                              ? 'border-[#E11D48] bg-[#E11D48]/20 text-rose-100'
                              : 'border-zinc-800 bg-[#09090B] text-zinc-300 hover:border-zinc-700'
                          }`}
                        >
                          {m.id}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="add-model-key"
                      className="mb-1 block text-[11px] text-zinc-400"
                    >
                      API Key <span className="text-zinc-500">(optional for local)</span>
                    </label>
                    <div className="relative">
                      <input
                        id="add-model-key"
                        type={showKey ? 'text' : 'password'}
                        value={apiKey}
                        onChange={(e) => setApiKey(e.target.value)}
                        placeholder="sk-..."
                        autoComplete="off"
                        className="w-full rounded-lg border border-zinc-800 bg-[#08090C] py-2 pr-9 pl-3 font-mono text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-zinc-700 focus:outline-none focus:ring-1 focus:ring-[#E11D48]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowKey((prev) => !prev)}
                        aria-label={showKey ? 'Hide API key' : 'Show API key'}
                        className="absolute top-1/2 right-2.5 -translate-y-1/2 text-zinc-400 hover:text-zinc-200"
                      >
                        {showKey ? (
                          <EyeOff className="h-3.5 w-3.5" />
                        ) : (
                          <Eye className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div>
                    <div className="mb-1 flex items-center justify-between text-[11px]">
                      <label htmlFor="add-model-temp" className="text-zinc-400">
                        Temperature
                      </label>
                      <span className="font-mono text-zinc-300 tabular-nums">
                        {temperature.toFixed(1)}
                      </span>
                    </div>
                    <input
                      id="add-model-temp"
                      type="range"
                      min={0}
                      max={1.5}
                      step={0.1}
                      value={temperature}
                      onChange={(e) => setTemperature(Number(e.target.value))}
                      className="mt-2 w-full accent-[#E11D48]"
                    />
                  </div>
                </div>

                <label className="flex cursor-pointer items-center gap-2 text-xs text-zinc-300">
                  <input
                    type="checkbox"
                    checked={persistApiKey}
                    onChange={(e) => setPersistApiKey(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-zinc-700 bg-[#08090C] accent-[#E11D48]"
                  />
                  <span>Remember this model&apos;s API key in localStorage</span>
                </label>

                {feedback && (
                  <div
                    className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-xs ${
                      feedback.ok
                        ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                        : 'border-[#E11D48]/40 bg-[#E11D48]/10 text-rose-200'
                    }`}
                  >
                    {feedback.ok ? (
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    ) : (
                      <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#E11D48]" />
                    )}
                    <span className="break-all">{feedback.message}</span>
                  </div>
                )}

                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#E11D48] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#BE123C] whitespace-nowrap"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add &amp; Activate Model</span>
                  </button>
                </div>
              </form>
            </>
          ) : (
            /* Cline Extension & External Connection Tab */
            <div className="space-y-4">
              <div className="space-y-1.5">
                <h3 className="text-xs font-medium text-white">
                  Connect Cline VS Code Extension (OpenAI Compatible Bridge)
                </h3>
                <p className="text-xs leading-relaxed text-zinc-400">
                  Dark Web AI exposes a live OpenAI-compatible <code className="font-mono text-zinc-300">/api/v1</code> endpoint. Point the Cline, Roo Code, or Continue VS Code extension to these values to code with Dark Web AI directly in your IDE.
                </p>
              </div>

              <div className="space-y-3 rounded-lg border border-zinc-800 bg-[#08090C] p-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <span className="block text-[11px] text-zinc-400">API Provider</span>
                    <span className="font-mono text-xs text-zinc-100">
                      OpenAI Compatible
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 border-t border-zinc-800/80 pt-3">
                  <div className="min-w-0 flex-1">
                    <span className="block text-[11px] text-zinc-400">Base URL</span>
                    <code className="block truncate font-mono text-xs text-rose-300">
                      {originBaseUrl}
                    </code>
                  </div>
                  <button
                    type="button"
                    onClick={() => void copyValue('url', originBaseUrl)}
                    className="inline-flex h-7 items-center gap-1 rounded-md border border-zinc-800 bg-[#09090B] px-2.5 text-[11px] text-zinc-200 hover:border-zinc-700 whitespace-nowrap shrink-0"
                  >
                    {copiedField === 'url' ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-400" />
                        <span className="text-emerald-400">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        <span>Copy URL</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="flex items-center justify-between gap-3 border-t border-zinc-800/80 pt-3">
                  <div className="min-w-0 flex-1">
                    <span className="block text-[11px] text-zinc-400">
                      API Key (placeholder required by Cline)
                    </span>
                    <code className="font-mono text-xs text-zinc-200">dark-web-ai</code>
                  </div>
                  <button
                    type="button"
                    onClick={() => void copyValue('key', 'dark-web-ai')}
                    className="inline-flex h-7 items-center gap-1 rounded-md border border-zinc-800 bg-[#09090B] px-2.5 text-[11px] text-zinc-200 hover:border-zinc-700 whitespace-nowrap shrink-0"
                  >
                    {copiedField === 'key' ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-400" />
                        <span className="text-emerald-400">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        <span>Copy Key</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="flex flex-col gap-2 border-t border-zinc-800/80 pt-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 flex-1">
                    <label
                      htmlFor="cline-model-select"
                      className="mb-1 block text-[11px] text-zinc-400"
                    >
                      Model ID
                    </label>
                    <select
                      id="cline-model-select"
                      value={clineModel}
                      onChange={(e) =>
                        setClineModel(
                          e.target.value as
                            | 'gemini-helium'
                            | 'gemini-4-hydrogen'
                            | 'dark-web-ai-search'
                        )
                      }
                      className="w-full rounded-md border border-zinc-800 bg-[#09090B] px-2.5 py-1.5 font-mono text-xs text-zinc-200 focus:border-zinc-700 focus:outline-none focus:ring-1 focus:ring-[#E11D48]"
                    >
                      <option value="gemini-helium">gemini-helium (Fast Coding)</option>
                      <option value="gemini-4-hydrogen">gemini-4-hydrogen (Balanced)</option>
                      <option value="dark-web-ai-search">
                        dark-web-ai-search (Live Web Grounded)
                      </option>
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={() => void copyValue('model', clineModel)}
                    className="inline-flex h-8 items-center gap-1 self-start rounded-md border border-zinc-800 bg-[#09090B] px-2.5 text-[11px] text-zinc-200 hover:border-zinc-700 sm:self-end whitespace-nowrap shrink-0"
                  >
                    {copiedField === 'model' ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-400" />
                        <span className="text-emerald-400">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        <span>Copy Model ID</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Quick JSON Config + Live Bridge Test */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-zinc-300">
                    Cline Extension JSON Config
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleTestClineBridge()}
                      disabled={bridgeTesting}
                      className="inline-flex h-7 items-center gap-1 rounded-md border border-zinc-700 bg-[#121318] px-2.5 text-[11px] text-zinc-200 hover:border-zinc-600 disabled:opacity-50 whitespace-nowrap"
                    >
                      {bridgeTesting ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <RefreshCw className="h-3 w-3" />
                      )}
                      <span>Test /api/v1 Bridge</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void copyValue('json', clineJsonSnippet)}
                      className="inline-flex h-7 items-center gap-1 rounded-md bg-[#E11D48] px-2.5 text-[11px] font-medium text-white hover:bg-[#BE123C] whitespace-nowrap"
                    >
                      {copiedField === 'json' ? (
                        <>
                          <Check className="h-3 w-3" />
                          <span>Copied JSON</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          <span>Copy Config JSON</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <pre className="overflow-x-auto rounded-lg border border-zinc-800 bg-[#08090C] p-3 font-mono text-[11px] leading-relaxed text-zinc-300">
                  {clineJsonSnippet}
                </pre>

                {bridgeStatus && (
                  <div
                    className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-xs ${
                      bridgeStatus.ok
                        ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                        : 'border-[#E11D48]/40 bg-[#E11D48]/10 text-rose-200'
                    }`}
                  >
                    {bridgeStatus.ok ? (
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    ) : (
                      <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#E11D48]" />
                    )}
                    <span>{bridgeStatus.message}</span>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
