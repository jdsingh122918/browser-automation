import { NextRequest, NextResponse } from 'next/server';
import { z, ZodError } from 'zod';
import { prisma } from '@/lib/db';
import {
  parseCommand,
  parseMultipleCommands,
  shouldUseLLM,
  containsMultipleCommands,
  describeCommand,
  type ParsedCommand,
} from '@/lib/nl/parser';
import { generateCode, generateCodeFromMultiple } from '@/lib/nl/code-generator';
import { OpenRouterClient, type PageSnapshot } from '@/lib/nl/openrouter';

// ============================================================================
// Request/Response Schemas
// ============================================================================

const pageSnapshotSchema = z.object({
  url: z.string(),
  title: z.string(),
  elements: z.array(z.object({
    ref: z.string(),
    tag: z.string(),
    text: z.string().optional(),
    role: z.string().optional(),
    attributes: z.record(z.string(), z.string()).optional(),
  })).optional(),
});

const generateRequestSchema = z.object({
  input: z.string().min(1, 'Input is required'),
  sessionId: z.string().optional(),
  pageSnapshot: pageSnapshotSchema.optional(),
  detailLevel: z.enum(['minimal', 'documented', 'verbose']).optional().default('documented'),
  saveToHistory: z.boolean().optional().default(true),
});

type GenerateRequest = z.infer<typeof generateRequestSchema>;

interface ParsedStep {
  stepNumber: number;
  input: string;
  parsed: boolean;
  action?: string;
  description: string;
  confidence: number;
}

interface GenerateResponse {
  success: boolean;
  code?: string;
  explanation?: string;
  usedLLM: boolean;
  commandId?: string;
  confidence: number;
  error?: string;
  /** Details about each parsed step for multi-step commands */
  steps?: ParsedStep[];
  /** Number of steps that were successfully parsed */
  parsedStepCount?: number;
  /** Total number of steps detected */
  totalStepCount?: number;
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
 * Saves command to history if enabled
 */
async function saveToHistory(
  input: string,
  generatedCode: string | null,
  sessionId: string | null
): Promise<string> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const command = await (prisma as any).nLCommand.create({
    data: {
      input,
      generatedCode,
      sessionId,
    },
  });
  return command.id;
}

/**
 * Gets recent commands for session context
 */
async function getSessionHistory(sessionId: string | undefined): Promise<string[]> {
  if (!sessionId) return [];

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const commands = await (prisma as any).nLCommand.findMany({
    where: { sessionId },
    orderBy: { createdAt: 'desc' },
    take: 10,
    select: { input: true },
  });

  return commands.map((c: { input: string }) => c.input).reverse();
}

/**
 * Converts page snapshot schema to OpenRouter PageSnapshot type
 */
function toPageSnapshot(snapshot: z.infer<typeof pageSnapshotSchema>): PageSnapshot {
  return {
    url: snapshot.url,
    title: snapshot.title,
    elements: snapshot.elements?.map(el => ({
      ref: el.ref,
      tag: el.tag,
      text: el.text,
      role: el.role,
      attributes: el.attributes,
    })),
  };
}

// ============================================================================
// Multi-Step Command Processing
// ============================================================================

/**
 * Processes multiple parsed commands and generates combined code
 */
