'use client';

import React, {
  forwardRef,
  useState,
  useCallback,
  useRef,
  useImperativeHandle,
  KeyboardEvent,
  useEffect,
} from 'react';
import { Mic, MicOff, X, Loader2, Send, CornerDownLeft } from 'lucide-react';

export interface NLTextareaProps {
  /** Current input value */
  value: string;
  /** Callback when value changes */
  onChange: (value: string) => void;
  /** Callback when user submits (Cmd/Ctrl+Enter) */
  onSubmit: () => void;
  /** Placeholder text */
  placeholder?: string;
  /** Whether the input is disabled */
  disabled?: boolean;
  /** Whether to show the voice input button */
  showVoiceButton?: boolean;
  /** Callback when voice transcription is received */
  onVoiceTranscript?: (text: string) => void;
  /** Number of rows for the textarea */
  rows?: number;
  /** Additional CSS classes */
  className?: string;
  /** Whether the input is in a loading state */
  isLoading?: boolean;
  /** Whether to auto-resize the textarea */
  autoResize?: boolean;
  /** Minimum rows when auto-resizing */
  minRows?: number;
  /** Maximum rows when auto-resizing */
  maxRows?: number;
}

export interface NLTextareaRef {
  focus: () => void;
  blur: () => void;
  select: () => void;
  getValue: () => string;
}

/**
 * A multi-line textarea for natural language commands.
 * Features multi-line input with Cmd/Ctrl+Enter to submit,
 * optional voice input, clear button, line count indicator, and auto-resize.
 */
