"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Building2,
  Clock,
  Plus,
  Search,
  Trash2,
  User,
} from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input, Select } from "@/components/ui/input";
import { ConfirmDialog, type ConfirmState } from "@/components/ui/confirm-dialog";
import { TeacherAvatar } from "@/components/shared/teacher-avatar";
import { formatCurrency, formatTime12h, getDayName } from "@/lib/utils";

export interface StudentCatalogClass {
  id: string;
  institute_id: string;
  institute_name: string;
  title: string;
  subject: string;
  teacher_name: string;
  teacher_avatar_url: string | null;
  hall_name: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  monthly_fee: number;
  enrollment_id: string | null;
}

function matchesLevel(title: string, subject: string, level: string): boolean {
  if (level === "all") return true;
  const text = `${title} ${subject}`.toUpperCase();
  if (level === "AL") return /\bA\/?L\b|A-L|ADVANCED/.test(text);
  if (level === "OL") return /\bO\/?L\b|O-L|ORDINARY/.test(text);
  return true;
}

export function StudentClassesBrowser({
  studentId,
  classes,
}: {
  studentId: string;
  classes: StudentCatalogClass[];
}) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [levelFilter, setLevelFilter] = useState("all");
  const [yearFilter, setYearFilter] = useState("all");
  const [subjectFilter, setSubjectFilter] = useState("all");
  const [instituteFilter, setInstituteFilter] = useState("all");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  const years = useMemo(() => {
    const set = new Set<string>(["2026", "2027", "2028"]);
    for (const c of classes) {
      const m = c.title.match(/\b(20\d{2})\b/);
      if (m) set.add(m[1]);
    }
    return Array.from(set).sort();
  }, [classes]);

  const subjects = useMemo(() => {
    return Array.from(new Set(classes.map((c) => c.subject))).sort();
  }, [classes]);

  const institutes = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of classes) {
      map.set(c.institute_id, c.institute_name);
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [classes]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return classes.filter((c) => {
      if (!matchesLevel(c.title, c.subject, levelFilter)) return false;
      if (yearFilter !== "all" && !c.title.includes(yearFilter)) return false;
      if (subjectFilter !== "all" && c.subject !== subjectFilter) return false;
      if (instituteFilter !== "all" && c.institute_id !== instituteFilter)
        return false;
      if (!q) return true;
      return (
        c.title.toLowerCase().includes(q) ||
        c.subject.toLowerCase().includes(q) ||
        c.teacher_name.toLowerCase().includes(q) ||
        c.institute_name.toLowerCase().includes(q)
      );
    });
  }, [classes, search, levelFilter, yearFilter, subjectFilter, instituteFilter]);

  async function enroll(cls: StudentCatalogClass) {
    setBusyId(cls.id);
    setMsg(null);
    const supabase = createClient();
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
    else setMsg({ type: "ok", text: `Enrolled in "${cls.title}".` });
    setBusyId(null);
    router.refresh();
  }

  async function unenroll(cls: StudentCatalogClass) {
    if (!cls.enrollment_id) return;
    setBusyId(cls.id);
    setMsg(null);
    const res = await fetch("/api/student/unenroll", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enrollmentId: cls.enrollment_id }),
    });
    const data = await res.json();
    if (!res.ok) setMsg({ type: "err", text: data.error ?? "Failed to remove" });
    else setMsg({ type: "ok", text: `Removed "${cls.title}".` });
    setBusyId(null);
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <ConfirmDialog
        state={confirmState}
        onClose={() => setConfirmState(null)}
        loading={Boolean(busyId)}
      />

      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
          All Classes & Enrollment
        </h1>
        <p className="text-xs text-[#475569]">
          Filter classes by A/L or O/L, exam year, subject, and institute.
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

      <Card>
        <CardHeader>
          <CardTitle>Search & Filter Classes ({filtered.length})</CardTitle>
          <CardDescription>
            Find the exact class you want to join across all institutes
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
            <div className="relative sm:col-span-2 lg:col-span-1">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search class or teacher..."
                className="pl-8"
              />
            </div>
            <Select
              value={levelFilter}
              onChange={(e) => setLevelFilter(e.target.value)}
            >
              <option value="all">All Levels (AL / OL)</option>
              <option value="AL">A/L (Advanced Level)</option>
              <option value="OL">O/L (Ordinary Level)</option>
            </Select>
            <Select
              value={yearFilter}
              onChange={(e) => setYearFilter(e.target.value)}
            >
              <option value="all">All Exam Years</option>
              {years.map((y) => (
                <option key={y} value={y}>
                  {y} Exam
                </option>
              ))}
            </Select>
            <Select
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
            >
              <option value="all">All Subjects</option>
              {subjects.map((sub) => (
                <option key={sub} value={sub}>
                  {sub}
                </option>
              ))}
            </Select>
            <Select
              value={instituteFilter}
              onChange={(e) => setInstituteFilter(e.target.value)}
            >
              <option value="all">All Institutes</option>
              {institutes.map((inst) => (
                <option key={inst.id} value={inst.id}>
                  {inst.name}
                </option>
              ))}
            </Select>
          </div>

          {filtered.length === 0 ? (
            <p className="py-10 text-center text-xs text-[#475569]">
              No classes matched your selected filters.
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((cls) => {
                const isEnrolled = Boolean(cls.enrollment_id);
                return (
                  <div
                    key={cls.id}
                    className="flex flex-col justify-between rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-bold text-[#0F172A]">
                          {cls.title}
                        </h3>
                        <Badge variant={isEnrolled ? "emerald" : "indigo"}>
                          {isEnrolled ? "Enrolled" : cls.subject}
                        </Badge>
                      </div>
                      <div className="mt-2.5 flex items-center justify-between gap-3">
                        <div className="min-w-0 space-y-1 text-xs text-[#475569]">
                          <p className="flex items-center gap-1.5 font-medium text-[#4F46E5]">
                            <User className="h-3.5 w-3.5 shrink-0" />
                            <span className="truncate">
                              Teacher: {cls.teacher_name}
                            </span>
                          </p>
                          <p className="flex items-center gap-1.5">
                            <Building2 className="h-3.5 w-3.5 shrink-0" />
                            <span className="truncate">
                              {cls.institute_name} • {cls.hall_name}
                            </span>
                          </p>
                          <p className="flex items-center gap-1.5 font-mono-num">
                            <Clock className="h-3.5 w-3.5 shrink-0" />
                            {getDayName(cls.day_of_week)}{" "}
                            {formatTime12h(cls.start_time)}–
                            {formatTime12h(cls.end_time)}
                          </p>
                        </div>
                        <TeacherAvatar
                          name={cls.teacher_name}
                          avatarUrl={cls.teacher_avatar_url}
                          size="lg"
                        />
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-[#E2E8F0] pt-3">
                      <span className="font-mono-num text-xs font-bold text-[#0F172A]">
                        {formatCurrency(cls.monthly_fee)}/mo
                      </span>
                      {isEnrolled ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={busyId === cls.id}
                          onClick={() =>
                            setConfirmState({
                              title: "Remove Class Enrollment?",
                              description: `Remove "${cls.title}" (${cls.institute_name}) from your enrolled classes?`,
                              confirmLabel: "Yes, Remove",
                              variant: "danger",
                              onConfirm: () => unenroll(cls),
                            })
                          }
                          className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Remove
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          disabled={busyId === cls.id}
                          onClick={() =>
                            setConfirmState({
                              title: "Confirm Class Enrollment",
                              description: `Join "${cls.title}" (${cls.subject}) with Teacher ${cls.teacher_name} at ${cls.institute_name} for ${formatCurrency(
                                cls.monthly_fee
                              )}/month?`,
                              confirmLabel: "Confirm & Enroll",
                              variant: "primary",
                              onConfirm: () => enroll(cls),
                            })
                          }
                        >
                          <Plus className="h-3.5 w-3.5" /> Enroll
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
