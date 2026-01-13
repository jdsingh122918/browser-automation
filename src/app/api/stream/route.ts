import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { activeExecutions } from "@/app/api/execute/route";

// GET /api/stream - Server-Sent Events stream for execution logs
export async function GET(request: NextRequest): Promise<Response> {
  const { searchParams } = new URL(request.url);
  const executionId = searchParams.get("executionId");

  if (!executionId) {
    return new Response(
      JSON.stringify({ success: false, error: "Execution ID is required" }),
      {
        status: 400,
        headers: { "Content-Type": "application/json" },
      }
    );
  }

  // Verify execution exists
  const execution = await prisma.execution.findUnique({
    where: { id: executionId },
  });

  if (!execution) {
    return new Response(
      JSON.stringify({ success: false, error: "Execution not found" }),
      {
        status: 404,
        headers: { "Content-Type": "application/json" },
      }
    );
  }

  // If execution is already completed or failed, return the stored logs
  if (execution.status === "completed" || execution.status === "failed") {
    const logs = JSON.parse(execution.logs || "[]");
    const encoder = new TextEncoder();

    const stream = new ReadableStream({
      start(controller) {
        // Send all historical logs
        for (const log of logs) {
          const event: SSEEvent = {
            type: "log",
            level: log.level,
            message: log.message,
            timestamp: log.timestamp,
          };
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
        }

        // Send completion event
        const completeEvent: SSEEvent = {
          type: "complete",
          status: execution.status === "completed" ? "success" : "failed",
          error: execution.error || undefined,
        };
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(completeEvent)}\n\n`));
        controller.close();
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

  // For active executions, stream logs in real-time
  const encoder = new TextEncoder();
  let lastLogIndex = 0;
  let isStreamClosed = false;

  const stream = new ReadableStream({
    async start(controller) {
      const sendLogs = () => {
        if (isStreamClosed) return;

        const executionState = activeExecutions.get(executionId);
        if (!executionState) {
          // Execution not found in active executions, check database
          return false;
        }

        // Send any new logs
        const newLogs = executionState.logs.slice(lastLogIndex);
        for (const log of newLogs) {
          const event: SSEEvent = {
            type: "log",
            level: log.level as "info" | "warn" | "error" | "success",
            message: log.message,
            timestamp: log.timestamp,
          };
          try {
            controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
          } catch {
            isStreamClosed = true;
            return false;
          }
        }
        lastLogIndex = executionState.logs.length;

        // Check if execution is complete
        if (executionState.status === "completed" || executionState.status === "failed") {
          const completeEvent: SSEEvent = {
            type: "complete",
            status: executionState.status === "completed" ? "success" : "failed",
            error: executionState.error,
          };
          try {
            controller.enqueue(encoder.encode(`data: ${JSON.stringify(completeEvent)}\n\n`));
          } catch {
            isStreamClosed = true;
          }
          return false; // Stop polling
        }

        return true; // Continue polling
      };

      // Poll for new logs every 100ms
      const poll = async () => {
        while (!isStreamClosed) {
          const shouldContinue = sendLogs();
          if (!shouldContinue) {
            break;
          }
          await new Promise((resolve) => setTimeout(resolve, 100));
        }

        if (!isStreamClosed) {
          try {
            controller.close();
          } catch {
            // Stream already closed
          }
        }
      };

      poll().catch((error) => {
        console.error("Stream error:", error);
        if (!isStreamClosed) {
          try {
            controller.close();
          } catch {
            // Stream already closed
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

// SSE Event types
interface SSELogEvent {
  type: "log";
  level: "info" | "warn" | "error" | "success";
  message: string;
  timestamp: string;
}

interface SSECompleteEvent {
  type: "complete";
  status: "success" | "failed";
  error?: string;
}

type SSEEvent = SSELogEvent | SSECompleteEvent;
