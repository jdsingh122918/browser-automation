/**
 * Auto-suggestion engine for Natural Language browser automation
 * Provides intelligent command completions based on context and history
 */

import type { OpenRouterClient, PageSnapshot } from "./openrouter";
import { formatSuggestionPrompt } from "./prompt-templates";

// ============================================================================
// Types and Interfaces
// ============================================================================

/**
 * Context for generating suggestions
 */
export interface SuggestionContext {
  /** User's partial input */
  partialInput: string;
  /** Current page snapshot */
  pageContext?: PageSnapshot;
  /** Recent commands from the session */
  recentCommands?: string[];
  /** Maximum number of suggestions to return */
  maxSuggestions?: number;
}

/**
 * A single suggestion with metadata
 */
export interface Suggestion {
  /** The suggestion text */
  text: string;
  /** Category of the suggestion */
  category: SuggestionCategory;
  /** Relevance score (0-1) */
  score: number;
  /** Whether this came from AI or built-in patterns */
  source: "ai" | "builtin" | "history";
}

/**
 * Categories of suggestions
 */
export type SuggestionCategory =
  | "navigation"
  | "click"
  | "input"
  | "wait"
  | "screenshot"
  | "scroll"
  | "form"
  | "assertion"
  | "other";

// ============================================================================
// Built-in Suggestions
// ============================================================================

/**
 * Common command suggestions for quick access
 */
export const COMMON_SUGGESTIONS: string[] = [
  "go to ",
  "click the ",
  "type in the ",
  "wait for ",
  "take a screenshot",
  "scroll down",
  "scroll up",
  "fill in the form",
  "click on button ",
  "enter text in ",
  "press Enter",
  "select option ",
  "hover over ",
  "wait for page to load",
  "check if element exists",
];

/**
 * Navigation-related suggestions
 */
export const NAVIGATION_SUGGESTIONS: string[] = [
  "go to {url}",
  "navigate to {url}",
  "open {url}",
  "visit {url}",
  "go back",
  "go forward",
  "refresh the page",
  "reload the page",
];

/**
 * Click action suggestions
 */
export const CLICK_SUGGESTIONS: string[] = [
  "click the {element} button",
  "click on {element}",
  "click the link {text}",
  "double click on {element}",
  "right click on {element}",
  "click and hold {element}",
];

/**
 * Input action suggestions
 */
export const INPUT_SUGGESTIONS: string[] = [
  "type {text} in the {field}",
  "enter {text} in {field}",
  "fill {field} with {text}",
  "clear the {field}",
  "clear and type {text} in {field}",
  "press {key}",
  "press Enter",
  "press Tab",
  "press Escape",
];

/**
 * Wait action suggestions
 */
export const WAIT_SUGGESTIONS: string[] = [
  "wait for {element} to appear",
  "wait for {element} to be visible",
  "wait for {element} to disappear",
  "wait for page to load",
  "wait {seconds} seconds",
  "wait for navigation",
  "wait for network to be idle",
  "wait for {text} to appear",
];

/**
 * Screenshot suggestions
 */
export const SCREENSHOT_SUGGESTIONS: string[] = [
  "take a screenshot",
  "capture screenshot",
  "screenshot the page",
  "take full page screenshot",
  "screenshot element {element}",
];

/**
 * Form-related suggestions
 */
export const FORM_SUGGESTIONS: string[] = [
  "fill in the form",
  "submit the form",
  "fill {field} with {value}",
  "select {option} from {dropdown}",
  "check the {checkbox}",
  "uncheck the {checkbox}",
  "choose {option}",
];

/**
 * All built-in suggestions organized by category
 */
