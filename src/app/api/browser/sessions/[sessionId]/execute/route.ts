import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { sessionManager, type CommandResult } from "@/lib/agent-browser-session";

/**
 * API Response type
 */
interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}

/**
 * Serializable command result (dates converted to ISO strings)
 */
interface SerializableCommandResult {
  success: boolean;
  command: string;
  args: string[];
  duration: number;
  data?: unknown;
  error?: string;
  screenshot?: string;
  timestamp: string;
}

/**
 * Converts a CommandResult to a serializable format
 */
function serializeCommandResult(result: CommandResult): SerializableCommandResult {
  return {
    success: result.success,
    command: result.command,
    args: result.args,
    duration: result.duration,
    data: result.data,
    error: result.error,
    screenshot: result.screenshot,
    timestamp: result.timestamp.toISOString(),
  };
}

// Zod schema for command arguments
const commandArgsSchema = z.array(z.string());

// Zod schema for single command
const singleCommandSchema = z.object({
  command: z.string().min(1, "Command is required"),
  args: commandArgsSchema.optional().default([]),
});

// Zod schema for multiple commands
const multipleCommandsSchema = z.object({
  commands: z.array(
    z.object({
      command: z.string().min(1, "Command is required"),
      args: commandArgsSchema.optional().default([]),
    })
  ).min(1, "At least one command is required"),
});

// Combined schema that accepts either single or multiple commands
const executeSchema = z.union([
  singleCommandSchema,
  multipleCommandsSchema,
]);

interface RouteParams {
  params: Promise<{ sessionId: string }>;
}

/**
 * POST /api/browser/sessions/[sessionId]/execute - Execute command(s) in the session
 */
export async function POST(
  request: NextRequest,
  { params }: RouteParams
): Promise<NextResponse<ApiResponse<{ results: SerializableCommandResult[] }>>> {
  try {
    const { sessionId } = await params;

    // Check if session exists
    const session = sessionManager.getSession(sessionId);
    if (!session) {
      return NextResponse.json(
        {
          success: false,
          error: "Session not found",
        },
        { status: 404 }
      );
    }

    // Check if session is active
    if (session.status === "closed") {
      return NextResponse.json(
        {
          success: false,
          error: "Session is closed",
        },
        { status: 400 }
      );
    }

    if (session.status === "error") {
      return NextResponse.json(
        {
          success: false,
          error: `Session is in error state: ${session.errorMessage || "Unknown error"}`,
        },
        { status: 400 }
      );
    }

    // Parse request body
    const body = await request.json();

    // Validate input
    const parseResult = executeSchema.safeParse(body);
    if (!parseResult.success) {
      return NextResponse.json(
        {
          success: false,
          error: parseResult.error.issues.map((issue) => issue.message).join(", "),
        },
        { status: 400 }
      );
    }

    const data = parseResult.data;
    let results: CommandResult[];

    // Check if it's multiple commands or single command
    if ("commands" in data) {
      // Multiple commands
      results = await sessionManager.executeCommands(sessionId, data.commands);
    } else {
      // Single command
      const result = await sessionManager.executeCommand(
        sessionId,
        data.command,
        data.args
      );
      results = [result];
    }

    // Determine overall success (all commands succeeded)
    const allSucceeded = results.every((r) => r.success);

    return NextResponse.json({
      success: allSucceeded,
      data: {
        results: results.map(serializeCommandResult),
      },
      error: allSucceeded ? undefined : "One or more commands failed",
    });
  } catch (error) {
    console.error("[API] Error executing command:", error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Failed to execute command",
      },
      { status: 500 }
    );
  }
}
