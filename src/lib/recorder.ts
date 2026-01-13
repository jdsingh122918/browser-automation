/**
 * Browser session recording functionality
 * Captures user actions and generates automation scripts
 */

import { Page, BrowserContext } from "playwright";
import type { RecordedAction } from "@/types";
import { generateId } from "./utils";

/**
 * Recording state
 */
export type RecordingState = "idle" | "recording" | "paused" | "stopped";

/**
 * Recording session information
 */
export interface RecordingSession {
  id: string;
  name: string;
  state: RecordingState;
  actions: RecordedAction[];
  startTime: Date;
  endTime: Date | null;
  pageUrl: string | null;
}

/**
 * Code generation options
 */
export interface CodeGenerationOptions {
  language: "typescript" | "javascript";
  framework: "playwright" | "puppeteer";
  includeComments: boolean;
  includeWaits: boolean;
  selectorStrategy: "css" | "text" | "role" | "auto";
}

/**
 * Recorder logger interface
 */
export interface RecorderLogger {
  info(message: string): void;
  warn(message: string): void;
  error(message: string): void;
  success(message: string): void;
}

/**
 * Default console logger
 */
const defaultLogger: RecorderLogger = {
  info: (msg) => console.log(`[RECORDER] ${msg}`),
  warn: (msg) => console.warn(`[RECORDER] ${msg}`),
  error: (msg) => console.error(`[RECORDER] ${msg}`),
  success: (msg) => console.log(`[RECORDER] ${msg}`),
};

/**
 * Default code generation options
 */
const defaultCodeOptions: CodeGenerationOptions = {
  language: "typescript",
  framework: "playwright",
  includeComments: true,
  includeWaits: true,
  selectorStrategy: "auto",
};

/**
 * Browser action recorder class
 */
export class Recorder {
  private sessions: Map<string, RecordingSession> = new Map();
  private pageListeners: Map<string, (() => void)[]> = new Map();
  private logger: RecorderLogger;

  constructor(logger: RecorderLogger = defaultLogger) {
    this.logger = logger;
  }

  /**
   * Starts recording a browser session
   * @param page - Playwright Page to record
   * @param name - Recording name
   * @returns Recording session ID
   */
  async startRecording(page: Page, name: string = "Recording"): Promise<string> {
    const sessionId = generateId("rec");

    this.logger.info(`Starting recording: ${name} (${sessionId})`);

    const session: RecordingSession = {
      id: sessionId,
      name,
      state: "recording",
      actions: [],
      startTime: new Date(),
      endTime: null,
      pageUrl: page.url(),
    };

    // Track the initial navigation
    if (session.pageUrl && session.pageUrl !== "about:blank") {
      session.actions.push({
        type: "navigate",
        url: session.pageUrl,
        timestamp: Date.now(),
      });
    }

    // Set up event listeners
    const listeners = this.setupEventListeners(page, session);
    this.pageListeners.set(sessionId, listeners);

    this.sessions.set(sessionId, session);
    this.logger.success(`Recording started: ${sessionId}`);

    return sessionId;
  }

