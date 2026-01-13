import { NextRequest, NextResponse } from 'next/server';
import { browserAutomation } from '@/lib/agent-browser';

/**
 * POST /api/agent-browser/session
 * Create a new browser session
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { headed = false, browserType = 'chromium' } = body;

    const sessionId = await browserAutomation.createSession({
      browserType,
      headless: !headed,
    });

    return NextResponse.json({
      success: true,
      sessionId,
      headed,
      browserType,
    });
  } catch (error) {
    console.error('Failed to create session:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to create session',
      },
      { status: 500 }
    );
  }
}

/**
 * GET /api/agent-browser/session
 * List all active sessions
 */
export async function GET() {
  try {
    const sessionIds = browserAutomation.getSessionIds();
    const sessions = sessionIds.map((id) => {
      const info = browserAutomation.getSessionInfo(id);
      return {
        id,
        ...info,
      };
    });

    return NextResponse.json({
      success: true,
      sessions,
      count: sessions.length,
    });
  } catch (error) {
    console.error('Failed to list sessions:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to list sessions',
      },
      { status: 500 }
    );
  }
}
