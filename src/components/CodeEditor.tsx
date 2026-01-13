'use client';

import React, { useRef, useCallback } from 'react';
import Editor, { OnMount, OnChange, Monaco } from '@monaco-editor/react';
import { Copy, Download, Maximize2, Minimize2, RotateCcw } from 'lucide-react';
import { Button } from './ui/Button';

type Language = 'javascript' | 'typescript' | 'json' | 'python' | 'html' | 'css';

interface CodeEditorProps {
  value: string;
  onChange?: (value: string) => void;
  language?: Language;
  height?: string | number;
  readOnly?: boolean;
  showLineNumbers?: boolean;
  showMinimap?: boolean;
  showToolbar?: boolean;
  placeholder?: string;
  onRun?: () => void;
  className?: string;
}

function CodeEditor({
  value,
  onChange,
  language = 'javascript',
  height = '400px',
  readOnly = false,
  showLineNumbers = true,
  showMinimap = false,
  showToolbar = true,
  placeholder = '// Start typing your code here...',
  onRun,
  className = '',
}: CodeEditorProps) {
  const editorRef = useRef<Parameters<OnMount>[0] | null>(null);
  const [isFullscreen, setIsFullscreen] = React.useState(false);
  const [copied, setCopied] = React.useState(false);

  const handleEditorDidMount: OnMount = (editor) => {
    editorRef.current = editor;

    // Set placeholder behavior
    if (!value && placeholder) {
      editor.setValue(placeholder);
      editor.setSelection({
        startLineNumber: 1,
        startColumn: 1,
        endLineNumber: 1,
        endColumn: 1,
      });
    }
  };

  const handleEditorChange: OnChange = (newValue) => {
    onChange?.(newValue || '');
  };

  const handleBeforeMount = (monaco: Monaco) => {
    // Define custom dark theme
    monaco.editor.defineTheme('browserbot-dark', {
      base: 'vs-dark',
      inherit: true,
      rules: [
        { token: 'comment', foreground: '6A9955' },
        { token: 'keyword', foreground: '569CD6' },
        { token: 'string', foreground: 'CE9178' },
        { token: 'number', foreground: 'B5CEA8' },
        { token: 'type', foreground: '4EC9B0' },
      ],
      colors: {
        'editor.background': '#18181B',
        'editor.foreground': '#D4D4D4',
        'editor.lineHighlightBackground': '#27272A',
        'editor.selectionBackground': '#3F3F46',
        'editorLineNumber.foreground': '#52525B',
        'editorLineNumber.activeForeground': '#A1A1AA',
        'editorIndentGuide.background': '#27272A',
        'editorIndentGuide.activeBackground': '#3F3F46',
      },
    });
  };

  const handleCopy = useCallback(async () => {
    await navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, [value]);

  const handleDownload = useCallback(() => {
    const extensions: Record<Language, string> = {
      javascript: 'js',
      typescript: 'ts',
      json: 'json',
      python: 'py',
      html: 'html',
      css: 'css',
    };
    const blob = new Blob([value], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `script.${extensions[language]}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, [value, language]);

  const handleReset = useCallback(() => {
    if (editorRef.current) {
      editorRef.current.setValue(placeholder);
      onChange?.('');
    }
  }, [onChange, placeholder]);

  const toggleFullscreen = useCallback(() => {
    setIsFullscreen((prev) => !prev);
  }, []);

  const containerClass = isFullscreen
    ? 'fixed inset-0 z-50 bg-zinc-950'
    : `rounded-lg border border-zinc-200 dark:border-zinc-800 overflow-hidden ${className}`;

  return (
    <div className={containerClass}>
      {showToolbar && (
        <div className="flex items-center justify-between border-b border-zinc-200 bg-zinc-100 px-3 py-2 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium uppercase text-zinc-500 dark:text-zinc-400">
              {language}
            </span>
            {readOnly && (
              <span className="rounded bg-zinc-200 px-1.5 py-0.5 text-xs font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
                Read Only
              </span>
            )}
          </div>
          <div className="flex items-center gap-1">
            {onRun && (
              <Button
                variant="primary"
                size="sm"
                onClick={onRun}
                className="mr-2"
              >
                Run
              </Button>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={handleCopy}
              className="h-8 w-8 p-0"
              title="Copy code"
            >
              <Copy className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleDownload}
              className="h-8 w-8 p-0"
              title="Download code"
            >
              <Download className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleReset}
              className="h-8 w-8 p-0"
              title="Reset code"
            >
              <RotateCcw className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={toggleFullscreen}
              className="h-8 w-8 p-0"
              title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
            >
              {isFullscreen ? (
                <Minimize2 className="h-4 w-4" />
              ) : (
                <Maximize2 className="h-4 w-4" />
              )}
            </Button>
          </div>
        </div>
      )}

      {copied && (
        <div className="absolute right-4 top-14 z-10 rounded bg-zinc-900 px-2 py-1 text-xs text-white">
          Copied!
        </div>
      )}

      <Editor
        height={isFullscreen ? 'calc(100vh - 48px)' : height}
        language={language}
        value={value}
        onChange={handleEditorChange}
        onMount={handleEditorDidMount}
        beforeMount={handleBeforeMount}
        theme="browserbot-dark"
        options={{
          readOnly,
          minimap: { enabled: showMinimap },
          lineNumbers: showLineNumbers ? 'on' : 'off',
          fontSize: 14,
          fontFamily: 'var(--font-geist-mono), monospace',
          tabSize: 2,
          scrollBeyondLastLine: false,
          automaticLayout: true,
          wordWrap: 'on',
          padding: { top: 12, bottom: 12 },
          renderLineHighlight: 'line',
          cursorBlinking: 'smooth',
          cursorSmoothCaretAnimation: 'on',
          smoothScrolling: true,
          bracketPairColorization: { enabled: true },
          guides: {
            indentation: true,
            bracketPairs: true,
          },
        }}
      />
    </div>
  );
}

export { CodeEditor };
export type { CodeEditorProps, Language };
