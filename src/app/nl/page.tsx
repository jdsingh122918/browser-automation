'use client';

import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
  Play,
  Wand2,
  Settings,
  AlertCircle,
  CheckCircle2,
  Mic,
  Copy,
  RotateCcw,
  X,
  ChevronDown,
  Loader2,
  Square,
  Monitor,
  MonitorOff,
  Camera,
  RefreshCw,
  Globe,
  Terminal,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { CodeEditor } from '@/components/CodeEditor';
import { ExecutionLogs, LogEntry } from '@/components/ExecutionLogs';
import { NLTextarea } from '@/components/nl/NLTextarea';
import { CommandHistory, NLCommand } from '@/components/nl/CommandHistory';
import { VoiceInput } from '@/components/nl/VoiceInput';
import { useNLParser, GenerateResult } from '@/hooks/useNLParser';
import { useAgentBrowser } from '@/hooks/useAgentBrowser';
import {
  playwrightToAgentCommands,
  formatCommandsForDisplay,
  validateCommands,
  AgentCommand,
} from '@/lib/nl/code-to-commands';

type DetailLevel = 'minimal' | 'documented' | 'verbose';

/**
 * NL Automation Page
 *
 * A full-page natural language automation interface with:
 * - Large multi-line input area for instructions
 * - Voice input support
 * - Live code preview
 * - Real browser execution via agent-browser
 * - Live screenshot preview
 * - Session management
 * - Command history sidebar
 * - Execution logs
 */
