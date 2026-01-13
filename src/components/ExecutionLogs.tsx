'use client';

import React, { useRef, useEffect, useState, useCallback } from 'react';
import { format } from 'date-fns';
import {
  Download,
  Trash2,
  Pause,
  Play,
  Search,
  Filter,
  ArrowDown,
} from 'lucide-react';
import { Button } from './ui/Button';
import { Input } from './ui/Input';

type LogLevel = 'info' | 'warn' | 'error' | 'debug' | 'success';

interface LogEntry {
  id: string;
  timestamp: Date;
  level: LogLevel;
  message: string;
  metadata?: Record<string, unknown>;
}

interface ExecutionLogsProps {
  logs: LogEntry[];
  onClear?: () => void;
  maxHeight?: string;
  showTimestamps?: boolean;
  showLevelFilter?: boolean;
  showSearch?: boolean;
  autoScroll?: boolean;
  className?: string;
}

const levelStyles: Record<LogLevel, { bg: string; text: string; label: string }> = {
  info: {
    bg: 'bg-blue-500/10',
    text: 'text-blue-500',
    label: 'INFO',
  },
  warn: {
    bg: 'bg-yellow-500/10',
    text: 'text-yellow-500',
    label: 'WARN',
  },
  error: {
    bg: 'bg-red-500/10',
    text: 'text-red-500',
    label: 'ERROR',
  },
  debug: {
    bg: 'bg-zinc-500/10',
    text: 'text-zinc-500',
    label: 'DEBUG',
  },
  success: {
    bg: 'bg-green-500/10',
    text: 'text-green-500',
    label: 'SUCCESS',
  },
};

function ExecutionLogs({
  logs,
  onClear,
  maxHeight = '400px',
  showTimestamps = true,
  showLevelFilter = true,
  showSearch = true,
  autoScroll: initialAutoScroll = true,
  className = '',
}: ExecutionLogsProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [autoScroll, setAutoScroll] = useState(initialAutoScroll);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLevels, setSelectedLevels] = useState<Set<LogLevel>>(
    new Set(['info', 'warn', 'error', 'debug', 'success'])
  );
  const [showFilters, setShowFilters] = useState(false);

  // Auto-scroll to bottom when new logs arrive
  useEffect(() => {
    if (autoScroll && containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
    }
  }, [logs, autoScroll]);

  // Handle manual scroll
  const handleScroll = useCallback(() => {
    if (!containerRef.current) return;

    const { scrollTop, scrollHeight, clientHeight } = containerRef.current;
    const isAtBottom = scrollHeight - scrollTop - clientHeight < 50;

    if (!isAtBottom && autoScroll) {
      setAutoScroll(false);
    }
  }, [autoScroll]);

  const scrollToBottom = useCallback(() => {
    if (containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
      setAutoScroll(true);
    }
  }, []);

  const toggleLevel = useCallback((level: LogLevel) => {
    setSelectedLevels((prev) => {
      const next = new Set(prev);
      if (next.has(level)) {
        next.delete(level);
      } else {
        next.add(level);
      }
      return next;
    });
  }, []);

  const handleDownload = useCallback(() => {
    const content = logs
      .map(
        (log) =>
          `[${format(log.timestamp, 'yyyy-MM-dd HH:mm:ss.SSS')}] [${log.level.toUpperCase()}] ${log.message}`
      )
      .join('\n');

    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `logs-${format(new Date(), 'yyyy-MM-dd-HHmmss')}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, [logs]);

  // Filter logs
  const filteredLogs = logs.filter((log) => {
    if (!selectedLevels.has(log.level)) return false;
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      return log.message.toLowerCase().includes(query);
    }
    return true;
  });

  return (
    <div
      className={`flex flex-col rounded-lg border border-zinc-200 bg-zinc-950 dark:border-zinc-800 ${className}`}
    >
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 px-3 py-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-zinc-400">
            {filteredLogs.length} / {logs.length} entries
          </span>

          {showLevelFilter && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowFilters(!showFilters)}
              className="h-7 px-2 text-zinc-400 hover:text-zinc-200"
            >
              <Filter className="mr-1 h-3 w-3" />
              Filter
            </Button>
          )}
        </div>

        <div className="flex items-center gap-1">
          {showSearch && (
            <div className="relative">
              <Search className="absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-zinc-500" />
              <input
                type="text"
                placeholder="Search logs..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-7 w-40 rounded border border-zinc-800 bg-zinc-900 pl-7 pr-2 text-xs text-zinc-300 placeholder-zinc-600 focus:border-zinc-700 focus:outline-none"
              />
            </div>
          )}

          <Button
            variant="ghost"
            size="sm"
            onClick={() => setAutoScroll(!autoScroll)}
            className={`h-7 w-7 p-0 ${autoScroll ? 'text-green-500' : 'text-zinc-400'}`}
            title={autoScroll ? 'Pause auto-scroll' : 'Resume auto-scroll'}
          >
            {autoScroll ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
          </Button>

          <Button
            variant="ghost"
            size="sm"
            onClick={scrollToBottom}
            className="h-7 w-7 p-0 text-zinc-400 hover:text-zinc-200"
            title="Scroll to bottom"
          >
            <ArrowDown className="h-3 w-3" />
          </Button>

          <Button
            variant="ghost"
            size="sm"
            onClick={handleDownload}
            className="h-7 w-7 p-0 text-zinc-400 hover:text-zinc-200"
            title="Download logs"
          >
            <Download className="h-3 w-3" />
          </Button>

          {onClear && (
            <Button
              variant="ghost"
              size="sm"
              onClick={onClear}
              className="h-7 w-7 p-0 text-zinc-400 hover:text-red-400"
              title="Clear logs"
            >
              <Trash2 className="h-3 w-3" />
            </Button>
          )}
        </div>
      </div>

      {/* Level filters */}
      {showFilters && showLevelFilter && (
        <div className="flex flex-wrap items-center gap-2 border-b border-zinc-800 px-3 py-2">
          {(Object.keys(levelStyles) as LogLevel[]).map((level) => (
            <button
              key={level}
              onClick={() => toggleLevel(level)}
              className={`rounded px-2 py-0.5 text-xs font-medium transition-opacity ${levelStyles[level].bg} ${levelStyles[level].text} ${
                selectedLevels.has(level) ? 'opacity-100' : 'opacity-40'
              }`}
            >
              {levelStyles[level].label}
            </button>
          ))}
        </div>
      )}

      {/* Log entries */}
      <div
        ref={containerRef}
        onScroll={handleScroll}
        className="overflow-auto font-mono text-xs"
        style={{ maxHeight }}
      >
        {filteredLogs.length === 0 ? (
          <div className="flex items-center justify-center py-12 text-zinc-500">
            {logs.length === 0 ? 'No logs yet' : 'No logs match your filters'}
          </div>
        ) : (
          <div className="divide-y divide-zinc-800/50">
            {filteredLogs.map((log) => (
              <div
                key={log.id}
                className="flex items-start gap-3 px-3 py-1.5 hover:bg-zinc-900/50"
              >
                {showTimestamps && (
                  <span className="shrink-0 text-zinc-600">
                    {format(log.timestamp, 'HH:mm:ss.SSS')}
                  </span>
                )}
                <span
                  className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium ${levelStyles[log.level].bg} ${levelStyles[log.level].text}`}
                >
                  {levelStyles[log.level].label}
                </span>
                <span className="flex-1 break-all text-zinc-300">
                  {log.message}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export { ExecutionLogs };
export type { ExecutionLogsProps, LogEntry, LogLevel };
