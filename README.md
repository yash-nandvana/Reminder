# RemindMe - Full-Stack Web Push Reminder Application

A full-stack reminder and notification web application built with **Next.js (App Router)**, **PostgreSQL**, **Prisma ORM**, and **Web Push Notifications** (Service Worker + `web-push`).

---

## 🌟 Key Features

1. **Name-Only Identity**
   - No complex passwords or email verification required.
   - Saves name in `localStorage` under key `reminderAppUser`.
   - Remembers the user on subsequent visits and greets them (`"Hi, {name}"`).
   - Scopes all reminder CRUD operations and push subscriptions to the saved identity string.

2. **Prisma Database Schema**
   - **`Reminder`**: `id`, `userName`, `title`, `details`, `recurrenceType` (`once`, `every_n_minutes`, `hourly`, `daily`, `specific_date`), `intervalValue`, `nextTriggerAt`, `isActive`, `createdAt`, `updatedAt`.
   - **`PushSubscription`**: `id`, `userName`, `endpoint`, `p256dh`, `auth`, `createdAt`, `updatedAt`.

3. **Complete Reminder CRUD & UI**
   - Unified single-page experience (Name Entry view & Dashboard view).
   - Filter by Active, Inactive, or All reminders.
   - Create & Edit forms with conditional inputs (e.g. interval minutes for `every_n_minutes`, date-time picker for `once`/`specific_date`).
   - Timestamps stored in UTC and automatically converted to the browser's local timezone.

4. **Web Push Notifications**
   - Service worker at `public/sw.js` listens to background push events and triggers OS-level notifications.
   - Dashboard auto-subscribes users on permission approval.
   - "Test Push" button to verify OS notification delivery instantly.

5. **Cron Scheduler Endpoint**
   - Secured endpoint: `/api/cron/check-reminders`.
   - Inspects due reminders (`nextTriggerAt <= now`), dispatches push notifications to matching user devices, and automatically calculates the next trigger time or deactivates completed one-time reminders.

---

## 🚀 Quick Setup & Installation

### 1. Install Dependencies

```bash
npm install
```

### 2. Generate VAPID Keys & Environment File

Run the helper script to auto-generate VAPID key pairs and create `.env`:

```bash
npm run generate-vapid
```

This populates `.env` with `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, and a default `CRON_SECRET`.

### 3. Configure Database

Update your `.env` file with your PostgreSQL connection string:

```env
DATABASE_URL="postgresql://username:password@localhost:5432/reminderdb?schema=public"
```

Then run Prisma migrations to build your database tables:

```bash
npx prisma migrate dev --name init
```

*(Alternatively, use `npx prisma db push` if testing with an existing database schema).*

### 4. Run Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## ⏰ Cron Scheduler Configuration

The app includes a dedicated cron endpoint at `/api/cron/check-reminders`.

### Security
To prevent unauthorized invocations, the route requires authorization matching `CRON_SECRET`. You can authenticate using any of the following methods:
- HTTP Header: `Authorization: Bearer <CRON_SECRET>`
- HTTP Header: `x-cron-secret: <CRON_SECRET>`
- URL Parameter: `/api/cron/check-reminders?secret=<CRON_SECRET>`

### Vercel Cron & Free Tier Note
- The repository includes `vercel.json` configured for a 1-minute schedule (`* * * * *`).
- **Note**: Vercel Free (Hobby) tier restricts Vercel Crons to **once per day**.
- **For minute-by-minute execution on free hosting**, use a free external cron service such as:
  - [cron-job.org](https://cron-job.org)
  - GitHub Actions Scheduled Workflow
  - EasyCron

Set your external cron service to trigger `GET https://your-domain.vercel.app/api/cron/check-reminders?secret=YOUR_CRON_SECRET` every minute.

---

## 🧪 Testing Push Notifications Locally

1. Open `http://localhost:3000`.
2. Enter your name (e.g., `Alice`) and click **Continue to Dashboard**.
3. Click **Enable Push Notifications** and grant browser notification permissions.
4. Click **Test Push** to verify OS notification delivery.
5. Create a reminder set to trigger in 1 minute with recurrence `every_n_minutes` (interval: 1).
6. Trigger the scheduler manually by calling:
   ```bash
   curl "http://localhost:3000/api/cron/check-reminders"
   ```
   Or visit `http://localhost:3000/api/cron/check-reminders` in your browser (in development mode, the secret check is bypassed if `CRON_SECRET` is unset).
