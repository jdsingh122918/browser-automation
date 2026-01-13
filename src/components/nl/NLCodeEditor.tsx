'use client';

import React, {
  useState,
  useCallback,
  useRef,
  useMemo,
} from 'react';
import { Wand2, BookOpen, Sparkles, ChevronDown, ChevronUp } from 'lucide-react';
import { CodeEditor, type Language } from '../CodeEditor';
import { NLInput, type NLInputRef } from './NLInput';
import { InsertCodeDialog } from './InsertCodeDialog';
import { CodeExplainer } from './CodeExplainer';
import { Button } from '../ui/Button';
import { useNLParser, type GenerateOptions } from '@/hooks/useNLParser';

export interface NLCodeEditorProps {
  /** Current code value */
  value: string;
  /** Callback when code changes */
  onChange: (value: string) => void;
  /** Optional session ID for context */
  sessionId?: string;
  /** Editor language */
  language?: Language;
  /** Editor height */
  height?: string;
  /** Whether the editor is read-only */
  readOnly?: boolean;
  /** Whether to show the toolbar */
  showToolbar?: boolean;
  /** Callback when run button is clicked */
  onRun?: () => void;
  /** Additional CSS classes */
  className?: string;
  /** Placeholder text for NL input */
  nlPlaceholder?: string;
  /** Whether to show NL input expanded by default */
  defaultExpanded?: boolean;
}

/**
 * Enhanced code editor with natural language capabilities.
 * Features NL input for code generation, code explanation panel,
 * and insert/replace options for generated code.
 */
