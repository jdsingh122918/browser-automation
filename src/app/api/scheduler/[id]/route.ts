import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db";
import type { ApiResponse, Schedule } from "@/types";

// Cron expression regex for validation
const cronRegex = /^(\*|([0-9]|1[0-9]|2[0-9]|3[0-9]|4[0-9]|5[0-9])|\*\/([0-9]|1[0-9]|2[0-9]|3[0-9]|4[0-9]|5[0-9])) (\*|([0-9]|1[0-9]|2[0-3])|\*\/([0-9]|1[0-9]|2[0-3])) (\*|([1-9]|1[0-9]|2[0-9]|3[0-1])|\*\/([1-9]|1[0-9]|2[0-9]|3[0-1])) (\*|([1-9]|1[0-2])|\*\/([1-9]|1[0-2])) (\*|([0-6])|\*\/([0-6]))$/;

// Zod schema for updating a schedule
const updateScheduleSchema = z.object({
  cronExpr: z
    .string()
    .min(1, "Cron expression is required")
    .regex(cronRegex, "Invalid cron expression format (use: minute hour day month weekday)")
    .optional(),
  enabled: z.boolean().optional(),
});

interface RouteParams {
  params: Promise<{ id: string }>;
}

// Helper to calculate next run time from cron expression
function calculateNextRun(cronExpr: string): Date | null {
  try {
    const now = new Date();
    const parts = cronExpr.split(" ");
    if (parts.length !== 5) return null;

    const [minute, hour, dayOfMonth, month, dayOfWeek] = parts;

    const nextRun = new Date(now);
    nextRun.setSeconds(0);
    nextRun.setMilliseconds(0);

    // Set minute
    if (minute !== "*" && !minute.startsWith("*/")) {
      nextRun.setMinutes(parseInt(minute, 10));
      if (nextRun <= now) {
        nextRun.setHours(nextRun.getHours() + 1);
      }
    } else if (minute.startsWith("*/")) {
      const interval = parseInt(minute.substring(2), 10);
      const currentMinute = now.getMinutes();
      const nextMinute = Math.ceil((currentMinute + 1) / interval) * interval;
      if (nextMinute >= 60) {
        nextRun.setMinutes(0);
        nextRun.setHours(nextRun.getHours() + 1);
      } else {
        nextRun.setMinutes(nextMinute);
      }
    }

    // Set hour
    if (hour !== "*" && !hour.startsWith("*/")) {
      nextRun.setHours(parseInt(hour, 10));
      if (nextRun <= now) {
        nextRun.setDate(nextRun.getDate() + 1);
      }
    }

    // Handle day of month
    if (dayOfMonth !== "*" && !dayOfMonth.startsWith("*/")) {
      nextRun.setDate(parseInt(dayOfMonth, 10));
      if (nextRun <= now) {
        nextRun.setMonth(nextRun.getMonth() + 1);
      }
    }

    // Handle month
    if (month !== "*" && !month.startsWith("*/")) {
      nextRun.setMonth(parseInt(month, 10) - 1);
      if (nextRun <= now) {
        nextRun.setFullYear(nextRun.getFullYear() + 1);
      }
    }

    // Handle day of week
    if (dayOfWeek !== "*" && !dayOfWeek.startsWith("*/")) {
      const targetDay = parseInt(dayOfWeek, 10);
      const currentDay = nextRun.getDay();
      const daysUntilTarget = (targetDay - currentDay + 7) % 7;
      if (daysUntilTarget === 0 && nextRun <= now) {
        nextRun.setDate(nextRun.getDate() + 7);
      } else {
        nextRun.setDate(nextRun.getDate() + daysUntilTarget);
      }
    }

    return nextRun > now ? nextRun : null;
  } catch {
    return null;
  }
}

// GET /api/scheduler/[id] - Get a single schedule
export async function GET(
  _request: NextRequest,
  { params }: RouteParams
): Promise<NextResponse<ApiResponse<Schedule>>> {
  try {
    const { id } = await params;

    const schedule = await prisma.schedule.findUnique({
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
        script: {
          select: {
            id: true,
            name: true,
            description: true,
          },
        },
      },
    });

    if (!schedule) {
      return NextResponse.json(
        {
          success: false,
          error: "Schedule not found",
        },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: schedule,
    });
  } catch (error) {
    console.error("Error fetching schedule:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Failed to fetch schedule",
      },
      { status: 500 }
    );
  }
}

// PUT /api/scheduler/[id] - Update a schedule (enable/disable, update cron)
export async function PUT(
  request: NextRequest,
  { params }: RouteParams
): Promise<NextResponse<ApiResponse<Schedule>>> {
  try {
    const { id } = await params;
    const body = await request.json();

    // Validate input
    const parseResult = updateScheduleSchema.safeParse(body);
    if (!parseResult.success) {
      return NextResponse.json(
        {
          success: false,
          error: parseResult.error.issues.map((issue) => issue.message).join(", "),
        },
        { status: 400 }
      );
    }

    // Check if schedule exists
    const existingSchedule = await prisma.schedule.findUnique({
      where: { id },
    });

    if (!existingSchedule) {
      return NextResponse.json(
        {
          success: false,
          error: "Schedule not found",
        },
        { status: 404 }
      );
    }

    const { cronExpr, enabled } = parseResult.data;

    // Determine the cron expression to use for next run calculation
    const effectiveCronExpr = cronExpr ?? existingSchedule.cronExpr;
    const effectiveEnabled = enabled ?? existingSchedule.enabled;

    // Calculate next run time if enabled
    const nextRun = effectiveEnabled ? calculateNextRun(effectiveCronExpr) : null;

    const schedule = await prisma.schedule.update({
      where: { id },
      data: {
        ...(cronExpr !== undefined && { cronExpr }),
        ...(enabled !== undefined && { enabled }),
        nextRun,
      },
    });

    return NextResponse.json({
      success: true,
      data: schedule,
    });
  } catch (error) {
    console.error("Error updating schedule:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Failed to update schedule",
      },
      { status: 500 }
    );
  }
}

// DELETE /api/scheduler/[id] - Delete a schedule
export async function DELETE(
  _request: NextRequest,
  { params }: RouteParams
): Promise<NextResponse<ApiResponse<{ id: string }>>> {
  try {
    const { id } = await params;

    // Check if schedule exists
    const existingSchedule = await prisma.schedule.findUnique({
      where: { id },
    });

    if (!existingSchedule) {
      return NextResponse.json(
        {
          success: false,
          error: "Schedule not found",
        },
        { status: 404 }
      );
    }

    await prisma.schedule.delete({
      where: { id },
    });

    return NextResponse.json({
      success: true,
      data: { id },
    });
  } catch (error) {
    console.error("Error deleting schedule:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Failed to delete schedule",
      },
      { status: 500 }
    );
  }
}
