import {
  ApiSettings,
  ChatMessage,
  ConnectionTestResult,
  GroundedSource,
  ModelInfo,
} from '../types/chat';

export const DEMO_MODELS: ModelInfo[] = [
  { id: 'cipherdesk-demo-70b', ownedBy: 'demo-local' },
  { id: 'llama-3.3-70b-instruct', ownedBy: 'ollama-compatible' },
  { id: 'qwen-2.5-coder-32b', ownedBy: 'vllm-compatible' },
];

export const BUILTIN_MODELS: ModelInfo[] = [
  { id: 'gemini-helium', ownedBy: 'built-in-ai' },
  { id: 'gemini-4-hydrogen', ownedBy: 'built-in-ai' },
];

/**
 * Normalizes a user-supplied OpenAI-compatible Base URL and builds the target endpoint.
 * Accepts inputs like "http://localhost:11434/v1", "http://localhost:11434",
 * or "https://tunnel.example.com/v1/".
 */
export function buildEndpointUrl(rawBaseUrl: string, path: '/models' | '/chat/completions'): string {
  const cleaned = rawBaseUrl.trim().replace(/\/+$/, '');
  if (!cleaned) {
    return `http://localhost:11434/v1${path}`;
  }
  if (/\/v\d+$/i.test(cleaned)) {
    return `${cleaned}${path}`;
  }
  return `${cleaned}/v1${path}`;
}

export async function testModelsEndpoint(
  settings: ApiSettings,
  signal?: AbortSignal
): Promise<ConnectionTestResult> {
  if (settings.runtimeMode === 'demo') {
    await delay(180, signal);
    return {
      ok: true,
      status: 'connected',
      models: DEMO_MODELS,
      resolvedUrl: 'demo://local-simulator/v1/models',
    };
  }

  if (settings.runtimeMode === 'builtin') {
    try {
      const res = await fetch('/api/health', { signal });
      const data = (await res.json()) as { ok?: boolean; groundingConfigured?: boolean };
      if (!res.ok || !data.groundingConfigured) {
        return {
          ok: false,
          status: 'offline',
          models: BUILTIN_MODELS,
          resolvedUrl: '/api/chat/grounded',
          error: 'Built-in AI requires GEMINI_API_KEY configured on the server.',
        };
      }
      return {
        ok: true,
        status: 'connected',
        models: BUILTIN_MODELS,
        resolvedUrl: '/api/chat/grounded',
      };
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') throw err;
      return {
        ok: false,
        status: 'offline',
        models: BUILTIN_MODELS,
        resolvedUrl: '/api/chat/grounded',
        error: err instanceof Error ? err.message : 'Built-in AI server unreachable.',
      };
    }
  }

  const resolvedUrl = buildEndpointUrl(settings.baseUrl, '/models');

  try {
    const headers: Record<string, string> = {
      Accept: 'application/json',
    };
    if (settings.apiKey.trim()) {
      headers.Authorization = `Bearer ${settings.apiKey.trim()}`;
    }

    const response = await fetch(resolvedUrl, {
      method: 'GET',
      headers,
      signal,
    });

    if (!response.ok) {
      const errorText = await safeReadError(response);
      return {
        ok: false,
        status: 'offline',
        models: [],
        resolvedUrl,
        error: `HTTP ${response.status}: ${errorText}`,
      };
    }

    const data = (await response.json()) as {
      data?: Array<{ id?: string; owned_by?: string }>;
      models?: Array<{ id?: string; name?: string }>;
    };

    const rawList = Array.isArray(data.data)
      ? data.data
      : Array.isArray(data.models)
      ? data.models.map((m) => ({ id: m.id ?? m.name, owned_by: 'server' }))
      : [];

    const models: ModelInfo[] = rawList
      .filter((item): item is { id: string; owned_by?: string } => Boolean(item?.id))
      .map((item) => ({ id: item.id, ownedBy: item.owned_by }));

    return {
      ok: true,
      status: 'connected',
      models,
      resolvedUrl,
    };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    const message =
      err instanceof Error
        ? err.message
        : 'Unable to reach endpoint. Check URL, CORS headers, or tunnel availability.';
    return {
      ok: false,
      status: 'offline',
      models: [],
      resolvedUrl,
      error: message,
    };
  }
}

export interface StreamGroundedChatParams {
  systemPrompt: string;
  messages: ChatMessage[];
  useSearch?: boolean;
  model?: string;
  signal: AbortSignal;
  onToken: (chunk: string) => void;
  onSources: (sources: GroundedSource[]) => void;
}

