import { NextRequest, NextResponse } from 'next/server';
import { browserAutomation } from '@/lib/agent-browser';

interface RouteParams {
  params: Promise<{ id: string }>;
}

/**
 * GET /api/agent-browser/snapshot/[id]
 * Get a snapshot of the current page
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

    const snapshot = await browserAutomation.snapshot(sessionId);

    // Format elements with refs for agent-browser style
    const formattedElements = snapshot.elements.map((el, index) => ({
      ref: `@e${index + 1}`,
      tag: el.tag,
      text: el.text,
      role: el.attributes?.role,
      attributes: el.attributes,
    }));

    return NextResponse.json({
      success: true,
      url: snapshot.url,
      title: snapshot.title,
      elements: formattedElements,
      elementCount: formattedElements.length,
    });
  } catch (error) {
    console.error('Failed to get snapshot:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to get snapshot',
      },
      { status: 500 }
    );
  }
}
