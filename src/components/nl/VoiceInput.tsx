'use client';

import React, { useState, useCallback, useRef, useEffect } from 'react';
import { Mic, MicOff, AlertCircle } from 'lucide-react';
import { useVoiceInput } from '@/hooks/useVoiceInput';

/**
 * Props for the VoiceInput component
 */
export interface VoiceInputProps {
  /** Callback when final transcript is received */
  onTranscript: (text: string) => void;
  /** Interaction mode: 'toggle' clicks to start/stop, 'push-to-talk' holds to record */
  mode?: 'push-to-talk' | 'toggle';
  /** Additional CSS classes */
  className?: string;
  /** Whether the component is disabled */
  disabled?: boolean;
  /** Placeholder text shown when not recording */
  placeholder?: string;
  /** Whether to show interim results */
  showInterimResults?: boolean;
  /** Language for speech recognition */
  language?: string;
}

/**
 * VoiceInput Component
 *
 * A microphone button with visual feedback for voice input.
 * Supports both toggle mode and push-to-talk mode.
 *
 * @example
 * ```tsx
 * <VoiceInput
 *   onTranscript={(text) => setCommand(text)}
 *   mode="toggle"
 * />
 * ```
 */
export function VoiceInput({
  onTranscript,
  mode = 'toggle',
  className = '',
  disabled = false,
  placeholder = 'Click to speak...',
  showInterimResults = true,
  language = 'en-US',
}: VoiceInputProps) {
  // Local state for interim display
  const [displayText, setDisplayText] = useState<string>('');
  const buttonRef = useRef<HTMLButtonElement>(null);

  // Voice input hook
  const {
    isListening,
    isSupported,
    interimTranscript,
    error,
    startListening,
    stopListening,
    toggleListening,
    resetTranscript,
  } = useVoiceInput({
    language,
    continuous: mode === 'toggle',
    onTranscript: (text, isFinal) => {
      if (isFinal) {
        onTranscript(text);
        setDisplayText('');
      } else if (showInterimResults) {
        setDisplayText(text);
      }
    },
    onError: (errorMessage) => {
      setDisplayText('');
      console.error('Voice input error:', errorMessage);
    },
  });

  // Update display text from interim transcript
  useEffect(() => {
    if (showInterimResults && interimTranscript) {
      setDisplayText(interimTranscript);
    }
  }, [interimTranscript, showInterimResults]);

  // Clear display when listening stops
  useEffect(() => {
    if (!isListening) {
      // Small delay to allow final transcript to be processed
      const timer = setTimeout(() => {
        setDisplayText('');
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [isListening]);

  // Handle toggle mode click
  const handleToggleClick = useCallback(() => {
    if (disabled) return;
    toggleListening();
  }, [disabled, toggleListening]);

  // Handle push-to-talk mouse/touch down
  const handlePushStart = useCallback(() => {
    if (disabled) return;
    resetTranscript();
    startListening();
  }, [disabled, resetTranscript, startListening]);

  // Handle push-to-talk mouse/touch up
  const handlePushEnd = useCallback(() => {
    if (disabled) return;
    stopListening();
  }, [disabled, stopListening]);

  // Keyboard support for push-to-talk (Space key)
  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (disabled) return;

    if (mode === 'push-to-talk' && e.code === 'Space' && !e.repeat) {
      e.preventDefault();
      handlePushStart();
    }
  }, [disabled, mode, handlePushStart]);

  const handleKeyUp = useCallback((e: React.KeyboardEvent) => {
    if (disabled) return;

    if (mode === 'push-to-talk' && e.code === 'Space') {
      e.preventDefault();
      handlePushEnd();
    }
  }, [disabled, mode, handlePushEnd]);

  // Prevent context menu on long press (mobile)
  const handleContextMenu = useCallback((e: React.MouseEvent) => {
    if (mode === 'push-to-talk') {
      e.preventDefault();
    }
  }, [mode]);

  // Render unsupported state
  if (!isSupported) {
    return (
      <div className={`flex items-center gap-2 ${className}`}>
        <div
          className="
            flex h-10 w-10 items-center justify-center rounded-full
            bg-zinc-100 text-zinc-400 dark:bg-zinc-800
          "
          title="Speech recognition is not supported in this browser"
        >
          <MicOff className="h-5 w-5" />
        </div>
        <span className="text-sm text-zinc-500">
          Voice input not supported
        </span>
      </div>
    );
  }

  // Render error state
  if (error) {
    return (
      <div className={`flex items-center gap-2 ${className}`}>
        <button
          ref={buttonRef}
          type="button"
          onClick={handleToggleClick}
          disabled={disabled}
          className="
            flex h-10 w-10 items-center justify-center rounded-full
            bg-red-100 text-red-600
            transition-colors hover:bg-red-200
            focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2
            disabled:cursor-not-allowed disabled:opacity-50
            dark:bg-red-900/30 dark:text-red-400 dark:hover:bg-red-900/50
          "
          title={error}
        >
          <AlertCircle className="h-5 w-5" />
        </button>
        <span className="max-w-[200px] truncate text-sm text-red-600 dark:text-red-400">
          {error}
        </span>
      </div>
    );
  }

  // Event handlers based on mode
  const buttonProps = mode === 'push-to-talk'
    ? {
        onMouseDown: handlePushStart,
        onMouseUp: handlePushEnd,
        onMouseLeave: handlePushEnd,
        onTouchStart: handlePushStart,
        onTouchEnd: handlePushEnd,
        onKeyDown: handleKeyDown,
        onKeyUp: handleKeyUp,
        onContextMenu: handleContextMenu,
      }
    : {
        onClick: handleToggleClick,
      };

  return (
    <div className={`flex items-center gap-3 ${className}`}>
      {/* Microphone Button */}
      <button
        ref={buttonRef}
        type="button"
        disabled={disabled}
        className={`
          relative flex h-10 w-10 items-center justify-center rounded-full
          transition-all duration-200
          focus:outline-none focus:ring-2 focus:ring-offset-2
          disabled:cursor-not-allowed disabled:opacity-50
          ${isListening
            ? 'bg-red-500 text-white focus:ring-red-500 dark:bg-red-600'
            : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200 focus:ring-zinc-500 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700'
          }
        `}
        title={mode === 'push-to-talk' ? 'Hold to speak' : (isListening ? 'Stop listening' : 'Start listening')}
        aria-label={isListening ? 'Stop voice input' : 'Start voice input'}
        aria-pressed={isListening}
        {...buttonProps}
      >
        {/* Pulsing animation when listening */}
        {isListening && (
          <>
            <span className="absolute inset-0 animate-ping rounded-full bg-red-400 opacity-75" />
            <span className="absolute inset-0 animate-pulse rounded-full bg-red-500 opacity-50" />
          </>
        )}

        {/* Icon */}
        <span className="relative z-10">
          {isListening ? (
            <Mic className="h-5 w-5" />
          ) : (
            <MicOff className="h-5 w-5" />
          )}
        </span>
      </button>

      {/* Status/Transcript Display */}
      <div className="min-w-0 flex-1">
        {isListening ? (
          <div className="flex items-center gap-2">
            {/* Recording indicator */}
            <span className="flex h-2 w-2 items-center justify-center">
              <span className="absolute h-2 w-2 animate-ping rounded-full bg-red-400" />
              <span className="relative h-2 w-2 rounded-full bg-red-500" />
            </span>

            {/* Display text */}
            <span className="truncate text-sm text-zinc-700 dark:text-zinc-300">
              {displayText || (mode === 'push-to-talk' ? 'Listening... Release to send' : 'Listening...')}
            </span>
          </div>
        ) : (
          <span className="text-sm text-zinc-400">
            {placeholder}
          </span>
        )}
      </div>
    </div>
  );
}

export default VoiceInput;
