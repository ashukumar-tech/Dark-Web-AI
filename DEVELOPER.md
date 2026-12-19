# Dark Web AI — Developer Architecture & Technical Reference

> **Maintainer**: [arnzo.com](https://arnzo.com) · **Stack**: React 19, TypeScript, Vite 8, Tailwind CSS v4, Express 4, `@google/genai`, Electron  
> **Runtime Port**: `3000` (Express API + Vite SSR/SPA middleware in dev; static `dist/` in prod)

---

## 1. System Architecture

Dark Web AI operates as a full-stack hybrid workspace combining a high-contrast React SPA with an Express backend (`server.ts`) that provides:
1. **Built-in AI & Google Search Grounding** via the `@google/genai` Interactions API (`gemini-helium`, `gemini-4-hydrogen`).
2. **Live Threat Intelligence Proxy** fetching and caching CISA Known Exploited Vulnerabilities (KEV) feeds.
3. **OpenAI-Compatible `/api/v1` Bridge** with wildcard CORS for external IDEs and extensions (Cline, Roo Code, Continue).
4. **Direct Browser-to-Provider `/v1` Streaming** for Ollama, LM Studio, OpenRouter, DeepSeek, Groq, OpenAI, vLLM, or Cloudflare Tunnel endpoints.

```text
+-----------------------------------------------------------------------------+
|                           Browser / Electron Client                         |
|                                                                             |
|  App.tsx (Session & Stream Orchestrator)                                    |
|   ├── Runtime: Demo Simulator        ──► Local deterministic SSE generator  |
|   ├── Runtime: Built-in AI           ──► POST /api/chat/grounded (SSE)      |
|   ├── Runtime: Custom /v1 API        ──► Direct fetch <baseUrl>/v1/...      |
|   │                                      └─ Optional: POST /api/grounding/context
|   ├── Voice I/O (useVoiceAssistant)  ──► Web Speech API + Web Audio Analyser|
|   ├── Theme Engine (theme.ts)        ──► CSS Vars (--dw-accent, --dw-bg-*)  |
|   └── Persistence (storage.ts)       ──► localStorage (Ephemeral skips disk)|
+-----------------------------------------------------------------------------+
                                      │ HTTP / SSE (Port 3000)
                                      ▼
+-----------------------------------------------------------------------------+
|                        Express Backend (server.ts)                          |
|                                                                             |
|  ├── GET  /api/health                ──► Runtime & GEMINI_API_KEY status    |
|  ├── GET  /api/threat-intel          ──► CISA KEV JSON (15-min TTL cache)   |
|  ├── POST /api/chat/grounded         ──► @google/genai SSE + google_search  |
|  ├── POST /api/grounding/context     ──► Web-search context summarizer      |
|  └── /api/v1/* (CORS *)              ──► OpenAI-compatible bridge (Cline)   |
|       ├── GET  /api/v1/models                                               |
|       └── POST /api/v1/chat/completions (stream: true | false)              |
+-----------------------------------------------------------------------------+
```

---

## 2. Repository Layout

```text
.
├── .github/workflows/
│   └── build-windows-exe.yml      # GitHub Actions CI for x64 NSIS & Portable .exe
├── electron/
│   ├── main.cjs                   # Context-isolated BrowserWindow shell
│   └── preload.cjs                # Minimal preload bridge
├── public/
│   ├── robots.txt                 # Crawler rules
│   └── sitemap.xml                # Static XML sitemap
├── src/
│   ├── assets/                    # Brand & atmospheric artwork assets
│   ├── components/
│   │   ├── BrandLogo.tsx          # Brand emblem with inline SVG fallback
│   │   ├── ChatComposer.tsx       # Auto-grow input, system persona strip, voice & model bar
│   │   ├── ChatMessage.tsx        # Message bubble/card, GFM renderer, TTS & copy controls
│   │   ├── EmptyState.tsx         # Workspace landing view, mode switcher & starter prompts
│   │   ├── MarkdownRenderer.tsx   # react-markdown + remark-gfm + highlight.js code blocks
│   │   ├── ModelsManagerModal.tsx # Multi-model profile manager & Cline IDE bridge setup
│   │   ├── PromptTemplatesModal.tsx # 9 pentesting & security prompt script templates
│   │   ├── SettingsModal.tsx      # Endpoint config, personas, voice prefs & theme customizer
│   │   ├── Sidebar.tsx            # Collapsible history drawer with search, rename & delete
│   │   ├── SoundwaveVisualizer.tsx# 60fps compositor-only (scaleY/opacity) audio bars
│   │   ├── TopBar.tsx             # Header controls & collapsible live CISA KEV ticker
│   │   └── WindowsDownloadModal.tsx # Windows .exe download, .bat launcher & CI guide
│   ├── hooks/
│   │   └── useVoiceAssistant.ts   # Continuous STT + Web Audio mic metering + chunked TTS
│   ├── lib/
│   │   ├── openaiClient.ts        # /v1/models tester, SSE stream parser & Demo simulator
│   │   ├── securityTemplates.ts   # MITRE ATT&CK, OWASP, SAST, AD, Cloud & Sigma scripts
│   │   ├── speech.ts              # SpeechRecognition helpers & Markdown-to-speech sanitizer
│   │   ├── storage.ts             # Typed localStorage schema, personas & provider presets
│   │   └── theme.ts               # Neon accent presets, OLED tints & WCAG contrast math
│   ├── types/
│   │   └── chat.ts                # Core TypeScript domain types
│   ├── App.tsx                    # Root state machine, SSE lifecycle & keyboard handlers
│   ├── index.css                  # Tailwind v4 tokens, CSS var bindings & hljs dark theme
│   └── main.tsx                   # React 19 mount entry
├── .env.example                   # Environment variable contract
├── electron-builder.yml           # Windows NSIS + Portable build config
├── index.html                     # SEO metadata, OpenGraph, JSON-LD & Google Fonts
├── metadata.json                  # App manifest metadata
├── package.json                   # Scripts & dependencies
├── server.ts                      # Express API + Vite dev middleware entry point
├── tsconfig.json                  # TypeScript configuration
└── vite.config.ts                 # Vite + React + Tailwind v4 plugin config
```

---

## 3. Environment & Local Development

### Prerequisites
- Node.js `>= 20`
- npm or bun (`bun.lock` present)

### Environment Variables (`.env`)
| Variable | Scope | Required | Description |
| :--- | :--- | :--- | :--- |
| `GEMINI_API_KEY` | Server (`server.ts`) | For Built-in AI & Grounding | Server-side Gemini API key (`@google/genai`). Never exposed to browser clients. |
| `APP_URL` | Server / Runtime | Optional | Public origin URL injected in hosted deployments. |
| `PORT` | Server (`server.ts`) | Optional (default `3000`) | HTTP bind port (`0.0.0.0`). |
| `VITE_WINDOWS_EXE_URL` | Client (`import.meta.env`) | Optional | Pre-populated direct `.exe` URL for the Windows Download modal. |

### Commands
```bash
# Install dependencies
npm install

# Start Express + Vite HMR/middleware dev server on port 3000
npm run dev

# Type-check without emitting build artifacts
npm run lint

# Build production SPA bundle into dist/
npm run build

# Run production Express server serving dist/ + /api/*
NODE_ENV=production npm start
```

---

## 4. Backend API Reference (`server.ts`)

### `GET /api/health`
Returns server liveness and whether `GEMINI_API_KEY` is configured.
```json
{
  "ok": true,
  "groundingConfigured": true
}
```

### `GET /api/threat-intel`
Proxies and caches the top 12 latest entries from CISA's Known Exploited Vulnerabilities (KEV) JSON feed (`15m` in-memory TTL). Pass `?refresh=1` to bypass cache.
```json
{
  "source": "CISA KEV",
  "updatedAt": 1766131200000,
  "bulletins": [
    {
      "id": "CVE-2025-XXXX",
      "cveId": "CVE-2025-XXXX",
      "vendorProject": "Vendor",
      "product": "Product",
      "vulnerabilityName": "Summary",
      "dateAdded": "2026-12-18",
      "requiredAction": "Apply vendor updates...",
      "url": "https://nvd.nist.gov/vuln/detail/CVE-2025-XXXX"
    }
  ]
}
```

### `POST /api/chat/grounded`
Streams tokens over **Server-Sent Events (`text/event-stream`)** using `ai.interactions.create` with optional `google_search` tool grounding.

**Request Body:**
```json
{
  "messages": [{ "role": "user", "content": "Summarize recent TLS proxy CVEs" }],
  "systemPrompt": "You are a senior Cybersecurity Analyst...",
  "useSearch": true,
  "model": "gemini-helium"
}
```
> Allowed models: `gemini-helium` (default), `gemini-4-hydrogen`.

**SSE Frames:**
```text
data: {"type":"token","text":"Chunk..."}

data: {"type":"sources","sources":[{"url":"https://...","title":"Source Title"}]}

data: [DONE]
```

### `POST /api/grounding/context`
Retrieves a concise timestamped web-search summary and citation list so external `/v1` models (Ollama, DeepSeek, Groq, etc.) can receive live web intelligence injected before inference.

---

## 5. OpenAI-Compatible Bridge (`/api/v1`) & Cline Integration

`server.ts` mounts CORS-enabled (`Access-Control-Allow-Origin: *`) OpenAI-compatible endpoints under `/api/v1` so external coding agents like **Cline**, **Roo Code**, or **Continue** can connect directly.

### Endpoints
- `GET /api/v1/models` — Exposes `gemini-helium`, `gemini-4-hydrogen`, and `dark-web-ai-search` (enables Google Search grounding automatically).
- `POST /api/v1/chat/completions` — Accepts OpenAI `messages[]` (string or multimodal text parts), `model`, and `stream: boolean`.

### Example Verification (`curl`)
```bash
curl http://localhost:3000/api/v1/models

curl -N http://localhost:3000/api/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer dark-web-ai-local" \
  -d '{
    "model": "dark-web-ai-search",
    "stream": true,
    "messages": [
      { "role": "system", "content": "Be concise." },
      { "role": "user", "content": "Check latest Node.js LTS security release." }
    ]
  }'
```

### Cline VS Code Configuration
1. **API Provider**: `OpenAI Compatible`
2. **Base URL**: `http://localhost:3000/api/v1` (or `<your-app-origin>/api/v1`)
3. **API Key**: Any non-empty placeholder (e.g., `dark-web-ai-local`)
4. **Model ID**: `gemini-helium`, `gemini-4-hydrogen`, or `dark-web-ai-search`

---

## 6. Client Subsystems

### 6.1 Multi-Provider & Saved Model Profiles (`src/lib/storage.ts`, `ModelsManagerModal.tsx`)
Users can store multiple provider profiles (`SavedModelProfile[]`) and batch-import models from `/v1/models` or JSON presets. Built-in provider templates (`PROVIDER_PRESETS`):
- `ollama` (`http://localhost:11434/v1`)
- `lmstudio` (`http://localhost:1234/v1`)
- `openrouter` (`https://openrouter.ai/api/v1`)
- `deepseek` (`https://api.deepseek.com/v1`)
- `groq` (`https://api.groq.com/openai/v1`)
- `openai` (`https://api.openai.com/v1`)
- `vllm` (`http://localhost:8000/v1`)
- `cline-bridge` (`http://localhost:3000/api/v1`)
- `custom` (Cloudflare Tunnel / arbitrary `/v1`)

`buildEndpointUrl(rawBaseUrl, path)` automatically normalizes trailing slashes and appends `/v1` when omitted.

### 6.2 Voice Input & Narration Engine (`src/hooks/useVoiceAssistant.ts`, `src/lib/speech.ts`)
- **Speech-to-Text (STT)**: Uses browser `SpeechRecognition` / `webkitSpeechRecognition` in continuous interim mode, paired with a Web Audio API `AudioContext` + `AnalyserNode` (`fftSize = 64`) for live microphone level metering.
- **Text-to-Speech (TTS)**: Strips fenced code blocks and Markdown syntax via `stripMarkdownForSpeech()`, splits long prose into natural sentence chunks, and drives `window.speechSynthesis` with Pause/Resume/Stop controls and `onboundary` reactive pulse decay.
- **Visualizer (`SoundwaveVisualizer.tsx`)**: Renders GPU-composited bars animating strictly `transform: scaleY(...)` and `opacity` to avoid layout reflows.

### 6.3 Theme & OLED Surface Engine (`src/lib/theme.ts`, `src/index.css`)
`applyThemeToDocument(theme)` computes derived shades and WCAG relative luminance (`luminance > 0.36 ? '#050507' : '#FFFFFF'`) and updates CSS custom properties on `:root`:
- Accent tokens: `--dw-accent`, `--dw-accent-hover`, `--dw-accent-soft`, `--dw-accent-fg`, `--dw-accent-rgb`
- Surface presets (`obsidian`, `pure-oled` `#000000`, `midnight`, `abyss`, `crimson-void`): `--dw-bg-canvas`, `--dw-bg-surface`, `--dw-bg-elevated`, `--dw-border`

All core utility classes (`bg-[#08090C]`, `bg-[#09090B]`, `bg-[#121318]`, `bg-[#E11D48]`, `border-zinc-800`, etc.) map dynamically to these CSS variables in `src/index.css` so custom themes propagate across every modal and panel immediately.

### 6.4 Client Persistence & Privacy Model (`src/lib/storage.ts`)
| Key | Contents | Security Behavior |
| :--- | :--- | :--- |
| `cipherdesk_sessions_v1` | `ChatSession[]` | Skipped entirely when **Ephemeral** mode is enabled (RAM-only). |
| `cipherdesk_active_session_v1` | Active session UUID | Ignored when **Ephemeral** mode is enabled. |
| `cipherdesk_settings_v1` | `ApiSettings` + `savedModels` + `theme` | API keys are stripped (`''`) unless `persistApiKey` is explicitly enabled. |
| `cipherdesk_sidebar_open_v1` | `"true"` \| `"false"` | UI drawer state preference. |

---

## 7. Security Templates & Personas

- **Quick Personas (`SYSTEM_PROMPT_PRESETS`)**: `Default Assistant`, `Cybersecurity Analyst`, `Code Auditor`, `Dark Web Researcher`, `Systems Architect`.
- **Advanced Templates (`src/lib/securityTemplates.ts`)**: 9 structured operational playbooks covering `MITRE ATT&CK Adversary Emulation`, `CVE & Exploitability Triage`, `OWASP Web Application Pentest`, `API/OAuth2/JWT Audit`, `SAST Code Audit`, `Active Directory Tier-0`, `Cloud IAM & Kubernetes`, `Purple Team Sigma Detection`, and `OSINT & Leak Triage`.

---

## 8. Desktop Packaging (Windows `.exe`)

Configured via `electron/main.cjs`, `electron/preload.cjs`, `electron-builder.yml`, and `.github/workflows/build-windows-exe.yml`:
- **Targets**: `nsis` (`x64`) & `portable` (`x64`)
- **Output Naming**: `Dark-Web-AI-${arch}-${target}.${ext}`
- **Electron Security Defaults**: `contextIsolation: true`, `nodeIntegration: false`, external links routed to OS browser via `shell.openExternal`.
- **CI Trigger**: Pushing a tag `v*` (e.g., `git tag v1.0.0 && git push origin v1.0.0`) builds `dist/` and publishes both Windows executables to GitHub Releases.

---

## 9. Keyboard & Interaction Shortcuts

- `Enter`: Send prompt (when composer is focused without `Shift`)
- `Shift + Enter`: Insert newline in composer
- `Escape`: Abort active SSE response stream (when no modal is open) or close active modal
