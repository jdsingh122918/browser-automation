'use client';

import React, { useState, useCallback } from 'react';
import {
  Circle,
  Square,
  Pause,
  Play,
  Trash2,
  Download,
  Copy,
  MousePointer,
  Type,
  Navigation,
  Eye,
  Clock,
  MoreVertical,
  GripVertical,
  Mic,
  MicOff,
  Plus,
  Loader2,
  MessageSquare,
} from 'lucide-react';
import { Button } from './ui/Button';
import { Card, CardHeader, CardBody } from './ui/Card';
import { NLInput } from './nl/NLInput';
import { VoiceInput } from './nl/VoiceInput';
import { useNLParser } from '@/hooks/useNLParser';

type RecordingStatus = 'idle' | 'recording' | 'paused';
type ActionType = 'click' | 'type' | 'navigate' | 'wait' | 'assert' | 'hover' | 'scroll';

interface RecordedAction {
  id: string;
  type: ActionType;
  selector?: string;
  value?: string;
  url?: string;
  timestamp: Date;
  description: string;
}

interface RecorderControlsProps {
  status: RecordingStatus;
  actions: RecordedAction[];
  onStart: () => void;
  onStop: () => void;
  onPause: () => void;
  onResume: () => void;
  onClear: () => void;
  onDeleteAction?: (actionId: string) => void;
  onReorderActions?: (actions: RecordedAction[]) => void;
  onExport?: (format: 'javascript' | 'typescript' | 'json') => void;
  /** Callback when NL step is added (optional - enables NL features) */
  onAddNLStep?: (step: { nlInput: string; code: string }) => void;
  /** Whether voice input is enabled (default: true when onAddNLStep provided) */
  voiceEnabled?: boolean;
  /** Callback to toggle voice input */
  onVoiceEnabledChange?: (enabled: boolean) => void;
  className?: string;
}

const actionIcons: Record<ActionType, React.ReactNode> = {
  click: <MousePointer className="h-4 w-4" />,
  type: <Type className="h-4 w-4" />,
  navigate: <Navigation className="h-4 w-4" />,
  wait: <Clock className="h-4 w-4" />,
  assert: <Eye className="h-4 w-4" />,
  hover: <MousePointer className="h-4 w-4" />,
  scroll: <MousePointer className="h-4 w-4" />,
};

const actionColors: Record<ActionType, { bg: string; text: string }> = {
  click: { bg: 'bg-blue-500/10', text: 'text-blue-600' },
  type: { bg: 'bg-purple-500/10', text: 'text-purple-600' },
  navigate: { bg: 'bg-green-500/10', text: 'text-green-600' },
  wait: { bg: 'bg-yellow-500/10', text: 'text-yellow-600' },
  assert: { bg: 'bg-orange-500/10', text: 'text-orange-600' },
  hover: { bg: 'bg-cyan-500/10', text: 'text-cyan-600' },
  scroll: { bg: 'bg-pink-500/10', text: 'text-pink-600' },
};