export const SUGGESTIONS_BY_CATEGORY: Record<SuggestionCategory, string[]> = {
  navigation: NAVIGATION_SUGGESTIONS,
  click: CLICK_SUGGESTIONS,
  input: INPUT_SUGGESTIONS,
  wait: WAIT_SUGGESTIONS,
  screenshot: SCREENSHOT_SUGGESTIONS,
  scroll: ["scroll down", "scroll up", "scroll to {element}", "scroll to top", "scroll to bottom"],
  form: FORM_SUGGESTIONS,
  assertion: [
    "check if {element} is visible",
    "verify {element} contains {text}",
    "assert page title is {title}",
    "verify URL contains {text}",
  ],
  other: [
    "hover over {element}",
    "drag {element} to {target}",
    "focus on {element}",
    "get text from {element}",
    "get attribute {attr} from {element}",
  ],
};

// ============================================================================
// Suggestion Engine Functions
// ============================================================================

/**
 * Gets suggestions based on context and optional AI assistance
 * @param context - Suggestion context
 * @param client - Optional OpenRouter client for AI suggestions
 * @returns Array of suggestions
 */
export async function getSuggestions(
  context: SuggestionContext,
  client?: OpenRouterClient
): Promise<string[]> {
  const maxSuggestions = context.maxSuggestions ?? 10;
  const allSuggestions: Suggestion[] = [];

  // Get built-in suggestions first
  const builtInSuggestions = getBuiltInSuggestions(context);
  allSuggestions.push(...builtInSuggestions);

  // Get history-based suggestions
  if (context.recentCommands && context.recentCommands.length > 0) {
    const historySuggestions = getHistorySuggestions(context);
    allSuggestions.push(...historySuggestions);
  }

  // Get AI suggestions if client is provided
  if (client && context.partialInput.length >= 2) {
    try {
      const aiSuggestions = await getAISuggestions(context, client);
      allSuggestions.push(...aiSuggestions);
    } catch (error) {
      // Silently fail AI suggestions - fall back to built-in
      console.warn("AI suggestions failed:", error);
    }
  }

  // Deduplicate, sort by score, and return top suggestions
  const uniqueSuggestions = deduplicateSuggestions(allSuggestions);
  const sortedSuggestions = uniqueSuggestions.sort((a, b) => b.score - a.score);

  return sortedSuggestions.slice(0, maxSuggestions).map((s) => s.text);
}

/**
 * Gets built-in suggestions matching the partial input
 * @param context - Suggestion context
 * @returns Array of matching built-in suggestions
 */
function getBuiltInSuggestions(context: SuggestionContext): Suggestion[] {
  const { partialInput, pageContext } = context;
  const suggestions: Suggestion[] = [];
  const normalizedInput = partialInput.toLowerCase().trim();

  // Match common suggestions
  for (const suggestion of COMMON_SUGGESTIONS) {
    if (matchesSuggestion(suggestion, normalizedInput)) {
      const score = calculateMatchScore(suggestion, normalizedInput);
      const category = categorize(suggestion);
      suggestions.push({
        text: suggestion,
        category,
        score,
        source: "builtin",
      });
    }
  }

  // Match category-specific suggestions
  for (const [category, categorySuggestions] of Object.entries(SUGGESTIONS_BY_CATEGORY)) {
    for (const suggestion of categorySuggestions) {
      if (matchesSuggestion(suggestion, normalizedInput)) {
        const score = calculateMatchScore(suggestion, normalizedInput);
        suggestions.push({
          text: suggestion,
          category: category as SuggestionCategory,
          score: score * 0.9, // Slightly lower priority than common
          source: "builtin",
        });
      }
    }
  }

  // Add context-aware suggestions based on page elements
  if (pageContext?.elements) {
    const elementSuggestions = getElementBasedSuggestions(pageContext, normalizedInput);
    suggestions.push(...elementSuggestions);
  }

  return suggestions;
}

/**
 * Gets suggestions based on page elements
 * @param pageContext - Current page snapshot
 * @param partialInput - User's partial input
 * @returns Element-based suggestions
 */
