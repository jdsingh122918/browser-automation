/**
 * CLI wrapper for agent-browser commands
 * Executes agent-browser CLI commands and parses their output
 */

import { spawn, ChildProcess } from "child_process";

/**
 * Result of an agent-browser CLI command
 */
export interface AgentBrowserResult {
  success: boolean;
  data: unknown;
  error: string | null;
  stdout: string;
  stderr: string;
  exitCode: number | null;
}

/**
 * Options for agent-browser commands
 */
export interface AgentBrowserOptions {
  /** Session identifier for multi-session support */
  session?: string;
  /** Run browser in headed mode (visible window) */
  headed?: boolean;
  /** Command timeout in milliseconds */
  timeout?: number;
  /** Working directory for the command */
  cwd?: string;
  /** Additional environment variables */
  env?: Record<string, string>;
}

/**
 * Default timeout for commands (30 seconds)
 */
const DEFAULT_TIMEOUT = 30000;

/**
 * Parses CLI output, attempting JSON parse first, then falling back to raw string
 */
function parseOutput(output: string): unknown {
  const trimmed = output.trim();
  if (!trimmed) {
    return null;
  }

  // Try to parse as JSON
  try {
    return JSON.parse(trimmed);
  } catch {
    // If JSON parse fails, return the raw string
    return trimmed;
  }
}

/**
 * Builds command arguments array from options
 */
function buildArgs(
  command: string,
  args: string[],
  options?: AgentBrowserOptions
): string[] {
  const fullArgs = [command, ...args];

  if (options?.session) {
    fullArgs.push("--session", options.session);
  }

  if (options?.headed) {
    fullArgs.push("--headed");
  }

  return fullArgs;
}

/**
 * Executes an agent-browser CLI command
 * @param command - The agent-browser subcommand (e.g., 'open', 'click', 'snapshot')
 * @param args - Arguments for the command
 * @param options - Execution options
 * @returns Promise resolving to the command result
 */
export async function runAgentBrowser(
  command: string,
  args: string[] = [],
  options?: AgentBrowserOptions
): Promise<AgentBrowserResult> {
  return new Promise((resolve) => {
    const timeout = options?.timeout ?? DEFAULT_TIMEOUT;
    const fullArgs = buildArgs(command, args, options);

    let stdout = "";
    let stderr = "";
    let timedOut = false;
    let childProcess: ChildProcess | null = null;

    // Set up timeout handler
    const timeoutId = setTimeout(() => {
      timedOut = true;
      if (childProcess) {
        childProcess.kill("SIGTERM");
        // Force kill after 5 seconds if SIGTERM doesn't work
        setTimeout(() => {
          if (childProcess && !childProcess.killed) {
            childProcess.kill("SIGKILL");
          }
        }, 5000);
      }
    }, timeout);

    try {
      childProcess = spawn("agent-browser", fullArgs, {
        cwd: options?.cwd,
        env: {
          ...process.env,
          ...options?.env,
        },
        stdio: ["pipe", "pipe", "pipe"],
      });

      childProcess.stdout?.on("data", (data: Buffer) => {
        stdout += data.toString();
      });

      childProcess.stderr?.on("data", (data: Buffer) => {
        stderr += data.toString();
      });

      childProcess.on("close", (code) => {
        clearTimeout(timeoutId);

        if (timedOut) {
          resolve({
            success: false,
            data: null,
            error: `Command timed out after ${timeout}ms`,
            stdout,
            stderr,
            exitCode: code,
          });
          return;
        }

        const success = code === 0;
        const data = parseOutput(stdout);
        const error = success ? null : stderr.trim() || `Command failed with exit code ${code}`;

        resolve({
          success,
          data,
          error,
          stdout,
          stderr,
          exitCode: code,
        });
      });

      childProcess.on("error", (err) => {
        clearTimeout(timeoutId);
        resolve({
          success: false,
          data: null,
          error: err.message,
          stdout,
          stderr,
          exitCode: null,
        });
      });
    } catch (err) {
      clearTimeout(timeoutId);
      const errorMessage = err instanceof Error ? err.message : String(err);
      resolve({
        success: false,
        data: null,
        error: errorMessage,
        stdout,
        stderr,
        exitCode: null,
      });
    }
  });
}

/**
 * Opens a URL in the browser
 * @param url - The URL to navigate to
 * @param options - Command options
 * @returns Promise resolving to the command result
 */
export async function openUrl(
  url: string,
  options?: AgentBrowserOptions
): Promise<AgentBrowserResult> {
  return runAgentBrowser("open", [url], options);
}

/**
 * Clicks on an element
 * @param selector - Element selector (ref like @e1 or CSS selector)
 * @param options - Command options
 * @returns Promise resolving to the command result
 */
