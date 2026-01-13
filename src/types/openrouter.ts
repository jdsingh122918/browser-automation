/**
 * Types for OpenRouter API models and related data structures
 */

/**
 * Pricing information for a model (costs per token)
 */
export interface ModelPricing {
  /** Cost per prompt/input token */
  prompt: string;
  /** Cost per completion/output token */
  completion: string;
  /** Cost per request */
  request: string;
  /** Cost per image */
  image: string;
  /** Cost for web search (if supported) */
  web_search?: string;
  /** Cost for internal reasoning (if supported) */
  internal_reasoning?: string;
  /** Cost for input cache read (if supported) */
  input_cache_read?: string;
  /** Cost for input cache write (if supported) */
  input_cache_write?: string;
}

/**
 * Model architecture information
 */
export interface ModelArchitecture {
  /** Input/output modality (e.g., "text->text", "text+image->text") */
  modality: string;
  /** List of supported input modalities */
  input_modalities: string[];
  /** List of supported output modalities */
  output_modalities: string[];
  /** Tokenizer used */
  tokenizer: string;
  /** Instruction type (if applicable) */
  instruct_type: string | null;
}

/**
 * Top provider information for a model
 */
export interface TopProvider {
  /** Maximum context length from top provider */
  context_length: number;
  /** Maximum completion tokens (if limited) */
  max_completion_tokens: number | null;
  /** Whether responses are moderated */
  is_moderated: boolean;
}

/**
 * Raw model data from OpenRouter API
 */
export interface OpenRouterModel {
  /** Unique model identifier (e.g., "openai/gpt-4o") */
  id: string;
  /** Canonical slug for the model */
  canonical_slug?: string;
  /** HuggingFace model ID (if applicable) */
  hugging_face_id?: string;
  /** Human-readable model name */
  name: string;
  /** Unix timestamp of model creation */
  created: number;
  /** Model description */
  description: string;
  /** Maximum context length in tokens */
  context_length: number;
  /** Model architecture details */
  architecture: ModelArchitecture;
  /** Pricing per token */
  pricing: ModelPricing;
  /** Top provider information */
  top_provider: TopProvider;
  /** Per-request limits (if any) */
  per_request_limits: Record<string, unknown> | null;
  /** Supported parameters */
  supported_parameters?: string[];
}

/**
 * OpenRouter API response for /models endpoint
 */
export interface OpenRouterModelsResponse {
  data: OpenRouterModel[];
}

/**
 * Processed model for UI display
 */
export interface ProcessedModel {
  /** Model ID (e.g., "anthropic/claude-3-sonnet") */
  id: string;
  /** Display name (e.g., "Claude 3 Sonnet") */
  name: string;
  /** Provider name (e.g., "Anthropic") */
  provider: string;
  /** Provider slug (e.g., "anthropic") */
  providerSlug: string;
  /** Model description */
  description: string;
  /** Context window size in tokens */
  contextLength: number;
  /** Formatted context length (e.g., "200K") */
  contextLengthFormatted: string;
  /** Input price per 1M tokens */
  inputPrice: number;
  /** Output price per 1M tokens */
  outputPrice: number;
  /** Formatted pricing string (e.g., "$3.00 / $15.00") */
  pricingFormatted: string;
  /** Whether the model is free */
  isFree: boolean;
  /** Supported input modalities */
  inputModalities: string[];
  /** Supported output modalities */
  outputModalities: string[];
  /** Whether the model supports images */
  supportsImages: boolean;
  /** Whether the model supports function calling */
  supportsFunctionCalling: boolean;
  /** Whether it's recommended for code generation */
  isRecommendedForCode: boolean;
  /** Maximum completion tokens */
  maxCompletionTokens: number | null;
}

/**
 * Model group for UI categorization
 */
export interface ModelGroup {
  /** Provider name */
  provider: string;
  /** Provider slug */
  providerSlug: string;
  /** Models in this group */
  models: ProcessedModel[];
}

/**
 * Models API response
 */
export interface ModelsApiResponse {
  models: ProcessedModel[];
  groups: ModelGroup[];
  lastUpdated: string;
}

/**
 * Provider metadata for display
 */
export interface ProviderInfo {
  name: string;
  slug: string;
  description: string;
  color: string;
}

/**
 * Well-known providers with metadata
 */
export const PROVIDER_INFO: Record<string, ProviderInfo> = {
  anthropic: {
    name: 'Anthropic',
    slug: 'anthropic',
    description: 'Claude models - safe, helpful AI assistants',
    color: '#D97706',
  },
  openai: {
    name: 'OpenAI',
    slug: 'openai',
    description: 'GPT models - versatile language models',
    color: '#10B981',
  },
  google: {
    name: 'Google',
    slug: 'google',
    description: 'Gemini models - multimodal AI',
    color: '#4285F4',
  },
  meta: {
    name: 'Meta',
    slug: 'meta',
    description: 'Llama models - open-source LLMs',
    color: '#0668E1',
  },
  'meta-llama': {
    name: 'Meta Llama',
    slug: 'meta-llama',
    description: 'Llama models - open-source LLMs',
    color: '#0668E1',
  },
  mistralai: {
    name: 'Mistral AI',
    slug: 'mistralai',
    description: 'Mistral models - efficient European AI',
    color: '#FF7000',
  },
  cohere: {
    name: 'Cohere',
    slug: 'cohere',
    description: 'Command models - enterprise NLP',
    color: '#39594D',
  },
  'x-ai': {
    name: 'xAI',
    slug: 'x-ai',
    description: 'Grok models - conversational AI',
    color: '#1DA1F2',
  },
  deepseek: {
    name: 'DeepSeek',
    slug: 'deepseek',
    description: 'DeepSeek models - research-focused AI',
    color: '#6366F1',
  },
  qwen: {
    name: 'Qwen',
    slug: 'qwen',
    description: 'Qwen models - Alibaba AI',
    color: '#FF6A00',
  },
  perplexity: {
    name: 'Perplexity',
    slug: 'perplexity',
    description: 'Perplexity models - search-augmented AI',
    color: '#20B2AA',
  },
  'nvidia': {
    name: 'NVIDIA',
    slug: 'nvidia',
    description: 'NVIDIA models - GPU-optimized AI',
    color: '#76B900',
  },
};

/**
 * Models recommended for code generation tasks
 */
export const CODE_RECOMMENDED_MODELS = [
  'anthropic/claude-3.5-sonnet',
  'anthropic/claude-3-sonnet',
  'anthropic/claude-3-opus',
  'openai/gpt-4o',
  'openai/gpt-4-turbo',
  'google/gemini-pro-1.5',
  'deepseek/deepseek-coder',
  'deepseek/deepseek-chat',
  'mistralai/codestral-latest',
  'qwen/qwen-2.5-coder-32b-instruct',
];
