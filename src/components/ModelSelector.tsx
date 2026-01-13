'use client';

import React, {
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from 'react';
import {
  Search,
  ChevronDown,
  Check,
  Loader2,
  Sparkles,
  Image as ImageIcon,
  Zap,
  Clock,
  Star,
  StarOff,
  X,
  AlertCircle,
  Code,
  DollarSign,
  MessageSquare,
  ExternalLink,
} from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import type {
  ProcessedModel,
  ModelGroup,
  ModelsApiResponse,
} from '@/types/openrouter';
import { PROVIDER_INFO } from '@/types/openrouter';

// ============================================================================
// Types
// ============================================================================

interface ModelSelectorProps {
  /** Currently selected model ID */
  value: string;
  /** Callback when model changes */
  onChange: (modelId: string) => void;
  /** Whether the selector is disabled */
  disabled?: boolean;
  /** Placeholder text when no model selected */
  placeholder?: string;
  /** Additional class names */
  className?: string;
}

type FilterTab = 'all' | 'recommended' | 'free' | 'favorites' | 'recent';

// ============================================================================
// Local Storage Helpers
// ============================================================================

const FAVORITES_KEY = 'openrouter-favorite-models';
const RECENT_KEY = 'openrouter-recent-models';
const MAX_RECENT = 5;

function getFavorites(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const stored = localStorage.getItem(FAVORITES_KEY);
    return stored ? JSON.parse(stored) : [];
  } catch {
    return [];
  }
}

function setFavorites(favorites: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites));
  } catch {
    // Ignore storage errors
  }
}

function getRecentModels(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const stored = localStorage.getItem(RECENT_KEY);
    return stored ? JSON.parse(stored) : [];
  } catch {
    return [];
  }
}

function addRecentModel(modelId: string): void {
  if (typeof window === 'undefined') return;
  try {
    const recent = getRecentModels().filter(id => id !== modelId);
    recent.unshift(modelId);
    localStorage.setItem(RECENT_KEY, JSON.stringify(recent.slice(0, MAX_RECENT)));
  } catch {
    // Ignore storage errors
  }
}

// ============================================================================
// Provider Badge Component
// ============================================================================

function ProviderBadge({ provider }: { provider: string }) {
  const info = PROVIDER_INFO[provider.toLowerCase()];
  const color = info?.color || '#6B7280';

  return (
    <span
      className="inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium"
      style={{
        backgroundColor: `${color}15`,
        color: color,
      }}
    >
      {info?.name || provider}
    </span>
  );
}

// ============================================================================
// Model Card Component
// ============================================================================

interface ModelCardProps {
  model: ProcessedModel;
  isSelected: boolean;
  isFavorite: boolean;
  onSelect: () => void;
  onToggleFavorite: () => void;
}

