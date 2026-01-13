'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  MonitorPlay,
  FileCode2,
  Video,
  Calendar,
  Settings,
  ChevronLeft,
  ChevronRight,
  Wand2,
} from 'lucide-react';

interface NavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
}

interface SidebarProps {
  collapsed?: boolean;
  onToggleCollapse?: () => void;
}

const navItems: NavItem[] = [
  {
    label: 'Dashboard',
    href: '/dashboard',
    icon: <LayoutDashboard className="h-5 w-5" />,
  },
  {
    label: 'Sessions',
    href: '/sessions',
    icon: <MonitorPlay className="h-5 w-5" />,
  },
  {
    label: 'Scripts',
    href: '/scripts',
    icon: <FileCode2 className="h-5 w-5" />,
  },
  {
    label: 'NL Automation',
    href: '/nl',
    icon: <Wand2 className="h-5 w-5" />,
  },
  {
    label: 'Recorder',
    href: '/recorder',
    icon: <Video className="h-5 w-5" />,
  },
  {
    label: 'Scheduler',
    href: '/scheduler',
    icon: <Calendar className="h-5 w-5" />,
  },
];

function Sidebar({ collapsed = false, onToggleCollapse }: SidebarProps) {
  const pathname = usePathname();

  const isActive = (href: string) => {
    if (href === '/dashboard') {
      return pathname === '/' || pathname === '/dashboard';
    }
    return pathname.startsWith(href);
  };

  return (
    <aside
      className={`
        fixed left-0 top-0 z-40 h-screen
        border-r border-zinc-200 bg-white
        transition-all duration-300 ease-in-out
        dark:border-zinc-800 dark:bg-zinc-950
        ${collapsed ? 'w-16' : 'w-64'}
      `}
    >
      {/* Logo */}
      <div className="flex h-16 items-center justify-between border-b border-zinc-200 px-4 dark:border-zinc-800">
        {!collapsed && (
          <Link href="/" className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600">
              <MonitorPlay className="h-5 w-5 text-white" />
            </div>
            <span className="font-semibold text-zinc-900 dark:text-zinc-100">
              BrowserBot
            </span>
          </Link>
        )}
        {collapsed && (
          <div className="mx-auto flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600">
            <MonitorPlay className="h-5 w-5 text-white" />
          </div>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-1 px-2 py-4">
        {navItems.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={`
              flex items-center gap-3 rounded-lg px-3 py-2.5
              text-sm font-medium transition-colors
              ${
                isActive(item.href)
                  ? 'bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-400'
                  : 'text-zinc-700 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-900'
              }
              ${collapsed ? 'justify-center' : ''}
            `}
            title={collapsed ? item.label : undefined}
          >
            {item.icon}
            {!collapsed && <span>{item.label}</span>}
          </Link>
        ))}
      </nav>

      {/* Bottom section */}
      <div className="border-t border-zinc-200 p-2 dark:border-zinc-800">
        <Link
          href="/settings"
          className={`
            flex items-center gap-3 rounded-lg px-3 py-2.5
            text-sm font-medium transition-colors
            ${
              isActive('/settings')
                ? 'bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-400'
                : 'text-zinc-700 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-900'
            }
            ${collapsed ? 'justify-center' : ''}
          `}
          title={collapsed ? 'Settings' : undefined}
        >
          <Settings className="h-5 w-5" />
          {!collapsed && <span>Settings</span>}
        </Link>

        {onToggleCollapse && (
          <button
            onClick={onToggleCollapse}
            className={`
              mt-2 flex w-full items-center gap-3 rounded-lg px-3 py-2.5
              text-sm font-medium text-zinc-700 transition-colors
              hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-900
              ${collapsed ? 'justify-center' : ''}
            `}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? (
              <ChevronRight className="h-5 w-5" />
            ) : (
              <>
                <ChevronLeft className="h-5 w-5" />
                <span>Collapse</span>
              </>
            )}
          </button>
        )}
      </div>
    </aside>
  );
}

export { Sidebar };
export type { SidebarProps, NavItem };
