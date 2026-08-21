import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import webpush from "@/lib/webpush";
import { RecurrenceType } from "@prisma/client";

async function processDueReminders() {
  const now = new Date();

  // Find all active reminders where nextTriggerAt is due
  const dueReminders = await prisma.reminder.findMany({
    where: {
      isActive: true,
      nextTriggerAt: {
        lte: now,
      },
    },
  });

  if (dueReminders.length === 0) {
    return {
      message: "No reminders due at this time.",
      processedCount: 0,
      notificationsSent: 0,
      timestamp: now.toISOString(),
    };
  }

  let totalNotificationsSent = 0;

  for (const reminder of dueReminders) {
    // Get all push subscriptions for this user
    const subscriptions = await prisma.pushSubscription.findMany({
      where: {
        userName: reminder.userName,
      },
    });

    const payload = JSON.stringify({
      title: reminder.title,
      body: reminder.details || "Reminder notification",
      url: "/",
      tag: `reminder-${reminder.id}`,
    });

    // Send push notification to all user subscriptions
    for (const sub of subscriptions) {
      const pushConfig = {
        endpoint: sub.endpoint,
        keys: {
          p256dh: sub.p256dh,
          auth: sub.auth,
        },
      };

      try {
        await webpush.sendNotification(pushConfig, payload);
        totalNotificationsSent++;
      } catch (err: any) {
        console.error(`Failed push delivery to ${sub.endpoint}:`, err.message);
        if (err.statusCode === 410 || err.statusCode === 404) {
          // Remove invalid / expired subscription
          await prisma.pushSubscription.delete({ where: { id: sub.id } }).catch(() => {});
        }
      }
    }

    // Compute nextTriggerAt or deactivate
    const baseTime = Math.max(reminder.nextTriggerAt.getTime(), now.getTime());
    let nextTriggerAt: Date | null = null;
    let isActive = true;

    switch (reminder.recurrenceType) {
      case RecurrenceType.every_n_minutes: {
        const minutes = reminder.intervalValue || 1;
        nextTriggerAt = new Date(baseTime + minutes * 60 * 1000);
        break;
      }
      case RecurrenceType.hourly: {
        nextTriggerAt = new Date(baseTime + 60 * 60 * 1000);
        break;
      }
      case RecurrenceType.daily: {
        nextTriggerAt = new Date(baseTime + 24 * 60 * 60 * 1000);
        break;
      }
      case RecurrenceType.weekly: {
        nextTriggerAt = new Date(baseTime + 7 * 24 * 60 * 60 * 1000);
        break;
      }
      case RecurrenceType.monthly: {
        const d = new Date(baseTime);
        nextTriggerAt = new Date(d.getFullYear(), d.getMonth() + 1, d.getDate(), d.getHours(), d.getMinutes(), d.getSeconds());
        break;
      }
      case RecurrenceType.yearly: {
        const d = new Date(baseTime);
        nextTriggerAt = new Date(d.getFullYear() + 1, d.getMonth(), d.getDate(), d.getHours(), d.getMinutes(), d.getSeconds());
        break;
      }
      case RecurrenceType.once:
      case RecurrenceType.specific_date:
      default: {
        isActive = false;
        break;
      }
    }

    // Update reminder state
    if (isActive && nextTriggerAt) {
      await prisma.reminder.update({
        where: { id: reminder.id },
        data: {
          nextTriggerAt,
          updatedAt: new Date(),
        },
      });
    } else {
      await prisma.reminder.update({
        where: { id: reminder.id },
        data: {
          isActive: false,
          updatedAt: new Date(),
        },
      });
    }
  }

  return {
    message: `Processed ${dueReminders.length} reminder(s).`,
    processedCount: dueReminders.length,
    notificationsSent: totalNotificationsSent,
    timestamp: now.toISOString(),
  };
}

function verifyCronSecret(request: NextRequest): boolean {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) {
    // If no secret configured in environment, allow in development mode only
    return process.env.NODE_ENV === "development";
  }

  const authHeader = request.headers.get("authorization");
  const headerSecret = request.headers.get("x-cron-secret");
  const querySecret = new URL(request.url).searchParams.get("secret");

  if (authHeader === `Bearer ${cronSecret}`) return true;
  if (headerSecret === cronSecret) return true;
  if (querySecret === cronSecret) return true;

  return false;
}

export async function GET(request: NextRequest) {
  if (!verifyCronSecret(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const result = await processDueReminders();
    return NextResponse.json(result);
  } catch (error: any) {
    console.error("Cron check-reminders GET error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  if (!verifyCronSecret(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const result = await processDueReminders();
    return NextResponse.json(result);
  } catch (error: any) {
    console.error("Cron check-reminders POST error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
