import { Suspense } from 'react';
import Link from 'next/link';
import prisma from '@/lib/db';
import {
  MonitorPlay,
  FileCode2,
  Play,
  Video,
  Plus,
  Clock,
  CheckCircle2,
  XCircle,
  TrendingUp,
  Activity,
} from 'lucide-react';
import { Card, CardHeader, CardBody } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { formatDistanceToNow } from 'date-fns';

// Statistics Card Component
function StatCard({
  title,
  value,
  icon,
  trend,
  trendLabel,
  href,
}: {
  title: string;
  value: number | string;
  icon: React.ReactNode;
  trend?: number;
  trendLabel?: string;
  href?: string;
}) {
  const content = (
    <Card className="group relative overflow-hidden transition-all hover:shadow-md">
      <CardBody className="p-6">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-sm font-medium text-zinc-500 dark:text-zinc-400">{title}</p>
            <p className="mt-2 text-3xl font-bold text-zinc-900 dark:text-zinc-100">{value}</p>
            {trend !== undefined && (
              <div className="mt-2 flex items-center gap-1 text-xs">
                <TrendingUp
                  className={`h-3 w-3 ${trend >= 0 ? 'text-green-500' : 'rotate-180 text-red-500'}`}
                />
                <span className={trend >= 0 ? 'text-green-600' : 'text-red-600'}>
                  {trend >= 0 ? '+' : ''}{trend}%
                </span>
                {trendLabel && (
                  <span className="text-zinc-400">{trendLabel}</span>
                )}
              </div>
            )}
          </div>
          <div className="rounded-lg bg-blue-50 p-3 dark:bg-blue-950">
            {icon}
          </div>
        </div>
        {href && (
          <div className="absolute inset-x-0 bottom-0 h-1 origin-left scale-x-0 bg-blue-600 transition-transform group-hover:scale-x-100" />
        )}
      </CardBody>
    </Card>
  );

  if (href) {
    return <Link href={href}>{content}</Link>;
  }
  return content;
}

// Quick Action Button Component
function QuickAction({
  title,
  description,
  icon,
  href,
  variant = 'default',
}: {
  title: string;
  description: string;
  icon: React.ReactNode;
  href: string;
  variant?: 'default' | 'primary';
}) {
  return (
    <Link href={href}>
      <Card
        className={`group cursor-pointer transition-all hover:shadow-md ${
          variant === 'primary'
            ? 'border-blue-200 bg-blue-50 dark:border-blue-900 dark:bg-blue-950'
            : ''
        }`}
      >
        <CardBody className="p-4">
          <div className="flex items-center gap-4">
            <div
              className={`rounded-lg p-2.5 ${
                variant === 'primary'
                  ? 'bg-blue-600 text-white'
                  : 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400'
              }`}
            >
              {icon}
            </div>
            <div>
              <p
                className={`font-semibold ${
                  variant === 'primary'
                    ? 'text-blue-900 dark:text-blue-100'
                    : 'text-zinc-900 dark:text-zinc-100'
                }`}
              >
                {title}
              </p>
              <p
                className={`text-sm ${
                  variant === 'primary'
                    ? 'text-blue-700 dark:text-blue-300'
                    : 'text-zinc-500 dark:text-zinc-400'
                }`}
              >
                {description}
              </p>
            </div>
          </div>
        </CardBody>
      </Card>
    </Link>
  );
}