export async function streamGroundedSearchChat({
  systemPrompt,
  messages,
  useSearch = true,
  model,
  signal,
  onToken,
  onSources,
}: StreamGroundedChatParams): Promise<void> {
  const payloadMessages = messages
    .filter((m) => !m.isError)
    .map((m) => ({ role: m.role, content: m.content }));

  const response = await fetch('/api/chat/grounded', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
    },
    signal,
    body: JSON.stringify({
      systemPrompt,
      messages: payloadMessages,
      useSearch,
      model,
    }),
  });

  if (!response.ok) {
    const errorText = await safeReadError(response);
    throw new Error(errorText);
  }

  if (!response.body) {
    throw new Error('Grounded search stream body unavailable.');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? '';

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || !trimmed.startsWith('data:')) continue;
        const dataStr = trimmed.slice(5).trim();
        if (dataStr === '[DONE]') return;

        const parsed = JSON.parse(dataStr) as {
          type?: string;
          text?: string;
          sources?: GroundedSource[];
          error?: string;
        };

        if (parsed.type === 'error' && parsed.error) {
          throw new Error(parsed.error);
        }
        if (parsed.type === 'token' && parsed.text) {
          onToken(parsed.text);
        }
        if (parsed.type === 'sources' && Array.isArray(parsed.sources)) {
          onSources(parsed.sources);
        }
      }
    }
  } finally {
    reader.releaseLock();
  }
}

export async function fetchGroundingContext(
  query: string,
  signal: AbortSignal
): Promise<{ summary: string; sources: GroundedSource[] }> {
  const response = await fetch('/api/grounding/context', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal,
    body: JSON.stringify({ query }),
  });

  if (!response.ok) {
    const errorText = await safeReadError(response);
    throw new Error(errorText);
  }

  return (await response.json()) as { summary: string; sources: GroundedSource[] };
}

export interface StreamChatParams {
  settings: ApiSettings;
  systemPrompt: string;
  messages: ChatMessage[];
  signal: AbortSignal;
  onToken: (chunk: string) => void;
}

export async function streamChatCompletion({
  settings,
  systemPrompt,
  messages,
  signal,
  onToken,
}: StreamChatParams): Promise<void> {
  if (settings.demoMode) {
    await streamDemoResponse({
      prompt: messages[messages.length - 1]?.content ?? '',
      systemPrompt,
      model: settings.model || DEMO_MODELS[0].id,
      signal,
      onToken,
    });
    return;
  }

  const endpoint = buildEndpointUrl(settings.baseUrl, '/chat/completions');
  const payloadMessages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [];

  if (systemPrompt.trim()) {
    payloadMessages.push({ role: 'system', content: systemPrompt.trim() });
  }

  for (const msg of messages) {
    if (!msg.isError) {
      payloadMessages.push({ role: msg.role, content: msg.content });
    }
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'text/event-stream',
  };
  if (settings.apiKey.trim()) {
    headers.Authorization = `Bearer ${settings.apiKey.trim()}`;
  }

  const response = await fetch(endpoint, {
    method: 'POST',
    headers,
    signal,
    body: JSON.stringify({
      model: settings.model.trim() || 'gpt-4o-mini',
      messages: payloadMessages,
      temperature: settings.temperature,
      stream: true,
    }),
  });

  if (!response.ok) {
    const errorText = await safeReadError(response);
    throw new Error(`Endpoint returned HTTP ${response.status}: ${errorText}`);
  }

  const contentType = response.headers.get('content-type') ?? '';
  if (contentType.includes('application/json')) {
    // Graceful fallback for servers that ignore stream: true and return standard JSON
    const json = (await response.json()) as {
      choices?: Array<{ message?: { content?: string }; text?: string }>;
    };
    const fullText =
      json.choices?.[0]?.message?.content ?? json.choices?.[0]?.text ?? '';
    if (fullText) {
      onToken(fullText);
    }
    return;
  }

  if (!response.body) {
    throw new Error('Response body stream is unavailable from this endpoint.');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? '';

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith(':')) continue;
        if (!trimmed.startsWith('data:')) continue;

        const dataStr = trimmed.slice(5).trim();
        if (dataStr === '[DONE]') {
          return;
        }

        try {
          const parsed = JSON.parse(dataStr) as {
            choices?: Array<{
              delta?: { content?: string; reasoning_content?: string };
              text?: string;
            }>;
            error?: { message?: string };
          };

          if (parsed.error?.message) {
            throw new Error(parsed.error.message);
          }

          const delta = parsed.choices?.[0]?.delta;
          const token = delta?.content ?? parsed.choices?.[0]?.text ?? '';
          if (token) {
            onToken(token);
          }
        } catch (parseErr) {
          if (parseErr instanceof SyntaxError) {
            // Skip malformed or partial JSON keepalive chunks
            continue;
          }
          throw parseErr;
        }
      }
    }

    // Flush any remaining complete SSE line in buffer
    const finalTrimmed = buffer.trim();
    if (finalTrimmed.startsWith('data:')) {
      const dataStr = finalTrimmed.slice(5).trim();
      if (dataStr && dataStr !== '[DONE]') {
        try {
          const parsed = JSON.parse(dataStr) as {
            choices?: Array<{ delta?: { content?: string }; text?: string }>;
          };
          const token = parsed.choices?.[0]?.delta?.content ?? parsed.choices?.[0]?.text ?? '';
          if (token) onToken(token);
        } catch {
          // Ignore trailing incomplete fragment
        }
      }
    }
  } finally {
    reader.releaseLock();
  }
}

