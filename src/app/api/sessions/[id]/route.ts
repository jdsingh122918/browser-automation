import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db";
import type { ApiResponse, Session, Script } from "@/types";

// Zod schema for updating a session
const updateSessionSchema = z.object({
  name: z.string().min(1, "Name is required").max(100, "Name too long").optional(),
  description: z.string().max(500, "Description too long").optional().nullable(),
  browserType: z.enum(["chromium", "firefox", "webkit"]).optional(),
  headless: z.boolean().optional(),
});

type SessionWithScripts = Session & { scripts: Script[] };

interface RouteParams {
  params: Promise<{ id: string }>;
}

// GET /api/sessions/[id] - Get a single session with its scripts
export async function GET(
  _request: NextRequest,
  { params }: RouteParams
): Promise<NextResponse<ApiResponse<SessionWithScripts>>> {
  try {
    const { id } = await params;

    const session = await prisma.session.findUnique({
      where: { id },
      include: {
        scripts: {
          orderBy: { createdAt: "desc" },
        },
      },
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

    return NextResponse.json({
      success: true,
      data: session,
    });
  } catch (error) {
    console.error("Error fetching session:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Failed to fetch session",
      },
      { status: 500 }
    );
  }
}

// PUT /api/sessions/[id] - Update a session
export async function PUT(
  request: NextRequest,
  { params }: RouteParams
): Promise<NextResponse<ApiResponse<Session>>> {
  try {
    const { id } = await params;
    const body = await request.json();

    // Validate input
    const parseResult = updateSessionSchema.safeParse(body);
    if (!parseResult.success) {
      return NextResponse.json(
        {
          success: false,
          error: parseResult.error.issues.map((issue) => issue.message).join(", "),
        },
        { status: 400 }
      );
    }

    // Check if session exists
    const existingSession = await prisma.session.findUnique({
      where: { id },
    });

    if (!existingSession) {
      return NextResponse.json(
        {
          success: false,
          error: "Session not found",
        },
        { status: 404 }
      );
    }

    const session = await prisma.session.update({
      where: { id },
      data: parseResult.data,
    });

    return NextResponse.json({
      success: true,
      data: session,
    });
  } catch (error) {
    console.error("Error updating session:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Failed to update session",
      },
      { status: 500 }
    );
  }
}

// DELETE /api/sessions/[id] - Delete a session
export async function DELETE(
  _request: NextRequest,
  { params }: RouteParams
): Promise<NextResponse<ApiResponse<{ id: string }>>> {
  try {
    const { id } = await params;

    // Check if session exists
    const existingSession = await prisma.session.findUnique({
      where: { id },
    });

    if (!existingSession) {
      return NextResponse.json(
        {
          success: false,
          error: "Session not found",
        },
        { status: 404 }
      );
    }

    await prisma.session.delete({
      where: { id },
    });

    return NextResponse.json({
      success: true,
      data: { id },
    });
  } catch (error) {
    console.error("Error deleting session:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Failed to delete session",
      },
      { status: 500 }
    );
  }
}
