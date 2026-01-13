'use client';

import { useState, useEffect, useCallback, use } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  Play,
  Save,
  Trash2,
  Clock,
  Loader2,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card, CardHeader, CardBody } from '@/components/ui/Card';
import { NLCodeEditor } from '@/components/nl/NLCodeEditor';

interface Script {
  id: string;
  name: string;
  description: string | null;
  code: string;
  sessionId: string;
  createdAt: string;
  updatedAt: string;
  session: {
    id: string;
    name: string;
    browserType: string;
    headless: boolean;
  };
}

interface PageProps {
  params: Promise<{ id: string }>;
}

export default function ScriptDetailPage({ params }: PageProps) {
  const { id: scriptId } = use(params);
  const router = useRouter();

  const [script, setScript] = useState<Script | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [error, setError] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    name: '',
    description: '',
    code: '',
  });

  // Fetch script data
  useEffect(() => {
    async function fetchScript() {
      try {
        const response = await fetch(`/api/scripts/${scriptId}`);
        const result = await response.json();
        if (result.success) {
          setScript(result.data);
          setFormData({
            name: result.data.name,
            description: result.data.description || '',
            code: result.data.code,
          });
        } else {
          setError(result.error || 'Script not found');
        }
      } catch (error) {
        console.error('Failed to fetch script:', error);
        setError('Failed to load script');
      } finally {
        setIsLoading(false);
      }
    }
    fetchScript();
  }, [scriptId]);

  // Track unsaved changes
  useEffect(() => {
    if (!script) return;
    const hasChanges =
      formData.name !== script.name ||
      formData.description !== (script.description || '') ||
      formData.code !== script.code;
    setHasUnsavedChanges(hasChanges);
  }, [formData, script]);

  // Warn on page leave with unsaved changes
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (hasUnsavedChanges) {
        e.preventDefault();
        e.returnValue = '';
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [hasUnsavedChanges]);

  // Save script
  const handleSave = useCallback(async () => {
    if (!script) return;

    setIsSaving(true);
    setSaveStatus('saving');
    setError(null);

    try {
      const response = await fetch(`/api/scripts/${scriptId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      const result = await response.json();

      if (result.success) {
        setScript(result.data);
        setHasUnsavedChanges(false);
        setSaveStatus('saved');
        setTimeout(() => setSaveStatus('idle'), 2000);
      } else {
        setError(result.error || 'Failed to save script');
        setSaveStatus('error');
      }
    } catch (err) {
      setError('An unexpected error occurred');
      setSaveStatus('error');
    } finally {
      setIsSaving(false);
    }
  }, [script, scriptId, formData]);

  // Keyboard shortcut for save
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 's') {
        e.preventDefault();
        handleSave();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleSave]);

  // Delete script
  const handleDelete = useCallback(async () => {
    if (!script) return;

    if (!confirm(`Are you sure you want to delete "${script.name}"?`)) {
      return;
    }

    try {
      const response = await fetch(`/api/scripts/${scriptId}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        router.push('/scripts');
      } else {
        alert('Failed to delete script');
      }
    } catch (error) {
      console.error('Failed to delete script:', error);
      alert('Failed to delete script');
    }
  }, [script, scriptId, router]);

  // Run script
  const handleRun = useCallback(() => {
    if (!script) return;
    router.push(`/sessions/${script.sessionId}/execute`);
  }, [script, router]);

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    );
  }

  if (error && !script) {
    return (
      <div className="text-center">
        <p className="text-zinc-500">{error}</p>
        <Link href="/scripts" className="mt-4 inline-block">
          <Button variant="primary">Back to Scripts</Button>
        </Link>
      </div>
    );
  }

  if (!script) {
    return null;
  }

  return (
    <div className="space-y-6">
      {/* Back link */}
      <Link
        href="/scripts"
        className="inline-flex items-center gap-2 text-sm text-zinc-500 hover:text-zinc-700 dark:text-zinc-400 dark:hover:text-zinc-300"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Scripts
      </Link>

      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <Input
              value={formData.name}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, name: e.target.value }))
              }
              className="max-w-md text-xl font-bold"
              placeholder="Script name"
            />
            {hasUnsavedChanges && (
              <span className="text-xs text-yellow-600 dark:text-yellow-400">
                Unsaved changes
              </span>
            )}
            {saveStatus === 'saved' && (
              <span className="flex items-center gap-1 text-xs text-green-600 dark:text-green-400">
                <CheckCircle2 className="h-3 w-3" />
                Saved
              </span>
            )}
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-zinc-500">
            <span>Session: {script.session.name}</span>
            <span className="flex items-center gap-1">
              <Clock className="h-4 w-4" />
              Updated {formatDistanceToNow(new Date(script.updatedAt), { addSuffix: true })}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="primary"
            onClick={handleRun}
            leftIcon={<Play className="h-4 w-4" />}
          >
            Run
          </Button>
          <Button
            variant="secondary"
            onClick={handleSave}
            isLoading={isSaving}
            disabled={!hasUnsavedChanges}
            leftIcon={<Save className="h-4 w-4" />}
          >
            Save
          </Button>
          <Button
            variant="ghost"
            onClick={handleDelete}
            className="text-red-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-400">
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-4">
        {/* Script Details */}
        <Card className="lg:col-span-1">
          <CardHeader>Details</CardHeader>
          <CardBody className="space-y-4">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                Description
              </label>
              <textarea
                value={formData.description}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, description: e.target.value }))
                }
                placeholder="What does this script do?"
                rows={4}
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm placeholder-zinc-400 transition-colors focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder-zinc-500"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                Session
              </label>
              <Link
                href={`/sessions/${script.session.id}`}
                className="block rounded-lg border border-zinc-200 p-3 transition-colors hover:border-blue-500 dark:border-zinc-700"
              >
                <p className="font-medium text-zinc-900 dark:text-zinc-100">
                  {script.session.name}
                </p>
                <p className="text-xs text-zinc-500">
                  {script.session.browserType} ({script.session.headless ? 'headless' : 'visible'})
                </p>
              </Link>
            </div>

            <div className="border-t border-zinc-200 pt-4 dark:border-zinc-700">
              <p className="text-xs text-zinc-400">
                Created {formatDistanceToNow(new Date(script.createdAt), { addSuffix: true })}
              </p>
            </div>
          </CardBody>
        </Card>

        {/* Code Editor with NL Features */}
        <div className="lg:col-span-3">
          <NLCodeEditor
            value={formData.code}
            onChange={(value) =>
              setFormData((prev) => ({ ...prev, code: value }))
            }
            language="javascript"
            height="600px"
            showToolbar
            onRun={handleRun}
            sessionId={script.sessionId}
            nlPlaceholder="Describe what automation you want to add..."
          />
        </div>
      </div>

      {/* Keyboard shortcuts hint */}
      <div className="text-center text-xs text-zinc-400">
        Press <kbd className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono dark:bg-zinc-800">Cmd+S</kbd> or{' '}
        <kbd className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono dark:bg-zinc-800">Ctrl+S</kbd> to save
      </div>
    </div>
  );
}
