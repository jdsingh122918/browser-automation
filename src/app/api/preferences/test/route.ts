import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

// POST - Test API connection
// Accepts either an API key in the request body, or uses the saved key
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    let apiKey = body.apiKey;

    // If no API key provided, use the saved one
    if (!apiKey) {
      const preferences = await prisma.userPreferences.findFirst();
      if (!preferences?.openRouterApiKey) {
        return NextResponse.json(
          { success: false, error: 'No API key configured' },
          { status: 400 }
        );
      }
      apiKey = preferences.openRouterApiKey;
    }

    // Test the API key by checking the key info endpoint
    // This endpoint requires a valid API key and returns key metadata
    const response = await fetch('https://openrouter.ai/api/v1/auth/key', {
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
    });

    if (response.ok) {
      const data = await response.json().catch(() => ({}));
      // Verify we got valid key data back
      if (data.data) {
        return NextResponse.json({
          success: true,
          message: 'API key is valid',
        });
      }
    }

    // If response is not ok or data is invalid, the key is invalid
    const errorData = await response.json().catch(() => ({}));
    return NextResponse.json(
      {
        success: false,
        error: errorData.error?.message || 'Invalid API key',
      },
      { status: 401 }
    );
  } catch (error) {
    console.error('Failed to test API connection:', error);
    return NextResponse.json(
      { success: false, error: 'Connection test failed' },
      { status: 500 }
    );
  }
}
