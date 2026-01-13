'use client';

import React, { useState, useCallback, useEffect, useRef } from 'react';
import { format, formatDistanceToNow } from 'date-fns';
import {
  Search,
  Filter,
  Calendar,
  Copy,
  Trash2,
  Play,
  Check,
  X,
  ChevronDown,
  Loader2,
  Clock,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { Button } from '../ui/Button';

/**
 * Represents a single NL command entry
 */
export interface NLCommand {
  id: string;
  input: string;
  generatedCode: string | null;
  sessionId: string | null;
  session?: {
    id: string;
    name: string;
  } | null;
  executedAt: string | null;
  successful: boolean | null;
  createdAt: string;
}

export interface CommandHistoryProps {
  /** Callback when a command is selected */
  onSelectCommand: (command: NLCommand) => void;
  /** Filter by session ID */
  sessionId?: string;
  /** Additional CSS classes */
  className?: string;
  /** Maximum height for the list */
  maxHeight?: string;
}

type SuccessFilter = 'all' | 'success' | 'failure';
type DateFilter = 'all' | 'today' | 'week' | 'month';

/**
 * CommandHistory Component
 *
 * A searchable, filterable list of past NL commands.
 * Supports re-running commands, copying generated code, and pagination.
 */
function CommandHistory({
  onSelectCommand,
  sessionId,
  className = '',
  maxHeight = '500px',
}: CommandHistoryProps) {
  // State
  const [commands, setCommands] = useState<NLCommand[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [successFilter, setSuccessFilter] = useState<SuccessFilter>('all');
  const [dateFilter, setDateFilter] = useState<DateFilter>('all');
  const [showFilters, setShowFilters] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [offset, setOffset] = useState(0);
  const [total, setTotal] = useState(0);
  const limit = 20;

  // Refs
  const containerRef = useRef<HTMLDivElement>(null);
  const searchTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  /**
   * Fetch commands from API
   */
  const fetchCommands = useCallback(async (newOffset = 0, append = false) => {
    try {
      setIsLoading(true);
      setError(null);

      const params = new URLSearchParams({
        limit: limit.toString(),
        offset: newOffset.toString(),
      });

      if (searchQuery) {
        params.set('search', searchQuery);
      }

      if (sessionId) {
        params.set('sessionId', sessionId);
      }

      if (successFilter !== 'all') {
        params.set('successful', successFilter === 'success' ? 'true' : 'false');
      }

      const response = await fetch(`/api/nl/history?${params.toString()}`);

      if (!response.ok) {
        throw new Error('Failed to fetch command history');
      }

      const data = await response.json();

      setCommands((prev) => append ? [...prev, ...data.commands] : data.commands);
      setTotal(data.total);
      setHasMore(data.hasMore);
      setOffset(newOffset);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load history');
    } finally {
      setIsLoading(false);
    }
  }, [searchQuery, sessionId, successFilter]);

  // Initial fetch and refetch on filter changes
  useEffect(() => {
    fetchCommands(0);
  }, [fetchCommands]);

  // Debounced search
  useEffect(() => {
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }

    searchTimeoutRef.current = setTimeout(() => {
      fetchCommands(0);
    }, 300);

    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, [searchQuery, fetchCommands]);

  /**
   * Load more commands
   */
  const loadMore = useCallback(() => {
    if (!isLoading && hasMore) {
      fetchCommands(offset + limit, true);
    }
  }, [isLoading, hasMore, offset, fetchCommands]);

  /**
   * Copy code to clipboard
   */
  const handleCopy = useCallback(async (command: NLCommand) => {
    if (!command.generatedCode) return;

    try {
      await navigator.clipboard.writeText(command.generatedCode);
      setCopiedId(command.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  }, []);

  /**
   * Delete a command
   */
  const handleDelete = useCallback(async (commandId: string) => {
    // Note: The current API doesn't support single-item delete
    // This would need to be added to the API
    // For now, we'll just remove it from the local state
    setCommands((prev) => prev.filter((c) => c.id !== commandId));
    setTotal((prev) => prev - 1);
  }, []);

  /**
   * Filter commands by date
   */
  const getFilteredCommands = useCallback(() => {
    if (dateFilter === 'all') return commands;

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const weekAgo = new Date(startOfToday.getTime() - 7 * 24 * 60 * 60 * 1000);
    const monthAgo = new Date(startOfToday.getTime() - 30 * 24 * 60 * 60 * 1000);

    return commands.filter((command) => {
      const createdAt = new Date(command.createdAt);
      switch (dateFilter) {
        case 'today':
          return createdAt >= startOfToday;
        case 'week':
          return createdAt >= weekAgo;
        case 'month':
          return createdAt >= monthAgo;
        default:
          return true;
      }
    });
  }, [commands, dateFilter]);

  const filteredCommands = getFilteredCommands();

  /**
   * Format timestamp for display
   */
  const formatTimestamp = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const dayInMs = 24 * 60 * 60 * 1000;

    if (diff < dayInMs) {
      return formatDistanceToNow(date, { addSuffix: true });
    } else if (diff < 7 * dayInMs) {
      return format(date, 'EEEE \'at\' h:mm a');
    } else {
      return format(date, 'MMM d, yyyy');
    }
  };

  /**
   * Truncate code for preview
   */
  const truncateCode = (code: string, maxLength = 100) => {
    if (code.length <= maxLength) return code;
    return code.slice(0, maxLength) + '...';
  };

  return (
    <div className={`flex flex-col rounded-lg border border-zinc-200 bg-white dark:border-zinc-700 dark:bg-zinc-900 ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-3 dark:border-zinc-700">
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 text-zinc-500" />
          <span className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
            Command History
          </span>
          <span className="rounded bg-zinc-100 px-1.5 py-0.5 text-xs text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
            {total}
          </span>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setShowFilters(!showFilters)}
          className="h-8"
        >
          <Filter className="mr-1 h-3.5 w-3.5" />
          Filters
          <ChevronDown className={`ml-1 h-3.5 w-3.5 transition-transform ${showFilters ? 'rotate-180' : ''}`} />
        </Button>
      </div>

      {/* Search and filters */}
      <div className="border-b border-zinc-200 px-4 py-3 dark:border-zinc-700">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input
            type="text"
            placeholder="Search commands..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-lg border border-zinc-200 bg-white py-2 pl-9 pr-4 text-sm text-zinc-900 placeholder-zinc-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:placeholder-zinc-500"
          />
        </div>

        {showFilters && (
          <div className="mt-3 flex flex-wrap items-center gap-3">
            {/* Success filter */}
            <div className="flex items-center gap-2">
              <span className="text-xs text-zinc-500 dark:text-zinc-400">Status:</span>
              <div className="flex rounded-lg border border-zinc-200 dark:border-zinc-700">
                {(['all', 'success', 'failure'] as SuccessFilter[]).map((filter) => (
                  <button
                    key={filter}
                    onClick={() => setSuccessFilter(filter)}
                    className={`px-3 py-1 text-xs font-medium transition-colors first:rounded-l-lg last:rounded-r-lg ${
                      successFilter === filter
                        ? 'bg-blue-600 text-white'
                        : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800'
                    }`}
                  >
                    {filter === 'all' ? 'All' : filter === 'success' ? 'Success' : 'Failed'}
                  </button>
                ))}
              </div>
            </div>

            {/* Date filter */}
            <div className="flex items-center gap-2">
              <Calendar className="h-3.5 w-3.5 text-zinc-500" />
              <select
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value as DateFilter)}
                className="rounded-lg border border-zinc-200 bg-white px-2 py-1 text-xs text-zinc-900 focus:border-blue-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
              >
                <option value="all">All time</option>
                <option value="today">Today</option>
                <option value="week">Past week</option>
                <option value="month">Past month</option>
              </select>
            </div>
          </div>
        )}
      </div>

      {/* Commands list */}
      <div
        ref={containerRef}
        className="flex-1 overflow-y-auto"
        style={{ maxHeight }}
      >
        {isLoading && commands.length === 0 ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-zinc-400" />
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <AlertCircle className="mb-2 h-8 w-8 text-red-500" />
            <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => fetchCommands(0)}
              className="mt-2"
            >
              Retry
            </Button>
          </div>
        ) : filteredCommands.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <Clock className="mb-2 h-8 w-8 text-zinc-400" />
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              {searchQuery ? 'No commands match your search' : 'No command history yet'}
            </p>
            <p className="mt-1 text-xs text-zinc-400 dark:text-zinc-500">
              {searchQuery ? 'Try a different search term' : 'Run some NL commands to see them here'}
            </p>
          </div>
        ) : (
          <>
            <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {filteredCommands.map((command) => (
                <li
                  key={command.id}
                  className="group relative hover:bg-zinc-50 dark:hover:bg-zinc-800/50"
                >
                  <button
                    onClick={() => onSelectCommand(command)}
                    className="w-full px-4 py-3 text-left focus:bg-zinc-50 focus:outline-none dark:focus:bg-zinc-800/50"
                  >
                    {/* Input */}
                    <div className="flex items-start justify-between">
                      <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                        {command.input}
                      </p>
                      {/* Status badge */}
                      {command.successful !== null && (
                        <span
                          className={`ml-2 flex-shrink-0 rounded px-1.5 py-0.5 text-xs font-medium ${
                            command.successful
                              ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
                              : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
                          }`}
                        >
                          {command.successful ? (
                            <CheckCircle2 className="inline-block h-3 w-3" />
                          ) : (
                            <X className="inline-block h-3 w-3" />
                          )}
                        </span>
                      )}
                    </div>

                    {/* Generated code preview */}
                    {command.generatedCode && (
                      <pre className="mt-1 overflow-hidden text-ellipsis whitespace-nowrap rounded bg-zinc-100 px-2 py-1 font-mono text-xs text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
                        {truncateCode(command.generatedCode)}
                      </pre>
                    )}

                    {/* Metadata */}
                    <div className="mt-2 flex items-center gap-3 text-xs text-zinc-500 dark:text-zinc-400">
                      <span>{formatTimestamp(command.createdAt)}</span>
                      {command.session && (
                        <span className="rounded bg-zinc-100 px-1.5 py-0.5 dark:bg-zinc-800">
                          {command.session.name}
                        </span>
                      )}
                    </div>
                  </button>

                  {/* Actions */}
                  <div className="absolute right-2 top-2 flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectCommand(command);
                      }}
                      className="rounded p-1.5 text-zinc-400 hover:bg-zinc-200 hover:text-blue-600 dark:hover:bg-zinc-700 dark:hover:text-blue-400"
                      title="Re-run command"
                    >
                      <Play className="h-3.5 w-3.5" />
                    </button>
                    {command.generatedCode && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleCopy(command);
                        }}
                        className="rounded p-1.5 text-zinc-400 hover:bg-zinc-200 hover:text-zinc-600 dark:hover:bg-zinc-700 dark:hover:text-zinc-300"
                        title="Copy code"
                      >
                        {copiedId === command.id ? (
                          <Check className="h-3.5 w-3.5 text-green-500" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>
                    )}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDelete(command.id);
                      }}
                      className="rounded p-1.5 text-zinc-400 hover:bg-red-100 hover:text-red-600 dark:hover:bg-red-900/30 dark:hover:text-red-400"
                      title="Delete command"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>

            {/* Load more */}
            {hasMore && (
              <div className="px-4 py-3">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={loadMore}
                  isLoading={isLoading}
                  fullWidth
                >
                  Load more
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export { CommandHistory };
