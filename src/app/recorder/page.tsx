'use client';

import { useState, useCallback, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Save, Video, FileCode2, Loader2, Mic, MessageSquare, Settings2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card, CardHeader, CardBody, CardFooter } from '@/components/ui/Card';
import { BrowserPreview } from '@/components/BrowserPreview';
import {
  RecorderControls,
  RecordedAction,
  RecordingStatus,
} from '@/components/RecorderControls';
import {
  NLRecorderControls,
  NLRecordedAction,
  VoiceStepBadge,
  NLStepEditor,
} from '@/components/nl';
import { Modal } from '@/components/ui/Modal';
import { useNLParser } from '@/hooks/useNLParser';

interface Session {
  id: string;
  name: string;
}

/** Extended action with origin tracking */
interface ExtendedRecordedAction extends RecordedAction {
  origin?: 'voice' | 'nl' | 'recorded';
  originalNL?: string;
  generatedCode?: string;
}

export default function RecorderPage() {
  const router = useRouter();
  const [status, setStatus] = useState<RecordingStatus>('idle');
  const [actions, setActions] = useState<ExtendedRecordedAction[]>([]);
  const [startUrl, setStartUrl] = useState('https://example.com');
  const [screenshotUrl, setScreenshotUrl] = useState<string | null>(null);
  const [currentUrl, setCurrentUrl] = useState<string>('');

  // NL/Voice settings
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [useNLRecorder, setUseNLRecorder] = useState(true);

  // Step editor state
  const [editingAction, setEditingAction] = useState<ExtendedRecordedAction | null>(null);
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [isRegenerating, setIsRegenerating] = useState(false);
  const [regenerateError, setRegenerateError] = useState<string | null>(null);

  // NL Parser hook
  const { generate } = useNLParser();

  // Save script modal state
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [isLoadingSessions, setIsLoadingSessions] = useState(false);
  const [saveForm, setSaveForm] = useState({
    name: '',
    description: '',
    sessionId: '',
  });
  const [isSaving, setIsSaving] = useState(false);

  // Simulated recording actions (in a real app, this would come from browser events)
  useEffect(() => {
    if (status === 'recording') {
      // Simulate recording actions for demo purposes
      const timer = setTimeout(() => {
        const newAction: ExtendedRecordedAction = {
          id: `action-${Date.now()}`,
          type: 'navigate',
          url: startUrl,
          timestamp: new Date(),
          description: `Navigate to ${startUrl}`,
          origin: 'recorded',
        };
        setActions((prev) => [...prev, newAction]);
        setCurrentUrl(startUrl);
      }, 1000);

      return () => clearTimeout(timer);
    }
  }, [status, startUrl]);

  // Fetch sessions when save modal opens
  useEffect(() => {
    if (showSaveModal && sessions.length === 0) {
      setIsLoadingSessions(true);
      fetch('/api/sessions')
        .then((res) => res.json())
        .then((result) => {
          if (result.success) {
            setSessions(result.data);
            if (result.data.length > 0) {
              setSaveForm((prev) => ({ ...prev, sessionId: result.data[0].id }));
            }
          }
        })
        .finally(() => setIsLoadingSessions(false));
    }
  }, [showSaveModal, sessions.length]);

  // Recording controls
  const handleStart = useCallback(() => {
    if (!startUrl) {
      alert('Please enter a URL to start recording');
      return;
    }
    setStatus('recording');
    setCurrentUrl(startUrl);
  }, [startUrl]);

  const handleStop = useCallback(() => {
    setStatus('idle');
  }, []);

  const handlePause = useCallback(() => {
    setStatus('paused');
  }, []);

  const handleResume = useCallback(() => {
    setStatus('recording');
  }, []);

  const handleClear = useCallback(() => {
    setActions([]);
    setCurrentUrl('');
    setScreenshotUrl(null);
  }, []);

  const handleDeleteAction = useCallback((actionId: string) => {
    setActions((prev) => prev.filter((a) => a.id !== actionId));
  }, []);

  const handleReorderActions = useCallback((newActions: ExtendedRecordedAction[]) => {
    setActions(newActions);
  }, []);

  // Handle adding NL step
  const handleAddNLStep = useCallback(
    (step: { nlInput: string; code: string }) => {
      // Determine action type from the generated code
      let actionType: 'click' | 'type' | 'navigate' | 'wait' | 'assert' | 'hover' | 'scroll' = 'click';
      let selector = '';
      let url = '';
      let value = '';

      if (step.code.includes('goto(')) {
        actionType = 'navigate';
        const urlMatch = step.code.match(/goto\(['"]([^'"]+)['"]/);
        url = urlMatch?.[1] || '';
      } else if (step.code.includes('.click(') || step.code.includes('.click({')) {
        actionType = 'click';
        const selectorMatch = step.code.match(/(?:locator|getByRole|getByText|getByLabel)\(['"]?([^'")\n]+)/);
        selector = selectorMatch?.[1] || step.nlInput;
      } else if (step.code.includes('.fill(')) {
        actionType = 'type';
        const fillMatch = step.code.match(/\.fill\([^,]+,\s*['"]([^'"]+)['"]/);
        value = fillMatch?.[1] || '';
        const selectorMatch = step.code.match(/(?:locator|getByRole|getByText|getByLabel)\(['"]?([^'")\n]+)/);
        selector = selectorMatch?.[1] || step.nlInput;
      } else if (step.code.includes('waitFor') || step.code.includes('waitForTimeout')) {
        actionType = 'wait';
        const timeMatch = step.code.match(/waitForTimeout\((\d+)\)/);
        value = timeMatch?.[1] || '1000';
      } else if (step.code.includes('.hover(')) {
        actionType = 'hover';
        const selectorMatch = step.code.match(/(?:locator|getByRole|getByText|getByLabel)\(['"]?([^'")\n]+)/);
        selector = selectorMatch?.[1] || step.nlInput;
      } else if (step.code.includes('expect(')) {
        actionType = 'assert';
        const selectorMatch = step.code.match(/(?:locator|getByRole|getByText|getByLabel)\(['"]?([^'")\n]+)/);
        selector = selectorMatch?.[1] || step.nlInput;
      } else if (step.code.includes('scroll')) {
        actionType = 'scroll';
      }

      const newAction: ExtendedRecordedAction = {
        id: `nl-${Date.now()}`,
        type: actionType,
        selector: selector || undefined,
        url: url || undefined,
        value: value || undefined,
        timestamp: new Date(),
        description: step.nlInput,
        origin: 'nl',
        originalNL: step.nlInput,
        generatedCode: step.code,
      };

      setActions((prev) => [...prev, newAction]);
    },
    []
  );

  // Handle updating an action's code
  const handleUpdateAction = useCallback(
    (actionId: string, code: string) => {
      setActions((prev) =>
        prev.map((action) =>
          action.id === actionId
            ? { ...action, generatedCode: code }
            : action
        )
      );
    },
    []
  );

  // Handle editing an action
  const handleEditAction = useCallback((action: ExtendedRecordedAction) => {
    setEditingAction(action);
    setRegenerateError(null);
    setIsEditorOpen(true);
  }, []);

  // Handle regenerating an action's code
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

  // Handle saving from editor
  const handleSaveFromEditor = useCallback(
    (code: string) => {
      if (editingAction) {
        handleUpdateAction(editingAction.id, code);
      }
      setIsEditorOpen(false);
      setEditingAction(null);
    },
    [editingAction, handleUpdateAction]
  );

  // Handle deleting from editor
  const handleDeleteFromEditor = useCallback(() => {
    if (editingAction) {
      handleDeleteAction(editingAction.id);
    }
    setIsEditorOpen(false);
    setEditingAction(null);
  }, [editingAction, handleDeleteAction]);

  // Generate code from actions
  const generateCode = useCallback((format: 'javascript' | 'typescript' | 'json') => {
    if (format === 'json') {
      return JSON.stringify(actions, null, 2);
    }

    const lines: string[] = [
      '// Generated by BrowserBot Recorder',
      '',
    ];

    for (const action of actions) {
      // Use NL-generated code if available
      if (action.generatedCode) {
        // Add comment for NL actions
        if (action.origin === 'nl' || action.origin === 'voice') {
          lines.push(`// ${action.origin === 'voice' ? 'Voice' : 'NL'}: ${action.originalNL || action.description}`);
        }
        lines.push(action.generatedCode);
        continue;
      }

      switch (action.type) {
        case 'navigate':
          lines.push(`await page.goto('${action.url}');`);
          break;
        case 'click':
          lines.push(`await page.click('${action.selector}');`);
          break;
        case 'type':
          lines.push(`await page.fill('${action.selector}', '${action.value}');`);
          break;
        case 'hover':
          lines.push(`await page.hover('${action.selector}');`);
          break;
        case 'wait':
          lines.push(`await page.waitForTimeout(${action.value});`);
          break;
        case 'assert':
          lines.push(`await expect(page.locator('${action.selector}')).toBeVisible();`);
          break;
      }
    }

    lines.push('');
    lines.push("console.log('Script completed!');");

    return lines.join('\n');
  }, [actions]);

  const handleExport = useCallback((format: 'javascript' | 'typescript' | 'json') => {
    const code = generateCode(format);
    const blob = new Blob([code], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `recording.${format === 'json' ? 'json' : format === 'typescript' ? 'ts' : 'js'}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, [generateCode]);

  // Save as script
  const handleSaveAsScript = useCallback(async () => {
    if (!saveForm.name || !saveForm.sessionId) {
      return;
    }

    setIsSaving(true);

    try {
      const code = generateCode('javascript');
      const response = await fetch('/api/scripts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: saveForm.name,
          description: saveForm.description,
          code,
          sessionId: saveForm.sessionId,
        }),
      });

      const result = await response.json();

      if (result.success) {
        setShowSaveModal(false);
        router.push(`/scripts/${result.data.id}`);
      } else {
        alert(result.error || 'Failed to save script');
      }
    } catch (error) {
      alert('Failed to save script');
    } finally {
      setIsSaving(false);
    }
  }, [saveForm, generateCode, router]);

  return (
    <div className="space-y-6">
      {/* URL Input */}
      <Card>
        <CardBody>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
            <div className="flex-1">
              <Input
                label="Start URL"
                type="url"
                placeholder="https://example.com"
                value={startUrl}
                onChange={(e) => setStartUrl(e.target.value)}
                disabled={status === 'recording'}
                fullWidth
              />
            </div>
            {actions.length > 0 && status === 'idle' && (
              <Button
                variant="primary"
                onClick={() => setShowSaveModal(true)}
                leftIcon={<Save className="h-4 w-4" />}
              >
                Save as Script
              </Button>
            )}
          </div>
        </CardBody>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Browser Preview */}
        <div>
          <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold text-zinc-900 dark:text-zinc-100">
            <Video className="h-5 w-5 text-red-500" />
            Browser Preview
          </h2>
          <BrowserPreview
            screenshotUrl={screenshotUrl}
            currentUrl={currentUrl}
            isLoading={status === 'recording'}
            className="h-[500px]"
          />
        </div>

        {/* Recorder Controls */}
        <div>
          <RecorderControls
            status={status}
            actions={actions}
            onStart={handleStart}
            onStop={handleStop}
            onPause={handlePause}
            onResume={handleResume}
            onClear={handleClear}
            onDeleteAction={handleDeleteAction}
            onReorderActions={handleReorderActions}
            onExport={handleExport}
            onAddNLStep={handleAddNLStep}
            voiceEnabled={voiceEnabled}
            onVoiceEnabledChange={setVoiceEnabled}
          />
        </div>
      </div>

      {/* Instructions */}
      {status === 'idle' && actions.length === 0 && (
        <Card className="border-blue-200 bg-blue-50 dark:border-blue-900 dark:bg-blue-950">
          <CardBody>
            <h3 className="font-semibold text-blue-900 dark:text-blue-100">
              How to use the Recorder
            </h3>
            <ol className="mt-2 list-inside list-decimal space-y-1 text-sm text-blue-800 dark:text-blue-200">
              <li>Enter the URL where you want to start recording</li>
              <li>Click "Start Recording" to begin capturing actions</li>
              <li>Interact with the browser - clicks, typing, and navigation will be recorded</li>
              <li>Click "Stop" when finished to review your recorded actions</li>
              <li>Export the recording as a script or save it directly to a session</li>
            </ol>

            <div className="mt-4 border-t border-blue-200 pt-4 dark:border-blue-800">
              <div className="flex items-center gap-2 font-semibold text-blue-900 dark:text-blue-100">
                <MessageSquare className="h-4 w-4" />
                Natural Language Features
              </div>
              <ul className="mt-2 list-inside list-disc space-y-1 text-sm text-blue-800 dark:text-blue-200">
                <li>
                  <span className="font-medium">Voice Input:</span> Click the microphone to add steps via voice commands
                </li>
                <li>
                  <span className="font-medium">Text Input:</span> Type commands like "Click the submit button" or "Fill email with test@example.com"
                </li>
                <li>
                  <span className="font-medium">Edit Steps:</span> Click the edit icon on NL-added steps to modify the generated code
                </li>
              </ul>
            </div>

            <p className="mt-3 text-xs text-blue-600 dark:text-blue-300">
              Note: This is a demo recorder interface. In production, this would connect to a real browser instance.
            </p>
          </CardBody>
        </Card>
      )}

      {/* Save as Script Modal */}
      <Modal
        isOpen={showSaveModal}
        onClose={() => setShowSaveModal(false)}
        title="Save Recording as Script"
        size="md"
      >
        <div className="space-y-4">
          <Input
            label="Script Name"
            placeholder="My recorded script"
            value={saveForm.name}
            onChange={(e) => setSaveForm((prev) => ({ ...prev, name: e.target.value }))}
            required
            fullWidth
          />

          <div>
            <label className="mb-1.5 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
              Description (optional)
            </label>
            <textarea
              value={saveForm.description}
              onChange={(e) => setSaveForm((prev) => ({ ...prev, description: e.target.value }))}
              placeholder="Describe what this script does..."
              rows={3}
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm placeholder-zinc-400 transition-colors focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder-zinc-500"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
              Session
            </label>
            {isLoadingSessions ? (
              <div className="flex items-center gap-2 text-sm text-zinc-500">
                <Loader2 className="h-4 w-4 animate-spin" />
                Loading sessions...
              </div>
            ) : sessions.length === 0 ? (
              <div className="rounded-lg border border-yellow-200 bg-yellow-50 p-3 text-sm dark:border-yellow-900 dark:bg-yellow-950">
                <p className="font-medium text-yellow-800 dark:text-yellow-200">
                  No sessions available
                </p>
                <p className="mt-1 text-yellow-700 dark:text-yellow-300">
                  Create a session first to save this recording.
                </p>
                <Link href="/sessions/new" className="mt-2 inline-block">
                  <Button variant="primary" size="sm">
                    Create Session
                  </Button>
                </Link>
              </div>
            ) : (
              <select
                value={saveForm.sessionId}
                onChange={(e) => setSaveForm((prev) => ({ ...prev, sessionId: e.target.value }))}
                required
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
              >
                <option value="">Select a session</option>
                {sessions.map((session) => (
                  <option key={session.id} value={session.id}>
                    {session.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="rounded-lg bg-zinc-100 p-3 dark:bg-zinc-800">
            <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
              {actions.length} actions recorded
            </p>
            <p className="mt-1 text-xs text-zinc-500">
              These will be converted to Playwright code
            </p>
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-3">
          <Button variant="secondary" onClick={() => setShowSaveModal(false)}>
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={handleSaveAsScript}
            isLoading={isSaving}
            disabled={!saveForm.name || !saveForm.sessionId || sessions.length === 0}
          >
            Save Script
          </Button>
        </div>
      </Modal>

      {/* NL Step Editor Modal */}
      {editingAction && (
        <NLStepEditor
          originalNL={editingAction.originalNL || editingAction.description}
          generatedCode={editingAction.generatedCode || ''}
          onSave={handleSaveFromEditor}
          onRegenerate={handleRegenerateAction}
          onDelete={handleDeleteFromEditor}
          isOpen={isEditorOpen}
          onClose={() => {
            setIsEditorOpen(false);
            setEditingAction(null);
          }}
          isRegenerating={isRegenerating}
          regenerateError={regenerateError}
        />
      )}
    </div>
  );
}
