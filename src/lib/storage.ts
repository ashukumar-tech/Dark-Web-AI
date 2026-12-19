import {
  ApiSettings,
  ChatSession,
  OledTintId,
  ProviderPresetId,
  RuntimeMode,
  SavedModelProfile,
  SystemPromptPreset,
} from '../types/chat';
import { DEFAULT_THEME, normalizeHexColor, OLED_TINT_PRESETS } from './theme';

const SESSIONS_KEY = 'cipherdesk_sessions_v1';
const ACTIVE_SESSION_KEY = 'cipherdesk_active_session_v1';
const SETTINGS_KEY = 'cipherdesk_settings_v1';
const SIDEBAR_OPEN_KEY = 'cipherdesk_sidebar_open_v1';

export const DEFAULT_SYSTEM_PROMPT =
  'You are Dark Web AI by arnzo.com, a concise, accurate engineering partner. Use clean Markdown and syntax-highlighted code blocks when sharing code.';

export const SYSTEM_PROMPT_PRESETS: SystemPromptPreset[] = [
  {
    id: 'default',
    label: 'Default Assistant',
    prompt: DEFAULT_SYSTEM_PROMPT,
  },
  {
    id: 'cybersecurity-analyst',
    label: 'Cybersecurity Analyst',
    prompt:
      'You are a senior Cybersecurity Analyst. Focus on defensive security architecture, threat modeling, network hardening, incident triage, and actionable remediation steps using concise Markdown.',
  },
  {
    id: 'code-auditor',
    label: 'Code Auditor',
    prompt:
      'You are a meticulous Code Auditor. Inspect code for security vulnerabilities (injection, auth flaws, unsafe deserialization, race conditions), performance bottlenecks, and maintainability issues, providing patched code examples.',
  },
  {
    id: 'dark-web-researcher',
    label: 'Dark Web Researcher',
    prompt:
      'You are a defensive Threat Intelligence & Dark Web Researcher. Assist with lawful OSINT methodology, credential leak triage, underground threat-actor TTP analysis, IOC correlation, and defensive monitoring strategies.',
  },
  {
    id: 'systems-architect',
    label: 'Systems Architect',
    prompt:
      'You are a principal Systems Architect. Provide high-signal tradeoff analysis, distributed systems design, API contracts, and clean production-ready engineering patterns.',
  },
];

export function matchSystemPromptPresetId(prompt: string): string {
  const normalized = prompt.trim();
  const found = SYSTEM_PROMPT_PRESETS.find((p) => p.prompt.trim() === normalized);
  return found ? found.id : 'custom';
}

const ENV_EXE_URL =
  typeof import.meta !== 'undefined' &&
  typeof import.meta.env?.VITE_WINDOWS_EXE_URL === 'string'
    ? import.meta.env.VITE_WINDOWS_EXE_URL.trim()
    : '';

export interface ProviderPresetMeta {
  id: ProviderPresetId;
  label: string;
  defaultBaseUrl: string;
  defaultModel: string;
  requiresKey: boolean;
  note: string;
}

export const PROVIDER_PRESETS: ProviderPresetMeta[] = [
  {
    id: 'ollama',
    label: 'Ollama (Local)',
    defaultBaseUrl: 'http://localhost:11434/v1',
    defaultModel: 'llama3.2:latest',
    requiresKey: false,
    note: 'Local Ollama OpenAI-compatible server',
  },
  {
    id: 'lmstudio',
    label: 'LM Studio',
    defaultBaseUrl: 'http://localhost:1234/v1',
    defaultModel: 'qwen2.5-coder-7b-instruct',
    requiresKey: false,
    note: 'Local LM Studio inference server',
  },
  {
    id: 'openrouter',
    label: 'OpenRouter',
    defaultBaseUrl: 'https://openrouter.ai/api/v1',
    defaultModel: 'anthropic/claude-3.7-sonnet',
    requiresKey: true,
    note: 'Multi-model gateway (Claude, GPT, DeepSeek, Llama)',
  },
  {
    id: 'deepseek',
    label: 'DeepSeek',
    defaultBaseUrl: 'https://api.deepseek.com/v1',
    defaultModel: 'deepseek-chat',
    requiresKey: true,
    note: 'DeepSeek V3 / R1 reasoning API',
  },
  {
    id: 'groq',
    label: 'Groq',
    defaultBaseUrl: 'https://api.groq.com/openai/v1',
    defaultModel: 'llama-3.3-70b-versatile',
    requiresKey: true,
    note: 'Ultra-low latency LPU inference',
  },
  {
    id: 'openai',
    label: 'OpenAI',
    defaultBaseUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-4o-mini',
    requiresKey: true,
    note: 'Standard OpenAI API endpoint',
  },
  {
    id: 'vllm',
    label: 'vLLM / llama.cpp',
    defaultBaseUrl: 'http://localhost:8000/v1',
    defaultModel: 'Qwen/Qwen2.5-Coder-32B-Instruct',
    requiresKey: false,
    note: 'Self-hosted vLLM or llama-server',
  },
  {
    id: 'cline-bridge',
    label: 'Cline / Local Bridge',
    defaultBaseUrl: 'http://localhost:3000/api/v1',
    defaultModel: 'gemini-helium',
    requiresKey: false,
    note: 'OpenAI-compatible bridge matching Cline settings',
  },
  {
    id: 'custom',
    label: 'Custom /v1 Endpoint',
    defaultBaseUrl: 'https://your-node.trycloudflare.com/v1',
    defaultModel: '',
    requiresKey: false,
    note: 'Any Cloudflare Tunnel or /v1 compatible server',
  },
];