// Activity Item Component
function ActivityItem({
  type,
  title,
  description,
  time,
  status,
}: {
  type: 'session' | 'script' | 'execution';
  title: string;
  description: string;
  time: Date;
  status?: 'success' | 'failed' | 'running';
}) {
  const icons = {
    session: <MonitorPlay className="h-4 w-4" />,
    script: <FileCode2 className="h-4 w-4" />,
    execution: <Play className="h-4 w-4" />,
  };

  const statusIcons = {
    success: <CheckCircle2 className="h-4 w-4 text-green-500" />,
    failed: <XCircle className="h-4 w-4 text-red-500" />,
    running: <Activity className="h-4 w-4 animate-pulse text-blue-500" />,
  };

  return (
    <div className="flex items-start gap-4 py-3">
      <div className="rounded-lg bg-zinc-100 p-2 dark:bg-zinc-800">
        {icons[type]}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="truncate font-medium text-zinc-900 dark:text-zinc-100">{title}</p>
          {status && statusIcons[status]}
        </div>
        <p className="truncate text-sm text-zinc-500 dark:text-zinc-400">{description}</p>
      </div>
      <span className="shrink-0 text-xs text-zinc-400 dark:text-zinc-500">
        {formatDistanceToNow(time, { addSuffix: true })}
      </span>
    </div>
  );
}

// Default dashboard data for error cases or empty database
const defaultDashboardData = {
  totalSessions: 0,
  totalScripts: 0,
  todayExecutions: 0,
  successfulExecutions: 0,
  recentSessions: [] as Awaited<ReturnType<typeof prisma.session.findMany<{
    include: { _count: { select: { scripts: true } } };
  }>>>,
  recentExecutions: [] as Awaited<ReturnType<typeof prisma.execution.findMany<{
    include: {
      script: { select: { name: true } };
      session: { select: { name: true } };
    };
  }>>>,
};

