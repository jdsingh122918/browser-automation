/**
 * Prompt templates for Natural Language processing
 * These templates are used by the OpenRouter client for various NL tasks
 */

import type { GenerateCodeRequest, PageSnapshot } from "./openrouter";

// ============================================================================
// Code Generation Templates
// ============================================================================

/**
 * Template for generating Playwright automation code from natural language
 */
export const CODE_GENERATION_PROMPT = `You are a browser automation expert. Convert the user's natural language request into Playwright automation code.

Page Context:
{pageContext}

Session History:
{sessionHistory}

User Request: {userRequest}

Generate {detailLevel} TypeScript code using Playwright. Include:
- Proper error handling with try-catch
- Descriptive comments
- Wait statements where appropriate
- Screenshot on errors if verbose mode

Output only valid TypeScript code, no explanations.

At the end of your code, add a comment with:
// Confidence: 0.X (where X is your confidence level from 0-1)
// Explanation: Brief description of what the code does`;

/**
 * Template for minimal code generation (concise, less comments)
 */
export const CODE_GENERATION_MINIMAL = `Generate concise Playwright TypeScript code for: {userRequest}

Page: {pageTitle} ({pageUrl})
Available elements: {elementSummary}

Rules:
- Minimal comments
- Direct actions only
- Use appropriate selectors from context
- Basic error handling`;

/**
 * Template for documented code generation (balanced comments)
 */
export const CODE_GENERATION_DOCUMENTED = `Generate documented Playwright TypeScript code for: {userRequest}

Current Page:
- URL: {pageUrl}
- Title: {pageTitle}

Available Interactive Elements:
{elements}

Previous Actions:
{history}

Requirements:
- Comment each major step
- Use proper selectors from the element list
- Include try-catch for error handling
- Add appropriate wait statements
- Return meaningful results`;

/**
 * Template for verbose code generation (detailed comments, logging, screenshots)
 */
export const CODE_GENERATION_VERBOSE = `Generate comprehensive Playwright TypeScript code for: {userRequest}

=== Current Page State ===
URL: {pageUrl}
Title: {pageTitle}

=== Available Elements ===
{elements}

=== Session History ===
{history}

=== Code Requirements ===
1. Detailed comments explaining each step
2. Console logging for debugging
3. Screenshot capture on errors
4. Comprehensive error handling with try-catch
5. Wait for elements before interaction
6. Verify actions completed successfully
7. Use descriptive variable names
8. Include timing information`;

// ============================================================================
// Code Explanation Templates
// ============================================================================

/**
 * Template for explaining code in natural language
 */
export const CODE_EXPLANATION_PROMPT = `Analyze the following Playwright automation code and provide a clear explanation.

Code to analyze:
\`\`\`typescript
{code}
\`\`\`

Provide your explanation in this format:

## Summary
A 1-2 sentence overview of what this code does.

## Step-by-Step Breakdown
List each significant action the code performs:
1. First action and its purpose
2. Second action and its purpose
(continue for all steps)

## Important Details
- Any selectors being used and what they target
- Wait conditions and timeouts
- Error handling behavior
- Screenshots or logging

## Potential Issues
List any potential problems or edge cases to watch for.`;

/**
 * Template for brief code explanation
 */
export const CODE_EXPLANATION_BRIEF = `Explain what this Playwright code does in 2-3 sentences:

\`\`\`typescript
{code}
\`\`\`

Be concise and focus on the main actions.`;

// ============================================================================
// Error Translation Templates
// ============================================================================

/**
 * Template for translating technical errors to user-friendly messages
 */
export const ERROR_TRANSLATION_PROMPT = `Translate this browser automation error into a user-friendly explanation:

Error: {error}

Context: {context}

Provide:
1. What went wrong (simple explanation)
2. Why it might have happened (2-3 possible causes)
3. How to fix it (actionable steps)

Keep the language simple and avoid technical jargon.`;

/**
 * Common error patterns and their translations
 */
