'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  X,
  Copy,
  ChevronDown,
  ChevronRight,
  Loader2,
  AlertTriangle,
  Info,
  CheckCircle,
  RefreshCw,
} from 'lucide-react';
import { Button } from '../ui/Button';
import { explainCodeBasic, type ExplanationResult } from '@/lib/nl';

export interface CodeExplainerProps {
  /** The code to explain */
  code: string;
  /** Whether the explainer panel is open */
  isOpen: boolean;
  /** Callback to close the panel */
  onClose: () => void;
  /** Additional CSS classes */
  className?: string;
}

/**
 * Side panel or modal component that displays AI-generated explanations
 * of Playwright code with step-by-step breakdowns.
 */
function CodeExplainer({
  code,
  isOpen,
  onClose,
  className = '',
}: CodeExplainerProps) {
  const [explanation, setExplanation] = useState<ExplanationResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedSteps, setExpandedSteps] = useState<Set<number>>(new Set());
  const [copied, setCopied] = useState(false);

  // Generate explanation when code changes or panel opens
  useEffect(() => {
    if (!isOpen || !code.trim()) {
      return;
    }

    const generateExplanation = async () => {
      setIsLoading(true);
      setError(null);

      try {
        // Use basic explanation (rule-based) for instant results
        // In production, could optionally use AI-powered explanation
        const result = explainCodeBasic(code);
        setExplanation(result);

        // Expand all steps by default
        setExpandedSteps(new Set(result.steps.map((_, i) => i)));
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to generate explanation');
      } finally {
        setIsLoading(false);
      }
    };

    generateExplanation();
  }, [code, isOpen]);

  // Toggle step expansion
  const toggleStep = useCallback((index: number) => {
    setExpandedSteps((prev) => {
      const next = new Set(prev);
      if (next.has(index)) {
        next.delete(index);
      } else {
        next.add(index);
      }
      return next;
    });
  }, []);

  // Expand all steps
  const expandAll = useCallback(() => {
    if (explanation) {
      setExpandedSteps(new Set(explanation.steps.map((_, i) => i)));
    }
  }, [explanation]);

  // Collapse all steps
  const collapseAll = useCallback(() => {
    setExpandedSteps(new Set());
  }, []);

  // Copy explanation to clipboard
  const copyExplanation = useCallback(async () => {
    if (!explanation) return;

    const text = formatExplanationAsText(explanation);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  }, [explanation]);

  // Refresh explanation
  const refreshExplanation = useCallback(() => {
    if (!code.trim()) return;

    setIsLoading(true);
    setError(null);

    try {
      const result = explainCodeBasic(code);
      setExplanation(result);
      setExpandedSteps(new Set(result.steps.map((_, i) => i)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to refresh explanation');
    } finally {
      setIsLoading(false);
    }
  }, [code]);

  // Get action type icon
  const getActionIcon = useCallback((actionType?: string) => {
    switch (actionType) {
      case 'navigation':
        return <span className="text-blue-500">Navigate</span>;
      case 'click':
        return <span className="text-green-500">Click</span>;
      case 'input':
        return <span className="text-purple-500">Input</span>;
      case 'wait':
        return <span className="text-yellow-500">Wait</span>;
      case 'screenshot':
        return <span className="text-pink-500">Screenshot</span>;
      case 'assertion':
        return <span className="text-orange-500">Assert</span>;
      case 'scroll':
        return <span className="text-cyan-500">Scroll</span>;
      case 'error-handling':
        return <span className="text-red-500">Error</span>;
      default:
        return <span className="text-zinc-500">Code</span>;
    }
  }, []);

  // Format explanation as plain text for copying
  const formatExplanationAsText = (exp: ExplanationResult): string => {
    let text = `## Summary\n${exp.summary}\n\n`;

    text += `## Steps\n`;
    for (const step of exp.steps) {
      text += `${step.lineNumber}. ${step.description}\n`;
      text += `   Code: ${step.code}\n\n`;
    }

    if (exp.warnings && exp.warnings.length > 0) {
      text += `## Warnings\n`;
      for (const warning of exp.warnings) {
        text += `- ${warning}\n`;
      }
      text += '\n';
    }

    if (exp.details && exp.details.length > 0) {
      text += `## Details\n`;
      for (const detail of exp.details) {
        text += `- ${detail}\n`;
      }
    }

    return text;
  };

  if (!isOpen) return null;

  return (
    <div className={`flex h-full flex-col bg-white dark:bg-zinc-900 ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
        <div className="flex items-center gap-2">
          <Info className="h-5 w-5 text-blue-500" />
          <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            Code Explanation
          </h3>
        </div>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={refreshExplanation}
            disabled={isLoading}
            className="h-8 w-8 p-0"
            title="Refresh explanation"
          >
            <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={copyExplanation}
            disabled={!explanation}
            className="h-8 w-8 p-0"
            title="Copy explanation"
          >
            {copied ? (
              <CheckCircle className="h-4 w-4 text-green-500" />
            ) : (
              <Copy className="h-4 w-4" />
            )}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={onClose}
            className="h-8 w-8 p-0"
            title="Close panel"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        {/* Loading State */}
        {isLoading && (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="mr-2 h-5 w-5 animate-spin text-blue-500" />
            <span className="text-sm text-zinc-500">Analyzing code...</span>
          </div>
        )}

        {/* Error State */}
        {error && !isLoading && (
          <div className="m-4 rounded-lg border border-red-200 bg-red-50 p-4 dark:border-red-900/50 dark:bg-red-900/20">
            <p className="text-sm text-red-700 dark:text-red-400">{error}</p>
            <Button
              variant="ghost"
              size="sm"
              onClick={refreshExplanation}
              className="mt-2"
            >
              Try Again
            </Button>
          </div>
        )}

        {/* Empty State */}
        {!code.trim() && !isLoading && (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <Info className="mb-2 h-8 w-8 text-zinc-300 dark:text-zinc-600" />
            <p className="text-sm text-zinc-500">
              No code to explain.
            </p>
            <p className="text-xs text-zinc-400">
              Write some code in the editor to see an explanation.
            </p>
          </div>
        )}

        {/* Explanation Content */}
        {explanation && !isLoading && (
          <div className="p-4">
            {/* Summary */}
            <div className="mb-4 rounded-lg bg-blue-50 p-4 dark:bg-blue-900/20">
              <h4 className="mb-1 text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                Summary
              </h4>
              <p className="text-sm text-zinc-700 dark:text-zinc-300">
                {explanation.summary}
              </p>
            </div>

            {/* Warnings */}
            {explanation.warnings && explanation.warnings.length > 0 && (
              <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-4 dark:border-amber-900/50 dark:bg-amber-900/20">
                <h4 className="mb-2 flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Potential Issues
                </h4>
                <ul className="space-y-1">
                  {explanation.warnings.map((warning, index) => (
                    <li
                      key={index}
                      className="text-sm text-amber-700 dark:text-amber-300"
                    >
                      {warning}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Steps Header */}
            <div className="mb-3 flex items-center justify-between">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Step-by-Step ({explanation.steps.length})
              </h4>
              <div className="flex items-center gap-2">
                <button
                  onClick={expandAll}
                  className="text-xs text-blue-600 hover:underline dark:text-blue-400"
                >
                  Expand All
                </button>
                <span className="text-zinc-300 dark:text-zinc-600">|</span>
                <button
                  onClick={collapseAll}
                  className="text-xs text-blue-600 hover:underline dark:text-blue-400"
                >
                  Collapse All
                </button>
              </div>
            </div>

            {/* Steps List */}
            <div className="space-y-2">
              {explanation.steps.map((step, index) => (
                <div
                  key={index}
                  className="rounded-lg border border-zinc-200 dark:border-zinc-700"
                >
                  {/* Step Header */}
                  <button
                    onClick={() => toggleStep(index)}
                    className="flex w-full items-center gap-3 px-3 py-2 text-left transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-800/50"
                  >
                    {expandedSteps.has(index) ? (
                      <ChevronDown className="h-4 w-4 flex-shrink-0 text-zinc-400" />
                    ) : (
                      <ChevronRight className="h-4 w-4 flex-shrink-0 text-zinc-400" />
                    )}
                    <span className="flex-shrink-0 rounded bg-zinc-100 px-1.5 py-0.5 text-xs font-mono text-zinc-500 dark:bg-zinc-800">
                      L{step.lineNumber}
                    </span>
                    <span className="flex-shrink-0 text-xs font-medium">
                      {getActionIcon(step.actionType)}
                    </span>
                    <span className="flex-1 truncate text-sm text-zinc-700 dark:text-zinc-300">
                      {step.description}
                    </span>
                  </button>

                  {/* Step Details */}
                  {expandedSteps.has(index) && (
                    <div className="border-t border-zinc-100 bg-zinc-50 px-3 py-2 dark:border-zinc-800 dark:bg-zinc-800/30">
                      <pre className="overflow-x-auto text-xs">
                        <code className="text-zinc-600 dark:text-zinc-400">
                          {step.code}
                        </code>
                      </pre>
                    </div>
                  )}
                </div>
              ))}

              {explanation.steps.length === 0 && (
                <div className="py-4 text-center text-sm text-zinc-500">
                  No significant code steps found.
                </div>
              )}
            </div>

            {/* Details */}
            {explanation.details && explanation.details.length > 0 && (
              <div className="mt-4 rounded-lg bg-zinc-50 p-4 dark:bg-zinc-800/30">
                <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  Additional Details
                </h4>
                <ul className="space-y-1">
                  {explanation.details.map((detail, index) => (
                    <li
                      key={index}
                      className="text-sm text-zinc-600 dark:text-zinc-400"
                    >
                      {detail}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="border-t border-zinc-200 px-4 py-2 dark:border-zinc-800">
        <p className="text-xs text-zinc-400">
          Explanations are generated using pattern analysis.
        </p>
      </div>
    </div>
  );
}

export { CodeExplainer };
