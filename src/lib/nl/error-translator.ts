/**
 * Error translator service for Natural Language browser automation
 * Converts technical error messages into user-friendly explanations
 */

import type { OpenRouterClient } from "./openrouter";
import { formatErrorTranslationPrompt, COMMON_ERROR_PATTERNS } from "./prompt-templates";

// ============================================================================
// Types and Interfaces
// ============================================================================

/**
 * Result of error translation
 */
export interface TranslatedError {
  /** User-friendly error message */
  message: string;
  /** Possible causes of the error */
  causes: string[];
  /** Suggested solutions */
  solutions: string[];
  /** Original error message */
  originalError: string;
  /** Category of the error */
  category: ErrorCategory;
  /** Severity level */
  severity: ErrorSeverity;
}

/**
 * Categories of errors
 */
export type ErrorCategory =
  | "timeout"
  | "element-not-found"
  | "element-not-interactable"
  | "navigation"
  | "network"
  | "selector"
  | "frame"
  | "browser"
  | "script"
  | "permission"
  | "unknown";

/**
 * Severity levels for errors
 */
export type ErrorSeverity = "low" | "medium" | "high" | "critical";

// ============================================================================
// Error Pattern Definitions
// ============================================================================

/**
 * Detailed error patterns with translations
 */
const ERROR_PATTERNS: Array<{
  pattern: RegExp;
  category: ErrorCategory;
  severity: ErrorSeverity;
  message: string;
  causes: string[];
  solutions: string[];
}> = [
  // Timeout errors
  {
    pattern: /TimeoutError|Timeout \d+ms exceeded|waiting for (selector|locator)/i,
    category: "timeout",
    severity: "medium",
    message: "The operation took too long and timed out",
    causes: [
      "The page is loading slowly",
      "The element hasn't appeared on the page yet",
      "The element might be hidden or not yet created",
      "Network issues are slowing down the page",
    ],
    solutions: [
      "Increase the timeout value if the page loads slowly",
      "Check if the element selector is correct",
      "Wait for the page to fully load before interacting",
      "Check your internet connection",
    ],
  },

  // Element not found errors
  {
    pattern: /Element not found|No element found|selector.+?resolved to.+?(no|0) element/i,
    category: "element-not-found",
    severity: "high",
    message: "Could not find the element on the page",
    causes: [
      "The element selector is incorrect",
      "The element hasn't loaded yet",
      "The page layout has changed",
      "The element is inside an iframe",
    ],
    solutions: [
      "Verify the selector matches an element on the page",
      "Add a wait statement before trying to find the element",
      "Check if the element is inside an iframe and switch to it first",
      "Use the browser inspector to find the correct selector",
    ],
  },

  // Element not visible errors
  {
    pattern: /Element is not visible|element is hidden|not visible|visibility: hidden/i,
    category: "element-not-interactable",
    severity: "medium",
    message: "The element exists but is hidden from view",
    causes: [
      "The element is hidden with CSS (display: none or visibility: hidden)",
      "The element is covered by another element",
      "The element is outside the viewport",
      "The element hasn't finished rendering",
    ],
    solutions: [
      "Wait for the element to become visible",
      "Scroll the element into view before interacting",
      "Check if a modal or overlay is covering the element",
      "Use force: true option if you need to interact with hidden elements",
    ],
  },

  // Element not interactable errors
  {
    pattern: /Element is not (interactable|clickable)|element.+?(disabled|readonly)/i,
    category: "element-not-interactable",
    severity: "medium",
    message: "The element cannot be interacted with",
    causes: [
      "The element is disabled",
      "Another element is blocking it",
      "The element is not yet ready for interaction",
      "The form field is read-only",
    ],
    solutions: [
      "Wait for the element to be enabled",
      "Check if something is overlaying the element",
      "Scroll the element into view",
      "Try clicking on a parent element instead",
    ],
  },

  // Navigation errors
  {
    pattern: /Navigation failed|ERR_NAME_NOT_RESOLVED|ERR_CONNECTION|net::|NavigationError/i,
    category: "navigation",
    severity: "high",
    message: "Failed to navigate to the requested page",
    causes: [
      "The URL is incorrect or the page doesn't exist",
      "Network connectivity issues",
      "The server is not responding",
      "DNS resolution failed",
    ],
    solutions: [
      "Check that the URL is correct and accessible",
      "Verify your internet connection",
      "Try accessing the page in a regular browser",
      "Check if the website is down",
    ],
  },

  // Network errors
  {
    pattern: /network|fetch failed|ECONNREFUSED|ENOTFOUND|NetworkError/i,
    category: "network",
    severity: "high",
    message: "A network error occurred",
    causes: [
      "No internet connection",
      "The server is unreachable",
      "Firewall or proxy blocking the connection",
      "SSL/TLS certificate issues",
    ],
    solutions: [
      "Check your internet connection",
      "Verify the server is running and accessible",
      "Check firewall and proxy settings",
      "Try disabling SSL verification for testing (not for production)",
    ],
  },

  // Selector errors
  {
    pattern: /Unsupported pseudo|Invalid selector|SyntaxError.*selector|querySelector/i,
    category: "selector",
    severity: "medium",
    message: "The element selector is invalid",
    causes: [
      "The CSS selector syntax is incorrect",
      "Using unsupported pseudo-selectors",
      "Special characters not properly escaped",
      "XPath syntax errors",
    ],
    solutions: [
      "Verify the selector syntax is correct",
      "Test the selector in browser DevTools",
      "Escape special characters in the selector",
      "Use a simpler selector like ID or class",
    ],
  },

  // Frame/context errors
  {
    pattern: /Frame (detached|was|has been)|Execution context|page closed/i,
    category: "frame",
    severity: "high",
    message: "The page or frame is no longer available",
    causes: [
      "The page navigated away",
      "The iframe was removed from the DOM",
      "The browser tab was closed",
      "The page refreshed during the operation",
    ],
    solutions: [
      "Wait for page stability before interacting",
      "Re-locate elements after navigation",
      "Check if the page is being redirected",
      "Add error handling to recover from this state",
    ],
  },

  // Browser/target closed errors
  {
    pattern: /Target closed|Browser (closed|disconnected)|connection closed/i,
    category: "browser",
    severity: "critical",
    message: "The browser was closed unexpectedly",
    causes: [
      "The browser process crashed",
      "The browser was closed manually",
      "System resources exhausted",
      "Browser update or restart",
    ],
    solutions: [
      "Restart the automation session",
      "Check system memory and CPU usage",
      "Update browser and Playwright to latest versions",
      "Add automatic reconnection logic",
    ],
  },

  // Script evaluation errors
  {
    pattern: /Evaluation failed|EvalError|ReferenceError|TypeError|SyntaxError/i,
    category: "script",
    severity: "medium",
    message: "Error executing JavaScript on the page",
    causes: [
      "JavaScript syntax error in the code",
      "Trying to access undefined variables",
      "The expected DOM structure doesn't exist",
      "Security restrictions preventing execution",
    ],
    solutions: [
      "Check the JavaScript code for syntax errors",
      "Verify the page has loaded before running scripts",
      "Add null checks for DOM elements",
      "Check browser console for more details",
    ],
  },

  // Permission errors
  {
    pattern: /Permission denied|not allowed|blocked|CORS|cross-origin/i,
    category: "permission",
    severity: "medium",
    message: "Permission denied for this operation",
    causes: [
      "Cross-origin security restrictions (CORS)",
      "Trying to access protected resources",
      "Browser security policies blocking the action",
      "File system permissions",
    ],
    solutions: [
      "Check if CORS headers are properly set on the server",
      "Use proper authentication if required",
      "Run browser with appropriate permissions",
      "Check file and directory permissions",
    ],
  },
];

