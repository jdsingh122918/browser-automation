/**
 * OpenRouter API client for Natural Language processing
 * Provides code generation, explanation, error translation, and suggestions
 */

import { delay, retry } from "../utils";

// ============================================================================
// Types and Interfaces
// ============================================================================

/**
 * Configuration for the OpenRouter client
 */
export interface OpenRouterConfig {
  /** OpenRouter API key */
  apiKey: string;
  /** Model to use (default: "anthropic/claude-3-haiku") */
  model?: string;
  /** Maximum tokens to generate */
  maxTokens?: number;
  /** Temperature for generation (0-2) */
  temperature?: number;
  /** Request timeout in milliseconds */
  timeout?: number;
  /** Base URL for API (default: "https://openrouter.ai/api/v1") */
  baseUrl?: string;
}

/**
 * Snapshot of a web page for context
 */
export interface PageSnapshot {
  /** Current page URL */
  url: string;
  /** Page title */
  title: string;
  /** Interactive elements on the page */
  elements?: Array<{
    ref: string;
    tag: string;
    text?: string;
    role?: string;
    attributes?: Record<string, string>;
  }>;
}

/**
 * Request for code generation
 */
export interface GenerateCodeRequest {
  /** Natural language description of what to do */
  naturalLanguage: string;
  /** Current page context */
  pageContext?: PageSnapshot;
  /** History of previous commands in the session */
  sessionHistory?: string[];
  /** Level of detail in generated code */
  codeDetailLevel: "minimal" | "documented" | "verbose";
}

/**
 * Response from code generation
 */
export interface GenerateCodeResponse {
  /** Generated TypeScript/Playwright code */
  code: string;
  /** Explanation of what the code does */
  explanation: string;
  /** Confidence score (0-1) */
  confidence: number;
}

/**
 * OpenRouter API message format
 */
interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

/**
 * OpenRouter API request format
 */
interface ChatCompletionRequest {
  model: string;
  messages: ChatMessage[];
  max_tokens?: number;
  temperature?: number;
  stream?: boolean;
}

/**
 * OpenRouter API response format
 */
interface ChatCompletionResponse {
  id: string;
  model: string;
  choices: Array<{
    index: number;
    message: {
      role: string;
      content: string;
    };
    finish_reason: string;
  }>;
  usage?: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
}

/**
 * Error from the OpenRouter API
 */
export class OpenRouterError extends Error {
  public readonly statusCode?: number;
  public readonly responseBody?: string;

  constructor(message: string, statusCode?: number, responseBody?: string) {
    super(message);
    this.name = "OpenRouterError";
    this.statusCode = statusCode;
    this.responseBody = responseBody;
  }
}

// ============================================================================
// OpenRouter Client Implementation
// ============================================================================

/**
 * Client for interacting with the OpenRouter API
 */
export class OpenRouterClient {
  private readonly apiKey: string;
  private readonly model: string;
  private readonly maxTokens: number;
  private readonly temperature: number;
  private readonly timeout: number;
  private readonly baseUrl: string;

  /**
   * Creates a new OpenRouter client
   * @param config - Client configuration
   */
  constructor(config: OpenRouterConfig) {
    if (!config.apiKey) {
      throw new Error("OpenRouter API key is required");
    }

    this.apiKey = config.apiKey;
    this.model = config.model ?? "anthropic/claude-3-haiku";
    this.maxTokens = config.maxTokens ?? 2048;
    this.temperature = config.temperature ?? 0.3;
    this.timeout = config.timeout ?? 30000;
    this.baseUrl = config.baseUrl ?? "https://openrouter.ai/api/v1";
  }

  /**
   * Makes a request to the OpenRouter API
   * @param messages - Chat messages to send
   * @returns API response
   */
  private async makeRequest(messages: ChatMessage[]): Promise<string> {
    const requestBody: ChatCompletionRequest = {
      model: this.model,
      messages,
      max_tokens: this.maxTokens,
      temperature: this.temperature,
      stream: false,
    };

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.timeout);

