'use client';

import React from 'react';
import { format, formatDistanceToNow } from 'date-fns';
import {
  MonitorPlay,
  Clock,
  CheckCircle2,
  XCircle,
  Loader2,
  MoreVertical,
  Play,
  Square,
  Trash2,
  ExternalLink,
} from 'lucide-react';
import { Button } from './ui/Button';
import { Card, CardBody } from './ui/Card';

type SessionStatus = 'running' | 'completed' | 'failed' | 'idle' | 'paused';

interface Session {
  id: string;
  name: string;
  status: SessionStatus;
  scriptName?: string;
  startedAt?: Date;
  endedAt?: Date;
  duration?: number; // in seconds
  screenshotUrl?: string;
  currentUrl?: string;
  stepsCompleted?: number;
  totalSteps?: number;
}

interface SessionCardProps {
  session: Session;
  onStart?: () => void;
  onStop?: () => void;
  onDelete?: () => void;
  onView?: () => void;
  onClick?: () => void;
  showActions?: boolean;
  compact?: boolean;
  className?: string;
}

const statusConfig: Record<
  SessionStatus,
  { icon: React.ReactNode; label: string; color: string; bg: string }
> = {
  running: {
    icon: <Loader2 className="h-4 w-4 animate-spin" />,
    label: 'Running',
    color: 'text-blue-600',
    bg: 'bg-blue-500/10',
  },
  completed: {
    icon: <CheckCircle2 className="h-4 w-4" />,
    label: 'Completed',
    color: 'text-green-600',
    bg: 'bg-green-500/10',
  },
  failed: {
    icon: <XCircle className="h-4 w-4" />,
    label: 'Failed',
    color: 'text-red-600',
    bg: 'bg-red-500/10',
  },
  idle: {
    icon: <MonitorPlay className="h-4 w-4" />,
    label: 'Idle',
    color: 'text-zinc-500',
    bg: 'bg-zinc-500/10',
  },
  paused: {
    icon: <Clock className="h-4 w-4" />,
    label: 'Paused',
    color: 'text-yellow-600',
    bg: 'bg-yellow-500/10',
  },
};

function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (mins < 60) return `${mins}m ${secs}s`;
  const hours = Math.floor(mins / 60);
  const remainingMins = mins % 60;
  return `${hours}h ${remainingMins}m`;
}

function SessionCard({
  session,
  onStart,
  onStop,
  onDelete,
  onView,
  onClick,
  showActions = true,
  compact = false,
  className = '',
}: SessionCardProps) {
  const status = statusConfig[session.status];
  const [showMenu, setShowMenu] = React.useState(false);

  return (
    <Card
      className={`cursor-pointer transition-shadow hover:shadow-md ${className}`}
      onClick={onClick}
    >
      <CardBody className={compact ? 'p-3' : 'p-4'}>
        <div className="flex items-start justify-between gap-4">
          {/* Left section */}
          <div className="flex items-start gap-3">
            {/* Screenshot thumbnail */}
            {!compact && session.screenshotUrl && (
              <div className="h-16 w-24 shrink-0 overflow-hidden rounded-lg border border-zinc-200 bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-800">
                <img
                  src={session.screenshotUrl}
                  alt="Session preview"
                  className="h-full w-full object-cover"
                />
              </div>
            )}

            {/* Session info */}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <h3 className="truncate font-medium text-zinc-900 dark:text-zinc-100">
                  {session.name}
                </h3>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${status.bg} ${status.color}`}
                >
                  {status.icon}
                  {status.label}
                </span>
              </div>

              {session.scriptName && (
                <p className="mt-0.5 truncate text-sm text-zinc-500 dark:text-zinc-400">
                  Script: {session.scriptName}
                </p>
              )}

              {session.currentUrl && (
                <p className="mt-0.5 truncate text-xs text-zinc-400 dark:text-zinc-500">
                  {session.currentUrl}
                </p>
              )}

              {/* Progress bar for running sessions */}
              {session.status === 'running' &&
                session.stepsCompleted !== undefined &&
                session.totalSteps !== undefined && (
                  <div className="mt-2">
                    <div className="flex items-center justify-between text-xs text-zinc-500">
                      <span>Progress</span>
                      <span>
                        {session.stepsCompleted}/{session.totalSteps} steps
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                      <div
                        className="h-full rounded-full bg-blue-600 transition-all duration-300"
                        style={{
                          width: `${(session.stepsCompleted / session.totalSteps) * 100}%`,
                        }}
                      />
                    </div>
                  </div>
                )}

              {/* Meta info */}
              <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-zinc-500 dark:text-zinc-400">
                {session.startedAt && (
                  <span className="flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    {session.status === 'running'
                      ? `Started ${formatDistanceToNow(session.startedAt, { addSuffix: true })}`
                      : format(session.startedAt, 'MMM d, HH:mm')}
                  </span>
                )}
                {session.duration !== undefined && session.status !== 'running' && (
                  <span>Duration: {formatDuration(session.duration)}</span>
                )}
              </div>
            </div>
          </div>

          {/* Actions */}
          {showActions && (
            <div className="relative shrink-0">
              <Button
                variant="ghost"
                size="sm"
                className="h-8 w-8 p-0"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowMenu(!showMenu);
                }}
              >
                <MoreVertical className="h-4 w-4" />
              </Button>

              {showMenu && (
                <>
                  <div
                    className="fixed inset-0 z-10"
                    onClick={(e) => {
                      e.stopPropagation();
                      setShowMenu(false);
                    }}
                  />
                  <div className="absolute right-0 top-full z-20 mt-1 min-w-[140px] overflow-hidden rounded-lg border border-zinc-200 bg-white py-1 shadow-lg dark:border-zinc-800 dark:bg-zinc-900">
                    {session.status === 'idle' && onStart && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onStart();
                          setShowMenu(false);
                        }}
                        className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
                      >
                        <Play className="h-4 w-4" />
                        Start
                      </button>
                    )}
                    {session.status === 'running' && onStop && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onStop();
                          setShowMenu(false);
                        }}
                        className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
                      >
                        <Square className="h-4 w-4" />
                        Stop
                      </button>
                    )}
                    {onView && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onView();
                          setShowMenu(false);
                        }}
                        className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
                      >
                        <ExternalLink className="h-4 w-4" />
                        View Details
                      </button>
                    )}
                    {onDelete && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onDelete();
                          setShowMenu(false);
                        }}
                        className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950"
                      >
                        <Trash2 className="h-4 w-4" />
                        Delete
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </CardBody>
    </Card>
  );
}

export { SessionCard };
export type { SessionCardProps, Session, SessionStatus };
