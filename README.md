# Dark Web AI (arnzo.com)

A high-contrast dark AI workstation built with React 19, TypeScript, Vite, Tailwind CSS v4, Express, `@google/genai`, and Electron. Supports Built-in AI with live Google Search grounding, direct browser connections to any OpenAI-compatible `/v1` endpoint, an OpenAI-compatible `/api/v1` bridge for Cline/IDE extensions, Web Speech voice I/O, customizable OLED themes, and Windows `.exe` packaging.

> Full architecture, API schemas, SSE contracts, CSS theme tokens, and storage specs are documented in **[DEVELOPER.md](./DEVELOPER.md)**.

## Core Capabilities

- **Multi-Engine Runtime**: Switch seamlessly between **Demo Simulator**, **Built-in AI** (`/api/chat/grounded`), and **Custom `/v1` API** (Ollama, LM Studio, OpenRouter, DeepSeek, Groq, OpenAI, vLLM, or Cloudflare Tunnels).
- **Cline & IDE `/api/v1` Bridge**: Built-in OpenAI-compatible `/api/v1/models` and `/api/v1/chat/completions` endpoints with CORS `*` for VS Code extensions like Cline, Roo Code, and Continue.
- **Live Web Search Grounding & CISA KEV Ticker**: Optional real-time Google Search grounding with source citations plus a live, collapsible CISA Known Exploited Vulnerabilities ticker in the header.
- **Web Speech Voice I/O & Soundwaves**: Continuous speech-to-text microphone input and Markdown-aware text-to-speech narration with live 60fps soundwave visualizers.
- **Security Personas & Prompt Templates**: Instant persona switching and 9 pre-built MITRE ATT&CK, OWASP WSTG, CVE triage, API/JWT, Cloud IAM, and Sigma detection playbooks.
- **OLED & Accent Theme Customizer**: Choose neon accents or custom hex colors paired with OLED surface presets including True Pitch `#000000`.
- **Ephemeral Privacy & Markdown Export**: Keep conversations strictly in RAM without touching `localStorage`, or export threads as `.md`.
- **Windows Desktop `.exe` Packaging**: Electron wrapper (`electron/main.cjs`), `electron-builder.yml` (x64 NSIS + Portable `.exe`), and GitHub Actions release workflow.

## Quick Start

```bash
npm install
npm run dev
```

Set `GEMINI_API_KEY` in `.env` to enable Built-in AI, Google Search grounding, and the `/api/v1` bridge. Open `http://localhost:3000` in your browser.

## Verification & Production Build

```bash
npm run lint
npm run build
NODE_ENV=production npm start
```

## Windows `.exe` Release Pipeline

1. Push a version tag:

```bash
git tag v1.0.0
git push origin v1.0.0
```

2. `.github/workflows/build-windows-exe.yml` builds the app on `windows-latest` and attaches `Dark-Web-AI-x64-nsis.exe` and `Dark-Web-AI-x64-portable.exe` to the GitHub Release.
3. Configure `VITE_WINDOWS_EXE_URL` in `.env` or inside the in-app **Windows `.exe`** dialog.

## License

Released under the [MIT License](./LICENSE). Maintained by [arnzo.com](https://arnzo.com).
