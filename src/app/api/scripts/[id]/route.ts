import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db";
import type { ApiResponse, Script } from "@/types";

// Zod schema for updating a script
const updateScriptSchema = z.object({
  name: z.string().min(1, "Name is required").max(100, "Name too long").optional(),
  description: z.string().max(1000, "Description too long").optional().nullable(),
  code: z.string().min(1, "Code cannot be empty").optional(),
});

interface RouteParams {
  params: Promise<{ id: string }>;
}

// GET /api/scripts/[id] - Get a single script
export async function GET(
  _request: NextRequest,
  { params }: RouteParams
): Promise<NextResponse<ApiResponse<Script>>> {
  try {
    const { id } = await params;

    const script = await prisma.script.findUnique({
      where: { id },
      include: {
        session: {
          select: {
            id: true,
            name: true,
            browserType: true,
            headless: true,
          },
        },
      },
    });

    if (!script) {
      return NextResponse.json(
        {
          success: false,
          error: "Script not found",
        },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: script,
    });
  } catch (error) {
    console.error("Error fetching script:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Failed to fetch script",
      },
      { status: 500 }
    );
  }
}

// PUT /api/scripts/[id] - Update a script
export async function PUT(
  request: NextRequest,
  { params }: RouteParams
): Promise<NextResponse<ApiResponse<Script>>> {
  try {
    const { id } = await params;
    const body = await request.json();

    // Validate input
    const parseResult = updateScriptSchema.safeParse(body);
    if (!parseResult.success) {
      return NextResponse.json(
        {
          success: false,
          error: parseResult.error.issues.map((issue) => issue.message).join(", "),
        },
        { status: 400 }
      );
    }

    // Check if script exists
    const existingScript = await prisma.script.findUnique({
      where: { id },
    });

    if (!existingScript) {
      return NextResponse.json(
        {
          success: false,
          error: "Script not found",
        },
        { status: 404 }
      );
    }

    const script = await prisma.script.update({
      where: { id },
      data: parseResult.data,
    });

    return NextResponse.json({
      success: true,
      data: script,
    });
  } catch (error) {
    console.error("Error updating script:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Failed to update script",
      },
      { status: 500 }
    );
  }
}

// DELETE /api/scripts/[id] - Delete a script
export async function DELETE(
  _request: NextRequest,
  { params }: RouteParams
): Promise<NextResponse<ApiResponse<{ id: string }>>> {
  try {
    const { id } = await params;

    // Check if script exists
    const existingScript = await prisma.script.findUnique({
      where: { id },
    });

    if (!existingScript) {
      return NextResponse.json(
        {
          success: false,
          error: "Script not found",
        },
        { status: 404 }
      );
    }

    await prisma.script.delete({
      where: { id },
    });

    return NextResponse.json({
      success: true,
      data: { id },
    });
  } catch (error) {
    console.error("Error deleting script:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Failed to delete script",
      },
      { status: 500 }
    );
  }
}
