'use client';

import React, { useState, useCallback, useEffect } from 'react';
import {
  RefreshCw,
  Maximize2,
  Minimize2,
  ExternalLink,
  Camera,
  ZoomIn,
  ZoomOut,
  Loader2,
} from 'lucide-react';
import { Button } from './ui/Button';

interface BrowserPreviewProps {
  screenshotUrl?: string | null;
  currentUrl?: string;
  title?: string;
  isLoading?: boolean;
  onRefresh?: () => void;
  onScreenshot?: () => void;
  refreshInterval?: number; // in milliseconds
  className?: string;
}

function BrowserPreview({
  screenshotUrl,
  currentUrl,
  title,
  isLoading = false,
  onRefresh,
  onScreenshot,
  refreshInterval,
  className = '',
}: BrowserPreviewProps) {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [zoom, setZoom] = useState(100);
  const [autoRefresh, setAutoRefresh] = useState(!!refreshInterval);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  // Auto-refresh functionality
  useEffect(() => {
    if (!autoRefresh || !refreshInterval || !onRefresh) return;

    const interval = setInterval(() => {
      onRefresh();
      setLastUpdated(new Date());
    }, refreshInterval);

    return () => clearInterval(interval);
  }, [autoRefresh, refreshInterval, onRefresh]);

  // Update last updated when screenshot changes
  useEffect(() => {
    if (screenshotUrl) {
      setLastUpdated(new Date());
    }
  }, [screenshotUrl]);

  const handleRefresh = useCallback(() => {
    onRefresh?.();
    setLastUpdated(new Date());
  }, [onRefresh]);

  const toggleFullscreen = useCallback(() => {
    setIsFullscreen((prev) => !prev);
  }, []);

  const handleZoomIn = useCallback(() => {
    setZoom((prev) => Math.min(prev + 25, 200));
  }, []);

  const handleZoomOut = useCallback(() => {
    setZoom((prev) => Math.max(prev - 25, 50));
  }, []);

  const resetZoom = useCallback(() => {
    setZoom(100);
  }, []);

  const openInNewTab = useCallback(() => {
    if (currentUrl) {
      window.open(currentUrl, '_blank', 'noopener,noreferrer');
    }
  }, [currentUrl]);

  const containerClass = isFullscreen
    ? 'fixed inset-0 z-50 flex flex-col bg-zinc-950'
    : `flex flex-col rounded-lg border border-zinc-200 bg-white overflow-hidden dark:border-zinc-800 dark:bg-zinc-900 ${className}`;

  return (
    <div className={containerClass}>
      {/* Browser chrome */}
      <div className="flex items-center justify-between border-b border-zinc-200 bg-zinc-100 px-3 py-2 dark:border-zinc-800 dark:bg-zinc-900">
        {/* URL bar */}
        <div className="flex flex-1 items-center gap-2">
          <div className="flex gap-1.5">
            <div className="h-3 w-3 rounded-full bg-red-500" />
            <div className="h-3 w-3 rounded-full bg-yellow-500" />
            <div className="h-3 w-3 rounded-full bg-green-500" />
          </div>
          <div className="ml-2 flex-1 rounded bg-white px-3 py-1 text-xs text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
            {currentUrl || 'about:blank'}
          </div>
        </div>

        {/* Controls */}
        <div className="ml-2 flex items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={handleRefresh}
            disabled={isLoading}
            className="h-7 w-7 p-0"
            title="Refresh"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          </Button>

          {onScreenshot && (
            <Button
              variant="ghost"
              size="sm"
              onClick={onScreenshot}
              className="h-7 w-7 p-0"
              title="Take screenshot"
            >
              <Camera className="h-3.5 w-3.5" />
            </Button>
          )}

          <Button
            variant="ghost"
            size="sm"
            onClick={handleZoomOut}
            disabled={zoom <= 50}
            className="h-7 w-7 p-0"
            title="Zoom out"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </Button>

          <button
            onClick={resetZoom}
            className="h-7 min-w-[3rem] rounded px-1 text-xs text-zinc-600 hover:bg-zinc-200 dark:text-zinc-400 dark:hover:bg-zinc-800"
            title="Reset zoom"
          >
            {zoom}%
          </button>

          <Button
            variant="ghost"
            size="sm"
            onClick={handleZoomIn}
            disabled={zoom >= 200}
            className="h-7 w-7 p-0"
            title="Zoom in"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </Button>

          {currentUrl && (
            <Button
              variant="ghost"
              size="sm"
              onClick={openInNewTab}
              className="h-7 w-7 p-0"
              title="Open in new tab"
            >
              <ExternalLink className="h-3.5 w-3.5" />
            </Button>
          )}

          <Button
            variant="ghost"
            size="sm"
            onClick={toggleFullscreen}
            className="h-7 w-7 p-0"
            title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
          >
            {isFullscreen ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </Button>
        </div>
      </div>

      {/* Title bar */}
      {title && (
        <div className="border-b border-zinc-200 bg-zinc-50 px-3 py-1.5 dark:border-zinc-800 dark:bg-zinc-900/50">
          <p className="truncate text-xs font-medium text-zinc-600 dark:text-zinc-400">
            {title}
          </p>
        </div>
      )}

      {/* Preview area */}
      <div
        className={`relative flex-1 overflow-auto bg-zinc-100 dark:bg-zinc-950 ${
          isFullscreen ? '' : 'min-h-[300px]'
        }`}
      >
        {isLoading && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-zinc-950/50 backdrop-blur-sm">
            <div className="flex items-center gap-2 rounded-lg bg-zinc-900 px-4 py-2 text-sm text-zinc-300">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading...
            </div>
          </div>
        )}

        {screenshotUrl ? (
          <div
            className="flex items-center justify-center p-4"
            style={{ transform: `scale(${zoom / 100})`, transformOrigin: 'top center' }}
          >
            <img
              src={screenshotUrl}
              alt="Browser preview"
              className="max-w-full rounded border border-zinc-200 shadow-lg dark:border-zinc-800"
              style={{ maxHeight: isFullscreen ? 'calc(100vh - 120px)' : '600px' }}
            />
          </div>
        ) : (
          <div className="flex h-full min-h-[300px] items-center justify-center">
            <div className="text-center">
              <div className="mb-4 flex justify-center">
                <div className="rounded-full bg-zinc-200 p-4 dark:bg-zinc-800">
                  <Camera className="h-8 w-8 text-zinc-400" />
                </div>
              </div>
              <p className="text-sm text-zinc-500 dark:text-zinc-400">
                No preview available
              </p>
              <p className="mt-1 text-xs text-zinc-400 dark:text-zinc-500">
                Start a browser session to see the preview
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Status bar */}
      <div className="flex items-center justify-between border-t border-zinc-200 bg-zinc-50 px-3 py-1 dark:border-zinc-800 dark:bg-zinc-900/50">
        <div className="flex items-center gap-3 text-xs text-zinc-500">
          {lastUpdated && (
            <span>
              Updated: {lastUpdated.toLocaleTimeString()}
            </span>
          )}
          {refreshInterval && (
            <button
              onClick={() => setAutoRefresh(!autoRefresh)}
              className={`flex items-center gap-1 rounded px-1.5 py-0.5 ${
                autoRefresh
                  ? 'bg-green-500/10 text-green-600'
                  : 'bg-zinc-200 text-zinc-500 dark:bg-zinc-800'
              }`}
            >
              <RefreshCw className="h-3 w-3" />
              Auto-refresh: {autoRefresh ? 'ON' : 'OFF'}
            </button>
          )}
        </div>
        <span className="text-xs text-zinc-500">
          Zoom: {zoom}%
        </span>
      </div>
    </div>
  );
}

export { BrowserPreview };
export type { BrowserPreviewProps };