  /**
   * Sets up event listeners on the page
   */
  private setupEventListeners(
    page: Page,
    session: RecordingSession
  ): (() => void)[] {
    const cleanupFunctions: (() => void)[] = [];

    // Navigation listener
    const navigationHandler = (frame: { url: () => string }) => {
      if (session.state !== "recording") return;
      if (frame !== page.mainFrame()) return;

      const url = frame.url();
      if (url && url !== "about:blank" && url !== session.pageUrl) {
        session.actions.push({
          type: "navigate",
          url,
          timestamp: Date.now(),
        });
        session.pageUrl = url;
        this.logger.info(`Recorded: navigate to ${url}`);
      }
    };
    page.on("framenavigated", navigationHandler);
    cleanupFunctions.push(() => page.off("framenavigated", navigationHandler));

    // Inject recording script into the page
    const injectRecordingScript = async () => {
      try {
        await page.evaluate(() => {
          // Check if already injected
          if ((window as unknown as { __recorderInjected?: boolean }).__recorderInjected) return;
          (window as unknown as { __recorderInjected: boolean }).__recorderInjected = true;

          // Store for recorded actions
          (window as unknown as { __recordedActions: unknown[] }).__recordedActions = [];

          // Generate a unique selector for an element
          const getSelector = (el: Element): string => {
            // Try ID first
            if (el.id) {
              return `#${CSS.escape(el.id)}`;
            }

            // Try data-testid
            const testId = el.getAttribute("data-testid");
            if (testId) {
              return `[data-testid="${testId}"]`;
            }

            // Try name attribute for inputs
            if (el instanceof HTMLInputElement || el instanceof HTMLSelectElement) {
              const name = el.getAttribute("name");
              if (name) {
                return `[name="${name}"]`;
              }
            }

            // Try unique class combination
            if (el.className && typeof el.className === "string") {
              const classes = el.className.trim().split(/\s+/).slice(0, 2);
              if (classes.length > 0) {
                const selector = `${el.tagName.toLowerCase()}.${classes.join(".")}`;
                if (document.querySelectorAll(selector).length === 1) {
                  return selector;
                }
              }
            }

            // Build path-based selector
            const path: string[] = [];
            let current: Element | null = el;

            while (current && current !== document.body) {
              let selector = current.tagName.toLowerCase();

              if (current.id) {
                selector = `#${CSS.escape(current.id)}`;
                path.unshift(selector);
                break;
              }

              const parentEl: Element | null = current.parentElement;
              if (parentEl) {
                const currentTag = current.tagName;
                const siblings = Array.from(parentEl.children).filter(
                  (c: Element) => c.tagName === currentTag
                );
                if (siblings.length > 1) {
                  const index = siblings.indexOf(current) + 1;
                  selector += `:nth-of-type(${index})`;
                }
              }

              path.unshift(selector);
              current = parentEl;
            }

            return path.join(" > ");
          };

          // Click handler
          document.addEventListener(
            "click",
            (e) => {
              const target = e.target as Element;
              if (!target) return;

              const action = {
                type: "click",
                selector: getSelector(target),
                timestamp: Date.now(),
              };

              (window as unknown as { __recordedActions: unknown[] }).__recordedActions.push(action);
            },
            true
          );

          // Input handler
          document.addEventListener(
            "input",
            (e) => {
              const target = e.target as HTMLInputElement | HTMLTextAreaElement;
              if (!target) return;

              // Debounce rapid input events
              const actions = (window as unknown as { __recordedActions: Array<{ selector?: string; timestamp: number }> }).__recordedActions;
              const lastAction = actions[actions.length - 1];

              if (
                lastAction &&
                lastAction.selector === getSelector(target) &&
                Date.now() - lastAction.timestamp < 500
              ) {
                // Update the last action instead of adding new one
                (lastAction as { value?: string }).value = target.value;
                lastAction.timestamp = Date.now();
                return;
              }

              const action = {
                type: "fill",
                selector: getSelector(target),
                value: target.value,
                timestamp: Date.now(),
              };

              actions.push(action);
            },
            true
          );

          // Change handler for select elements
          document.addEventListener(
            "change",
            (e) => {
              const target = e.target as HTMLSelectElement;
              if (!(target instanceof HTMLSelectElement)) return;

              const action = {
                type: "select",
                selector: getSelector(target),
                value: target.value,
                timestamp: Date.now(),
              };

              (window as unknown as { __recordedActions: unknown[] }).__recordedActions.push(action);
            },
            true
          );

          // Scroll handler (debounced)
          let scrollTimeout: ReturnType<typeof setTimeout> | null = null;
          document.addEventListener(
            "scroll",
            () => {
              if (scrollTimeout) clearTimeout(scrollTimeout);
              scrollTimeout = setTimeout(() => {
                const action = {
                  type: "scroll",
                  value: `${window.scrollX},${window.scrollY}`,
                  timestamp: Date.now(),
                };
                (window as unknown as { __recordedActions: unknown[] }).__recordedActions.push(action);
              }, 250);
            },
            true
          );
        });
      } catch (error) {
        this.logger.warn(`Failed to inject recording script: ${error}`);
      }
    };

    // Inject on initial page and on every navigation
    injectRecordingScript();
    page.on("load", injectRecordingScript);
    cleanupFunctions.push(() => page.off("load", injectRecordingScript));

    // Periodically collect actions from the page
    const pollInterval = setInterval(async () => {
      if (session.state !== "recording") return;

      try {
        const newActions = await page.evaluate(() => {
          const actions = (window as unknown as { __recordedActions: unknown[] }).__recordedActions || [];
          (window as unknown as { __recordedActions: unknown[] }).__recordedActions = [];
          return actions;
        });

        if (newActions && newActions.length > 0) {
          for (const action of newActions as RecordedAction[]) {
            session.actions.push(action);
            this.logger.info(`Recorded: ${action.type} ${action.selector || action.url || ""}`);
          }
        }
      } catch {
        // Page may have navigated, ignore
      }
    }, 500);

    cleanupFunctions.push(() => clearInterval(pollInterval));

    return cleanupFunctions;
  }

