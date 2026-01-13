/**
 * Code explainer service for Natural Language browser automation
 * Converts Playwright code into human-readable explanations
 */

import type { OpenRouterClient } from "./openrouter";
import { formatPrompt, CODE_EXPLANATION_PROMPT, CODE_EXPLANATION_BRIEF } from "./prompt-templates";

// ============================================================================
// Types and Interfaces
// ============================================================================

/**
 * Result of code explanation
 */
export interface ExplanationResult {
  /** Brief summary of what the code does */
  summary: string;
  /** Step-by-step breakdown of the code */
  steps: ExplanationStep[];
  /** Potential issues or things to watch for */
  warnings?: string[];
  /** Important details about the code */
  details?: string[];
}

/**
 * A single step in the code explanation
 */
export interface ExplanationStep {
  /** Line number in the original code (1-based) */
  lineNumber: number;
  /** The actual code on this line */
  code: string;
  /** Human-readable description of what this line does */
  description: string;
  /** Type of action this step performs */
  actionType?: ActionType;
}

/**
 * Types of actions that code can perform
 */
export type ActionType =
  | "navigation"
  | "click"
  | "input"
  | "wait"
  | "screenshot"
  | "scroll"
  | "assertion"
  | "declaration"
  | "error-handling"
  | "other";

// ============================================================================
// Main Functions
// ============================================================================

/**
 * Explains code using the OpenRouter AI client
 * @param code - The code to explain
 * @param client - OpenRouter client for AI-powered explanations
 * @returns Detailed explanation result
 */
export async function explainCode(
  code: string,
  client: OpenRouterClient
): Promise<ExplanationResult> {
  // Get AI explanation
  const explanation = await client.explainCode(code);

  // Parse the explanation into structured format
  return parseExplanation(code, explanation);
}

/**
 * Explains code without AI - uses pattern matching for basic explanations
 * @param code - The code to explain
 * @returns Basic explanation result
 */
export function explainCodeBasic(code: string): ExplanationResult {
  const lines = code.split("\n");
  const steps: ExplanationStep[] = [];
  const warnings: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line || line.startsWith("//") || line.startsWith("/*")) {
      continue;
    }

    const step = analyzeLine(line, i + 1);
    if (step) {
      steps.push(step);

      // Detect potential issues
      const warning = detectWarning(line);
      if (warning && !warnings.includes(warning)) {
        warnings.push(warning);
      }
    }
  }

  const summary = generateSummary(steps);

  return {
    summary,
    steps,
    warnings: warnings.length > 0 ? warnings : undefined,
  };
}

/**
 * Gets a brief explanation of code
 * @param code - The code to explain
 * @param client - Optional OpenRouter client
 * @returns Brief summary string
 */
export async function explainCodeBrief(
  code: string,
  client?: OpenRouterClient
): Promise<string> {
  if (client) {
    try {
      const prompt = formatPrompt(CODE_EXPLANATION_BRIEF, { code });
      // Use the client's explainCode which already handles the API call
      return await client.explainCode(code);
    } catch {
      // Fall back to basic explanation
    }
  }

  const basic = explainCodeBasic(code);
  return basic.summary;
}

// ============================================================================
// Pattern Analysis Functions
// ============================================================================

/**
 * Analyzes a single line of code and returns an explanation
 * @param line - The line of code
 * @param lineNumber - Line number (1-based)
 * @returns Explanation step or null if line is not significant
 */