// ============================================================================
// Main Functions
// ============================================================================

/**
 * Translates a technical error message into user-friendly language
 * @param error - Error message or Error object
 * @param context - Optional context about what was being attempted
 * @param client - Optional OpenRouter client for AI translation
 * @returns Translated error information
 */
export async function translateError(
  error: Error | string,
  context?: string,
  client?: OpenRouterClient
): Promise<string> {
  const errorMessage = error instanceof Error ? error.message : error;

  // Try AI translation first if client is available
  if (client) {
    try {
      return await client.translateError(errorMessage, context);
    } catch {
      // Fall back to pattern-based translation
    }
  }

  // Use pattern-based translation
  const translated = translateErrorBasic(errorMessage, context);
  return formatTranslatedError(translated);
}

/**
 * Translates error without AI - uses pattern matching
 * @param error - Error message
 * @param context - Optional context
 * @returns Detailed translated error object
 */
export function translateErrorBasic(
  error: string,
  context?: string
): TranslatedError {
  // Find matching error pattern
  for (const pattern of ERROR_PATTERNS) {
    if (pattern.pattern.test(error)) {
      return {
        message: pattern.message,
        causes: pattern.causes,
        solutions: pattern.solutions,
        originalError: error,
        category: pattern.category,
        severity: pattern.severity,
      };
    }
  }

  // No pattern matched - provide generic response
  return {
    message: "An unexpected error occurred",
    causes: [
      "An unknown error condition was encountered",
      context ? `This happened while trying to ${context}` : "The exact cause is unclear",
    ],
    solutions: [
      "Try the operation again",
      "Check the browser console for more details",
      "Review the error message above for clues",
      "If the problem persists, try restarting the session",
    ],
    originalError: error,
    category: "unknown",
    severity: "medium",
  };
}

