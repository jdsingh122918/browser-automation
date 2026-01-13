import { NextRequest, NextResponse } from 'next/server';
import { browserAutomation } from '@/lib/agent-browser';

interface RouteParams {
  params: Promise<{ id: string }>;
}

/**
 * GET /api/agent-browser/session/[id]
 * Get session info
 */
export async function GET(
  request: NextRequest,
  context: RouteParams
) {
  try {
    const { id: sessionId } = await context.params;

    if (!browserAutomation.hasSession(sessionId)) {
      return NextResponse.json(
        {
          success: false,
          error: 'Session not found',
        },
        { status: 404 }
      );
    }

    const info = browserAutomation.getSessionInfo(sessionId);
    const url = await browserAutomation.getCurrentUrl(sessionId);
    const title = await browserAutomation.getTitle(sessionId);

    return NextResponse.json({
      success: true,
      session: {
        ...info,
        url,
        title,
      },
    });
  } catch (error) {
    console.error('Failed to get session:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to get session',
      },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/agent-browser/session/[id]
 * Close a session
 */
export async function DELETE(
  request: NextRequest,
  context: RouteParams
) {
  try {
    const { id: sessionId } = await context.params;

    if (!browserAutomation.hasSession(sessionId)) {
      return NextResponse.json(
        {
          success: false,
          error: 'Session not found',
        },
        { status: 404 }
      );
    }

    await browserAutomation.closeSession(sessionId);

    return NextResponse.json({
      success: true,
      message: 'Session closed',
    });
  } catch (error) {
    console.error('Failed to close session:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to close session',
      },
      { status: 500 }
    );
  }
}
