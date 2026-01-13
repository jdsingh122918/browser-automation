import { NextRequest, NextResponse } from 'next/server';
import { z, ZodError } from 'zod';
import { prisma } from '@/lib/db';
import { OpenRouterClient } from '@/lib/nl/openrouter';
import { explainCode, explainCodeBasic, type ExplanationStep } from '@/lib/nl/explainer';

// ============================================================================
// Request/Response Schemas
// ============================================================================

const explainRequestSchema = z.object({
  code: z.string().min(1, 'Code is required'),
});

interface ExplainResponse {
  success: boolean;
  explanation?: string;
  steps?: Array<{
    lineNumber: number;
    code: string;
    description: string;
  }>;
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
 * Converts ExplanationStep from explainer to response format
 */
function formatSteps(steps: ExplanationStep[]): Array<{
  lineNumber: number;
  code: string;
  description: string;
}> {
  return steps.map(step => ({
    lineNumber: step.lineNumber,
    code: step.code,
    description: step.description,
  }));
}

// ============================================================================
// POST Handler
// ============================================================================

export async function POST(request: NextRequest): Promise<NextResponse<ExplainResponse>> {
  try {
    // Parse and validate request body
    const body = await request.json();
    const validationResult = explainRequestSchema.safeParse(body);

    if (!validationResult.success) {
      return NextResponse.json({
        success: false,
        error: `Invalid input: ${validationResult.error.issues.map((e: z.ZodIssue) => e.message).join(', ')}`,
      }, { status: 400 });
    }

    const { code } = validationResult.data;

    // Try to get OpenRouter client for AI-powered explanation
    const client = await createOpenRouterClient();

    let explanation: string;
    let steps: Array<{ lineNumber: number; code: string; description: string }>;

    if (client) {
      // Use AI-powered explanation
      try {
        const result = await explainCode(code, client);

        explanation = result.summary;

        // Include warnings and details in the explanation if present
        if (result.warnings && result.warnings.length > 0) {
          explanation += '\n\nWarnings:\n' + result.warnings.map(w => `- ${w}`).join('\n');
        }

        if (result.details && result.details.length > 0) {
          explanation += '\n\nDetails:\n' + result.details.map(d => `- ${d}`).join('\n');
        }

        steps = formatSteps(result.steps);
      } catch (aiError) {
        console.error('AI explanation failed, falling back to basic:', aiError);

        // Fall back to basic explanation
        const basicResult = explainCodeBasic(code);
        explanation = basicResult.summary;

        if (basicResult.warnings && basicResult.warnings.length > 0) {
          explanation += '\n\nWarnings:\n' + basicResult.warnings.map(w => `- ${w}`).join('\n');
        }

        steps = formatSteps(basicResult.steps);
      }
    } else {
      // Use basic (rule-based) explanation when no API key is configured
      const basicResult = explainCodeBasic(code);
      explanation = basicResult.summary;

      if (basicResult.warnings && basicResult.warnings.length > 0) {
        explanation += '\n\nWarnings:\n' + basicResult.warnings.map(w => `- ${w}`).join('\n');
      }

      steps = formatSteps(basicResult.steps);
    }

    return NextResponse.json({
      success: true,
      explanation,
      steps,
    });

  } catch (error) {
    console.error('Explain API error:', error);

    if (error instanceof ZodError) {
      return NextResponse.json({
        success: false,
        error: `Validation error: ${error.issues.map((e: z.ZodIssue) => e.message).join(', ')}`,
      }, { status: 400 });
    }

    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : 'An unexpected error occurred',
    }, { status: 500 });
  }
}