  /**
   * Stops recording a session
   * @param sessionId - Session ID to stop
   * @returns Recorded actions
   */
  async stopRecording(sessionId: string): Promise<RecordedAction[]> {
    const session = this.sessions.get(sessionId);

    if (!session) {
      throw new Error(`Recording session not found: ${sessionId}`);
    }

    this.logger.info(`Stopping recording: ${sessionId}`);

    // Clean up listeners
    const listeners = this.pageListeners.get(sessionId);
    if (listeners) {
      for (const cleanup of listeners) {
        try {
          cleanup();
        } catch {
          // Ignore cleanup errors
        }
      }
      this.pageListeners.delete(sessionId);
    }

    session.state = "stopped";
    session.endTime = new Date();

    this.logger.success(
      `Recording stopped: ${sessionId} (${session.actions.length} actions)`
    );

    return session.actions;
  }

  /**
   * Pauses a recording session
   * @param sessionId - Session ID to pause
   */
  pauseRecording(sessionId: string): void {
    const session = this.sessions.get(sessionId);

    if (!session) {
      throw new Error(`Recording session not found: ${sessionId}`);
    }

    if (session.state !== "recording") {
      this.logger.warn(`Cannot pause: session is ${session.state}`);
      return;
    }

    session.state = "paused";
    this.logger.info(`Recording paused: ${sessionId}`);
  }

  /**
   * Resumes a paused recording session
   * @param sessionId - Session ID to resume
   */
  resumeRecording(sessionId: string): void {
    const session = this.sessions.get(sessionId);

    if (!session) {
      throw new Error(`Recording session not found: ${sessionId}`);
    }

    if (session.state !== "paused") {
      this.logger.warn(`Cannot resume: session is ${session.state}`);
      return;
    }

    session.state = "recording";
    this.logger.info(`Recording resumed: ${sessionId}`);
  }

  /**
   * Gets recording session info
   * @param sessionId - Session ID
   * @returns Session info or null
   */
  getSession(sessionId: string): RecordingSession | null {
    return this.sessions.get(sessionId) || null;
  }

  /**
   * Gets all recording sessions
   * @returns Array of sessions
   */
  getAllSessions(): RecordingSession[] {
    return Array.from(this.sessions.values());
  }

  /**
   * Deletes a recording session
   * @param sessionId - Session ID to delete
   */
  deleteSession(sessionId: string): boolean {
    const session = this.sessions.get(sessionId);

    if (!session) {
      return false;
    }

    // Clean up listeners if still active
    if (session.state === "recording" || session.state === "paused") {
      const listeners = this.pageListeners.get(sessionId);
      if (listeners) {
        for (const cleanup of listeners) {
          try {
            cleanup();
          } catch {
            // Ignore
          }
        }
        this.pageListeners.delete(sessionId);
      }
    }

    this.sessions.delete(sessionId);
    this.logger.info(`Recording deleted: ${sessionId}`);
    return true;
  }

