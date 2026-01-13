import { NextRequest, NextResponse } from "next/server";
import { sessionManager } from "@/lib/agent-browser-session";

/**
 * API Response type
 */
interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}

/**
 * Screenshot response data
 */
interface ScreenshotData {
  screenshot: string;
  url: string;
  title: string;
}

interface RouteParams {
  params: Promise<{ sessionId: string }>;
}

/**
 * GET /api/browser/sessions/[sessionId]/screenshot - Get current screenshot as base64
 */
export async function GET(
  _request: NextRequest,
  { params }: RouteParams
): Promise<NextResponse<ApiResponse<ScreenshotData>>> {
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

    // Take screenshot
    const screenshot = await sessionManager.takeScreenshot(sessionId);

    // Get current URL and title
    let url = session.currentUrl || "";
    let title = session.currentTitle || "";

    // Try to get fresh URL and title
    try {
      const [freshUrl, freshTitle] = await Promise.all([
        sessionManager.getCurrentUrl(sessionId).catch(() => url),
        sessionManager.getTitle(sessionId).catch(() => title),
      ]);
      url = freshUrl;
      title = freshTitle;
    } catch {
      // Use cached values if fetching fails
    }

    return NextResponse.json({
      success: true,
      data: {
        screenshot,
        url,
        title,
      },
    });
  } catch (error) {
    console.error("[API] Error taking screenshot:", error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Failed to take screenshot",
      },
      { status: 500 }
    );
  }
}
