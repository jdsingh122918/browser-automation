'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { VoiceInput, isSpeechRecognitionSupported } from '@/lib/voice';

/**
 * Options for the useVoiceInput hook
 */
export interface UseVoiceInputOptions {
  /** Callback when transcript is received */
  onTranscript?: (text: string, isFinal: boolean) => void;
  /** Callback when an error occurs */
  onError?: (error: string) => void;
  /** Language for speech recognition (default: 'en-US') */
  language?: string;
  /** Continue listening after results (default: false) */
  continuous?: boolean;
}

/**
 * Return type for the useVoiceInput hook
 */
export interface UseVoiceInputReturn {
  /** Whether the microphone is currently listening */
  isListening: boolean;
  /** Whether speech recognition is supported in the browser */
  isSupported: boolean;
  /** Final transcript text */
  transcript: string;
  /** Interim transcript (partial results while speaking) */
  interimTranscript: string;
  /** Current error message, if any */
  error: string | null;
  /** Start listening for voice input */
  startListening: () => void;
  /** Stop listening for voice input */
  stopListening: () => void;
  /** Toggle listening on/off */
  toggleListening: () => void;
  /** Clear the transcript */
  resetTranscript: () => void;
}

/**
 * React hook for voice input using the Web Speech API
 *
 * @example
 * ```tsx
 * function VoiceComponent() {
 *   const {
 *     isListening,
 *     transcript,
 *     startListening,
 *     stopListening,
 *   } = useVoiceInput({
 *     onTranscript: (text) => console.log('Received:', text),
 *   });
 *
 *   return (
 *     <button onClick={isListening ? stopListening : startListening}>
 *       {isListening ? 'Stop' : 'Start'} Listening
 *     </button>
 *   );
 * }
 * ```
 */
export function useVoiceInput(options: UseVoiceInputOptions = {}): UseVoiceInputReturn {
  const {
    onTranscript,
    onError,
    language = 'en-US',
    continuous = false,
  } = options;

  // State
  const [isListening, setIsListening] = useState(false);
  const [isSupported, setIsSupported] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Refs for callbacks to avoid stale closures
  const onTranscriptRef = useRef(onTranscript);
  const onErrorRef = useRef(onError);
  const voiceInputRef = useRef<VoiceInput | null>(null);

  // Update callback refs when they change
  useEffect(() => {
    onTranscriptRef.current = onTranscript;
  }, [onTranscript]);

  useEffect(() => {
    onErrorRef.current = onError;
  }, [onError]);

  // Initialize voice input on mount
  useEffect(() => {
    // Check support on client side only
    const supported = isSpeechRecognitionSupported();
    setIsSupported(supported);

    if (!supported) {
      return;
    }

    // Create voice input instance
    const voiceInput = new VoiceInput({
      language,
      continuous,
      interimResults: true,
    });

    voiceInput.setCallbacks({
      onResult: (text, isFinal) => {
        if (isFinal) {
          setTranscript((prev) => {
            const newTranscript = prev ? `${prev} ${text}` : text;
            return newTranscript.trim();
          });
          setInterimTranscript('');
        } else {
          setInterimTranscript(text);
        }

        onTranscriptRef.current?.(text, isFinal);
      },
      onError: (errorMessage) => {
        setError(errorMessage);
        setIsListening(false);
        onErrorRef.current?.(errorMessage);
      },
      onStart: () => {
        setIsListening(true);
        setError(null);
      },
      onEnd: () => {
        setIsListening(false);
        setInterimTranscript('');
      },
      onSoundStart: () => {
        // Could be used for visual feedback
      },
      onSoundEnd: () => {
        // Could be used for visual feedback
      },
    });

    voiceInputRef.current = voiceInput;

    // Cleanup on unmount
    return () => {
      voiceInput.destroy();
      voiceInputRef.current = null;
    };
  }, [language, continuous]);

  // Start listening
  const startListening = useCallback(() => {
    if (!voiceInputRef.current) {
      setError('Speech recognition is not available.');
      return;
    }

    setError(null);
    voiceInputRef.current.start();
  }, []);

  // Stop listening
  const stopListening = useCallback(() => {
    voiceInputRef.current?.stop();
  }, []);

  // Toggle listening
  const toggleListening = useCallback(() => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  }, [isListening, startListening, stopListening]);

  // Reset transcript
  const resetTranscript = useCallback(() => {
    setTranscript('');
    setInterimTranscript('');
    setError(null);
  }, []);

  return {
    isListening,
    isSupported,
    transcript,
    interimTranscript,
    error,
    startListening,
    stopListening,
    toggleListening,
    resetTranscript,
  };
}

export default useVoiceInput;
