export type MessageRole = 'system' | 'user' | 'assistant';

export interface GroundedSource {
  url: string;
  title?: string;
}

export interface ChatMessage {
  id: string;
  role: Exclude<MessageRole, 'system'>;
  content: string;
  createdAt: number;
  model?: string;
  isError?: boolean;
  sources?: GroundedSource[];
  webSearchUsed?: boolean;
}

export interface ChatSession {
  id: string;
  title: string;
  systemPrompt: string;
  messages: ChatMessage[];
  createdAt: number;
  updatedAt: number;
}

export type ConnectionStatus = 'connected' | 'streaming' | 'offline' | 'testing';

export type RuntimeMode = 'demo' | 'builtin' | 'custom';

export type ProviderPresetId =
  | 'ollama'
  | 'lmstudio'
  | 'openrouter'
  | 'deepseek'
  | 'groq'
  | 'openai'
  | 'vllm'
  | 'cline-bridge'
  | 'custom';

export interface SavedModelProfile {
  id: string;
  label: string;
  provider: ProviderPresetId;
  baseUrl: string;
  modelId: string;
  apiKey: string;
  persistApiKey: boolean;
  temperature: number;
  createdAt: number;
}

export type OledTintId =
  | 'obsidian'
  | 'pure-oled'
  | 'midnight'
  | 'abyss'
  | 'crimson-void';

export interface ThemeSettings {
  accentColor: string;
  oledTint: OledTintId;
}

export interface ApiSettings {
  runtimeMode: RuntimeMode;
  baseUrl: string;
  apiKey: string;
  persistApiKey: boolean;
  model: string;
  defaultSystemPrompt: string;
  temperature: number;
  demoMode: boolean;
  webSearchEnabled: boolean;
  windowsExeUrl: string;
  autoVoiceOutput: boolean;
  voiceName: string;
  voiceRate: number;
  voiceLang: string;
  savedModels: SavedModelProfile[];
  activeProfileId: string | null;
  theme: ThemeSettings;
  soundEffectsMuted: boolean;
}

export interface ModelInfo {
  id: string;
  ownedBy?: string;
}

export interface ConnectionTestResult {
  ok: boolean;
  status: ConnectionStatus;
  models: ModelInfo[];
  error?: string;
  resolvedUrl: string;
}

export interface SystemPromptPreset {
  id: string;
  label: string;
  prompt: string;
}

export interface ThreatBulletin {
  id: string;
  cveId: string;
  vendorProject: string;
  product: string;
  vulnerabilityName: string;
  dateAdded: string;
  requiredAction: string;
  url: string;
}