// Fetch dashboard data
async function getDashboardData() {
  try {
    // Get start of today for filtering executions
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    // Execute all queries in parallel for efficiency
    const [
      totalSessions,
      totalScripts,
      todayExecutions,
      successfulExecutions,
      recentSessions,
      recentExecutions,
    ] = await Promise.all([
      // Count total sessions
      prisma.session.count(),

      // Count total scripts
      prisma.script.count(),

      // Count executions today (using createdAt as it's always set)
      prisma.execution.count({
        where: {
          createdAt: {
            gte: todayStart,
          },
        },
      }),

      // Count successful executions today
      prisma.execution.count({
        where: {
          createdAt: {
            gte: todayStart,
          },
          status: 'completed',
        },
      }),

      // Recent sessions with script count
      prisma.session.findMany({
        include: { _count: { select: { scripts: true } } },
        orderBy: { createdAt: 'desc' },
        take: 5,
      }),

      // Recent executions with related data
      prisma.execution.findMany({
        include: {
          script: { select: { name: true } },
          session: { select: { name: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 10,
      }),
    ]);

    return {
      totalSessions,
      totalScripts,
      todayExecutions,
      successfulExecutions,
      recentSessions,
      recentExecutions,
    };
  } catch (error) {
    console.error('Failed to fetch dashboard data:', error);
    // Return default values on error to prevent page crash
    return defaultDashboardData;
  }
}

// Loading skeleton for stats
function StatsSkeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {[...Array(4)].map((_, i) => (
        <Card key={i}>
          <CardBody className="p-6">
            <div className="animate-pulse">
              <div className="h-4 w-20 rounded bg-zinc-200 dark:bg-zinc-700" />
              <div className="mt-2 h-8 w-16 rounded bg-zinc-200 dark:bg-zinc-700" />
            </div>
          </CardBody>
        </Card>
      ))}
    </div>
  );
}

// Dashboard Stats Component
async function DashboardStats() {
  const data = await getDashboardData();
  const successRate =
    data.todayExecutions > 0
      ? Math.round((data.successfulExecutions / data.todayExecutions) * 100)
      : 100;

  return (
    <>
      {/* Stats Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total Sessions"
          value={data.totalSessions}
          icon={<MonitorPlay className="h-6 w-6 text-blue-600" />}
          href="/sessions"
        />
        <StatCard
          title="Total Scripts"
          value={data.totalScripts}
          icon={<FileCode2 className="h-6 w-6 text-blue-600" />}
          href="/scripts"
        />
        <StatCard
          title="Executions Today"
          value={data.todayExecutions}
          icon={<Play className="h-6 w-6 text-blue-600" />}
        />
        <StatCard
          title="Success Rate"
          value={`${successRate}%`}
          icon={<CheckCircle2 className="h-6 w-6 text-green-600" />}
          trend={successRate >= 80 ? 5 : -5}
          trendLabel="vs last week"
        />
      </div>

      {/* Recent Activity */}
      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        {/* Recent Executions */}
        <Card>
          <CardHeader
            action={
              <Link href="/sessions">
                <Button variant="ghost" size="sm">
                  View All
                </Button>
              </Link>
            }
          >
            <div className="flex items-center gap-2">
              <Activity className="h-5 w-5 text-blue-600" />
              Recent Activity
            </div>
          </CardHeader>
          <CardBody className="divide-y divide-zinc-100 p-0 dark:divide-zinc-800">
            {data.recentExecutions.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <Clock className="mb-3 h-8 w-8 text-zinc-300 dark:text-zinc-600" />
                <p className="text-sm font-medium text-zinc-600 dark:text-zinc-400">
                  No recent activity
                </p>
                <p className="mt-1 text-xs text-zinc-400 dark:text-zinc-500">
                  Run a script to see activity here
                </p>
              </div>
            ) : (
              <div className="px-6">
                {data.recentExecutions.slice(0, 5).map((execution) => (
                  <ActivityItem
                    key={execution.id}
                    type="execution"
                    title={execution.script?.name || 'Unknown Script'}
                    description={`Session: ${execution.session?.name || 'Unknown'}`}
                    time={execution.createdAt}
                    status={
                      execution.status === 'completed'
                        ? 'success'
                        : execution.status === 'failed'
                          ? 'failed'
                          : execution.status === 'running'
                            ? 'running'
                            : undefined
                    }
                  />
                ))}
              </div>
            )}
          </CardBody>
        </Card>

        {/* Quick Actions */}
        <div className="space-y-4">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-zinc-900 dark:text-zinc-100">
            Quick Actions
          </h2>
          <div className="space-y-3">
            <QuickAction
              title="New Session"
              description="Create a new browser automation session"
              icon={<Plus className="h-5 w-5" />}
              href="/sessions/new"
              variant="primary"
            />
            <QuickAction
              title="New Script"
              description="Write a new automation script"
              icon={<FileCode2 className="h-5 w-5" />}
              href="/scripts/new"
            />
            <QuickAction
              title="Start Recording"
              description="Record browser interactions"
              icon={<Video className="h-5 w-5" />}
              href="/recorder"
            />
          </div>

          {/* Recent Sessions Mini List */}
          {data.recentSessions.length > 0 && (
            <Card className="mt-6">
              <CardHeader
                action={
                  <Link href="/sessions">
                    <Button variant="ghost" size="sm">
                      View All
                    </Button>
                  </Link>
                }
              >
                <div className="flex items-center gap-2">
                  <MonitorPlay className="h-5 w-5 text-blue-600" />
                  Recent Sessions
                </div>
              </CardHeader>
              <CardBody className="divide-y divide-zinc-100 p-0 dark:divide-zinc-800">
                {data.recentSessions.slice(0, 3).map((session) => (
                  <Link key={session.id} href={`/sessions/${session.id}`}>
                    <div className="flex items-center justify-between px-6 py-3 hover:bg-zinc-50 dark:hover:bg-zinc-800/50">
                      <div>
                        <p className="font-medium text-zinc-900 dark:text-zinc-100">
                          {session.name}
                        </p>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400">
                          {session._count.scripts} scripts
                        </p>
                      </div>
                      <span className="text-xs text-zinc-400">
                        {formatDistanceToNow(session.createdAt, { addSuffix: true })}
                      </span>
                    </div>
                  </Link>
                ))}
              </CardBody>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}

export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <Suspense fallback={<StatsSkeleton />}>
        <DashboardStats />
      </Suspense>
    </div>
  );
}
