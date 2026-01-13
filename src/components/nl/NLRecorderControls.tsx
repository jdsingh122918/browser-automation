'use client';

import React, { useState, useCallback, useRef, useEffect } from 'react';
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
  GripVertical,
  Mic,
  MicOff,
  MessageSquare,
  Plus,
  Edit3,
  Loader2,
  Settings2,
} from 'lucide-react';
import { Button } from '../ui/Button';
import { Card, CardHeader, CardBody } from '../ui/Card';
import { NLInput } from './NLInput';
import { VoiceInput } from './VoiceInput';
import { VoiceStepBadge, type StepOrigin } from './VoiceStepBadge';
import { NLStepEditor } from './NLStepEditor';
import { useNLParser } from '@/hooks/useNLParser';

// ============================================================================
// Types
// ============================================================================

type RecordingStatus = 'idle' | 'recording' | 'paused';
type ActionType = 'click' | 'type' | 'navigate' | 'wait' | 'assert' | 'hover' | 'scroll';

/**
 * Extended RecordedAction with NL metadata
 */
export interface NLRecordedAction {
  id: string;
  type: ActionType;
  selector?: string;
  value?: string;
  url?: string;
  timestamp: Date;
  description: string;
  /** Origin of this action */
  origin: StepOrigin;
  /** Original NL input (if origin is 'voice' or 'nl') */
  originalNL?: string;
  /** Generated code from NL */
  generatedCode?: string;
}

/**
 * Props for NLRecorderControls component
 */
export interface NLRecorderControlsProps {
  /** Whether recording is in progress */
  isRecording: boolean;
  /** Callback to start recording */
  onStartRecording: () => void;
  /** Callback to stop recording */
  onStopRecording: () => void;
  /** Callback when a new NL step is added */
  onAddNLStep: (step: { nlInput: string; code: string; origin: StepOrigin }) => void;
  /** List of recorded actions */
  recordedActions: NLRecordedAction[];
  /** Current recording status */
  status?: RecordingStatus;
  /** Callback to pause recording */
  onPause?: () => void;
  /** Callback to resume recording */
  onResume?: () => void;
  /** Callback to clear all actions */
  onClear?: () => void;
  /** Callback to delete a specific action */
  onDeleteAction?: (actionId: string) => void;
  /** Callback to reorder actions */
  onReorderActions?: (actions: NLRecordedAction[]) => void;
  /** Callback to export actions */
  onExport?: (format: 'javascript' | 'typescript' | 'json') => void;
  /** Callback to update an action's code */
  onUpdateAction?: (actionId: string, code: string) => void;
  /** Start URL for recording */
  startUrl?: string;
  /** Callback when start URL changes */
  onStartUrlChange?: (url: string) => void;
  /** Whether voice input is enabled */
  voiceEnabled?: boolean;
  /** Callback to toggle voice input */
  onVoiceEnabledChange?: (enabled: boolean) => void;
  /** Additional CSS classes */
  className?: string;
}

// ============================================================================
// Constants
// ============================================================================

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

// ============================================================================
// Component
// ============================================================================

/**
 * NLRecorderControls Component
 *
 * Enhanced recorder controls with natural language and voice input capabilities.
 * Extends the base recorder with:
 * - Voice command button for adding steps via speech
 * - NL text input for adding steps via natural language
 * - Visual indicators showing how each step was added
 * - Ability to edit NL-generated steps before saving
 *
 * @example
 * ```tsx
 * <NLRecorderControls
 *   isRecording={isRecording}
 *   onStartRecording={() => setIsRecording(true)}
 *   onStopRecording={() => setIsRecording(false)}
 *   onAddNLStep={({ nlInput, code, origin }) => {
 *     addNewAction(nlInput, code, origin);
 *   }}
 *   recordedActions={actions}
 * />
 * ```
 */
