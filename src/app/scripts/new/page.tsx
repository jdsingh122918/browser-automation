'use client';

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, FileCode2, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card, CardHeader, CardBody, CardFooter } from '@/components/ui/Card';
import { CodeEditor } from '@/components/CodeEditor';

interface Session {
  id: string;
  name: string;
}

const defaultCode = `// Browser automation script
// Available: page (Playwright page object), console (custom logger)

// Navigate to a URL
await page.goto('https://example.com');

// Wait for the page to load
await page.waitForLoadState('networkidle');

// Log current URL
console.log('Current URL:', page.url());

// Take actions on the page
// await page.click('button');
// await page.fill('input[name="search"]', 'search term');

console.success('Script completed!');
`;

function NewScriptPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const preselectedSessionId = searchParams.get('sessionId');

  const [sessions, setSessions] = useState<Session[]>([]);
  const [isLoadingSessions, setIsLoadingSessions] = useState(true);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    code: defaultCode,
    sessionId: preselectedSessionId || '',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Fetch sessions
  useEffect(() => {
    async function fetchSessions() {
      try {
        const response = await fetch('/api/sessions');
        const result = await response.json();
        if (result.success) {
          setSessions(result.data);
          // Set default session if not preselected
          if (!preselectedSessionId && result.data.length > 0) {
            setFormData((prev) => ({ ...prev, sessionId: result.data[0].id }));
          }
        }
      } catch (error) {
        console.error('Failed to fetch sessions:', error);
      } finally {
        setIsLoadingSessions(false);
      }
    }
    fetchSessions();
  }, [preselectedSessionId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);

    if (!formData.sessionId) {
      setError('Please select a session');
      setIsSubmitting(false);
      return;
    }

    try {
      const response = await fetch('/api/scripts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      const result = await response.json();

      if (result.success) {
        router.push(`/scripts/${result.data.id}`);
      } else {
        setError(result.error || 'Failed to create script');
      }
    } catch (err) {
      setError('An unexpected error occurred');
    } finally {
      setIsSubmitting(false);
    }
  };

  const selectedSession = sessions.find((s) => s.id === formData.sessionId);

  return (
    <div className="space-y-6">
      {/* Back link */}
      <Link
        href="/scripts"
        className="inline-flex items-center gap-2 text-sm text-zinc-500 hover:text-zinc-700 dark:text-zinc-400 dark:hover:text-zinc-300"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Scripts
      </Link>

      <form onSubmit={handleSubmit}>
        <div className="grid gap-6 lg:grid-cols-3">
          {/* Script Details */}
          <Card className="lg:col-span-1">
            <CardHeader>
              <div className="flex items-center gap-2">
                <FileCode2 className="h-5 w-5 text-blue-600" />
                Script Details
              </div>
            </CardHeader>

            <CardBody className="space-y-4">
              {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-400">
                  {error}
                </div>
              )}

              {/* Script Name */}
              <Input
                label="Script Name"
                placeholder="My automation script"
                value={formData.name}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, name: e.target.value }))
                }
                required
                fullWidth
              />

              {/* Description */}
              <div>
                <label className="mb-1.5 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                  Description (optional)
                </label>
                <textarea
                  value={formData.description}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, description: e.target.value }))
                  }
                  placeholder="What does this script do?"
                  rows={3}
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm placeholder-zinc-400 transition-colors focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder-zinc-500"
                />
              </div>

              {/* Session Selection */}
              <div>
                <label className="mb-1.5 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                  Session
                </label>
                {isLoadingSessions ? (
                  <div className="flex items-center gap-2 text-sm text-zinc-500">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Loading sessions...
                  </div>
                ) : sessions.length === 0 ? (
                  <div className="rounded-lg border border-yellow-200 bg-yellow-50 p-3 text-sm dark:border-yellow-900 dark:bg-yellow-950">
                    <p className="font-medium text-yellow-800 dark:text-yellow-200">
                      No sessions available
                    </p>
                    <p className="mt-1 text-yellow-700 dark:text-yellow-300">
                      You need to create a session first.
                    </p>
                    <Link href="/sessions/new" className="mt-2 inline-block">
                      <Button variant="primary" size="sm">
                        Create Session
                      </Button>
                    </Link>
                  </div>
                ) : (
                  <select
                    value={formData.sessionId}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, sessionId: e.target.value }))
                    }
                    required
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
                {selectedSession && (
                  <p className="mt-1 text-xs text-zinc-500">
                    Script will run in the {selectedSession.name} session
                  </p>
                )}
              </div>
            </CardBody>

            <CardFooter>
              <Button
                type="button"
                variant="secondary"
                onClick={() => router.back()}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                isLoading={isSubmitting}
                disabled={!formData.name.trim() || !formData.sessionId || !formData.code.trim()}
              >
                Create Script
              </Button>
            </CardFooter>
          </Card>

          {/* Code Editor */}
          <div className="lg:col-span-2">
            <h2 className="mb-3 text-lg font-semibold text-zinc-900 dark:text-zinc-100">
              Script Code
            </h2>
            <CodeEditor
              value={formData.code}
              onChange={(value) =>
                setFormData((prev) => ({ ...prev, code: value }))
              }
              language="javascript"
              height="600px"
              showToolbar
            />
          </div>
        </div>
      </form>
    </div>
  );
}

export default function NewScriptPage() {
  return (
    <Suspense fallback={
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    }>
      <NewScriptPageContent />
    </Suspense>
  );
}
