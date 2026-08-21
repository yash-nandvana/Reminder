import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import webpush from "@/lib/webpush";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { userName } = body;

    if (!userName || typeof userName !== "string" || !userName.trim()) {
      return NextResponse.json({ error: "userName is required" }, { status: 400 });
    }

    const subscriptions = await prisma.pushSubscription.findMany({
      where: { userName: userName.trim() },
    });

    if (subscriptions.length === 0) {
      return NextResponse.json({ error: "No push subscriptions found for this user. Please enable notifications first." }, { status: 404 });
    }

    const payload = JSON.stringify({
      title: "Test Notification",
      body: "Web Push Notifications are working perfectly on your device!",
      url: "/",
      tag: "test-notification-" + Date.now(),
    });

    let sentCount = 0;
    const errors: string[] = [];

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
        sentCount++;
      } catch (err: any) {
        console.error(`Failed to send test push to endpoint ${sub.endpoint}:`, err);
        if (err.statusCode === 410 || err.statusCode === 404) {
          // Expired subscription, clean up
          await prisma.pushSubscription.delete({ where: { id: sub.id } });
        }
        errors.push(err.message || "Failed to deliver notification");
      }
    }

    if (sentCount > 0) {
      return NextResponse.json({ success: true, message: `Successfully dispatched ${sentCount} notification(s).` });
    } else {
      return NextResponse.json({ error: `Failed to deliver push notifications: ${errors.join(", ")}` }, { status: 500 });
    }
  } catch (error: any) {
    console.error("POST /api/push/test error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
