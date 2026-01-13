'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { format, formatDistanceToNow } from 'date-fns';
import {
  Plus,
  Calendar,
  Clock,
  Play,
  Pause,
  Trash2,
  ToggleLeft,
  ToggleRight,
  Loader2,
  FileCode2,
  MonitorPlay,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader, CardBody } from '@/components/ui/Card';
import { Modal } from '@/components/ui/Modal';
import { ScheduleForm, ScheduleConfig } from '@/components/ScheduleForm';

interface Schedule {
  id: string;
  cronExpr: string;
  enabled: boolean;
  lastRun: string | null;
  nextRun: string | null;
  sessionId: string;
  scriptId: string;
  createdAt: string;
  session: {
    id: string;
    name: string;
  };
  script: {
    id: string;
    name: string;
  };
}

interface Session {
  id: string;
  name: string;
}

interface Script {
  id: string;
  name: string;
  sessionId: string;
}

export default function SchedulerPage() {
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [scripts, setScripts] = useState<Script[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);

  // Create form state
  const [selectedSessionId, setSelectedSessionId] = useState('');
  const [selectedScriptId, setSelectedScriptId] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Fetch data
  useEffect(() => {
    async function fetchData() {
      try {
        const [schedulesRes, sessionsRes, scriptsRes] = await Promise.all([
          fetch('/api/scheduler'),
          fetch('/api/sessions'),
          fetch('/api/scripts'),
        ]);

        const [schedulesData, sessionsData, scriptsData] = await Promise.all([
          schedulesRes.json(),
          sessionsRes.json(),
          scriptsRes.json(),
        ]);

        if (schedulesData.success) setSchedules(schedulesData.data);
        if (sessionsData.success) setSessions(sessionsData.data);
        if (scriptsData.success) setScripts(scriptsData.data);
      } catch (error) {
        console.error('Failed to fetch data:', error);
      } finally {
        setIsLoading(false);
      }
    }
    fetchData();
  }, []);

  // Filter scripts by selected session
  const filteredScripts = selectedSessionId
    ? scripts.filter((s) => s.sessionId === selectedSessionId)
    : scripts;

  // Reset script selection when session changes
  useEffect(() => {
    if (selectedSessionId && filteredScripts.length > 0) {
      setSelectedScriptId(filteredScripts[0].id);
    } else {
      setSelectedScriptId('');
    }
  }, [selectedSessionId, filteredScripts]);

  // Toggle schedule enabled status
  const handleToggleEnabled = useCallback(async (scheduleId: string, enabled: boolean) => {
    try {
      const response = await fetch(`/api/scheduler/${scheduleId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled: !enabled }),
      });

      if (response.ok) {
        setSchedules((prev) =>
          prev.map((s) =>
            s.id === scheduleId ? { ...s, enabled: !enabled } : s
          )
        );
      }
    } catch (error) {
      console.error('Failed to toggle schedule:', error);
    }
  }, []);

  // Delete schedule
  const handleDelete = useCallback(async (scheduleId: string) => {
    if (!confirm('Are you sure you want to delete this schedule?')) {
      return;
    }

    try {
      const response = await fetch(`/api/scheduler/${scheduleId}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        setSchedules((prev) => prev.filter((s) => s.id !== scheduleId));
      }
    } catch (error) {
      console.error('Failed to delete schedule:', error);
    }
  }, []);

  // Create schedule
  const handleCreateSchedule = useCallback(async (config: ScheduleConfig) => {
    if (!selectedSessionId || !selectedScriptId) {
      setCreateError('Please select a session and script');
      return;
    }

    setIsCreating(true);
    setCreateError(null);

    try {
      const response = await fetch('/api/scheduler', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cronExpr: config.cron,
          enabled: config.enabled,
          sessionId: selectedSessionId,
          scriptId: selectedScriptId,
        }),
      });

      const result = await response.json();

      if (result.success) {
        // Refetch schedules to get the full data with relations
        const schedulesRes = await fetch('/api/scheduler');
        const schedulesData = await schedulesRes.json();
        if (schedulesData.success) {
          setSchedules(schedulesData.data);
        }
        setShowCreateModal(false);
        setSelectedSessionId('');
        setSelectedScriptId('');
      } else {
        setCreateError(result.error || 'Failed to create schedule');
      }
    } catch (error) {
      setCreateError('An unexpected error occurred');
    } finally {
      setIsCreating(false);
    }
  }, [selectedSessionId, selectedScriptId]);

  // Describe cron expression
  const describeCron = (cron: string): string => {
    const parts = cron.split(' ');
    if (parts.length !== 5) return cron;

    const [minute, hour, dayOfMonth, month, dayOfWeek] = parts;

    if (hour === '*' && minute !== '*') {
      return `Every hour at minute ${minute}`;
    }
    if (hour !== '*' && minute === '0' && dayOfWeek === '*' && dayOfMonth === '*') {
      return `Daily at ${hour.padStart(2, '0')}:00`;
    }
    if (dayOfWeek !== '*') {
      const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      return `Every ${days[parseInt(dayOfWeek)]} at ${hour.padStart(2, '0')}:${minute.padStart(2, '0')}`;
    }
    if (dayOfMonth !== '*') {
      return `Monthly on day ${dayOfMonth} at ${hour.padStart(2, '0')}:${minute.padStart(2, '0')}`;
    }

    return cron;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <p className="text-zinc-500 dark:text-zinc-400">
            Automate script execution on a schedule
          </p>
        </div>
        <Button
          variant="primary"
          onClick={() => setShowCreateModal(true)}
          leftIcon={<Plus className="h-4 w-4" />}
        >
          New Schedule
        </Button>
      </div>

      {/* Schedules List */}
      {isLoading ? (
        <div className="flex h-64 items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
        </div>
      ) : schedules.length === 0 ? (
        <Card>
          <CardBody className="py-16 text-center">
            <div className="mb-4 flex justify-center">
              <div className="rounded-full bg-zinc-100 p-4 dark:bg-zinc-800">
                <Calendar className="h-8 w-8 text-zinc-400" />
              </div>
            </div>
            <h3 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
              No schedules yet
            </h3>
            <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
              Create a schedule to automate your scripts.
            </p>
            <Button
              variant="primary"
              className="mt-4"
              onClick={() => setShowCreateModal(true)}
              leftIcon={<Plus className="h-4 w-4" />}
            >
              Create Schedule
            </Button>
          </CardBody>
        </Card>
      ) : (
        <div className="space-y-4">
          {schedules.map((schedule) => (
            <Card key={schedule.id}>
              <CardBody>
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  {/* Schedule Info */}
                  <div className="flex items-start gap-4">
                    <button
                      onClick={() => handleToggleEnabled(schedule.id, schedule.enabled)}
                      className={`mt-1 rounded p-1 transition-colors ${
                        schedule.enabled
                          ? 'text-green-600 hover:bg-green-50 dark:hover:bg-green-950'
                          : 'text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                      }`}
                      title={schedule.enabled ? 'Disable schedule' : 'Enable schedule'}
                    >
                      {schedule.enabled ? (
                        <ToggleRight className="h-6 w-6" />
                      ) : (
                        <ToggleLeft className="h-6 w-6" />
                      )}
                    </button>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold text-zinc-900 dark:text-zinc-100">
                          {schedule.script.name}
                        </h3>
                        <span
                          className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                            schedule.enabled
                              ? 'bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300'
                              : 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400'
                          }`}
                        >
                          {schedule.enabled ? 'Active' : 'Disabled'}
                        </span>
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-3 text-sm text-zinc-500">
                        <span className="flex items-center gap-1">
                          <MonitorPlay className="h-4 w-4" />
                          {schedule.session.name}
                        </span>
                        <span className="flex items-center gap-1">
                          <Clock className="h-4 w-4" />
                          {describeCron(schedule.cronExpr)}
                        </span>
                      </div>

                      <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-zinc-400">
                        {schedule.nextRun && schedule.enabled && (
                          <span>
                            Next run: {format(new Date(schedule.nextRun), 'MMM d, HH:mm')}
                          </span>
                        )}
                        {schedule.lastRun && (
                          <span>
                            Last run: {formatDistanceToNow(new Date(schedule.lastRun), { addSuffix: true })}
                          </span>
                        )}
                        <span className="font-mono">{schedule.cronExpr}</span>
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2">
                    <Link href={`/sessions/${schedule.sessionId}/execute`}>
                      <Button variant="secondary" size="sm">
                        <Play className="mr-1 h-4 w-4" />
                        Run Now
                      </Button>
                    </Link>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDelete(schedule.id)}
                      className="text-red-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </CardBody>
            </Card>
          ))}
        </div>
      )}

      {/* Create Schedule Modal */}
      <Modal
        isOpen={showCreateModal}
        onClose={() => {
          setShowCreateModal(false);
          setSelectedSessionId('');
          setSelectedScriptId('');
          setCreateError(null);
        }}
        title="Create New Schedule"
        size="lg"
      >
        <div className="space-y-6">
          {createError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-400">
              {createError}
            </div>
          )}

          {/* Session & Script Selection */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                Session
              </label>
              {sessions.length === 0 ? (
                <div className="rounded-lg border border-yellow-200 bg-yellow-50 p-3 text-sm dark:border-yellow-900 dark:bg-yellow-950">
                  <p className="text-yellow-800 dark:text-yellow-200">No sessions available</p>
                  <Link href="/sessions/new" className="mt-2 inline-block">
                    <Button variant="primary" size="sm">Create Session</Button>
                  </Link>
                </div>
              ) : (
                <select
                  value={selectedSessionId}
                  onChange={(e) => setSelectedSessionId(e.target.value)}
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

            <div>
              <label className="mb-1.5 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                Script
              </label>
              {filteredScripts.length === 0 ? (
                <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-sm dark:border-zinc-800 dark:bg-zinc-900">
                  <p className="text-zinc-500">
                    {selectedSessionId ? 'No scripts in this session' : 'Select a session first'}
                  </p>
                </div>
              ) : (
                <select
                  value={selectedScriptId}
                  onChange={(e) => setSelectedScriptId(e.target.value)}
                  className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                >
                  <option value="">Select a script</option>
                  {filteredScripts.map((script) => (
                    <option key={script.id} value={script.id}>
                      {script.name}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          {/* Schedule Configuration */}
          {selectedSessionId && selectedScriptId && (
            <ScheduleForm
              onSave={handleCreateSchedule}
              onCancel={() => {
                setShowCreateModal(false);
                setSelectedSessionId('');
                setSelectedScriptId('');
              }}
            />
          )}
        </div>
      </Modal>
    </div>
  );
}
