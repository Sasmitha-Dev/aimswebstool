"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Award, Clock, Save, Trash2 } from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ConfirmDialog, type ConfirmState } from "@/components/ui/confirm-dialog";
import { formatCurrency, formatTime12h, getDayName } from "@/lib/utils";

interface StudentStatusRow {
  enrollmentId: string;
  studentId: string;
  fullName: string;
  email: string;
  isFreeCard: boolean;
  feeStatus: "paid" | "unpaid" | "free_card";
  attendanceCount: number;
}

interface TeacherClassDetail {
  id: string;
  title: string;
  subject: string;
  instituteName: string;
  monthlyFee: number;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  classroomId: string | null;
  classrooms: { id: string; name_or_number: string; max_capacity: number }[];
  students: StudentStatusRow[];
}

export function TeacherClassesManager({
  teacherId,
  classes,
}: {
  teacherId: string;
  classes: TeacherClassDetail[];
}) {
  const router = useRouter();
  const [selectedId, setSelectedId] = useState(classes[0]?.id ?? "");
  const activeClass = classes.find((c) => c.id === selectedId) ?? classes[0];

  const [dayOfWeek, setDayOfWeek] = useState(
    String(activeClass?.dayOfWeek ?? 6)
  );
  const [startTime, setStartTime] = useState(
    activeClass?.startTime.slice(0, 5) ?? "08:30"
  );
  const [endTime, setEndTime] = useState(
    activeClass?.endTime.slice(0, 5) ?? "10:30"
  );
  const [classroomId, setClassroomId] = useState(
    activeClass?.classroomId ?? ""
  );
  const [saving, setSaving] = useState(false);
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  function selectClass(id: string) {
    setSelectedId(id);
    const found = classes.find((c) => c.id === id);
    if (found) {
      setDayOfWeek(String(found.dayOfWeek));
      setStartTime(found.startTime.slice(0, 5));
      setEndTime(found.endTime.slice(0, 5));
      setClassroomId(found.classroomId ?? "");
    }
    setMsg(null);
  }

  async function saveSchedule(e: React.FormEvent) {
    e.preventDefault();
    if (!activeClass) return;
    setSaving(true);
    const res = await fetch("/api/classes/update", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        classId: activeClass.id,
        dayOfWeek: Number(dayOfWeek),
        startTime,
        endTime,
        classroomId: classroomId || null,
      }),
    });
    const data = await res.json();
    setMsg(
      res.ok
        ? "Class schedule & hall updated. Notification sent to students, teacher, and institute."
        : data.error ?? "Failed to update class"
    );
    setSaving(false);
    router.refresh();
  }

  async function toggleFreeCard(enrollmentId: string, current: boolean) {
    const supabase = createClient();
    await supabase
      .from("enrollments")
      .update({
        is_free_card: !current,
        free_card_issued_by: !current ? teacherId : null,
      })
      .eq("id", enrollmentId);
    router.refresh();
  }

  async function removeClass(classId: string) {
    const supabase = createClient();
    const { error } = await supabase.from("classes").delete().eq("id", classId);
    if (error) setMsg(error.message);
    else setMsg("Class removed from your profile.");
    router.refresh();
  }

  if (!activeClass) {
    return (
      <Card className="p-10 text-center text-sm text-[#475569]">
        No classes assigned to your account yet.
      </Card>
    );
  }

  const paidCount = activeClass.students.filter(
    (s) => s.feeStatus === "paid"
  ).length;
  const freeCardCount = activeClass.students.filter((s) => s.isFreeCard).length;
  const unpaidCount = activeClass.students.filter(
    (s) => s.feeStatus === "unpaid"
  ).length;

  return (
    <div className="space-y-6">
      <ConfirmDialog
        state={confirmState}
        onClose={() => setConfirmState(null)}
      />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
            Classes, Fee Balances & Free Cards
          </h1>
          <p className="text-xs text-[#475569]">
            Adjust class timings, monitor fee collections, and issue or revoke
            Free Cards.
          </p>
        </div>

        <Select
          value={activeClass.id}
          onChange={(e) => selectClass(e.target.value)}
          className="w-72"
        >
          {classes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title} ({c.instituteName})
            </option>
          ))}
        </Select>
      </div>

      {msg && (
        <div className="rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-2 text-xs text-indigo-800">
          {msg}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Schedule & Financials */}
        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle>{activeClass.title}</CardTitle>
            <CardDescription>
              {activeClass.subject} • {activeClass.instituteName}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-2.5">
                <p className="text-[11px] text-[#475569]">Paid</p>
                <p className="font-mono-num text-sm font-bold text-emerald-700">
                  {paidCount}
                </p>
              </div>
              <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-2.5">
                <p className="text-[11px] text-[#475569]">Unpaid</p>
                <p className="font-mono-num text-sm font-bold text-rose-700">
                  {unpaidCount}
                </p>
              </div>
              <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-2.5">
                <p className="text-[11px] text-[#475569]">Free Cards</p>
                <p className="font-mono-num text-sm font-bold text-sky-700">
                  {freeCardCount}
                </p>
              </div>
            </div>

            <div className="rounded-lg border border-[#E2E8F0] p-3 text-xs">
              <div className="flex justify-between">
                <span className="text-[#475569]">Collected this month</span>
                <span className="font-mono-num font-semibold text-emerald-700">
                  {formatCurrency(paidCount * activeClass.monthlyFee)}
                </span>
              </div>
              <div className="mt-1 flex justify-between">
                <span className="text-[#475569]">Pending balance</span>
                <span className="font-mono-num font-semibold text-rose-700">
                  {formatCurrency(unpaidCount * activeClass.monthlyFee)}
                </span>
              </div>
            </div>

            <form onSubmit={saveSchedule} className="space-y-3 border-t border-[#E2E8F0] pt-4">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-[#0F172A]">
                <Clock className="h-3.5 w-3.5 text-[#4F46E5]" /> Update Class
                Date, Time & Hall
              </p>
              <Select
                value={dayOfWeek}
                onChange={(e) => setDayOfWeek(e.target.value)}
              >
                {[0, 1, 2, 3, 4, 5, 6].map((d) => (
                  <option key={d} value={d}>
                    {getDayName(d)}
                  </option>
                ))}
              </Select>
              <div className="grid grid-cols-2 gap-2">
                <Input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                />
                <Input
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                />
              </div>
              <Select
                value={classroomId}
                onChange={(e) => setClassroomId(e.target.value)}
              >
                <option value="">Hall TBA</option>
                {activeClass.classrooms.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name_or_number} (Cap {h.max_capacity})
                  </option>
                ))}
              </Select>
              <Button type="submit" size="sm" className="w-full" disabled={saving}>
                <Save className="h-3.5 w-3.5" />
                {saving ? "Saving..." : "Save & Notify All"}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="danger"
                className="w-full"
                onClick={() =>
                  setConfirmState({
                    title: "Remove Class?",
                    description: `Are you sure you want to permanently remove "${activeClass.title}"?`,
                    confirmLabel: "Yes, Remove Class",
                    variant: "danger",
                    onConfirm: () => removeClass(activeClass.id),
                  })
                }
              >
                <Trash2 className="h-3.5 w-3.5" />
                Remove Class
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Enrolled Students */}
        <Card className="lg:col-span-8">
          <CardHeader>
            <CardTitle>
              Enrolled Students ({activeClass.students.length})
            </CardTitle>
            <CardDescription>
              Currently scheduled: {getDayName(activeClass.dayOfWeek)}{" "}
              {formatTime12h(activeClass.startTime)}
            </CardDescription>
          </CardHeader>
          <CardContent className="divide-y divide-[#E2E8F0]">
            {activeClass.students.length === 0 ? (
              <p className="py-8 text-center text-xs text-[#475569]">
                No students enrolled in this class yet.
              </p>
            ) : (
              activeClass.students.map((stu) => (
                <div
                  key={stu.enrollmentId}
                  className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="text-sm font-medium text-[#0F172A]">
                      {stu.fullName}
                    </p>
                    <p className="text-xs text-[#475569]">
                      {stu.email} •{" "}
                      <span className="font-mono-num">
                        {stu.attendanceCount} check-ins
                      </span>
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {stu.feeStatus === "paid" && (
                      <Badge variant="emerald">Paid</Badge>
                    )}
                    {stu.feeStatus === "unpaid" && (
                      <Badge variant="rose">Unpaid</Badge>
                    )}
                    {stu.feeStatus === "free_card" && (
                      <Badge variant="sky">Free Card</Badge>
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        toggleFreeCard(stu.enrollmentId, stu.isFreeCard)
                      }
                    >
                      <Award className="h-3.5 w-3.5" />
                      {stu.isFreeCard ? "Revoke Free Card" : "Issue Free Card"}
                    </Button>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
