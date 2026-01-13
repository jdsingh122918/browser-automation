/**
 * API route for fetching OpenRouter models
 * Caches models to avoid hitting the API too frequently
 */

import { NextResponse } from 'next/server';
import type {
  OpenRouterModel,
  OpenRouterModelsResponse,
  ProcessedModel,
  ModelGroup,
  ModelsApiResponse,
} from '@/types/openrouter';
import { PROVIDER_INFO, CODE_RECOMMENDED_MODELS } from '@/types/openrouter';

// Cache configuration
const CACHE_DURATION_MS = 60 * 60 * 1000; // 1 hour
let cachedModels: ModelsApiResponse | null = null;
let cacheTimestamp: number = 0;

/**
 * Extracts provider name from model ID
 */
function extractProvider(modelId: string): { name: string; slug: string } {
  const slug = modelId.split('/')[0] || 'unknown';
  const providerInfo = PROVIDER_INFO[slug];

  if (providerInfo) {
    return { name: providerInfo.name, slug };
  }

  // Capitalize first letter of each word
  const name = slug
    .split('-')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');

  return { name, slug };
}

/**
 * Formats context length for display
 */
function formatContextLength(tokens: number): string {
  if (tokens >= 1000000) {
    return `${(tokens / 1000000).toFixed(1)}M`;
  }
  if (tokens >= 1000) {
    return `${Math.round(tokens / 1000)}K`;
  }
  return `${tokens}`;
}

/**
 * Formats pricing for display (per 1M tokens)
 */
function formatPricing(inputPricePerToken: number, outputPricePerToken: number): string {
  const inputPer1M = inputPricePerToken * 1_000_000;
  const outputPer1M = outputPricePerToken * 1_000_000;

  if (inputPer1M === 0 && outputPer1M === 0) {
    return 'Free';
  }

  const formatPrice = (price: number) => {
    if (price === 0) return '$0';
    if (price < 0.01) return `$${price.toFixed(4)}`;
    if (price < 1) return `$${price.toFixed(2)}`;
    return `$${price.toFixed(2)}`;
  };

  return `${formatPrice(inputPer1M)} / ${formatPrice(outputPer1M)}`;
}

/**
 * Processes a raw model into a display-ready format
 */
function processModel(model: OpenRouterModel): ProcessedModel {
  const provider = extractProvider(model.id);
  const inputPricePerToken = parseFloat(model.pricing.prompt) || 0;
  const outputPricePerToken = parseFloat(model.pricing.completion) || 0;

  const supportedParams = model.supported_parameters || [];
  const supportsFunctionCalling =
    supportedParams.includes('tools') ||
    supportedParams.includes('tool_choice') ||
    supportedParams.includes('functions');

  const inputModalities = model.architecture?.input_modalities || ['text'];
  const outputModalities = model.architecture?.output_modalities || ['text'];
  const supportsImages = inputModalities.includes('image');

  // Check if model is recommended for code
  const isRecommendedForCode = CODE_RECOMMENDED_MODELS.some(
    recommended => model.id.toLowerCase().includes(recommended.toLowerCase().split('/')[1])
  ) || model.id.toLowerCase().includes('code') || model.id.toLowerCase().includes('coder');

  return {
    id: model.id,
    name: model.name,
    provider: provider.name,
    providerSlug: provider.slug,
    description: model.description || '',
    contextLength: model.context_length,
    contextLengthFormatted: formatContextLength(model.context_length),
    inputPrice: inputPricePerToken * 1_000_000,
    outputPrice: outputPricePerToken * 1_000_000,
    pricingFormatted: formatPricing(inputPricePerToken, outputPricePerToken),
    isFree: inputPricePerToken === 0 && outputPricePerToken === 0,
    inputModalities,
    outputModalities,
    supportsImages,
    supportsFunctionCalling,
    isRecommendedForCode,
    maxCompletionTokens: model.top_provider?.max_completion_tokens || null,
  };
}