export const COMMON_ERROR_PATTERNS: Record<string, string> = {
  "TimeoutError": "The page or element took too long to load",
  "ElementNotFound": "Could not find the element on the page",
  "ElementNotVisible": "The element exists but is hidden or not visible",
  "ElementNotInteractable": "The element cannot be clicked or interacted with",
  "NavigationError": "Failed to navigate to the requested page",
  "NetworkError": "Network connection issue",
  "SelectorError": "The element selector is invalid",
  "FrameDetached": "The page frame was closed or navigated away",
  "TargetClosed": "The browser or tab was closed",
  "EvaluationError": "Error running JavaScript on the page",
};

/**
 * Error translation template for specific error types
 */
export const ERROR_SPECIFIC_PROMPT = `The user encountered a "{errorType}" error while trying to {action}.

Technical details: {technicalDetails}

Explain this in simple terms and suggest how to resolve it. Be helpful and encouraging.`;

// ============================================================================
// Suggestion Templates
// ============================================================================

/**
 * Template for generating autocomplete suggestions
 */
export const SUGGESTION_PROMPT = `Based on the current browser state and partial input, suggest completions.

Current Page:
- URL: {pageUrl}
- Title: {pageTitle}

Available Actions:
{availableElements}

Recent Commands:
{recentCommands}

Partial Input: "{partialInput}"

Generate 5 relevant command suggestions that complete the user's input.
Each suggestion should be on its own line.
Only output the suggestions, nothing else.`;

/**
 * Template for context-aware suggestions
 */
export const CONTEXTUAL_SUGGESTION_PROMPT = `You are helping a user write browser automation commands.

Current state:
{pageContext}

The user has typed: "{input}"

Suggest natural language commands they might want to complete.
Consider:
1. What elements are available on the page
2. Common browser actions (click, type, navigate, etc.)
3. The user's apparent intent from their partial input

Output 5 suggestions, one per line, starting with the most likely.`;

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Formats a prompt template by replacing placeholders with values
 * @param template - Template string with {placeholder} tokens
 * @param vars - Variables to substitute
 * @returns Formatted prompt string
 */
export function formatPrompt(
  template: string,
  vars: Record<string, string>
): string {
  let result = template;

  for (const [key, value] of Object.entries(vars)) {
    const placeholder = new RegExp(`\\{${key}\\}`, "g");
    result = result.replace(placeholder, value ?? "");
  }

  return result;
}

/**
 * Formats page context for inclusion in prompts
 * @param snapshot - Page snapshot
 * @returns Formatted page context string
 */
export function formatPageContext(snapshot?: PageSnapshot): string {
  if (!snapshot) {
    return "No page context available";
  }

  let context = `URL: ${snapshot.url}\nTitle: ${snapshot.title}`;

  if (snapshot.elements && snapshot.elements.length > 0) {
    context += "\n\nInteractive Elements:";
    const elementList = snapshot.elements
      .slice(0, 50) // Limit to first 50 elements
      .map((el) => {
        const parts = [`- [${el.ref}] <${el.tag}>`];
        if (el.role) parts.push(`role="${el.role}"`);
        if (el.text) parts.push(`"${truncateText(el.text, 50)}"`);
        if (el.attributes) {
          if (el.attributes.id) parts.push(`id="${el.attributes.id}"`);
          if (el.attributes.class) parts.push(`class="${el.attributes.class}"`);
          if (el.attributes.name) parts.push(`name="${el.attributes.name}"`);
        }
        return parts.join(" ");
      })
      .join("\n");
    context += "\n" + elementList;

    if (snapshot.elements.length > 50) {
      context += `\n... and ${snapshot.elements.length - 50} more elements`;
    }
  }

  return context;
}

/**
 * Formats session history for inclusion in prompts
 * @param history - Array of previous commands
 * @returns Formatted history string
 */
export function formatSessionHistory(history?: string[]): string {
  if (!history || history.length === 0) {
    return "No previous commands in this session";
  }

  return history
    .slice(-10) // Last 10 commands
    .map((cmd, i) => `${i + 1}. ${cmd}`)
    .join("\n");
}

/**
 * Formats a code generation request into a prompt
 * @param request - Code generation request
 * @returns Formatted prompt string
 */