function processMultipleCommands(
  parsedCommands: ParsedCommand[],
  detailLevel: 'minimal' | 'documented' | 'verbose'
): {
  code: string;
  steps: ParsedStep[];
  parsedCount: number;
  unknownCount: number;
  avgConfidence: number;
} {
  const steps: ParsedStep[] = [];
  const successfullyParsed: ParsedCommand[] = [];
  const codeBlocks: string[] = [];

  parsedCommands.forEach((cmd, index) => {
    const stepNumber = index + 1;
    const isParsed = cmd.action !== 'unknown' && cmd.confidence >= 0.5;

    steps.push({
      stepNumber,
      input: cmd.rawInput,
      parsed: isParsed,
      action: cmd.action !== 'unknown' ? cmd.action : undefined,
      description: describeCommand(cmd),
      confidence: cmd.confidence,
    });

    if (isParsed) {
      successfullyParsed.push(cmd);

      // Add step comment
      codeBlocks.push(`// Step ${stepNumber}: ${describeCommand(cmd)}`);

      // Generate code for this step (without error handling per step)
      const stepCode = generateCode(cmd, {
        detailLevel,
        includeErrorHandling: false,
      });
      codeBlocks.push(stepCode);
      codeBlocks.push(''); // Empty line between steps
    } else {
      // Add comment for unparsed step
      codeBlocks.push(`// Step ${stepNumber}: [NOT PARSED] "${cmd.rawInput}"`);
      codeBlocks.push(`// TODO: This step could not be parsed. Requires LLM or manual implementation.`);
      codeBlocks.push('');
    }
  });

  const avgConfidence = successfullyParsed.length > 0
    ? successfullyParsed.reduce((sum, cmd) => sum + cmd.confidence, 0) / successfullyParsed.length
    : 0;

  return {
    code: codeBlocks.join('\n').trim(),
    steps,
    parsedCount: successfullyParsed.length,
    unknownCount: parsedCommands.length - successfullyParsed.length,
    avgConfidence,
  };
}

/**
 * Generates explanation text for multi-step processing results
 */
function generateMultiStepExplanation(
  steps: ParsedStep[],
  parsedCount: number,
  totalCount: number
): string {
  if (parsedCount === totalCount) {
    return `Successfully parsed all ${totalCount} steps. ` +
      steps.map(s => `Step ${s.stepNumber}: ${s.description}`).join('; ');
  }

  const parsedSteps = steps.filter(s => s.parsed);
  const unparsedSteps = steps.filter(s => !s.parsed);

  let explanation = `Parsed ${parsedCount} of ${totalCount} steps. `;

  if (parsedSteps.length > 0) {
    explanation += `Successfully parsed: ${parsedSteps.map(s => `Step ${s.stepNumber} (${s.action})`).join(', ')}. `;
  }

  if (unparsedSteps.length > 0) {
    explanation += `Could not parse: ${unparsedSteps.map(s => `Step ${s.stepNumber} ("${s.input}")`).join(', ')}. `;
    explanation += 'Configure an OpenRouter API key for advanced command processing.';
  }

  return explanation;
}

// ============================================================================
// POST Handler
// ============================================================================