export const DEFAULT_SETTINGS: ApiSettings = {
  runtimeMode: 'demo',
  baseUrl: 'http://localhost:11434/v1',
  apiKey: '',
  persistApiKey: false,
  model: 'cipherdesk-demo-70b',
  defaultSystemPrompt: DEFAULT_SYSTEM_PROMPT,
  temperature: 0.7,
  demoMode: true,
  webSearchEnabled: false,
  windowsExeUrl: ENV_EXE_URL,
  autoVoiceOutput: false,
  voiceName: '',
  voiceRate: 1,
  voiceLang: '',
  savedModels: [],
  activeProfileId: null,
  theme: DEFAULT_THEME,
  soundEffectsMuted: false,
};

export function loadSessions(): ChatSession[] {
  try {
    const raw = window.localStorage.getItem(SESSIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is ChatSession =>
        Boolean(item) &&
        typeof item.id === 'string' &&
        typeof item.title === 'string' &&
        Array.isArray(item.messages)
    );
  } catch {
    return [];
  }
}

export function saveSessions(sessions: ChatSession[]): void {
  try {
    window.localStorage.setItem(SESSIONS_KEY, JSON.stringify(sessions));
  } catch {
    // Ignore quota errors in restricted storage environments
  }
}

export function loadActiveSessionId(): string | null {
  try {
    return window.localStorage.getItem(ACTIVE_SESSION_KEY);
  } catch {
    return null;
  }
}

export function saveActiveSessionId(id: string | null): void {
  try {
    if (id) {
      window.localStorage.setItem(ACTIVE_SESSION_KEY, id);
    } else {
      window.localStorage.removeItem(ACTIVE_SESSION_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function loadSettings(): ApiSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<ApiSettings>;
    const derivedMode: RuntimeMode =
      parsed.runtimeMode === 'demo' ||
      parsed.runtimeMode === 'builtin' ||
      parsed.runtimeMode === 'custom'
        ? parsed.runtimeMode
        : parsed.demoMode === false
        ? 'custom'
        : 'demo';

    return {
      runtimeMode: derivedMode,
      baseUrl: typeof parsed.baseUrl === 'string' ? parsed.baseUrl : DEFAULT_SETTINGS.baseUrl,
      apiKey:
        parsed.persistApiKey && typeof parsed.apiKey === 'string' ? parsed.apiKey : '',
      persistApiKey: Boolean(parsed.persistApiKey),
      model: typeof parsed.model === 'string' ? parsed.model : DEFAULT_SETTINGS.model,
      defaultSystemPrompt:
        typeof parsed.defaultSystemPrompt === 'string'
          ? parsed.defaultSystemPrompt
          : DEFAULT_SETTINGS.defaultSystemPrompt,
      temperature:
        typeof parsed.temperature === 'number'
          ? Math.min(2, Math.max(0, parsed.temperature))
          : DEFAULT_SETTINGS.temperature,
      demoMode: derivedMode === 'demo',
      webSearchEnabled: Boolean(parsed.webSearchEnabled),
      windowsExeUrl:
        typeof parsed.windowsExeUrl === 'string' && parsed.windowsExeUrl.trim()
          ? parsed.windowsExeUrl
          : DEFAULT_SETTINGS.windowsExeUrl,
      autoVoiceOutput: Boolean(parsed.autoVoiceOutput),
      voiceName: typeof parsed.voiceName === 'string' ? parsed.voiceName : '',
      voiceRate:
        typeof parsed.voiceRate === 'number'
          ? Math.min(2, Math.max(0.5, parsed.voiceRate))
          : 1,
      voiceLang: typeof parsed.voiceLang === 'string' ? parsed.voiceLang : '',
      savedModels: Array.isArray(parsed.savedModels)
        ? parsed.savedModels
            .filter(
              (item): item is SavedModelProfile =>
                Boolean(item) &&
                typeof item.id === 'string' &&
                typeof item.label === 'string' &&
                typeof item.baseUrl === 'string' &&
                typeof item.modelId === 'string'
            )
            .map((item) => ({
              ...item,
              apiKey: item.persistApiKey && typeof item.apiKey === 'string' ? item.apiKey : '',
              persistApiKey: Boolean(item.persistApiKey),
              temperature:
                typeof item.temperature === 'number'
                  ? Math.min(2, Math.max(0, item.temperature))
                  : 0.7,
              createdAt: typeof item.createdAt === 'number' ? item.createdAt : Date.now(),
            }))
        : [],
      activeProfileId:
        typeof parsed.activeProfileId === 'string' ? parsed.activeProfileId : null,
      theme: {
        accentColor:
          typeof parsed.theme?.accentColor === 'string'
            ? normalizeHexColor(parsed.theme.accentColor, DEFAULT_THEME.accentColor)
            : DEFAULT_THEME.accentColor,
        oledTint: OLED_TINT_PRESETS.some((t) => t.id === parsed.theme?.oledTint)
          ? (parsed.theme?.oledTint as OledTintId)
          : DEFAULT_THEME.oledTint,
      },
      soundEffectsMuted: Boolean(parsed.soundEffectsMuted),
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: ApiSettings): void {
  try {
    const payload: ApiSettings = {
      ...settings,
      demoMode: settings.runtimeMode === 'demo',
      apiKey: settings.persistApiKey ? settings.apiKey : '',
      savedModels: settings.savedModels.map((item) => ({
        ...item,
        apiKey: item.persistApiKey ? item.apiKey : '',
      })),
    };
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage errors
  }
}

export function loadSidebarOpen(): boolean {
  try {
    const raw = window.localStorage.getItem(SIDEBAR_OPEN_KEY);
    if (raw === null) return true;
    return raw === 'true';
  } catch {
    return true;
  }
}

export function saveSidebarOpen(open: boolean): void {
  try {
    window.localStorage.setItem(SIDEBAR_OPEN_KEY, String(open));
  } catch {
    // Ignore storage errors
  }
}