  /**
   * Generates automation code from recorded actions
   * @param actions - Recorded actions
   * @param options - Code generation options
   * @returns Generated code
   */
  generateCode(
    actions: RecordedAction[],
    options: Partial<CodeGenerationOptions> = {}
  ): string {
    const opts = { ...defaultCodeOptions, ...options };

    this.logger.info(`Generating ${opts.language} code for ${opts.framework}`);

    if (opts.framework === "playwright") {
      return this.generatePlaywrightCode(actions, opts);
    }

    return this.generatePlaywrightCode(actions, opts);
  }

  /**
   * Generates Playwright code from actions
   */
  private generatePlaywrightCode(
    actions: RecordedAction[],
    options: CodeGenerationOptions
  ): string {
    const isTS = options.language === "typescript";
    const lines: string[] = [];

    // Header
    if (options.includeComments) {
      lines.push("// Generated by Browser Automation Recorder");
      lines.push(`// Generated at: ${new Date().toISOString()}`);
      lines.push("");
    }

    // Imports
    if (isTS) {
      lines.push('import { chromium, Page } from "playwright";');
    } else {
      lines.push('const { chromium } = require("playwright");');
    }
    lines.push("");

    // Main function
    if (isTS) {
      lines.push("async function runAutomation(): Promise<void> {");
    } else {
      lines.push("async function runAutomation() {");
    }

    lines.push("  const browser = await chromium.launch({ headless: false });");
    lines.push("  const context = await browser.newContext();");
    lines.push("  const page = await context.newPage();");
    lines.push("");

    if (options.includeComments) {
      lines.push("  try {");
    }

    const indent = options.includeComments ? "    " : "  ";

    // Generate action code
    let lastTimestamp = 0;
    for (const action of actions) {
      // Add wait between actions if requested
      if (options.includeWaits && lastTimestamp > 0) {
        const wait = action.timestamp - lastTimestamp;
        if (wait > 1000) {
          lines.push(`${indent}await page.waitForTimeout(${Math.min(wait, 5000)});`);
        }
      }
      lastTimestamp = action.timestamp;

      const code = this.generateActionCode(action, indent, options);
      if (code) {
        lines.push(code);
      }
    }

    if (options.includeComments) {
      lines.push("");
      lines.push("    console.log('Automation completed successfully');");
      lines.push("  } catch (error) {");
      lines.push("    console.error('Automation failed:', error);");
      lines.push("    throw error;");
      lines.push("  } finally {");
      lines.push("    await browser.close();");
      lines.push("  }");
    } else {
      lines.push("");
      lines.push("  await browser.close();");
    }

    lines.push("}");
    lines.push("");

    // Execute
    lines.push("runAutomation();");

    return lines.join("\n");
  }

  /**
   * Generates code for a single action
   */
  private generateActionCode(
    action: RecordedAction,
    indent: string,
    options: CodeGenerationOptions
  ): string {
    const comment = options.includeComments
      ? ` // ${action.type} action`
      : "";

    switch (action.type) {
      case "navigate":
        return `${indent}await page.goto("${this.escapeString(action.url || "")}");${comment}`;

      case "click":
        return `${indent}await page.click("${this.escapeString(action.selector || "")}");${comment}`;

      case "fill":
        return `${indent}await page.fill("${this.escapeString(action.selector || "")}", "${this.escapeString(action.value || "")}");${comment}`;

      case "select":
        return `${indent}await page.selectOption("${this.escapeString(action.selector || "")}", "${this.escapeString(action.value || "")}");${comment}`;

      case "hover":
        return `${indent}await page.hover("${this.escapeString(action.selector || "")}");${comment}`;

      case "scroll":
        const [x, y] = (action.value || "0,0").split(",");
        return `${indent}await page.evaluate(() => window.scrollTo(${x}, ${y}));${comment}`;

      default:
        return "";
    }
  }

