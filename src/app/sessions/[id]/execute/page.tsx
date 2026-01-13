'use client';

import { useState, useEffect, useCallback, use } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Play,
  Square,
  RefreshCw,
  FileCode2,
  CheckCircle2,
  XCircle,
  Loader2,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader, CardBody } from '@/components/ui/Card';
import { BrowserPreview } from '@/components/BrowserPreview';
import { ExecutionLogs, LogEntry } from '@/components/ExecutionLogs';

interface Script {
  id: string;
  name: string;
  description: string | null;
}

interface Session {
  id: string;
  name: string;
  browserType: string;
  headless: boolean;
  scripts: Script[];
}

interface PageProps {
  params: Promise<{ id: string }>;
}

export default function ExecuteSessionPage({ params }: PageProps) {
  const { id: sessionId } = use(params);
  const router = useRouter();

  const [session, setSession] = useState<Session | null>(null);
  const [selectedScriptId, setSelectedScriptId] = useState<string>('');
  const [isLoading, setIsLoading] = useState(true);
  const [isExecuting, setIsExecuting] = useState(false);
  const [executionId, setExecutionId] = useState<string | null>(null);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [executionStatus, setExecutionStatus] = useState<'idle' | 'running' | 'completed' | 'failed'>('idle');
  const [screenshotUrl, setScreenshotUrl] = useState<string | null>(null);

  // Fetch session data
  useEffect(() => {
    async function fetchSession() {
      try {
        const response = await fetch(`/api/sessions/${sessionId}`);
        const result = await response.json();
        if (result.success) {
          setSession(result.data);
          if (result.data.scripts.length > 0) {
            setSelectedScriptId(result.data.scripts[0].id);
          }
        }
      } catch (error) {
        console.error('Failed to fetch session:', error);
      } finally {
        setIsLoading(false);
      }
    }
    fetchSession();
  }, [sessionId]);

  // Subscribe to execution logs via SSE
  useEffect(() => {
    if (!executionId) return;

    const eventSource = new EventSource(`/api/stream?executionId=${executionId}`);

    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);

        if (data.type === 'log') {
          const logEntry: LogEntry = {
            id: `${Date.now()}-${Math.random()}`,
            timestamp: new Date(data.timestamp),
            level: data.level,
            message: data.message,
          };
          setLogs((prev) => [...prev, logEntry]);
        } else if (data.type === 'screenshot') {
          setScreenshotUrl(`data:image/png;base64,${data.data}`);
        } else if (data.type === 'complete') {
          setExecutionStatus(data.status === 'success' ? 'completed' : 'failed');
          setIsExecuting(false);
          eventSource.close();
        }
      } catch (error) {
        console.error('Failed to parse SSE event:', error);
      }
    };

    eventSource.onerror = () => {
      console.error('SSE connection error');
      eventSource.close();
      setIsExecuting(false);
    };

    return () => {
      eventSource.close();
    };
  }, [executionId]);

  // Start execution
  const handleExecute = useCallback(async () => {
    if (!selectedScriptId) return;

    setIsExecuting(true);
    setExecutionStatus('running');
    setLogs([]);
    setScreenshotUrl(null);

    try {
      const response = await fetch('/api/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scriptId: selectedScriptId,
          sessionId: sessionId,
        }),
      });

      const result = await response.json();
      if (result.success) {
        setExecutionId(result.data.id);
      } else {
        setExecutionStatus('failed');
        setIsExecuting(false);
        setLogs([{
          id: 'error',
          timestamp: new Date(),
          level: 'error',
          message: result.error || 'Failed to start execution',
        }]);
      }
    } catch (error) {
      setExecutionStatus('failed');
      setIsExecuting(false);
      setLogs([{
        id: 'error',
        timestamp: new Date(),
        level: 'error',
        message: 'Failed to start execution',
      }]);
    }
  }, [selectedScriptId, sessionId]);

  // Clear logs
  const handleClearLogs = useCallback(() => {
    setLogs([]);
    setExecutionStatus('idle');
    setScreenshotUrl(null);
    setExecutionId(null);
  }, []);

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    );
  }

  if (!session) {
    return (
      <div className="text-center">
        <p className="text-zinc-500">Session not found</p>
        <Link href="/sessions" className="mt-4 inline-block">
          <Button variant="primary">Back to Sessions</Button>
        </Link>
      </div>
    );
  }

  const selectedScript = session.scripts.find((s) => s.id === selectedScriptId);

  return (
    <div className="space-y-6">
      {/* Back link */}
      <Link
        href={`/sessions/${sessionId}`}
        className="inline-flex items-center gap-2 text-sm text-zinc-500 hover:text-zinc-700 dark:text-zinc-400 dark:hover:text-zinc-300"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to {session.name}
      </Link>

      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-100">
            Execute Session
          </h1>
          <p className="mt-1 text-zinc-500 dark:text-zinc-400">
            {session.name} - {session.browserType} ({session.headless ? 'headless' : 'visible'})
          </p>
        </div>

        <div className="flex items-center gap-2">
          {executionStatus !== 'idle' && (
            <div className="flex items-center gap-2 rounded-lg bg-zinc-100 px-3 py-1.5 dark:bg-zinc-800">
              {executionStatus === 'running' ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
                  <span className="text-sm font-medium text-blue-600">Running...</span>
                </>
              ) : executionStatus === 'completed' ? (
                <>
                  <CheckCircle2 className="h-4 w-4 text-green-600" />
                  <span className="text-sm font-medium text-green-600">Completed</span>
                </>
              ) : (
                <>
                  <XCircle className="h-4 w-4 text-red-600" />
                  <span className="text-sm font-medium text-red-600">Failed</span>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Script Selection and Execute Button */}
      <Card>
        <CardBody className="flex flex-col gap-4 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label className="mb-1.5 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
              Select Script
            </label>
            <select
              value={selectedScriptId}
              onChange={(e) => setSelectedScriptId(e.target.value)}
              disabled={isExecuting || session.scripts.length === 0}
              className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
            >
              {session.scripts.length === 0 ? (
                <option value="">No scripts available</option>
              ) : (
                session.scripts.map((script) => (
                  <option key={script.id} value={script.id}>
                    {script.name}
                  </option>
                ))
              )}
            </select>
            {selectedScript?.description && (
              <p className="mt-1 text-xs text-zinc-500">{selectedScript.description}</p>
            )}
          </div>

          <div className="flex gap-2">
            {isExecuting ? (
              <Button variant="danger" disabled>
                <Square className="mr-2 h-4 w-4" />
                Stop
              </Button>
            ) : (
              <Button
                variant="primary"
                onClick={handleExecute}
                disabled={!selectedScriptId}
                leftIcon={<Play className="h-4 w-4" />}
              >
                Execute
              </Button>
            )}
            <Button
              variant="secondary"
              onClick={handleClearLogs}
              disabled={logs.length === 0}
              leftIcon={<RefreshCw className="h-4 w-4" />}
            >
              Clear
            </Button>
          </div>
        </CardBody>
      </Card>

      {/* Execution View */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Browser Preview */}
        <div>
          <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold text-zinc-900 dark:text-zinc-100">
            Browser Preview
          </h2>
          <BrowserPreview
            screenshotUrl={screenshotUrl}
            isLoading={isExecuting}
            className="h-[500px]"
          />
        </div>

        {/* Execution Logs */}
        <div>
          <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold text-zinc-900 dark:text-zinc-100">
            Execution Logs
          </h2>
          <ExecutionLogs
            logs={logs}
            onClear={handleClearLogs}
            maxHeight="500px"
            autoScroll
          />
        </div>
      </div>

      {/* No Scripts Warning */}
      {session.scripts.length === 0 && (
        <Card className="border-yellow-200 bg-yellow-50 dark:border-yellow-900 dark:bg-yellow-950">
          <CardBody className="flex items-center gap-4">
            <div className="rounded-lg bg-yellow-100 p-2 dark:bg-yellow-900">
              <FileCode2 className="h-5 w-5 text-yellow-600" />
            </div>
            <div className="flex-1">
              <p className="font-medium text-yellow-900 dark:text-yellow-100">
                No scripts available
              </p>
              <p className="text-sm text-yellow-700 dark:text-yellow-300">
                Create a script for this session to start executing automations.
              </p>
            </div>
            <Link href={`/scripts/new?sessionId=${sessionId}`}>
              <Button variant="primary" size="sm">
                Create Script
              </Button>
            </Link>
          </CardBody>
        </Card>
      )}
    </div>
  );
}
