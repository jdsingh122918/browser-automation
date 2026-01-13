'use client';

import React from 'react';
import { format, formatDistanceToNow } from 'date-fns';
import {
  FileCode2,
  Clock,
  Play,
  Edit,
  Copy,
  Trash2,
  MoreVertical,
  CheckCircle2,
  XCircle,
  Calendar,
} from 'lucide-react';
import { Button } from './ui/Button';
import { Card, CardBody } from './ui/Card';

interface Script {
  id: string;
  name: string;
  description?: string;
  language: 'javascript' | 'typescript' | 'python';
  createdAt: Date;
  updatedAt: Date;
  lastRunAt?: Date;
  lastRunStatus?: 'success' | 'failed';
  totalRuns?: number;
  successRate?: number;
  isScheduled?: boolean;
  tags?: string[];
}

interface ScriptCardProps {
  script: Script;
  onRun?: () => void;
  onEdit?: () => void;
  onDuplicate?: () => void;
  onDelete?: () => void;
  onClick?: () => void;
  showActions?: boolean;
  compact?: boolean;
  className?: string;
}

const languageColors: Record<string, { bg: string; text: string }> = {
  javascript: { bg: 'bg-yellow-500/10', text: 'text-yellow-600' },
  typescript: { bg: 'bg-blue-500/10', text: 'text-blue-600' },
  python: { bg: 'bg-green-500/10', text: 'text-green-600' },
};

function ScriptCard({
  script,
  onRun,
  onEdit,
  onDuplicate,
  onDelete,
  onClick,
  showActions = true,
  compact = false,
  className = '',
}: ScriptCardProps) {
  const [showMenu, setShowMenu] = React.useState(false);
  const lang = languageColors[script.language] || languageColors.javascript;

  return (
    <Card
      className={`cursor-pointer transition-shadow hover:shadow-md ${className}`}
      onClick={onClick}
    >
      <CardBody className={compact ? 'p-3' : 'p-4'}>
        <div className="flex items-start justify-between gap-4">
          {/* Left section */}
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <div className={`rounded-lg p-1.5 ${lang.bg}`}>
                <FileCode2 className={`h-4 w-4 ${lang.text}`} />
              </div>
              <h3 className="truncate font-medium text-zinc-900 dark:text-zinc-100">
                {script.name}
              </h3>
              {script.isScheduled && (
                <span className="flex items-center gap-1 rounded bg-purple-500/10 px-1.5 py-0.5 text-xs font-medium text-purple-600 dark:text-purple-400">
                  <Calendar className="h-3 w-3" />
                  Scheduled
                </span>
              )}
            </div>

            {script.description && (
              <p className="mt-1 line-clamp-2 text-sm text-zinc-500 dark:text-zinc-400">
                {script.description}
              </p>
            )}

            {/* Tags */}
            {script.tags && script.tags.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1">
                {script.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded bg-zinc-100 px-1.5 py-0.5 text-xs text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            )}

            {/* Stats */}
            <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-zinc-500 dark:text-zinc-400">
              <span className={`rounded px-1.5 py-0.5 text-xs font-medium ${lang.bg} ${lang.text}`}>
                {script.language.charAt(0).toUpperCase() + script.language.slice(1)}
              </span>

              {script.lastRunAt && (
                <span className="flex items-center gap-1">
                  {script.lastRunStatus === 'success' ? (
                    <CheckCircle2 className="h-3 w-3 text-green-500" />
                  ) : (
                    <XCircle className="h-3 w-3 text-red-500" />
                  )}
                  Last run: {formatDistanceToNow(script.lastRunAt, { addSuffix: true })}
                </span>
              )}

              {script.totalRuns !== undefined && script.totalRuns > 0 && (
                <span>{script.totalRuns} runs</span>
              )}

              {script.successRate !== undefined && (
                <span
                  className={
                    script.successRate >= 80
                      ? 'text-green-600'
                      : script.successRate >= 50
                        ? 'text-yellow-600'
                        : 'text-red-600'
                  }
                >
                  {script.successRate.toFixed(0)}% success
                </span>
              )}

              <span className="flex items-center gap-1">
                <Clock className="h-3 w-3" />
                Updated {formatDistanceToNow(script.updatedAt, { addSuffix: true })}
              </span>
            </div>
          </div>

          {/* Actions */}
          {showActions && (
            <div className="flex shrink-0 items-center gap-1">
              {onRun && (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={(e) => {
                    e.stopPropagation();
                    onRun();
                  }}
                  className="h-8 px-3"
                >
                  <Play className="mr-1 h-3 w-3" />
                  Run
                </Button>
              )}

              <div className="relative">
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
                      {onEdit && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onEdit();
                            setShowMenu(false);
                          }}
                          className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
                        >
                          <Edit className="h-4 w-4" />
                          Edit
                        </button>
                      )}
                      {onDuplicate && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onDuplicate();
                            setShowMenu(false);
                          }}
                          className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
                        >
                          <Copy className="h-4 w-4" />
                          Duplicate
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
            </div>
          )}
        </div>
      </CardBody>
    </Card>
  );
}

export { ScriptCard };
export type { ScriptCardProps, Script };
