'use client';

import { useState, useCallback } from 'react';
import type { PageSnapshot } from '@/lib/nl';

/**
 * Options for code generation
 */
export interface GenerateOptions {
  /** Session ID for context */
  sessionId?: string;
  /** Current page context */
  pageContext?: PageSnapshot;
  /** Level of detail in generated code */
  detailLevel?: 'minimal' | 'documented' | 'verbose';
  /** Previous commands in the session */
  sessionHistory?: string[];
  /** Whether to force LLM usage (skip rule-based parsing) */
  forceLLM?: boolean;
  /** Whether to save the command to history */
  saveToHistory?: boolean;
}

/**
 * Result of code generation
 */
export interface GenerateResult {
  /** Generated Playwright code */
  code: string;
  /** Human-readable explanation of what the code does */
  explanation?: string;
  /** Whether LLM was used for generation */
  usedLLM: boolean;
  /** Confidence score (0-1) */
  confidence: number;
  /** The original input that was parsed */
  originalInput: string;
  /** Parsed action type (for rule-based parsing) */
  actionType?: string;
  /** Command ID if saved to history */
  commandId?: string;
}

/**
 * Return type for the useNLParser hook
 */
export interface UseNLParserReturn {
  /** Generate code from natural language input */
  generate: (input: string, options?: GenerateOptions) => Promise<GenerateResult>;
  /** Whether code generation is in progress */
  isGenerating: boolean;
  /** Error message if generation failed */
  error: string | null;
  /** Last successful generation result */
  lastResult: GenerateResult | null;
  /** Clear the last result and error */
  reset: () => void;
}

/**
 * API response type from /api/nl/generate
 */
interface GenerateAPIResponse {
  success: boolean;
  code?: string;
  explanation?: string;
  usedLLM: boolean;
  commandId?: string;
  confidence: number;
  error?: string;
}

/**
 * Hook for parsing natural language commands and generating Playwright code.
 * Uses a hybrid approach: rule-based parsing for simple commands,
 * LLM for complex or ambiguous commands.
 *
 * This hook calls the /api/nl/generate endpoint which fetches the API key
 * from the database (UserPreferences table), so no environment variables
 * are required.
 *
 * @returns Parser state and control functions
 *
 * @example
 * ```tsx
 * const { generate, isGenerating, error, lastResult } = useNLParser();
 *
 * const handleSubmit = async (input: string) => {
 *   try {
 *     const result = await generate(input, {
 *       sessionId: currentSessionId,
 *       pageContext: currentPageSnapshot,
 *       detailLevel: 'documented',
 *     });
 *
 *     if (result.usedLLM) {
 *       console.log('Complex command, used AI:', result.explanation);
 *     }
 *
 *     // Use result.code for execution
 *     executeCode(result.code);
 *   } catch (err) {
 *     console.error('Failed to generate code:', err);
 *   }
 * };
 * ```
 */
export function useNLParser(): UseNLParserReturn {
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<GenerateResult | null>(null);

  /**
   * Generate code by calling the API endpoint.
   * The API fetches the OpenRouter API key from the database (UserPreferences),
   * so no environment variables are needed.
   */
  const generateViaAPI = useCallback(
    async (input: string, options: GenerateOptions): Promise<GenerateResult> => {
      const response = await fetch('/api/nl/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          input,
          sessionId: options.sessionId,
          pageSnapshot: options.pageContext,
          detailLevel: options.detailLevel || 'documented',
          saveToHistory: options.saveToHistory ?? true,
        }),
      });

      const data: GenerateAPIResponse = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Failed to generate code');
      }

      return {
        code: data.code || '',
        explanation: data.explanation,
        usedLLM: data.usedLLM,
        confidence: data.confidence,
        originalInput: input,
        commandId: data.commandId,
      };
    },
    []
  );

  /**
   * Main generation function - calls the API which handles the hybrid approach
   */
  const generate = useCallback(
    async (input: string, options: GenerateOptions = {}): Promise<GenerateResult> => {
      const trimmedInput = input.trim();

      if (!trimmedInput) {
        throw new Error('Input cannot be empty');
      }

      setIsGenerating(true);
      setError(null);

      try {
        const result = await generateViaAPI(trimmedInput, options);
        setLastResult(result);
        return result;
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : 'Failed to generate code';
        setError(errorMessage);
        throw err;
      } finally {
        setIsGenerating(false);
      }
    },
    [generateViaAPI]
  );

  /**
   * Reset state
   */
  const reset = useCallback(() => {
    setError(null);
    setLastResult(null);
  }, []);

  return {
    generate,
    isGenerating,
    error,
    lastResult,
    reset,
  };
}

export default useNLParser;
