'use client';

import React, { useState, useCallback } from 'react';
import { usePathname } from 'next/navigation';
import { Sidebar } from './layout/Sidebar';
import { Header } from './layout/Header';

interface LayoutWrapperProps {
  children: React.ReactNode;
}

// Map of route paths to page titles
const pageTitles: Record<string, { title: string; subtitle?: string }> = {
  '/': { title: 'Dashboard', subtitle: 'Overview of your browser automation' },
  '/dashboard': { title: 'Dashboard', subtitle: 'Overview of your browser automation' },
  '/sessions': { title: 'Sessions', subtitle: 'Manage your browser sessions' },
  '/sessions/new': { title: 'New Session', subtitle: 'Create a new browser session' },
  '/scripts': { title: 'Scripts', subtitle: 'Manage your automation scripts' },
  '/scripts/new': { title: 'New Script', subtitle: 'Create a new automation script' },
  '/recorder': { title: 'Recorder', subtitle: 'Record browser interactions' },
  '/scheduler': { title: 'Scheduler', subtitle: 'Manage scheduled automations' },
  '/settings': { title: 'Settings', subtitle: 'Configure your preferences' },
};

function getPageTitle(pathname: string): { title: string; subtitle?: string } {
  // Check for exact match first
  if (pageTitles[pathname]) {
    return pageTitles[pathname];
  }

  // Check for dynamic routes
  if (pathname.startsWith('/sessions/') && pathname.endsWith('/execute')) {
    return { title: 'Execute Session', subtitle: 'Run automation scripts' };
  }
  if (pathname.startsWith('/sessions/')) {
    return { title: 'Session Details', subtitle: 'View and manage session' };
  }
  if (pathname.startsWith('/scripts/')) {
    return { title: 'Script Editor', subtitle: 'Edit automation script' };
  }

  return { title: 'BrowserBot', subtitle: '' };
}

function getBreadcrumbs(pathname: string): Array<{ label: string; href?: string }> {
  const segments = pathname.split('/').filter(Boolean);
  const breadcrumbs: Array<{ label: string; href?: string }> = [];

  let currentPath = '';
  for (let i = 0; i < segments.length; i++) {
    const segment = segments[i];
    currentPath += `/${segment}`;

    // Format segment label
    let label = segment.charAt(0).toUpperCase() + segment.slice(1);

    // Handle dynamic segments (UUIDs)
    if (segment.length === 36 && segment.includes('-')) {
      label = 'Details';
    }

    // Last segment doesn't need href
    if (i === segments.length - 1) {
      breadcrumbs.push({ label });
    } else {
      breadcrumbs.push({ label, href: currentPath });
    }
  }

  return breadcrumbs;
}

export function LayoutWrapper({ children }: LayoutWrapperProps) {
  const pathname = usePathname();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleToggleSidebar = useCallback(() => {
    setSidebarCollapsed((prev) => !prev);
  }, []);

  const handleMenuClick = useCallback(() => {
    setMobileMenuOpen((prev) => !prev);
  }, []);

  const { title, subtitle } = getPageTitle(pathname);
  const breadcrumbs = getBreadcrumbs(pathname);

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950">
      {/* Sidebar */}
      <Sidebar collapsed={sidebarCollapsed} onToggleCollapse={handleToggleSidebar} />

      {/* Mobile sidebar overlay */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/50 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Main content */}
      <div
        className={`transition-all duration-300 ${
          sidebarCollapsed ? 'lg:ml-16' : 'lg:ml-64'
        }`}
      >
        <Header
          title={title}
          subtitle={subtitle}
          breadcrumbs={breadcrumbs.length > 1 ? breadcrumbs : undefined}
          showMenuButton
          onMenuClick={handleMenuClick}
        />

        <main className="p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}
