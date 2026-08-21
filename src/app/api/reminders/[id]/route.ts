import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { RecurrenceType } from "@prisma/client";

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const { userName, title, details, recurrenceType, intervalValue, nextTriggerAt, isActive } = body;

    if (!userName || typeof userName !== "string") {
      return NextResponse.json({ error: "userName is required" }, { status: 400 });
    }

    const existingReminder = await prisma.reminder.findUnique({
      where: { id },
    });

    if (!existingReminder || existingReminder.userName !== userName.trim()) {
      return NextResponse.json({ error: "Reminder not found or unauthorized" }, { status: 404 });
    }

    const updateData: any = {};

    if (title !== undefined) {
      if (typeof title !== "string" || title.trim() === "") {
        return NextResponse.json({ error: "title cannot be empty" }, { status: 400 });
      }
      updateData.title = title.trim();
    }

    if (details !== undefined) {
      updateData.details = details ? details.trim() : null;
    }

    if (recurrenceType !== undefined) {
      const validRecurrenceTypes = Object.values(RecurrenceType);
      if (!validRecurrenceTypes.includes(recurrenceType as RecurrenceType)) {
        return NextResponse.json({ error: "Invalid recurrenceType" }, { status: 400 });
      }
      updateData.recurrenceType = recurrenceType as RecurrenceType;
    }

    if (intervalValue !== undefined) {
      updateData.intervalValue = intervalValue ? Number(intervalValue) : null;
    }

    if (nextTriggerAt !== undefined) {
      const triggerDate = new Date(nextTriggerAt);
      if (isNaN(triggerDate.getTime())) {
        return NextResponse.json({ error: "Invalid nextTriggerAt date" }, { status: 400 });
      }
      updateData.nextTriggerAt = triggerDate;
    }

    if (isActive !== undefined) {
      updateData.isActive = Boolean(isActive);
    }

    const updatedReminder = await prisma.reminder.update({
      where: { id },
      data: updateData,
    });

    return NextResponse.json({ reminder: updatedReminder });
  } catch (error: any) {
    console.error("PUT /api/reminders/[id] error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { searchParams } = new URL(request.url);
    const userName = searchParams.get("userName");

    if (!userName || userName.trim() === "") {
      return NextResponse.json({ error: "userName query parameter is required" }, { status: 400 });
    }

    const existingReminder = await prisma.reminder.findUnique({
      where: { id },
    });

    if (!existingReminder || existingReminder.userName !== userName.trim()) {
      return NextResponse.json({ error: "Reminder not found or unauthorized" }, { status: 404 });
    }

    await prisma.reminder.delete({
      where: { id },
    });

    return NextResponse.json({ success: true, message: "Reminder deleted successfully" });
  } catch (error: any) {
    console.error("DELETE /api/reminders/[id] error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
