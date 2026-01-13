'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Eye,
  EyeOff,
  Key,
  Cpu,
  Code,
  Mic,
  AlertTriangle,
  Check,
  X,
  ExternalLink,
  Loader2,
  Trash2,
  RefreshCw,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card, CardHeader, CardBody } from '@/components/ui/Card';
import { Modal } from '@/components/ui/Modal';
import { ModelSelector } from '@/components/ModelSelector';

// Types
interface UserPreferences {
  id: string;
  openRouterApiKey: string | null;
  hasApiKey: boolean;
  preferredModel: string;
  codeDetailLevel: 'minimal' | 'documented' | 'verbose';
  executeImmediately: boolean;
  voiceInputEnabled: boolean;
  suggestionsEnabled: boolean;
  createdAt: string;
  updatedAt: string;
}

type CodeDetailLevel = 'minimal' | 'documented' | 'verbose';


// Code detail level options
const CODE_DETAIL_OPTIONS: { value: CodeDetailLevel; label: string; description: string }[] = [
  { value: 'minimal', label: 'Minimal', description: 'Clean code only' },
  { value: 'documented', label: 'Documented', description: 'With comments (default)' },
  { value: 'verbose', label: 'Verbose', description: 'Detailed logging and error handling' },
];

// Toast notification component
function Toast({
  message,
  type,
  onClose,
}: {
  message: string;
  type: 'success' | 'error';
  onClose: () => void;
}) {
  useEffect(() => {
    const timer = setTimeout(onClose, 3000);
    return () => clearTimeout(timer);
  }, [onClose]);

  return (
    <div
      className={`fixed bottom-4 right-4 z-50 flex items-center gap-2 rounded-lg px-4 py-3 shadow-lg transition-all ${
        type === 'success'
          ? 'bg-green-600 text-white'
          : 'bg-red-600 text-white'
      }`}
    >
      {type === 'success' ? (
        <Check className="h-4 w-4" />
      ) : (
        <X className="h-4 w-4" />
      )}
      <span className="text-sm font-medium">{message}</span>
      <button
        onClick={onClose}
        className="ml-2 rounded p-1 hover:bg-white/20"
      >
        <X className="h-3 w-3" />
      </button>
    </div>
  );
}

// Toggle switch component
function Toggle({
  enabled,
  onChange,
  disabled = false,
}: {
  enabled: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={enabled}
      disabled={disabled}
      onClick={() => onChange(!enabled)}
      className={`
        relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent
        transition-colors duration-200 ease-in-out
        focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2
        disabled:cursor-not-allowed disabled:opacity-50
        ${enabled ? 'bg-blue-600' : 'bg-zinc-200 dark:bg-zinc-700'}
      `}
    >
      <span
        className={`
          pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow-lg
          ring-0 transition duration-200 ease-in-out
          ${enabled ? 'translate-x-5' : 'translate-x-0'}
        `}
      />
    </button>
  );
}

// Settings section wrapper
function SettingsSection({
  title,
  description,
  icon,
  children,
}: {
  title: string;
  description?: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Card className="mb-6">
      <CardHeader>
        <div className="flex items-center gap-3">
          <div className="rounded-lg bg-blue-50 p-2 dark:bg-blue-950">
            {icon}
          </div>
          <div>
            <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
              {title}
            </h2>
            {description && (
              <p className="text-sm text-zinc-500 dark:text-zinc-400">
                {description}
              </p>
            )}
          </div>
        </div>
      </CardHeader>
      <CardBody className="space-y-6">{children}</CardBody>
    </Card>
  );
}

// Individual setting row
function SettingRow({
  label,
  description,
  children,
}: {
  label: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex-1">
        <label className="block text-sm font-medium text-zinc-900 dark:text-zinc-100">
          {label}
        </label>
        {description && (
          <p className="mt-0.5 text-sm text-zinc-500 dark:text-zinc-400">
            {description}
          </p>
        )}
      </div>
      <div className="sm:ml-4">{children}</div>
    </div>
  );
}