export async function click(
  selector: string,
  options?: AgentBrowserOptions
): Promise<AgentBrowserResult> {
  return runAgentBrowser("click", [selector], options);
}

/**
 * Fills a form field with text (clears existing content first)
 * @param selector - Element selector (ref like @e1 or CSS selector)
 * @param text - Text to fill
 * @param options - Command options
 * @returns Promise resolving to the command result
 */
export async function fill(
  selector: string,
  text: string,
  options?: AgentBrowserOptions
): Promise<AgentBrowserResult> {
  return runAgentBrowser("fill", [selector, text], options);
}

/**
 * Types text into an element (simulates keyboard input, doesn't clear)
 * @param selector - Element selector (ref like @e1 or CSS selector)
 * @param text - Text to type
 * @param options - Command options
 * @returns Promise resolving to the command result
 */
export async function type(
  selector: string,
  text: string,
  options?: AgentBrowserOptions
): Promise<AgentBrowserResult> {
  return runAgentBrowser("type", [selector, text], options);
}

/**
 * Presses a keyboard key
 * @param key - Key to press (e.g., 'Enter', 'Tab', 'Escape', 'ArrowDown')
 * @param options - Command options
 * @returns Promise resolving to the command result
 */
export async function press(
  key: string,
  options?: AgentBrowserOptions
): Promise<AgentBrowserResult> {
  return runAgentBrowser("press", [key], options);
}

/**
 * Gets a page snapshot (accessibility tree)
 * @param interactive - If true, only return interactive elements with refs
 * @param options - Command options
 * @returns Promise resolving to the command result with snapshot data
 */
export async function getSnapshot(
  interactive = false,
  options?: AgentBrowserOptions
): Promise<AgentBrowserResult> {
  const args = interactive ? ["-i"] : [];
  return runAgentBrowser("snapshot", args, options);
}

/**
 * Takes a screenshot of the current page
 * @param path - Optional file path to save the screenshot
 * @param options - Command options
 * @returns Promise resolving to the command result (base64 data if no path provided)
 */
export async function takeScreenshot(
  path?: string,
  options?: AgentBrowserOptions
): Promise<AgentBrowserResult> {
  const args = path ? ["-o", path] : [];
  return runAgentBrowser("screenshot", args, options);
}

/**
 * Waits for a condition
 * @param selectorOrMs - Either a selector to wait for, or milliseconds to wait
 * @param options - Command options
 * @returns Promise resolving to the command result
 */
export async function wait(
  selectorOrMs: string | number,
  options?: AgentBrowserOptions
): Promise<AgentBrowserResult> {
  const args =
    typeof selectorOrMs === "number"
      ? ["-t", selectorOrMs.toString()]
      : [selectorOrMs];
  return runAgentBrowser("wait", args, options);
}

/**
 * Evaluates JavaScript in the browser context
 * @param js - JavaScript code to evaluate
 * @param options - Command options
 * @returns Promise resolving to the command result with evaluation result
 */
export async function evaluate(
  js: string,
  options?: AgentBrowserOptions
): Promise<AgentBrowserResult> {
  return runAgentBrowser("eval", [js], options);
}

/**
 * Hovers over an element
 * @param selector - Element selector (ref like @e1 or CSS selector)
 * @param options - Command options
 * @returns Promise resolving to the command result
 */
export async function hover(
  selector: string,
  options?: AgentBrowserOptions
): Promise<AgentBrowserResult> {
  return runAgentBrowser("hover", [selector], options);
}

/**
 * Scrolls the page or an element
 * @param direction - Scroll direction ('up', 'down', 'left', 'right') or pixels
 * @param options - Command options
 * @returns Promise resolving to the command result
 */
export async function scroll(
  direction: string,
  options?: AgentBrowserOptions
): Promise<AgentBrowserResult> {
  return runAgentBrowser("scroll", [direction], options);
}

/**
 * Selects an option from a dropdown
 * @param selector - Element selector for the select element
 * @param value - Value to select
 * @param options - Command options
 * @returns Promise resolving to the command result
 */
export async function select(
  selector: string,
  value: string,
  options?: AgentBrowserOptions
): Promise<AgentBrowserResult> {
  return runAgentBrowser("select", [selector, value], options);
}

/**
 * Goes back in browser history
 * @param options - Command options
 * @returns Promise resolving to the command result
 */
export async function goBack(
  options?: AgentBrowserOptions
): Promise<AgentBrowserResult> {
  return runAgentBrowser("back", [], options);
}

/**
 * Goes forward in browser history
 * @param options - Command options
 * @returns Promise resolving to the command result
 */
export async function goForward(
  options?: AgentBrowserOptions
): Promise<AgentBrowserResult> {
  return runAgentBrowser("forward", [], options);
}