export async function POST(request: NextRequest): Promise<NextResponse<GenerateResponse>> {
  try {
    // Parse and validate request body
    const body = await request.json();
    const validationResult = generateRequestSchema.safeParse(body);

    if (!validationResult.success) {
      return NextResponse.json({
        success: false,
        usedLLM: false,
        confidence: 0,
        error: `Invalid input: ${validationResult.error.issues.map((e: z.ZodIssue) => e.message).join(', ')}`,
      }, { status: 400 });
    }

    const data: GenerateRequest = validationResult.data;
    const { input, sessionId, pageSnapshot, detailLevel, saveToHistory: shouldSave } = data;

    // Check if this is a multi-step command
    const isMultiStep = containsMultipleCommands(input);

    let generatedCode: string;
    let explanation: string;
    let confidence: number;
    let usedLLM = false;
    let steps: ParsedStep[] | undefined;
    let parsedStepCount: number | undefined;
    let totalStepCount: number | undefined;

    if (isMultiStep) {
      // Handle multi-step commands
      const parsedCommands = parseMultipleCommands(input);
      totalStepCount = parsedCommands.length;

      // Check if any commands need LLM processing
      const needsLLM = parsedCommands.some(cmd => shouldUseLLM(cmd));
      const allUnknown = parsedCommands.every(cmd => cmd.action === 'unknown');

      if (needsLLM && !allUnknown) {
        // Some commands parsed, some need LLM - try LLM first
        const client = await createOpenRouterClient();

        if (client) {
          // Use LLM for the entire multi-step command
          usedLLM = true;
          const sessionHistory = await getSessionHistory(sessionId);

          try {
            const llmResponse = await client.generateCode({
              naturalLanguage: input,
              pageContext: pageSnapshot ? toPageSnapshot(pageSnapshot) : undefined,
              sessionHistory,
              codeDetailLevel: detailLevel,
            });

            generatedCode = llmResponse.code;
            explanation = llmResponse.explanation;
            confidence = llmResponse.confidence;

            // Create step info from parsed commands for reference
            steps = parsedCommands.map((cmd, idx) => ({
              stepNumber: idx + 1,
              input: cmd.rawInput,
              parsed: true, // LLM handled all
              action: cmd.action !== 'unknown' ? cmd.action : 'llm-processed',
              description: describeCommand(cmd),
              confidence: llmResponse.confidence,
            }));
            parsedStepCount = totalStepCount;
          } catch (llmError) {
            console.error('LLM code generation failed for multi-step command:', llmError);
            // Fall back to rule-based processing
            const result = processMultipleCommands(parsedCommands, detailLevel);
            generatedCode = result.code;
            steps = result.steps;
            parsedStepCount = result.parsedCount;
            confidence = result.avgConfidence;
            explanation = generateMultiStepExplanation(steps, result.parsedCount, totalStepCount) +
              ' (LLM unavailable, used rule-based parsing)';
          }
        } else {
          // No LLM available - use rule-based processing for what we can parse
          const result = processMultipleCommands(parsedCommands, detailLevel);
          generatedCode = result.code;
          steps = result.steps;
          parsedStepCount = result.parsedCount;
          confidence = result.avgConfidence;
          explanation = generateMultiStepExplanation(steps, result.parsedCount, totalStepCount);
        }
      } else if (allUnknown) {
        // All commands are unknown - try LLM
        const client = await createOpenRouterClient();

        if (client) {
          usedLLM = true;
          const sessionHistory = await getSessionHistory(sessionId);

          try {
            const llmResponse = await client.generateCode({
              naturalLanguage: input,
              pageContext: pageSnapshot ? toPageSnapshot(pageSnapshot) : undefined,
              sessionHistory,
              codeDetailLevel: detailLevel,
            });

            generatedCode = llmResponse.code;
            explanation = llmResponse.explanation;
            confidence = llmResponse.confidence;
            steps = parsedCommands.map((cmd, idx) => ({
              stepNumber: idx + 1,
              input: cmd.rawInput,
              parsed: true,
              action: 'llm-processed',
              description: cmd.rawInput,
              confidence: llmResponse.confidence,
            }));
            parsedStepCount = totalStepCount;
          } catch (llmError) {
            console.error('LLM code generation failed:', llmError);
            return NextResponse.json({
              success: false,
              usedLLM: true,
              confidence: 0,
              error: `Unable to understand command. The ${totalStepCount} steps could not be parsed with rule-based matching. ` +
                'Please try rephrasing with simpler commands like "go to google.com", "click the button", "type hello in the search box". ' +
                `LLM error: ${llmError instanceof Error ? llmError.message : 'Unknown error'}`,
              steps: parsedCommands.map((cmd, idx) => ({
                stepNumber: idx + 1,
                input: cmd.rawInput,
                parsed: false,
                description: `Could not parse: "${cmd.rawInput}"`,
                confidence: 0,
              })),
              totalStepCount,
              parsedStepCount: 0,
            }, { status: 422 });
          }
        } else {
          // No LLM and all unknown - provide helpful error
          return NextResponse.json({
            success: false,
            usedLLM: false,
            confidence: 0,
            error: `Unable to parse the ${totalStepCount} steps in your command. ` +
              'The rule-based parser could not understand any steps. ' +
              'Try using simpler commands like:\n' +
              '  - "go to google.com" or "browse to example.com"\n' +
              '  - "type hello in the search box"\n' +
              '  - "click the submit button"\n' +
              'Or configure an OpenRouter API key in settings for advanced command processing.',
            steps: parsedCommands.map((cmd, idx) => ({
              stepNumber: idx + 1,
              input: cmd.rawInput,
              parsed: false,
              description: `Could not parse: "${cmd.rawInput}"`,
              confidence: 0,
            })),
            totalStepCount,
            parsedStepCount: 0,
          }, { status: 422 });
        }
      } else {
        // All commands successfully parsed by rule-based parser
        const result = processMultipleCommands(parsedCommands, detailLevel);
        generatedCode = result.code;
        steps = result.steps;
        parsedStepCount = result.parsedCount;
        confidence = result.avgConfidence;
        explanation = generateMultiStepExplanation(steps, result.parsedCount, totalStepCount);
      }
    } else {
      // Single command processing (existing logic)
      const parsedCommand = parseCommand(input);
      const needsLLM = shouldUseLLM(parsedCommand);

      if (!needsLLM && parsedCommand.action !== 'unknown') {
        // Use rule-based code generator for high confidence commands
        generatedCode = generateCode(parsedCommand, {
          detailLevel,
          includeErrorHandling: true,
        });

        explanation = `Generated code to ${parsedCommand.action}` +
          (parsedCommand.target ? ` on "${parsedCommand.target}"` : '') +
          (parsedCommand.value ? ` with value "${parsedCommand.value}"` : '');

        confidence = parsedCommand.confidence;
      } else {
        // Use LLM for low confidence or unknown commands
        const client = await createOpenRouterClient();

        if (!client) {
          // No API key - fall back to rule-based with warning
          if (parsedCommand.action === 'unknown') {
            return NextResponse.json({
              success: false,
              usedLLM: false,
              confidence: 0,
              error: 'Unable to understand command. Please try rephrasing with commands like:\n' +
                '  - "go to google.com"\n' +
                '  - "click the submit button"\n' +
                '  - "type hello in the search box"\n' +
                'Or configure an OpenRouter API key in settings for advanced command processing.',
            }, { status: 422 });
          }

          // Use rule-based for low-confidence but recognized commands
          generatedCode = generateCode(parsedCommand, {
            detailLevel,
            includeErrorHandling: true,
          });

          explanation = `Generated code to ${parsedCommand.action}` +
            (parsedCommand.target ? ` on "${parsedCommand.target}"` : '') +
            '. Note: Configure an API key for better results with complex commands.';

          confidence = parsedCommand.confidence;
        } else {
          // Use LLM for code generation
          usedLLM = true;

          const sessionHistory = await getSessionHistory(sessionId);

          try {
            const llmResponse = await client.generateCode({
              naturalLanguage: input,
              pageContext: pageSnapshot ? toPageSnapshot(pageSnapshot) : undefined,
              sessionHistory,
              codeDetailLevel: detailLevel,
            });

            generatedCode = llmResponse.code;
            explanation = llmResponse.explanation;
            confidence = llmResponse.confidence;
          } catch (llmError) {
            console.error('LLM code generation failed:', llmError);

            // Fall back to rule-based if LLM fails
            if (parsedCommand.action !== 'unknown') {
              generatedCode = generateCode(parsedCommand, {
                detailLevel,
                includeErrorHandling: true,
              });

              explanation = `Generated code to ${parsedCommand.action}. LLM unavailable, used rule-based generation.`;
              confidence = parsedCommand.confidence * 0.8;
              usedLLM = false;
            } else {
              return NextResponse.json({
                success: false,
                usedLLM: true,
                confidence: 0,
                error: `Failed to generate code: ${llmError instanceof Error ? llmError.message : 'Unknown error'}`,
              }, { status: 500 });
            }
          }
        }
      }
    }

    // Save to history if enabled
    let commandId: string | undefined;
    if (shouldSave) {
      try {
        commandId = await saveToHistory(input, generatedCode, sessionId ?? null);
      } catch (saveError) {
        console.error('Failed to save command to history:', saveError);
        // Don't fail the request if history save fails
      }
    }

    // Return response
    return NextResponse.json({
      success: true,
      code: generatedCode,
      explanation,
      usedLLM,
      commandId,
      confidence,
      steps,
      parsedStepCount,
      totalStepCount,
    });

  } catch (error) {
    console.error('Generate API error:', error);

    if (error instanceof ZodError) {
      return NextResponse.json({
        success: false,
        usedLLM: false,
        confidence: 0,
        error: `Validation error: ${error.issues.map((e: z.ZodIssue) => e.message).join(', ')}`,
      }, { status: 400 });
    }

    return NextResponse.json({
      success: false,
      usedLLM: false,
      confidence: 0,
      error: error instanceof Error ? error.message : 'An unexpected error occurred',
    }, { status: 500 });
  }
}
