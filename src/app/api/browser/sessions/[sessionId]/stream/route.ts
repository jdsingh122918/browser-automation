import { NextRequest } from "next/server";
import { z } from "zod";
import { sessionManager, type CommandResult } from "@/lib/agent-browser-session";

/**
 * SSE Event types
 */
interface SSECommandStartEvent {
  type: "command_start";
  command: string;
  args: string[];
  index: number;
  total: number;
  timestamp: string;
}

interface SSECommandCompleteEvent {
  type: "command_complete";
  command: string;
  args: string[];
  success: boolean;
  duration: number;
  data?: unknown;
  error?: string;
  screenshot?: string;
  index: number;
  total: number;
  timestamp: string;
}

interface SSEErrorEvent {
  type: "error";
  error: string;
  timestamp: string;
}

interface SSEScreenshotEvent {
  type: "screenshot";
  data: string;
  url: string;
  title: string;
  timestamp: string;
}

interface SSECompleteEvent {
  type: "complete";
  success: boolean;
  totalCommands: number;
  successCount: number;
  failCount: number;
  timestamp: string;
}

type SSEEvent =
  | SSECommandStartEvent
  | SSECommandCompleteEvent
  | SSEErrorEvent
  | SSEScreenshotEvent
  | SSECompleteEvent;

// Zod schema for command
const commandSchema = z.object({
  command: z.string().min(1),
  args: z.array(z.string()).optional().default([]),
});

// Zod schema for stream request body
const streamRequestSchema = z.object({
  commands: z.array(commandSchema).min(1, "At least one command is required"),
  captureScreenshots: z.boolean().optional().default(false),
});

interface RouteParams {
  params: Promise<{ sessionId: string }>;
}

/**
 * Helper to create an SSE message
 */
function createSSEMessage(event: SSEEvent): string {
  return `data: ${JSON.stringify(event)}\n\n`;
}

/**
 * POST /api/browser/sessions/[sessionId]/stream - SSE stream for live execution updates
 * Request body:
 *   - commands: Array<{ command: string; args: string[] }> - Commands to execute
 *   - captureScreenshots: boolean (optional) - Capture screenshot after each command
 *
 * Streams events:
 *   - command_start: When a command begins execution
 *   - command_complete: When a command finishes (success or failure)
 *   - error: When an error occurs
 *   - screenshot: When a screenshot is captured (if enabled)
 *   - complete: When all commands have been executed
 */
