'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Plus,
  Search,
  Grid3X3,
  List,
  SlidersHorizontal,
  FileCode2,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card, CardBody } from '@/components/ui/Card';
import { ScriptCard, Script } from '@/components/ScriptCard';

type ViewMode = 'grid' | 'list';
type SortOption = 'newest' | 'oldest' | 'name' | 'runs';

interface ScriptData {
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
  };
}

export default function ScriptsPage() {
  const router = useRouter();
  const [scripts, setScripts] = useState<ScriptData[]>([]);
  const [filteredScripts, setFilteredScripts] = useState<ScriptData[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [showFilters, setShowFilters] = useState(false);
  const [sessionFilter, setSessionFilter] = useState<string>('all');
  const [sessions, setSessions] = useState<{ id: string; name: string }[]>([]);

  // Fetch scripts and sessions
  useEffect(() => {
    async function fetchData() {
      try {
        const [scriptsResponse, sessionsResponse] = await Promise.all([
          fetch('/api/scripts'),
          fetch('/api/sessions'),
        ]);

        const scriptsResult = await scriptsResponse.json();
        const sessionsResult = await sessionsResponse.json();

        if (scriptsResult.success) {
          setScripts(scriptsResult.data);
          setFilteredScripts(scriptsResult.data);
        }

        if (sessionsResult.success) {
          setSessions(sessionsResult.data.map((s: { id: string; name: string }) => ({
            id: s.id,
            name: s.name,
          })));
        }
      } catch (error) {
        console.error('Failed to fetch data:', error);
      } finally {
        setIsLoading(false);
      }
    }
    fetchData();
  }, []);

  // Filter and sort scripts
  useEffect(() => {
    let filtered = [...scripts];

    // Search filter
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(
        (s) =>
          s.name.toLowerCase().includes(query) ||
          s.description?.toLowerCase().includes(query) ||
          s.session.name.toLowerCase().includes(query)
      );
    }

    // Session filter
    if (sessionFilter !== 'all') {
      filtered = filtered.filter((s) => s.sessionId === sessionFilter);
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
      case 'runs':
        // Would need execution count data
        break;
    }

    setFilteredScripts(filtered);
  }, [scripts, searchQuery, sortBy, sessionFilter]);

  // Convert script data to ScriptCard format
  const toScriptCardData = useCallback((script: ScriptData): Script => {
    return {
      id: script.id,
      name: script.name,
      description: script.description || undefined,
      language: 'javascript',
      createdAt: new Date(script.createdAt),
      updatedAt: new Date(script.updatedAt),
      tags: [script.session.name],
    };
  }, []);

  // Handle delete
  const handleDelete = useCallback(async (scriptId: string) => {
    if (!confirm('Are you sure you want to delete this script?')) {
      return;
    }

    try {
      const response = await fetch(`/api/scripts/${scriptId}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        setScripts((prev) => prev.filter((s) => s.id !== scriptId));
      }
    } catch (error) {
      console.error('Failed to delete script:', error);
    }
  }, []);

  // Handle run
  const handleRun = useCallback((script: ScriptData) => {
    router.push(`/sessions/${script.sessionId}/execute`);
  }, [router]);

  return (
    <div className="space-y-6">
      {/* Header Actions */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="relative flex-1 sm:w-80">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <Input
              type="search"
              placeholder="Search scripts..."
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

          <Link href="/scripts/new">
            <Button variant="primary" leftIcon={<Plus className="h-4 w-4" />}>
              New Script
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
                <option value="runs">Most runs</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-500">
                Session
              </label>
              <select
                value={sessionFilter}
                onChange={(e) => setSessionFilter(e.target.value)}
                className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900"
              >
                <option value="all">All sessions</option>
                {sessions.map((session) => (
                  <option key={session.id} value={session.id}>
                    {session.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="ml-auto">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSearchQuery('');
                  setSortBy('newest');
                  setSessionFilter('all');
                }}
              >
                Reset filters
              </Button>
            </div>
          </CardBody>
        </Card>
      )}

      {/* Scripts Grid/List */}
      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[...Array(6)].map((_, i) => (
            <Card key={i}>
              <CardBody className="p-4">
                <div className="animate-pulse space-y-3">
                  <div className="h-5 w-2/3 rounded bg-zinc-200 dark:bg-zinc-700" />
                  <div className="h-4 w-full rounded bg-zinc-200 dark:bg-zinc-700" />
                  <div className="h-3 w-1/3 rounded bg-zinc-200 dark:bg-zinc-700" />
                </div>
              </CardBody>
            </Card>
          ))}
        </div>
      ) : filteredScripts.length === 0 ? (
        <Card>
          <CardBody className="py-16 text-center">
            <div className="mb-4 flex justify-center">
              <div className="rounded-full bg-zinc-100 p-4 dark:bg-zinc-800">
                <FileCode2 className="h-8 w-8 text-zinc-400" />
              </div>
            </div>
            <h3 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
              {scripts.length === 0 ? 'No scripts yet' : 'No scripts found'}
            </h3>
            <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
              {scripts.length === 0
                ? 'Create your first automation script to get started.'
                : 'Try adjusting your search or filters.'}
            </p>
            {scripts.length === 0 && (
              <Link href="/scripts/new" className="mt-4 inline-block">
                <Button variant="primary" leftIcon={<Plus className="h-4 w-4" />}>
                  Create Script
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
          {filteredScripts.map((script) => (
            <ScriptCard
              key={script.id}
              script={toScriptCardData(script)}
              compact={viewMode === 'list'}
              onClick={() => router.push(`/scripts/${script.id}`)}
              onEdit={() => router.push(`/scripts/${script.id}`)}
              onRun={() => handleRun(script)}
              onDelete={() => handleDelete(script.id)}
            />
          ))}
        </div>
      )}

      {/* Results count */}
      {!isLoading && filteredScripts.length > 0 && (
        <p className="text-center text-sm text-zinc-500">
          Showing {filteredScripts.length} of {scripts.length} scripts
        </p>
      )}
    </div>
  );
}