/**
 * Reloads the current page
 * @param options - Command options
 * @returns Promise resolving to the command result
 */
export async function reload(
  options?: AgentBrowserOptions
): Promise<AgentBrowserResult> {
  return runAgentBrowser("reload", [], options);
}

/**
 * Closes the browser session
 * @param options - Command options
 * @returns Promise resolving to the command result
 */
export async function closeBrowser(
  options?: AgentBrowserOptions
): Promise<AgentBrowserResult> {
  return runAgentBrowser("close", [], options);
}

/**
 * Gets the current page URL
 * @param options - Command options
 * @returns Promise resolving to the command result with URL
 */
export async function getUrl(
  options?: AgentBrowserOptions
): Promise<AgentBrowserResult> {
  return runAgentBrowser("url", [], options);
}

/**
 * Gets the current page title
 * @param options - Command options
 * @returns Promise resolving to the command result with title
 */
export async function getTitle(
  options?: AgentBrowserOptions
): Promise<AgentBrowserResult> {
  return runAgentBrowser("title", [], options);
}

/**
 * Gets the page HTML content
 * @param options - Command options
 * @returns Promise resolving to the command result with HTML
 */
export async function getHtml(
  options?: AgentBrowserOptions
): Promise<AgentBrowserResult> {
  return runAgentBrowser("html", [], options);
}

/**
 * Gets text content of an element
 * @param selector - Element selector
 * @param options - Command options
 * @returns Promise resolving to the command result with text
 */
export async function getText(
  selector: string,
  options?: AgentBrowserOptions
): Promise<AgentBrowserResult> {
  return runAgentBrowser("text", [selector], options);
}

/**
 * Gets an attribute value of an element
 * @param selector - Element selector
 * @param attribute - Attribute name
 * @param options - Command options
 * @returns Promise resolving to the command result with attribute value
 */
export async function getAttribute(
  selector: string,
  attribute: string,
  options?: AgentBrowserOptions
): Promise<AgentBrowserResult> {
  return runAgentBrowser("attr", [selector, attribute], options);
}

/**
 * Checks if an element exists and is visible
 * @param selector - Element selector
 * @param options - Command options
 * @returns Promise resolving to the command result with boolean
 */
export async function isVisible(
  selector: string,
  options?: AgentBrowserOptions
): Promise<AgentBrowserResult> {
  return runAgentBrowser("visible", [selector], options);
}

/**
 * Uploads a file to a file input element
 * @param selector - Element selector for the file input
 * @param filePath - Path to the file to upload
 * @param options - Command options
 * @returns Promise resolving to the command result
 */
export async function uploadFile(
  selector: string,
  filePath: string,
  options?: AgentBrowserOptions
): Promise<AgentBrowserResult> {
  return runAgentBrowser("upload", [selector, filePath], options);
}

/**
 * Double-clicks on an element
 * @param selector - Element selector
 * @param options - Command options
 * @returns Promise resolving to the command result
 */
export async function doubleClick(
  selector: string,
  options?: AgentBrowserOptions
): Promise<AgentBrowserResult> {
  return runAgentBrowser("dblclick", [selector], options);
}

/**
 * Right-clicks on an element (context menu)
 * @param selector - Element selector
 * @param options - Command options
 * @returns Promise resolving to the command result
 */
export async function rightClick(
  selector: string,
  options?: AgentBrowserOptions
): Promise<AgentBrowserResult> {
  return runAgentBrowser("rightclick", [selector], options);
}

/**
 * Focuses on an element
 * @param selector - Element selector
 * @param options - Command options
 * @returns Promise resolving to the command result
 */
export async function focus(
  selector: string,
  options?: AgentBrowserOptions
): Promise<AgentBrowserResult> {
  return runAgentBrowser("focus", [selector], options);
}

/**
 * Clears the content of an input element
 * @param selector - Element selector
 * @param options - Command options
 * @returns Promise resolving to the command result
 */
export async function clear(
  selector: string,
  options?: AgentBrowserOptions
): Promise<AgentBrowserResult> {
  return runAgentBrowser("clear", [selector], options);
}

/**
 * Checks a checkbox or radio button
 * @param selector - Element selector
 * @param options - Command options
 * @returns Promise resolving to the command result
 */
export async function check(
  selector: string,
  options?: AgentBrowserOptions
): Promise<AgentBrowserResult> {
  return runAgentBrowser("check", [selector], options);
}

/**
 * Unchecks a checkbox
 * @param selector - Element selector
 * @param options - Command options
 * @returns Promise resolving to the command result
 */
export async function uncheck(
  selector: string,
  options?: AgentBrowserOptions
): Promise<AgentBrowserResult> {
  return runAgentBrowser("uncheck", [selector], options);
}