export default function NLAutomationPage() {
  // Input state
  const [inputValue, setInputValue] = useState('');
  const [generatedCode, setGeneratedCode] = useState('');
  const [explanation, setExplanation] = useState<string | null>(null);
  const [generateResult, setGenerateResult] = useState<GenerateResult | null>(null);
  const [parsedCommands, setParsedCommands] = useState<AgentCommand[]>([]);

  // Settings state
  const [detailLevel, setDetailLevel] = useState<DetailLevel>('documented');
  const [executeImmediately, setExecuteImmediately] = useState(false);
  const [showSettings, setShowSettings] = useState(true);
  const [headed, setHeaded] = useState(true);

  // Execution state (from NL parser)
  const [executionLogs, setExecutionLogs] = useState<LogEntry[]>([]);
  const [executionError, setExecutionError] = useState<string | null>(null);

  // UI state
  const [showVoiceModal, setShowVoiceModal] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showCommands, setShowCommands] = useState(false);

  // Refs
  const logsEndRef = useRef<HTMLDivElement>(null);
  const screenshotRefreshInterval = useRef<NodeJS.Timeout | null>(null);

  // NL Parser hook
  const { generate, isGenerating, error: generateError } = useNLParser();

  // Agent Browser hook
  const {
    session,
    isConnected,
    isExecuting,
    currentCommand,
    totalCommands,
    results,
    error: browserError,
    screenshot,
    snapshot,
    createSession,
    executeCode,
    executeCommands,
    getSnapshot,
    takeScreenshot,
    closeSession,
    stopExecution,
    clearResults,
  } = useAgentBrowser({
    headed,
    onCommandStart: (command, index) => {
      addLog('info', `[${index + 1}/${totalCommands}] Executing: ${command.description || command.command}`);
    },
    onCommandComplete: (result, index) => {
      if (result.success) {
        addLog('success', `[${index + 1}/${totalCommands}] Completed in ${result.executionTime}ms`);
      } else {
        addLog('error', `[${index + 1}/${totalCommands}] Failed: ${result.error}`);
      }
    },
    onError: (error) => {
      setExecutionError(error);
    },
    onScreenshot: () => {
      // Screenshot updated automatically via state
    },
    commandDelay: 500,
    autoSnapshot: true,
  });

  // Auto-scroll logs
  useEffect(() => {
    if (logsEndRef.current) {
      logsEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [executionLogs]);

  // Parse commands when code changes
  useEffect(() => {
    if (generatedCode) {
      const commands = playwrightToAgentCommands(generatedCode);
      setParsedCommands(commands);
    } else {
      setParsedCommands([]);
    }
  }, [generatedCode]);

  // Cleanup screenshot refresh on unmount
  useEffect(() => {
    return () => {
      if (screenshotRefreshInterval.current) {
        clearInterval(screenshotRefreshInterval.current);
      }
    };
  }, []);

  /**
   * Add a log entry
   */
  const addLog = useCallback((level: LogEntry['level'], message: string) => {
    setExecutionLogs((prev) => [
      ...prev,
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        timestamp: new Date(),
        level,
        message,
      },
    ]);
  }, []);

  /**
   * Handle code generation
   */
  const handleGenerate = useCallback(async () => {
    if (!inputValue.trim()) return;

    setExecutionError(null);
    setGeneratedCode('');
    setExplanation(null);

    try {
      addLog('info', `Generating code from: "${inputValue.slice(0, 50)}${inputValue.length > 50 ? '...' : ''}"`);

      const result = await generate(inputValue, {
        detailLevel,
      });

      setGeneratedCode(result.code);
      setExplanation(result.explanation || null);
      setGenerateResult(result);

      addLog('success', `Code generated successfully (${result.usedLLM ? 'AI' : 'rule-based'})`);

      // Save to history
      try {
        await fetch('/api/nl/history', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            input: inputValue,
            generatedCode: result.code,
          }),
        });
      } catch (err) {
        console.error('Failed to save to history:', err);
      }

      // Auto-execute if enabled
      if (executeImmediately && result.code) {
        handleExecute(result.code);
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to generate code';
      setExecutionError(errorMessage);
      addLog('error', errorMessage);
    }
  }, [inputValue, detailLevel, executeImmediately, generate, addLog]);

  /**
   * Handle code execution via agent-browser
   */
  const handleExecute = useCallback(async (code?: string) => {
    const codeToExecute = code || generatedCode;
    if (!codeToExecute) {
      setExecutionError('No code to execute');
      addLog('error', 'No code to execute');
      return;
    }

    // Validate commands first
    const commands = playwrightToAgentCommands(codeToExecute);
    const validationErrors = validateCommands(commands);

    if (validationErrors.length > 0) {
      addLog('warn', `Validation warnings: ${validationErrors.join('; ')}`);
    }

    if (commands.length === 0) {
      setExecutionError('No executable commands found');
      addLog('error', 'No executable commands found in the generated code');
      return;
    }

    setExecutionError(null);
    addLog('info', `Starting execution of ${commands.length} commands...`);

    try {
      // Create session if needed
      if (!isConnected) {
        addLog('info', `Creating browser session (headed: ${headed})...`);
        await createSession(headed);
        addLog('success', 'Browser session created');
      }

      // Execute commands
      const results = await executeCommands(commands);

      // Summarize results
      const successCount = results.filter(r => r.success).length;
      const failCount = results.filter(r => !r.success).length;

      if (failCount === 0) {
        addLog('success', `Execution completed: ${successCount}/${commands.length} commands succeeded`);
      } else {
        addLog('warn', `Execution completed: ${successCount} succeeded, ${failCount} failed`);
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Execution failed';
      setExecutionError(errorMessage);
      addLog('error', errorMessage);
    }
  }, [generatedCode, isConnected, headed, createSession, executeCommands, addLog]);

  /**
   * Handle command selection from history
   */
  const handleSelectCommand = useCallback((command: NLCommand) => {
    setInputValue(command.input);
    if (command.generatedCode) {
      setGeneratedCode(command.generatedCode);
    }
  }, []);

  /**
   * Handle voice transcript
   */
  const handleVoiceTranscript = useCallback((text: string) => {
    setInputValue((prev) => (prev ? `${prev}\n${text}` : text));
    setShowVoiceModal(false);
  }, []);

  /**
   * Copy generated code
   */
  const handleCopy = useCallback(async () => {
    if (!generatedCode) return;
    await navigator.clipboard.writeText(generatedCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, [generatedCode]);

  /**
   * Clear everything
   */
  const handleClear = useCallback(() => {
    setInputValue('');
    setGeneratedCode('');
    setExplanation(null);
    setGenerateResult(null);
    setExecutionError(null);
    setExecutionLogs([]);
    setParsedCommands([]);
    clearResults();
  }, [clearResults]);

  /**
   * Refresh screenshot
   */
  const handleRefreshScreenshot = useCallback(async () => {
    if (!isConnected) return;
    try {
      await takeScreenshot();
      addLog('info', 'Screenshot refreshed');
    } catch (err) {
      addLog('warn', 'Failed to refresh screenshot');
    }
  }, [isConnected, takeScreenshot, addLog]);

  /**
   * Refresh snapshot
   */
  const handleRefreshSnapshot = useCallback(async () => {
    if (!isConnected) return;
    try {
      await getSnapshot();
      addLog('info', 'Snapshot refreshed');
    } catch (err) {
      addLog('warn', 'Failed to refresh snapshot');
    }
  }, [isConnected, getSnapshot, addLog]);

  /**
   * Handle session creation/closure
   */
  const handleToggleSession = useCallback(async () => {
    if (isConnected) {
      addLog('info', 'Closing browser session...');
      await closeSession();
      addLog('success', 'Browser session closed');
    } else {
      addLog('info', `Creating browser session (headed: ${headed})...`);
      try {
        await createSession(headed);
        addLog('success', 'Browser session created');
      } catch (err) {
        addLog('error', `Failed to create session: ${err instanceof Error ? err.message : 'Unknown error'}`);
      }
    }
  }, [isConnected, headed, closeSession, createSession, addLog]);

  // Progress percentage for execution
  const executionProgress = totalCommands > 0 ? (currentCommand / totalCommands) * 100 : 0;

  return (
    <div className="grid min-h-[calc(100vh-12rem)] gap-6 lg:grid-cols-[1fr_380px]">
      {/* Main content */}
      <div className="flex flex-col gap-6">
        {/* Input section */}
        <div className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-700 dark:bg-zinc-900">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-lg font-semibold text-zinc-900 dark:text-zinc-100">
              <Wand2 className="h-5 w-5 text-blue-600 dark:text-blue-400" />
              Natural Language Input
            </h2>
            <div className="flex items-center gap-2">
              {/* Voice input button */}
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowVoiceModal(true)}
                className="text-zinc-500 hover:text-zinc-700 dark:text-zinc-400 dark:hover:text-zinc-300"
              >
                <Mic className="mr-1 h-4 w-4" />
                Voice
              </Button>
              {/* Clear button */}
              <Button
                variant="ghost"
                size="sm"
                onClick={handleClear}
                disabled={!inputValue && !generatedCode}
              >
                <RotateCcw className="mr-1 h-4 w-4" />
                Clear
              </Button>
            </div>
          </div>

          {/* Multi-line input */}
          <NLTextarea
            value={inputValue}
            onChange={setInputValue}
            onSubmit={handleGenerate}
            placeholder={`Describe your automation steps in plain English...

Example:
1. Go to google.com
2. Search for "playwright testing"
3. Click the first result
4. Take a screenshot`}
            disabled={isGenerating || isExecuting}
            showVoiceButton={false}
            isLoading={isGenerating}
            minRows={5}
            maxRows={12}
          />

          {/* Action buttons */}
          <div className="mt-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Button
                variant="secondary"
                onClick={handleGenerate}
                disabled={!inputValue.trim() || isGenerating || isExecuting}
                isLoading={isGenerating}
                leftIcon={<Wand2 className="h-4 w-4" />}
              >
                Generate Code
              </Button>
              <Button
                variant="primary"
                onClick={() => handleExecute()}
                disabled={!generatedCode || isExecuting}
                isLoading={isExecuting}
                leftIcon={isExecuting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
              >
                {isExecuting ? `Executing ${currentCommand}/${totalCommands}` : 'Execute'}
              </Button>
              {isExecuting && (
                <Button
                  variant="ghost"
                  onClick={stopExecution}
                  className="text-red-500 hover:text-red-600"
                  leftIcon={<Square className="h-4 w-4" />}
                >
                  Stop
                </Button>
              )}
            </div>

            {/* Generation info */}
            {generateResult && (
              <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                <span
                  className={`rounded px-1.5 py-0.5 ${
                    generateResult.usedLLM
                      ? 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400'
                      : 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400'
                  }`}
                >
                  {generateResult.usedLLM ? 'AI Generated' : 'Rule-based'}
                </span>
                <span>Confidence: {Math.round(generateResult.confidence * 100)}%</span>
              </div>
            )}
          </div>

          {/* Execution progress bar */}
          {isExecuting && (
            <div className="mt-4">
              <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
                <span>Executing commands...</span>
                <span>{Math.round(executionProgress)}%</span>
              </div>
              <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-700">
                <div
                  className="h-full bg-blue-500 transition-all duration-300"
                  style={{ width: `${executionProgress}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Generated code preview */}
        {generatedCode && (
          <div className="rounded-lg border border-zinc-200 bg-white dark:border-zinc-700 dark:bg-zinc-900">
            <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-3 dark:border-zinc-700">
              <div>
                <h3 className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                  Generated Code
                </h3>
                {explanation && (
                  <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                    {explanation}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowCommands(!showCommands)}
                  className="h-8"
                >
                  <Terminal className="mr-1 h-4 w-4" />
                  {showCommands ? 'Hide' : 'Show'} Commands ({parsedCommands.length})
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleCopy}
                  className="h-8"
                >
                  {copied ? (
                    <CheckCircle2 className="mr-1 h-4 w-4 text-green-500" />
                  ) : (
                    <Copy className="mr-1 h-4 w-4" />
                  )}
                  {copied ? 'Copied!' : 'Copy'}
                </Button>
              </div>
            </div>

            {/* Commands preview */}
            {showCommands && parsedCommands.length > 0 && (
              <div className="border-b border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-700 dark:bg-zinc-800/50">
                <h4 className="mb-2 text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  Agent-Browser Commands:
                </h4>
                <pre className="whitespace-pre-wrap font-mono text-xs text-zinc-700 dark:text-zinc-300">
                  {formatCommandsForDisplay(parsedCommands)}
                </pre>
              </div>
            )}

            <CodeEditor
              value={generatedCode}
              onChange={setGeneratedCode}
              language="javascript"
              height="200px"
              showToolbar={false}
              showMinimap={false}
            />
          </div>
        )}

        {/* Error display */}
        {(executionError || generateError || browserError) && (
          <div className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4 dark:border-red-900/50 dark:bg-red-900/20">
            <AlertCircle className="mt-0.5 h-5 w-5 flex-shrink-0 text-red-500" />
            <div>
              <h4 className="font-medium text-red-900 dark:text-red-100">Error</h4>
              <p className="mt-1 text-sm text-red-700 dark:text-red-300">
                {executionError || generateError || browserError}
              </p>
            </div>
            <button
              onClick={() => {
                setExecutionError(null);
              }}
              className="ml-auto rounded p-1 text-red-400 hover:bg-red-100 hover:text-red-600 dark:hover:bg-red-900/30"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Execution logs */}
        {executionLogs.length > 0 && (
          <div>
            <h3 className="mb-2 text-sm font-medium text-zinc-900 dark:text-zinc-100">
              Execution Logs
            </h3>
            <ExecutionLogs
              logs={executionLogs}
              onClear={() => setExecutionLogs([])}
              maxHeight="300px"
              showTimestamps
              showLevelFilter
              showSearch
              autoScroll
            />
            <div ref={logsEndRef} />
          </div>
        )}
      </div>

      {/* Sidebar */}
      <div className="flex flex-col gap-4">
        {/* Browser Session Status */}
        <div className="rounded-lg border border-zinc-200 bg-white dark:border-zinc-700 dark:bg-zinc-900">
          <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-3 dark:border-zinc-700">
            <div className="flex items-center gap-2">
              <div
                className={`h-2.5 w-2.5 rounded-full ${
                  isConnected ? 'bg-green-500' : 'bg-zinc-400'
                }`}
              />
              <span className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                Browser Session
              </span>
            </div>
            <Button
              variant={isConnected ? 'ghost' : 'secondary'}
              size="sm"
              onClick={handleToggleSession}
              disabled={isExecuting}
            >
              {isConnected ? (
                <>
                  <MonitorOff className="mr-1 h-4 w-4" />
                  Close
                </>
              ) : (
                <>
                  <Monitor className="mr-1 h-4 w-4" />
                  Start
                </>
              )}
            </Button>
          </div>

          {isConnected && snapshot && (
            <div className="border-b border-zinc-200 px-4 py-2 dark:border-zinc-700">
              <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                <Globe className="h-3 w-3" />
                <span className="truncate">{snapshot.url || 'about:blank'}</span>
              </div>
              {snapshot.title && (
                <div className="mt-1 truncate text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  {snapshot.title}
                </div>
              )}
            </div>
          )}

          {/* Screenshot preview */}
          <div className="p-4">
            {screenshot ? (
              <div className="relative">
                <img
                  src={`data:image/png;base64,${screenshot}`}
                  alt="Browser screenshot"
                  className="w-full rounded-lg border border-zinc-200 dark:border-zinc-700"
                />
                <div className="mt-2 flex items-center justify-between">
                  <span className="text-xs text-zinc-500 dark:text-zinc-400">
                    Live preview
                  </span>
                  <div className="flex gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={handleRefreshScreenshot}
                      disabled={!isConnected || isExecuting}
                      className="h-7 w-7 p-0"
                      title="Refresh screenshot"
                    >
                      <Camera className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={handleRefreshSnapshot}
                      disabled={!isConnected || isExecuting}
                      className="h-7 w-7 p-0"
                      title="Refresh snapshot"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex h-48 flex-col items-center justify-center rounded-lg border-2 border-dashed border-zinc-200 dark:border-zinc-700">
                <Monitor className="mb-2 h-8 w-8 text-zinc-400" />
                <p className="text-sm text-zinc-500 dark:text-zinc-400">
                  {isConnected ? 'No screenshot yet' : 'Start session to see preview'}
                </p>
                {!isConnected && (
                  <Button
                    variant="secondary"
                    size="sm"
                    className="mt-2"
                    onClick={() => createSession(headed)}
                  >
                    Start Browser
                  </Button>
                )}
              </div>
            )}
          </div>

          {/* Element refs from snapshot */}
          {isConnected && snapshot && snapshot.elements && snapshot.elements.length > 0 && (
            <div className="border-t border-zinc-200 px-4 py-3 dark:border-zinc-700">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  Interactive Elements ({snapshot.elements.length})
                </span>
              </div>
              <div className="max-h-32 overflow-auto">
                <div className="space-y-1">
                  {snapshot.elements.slice(0, 10).map((el, i) => (
                    <div
                      key={i}
                      className="flex items-center gap-2 text-xs"
                    >
                      <code className="rounded bg-blue-100 px-1 py-0.5 font-mono text-blue-700 dark:bg-blue-900/30 dark:text-blue-400">
                        {el.ref}
                      </code>
                      <span className="text-zinc-600 dark:text-zinc-400">
                        {el.tag}
                      </span>
                      {el.text && (
                        <span className="truncate text-zinc-500 dark:text-zinc-500">
                          "{el.text.slice(0, 20)}{el.text.length > 20 ? '...' : ''}"
                        </span>
                      )}
                    </div>
                  ))}
                  {snapshot.elements.length > 10 && (
                    <div className="text-xs text-zinc-400">
                      +{snapshot.elements.length - 10} more elements
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Settings panel */}
        <div className="rounded-lg border border-zinc-200 bg-white dark:border-zinc-700 dark:bg-zinc-900">
          <button
            onClick={() => setShowSettings(!showSettings)}
            className="flex w-full items-center justify-between px-4 py-3 text-left"
          >
            <div className="flex items-center gap-2">
              <Settings className="h-4 w-4 text-zinc-500" />
              <span className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                Settings
              </span>
            </div>
            <ChevronDown
              className={`h-4 w-4 text-zinc-400 transition-transform ${
                showSettings ? 'rotate-180' : ''
              }`}
            />
          </button>

          {showSettings && (
            <div className="border-t border-zinc-200 px-4 py-4 dark:border-zinc-700">
              {/* Browser mode toggle */}
              <div className="mb-4">
                <div className="flex items-center justify-between">
                  <div>
                    <label className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                      Show Browser
                    </label>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      Run in headed mode (visible window)
                    </p>
                  </div>
                  <button
                    onClick={() => setHeaded(!headed)}
                    disabled={isConnected}
                    className={`relative h-6 w-11 rounded-full transition-colors ${
                      headed
                        ? 'bg-blue-600'
                        : 'bg-zinc-200 dark:bg-zinc-700'
                    } ${isConnected ? 'cursor-not-allowed opacity-50' : ''}`}
                  >
                    <span
                      className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                        headed ? 'translate-x-5' : ''
                      }`}
                    />
                  </button>
                </div>
                {isConnected && (
                  <p className="mt-1 text-xs text-amber-600 dark:text-amber-400">
                    Close session to change browser mode
                  </p>
                )}
              </div>

              {/* Detail level */}
              <div className="mb-4">
                <label className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Code Detail Level
                </label>
                <select
                  value={detailLevel}
                  onChange={(e) => setDetailLevel(e.target.value as DetailLevel)}
                  className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
                >
                  <option value="minimal">Minimal - Clean code only</option>
                  <option value="documented">Documented - With comments</option>
                  <option value="verbose">Verbose - Detailed logging</option>
                </select>
              </div>

              {/* Execute immediately toggle */}
              <div className="flex items-center justify-between">
                <div>
                  <label className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                    Execute Immediately
                  </label>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Run code right after generation
                  </p>
                </div>
                <button
                  onClick={() => setExecuteImmediately(!executeImmediately)}
                  className={`relative h-6 w-11 rounded-full transition-colors ${
                    executeImmediately
                      ? 'bg-blue-600'
                      : 'bg-zinc-200 dark:bg-zinc-700'
                  }`}
                >
                  <span
                    className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                      executeImmediately ? 'translate-x-5' : ''
                    }`}
                  />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Command history */}
        <CommandHistory
          onSelectCommand={handleSelectCommand}
          maxHeight="300px"
        />
      </div>

      {/* Voice input modal */}
      {showVoiceModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-sm"
            onClick={() => setShowVoiceModal(false)}
          />
          <div className="relative z-50 w-full max-w-md rounded-xl border border-zinc-200 bg-white p-6 shadow-xl dark:border-zinc-700 dark:bg-zinc-900">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                Voice Input
              </h3>
              <button
                onClick={() => setShowVoiceModal(false)}
                className="rounded p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600 dark:hover:bg-zinc-800 dark:hover:text-zinc-300"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <VoiceInput
              onTranscript={handleVoiceTranscript}
              mode="toggle"
              placeholder="Click to start speaking..."
            />
            <p className="mt-4 text-center text-xs text-zinc-500 dark:text-zinc-400">
              Speak your automation instructions clearly
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
