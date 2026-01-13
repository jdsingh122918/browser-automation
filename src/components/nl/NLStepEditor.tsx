'use client';

import React, { useState, useCallback, useEffect } from 'react';
import {
  X,
  RefreshCw,
  Save,
  Trash2,
  MessageSquare,
  Code,
  Loader2,
  AlertTriangle,
} from 'lucide-react';
import { Button } from '../ui/Button';

/**
 * Props for NLStepEditor component
 */
export interface NLStepEditorProps {
  /** The original natural language input */
  originalNL: string;
  /** The generated Playwright code */
  generatedCode: string;
  /** Callback when user saves the (possibly edited) code */
  onSave: (code: string) => void;
  /** Callback to regenerate the code from the original NL */
  onRegenerate: () => void;
  /** Callback when user deletes this step */
  onDelete: () => void;
  /** Whether the editor modal is open */
  isOpen: boolean;
  /** Callback to close the modal */
  onClose: () => void;
  /** Whether regeneration is in progress */
  isRegenerating?: boolean;
  /** Error message from regeneration attempt */
  regenerateError?: string | null;
}

/**
 * NLStepEditor Component
 *
 * A modal editor for editing steps that were added via natural language input.
 * Allows users to view the original NL command, edit the generated code,
 * regenerate the code, or delete the step.
 *
 * @example
 * ```tsx
 * <NLStepEditor
 *   originalNL="Click the submit button"
 *   generatedCode="await page.click('button[type=\"submit\"]');"
 *   onSave={(code) => updateStep(stepId, code)}
 *   onRegenerate={() => regenerateStep(stepId)}
 *   onDelete={() => deleteStep(stepId)}
 *   isOpen={isEditorOpen}
 *   onClose={() => setIsEditorOpen(false)}
 * />
 * ```
 */