  /**
   * Escapes a string for use in generated code
   */
  private escapeString(str: string): string {
    return str
      .replace(/\\/g, "\\\\")
      .replace(/"/g, '\\"')
      .replace(/\n/g, "\\n")
      .replace(/\r/g, "\\r")
      .replace(/\t/g, "\\t");
  }

  /**
   * Generates code from a recording session
   * @param sessionId - Session ID
   * @param options - Code generation options
   * @returns Generated code
   */
  generateCodeFromSession(
    sessionId: string,
    options: Partial<CodeGenerationOptions> = {}
  ): string {
    const session = this.sessions.get(sessionId);

    if (!session) {
      throw new Error(`Recording session not found: ${sessionId}`);
    }

    return this.generateCode(session.actions, options);
  }

  /**
   * Adds an action manually to a recording
   * @param sessionId - Session ID
   * @param action - Action to add
   */
  addAction(sessionId: string, action: RecordedAction): void {
    const session = this.sessions.get(sessionId);

    if (!session) {
      throw new Error(`Recording session not found: ${sessionId}`);
    }

    if (session.state === "stopped") {
      throw new Error("Cannot add actions to a stopped recording");
    }

    session.actions.push({
      ...action,
      timestamp: action.timestamp || Date.now(),
    });

    this.logger.info(`Manually added action: ${action.type}`);
  }

  /**
   * Removes the last action from a recording
   * @param sessionId - Session ID
   * @returns Removed action or null
   */
  undoLastAction(sessionId: string): RecordedAction | null {
    const session = this.sessions.get(sessionId);

    if (!session) {
      throw new Error(`Recording session not found: ${sessionId}`);
    }

    if (session.state === "stopped") {
      throw new Error("Cannot modify a stopped recording");
    }

    const action = session.actions.pop();

    if (action) {
      this.logger.info(`Undid action: ${action.type}`);
    }

    return action || null;
  }

  /**
   * Clears all actions from a recording
   * @param sessionId - Session ID
   */
  clearActions(sessionId: string): void {
    const session = this.sessions.get(sessionId);

    if (!session) {
      throw new Error(`Recording session not found: ${sessionId}`);
    }

    if (session.state === "stopped") {
      throw new Error("Cannot modify a stopped recording");
    }

    const count = session.actions.length;
    session.actions = [];

    this.logger.info(`Cleared ${count} actions from recording`);
  }

  /**
   * Sets a custom logger
   * @param logger - Logger implementation
   */
  setLogger(logger: RecorderLogger): void {
    this.logger = logger;
  }

  /**
   * Gets the action count for a session
   * @param sessionId - Session ID
   * @returns Action count
   */
  getActionCount(sessionId: string): number {
    const session = this.sessions.get(sessionId);
    return session?.actions.length || 0;
  }

  /**
   * Exports actions as JSON
   * @param sessionId - Session ID
   * @returns JSON string
   */
  exportAsJson(sessionId: string): string {
    const session = this.sessions.get(sessionId);

    if (!session) {
      throw new Error(`Recording session not found: ${sessionId}`);
    }

    return JSON.stringify(
      {
        id: session.id,
        name: session.name,
        startTime: session.startTime.toISOString(),
        endTime: session.endTime?.toISOString() || null,
        actions: session.actions,
      },
      null,
      2
    );
  }

  /**
   * Imports actions from JSON
   * @param json - JSON string
   * @param name - Recording name
   * @returns Session ID
   */
  importFromJson(json: string, name?: string): string {
    const data = JSON.parse(json);
    const sessionId = generateId("rec");

    const session: RecordingSession = {
      id: sessionId,
      name: name || data.name || "Imported Recording",
      state: "stopped",
      actions: data.actions || [],
      startTime: data.startTime ? new Date(data.startTime) : new Date(),
      endTime: new Date(),
      pageUrl: null,
    };

    this.sessions.set(sessionId, session);
    this.logger.success(
      `Imported recording: ${sessionId} (${session.actions.length} actions)`
    );

    return sessionId;
  }
}

// Export a singleton instance
export const recorder = new Recorder();

// Export default class for custom instances
export default Recorder;
