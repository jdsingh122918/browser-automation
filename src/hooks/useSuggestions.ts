'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
import { getQuickSuggestions, getSuggestions } from '@/lib/nl/suggestions';
import type { PageSnapshot } from '@/lib/nl/openrouter';

/**
 * Options for the useSuggestions hook
 */
export interface UseSuggestionsOptions {
  /** Debounce delay in milliseconds (default: 300) */
  debounceMs?: number;
  /** Minimum input length to trigger suggestions (default: 2) */
  minInputLength?: number;
  /** Maximum number of suggestions to return (default: 5) */
  maxSuggestions?: number;
  /** Current page context for smarter suggestions */
  pageContext?: PageSnapshot;
  /** Recent commands for history-based suggestions */
  recentCommands?: string[];
  /** Whether to enable AI-powered suggestions */
  enableAI?: boolean;
  /** OpenRouter API key for AI suggestions */
  apiKey?: string;
}

/**
 * Return type for the useSuggestions hook
 */
export interface UseSuggestionsReturn {
  /** Current list of suggestions */
  suggestions: string[];
  /** Whether suggestions are being loaded */
  isLoading: boolean;
  /** Error message if suggestion fetch failed */
  error: string | null;
  /** Manually trigger suggestion fetch */
  fetchSuggestions: (input: string) => void;
  /** Clear all suggestions */
  clearSuggestions: () => void;
  /** Get the ghost text (first suggestion that starts with input) */
  ghostText: string | null;
}

/**
 * Hook for managing command suggestions with debouncing and caching.
 * Provides both synchronous (built-in) and asynchronous (AI-powered) suggestions.
 *
 * @param options - Configuration options
 * @returns Suggestions state and control functions
 *
 * @example
 * ```tsx
 * const {
 *   suggestions,
 *   isLoading,
 *   error,
 *   fetchSuggestions,
 *   clearSuggestions,
 *   ghostText
 * } = useSuggestions({
 *   debounceMs: 300,
 *   minInputLength: 2,
 *   maxSuggestions: 5,
 *   pageContext: currentPageSnapshot,
 * });
 *
 * // In your input handler:
 * const handleInputChange = (value: string) => {
 *   setInputValue(value);
 *   fetchSuggestions(value);
 * };
 * ```
 */
export function useSuggestions(
  options: UseSuggestionsOptions = {}
): UseSuggestionsReturn {
  const {
    debounceMs = 300,
    minInputLength = 2,
    maxSuggestions = 5,
    pageContext,
    recentCommands,
    enableAI = false,
    apiKey,
  } = options;

  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ghostText, setGhostText] = useState<string | null>(null);
  const [currentInput, setCurrentInput] = useState('');

  // Refs for debouncing and cleanup
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const cacheRef = useRef<Map<string, string[]>>(new Map());

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, []);

  /**
   * Get cached suggestions if available
   */
  const getCachedSuggestions = useCallback((input: string): string[] | null => {
    const cacheKey = input.toLowerCase();
    return cacheRef.current.get(cacheKey) || null;
  }, []);

  /**
   * Cache suggestions for a given input
   */
  const cacheSuggestions = useCallback((input: string, suggestionList: string[]) => {
    const cacheKey = input.toLowerCase();
    cacheRef.current.set(cacheKey, suggestionList);

    // Limit cache size to prevent memory issues
    if (cacheRef.current.size > 100) {
      const firstKey = cacheRef.current.keys().next().value;
      if (firstKey) {
        cacheRef.current.delete(firstKey);
      }
    }
  }, []);

  /**
   * Calculate ghost text from suggestions
   */
  const calculateGhostText = useCallback(
    (input: string, suggestionList: string[]): string | null => {
      if (!input || suggestionList.length === 0) {
        return null;
      }

      // Find first suggestion that starts with the input (case-insensitive)
      const matchingSuggestion = suggestionList.find((s) =>
        s.toLowerCase().startsWith(input.toLowerCase())
      );

      return matchingSuggestion || null;
    },
    []
  );

  /**
   * Fetch suggestions (both sync and async)
   */
  const fetchSuggestionsInternal = useCallback(
    async (input: string) => {
      setCurrentInput(input);

      // Clear if input is too short
      if (input.length < minInputLength) {
        setSuggestions([]);
        setGhostText(null);
        setIsLoading(false);
        setError(null);
        return;
      }

      // Check cache first
      const cached = getCachedSuggestions(input);
      if (cached) {
        setSuggestions(cached);
        setGhostText(calculateGhostText(input, cached));
        return;
      }

      // Get quick (synchronous) suggestions immediately
      const quickSuggestions = getQuickSuggestions(input, pageContext);
      setSuggestions(quickSuggestions.slice(0, maxSuggestions));
      setGhostText(calculateGhostText(input, quickSuggestions));

      // If AI is enabled, fetch async suggestions
      if (enableAI && apiKey) {
        setIsLoading(true);
        setError(null);

        // Cancel previous request
        if (abortControllerRef.current) {
          abortControllerRef.current.abort();
        }
        abortControllerRef.current = new AbortController();

        try {
          const fullSuggestions = await getSuggestions(
            {
              partialInput: input,
              pageContext,
              recentCommands,
              maxSuggestions,
            },
            undefined // OpenRouter client would be created here if apiKey provided
          );

          // Only update if this is still the current input
          if (input === currentInput) {
            const limitedSuggestions = fullSuggestions.slice(0, maxSuggestions);
            setSuggestions(limitedSuggestions);
            setGhostText(calculateGhostText(input, limitedSuggestions));
            cacheSuggestions(input, limitedSuggestions);
          }
        } catch (err) {
          // Only set error if not aborted
          if (err instanceof Error && err.name !== 'AbortError') {
            setError(err.message || 'Failed to fetch suggestions');
          }
        } finally {
          setIsLoading(false);
        }
      } else {
        // Cache the quick suggestions
        cacheSuggestions(input, quickSuggestions.slice(0, maxSuggestions));
      }
    },
    [
      minInputLength,
      maxSuggestions,
      pageContext,
      recentCommands,
      enableAI,
      apiKey,
      currentInput,
      getCachedSuggestions,
      cacheSuggestions,
      calculateGhostText,
    ]
  );

  /**
   * Debounced fetch suggestions (public API)
   */
  const fetchSuggestions = useCallback(
    (input: string) => {
      // Clear existing timer
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }

      // For very short input or empty, update immediately
      if (input.length < minInputLength) {
        fetchSuggestionsInternal(input);
        return;
      }

      // Get quick suggestions immediately for responsiveness
      const quickSuggestions = getQuickSuggestions(input, pageContext);
      if (quickSuggestions.length > 0) {
        setSuggestions(quickSuggestions.slice(0, maxSuggestions));
        setGhostText(calculateGhostText(input, quickSuggestions));
      }

      // Debounce the full fetch (including potential AI suggestions)
      debounceTimerRef.current = setTimeout(() => {
        fetchSuggestionsInternal(input);
      }, debounceMs);
    },
    [
      debounceMs,
      minInputLength,
      maxSuggestions,
      pageContext,
      fetchSuggestionsInternal,
      calculateGhostText,
    ]
  );

  /**
   * Clear all suggestions
   */
  const clearSuggestions = useCallback(() => {
    // Cancel pending timer
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }

    // Cancel pending request
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }

    setSuggestions([]);
    setGhostText(null);
    setIsLoading(false);
    setError(null);
    setCurrentInput('');
  }, []);

  return {
    suggestions,
    isLoading,
    error,
    fetchSuggestions,
    clearSuggestions,
    ghostText,
  };
}

export default useSuggestions;
