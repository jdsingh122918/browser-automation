import React, { HTMLAttributes, ReactNode } from 'react';

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  noPadding?: boolean;
}

interface CardHeaderProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  action?: ReactNode;
}

interface CardBodyProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
}

interface CardFooterProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
}

function Card({ children, className = '', noPadding = false, ...props }: CardProps) {
  return (
    <div
      className={`
        rounded-xl border border-zinc-200 bg-white shadow-sm
        dark:border-zinc-800 dark:bg-zinc-900
        ${noPadding ? '' : 'p-0'}
        ${className}
      `}
      {...props}
    >
      {children}
    </div>
  );
}

function CardHeader({ children, action, className = '', ...props }: CardHeaderProps) {
  return (
    <div
      className={`
        flex items-center justify-between
        border-b border-zinc-200 px-6 py-4
        dark:border-zinc-800
        ${className}
      `}
      {...props}
    >
      <div className="font-semibold text-zinc-900 dark:text-zinc-100">
        {children}
      </div>
      {action && <div>{action}</div>}
    </div>
  );
}

function CardBody({ children, className = '', ...props }: CardBodyProps) {
  return (
    <div className={`px-6 py-4 ${className}`} {...props}>
      {children}
    </div>
  );
}

function CardFooter({ children, className = '', ...props }: CardFooterProps) {
  return (
    <div
      className={`
        flex items-center justify-end gap-3
        border-t border-zinc-200 px-6 py-4
        dark:border-zinc-800
        ${className}
      `}
      {...props}
    >
      {children}
    </div>
  );
}

export { Card, CardHeader, CardBody, CardFooter };
export type { CardProps, CardHeaderProps, CardBodyProps, CardFooterProps };
