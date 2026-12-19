import { useCallback, useEffect, useRef, useState } from 'react';
import {
  chunkTextForSpeech,
  formatSpeechErrorMessage,
  getSpeechRecognitionConstructor,
  isSpeechRecognitionSupported,
  isSpeechSynthesisSupported,
  SpeechRecognitionInstance,
  stripMarkdownForSpeech,
} from '../lib/speech';

const BAR_COUNT = 14;
const IDLE_LEVELS = Array.from({ length: BAR_COUNT }, () => 0.16);

interface UseVoiceAssistantOptions {
  currentInput: string;
  onTranscriptChange: (nextText: string) => void;
  voiceName: string;
  voiceRate: number;
  voiceLang: string;
}

export interface VoiceAssistantState {
  sttSupported: boolean;
  ttsSupported: boolean;
  isListening: boolean;
  interimTranscript: string;
  speechError: string | null;
  micLevels: number[];
  isSpeaking: boolean;
  isSpeechPaused: boolean;
  speakingMessageId: string | null;
  ttsLevels: number[];
  availableVoices: SpeechSynthesisVoice[];
  startListening: () => void;
  stopListening: () => void;
  toggleListening: () => void;
  clearSpeechError: () => void;
  speakMessage: (messageId: string, rawContent: string) => void;
  pauseSpeech: () => void;
  resumeSpeech: () => void;
  stopSpeech: () => void;
}

function combineInputText(base: string, spoken: string): string {
  const cleanSpoken = spoken.trim();
  if (!base.trim()) return cleanSpoken;
  if (!cleanSpoken) return base;
  const separator = /\s$/.test(base) ? '' : ' ';
  return `${base}${separator}${cleanSpoken}`;
}