/**
 * Translates an error to a detailed structured format
 * @param error - Error message or object
 * @param context - Optional context
 * @returns Structured translated error
 */
export function translateErrorDetailed(
  error: Error | string,
  context?: string
): TranslatedError {
  const errorMessage = error instanceof Error ? error.message : error;
  return translateErrorBasic(errorMessage, context);
}

/**
 * Gets a quick, single-line error translation
 * @param error - Error message
 * @returns Brief error description
 */
export function translateErrorQuick(error: string): string {
  for (const pattern of ERROR_PATTERNS) {
    if (pattern.pattern.test(error)) {
      return pattern.message;
    }
  }

  // Check common patterns dictionary
  for (const [key, value] of Object.entries(COMMON_ERROR_PATTERNS)) {
    if (error.includes(key)) {
      return value;
    }
  }

  return "An error occurred";
}

/**
 * Gets suggestions for fixing an error
 * @param error - Error message
 * @returns Array of suggested fixes
 */
export function getErrorSuggestions(error: string): string[] {
  for (const pattern of ERROR_PATTERNS) {
    if (pattern.pattern.test(error)) {
      return pattern.solutions;
    }
  }

  return [
    "Try the operation again",
    "Check if the page has fully loaded",
    "Verify your selectors are correct",
  ];
}

/**
 * Determines the severity of an error
 * @param error - Error message
 * @returns Error severity level
 */
export function getErrorSeverity(error: string): ErrorSeverity {
  for (const pattern of ERROR_PATTERNS) {
    if (pattern.pattern.test(error)) {
      return pattern.severity;
    }
  }

  return "medium";
}

/**
 * Categorizes an error
 * @param error - Error message
 * @returns Error category
 */
export function categorizeError(error: string): ErrorCategory {
  for (const pattern of ERROR_PATTERNS) {
    if (pattern.pattern.test(error)) {
      return pattern.category;
    }
  }

  return "unknown";
}

// ============================================================================
// Formatting Functions
// ============================================================================

/**
 * Formats a translated error into a readable string
 * @param translated - Translated error object
 * @returns Formatted error string
 */
