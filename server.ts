import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const GROUNDING_MODEL = 'gemini-helium';

interface IncomingMessage {
  role: 'user' | 'assistant';
  content: string;
}

interface GroundedSource {
  url: string;
  title?: string;
}

function createGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function buildConversationInput(messages: IncomingMessage[]): string {
  const cleanMessages = messages.filter((m) => m.content.trim().length > 0);
  if (cleanMessages.length === 0) return '';
  if (cleanMessages.length === 1) {
    return cleanMessages[0].content;
  }
  const recent = cleanMessages.slice(-10);
  const transcript = recent
    .slice(0, -1)
    .map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`)
    .join('\n\n');
  const latest = recent[recent.length - 1].content;
  return `Conversation context:\n${transcript}\n\nLatest query (answer using live web search where relevant):\n${latest}`;
}

function extractCitationsFromInteraction(interaction: unknown): GroundedSource[] {
  const byUrl = new Map<string, GroundedSource>();
  const steps = (interaction as { steps?: Array<Record<string, unknown>> } | undefined)?.steps;
  if (!Array.isArray(steps)) return [];

  for (const step of steps) {
    if (step?.type === 'model_output' && Array.isArray(step.content)) {
      for (const block of step.content as Array<Record<string, unknown>>) {
        if (block?.type === 'text' && Array.isArray(block.annotations)) {
          for (const ann of block.annotations as Array<Record<string, unknown>>) {
            if (ann?.type === 'url_citation' && typeof ann.url === 'string' && ann.url) {
              if (!byUrl.has(ann.url)) {
                byUrl.set(ann.url, {
                  url: ann.url,
                  title: typeof ann.title === 'string' ? ann.title : undefined,
                });
              }
            }
          }
        }
      }
    }
  }

  return Array.from(byUrl.values());
}

function formatSdkError(err: unknown): { status: number; message: string } {
  if (err && typeof err === 'object') {
    const anyErr = err as { status?: number; message?: string };
    const status = typeof anyErr.status === 'number' && anyErr.status >= 400 ? anyErr.status : 500;
    const message = anyErr.message || 'Web search grounding request failed.';
    return { status, message };
  }
  return { status: 500, message: 'Web search grounding request failed.' };
}

interface ThreatBulletin {
  id: string;
  cveId: string;
  vendorProject: string;
  product: string;
  vulnerabilityName: string;
  dateAdded: string;
  requiredAction: string;
  url: string;
}

const CISA_KEV_URL =
  'https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json';
const INTEL_CACHE_TTL_MS = 15 * 60 * 1000;
let cachedIntel: { fetchedAt: number; bulletins: ThreatBulletin[] } | null = null;

async function fetchLiveThreatIntel(forceRefresh = false): Promise<ThreatBulletin[]> {
  if (
    !forceRefresh &&
    cachedIntel &&
    Date.now() - cachedIntel.fetchedAt < INTEL_CACHE_TTL_MS
  ) {
    return cachedIntel.bulletins;
  }

  const response = await fetch(CISA_KEV_URL, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(7000),
  });

  if (!response.ok) {
    throw new Error(`CISA KEV feed returned HTTP ${response.status}`);
  }

  const data = (await response.json()) as {
    vulnerabilities?: Array<{
      cveID?: string;
      vendorProject?: string;
      product?: string;
      vulnerabilityName?: string;
      dateAdded?: string;
      requiredAction?: string;
    }>;
  };

  const list = Array.isArray(data.vulnerabilities) ? data.vulnerabilities : [];
  const bulletins: ThreatBulletin[] = list
    .filter((v) => Boolean(v?.cveID && v?.vulnerabilityName))
    .sort((a, b) => (b.dateAdded ?? '').localeCompare(a.dateAdded ?? ''))
    .slice(0, 12)
    .map((v) => {
      const cveId = v.cveID ?? 'UNKNOWN-CVE';
      return {
        id: cveId,
        cveId,
        vendorProject: v.vendorProject ?? 'Vendor',
        product: v.product ?? 'Product',
        vulnerabilityName: v.vulnerabilityName ?? 'Vulnerability',
        dateAdded: v.dateAdded ?? '',
        requiredAction: v.requiredAction ?? '',
        url: `https://nvd.nist.gov/vuln/detail/${encodeURIComponent(cveId)}`,
      };
    });

  cachedIntel = { fetchedAt: Date.now(), bulletins };
  return bulletins;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // Health endpoint
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      groundingConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    });
  });

  // Live cybersecurity threat intel bulletins (CISA KEV)
  app.get('/api/threat-intel', async (req: Request, res: Response) => {
    const forceRefresh = req.query.refresh === '1';
    try {
      const bulletins = await fetchLiveThreatIntel(forceRefresh);
      res.json({
        source: 'CISA KEV',
        updatedAt: cachedIntel?.fetchedAt ?? Date.now(),
        bulletins,
      });
    } catch (err) {
      if (cachedIntel && cachedIntel.bulletins.length > 0) {
        res.json({
          source: 'CISA KEV (cached)',
          updatedAt: cachedIntel.fetchedAt,
          bulletins: cachedIntel.bulletins,
        });
        return;
      }
      const message =
        err instanceof Error ? err.message : 'Unable to fetch threat intelligence feed.';
      res.status(502).json({ error: message, bulletins: [] });
    }
  });

  // Streaming Google Search grounded chat endpoint (SSE)
  app.post('/api/chat/grounded', async (req: Request, res: Response) => {
    const ai = createGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Web search grounding requires GEMINI_API_KEY configured on the server (Settings > Secrets).',
      });
      return;
    }

    const { messages, systemPrompt, useSearch = true, model } = req.body as {
      messages?: IncomingMessage[];
      systemPrompt?: string;
      useSearch?: boolean;
      model?: string;
    };

    if (!Array.isArray(messages) || messages.length === 0) {
      res.status(400).json({ error: 'At least one message is required.' });
      return;
    }

    const inputText = buildConversationInput(messages);
    if (!inputText.trim()) {
      res.status(400).json({ error: 'Message content cannot be empty.' });
      return;
    }

    const allowedModels = new Set(['gemini-helium', 'gemini-4-hydrogen']);
    const selectedModel = model && allowedModels.has(model) ? model : GROUNDING_MODEL;

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');

    let clientClosed = false;
    req.on('close', () => {
      clientClosed = true;
    });

    try {
      const stream = await ai.interactions.create({
        model: selectedModel,
        input: inputText,
        system_instruction: systemPrompt?.trim() || undefined,
        ...(useSearch ? { tools: [{ type: 'google_search' as const }] } : {}),
        store: false,
        stream: true,
      });

      let sources: GroundedSource[] = [];

      for await (const event of stream) {
        if (clientClosed) break;

        if (event.event_type === 'step.delta' && event.delta?.type === 'text' && event.delta.text) {
          res.write(`data: ${JSON.stringify({ type: 'token', text: event.delta.text })}\n\n`);
        } else if (event.event_type === 'interaction.completed') {
          sources = extractCitationsFromInteraction(event.interaction);
        }
      }

      if (!clientClosed) {
        if (sources.length > 0) {
          res.write(`data: ${JSON.stringify({ type: 'sources', sources })}\n\n`);
        }
        res.write('data: [DONE]\n\n');
        res.end();
      }
    } catch (err) {
      const { message } = formatSdkError(err);
      if (!clientClosed) {
        res.write(`data: ${JSON.stringify({ type: 'error', error: message })}\n\n`);
        res.end();
      }
    }
  });

  // Grounding context lookup endpoint for external OpenAI-compatible models
  app.post('/api/grounding/context', async (req: Request, res: Response) => {
    const ai = createGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Web search grounding requires GEMINI_API_KEY configured on the server (Settings > Secrets).',
      });
      return;
    }

    const { query } = req.body as { query?: string };
    if (!query || !query.trim()) {
      res.status(400).json({ error: 'Query is required for web search grounding.' });
      return;
    }

    try {
      const interaction = await ai.interactions.create({
        model: GROUNDING_MODEL,
        input: `Search the live web and summarize concise, factual, timestamped intelligence relevant to this query:\n\n${query.trim()}`,
        system_instruction:
          'You are a factual real-time web intelligence retriever. Summarize verified findings concisely with dates, versions, CVEs, or metrics when present.',
        tools: [{ type: 'google_search' }],
        store: false,
      });

      const sources = extractCitationsFromInteraction(interaction);
      res.json({
        summary: interaction.output_text ?? '',
        sources,
      });
    } catch (err) {
      const { status, message } = formatSdkError(err);
      res.status(status).json({ error: message });
    }
  });

  // OpenAI-compatible external connection / Cline extension bridge (/api/v1)
  app.use('/api/v1', (req: Request, res: Response, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.get('/api/v1/models', (_req: Request, res: Response) => {
    const created = Math.floor(Date.now() / 1000);
    res.json({
      object: 'list',
      data: [
        { id: 'gemini-helium', object: 'model', created, owned_by: 'dark-web-ai' },
        { id: 'gemini-4-hydrogen', object: 'model', created, owned_by: 'dark-web-ai' },
        { id: 'dark-web-ai-search', object: 'model', created, owned_by: 'dark-web-ai-grounded' },
      ],
    });
  });

  app.post('/api/v1/chat/completions', async (req: Request, res: Response) => {
    const ai = createGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: {
          message:
            'Built-in AI server bridge requires GEMINI_API_KEY configured on the server (Settings > Secrets).',
          type: 'server_error',
        },
      });
      return;
    }

    interface OpenAIMessagePart {
      type?: string;
      text?: string;
    }
    interface OpenAIMessage {
      role?: string;
      content?: string | OpenAIMessagePart[];
    }

    const body = req.body as {
      model?: string;
      messages?: OpenAIMessage[];
      stream?: boolean;
    };

    const rawMessages = Array.isArray(body.messages) ? body.messages : [];
    const extractText = (content: string | OpenAIMessagePart[] | undefined): string => {
      if (typeof content === 'string') return content;
      if (Array.isArray(content)) {
        return content
          .filter((part) => part?.type === 'text' && typeof part.text === 'string')
          .map((part) => part.text as string)
          .join('\n');
      }
      return '';
    };

    const systemParts: string[] = [];
    const chatMessages: IncomingMessage[] = [];
    for (const msg of rawMessages) {
      const text = extractText(msg.content).trim();
      if (!text) continue;
      if (msg.role === 'system' || msg.role === 'developer') {
        systemParts.push(text);
      } else if (msg.role === 'assistant') {
        chatMessages.push({ role: 'assistant', content: text });
      } else {
        chatMessages.push({ role: 'user', content: text });
      }
    }

    const inputText = buildConversationInput(chatMessages);
    if (!inputText.trim()) {
      res.status(400).json({
        error: { message: 'At least one non-empty user message is required.', type: 'invalid_request_error' },
      });
      return;
    }

    const requestedModel = typeof body.model === 'string' ? body.model.trim() : 'gemini-helium';
    const useSearch = requestedModel === 'dark-web-ai-search';
    const sdkModel =
      requestedModel === 'gemini-4-hydrogen' ? 'gemini-4-hydrogen' : 'gemini-helium';
    const systemInstruction = systemParts.join('\n\n') || undefined;
    const completionId = `chatcmpl-${Date.now().toString(36)}`;
    const created = Math.floor(Date.now() / 1000);

    if (body.stream) {
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');

      let clientClosed = false;
      req.on('close', () => {
        clientClosed = true;
      });

      try {
        const stream = await ai.interactions.create({
          model: sdkModel,
          input: inputText,
          system_instruction: systemInstruction,
          ...(useSearch ? { tools: [{ type: 'google_search' as const }] } : {}),
          store: false,
          stream: true,
        });

        for await (const event of stream) {
          if (clientClosed) break;
          if (event.event_type === 'step.delta' && event.delta?.type === 'text' && event.delta.text) {
            res.write(
              `data: ${JSON.stringify({
                id: completionId,
                object: 'chat.completion.chunk',
                created,
                model: requestedModel,
                choices: [
                  {
                    index: 0,
                    delta: { content: event.delta.text },
                    finish_reason: null,
                  },
                ],
              })}\n\n`
            );
          }
        }

        if (!clientClosed) {
          res.write(
            `data: ${JSON.stringify({
              id: completionId,
              object: 'chat.completion.chunk',
              created,
              model: requestedModel,
              choices: [{ index: 0, delta: {}, finish_reason: 'stop' }],
            })}\n\n`
          );
          res.write('data: [DONE]\n\n');
          res.end();
        }
      } catch (err) {
        const { message } = formatSdkError(err);
        if (!clientClosed) {
          res.write(`data: ${JSON.stringify({ error: { message } })}\n\n`);
          res.end();
        }
      }
      return;
    }

    try {
      const interaction = await ai.interactions.create({
        model: sdkModel,
        input: inputText,
        system_instruction: systemInstruction,
        ...(useSearch ? { tools: [{ type: 'google_search' as const }] } : {}),
        store: false,
      });

      res.json({
        id: completionId,
        object: 'chat.completion',
        created,
        model: requestedModel,
        choices: [
          {
            index: 0,
            message: {
              role: 'assistant',
              content: interaction.output_text ?? '',
            },
            finish_reason: 'stop',
          },
        ],
      });
    } catch (err) {
      const { status, message } = formatSdkError(err);
      res.status(status).json({ error: { message, type: 'api_error' } });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Dark Web AI server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
