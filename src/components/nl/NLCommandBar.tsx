'use client';

import React, {
  useState,
  useCallback,
  useEffect,
  useRef,
  useMemo,
} from 'react';
import { X, Play, Code, History, ChevronDown, AlertCircle, Loader2 } from 'lucide-react';
import { NLInput, NLInputRef } from './NLInput';
import { SuggestionPopover } from './SuggestionPopover';
import { Button } from '../ui/Button';

export interface NLCommandBarProps {
  /** Whether the command bar is open */
  isOpen: boolean;
  /** Callback to close the command bar */
  onClose: () => void;
  /** Callback when code should be executed */
  onExecute: (code: string, runImmediately: boolean) => void;
  /** Current session ID for context */
  sessionId?: string;
  /** Current page context (for better suggestions) */
  pageContext?: object;
  /** Recent commands for quick access */
  recentCommands?: string[];
  /** Callback to generate code from natural language */
  onGenerate?: (input: string) => Promise<{ code: string; explanation?: string }>;
  /** Suggestions for the current input */
  suggestions?: string[];
  /** Whether suggestions are loading */
  suggestionsLoading?: boolean;
  /** Callback when input changes (for fetching suggestions) */
  onInputChange?: (value: string) => void;
}

/**
 * A floating command bar for global NL access.
 * Features modal/overlay style, keyboard shortcut activation (Cmd/Ctrl + K),
 * NLInput with voice support, SuggestionPopover integration, and execution controls.
 */
