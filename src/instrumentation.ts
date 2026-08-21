export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const globalObj = globalThis as unknown as { __reminderCronInterval?: NodeJS.Timeout };

    if (!globalObj.__reminderCronInterval) {
      console.log("⏰ Local dev reminder scheduler started (checking every 15 seconds)...");
      
      globalObj.__reminderCronInterval = setInterval(async () => {
        try {
          const port = process.env.PORT || 3000;
          const secret = process.env.CRON_SECRET || "your-super-secret-cron-token-here";
          
          await fetch(`http://localhost:${port}/api/cron/check-reminders?secret=${encodeURIComponent(secret)}`, {
            cache: "no-store",
          });
        } catch (error) {
          // Dev server warming up or request pending
        }
      }, 15000);
    }
  }
}
