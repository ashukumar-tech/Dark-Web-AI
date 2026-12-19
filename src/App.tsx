import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChatComposer } from './components/ChatComposer';
import { ChatMessage as ChatMessageRow } from './components/ChatMessage';
import { EmptyState } from './components/EmptyState';
import { ModelsManagerModal } from './components/ModelsManagerModal';
import { PromptTemplatesModal } from './components/PromptTemplatesModal';
import { SettingsModal } from './components/SettingsModal';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { WindowsDownloadModal } from './components/WindowsDownloadModal';
import { useVoiceAssistant } from './hooks/useVoiceAssistant';
import {
  BUILTIN_MODELS,
  DEMO_MODELS,
  fetchGroundingContext,
  streamChatCompletion,
  streamGroundedSearchChat,
  testModelsEndpoint,
} from './lib/openaiClient';
import {
  loadActiveSessionId,
  loadSessions,
  loadSettings,
  loadSidebarOpen,
  saveActiveSessionId,
  saveSessions,
  saveSettings,
  saveSidebarOpen,
} from './lib/storage';
import { applyThemeToDocument } from './lib/theme';
import {
  playMessageSend,
  playStreamComplete,
  playUiClick,
  setSoundEffectsMuted,
} from './lib/soundEffects';
import {
  ApiSettings,
  ChatMessage,
  ChatSession,
  ConnectionStatus,
  ModelInfo,
  RuntimeMode,
  SavedModelProfile,
  ThreatBulletin,
} from './types/chat';

function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

function createSession(systemPrompt: string): ChatSession {
  const now = Date.now();
  return {
    id: createId(),
    title: 'New Conversation',
    systemPrompt,
    messages: [],
    createdAt: now,
    updatedAt: now,
  };
}

function deriveChatTitle(prompt: string): string {
  const singleLine = prompt.trim().replace(/\s+/g, ' ');
  if (!singleLine) return 'New Conversation';
  return singleLine.length > 44 ? `${singleLine.slice(0, 44)}...` : singleLine;
}