function ModelCard({
  model,
  isSelected,
  isFavorite,
  onSelect,
  onToggleFavorite,
}: ModelCardProps) {
  return (
    <div
      className={`
        group relative cursor-pointer rounded-lg border p-3 transition-all
        hover:border-blue-300 hover:bg-blue-50/50 dark:hover:border-blue-700 dark:hover:bg-blue-950/30
        ${
          isSelected
            ? 'border-blue-500 bg-blue-50 ring-1 ring-blue-500 dark:border-blue-400 dark:bg-blue-950/50'
            : 'border-zinc-200 dark:border-zinc-700'
        }
      `}
      onClick={onSelect}
      role="option"
      aria-selected={isSelected}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="font-medium text-zinc-900 dark:text-zinc-100 truncate">
              {model.name}
            </h3>
            {isSelected && (
              <Check className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
            )}
          </div>
          <div className="mt-1 flex items-center gap-2">
            <ProviderBadge provider={model.providerSlug} />
            {model.isRecommendedForCode && (
              <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700 dark:bg-green-900/30 dark:text-green-400">
                <Code className="h-3 w-3" />
                Code
              </span>
            )}
          </div>
        </div>
        <button
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite();
          }}
          className={`
            shrink-0 rounded p-1 transition-colors
            ${
              isFavorite
                ? 'text-yellow-500 hover:text-yellow-600'
                : 'text-zinc-400 hover:text-yellow-500 opacity-0 group-hover:opacity-100'
            }
          `}
          aria-label={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
        >
          {isFavorite ? (
            <Star className="h-4 w-4 fill-current" />
          ) : (
            <StarOff className="h-4 w-4" />
          )}
        </button>
      </div>

      {/* Description */}
      {model.description && (
        <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400 line-clamp-2">
          {model.description}
        </p>
      )}

      {/* Stats */}
      <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-zinc-500 dark:text-zinc-400">
        <span className="flex items-center gap-1" title="Context window">
          <MessageSquare className="h-3 w-3" />
          {model.contextLengthFormatted}
        </span>
        <span
          className={`flex items-center gap-1 ${model.isFree ? 'text-green-600 dark:text-green-400' : ''}`}
          title="Pricing per 1M tokens (input / output)"
        >
          <DollarSign className="h-3 w-3" />
          {model.pricingFormatted}
        </span>
        {model.supportsImages && (
          <span className="flex items-center gap-1 text-purple-600 dark:text-purple-400" title="Supports images">
            <ImageIcon className="h-3 w-3" />
            Vision
          </span>
        )}
        {model.supportsFunctionCalling && (
          <span className="flex items-center gap-1 text-blue-600 dark:text-blue-400" title="Supports function calling">
            <Zap className="h-3 w-3" />
            Tools
          </span>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// Model Selector Trigger
// ============================================================================

interface ModelSelectorTriggerProps {
  selectedModel: ProcessedModel | null;
  isLoading: boolean;
  disabled: boolean;
  placeholder: string;
  onClick: () => void;
}

function ModelSelectorTrigger({
  selectedModel,
  isLoading,
  disabled,
  placeholder,
  onClick,
}: ModelSelectorTriggerProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || isLoading}
      className={`
        relative flex w-full items-center justify-between gap-2
        rounded-lg border px-3 py-2 text-left text-sm
        transition-colors duration-200
        focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-0
        disabled:cursor-not-allowed disabled:opacity-50
        ${
          selectedModel
            ? 'border-zinc-300 dark:border-zinc-700'
            : 'border-zinc-300 dark:border-zinc-700'
        }
        bg-white dark:bg-zinc-900
      `}
    >
      {isLoading ? (
        <span className="flex items-center gap-2 text-zinc-400">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading models...
        </span>
      ) : selectedModel ? (
        <div className="flex items-center gap-2 min-w-0">
          <ProviderBadge provider={selectedModel.providerSlug} />
          <span className="truncate font-medium text-zinc-900 dark:text-zinc-100">
            {selectedModel.name}
          </span>
          <span className="shrink-0 text-xs text-zinc-500 dark:text-zinc-400">
            {selectedModel.contextLengthFormatted}
          </span>
        </div>
      ) : (
        <span className="text-zinc-400">{placeholder}</span>
      )}
      <ChevronDown className="h-4 w-4 shrink-0 text-zinc-400" />
    </button>
  );
}

// ============================================================================
// Filter Tabs
// ============================================================================

interface FilterTabsProps {
  activeTab: FilterTab;
  onTabChange: (tab: FilterTab) => void;
  counts: Record<FilterTab, number>;
}

function FilterTabs({ activeTab, onTabChange, counts }: FilterTabsProps) {
  const tabs: { id: FilterTab; label: string; icon: React.ReactNode }[] = [
    { id: 'all', label: 'All', icon: null },
    { id: 'recommended', label: 'Recommended', icon: <Sparkles className="h-3.5 w-3.5" /> },
    { id: 'free', label: 'Free', icon: <DollarSign className="h-3.5 w-3.5" /> },
    { id: 'favorites', label: 'Favorites', icon: <Star className="h-3.5 w-3.5" /> },
    { id: 'recent', label: 'Recent', icon: <Clock className="h-3.5 w-3.5" /> },
  ];

  return (
    <div className="flex gap-1 overflow-x-auto pb-1">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          onClick={() => onTabChange(tab.id)}
          className={`
            flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium
            transition-colors
            ${
              activeTab === tab.id
                ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-blue-300'
                : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800'
            }
          `}
        >
          {tab.icon}
          {tab.label}
          {counts[tab.id] > 0 && (
            <span className="ml-1 rounded-full bg-zinc-200 px-1.5 py-0.5 text-xs dark:bg-zinc-700">
              {counts[tab.id]}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

// ============================================================================
// Provider Filter Pills
// ============================================================================

interface ProviderFilterProps {
  providers: string[];
  selectedProviders: string[];
  onToggleProvider: (provider: string) => void;
  onClearProviders: () => void;
}

function ProviderFilter({
  providers,
  selectedProviders,
  onToggleProvider,
  onClearProviders,
}: ProviderFilterProps) {
  if (providers.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-1.5">
      {selectedProviders.length > 0 && (
        <button
          onClick={onClearProviders}
          className="flex items-center gap-1 rounded-full bg-zinc-200 px-2 py-1 text-xs font-medium text-zinc-600 hover:bg-zinc-300 dark:bg-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-600"
        >
          <X className="h-3 w-3" />
          Clear
        </button>
      )}
      {providers.slice(0, 10).map((provider) => {
        const info = PROVIDER_INFO[provider];
        const isSelected = selectedProviders.includes(provider);
        const color = info?.color || '#6B7280';

        return (
          <button
            key={provider}
            onClick={() => onToggleProvider(provider)}
            className={`
              rounded-full px-2.5 py-1 text-xs font-medium transition-all
              ${
                isSelected
                  ? 'ring-2 ring-offset-1 dark:ring-offset-zinc-900'
                  : 'hover:opacity-80'
              }
            `}
            style={
              {
                backgroundColor: isSelected ? color : `${color}20`,
                color: isSelected ? 'white' : color,
                '--tw-ring-color': color,
              } as React.CSSProperties
            }
          >
            {info?.name || provider}
          </button>
        );
      })}
    </div>
  );
}

// ============================================================================
// Main ModelSelector Component
// ============================================================================

export function ModelSelector({
  value,
  onChange,
  disabled = false,
  placeholder = 'Select a model...',
  className = '',
}: ModelSelectorProps) {
  // State
  const [isOpen, setIsOpen] = useState(false);
  const [models, setModels] = useState<ProcessedModel[]>([]);
  const [groups, setGroups] = useState<ModelGroup[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<FilterTab>('all');
  const [selectedProviders, setSelectedProviders] = useState<string[]>([]);
  const [favorites, setFavoritesState] = useState<string[]>([]);
  const [recentModels, setRecentModels] = useState<string[]>([]);

  const searchInputRef = useRef<HTMLInputElement>(null);

  // Load favorites and recent from localStorage
  useEffect(() => {
    setFavoritesState(getFavorites());
    setRecentModels(getRecentModels());
  }, []);

  // Fetch models
  const fetchModels = useCallback(async () => {
    if (models.length > 0) return; // Already loaded

    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/models');
      if (!response.ok) {
        throw new Error('Failed to fetch models');
      }

      const data: ModelsApiResponse = await response.json();
      setModels(data.models);
      setGroups(data.groups);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load models');
    } finally {
      setIsLoading(false);
    }
  }, [models.length]);

  // Load models when modal opens
  useEffect(() => {
    if (isOpen) {
      fetchModels();
      // Focus search input
      setTimeout(() => {
        searchInputRef.current?.focus();
      }, 100);
    }
  }, [isOpen, fetchModels]);

  // Get selected model
  const selectedModel = useMemo(() => {
    return models.find((m) => m.id === value) || null;
  }, [models, value]);

  // Get all unique providers
  const allProviders = useMemo(() => {
    const providerSet = new Set(models.map((m) => m.providerSlug));
    return Array.from(providerSet);
  }, [models]);

  // Filter models based on search, tab, and provider filters
  const filteredModels = useMemo(() => {
    let result = models;

    // Filter by tab
    switch (activeTab) {
      case 'recommended':
        result = result.filter((m) => m.isRecommendedForCode);
        break;
      case 'free':
        result = result.filter((m) => m.isFree);
        break;
      case 'favorites':
        result = result.filter((m) => favorites.includes(m.id));
        break;
      case 'recent':
        result = recentModels
          .map((id) => models.find((m) => m.id === id))
          .filter((m): m is ProcessedModel => m !== undefined);
        break;
    }

    // Filter by selected providers
    if (selectedProviders.length > 0) {
      result = result.filter((m) => selectedProviders.includes(m.providerSlug));
    }

    // Filter by search query
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase().trim();
      result = result.filter(
        (m) =>
          m.name.toLowerCase().includes(query) ||
          m.provider.toLowerCase().includes(query) ||
          m.id.toLowerCase().includes(query) ||
          m.description?.toLowerCase().includes(query)
      );
    }

    return result;
  }, [models, activeTab, selectedProviders, searchQuery, favorites, recentModels]);

  // Group filtered models by provider
  const filteredGroups = useMemo(() => {
    if (activeTab === 'recent') {
      // For recent tab, maintain order
      return [
        {
          provider: 'Recently Used',
          providerSlug: 'recent',
          models: filteredModels,
        },
      ];
    }

    const groupMap = new Map<string, ProcessedModel[]>();

    for (const model of filteredModels) {
      const existing = groupMap.get(model.providerSlug) || [];
      existing.push(model);
      groupMap.set(model.providerSlug, existing);
    }

    // Sort groups by priority
    const priorityProviders = ['anthropic', 'openai', 'google', 'meta-llama', 'mistralai', 'deepseek'];
    const result: ModelGroup[] = [];

    for (const providerSlug of priorityProviders) {
      const models = groupMap.get(providerSlug);
      if (models && models.length > 0) {
        result.push({
          provider: models[0].provider,
          providerSlug,
          models,
        });
        groupMap.delete(providerSlug);
      }
    }

    // Add remaining providers
    for (const [providerSlug, models] of groupMap) {
      result.push({
        provider: models[0].provider,
        providerSlug,
        models,
      });
    }

    return result;
  }, [filteredModels, activeTab]);

  // Tab counts
  const tabCounts = useMemo(
    () => ({
      all: models.length,
      recommended: models.filter((m) => m.isRecommendedForCode).length,
      free: models.filter((m) => m.isFree).length,
      favorites: favorites.length,
      recent: recentModels.length,
    }),
    [models, favorites, recentModels]
  );

  // Handlers
  const handleSelect = useCallback(
    (modelId: string) => {
      onChange(modelId);
      addRecentModel(modelId);
      setRecentModels(getRecentModels());
      setIsOpen(false);
      setSearchQuery('');
    },
    [onChange]
  );

  const handleToggleFavorite = useCallback((modelId: string) => {
    setFavoritesState((prev) => {
      const newFavorites = prev.includes(modelId)
        ? prev.filter((id) => id !== modelId)
        : [...prev, modelId];
      setFavorites(newFavorites);
      return newFavorites;
    });
  }, []);

  const handleToggleProvider = useCallback((provider: string) => {
    setSelectedProviders((prev) =>
      prev.includes(provider)
        ? prev.filter((p) => p !== provider)
        : [...prev, provider]
    );
  }, []);

  const handleClearProviders = useCallback(() => {
    setSelectedProviders([]);
  }, []);

  return (
    <div className={className}>
      {/* Trigger Button */}
      <ModelSelectorTrigger
        selectedModel={selectedModel}
        isLoading={isLoading && models.length === 0}
        disabled={disabled}
        placeholder={placeholder}
        onClick={() => setIsOpen(true)}
      />

      {/* Modal */}
      <Modal
        isOpen={isOpen}
        onClose={() => {
          setIsOpen(false);
          setSearchQuery('');
        }}
        title="Select Model"
        size="full"
      >
        <div className="flex h-[600px] flex-col gap-4">
          {/* Search */}
          <div className="shrink-0">
            <Input
              ref={searchInputRef}
              type="text"
              placeholder="Search models by name, provider, or description..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              fullWidth
              leftAddon={<Search className="h-4 w-4 text-zinc-400" />}
              rightAddon={
                searchQuery && (
                  <button
                    onClick={() => setSearchQuery('')}
                    className="text-zinc-400 hover:text-zinc-600"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )
              }
            />
          </div>

          {/* Tabs */}
          <div className="shrink-0">
            <FilterTabs
              activeTab={activeTab}
              onTabChange={setActiveTab}
              counts={tabCounts}
            />
          </div>

          {/* Provider Filter */}
          {activeTab === 'all' && (
            <div className="shrink-0">
              <ProviderFilter
                providers={allProviders}
                selectedProviders={selectedProviders}
                onToggleProvider={handleToggleProvider}
                onClearProviders={handleClearProviders}
              />
            </div>
          )}

          {/* Models List */}
          <div className="min-h-0 flex-1 overflow-y-auto">
            {isLoading ? (
              <div className="flex h-full items-center justify-center">
                <div className="flex flex-col items-center gap-3 text-zinc-500">
                  <Loader2 className="h-8 w-8 animate-spin" />
                  <p>Loading models...</p>
                </div>
              </div>
            ) : error ? (
              <div className="flex h-full items-center justify-center">
                <div className="flex flex-col items-center gap-3 text-center">
                  <AlertCircle className="h-8 w-8 text-red-500" />
                  <p className="text-red-600 dark:text-red-400">{error}</p>
                  <Button variant="secondary" size="sm" onClick={fetchModels}>
                    Retry
                  </Button>
                </div>
              </div>
            ) : filteredModels.length === 0 ? (
              <div className="flex h-full items-center justify-center">
                <div className="flex flex-col items-center gap-2 text-center text-zinc-500">
                  <Search className="h-8 w-8" />
                  <p>No models found</p>
                  {searchQuery && (
                    <button
                      onClick={() => setSearchQuery('')}
                      className="text-sm text-blue-600 hover:underline dark:text-blue-400"
                    >
                      Clear search
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-6">
                {filteredGroups.map((group) => (
                  <div key={group.providerSlug}>
                    <h3 className="sticky top-0 mb-3 flex items-center gap-2 bg-white pb-2 text-sm font-semibold text-zinc-700 dark:bg-zinc-900 dark:text-zinc-300">
                      {group.provider}
                      <span className="rounded-full bg-zinc-200 px-2 py-0.5 text-xs font-normal dark:bg-zinc-700">
                        {group.models.length}
                      </span>
                    </h3>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {group.models.map((model) => (
                        <ModelCard
                          key={model.id}
                          model={model}
                          isSelected={model.id === value}
                          isFavorite={favorites.includes(model.id)}
                          onSelect={() => handleSelect(model.id)}
                          onToggleFavorite={() => handleToggleFavorite(model.id)}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="shrink-0 flex items-center justify-between border-t border-zinc-200 pt-4 dark:border-zinc-700">
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              {filteredModels.length} of {models.length} models
            </p>
            <a
              href="https://openrouter.ai/docs#models"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 text-sm text-blue-600 hover:underline dark:text-blue-400"
            >
              View all models on OpenRouter
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
      </Modal>
    </div>
  );
}

export default ModelSelector;
