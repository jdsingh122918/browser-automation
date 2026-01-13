/**
 * Agent Browser Session Manager
 * Manages browser sessions using the agent-browser CLI
 */

import {
  runAgentBrowser,
  openUrl,
  getSnapshot as cliGetSnapshot,
  takeScreenshot as cliTakeScreenshot,
  closeBrowser,
  AgentBrowserResult,
  AgentBrowserOptions,
} from "./agent-browser-cli";
import { generateId } from "./utils";

/**
 * Browser session status
 */
export type SessionStatus = "starting" | "active" | "idle" | "closed" | "error";

/**
 * Browser session state
 */
export interface BrowserSession {
  /** Unique session identifier */
  id: string;
  /** Human-readable session name */
  name: string;
  /** Current session status */
  status: SessionStatus;
  /** Current page URL */
  currentUrl?: string;
  /** Current page title */
  currentTitle?: string;
  /** Timestamp of last activity */
  lastActivity: Date;
  /** Session creation timestamp */
  createdAt: Date;
  /** Whether browser is running in headed mode */
  headed: boolean;
  /** Error message if status is 'error' */
  errorMessage?: string;
}

/**
 * Element reference from snapshot
 */
export interface ElementRef {
  /** Reference ID (e.g., @e1) */
  ref: string;
  /** Element role */
  role?: string;
  /** Element name/label */
  name?: string;
  /** HTML tag */
  tag?: string;
  /** Text content */
  text?: string;
  /** Additional attributes */
  attributes?: Record<string, string>;
}

/**
 * Snapshot result
 */
export interface SnapshotResult {
  /** Current page URL */
  url: string;
  /** Current page title */
  title: string;
  /** Raw snapshot text or structured data */
  snapshot: string;
  /** Interactive element references */
  refs: Record<string, ElementRef>;
}

/**
 * Command execution result
 */
export interface CommandResult {
  /** Whether the command succeeded */
  success: boolean;
  /** The command that was executed */
  command: string;
  /** Arguments passed to the command */
  args: string[];
  /** Duration in milliseconds */
  duration: number;
  /** Result data from the command */
  data?: unknown;
  /** Error message if failed */
  error?: string;
  /** Base64 encoded screenshot (if captured) */
  screenshot?: string;
  /** Timestamp of execution */
  timestamp: Date;
}

/**
 * Session options for creating a new session
 */
export interface CreateSessionOptions {
  /** Custom session ID */
  sessionId?: string;
  /** Session name */
  name?: string;
  /** Run in headed mode */
  headed?: boolean;
  /** Initial URL to navigate to */
  initialUrl?: string;
}

/**
 * Session manager configuration
 */
export interface SessionManagerConfig {
  /** Idle timeout in milliseconds (default: 30 minutes) */
  idleTimeout?: number;
  /** Cleanup interval in milliseconds (default: 1 minute) */
  cleanupInterval?: number;
  /** Maximum number of concurrent sessions */
  maxSessions?: number;
  /** Default timeout for commands */
  defaultCommandTimeout?: number;
}

/**
 * Default configuration values
 */
const DEFAULT_CONFIG: Required<SessionManagerConfig> = {
  idleTimeout: 30 * 60 * 1000, // 30 minutes
  cleanupInterval: 60 * 1000, // 1 minute
  maxSessions: 10,
  defaultCommandTimeout: 60000, // 60 seconds
};

/**
 * Agent Browser Session Manager
 * Singleton class that manages browser sessions via the agent-browser CLI
 */
export class AgentBrowserSessionManager {
  private sessions: Map<string, BrowserSession> = new Map();
  private commandHistory: Map<string, CommandResult[]> = new Map();
  private config: Required<SessionManagerConfig>;
  private cleanupTimer: NodeJS.Timeout | null = null;
  private static instance: AgentBrowserSessionManager | null = null;