export function formatCodeGenerationPrompt(request: GenerateCodeRequest): string {
  const pageContext = formatPageContext(request.pageContext);
  const sessionHistory = formatSessionHistory(request.sessionHistory);

  // Select the appropriate template based on detail level
  let template: string;
  switch (request.codeDetailLevel) {
    case "minimal":
      template = CODE_GENERATION_MINIMAL;
      break;
    case "verbose":
      template = CODE_GENERATION_VERBOSE;
      break;
    case "documented":
    default:
      template = CODE_GENERATION_DOCUMENTED;
      break;
  }

  // Build element summary for minimal template
  const elementSummary = request.pageContext?.elements
    ?.slice(0, 20)
    .map((el) => `${el.ref}:${el.tag}${el.text ? `("${truncateText(el.text, 20)}")` : ""}`)
    .join(", ") ?? "none";

  // Build detailed elements list
  const elements = formatPageContext(request.pageContext);

  return formatPrompt(template, {
    userRequest: request.naturalLanguage,
    pageContext,
    pageUrl: request.pageContext?.url ?? "unknown",
    pageTitle: request.pageContext?.title ?? "unknown",
    sessionHistory,
    history: sessionHistory,
    detailLevel: request.codeDetailLevel,
    elementSummary,
    elements,
  });
}

/**
 * Formats an error for the translation prompt
 * @param error - Error message or object
 * @param context - What the user was trying to do
 * @returns Formatted prompt
 */
export function formatErrorTranslationPrompt(
  error: string,
  context?: string
): string {
  // Try to identify error type
  let errorType = "Unknown";
  for (const [pattern, name] of Object.entries(COMMON_ERROR_PATTERNS)) {
    if (error.includes(pattern)) {
      errorType = name;
      break;
    }
  }

  return formatPrompt(ERROR_TRANSLATION_PROMPT, {
    error,
    context: context ?? "perform a browser automation task",
    errorType,
  });
}

/**
 * Formats a suggestion request prompt
 * @param pageContext - Current page snapshot
 * @param partialInput - User's partial input
 * @param recentCommands - Recent commands from history
 * @returns Formatted prompt
 */
export function formatSuggestionPrompt(
  pageContext?: PageSnapshot,
  partialInput: string = "",
  recentCommands?: string[]
): string {
  const availableElements = pageContext?.elements
    ?.slice(0, 30)
    .map((el) => {
      const desc = el.text ? `"${truncateText(el.text, 30)}"` : el.ref;
      return `- ${el.tag}: ${desc}`;
    })
    .join("\n") ?? "No elements available";

  return formatPrompt(SUGGESTION_PROMPT, {
    pageUrl: pageContext?.url ?? "No page loaded",
    pageTitle: pageContext?.title ?? "No title",
    availableElements,
    recentCommands: recentCommands?.slice(-5).join("\n") ?? "None",
    partialInput,
  });
}

/**
 * Truncates text to a maximum length
 * @param text - Text to truncate
 * @param maxLength - Maximum length
 * @returns Truncated text
 */
function truncateText(text: string, maxLength: number): string {
  if (text.length <= maxLength) {
    return text;
  }
  return text.substring(0, maxLength - 3) + "...";
}

// ============================================================================
// Exports
// ============================================================================

export default {
  CODE_GENERATION_PROMPT,
  CODE_GENERATION_MINIMAL,
  CODE_GENERATION_DOCUMENTED,
  CODE_GENERATION_VERBOSE,
  CODE_EXPLANATION_PROMPT,
  CODE_EXPLANATION_BRIEF,
  ERROR_TRANSLATION_PROMPT,
  ERROR_SPECIFIC_PROMPT,
  SUGGESTION_PROMPT,
  CONTEXTUAL_SUGGESTION_PROMPT,
  COMMON_ERROR_PATTERNS,
  formatPrompt,
  formatPageContext,
  formatSessionHistory,
  formatCodeGenerationPrompt,
  formatErrorTranslationPrompt,
  formatSuggestionPrompt,
};