function getElementBasedSuggestions(
  pageContext: PageSnapshot,
  partialInput: string
): Suggestion[] {
  const suggestions: Suggestion[] = [];

  for (const element of pageContext.elements?.slice(0, 20) ?? []) {
    const elementDesc = element.text || element.attributes?.id || element.ref;

    // Button/link suggestions
    if (element.tag === "button" || element.role === "button") {
      const suggestion = `click the "${elementDesc}" button`;
      if (matchesSuggestion(suggestion, partialInput)) {
        suggestions.push({
          text: suggestion,
          category: "click",
          score: 0.8,
          source: "builtin",
        });
      }
    }

    // Link suggestions
    if (element.tag === "a" || element.role === "link") {
      const suggestion = `click the "${elementDesc}" link`;
      if (matchesSuggestion(suggestion, partialInput)) {
        suggestions.push({
          text: suggestion,
          category: "click",
          score: 0.75,
          source: "builtin",
        });
      }
    }

    // Input suggestions
    if (
      element.tag === "input" ||
      element.tag === "textarea" ||
      element.role === "textbox"
    ) {
      const fieldName = element.attributes?.name || element.attributes?.id || elementDesc;
      const suggestion = `type in the "${fieldName}" field`;
      if (matchesSuggestion(suggestion, partialInput)) {
        suggestions.push({
          text: suggestion,
          category: "input",
          score: 0.75,
          source: "builtin",
        });
      }
    }

    // Select suggestions
    if (element.tag === "select" || element.role === "combobox") {
      const fieldName = element.attributes?.name || element.attributes?.id || elementDesc;
      const suggestion = `select from "${fieldName}" dropdown`;
      if (matchesSuggestion(suggestion, partialInput)) {
        suggestions.push({
          text: suggestion,
          category: "form",
          score: 0.7,
          source: "builtin",
        });
      }
    }
  }

  return suggestions;
}

/**
 * Gets suggestions based on command history
 * @param context - Suggestion context
 * @returns History-based suggestions
 */
function getHistorySuggestions(context: SuggestionContext): Suggestion[] {
  const { partialInput, recentCommands } = context;
  const suggestions: Suggestion[] = [];
  const normalizedInput = partialInput.toLowerCase().trim();

  for (const command of recentCommands ?? []) {
    if (matchesSuggestion(command, normalizedInput)) {
      const score = calculateMatchScore(command, normalizedInput) * 0.95;
      suggestions.push({
        text: command,
        category: categorize(command),
        score,
        source: "history",
      });
    }
  }

  return suggestions;
}

/**
 * Gets AI-powered suggestions
 * @param context - Suggestion context
 * @param client - OpenRouter client
 * @returns AI-generated suggestions
 */
async function getAISuggestions(
  context: SuggestionContext,
  client: OpenRouterClient
): Promise<Suggestion[]> {
  const contextString = formatSuggestionPrompt(
    context.pageContext,
    context.partialInput,
    context.recentCommands
  );

  const aiSuggestions = await client.getSuggestions(
    contextString,
    context.partialInput
  );

  return aiSuggestions.map((text, index) => ({
    text,
    category: categorize(text),
    score: 0.85 - index * 0.05, // Decreasing score for lower-ranked suggestions
    source: "ai" as const,
  }));
}

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Checks if a suggestion matches the partial input
 * @param suggestion - Suggestion to check
 * @param partialInput - User's partial input
 * @returns Whether the suggestion matches
 */
