import { NextRequest, NextResponse } from "next/server";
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

interface RouteParams {
  params: Promise<{ sessionId: string }>;
}

/**
 * GET /api/browser/sessions/[sessionId] - Get session details and current state
 */
export async function GET(
  _request: NextRequest,
  { params }: RouteParams
): Promise<NextResponse<ApiResponse<SerializableSession>>> {
  try {
    const { sessionId } = await params;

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

    // Try to update URL and title if session is active
    if (session.status === "active" || session.status === "idle") {
      try {
        await Promise.all([
          sessionManager.getCurrentUrl(sessionId).catch(() => {}),
          sessionManager.getTitle(sessionId).catch(() => {}),
        ]);
      } catch {
        // Ignore errors - we'll return the cached values
      }
    }

    return NextResponse.json({
      success: true,
      data: serializeSession(session),
    });
  } catch (error) {
    console.error("[API] Error getting session:", error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Failed to get session",
      },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/browser/sessions/[sessionId] - Close the session
 */
export async function DELETE(
  _request: NextRequest,
  { params }: RouteParams
): Promise<NextResponse<ApiResponse<{ id: string; closed: boolean }>>> {
  try {
    const { sessionId } = await params;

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

    await sessionManager.closeSession(sessionId);

    return NextResponse.json({
      success: true,
      data: { id: sessionId, closed: true },
    });
  } catch (error) {
    console.error("[API] Error closing session:", error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Failed to close session",
      },
      { status: 500 }
    );
  }
}