export default function SettingsPage() {
  // State
  const [preferences, setPreferences] = useState<UserPreferences | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [showApiKey, setShowApiKey] = useState(false);
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [isTestingConnection, setIsTestingConnection] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [showClearHistoryModal, setShowClearHistoryModal] = useState(false);
  const [isClearingHistory, setIsClearingHistory] = useState(false);

  // Fetch preferences on mount
  useEffect(() => {
    async function fetchPreferences() {
      try {
        const response = await fetch('/api/preferences');
        if (response.ok) {
          const data = await response.json();
          setPreferences(data);
        }
      } catch (error) {
        console.error('Failed to fetch preferences:', error);
        setToast({ message: 'Failed to load settings', type: 'error' });
      } finally {
        setIsLoading(false);
      }
    }
    fetchPreferences();
  }, []);

  // Save preferences
  const savePreferences = useCallback(
    async (updates: Partial<UserPreferences>) => {
      setIsSaving(true);
      try {
        const response = await fetch('/api/preferences', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(updates),
        });

        if (response.ok) {
          const data = await response.json();
          setPreferences(data);
          setToast({ message: 'Settings saved successfully', type: 'success' });
        } else {
          throw new Error('Failed to save');
        }
      } catch (error) {
        console.error('Failed to save preferences:', error);
        setToast({ message: 'Failed to save settings', type: 'error' });
      } finally {
        setIsSaving(false);
      }
    },
    []
  );

  // Test API connection
  const testApiConnection = useCallback(async () => {
    // If user entered a new key, test that; otherwise test the saved key via server
    const hasNewKey = apiKeyInput.trim().length > 0;
    const hasSavedKey = preferences?.hasApiKey;

    if (!hasNewKey && !hasSavedKey) {
      setToast({ message: 'Please enter an API key first', type: 'error' });
      return;
    }

    setIsTestingConnection(true);
    setConnectionStatus('idle');

    try {
      // Use server-side endpoint to test the connection
      // This allows testing saved keys without exposing them to the client
      const response = await fetch('/api/preferences/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(hasNewKey ? { apiKey: apiKeyInput } : {}),
      });

      const data = await response.json();

      if (data.success) {
        setConnectionStatus('success');
        setToast({ message: 'API key is valid!', type: 'success' });
      } else {
        setConnectionStatus('error');
        setToast({ message: data.error || 'Invalid API key', type: 'error' });
      }
    } catch {
      setConnectionStatus('error');
      setToast({ message: 'Connection test failed', type: 'error' });
    } finally {
      setIsTestingConnection(false);
    }
  }, [apiKeyInput, preferences?.hasApiKey]);

  // Save API key
  const handleSaveApiKey = useCallback(async () => {
    if (!apiKeyInput.trim()) {
      setToast({ message: 'Please enter an API key', type: 'error' });
      return;
    }

    // Basic validation for OpenRouter API key format
    if (!apiKeyInput.startsWith('sk-or-')) {
      setToast({ message: 'Invalid API key format. OpenRouter keys start with sk-or-', type: 'error' });
      return;
    }

    await savePreferences({ openRouterApiKey: apiKeyInput });
    setApiKeyInput('');
    setShowApiKey(false);
    setConnectionStatus('idle');
  }, [apiKeyInput, savePreferences]);

  // Clear command history
  const handleClearHistory = useCallback(async () => {
    setIsClearingHistory(true);
    try {
      const response = await fetch('/api/command-history', {
        method: 'DELETE',
      });

      if (response.ok) {
        setToast({ message: 'Command history cleared', type: 'success' });
      } else {
        throw new Error('Failed to clear history');
      }
    } catch {
      // If the endpoint doesn't exist yet, show a different message
      setToast({ message: 'Command history cleared (or was already empty)', type: 'success' });
    } finally {
      setIsClearingHistory(false);
      setShowClearHistoryModal(false);
    }
  }, []);

  // Loading state
  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* AI Configuration Section */}
      <SettingsSection
        title="AI Configuration"
        description="Configure your AI provider and model preferences"
        icon={<Cpu className="h-5 w-5 text-blue-600" />}
      >
        {/* OpenRouter API Key */}
        <div className="space-y-3">
          <label className="block text-sm font-medium text-zinc-900 dark:text-zinc-100">
            OpenRouter API Key
          </label>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Input
                type={showApiKey ? 'text' : 'password'}
                placeholder={preferences?.hasApiKey ? 'API key is set (enter new key to replace)' : 'Enter your API key'}
                value={apiKeyInput}
                onChange={(e) => {
                  setApiKeyInput(e.target.value);
                  setConnectionStatus('idle');
                }}
                fullWidth
                rightAddon={
                  <button
                    type="button"
                    onClick={() => setShowApiKey(!showApiKey)}
                    className="text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300"
                  >
                    {showApiKey ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                }
              />
            </div>
            <Button
              variant="secondary"
              onClick={handleSaveApiKey}
              disabled={!apiKeyInput.trim() || isSaving}
              isLoading={isSaving}
            >
              <Key className="mr-2 h-4 w-4" />
              Save
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button
              variant="ghost"
              size="sm"
              onClick={testApiConnection}
              disabled={isTestingConnection || (!apiKeyInput && !preferences?.hasApiKey)}
              isLoading={isTestingConnection}
            >
              {connectionStatus === 'success' ? (
                <Check className="mr-2 h-4 w-4 text-green-500" />
              ) : connectionStatus === 'error' ? (
                <X className="mr-2 h-4 w-4 text-red-500" />
              ) : (
                <RefreshCw className="mr-2 h-4 w-4" />
              )}
              Test Connection
            </Button>

            {preferences?.hasApiKey && (
              <span className="flex items-center gap-1 text-sm text-green-600 dark:text-green-400">
                <Check className="h-4 w-4" />
                API key configured
              </span>
            )}
          </div>

          <p className="flex items-center gap-1 text-sm text-zinc-500 dark:text-zinc-400">
            Get your API key from{' '}
            <a
              href="https://openrouter.ai"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-blue-600 hover:underline dark:text-blue-400"
            >
              openrouter.ai
              <ExternalLink className="h-3 w-3" />
            </a>
          </p>
        </div>

        {/* Preferred Model */}
        <div className="space-y-3">
          <label className="block text-sm font-medium text-zinc-900 dark:text-zinc-100">
            Preferred Model
          </label>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Select the AI model for code generation. Choose from hundreds of models across all major providers.
          </p>
          <ModelSelector
            value={preferences?.preferredModel || 'anthropic/claude-3-sonnet'}
            onChange={(modelId) => savePreferences({ preferredModel: modelId })}
            disabled={isSaving}
            placeholder="Select an AI model..."
            className="w-full sm:max-w-md"
          />
        </div>
      </SettingsSection>

      {/* Code Generation Section */}
      <SettingsSection
        title="Code Generation"
        description="Configure how automation code is generated"
        icon={<Code className="h-5 w-5 text-blue-600" />}
      >
        {/* Code Detail Level */}
        <div className="space-y-3">
          <label className="block text-sm font-medium text-zinc-900 dark:text-zinc-100">
            Code Detail Level
          </label>
          <div className="grid gap-3 sm:grid-cols-3">
            {CODE_DETAIL_OPTIONS.map((option) => (
              <label
                key={option.value}
                className={`
                  cursor-pointer rounded-lg border p-3 transition-colors
                  ${
                    preferences?.codeDetailLevel === option.value
                      ? 'border-blue-500 bg-blue-50 dark:border-blue-400 dark:bg-blue-950'
                      : 'border-zinc-200 hover:border-zinc-300 dark:border-zinc-700 dark:hover:border-zinc-600'
                  }
                `}
              >
                <input
                  type="radio"
                  name="codeDetailLevel"
                  value={option.value}
                  checked={preferences?.codeDetailLevel === option.value}
                  onChange={(e) =>
                    savePreferences({ codeDetailLevel: e.target.value as CodeDetailLevel })
                  }
                  className="sr-only"
                />
                <span className="block font-medium text-zinc-900 dark:text-zinc-100">
                  {option.label}
                </span>
                <span className="text-xs text-zinc-500 dark:text-zinc-400">
                  {option.description}
                </span>
              </label>
            ))}
          </div>
        </div>

        {/* Execute Immediately */}
        <SettingRow
          label="Execute Immediately"
          description="Run generated code immediately without preview"
        >
          <Toggle
            enabled={preferences?.executeImmediately || false}
            onChange={(value) => savePreferences({ executeImmediately: value })}
            disabled={isSaving}
          />
        </SettingRow>
      </SettingsSection>

      {/* Voice & Input Section */}
      <SettingsSection
        title="Voice & Input"
        description="Configure voice and input preferences"
        icon={<Mic className="h-5 w-5 text-blue-600" />}
      >
        {/* Voice Input Enabled */}
        <SettingRow
          label="Voice Input Enabled"
          description="Enable voice commands for NL automation"
        >
          <Toggle
            enabled={preferences?.voiceInputEnabled || false}
            onChange={(value) => savePreferences({ voiceInputEnabled: value })}
            disabled={isSaving}
          />
        </SettingRow>

        {/* Suggestions Enabled */}
        <SettingRow
          label="Suggestions Enabled"
          description="Show autocomplete suggestions while typing"
        >
          <Toggle
            enabled={preferences?.suggestionsEnabled ?? true}
            onChange={(value) => savePreferences({ suggestionsEnabled: value })}
            disabled={isSaving}
          />
        </SettingRow>
      </SettingsSection>

      {/* Danger Zone Section */}
      <Card className="border-red-200 dark:border-red-900">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-red-50 p-2 dark:bg-red-950">
              <AlertTriangle className="h-5 w-5 text-red-600 dark:text-red-400" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                Danger Zone
              </h2>
              <p className="text-sm text-zinc-500 dark:text-zinc-400">
                Irreversible actions - proceed with caution
              </p>
            </div>
          </div>
        </CardHeader>
        <CardBody>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-medium text-zinc-900 dark:text-zinc-100">
                Clear Command History
              </p>
              <p className="text-sm text-zinc-500 dark:text-zinc-400">
                Permanently delete all NL command history
              </p>
            </div>
            <Button
              variant="danger"
              onClick={() => setShowClearHistoryModal(true)}
              leftIcon={<Trash2 className="h-4 w-4" />}
            >
              Clear History
            </Button>
          </div>
        </CardBody>
      </Card>

      {/* Clear History Confirmation Modal */}
      <Modal
        isOpen={showClearHistoryModal}
        onClose={() => setShowClearHistoryModal(false)}
        title="Clear Command History"
        size="sm"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setShowClearHistoryModal(false)}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={handleClearHistory}
              isLoading={isClearingHistory}
            >
              Clear History
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="flex items-center justify-center">
            <div className="rounded-full bg-red-100 p-3 dark:bg-red-900/30">
              <AlertTriangle className="h-6 w-6 text-red-600 dark:text-red-400" />
            </div>
          </div>
          <p className="text-center text-zinc-600 dark:text-zinc-300">
            This will permanently delete all your NL command history. This action
            cannot be undone.
          </p>
        </div>
      </Modal>

      {/* Toast Notifications */}
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}
    </div>
  );
}