const NLTextarea = forwardRef<NLTextareaRef, NLTextareaProps>(
  (
    {
      value,
      onChange,
      onSubmit,
      placeholder = 'Describe your automation steps in plain English...\n\nExample:\n1. Go to google.com\n2. Search for "playwright testing"\n3. Click the first result',
      disabled = false,
      showVoiceButton = true,
      onVoiceTranscript,
      rows = 6,
      className = '',
      isLoading = false,
      autoResize = true,
      minRows = 4,
      maxRows = 16,
    },
    ref
  ) => {
    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const [isRecording, setIsRecording] = useState(false);
    const [isFocused, setIsFocused] = useState(false);
    const [isVoiceSupported, setIsVoiceSupported] = useState(false);
    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const audioChunksRef = useRef<Blob[]>([]);

    // Check voice support on mount
    useEffect(() => {
      setIsVoiceSupported(
        typeof window !== 'undefined' &&
        (('webkitSpeechRecognition' in window) ||
          ('SpeechRecognition' in window) ||
          (navigator.mediaDevices && !!navigator.mediaDevices.getUserMedia))
      );
    }, []);

    // Expose methods to parent via ref
    useImperativeHandle(ref, () => ({
      focus: () => textareaRef.current?.focus(),
      blur: () => textareaRef.current?.blur(),
      select: () => textareaRef.current?.select(),
      getValue: () => textareaRef.current?.value || '',
    }));

    // Auto-resize textarea
    useEffect(() => {
      if (autoResize && textareaRef.current) {
        const textarea = textareaRef.current;
        const lineHeight = parseInt(getComputedStyle(textarea).lineHeight) || 20;
        const minHeight = lineHeight * minRows;
        const maxHeight = lineHeight * maxRows;

        textarea.style.height = 'auto';
        const scrollHeight = Math.min(Math.max(textarea.scrollHeight, minHeight), maxHeight);
        textarea.style.height = `${scrollHeight}px`;
      }
    }, [value, autoResize, minRows, maxRows]);

    const handleKeyDown = useCallback(
      (event: KeyboardEvent<HTMLTextAreaElement>) => {
        // Cmd/Ctrl + Enter to submit
        if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
          event.preventDefault();
          if (value.trim() && !disabled && !isLoading) {
            onSubmit();
          }
        }
      },
      [value, disabled, isLoading, onSubmit]
    );

    const handleClear = useCallback(() => {
      onChange('');
      textareaRef.current?.focus();
    }, [onChange]);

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

          // In production, integrate with Web Speech API or a service like Whisper
          try {
            const transcript = await transcribeAudio(audioBlob);
            if (transcript && onVoiceTranscript) {
              onVoiceTranscript(transcript);
              onChange(value ? `${value}\n${transcript}` : transcript);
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

    // Calculate line count
    const lineCount = value.split('\n').length;
    const charCount = value.length;

    return (
      <div className={`relative flex flex-col ${className}`}>
        <div
          className={`
            relative flex flex-col rounded-lg border bg-white
            transition-all duration-200
            dark:bg-zinc-900
            ${isFocused
              ? 'border-blue-500 ring-2 ring-blue-500/20'
              : 'border-zinc-300 dark:border-zinc-700'
            }
            ${disabled ? 'cursor-not-allowed opacity-60' : ''}
          `}
        >
          {/* Textarea */}
          <textarea
            ref={textareaRef}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={handleKeyDown}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            placeholder={placeholder}
            disabled={disabled || isLoading}
            rows={autoResize ? minRows : rows}
            className={`
              w-full resize-none bg-transparent px-4 py-3 text-sm
              text-zinc-900 placeholder-zinc-400
              focus:outline-none
              disabled:cursor-not-allowed
              dark:text-zinc-100 dark:placeholder-zinc-500
            `}
            style={{ minHeight: autoResize ? `${minRows * 1.5}rem` : undefined }}
            aria-label="Natural language command input"
          />

          {/* Bottom toolbar */}
          <div className="flex items-center justify-between border-t border-zinc-200 px-3 py-2 dark:border-zinc-700">
            {/* Stats */}
            <div className="flex items-center gap-3 text-xs text-zinc-400 dark:text-zinc-500">
              <span>{lineCount} line{lineCount !== 1 ? 's' : ''}</span>
              <span>{charCount} char{charCount !== 1 ? 's' : ''}</span>
            </div>

            {/* Action buttons */}
            <div className="flex items-center gap-1">
              {/* Clear button */}
              {value && !disabled && !isLoading && (
                <button
                  type="button"
                  onClick={handleClear}
                  className="rounded p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600 dark:hover:bg-zinc-800 dark:hover:text-zinc-300"
                  aria-label="Clear input"
                  title="Clear"
                >
                  <X className="h-4 w-4" />
                </button>
              )}

              {/* Voice button */}
              {showVoiceButton && isVoiceSupported && !disabled && (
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
                  title={isRecording ? 'Stop recording' : 'Voice input'}
                >
                  {isRecording ? (
                    <Mic className="h-4 w-4 animate-pulse" />
                  ) : (
                    <MicOff className="h-4 w-4" />
                  )}
                </button>
              )}

              {/* Keyboard shortcut hint */}
              <div className="ml-2 hidden items-center gap-1 text-xs text-zinc-400 dark:text-zinc-500 sm:flex">
                <kbd className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono dark:bg-zinc-800">
                  {typeof navigator !== 'undefined' && navigator.platform?.includes('Mac') ? 'Cmd' : 'Ctrl'}
                </kbd>
                <span>+</span>
                <kbd className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono dark:bg-zinc-800">
                  Enter
                </kbd>
                <span className="ml-1">to submit</span>
              </div>
            </div>
          </div>
        </div>

        {/* Recording indicator */}
        {isRecording && (
          <div className="mt-2 flex items-center gap-2 text-sm text-red-600 dark:text-red-400">
            <span className="flex h-2 w-2 items-center justify-center">
              <span className="absolute h-2 w-2 animate-ping rounded-full bg-red-400" />
              <span className="relative h-2 w-2 rounded-full bg-red-500" />
            </span>
            Recording... Click the microphone to stop
          </div>
        )}
      </div>
    );
  }
);

NLTextarea.displayName = 'NLTextarea';

/**
 * Placeholder function for audio transcription.
 * In production, this would integrate with Web Speech API or a service like OpenAI Whisper.
 */
async function transcribeAudio(audioBlob: Blob): Promise<string> {
  // Check if Web Speech API is available
  if (typeof window !== 'undefined' && ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window)) {
    console.log('Audio blob size:', audioBlob.size);
    return '';
  }

  console.log('Speech recognition not available, audio blob size:', audioBlob.size);
  return '';
}

export { NLTextarea };