export default function App() {
  const [settings, setSettings] = useState<ApiSettings>(() => loadSettings());
  const [sessions, setSessions] = useState<ChatSession[]>(() => loadSessions());
  const [activeSessionId, setActiveSessionId] = useState<string | null>(() => {
    const storedId = loadActiveSessionId();
    const existing = loadSessions();
    if (storedId && existing.some((s) => s.id === storedId)) {
      return storedId;
    }
    return existing[0]?.id ?? null;
  });
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(() => loadSidebarOpen());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [modelsModalOpen, setModelsModalOpen] = useState(false);
  const [modelsModalTab, setModelsModalTab] = useState<'models' | 'cline'>('models');
  const [templatesModalOpen, setTemplatesModalOpen] = useState(false);
  const [windowsModalOpen, setWindowsModalOpen] = useState(false);
  const [ephemeralMode, setEphemeralMode] = useState(false);
  const [bgImageFailed, setBgImageFailed] = useState(false);

  const [input, setInput] = useState('');
  const [draftSystemPrompt, setDraftSystemPrompt] = useState(
    () => loadSettings().defaultSystemPrompt
  );
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>(() =>
    loadSettings().runtimeMode === 'demo' ? 'connected' : 'offline'
  );
  const [availableModels, setAvailableModels] = useState<ModelInfo[]>(() => {
    const initialMode = loadSettings().runtimeMode;
    if (initialMode === 'demo') return DEMO_MODELS;
    if (initialMode === 'builtin') return BUILTIN_MODELS;
    return [];
  });
  const [isStreaming, setIsStreaming] = useState(false);
  const [bulletins, setBulletins] = useState<ThreatBulletin[]>([]);
  const [intelLoading, setIntelLoading] = useState(true);
  const [intelError, setIntelError] = useState<string | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const voice = useVoiceAssistant({
    currentInput: input,
    onTranscriptChange: setInput,
    voiceName: settings.voiceName,
    voiceRate: settings.voiceRate,
    voiceLang: settings.voiceLang,
  });

  const autoVoiceOutputRef = useRef(settings.autoVoiceOutput);
  autoVoiceOutputRef.current = settings.autoVoiceOutput;
  const speakMessageRef = useRef(voice.speakMessage);
  speakMessageRef.current = voice.speakMessage;
  const stopSpeechRef = useRef(voice.stopSpeech);
  stopSpeechRef.current = voice.stopSpeech;

  const activeSession = useMemo(
    () => sessions.find((s) => s.id === activeSessionId) ?? null,
    [sessions, activeSessionId]
  );

  // Persist sessions, activeSessionId, settings, and sidebar state
  useEffect(() => {
    if (!ephemeralMode) {
      saveSessions(sessions);
    }
  }, [sessions, ephemeralMode]);

  useEffect(() => {
    if (!ephemeralMode) {
      saveActiveSessionId(activeSessionId);
    }
  }, [activeSessionId, ephemeralMode]);

  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    applyThemeToDocument(settings.theme);
  }, [settings.theme]);

  useEffect(() => {
    setSoundEffectsMuted(settings.soundEffectsMuted);
  }, [settings.soundEffectsMuted]);

  // Subtle Web Audio feedback on interactive UI button clicks
  useEffect(() => {
    const handleDocumentClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const interactive = target.closest(
        'button, [role="button"], select, input[type="checkbox"], input[type="radio"]'
      );
      if (!interactive) return;
      if (
        interactive.hasAttribute('disabled') ||
        interactive.getAttribute('aria-disabled') === 'true'
      ) {
        return;
      }
      const soundAttr = interactive.getAttribute('data-sound');
      if (soundAttr === 'send' || soundAttr === 'silent') return;
      playUiClick();
    };

    document.addEventListener('click', handleDocumentClick);
    return () => document.removeEventListener('click', handleDocumentClick);
  }, []);

  useEffect(() => {
    saveSidebarOpen(sidebarOpen);
  }, [sidebarOpen]);

  // Dynamic canonical & og:url resolution for SPA SEO
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const canonicalUrl = `${window.location.origin}${window.location.pathname}`;

    let canonicalLink = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonicalLink) {
      canonicalLink = document.createElement('link');
      canonicalLink.rel = 'canonical';
      document.head.appendChild(canonicalLink);
    }
    canonicalLink.href = canonicalUrl;

    let ogUrlMeta = document.querySelector<HTMLMetaElement>('meta[property="og:url"]');
    if (!ogUrlMeta) {
      ogUrlMeta = document.createElement('meta');
      ogUrlMeta.setAttribute('property', 'og:url');
      document.head.appendChild(ogUrlMeta);
    }
    ogUrlMeta.content = canonicalUrl;
  }, []);

  // Allow Escape key to abort active stream when modals are closed
  useEffect(() => {
    if (!isStreaming || settingsOpen || windowsModalOpen || modelsModalOpen || templatesModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        abortControllerRef.current?.abort();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isStreaming, settingsOpen, windowsModalOpen, modelsModalOpen, templatesModalOpen]);

  // Run /v1/models check on mount (or whenever switching from demo to live)
  const runConnectionTest = useCallback(async (targetSettings: ApiSettings) => {
    setConnectionStatus('testing');
    try {
      const result = await testModelsEndpoint(targetSettings);
      setConnectionStatus(result.status);
      if (result.ok) {
        setAvailableModels(result.models);
      }
    } catch {
      setConnectionStatus('offline');
    }
  }, []);

  const fetchThreatIntel = useCallback(async (forceRefresh = false) => {
    setIntelLoading(true);
    setIntelError(null);
    try {
      const res = await fetch(
        forceRefresh ? '/api/threat-intel?refresh=1' : '/api/threat-intel'
      );
      const data = (await res.json()) as {
        bulletins?: ThreatBulletin[];
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || `HTTP ${res.status}`);
      }
      setBulletins(Array.isArray(data.bulletins) ? data.bulletins : []);
    } catch (err) {
      setIntelError(
        err instanceof Error ? err.message : 'Unable to reach threat intel feed'
      );
    } finally {
      setIntelLoading(false);
    }
  }, []);

  useEffect(() => {
    void runConnectionTest(settings);
    void fetchThreatIntel(false);
    // Only run initial probes once on mount; explicit re-tests happen via buttons or Settings save
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep scroll pinned near bottom while streaming or switching chats
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: isStreaming ? 'auto' : 'smooth' });
  }, [activeSession?.messages.length, activeSession?.messages[activeSession.messages.length - 1]?.content, isStreaming]);

  const handleNewChat = () => {
    if (isStreaming) {
      abortControllerRef.current?.abort();
    }
    voice.stopSpeech();
    const fresh = createSession(settings.defaultSystemPrompt);
    setSessions((prev) => [fresh, ...prev]);
    setActiveSessionId(fresh.id);
    setDraftSystemPrompt(settings.defaultSystemPrompt);
    setInput('');
  };

  const handleSelectSession = (id: string) => {
    if (isStreaming && id !== activeSessionId) {
      abortControllerRef.current?.abort();
    }
    if (id !== activeSessionId) {
      voice.stopSpeech();
    }
    setActiveSessionId(id);
  };

  const handleRenameSession = (id: string, title: string) => {
    setSessions((prev) =>
      prev.map((s) => (s.id === id ? { ...s, title, updatedAt: Date.now() } : s))
    );
  };

  const handleDeleteSession = (id: string) => {
    if (isStreaming && id === activeSessionId) {
      abortControllerRef.current?.abort();
    }
    if (id === activeSessionId) {
      voice.stopSpeech();
    }
    setSessions((prev) => {
      const remaining = prev.filter((s) => s.id !== id);
      if (activeSessionId === id) {
        setActiveSessionId(remaining[0]?.id ?? null);
      }
      return remaining;
    });
  };

  const handleClearAllChats = () => {
    if (isStreaming) {
      abortControllerRef.current?.abort();
    }
    voice.stopSpeech();
    setSessions([]);
    setActiveSessionId(null);
  };

  const handleSystemPromptChange = (nextPrompt: string) => {
    if (activeSession) {
      setSessions((prev) =>
        prev.map((s) =>
          s.id === activeSession.id ? { ...s, systemPrompt: nextPrompt } : s
        )
      );
    } else {
      setDraftSystemPrompt(nextPrompt);
    }
  };

  const handleStop = () => {
    abortControllerRef.current?.abort();
  };

  const executeStream = async (
    targetSessionId: string,
    historyUpToUser: ChatMessage[],
    systemPrompt: string
  ) => {
    stopSpeechRef.current();
    const assistantMsgId = createId();
    const useWebSearch = settings.webSearchEnabled;
    const isBuiltInTurn =
      settings.runtimeMode === 'builtin' ||
      (settings.runtimeMode === 'demo' && useWebSearch);
    const activeModel = isBuiltInTurn
      ? settings.model === 'gemini-4-hydrogen'
        ? 'gemini-4-hydrogen'
        : 'gemini-helium'
      : settings.model.trim() || 'gpt-4o-mini';

    const placeholderAssistant: ChatMessage = {
      id: assistantMsgId,
      role: 'assistant',
      content: '',
      createdAt: Date.now(),
      model: activeModel,
      webSearchUsed: useWebSearch,
    };

    setSessions((prev) =>
      prev.map((s) =>
        s.id === targetSessionId
          ? {
              ...s,
              messages: [...historyUpToUser, placeholderAssistant],
              updatedAt: Date.now(),
            }
          : s
      )
    );

    const controller = new AbortController();
    abortControllerRef.current = controller;
    setIsStreaming(true);
    setConnectionStatus('streaming');

    let accumulated = '';

    const handleToken = (chunk: string) => {
      accumulated += chunk;
      setSessions((prev) =>
        prev.map((s) =>
          s.id === targetSessionId
            ? {
                ...s,
                messages: s.messages.map((m) =>
                  m.id === assistantMsgId ? { ...m, content: accumulated } : m
                ),
                updatedAt: Date.now(),
              }
            : s
        )
      );
    };

    try {
      if (isBuiltInTurn) {
        await streamGroundedSearchChat({
          systemPrompt,
          messages: historyUpToUser,
          useSearch: useWebSearch,
          model: activeModel,
          signal: controller.signal,
          onToken: handleToken,
          onSources: (sources) => {
            setSessions((prev) =>
              prev.map((s) =>
                s.id === targetSessionId
                  ? {
                      ...s,
                      messages: s.messages.map((m) =>
                        m.id === assistantMsgId ? { ...m, sources } : m
                      ),
                    }
                  : s
              )
            );
          },
        });
      } else if (settings.runtimeMode === 'custom' && useWebSearch) {
        const latestQuery = historyUpToUser[historyUpToUser.length - 1]?.content ?? '';
        const grounded = await fetchGroundingContext(latestQuery, controller.signal);

        if (grounded.sources.length > 0) {
          setSessions((prev) =>
            prev.map((s) =>
              s.id === targetSessionId
                ? {
                    ...s,
                    messages: s.messages.map((m) =>
                      m.id === assistantMsgId ? { ...m, sources: grounded.sources } : m
                    ),
                  }
                : s
            )
          );
        }

        const enrichedSystemPrompt = grounded.summary.trim()
          ? `${systemPrompt.trim()}\n\n[REAL-TIME WEB SEARCH GROUNDING]\n${grounded.summary.trim()}`
          : systemPrompt;

        await streamChatCompletion({
          settings,
          systemPrompt: enrichedSystemPrompt,
          messages: historyUpToUser,
          signal: controller.signal,
          onToken: handleToken,
        });
      } else {
        await streamChatCompletion({
          settings,
          systemPrompt,
          messages: historyUpToUser,
          signal: controller.signal,
          onToken: handleToken,
        });
      }

      setConnectionStatus('connected');
      playStreamComplete();
      if (autoVoiceOutputRef.current && accumulated.trim().length > 0) {
        speakMessageRef.current(assistantMsgId, accumulated);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        // Keep whatever tokens were already streamed cleanly
        setSessions((prev) =>
          prev.map((s) => {
            if (s.id !== targetSessionId) return s;
            const updatedMessages = s.messages
              .map((m) =>
                m.id === assistantMsgId
                  ? {
                      ...m,
                      content: accumulated || '_Generation stopped._',
                    }
                  : m
              );
            return { ...s, messages: updatedMessages, updatedAt: Date.now() };
          })
        );
        setConnectionStatus(settings.demoMode ? 'connected' : 'connected');
      } else {
        const message =
          err instanceof Error
            ? err.message
            : 'Connection error while streaming completion.';
        setSessions((prev) =>
          prev.map((s) =>
            s.id === targetSessionId
              ? {
                  ...s,
                  messages: s.messages.map((m) =>
                    m.id === assistantMsgId
                      ? { ...m, content: message, isError: true }
                      : m
                  ),
                  updatedAt: Date.now(),
                }
              : s
          )
        );
        setConnectionStatus('offline');
      }
    } finally {
      abortControllerRef.current = null;
      setIsStreaming(false);
    }
  };

  const handleSendPrompt = async (overridePrompt?: string) => {
    const text = (overridePrompt ?? input).trim();
    if (!text || isStreaming) return;

    playMessageSend();

    if (!overridePrompt) {
      setInput('');
    }

    const userMsg: ChatMessage = {
      id: createId(),
      role: 'user',
      content: text,
      createdAt: Date.now(),
    };

    let targetSessionId = activeSession?.id ?? null;
    let targetSystemPrompt = activeSession?.systemPrompt ?? draftSystemPrompt;
    let updatedHistory: ChatMessage[] = [];

    if (!targetSessionId) {
      const created = createSession(draftSystemPrompt);
      created.title = deriveChatTitle(text);
      created.messages = [userMsg];
      targetSessionId = created.id;
      targetSystemPrompt = created.systemPrompt;
      updatedHistory = [userMsg];
      setSessions((prev) => [created, ...prev]);
      setActiveSessionId(created.id);
    } else {
      const current = sessions.find((s) => s.id === targetSessionId);
      const currentMessages = current?.messages ?? [];
      updatedHistory = [...currentMessages, userMsg];
      const nextTitle =
        currentMessages.length === 0 ? deriveChatTitle(text) : current?.title ?? 'Conversation';

      setSessions((prev) =>
        prev.map((s) =>
          s.id === targetSessionId
            ? {
                ...s,
                title: nextTitle,
                messages: updatedHistory,
                updatedAt: Date.now(),
              }
            : s
        )
      );
    }

    await executeStream(targetSessionId, updatedHistory, targetSystemPrompt);
  };

  const handleRegenerateLast = async () => {
    if (!activeSession || isStreaming || activeSession.messages.length === 0) return;

    // Drop the trailing assistant message and re-stream from the last user message
    const lastIdx = activeSession.messages.length - 1;
    const baseHistory =
      activeSession.messages[lastIdx]?.role === 'assistant'
        ? activeSession.messages.slice(0, lastIdx)
        : activeSession.messages;

    if (baseHistory.length === 0) return;
    await executeStream(activeSession.id, baseHistory, activeSession.systemPrompt);
  };

  const handleSaveSettings = (next: ApiSettings) => {
    setSettings(next);
    if (!activeSession) {
      setDraftSystemPrompt(next.defaultSystemPrompt);
    }
    void runConnectionTest(next);
  };

  const handleRuntimeModeChange = (mode: RuntimeMode) => {
    const nextModel =
      mode === 'demo'
        ? DEMO_MODELS[0].id
        : mode === 'builtin'
        ? settings.model === 'gemini-4-hydrogen'
          ? 'gemini-4-hydrogen'
          : 'gemini-helium'
        : settings.model === 'cipherdesk-demo-70b' ||
          settings.model === 'gemini-helium' ||
          settings.model === 'gemini-4-hydrogen'
        ? ''
        : settings.model;

    const nextSettings: ApiSettings = {
      ...settings,
      runtimeMode: mode,
      demoMode: mode === 'demo',
      model: nextModel,
      activeProfileId: mode === 'custom' ? settings.activeProfileId : null,
    };

    if (mode === 'demo') setAvailableModels(DEMO_MODELS);
    if (mode === 'builtin') setAvailableModels(BUILTIN_MODELS);
    if (mode === 'custom') setAvailableModels([]);

    setSettings(nextSettings);
    void runConnectionTest(nextSettings);
  };

  const handleOpenModelsManager = (tab: 'models' | 'cline' = 'models') => {
    setModelsModalTab(tab);
    setModelsModalOpen(true);
  };

  const handleActivateProfile = (profile: SavedModelProfile) => {
    const nextSettings: ApiSettings = {
      ...settings,
      runtimeMode: 'custom',
      demoMode: false,
      baseUrl: profile.baseUrl,
      apiKey: profile.apiKey,
      persistApiKey: profile.persistApiKey,
      model: profile.modelId,
      temperature: profile.temperature,
      activeProfileId: profile.id,
    };
    setSettings(nextSettings);
    void runConnectionTest(nextSettings);
  };

  const handleAddModels = (profiles: SavedModelProfile[], activateFirst = false) => {
    const first = profiles[0];
    setSettings((prev) => {
      const nextSaved = [...profiles, ...prev.savedModels];
      if (activateFirst && first) {
        const next: ApiSettings = {
          ...prev,
          runtimeMode: 'custom',
          demoMode: false,
          baseUrl: first.baseUrl,
          apiKey: first.apiKey,
          persistApiKey: first.persistApiKey,
          model: first.modelId,
          temperature: first.temperature,
          savedModels: nextSaved,
          activeProfileId: first.id,
        };
        void runConnectionTest(next);
        return next;
      }
      return {
        ...prev,
        savedModels: nextSaved,
      };
    });
  };

  const handleDeleteProfile = (profileId: string) => {
    setSettings((prev) => ({
      ...prev,
      savedModels: prev.savedModels.filter((p) => p.id !== profileId),
      activeProfileId: prev.activeProfileId === profileId ? null : prev.activeProfileId,
    }));
  };

  const handleSelectSavedProfile = (profileId: string) => {
    const found = settings.savedModels.find((p) => p.id === profileId);
    if (found) {
      handleActivateProfile(found);
    }
  };

  const handleLoadSecurityTemplate = (systemPrompt: string, starterQuery?: string) => {
    handleSystemPromptChange(systemPrompt);
    if (starterQuery) {
      setInput(starterQuery);
    }
  };

  const handleExportMarkdown = () => {
    if (!activeSession || activeSession.messages.length === 0) return;
    const lines: string[] = [
      `# ${activeSession.title}`,
      '',
      `> Model: \`${settings.model}\``,
      '',
    ];
    for (const msg of activeSession.messages) {
      const heading = msg.role === 'user' ? '## You' : '## Dark Web AI';
      lines.push(heading, '', msg.content, '');
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const safeSlug = activeSession.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    link.href = url;
    link.download = `${safeSlug || 'cipherdesk-chat'}.md`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const activeSystemPrompt = activeSession?.systemPrompt ?? draftSystemPrompt;
  const messages = activeSession?.messages ?? [];

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#08090C] text-[#F4F4F5]">
      <Sidebar
        open={sidebarOpen}
        onCloseMobile={() => setSidebarOpen(false)}
        onCollapseDesktop={() => setSidebarOpen(false)}
        sessions={sessions}
        activeSessionId={activeSessionId}
        onSelectSession={handleSelectSession}
        onNewChat={handleNewChat}
        onRenameSession={handleRenameSession}
        onDeleteSession={handleDeleteSession}
        onOpenSettings={() => setSettingsOpen(true)}
        settings={settings}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar
          chatTitle={activeSession?.title ?? 'Dark Web AI'}
          hasMessages={messages.length > 0}
          ephemeralMode={ephemeralMode}
          onToggleEphemeral={() => setEphemeralMode((prev) => !prev)}
          onExportMarkdown={handleExportMarkdown}
          onOpenWindowsDownload={() => setWindowsModalOpen(true)}
          sidebarOpen={sidebarOpen}
          onToggleSidebar={() => setSidebarOpen((prev) => !prev)}
          status={connectionStatus}
          settings={settings}
          onTestConnection={() => void runConnectionTest(settings)}
          onOpenSettings={() => setSettingsOpen(true)}
          bulletins={bulletins}
          intelLoading={intelLoading}
          intelError={intelError}
          onRefreshIntel={() => void fetchThreatIntel(true)}
          onAnalyzeBulletin={(bulletin) => {
            if (isStreaming) return;
            const query = `Analyze threat advisory ${bulletin.cveId} (${bulletin.vendorProject} ${bulletin.product} — ${bulletin.vulnerabilityName}, added ${bulletin.dateAdded}). Required action: ${bulletin.requiredAction || 'Review vendor guidance'}. Summarize impact, exploitation risk, and defensive mitigations.`;
            void handleSendPrompt(query);
          }}
        />

        <div className="relative flex flex-1 flex-col overflow-hidden bg-[#08090C]">
          {/* Anonymous group background artwork with measured contrast scrim */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
            {!bgImageFailed ? (
              <img
                src="./src/assets/images/anonymous_group_bg_1797663882581.jpg"
                alt="Anonymous collective silhouette background"
                referrerPolicy="no-referrer"
                onError={() => setBgImageFailed(true)}
                className="h-full w-full object-cover object-center opacity-18"
              />
            ) : (
              <div className="h-full w-full bg-[radial-gradient(circle_at_top,_rgba(225,29,72,0.12),_#08090C_70%)]" />
            )}
            <div className="absolute inset-0 bg-gradient-to-b from-[#08090C]/80 via-[#08090C]/75 to-[#08090C]/95" />
          </div>

          <main className="relative z-10 flex-1 overflow-y-auto px-4 py-6 sm:px-6">
            {messages.length === 0 ? (
              <EmptyState
                settings={settings}
                systemPrompt={activeSystemPrompt}
                ephemeralMode={ephemeralMode}
                ttsSupported={voice.ttsSupported}
                onRuntimeModeChange={handleRuntimeModeChange}
                onSystemPromptChange={handleSystemPromptChange}
                onToggleWebSearch={() =>
                  setSettings((prev) => ({
                    ...prev,
                    webSearchEnabled: !prev.webSearchEnabled,
                  }))
                }
                onToggleEphemeral={() => setEphemeralMode((prev) => !prev)}
                onToggleAutoVoiceOutput={() => {
                  if (settings.autoVoiceOutput) {
                    voice.stopSpeech();
                  }
                  setSettings((prev) => ({
                    ...prev,
                    autoVoiceOutput: !prev.autoVoiceOutput,
                  }));
                }}
                onSelectPrompt={(prompt) => void handleSendPrompt(prompt)}
                onOpenSettings={() => setSettingsOpen(true)}
                onOpenModelsManager={handleOpenModelsManager}
                onOpenPromptTemplates={() => setTemplatesModalOpen(true)}
                onOpenWindowsDownload={() => setWindowsModalOpen(true)}
              />
            ) : (
              <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 pb-4">
                {messages.map((msg, index) => {
                  const isLast = index === messages.length - 1;
                  return (
                    <ChatMessageRow
                      key={msg.id}
                      message={msg}
                      isStreaming={isStreaming && isLast && msg.role === 'assistant'}
                      isLastAssistant={isLast && msg.role === 'assistant'}
                      onRegenerate={handleRegenerateLast}
                      ttsSupported={voice.ttsSupported}
                      isSpeakingThis={
                        voice.isSpeaking && voice.speakingMessageId === msg.id
                      }
                      isSpeechPaused={voice.isSpeechPaused}
                      ttsLevels={voice.ttsLevels}
                      onSpeak={() => voice.speakMessage(msg.id, msg.content)}
                      onStopSpeak={voice.stopSpeech}
                    />
                  );
                })}
                <div ref={messagesEndRef} />
              </div>
            )}
          </main>
        </div>

        <ChatComposer
          input={input}
          onInputChange={setInput}
          systemPrompt={activeSystemPrompt}
          defaultSystemPrompt={settings.defaultSystemPrompt}
          onSystemPromptChange={handleSystemPromptChange}
          runtimeMode={settings.runtimeMode}
          onRuntimeModeChange={handleRuntimeModeChange}
          webSearchEnabled={settings.webSearchEnabled}
          onToggleWebSearch={() =>
            setSettings((prev) => ({
              ...prev,
              webSearchEnabled: !prev.webSearchEnabled,
            }))
          }
          autoVoiceOutput={settings.autoVoiceOutput}
          onToggleAutoVoiceOutput={() => {
            if (settings.autoVoiceOutput) {
              voice.stopSpeech();
            }
            setSettings((prev) => ({
              ...prev,
              autoVoiceOutput: !prev.autoVoiceOutput,
            }));
          }}
          sttSupported={voice.sttSupported}
          ttsSupported={voice.ttsSupported}
          isListening={voice.isListening}
          interimTranscript={voice.interimTranscript}
          speechError={voice.speechError}
          micLevels={voice.micLevels}
          isSpeaking={voice.isSpeaking}
          isSpeechPaused={voice.isSpeechPaused}
          ttsLevels={voice.ttsLevels}
          onToggleListening={voice.toggleListening}
          onStopListening={voice.stopListening}
          onPauseSpeech={voice.pauseSpeech}
          onResumeSpeech={voice.resumeSpeech}
          onStopSpeech={voice.stopSpeech}
          onClearSpeechError={voice.clearSpeechError}
          isStreaming={isStreaming}
          onSend={() => void handleSendPrompt()}
          onStop={handleStop}
          currentModel={settings.model}
          availableModels={availableModels}
          onModelChange={(modelId) =>
            setSettings((prev) => ({
              ...prev,
              model: modelId,
              activeProfileId: null,
            }))
          }
          savedModels={settings.savedModels}
          activeProfileId={settings.activeProfileId}
          onSelectSavedProfile={handleSelectSavedProfile}
          onOpenModelsManager={handleOpenModelsManager}
          onOpenPromptTemplates={() => setTemplatesModalOpen(true)}
        />
      </div>

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onSaveSettings={handleSaveSettings}
        onConnectionTested={(status, models) => {
          setConnectionStatus(status);
          if (models.length > 0) setAvailableModels(models);
        }}
        onClearAllChats={handleClearAllChats}
        sessionCount={sessions.length}
        availableVoices={voice.availableVoices}
        onOpenModelsManager={handleOpenModelsManager}
        onOpenPromptTemplates={() => setTemplatesModalOpen(true)}
      />

      <ModelsManagerModal
        open={modelsModalOpen}
        initialTab={modelsModalTab}
        onClose={() => setModelsModalOpen(false)}
        settings={settings}
        onAddModels={handleAddModels}
        onActivateProfile={handleActivateProfile}
        onDeleteProfile={handleDeleteProfile}
      />

      <PromptTemplatesModal
        open={templatesModalOpen}
        onClose={() => setTemplatesModalOpen(false)}
        activeSystemPrompt={activeSystemPrompt}
        onLoadSystemPrompt={handleLoadSecurityTemplate}
      />

      <WindowsDownloadModal
        open={windowsModalOpen}
        onClose={() => setWindowsModalOpen(false)}
        windowsExeUrl={settings.windowsExeUrl}
        onUpdateWindowsExeUrl={(windowsExeUrl) =>
          setSettings((prev) => ({ ...prev, windowsExeUrl }))
        }
      />
    </div>
  );
}
