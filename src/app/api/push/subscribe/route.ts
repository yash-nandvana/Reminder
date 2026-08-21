import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { userName, endpoint, p256dh, auth } = body;

    if (!userName || typeof userName !== "string" || !userName.trim()) {
      return NextResponse.json({ error: "userName is required" }, { status: 400 });
    }

    if (!endpoint || typeof endpoint !== "string") {
      return NextResponse.json({ error: "endpoint is required" }, { status: 400 });
    }

    if (!p256dh || typeof p256dh !== "string" || !auth || typeof auth !== "string") {
      return NextResponse.json({ error: "Subscription keys (p256dh, auth) are required" }, { status: 400 });
    }

    const subscription = await prisma.pushSubscription.upsert({
      where: { endpoint },
      update: {
        userName: userName.trim(),
        p256dh,
        auth,
      },
      create: {
        userName: userName.trim(),
        endpoint,
        p256dh,
        auth,
      },
    });

    return NextResponse.json({ success: true, subscription });
  } catch (error: any) {
    console.error("POST /api/push/subscribe error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
