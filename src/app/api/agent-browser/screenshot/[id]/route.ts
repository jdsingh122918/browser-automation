import { NextRequest, NextResponse } from 'next/server';
import { browserAutomation } from '@/lib/agent-browser';

interface RouteParams {
  params: Promise<{ id: string }>;
}

/**
 * GET /api/agent-browser/screenshot/[id]
 * Take a screenshot of the current page
 */
export async function GET(
  request: NextRequest,
  context: RouteParams
) {
  try {
    const { id: sessionId } = await context.params;
    const { searchParams } = new URL(request.url);
    const fullPage = searchParams.get('fullPage') === 'true';

    if (!browserAutomation.hasSession(sessionId)) {
      return NextResponse.json(
        {
          success: false,
          error: 'Session not found',
        },
        { status: 404 }
      );
    }

    const screenshot = await browserAutomation.screenshot(sessionId, {
      fullPage,
      type: 'png',
    });

    return NextResponse.json({
      success: true,
      screenshot,
      fullPage,
    });
  } catch (error) {
    console.error('Failed to take screenshot:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to take screenshot',
      },
      { status: 500 }
    );
  }
}
