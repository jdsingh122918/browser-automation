import { notFound } from 'next/navigation';
import Link from 'next/link';
import prisma from '@/lib/db';
import {
  ArrowLeft,
  Play,
  Plus,
  Settings,
  Trash2,
  Edit,
  Chrome,
  Eye,
  EyeOff,
  FileCode2,
  Clock,
} from 'lucide-react';
import { formatDistanceToNow, format } from 'date-fns';
import { Card, CardHeader, CardBody } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { SessionDetailClient } from './SessionDetailClient';

interface PageProps {
  params: Promise<{ id: string }>;
}

async function getSession(id: string) {
  const session = await prisma.session.findUnique({
    where: { id },
    include: {
      scripts: {
        orderBy: { createdAt: 'desc' },
        include: {
          _count: {
            select: { executions: true },
          },
        },
      },
      executions: {
        orderBy: { createdAt: 'desc' },
        take: 5,
        include: {
          script: {
            select: { name: true },
          },
        },
      },
    },
  });

  return session;
}

export default async function SessionDetailPage({ params }: PageProps) {
  const { id } = await params;
  const session = await getSession(id);

  if (!session) {
    notFound();
  }

  return (
    <div className="space-y-6">
      {/* Back link */}
      <Link
        href="/sessions"
        className="inline-flex items-center gap-2 text-sm text-zinc-500 hover:text-zinc-700 dark:text-zinc-400 dark:hover:text-zinc-300"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Sessions
      </Link>

      {/* Session Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-100">
            {session.name}
          </h1>
          {session.description && (
            <p className="mt-1 text-zinc-500 dark:text-zinc-400">
              {session.description}
            </p>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-zinc-500">
            <span className="flex items-center gap-1.5">
              <Chrome className="h-4 w-4" />
              {session.browserType.charAt(0).toUpperCase() + session.browserType.slice(1)}
            </span>
            <span className="flex items-center gap-1.5">
              {session.headless ? (
                <>
                  <EyeOff className="h-4 w-4" />
                  Headless
                </>
              ) : (
                <>
                  <Eye className="h-4 w-4" />
                  Visible
                </>
              )}
            </span>
            <span className="flex items-center gap-1.5">
              <Clock className="h-4 w-4" />
              Created {formatDistanceToNow(session.createdAt, { addSuffix: true })}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link href={`/sessions/${session.id}/execute`}>
            <Button variant="primary" leftIcon={<Play className="h-4 w-4" />}>
              Execute
            </Button>
          </Link>
          <SessionDetailClient sessionId={session.id} sessionName={session.name} />
        </div>
      </div>

      {/* Session Stats */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardBody className="p-4">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-blue-50 p-2 dark:bg-blue-950">
                <FileCode2 className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-zinc-900 dark:text-zinc-100">
                  {session.scripts.length}
                </p>
                <p className="text-sm text-zinc-500">Scripts</p>
              </div>
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardBody className="p-4">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-green-50 p-2 dark:bg-green-950">
                <Play className="h-5 w-5 text-green-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-zinc-900 dark:text-zinc-100">
                  {session.executions.filter((e) => e.status === 'completed').length}
                </p>
                <p className="text-sm text-zinc-500">Successful Runs</p>
              </div>
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardBody className="p-4">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-purple-50 p-2 dark:bg-purple-950">
                <Clock className="h-5 w-5 text-purple-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-zinc-900 dark:text-zinc-100">
                  {session.executions.length}
                </p>
                <p className="text-sm text-zinc-500">Total Executions</p>
              </div>
            </div>
          </CardBody>
        </Card>
      </div>

      {/* Scripts Section */}
      <Card>
        <CardHeader
          action={
            <Link href={`/scripts/new?sessionId=${session.id}`}>
              <Button variant="primary" size="sm" leftIcon={<Plus className="h-4 w-4" />}>
                Add Script
              </Button>
            </Link>
          }
        >
          <div className="flex items-center gap-2">
            <FileCode2 className="h-5 w-5 text-blue-600" />
            Scripts ({session.scripts.length})
          </div>
        </CardHeader>
        <CardBody className="p-0">
          {session.scripts.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <div className="mb-4 rounded-full bg-zinc-100 p-4 dark:bg-zinc-800">
                <FileCode2 className="h-8 w-8 text-zinc-400" />
              </div>
              <h3 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                No scripts yet
              </h3>
              <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                Create your first script to automate browser actions.
              </p>
              <Link href={`/scripts/new?sessionId=${session.id}`} className="mt-4">
                <Button variant="primary" size="sm" leftIcon={<Plus className="h-4 w-4" />}>
                  Create Script
                </Button>
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {session.scripts.map((script) => (
                <Link
                  key={script.id}
                  href={`/scripts/${script.id}`}
                  className="flex items-center justify-between px-6 py-4 transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-800/50"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <h4 className="truncate font-medium text-zinc-900 dark:text-zinc-100">
                        {script.name}
                      </h4>
                      <span className="shrink-0 rounded bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
                        {script._count.executions} runs
                      </span>
                    </div>
                    {script.description && (
                      <p className="mt-0.5 truncate text-sm text-zinc-500 dark:text-zinc-400">
                        {script.description}
                      </p>
                    )}
                    <p className="mt-1 text-xs text-zinc-400">
                      Updated {formatDistanceToNow(script.updatedAt, { addSuffix: true })}
                    </p>
                  </div>
                  <Button variant="ghost" size="sm">
                    <Edit className="h-4 w-4" />
                  </Button>
                </Link>
              ))}
            </div>
          )}
        </CardBody>
      </Card>

      {/* Recent Executions */}
      {session.executions.length > 0 && (
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Play className="h-5 w-5 text-blue-600" />
              Recent Executions
            </div>
          </CardHeader>
          <CardBody className="p-0">
            <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {session.executions.map((execution) => (
                <div
                  key={execution.id}
                  className="flex items-center justify-between px-6 py-3"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`h-2 w-2 rounded-full ${
                        execution.status === 'completed'
                          ? 'bg-green-500'
                          : execution.status === 'failed'
                            ? 'bg-red-500'
                            : execution.status === 'running'
                              ? 'animate-pulse bg-blue-500'
                              : 'bg-zinc-400'
                      }`}
                    />
                    <div>
                      <p className="font-medium text-zinc-900 dark:text-zinc-100">
                        {execution.script?.name || 'Unknown Script'}
                      </p>
                      <p className="text-xs text-zinc-500">
                        {format(execution.createdAt, 'MMM d, yyyy HH:mm')}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                      execution.status === 'completed'
                        ? 'bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300'
                        : execution.status === 'failed'
                          ? 'bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300'
                          : execution.status === 'running'
                            ? 'bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300'
                            : 'bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300'
                    }`}
                  >
                    {execution.status.charAt(0).toUpperCase() + execution.status.slice(1)}
                  </span>
                </div>
              ))}
            </div>
          </CardBody>
        </Card>
      )}
    </div>
  );
}