export function NLStepEditor({
  originalNL,
  generatedCode,
  onSave,
  onRegenerate,
  onDelete,
  isOpen,
  onClose,
  isRegenerating = false,
  regenerateError = null,
}: NLStepEditorProps) {
  // Local state for edited code
  const [editedCode, setEditedCode] = useState(generatedCode);
  const [hasChanges, setHasChanges] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  // Reset edited code when generated code changes (e.g., after regeneration)
  useEffect(() => {
    setEditedCode(generatedCode);
    setHasChanges(false);
  }, [generatedCode]);

  // Handle code change
  const handleCodeChange = useCallback(
    (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      const newCode = e.target.value;
      setEditedCode(newCode);
      setHasChanges(newCode !== generatedCode);
    },
    [generatedCode]
  );

  // Handle save
  const handleSave = useCallback(() => {
    onSave(editedCode);
    onClose();
  }, [editedCode, onSave, onClose]);

  // Handle delete
  const handleDelete = useCallback(() => {
    if (showDeleteConfirm) {
      onDelete();
      onClose();
    } else {
      setShowDeleteConfirm(true);
    }
  }, [showDeleteConfirm, onDelete, onClose]);

  // Handle regenerate
  const handleRegenerate = useCallback(() => {
    setShowDeleteConfirm(false);
    onRegenerate();
  }, [onRegenerate]);

  // Handle close
  const handleClose = useCallback(() => {
    setShowDeleteConfirm(false);
    onClose();
  }, [onClose]);

  // Handle keyboard shortcuts
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      // Cmd/Ctrl + S to save
      if ((e.metaKey || e.ctrlKey) && e.key === 's') {
        e.preventDefault();
        handleSave();
      }
      // Escape to close
      if (e.key === 'Escape') {
        handleClose();
      }
    },
    [handleSave, handleClose]
  );

  // Reset delete confirm on close
  useEffect(() => {
    if (!isOpen) {
      setShowDeleteConfirm(false);
    }
  }, [isOpen]);

  if (!isOpen) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center"
      onKeyDown={handleKeyDown}
    >
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
        onClick={handleClose}
      />

      {/* Modal */}
      <div className="relative z-10 w-full max-w-2xl rounded-xl bg-white shadow-2xl dark:bg-zinc-900">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-200 px-6 py-4 dark:border-zinc-800">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-blue-100 p-2 dark:bg-blue-900/30">
              <MessageSquare className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                Edit NL Step
              </h2>
              <p className="text-sm text-zinc-500 dark:text-zinc-400">
                Modify the generated code for this step
              </p>
            </div>
          </div>

          <button
            onClick={handleClose}
            className="rounded-lg p-2 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600 dark:hover:bg-zinc-800 dark:hover:text-zinc-300"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content */}
        <div className="space-y-4 p-6">
          {/* Original NL Input */}
          <div>
            <label className="mb-2 flex items-center gap-2 text-sm font-medium text-zinc-700 dark:text-zinc-300">
              <MessageSquare className="h-4 w-4" />
              Original Command
            </label>
            <div className="rounded-lg border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
              "{originalNL}"
            </div>
          </div>

          {/* Generated/Edited Code */}
          <div>
            <label className="mb-2 flex items-center gap-2 text-sm font-medium text-zinc-700 dark:text-zinc-300">
              <Code className="h-4 w-4" />
              Generated Code
              {hasChanges && (
                <span className="rounded-full bg-yellow-100 px-2 py-0.5 text-xs text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400">
                  Modified
                </span>
              )}
            </label>
            <textarea
              value={editedCode}
              onChange={handleCodeChange}
              rows={8}
              disabled={isRegenerating}
              className={`
                w-full rounded-lg border bg-white px-4 py-3
                font-mono text-sm text-zinc-900
                placeholder-zinc-400 transition-colors
                focus:outline-none focus:ring-2 focus:ring-blue-500/20
                disabled:cursor-not-allowed disabled:opacity-60
                dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100
                ${
                  hasChanges
                    ? 'border-yellow-300 dark:border-yellow-700'
                    : 'border-zinc-300 dark:border-zinc-700'
                }
              `}
              placeholder="Enter Playwright code..."
            />
          </div>

          {/* Regenerate Error */}
          {regenerateError && (
            <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-400">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{regenerateError}</span>
            </div>
          )}

          {/* Delete Confirmation */}
          {showDeleteConfirm && (
            <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-400">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>Click delete again to confirm removal of this step.</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-zinc-200 px-6 py-4 dark:border-zinc-800">
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={handleRegenerate}
              disabled={isRegenerating}
              leftIcon={
                isRegenerating ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <RefreshCw className="h-4 w-4" />
                )
              }
            >
              {isRegenerating ? 'Regenerating...' : 'Regenerate'}
            </Button>

            <Button
              variant="ghost"
              size="sm"
              onClick={handleDelete}
              className={`
                ${
                  showDeleteConfirm
                    ? 'bg-red-100 text-red-700 hover:bg-red-200 dark:bg-red-900/30 dark:text-red-400'
                    : 'text-red-500 hover:bg-red-50 hover:text-red-600'
                }
              `}
              leftIcon={<Trash2 className="h-4 w-4" />}
            >
              Delete
            </Button>
          </div>

          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={handleClose}>
              Cancel
            </Button>

            <Button
              variant="primary"
              size="sm"
              onClick={handleSave}
              disabled={!editedCode.trim()}
              leftIcon={<Save className="h-4 w-4" />}
            >
              {hasChanges ? 'Save Changes' : 'Save'}
            </Button>
          </div>
        </div>

        {/* Keyboard shortcut hint */}
        <div className="border-t border-zinc-100 bg-zinc-50 px-6 py-2 dark:border-zinc-800 dark:bg-zinc-900/50">
          <p className="text-center text-xs text-zinc-400">
            Press <kbd className="rounded bg-zinc-200 px-1.5 py-0.5 font-mono text-zinc-600 dark:bg-zinc-700 dark:text-zinc-300">Cmd+S</kbd> to save,{' '}
            <kbd className="rounded bg-zinc-200 px-1.5 py-0.5 font-mono text-zinc-600 dark:bg-zinc-700 dark:text-zinc-300">Esc</kbd> to close
          </p>
        </div>
      </div>
    </div>
  );
}

export default NLStepEditor;
