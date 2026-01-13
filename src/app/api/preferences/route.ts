import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { z } from 'zod';

const preferencesSchema = z.object({
  openRouterApiKey: z.string().optional().nullable(),
  preferredModel: z.string().optional(),
  codeDetailLevel: z.enum(['minimal', 'documented', 'verbose']).optional(),
  executeImmediately: z.boolean().optional(),
  voiceInputEnabled: z.boolean().optional(),
  suggestionsEnabled: z.boolean().optional(),
});

// GET - Get user preferences (singleton, auto-create if none exist)
export async function GET() {
  try {
    let preferences = await prisma.userPreferences.findFirst();

    if (!preferences) {
      preferences = await prisma.userPreferences.create({
        data: {},
      });
    }

    // Don't expose the full API key, just indicate if it's set
    const response = {
      ...preferences,
      hasApiKey: !!preferences.openRouterApiKey,
      openRouterApiKey: preferences.openRouterApiKey
        ? `${preferences.openRouterApiKey.slice(0, 8)}...`
        : null,
    };

    return NextResponse.json(response);
  } catch (error) {
    console.error('Failed to get preferences:', error);
    return NextResponse.json(
      { error: 'Failed to get preferences' },
      { status: 500 }
    );
  }
}

// PUT - Update user preferences
export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const validatedData = preferencesSchema.parse(body);

    // Get existing preferences or create new
    let preferences = await prisma.userPreferences.findFirst();

    if (!preferences) {
      preferences = await prisma.userPreferences.create({
        data: validatedData,
      });
    } else {
      preferences = await prisma.userPreferences.update({
        where: { id: preferences.id },
        data: validatedData,
      });
    }

    const response = {
      ...preferences,
      hasApiKey: !!preferences.openRouterApiKey,
      openRouterApiKey: preferences.openRouterApiKey
        ? `${preferences.openRouterApiKey.slice(0, 8)}...`
        : null,
    };

    return NextResponse.json(response);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Invalid input', details: error.issues },
        { status: 400 }
      );
    }
    console.error('Failed to update preferences:', error);
    return NextResponse.json(
      { error: 'Failed to update preferences' },
      { status: 500 }
    );
  }
}

// POST - Create preferences (same as PUT for singleton pattern)
export async function POST(request: NextRequest) {
  return PUT(request);
}