function formatTranslatedError(translated: TranslatedError): string {
  const lines: string[] = [];

  lines.push(`Error: ${translated.message}`);
  lines.push("");

  lines.push("Possible causes:");
  for (const cause of translated.causes.slice(0, 3)) {
    lines.push(`  - ${cause}`);
  }
  lines.push("");

  lines.push("Suggested solutions:");
  for (const solution of translated.solutions.slice(0, 3)) {
    lines.push(`  - ${solution}`);
  }

  return lines.join("\n");
}

/**
 * Formats error for display in UI
 * @param translated - Translated error
 * @returns HTML-formatted error string
 */
export function formatErrorForUI(translated: TranslatedError): string {
  const severityColors: Record<ErrorSeverity, string> = {
    low: "#4CAF50",
    medium: "#FF9800",
    high: "#f44336",
    critical: "#9C27B0",
  };

  return `
<div style="border-left: 4px solid ${severityColors[translated.severity]}; padding-left: 12px;">
  <h3 style="margin: 0 0 8px 0; color: ${severityColors[translated.severity]};">
    ${translated.message}
  </h3>

  <h4 style="margin: 12px 0 4px 0;">Possible causes:</h4>
  <ul style="margin: 0; padding-left: 20px;">
    ${translated.causes.map((c) => `<li>${c}</li>`).join("\n")}
  </ul>

  <h4 style="margin: 12px 0 4px 0;">How to fix:</h4>
  <ul style="margin: 0; padding-left: 20px;">
    ${translated.solutions.map((s) => `<li>${s}</li>`).join("\n")}
  </ul>
</div>
  `.trim();
}

/**
 * Formats error for console/log output
 * @param translated - Translated error
 * @returns Console-formatted string
 */
export function formatErrorForConsole(translated: TranslatedError): string {
  const severityEmojis: Record<ErrorSeverity, string> = {
    low: "[INFO]",
    medium: "[WARN]",
    high: "[ERROR]",
    critical: "[CRITICAL]",
  };

  const lines = [
    `${severityEmojis[translated.severity]} ${translated.message}`,
    "",
    "Causes:",
    ...translated.causes.map((c) => `  * ${c}`),
    "",
    "Solutions:",
    ...translated.solutions.map((s) => `  * ${s}`),
  ];

  return lines.join("\n");
}

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Checks if an error is recoverable
 * @param error - Error message
 * @returns Whether the error might be resolved by retrying
 */
export function isRecoverableError(error: string): boolean {
  const recoverablePatterns = [
    /timeout/i,
    /not found/i,
    /not visible/i,
    /network/i,
    /connection/i,
  ];

  return recoverablePatterns.some((p) => p.test(error));
}

/**
 * Checks if error is a timeout that might benefit from waiting
 * @param error - Error message
 * @returns Whether this is a timeout error
 */
export function isTimeoutError(error: string): boolean {
  return /timeout|exceeded|waiting for/i.test(error);
}

/**
 * Checks if error is related to element finding
 * @param error - Error message
 * @returns Whether this is an element-related error
 */
export function isElementError(error: string): boolean {
  return /element|selector|locator|not found|not visible/i.test(error);
}

/**
 * Extracts the selector from an error message if present
 * @param error - Error message
 * @returns Selector string or null
 */
export function extractSelectorFromError(error: string): string | null {
  const patterns = [
    /selector\s*['"`](.+?)['"`]/i,
    /locator\s*['"`](.+?)['"`]/i,
    /element\s*['"`](.+?)['"`]/i,
    /waiting for\s+['"`](.+?)['"`]/i,
  ];

  for (const pattern of patterns) {
    const match = error.match(pattern);
    if (match) {
      return match[1];
    }
  }

  return null;
}

// ============================================================================
// Exports
// ============================================================================

export default {
  translateError,
  translateErrorBasic,
  translateErrorDetailed,
  translateErrorQuick,
  getErrorSuggestions,
  getErrorSeverity,
  categorizeError,
  formatErrorForUI,
  formatErrorForConsole,
  isRecoverableError,
  isTimeoutError,
  isElementError,
  extractSelectorFromError,
};
