"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Building2,
  Calendar,
  Check,
  Clock,
  MapPin,
  Megaphone,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input, Select, Textarea } from "@/components/ui/input";
import { ConfirmDialog, type ConfirmState } from "@/components/ui/confirm-dialog";
import { formatTime12h } from "@/lib/utils";

export interface EventPostItem {
  id: string;
  institute_id: string;
  institute_name: string;
  title: string;
  content: string;
  event_date: string | null;
  event_time: string | null;
  location: string | null;
  category: string;
  created_at: string;
  updated_at: string;
}

export function EventsFeed({
  canManage,
  instituteId,
  instituteName,
  events,
  tableMissing,
}: {
  canManage: boolean;
  instituteId?: string;
  instituteName?: string;
  events: EventPostItem[];
  tableMissing?: boolean;
}) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [eventTime, setEventTime] = useState("");
  const [location, setLocation] = useState("");
  const [category, setCategory] = useState("Special Event");
  const [posting, setPosting] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editContent, setEditContent] = useState("");
  const [editDate, setEditDate] = useState("");
  const [editTime, setEditTime] = useState("");
  const [editLocation, setEditLocation] = useState("");
  const [editCategory, setEditCategory] = useState("Special Event");
  const [savingEdit, setSavingEdit] = useState(false);
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);

  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  async function handleCreatePost(e: React.FormEvent) {
    e.preventDefault();
    if (!instituteId) return;
    setPosting(true);
    setMsg(null);

    const res = await fetch("/api/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        instituteId,
        title,
        content,
        eventDate: eventDate || null,
        eventTime: eventTime || null,
        location: location || null,
        category,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg({ type: "err", text: data.error ?? "Failed to publish event." });
    } else {
      setMsg({ type: "ok", text: "Special event post published to everyone!" });
      setTitle("");
      setContent("");
      setEventDate("");
      setEventTime("");
      setLocation("");
      router.refresh();
    }
    setPosting(false);
  }

  function startEdit(ev: EventPostItem) {
    setEditingId(ev.id);
    setEditTitle(ev.title);
    setEditContent(ev.content);
    setEditDate(ev.event_date ?? "");
    setEditTime(ev.event_time ? ev.event_time.slice(0, 5) : "");
    setEditLocation(ev.location ?? "");
    setEditCategory(ev.category || "Special Event");
    setMsg(null);
  }

  async function saveEdit(id: string) {
    setSavingEdit(true);
    setMsg(null);
    const res = await fetch("/api/events", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id,
        title: editTitle,
        content: editContent,
        eventDate: editDate || null,
        eventTime: editTime || null,
        location: editLocation || null,
        category: editCategory,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg({ type: "err", text: data.error ?? "Failed to update event." });
    } else {
      setMsg({ type: "ok", text: "Event post updated." });
      setEditingId(null);
      router.refresh();
    }
    setSavingEdit(false);
  }

  async function removePost(id: string) {
    setMsg(null);
    const res = await fetch(`/api/events?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg({ type: "err", text: data.error ?? "Failed to remove event." });
    } else {
      setMsg({ type: "ok", text: "Event post removed." });
      router.refresh();
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <ConfirmDialog
        state={confirmState}
        onClose={() => setConfirmState(null)}
      />
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
          Special Events & Announcements
        </h1>
        <p className="text-xs text-[#475569]">
          {canManage
            ? `Publish, update, or remove special event posts for everyone at ${
                instituteName ?? "your institute"
              }.`
            : "Special events, seminars, and announcements from the institutes you joined."}
        </p>
      </div>

      {tableMissing && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800">
          The <code>institute_events</code> table is not initialized yet in
          Supabase. Run the updated <code>supabase/schema.sql</code> in
          Supabase SQL Editor to enable Special Events.
        </div>
      )}

      {msg && (
        <div
          className={`rounded-lg border px-4 py-2.5 text-xs ${
            msg.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
              : "border-rose-200 bg-rose-50 text-rose-700"
          }`}
        >
          {msg.text}
        </div>
      )}

      {/* Create Post Composer (Institute Admin Only) */}
      {canManage && instituteId && (
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Megaphone className="h-4 w-4 text-[#4F46E5]" />
              <CardTitle>Create a Special Event Post</CardTitle>
            </div>
            <CardDescription>
              Visible to all teachers and students joined at {instituteName}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreatePost} className="space-y-3.5">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium">
                    Event Headline
                  </label>
                  <Input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Annual Science Seminar & Award Ceremony 2026"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">
                    Category
                  </label>
                  <Select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                  >
                    <option value="Special Event">Special Event</option>
                    <option value="Seminar">Seminar</option>
                    <option value="Workshop">Workshop</option>
                    <option value="Prize Giving">Prize Giving</option>
                    <option value="Holiday Notice">Holiday Notice</option>
                  </Select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium">
                  Post Details
                </label>
                <Textarea
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Share full event agenda, dress code, special guests, or instructions..."
                  className="min-h-[110px]"
                  required
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-medium">
                    Event Date (optional)
                  </label>
                  <Input
                    type="date"
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">
                    Start Time (optional)
                  </label>
                  <Input
                    type="time"
                    value={eventTime}
                    onChange={(e) => setEventTime(e.target.value)}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">
                    Venue / Hall (optional)
                  </label>
                  <Input
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="Main Auditorium / Hall 01"
                  />
                </div>
              </div>

              <Button type="submit" disabled={posting}>
                <Plus className="h-4 w-4" />
                {posting ? "Publishing..." : "Publish Event Post"}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Large Social-Media-Style Event Feed */}
      <div className="space-y-5">
        {events.length === 0 ? (
          <Card className="p-12 text-center">
            <Megaphone className="mx-auto h-10 w-10 text-slate-300" />
            <h2 className="mt-3 text-base font-semibold text-[#0F172A]">
              No special events posted yet
            </h2>
            <p className="mt-1 text-xs text-[#475569]">
              {canManage
                ? "Publish your first special event above to notify everyone in your institute."
                : "When your institute publishes a special event, it will appear here as a full post."}
            </p>
          </Card>
        ) : (
          events.map((ev) => {
            const isEditing = editingId === ev.id;
            return (
              <Card key={ev.id} className="overflow-hidden">
                {/* Social Post Header */}
                <div className="flex items-start justify-between gap-3 border-b border-[#E2E8F0] px-6 py-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-violet-600 via-blue-600 to-amber-500 text-white shadow-xs">
                      <Building2 className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-bold text-[#0F172A]">
                          {ev.institute_name}
                        </p>
                        <Badge variant="amber">{ev.category}</Badge>
                      </div>
                      <p className="text-xs text-[#475569]">
                        Posted{" "}
                        {new Date(ev.created_at).toLocaleString([], {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })}
                        {ev.updated_at !== ev.created_at ? " • Edited" : ""}
                      </p>
                    </div>
                  </div>

                  {canManage && !isEditing && (
                    <div className="flex items-center gap-1">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => startEdit(ev)}
                        title="Edit event post"
                      >
                        <Pencil className="h-3.5 w-3.5" /> Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          setConfirmState({
                            title: "Remove Event Post?",
                            description: `Are you sure you want to remove "${ev.title}"?`,
                            confirmLabel: "Yes, Remove Post",
                            variant: "danger",
                            onConfirm: () => removePost(ev.id),
                          })
                        }
                        className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                        title="Remove event post"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Remove
                      </Button>
                    </div>
                  )}
                </div>

                {/* Social Post Body */}
                <CardContent className="p-6">
                  {isEditing ? (
                    <div className="space-y-3.5">
                      <div className="grid gap-3 sm:grid-cols-3">
                        <Input
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          className="sm:col-span-2"
                          placeholder="Event headline"
                        />
                        <Select
                          value={editCategory}
                          onChange={(e) => setEditCategory(e.target.value)}
                        >
                          <option value="Special Event">Special Event</option>
                          <option value="Seminar">Seminar</option>
                          <option value="Workshop">Workshop</option>
                          <option value="Prize Giving">Prize Giving</option>
                          <option value="Holiday Notice">Holiday Notice</option>
                        </Select>
                      </div>
                      <Textarea
                        value={editContent}
                        onChange={(e) => setEditContent(e.target.value)}
                        className="min-h-[110px]"
                      />
                      <div className="grid gap-3 sm:grid-cols-3">
                        <Input
                          type="date"
                          value={editDate}
                          onChange={(e) => setEditDate(e.target.value)}
                        />
                        <Input
                          type="time"
                          value={editTime}
                          onChange={(e) => setEditTime(e.target.value)}
                        />
                        <Input
                          value={editLocation}
                          onChange={(e) => setEditLocation(e.target.value)}
                          placeholder="Venue / Hall"
                        />
                      </div>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          onClick={() => saveEdit(ev.id)}
                          disabled={savingEdit}
                        >
                          <Check className="h-3.5 w-3.5" />
                          {savingEdit ? "Saving..." : "Save Changes"}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setEditingId(null)}
                        >
                          <X className="h-3.5 w-3.5" /> Cancel
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <h2 className="text-xl font-bold tracking-tight text-[#0F172A]">
                        {ev.title}
                      </h2>
                      <p className="whitespace-pre-line text-sm leading-relaxed text-[#0F172A]">
                        {ev.content}
                      </p>

                      {(ev.event_date || ev.event_time || ev.location) && (
                        <div className="flex flex-wrap gap-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-xs">
                          {ev.event_date && (
                            <span className="inline-flex items-center gap-1.5 font-medium text-[#0F172A]">
                              <Calendar className="h-4 w-4 text-[#4F46E5]" />
                              <span className="font-mono-num">
                                {ev.event_date}
                              </span>
                            </span>
                          )}
                          {ev.event_time && (
                            <span className="inline-flex items-center gap-1.5 font-medium text-[#0F172A]">
                              <Clock className="h-4 w-4 text-[#4F46E5]" />
                              <span className="font-mono-num">
                                {formatTime12h(ev.event_time)}
                              </span>
                            </span>
                          )}
                          {ev.location && (
                            <span className="inline-flex items-center gap-1.5 font-medium text-[#0F172A]">
                              <MapPin className="h-4 w-4 text-[#4F46E5]" />
                              {ev.location}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
}
