function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");

  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);

  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export async function checkPushSupport(): Promise<{ supported: boolean; permission: NotificationPermission }> {
  if (typeof window === "undefined") {
    return { supported: false, permission: "default" };
  }

  const supported = "serviceWorker" in navigator && "PushManager" in window;
  const permission = supported ? Notification.permission : "default";

  return { supported, permission };
}

export async function registerAndSubscribePush(userName: string): Promise<{ success: boolean; message: string }> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator) || !("PushManager" in window)) {
    return { success: false, message: "Push notifications are not supported by your browser." };
  }

  const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  if (!vapidPublicKey) {
    return { success: false, message: "VAPID public key is missing from client environment." };
  }

  try {
    const permission = await Notification.requestPermission();
    if (permission !== "granted") {
      return { success: false, message: "Notification permission was denied." };
    }

    const registration = await navigator.serviceWorker.register("/sw.js");
    await navigator.serviceWorker.ready;

    let subscription = await registration.pushManager.getSubscription();

    if (!subscription) {
      const convertedKey = urlBase64ToUint8Array(vapidPublicKey);
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: convertedKey as unknown as BufferSource,
      });
    }

    const subJson = subscription.toJSON();

    if (!subJson.endpoint || !subJson.keys?.p256dh || !subJson.keys?.auth) {
      return { success: false, message: "Invalid push subscription structure returned by browser." };
    }

    const res = await fetch("/api/push/subscribe", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        userName,
        endpoint: subJson.endpoint,
        p256dh: subJson.keys.p256dh,
        auth: subJson.keys.auth,
      }),
    });

    if (!res.ok) {
      const errData = await res.json();
      return { success: false, message: errData.error || "Failed to save push subscription to server." };
    }

    return { success: true, message: "Push notifications enabled successfully!" };
  } catch (error: any) {
    console.error("Error subscribing to push notifications:", error);
    return { success: false, message: error.message || "Failed to subscribe to push notifications." };
  }
}
