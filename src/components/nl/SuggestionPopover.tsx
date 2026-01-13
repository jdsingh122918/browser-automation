'use client';

import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
  useMemo,
} from 'react';
import { createPortal } from 'react-dom';

export interface SuggestionPopoverProps {
  /** Array of suggestion strings */
  suggestions: string[];
  /** Whether the popover is open */
  isOpen: boolean;
  /** Callback when a suggestion is selected */
  onSelect: (suggestion: string) => void;
  /** Callback to close the popover */
  onClose: () => void;
  /** Current input value (for highlighting matching text) */
  inputValue: string;
  /** Ref to the anchor element (typically the input) */
  anchorRef: React.RefObject<HTMLElement | null>;
  /** Currently selected index (controlled from parent for keyboard navigation) */
  selectedIndex?: number;
  /** Callback when selected index changes */
  onSelectedIndexChange?: (index: number) => void;
  /** Loading state */
  isLoading?: boolean;
  /** Additional CSS classes */
  className?: string;
}

/**
 * Inline autocomplete suggestions popover.
 * Displays below the input with matching text highlighted.
 * Supports keyboard navigation (arrow keys), Enter/Tab to accept, Escape to dismiss.
 */
function SuggestionPopover({
  suggestions,
  isOpen,
  onSelect,
  onClose,
  inputValue,
  anchorRef,
  selectedIndex: controlledIndex,
  onSelectedIndexChange,
  isLoading = false,
  className = '',
}: SuggestionPopoverProps) {
  const popoverRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState({ top: 0, left: 0, width: 0 });
  const [internalIndex, setInternalIndex] = useState(0);
  const [mounted, setMounted] = useState(false);

  // Use controlled index if provided, otherwise use internal state
  const selectedIndex = controlledIndex ?? internalIndex;
  const setSelectedIndex = onSelectedIndexChange ?? setInternalIndex;

  // Set mounted state for portal rendering
  useEffect(() => {
    setMounted(true);
    return () => setMounted(false);
  }, []);

  // Update position when anchor element changes or when opening
  useEffect(() => {
    if (!isOpen || !anchorRef.current) return;

    const updatePosition = () => {
      const rect = anchorRef.current?.getBoundingClientRect();
      if (rect) {
        setPosition({
          top: rect.bottom + window.scrollY + 4,
          left: rect.left + window.scrollX,
          width: rect.width,
        });
      }
    };

    updatePosition();

    // Update on scroll/resize
    window.addEventListener('scroll', updatePosition, true);
    window.addEventListener('resize', updatePosition);

    return () => {
      window.removeEventListener('scroll', updatePosition, true);
      window.removeEventListener('resize', updatePosition);
    };
  }, [isOpen, anchorRef]);

  // Reset selected index when suggestions change
  useEffect(() => {
    if (suggestions.length > 0) {
      setSelectedIndex(0);
    }
  }, [suggestions, setSelectedIndex]);

  // Handle click outside to close
  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(event.target as Node) &&
        anchorRef.current &&
        !anchorRef.current.contains(event.target as Node)
      ) {
        onClose();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen, onClose, anchorRef]);

  // Handle keyboard navigation
  useEffect(() => {
    if (!isOpen || suggestions.length === 0) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      switch (event.key) {
        case 'ArrowDown':
          event.preventDefault();
          setSelectedIndex((selectedIndex + 1) % suggestions.length);
          break;
        case 'ArrowUp':
          event.preventDefault();
          setSelectedIndex(
            selectedIndex === 0 ? suggestions.length - 1 : selectedIndex - 1
          );
          break;
        case 'Tab':
        case 'Enter':
          if (suggestions[selectedIndex]) {
            event.preventDefault();
            onSelect(suggestions[selectedIndex]);
          }
          break;
        case 'Escape':
          event.preventDefault();
          onClose();
          break;
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, suggestions, selectedIndex, setSelectedIndex, onSelect, onClose]);

  // Scroll selected item into view
  useEffect(() => {
    if (!isOpen || !popoverRef.current) return;

    const selectedElement = popoverRef.current.querySelector(
      `[data-index="${selectedIndex}"]`
    );
    if (selectedElement) {
      selectedElement.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [isOpen, selectedIndex]);

  // Highlight matching text in suggestion
  const highlightMatch = useCallback(
    (suggestion: string) => {
      if (!inputValue) {
        return <span>{suggestion}</span>;
      }

      const lowerSuggestion = suggestion.toLowerCase();
      const lowerInput = inputValue.toLowerCase();
      const matchIndex = lowerSuggestion.indexOf(lowerInput);

      if (matchIndex === -1) {
        return <span>{suggestion}</span>;
      }

      const before = suggestion.slice(0, matchIndex);
      const match = suggestion.slice(matchIndex, matchIndex + inputValue.length);
      const after = suggestion.slice(matchIndex + inputValue.length);

      return (
        <>
          {before && <span>{before}</span>}
          <span className="font-semibold text-blue-600 dark:text-blue-400">
            {match}
          </span>
          {after && <span>{after}</span>}
        </>
      );
    },
    [inputValue]
  );

  // Get the ghost text (completion preview)
  const ghostText = useMemo(() => {
    if (suggestions.length === 0 || !inputValue) return null;
    const firstSuggestion = suggestions[selectedIndex] || suggestions[0];
    if (firstSuggestion.toLowerCase().startsWith(inputValue.toLowerCase())) {
      return firstSuggestion.slice(inputValue.length);
    }
    return null;
  }, [suggestions, inputValue, selectedIndex]);

  // Don't render if not open or not mounted
  if (!isOpen || !mounted || (suggestions.length === 0 && !isLoading)) {
    return null;
  }

  const popoverContent = (
    <div
      ref={popoverRef}
      className={`
        fixed z-50 overflow-hidden rounded-lg border border-zinc-200 bg-white shadow-lg
        dark:border-zinc-700 dark:bg-zinc-900
        ${className}
      `}
      style={{
        top: `${position.top}px`,
        left: `${position.left}px`,
        width: `${position.width}px`,
        maxHeight: '300px',
      }}
      role="listbox"
      aria-label="Suggestions"
    >
      {/* Ghost text hint */}
      {ghostText && (
        <div className="border-b border-zinc-100 px-3 py-2 text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
          Press <kbd className="rounded bg-zinc-100 px-1 py-0.5 font-mono text-xs dark:bg-zinc-800">Tab</kbd> to accept:
          <span className="ml-1 text-zinc-700 dark:text-zinc-300">{inputValue}</span>
          <span className="text-zinc-400 dark:text-zinc-500">{ghostText}</span>
        </div>
      )}

      {/* Loading state */}
      {isLoading && suggestions.length === 0 && (
        <div className="flex items-center justify-center py-4 text-sm text-zinc-500 dark:text-zinc-400">
          <svg
            className="mr-2 h-4 w-4 animate-spin"
            viewBox="0 0 24 24"
            fill="none"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
            />
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
            />
          </svg>
          Loading suggestions...
        </div>
      )}

      {/* Suggestions list */}
      {suggestions.length > 0 && (
        <ul className="max-h-64 overflow-y-auto py-1" role="listbox">
          {suggestions.map((suggestion, index) => (
            <li
              key={`${suggestion}-${index}`}
              data-index={index}
              role="option"
              aria-selected={index === selectedIndex}
              onClick={() => onSelect(suggestion)}
              onMouseEnter={() => setSelectedIndex(index)}
              className={`
                cursor-pointer px-3 py-2 text-sm transition-colors
                ${
                  index === selectedIndex
                    ? 'bg-blue-50 text-blue-900 dark:bg-blue-900/30 dark:text-blue-100'
                    : 'text-zinc-700 hover:bg-zinc-50 dark:text-zinc-300 dark:hover:bg-zinc-800'
                }
              `}
            >
              {highlightMatch(suggestion)}
            </li>
          ))}
        </ul>
      )}

      {/* Keyboard shortcuts hint */}
      <div className="flex items-center justify-between border-t border-zinc-100 px-3 py-1.5 text-xs text-zinc-400 dark:border-zinc-800 dark:text-zinc-500">
        <span>
          <kbd className="rounded bg-zinc-100 px-1 py-0.5 font-mono dark:bg-zinc-800">
            Up
          </kbd>
          <kbd className="ml-1 rounded bg-zinc-100 px-1 py-0.5 font-mono dark:bg-zinc-800">
            Down
          </kbd>
          {' '}to navigate
        </span>
        <span>
          <kbd className="rounded bg-zinc-100 px-1 py-0.5 font-mono dark:bg-zinc-800">
            Enter
          </kbd>
          {' '}to select
        </span>
        <span>
          <kbd className="rounded bg-zinc-100 px-1 py-0.5 font-mono dark:bg-zinc-800">
            Esc
          </kbd>
          {' '}to close
        </span>
      </div>
    </div>
  );

  // Render in portal to avoid z-index issues
  return createPortal(popoverContent, document.body);
}

export { SuggestionPopover };