function matchesSuggestion(suggestion: string, partialInput: string): boolean {
  if (!partialInput) return true;

  const normalizedSuggestion = suggestion.toLowerCase();
  const normalizedInput = partialInput.toLowerCase();

  // Prefix match
  if (normalizedSuggestion.startsWith(normalizedInput)) {
    return true;
  }

  // Word match (input matches any word in suggestion)
  const words = normalizedSuggestion.split(/\s+/);
  if (words.some((word) => word.startsWith(normalizedInput))) {
    return true;
  }

  // Fuzzy match (input characters appear in order)
  let inputIndex = 0;
  for (const char of normalizedSuggestion) {
    if (char === normalizedInput[inputIndex]) {
      inputIndex++;
      if (inputIndex === normalizedInput.length) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Calculates a match score for a suggestion
 * @param suggestion - The suggestion
 * @param partialInput - User's partial input
 * @returns Score between 0 and 1
 */
function calculateMatchScore(suggestion: string, partialInput: string): number {
  if (!partialInput) return 0.5;

  const normalizedSuggestion = suggestion.toLowerCase();
  const normalizedInput = partialInput.toLowerCase();

  // Perfect prefix match
  if (normalizedSuggestion.startsWith(normalizedInput)) {
    return 1.0;
  }

  // Word start match
  const words = normalizedSuggestion.split(/\s+/);
  for (let i = 0; i < words.length; i++) {
    if (words[i].startsWith(normalizedInput)) {
      return 0.9 - i * 0.1; // Earlier words score higher
    }
  }

  // Contains match
  if (normalizedSuggestion.includes(normalizedInput)) {
    return 0.6;
  }

  // Fuzzy match score based on character positions
  let matched = 0;
  let suggestionIndex = 0;
  for (const char of normalizedInput) {
    const foundIndex = normalizedSuggestion.indexOf(char, suggestionIndex);
    if (foundIndex !== -1) {
      matched++;
      suggestionIndex = foundIndex + 1;
    }
  }

  return (matched / normalizedInput.length) * 0.5;
}

/**
 * Categorizes a suggestion based on its content
 * @param suggestion - Suggestion text
 * @returns Category
 */
function categorize(suggestion: string): SuggestionCategory {
  const normalized = suggestion.toLowerCase();

  if (/^(go|navigate|open|visit|reload|refresh|back|forward)/.test(normalized)) {
    return "navigation";
  }
  if (/^(click|double.click|right.click)/.test(normalized)) {
    return "click";
  }
  if (/^(type|enter|fill|clear|press)/.test(normalized)) {
    return "input";
  }
  if (/^(wait|pause)/.test(normalized)) {
    return "wait";
  }
  if (/^(screenshot|capture)/.test(normalized)) {
    return "screenshot";
  }
  if (/^scroll/.test(normalized)) {
    return "scroll";
  }
  if (/^(submit|select|check|uncheck|choose)/.test(normalized)) {
    return "form";
  }
  if (/^(check|verify|assert|expect)/.test(normalized)) {
    return "assertion";
  }

  return "other";
}

/**
 * Removes duplicate suggestions, keeping the highest-scored version
 * @param suggestions - Array of suggestions
 * @returns Deduplicated suggestions
 */
function deduplicateSuggestions(suggestions: Suggestion[]): Suggestion[] {
  const seen = new Map<string, Suggestion>();

  for (const suggestion of suggestions) {
    const normalized = suggestion.text.toLowerCase().trim();
    const existing = seen.get(normalized);

    if (!existing || suggestion.score > existing.score) {
      seen.set(normalized, suggestion);
    }
  }

  return Array.from(seen.values());
}

/**
 * Gets quick suggestions without AI (for real-time typing)
 * @param partialInput - User's partial input
 * @param pageContext - Optional page context
 * @returns Quick suggestions (synchronous)
 */
export function getQuickSuggestions(
  partialInput: string,
  pageContext?: PageSnapshot
): string[] {
  const context: SuggestionContext = {
    partialInput,
    pageContext,
    maxSuggestions: 5,
  };

  const builtIn = getBuiltInSuggestions(context);
  const sorted = builtIn.sort((a, b) => b.score - a.score);

  return sorted.slice(0, 5).map((s) => s.text);
}

// ============================================================================
// Exports
// ============================================================================

export default {
  getSuggestions,
  getQuickSuggestions,
  COMMON_SUGGESTIONS,
  SUGGESTIONS_BY_CATEGORY,
};
