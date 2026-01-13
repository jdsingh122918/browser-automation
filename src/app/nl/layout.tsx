'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ChevronRight, HelpCircle, X, Keyboard, Wand2 } from 'lucide-react';

interface NLLayoutProps {
  children: React.ReactNode;
}

/**
 * Layout wrapper for the NL Automation page
 * Provides navigation breadcrumb, help tooltip, and keyboard shortcut hints
 */
export default function NLLayout({ children }: NLLayoutProps) {
  const [showHelp, setShowHelp] = useState(false);

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950">
      {/* Navigation breadcrumb */}
      <div className="border-b border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex h-14 items-center justify-between">
            {/* Breadcrumb */}
            <nav className="flex items-center gap-2 text-sm">
              <Link
                href="/dashboard"
                className="text-zinc-500 hover:text-zinc-700 dark:text-zinc-400 dark:hover:text-zinc-300"
              >
                Dashboard
              </Link>
              <ChevronRight className="h-4 w-4 text-zinc-400" />
              <span className="flex items-center gap-2 font-medium text-zinc-900 dark:text-zinc-100">
                <Wand2 className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                NL Automation
              </span>
            </nav>

            {/* Help button */}
            <div className="relative">
              <button
                onClick={() => setShowHelp(!showHelp)}
                className="flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm text-zinc-500 hover:bg-zinc-100 hover:text-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-300"
              >
                <HelpCircle className="h-4 w-4" />
                <span className="hidden sm:inline">Help</span>
              </button>

              {/* Help tooltip */}
              {showHelp && (
                <>
                  {/* Backdrop */}
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setShowHelp(false)}
                  />

                  {/* Tooltip */}
                  <div className="absolute right-0 top-full z-50 mt-2 w-80 rounded-lg border border-zinc-200 bg-white p-4 shadow-xl dark:border-zinc-700 dark:bg-zinc-900">
                    <div className="mb-3 flex items-center justify-between">
                      <h3 className="font-semibold text-zinc-900 dark:text-zinc-100">
                        NL Automation Help
                      </h3>
                      <button
                        onClick={() => setShowHelp(false)}
                        className="rounded p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600 dark:hover:bg-zinc-800 dark:hover:text-zinc-300"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="space-y-4">
                      {/* What is NL Automation */}
                      <div>
                        <h4 className="mb-1 text-xs font-medium uppercase text-zinc-500 dark:text-zinc-400">
                          What is this?
                        </h4>
                        <p className="text-sm text-zinc-600 dark:text-zinc-300">
                          Natural Language Automation lets you describe browser actions in plain English.
                          The system converts your instructions into executable Playwright code.
                        </p>
                      </div>

                      {/* Example commands */}
                      <div>
                        <h4 className="mb-2 text-xs font-medium uppercase text-zinc-500 dark:text-zinc-400">
                          Example Commands
                        </h4>
                        <ul className="space-y-1.5 text-sm text-zinc-600 dark:text-zinc-300">
                          <li className="rounded bg-zinc-100 px-2 py-1 font-mono text-xs dark:bg-zinc-800">
                            Go to google.com
                          </li>
                          <li className="rounded bg-zinc-100 px-2 py-1 font-mono text-xs dark:bg-zinc-800">
                            Click the login button
                          </li>
                          <li className="rounded bg-zinc-100 px-2 py-1 font-mono text-xs dark:bg-zinc-800">
                            Fill the email field with test@example.com
                          </li>
                          <li className="rounded bg-zinc-100 px-2 py-1 font-mono text-xs dark:bg-zinc-800">
                            Take a screenshot
                          </li>
                        </ul>
                      </div>

                      {/* Multi-step instructions */}
                      <div>
                        <h4 className="mb-1 text-xs font-medium uppercase text-zinc-500 dark:text-zinc-400">
                          Multi-step Instructions
                        </h4>
                        <p className="text-sm text-zinc-600 dark:text-zinc-300">
                          You can write multiple steps on separate lines. Number them for clarity:
                        </p>
                        <pre className="mt-2 rounded bg-zinc-100 px-2 py-1.5 font-mono text-xs text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
{`1. Navigate to example.com
2. Click "Sign In"
3. Enter username "user@test.com"
4. Click Submit`}
                        </pre>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Keyboard shortcuts bar */}
      <div className="border-b border-zinc-200 bg-zinc-100/50 dark:border-zinc-800 dark:bg-zinc-900/50">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex h-10 items-center gap-6 overflow-x-auto text-xs text-zinc-500 dark:text-zinc-400">
            <div className="flex items-center gap-1.5">
              <Keyboard className="h-3 w-3" />
              <span>Shortcuts:</span>
            </div>
            <div className="flex items-center gap-1">
              <kbd className="rounded bg-zinc-200 px-1.5 py-0.5 font-mono dark:bg-zinc-800">Cmd</kbd>
              <span>+</span>
              <kbd className="rounded bg-zinc-200 px-1.5 py-0.5 font-mono dark:bg-zinc-800">Enter</kbd>
              <span className="text-zinc-400">Submit</span>
            </div>
            <div className="flex items-center gap-1">
              <kbd className="rounded bg-zinc-200 px-1.5 py-0.5 font-mono dark:bg-zinc-800">Cmd</kbd>
              <span>+</span>
              <kbd className="rounded bg-zinc-200 px-1.5 py-0.5 font-mono dark:bg-zinc-800">K</kbd>
              <span className="text-zinc-400">Quick Command</span>
            </div>
            <div className="flex items-center gap-1">
              <kbd className="rounded bg-zinc-200 px-1.5 py-0.5 font-mono dark:bg-zinc-800">Esc</kbd>
              <span className="text-zinc-400">Cancel</span>
            </div>
          </div>
        </div>
      </div>

      {/* Main content */}
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        {children}
      </main>
    </div>
  );
}
