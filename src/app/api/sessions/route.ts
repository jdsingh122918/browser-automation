import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db";
import type { ApiResponse, Session } from "@/types";

// Zod schema for creating a session
const createSessionSchema = z.object({
  name: z.string().min(1, "Name is required").max(100, "Name too long"),
  description: z.string().max(500, "Description too long").optional(),
  browserType: z.enum(["chromium", "firefox", "webkit"]).default("chromium"),
  headless: z.boolean().default(true),
});

// GET /api/sessions - List all sessions with script count
export async function GET(): Promise<NextResponse<ApiResponse<(Session & { _count: { scripts: number } })[]>>> {
  try {
    const sessions = await prisma.session.findMany({
      include: {
        _count: {
          select: { scripts: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({
      success: true,
      data: sessions,
    });
  } catch (error) {
    console.error("Error fetching sessions:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Failed to fetch sessions",
      },
      { status: 500 }
    );
  }
}

// POST /api/sessions - Create a new session
export async function POST(request: NextRequest): Promise<NextResponse<ApiResponse<Session>>> {
  try {
    const body = await request.json();

    // Validate input
    const parseResult = createSessionSchema.safeParse(body);
    if (!parseResult.success) {
      return NextResponse.json(
        {
          success: false,
          error: parseResult.error.issues.map((issue) => issue.message).join(", "),
        },
        { status: 400 }
      );
    }

    const { name, description, browserType, headless } = parseResult.data;

    const session = await prisma.session.create({
      data: {
        name,
        description,
        browserType,
        headless,
      },
    });

    return NextResponse.json(
      {
        success: true,
        data: session,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Error creating session:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Failed to create session",
      },
      { status: 500 }
    );
  }
}