    try {
      const response = await fetch(`${this.baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.apiKey}`,
          "HTTP-Referer": "https://browser-automation.local",
          "X-Title": "Browser Automation NL",
        },
        body: JSON.stringify(requestBody),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const body = await response.text();
        throw new OpenRouterError(
          `OpenRouter API error: ${response.statusText}`,
          response.status,
          body
        );
      }

      const data = (await response.json()) as ChatCompletionResponse;

      if (!data.choices || data.choices.length === 0) {
        throw new OpenRouterError("No response choices returned from API");
      }

      return data.choices[0].message.content;
    } catch (error) {
      clearTimeout(timeoutId);

      if (error instanceof OpenRouterError) {
        throw error;
      }

      if (error instanceof Error) {
        if (error.name === "AbortError") {
          throw new OpenRouterError("Request timed out");
        }
        throw new OpenRouterError(`Request failed: ${error.message}`);
      }

      throw new OpenRouterError("Unknown error occurred");
    }
  }

  /**
   * Generates Playwright automation code from natural language
   * @param request - Code generation request
   * @returns Generated code with explanation and confidence
   */
  async generateCode(request: GenerateCodeRequest): Promise<GenerateCodeResponse> {
    const { formatCodeGenerationPrompt } = await import("./prompt-templates");

    const systemPrompt = `You are an expert browser automation developer. Your task is to convert natural language requests into working Playwright TypeScript code.

IMPORTANT RULES:
1. Only output valid TypeScript code that uses Playwright
2. Include proper error handling with try-catch blocks
3. Use appropriate wait statements (waitForSelector, waitForNavigation, etc.)
4. Add comments explaining each step based on the detail level requested
5. Use the page context to find the correct selectors
6. Reference elements by their ref, id, class, text content, or role attributes
7. Output ONLY the code block - no explanations before or after
8. End with a JSON comment containing confidence (0-1) and a brief explanation

For verbose mode: Include screenshots on errors and detailed logging
For documented mode: Include comments for major steps
For minimal mode: Concise code with minimal comments`;

    const userPrompt = formatCodeGenerationPrompt(request);

    const response = await retry(
      () => this.makeRequest([
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ]),
      2,
      1000
    );

    return this.parseCodeResponse(response);
  }

  /**
   * Parses the code generation response
   * @param response - Raw response from the API
   * @returns Parsed code response
   */
  private parseCodeResponse(response: string): GenerateCodeResponse {
    // Extract code block if present
    let code = response;
    const codeBlockMatch = response.match(/```(?:typescript|ts|javascript|js)?\s*([\s\S]*?)```/);
    if (codeBlockMatch) {
      code = codeBlockMatch[1].trim();
    }

    // Extract metadata comment if present
    let explanation = "Code generated from natural language request";
    let confidence = 0.7;

    const metadataMatch = response.match(/\/\*\s*META:\s*(\{[\s\S]*?\})\s*\*\//);
    if (metadataMatch) {
      try {
        const metadata = JSON.parse(metadataMatch[1]);
        explanation = metadata.explanation ?? explanation;
        confidence = typeof metadata.confidence === "number" ? metadata.confidence : confidence;
        // Remove metadata comment from code
        code = code.replace(/\/\*\s*META:\s*\{[\s\S]*?\}\s*\*\/\s*/, "").trim();
      } catch {
        // Ignore parsing errors
      }
    }

    // Try to extract explanation from comments at the end
    const explanationMatch = response.match(/\/\/\s*Explanation:\s*(.+)$/m);
    if (explanationMatch) {
      explanation = explanationMatch[1].trim();
    }

    // Extract confidence from comments
    const confidenceMatch = response.match(/\/\/\s*Confidence:\s*([\d.]+)/);
    if (confidenceMatch) {
      const parsed = parseFloat(confidenceMatch[1]);
      if (!isNaN(parsed) && parsed >= 0 && parsed <= 1) {
        confidence = parsed;
      }
    }

    return {
      code: code.trim(),
      explanation,
      confidence,
    };
  }

  /**
   * Explains what a piece of code does in natural language
   * @param code - Code to explain
   * @returns Human-readable explanation
   */
  async explainCode(code: string): Promise<string> {
    const systemPrompt = `You are an expert at explaining browser automation code. Given TypeScript/Playwright code, provide a clear, human-readable explanation of what it does.

Structure your explanation as:
1. A brief summary (1-2 sentences)
2. Step-by-step breakdown of the main actions
3. Any potential issues or things to watch out for

Be concise but thorough. Use simple language that non-developers can understand.`;

    const userPrompt = `Please explain what this code does:\n\n\`\`\`typescript\n${code}\n\`\`\``;

    return retry(
      () => this.makeRequest([
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ]),
      2,
      1000
    );
  }

  /**
   * Translates a technical error message into user-friendly language
   * @param error - Error message or Error object
   * @param context - Additional context about what was being attempted
   * @returns User-friendly error explanation
   */
  async translateError(error: string, context?: string): Promise<string> {
    const systemPrompt = `You are a helpful assistant that translates technical browser automation errors into user-friendly explanations.

For each error:
1. Explain what went wrong in simple terms
2. Suggest possible causes
3. Provide actionable solutions

Keep responses concise and helpful. Don't be overly technical.`;

    let userPrompt = `Error message: ${error}`;
    if (context) {
      userPrompt += `\n\nContext: The user was trying to ${context}`;
    }

    return retry(
      () => this.makeRequest([
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ]),
      2,
      1000
    );
  }

  /**
   * Gets autocomplete suggestions based on partial input
   * @param context - Current context (page state, history)
   * @param partialInput - User's partial input
   * @returns Array of suggested completions
   */
  async getSuggestions(context: string, partialInput: string): Promise<string[]> {
    const systemPrompt = `You are an autocomplete assistant for browser automation commands. Given the current context and partial input, suggest completions.

Rules:
1. Return exactly 5 suggestions, one per line
2. Each suggestion should be a complete command/action
3. Suggestions should be relevant to the page context
4. Order by most likely intent
5. Keep suggestions concise
6. Output ONLY the suggestions, nothing else`;

    const userPrompt = `Context:\n${context}\n\nPartial input: "${partialInput}"\n\nSuggest completions:`;

    const response = await retry(
      () => this.makeRequest([
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ]),
      2,
      500
    );

    // Parse suggestions from response
    const suggestions = response
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line.length > 0)
      .slice(0, 5);

    return suggestions;
  }

  /**
   * Tests the API connection
   * @returns True if connection is successful
   */
  async testConnection(): Promise<boolean> {
    try {
      await this.makeRequest([
        { role: "user", content: "Say 'ok' if you can hear me." },
      ]);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Gets the current model being used
   */
  getModel(): string {
    return this.model;
  }
}

// ============================================================================
// Factory Functions
// ============================================================================

/**
 * Creates an OpenRouter client from environment variables.
 *
 * NOTE: This function is primarily for CLI/standalone scripts.
 * For web application usage, the API key should be fetched from the database
 * (UserPreferences table) and passed directly to the OpenRouterClient constructor.
 *
 * @deprecated For web apps, use the OpenRouterClient constructor directly with
 * an API key fetched from the database. See /api/nl/generate/route.ts for example.
 *
 * @returns Configured OpenRouter client
 * @throws Error if OPENROUTER_API_KEY environment variable is not set
 */
export function createOpenRouterClientFromEnv(): OpenRouterClient {
  const apiKey = process.env.OPENROUTER_API_KEY;

  if (!apiKey) {
    throw new Error(
      "OPENROUTER_API_KEY environment variable is not set. " +
      "For web applications, configure the API key in Settings (stored in the database)."
    );
  }

  return new OpenRouterClient({
    apiKey,
    model: process.env.OPENROUTER_MODEL ?? "anthropic/claude-3-haiku",
    maxTokens: parseInt(process.env.OPENROUTER_MAX_TOKENS ?? "2048", 10),
    temperature: parseFloat(process.env.OPENROUTER_TEMPERATURE ?? "0.3"),
  });
}

/**
 * @deprecated Use createOpenRouterClientFromEnv() for CLI scripts,
 * or fetch the API key from the database and use OpenRouterClient constructor directly.
 */
export const createOpenRouterClient = createOpenRouterClientFromEnv;

export default OpenRouterClient;
