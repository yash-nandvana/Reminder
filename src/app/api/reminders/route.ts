import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { RecurrenceType } from "@prisma/client";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const userName = searchParams.get("userName");

    if (!userName || userName.trim() === "") {
      return NextResponse.json({ error: "userName query parameter is required" }, { status: 400 });
    }

    const reminders = await prisma.reminder.findMany({
      where: {
        userName: userName.trim(),
      },
      orderBy: {
        nextTriggerAt: "asc",
      },
    });

    return NextResponse.json({ reminders });
  } catch (error: any) {
    console.error("GET /api/reminders error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { userName, title, details, recurrenceType, intervalValue, nextTriggerAt } = body;

    if (!userName || typeof userName !== "string" || userName.trim() === "") {
      return NextResponse.json({ error: "userName is required" }, { status: 400 });
    }

    if (!title || typeof title !== "string" || title.trim() === "") {
      return NextResponse.json({ error: "title is required" }, { status: 400 });
    }

    const validRecurrenceTypes = Object.values(RecurrenceType);
    if (!recurrenceType || !validRecurrenceTypes.includes(recurrenceType as RecurrenceType)) {
      return NextResponse.json({ error: "Invalid recurrenceType" }, { status: 400 });
    }

    if (recurrenceType === "every_n_minutes") {
      if (!intervalValue || typeof intervalValue !== "number" || intervalValue <= 0) {
        return NextResponse.json({ error: "intervalValue must be a positive integer for every_n_minutes" }, { status: 400 });
      }
    }

    const triggerDate = new Date(nextTriggerAt);
    if (isNaN(triggerDate.getTime())) {
      return NextResponse.json({ error: "Invalid nextTriggerAt date string" }, { status: 400 });
    }

    const reminder = await prisma.reminder.create({
      data: {
        userName: userName.trim(),
        title: title.trim(),
        details: details?.trim() || null,
        recurrenceType: recurrenceType as RecurrenceType,
        intervalValue: recurrenceType === "every_n_minutes" ? Number(intervalValue) : null,
        nextTriggerAt: triggerDate,
        isActive: true,
      },
    });

    return NextResponse.json({ reminder }, { status: 201 });
  } catch (error: any) {
    console.error("POST /api/reminders error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