  constructor(config?: SessionManagerConfig) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.startCleanupTimer();
  }

  /**
   * Get the singleton instance
   */
  static getInstance(config?: SessionManagerConfig): AgentBrowserSessionManager {
    if (!AgentBrowserSessionManager.instance) {
      AgentBrowserSessionManager.instance = new AgentBrowserSessionManager(config);
    }
    return AgentBrowserSessionManager.instance;
  }

  /**
   * Reset the singleton instance (useful for testing)
   */
  static resetInstance(): void {
    if (AgentBrowserSessionManager.instance) {
      AgentBrowserSessionManager.instance.destroy();
      AgentBrowserSessionManager.instance = null;
    }
  }

  /**
   * Starts the cleanup timer for idle sessions
   */
  private startCleanupTimer(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
    }

    this.cleanupTimer = setInterval(() => {
      this.cleanupIdleSessions();
    }, this.config.cleanupInterval);

    // Prevent timer from keeping the process alive
    if (this.cleanupTimer.unref) {
      this.cleanupTimer.unref();
    }
  }

  /**
   * Stops the cleanup timer
   */
  private stopCleanupTimer(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
      this.cleanupTimer = null;
    }
  }

  /**
   * Cleans up idle sessions that have exceeded the idle timeout
   */
  private async cleanupIdleSessions(): Promise<void> {
    const now = Date.now();
    const sessionsToClose: string[] = [];

    for (const [sessionId, session] of this.sessions) {
      if (session.status === "closed" || session.status === "error") {
        continue;
      }

      const idleTime = now - session.lastActivity.getTime();
      if (idleTime > this.config.idleTimeout) {
        sessionsToClose.push(sessionId);
      }
    }

    for (const sessionId of sessionsToClose) {
      try {
        await this.closeSession(sessionId);
        console.log(`[SessionManager] Closed idle session: ${sessionId}`);
      } catch (error) {
        console.error(`[SessionManager] Failed to close idle session ${sessionId}:`, error);
      }
    }
  }

  /**
   * Updates session activity timestamp
   */
  private updateActivity(sessionId: string): void {
    const session = this.sessions.get(sessionId);
    if (session) {
      session.lastActivity = new Date();
      if (session.status === "idle") {
        session.status = "active";
      }
    }
  }

  /**
   * Records a command result in history
   */
  private recordCommand(sessionId: string, result: CommandResult): void {
    let history = this.commandHistory.get(sessionId);
    if (!history) {
      history = [];
      this.commandHistory.set(sessionId, history);
    }

    // Keep last 100 commands per session
    if (history.length >= 100) {
      history.shift();
    }
    history.push(result);
  }

  /**
   * Generate a session name for the CLI
   */
  private getSessionName(sessionId: string): string {
    return `session_${sessionId}`;
  }

  /**
   * Get or create a session
   * @param sessionId - Session ID (will be created if doesn't exist)
   * @param headed - Whether to run in headed mode
   * @returns The browser session
   */
  async getOrCreateSession(
    sessionId: string,
    headed = false
  ): Promise<BrowserSession> {
    let session = this.sessions.get(sessionId);

    if (session && session.status !== "closed" && session.status !== "error") {
      this.updateActivity(sessionId);
      return session;
    }

    // Check max sessions limit
    const activeSessions = Array.from(this.sessions.values()).filter(
      (s) => s.status !== "closed" && s.status !== "error"
    );

    if (activeSessions.length >= this.config.maxSessions) {
      throw new Error(
        `Maximum number of sessions (${this.config.maxSessions}) reached. Please close an existing session.`
      );
    }

    // Create new session
    const now = new Date();
    session = {
      id: sessionId,
      name: `Session ${sessionId}`,
      status: "starting",
      lastActivity: now,
      createdAt: now,
      headed,
    };

    this.sessions.set(sessionId, session);

    // The browser will be started on first command
    session.status = "active";
    return session;
  }

  /**
   * Create a new browser session
   */
  async createSession(options: CreateSessionOptions = {}): Promise<BrowserSession> {
    const sessionId = options.sessionId || generateId("browser");

    // Check max sessions limit
    const activeSessions = Array.from(this.sessions.values()).filter(
      (s) => s.status !== "closed" && s.status !== "error"
    );

    if (activeSessions.length >= this.config.maxSessions) {
      throw new Error(
        `Maximum number of sessions (${this.config.maxSessions}) reached. Please close an existing session.`
      );
    }

    const now = new Date();
    const session: BrowserSession = {
      id: sessionId,
      name: options.name || `Session ${sessionId}`,
      status: "starting",
      lastActivity: now,
      createdAt: now,
      headed: options.headed ?? false,
    };

    this.sessions.set(sessionId, session);

    try {
      // Initialize the session by opening a page
      const initialUrl = options.initialUrl || "about:blank";
      const cliOptions: AgentBrowserOptions = {
        session: this.getSessionName(sessionId),
        headed: options.headed,
        timeout: this.config.defaultCommandTimeout,
      };

      const result = await openUrl(initialUrl, cliOptions);

      if (!result.success) {
        session.status = "error";
        session.errorMessage = result.error || "Failed to initialize session";
        throw new Error(session.errorMessage);
      }

      session.status = "active";
      session.currentUrl = initialUrl;

      return session;
    } catch (error) {
      session.status = "error";
      session.errorMessage = error instanceof Error ? error.message : String(error);
      throw error;
    }
  }

  /**
   * Get a session by ID
   */
  getSession(sessionId: string): BrowserSession | undefined {
    return this.sessions.get(sessionId);
  }

  /**
   * Get all sessions
   */
  listSessions(): BrowserSession[] {
    return Array.from(this.sessions.values());
  }

  /**
   * Get all active sessions (not closed or error)
   */
  listActiveSessions(): BrowserSession[] {
    return Array.from(this.sessions.values()).filter(
      (s) => s.status !== "closed" && s.status !== "error"
    );
  }

  /**
   * Check if a session exists
   */
  hasSession(sessionId: string): boolean {
    return this.sessions.has(sessionId);
  }

  /**
   * Execute a command in a session
   */
  async executeCommand(
    sessionId: string,
    command: string,
    args: string[] = []
  ): Promise<CommandResult> {
    const session = await this.getOrCreateSession(sessionId);
    const startTime = Date.now();

    const cliOptions: AgentBrowserOptions = {
      session: this.getSessionName(sessionId),
      headed: session.headed,
      timeout: this.config.defaultCommandTimeout,
    };

    let result: AgentBrowserResult;
    let screenshot: string | undefined;

    try {
      result = await runAgentBrowser(command, args, cliOptions);

      // Update session state based on command
      if (result.success) {
        session.status = "active";

        // Update URL for navigation commands
        if (command === "open" || command === "goto" || command === "navigate") {
          session.currentUrl = args[0];
        }
      }

      this.updateActivity(sessionId);
    } catch (error) {
      result = {
        success: false,
        data: null,
        error: error instanceof Error ? error.message : String(error),
        stdout: "",
        stderr: "",
        exitCode: null,
      };
    }

    const commandResult: CommandResult = {
      success: result.success,
      command,
      args,
      duration: Date.now() - startTime,
      data: result.data,
      error: result.error ?? undefined,
      screenshot,
      timestamp: new Date(),
    };

    this.recordCommand(sessionId, commandResult);

    return commandResult;
  }

  /**
   * Execute multiple commands in sequence
   * @param sessionId - Session ID
   * @param commands - Array of commands to execute
   * @param onProgress - Optional callback for progress updates
   * @returns Array of command results
   */
  async executeCommands(
    sessionId: string,
    commands: Array<{ command: string; args: string[] }>,
    onProgress?: (result: CommandResult, index: number) => void
  ): Promise<CommandResult[]> {
    const results: CommandResult[] = [];

    for (let i = 0; i < commands.length; i++) {
      const { command, args } = commands[i];
      const result = await this.executeCommand(sessionId, command, args);
      results.push(result);

      if (onProgress) {
        onProgress(result, i);
      }

      // Stop on failure if not a query command
      if (!result.success && !isQueryCommand(command)) {
        break;
      }
    }

    return results;
  }

  /**
   * Take a screenshot
   */
  async takeScreenshot(sessionId: string): Promise<string> {
    const session = await this.getOrCreateSession(sessionId);

    const cliOptions: AgentBrowserOptions = {
      session: this.getSessionName(sessionId),
      headed: session.headed,
      timeout: this.config.defaultCommandTimeout,
    };

    const result = await cliTakeScreenshot(undefined, cliOptions);

    if (!result.success) {
      throw new Error(result.error ?? "Failed to take screenshot");
    }

    this.updateActivity(sessionId);

    // Return base64 data
    if (typeof result.data === "string") {
      return result.data;
    }

    // Try to extract from stdout if not parsed
    const output = result.stdout.trim();
    if (output && /^[A-Za-z0-9+/]+=*$/.test(output)) {
      return output;
    }

    // Try to parse JSON response
    try {
      const parsed = JSON.parse(output);
      return parsed.base64 || parsed.data || parsed.screenshot || "";
    } catch {
      throw new Error("Invalid screenshot data format");
    }
  }

  /**
   * Take an accessibility snapshot of the page
   */
  async getSnapshot(
    sessionId: string,
    interactive = true
  ): Promise<SnapshotResult> {
    const session = await this.getOrCreateSession(sessionId);

    const cliOptions: AgentBrowserOptions = {
      session: this.getSessionName(sessionId),
      headed: session.headed,
      timeout: this.config.defaultCommandTimeout,
    };

    const result = await cliGetSnapshot(interactive, cliOptions);

    if (!result.success) {
      throw new Error(result.error ?? "Failed to get snapshot");
    }

    this.updateActivity(sessionId);

    // Parse snapshot data
    const snapshotData = result.data ?? result.stdout;
    let url = session.currentUrl ?? "";
    let title = session.currentTitle ?? "";
    let snapshot = "";
    const refs: Record<string, ElementRef> = {};

    if (typeof snapshotData === "string") {
      // Try to parse as JSON first
      try {
        const parsed = JSON.parse(snapshotData);
        url = parsed.url ?? url;
        title = parsed.title ?? title;
        snapshot = parsed.snapshot ?? JSON.stringify(parsed, null, 2);
        if (parsed.refs) {
          Object.assign(refs, parsed.refs);
        }
      } catch {
        // Not JSON, use as raw snapshot
        snapshot = snapshotData;
      }

      // Extract refs from text format
      const refPattern = /@(e\d+)/g;
      let match;
      while ((match = refPattern.exec(snapshot)) !== null) {
        const ref = `@${match[1]}`;
        if (!refs[ref]) {
          refs[ref] = { ref };
        }
      }
    } else if (typeof snapshotData === "object" && snapshotData !== null) {
      const data = snapshotData as Record<string, unknown>;
      url = (data.url as string) ?? url;
      title = (data.title as string) ?? title;
      snapshot = (data.snapshot as string) ?? JSON.stringify(data, null, 2);
      if (data.refs) {
        Object.assign(refs, data.refs as Record<string, ElementRef>);
      }
    }

    // Update session info
    session.currentUrl = url;
    session.currentTitle = title;

    return {
      url,
      title,
      snapshot,
      refs,
    };
  }

  /**
   * Get the current URL of the page
   */
  async getCurrentUrl(sessionId: string): Promise<string> {
    const result = await this.executeCommand(sessionId, "url", []);
    if (result.success && result.data) {
      const url = String(result.data).trim();
      const session = this.sessions.get(sessionId);
      if (session) {
        session.currentUrl = url;
      }
      return url;
    }
    throw new Error(result.error ?? "Failed to get URL");
  }

  /**
   * Get the page title
   */
  async getTitle(sessionId: string): Promise<string> {
    const result = await this.executeCommand(sessionId, "title", []);
    if (result.success && result.data) {
      const title = String(result.data).trim();
      const session = this.sessions.get(sessionId);
      if (session) {
        session.currentTitle = title;
      }
      return title;
    }
    throw new Error(result.error ?? "Failed to get title");
  }

  /**
   * Gets command history for a session
   * @param sessionId - Session ID
   * @param limit - Maximum number of commands to return
   * @returns Array of command results
   */
  getCommandHistory(sessionId: string, limit = 50): CommandResult[] {
    const history = this.commandHistory.get(sessionId) ?? [];
    return history.slice(-limit);
  }

  /**
   * Close a session
   */
  async closeSession(sessionId: string): Promise<void> {
    const session = this.sessions.get(sessionId);

    if (!session) {
      return;
    }

    if (session.status === "closed") {
      return;
    }

    try {
      const cliOptions: AgentBrowserOptions = {
        session: this.getSessionName(sessionId),
        timeout: 5000, // Short timeout for close
      };

      await closeBrowser(cliOptions);
    } catch {
      // Session might already be closed, that's ok
    }

    session.status = "closed";
    session.lastActivity = new Date();

    // Clean up command history after some time
    setTimeout(() => {
      this.commandHistory.delete(sessionId);
    }, 5 * 60 * 1000); // Keep history for 5 minutes after close
  }

  /**
   * Close all sessions
   */
  async closeAllSessions(): Promise<void> {
    const closePromises = Array.from(this.sessions.keys()).map((sessionId) =>
      this.closeSession(sessionId).catch((error) => {
        console.error(`[SessionManager] Failed to close session ${sessionId}:`, error);
      })
    );

    await Promise.all(closePromises);
  }

  /**
   * Removes closed sessions from memory
   */
  purgeClosed(): void {
    for (const [sessionId, session] of this.sessions) {
      if (session.status === "closed") {
        this.sessions.delete(sessionId);
        this.commandHistory.delete(sessionId);
      }
    }
  }

  /**
   * Updates session name
   * @param sessionId - Session ID
   * @param name - New session name
   */
  updateSessionName(sessionId: string, name: string): void {
    const session = this.sessions.get(sessionId);
    if (session) {
      session.name = name;
    }
  }

  /**
   * Gets session statistics
   */
  getStatistics(): {
    total: number;
    active: number;
    idle: number;
    closed: number;
    error: number;
  } {
    const sessions = Array.from(this.sessions.values());
    return {
      total: sessions.length,
      active: sessions.filter((s) => s.status === "active").length,
      idle: sessions.filter((s) => s.status === "idle").length,
      closed: sessions.filter((s) => s.status === "closed").length,
      error: sessions.filter((s) => s.status === "error").length,
    };
  }

  /**
   * Destroys the session manager
   */
  destroy(): void {
    this.stopCleanupTimer();
    this.closeAllSessions().catch(console.error);
  }
}

/**
 * Checks if a command is a query command (doesn't modify state)
 */
function isQueryCommand(command: string): boolean {
  const queryCommands = [
    "snapshot",
    "screenshot",
    "url",
    "title",
    "html",
    "text",
    "attr",
    "visible",
    "enabled",
    "get",
  ];
  return queryCommands.includes(command.toLowerCase());
}

/**
 * Creates a new session ID
 */
export function createSessionId(): string {
  return generateId("session");
}

// Export singleton instance
export const sessionManager = AgentBrowserSessionManager.getInstance();

// Export default for custom instances
export default AgentBrowserSessionManager;
