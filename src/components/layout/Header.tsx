'use client';

import React, { ReactNode } from 'react';
import { Menu, Bell, User } from 'lucide-react';
import { Button } from '../ui/Button';

interface HeaderProps {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  onMenuClick?: () => void;
  showMenuButton?: boolean;
  breadcrumbs?: Array<{ label: string; href?: string }>;
}

function Header({
  title,
  subtitle,
  actions,
  onMenuClick,
  showMenuButton = false,
  breadcrumbs,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white/80 backdrop-blur-sm dark:border-zinc-800 dark:bg-zinc-950/80">
      <div className="flex h-16 items-center justify-between px-4 md:px-6">
        <div className="flex items-center gap-4">
          {showMenuButton && (
            <Button
              variant="ghost"
              size="sm"
              onClick={onMenuClick}
              className="h-9 w-9 p-0 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </Button>
          )}

          <div>
            {breadcrumbs && breadcrumbs.length > 0 && (
              <nav className="mb-1 flex items-center gap-1 text-xs text-zinc-500">
                {breadcrumbs.map((crumb, index) => (
                  <React.Fragment key={crumb.label}>
                    {index > 0 && <span className="mx-1">/</span>}
                    {crumb.href ? (
                      <a
                        href={crumb.href}
                        className="hover:text-zinc-700 dark:hover:text-zinc-300"
                      >
                        {crumb.label}
                      </a>
                    ) : (
                      <span className="text-zinc-700 dark:text-zinc-300">
                        {crumb.label}
                      </span>
                    )}
                  </React.Fragment>
                ))}
              </nav>
            )}
            <h1 className="text-xl font-semibold text-zinc-900 dark:text-zinc-100">
              {title}
            </h1>
            {subtitle && (
              <p className="text-sm text-zinc-500 dark:text-zinc-400">
                {subtitle}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {actions}

          <Button
            variant="ghost"
            size="sm"
            className="relative h-9 w-9 p-0"
            aria-label="Notifications"
          >
            <Bell className="h-5 w-5" />
            <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-red-500" />
          </Button>

          <Button
            variant="ghost"
            size="sm"
            className="h-9 w-9 p-0"
            aria-label="User menu"
          >
            <User className="h-5 w-5" />
          </Button>
        </div>
      </div>
    </header>
  );
}

export { Header };
export type { HeaderProps };
