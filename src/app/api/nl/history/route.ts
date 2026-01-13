import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { z } from 'zod';

const querySchema = z.object({
  search: z.string().optional(),
  limit: z.coerce.number().min(1).max(100).default(50),
  offset: z.coerce.number().min(0).default(0),
  sessionId: z.string().optional(),
  successful: z.enum(['true', 'false']).optional(),
});

// GET - List NL command history with search and filtering
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const params = querySchema.parse({
      search: searchParams.get('search') || undefined,
      limit: searchParams.get('limit') || 50,
      offset: searchParams.get('offset') || 0,
      sessionId: searchParams.get('sessionId') || undefined,
      successful: searchParams.get('successful') || undefined,
    });

    const where: {
      input?: { contains: string };
      sessionId?: string;
      successful?: boolean;
    } = {};

    if (params.search) {
      where.input = { contains: params.search };
    }

    if (params.sessionId) {
      where.sessionId = params.sessionId;
    }

    if (params.successful !== undefined) {
      where.successful = params.successful === 'true';
    }

    const [commands, total] = await Promise.all([
      prisma.nLCommand.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: params.limit,
        skip: params.offset,
        include: {
          session: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      }),
      prisma.nLCommand.count({ where }),
    ]);

    return NextResponse.json({
      commands,
      total,
      limit: params.limit,
      offset: params.offset,
      hasMore: params.offset + commands.length < total,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Invalid query parameters', details: error.issues },
        { status: 400 }
      );
    }
    console.error('Failed to get NL history:', error);
    return NextResponse.json(
      { error: 'Failed to get NL command history' },
      { status: 500 }
    );
  }
}

// POST - Create a new NL command entry
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const createSchema = z.object({
      input: z.string().min(1),
      generatedCode: z.string().optional().nullable(),
      sessionId: z.string().optional().nullable(),
      executedAt: z.string().datetime().optional().nullable(),
      successful: z.boolean().optional().nullable(),
    });

    const data = createSchema.parse(body);

    const command = await prisma.nLCommand.create({
      data: {
        input: data.input,
        generatedCode: data.generatedCode,
        sessionId: data.sessionId,
        executedAt: data.executedAt ? new Date(data.executedAt) : null,
        successful: data.successful,
      },
      include: {
        session: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    return NextResponse.json(command, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Invalid input', details: error.issues },
        { status: 400 }
      );
    }
    console.error('Failed to create NL command:', error);
    return NextResponse.json(
      { error: 'Failed to save NL command' },
      { status: 500 }
    );
  }
}

// DELETE - Clear all history (with optional filter)
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const sessionId = searchParams.get('sessionId');

    const where: { sessionId?: string } = {};
    if (sessionId) {
      where.sessionId = sessionId;
    }

    const result = await prisma.nLCommand.deleteMany({ where });

    return NextResponse.json({
      deleted: result.count,
      message: `Deleted ${result.count} command(s)`,
    });
  } catch (error) {
    console.error('Failed to delete NL history:', error);
    return NextResponse.json(
      { error: 'Failed to delete NL command history' },
      { status: 500 }
    );
  }
}