function NLCommandBar({
  isOpen,
  onClose,
  onExecute,
  sessionId,
  pageContext,
  recentCommands = [],
  onGenerate,
  suggestions = [],
  suggestionsLoading = false,
  onInputChange,
}: NLCommandBarProps) {
  const [inputValue, setInputValue] = useState('');
  const [generatedCode, setGeneratedCode] = useState<string | null>(null);
  const [explanation, setExplanation] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [selectedSuggestionIndex, setSelectedSuggestionIndex] = useState(0);
  const [showSuggestions, setShowSuggestions] = useState(false);

  const inputRef = useRef<NLInputRef>(null);
  const inputContainerRef = useRef<HTMLDivElement>(null);

  // Focus input when opening
  useEffect(() => {
    if (isOpen) {
      // Small delay to ensure the modal is rendered
      const timer = setTimeout(() => {
        inputRef.current?.focus();
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  // Handle global keyboard shortcut (Cmd/Ctrl + K)
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key === 'k') {
        event.preventDefault();
        if (isOpen) {
          onClose();
        }
      }

      // Escape to close
      if (event.key === 'Escape' && isOpen) {
        event.preventDefault();
        if (showSuggestions) {
          setShowSuggestions(false);
        } else if (generatedCode) {
          setGeneratedCode(null);
          setExplanation(null);
        } else {
          onClose();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, showSuggestions, generatedCode]);

  // Prevent body scroll when open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  // Reset state when closing
  useEffect(() => {
    if (!isOpen) {
      setInputValue('');
      setGeneratedCode(null);
      setExplanation(null);
      setError(null);
      setShowHistory(false);
      setShowSuggestions(false);
    }
  }, [isOpen]);

  // Handle input change
  const handleInputChange = useCallback(
    (value: string) => {
      setInputValue(value);
      setError(null);
      setShowSuggestions(value.length >= 2);
      onInputChange?.(value);
    },
    [onInputChange]
  );

  // Handle command submission
  const handleSubmit = useCallback(
    async (value: string) => {
      if (!value.trim()) return;

      setShowSuggestions(false);
      setIsGenerating(true);
      setError(null);
      setGeneratedCode(null);
      setExplanation(null);

      try {
        if (onGenerate) {
          const result = await onGenerate(value);
          setGeneratedCode(result.code);
          setExplanation(result.explanation || null);
        } else {
          // Default placeholder behavior if no generator provided
          setGeneratedCode(`// Generated from: "${value}"\nawait page.goto('https://example.com');`);
          setExplanation('Navigate to example.com');
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to generate code');
      } finally {
        setIsGenerating(false);
      }
    },
    [onGenerate]
  );

  // Handle suggestion selection
  const handleSuggestionSelect = useCallback(
    (suggestion: string) => {
      setInputValue(suggestion);
      setShowSuggestions(false);
      inputRef.current?.focus();
    },
    []
  );

  // Handle execute
  const handleExecute = useCallback(
    (runImmediately: boolean) => {
      if (generatedCode) {
        onExecute(generatedCode, runImmediately);
        onClose();
      }
    },
    [generatedCode, onExecute, onClose]
  );

  // Handle history item click
  const handleHistoryClick = useCallback((command: string) => {
    setInputValue(command);
    setShowHistory(false);
    inputRef.current?.focus();
  }, []);

  // Get ghost text from first suggestion
  const ghostText = useMemo(() => {
    if (suggestions.length > 0 && inputValue) {
      const firstSuggestion = suggestions[0];
      if (firstSuggestion.toLowerCase().startsWith(inputValue.toLowerCase())) {
        return firstSuggestion;
      }
    }
    return undefined;
  }, [suggestions, inputValue]);

  // Handle keyboard events in input
  const handleInputKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLInputElement>) => {
      if (showSuggestions && suggestions.length > 0) {
        switch (event.key) {
          case 'ArrowDown':
            event.preventDefault();
            setSelectedSuggestionIndex((prev) => (prev + 1) % suggestions.length);
            break;
          case 'ArrowUp':
            event.preventDefault();
            setSelectedSuggestionIndex((prev) =>
              prev === 0 ? suggestions.length - 1 : prev - 1
            );
            break;
          case 'Tab':
            if (suggestions[selectedSuggestionIndex]) {
              event.preventDefault();
              handleSuggestionSelect(suggestions[selectedSuggestionIndex]);
            }
            break;
        }
      }
    },
    [showSuggestions, suggestions, selectedSuggestionIndex, handleSuggestionSelect]
  );

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-[15vh]">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Command bar container */}
      <div
        className="relative z-50 w-full max-w-2xl animate-in fade-in zoom-in-95 duration-200"
        role="dialog"
        aria-modal="true"
        aria-label="Command bar"
      >
        <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-700 dark:bg-zinc-900">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-3 dark:border-zinc-700">
            <div className="flex items-center gap-2">
              <Code className="h-5 w-5 text-blue-600 dark:text-blue-400" />
              <span className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                Natural Language Command
              </span>
              {sessionId && (
                <span className="rounded bg-zinc-100 px-2 py-0.5 text-xs text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
                  Session: {sessionId.slice(0, 8)}...
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <kbd className="hidden rounded bg-zinc-100 px-2 py-1 text-xs text-zinc-500 sm:inline-block dark:bg-zinc-800 dark:text-zinc-400">
                Esc
              </kbd>
              <button
                onClick={onClose}
                className="rounded p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600 dark:hover:bg-zinc-800 dark:hover:text-zinc-300"
                aria-label="Close command bar"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* Input section */}
          <div className="relative px-4 py-4">
            <div ref={inputContainerRef}>
              <NLInput
                ref={inputRef}
                value={inputValue}
                onChange={handleInputChange}
                onSubmit={handleSubmit}
                placeholder="Describe what you want to do..."
                disabled={isGenerating}
                showVoiceButton={true}
                isLoading={isGenerating}
                onFocus={() => inputValue.length >= 2 && setShowSuggestions(true)}
                onKeyDown={handleInputKeyDown}
                ghostText={ghostText}
                autoFocus
              />
            </div>

            {/* Suggestions popover */}
            <SuggestionPopover
              suggestions={suggestions}
              isOpen={showSuggestions && !isGenerating}
              onSelect={handleSuggestionSelect}
              onClose={() => setShowSuggestions(false)}
              inputValue={inputValue}
              anchorRef={inputContainerRef}
              selectedIndex={selectedSuggestionIndex}
              onSelectedIndexChange={setSelectedSuggestionIndex}
              isLoading={suggestionsLoading}
            />

            {/* Recent commands dropdown */}
            {recentCommands.length > 0 && !generatedCode && (
              <div className="mt-3">
                <button
                  onClick={() => setShowHistory(!showHistory)}
                  className="flex items-center gap-1 text-xs text-zinc-500 hover:text-zinc-700 dark:text-zinc-400 dark:hover:text-zinc-300"
                >
                  <History className="h-3.5 w-3.5" />
                  Recent commands
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform ${
                      showHistory ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {showHistory && (
                  <div className="mt-2 max-h-32 overflow-y-auto rounded-lg border border-zinc-200 bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800">
                    {recentCommands.map((command, index) => (
                      <button
                        key={index}
                        onClick={() => handleHistoryClick(command)}
                        className="w-full px-3 py-2 text-left text-sm text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-700"
                      >
                        {command}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Error display */}
          {error && (
            <div className="mx-4 mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 dark:border-red-900/50 dark:bg-red-900/20">
              <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0 text-red-500" />
              <p className="text-sm text-red-700 dark:text-red-400">{error}</p>
            </div>
          )}

          {/* Generated code preview */}
          {generatedCode && (
            <div className="border-t border-zinc-200 dark:border-zinc-700">
              {/* Explanation */}
              {explanation && (
                <div className="border-b border-zinc-200 px-4 py-3 dark:border-zinc-700">
                  <p className="text-sm text-zinc-600 dark:text-zinc-400">
                    {explanation}
                  </p>
                </div>
              )}

              {/* Code preview */}
              <div className="px-4 py-3">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    Generated Code
                  </span>
                </div>
                <pre className="max-h-48 overflow-auto rounded-lg bg-zinc-900 p-4 text-sm text-zinc-100">
                  <code>{generatedCode}</code>
                </pre>
              </div>

              {/* Action buttons */}
              <div className="flex items-center justify-end gap-3 border-t border-zinc-200 px-4 py-3 dark:border-zinc-700">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setGeneratedCode(null);
                    setExplanation(null);
                    inputRef.current?.focus();
                  }}
                >
                  Cancel
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => handleExecute(false)}
                  leftIcon={<Code className="h-4 w-4" />}
                >
                  Copy to Editor
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => handleExecute(true)}
                  leftIcon={<Play className="h-4 w-4" />}
                >
                  Run Now
                </Button>
              </div>
            </div>
          )}

          {/* Loading state */}
          {isGenerating && (
            <div className="flex items-center justify-center border-t border-zinc-200 py-8 dark:border-zinc-700">
              <Loader2 className="mr-2 h-5 w-5 animate-spin text-blue-500" />
              <span className="text-sm text-zinc-600 dark:text-zinc-400">
                Generating code...
              </span>
            </div>
          )}

          {/* Footer hint */}
          {!generatedCode && !isGenerating && (
            <div className="flex items-center justify-between border-t border-zinc-200 px-4 py-2 text-xs text-zinc-400 dark:border-zinc-700 dark:text-zinc-500">
              <span>
                Type a command like &quot;click the login button&quot; or &quot;go to google.com&quot;
              </span>
              <span className="hidden sm:inline">
                <kbd className="rounded bg-zinc-100 px-1 py-0.5 font-mono dark:bg-zinc-800">
                  Cmd
                </kbd>
                {' + '}
                <kbd className="rounded bg-zinc-100 px-1 py-0.5 font-mono dark:bg-zinc-800">
                  K
                </kbd>
                {' to toggle'}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export { NLCommandBar };
