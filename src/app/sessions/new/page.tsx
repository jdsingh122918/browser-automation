'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Chrome, MonitorPlay, Eye, EyeOff } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card, CardHeader, CardBody, CardFooter } from '@/components/ui/Card';

type BrowserType = 'chromium' | 'firefox' | 'webkit';

interface FormData {
  name: string;
  description: string;
  browserType: BrowserType;
  headless: boolean;
}

const browsers: { value: BrowserType; label: string; description: string }[] = [
  {
    value: 'chromium',
    label: 'Chromium',
    description: 'Google Chrome and Microsoft Edge compatible',
  },
  {
    value: 'firefox',
    label: 'Firefox',
    description: 'Mozilla Firefox compatible',
  },
  {
    value: 'webkit',
    label: 'WebKit',
    description: 'Safari and iOS browser compatible',
  },
];

export default function NewSessionPage() {
  const router = useRouter();
  const [formData, setFormData] = useState<FormData>({
    name: '',
    description: '',
    browserType: 'chromium',
    headless: true,
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);

    try {
      const response = await fetch('/api/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      const result = await response.json();

      if (result.success) {
        router.push(`/sessions/${result.data.id}`);
      } else {
        setError(result.error || 'Failed to create session');
      }
    } catch (err) {
      setError('An unexpected error occurred');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      {/* Back link */}
      <Link
        href="/sessions"
        className="inline-flex items-center gap-2 text-sm text-zinc-500 hover:text-zinc-700 dark:text-zinc-400 dark:hover:text-zinc-300"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Sessions
      </Link>

      <form onSubmit={handleSubmit}>
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <MonitorPlay className="h-5 w-5 text-blue-600" />
              Create New Session
            </div>
          </CardHeader>

          <CardBody className="space-y-6">
            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-400">
                {error}
              </div>
            )}

            {/* Session Name */}
            <Input
              label="Session Name"
              placeholder="My automation session"
              value={formData.name}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, name: e.target.value }))
              }
              required
              fullWidth
              helperText="Give your session a descriptive name"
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
                placeholder="Describe what this session will be used for..."
                rows={3}
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm placeholder-zinc-400 transition-colors focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder-zinc-500"
              />
            </div>

            {/* Browser Type */}
            <div>
              <label className="mb-2 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                Browser Engine
              </label>
              <div className="grid gap-3 sm:grid-cols-3">
                {browsers.map((browser) => (
                  <button
                    key={browser.value}
                    type="button"
                    onClick={() =>
                      setFormData((prev) => ({ ...prev, browserType: browser.value }))
                    }
                    className={`rounded-lg border p-4 text-left transition-all ${
                      formData.browserType === browser.value
                        ? 'border-blue-500 bg-blue-50 ring-2 ring-blue-500/20 dark:bg-blue-950'
                        : 'border-zinc-200 hover:border-zinc-300 dark:border-zinc-700 dark:hover:border-zinc-600'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <Chrome
                        className={`h-5 w-5 ${
                          formData.browserType === browser.value
                            ? 'text-blue-600'
                            : 'text-zinc-400'
                        }`}
                      />
                      <span
                        className={`font-medium ${
                          formData.browserType === browser.value
                            ? 'text-blue-900 dark:text-blue-100'
                            : 'text-zinc-900 dark:text-zinc-100'
                        }`}
                      >
                        {browser.label}
                      </span>
                    </div>
                    <p
                      className={`mt-1 text-xs ${
                        formData.browserType === browser.value
                          ? 'text-blue-700 dark:text-blue-300'
                          : 'text-zinc-500 dark:text-zinc-400'
                      }`}
                    >
                      {browser.description}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            {/* Headless Mode */}
            <div className="flex items-center justify-between rounded-lg border border-zinc-200 p-4 dark:border-zinc-700">
              <div className="flex items-center gap-3">
                {formData.headless ? (
                  <EyeOff className="h-5 w-5 text-zinc-400" />
                ) : (
                  <Eye className="h-5 w-5 text-blue-600" />
                )}
                <div>
                  <p className="font-medium text-zinc-900 dark:text-zinc-100">
                    Headless Mode
                  </p>
                  <p className="text-sm text-zinc-500 dark:text-zinc-400">
                    {formData.headless
                      ? 'Browser runs in the background without UI'
                      : 'Browser window will be visible during execution'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={formData.headless}
                onClick={() =>
                  setFormData((prev) => ({ ...prev, headless: !prev.headless }))
                }
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 ${
                  formData.headless
                    ? 'bg-blue-600'
                    : 'bg-zinc-200 dark:bg-zinc-700'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                    formData.headless ? 'translate-x-5' : 'translate-x-0.5'
                  } mt-0.5`}
                />
              </button>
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
              disabled={!formData.name.trim()}
            >
              Create Session
            </Button>
          </CardFooter>
        </Card>
      </form>
    </div>
  );
}