export function NLRecorderControls({
  isRecording,
  onStartRecording,
  onStopRecording,
  onAddNLStep,
  recordedActions,
  status = 'idle',
  onPause,
  onResume,
  onClear,
  onDeleteAction,
  onReorderActions,
  onExport,
  onUpdateAction,
  startUrl = '',
  onStartUrlChange,
  voiceEnabled = true,
  onVoiceEnabledChange,
  className = '',
}: NLRecorderControlsProps) {
  // State
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [nlInputValue, setNlInputValue] = useState('');
  const [isAddingStep, setIsAddingStep] = useState(false);
  const [showVoiceTranscript, setShowVoiceTranscript] = useState(false);
  const [voiceTranscript, setVoiceTranscript] = useState('');
  const [showSettings, setShowSettings] = useState(false);

  // Editor state
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingAction, setEditingAction] = useState<NLRecordedAction | null>(null);
  const [isRegenerating, setIsRegenerating] = useState(false);
  const [regenerateError, setRegenerateError] = useState<string | null>(null);

  // NL Parser hook
  const { generate, isGenerating, error: parseError } = useNLParser();

  // Refs
  const nlInputRef = useRef<{ focus: () => void } | null>(null);

  // Derive actual status
  const actualStatus: RecordingStatus = isRecording ? 'recording' : status;

  // ============================================================================
  // Handlers
  // ============================================================================

  /**
   * Handle NL input submission
   */
  const handleNLSubmit = useCallback(
    async (input: string) => {
      if (!input.trim() || isAddingStep) return;

      setIsAddingStep(true);
      try {
        const result = await generate(input);
        onAddNLStep({
          nlInput: input,
          code: result.code,
          origin: 'nl',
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

  /**
   * Handle voice transcript
   */
  const handleVoiceTranscript = useCallback(
    async (transcript: string) => {
      if (!transcript.trim()) return;

      setVoiceTranscript(transcript);
      setShowVoiceTranscript(true);

      setIsAddingStep(true);
      try {
        const result = await generate(transcript);
        onAddNLStep({
          nlInput: transcript,
          code: result.code,
          origin: 'voice',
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

  /**
   * Handle drag start
   */
  const handleDragStart = useCallback((index: number) => {
    setDraggedIndex(index);
  }, []);

  /**
   * Handle drag over
   */
  const handleDragOver = useCallback(
    (e: React.DragEvent, index: number) => {
      e.preventDefault();
      if (draggedIndex === null || draggedIndex === index || !onReorderActions) return;

      const newActions = [...recordedActions];
      const [removed] = newActions.splice(draggedIndex, 1);
      newActions.splice(index, 0, removed);
      onReorderActions(newActions);
      setDraggedIndex(index);
    },
    [draggedIndex, recordedActions, onReorderActions]
  );

  /**
   * Handle drag end
   */
  const handleDragEnd = useCallback(() => {
    setDraggedIndex(null);
  }, []);

  /**
   * Copy actions to clipboard
   */
  const copyActionsToClipboard = useCallback(async () => {
    const code = recordedActions
      .map((action) => {
        if (action.generatedCode) {
          return action.generatedCode;
        }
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
  }, [recordedActions]);

  /**
   * Open editor for an action
   */
  const handleEditAction = useCallback((action: NLRecordedAction) => {
    setEditingAction(action);
    setRegenerateError(null);
    setEditorOpen(true);
  }, []);

  /**
   * Save edited action
   */
  const handleSaveAction = useCallback(
    (code: string) => {
      if (editingAction && onUpdateAction) {
        onUpdateAction(editingAction.id, code);
      }
      setEditorOpen(false);
      setEditingAction(null);
    },
    [editingAction, onUpdateAction]
  );

  /**
   * Regenerate action code
   */
  const handleRegenerateAction = useCallback(async () => {
    if (!editingAction?.originalNL) return;

    setIsRegenerating(true);
    setRegenerateError(null);

    try {
      const result = await generate(editingAction.originalNL);
      setEditingAction((prev) =>
        prev ? { ...prev, generatedCode: result.code } : null
      );
    } catch (err) {
      setRegenerateError(
        err instanceof Error ? err.message : 'Failed to regenerate code'
      );
    } finally {
      setIsRegenerating(false);
    }
  }, [editingAction, generate]);

  /**
   * Delete action from editor
   */
  const handleDeleteFromEditor = useCallback(() => {
    if (editingAction && onDeleteAction) {
      onDeleteAction(editingAction.id);
    }
    setEditorOpen(false);
    setEditingAction(null);
  }, [editingAction, onDeleteAction]);

  /**
   * Get status badge
   */
  const getStatusBadge = () => {
    switch (actualStatus) {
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
    <>
      <Card className={className}>
        <CardHeader
          action={
            <div className="flex items-center gap-2">
              {getStatusBadge()}
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowSettings(!showSettings)}
                className="h-8 w-8 p-0"
                title="Settings"
              >
                <Settings2 className="h-4 w-4" />
              </Button>
            </div>
          }
        >
          <div className="flex items-center gap-2">
            <Circle className="h-5 w-5 text-red-500" />
            NL Recorder
          </div>
        </CardHeader>

        <CardBody className="space-y-4">
          {/* Settings Panel */}
          {showSettings && (
            <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-900/50">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Mic className="h-4 w-4 text-zinc-500" />
                  <span className="text-sm text-zinc-700 dark:text-zinc-300">
                    Voice Input
                  </span>
                </div>
                <button
                  onClick={() => onVoiceEnabledChange?.(!voiceEnabled)}
                  className={`
                    relative inline-flex h-6 w-11 items-center rounded-full transition-colors
                    ${voiceEnabled ? 'bg-blue-600' : 'bg-zinc-300 dark:bg-zinc-600'}
                  `}
                >
                  <span
                    className={`
                      inline-block h-4 w-4 transform rounded-full bg-white transition-transform
                      ${voiceEnabled ? 'translate-x-6' : 'translate-x-1'}
                    `}
                  />
                </button>
              </div>
            </div>
          )}

          {/* Main controls */}
          <div className="flex flex-wrap items-center gap-2">
            {actualStatus === 'idle' ? (
              <Button
                variant="danger"
                onClick={onStartRecording}
                leftIcon={<Circle className="h-4 w-4 fill-current" />}
              >
                Start Recording
              </Button>
            ) : actualStatus === 'recording' ? (
              <>
                {onPause && (
                  <Button
                    variant="secondary"
                    onClick={onPause}
                    leftIcon={<Pause className="h-4 w-4" />}
                  >
                    Pause
                  </Button>
                )}
                <Button
                  variant="danger"
                  onClick={onStopRecording}
                  leftIcon={<Square className="h-4 w-4 fill-current" />}
                >
                  Stop
                </Button>
              </>
            ) : (
              <>
                {onResume && (
                  <Button
                    variant="primary"
                    onClick={onResume}
                    leftIcon={<Play className="h-4 w-4" />}
                  >
                    Resume
                  </Button>
                )}
                <Button
                  variant="danger"
                  onClick={onStopRecording}
                  leftIcon={<Square className="h-4 w-4 fill-current" />}
                >
                  Stop
                </Button>
              </>
            )}

            <div className="ml-auto flex items-center gap-1">
              <Button
                variant="ghost"
                size="sm"
                onClick={copyActionsToClipboard}
                disabled={recordedActions.length === 0}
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
                  disabled={recordedActions.length === 0}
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

              {onClear && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={onClear}
                  disabled={recordedActions.length === 0}
                  className="h-8 w-8 p-0 text-red-500 hover:bg-red-50 hover:text-red-600"
                  title="Clear all actions"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              )}
            </div>
          </div>

          {/* NL Input Section */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-medium text-zinc-700 dark:text-zinc-300">
              <Plus className="h-4 w-4" />
              Add Step via Natural Language
            </div>

            <div className="flex items-center gap-2">
              {/* Voice Input Button */}
              {voiceEnabled && (
                <VoiceInput
                  onTranscript={handleVoiceTranscript}
                  mode="toggle"
                  disabled={isAddingStep || actualStatus === 'recording'}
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
                  placeholder="e.g., 'Click the submit button' or 'Fill email field with test@example.com'"
                  disabled={actualStatus === 'recording'}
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

          {/* Action list */}
          <div className="rounded-lg border border-zinc-200 dark:border-zinc-800">
            <div className="border-b border-zinc-200 bg-zinc-50 px-3 py-2 dark:border-zinc-800 dark:bg-zinc-900/50">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-zinc-500">
                  Recorded Actions
                </span>
                <span className="text-xs text-zinc-400">
                  {recordedActions.length}{' '}
                  {recordedActions.length === 1 ? 'action' : 'actions'}
                </span>
              </div>
            </div>

            <div className="max-h-[400px] overflow-y-auto">
              {recordedActions.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <div className="mb-3 rounded-full bg-zinc-100 p-3 dark:bg-zinc-800">
                    <MousePointer className="h-6 w-6 text-zinc-400" />
                  </div>
                  <p className="text-sm font-medium text-zinc-600 dark:text-zinc-400">
                    No actions recorded yet
                  </p>
                  <p className="mt-1 text-xs text-zinc-400">
                    Start recording or add steps via natural language
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {recordedActions.map((action, index) => {
                    const colors = actionColors[action.type];
                    const isNLAction = action.origin === 'voice' || action.origin === 'nl';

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

                        <span className="shrink-0 font-mono text-xs text-zinc-400">
                          {String(index + 1).padStart(2, '0')}
                        </span>

                        <div className={`shrink-0 rounded p-1.5 ${colors.bg}`}>
                          <span className={colors.text}>{actionIcons[action.type]}</span>
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <p className="truncate text-sm text-zinc-900 dark:text-zinc-100">
                              {action.description}
                            </p>
                            <VoiceStepBadge type={action.origin} size="sm" />
                          </div>
                          {(action.selector || action.url) && (
                            <p className="mt-0.5 truncate font-mono text-xs text-zinc-400">
                              {action.selector || action.url}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100">
                          {isNLAction && onUpdateAction && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleEditAction(action)}
                              className="h-7 w-7 p-0"
                              title="Edit step"
                            >
                              <Edit3 className="h-3.5 w-3.5 text-blue-500" />
                            </Button>
                          )}
                          {onDeleteAction && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => onDeleteAction(action.id)}
                              className="h-7 w-7 p-0"
                              title="Delete step"
                            >
                              <Trash2 className="h-3.5 w-3.5 text-red-500" />
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Recording tip */}
          {actualStatus === 'recording' && (
            <div className="flex items-center gap-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
              <Circle className="h-3 w-3 animate-pulse fill-current text-red-500" />
              Recording in progress. Interact with the browser to capture actions.
            </div>
          )}

          {/* NL tip when not recording */}
          {actualStatus !== 'recording' && recordedActions.length === 0 && (
            <div className="flex items-center gap-2 rounded-lg bg-blue-50 px-3 py-2 text-sm text-blue-700 dark:bg-blue-950 dark:text-blue-300">
              <MessageSquare className="h-4 w-4" />
              <span>
                {voiceEnabled
                  ? 'Use voice commands or type natural language to add steps'
                  : 'Type natural language commands to add steps'}
              </span>
            </div>
          )}
        </CardBody>
      </Card>

      {/* NL Step Editor Modal */}
      {editingAction && (
        <NLStepEditor
          originalNL={editingAction.originalNL || editingAction.description}
          generatedCode={editingAction.generatedCode || ''}
          onSave={handleSaveAction}
          onRegenerate={handleRegenerateAction}
          onDelete={handleDeleteFromEditor}
          isOpen={editorOpen}
          onClose={() => {
            setEditorOpen(false);
            setEditingAction(null);
          }}
          isRegenerating={isRegenerating}
          regenerateError={regenerateError}
        />
      )}
    </>
  );
}

export default NLRecorderControls;
