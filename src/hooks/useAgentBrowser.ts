'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
import type {
  AgentCommand,
  CommandResult,
  SnapshotResult,
} from '@/lib/nl/code-to-commands';
import { playwrightToAgentCommands } from '@/lib/nl/code-to-commands';

/**
 * Browser session information
 */
export interface BrowserSession {
  /** Session ID */
  id: string;
  /** Whether browser is headed (visible) */
  headed: boolean;
  /** Current URL */
  url?: string;
  /** Page title */
  title?: string;
  /** Session creation time */
  createdAt: Date;
}

/**
 * Options for the useAgentBrowser hook
 */
export interface UseAgentBrowserOptions {
  /** Pre-existing session ID to use */
  sessionId?: string;
  /** Whether to run in headed mode (visible browser) */
  headed?: boolean;
  /** Callback when a command starts executing */
  onCommandStart?: (command: AgentCommand, index: number) => void;
  /** Callback when a command completes */
  onCommandComplete?: (result: CommandResult, index: number) => void;
  /** Callback when an error occurs */
  onError?: (error: string) => void;
  /** Callback when a screenshot is taken */
  onScreenshot?: (base64: string) => void;
  /** Callback when a snapshot is taken */
  onSnapshot?: (snapshot: SnapshotResult) => void;
  /** Delay between commands in milliseconds */
  commandDelay?: number;
  /** Whether to automatically take snapshots after navigation */
  autoSnapshot?: boolean;
}

/**
 * Return type for the useAgentBrowser hook
 */
export interface UseAgentBrowserReturn {
  // Session state
  /** Current browser session */
  session: BrowserSession | null;
  /** Whether connected to a browser session */
  isConnected: boolean;

  // Execution state
  /** Whether commands are currently executing */
  isExecuting: boolean;
  /** Index of the current command being executed */
  currentCommand: number;
  /** Total number of commands to execute */
  totalCommands: number;
  /** Results of executed commands */
  results: CommandResult[];
  /** Current error message */
  error: string | null;

  // Screenshot
  /** Latest screenshot (base64) */
  screenshot: string | null;
  /** Latest snapshot */
  snapshot: SnapshotResult | null;

  // Actions
  /** Create a new browser session */
  createSession: (headed?: boolean) => Promise<void>;
  /** Execute Playwright code by converting to agent-browser commands */
  executeCode: (playwrightCode: string) => Promise<CommandResult[]>;
  /** Execute agent-browser commands directly */
  executeCommands: (commands: AgentCommand[]) => Promise<CommandResult[]>;
  /** Execute a single command */
  executeCommand: (command: AgentCommand) => Promise<CommandResult>;
  /** Get a snapshot of the current page */
  getSnapshot: () => Promise<SnapshotResult>;
  /** Take a screenshot of the current page */
  takeScreenshot: () => Promise<string>;
  /** Navigate to a URL */
  navigate: (url: string) => Promise<void>;
  /** Close the current session */
  closeSession: () => Promise<void>;

  // Utilities
  /** Stop the current execution */
  stopExecution: () => void;
  /** Clear all results and errors */
  clearResults: () => void;
}

/**
 * Executes an agent-browser command via the API
 */
async function executeAgentCommand(
  sessionId: string,
  command: AgentCommand
): Promise<CommandResult> {
  const startTime = Date.now();

  try {
    const response = await fetch('/api/agent-browser/execute', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionId,
        command: command.command,
        args: command.args,
      }),
    });

    const data = await response.json();

    if (!response.ok || !data.success) {
      return {
        success: false,
        command,
        error: data.error || 'Command execution failed',
        executionTime: Date.now() - startTime,
      };
    }

    return {
      success: true,
      command,
      output: data.output,
      screenshot: data.screenshot,
      snapshot: data.snapshot,
      executionTime: Date.now() - startTime,
    };
  } catch (error) {
    return {
      success: false,
      command,
      error: error instanceof Error ? error.message : 'Unknown error',
      executionTime: Date.now() - startTime,
    };
  }
}

/**
 * Hook for interacting with agent-browser for real browser automation
 *
 * Provides a React-friendly interface for:
 * - Creating and managing browser sessions
 * - Converting Playwright code to agent-browser commands
 * - Executing commands with progress tracking
 * - Taking screenshots and snapshots
 *
 * @param options - Hook configuration options
 * @returns Hook state and control functions
 *
 * @example
 * ```tsx
 * const {
 *   session,
 *   isExecuting,
 *   executeCode,
 *   screenshot,
 * } = useAgentBrowser({
 *   headed: true,
 *   onScreenshot: (img) => console.log('Got screenshot'),
 * });
 *
 * const handleRun = async () => {
 *   await executeCode(`
 *     await page.goto('https://google.com');
 *     await page.fill('input[name="q"]', 'hello');
 *   `);
 * };
 * ```
 */
