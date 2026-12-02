"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, BookOpen, Calendar, CreditCard, Plus, QrCode, Trash2 } from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatCurrency, formatTime12h, getDayName } from "@/lib/utils";

interface AvailableClass {
  id: string;
  institute_id: string;
  institute_name: string;
  title: string;
  subject: string;
  teacher_name: string;
  day_of_week: number;
  start_time: string;
  monthly_fee: number;
}

interface ReminderRow {
  id: string;
  message: string;
  created_at: string;
}

interface NoticeRow {
  id: string;
  title: string;
  content: string;
  institute_name: string;
  created_at: string;
}

interface EnrolledClassItem {
  enrollmentId: string;
  classId: string;
  title: string;
  subject: string;
  instituteName: string;
  teacherName: string;
  dayOfWeek: number;
  startTime: string;
}

export function StudentOverview({
  studentId,
  qrToken,
  enrolledCount,
  instituteCount,
  unpaidCount,
  enrolledClasses,
  availableClasses,
  reminders,
  notices,
}: {
  studentId: string;
  qrToken: string;
  enrolledCount: number;
  instituteCount: number;
  unpaidCount: number;
  enrolledClasses: EnrolledClassItem[];
  availableClasses: AvailableClass[];
  reminders: ReminderRow[];
  notices: NoticeRow[];
}) {
  const router = useRouter();
  const [enrollingId, setEnrollingId] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [removedIds, setRemovedIds] = useState<Set<string>>(new Set());
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  const visibleEnrolledClasses = enrolledClasses.filter(
    (ec) => !removedIds.has(ec.enrollmentId)
  );

  async function unenrollFromClass(enrollmentId: string, title: string) {
    setRemovingId(enrollmentId);
    setMsg(null);
    const res = await fetch("/api/student/unenroll", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enrollmentId }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg({ type: "err", text: data.error ?? "Failed to remove class." });
    } else {
      setRemovedIds((prev) => new Set(prev).add(enrollmentId));
      setMsg({ type: "ok", text: `Removed "${title}" from your enrolled classes.` });
      router.refresh();
    }
    setRemovingId(null);
  }

  async function enrollInClass(cls: AvailableClass) {
    setEnrollingId(cls.id);
    setMsg(null);
    const supabase = createClient();

    // Ensure student row exists before enrolling
    await supabase
      .from("students")
      .upsert({ id: studentId }, { onConflict: "id", ignoreDuplicates: true });

    const { error } = await supabase.from("enrollments").insert({
      student_id: studentId,
      class_id: cls.id,
      institute_id: cls.institute_id,
      status: "active",
    });

    if (error) setMsg({ type: "err", text: error.message });
    else setMsg({ type: "ok", text: `Enrolled in ${cls.title} at ${cls.institute_name}.` });
    setEnrollingId(null);
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
            Student Portal
          </h1>
          <p className="text-xs text-[#475569]">
            Pass ID:{" "}
            <span className="font-mono-num font-semibold text-[#0F172A]">
              {qrToken}
            </span>
          </p>
        </div>
        <Link
          href="/dashboard/student/qr-pass"
          className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#4F46E5] px-4 text-sm font-medium text-white hover:bg-[#4338CA]"
        >
          <QrCode className="h-4 w-4" />
          Open My QR Pass
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#475569]">
                Enrolled Classes
              </span>
              <BookOpen className="h-4 w-4 text-slate-400" />
            </div>
            <p className="mt-2 font-mono-num text-2xl font-bold text-[#0F172A]">
              {enrolledCount}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#475569]">
                Institutes Attended
              </span>
              <Calendar className="h-4 w-4 text-slate-400" />
            </div>
            <p className="mt-2 font-mono-num text-2xl font-bold text-[#0F172A]">
              {instituteCount}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#475569]">
                Unpaid Fees This Month
              </span>
              <CreditCard className="h-4 w-4 text-slate-400" />
            </div>
            <p className="mt-2 font-mono-num text-2xl font-bold text-rose-700">
              {unpaidCount}
            </p>
          </CardContent>
        </Card>
      </div>

      {msg && (
        <div
          className={`rounded-lg border px-4 py-2 text-xs ${
            msg.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
              : "border-rose-200 bg-rose-50 text-rose-700"
          }`}
        >
          {msg.text}
        </div>
      )}

      {reminders.length > 0 && (
        <Card className="border-indigo-200 bg-indigo-50/40">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-[#4F46E5]" />
              <CardTitle>Upcoming 1-Hour Class Reminders</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="space-y-2">
            {reminders.map((r) => (
              <div
                key={r.id}
                className="rounded-lg border border-indigo-200 bg-white px-3 py-2 text-xs text-[#0F172A]"
              >
                {r.message}
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <Card>
            <CardHeader>
              <CardTitle>
                My Enrolled Classes ({visibleEnrolledClasses.length})
              </CardTitle>
              <CardDescription>
                Manage your active enrollments or remove a class from your
                profile
              </CardDescription>
            </CardHeader>
            <CardContent className="divide-y divide-[#E2E8F0]">
              {visibleEnrolledClasses.length === 0 ? (
                <p className="py-6 text-center text-xs text-[#475569]">
                  You are not enrolled in any classes yet.
                </p>
              ) : (
                visibleEnrolledClasses.map((ec) => (
                  <div
                    key={ec.enrollmentId}
                    className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-semibold text-[#0F172A]">
                          {ec.title}
                        </p>
                        <Badge variant="indigo">{ec.instituteName}</Badge>
                      </div>
                      <p className="mt-0.5 text-xs text-[#475569]">
                        {ec.subject} • {ec.teacherName} •{" "}
                        {getDayName(ec.dayOfWeek)}{" "}
                        <span className="font-mono-num">
                          {formatTime12h(ec.startTime)}
                        </span>
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        unenrollFromClass(ec.enrollmentId, ec.title)
                      }
                      disabled={removingId === ec.enrollmentId}
                      className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      {removingId === ec.enrollmentId ? "..." : "Remove"}
                    </Button>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Discover & Enroll in Classes</CardTitle>
              <CardDescription>
                Join classes from any teacher or institute on AIMS using your
                single student account
              </CardDescription>
            </CardHeader>
            <CardContent className="divide-y divide-[#E2E8F0]">
            {availableClasses.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#475569]">
                No new classes available to enroll right now.
              </p>
            ) : (
              availableClasses.map((cls) => (
                <div
                  key={cls.id}
                  className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold text-[#0F172A]">
                        {cls.title}
                      </p>
                      <Badge variant="neutral">{cls.institute_name}</Badge>
                    </div>
                    <p className="mt-0.5 text-xs text-[#475569]">
                      {cls.subject} • {cls.teacher_name} •{" "}
                      {getDayName(cls.day_of_week)}{" "}
                      <span className="font-mono-num">
                        {formatTime12h(cls.start_time)}
                      </span>
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono-num text-xs font-medium text-[#0F172A]">
                      {formatCurrency(cls.monthly_fee)}
                    </span>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => enrollInClass(cls)}
                      disabled={enrollingId === cls.id}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      {enrollingId === cls.id ? "..." : "Enroll"}
                    </Button>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
        </div>

        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Class & Institute Notices</CardTitle>
            <CardDescription>Updates from your teachers</CardDescription>
          </CardHeader>
          <CardContent className="divide-y divide-[#E2E8F0]">
            {notices.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#475569]">
                No notices yet.
              </p>
            ) : (
              notices.map((n) => (
                <div key={n.id} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-medium text-[#0F172A]">
                      {n.title}
                    </p>
                    <Badge variant="indigo">{n.institute_name}</Badge>
                  </div>
                  <p className="mt-1 text-xs text-[#475569]">{n.content}</p>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
