"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, MessageSquare, Trash2, UserPlus } from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ConfirmDialog, type ConfirmState } from "@/components/ui/confirm-dialog";
import { formatTime12h, getDayName } from "@/lib/utils";

interface AffiliationRow {
  id: string;
  teacher_id: string;
  status: "active" | "pending";
  full_name: string;
  email: string;
  phone: string | null;
  subject: string | null;
}

interface TeacherClassSlot {
  id: string;
  teacher_id: string;
  title: string;
  subject: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  hall_name: string;
}

interface TeacherNotice {
  id: string;
  title: string;
  content: string;
  sender_name: string;
  created_at: string;
}

export function TeachersManager({
  instituteId,
  affiliations,
  teacherClasses,
  teacherNotes,
}: {
  instituteId: string;
  affiliations: AffiliationRow[];
  teacherClasses: TeacherClassSlot[];
  teacherNotes: TeacherNotice[];
}) {
  const router = useRouter();
  const [inviteEmail, setInviteEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    setLoading(true);
    const res = await fetch("/api/institute/invite-teacher", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ instituteId, email: inviteEmail.trim() }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg({ type: "err", text: data.error ?? "Failed to invite teacher" });
    } else {
      setMsg({ type: "ok", text: `Added ${data.teacherName} to institute.` });
      setInviteEmail("");
      router.refresh();
    }
    setLoading(false);
  }

  async function approveTeacher(affiliationId: string) {
    const supabase = createClient();
    await supabase
      .from("institute_teachers")
      .update({ status: "active" })
      .eq("id", affiliationId);
    router.refresh();
  }

  async function removeTeacher(affiliationId: string, fullName: string) {
    const supabase = createClient();
    const { error } = await supabase
      .from("institute_teachers")
      .delete()
      .eq("id", affiliationId);
    if (error) {
      setMsg({ type: "err", text: error.message });
    } else {
      setMsg({ type: "ok", text: `Removed ${fullName} from institute.` });
    }
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <ConfirmDialog
        state={confirmState}
        onClose={() => setConfirmState(null)}
      />
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
          Teachers, Timetables & Special Notes
        </h1>
        <p className="text-xs text-[#475569]">
          Invite or approve teachers, inspect all teacher schedules, and read
          notes sent directly by teachers.
        </p>
      </div>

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

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Invite / Add Teacher</CardTitle>
            <CardDescription>
              Add a registered teacher account by email
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <form onSubmit={handleInvite} className="flex gap-2">
              <Input
                type="email"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="teacher@domain.com"
                required
              />
              <Button type="submit" disabled={loading}>
                <UserPlus className="h-4 w-4" />
                {loading ? "..." : "Add"}
              </Button>
            </form>

            <div className="divide-y divide-[#E2E8F0]">
              {affiliations.length === 0 ? (
                <p className="py-4 text-center text-xs text-[#475569]">
                  No teachers affiliated yet.
                </p>
              ) : (
                affiliations.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between py-3 first:pt-0 last:pb-0"
                  >
                    <div>
                      <p className="text-sm font-medium text-[#0F172A]">
                        {t.full_name}
                      </p>
                      <p className="text-xs text-[#475569]">
                        {t.email}
                        {t.subject ? ` • Subject: ${t.subject}` : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {t.status === "pending" ? (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => approveTeacher(t.id)}
                        >
                          <Check className="h-3.5 w-3.5" /> Approve
                        </Button>
                      ) : (
                        <Badge variant="emerald">Active</Badge>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          setConfirmState({
                            title: "Remove Teacher?",
                            description: `Are you sure you want to remove ${t.full_name} from your institute?`,
                            confirmLabel: "Yes, Remove Teacher",
                            variant: "danger",
                            onConfirm: () => removeTeacher(t.id, t.full_name),
                          })
                        }
                        title="Remove teacher from institute"
                        className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>

        <div className="space-y-6 lg:col-span-7">
          <Card>
            <CardHeader>
              <CardTitle>All Teachers&apos; Timetables</CardTitle>
              <CardDescription>
                Consolidated weekly schedule across all affiliated lecturers
              </CardDescription>
            </CardHeader>
            <CardContent className="divide-y divide-[#E2E8F0]">
              {affiliations.filter((a) => a.status === "active").length === 0 ? (
                <p className="py-4 text-center text-xs text-[#475569]">
                  No active teachers to display.
                </p>
              ) : (
                affiliations
                  .filter((a) => a.status === "active")
                  .map((t) => {
                    const slots = teacherClasses.filter(
                      (c) => c.teacher_id === t.teacher_id
                    );
                    return (
                      <div key={t.id} className="py-3 first:pt-0 last:pb-0">
                        <p className="text-sm font-semibold text-[#0F172A]">
                          {t.full_name}
                        </p>
                        {slots.length === 0 ? (
                          <p className="mt-1 text-xs text-slate-400">
                            No classes assigned yet
                          </p>
                        ) : (
                          <div className="mt-2 grid gap-2 sm:grid-cols-2">
                            {slots.map((s) => (
                              <div
                                key={s.id}
                                className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-2.5 text-xs"
                              >
                                <p className="font-medium text-[#0F172A]">
                                  {s.title}
                                </p>
                                <p className="text-[#475569]">
                                  {getDayName(s.day_of_week)} •{" "}
                                  <span className="font-mono-num">
                                    {formatTime12h(s.start_time)}–
                                    {formatTime12h(s.end_time)}
                                  </span>{" "}
                                  • {s.hall_name}
                                </p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Special Notes from Teachers</CardTitle>
                  <CardDescription>
                    Direct operational notes addressed to institute administration
                  </CardDescription>
                </div>
                <MessageSquare className="h-4 w-4 text-slate-400" />
              </div>
            </CardHeader>
            <CardContent className="divide-y divide-[#E2E8F0]">
              {teacherNotes.length === 0 ? (
                <p className="py-4 text-center text-xs text-[#475569]">
                  No special notes received from teachers yet.
                </p>
              ) : (
                teacherNotes.map((n) => (
                  <div key={n.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-medium text-[#0F172A]">
                        {n.title}
                      </p>
                      <span className="text-[11px] text-slate-400">
                        {new Date(n.created_at).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[#475569]">{n.content}</p>
                    <p className="mt-1 text-[11px] font-medium text-[#4F46E5]">
                      From: {n.sender_name}
                    </p>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