export function useVoiceAssistant({
  currentInput,
  onTranscriptChange,
  voiceName,
  voiceRate,
  voiceLang,
}: UseVoiceAssistantOptions): VoiceAssistantState {
  const sttSupported = isSpeechRecognitionSupported();
  const ttsSupported = isSpeechSynthesisSupported();

  const [isListening, setIsListening] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [speechError, setSpeechError] = useState<string | null>(null);
  const [micLevels, setMicLevels] = useState<number[]>(IDLE_LEVELS);

  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isSpeechPaused, setIsSpeechPaused] = useState(false);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [ttsLevels, setTtsLevels] = useState<number[]>(IDLE_LEVELS);
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const baseInputRef = useRef('');
  const finalTranscriptRef = useRef('');
  const latestInputRef = useRef(currentInput);
  latestInputRef.current = currentInput;

  const onTranscriptChangeRef = useRef(onTranscriptChange);
  onTranscriptChangeRef.current = onTranscriptChange;

  // Web Audio API mic analyser refs
  const audioCtxRef = useRef<AudioContext | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const micRafRef = useRef<number | null>(null);
  const speechPulseRef = useRef(0);

  // TTS cadence visualizer & queue safety refs
  const speechRunIdRef = useRef(0);
  const ttsRafRef = useRef<number | null>(null);
  const ttsWordPulseRef = useRef(0);
  const isSpeakingRef = useRef(false);
  const isPausedRef = useRef(false);

  // Load available SpeechSynthesis voices (handles async Chromium voice list population)
  useEffect(() => {
    if (!ttsSupported) return;

    const loadVoices = () => {
      const voices = window.speechSynthesis.getVoices();
      if (voices.length > 0) {
        setAvailableVoices(voices);
      }
    };

    loadVoices();
    window.speechSynthesis.addEventListener('voiceschanged', loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', loadVoices);
    };
  }, [ttsSupported]);

  const stopMicVisualizer = useCallback(() => {
    if (micRafRef.current !== null) {
      cancelAnimationFrame(micRafRef.current);
      micRafRef.current = null;
    }
    if (mediaStreamRef.current) {
      for (const track of mediaStreamRef.current.getTracks()) {
        track.stop();
      }
      mediaStreamRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setMicLevels(IDLE_LEVELS);
  }, []);

  const startMicVisualizer = useCallback(async () => {
    stopMicVisualizer();

    let analyser: AnalyserNode | null = null;
    let frequencyData: Uint8Array<ArrayBuffer> | null = null;

    try {
      if (navigator.mediaDevices?.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
          },
        });
        mediaStreamRef.current = stream;

        const AudioCtx =
          window.AudioContext ||
          (window as Window & { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext;

        if (AudioCtx) {
          const ctx = new AudioCtx();
          audioCtxRef.current = ctx;
          const source = ctx.createMediaStreamSource(stream);
          analyser = ctx.createAnalyser();
          analyser.fftSize = 64;
          analyser.smoothingTimeConstant = 0.72;
          source.connect(analyser);
          frequencyData = new Uint8Array(analyser.frequencyBinCount);
        }
      }
    } catch {
      // If browser blocks concurrent getUserMedia while SpeechRecognition runs,
      // fall back smoothly to SpeechRecognition event-driven speech pulse.
    }

    const tick = (now: number) => {
      if (analyser && frequencyData) {
        analyser.getByteFrequencyData(frequencyData);
        const step = Math.max(1, Math.floor(frequencyData.length / BAR_COUNT));
        const nextLevels: number[] = [];
        for (let i = 0; i < BAR_COUNT; i++) {
          const bin = frequencyData[Math.min(frequencyData.length - 1, i * step)] || 0;
          const normalized = bin / 255;
          const pulseBoost = speechPulseRef.current * 0.25;
          nextLevels.push(Math.min(1, Math.max(0.16, normalized * 1.15 + pulseBoost)));
        }
        speechPulseRef.current *= 0.88;
        setMicLevels(nextLevels);
      } else {
        const nextLevels: number[] = [];
        const activePulse = Math.max(0.22, speechPulseRef.current);
        for (let i = 0; i < BAR_COUNT; i++) {
          const wave =
            0.5 +
            0.5 * Math.sin(now * 0.011 + i * 0.65) * Math.cos(now * 0.005 + i * 0.3);
          nextLevels.push(Math.min(1, Math.max(0.16, activePulse * (0.45 + 0.55 * wave))));
        }
        speechPulseRef.current *= 0.94;
        setMicLevels(nextLevels);
      }

      micRafRef.current = requestAnimationFrame(tick);
    };

    micRafRef.current = requestAnimationFrame(tick);
  }, [stopMicVisualizer]);

  const stopTtsVisualizer = useCallback(() => {
    if (ttsRafRef.current !== null) {
      cancelAnimationFrame(ttsRafRef.current);
      ttsRafRef.current = null;
    }
    setTtsLevels(IDLE_LEVELS);
  }, []);

  const startTtsVisualizer = useCallback(() => {
    stopTtsVisualizer();

    const tick = (now: number) => {
      if (!isSpeakingRef.current) return;

      if (isPausedRef.current) {
        setTtsLevels(IDLE_LEVELS);
      } else {
        const envelope = 0.42 + ttsWordPulseRef.current * 0.58;
        const nextLevels: number[] = [];
        for (let i = 0; i < BAR_COUNT; i++) {
          const centerBias = 1 - Math.abs(i - (BAR_COUNT - 1) / 2) / (BAR_COUNT / 1.4);
          const harmonic =
            0.5 +
            0.5 *
              Math.sin(now * 0.014 + i * 0.72) *
              Math.sin(now * 0.007 + i * 0.41);
          const value = Math.min(1, Math.max(0.16, envelope * (0.35 + harmonic * 0.65) * (0.65 + centerBias * 0.35)));
          nextLevels.push(value);
        }
        ttsWordPulseRef.current *= 0.89;
        setTtsLevels(nextLevels);
      }

      ttsRafRef.current = requestAnimationFrame(tick);
    };

    ttsRafRef.current = requestAnimationFrame(tick);
  }, [stopTtsVisualizer]);

  const stopSpeech = useCallback(() => {
    speechRunIdRef.current += 1;
    isSpeakingRef.current = false;
    isPausedRef.current = false;
    setIsSpeaking(false);
    setIsSpeechPaused(false);
    setSpeakingMessageId(null);
    stopTtsVisualizer();
    if (ttsSupported) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore synthesis cancel errors
      }
    }
  }, [stopTtsVisualizer, ttsSupported]);

  const stopListening = useCallback(() => {
    const recognition = recognitionRef.current;
    recognitionRef.current = null;
    if (recognition) {
      try {
        recognition.stop();
      } catch {
        // Ignore stop errors if already ended
      }
    }
    setIsListening(false);
    setInterimTranscript('');
    stopMicVisualizer();
  }, [stopMicVisualizer]);

  const startListening = useCallback(() => {
    const RecognitionCtor = getSpeechRecognitionConstructor();
    if (!RecognitionCtor) {
      setSpeechError('Speech recognition is not supported in this browser.');
      return;
    }

    // Stop active TTS narration before opening the microphone to prevent feedback
    if (isSpeakingRef.current) {
      stopSpeech();
    }

    if (recognitionRef.current) {
      stopListening();
    }

    setSpeechError(null);
    setInterimTranscript('');
    baseInputRef.current = latestInputRef.current;
    finalTranscriptRef.current = '';

    const recognition = new RecognitionCtor();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    recognition.lang =
      voiceLang.trim() ||
      (typeof navigator !== 'undefined' ? navigator.language : 'en-US') ||
      'en-US';

    recognition.onstart = () => {
      setIsListening(true);
      speechPulseRef.current = 0.5;
      void startMicVisualizer();
    };

    recognition.onspeechstart = () => {
      speechPulseRef.current = 0.85;
    };

    recognition.onresult = (event) => {
      speechPulseRef.current = 0.95;
      let finalSegment = '';
      let interimSegment = '';

      for (let i = 0; i < event.results.length; i++) {
        const result = event.results[i];
        const transcript = result[0]?.transcript ?? '';
        if (result.isFinal) {
          finalSegment += `${transcript} `;
        } else {
          interimSegment += transcript;
        }
      }

      finalTranscriptRef.current = finalSegment.trim();
      const cleanInterim = interimSegment.trim();
      setInterimTranscript(cleanInterim);

      const combinedSpoken = [finalTranscriptRef.current, cleanInterim]
        .filter(Boolean)
        .join(' ');
      onTranscriptChangeRef.current(
        combineInputText(baseInputRef.current, combinedSpoken)
      );
    };

    recognition.onerror = (event) => {
      const msg = formatSpeechErrorMessage(event.error);
      if (msg) {
        setSpeechError(msg);
      }
      setIsListening(false);
      setInterimTranscript('');
      stopMicVisualizer();
      recognitionRef.current = null;
    };

    recognition.onend = () => {
      setIsListening(false);
      setInterimTranscript('');
      stopMicVisualizer();
      recognitionRef.current = null;
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      recognitionRef.current = null;
      setIsListening(false);
      setSpeechError('Could not start microphone dictation.');
    }
  }, [startMicVisualizer, stopListening, stopMicVisualizer, stopSpeech, voiceLang]);

  const toggleListening = useCallback(() => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  }, [isListening, startListening, stopListening]);

  const speakMessage = useCallback(
    (messageId: string, rawContent: string) => {
      if (!ttsSupported) {
        setSpeechError('Text-to-speech narration is not supported in this browser.');
        return;
      }

      const plainText = stripMarkdownForSpeech(rawContent);
      if (!plainText) return;

      // Stop mic recording while speaking so it doesn't transcribe its own voice
      if (recognitionRef.current) {
        stopListening();
      }

      // Cancel any existing queue and increment run ID
      speechRunIdRef.current += 1;
      const runId = speechRunIdRef.current;

      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore cancel errors
      }

      const chunks = chunkTextForSpeech(plainText);
      if (chunks.length === 0) return;

      const voices = window.speechSynthesis.getVoices();
      const matchedVoice = voiceName
        ? voices.find((v) => v.name === voiceName) ?? null
        : null;

      isSpeakingRef.current = true;
      isPausedRef.current = false;
      setIsSpeaking(true);
      setIsSpeechPaused(false);
      setSpeakingMessageId(messageId);
      setSpeechError(null);
      ttsWordPulseRef.current = 0.85;
      startTtsVisualizer();

      const speakChunkAt = (index: number) => {
        if (speechRunIdRef.current !== runId) return;
        if (index >= chunks.length) {
          isSpeakingRef.current = false;
          isPausedRef.current = false;
          setIsSpeaking(false);
          setIsSpeechPaused(false);
          setSpeakingMessageId(null);
          stopTtsVisualizer();
          return;
        }

        const utterance = new SpeechSynthesisUtterance(chunks[index]);
        utterance.rate = Math.min(2, Math.max(0.5, voiceRate || 1));
        if (matchedVoice) {
          utterance.voice = matchedVoice;
          utterance.lang = matchedVoice.lang;
        } else if (voiceLang.trim()) {
          utterance.lang = voiceLang.trim();
        }

        utterance.onboundary = () => {
          ttsWordPulseRef.current = 0.95;
        };

        utterance.onend = () => {
          if (speechRunIdRef.current !== runId) return;
          speakChunkAt(index + 1);
        };

        utterance.onerror = () => {
          if (speechRunIdRef.current !== runId) return;
          isSpeakingRef.current = false;
          isPausedRef.current = false;
          setIsSpeaking(false);
          setIsSpeechPaused(false);
          setSpeakingMessageId(null);
          stopTtsVisualizer();
        };

        window.speechSynthesis.speak(utterance);
      };

      speakChunkAt(0);
    },
    [
      startTtsVisualizer,
      stopListening,
      stopTtsVisualizer,
      ttsSupported,
      voiceLang,
      voiceName,
      voiceRate,
    ]
  );

  const pauseSpeech = useCallback(() => {
    if (!ttsSupported || !isSpeakingRef.current) return;
    try {
      window.speechSynthesis.pause();
      isPausedRef.current = true;
      setIsSpeechPaused(true);
    } catch {
      // Ignore pause failure
    }
  }, [ttsSupported]);

  const resumeSpeech = useCallback(() => {
    if (!ttsSupported || !isSpeakingRef.current) return;
    try {
      window.speechSynthesis.resume();
      isPausedRef.current = false;
      setIsSpeechPaused(false);
      ttsWordPulseRef.current = 0.7;
    } catch {
      // Ignore resume failure
    }
  }, [ttsSupported]);

  const clearSpeechError = useCallback(() => {
    setSpeechError(null);
  }, []);

  // Full cleanup on unmount
  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // Ignore
        }
        recognitionRef.current = null;
      }
      stopMicVisualizer();
      speechRunIdRef.current += 1;
      isSpeakingRef.current = false;
      stopTtsVisualizer();
      if (ttsSupported) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // Ignore
        }
      }
    };
  }, [stopMicVisualizer, stopTtsVisualizer, ttsSupported]);

  return {
    sttSupported,
    ttsSupported,
    isListening,
    interimTranscript,
    speechError,
    micLevels,
    isSpeaking,
    isSpeechPaused,
    speakingMessageId,
    ttsLevels,
    availableVoices,
    startListening,
    stopListening,
    toggleListening,
    clearSpeechError,
    speakMessage,
    pauseSpeech,
    resumeSpeech,
    stopSpeech,
  };
}