function RecorderControls({
  status,
  actions,
  onStart,
  onStop,
  onPause,
  onResume,
  onClear,
  onDeleteAction,
  onReorderActions,
  onExport,
  onAddNLStep,
  voiceEnabled = true,
  onVoiceEnabledChange,
  className = '',
}: RecorderControlsProps) {
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);

  // NL input state
  const [nlInputValue, setNlInputValue] = useState('');
  const [isAddingStep, setIsAddingStep] = useState(false);
  const [showVoiceTranscript, setShowVoiceTranscript] = useState(false);
  const [voiceTranscript, setVoiceTranscript] = useState('');

  // NL Parser hook
  const { generate, isGenerating, error: parseError } = useNLParser();

  // Check if NL features are enabled
  const nlEnabled = !!onAddNLStep;

  const handleDragStart = useCallback((index: number) => {
    setDraggedIndex(index);
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent, index: number) => {
    e.preventDefault();
    if (draggedIndex === null || draggedIndex === index || !onReorderActions) return;

    const newActions = [...actions];
    const [removed] = newActions.splice(draggedIndex, 1);
    newActions.splice(index, 0, removed);
    onReorderActions(newActions);
    setDraggedIndex(index);
  }, [draggedIndex, actions, onReorderActions]);

  const handleDragEnd = useCallback(() => {
    setDraggedIndex(null);
  }, []);

  const copyActionsToClipboard = useCallback(async () => {
    const code = actions
      .map((action) => {
        switch (action.type) {
          case 'click':
            return `await page.click('${action.selector}');`;
          case 'type':
            return `await page.fill('${action.selector}', '${action.value}');`;
          case 'navigate':
            return `await page.goto('${action.url}');`;
          case 'wait':
            return `await page.waitForTimeout(${action.value});`;
          case 'assert':
            return `await expect(page.locator('${action.selector}')).toBeVisible();`;
          default:
            return `// ${action.description}`;
        }
      })
      .join('\n');

    await navigator.clipboard.writeText(code);
  }, [actions]);

  // Handle NL input submission
  const handleNLSubmit = useCallback(
    async (input: string) => {
      if (!input.trim() || isAddingStep || !onAddNLStep) return;

      setIsAddingStep(true);
      try {
        const result = await generate(input);
        onAddNLStep({
          nlInput: input,
          code: result.code,
        });
        setNlInputValue('');
      } catch (err) {
        console.error('Failed to generate code from NL:', err);
      } finally {
        setIsAddingStep(false);
      }
    },
    [generate, onAddNLStep, isAddingStep]
  );

  // Handle voice transcript
  const handleVoiceTranscript = useCallback(
    async (transcript: string) => {
      if (!transcript.trim() || !onAddNLStep) return;

      setVoiceTranscript(transcript);
      setShowVoiceTranscript(true);

      setIsAddingStep(true);
      try {
        const result = await generate(transcript);
        onAddNLStep({
          nlInput: transcript,
          code: result.code,
        });
      } catch (err) {
        console.error('Failed to generate code from voice:', err);
      } finally {
        setIsAddingStep(false);
        // Clear transcript display after a delay
        setTimeout(() => {
          setShowVoiceTranscript(false);
          setVoiceTranscript('');
        }, 2000);
      }
    },
    [generate, onAddNLStep]
  );

  const getStatusBadge = () => {
    switch (status) {
      case 'recording':
        return (
          <span className="flex items-center gap-1 rounded-full bg-red-500/10 px-2 py-0.5 text-xs font-medium text-red-600">
            <Circle className="h-2 w-2 animate-pulse fill-current" />
            Recording
          </span>
        );
      case 'paused':
        return (
          <span className="flex items-center gap-1 rounded-full bg-yellow-500/10 px-2 py-0.5 text-xs font-medium text-yellow-600">
            <Pause className="h-3 w-3" />
            Paused
          </span>
        );
      default:
        return (
          <span className="rounded-full bg-zinc-500/10 px-2 py-0.5 text-xs font-medium text-zinc-500">
            Idle
          </span>
        );
    }
  };

  return (
    <Card className={className}>
      <CardHeader
        action={
          <div className="flex items-center gap-2">
            {getStatusBadge()}
          </div>
        }
      >
        <div className="flex items-center gap-2">
          <Circle className="h-5 w-5 text-red-500" />
          Recorder
        </div>
      </CardHeader>

      <CardBody className="space-y-4">
        {/* Main controls */}
        <div className="flex flex-wrap items-center gap-2">
          {status === 'idle' ? (
            <Button variant="danger" onClick={onStart} leftIcon={<Circle className="h-4 w-4 fill-current" />}>
              Start Recording
            </Button>
          ) : status === 'recording' ? (
            <>
              <Button variant="secondary" onClick={onPause} leftIcon={<Pause className="h-4 w-4" />}>
                Pause
              </Button>
              <Button variant="danger" onClick={onStop} leftIcon={<Square className="h-4 w-4 fill-current" />}>
                Stop
              </Button>
            </>
          ) : (
            <>
              <Button variant="primary" onClick={onResume} leftIcon={<Play className="h-4 w-4" />}>
                Resume
              </Button>
              <Button variant="danger" onClick={onStop} leftIcon={<Square className="h-4 w-4 fill-current" />}>
                Stop
              </Button>
            </>
          )}

          <div className="ml-auto flex items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              onClick={copyActionsToClipboard}
              disabled={actions.length === 0}
              className="h-8 w-8 p-0"
              title="Copy to clipboard"
            >
              <Copy className="h-4 w-4" />
            </Button>

            <div className="relative">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowExportMenu(!showExportMenu)}
                disabled={actions.length === 0}
                className="h-8 w-8 p-0"
                title="Export"
              >
                <Download className="h-4 w-4" />
              </Button>

              {showExportMenu && onExport && (
                <>
                  <div
                    className="fixed inset-0 z-10"
                    onClick={() => setShowExportMenu(false)}
                  />
                  <div className="absolute right-0 top-full z-20 mt-1 min-w-[140px] overflow-hidden rounded-lg border border-zinc-200 bg-white py-1 shadow-lg dark:border-zinc-800 dark:bg-zinc-900">
                    <button
                      onClick={() => {
                        onExport('javascript');
                        setShowExportMenu(false);
                      }}
                      className="flex w-full items-center px-3 py-2 text-left text-sm text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
                    >
                      JavaScript
                    </button>
                    <button
                      onClick={() => {
                        onExport('typescript');
                        setShowExportMenu(false);
                      }}
                      className="flex w-full items-center px-3 py-2 text-left text-sm text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
                    >
                      TypeScript
                    </button>
                    <button
                      onClick={() => {
                        onExport('json');
                        setShowExportMenu(false);
                      }}
                      className="flex w-full items-center px-3 py-2 text-left text-sm text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
                    >
                      JSON
                    </button>
                  </div>
                </>
              )}
            </div>

            <Button
              variant="ghost"
              size="sm"
              onClick={onClear}
              disabled={actions.length === 0}
              className="h-8 w-8 p-0 text-red-500 hover:bg-red-50 hover:text-red-600"
              title="Clear all actions"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* NL Input Section (when not recording) */}
        {nlEnabled && status !== 'recording' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-medium text-zinc-700 dark:text-zinc-300">
                <Plus className="h-4 w-4" />
                Add Step via Natural Language
              </div>

              {/* Voice Toggle */}
              {onVoiceEnabledChange && (
                <button
                  onClick={() => onVoiceEnabledChange(!voiceEnabled)}
                  className={`
                    flex items-center gap-1.5 rounded-full px-2 py-1 text-xs font-medium transition-colors
                    ${voiceEnabled
                      ? 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400'
                      : 'bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400'
                    }
                  `}
                  title={voiceEnabled ? 'Disable voice input' : 'Enable voice input'}
                >
                  {voiceEnabled ? (
                    <Mic className="h-3 w-3" />
                  ) : (
                    <MicOff className="h-3 w-3" />
                  )}
                  Voice
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              {/* Voice Input Button */}
              {voiceEnabled && (
                <VoiceInput
                  onTranscript={handleVoiceTranscript}
                  mode="toggle"
                  disabled={isAddingStep}
                  placeholder="Voice..."
                  className="shrink-0"
                />
              )}

              {/* NL Text Input */}
              <div className="flex-1">
                <NLInput
                  value={nlInputValue}
                  onChange={setNlInputValue}
                  onSubmit={handleNLSubmit}
                  placeholder="e.g., 'Click the submit button' or 'Fill email with test@example.com'"
                  disabled={false}
                  isLoading={isAddingStep || isGenerating}
                  showVoiceButton={false}
                />
              </div>
            </div>

            {/* Voice Transcript Display */}
            {showVoiceTranscript && voiceTranscript && (
              <div className="flex items-center gap-2 rounded-lg bg-purple-50 px-3 py-2 text-sm dark:bg-purple-900/20">
                <Mic className="h-4 w-4 text-purple-600 dark:text-purple-400" />
                <span className="text-purple-700 dark:text-purple-300">
                  "{voiceTranscript}"
                </span>
                {isAddingStep && (
                  <Loader2 className="ml-auto h-4 w-4 animate-spin text-purple-600" />
                )}
              </div>
            )}

            {/* Parse Error Display */}
            {parseError && (
              <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-900/20 dark:text-red-400">
                {parseError}
              </div>
            )}
          </div>
        )}

        {/* Action list */}
        <div className="rounded-lg border border-zinc-200 dark:border-zinc-800">
          <div className="border-b border-zinc-200 bg-zinc-50 px-3 py-2 dark:border-zinc-800 dark:bg-zinc-900/50">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-zinc-500">
                Recorded Actions
              </span>
              <span className="text-xs text-zinc-400">
                {actions.length} {actions.length === 1 ? 'action' : 'actions'}
              </span>
            </div>
          </div>

          <div className="max-h-[400px] overflow-y-auto">
            {actions.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <div className="mb-3 rounded-full bg-zinc-100 p-3 dark:bg-zinc-800">
                  <MousePointer className="h-6 w-6 text-zinc-400" />
                </div>
                <p className="text-sm font-medium text-zinc-600 dark:text-zinc-400">
                  No actions recorded yet
                </p>
                <p className="mt-1 text-xs text-zinc-400">
                  {nlEnabled
                    ? 'Start recording or add steps via natural language'
                    : 'Start recording to capture browser interactions'
                  }
                </p>
              </div>
            ) : (
              <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {actions.map((action, index) => {
                  const colors = actionColors[action.type];
                  return (
                    <div
                      key={action.id}
                      draggable={!!onReorderActions}
                      onDragStart={() => handleDragStart(index)}
                      onDragOver={(e) => handleDragOver(e, index)}
                      onDragEnd={handleDragEnd}
                      className={`
                        group flex items-center gap-3 px-3 py-2 transition-colors
                        hover:bg-zinc-50 dark:hover:bg-zinc-900/50
                        ${draggedIndex === index ? 'opacity-50' : ''}
                      `}
                    >
                      {onReorderActions && (
                        <GripVertical className="h-4 w-4 shrink-0 cursor-grab text-zinc-300 opacity-0 group-hover:opacity-100" />
                      )}

                      <span className="shrink-0 text-xs font-mono text-zinc-400">
                        {String(index + 1).padStart(2, '0')}
                      </span>

                      <div
                        className={`shrink-0 rounded p-1.5 ${colors.bg}`}
                      >
                        <span className={colors.text}>
                          {actionIcons[action.type]}
                        </span>
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm text-zinc-900 dark:text-zinc-100">
                          {action.description}
                        </p>
                        {(action.selector || action.url) && (
                          <p className="mt-0.5 truncate font-mono text-xs text-zinc-400">
                            {action.selector || action.url}
                          </p>
                        )}
                      </div>

                      {onDeleteAction && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => onDeleteAction(action.id)}
                          className="h-7 w-7 shrink-0 p-0 opacity-0 group-hover:opacity-100"
                        >
                          <Trash2 className="h-3.5 w-3.5 text-red-500" />
                        </Button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Recording tip */}
        {status === 'recording' && (
          <div className="flex items-center gap-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
            <Circle className="h-3 w-3 animate-pulse fill-current text-red-500" />
            Recording in progress. Interact with the browser to capture actions.
          </div>
        )}
      </CardBody>
    </Card>
  );
}

export { RecorderControls };
export type { RecorderControlsProps, RecordedAction, RecordingStatus, ActionType };