async function safeReadError(response: Response): Promise<string> {
  try {
    const text = await response.text();
    if (!text) return response.statusText || 'Request failed';
    try {
      const parsed = JSON.parse(text) as { error?: { message?: string }; message?: string };
      return parsed.error?.message ?? parsed.message ?? text.slice(0, 200);
    } catch {
      return text.slice(0, 200);
    }
  } catch {
    return response.statusText || 'Request failed';
  }
}

function delay(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    const timer = window.setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      window.clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

async function streamDemoResponse({
  prompt,
  systemPrompt,
  model,
  signal,
  onToken,
}: {
  prompt: string;
  systemPrompt: string;
  model: string;
  signal: AbortSignal;
  onToken: (chunk: string) => void;
}): Promise<void> {
  const responseText = buildDemoMarkdown(prompt, systemPrompt, model);
  // Emit realistic token-sized chunks (4-12 chars) with small delays
  let cursor = 0;
  while (cursor < responseText.length) {
    if (signal.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }
    const step = Math.floor(Math.random() * 8) + 4;
    const chunk = responseText.slice(cursor, cursor + step);
    onToken(chunk);
    cursor += step;
    await delay(14, signal);
  }
}

function buildDemoMarkdown(prompt: string, systemPrompt: string, model: string): string {
  const lower = prompt.toLowerCase();
  const hasCustomSystem =
    systemPrompt.trim().length > 0 &&
    !systemPrompt.includes('Dark Web AI by arnzo.com, a concise, accurate engineering partner');

  const systemNote = hasCustomSystem
    ? `> Active system directive applied: *"${systemPrompt.trim().slice(0, 120)}${
        systemPrompt.trim().length > 120 ? '...' : ''
      }"*\n\n`
    : '';

  if (lower.includes('sse') || lower.includes('stream') || lower.includes('fetch') || lower.includes('api')) {
    return `${systemNote}Here is a clean TypeScript **SSE streaming client** pattern compatible with OpenAI, Ollama, vLLM, and llama.cpp \`/v1/chat/completions\` endpoints (simulated by \`${model}\`):

\`\`\`typescript
export async function streamCompletions(
  baseUrl: string,
  body: Record<string, unknown>,
  signal: AbortSignal,
  onToken: (token: string) => void
): Promise<void> {
  const res = await fetch(\`\${baseUrl}/chat/completions\`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...body, stream: true }),
    signal,
  });

  if (!res.ok || !res.body) {
    throw new Error(\`Stream failed with status \${res.status}\`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split(/\\r?\\n/);
    buffer = lines.pop() ?? '';

    for (const line of lines) {
      if (!line.startsWith('data: ')) continue;
      const payload = line.slice(6).trim();
      if (payload === '[DONE]') return;
      const json = JSON.parse(payload);
      const token = json.choices?.[0]?.delta?.content;
      if (token) onToken(token);
    }
  }
}
\`\`\`

### Key Resilience Details
- **Partial frame buffering**: Keeps trailing incomplete lines in \`buffer\` across \`reader.read()\` boundaries.
- **AbortController**: Cancels the underlying TCP socket immediately when you click **Stop**.
- **CORS & Tunnels**: Works seamlessly against \`localhost\` or a Cloudflare Tunnel \`/v1\` URL.`;
  }

  if (lower.includes('tunnel') || lower.includes('cloudflare') || lower.includes('ollama') || lower.includes('local')) {
    return `${systemNote}To expose a local inference server safely to **CipherDesk**, run an OpenAI-compatible runtime locally and front it with a quick Cloudflare Tunnel:

\`\`\`bash
# 1. Start Ollama or vLLM locally with CORS allowed for your web origin
OLLAMA_ORIGINS="*" ollama serve

# 2. Expose port 11434 over HTTPS with Cloudflare Tunnel
cloudflared tunnel --url http://localhost:11434
\`\`\`

Once \`cloudflared\` prints your \`https://*.trycloudflare.com\` URL:

| Setting | Example Value | Notes |
| --- | --- | --- |
| Base URL | \`https://demo-node.trycloudflare.com/v1\` | Tested via \`GET /v1/models\` |
| Model ID | \`llama3.2:latest\` | Auto-listed when connected |
| Demo Mode | \`Off\` | Toggle inside **Settings** |

Remember that browser \`localStorage\` is unencrypted, so leave **Persist API key** unchecked on shared machines.`;
  }

  if (lower.includes('python') || lower.includes('fastapi') || lower.includes('sql')) {
    return `${systemNote}Here is a minimal **FastAPI** OpenAI-compatible streaming stub you can point CipherDesk at:

\`\`\`python
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
import json, asyncio

app = FastAPI()
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

@app.get("/v1/models")
async def list_models():
    return {"object": "list", "data": [{"id": "local-custom-model", "owned_by": "local"}]}

@app.post("/v1/chat/completions")
async def chat_completions():
    async def event_stream():
        for word in ["Streaming ", "directly ", "from ", "FastAPI."]:
            chunk = {"choices": [{"delta": {"content": word}}]}
            yield f"data: {json.dumps(chunk)}\\n\\n"
            await asyncio.sleep(0.05)
        yield "data: [DONE]\\n\\n"

    return StreamingResponse(event_stream(), media_type="text/event-stream")
\`\`\`

Use the **Copy** button in the top-right corner of the code block to grab this snippet.`;
  }

  if (lower.includes('security') || lower.includes('localstorage') || lower.includes('privacy') || lower.includes('ephemeral')) {
    return `${systemNote}For a privacy-first **Dark Web AI** client running strictly in the browser, keep credential exposure minimal with these rules:

1. **Unencrypted Storage**: Browser \`localStorage\` is readable by any script executing in the same origin. Never store high-privilege production API keys persistently on shared machines.
2. **Session-Only Credentials**: Keep **Remember API key** unchecked so credentials remain in volatile JavaScript memory and vanish when the tab closes.
3. **Ephemeral Chat Mode**: Toggle **Ephemeral** in the top bar when you want conversations kept strictly in RAM without writing history to \`localStorage\`.

\`\`\`typescript
// Safe default: strip API keys before persisting settings to localStorage
export function sanitizeSettingsForStorage(settings: ApiSettings): ApiSettings {
  return {
    ...settings,
    apiKey: settings.persistApiKey ? settings.apiKey : '',
  };
}
\`\`\`

This keeps your local workflow fast while giving you explicit control over what hits disk.`;
  }

  return `${systemNote}You are running **CipherDesk** in **Demo Mode** (\`${model}\`), which simulates real-time SSE token streaming locally so you can test the workspace immediately with zero backend setup.

### What You Can Test Right Now
1. **Live Streaming & Abort**: Send any prompt and click **Stop** mid-stream to cancel generation cleanly.
2. **System Prompt Control**: Expand the compact **System Prompt** bar above the composer to steer responses per conversation.
3. **Markdown & Code Blocks**: Ask for TypeScript, Python, or Bash examples to inspect syntax highlighting and one-click copy controls:

\`\`\`typescript
interface CipherDeskEndpoint {
  baseUrl: string;   // e.g. http://localhost:11434/v1
  model: string;     // verified via GET /v1/models
  stream: true;
}

const config: CipherDeskEndpoint = {
  baseUrl: 'http://localhost:11434/v1',
  model: '${model}',
  stream: true,
};
\`\`\`

Whenever you are ready to connect a real local or tunneled model, open **Settings** in the sidebar, disable **Demo Mode**, enter your \`/v1\` Base URL, and click **Test Connection**.`;
}
