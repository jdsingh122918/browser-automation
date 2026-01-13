'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Plus,
  Search,
  Filter,
  Grid3X3,
  List,
  SlidersHorizontal,
  MonitorPlay,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card, CardBody } from '@/components/ui/Card';
import { SessionCard, Session } from '@/components/SessionCard';

type ViewMode = 'grid' | 'list';
type SortOption = 'newest' | 'oldest' | 'name' | 'scripts';

interface SessionData {
  id: string;
  name: string;
  description: string | null;
  browserType: string;
  headless: boolean;
  createdAt: string;
  updatedAt: string;
  _count: { scripts: number };
}

export default function SessionsPage() {
  const router = useRouter();
  const [sessions, setSessions] = useState<SessionData[]>([]);
  const [filteredSessions, setFilteredSessions] = useState<SessionData[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [showFilters, setShowFilters] = useState(false);
  const [browserFilter, setBrowserFilter] = useState<string>('all');

  // Fetch sessions
  useEffect(() => {
    async function fetchSessions() {
      try {
        const response = await fetch('/api/sessions');
        const result = await response.json();
        if (result.success) {
          setSessions(result.data);
          setFilteredSessions(result.data);
        }
      } catch (error) {
        console.error('Failed to fetch sessions:', error);
      } finally {
        setIsLoading(false);
      }
    }
    fetchSessions();
  }, []);

  // Filter and sort sessions
  useEffect(() => {
    let filtered = [...sessions];

    // Search filter
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(
        (s) =>
          s.name.toLowerCase().includes(query) ||
          s.description?.toLowerCase().includes(query)
      );
    }

    // Browser filter
    if (browserFilter !== 'all') {
      filtered = filtered.filter((s) => s.browserType === browserFilter);
    }

    // Sort
    switch (sortBy) {
      case 'newest':
        filtered.sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        break;
      case 'oldest':
        filtered.sort(
          (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
        );
        break;
      case 'name':
        filtered.sort((a, b) => a.name.localeCompare(b.name));
        break;
      case 'scripts':
        filtered.sort((a, b) => b._count.scripts - a._count.scripts);
        break;
    }

    setFilteredSessions(filtered);
  }, [sessions, searchQuery, sortBy, browserFilter]);

  // Convert session data to SessionCard format
  const toSessionCardData = useCallback((session: SessionData): Session => {
    return {
      id: session.id,
      name: session.name,
      status: 'idle',
      scriptName:
        session._count.scripts > 0
          ? `${session._count.scripts} script${session._count.scripts > 1 ? 's' : ''}`
          : undefined,
      startedAt: new Date(session.createdAt),
    };
  }, []);

  // Handle delete
  const handleDelete = useCallback(async (sessionId: string) => {
    if (!confirm('Are you sure you want to delete this session? This will also delete all associated scripts.')) {
      return;
    }

    try {
      const response = await fetch(`/api/sessions/${sessionId}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        setSessions((prev) => prev.filter((s) => s.id !== sessionId));
      }
    } catch (error) {
      console.error('Failed to delete session:', error);
    }
  }, []);

  return (
    <div className="space-y-6">
      {/* Header Actions */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="relative flex-1 sm:w-80">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <Input
              type="search"
              placeholder="Search sessions..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
              fullWidth
            />
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowFilters(!showFilters)}
            className={showFilters ? 'bg-zinc-100 dark:bg-zinc-800' : ''}
          >
            <SlidersHorizontal className="mr-2 h-4 w-4" />
            Filters
          </Button>
        </div>

        <div className="flex items-center gap-2">
          {/* View mode toggle */}
          <div className="flex items-center rounded-lg border border-zinc-200 p-1 dark:border-zinc-700">
            <button
              onClick={() => setViewMode('grid')}
              className={`rounded p-1.5 ${
                viewMode === 'grid'
                  ? 'bg-zinc-100 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100'
                  : 'text-zinc-500 hover:text-zinc-700 dark:text-zinc-400'
              }`}
            >
              <Grid3X3 className="h-4 w-4" />
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`rounded p-1.5 ${
                viewMode === 'list'
                  ? 'bg-zinc-100 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100'
                  : 'text-zinc-500 hover:text-zinc-700 dark:text-zinc-400'
              }`}
            >
              <List className="h-4 w-4" />
            </button>
          </div>

          <Link href="/sessions/new">
            <Button variant="primary" leftIcon={<Plus className="h-4 w-4" />}>
              New Session
            </Button>
          </Link>
        </div>
      </div>

      {/* Filters Panel */}
      {showFilters && (
        <Card>
          <CardBody className="flex flex-wrap items-center gap-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-500">
                Sort by
              </label>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900"
              >
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
                <option value="name">Name (A-Z)</option>
                <option value="scripts">Most scripts</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-500">
                Browser
              </label>
              <select
                value={browserFilter}
                onChange={(e) => setBrowserFilter(e.target.value)}
                className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900"
              >
                <option value="all">All browsers</option>
                <option value="chromium">Chromium</option>
                <option value="firefox">Firefox</option>
                <option value="webkit">WebKit</option>
              </select>
            </div>

            <div className="ml-auto">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSearchQuery('');
                  setSortBy('newest');
                  setBrowserFilter('all');
                }}
              >
                Reset filters
              </Button>
            </div>
          </CardBody>
        </Card>
      )}

      {/* Sessions Grid/List */}
      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[...Array(6)].map((_, i) => (
            <Card key={i}>
              <CardBody className="p-4">
                <div className="animate-pulse space-y-3">
                  <div className="h-5 w-2/3 rounded bg-zinc-200 dark:bg-zinc-700" />
                  <div className="h-4 w-1/2 rounded bg-zinc-200 dark:bg-zinc-700" />
                  <div className="h-3 w-1/3 rounded bg-zinc-200 dark:bg-zinc-700" />
                </div>
              </CardBody>
            </Card>
          ))}
        </div>
      ) : filteredSessions.length === 0 ? (
        <Card>
          <CardBody className="py-16 text-center">
            <div className="mb-4 flex justify-center">
              <div className="rounded-full bg-zinc-100 p-4 dark:bg-zinc-800">
                <MonitorPlay className="h-8 w-8 text-zinc-400" />
              </div>
            </div>
            <h3 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
              {sessions.length === 0 ? 'No sessions yet' : 'No sessions found'}
            </h3>
            <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
              {sessions.length === 0
                ? 'Create your first browser session to get started.'
                : 'Try adjusting your search or filters.'}
            </p>
            {sessions.length === 0 && (
              <Link href="/sessions/new" className="mt-4 inline-block">
                <Button variant="primary" leftIcon={<Plus className="h-4 w-4" />}>
                  Create Session
                </Button>
              </Link>
            )}
          </CardBody>
        </Card>
      ) : (
        <div
          className={
            viewMode === 'grid'
              ? 'grid gap-4 sm:grid-cols-2 lg:grid-cols-3'
              : 'space-y-3'
          }
        >
          {filteredSessions.map((session) => (
            <SessionCard
              key={session.id}
              session={toSessionCardData(session)}
              compact={viewMode === 'list'}
              onClick={() => router.push(`/sessions/${session.id}`)}
              onView={() => router.push(`/sessions/${session.id}`)}
              onStart={() => router.push(`/sessions/${session.id}/execute`)}
              onDelete={() => handleDelete(session.id)}
            />
          ))}
        </div>
      )}

      {/* Results count */}
      {!isLoading && filteredSessions.length > 0 && (
        <p className="text-center text-sm text-zinc-500">
          Showing {filteredSessions.length} of {sessions.length} sessions
        </p>
      )}
    </div>
  );
}
