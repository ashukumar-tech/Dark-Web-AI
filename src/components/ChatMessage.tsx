import React, { useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  ExternalLink,
  Globe,
  RotateCcw,
  Square,
  User,
  Volume2,
} from 'lucide-react';
import { ChatMessage as ChatMessageType } from '../types/chat';
import { BrandLogo } from './BrandLogo';
import { MarkdownRenderer } from './MarkdownRenderer';
import { SoundwaveVisualizer } from './SoundwaveVisualizer';

interface ChatMessageProps {
  message: ChatMessageType;
  isStreaming: boolean;
  isLastAssistant: boolean;
  onRegenerate?: () => void;
  ttsSupported?: boolean;
  isSpeakingThis?: boolean;
  isSpeechPaused?: boolean;
  ttsLevels?: number[];
  onSpeak?: () => void;
  onStopSpeak?: () => void;
}

function formatTime(timestamp: number): string {
  return new Intl.DateTimeFormat(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  }).format(timestamp);
}

export const ChatMessage: React.FC<ChatMessageProps> = ({
  message,
  isStreaming,
  isLastAssistant,
  onRegenerate,
  ttsSupported = false,
  isSpeakingThis = false,
  isSpeechPaused = false,
  ttsLevels,
  onSpeak,
  onStopSpeak,
}) => {
  const [copied, setCopied] = useState(false);

  const handleCopyMessage = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  if (message.role === 'user') {
    return (
      <div className="flex justify-end">
        <div className="group max-w-[85%] sm:max-w-[75%]">
          <div className="mb-1.5 flex items-center justify-end gap-2 text-[11px] text-zinc-500">
            <span className="tabular-nums">{formatTime(message.createdAt)}</span>
            <span aria-hidden="true">·</span>
            <span className="font-medium text-zinc-300">You</span>
            <span className="flex h-5 w-5 items-center justify-center rounded border border-zinc-800/80 bg-[#09090B] text-zinc-400">
              <User className="h-3 w-3" />
            </span>
          </div>
          <div className="rounded-xl border border-zinc-800/80 bg-[#09090B]/92 backdrop-blur-xs px-4 py-3 text-[15px] leading-relaxed text-zinc-100 whitespace-pre-wrap break-words">
            {message.content}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="group flex flex-col">
      <div className="mb-2 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2 text-[11px] text-zinc-400">
          <BrandLogo size="xs" />
          <span className="font-medium text-zinc-200 text-xs">Dark Web AI</span>
          {message.model && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-zinc-400">{message.model}</span>
            </>
          )}
          {message.webSearchUsed && (
            <>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-rose-300">
                <Globe className="h-3 w-3 text-[#E11D48]" />
                <span>Web Grounded</span>
              </span>
            </>
          )}
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{formatTime(message.createdAt)}</span>
        </div>

        {!isStreaming && message.content.trim().length > 0 && (
          <div
            className={`flex items-center gap-1.5 ${
              isSpeakingThis
                ? 'opacity-100'
                : 'opacity-100 sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100 sm:group-focus-within:opacity-100'
            }`}
          >
            {ttsSupported && !message.isError && onSpeak && (
              isSpeakingThis ? (
                <button
                  type="button"
                  onClick={onStopSpeak}
                  title="Stop voice narration"
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#E11D48]/60 bg-[#E11D48]/15 px-2 py-1 text-xs text-rose-200 transition-colors hover:bg-[#E11D48]/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D48] whitespace-nowrap shrink-0"
                >
                  <SoundwaveVisualizer
                    mode={isSpeechPaused ? 'paused' : 'speaking'}
                    levels={ttsLevels}
                    barCount={5}
                    size="xs"
                  />
                  <Square className="h-2.5 w-2.5 fill-current text-[#E11D48]" />
                  <span>Stop</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onSpeak}
                  title="Narrate response aloud"
                  className="inline-flex items-center gap-1 rounded-md border border-zinc-800 bg-[#09090B] px-2 py-1 text-xs text-zinc-400 transition-colors hover:border-zinc-700 hover:text-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D48] whitespace-nowrap shrink-0"
                >
                  <Volume2 className="h-3 w-3" />
                  <span>Listen</span>
                </button>
              )
            )}
            {isLastAssistant && onRegenerate && (
              <button
                type="button"
                onClick={onRegenerate}
                title="Regenerate response"
                className="inline-flex items-center gap-1 rounded-md border border-zinc-800 bg-[#09090B] px-2 py-1 text-xs text-zinc-400 transition-colors hover:border-zinc-700 hover:text-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D48] whitespace-nowrap shrink-0"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Retry</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleCopyMessage}
              title="Copy message"
              className="inline-flex items-center gap-1 rounded-md border border-zinc-800 bg-[#09090B] px-2 py-1 text-xs text-zinc-400 transition-colors hover:border-zinc-700 hover:text-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D48] whitespace-nowrap shrink-0"
            >
              {copied ? (
                <>
                  <Check className="h-3 w-3 text-emerald-400" />
                  <span className="text-emerald-400">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>
        )}
      </div>

      {message.isError ? (
        <div className="flex items-start gap-3 rounded-xl border border-[#E11D48]/40 bg-[#E11D48]/10 px-4 py-3 text-sm text-rose-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#E11D48]" />
          <div className="space-y-1">
            <p className="font-medium text-white">Request failed</p>
            <p className="text-rose-200/90">{message.content}</p>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-zinc-800/70 bg-[#09090B]/90 backdrop-blur-xs px-5 py-4">
          {message.content ? (
            <MarkdownRenderer content={message.content} />
          ) : (
            <span className="inline-flex items-center gap-2 text-sm text-zinc-400">
              <span className="h-2 w-2 rounded-full bg-[#E11D48] animate-pulse" />
              Waiting for stream...
            </span>
          )}
          {isStreaming && message.content && (
            <span
              aria-hidden="true"
              className="ml-1 inline-block h-4 w-1.5 translate-y-0.5 bg-[#E11D48] animate-pulse"
            />
          )}

          {!isStreaming && message.sources && message.sources.length > 0 && (
            <div className="mt-4 border-t border-zinc-800/80 pt-3">
              <p className="mb-2 text-[11px] font-medium text-zinc-400">
                Sources
              </p>
              <ul className="space-y-1.5">
                {message.sources.map((src) => (
                  <li key={src.url} className="min-w-0">
                    <a
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex max-w-full items-center gap-1.5 text-xs text-rose-300 transition-colors hover:text-rose-200"
                    >
                      <ExternalLink className="h-3 w-3 shrink-0 text-zinc-500" />
                      <span className="truncate">{src.title || src.url}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