export async function POST(
  request: NextRequest,
  { params }: RouteParams
): Promise<Response> {
  const { sessionId } = await params;

  // Check if session exists
  const session = sessionManager.getSession(sessionId);
  if (!session) {
    return new Response(
      JSON.stringify({ success: false, error: "Session not found" }),
      {
        status: 404,
        headers: { "Content-Type": "application/json" },
      }
    );
  }

  // Check if session is active
  if (session.status === "closed") {
    return new Response(
      JSON.stringify({ success: false, error: "Session is closed" }),
      {
        status: 400,
        headers: { "Content-Type": "application/json" },
      }
    );
  }

  if (session.status === "error") {
    return new Response(
      JSON.stringify({
        success: false,
        error: `Session is in error state: ${session.errorMessage || "Unknown error"}`,
      }),
      {
        status: 400,
        headers: { "Content-Type": "application/json" },
      }
    );
  }

  // Parse and validate request body
  let body;
  try {
    body = await request.json();
  } catch {
    return new Response(
      JSON.stringify({ success: false, error: "Invalid JSON body" }),
      {
        status: 400,
        headers: { "Content-Type": "application/json" },
      }
    );
  }

  const parseResult = streamRequestSchema.safeParse(body);
  if (!parseResult.success) {
    return new Response(
      JSON.stringify({
        success: false,
        error: parseResult.error.issues.map((i) => i.message).join(", "),
      }),
      {
        status: 400,
        headers: { "Content-Type": "application/json" },
      }
    );
  }

  const { commands, captureScreenshots } = parseResult.data;

  // Create SSE stream
  const encoder = new TextEncoder();
  let isStreamClosed = false;

  const stream = new ReadableStream({
    async start(controller) {
      const sendEvent = (event: SSEEvent): boolean => {
        if (isStreamClosed) return false;
        try {
          controller.enqueue(encoder.encode(createSSEMessage(event)));
          return true;
        } catch {
          isStreamClosed = true;
          return false;
        }
      };

      let successCount = 0;
      let failCount = 0;

      try {
        for (let i = 0; i < commands.length; i++) {
          const { command, args } = commands[i];

          // Send command start event
          if (
            !sendEvent({
              type: "command_start",
              command,
              args,
              index: i,
              total: commands.length,
              timestamp: new Date().toISOString(),
            })
          ) {
            break;
          }

          // Execute the command
          let result: CommandResult;
          try {
            result = await sessionManager.executeCommand(sessionId, command, args);
          } catch (error) {
            result = {
              success: false,
              command,
              args,
              duration: 0,
              error: error instanceof Error ? error.message : String(error),
              timestamp: new Date(),
            };
          }

          // Track success/failure
          if (result.success) {
            successCount++;
          } else {
            failCount++;
          }

          // Send command complete event
          if (
            !sendEvent({
              type: "command_complete",
              command: result.command,
              args: result.args,
              success: result.success,
              duration: result.duration,
              data: result.data,
              error: result.error,
              screenshot: result.screenshot,
              index: i,
              total: commands.length,
              timestamp: result.timestamp.toISOString(),
            })
          ) {
            break;
          }

          // Capture screenshot if enabled
          if (captureScreenshots && result.success) {
            try {
              const screenshot = await sessionManager.takeScreenshot(sessionId);
              const url = session.currentUrl || "";
              const title = session.currentTitle || "";

              sendEvent({
                type: "screenshot",
                data: screenshot,
                url,
                title,
                timestamp: new Date().toISOString(),
              });
            } catch (screenshotError) {
              sendEvent({
                type: "error",
                error: `Screenshot failed: ${
                  screenshotError instanceof Error
                    ? screenshotError.message
                    : String(screenshotError)
                }`,
                timestamp: new Date().toISOString(),
              });
            }
          }

          // Stop on failure for non-query commands
          if (!result.success && !isQueryCommand(command)) {
            sendEvent({
              type: "error",
              error: result.error || "Command failed",
              timestamp: new Date().toISOString(),
            });
            break;
          }
        }
      } catch (error) {
        sendEvent({
          type: "error",
          error: error instanceof Error ? error.message : String(error),
          timestamp: new Date().toISOString(),
        });
      }

      // Send completion event
      sendEvent({
        type: "complete",
        success: failCount === 0,
        totalCommands: commands.length,
        successCount,
        failCount,
        timestamp: new Date().toISOString(),
      });

      // Close the stream
      if (!isStreamClosed) {
        try {
          controller.close();
        } catch {
          // Stream already closed
        }
      }
    },
    cancel() {
      isStreamClosed = true;
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}

/**
 * GET /api/browser/sessions/[sessionId]/stream - SSE stream for session state updates
 * Streams periodic updates about session state (URL, title, status)
 */
export async function GET(
  request: NextRequest,
  { params }: RouteParams
): Promise<Response> {
  const { sessionId } = await params;

  // Check if session exists
  const session = sessionManager.getSession(sessionId);
  if (!session) {
    return new Response(
      JSON.stringify({ success: false, error: "Session not found" }),
      {
        status: 404,
        headers: { "Content-Type": "application/json" },
      }
    );
  }

  // Parse query params
  const { searchParams } = new URL(request.url);
  const interval = parseInt(searchParams.get("interval") || "1000", 10);
  const pollInterval = Math.max(500, Math.min(interval, 10000)); // Clamp between 500ms and 10s

  const encoder = new TextEncoder();
  let isStreamClosed = false;

  const stream = new ReadableStream({
    async start(controller) {
      const sendUpdate = async () => {
        if (isStreamClosed) return false;

        const currentSession = sessionManager.getSession(sessionId);
        if (!currentSession) {
          try {
            controller.enqueue(
              encoder.encode(
                createSSEMessage({
                  type: "error",
                  error: "Session no longer exists",
                  timestamp: new Date().toISOString(),
                })
              )
            );
          } catch {
            isStreamClosed = true;
          }
          return false;
        }

        // Get fresh URL and title for active sessions
        if (
          currentSession.status === "active" ||
          currentSession.status === "idle"
        ) {
          try {
            await Promise.all([
              sessionManager.getCurrentUrl(sessionId).catch(() => {}),
              sessionManager.getTitle(sessionId).catch(() => {}),
            ]);
          } catch {
            // Ignore errors
          }
        }

        // Send session state update
        try {
          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({
                type: "session_update",
                session: {
                  id: currentSession.id,
                  name: currentSession.name,
                  status: currentSession.status,
                  currentUrl: currentSession.currentUrl,
                  currentTitle: currentSession.currentTitle,
                  lastActivity: currentSession.lastActivity.toISOString(),
                  headed: currentSession.headed,
                  errorMessage: currentSession.errorMessage,
                },
                timestamp: new Date().toISOString(),
              })}\n\n`
            )
          );
        } catch {
          isStreamClosed = true;
          return false;
        }

        // Stop streaming if session is closed
        if (
          currentSession.status === "closed" ||
          currentSession.status === "error"
        ) {
          return false;
        }

        return true;
      };

      // Initial update
      const shouldContinue = await sendUpdate();
      if (!shouldContinue) {
        if (!isStreamClosed) {
          try {
            controller.close();
          } catch {
            // Already closed
          }
        }
        return;
      }

      // Poll for updates
      const poll = async () => {
        while (!isStreamClosed) {
          await new Promise((resolve) => setTimeout(resolve, pollInterval));

          if (isStreamClosed) break;

          const shouldContinue = await sendUpdate();
          if (!shouldContinue) break;
        }

        if (!isStreamClosed) {
          try {
            controller.close();
          } catch {
            // Already closed
          }
        }
      };

      poll().catch((error) => {
        console.error("[SSE] Stream error:", error);
        if (!isStreamClosed) {
          try {
            controller.close();
          } catch {
            // Already closed
          }
        }
      });
    },
    cancel() {
      isStreamClosed = true;
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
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
    "is",
  ];
  return queryCommands.includes(command.toLowerCase());
}
