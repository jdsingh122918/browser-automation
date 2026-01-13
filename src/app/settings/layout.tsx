'use client';

import React from 'react';
import Link from 'next/link';
import { ChevronRight, Settings } from 'lucide-react';

interface SettingsLayoutProps {
  children: React.ReactNode;
}

/**
 * Layout wrapper for the Settings page
 * Provides navigation breadcrumb and page context
 */
export default function SettingsLayout({ children }: SettingsLayoutProps) {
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
                <Settings className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                Settings
              </span>
            </nav>
          </div>
        </div>
      </div>

      {/* Page header */}
      <div className="border-b border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-100 dark:bg-blue-950">
              <Settings className="h-6 w-6 text-blue-600 dark:text-blue-400" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-100">
                Settings
              </h1>
              <p className="text-sm text-zinc-500 dark:text-zinc-400">
                Configure your preferences and API integrations
              </p>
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
