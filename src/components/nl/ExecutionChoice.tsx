'use client';

import React, { useEffect, useCallback, useRef } from 'react';
import { X, Play, Copy, XCircle, Info } from 'lucide-react';
import { Button } from '../ui/Button';

export interface ExecutionChoiceProps {
  /** Generated code to display */
  code: string;
  /** Callback when user chooses to execute immediately */
  onExecute: () => void;
  /** Callback when user chooses to copy to editor only */
  onCopyOnly: () => void;
  /** Callback when user cancels */
  onCancel: () => void;
  /** Whether the dialog is open */
  isOpen: boolean;
  /** Optional explanation of what the code does */
  explanation?: string;
  /** Optional title for the dialog */
  title?: string;
  /** Whether execution is in progress */
  isExecuting?: boolean;
}

/**
 * Token types for syntax highlighting
 */
type TokenType = 'keyword' | 'string' | 'comment' | 'number' | 'method' | 'property' | 'text';

interface Token {
  type: TokenType;
  value: string;
}

/**
 * Dialog to let user choose execution mode for generated code.
 * Shows generated code with syntax highlighting (safe React-based),
 * explanation of what the code does, and action buttons.
 */
function ExecutionChoice({
  code,
  onExecute,
  onCopyOnly,
  onCancel,
  isOpen,
  explanation,
  title = 'Execute Generated Code',
  isExecuting = false,
}: ExecutionChoiceProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const codeRef = useRef<HTMLPreElement>(null);

  // Handle escape key
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isExecuting) {
        onCancel();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isExecuting, onCancel]);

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

  // Handle click outside
  const handleBackdropClick = useCallback(
    (event: React.MouseEvent) => {
      if (
        !isExecuting &&
        dialogRef.current &&
        !dialogRef.current.contains(event.target as Node)
      ) {
        onCancel();
      }
    },
    [isExecuting, onCancel]
  );

  // Copy code to clipboard
  const copyToClipboard = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(code);
    } catch (err) {
      console.error('Failed to copy to clipboard:', err);
    }
  }, [code]);

  /**
   * Tokenize a line of code for safe syntax highlighting
   */
  const tokenizeLine = useCallback((line: string): Token[] => {
    const tokens: Token[] = [];
    let remaining = line;
    let pos = 0;

    const keywords = new Set([
      'await', 'async', 'const', 'let', 'var', 'function', 'return', 'if', 'else',
      'for', 'while', 'try', 'catch', 'throw', 'new', 'import', 'export', 'from',
      'true', 'false', 'null', 'undefined'
    ]);

    const builtins = new Set(['page', 'expect', 'browser', 'context', 'test']);

    while (remaining.length > 0) {
      // Check for comment
      if (remaining.startsWith('//')) {
        tokens.push({ type: 'comment', value: remaining });
        break;
      }

      // Check for string (single quote, double quote, or template literal)
      const stringMatch = remaining.match(/^(['"`])(?:(?!\1)[^\\]|\\.)*\1/);
      if (stringMatch) {
        tokens.push({ type: 'string', value: stringMatch[0] });
        remaining = remaining.slice(stringMatch[0].length);
        continue;
      }

      // Check for number
      const numberMatch = remaining.match(/^\d+(?:\.\d+)?/);
      if (numberMatch) {
        tokens.push({ type: 'number', value: numberMatch[0] });
        remaining = remaining.slice(numberMatch[0].length);
        continue;
      }

      // Check for identifier/keyword
      const identMatch = remaining.match(/^[a-zA-Z_$][a-zA-Z0-9_$]*/);
      if (identMatch) {
        const word = identMatch[0];
        if (keywords.has(word)) {
          tokens.push({ type: 'keyword', value: word });
        } else if (builtins.has(word)) {
          tokens.push({ type: 'property', value: word });
        } else {
          // Check if this is a method call (followed by an open paren)
          const afterWord = remaining.slice(word.length);
          if (afterWord.match(/^\s*\(/)) {
            tokens.push({ type: 'method', value: word });
          } else {
            tokens.push({ type: 'text', value: word });
          }
        }
        remaining = remaining.slice(word.length);
        continue;
      }

      // Check for method call after dot
      if (remaining.startsWith('.')) {
        tokens.push({ type: 'text', value: '.' });
        remaining = remaining.slice(1);

        const methodMatch = remaining.match(/^[a-zA-Z_$][a-zA-Z0-9_$]*/);
        if (methodMatch) {
          const afterMethod = remaining.slice(methodMatch[0].length);
          if (afterMethod.match(/^\s*\(/)) {
            tokens.push({ type: 'method', value: methodMatch[0] });
          } else {
            tokens.push({ type: 'text', value: methodMatch[0] });
          }
          remaining = remaining.slice(methodMatch[0].length);
        }
        continue;
      }

      // Default: push single character as text
      tokens.push({ type: 'text', value: remaining[0] });
      remaining = remaining.slice(1);
    }

    return tokens;
  }, []);

  /**
   * Render a token with appropriate styling
   */
  const renderToken = useCallback((token: Token, key: number) => {
    const styles: Record<TokenType, string> = {
      keyword: 'text-purple-400',
      string: 'text-green-400',
      comment: 'text-zinc-500 italic',
      number: 'text-orange-400',
      method: 'text-blue-400',
      property: 'text-cyan-400',
      text: 'text-zinc-100',
    };

    return (
      <span key={key} className={styles[token.type]}>
        {token.value}
      </span>
    );
  }, []);

  /**
   * Render code with syntax highlighting using safe React elements
   */
  const renderCode = useCallback(() => {
    const lines = code.split('\n');

    return lines.map((line, lineIndex) => {
      const tokens = tokenizeLine(line);
      const lineNumber = (lineIndex + 1).toString().padStart(2, '0');

      return (
        <div key={lineIndex} className="flex">
          <span className="mr-4 select-none text-zinc-500">{lineNumber}</span>
          <span className="flex-1">
            {tokens.map((token, tokenIndex) => renderToken(token, tokenIndex))}
          </span>
        </div>
      );
    });
  }, [code, tokenizeLine, renderToken]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      onClick={handleBackdropClick}
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-sm"
        aria-hidden="true"
      />

      {/* Dialog */}
      <div
        ref={dialogRef}
        className="relative z-50 w-full max-w-2xl animate-in fade-in zoom-in-95 duration-200"
        role="dialog"
        aria-modal="true"
        aria-labelledby="execution-choice-title"
      >
        <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-700 dark:bg-zinc-900">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-3 dark:border-zinc-700">
            <h2
              id="execution-choice-title"
              className="text-lg font-semibold text-zinc-900 dark:text-zinc-100"
            >
              {title}
            </h2>
            <button
              onClick={onCancel}
              disabled={isExecuting}
              className="rounded p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600 disabled:cursor-not-allowed disabled:opacity-50 dark:hover:bg-zinc-800 dark:hover:text-zinc-300"
              aria-label="Close dialog"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Explanation */}
          {explanation && (
            <div className="flex items-start gap-3 border-b border-zinc-200 bg-blue-50 px-4 py-3 dark:border-zinc-700 dark:bg-blue-900/20">
              <Info className="mt-0.5 h-5 w-5 flex-shrink-0 text-blue-500" />
              <div>
                <p className="text-sm font-medium text-blue-900 dark:text-blue-100">
                  What this code does:
                </p>
                <p className="mt-1 text-sm text-blue-700 dark:text-blue-300">
                  {explanation}
                </p>
              </div>
            </div>
          )}

          {/* Code preview */}
          <div className="px-4 py-4">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                Generated Playwright Code
              </span>
              <button
                onClick={copyToClipboard}
                className="flex items-center gap-1 rounded px-2 py-1 text-xs text-zinc-500 hover:bg-zinc-100 hover:text-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-300"
                title="Copy to clipboard"
              >
                <Copy className="h-3.5 w-3.5" />
                Copy
              </button>
            </div>
            <pre
              ref={codeRef}
              className="max-h-64 overflow-auto rounded-lg bg-zinc-900 p-4 font-mono text-sm leading-relaxed"
            >
              <code>{renderCode()}</code>
            </pre>
          </div>

          {/* Warning */}
          <div className="mx-4 mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 dark:border-amber-900/50 dark:bg-amber-900/20">
            <p className="text-xs text-amber-700 dark:text-amber-400">
              <strong>Note:</strong> Running this code will execute browser automation actions.
              Review the code carefully before execution.
            </p>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-3 border-t border-zinc-200 bg-zinc-50 px-4 py-3 dark:border-zinc-700 dark:bg-zinc-800/50">
            <Button
              variant="ghost"
              size="sm"
              onClick={onCancel}
              disabled={isExecuting}
              leftIcon={<XCircle className="h-4 w-4" />}
            >
              Cancel
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={onCopyOnly}
              disabled={isExecuting}
              leftIcon={<Copy className="h-4 w-4" />}
            >
              Copy to Editor
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={onExecute}
              isLoading={isExecuting}
              leftIcon={!isExecuting ? <Play className="h-4 w-4" /> : undefined}
            >
              {isExecuting ? 'Executing...' : 'Run Now'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export { ExecutionChoice };
