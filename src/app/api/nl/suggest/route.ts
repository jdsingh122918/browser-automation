import { NextRequest, NextResponse } from 'next/server';
import { z, ZodError } from 'zod';
import { prisma } from '@/lib/db';
import { OpenRouterClient, type PageSnapshot } from '@/lib/nl/openrouter';
import { getSuggestions, getQuickSuggestions, type SuggestionContext } from '@/lib/nl/suggestions';

// ============================================================================
// Request/Response Schemas
// ============================================================================

const pageContextSchema = z.object({
  url: z.string().optional(),
  title: z.string().optional(),
  elements: z.array(z.object({
    ref: z.string(),
    tag: z.string(),
    text: z.string().optional(),
    role: z.string().optional(),
    attributes: z.record(z.string(), z.string()).optional(),
  })).optional(),
}).optional();

const suggestRequestSchema = z.object({
  partialInput: z.string().default(''),
  pageContext: pageContextSchema,
  sessionId: z.string().optional(),
  maxSuggestions: z.number().min(1).max(20).optional().default(10),
});

interface SuggestResponse {
  suggestions: string[];
  error?: string;
}

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Gets the OpenRouter API key from user preferences
 */
async function getApiKey(): Promise<string | null> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const preferences = await (prisma as any).userPreferences.findFirst();
  return preferences?.openRouterApiKey ?? null;
}

/**
 * Creates an OpenRouter client if API key is available
 */
async function createOpenRouterClient(): Promise<OpenRouterClient | null> {
  const apiKey = await getApiKey();
  if (!apiKey) {
    return null;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const preferences = await (prisma as any).userPreferences.findFirst();

  return new OpenRouterClient({
    apiKey,
    model: preferences?.preferredModel ?? 'anthropic/claude-3-haiku',
  });
}

/**
 * Gets recent commands from session history
 */
async function getRecentCommands(sessionId: string | undefined): Promise<string[]> {
  if (!sessionId) {
    // Get recent commands across all sessions
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const commands = await (prisma as any).nLCommand.findMany({
      orderBy: { createdAt: 'desc' },
      take: 10,
      select: { input: true },
    });
    return commands.map((c: { input: string }) => c.input);
  }

  // Get recent commands for specific session
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const commands = await (prisma as any).nLCommand.findMany({
    where: { sessionId },
    orderBy: { createdAt: 'desc' },
    take: 10,
    select: { input: true },
  });

  return commands.map((c: { input: string }) => c.input);
}

/**
 * Converts validated page context to PageSnapshot type
 */
function toPageSnapshot(context: z.infer<typeof pageContextSchema>): PageSnapshot | undefined {
  if (!context) return undefined;

  return {
    url: context.url ?? '',
    title: context.title ?? '',
    elements: context.elements?.map(el => ({
      ref: el.ref,
      tag: el.tag,
      text: el.text,
      role: el.role,
      attributes: el.attributes,
    })),
  };
}

// ============================================================================
// POST Handler
// ============================================================================

export async function POST(request: NextRequest): Promise<NextResponse<SuggestResponse>> {
  try {
    // Parse and validate request body
    const body = await request.json();
    const validationResult = suggestRequestSchema.safeParse(body);

    if (!validationResult.success) {
      return NextResponse.json({
        suggestions: [],
        error: `Invalid input: ${validationResult.error.issues.map((e: z.ZodIssue) => e.message).join(', ')}`,
      }, { status: 400 });
    }

    const { partialInput, pageContext, sessionId, maxSuggestions } = validationResult.data;

    // Check if suggestions are enabled in user preferences
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const preferences = await (prisma as any).userPreferences.findFirst();
    if (preferences && !preferences.suggestionsEnabled) {
      return NextResponse.json({
        suggestions: [],
      });
    }

    // Get recent commands for context
    const recentCommands = await getRecentCommands(sessionId);

    // Build page snapshot for suggestions engine
    const pageSnapshot = toPageSnapshot(pageContext);

    // For very short inputs or empty input, use quick (synchronous) suggestions
    if (partialInput.length < 2) {
      const quickSuggestions = getQuickSuggestions(partialInput, pageSnapshot);
      return NextResponse.json({
        suggestions: quickSuggestions.slice(0, maxSuggestions),
      });
    }

    // Build suggestion context
    const context: SuggestionContext = {
      partialInput,
      pageContext: pageSnapshot,
      recentCommands,
      maxSuggestions,
    };

    // Try to get OpenRouter client for AI-powered suggestions
    const client = await createOpenRouterClient();

    let suggestions: string[];

    if (client) {
      // Use AI-enhanced suggestions
      try {
        suggestions = await getSuggestions(context, client);
      } catch (aiError) {
        console.error('AI suggestions failed, falling back to basic:', aiError);
        // Fall back to quick suggestions
        suggestions = getQuickSuggestions(partialInput, pageSnapshot);
      }
    } else {
      // Use built-in suggestions only (no API key)
      suggestions = await getSuggestions(context);
    }

    return NextResponse.json({
      suggestions: suggestions.slice(0, maxSuggestions),
    });

  } catch (error) {
    console.error('Suggest API error:', error);

    if (error instanceof ZodError) {
      return NextResponse.json({
        suggestions: [],
        error: `Validation error: ${error.issues.map((e: z.ZodIssue) => e.message).join(', ')}`,
      }, { status: 400 });
    }

    return NextResponse.json({
      suggestions: [],
      error: error instanceof Error ? error.message : 'An unexpected error occurred',
    }, { status: 500 });
  }
}