export function useAgentBrowser(
  options: UseAgentBrowserOptions = {}
): UseAgentBrowserReturn {
  const {
    sessionId: initialSessionId,
    headed = false,
    onCommandStart,
    onCommandComplete,
    onError,
    onScreenshot,
    onSnapshot,
    commandDelay = 500,
    autoSnapshot = true,
  } = options;

  // Session state
  const [session, setSession] = useState<BrowserSession | null>(null);
  const [isConnected, setIsConnected] = useState(false);

  // Execution state
  const [isExecuting, setIsExecuting] = useState(false);
  const [currentCommand, setCurrentCommand] = useState(0);
  const [totalCommands, setTotalCommands] = useState(0);
  const [results, setResults] = useState<CommandResult[]>([]);
  const [error, setError] = useState<string | null>(null);

  // Screenshot/snapshot state
  const [screenshot, setScreenshot] = useState<string | null>(null);
  const [snapshot, setSnapshot] = useState<SnapshotResult | null>(null);

  // Refs for execution control
  const stopRequestedRef = useRef(false);
  const sessionIdRef = useRef<string | null>(initialSessionId || null);

  // Update session ID ref when session changes
  useEffect(() => {
    sessionIdRef.current = session?.id || null;
  }, [session]);

  /**
   * Create a new browser session
   */
  const createSession = useCallback(async (headedMode?: boolean) => {
    setError(null);

    try {
      const response = await fetch('/api/agent-browser/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          headed: headedMode ?? headed,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Failed to create session');
      }

      const newSession: BrowserSession = {
        id: data.sessionId,
        headed: headedMode ?? headed,
        createdAt: new Date(),
      };

      setSession(newSession);
      setIsConnected(true);
      sessionIdRef.current = data.sessionId;
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Failed to create session';
      setError(errorMsg);
      onError?.(errorMsg);
      throw err;
    }
  }, [headed, onError]);

  /**
   * Close the current session
   */
  const closeSession = useCallback(async () => {
    if (!sessionIdRef.current) return;

    try {
      await fetch(`/api/agent-browser/session/${sessionIdRef.current}`, {
        method: 'DELETE',
      });
    } catch (err) {
      console.error('Failed to close session:', err);
    } finally {
      setSession(null);
      setIsConnected(false);
      sessionIdRef.current = null;
      setScreenshot(null);
      setSnapshot(null);
    }
  }, []);

  /**
   * Stop execution
   */
  const stopExecution = useCallback(() => {
    stopRequestedRef.current = true;
  }, []);

  /**
   * Clear results and errors
   */
  const clearResults = useCallback(() => {
    setResults([]);
    setError(null);
    setCurrentCommand(0);
    setTotalCommands(0);
  }, []);

  /**
   * Execute a single command
   */
  const executeCommand = useCallback(async (command: AgentCommand): Promise<CommandResult> => {
    if (!sessionIdRef.current) {
      // Auto-create session if needed
      await createSession();
    }

    if (!sessionIdRef.current) {
      return {
        success: false,
        command,
        error: 'No session available',
      };
    }

    const result = await executeAgentCommand(sessionIdRef.current, command);

    if (result.screenshot) {
      setScreenshot(result.screenshot);
      onScreenshot?.(result.screenshot);
    }

    if (result.snapshot) {
      setSnapshot(result.snapshot);
      onSnapshot?.(result.snapshot);
    }

    return result;
  }, [createSession, onScreenshot, onSnapshot]);

  /**
   * Execute an array of commands
   */
  const executeCommands = useCallback(async (
    commands: AgentCommand[]
  ): Promise<CommandResult[]> => {
    if (commands.length === 0) {
      return [];
    }

    // Ensure we have a session
    if (!sessionIdRef.current) {
      await createSession();
    }

    if (!sessionIdRef.current) {
      const err = 'Failed to create browser session';
      setError(err);
      onError?.(err);
      return [];
    }

    setIsExecuting(true);
    setTotalCommands(commands.length);
    setCurrentCommand(0);
    setResults([]);
    setError(null);
    stopRequestedRef.current = false;

    const executionResults: CommandResult[] = [];

    for (let i = 0; i < commands.length; i++) {
      if (stopRequestedRef.current) {
        break;
      }

      const command = commands[i];
      setCurrentCommand(i + 1);
      onCommandStart?.(command, i);

      const result = await executeAgentCommand(sessionIdRef.current, command);
      executionResults.push(result);
      setResults([...executionResults]);

      onCommandComplete?.(result, i);

      if (result.screenshot) {
        setScreenshot(result.screenshot);
        onScreenshot?.(result.screenshot);
      }

      if (result.snapshot) {
        setSnapshot(result.snapshot);
        onSnapshot?.(result.snapshot);
      }

      if (!result.success) {
        setError(result.error || 'Command failed');
        onError?.(result.error || 'Command failed');
        break;
      }

      // Add delay between commands
      if (i < commands.length - 1 && commandDelay > 0) {
        await new Promise((resolve) => setTimeout(resolve, commandDelay));
      }
    }

    // Take final snapshot if auto-snapshot is enabled
    if (autoSnapshot && sessionIdRef.current && !stopRequestedRef.current) {
      try {
        const snapshotResult = await getSnapshot();
        setSnapshot(snapshotResult);
        onSnapshot?.(snapshotResult);
      } catch {
        // Ignore snapshot errors
      }
    }

    setIsExecuting(false);
    return executionResults;
  }, [
    createSession,
    onCommandStart,
    onCommandComplete,
    onError,
    onScreenshot,
    onSnapshot,
    commandDelay,
    autoSnapshot,
  ]);

  /**
   * Execute Playwright code by converting to commands
   */
  const executeCode = useCallback(async (
    playwrightCode: string
  ): Promise<CommandResult[]> => {
    const commands = playwrightToAgentCommands(playwrightCode);

    if (commands.length === 0) {
      const err = 'No executable commands found in the code';
      setError(err);
      onError?.(err);
      return [];
    }

    return executeCommands(commands);
  }, [executeCommands, onError]);

  /**
   * Get a snapshot of the current page
   */
  const getSnapshot = useCallback(async (): Promise<SnapshotResult> => {
    if (!sessionIdRef.current) {
      throw new Error('No session available');
    }

    const response = await fetch(`/api/agent-browser/snapshot/${sessionIdRef.current}`);
    const data = await response.json();

    if (!response.ok || !data.success) {
      throw new Error(data.error || 'Failed to get snapshot');
    }

    const snapshotResult: SnapshotResult = {
      url: data.url,
      title: data.title,
      elements: data.elements || [],
    };

    setSnapshot(snapshotResult);
    onSnapshot?.(snapshotResult);

    return snapshotResult;
  }, [onSnapshot]);

  /**
   * Take a screenshot
   */
  const takeScreenshot = useCallback(async (): Promise<string> => {
    if (!sessionIdRef.current) {
      throw new Error('No session available');
    }

    const response = await fetch(`/api/agent-browser/screenshot/${sessionIdRef.current}`);
    const data = await response.json();

    if (!response.ok || !data.success) {
      throw new Error(data.error || 'Failed to take screenshot');
    }

    setScreenshot(data.screenshot);
    onScreenshot?.(data.screenshot);

    return data.screenshot;
  }, [onScreenshot]);

  /**
   * Navigate to a URL
   */
  const navigate = useCallback(async (url: string): Promise<void> => {
    const command: AgentCommand = {
      command: 'open',
      args: [url],
      description: `Navigate to ${url}`,
    };

    const result = await executeCommand(command);

    if (!result.success) {
      throw new Error(result.error || 'Navigation failed');
    }

    // Update session with new URL
    if (session) {
      setSession({
        ...session,
        url,
      });
    }
  }, [executeCommand, session]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (sessionIdRef.current) {
        // Fire and forget cleanup
        fetch(`/api/agent-browser/session/${sessionIdRef.current}`, {
          method: 'DELETE',
        }).catch(() => {});
      }
    };
  }, []);

  return {
    // Session state
    session,
    isConnected,

    // Execution state
    isExecuting,
    currentCommand,
    totalCommands,
    results,
    error,

    // Screenshot/snapshot
    screenshot,
    snapshot,

    // Actions
    createSession,
    executeCode,
    executeCommands,
    executeCommand,
    getSnapshot,
    takeScreenshot,
    navigate,
    closeSession,

    // Utilities
    stopExecution,
    clearResults,
  };
}

export default useAgentBrowser;
