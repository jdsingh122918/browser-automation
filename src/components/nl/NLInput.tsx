'use client';

import React, {
  forwardRef,
  useState,
  useCallback,
  useRef,
  useImperativeHandle,
  KeyboardEvent,
} from 'react';
import { Mic, X, Loader2, Send } from 'lucide-react';

export interface NLInputProps {
  /** Current input value */
  value: string;
  /** Callback when value changes */
  onChange: (value: string) => void;
  /** Callback when user submits (Enter key or submit button) */
  onSubmit: (value: string) => void;
  /** Placeholder text */
  placeholder?: string;
  /** Whether the input is disabled */
  disabled?: boolean;
  /** Whether to show the voice input button */
  showVoiceButton?: boolean;
  /** Callback when voice transcription is received */
  onVoiceTranscript?: (text: string) => void;
  /** Additional CSS classes */
  className?: string;
  /** Whether to auto-focus the input */
  autoFocus?: boolean;
  /** Whether the input is in a loading state */
  isLoading?: boolean;
  /** Callback when input receives focus */
  onFocus?: () => void;
  /** Callback when input loses focus */
  onBlur?: () => void;
  /** Callback for keyboard events (for suggestion navigation) */
  onKeyDown?: (event: KeyboardEvent<HTMLInputElement>) => void;
  /** Ghost text to display (for autocomplete preview) */
  ghostText?: string;
}

export interface NLInputRef {
  focus: () => void;
  blur: () => void;
  select: () => void;
}

/**
 * A text input field specifically for natural language commands.
 * Features text input with Enter to submit, optional voice input,
 * clear button, and loading state support.
 */
