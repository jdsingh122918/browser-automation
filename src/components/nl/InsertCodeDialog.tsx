'use client';

import React, { useEffect, useCallback, useRef, useMemo } from 'react';
import { X, Plus, Replace, Info, ArrowRight, Copy, CheckCircle } from 'lucide-react';
import { Button } from '../ui/Button';

export interface InsertCodeDialogProps {
  /** The generated code to insert */
  generatedCode: string;
  /** The current code in the editor */
  currentCode: string;
  /** Callback when user chooses to insert at cursor */
  onInsertAtCursor: (code: string) => void;
  /** Callback when user chooses to replace all */
  onReplaceAll: (code: string) => void;
  /** Callback when user cancels */
  onCancel: () => void;
  /** Whether the dialog is open */
  isOpen: boolean;
  /** Optional explanation of what the generated code does */
  explanation?: string;
}

/**
 * Dialog for choosing how to insert generated code.
 * Allows users to preview the generated code and choose between
 * inserting at cursor position or replacing all existing code.
 */
function InsertCodeDialog({
  generatedCode,
  currentCode,
  onInsertAtCursor,
  onReplaceAll,
  onCancel,
  isOpen,
  explanation,
}: InsertCodeDialogProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const [activeTab, setActiveTab] = React.useState<'generated' | 'diff'>('generated');
  const [copied, setCopied] = React.useState(false);

  // Handle escape key
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCancel();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onCancel]);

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
        dialogRef.current &&
        !dialogRef.current.contains(event.target as Node)
      ) {
        onCancel();
      }
    },
    [onCancel]
  );

  // Copy code to clipboard
  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(generatedCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  }, [generatedCode]);

  // Generate diff preview
  const diffPreview = useMemo(() => {
    if (!currentCode) {
      return {
        hasChanges: false,
        lines: generatedCode.split('\n').map((line) => ({
          type: 'add' as const,
          content: line,
        })),
      };
    }

    // Simple diff: show current code as removed and new code as added
    const currentLines = currentCode.split('\n');
    const newLines = generatedCode.split('\n');

    const lines: Array<{ type: 'add' | 'remove' | 'same'; content: string }> = [];

    // For "replace all", show current as removed and new as added
    for (const line of currentLines) {
      lines.push({ type: 'remove', content: line });
    }
    lines.push({ type: 'same', content: '...' }); // Separator
    for (const line of newLines) {
      lines.push({ type: 'add', content: line });
    }

    return {
      hasChanges: true,
      lines,
    };
  }, [currentCode, generatedCode]);

  // Calculate code stats
  const codeStats = useMemo(() => {
    const currentLines = currentCode ? currentCode.split('\n').length : 0;
    const generatedLines = generatedCode.split('\n').length;
    return {
      currentLines,
      generatedLines,
      combinedLines: currentLines + generatedLines + (currentLines > 0 ? 2 : 0), // +2 for blank lines
    };
  }, [currentCode, generatedCode]);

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
        aria-labelledby="insert-dialog-title"
      >
        <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-700 dark:bg-zinc-900">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-3 dark:border-zinc-700">
            <h2
              id="insert-dialog-title"
              className="text-lg font-semibold text-zinc-900 dark:text-zinc-100"
            >
              Insert Generated Code
            </h2>
            <button
              onClick={onCancel}
              className="rounded p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600 dark:hover:bg-zinc-800 dark:hover:text-zinc-300"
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
                <p className="mt-0.5 text-sm text-blue-700 dark:text-blue-300">
                  {explanation}
                </p>
              </div>
            </div>
          )}

          {/* Tab Switcher */}
          <div className="border-b border-zinc-200 px-4 dark:border-zinc-700">
            <div className="flex gap-4">
              <button
                onClick={() => setActiveTab('generated')}
                className={`
                  border-b-2 px-1 py-3 text-sm font-medium transition-colors
                  ${activeTab === 'generated'
                    ? 'border-blue-500 text-blue-600 dark:text-blue-400'
                    : 'border-transparent text-zinc-500 hover:text-zinc-700 dark:text-zinc-400 dark:hover:text-zinc-300'
                  }
                `}
              >
                Generated Code
              </button>
              {currentCode && (
                <button
                  onClick={() => setActiveTab('diff')}
                  className={`
                    border-b-2 px-1 py-3 text-sm font-medium transition-colors
                    ${activeTab === 'diff'
                      ? 'border-blue-500 text-blue-600 dark:text-blue-400'
                      : 'border-transparent text-zinc-500 hover:text-zinc-700 dark:text-zinc-400 dark:hover:text-zinc-300'
                    }
                  `}
                >
                  Replace Preview
                </button>
              )}
            </div>
          </div>

          {/* Code Preview */}
          <div className="px-4 py-4">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                {activeTab === 'generated'
                  ? `${codeStats.generatedLines} lines`
                  : `${codeStats.currentLines} lines removed, ${codeStats.generatedLines} lines added`}
              </span>
              <button
                onClick={handleCopy}
                className="flex items-center gap-1 rounded px-2 py-1 text-xs text-zinc-500 hover:bg-zinc-100 hover:text-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-300"
                title="Copy to clipboard"
              >
                {copied ? (
                  <>
                    <CheckCircle className="h-3.5 w-3.5 text-green-500" />
                    Copied!
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy
                  </>
                )}
              </button>
            </div>

            <div className="max-h-64 overflow-auto rounded-lg bg-zinc-900">
              {activeTab === 'generated' ? (
                <pre className="p-4 font-mono text-sm leading-relaxed text-zinc-100">
                  <code>{generatedCode}</code>
                </pre>
              ) : (
                <div className="p-4 font-mono text-sm leading-relaxed">
                  {diffPreview.lines.map((line, index) => (
                    <div
                      key={index}
                      className={`
                        ${line.type === 'add' ? 'bg-green-900/30 text-green-400' : ''}
                        ${line.type === 'remove' ? 'bg-red-900/30 text-red-400 line-through' : ''}
                        ${line.type === 'same' ? 'text-zinc-500' : ''}
                      `}
                    >
                      <span className="mr-2 inline-block w-4 text-center text-zinc-600">
                        {line.type === 'add' ? '+' : line.type === 'remove' ? '-' : ''}
                      </span>
                      {line.content || ' '}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-col gap-3 border-t border-zinc-200 bg-zinc-50 px-4 py-4 sm:flex-row sm:items-center sm:justify-between dark:border-zinc-700 dark:bg-zinc-800/50">
            {/* Left side - info */}
            <div className="text-xs text-zinc-500 dark:text-zinc-400">
              {currentCode ? (
                <span>
                  Current code: {codeStats.currentLines} lines{' '}
                  <ArrowRight className="inline h-3 w-3" />{' '}
                  After insert: {codeStats.combinedLines} lines
                </span>
              ) : (
                <span>No existing code. Generated code will be added.</span>
              )}
            </div>

            {/* Right side - buttons */}
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={onCancel}
              >
                Cancel
              </Button>
              {currentCode && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => onReplaceAll(generatedCode)}
                  leftIcon={<Replace className="h-4 w-4" />}
                >
                  Replace All
                </Button>
              )}
              <Button
                variant="primary"
                size="sm"
                onClick={() => onInsertAtCursor(generatedCode)}
                leftIcon={<Plus className="h-4 w-4" />}
              >
                {currentCode ? 'Insert at End' : 'Add Code'}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export { InsertCodeDialog };
