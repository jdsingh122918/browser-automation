import { NextRequest, NextResponse } from "next/server";
import { sessionManager, type ElementRef } from "@/lib/agent-browser-session";

/**
 * API Response type
 */
interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}

/**
 * Snapshot response data
 */
interface SnapshotData {
  url: string;
  title: string;
  snapshot: string;
  refs: Record<string, ElementRef>;
}

interface RouteParams {
  params: Promise<{ sessionId: string }>;
}

/**
 * GET /api/browser/sessions/[sessionId]/snapshot - Get page accessibility snapshot with element refs
 * Query params:
 *   - interactive: boolean (default: true) - Only return interactive elements
 */
export async function GET(
  request: NextRequest,
  { params }: RouteParams
): Promise<NextResponse<ApiResponse<SnapshotData>>> {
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

    // Parse query params
    const { searchParams } = new URL(request.url);
    const interactiveParam = searchParams.get("interactive");

    // Default to true for interactive mode
    const interactive = interactiveParam !== "false";

    // Get snapshot
    const snapshotResult = await sessionManager.getSnapshot(sessionId, interactive);

    return NextResponse.json({
      success: true,
      data: {
        url: snapshotResult.url,
        title: snapshotResult.title,
        snapshot: snapshotResult.snapshot,
        refs: snapshotResult.refs,
      },
    });
  } catch (error) {
    console.error("[API] Error getting snapshot:", error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Failed to get snapshot",
      },
      { status: 500 }
    );
  }
}