function analyzeLine(line: string, lineNumber: number): ExplanationStep | null {
  // Skip empty lines, comments, and simple syntax
  if (!line || line === "{" || line === "}" || line === ");") {
    return null;
  }

  const patterns: Array<{
    regex: RegExp;
    description: (match: RegExpMatchArray) => string;
    actionType: ActionType;
  }> = [
    // Navigation
    {
      regex: /page\.goto\(['"`](.+?)['"`]\)/,
      description: (m) => `Navigate to "${m[1]}"`,
      actionType: "navigation",
    },
    {
      regex: /page\.goBack\(\)/,
      description: () => "Go back to the previous page",
      actionType: "navigation",
    },
    {
      regex: /page\.goForward\(\)/,
      description: () => "Go forward to the next page",
      actionType: "navigation",
    },
    {
      regex: /page\.reload\(\)/,
      description: () => "Reload the current page",
      actionType: "navigation",
    },

    // Clicks
    {
      regex: /page\.click\(['"`](.+?)['"`]\)/,
      description: (m) => `Click on element "${m[1]}"`,
      actionType: "click",
    },
    {
      regex: /\.click\(\)/,
      description: () => "Click on the located element",
      actionType: "click",
    },
    {
      regex: /page\.dblclick\(['"`](.+?)['"`]\)/,
      description: (m) => `Double-click on element "${m[1]}"`,
      actionType: "click",
    },

    // Input
    {
      regex: /page\.fill\(['"`](.+?)['"`],\s*['"`](.+?)['"`]\)/,
      description: (m) => `Fill "${m[1]}" with "${m[2]}"`,
      actionType: "input",
    },
    {
      regex: /page\.type\(['"`](.+?)['"`],\s*['"`](.+?)['"`]\)/,
      description: (m) => `Type "${m[2]}" into "${m[1]}"`,
      actionType: "input",
    },
    {
      regex: /page\.press\(['"`](.+?)['"`],\s*['"`](.+?)['"`]\)/,
      description: (m) => `Press "${m[2]}" key on element "${m[1]}"`,
      actionType: "input",
    },
    {
      regex: /keyboard\.press\(['"`](.+?)['"`]\)/,
      description: (m) => `Press "${m[1]}" key`,
      actionType: "input",
    },
    {
      regex: /page\.selectOption\(['"`](.+?)['"`],\s*['"`](.+?)['"`]\)/,
      description: (m) => `Select option "${m[2]}" from dropdown "${m[1]}"`,
      actionType: "input",
    },

    // Waits
    {
      regex: /page\.waitForSelector\(['"`](.+?)['"`]\)/,
      description: (m) => `Wait for element "${m[1]}" to appear`,
      actionType: "wait",
    },
    {
      regex: /page\.waitForLoadState\(['"`](.+?)['"`]\)/,
      description: (m) => `Wait for page to reach "${m[1]}" state`,
      actionType: "wait",
    },
    {
      regex: /page\.waitForNavigation\(\)/,
      description: () => "Wait for navigation to complete",
      actionType: "wait",
    },
    {
      regex: /page\.waitForTimeout\((\d+)\)/,
      description: (m) => `Wait ${m[1]}ms`,
      actionType: "wait",
    },
    {
      regex: /page\.waitForURL\(['"`](.+?)['"`]\)/,
      description: (m) => `Wait for URL to match "${m[1]}"`,
      actionType: "wait",
    },

    // Screenshots
    {
      regex: /page\.screenshot\(\{.*path:\s*['"`](.+?)['"`]/,
      description: (m) => `Take screenshot and save to "${m[1]}"`,
      actionType: "screenshot",
    },
    {
      regex: /page\.screenshot\(\)/,
      description: () => "Take a screenshot of the page",
      actionType: "screenshot",
    },

    // Scrolling
    {
      regex: /page\.evaluate.*scrollBy\(.*,\s*(\d+)\)/,
      description: (m) => `Scroll down ${m[1]} pixels`,
      actionType: "scroll",
    },
    {
      regex: /scrollIntoViewIfNeeded\(\)/,
      description: () => "Scroll element into view if needed",
      actionType: "scroll",
    },

    // Assertions
    {
      regex: /expect\((.+?)\)\.toBeVisible\(\)/,
      description: (m) => `Assert that ${m[1]} is visible`,
      actionType: "assertion",
    },
    {
      regex: /expect\((.+?)\)\.toHaveText\(['"`](.+?)['"`]\)/,
      description: (m) => `Assert that ${m[1]} has text "${m[2]}"`,
      actionType: "assertion",
    },
    {
      regex: /expect\((.+?)\)\.toContainText\(['"`](.+?)['"`]\)/,
      description: (m) => `Assert that ${m[1]} contains text "${m[2]}"`,
      actionType: "assertion",
    },

    // Error handling
    {
      regex: /try\s*\{/,
      description: () => "Begin error handling block",
      actionType: "error-handling",
    },
    {
      regex: /catch\s*\(/,
      description: () => "Handle any errors that occurred",
      actionType: "error-handling",
    },
    {
      regex: /finally\s*\{/,
      description: () => "Run cleanup code regardless of errors",
      actionType: "error-handling",
    },

    // Declarations
    {
      regex: /const\s+(\w+)\s*=\s*page\.locator\(['"`](.+?)['"`]\)/,
      description: (m) => `Find element "${m[2]}" and store as "${m[1]}"`,
      actionType: "declaration",
    },
    {
      regex: /const\s+(\w+)\s*=\s*await\s+page\.(title|url)\(\)/,
      description: (m) => `Get the page ${m[2]} and store as "${m[1]}"`,
      actionType: "declaration",
    },
    {
      regex: /const\s+(\w+)\s*=\s*await\s+(.+?)\.textContent\(\)/,
      description: (m) => `Get text content from ${m[2]} and store as "${m[1]}"`,
      actionType: "declaration",
    },

    // Other
    {
      regex: /page\.hover\(['"`](.+?)['"`]\)/,
      description: (m) => `Hover over element "${m[1]}"`,
      actionType: "other",
    },
    {
      regex: /page\.focus\(['"`](.+?)['"`]\)/,
      description: (m) => `Focus on element "${m[1]}"`,
      actionType: "other",
    },
    {
      regex: /console\.log\(['"`](.+?)['"`]\)/,
      description: (m) => `Log message: "${m[1]}"`,
      actionType: "other",
    },
  ];

  // Try to match patterns
  for (const { regex, description, actionType } of patterns) {
    const match = line.match(regex);
    if (match) {
      return {
        lineNumber,
        code: line,
        description: description(match),
        actionType,
      };
    }
  }

  // Generic fallback
  if (line.includes("await")) {
    return {
      lineNumber,
      code: line,
      description: `Execute async operation`,
      actionType: "other",
    };
  }

  // Skip simple syntax lines
  if (/^(const|let|var|if|else|return|async|function)/.test(line)) {
    return null;
  }

  return null;
}

/**
 * Detects potential warnings in code
 * @param line - Line of code to analyze
 * @returns Warning message or null
 */
function detectWarning(line: string): string | null {
  // Hardcoded timeouts
  if (/waitForTimeout\(\d{4,}\)/.test(line)) {
    return "Consider using explicit waits instead of fixed timeouts for more reliable tests";
  }

  // No error handling around critical operations
  if (/page\.goto/.test(line) && !line.includes("try")) {
    return "Navigation may fail - consider wrapping in try-catch";
  }

  // Hardcoded credentials (very basic check)
  if (/password|secret|key|token/i.test(line) && /['"`].{3,}['"`]/.test(line)) {
    return "Avoid hardcoding sensitive values - use environment variables";
  }

  // Using page.waitForTimeout
  if (/page\.waitForTimeout/.test(line)) {
    return "Fixed delays can make tests flaky - prefer waitForSelector or waitForLoadState";
  }

  return null;
}

/**
 * Generates a summary from explanation steps
 * @param steps - Array of explanation steps
 * @returns Summary string
 */
function generateSummary(steps: ExplanationStep[]): string {
  if (steps.length === 0) {
    return "Empty or trivial code block";
  }

  const actionCounts: Record<ActionType, number> = {
    navigation: 0,
    click: 0,
    input: 0,
    wait: 0,
    screenshot: 0,
    scroll: 0,
    assertion: 0,
    declaration: 0,
    "error-handling": 0,
    other: 0,
  };

  for (const step of steps) {
    if (step.actionType) {
      actionCounts[step.actionType]++;
    }
  }

  const parts: string[] = [];

  if (actionCounts.navigation > 0) {
    parts.push("navigates to a page");
  }
  if (actionCounts.click > 0) {
    parts.push(`clicks ${actionCounts.click} element(s)`);
  }
  if (actionCounts.input > 0) {
    parts.push(`fills ${actionCounts.input} field(s)`);
  }
  if (actionCounts.wait > 0) {
    parts.push("waits for elements/conditions");
  }
  if (actionCounts.screenshot > 0) {
    parts.push("takes screenshot(s)");
  }
  if (actionCounts.assertion > 0) {
    parts.push(`makes ${actionCounts.assertion} assertion(s)`);
  }

  if (parts.length === 0) {
    return `Code block with ${steps.length} operations`;
  }

  return `This code ${parts.join(", ")}.`;
}

// ============================================================================
// AI Response Parsing
// ============================================================================

/**
 * Parses an AI explanation into structured format
 * @param code - Original code
 * @param explanation - AI-generated explanation
 * @returns Structured explanation result
 */
function parseExplanation(code: string, explanation: string): ExplanationResult {
  const lines = code.split("\n");

  // Try to extract summary
  let summary = "";
  const summaryMatch = explanation.match(/## Summary\n([\s\S]*?)(?=\n##|$)/);
  if (summaryMatch) {
    summary = summaryMatch[1].trim();
  } else {
    // Use first sentence/paragraph
    const firstPara = explanation.split(/\n\n/)[0];
    summary = firstPara.replace(/^#+\s*/, "").trim();
  }

  // Try to extract steps
  const steps: ExplanationStep[] = [];
  const stepsMatch = explanation.match(/## Step-by-Step.*?\n([\s\S]*?)(?=\n##|$)/);

  if (stepsMatch) {
    const stepLines = stepsMatch[1].split(/\n/).filter((l) => l.trim());
    for (const stepLine of stepLines) {
      const match = stepLine.match(/^\d+\.\s*(.+)/);
      if (match) {
        steps.push({
          lineNumber: steps.length + 1,
          code: lines[steps.length] ?? "",
          description: match[1],
        });
      }
    }
  }

  // If no structured steps found, use basic analysis
  if (steps.length === 0) {
    const basicResult = explainCodeBasic(code);
    return {
      summary: summary || basicResult.summary,
      steps: basicResult.steps,
      warnings: basicResult.warnings,
    };
  }

  // Extract warnings
  const warnings: string[] = [];
  const warningsMatch = explanation.match(/## (?:Potential Issues|Warnings).*?\n([\s\S]*?)(?=\n##|$)/);
  if (warningsMatch) {
    const warningLines = warningsMatch[1].split(/\n/).filter((l) => l.trim().startsWith("-"));
    for (const line of warningLines) {
      warnings.push(line.replace(/^-\s*/, "").trim());
    }
  }

  // Extract details
  const details: string[] = [];
  const detailsMatch = explanation.match(/## (?:Important Details|Details).*?\n([\s\S]*?)(?=\n##|$)/);
  if (detailsMatch) {
    const detailLines = detailsMatch[1].split(/\n/).filter((l) => l.trim().startsWith("-"));
    for (const line of detailLines) {
      details.push(line.replace(/^-\s*/, "").trim());
    }
  }

  return {
    summary,
    steps,
    warnings: warnings.length > 0 ? warnings : undefined,
    details: details.length > 0 ? details : undefined,
  };
}

// ============================================================================
// Exports
// ============================================================================

export default {
  explainCode,
  explainCodeBasic,
  explainCodeBrief,
};
