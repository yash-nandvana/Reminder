"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  Bell,
  BellOff,
  Plus,
  Trash2,
  Edit,
  Clock,
  Calendar,
  RotateCw,
  LogOut,
  CheckCircle2,
  AlertCircle,
  Send,
  User,
  Sparkles,
} from "lucide-react";
import ReminderModal, { ReminderData } from "@/components/ReminderModal";
import { registerAndSubscribePush, checkPushSupport } from "@/lib/clientPush";

export default function HomePage() {
  const [userName, setUserName] = useState<string | null>(null);
  const [nameInput, setNameInput] = useState("");
  const [isLoadingUser, setIsLoadingUser] = useState(true);

  // Dashboard state
  const [reminders, setReminders] = useState<any[]>([]);
  const [isLoadingReminders, setIsLoadingReminders] = useState(false);
  const [activeTab, setActiveTab] = useState<"active" | "inactive" | "all">("active");

  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingReminder, setEditingReminder] = useState<ReminderData | null>(null);

  // Push notifications state
  const [pushStatus, setPushStatus] = useState<{
    supported: boolean;
    permission: NotificationPermission;
    message: string | null;
    isSubscribing: boolean;
    isTesting: boolean;
  }>({
    supported: false,
    permission: "default",
    message: null,
    isSubscribing: false,
    isTesting: false,
  });

  // Check localStorage on mount
  useEffect(() => {
    const savedName = localStorage.getItem("reminderAppUser");
    if (savedName && savedName.trim()) {
      setUserName(savedName.trim());
    }
    setIsLoadingUser(false);
  }, []);

  // Fetch reminders for current user
  const fetchReminders = useCallback(async (user: string) => {
    setIsLoadingReminders(true);
    try {
      const res = await fetch(`/api/reminders?userName=${encodeURIComponent(user)}`);
      if (res.ok) {
        const data = await res.json();
        setReminders(data.reminders || []);
      }
    } catch (err) {
      console.error("Failed to fetch reminders:", err);
    } finally {
      setIsLoadingReminders(false);
    }
  }, []);

  // Initialize push notification subscription on dashboard load
  const initPushNotifications = useCallback(async (user: string) => {
    const support = await checkPushSupport();
    setPushStatus((prev) => ({
      ...prev,
      supported: support.supported,
      permission: support.permission,
    }));

    if (support.supported && Notification.permission === "granted") {
      setPushStatus((prev) => ({ ...prev, isSubscribing: true }));
      const result = await registerAndSubscribePush(user);
      setPushStatus((prev) => ({
        ...prev,
        isSubscribing: false,
        message: result.success ? "Push notifications active" : result.message,
      }));
    }
  }, []);

  useEffect(() => {
    if (userName) {
      fetchReminders(userName);
      initPushNotifications(userName);

      // Auto-poll reminders list every 10 seconds to keep nextTriggerAt status fresh
      const interval = setInterval(() => {
        fetchReminders(userName);
      }, 10000);

      return () => clearInterval(interval);
    }
  }, [userName, fetchReminders, initPushNotifications]);

  const handleCheckRemindersNow = async () => {
    try {
      await fetch("/api/cron/check-reminders");
      if (userName) {
        await fetchReminders(userName);
      }
    } catch (err) {
      console.error("Error triggering reminder check:", err);
    }
  };

  // Handle Name Submission
  const handleNameSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (nameInput.trim()) {
      const trimmed = nameInput.trim();
      localStorage.setItem("reminderAppUser", trimmed);
      setUserName(trimmed);
    }
  };

  // Handle Logout / Clear Name
  const handleSwitchUser = () => {
    localStorage.removeItem("reminderAppUser");
    setUserName(null);
    setNameInput("");
    setReminders([]);
  };

  // Subscribe to Push manually
  const handleEnablePush = async () => {
    if (!userName) return;
    setPushStatus((prev) => ({ ...prev, isSubscribing: true, message: null }));
    const result = await registerAndSubscribePush(userName);
    const support = await checkPushSupport();
    setPushStatus((prev) => ({
      ...prev,
      supported: support.supported,
      permission: support.permission,
      isSubscribing: false,
      message: result.message,
    }));
  };

  // Send Test Push
  const handleSendTestPush = async () => {
    if (!userName) return;
    setPushStatus((prev) => ({ ...prev, isTesting: true, message: null }));
    try {
      const res = await fetch("/api/push/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userName }),
      });
      const data = await res.json();
      if (res.ok) {
        setPushStatus((prev) => ({ ...prev, isTesting: false, message: data.message || "Test push sent!" }));
      } else {
        setPushStatus((prev) => ({ ...prev, isTesting: false, message: data.error || "Test push failed." }));
      }
    } catch (err: any) {
      setPushStatus((prev) => ({ ...prev, isTesting: false, message: "Failed to request test push." }));
    }
  };

  // CRUD handlers
  const handleSaveReminder = async (data: ReminderData) => {
    if (!userName) return;

    if (data.id) {
      // Update
      const res = await fetch(`/api/reminders/${data.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userName,
          ...data,
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to update reminder");
      }
    } else {
      // Create
      const res = await fetch("/api/reminders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userName,
          ...data,
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to create reminder");
      }
    }

    await fetchReminders(userName);
  };

  const handleDeleteReminder = async (id: string) => {
    if (!userName) return;
    if (!confirm("Are you sure you want to delete this reminder?")) return;

    try {
      const res = await fetch(`/api/reminders/${id}?userName=${encodeURIComponent(userName)}`, {
        method: "DELETE",
      });
      if (res.ok) {
        fetchReminders(userName);
      }
    } catch (err) {
      console.error("Delete reminder error:", err);
    }
  };

  const handleToggleActive = async (reminder: any) => {
    if (!userName) return;

    try {
      const res = await fetch(`/api/reminders/${reminder.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userName,
          isActive: !reminder.isActive,
        }),
      });
      if (res.ok) {
        fetchReminders(userName);
      }
    } catch (err) {
      console.error("Toggle active error:", err);
    }
  };

  // Format recurrence label
  const formatRecurrence = (type: string, interval?: number | null) => {
    switch (type) {
      case "once":
        return "Once";
      case "every_n_minutes":
        return `Every ${interval || 1} min`;
      case "hourly":
        return "Hourly";
      case "daily":
        return "Daily";
      case "weekly":
        return "Weekly";
      case "monthly":
        return "Monthly";
      case "yearly":
        return "Yearly";
      case "specific_date":
        return "Specific Date";
      default:
        return type;
    }
  };

  if (isLoadingUser) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-50">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-600 border-t-transparent"></div>
      </div>
    );
  }

  // -------------------------------------------------------------
  // View 1: Name-Only Identity Entry Screen
  // -------------------------------------------------------------
  if (!userName) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-indigo-50 via-slate-50 to-slate-100 p-4">
        <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-xl border border-slate-100 transition-all">
          <div className="text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-lg shadow-indigo-600/30">
              <Bell className="h-7 w-7" />
            </div>
            <h1 className="mt-5 text-2xl font-bold tracking-tight text-slate-900">
              Welcome to RemindMe
            </h1>
            <p className="mt-2 text-sm text-slate-500">
              Please enter your name to access your notification dashboard.
            </p>
          </div>

          <form onSubmit={handleNameSubmit} className="mt-8 space-y-4">
            <div>
              <label htmlFor="name" className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                Your Name
              </label>
              <div className="relative">
                <input
                  id="name"
                  type="text"
                  placeholder="e.g. Alex, Jordan, Sam"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-4 py-3 pl-11 text-base text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  autoFocus
                  required
                />
                <User className="absolute left-3.5 top-3.5 h-5 w-5 text-slate-400" />
              </div>
            </div>

            <button
              type="submit"
              className="w-full rounded-xl bg-indigo-600 py-3 font-semibold text-white shadow-lg shadow-indigo-600/25 hover:bg-indigo-700 active:scale-[0.98] transition-all"
            >
              Continue to Dashboard
            </button>
          </form>
        </div>
      </main>
    );
  }

  // Filtered reminders
  const filteredReminders = reminders.filter((r) => {
    if (activeTab === "active") return r.isActive;
    if (activeTab === "inactive") return !r.isActive;
    return true;
  });

  // -------------------------------------------------------------
  // View 2: Main Dashboard View
  // -------------------------------------------------------------
  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-white/80 backdrop-blur-md border-b border-slate-200">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center space-x-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-md shadow-indigo-600/20">
              <Bell className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900">
                Hi, {userName}!
              </h1>
              <p className="text-xs text-slate-500">Your Reminder Dashboard</p>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={handleCheckRemindersNow}
              title="Run Scheduler Check Now"
              className="inline-flex items-center space-x-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 active:scale-[0.98] transition-all"
            >
              <RotateCw className="h-3.5 w-3.5 text-indigo-600" />
              <span className="hidden sm:inline">Check Now</span>
            </button>

            <button
              onClick={() => {
                setEditingReminder(null);
                setIsModalOpen(true);
              }}
              className="inline-flex items-center space-x-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-md shadow-indigo-600/20 hover:bg-indigo-700 active:scale-[0.98] transition-all"
            >
              <Plus className="h-4 w-4" />
              <span className="hidden sm:inline">New Reminder</span>
            </button>

            <button
              onClick={handleSwitchUser}
              title="Switch identity"
              className="inline-flex items-center space-x-1 rounded-xl border border-slate-300 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 transition-all"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Switch User</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        {/* Push Notification Setup Banner */}
        <div className="mb-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-start space-x-3">
              <div className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${pushStatus.permission === 'granted' ? 'bg-emerald-100 text-emerald-600' : 'bg-amber-100 text-amber-600'}`}>
                {pushStatus.permission === "granted" ? <Bell className="h-5 w-5" /> : <BellOff className="h-5 w-5" />}
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Web Push Notifications
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {pushStatus.permission === "granted"
                    ? "OS-level desktop/mobile push notifications are enabled for this browser."
                    : "Enable notifications so you never miss a reminder."}
                </p>
                {pushStatus.message && (
                  <p className="text-xs font-medium text-indigo-600 mt-1">
                    {pushStatus.message}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center space-x-2 shrink-0">
              {pushStatus.permission !== "granted" && (
                <button
                  onClick={handleEnablePush}
                  disabled={pushStatus.isSubscribing}
                  className="rounded-xl bg-indigo-50 px-4 py-2 text-xs font-semibold text-indigo-600 hover:bg-indigo-100 border border-indigo-200 transition-all disabled:opacity-50"
                >
                  {pushStatus.isSubscribing ? "Enabling..." : "Enable Push Notifications"}
                </button>
              )}

              {pushStatus.permission === "granted" && (
                <button
                  onClick={handleSendTestPush}
                  disabled={pushStatus.isTesting}
                  className="inline-flex items-center space-x-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-all disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>{pushStatus.isTesting ? "Sending..." : "Test Push"}</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Filter Tabs & Counter */}
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center space-x-1 rounded-xl bg-slate-200/60 p-1 text-xs font-medium">
            <button
              onClick={() => setActiveTab("active")}
              className={`rounded-lg px-3 py-1.5 transition-all ${activeTab === "active" ? "bg-white text-indigo-600 shadow-sm font-semibold" : "text-slate-600 hover:text-slate-900"}`}
            >
              Active ({reminders.filter((r) => r.isActive).length})
            </button>
            <button
              onClick={() => setActiveTab("inactive")}
              className={`rounded-lg px-3 py-1.5 transition-all ${activeTab === "inactive" ? "bg-white text-indigo-600 shadow-sm font-semibold" : "text-slate-600 hover:text-slate-900"}`}
            >
              Inactive ({reminders.filter((r) => !r.isActive).length})
            </button>
            <button
              onClick={() => setActiveTab("all")}
              className={`rounded-lg px-3 py-1.5 transition-all ${activeTab === "all" ? "bg-white text-indigo-600 shadow-sm font-semibold" : "text-slate-600 hover:text-slate-900"}`}
            >
              All ({reminders.length})
            </button>
          </div>

          <p className="text-xs text-slate-500">
            Timestamps are automatically localized to your browser.
          </p>
        </div>

        {/* Reminders List */}
        {isLoadingReminders ? (
          <div className="flex justify-center py-16">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-600 border-t-transparent"></div>
          </div>
        ) : filteredReminders.length === 0 ? (
          <div className="rounded-2xl border-2 border-dashed border-slate-200 bg-white p-12 text-center">
            <Sparkles className="mx-auto h-10 w-10 text-slate-300" />
            <h3 className="mt-3 text-sm font-bold text-slate-800">
              No reminders found
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              {activeTab === "active"
                ? "You have no active reminders scheduled."
                : "No reminders in this category."}
            </p>
            <button
              onClick={() => {
                setEditingReminder(null);
                setIsModalOpen(true);
              }}
              className="mt-4 inline-flex items-center space-x-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-md shadow-indigo-600/20 hover:bg-indigo-700 transition-all"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Create First Reminder</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {filteredReminders.map((reminder) => {
              const triggerDate = new Date(reminder.nextTriggerAt);
              const isPast = triggerDate.getTime() < Date.now();

              return (
                <div
                  key={reminder.id}
                  className={`group relative flex flex-col justify-between rounded-2xl border p-5 transition-all ${
                    reminder.isActive
                      ? "border-slate-200 bg-white shadow-sm hover:border-indigo-200 hover:shadow-md"
                      : "border-slate-200 bg-slate-100/70 opacity-75"
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between">
                      <h3 className={`text-base font-bold ${reminder.isActive ? "text-slate-900" : "text-slate-600 line-through"}`}>
                        {reminder.title}
                      </h3>
                      <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        reminder.isActive
                          ? "bg-indigo-50 text-indigo-700 border border-indigo-100"
                          : "bg-slate-200 text-slate-600"
                      }`}>
                        {formatRecurrence(reminder.recurrenceType, reminder.intervalValue)}
                      </span>
                    </div>

                    {reminder.details && (
                      <p className="mt-2 text-xs text-slate-600 whitespace-pre-wrap">
                        {reminder.details}
                      </p>
                    )}
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                    <div className="flex items-center space-x-1.5 text-xs">
                      <Clock className={`h-3.5 w-3.5 ${isPast && reminder.isActive ? "text-amber-500" : "text-slate-400"}`} />
                      <span className={`${isPast && reminder.isActive ? "font-semibold text-amber-600" : "text-slate-500"}`}>
                        {triggerDate.toLocaleString(undefined, {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })}
                      </span>
                    </div>

                    <div className="flex items-center space-x-1">
                      <button
                        onClick={() => handleToggleActive(reminder)}
                        title={reminder.isActive ? "Deactivate" : "Activate"}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-all"
                      >
                        {reminder.isActive ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                        ) : (
                          <AlertCircle className="h-4 w-4 text-slate-400" />
                        )}
                      </button>

                      <button
                        onClick={() => {
                          setEditingReminder(reminder);
                          setIsModalOpen(true);
                        }}
                        title="Edit"
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-indigo-600 transition-all"
                      >
                        <Edit className="h-4 w-4" />
                      </button>

                      <button
                        onClick={() => handleDeleteReminder(reminder.id)}
                        title="Delete"
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 transition-all"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Reminder Create/Edit Modal */}
      <ReminderModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingReminder(null);
        }}
        onSave={handleSaveReminder}
        initialData={editingReminder}
      />
    </div>
  );
}
