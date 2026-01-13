import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db";
import type { ApiResponse, Script } from "@/types";

// Zod schema for creating a script
const createScriptSchema = z.object({
  name: z.string().min(1, "Name is required").max(100, "Name too long"),
  description: z.string().max(1000, "Description too long").optional(),
  code: z.string().min(1, "Code is required"),
  sessionId: z.string().min(1, "Session ID is required"),
});

// GET /api/scripts - List all scripts (with optional sessionId filter)
export async function GET(request: NextRequest): Promise<NextResponse<ApiResponse<Script[]>>> {
  try {
    const { searchParams } = new URL(request.url);
    const sessionId = searchParams.get("sessionId");

    const scripts = await prisma.script.findMany({
      where: sessionId ? { sessionId } : undefined,
      include: {
        session: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({
      success: true,
      data: scripts,
    });
  } catch (error) {
    console.error("Error fetching scripts:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Failed to fetch scripts",
      },
      { status: 500 }
    );
  }
}

// POST /api/scripts - Create a new script
export async function POST(request: NextRequest): Promise<NextResponse<ApiResponse<Script>>> {
  try {
    const body = await request.json();

    // Validate input
    const parseResult = createScriptSchema.safeParse(body);
    if (!parseResult.success) {
      return NextResponse.json(
        {
          success: false,
          error: parseResult.error.issues.map((issue) => issue.message).join(", "),
        },
        { status: 400 }
      );
    }

    const { name, description, code, sessionId } = parseResult.data;

    // Verify session exists
    const session = await prisma.session.findUnique({
      where: { id: sessionId },
    });

    if (!session) {
      return NextResponse.json(
        {
          success: false,
          error: "Session not found",
        },
        { status: 404 }
      );
    }

    const script = await prisma.script.create({
      data: {
        name,
        description,
        code,
        sessionId,
      },
    });

    return NextResponse.json(
      {
        success: true,
        data: script,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Error creating script:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Failed to create script",
      },
      { status: 500 }
    );
  }
}
