import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { sessionManager, type BrowserSession } from "@/lib/agent-browser-session";

/**
 * API Response type
 */
interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}

/**
 * Serializable session type (dates converted to ISO strings)
 */
interface SerializableSession {
  id: string;
  name: string;
  status: string;
  currentUrl?: string;
  currentTitle?: string;
  lastActivity: string;
  createdAt: string;
  headed: boolean;
  errorMessage?: string;
}

/**
 * Converts a BrowserSession to a serializable format
 */
function serializeSession(session: BrowserSession): SerializableSession {
  return {
    id: session.id,
    name: session.name,
    status: session.status,
    currentUrl: session.currentUrl,
    currentTitle: session.currentTitle,
    lastActivity: session.lastActivity.toISOString(),
    createdAt: session.createdAt.toISOString(),
    headed: session.headed,
    errorMessage: session.errorMessage,
  };
}

// Zod schema for creating a session
const createSessionSchema = z.object({
  sessionId: z.string().min(1).max(100).optional(),
  headed: z.boolean().optional().default(false),
  name: z.string().min(1).max(100).optional(),
  initialUrl: z.string().url().optional(),
});

/**
 * GET /api/browser/sessions - List all active browser sessions
 */
export async function GET(): Promise<NextResponse<ApiResponse<SerializableSession[]>>> {
  try {
    const sessions = sessionManager.listActiveSessions();

    return NextResponse.json({
      success: true,
      data: sessions.map(serializeSession),
    });
  } catch (error) {
    console.error("[API] Error listing sessions:", error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Failed to list sessions",
      },
      { status: 500 }
    );
  }
}

/**
 * POST /api/browser/sessions - Create a new browser session
 */
export async function POST(
  request: NextRequest
): Promise<NextResponse<ApiResponse<SerializableSession>>> {
  try {
    const body = await request.json();

    // Validate input
    const parseResult = createSessionSchema.safeParse(body);
    if (!parseResult.success) {
      return NextResponse.json(
        {
          success: false,
          error: parseResult.error.issues.map((issue) => issue.message).join(", "),
        },
        { status: 400 }
      );
    }

    const { sessionId, headed, name, initialUrl } = parseResult.data;

    // Create the session
    const session = await sessionManager.createSession({
      sessionId,
      headed,
      name,
      initialUrl,
    });

    return NextResponse.json(
      {
        success: true,
        data: serializeSession(session),
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[API] Error creating session:", error);

    // Check for max sessions error
    if (error instanceof Error && error.message.includes("Maximum number of sessions")) {
      return NextResponse.json(
        {
          success: false,
          error: error.message,
        },
        { status: 429 }
      );
    }

    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Failed to create session",
      },
      { status: 500 }
    );
  }
}
