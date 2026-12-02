"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Pencil, Plus, Trash2, UserPlus, X } from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { DataTable, type Column } from "@/components/ui/data-table";
import { ConfirmDialog, type ConfirmState } from "@/components/ui/confirm-dialog";
import { TeacherAvatar } from "@/components/shared/teacher-avatar";
import { formatCurrency, formatTime12h, getDayName } from "@/lib/utils";
import type { Classroom } from "@/lib/types";

interface ClassRow {
  id: string;
  title: string;
  subject: string;
  monthly_fee: number;
  day_of_week: number;
  start_time: string;
  end_time: string;
  classroom_id: string | null;
  teacher_name: string;
  teacher_avatar_url: string | null;
  hall_name: string;
  enrolled_count: number;
}

interface TeacherOption {
  id: string;
  full_name: string;
  email: string;
}

interface EnrolledStudentRow {
  enrollmentId: string;
  studentName: string;
  studentEmail: string;
  qrToken: string;
  classTitle: string;
  teacherName: string;
  isFreeCard: boolean;
}

export function ClassesManager({
  instituteId,
  classes,
  enrolledStudents,
  teachers,
  classrooms,
}: {
  instituteId: string;
  classes: ClassRow[];
  enrolledStudents: EnrolledStudentRow[];
  teachers: TeacherOption[];
  classrooms: Classroom[];
}) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [teacherId, setTeacherId] = useState(teachers[0]?.id ?? "");
  const [classroomId, setClassroomId] = useState(classrooms[0]?.id ?? "");
  const [monthlyFee, setMonthlyFee] = useState("2500");
  const [dayOfWeek, setDayOfWeek] = useState("6");
  const [startTime, setStartTime] = useState("08:30");
  const [endTime, setEndTime] = useState("10:30");
  const [creating, setCreating] = useState(false);

  // Student enrollment form
  const [enrollClassId, setEnrollClassId] = useState(classes[0]?.id ?? "");
  const [studentIdentifier, setStudentIdentifier] = useState("");
  const [enrolling, setEnrolling] = useState(false);

  // Edit class schedule & hall state
  const [editingClass, setEditingClass] = useState<ClassRow | null>(null);
  const [editDay, setEditDay] = useState("6");
  const [editStart, setEditStart] = useState("08:30");
  const [editEnd, setEditEnd] = useState("10:30");
  const [editHallId, setEditHallId] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);

  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  async function handleCreateClass(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    if (!teacherId) {
      setMsg({
        type: "err",
        text: "Approve or invite a teacher first before opening a class.",
      });
      return;
    }

    const startNorm = `${startTime}:00`;
    const endNorm = `${endTime}:00`;
    if (endNorm <= startNorm) {
      setMsg({ type: "err", text: "End time must be after start time." });
      return;
    }

    if (classroomId) {
      const conflict = classes.find(
        (c) =>
          c.classroom_id === classroomId &&
          c.day_of_week === Number(dayOfWeek) &&
          startNorm < c.end_time &&
          endNorm > c.start_time
      );
      if (conflict) {
        setMsg({
          type: "err",
          text: `Hall conflict: "${conflict.title}" (${conflict.teacher_name}) is already scheduled in this hall on ${getDayName(
            Number(dayOfWeek)
          )} (${formatTime12h(conflict.start_time)} – ${formatTime12h(
            conflict.end_time
          )}). Please change the day, time, or hall.`,
        });
        return;
      }
    }

    setCreating(true);
    const supabase = createClient();

    const { error } = await supabase.from("classes").insert({
      institute_id: instituteId,
      teacher_id: teacherId,
      classroom_id: classroomId || null,
      title: title.trim(),
      subject: subject.trim(),
      monthly_fee: Number(monthlyFee),
      day_of_week: Number(dayOfWeek),
      start_time: startNorm,
      end_time: endNorm,
      is_active: true,
    });

    if (error) {
      setMsg({ type: "err", text: error.message });
    } else {
      setMsg({ type: "ok", text: `Class "${title}" opened successfully.` });
      setTitle("");
      setSubject("");
      router.refresh();
    }
    setCreating(false);
  }

  async function handleEnrollStudent(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    if (!enrollClassId || !studentIdentifier.trim()) return;
    setEnrolling(true);

    const res = await fetch("/api/institute/enroll", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        instituteId,
        classId: enrollClassId,
        identifier: studentIdentifier.trim(),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg({ type: "err", text: data.error ?? "Enrollment failed" });
    } else {
      setMsg({
        type: "ok",
        text: `Enrolled ${data.studentName} into selected class.`,
      });
      setStudentIdentifier("");
      router.refresh();
    }
    setEnrolling(false);
  }

  async function removeClass(classId: string, classTitle: string) {
    setMsg(null);
    const supabase = createClient();
    const { error } = await supabase.from("classes").delete().eq("id", classId);
    if (error) setMsg({ type: "err", text: error.message });
    else setMsg({ type: "ok", text: `Removed class "${classTitle}".` });
    router.refresh();
  }

  async function removeStudentEnrollment(enrollmentId: string, studentName: string) {
    setMsg(null);
    const supabase = createClient();
    const { error } = await supabase
      .from("enrollments")
      .delete()
      .eq("id", enrollmentId);
    if (error) setMsg({ type: "err", text: error.message });
    else setMsg({ type: "ok", text: `Removed ${studentName} from class.` });
    router.refresh();
  }

  function startEditClass(cls: ClassRow) {
    setEditingClass(cls);
    setEditDay(String(cls.day_of_week));
    setEditStart(cls.start_time.slice(0, 5));
    setEditEnd(cls.end_time.slice(0, 5));
    setEditHallId(cls.classroom_id ?? "");
    setMsg(null);
  }

  async function handleSaveClassSchedule(e: React.FormEvent) {
    e.preventDefault();
    if (!editingClass) return;
    setSavingEdit(true);
    setMsg(null);

    const res = await fetch("/api/classes/update", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        classId: editingClass.id,
        dayOfWeek: Number(editDay),
        startTime: editStart,
        endTime: editEnd,
        classroomId: editHallId || null,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg({ type: "err", text: data.error ?? "Failed to update class" });
    } else {
      setMsg({
        type: "ok",
        text: `Updated "${editingClass.title}" and notified students, teacher, and institute.`,
      });
      setEditingClass(null);
      router.refresh();
    }
    setSavingEdit(false);
  }

  const columns: Column<ClassRow>[] = [
    {
      key: "title",
      header: "Class",
      sortable: true,
      sortValue: (r) => r.title,
      render: (r) => (
        <div>
          <p className="font-medium text-[#0F172A]">{r.title}</p>
          <p className="text-xs text-[#475569]">
            {r.subject} • Teacher: {r.teacher_name}
          </p>
        </div>
      ),
    },
    {
      key: "teacher",
      header: "Teacher",
      sortable: true,
      sortValue: (r) => r.teacher_name,
      render: (r) => (
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs">{r.teacher_name}</span>
          <TeacherAvatar
            name={r.teacher_name}
            avatarUrl={r.teacher_avatar_url}
            size="sm"
          />
        </div>
      ),
    },
    {
      key: "schedule",
      header: "Schedule & Hall",
      render: (r) => (
        <div className="text-xs">
          <p className="font-medium text-[#0F172A]">
            {getDayName(r.day_of_week)} •{" "}
            <span className="font-mono-num">
              {formatTime12h(r.start_time)}–{formatTime12h(r.end_time)}
            </span>
          </p>
          <p className="text-[#475569]">{r.hall_name}</p>
        </div>
      ),
    },
    {
      key: "fee",
      header: "Monthly Fee",
      sortable: true,
      sortValue: (r) => r.monthly_fee,
      render: (r) => (
        <span className="font-mono-num text-xs font-medium">
          {formatCurrency(r.monthly_fee)}
        </span>
      ),
    },
    {
      key: "enrolled",
      header: "Enrolled",
      sortable: true,
      sortValue: (r) => r.enrolled_count,
      render: (r) => <Badge variant="indigo">{r.enrolled_count} students</Badge>,
    },
    {
      key: "actions",
      header: "",
      render: (r) => (
        <div className="flex items-center gap-1">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => startEditClass(r)}
            title="Edit day, time, or hall"
          >
            <Pencil className="h-3.5 w-3.5" />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() =>
              setConfirmState({
                title: "Remove Class?",
                description: `Are you sure you want to permanently remove "${r.title}"?`,
                confirmLabel: "Yes, Remove Class",
                variant: "danger",
                onConfirm: () => removeClass(r.id, r.title),
              })
            }
            className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
            title="Remove class"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <ConfirmDialog
        state={confirmState}
        onClose={() => setConfirmState(null)}
      />
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
          Classes & Student Enrollment
        </h1>
        <p className="text-xs text-[#475569]">
          Open new tuition classes, assign classrooms, and enroll students by
          email or QR token.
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

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Open New Class</CardTitle>
            <CardDescription>
              Schedule a recurring weekly class or seminar
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateClass} className="space-y-3.5">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium">Title</label>
                  <Input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="2026 A/L Physics Theory"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Subject</label>
                  <Input
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="Physics"
                    required
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium">Teacher</label>
                  <Select
                    value={teacherId}
                    onChange={(e) => setTeacherId(e.target.value)}
                  >
                    {teachers.length === 0 ? (
                      <option value="">No active teachers</option>
                    ) : (
                      teachers.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.full_name}
                        </option>
                      ))
                    )}
                  </Select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Classroom</label>
                  <Select
                    value={classroomId}
                    onChange={(e) => setClassroomId(e.target.value)}
                  >
                    {classrooms.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name_or_number} (Cap {c.max_capacity})
                      </option>
                    ))}
                  </Select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-4">
                <div>
                  <label className="mb-1 block text-xs font-medium">Day</label>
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
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Start</label>
                  <Input
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">End</label>
                  <Input
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Fee (LKR)</label>
                  <Input
                    type="number"
                    min={0}
                    value={monthlyFee}
                    onChange={(e) => setMonthlyFee(e.target.value)}
                    required
                  />
                </div>
              </div>

              <Button type="submit" disabled={creating}>
                <Plus className="h-4 w-4" />
                {creating ? "Creating..." : "Open Class"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Enroll Student in Class</CardTitle>
            <CardDescription>
              Enter a registered student&apos;s email or AIMS QR token
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleEnrollStudent} className="space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-medium">
                  Select Class
                </label>
                <Select
                  value={enrollClassId}
                  onChange={(e) => setEnrollClassId(e.target.value)}
                >
                  {classes.length === 0 ? (
                    <option value="">Open a class first</option>
                  ) : (
                    classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title} ({getDayName(c.day_of_week)})
                      </option>
                    ))
                  )}
                </Select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">
                  Student Email or QR Token
                </label>
                <Input
                  value={studentIdentifier}
                  onChange={(e) => setStudentIdentifier(e.target.value)}
                  placeholder="student@domain.com or AIMS-..."
                  required
                />
              </div>
              <Button type="submit" variant="secondary" disabled={enrolling}>
                <UserPlus className="h-4 w-4" />
                {enrolling ? "Enrolling..." : "Enroll Student"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      {editingClass && (
        <Card className="aims-panel-in border-indigo-200">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Edit Schedule & Hall: {editingClass.title}</CardTitle>
                <CardDescription>
                  Saving will automatically notify enrolled students, the
                  teacher, and the institute.
                </CardDescription>
              </div>
              <button
                type="button"
                onClick={() => setEditingClass(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={handleSaveClassSchedule}
              className="grid gap-3 sm:grid-cols-5 items-end"
            >
              <div>
                <label className="mb-1 block text-xs font-medium">Day</label>
                <Select
                  value={editDay}
                  onChange={(e) => setEditDay(e.target.value)}
                >
                  {[0, 1, 2, 3, 4, 5, 6].map((d) => (
                    <option key={d} value={d}>
                      {getDayName(d)}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">
                  Start Time
                </label>
                <Input
                  type="time"
                  value={editStart}
                  onChange={(e) => setEditStart(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">
                  End Time
                </label>
                <Input
                  type="time"
                  value={editEnd}
                  onChange={(e) => setEditEnd(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">
                  Classroom / Hall
                </label>
                <Select
                  value={editHallId}
                  onChange={(e) => setEditHallId(e.target.value)}
                >
                  <option value="">Hall TBA</option>
                  {classrooms.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name_or_number} (Cap {c.max_capacity})
                    </option>
                  ))}
                </Select>
              </div>
              <Button type="submit" disabled={savingEdit}>
                <Check className="h-4 w-4" />
                {savingEdit ? "Saving..." : "Save & Notify"}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      <DataTable
        data={classes}
        columns={columns}
        searchPlaceholder="Filter classes or teachers..."
        searchFilter={(r, q) =>
          r.title.toLowerCase().includes(q) ||
          r.subject.toLowerCase().includes(q) ||
          r.teacher_name.toLowerCase().includes(q)
        }
        emptyMessage="No classes opened yet."
      />

      <Card>
        <CardHeader>
          <CardTitle>Enrolled Students ({enrolledStudents.length})</CardTitle>
          <CardDescription>
            Manage or remove student enrollments across your institute classes
          </CardDescription>
        </CardHeader>
        <CardContent className="divide-y divide-[#E2E8F0]">
          {enrolledStudents.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#475569]">
              No students enrolled yet.
            </p>
          ) : (
            enrolledStudents.map((s) => (
              <div
                key={s.enrollmentId}
                className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="text-sm font-medium text-[#0F172A]">
                    {s.studentName}{" "}
                    <span className="font-mono-num text-xs font-normal text-slate-400">
                      {s.qrToken}
                    </span>
                  </p>
                  <p className="text-xs text-[#475569]">
                    {s.studentEmail} • Class: {s.classTitle} • Teacher:{" "}
                    {s.teacherName}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {s.isFreeCard && <Badge variant="sky">Free Card</Badge>}
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      setConfirmState({
                        title: "Remove Student?",
                        description: `Are you sure you want to remove ${s.studentName} from "${s.classTitle}"?`,
                        confirmLabel: "Yes, Remove Student",
                        variant: "danger",
                        onConfirm: () =>
                          removeStudentEnrollment(s.enrollmentId, s.studentName),
                      })
                    }
                    className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                    title="Remove student from class"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Remove
                  </Button>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
