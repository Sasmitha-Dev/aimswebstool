"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Bell, Trash2, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface NotificationItem {
  id: string;
  kind: "notice" | "reminder";
  title: string;
  content: string;
  meta: string;
  createdAt: string;
  canDelete: boolean;
}

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/notifications", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setItems(data.items ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  async function removeNotice(id: string) {
    const res = await fetch(`/api/notifications?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setItems((prev) => prev.filter((item) => item.id !== id));
    }
  }

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) loadNotifications();
        }}
        aria-label="Notifications"
        title="Notifications & Notices"
        className="relative inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#475569] transition-all duration-200 hover:bg-slate-100 hover:text-[#0F172A] cursor-pointer"
      >
        <Bell className="h-4 w-4" />
        {items.length > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-500 px-1 font-mono-num text-[10px] font-bold text-slate-950">
            {items.length > 9 ? "9+" : items.length}
          </span>
        )}
      </button>

      {open && (
        <div className="aims-panel-in fixed inset-x-3 top-16 sm:inset-x-auto sm:top-auto sm:absolute sm:right-0 sm:mt-2 sm:w-96 overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-xl z-50">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-[#0F172A]">
                Notifications & Notices
              </span>
              <Badge variant="indigo">{items.length}</Badge>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-[#0F172A] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="max-h-80 divide-y divide-[#E2E8F0] overflow-y-auto">
            {loading && items.length === 0 ? (
              <p className="p-6 text-center text-xs text-[#475569]">
                Loading notifications...
              </p>
            ) : items.length === 0 ? (
              <p className="p-6 text-center text-xs text-[#475569]">
                You&apos;re all caught up. No notices or reminders yet.
              </p>
            ) : (
              items.map((item) => (
                <div
                  key={item.id}
                  className="p-3.5 transition-colors hover:bg-slate-50"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="truncate text-xs font-semibold text-[#0F172A]">
                          {item.title}
                        </p>
                        <Badge
                          variant={
                            item.kind === "reminder" ? "amber" : "indigo"
                          }
                        >
                          {item.kind === "reminder" ? "Reminder" : "Notice"}
                        </Badge>
                      </div>
                      <p className="mt-1 text-xs text-[#475569] line-clamp-3">
                        {item.content}
                      </p>
                      <p className="mt-1 text-[11px] text-slate-400">
                        {item.meta} •{" "}
                        {new Date(item.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                    {item.canDelete && (
                      <button
                        type="button"
                        onClick={() => removeNotice(item.id)}
                        className="shrink-0 rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                        title="Remove notice"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
