import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db";
import type { ApiResponse, Execution } from "@/types";

// Zod schema for executing a script
const executeScriptSchema = z.object({
  scriptId: z.string().min(1, "Script ID is required"),
  sessionId: z.string().min(1, "Session ID is required"),
});

// In-memory store for active executions (in production, use Redis or similar)
// This allows the stream endpoint to monitor execution progress
const activeExecutions = new Map<string, {
  status: "pending" | "running" | "completed" | "failed";
  logs: Array<{ timestamp: string; level: string; message: string }>;
  error?: string;
}>();

// Export for use by the stream endpoint
export { activeExecutions };

// POST /api/execute - Start script execution
export async function POST(request: NextRequest): Promise<NextResponse<ApiResponse<Execution>>> {
  try {
    const body = await request.json();

    // Validate input
    const parseResult = executeScriptSchema.safeParse(body);
    if (!parseResult.success) {
      return NextResponse.json(
        {
          success: false,
          error: parseResult.error.issues.map((issue) => issue.message).join(", "),
        },
        { status: 400 }
      );
    }

    const { scriptId, sessionId } = parseResult.data;

    // Verify script exists and belongs to the session
    const script = await prisma.script.findUnique({
      where: { id: scriptId },
      include: {
        session: true,
      },
    });

    if (!script) {
      return NextResponse.json(
        {
          success: false,
          error: "Script not found",
        },
        { status: 404 }
      );
    }

    if (script.sessionId !== sessionId) {
      return NextResponse.json(
        {
          success: false,
          error: "Script does not belong to the specified session",
        },
        { status: 400 }
      );
    }

    // Verify session exists
    const session = await prisma.session.findUnique({
      where: { id: sessionId },
    });

    if (!session) {
      return NextResponse.json(
        {
          success: false,
          error: "Session not found",
        },
        { status: 404 }
      );
    }

    // Create execution record
    const execution = await prisma.execution.create({
      data: {
        status: "pending",
        logs: JSON.stringify([]),
        scriptId,
        sessionId,
      },
    });

    // Initialize in-memory execution state for real-time streaming
    activeExecutions.set(execution.id, {
      status: "pending",
      logs: [],
    });

    // Start execution asynchronously (don't await)
    startExecution(execution.id, script.code, session.browserType, session.headless).catch(
      (error) => {
        console.error("Execution error:", error);
      }
    );

    return NextResponse.json(
      {
        success: true,
        data: execution,
      },
      { status: 202 }
    );
  } catch (error) {
    console.error("Error starting execution:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Failed to start execution",
      },
      { status: 500 }
    );
  }
}

// Async function to run the script execution
async function startExecution(
  executionId: string,
  code: string,
  browserType: string,
  headless: boolean
): Promise<void> {
  const executionState = activeExecutions.get(executionId);
  if (!executionState) return;

  try {
    // Update status to running
    executionState.status = "running";
    executionState.logs.push({
      timestamp: new Date().toISOString(),
      level: "info",
      message: `Starting execution with ${browserType} browser (headless: ${headless})`,
    });

    await prisma.execution.update({
      where: { id: executionId },
      data: {
        status: "running",
        startedAt: new Date(),
      },
    });

    // Dynamic import of playwright to avoid issues if not installed
    const { chromium, firefox, webkit } = await import("playwright");

    const browserLauncher = {
      chromium,
      firefox,
      webkit,
    }[browserType as "chromium" | "firefox" | "webkit"];

    if (!browserLauncher) {
      throw new Error(`Unsupported browser type: ${browserType}`);
    }

    executionState.logs.push({
      timestamp: new Date().toISOString(),
      level: "info",
      message: "Launching browser...",
    });

    const browser = await browserLauncher.launch({ headless });
    const context = await browser.newContext();
    const page = await context.newPage();

    executionState.logs.push({
      timestamp: new Date().toISOString(),
      level: "success",
      message: "Browser launched successfully",
    });

    // Create a custom console logger for the script
    const scriptConsole = {
      log: (message: string) => {
        executionState.logs.push({
          timestamp: new Date().toISOString(),
          level: "info",
          message: String(message),
        });
      },
      warn: (message: string) => {
        executionState.logs.push({
          timestamp: new Date().toISOString(),
          level: "warn",
          message: String(message),
        });
      },
      error: (message: string) => {
        executionState.logs.push({
          timestamp: new Date().toISOString(),
          level: "error",
          message: String(message),
        });
      },
      success: (message: string) => {
        executionState.logs.push({
          timestamp: new Date().toISOString(),
          level: "success",
          message: String(message),
        });
      },
    };

    // Execute the script
    try {
      // Create a function from the code and execute it with page and console
      const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
      const scriptFunction = new AsyncFunction("page", "console", code);
      await scriptFunction(page, scriptConsole);

      executionState.logs.push({
        timestamp: new Date().toISOString(),
        level: "success",
        message: "Script execution completed successfully",
      });
    } catch (scriptError) {
      const errorMessage = scriptError instanceof Error ? scriptError.message : String(scriptError);
      executionState.logs.push({
        timestamp: new Date().toISOString(),
        level: "error",
        message: `Script error: ${errorMessage}`,
      });
      throw scriptError;
    } finally {
      // Clean up browser
      await browser.close();
      executionState.logs.push({
        timestamp: new Date().toISOString(),
        level: "info",
        message: "Browser closed",
      });
    }

    // Mark as completed
    executionState.status = "completed";
    await prisma.execution.update({
      where: { id: executionId },
      data: {
        status: "completed",
        logs: JSON.stringify(executionState.logs),
        completedAt: new Date(),
      },
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    executionState.status = "failed";
    executionState.error = errorMessage;

    executionState.logs.push({
      timestamp: new Date().toISOString(),
      level: "error",
      message: `Execution failed: ${errorMessage}`,
    });

    await prisma.execution.update({
      where: { id: executionId },
      data: {
        status: "failed",
        error: errorMessage,
        logs: JSON.stringify(executionState.logs),
        completedAt: new Date(),
      },
    });
  }
}