function NLCodeEditor({
  value,
  onChange,
  sessionId,
  language = 'javascript',
  height = '400px',
  readOnly = false,
  showToolbar = true,
  onRun,
  className = '',
  nlPlaceholder = 'Describe what you want the code to do...',
  defaultExpanded = true,
}: NLCodeEditorProps) {
  const [nlInput, setNLInput] = useState('');
  const [isNLExpanded, setIsNLExpanded] = useState(defaultExpanded);
  const [generatedCode, setGeneratedCode] = useState<string | null>(null);
  const [generatedExplanation, setGeneratedExplanation] = useState<string | null>(null);
  const [showInsertDialog, setShowInsertDialog] = useState(false);
  const [showExplainer, setShowExplainer] = useState(false);

  const nlInputRef = useRef<NLInputRef>(null);
  const editorContainerRef = useRef<HTMLDivElement>(null);

  // Use the NL parser hook
  const { generate, isGenerating, error } = useNLParser();

  // Generate code from natural language
  const handleGenerate = useCallback(
    async (input: string) => {
      if (!input.trim()) return;

      const options: GenerateOptions = {
        sessionId,
        detailLevel: 'documented',
      };

      try {
        const result = await generate(input, options);
        setGeneratedCode(result.code);
        setGeneratedExplanation(result.explanation || null);
        setShowInsertDialog(true);
      } catch (err) {
        // Error is handled by the hook and displayed via error state
        console.error('Failed to generate code:', err);
      }
    },
    [generate, sessionId]
  );

  // Handle NL input submission
  const handleNLSubmit = useCallback(
    (input: string) => {
      handleGenerate(input);
    },
    [handleGenerate]
  );

  // Insert code at cursor position
  const handleInsertAtCursor = useCallback(
    (code: string) => {
      // For simplicity, we append to the end with a newline
      // A more sophisticated implementation would track cursor position
      const newValue = value ? `${value}\n\n${code}` : code;
      onChange(newValue);
      setShowInsertDialog(false);
      setGeneratedCode(null);
      setGeneratedExplanation(null);
      setNLInput('');
    },
    [value, onChange]
  );

  // Replace all code
  const handleReplaceAll = useCallback(
    (code: string) => {
      onChange(code);
      setShowInsertDialog(false);
      setGeneratedCode(null);
      setGeneratedExplanation(null);
      setNLInput('');
    },
    [onChange]
  );

  // Cancel insert dialog
  const handleCancelInsert = useCallback(() => {
    setShowInsertDialog(false);
    setGeneratedCode(null);
    setGeneratedExplanation(null);
    nlInputRef.current?.focus();
  }, []);

  // Toggle explainer panel
  const handleToggleExplainer = useCallback(() => {
    setShowExplainer((prev) => !prev);
  }, []);

  // Close explainer panel
  const handleCloseExplainer = useCallback(() => {
    setShowExplainer(false);
  }, []);

  // Toggle NL section
  const handleToggleNL = useCallback(() => {
    setIsNLExpanded((prev) => !prev);
    if (!isNLExpanded) {
      // Focus input when expanding
      setTimeout(() => nlInputRef.current?.focus(), 100);
    }
  }, [isNLExpanded]);

  // Calculate editor height accounting for NL section
  const adjustedHeight = useMemo(() => {
    if (typeof height === 'number') {
      return `${height}px`;
    }
    return height;
  }, [height]);

  return (
    <div className={`flex flex-col ${className}`} ref={editorContainerRef}>
      {/* NL Input Section */}
      {!readOnly && (
        <div className="rounded-t-lg border border-b-0 border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900/50">
          {/* NL Header */}
          <button
            onClick={handleToggleNL}
            className="flex w-full items-center justify-between px-4 py-2 text-left transition-colors hover:bg-zinc-100 dark:hover:bg-zinc-800/50"
          >
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-blue-500" />
              <span className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                Generate with AI
              </span>
            </div>
            {isNLExpanded ? (
              <ChevronUp className="h-4 w-4 text-zinc-400" />
            ) : (
              <ChevronDown className="h-4 w-4 text-zinc-400" />
            )}
          </button>

          {/* NL Input Area */}
          {isNLExpanded && (
            <div className="border-t border-zinc-200 px-4 py-3 dark:border-zinc-800">
              <div className="flex items-start gap-3">
                <div className="flex-1">
                  <NLInput
                    ref={nlInputRef}
                    value={nlInput}
                    onChange={setNLInput}
                    onSubmit={handleNLSubmit}
                    placeholder={nlPlaceholder}
                    disabled={isGenerating}
                    isLoading={isGenerating}
                    showVoiceButton={false}
                  />
                  {error && (
                    <p className="mt-2 text-xs text-red-500 dark:text-red-400">
                      {error}
                    </p>
                  )}
                </div>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => handleGenerate(nlInput)}
                  disabled={!nlInput.trim() || isGenerating}
                  isLoading={isGenerating}
                  leftIcon={!isGenerating ? <Wand2 className="h-4 w-4" /> : undefined}
                >
                  Generate
                </Button>
              </div>

              {/* Quick suggestions */}
              <div className="mt-3 flex flex-wrap gap-2">
                <span className="text-xs text-zinc-400 dark:text-zinc-500">
                  Try:
                </span>
                {[
                  'Go to google.com',
                  'Click the login button',
                  'Fill the search box with "test"',
                  'Take a screenshot',
                ].map((suggestion) => (
                  <button
                    key={suggestion}
                    onClick={() => {
                      setNLInput(suggestion);
                      nlInputRef.current?.focus();
                    }}
                    className="rounded-full bg-zinc-100 px-2.5 py-1 text-xs text-zinc-600 transition-colors hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-700"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Main Editor Area */}
      <div className="flex flex-1">
        {/* Code Editor */}
        <div className={`flex-1 ${!readOnly ? 'rounded-t-none' : ''}`}>
          <CodeEditor
            value={value}
            onChange={onChange}
            language={language}
            height={adjustedHeight}
            readOnly={readOnly}
            showToolbar={showToolbar}
            onRun={onRun}
            className={!readOnly ? '[&>div:first-child]:rounded-t-none' : ''}
          />
        </div>

        {/* Explainer Panel */}
        {showExplainer && (
          <div className="w-96 border-l border-zinc-200 dark:border-zinc-800">
            <CodeExplainer
              code={value}
              isOpen={showExplainer}
              onClose={handleCloseExplainer}
            />
          </div>
        )}
      </div>

      {/* Bottom Toolbar */}
      {!readOnly && value && (
        <div className="flex items-center justify-between rounded-b-lg border border-t-0 border-zinc-200 bg-zinc-50 px-4 py-2 dark:border-zinc-800 dark:bg-zinc-900/50">
          <div className="flex items-center gap-2">
            <span className="text-xs text-zinc-400">
              {value.split('\n').length} lines
            </span>
            {sessionId && (
              <span className="text-xs text-zinc-400">
                Session: {sessionId.slice(0, 8)}...
              </span>
            )}
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleToggleExplainer}
            leftIcon={<BookOpen className="h-4 w-4" />}
            className={showExplainer ? 'bg-blue-50 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400' : ''}
          >
            {showExplainer ? 'Hide Explanation' : 'Explain Code'}
          </Button>
        </div>
      )}

      {/* Insert Code Dialog */}
      <InsertCodeDialog
        generatedCode={generatedCode || ''}
        currentCode={value}
        onInsertAtCursor={handleInsertAtCursor}
        onReplaceAll={handleReplaceAll}
        onCancel={handleCancelInsert}
        isOpen={showInsertDialog}
        explanation={generatedExplanation || undefined}
      />
    </div>
  );
}

export { NLCodeEditor };
