export interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

export interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

export interface SpeechRecognitionResultListLike {
  length: number;
  [index: number]: SpeechRecognitionResultLike;
}

export interface SpeechRecognitionEventLike extends Event {
  resultIndex: number;
  results: SpeechRecognitionResultListLike;
}

export interface SpeechRecognitionErrorEventLike extends Event {
  error: string;
  message?: string;
}

export interface SpeechRecognitionInstance extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  maxAlternatives: number;
  onstart: ((event: Event) => void) | null;
  onend: ((event: Event) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onspeechstart: ((event: Event) => void) | null;
  onspeechend: ((event: Event) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

export type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

interface WindowWithSpeech extends Window {
  SpeechRecognition?: SpeechRecognitionConstructor;
  webkitSpeechRecognition?: SpeechRecognitionConstructor;
}

export function getSpeechRecognitionConstructor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const win = window as WindowWithSpeech;
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export function isSpeechRecognitionSupported(): boolean {
  return getSpeechRecognitionConstructor() !== null;
}

export function isSpeechSynthesisSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined'
  );
}

export function formatSpeechErrorMessage(errorCode: string): string {
  switch (errorCode) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Microphone permission was blocked. Allow microphone access in your browser settings.';
    case 'audio-capture':
      return 'No microphone device was detected.';
    case 'no-speech':
      return 'No speech detected. Try speaking closer to your microphone.';
    case 'network':
      return 'Speech recognition network service is unavailable right now.';
    case 'aborted':
      return '';
    default:
      return `Voice input error (${errorCode || 'unknown'}).`;
  }
}

/**
 * Strips Markdown syntax, links, and fenced code blocks so Web Speech
 * synthesis narrates clean, natural prose.
 */
export function stripMarkdownForSpeech(markdown: string): string {
  if (!markdown) return '';

  let cleaned = markdown
    // Replace fenced code blocks with a brief spoken cue
    .replace(/```[\s\S]*?```/g, ' Code block omitted. ')
    // Replace inline code backticks while preserving identifier text
    .replace(/`([^`]+)`/g, '$1')
    // Replace markdown images with alt text
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
    // Replace markdown links [label](url) with just label
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1')
    // Strip raw URLs to avoid spelling out query strings
    .replace(/https?:\/\/[^\s)]+/g, 'link')
    // Strip headings, blockquotes, horizontal rules
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^>\s?/gm, '')
    .replace(/^[-*_]{3,}\s*$/gm, '')
    // Convert list bullets into pauses
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/^\s*\d+\.\s+/gm, '')
    // Strip table formatting pipes and divider rows
    .replace(/^\|?[\s:-]+\|[\s|:-]*$/gm, '')
    .replace(/\|/g, ', ')
    // Remove bold/italic/strikethrough markers
    .replace(/(\*\*|__|\*|_|~~)/g, '')
    // Normalize whitespace and newlines
    .replace(/\n{2,}/g, '. ')
    .replace(/\n/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();

  // Remove any leading/trailing stray punctuation artifacts
  cleaned = cleaned.replace(/^[,.\s]+/, '').trim();
  return cleaned;
}

/**
 * Splits long text into sentence-friendly chunks (~220 chars max) to avoid
 * Web Speech API browser stalling on lengthy utterances.
 */
export function chunkTextForSpeech(text: string, maxLength = 220): string[] {
  const normalized = text.trim();
  if (!normalized) return [];
  if (normalized.length <= maxLength) return [normalized];

  const sentences = normalized.match(/[^.!?]+[.!?]*\s*/g) || [normalized];
  const chunks: string[] = [];
  let current = '';

  for (const rawSentence of sentences) {
    const sentence = rawSentence.trim();
    if (!sentence) continue;

    if (current.length + sentence.length + 1 <= maxLength) {
      current = current ? `${current} ${sentence}` : sentence;
      continue;
    }

    if (current) {
      chunks.push(current);
      current = '';
    }

    if (sentence.length <= maxLength) {
      current = sentence;
      continue;
    }

    // Hard-wrap an unusually long single sentence along word boundaries
    const words = sentence.split(/\s+/);
    let line = '';
    for (const word of words) {
      if (line.length + word.length + 1 <= maxLength) {
        line = line ? `${line} ${word}` : word;
      } else {
        if (line) chunks.push(line);
        line = word;
      }
    }
    if (line) current = line;
  }

  if (current) {
    chunks.push(current);
  }

  return chunks;
}

export const SPEECH_LANGUAGES: Array<{ code: string; label: string }> = [
  { code: '', label: 'Browser Default' },
  { code: 'en-US', label: 'English (US)' },
  { code: 'en-GB', label: 'English (UK)' },
  { code: 'hi-IN', label: 'Hindi (India)' },
  { code: 'es-ES', label: 'Spanish' },
  { code: 'fr-FR', label: 'French' },
  { code: 'de-DE', label: 'German' },
  { code: 'ja-JP', label: 'Japanese' },
];
