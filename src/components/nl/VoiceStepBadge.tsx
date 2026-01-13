'use client';

import React from 'react';
import { Mic, MessageSquare, Circle } from 'lucide-react';

/**
 * Types for step origin
 */
export type StepOrigin = 'voice' | 'nl' | 'recorded';

/**
 * Props for VoiceStepBadge component
 */
export interface VoiceStepBadgeProps {
  /** How the step was added */
  type: StepOrigin;
  /** Optional additional CSS classes */
  className?: string;
  /** Whether to show the label text */
  showLabel?: boolean;
  /** Size variant */
  size?: 'sm' | 'md';
}

/**
 * Configuration for badge variants
 */
const badgeConfig: Record<
  StepOrigin,
  {
    icon: React.ReactNode;
    label: string;
    bgColor: string;
    textColor: string;
    title: string;
  }
> = {
  voice: {
    icon: <Mic className="h-3 w-3" />,
    label: 'Voice',
    bgColor: 'bg-purple-100 dark:bg-purple-900/30',
    textColor: 'text-purple-600 dark:text-purple-400',
    title: 'Added via voice command',
  },
  nl: {
    icon: <MessageSquare className="h-3 w-3" />,
    label: 'NL',
    bgColor: 'bg-blue-100 dark:bg-blue-900/30',
    textColor: 'text-blue-600 dark:text-blue-400',
    title: 'Added via natural language',
  },
  recorded: {
    icon: <Circle className="h-3 w-3 fill-current" />,
    label: 'Recorded',
    bgColor: 'bg-red-100 dark:bg-red-900/30',
    textColor: 'text-red-600 dark:text-red-400',
    title: 'Captured from browser',
  },
};

/**
 * VoiceStepBadge Component
 *
 * A small badge that indicates how a recorded step was added to the action list.
 * Shows different colors and icons for voice, NL (text input), or recorded actions.
 *
 * @example
 * ```tsx
 * <VoiceStepBadge type="voice" />
 * <VoiceStepBadge type="nl" showLabel />
 * <VoiceStepBadge type="recorded" size="sm" />
 * ```
 */
export function VoiceStepBadge({
  type,
  className = '',
  showLabel = false,
  size = 'sm',
}: VoiceStepBadgeProps) {
  const config = badgeConfig[type];

  const sizeClasses = {
    sm: 'px-1.5 py-0.5 text-[10px] gap-1',
    md: 'px-2 py-1 text-xs gap-1.5',
  };

  return (
    <span
      className={`
        inline-flex items-center rounded-full font-medium
        ${config.bgColor}
        ${config.textColor}
        ${sizeClasses[size]}
        ${className}
      `}
      title={config.title}
    >
      {config.icon}
      {showLabel && <span>{config.label}</span>}
    </span>
  );
}

export default VoiceStepBadge;
