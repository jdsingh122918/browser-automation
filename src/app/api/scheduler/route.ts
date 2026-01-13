import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db";
import type { ApiResponse, Schedule } from "@/types";

// Cron expression regex for validation (basic validation)
const cronRegex = /^(\*|([0-9]|1[0-9]|2[0-9]|3[0-9]|4[0-9]|5[0-9])|\*\/([0-9]|1[0-9]|2[0-9]|3[0-9]|4[0-9]|5[0-9])) (\*|([0-9]|1[0-9]|2[0-3])|\*\/([0-9]|1[0-9]|2[0-3])) (\*|([1-9]|1[0-9]|2[0-9]|3[0-1])|\*\/([1-9]|1[0-9]|2[0-9]|3[0-1])) (\*|([1-9]|1[0-2])|\*\/([1-9]|1[0-2])) (\*|([0-6])|\*\/([0-6]))$/;

// Zod schema for creating a schedule
const createScheduleSchema = z.object({
  cronExpr: z
    .string()
    .min(1, "Cron expression is required")
    .regex(cronRegex, "Invalid cron expression format (use: minute hour day month weekday)"),
  sessionId: z.string().min(1, "Session ID is required"),
  scriptId: z.string().min(1, "Script ID is required"),
  enabled: z.boolean().default(true),
});

// Helper to calculate next run time from cron expression
function calculateNextRun(cronExpr: string): Date | null {
  try {
    // Simple implementation - in production use a library like cron-parser
    const now = new Date();
    const parts = cronExpr.split(" ");
    if (parts.length !== 5) return null;

    const [minute, hour, dayOfMonth, month, dayOfWeek] = parts;

    // For simplicity, calculate the next occurrence based on the cron parts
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
      nextRun.setMonth(parseInt(month, 10) - 1); // Months are 0-indexed
      if (nextRun <= now) {
        nextRun.setFullYear(nextRun.getFullYear() + 1);
      }
    }

    // Handle day of week (0 = Sunday)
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

// GET /api/scheduler - List all schedules
export async function GET(): Promise<NextResponse<ApiResponse<Schedule[]>>> {
  try {
    const schedules = await prisma.schedule.findMany({
      include: {
        session: {
          select: {
            id: true,
            name: true,
          },
        },
        script: {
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
      data: schedules,
    });
  } catch (error) {
    console.error("Error fetching schedules:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Failed to fetch schedules",
      },
      { status: 500 }
    );
  }
}

// POST /api/scheduler - Create a new schedule
export async function POST(request: NextRequest): Promise<NextResponse<ApiResponse<Schedule>>> {
  try {
    const body = await request.json();

    // Validate input
    const parseResult = createScheduleSchema.safeParse(body);
    if (!parseResult.success) {
      return NextResponse.json(
        {
          success: false,
          error: parseResult.error.issues.map((issue) => issue.message).join(", "),
        },
        { status: 400 }
      );
    }

    const { cronExpr, sessionId, scriptId, enabled } = parseResult.data;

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

    // Verify script exists and belongs to the session
    const script = await prisma.script.findUnique({
      where: { id: scriptId },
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

    if (script.sessionId !== sessionId) {
      return NextResponse.json(
        {
          success: false,
          error: "Script does not belong to the specified session",
        },
        { status: 400 }
      );
    }

    // Calculate next run time
    const nextRun = enabled ? calculateNextRun(cronExpr) : null;

    const schedule = await prisma.schedule.create({
      data: {
        cronExpr,
        enabled,
        nextRun,
        sessionId,
        scriptId,
      },
    });

    return NextResponse.json(
      {
        success: true,
        data: schedule,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Error creating schedule:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Failed to create schedule",
      },
      { status: 500 }
    );
  }
}