/**
 * Groups models by provider
 */
function groupModelsByProvider(models: ProcessedModel[]): ModelGroup[] {
  const groupMap = new Map<string, ProcessedModel[]>();

  for (const model of models) {
    const existing = groupMap.get(model.providerSlug) || [];
    existing.push(model);
    groupMap.set(model.providerSlug, existing);
  }

  // Convert to array and sort groups
  const groups: ModelGroup[] = [];

  // Priority providers first
  const priorityProviders = ['anthropic', 'openai', 'google', 'meta-llama', 'mistralai', 'deepseek'];

  for (const providerSlug of priorityProviders) {
    const models = groupMap.get(providerSlug);
    if (models && models.length > 0) {
      groups.push({
        provider: models[0].provider,
        providerSlug,
        models: models.sort((a, b) => a.name.localeCompare(b.name)),
      });
      groupMap.delete(providerSlug);
    }
  }

  // Add remaining providers alphabetically
  const remainingProviders = Array.from(groupMap.keys()).sort();
  for (const providerSlug of remainingProviders) {
    const models = groupMap.get(providerSlug);
    if (models && models.length > 0) {
      groups.push({
        provider: models[0].provider,
        providerSlug,
        models: models.sort((a, b) => a.name.localeCompare(b.name)),
      });
    }
  }

  return groups;
}

/**
 * Fetches models from OpenRouter API
 */
async function fetchModelsFromOpenRouter(): Promise<ModelsApiResponse> {
  const response = await fetch('https://openrouter.ai/api/v1/models', {
    headers: {
      'Content-Type': 'application/json',
    },
    next: { revalidate: 3600 }, // Cache for 1 hour
  });

  if (!response.ok) {
    throw new Error(`OpenRouter API error: ${response.status} ${response.statusText}`);
  }

  const data: OpenRouterModelsResponse = await response.json();

  // Process all models
  const processedModels = data.data
    .map(processModel)
    .filter(model => model.name && model.id); // Filter out invalid models

  // Sort models: recommended first, then by provider and name
  processedModels.sort((a, b) => {
    // Recommended models first
    if (a.isRecommendedForCode && !b.isRecommendedForCode) return -1;
    if (!a.isRecommendedForCode && b.isRecommendedForCode) return 1;

    // Then by provider priority
    const priorityProviders = ['anthropic', 'openai', 'google'];
    const aProviderIndex = priorityProviders.indexOf(a.providerSlug);
    const bProviderIndex = priorityProviders.indexOf(b.providerSlug);

    if (aProviderIndex !== -1 && bProviderIndex === -1) return -1;
    if (aProviderIndex === -1 && bProviderIndex !== -1) return 1;
    if (aProviderIndex !== -1 && bProviderIndex !== -1) {
      if (aProviderIndex !== bProviderIndex) return aProviderIndex - bProviderIndex;
    }

    // Then alphabetically by name
    return a.name.localeCompare(b.name);
  });

  const groups = groupModelsByProvider(processedModels);

  return {
    models: processedModels,
    groups,
    lastUpdated: new Date().toISOString(),
  };
}

/**
 * GET handler - returns cached or fresh model list
 */
export async function GET() {
  try {
    const now = Date.now();

    // Return cached data if still valid
    if (cachedModels && (now - cacheTimestamp) < CACHE_DURATION_MS) {
      return NextResponse.json(cachedModels);
    }

    // Fetch fresh data
    const modelsData = await fetchModelsFromOpenRouter();

    // Update cache
    cachedModels = modelsData;
    cacheTimestamp = now;

    return NextResponse.json(modelsData);
  } catch (error) {
    console.error('Failed to fetch models:', error);

    // Return cached data if available, even if stale
    if (cachedModels) {
      return NextResponse.json({
        ...cachedModels,
        stale: true,
      });
    }

    return NextResponse.json(
      { error: 'Failed to fetch models from OpenRouter' },
      { status: 500 }
    );
  }
}