const NLInput = forwardRef<NLInputRef, NLInputProps>(
  (
    {
      value,
      onChange,
      onSubmit,
      placeholder = 'Type a command in plain English...',
      disabled = false,
      showVoiceButton = false,
      onVoiceTranscript,
      className = '',
      autoFocus = false,
      isLoading = false,
      onFocus,
      onBlur,
      onKeyDown,
      ghostText,
    },
    ref
  ) => {
    const inputRef = useRef<HTMLInputElement>(null);
    const [isRecording, setIsRecording] = useState(false);
    const [isFocused, setIsFocused] = useState(false);
    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const audioChunksRef = useRef<Blob[]>([]);

    // Expose methods to parent via ref
    useImperativeHandle(ref, () => ({
      focus: () => inputRef.current?.focus(),
      blur: () => inputRef.current?.blur(),
      select: () => inputRef.current?.select(),
    }));

    const handleKeyDown = useCallback(
      (event: KeyboardEvent<HTMLInputElement>) => {
        // Let parent handle key events first (for suggestion navigation)
        onKeyDown?.(event);

        // If the event was not prevented, handle Enter for submit
        if (!event.defaultPrevented && event.key === 'Enter' && !event.shiftKey) {
          event.preventDefault();
          if (value.trim() && !disabled && !isLoading) {
            onSubmit(value.trim());
          }
        }
      },
      [value, disabled, isLoading, onSubmit, onKeyDown]
    );

    const handleClear = useCallback(() => {
      onChange('');
      inputRef.current?.focus();
    }, [onChange]);

    const handleSubmit = useCallback(() => {
      if (value.trim() && !disabled && !isLoading) {
        onSubmit(value.trim());
      }
    }, [value, disabled, isLoading, onSubmit]);

    const handleFocus = useCallback(() => {
      setIsFocused(true);
      onFocus?.();
    }, [onFocus]);

    const handleBlur = useCallback(() => {
      setIsFocused(false);
      onBlur?.();
    }, [onBlur]);

    // Voice recording functionality
    const startRecording = useCallback(async () => {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        console.error('Voice recording is not supported in this browser');
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const mediaRecorder = new MediaRecorder(stream);
        mediaRecorderRef.current = mediaRecorder;
        audioChunksRef.current = [];

        mediaRecorder.ondataavailable = (event) => {
          if (event.data.size > 0) {
            audioChunksRef.current.push(event.data);
          }
        };

        mediaRecorder.onstop = async () => {
          const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
          stream.getTracks().forEach((track) => track.stop());

          // Here you would typically send the audio to a speech-to-text service
          // For now, we'll just simulate a transcript
          // In production, integrate with Web Speech API or a service like Whisper
          try {
            const transcript = await transcribeAudio(audioBlob);
            if (transcript && onVoiceTranscript) {
              onVoiceTranscript(transcript);
              onChange(value ? `${value} ${transcript}` : transcript);
            }
          } catch (error) {
            console.error('Transcription failed:', error);
          }
        };

        mediaRecorder.start();
        setIsRecording(true);
      } catch (error) {
        console.error('Failed to start recording:', error);
      }
    }, [value, onChange, onVoiceTranscript]);

    const stopRecording = useCallback(() => {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
        setIsRecording(false);
      }
    }, []);

    const toggleRecording = useCallback(() => {
      if (isRecording) {
        stopRecording();
      } else {
        startRecording();
      }
    }, [isRecording, startRecording, stopRecording]);

    // Compute ghost text (the part of autocomplete suggestion that extends current input)
    const displayGhostText = ghostText && ghostText.toLowerCase().startsWith(value.toLowerCase())
      ? ghostText.slice(value.length)
      : '';

    return (
      <div className={`relative flex items-center ${className}`}>
        <div
          className={`
            relative flex flex-1 items-center rounded-lg border bg-white
            transition-all duration-200
            dark:bg-zinc-900
            ${isFocused
              ? 'border-blue-500 ring-2 ring-blue-500/20'
              : 'border-zinc-300 dark:border-zinc-700'
            }
            ${disabled ? 'cursor-not-allowed opacity-60' : ''}
          `}
        >
          {/* Input with ghost text overlay */}
          <div className="relative flex-1">
            {/* Ghost text layer */}
            {displayGhostText && isFocused && (
              <div
                className="pointer-events-none absolute inset-0 flex items-center px-4 py-2.5"
                aria-hidden="true"
              >
                <span className="invisible">{value}</span>
                <span className="text-zinc-400 dark:text-zinc-600">{displayGhostText}</span>
              </div>
            )}

            <input
              ref={inputRef}
              type="text"
              value={value}
              onChange={(e) => onChange(e.target.value)}
              onKeyDown={handleKeyDown}
              onFocus={handleFocus}
              onBlur={handleBlur}
              placeholder={placeholder}
              disabled={disabled || isLoading}
              autoFocus={autoFocus}
              className={`
                w-full bg-transparent px-4 py-2.5 text-sm
                text-zinc-900 placeholder-zinc-400
                focus:outline-none
                disabled:cursor-not-allowed
                dark:text-zinc-100 dark:placeholder-zinc-500
              `}
              aria-label="Natural language command input"
            />
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-1 pr-2">
            {/* Clear button */}
            {value && !disabled && !isLoading && (
              <button
                type="button"
                onClick={handleClear}
                className="rounded p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600 dark:hover:bg-zinc-800 dark:hover:text-zinc-300"
                aria-label="Clear input"
              >
                <X className="h-4 w-4" />
              </button>
            )}

            {/* Voice button */}
            {showVoiceButton && !disabled && (
              <button
                type="button"
                onClick={toggleRecording}
                className={`
                  rounded p-1.5 transition-colors
                  ${isRecording
                    ? 'bg-red-100 text-red-600 hover:bg-red-200 dark:bg-red-900/30 dark:text-red-400'
                    : 'text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600 dark:hover:bg-zinc-800 dark:hover:text-zinc-300'
                  }
                `}
                aria-label={isRecording ? 'Stop recording' : 'Start voice input'}
              >
                <Mic className={`h-4 w-4 ${isRecording ? 'animate-pulse' : ''}`} />
              </button>
            )}

            {/* Submit button / Loading indicator */}
            {isLoading ? (
              <div className="p-1.5">
                <Loader2 className="h-4 w-4 animate-spin text-blue-500" />
              </div>
            ) : (
              <button
                type="button"
                onClick={handleSubmit}
                disabled={!value.trim() || disabled}
                className={`
                  rounded p-1.5 transition-colors
                  ${value.trim() && !disabled
                    ? 'text-blue-600 hover:bg-blue-100 dark:text-blue-400 dark:hover:bg-blue-900/30'
                    : 'cursor-not-allowed text-zinc-300 dark:text-zinc-600'
                  }
                `}
                aria-label="Submit command"
              >
                <Send className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }
);

NLInput.displayName = 'NLInput';

/**
 * Placeholder function for audio transcription.
 * In production, this would integrate with Web Speech API or a service like OpenAI Whisper.
 */
async function transcribeAudio(audioBlob: Blob): Promise<string> {
  // Check if Web Speech API is available
  if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
    // The actual speech recognition would be handled by the browser
    // This is just a placeholder that returns empty string
    // In a real implementation, you'd use the Web Speech API for real-time transcription
    console.log('Audio blob size:', audioBlob.size);
    return '';
  }

  // In production, you might send the audio to a backend service
  // that uses Whisper or another speech-to-text service
  console.log('Speech recognition not available, audio blob size:', audioBlob.size);
  return '';
}

export { NLInput };
