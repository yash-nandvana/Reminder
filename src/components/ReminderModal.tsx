"use client";

import React, { useState, useEffect } from "react";
import { X } from "lucide-react";

export interface ReminderData {
  id?: string;
  title: string;
  details?: string | null;
  recurrenceType: "once" | "every_n_minutes" | "hourly" | "daily" | "weekly" | "monthly" | "yearly" | "specific_date";
  intervalValue?: number | null;
  nextTriggerAt: string;
  isActive?: boolean;
}

interface ReminderModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (reminder: ReminderData) => Promise<void>;
  initialData?: ReminderData | null;
}

function toLocalDatetimeString(dateInput: Date | string): string {
  const d = new Date(dateInput);
  if (isNaN(d.getTime())) {
    const now = new Date(Date.now() + 5 * 60 * 1000);
    return toLocalDatetimeString(now);
  }
  const pad = (n: number) => n.toString().padStart(2, "0");
  const year = d.getFullYear();
  const month = pad(d.getMonth() + 1);
  const day = pad(d.getDate());
  const hours = pad(d.getHours());
  const minutes = pad(d.getMinutes());
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

export default function ReminderModal({
  isOpen,
  onClose,
  onSave,
  initialData,
}: ReminderModalProps) {
  const [title, setTitle] = useState("");
  const [details, setDetails] = useState("");
  const [recurrenceType, setRecurrenceType] = useState<ReminderData["recurrenceType"]>("once");
  const [intervalValue, setIntervalValue] = useState<number>(15);
  const [nextTriggerAt, setNextTriggerAt] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialData) {
      setTitle(initialData.title || "");
      setDetails(initialData.details || "");
      setRecurrenceType(initialData.recurrenceType || "once");
      setIntervalValue(initialData.intervalValue || 15);
      setNextTriggerAt(toLocalDatetimeString(initialData.nextTriggerAt));
    } else {
      setTitle("");
      setDetails("");
      setRecurrenceType("once");
      setIntervalValue(15);
      const defaultTime = new Date(Date.now() + 5 * 60 * 1000);
      setNextTriggerAt(toLocalDatetimeString(defaultTime));
    }
    setError(null);
  }, [initialData, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!title.trim()) {
      setError("Please enter a reminder title.");
      return;
    }

    if (recurrenceType === "every_n_minutes" && (!intervalValue || intervalValue <= 0)) {
      setError("Please enter a valid positive interval in minutes.");
      return;
    }

    if (!nextTriggerAt) {
      setError("Please select a trigger date and time.");
      return;
    }

    const triggerDate = new Date(nextTriggerAt);
    if (isNaN(triggerDate.getTime())) {
      setError("Invalid date selection.");
      return;
    }

    try {
      setIsSubmitting(true);
      await onSave({
        id: initialData?.id,
        title: title.trim(),
        details: details.trim() || null,
        recurrenceType,
        intervalValue: recurrenceType === "every_n_minutes" ? Number(intervalValue) : null,
        nextTriggerAt: triggerDate.toISOString(),
      });
      onClose();
    } catch (err: any) {
      setError(err.message || "Failed to save reminder.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl border border-slate-200">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <h2 className="text-xl font-bold text-slate-800">
            {initialData ? "Edit Reminder" : "Create New Reminder"}
          </h2>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {error && (
            <div className="rounded-lg bg-red-50 p-3 text-sm text-red-600 border border-red-200">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Title <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              placeholder="e.g., Pay utility bill, Doctor appointment..."
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Details / Notes
            </label>
            <textarea
              rows={3}
              placeholder="Add optional notes or descriptions..."
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                Recurrence Type
              </label>
              <select
                value={recurrenceType}
                onChange={(e) =>
                  setRecurrenceType(e.target.value as ReminderData["recurrenceType"])
                }
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              >
                <option value="once">Once</option>
                <option value="every_n_minutes">Every N Minutes</option>
                <option value="hourly">Hourly</option>
                <option value="daily">Daily</option>
                <option value="weekly">Weekly (Recurring)</option>
                <option value="monthly">Monthly (Recurring)</option>
                <option value="yearly">Yearly (Recurring)</option>
                <option value="specific_date">Specific Date</option>
              </select>
            </div>

            {recurrenceType === "every_n_minutes" && (
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  Interval (Minutes) <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  min="1"
                  placeholder="15"
                  value={intervalValue}
                  onChange={(e) => setIntervalValue(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  required
                />
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Start Date & Time <span className="text-red-500">*</span>
            </label>
            <input
              type="datetime-local"
              value={nextTriggerAt}
              onChange={(e) => setNextTriggerAt(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              required
            />
            <p className="mt-1 text-xs text-slate-500">
              Selected in your local browser timezone.
            </p>
          </div>

          <div className="mt-6 flex justify-end space-x-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-xl bg-indigo-600 px-5 py-2 text-sm font-medium text-white shadow-md shadow-indigo-600/20 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:opacity-50 transition-all"
            >
              {isSubmitting ? "Saving..." : initialData ? "Update Reminder" : "Create Reminder"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
