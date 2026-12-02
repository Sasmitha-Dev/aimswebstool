"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bell,
  BookOpen,
  Building2,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  MapPin,
  Plus,
  QrCode,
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

interface AvailableClass {
  id: string;
  institute_id: string;
  institute_name: string;
  title: string;
  subject: string;
  teacher_name: string;
  teacher_avatar_url: string | null;
  day_of_week: number;
  start_time: string;
  monthly_fee: number;
}

interface InstituteCardItem {
  id: string;
  name: string;
  slug: string;
  address: string | null;
  contact_info: string | null;
  classCount: number;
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
  teacherAvatarUrl: string | null;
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
  institutes,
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
  institutes: InstituteCardItem[];
  reminders: ReminderRow[];
  notices: NoticeRow[];
}) {
  const router = useRouter();
  const [enrollingId, setEnrollingId] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [removedIds, setRemovedIds] = useState<Set<string>>(new Set());
  const [discoverTab, setDiscoverTab] = useState<"classes" | "institutes">(
    "classes"
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [levelFilter, setLevelFilter] = useState<string>("all");
  const [yearFilter, setYearFilter] = useState<string>("all");
  const [subjectFilter, setSubjectFilter] = useState<string>("all");
  const [instituteFilter, setInstituteFilter] = useState<string>("all");
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);
  const [kpiSlide, setKpiSlide] = useState(0);
  const [touchStartX, setTouchStartX] = useState<number | null>(null);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  useEffect(() => {
    const id = setInterval(() => {
      setKpiSlide((prev) => (prev + 1) % 3);
    }, 3500);
    return () => clearInterval(id);
  }, []);

  const kpiCards = [
    {
      label: "Enrolled Classes",
      value: enrolledCount,
      valueClass: "text-[#0F172A]",
      icon: BookOpen,
    },
    {
      label: "Institutes Attended",
      value: instituteCount,
      valueClass: "text-[#0F172A]",
      icon: Building2,
    },
    {
      label: "Unpaid Fees This Month",
      value: unpaidCount,
      valueClass: "text-rose-700",
      icon: CreditCard,
    },
  ];

  const visibleEnrolledClasses = enrolledClasses.filter(
    (ec) => !removedIds.has(ec.enrollmentId)
  );

  const availableYears = useMemo(() => {
    const set = new Set<string>(["2026", "2027", "2028"]);
    for (const c of availableClasses) {
      const m = c.title.match(/\b(20\d{2})\b/);
      if (m) set.add(m[1]);
    }
    return Array.from(set).sort();
  }, [availableClasses]);

  const availableSubjects = useMemo(() => {
    return Array.from(new Set(availableClasses.map((c) => c.subject))).sort();
  }, [availableClasses]);

  const filteredClasses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return availableClasses.filter((cls) => {
      if (instituteFilter !== "all" && cls.institute_id !== instituteFilter) {
        return false;
      }
      if (levelFilter !== "all") {
        const text = `${cls.title} ${cls.subject}`.toUpperCase();
        if (levelFilter === "AL" && !/\bA\/?L\b|A-L|ADVANCED/.test(text))
          return false;
        if (levelFilter === "OL" && !/\bO\/?L\b|O-L|ORDINARY/.test(text))
          return false;
      }
      if (yearFilter !== "all" && !cls.title.includes(yearFilter)) {
        return false;
      }
      if (subjectFilter !== "all" && cls.subject !== subjectFilter) {
        return false;
      }
      if (!q) return true;
      return (
        cls.title.toLowerCase().includes(q) ||
        cls.subject.toLowerCase().includes(q) ||
        cls.teacher_name.toLowerCase().includes(q) ||
        cls.institute_name.toLowerCase().includes(q)
      );
    });
  }, [
    availableClasses,
    searchQuery,
    instituteFilter,
    levelFilter,
    yearFilter,
    subjectFilter,
  ]);

  const filteredInstitutes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return institutes;
    return institutes.filter(
      (inst) =>
        inst.name.toLowerCase().includes(q) ||
        (inst.address?.toLowerCase().includes(q) ?? false)
    );
  }, [institutes, searchQuery]);

  async function executeUnenroll(enrollmentId: string, title: string) {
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
      setMsg({
        type: "ok",
        text: `Removed "${title}" from your enrolled classes.`,
      });
      router.refresh();
    }
    setRemovingId(null);
  }

  async function executeEnroll(cls: AvailableClass) {
    setEnrollingId(cls.id);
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
    else
      setMsg({
        type: "ok",
        text: `Enrolled in ${cls.title} at ${cls.institute_name}.`,
      });
    setEnrollingId(null);
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <ConfirmDialog
        state={confirmState}
        onClose={() => setConfirmState(null)}
        loading={Boolean(enrollingId || removingId)}
      />

      {/* Header & Quick Actions */}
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
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/dashboard/student/timetable"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3.5 text-xs font-medium text-[#0F172A] hover:bg-slate-50"
          >
            <Calendar className="h-3.5 w-3.5 text-[#4F46E5]" />
            Timetable
          </Link>
          <Link
            href="/dashboard/student/fees"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3.5 text-xs font-medium text-[#0F172A] hover:bg-slate-50"
          >
            <CreditCard className="h-3.5 w-3.5 text-[#4F46E5]" />
            Fees & Receipts
          </Link>
          <Link
            href="/dashboard/student/qr-pass"
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#4F46E5] px-4 text-xs font-medium text-white hover:bg-[#4338CA]"
          >
            <QrCode className="h-4 w-4" />
            My QR Pass
          </Link>
        </div>
      </div>

      {/* Mobile Auto & Manual Sliding KPI Card */}
      <div className="sm:hidden">
        <Card
          className="overflow-hidden touch-pan-y"
          onTouchStart={(e) => setTouchStartX(e.touches[0]?.clientX ?? null)}
          onTouchEnd={(e) => {
            if (touchStartX === null) return;
            const endX = e.changedTouches[0]?.clientX ?? touchStartX;
            const diff = touchStartX - endX;
            if (Math.abs(diff) > 35) {
              setKpiSlide((prev) =>
                diff > 0 ? (prev + 1) % 3 : (prev + 2) % 3
              );
            }
            setTouchStartX(null);
          }}
        >
          <div
            className="flex transition-transform duration-500 ease-out"
            style={{ transform: `translateX(-${kpiSlide * 100}%)` }}
          >
            {kpiCards.map((k) => {
              const Icon = k.icon;
              return (
                <div key={k.label} className="w-full shrink-0 p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-[#475569]">
                      {k.label}
                    </span>
                    <Icon className="h-4 w-4 text-slate-400" />
                  </div>
                  <p
                    className={`mt-1.5 font-mono-num text-2xl font-bold ${k.valueClass}`}
                  >
                    {k.value}
                  </p>
                </div>
              );
            })}
          </div>
          <div className="flex items-center justify-between px-4 pb-3">
            <button
              type="button"
              onClick={() => setKpiSlide((prev) => (prev + 2) % 3)}
              aria-label="Previous card"
              className="rounded-md border border-[#E2E8F0] p-1 text-[#475569] hover:text-[#0F172A] cursor-pointer"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <div className="flex items-center gap-1.5">
              {kpiCards.map((k, idx) => (
                <button
                  key={k.label}
                  type="button"
                  onClick={() => setKpiSlide(idx)}
                  aria-label={`Show ${k.label}`}
                  className={`h-1.5 rounded-full transition-all cursor-pointer ${
                    kpiSlide === idx
                      ? "w-5 bg-[#4F46E5]"
                      : "w-1.5 bg-slate-300 dark:bg-slate-600"
                  }`}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={() => setKpiSlide((prev) => (prev + 1) % 3)}
              aria-label="Next card"
              className="rounded-md border border-[#E2E8F0] p-1 text-[#475569] hover:text-[#0F172A] cursor-pointer"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </Card>
      </div>

      {/* Desktop KPI Strip */}
      <div className="hidden gap-4 sm:grid sm:grid-cols-3">
        {kpiCards.map((k) => {
          const Icon = k.icon;
          return (
            <Card key={k.label}>
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#475569]">
                    {k.label}
                  </span>
                  <Icon className="h-4 w-4 text-slate-400" />
                </div>
                <p
                  className={`mt-2 font-mono-num text-2xl font-bold ${k.valueClass}`}
                >
                  {k.value}
                </p>
              </CardContent>
            </Card>
          );
        })}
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
        <div className="space-y-6 lg:col-span-8">
          {/* Enrolled Classes — Clean 2-Column Card Grid */}
          <Card>
            <CardHeader>
              <CardTitle>
                My Enrolled Classes ({visibleEnrolledClasses.length})
              </CardTitle>
              <CardDescription>
                Active classes you attend across institutes
              </CardDescription>
            </CardHeader>
            <CardContent>
              {visibleEnrolledClasses.length === 0 ? (
                <p className="py-6 text-center text-xs text-[#475569]">
                  You are not enrolled in any classes yet. Search below to join
                  an institute or class.
                </p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {visibleEnrolledClasses.map((ec) => (
                    <div
                      key={ec.enrollmentId}
                      className="flex flex-col justify-between rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-sm font-bold text-[#0F172A]">
                            {ec.title}
                          </h3>
                          <Badge variant="indigo">{ec.subject}</Badge>
                        </div>
                        <div className="mt-2.5 flex items-center justify-between gap-3">
                          <div className="min-w-0 space-y-1 text-xs text-[#475569]">
                            <p className="flex items-center gap-1.5 font-medium text-[#4F46E5]">
                              <User className="h-3.5 w-3.5 shrink-0" />
                              <span className="truncate">
                                Teacher: {ec.teacherName}
                              </span>
                            </p>
                            <p className="flex items-center gap-1.5">
                              <Building2 className="h-3.5 w-3.5 shrink-0" />
                              <span className="truncate">{ec.instituteName}</span>
                            </p>
                            <p className="flex items-center gap-1.5 font-mono-num">
                              <Clock className="h-3.5 w-3.5 shrink-0" />
                              {getDayName(ec.dayOfWeek)}{" "}
                              {formatTime12h(ec.startTime)}
                            </p>
                          </div>
                          <TeacherAvatar
                            name={ec.teacherName}
                            avatarUrl={ec.teacherAvatarUrl}
                            size="lg"
                          />
                        </div>
                      </div>

                      <div className="mt-4 flex justify-end border-t border-[#E2E8F0] pt-3">
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={removingId === ec.enrollmentId}
                          onClick={() =>
                            setConfirmState({
                              title: "Remove Class Enrollment?",
                              description: `Are you sure you want to remove "${ec.title}" (${ec.instituteName}) from your profile?`,
                              confirmLabel: "Yes, Remove Class",
                              variant: "danger",
                              onConfirm: () =>
                                executeUnenroll(ec.enrollmentId, ec.title),
                            })
                          }
                          className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          {removingId === ec.enrollmentId
                            ? "Removing..."
                            : "Remove"}
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Search & Find Institutes / Classes — Clean 2-Column Card Grid */}
          <Card>
            <CardHeader>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle>Find Institutes & Classes to Enroll</CardTitle>
                  <CardDescription>
                    Search across all academies, subjects, and teachers
                  </CardDescription>
                </div>
                <div className="inline-flex rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setDiscoverTab("classes")}
                    className={`rounded-md px-3 py-1 font-medium transition-colors cursor-pointer ${
                      discoverTab === "classes"
                        ? "bg-white text-[#0F172A] shadow-xs"
                        : "text-[#475569] hover:text-[#0F172A]"
                    }`}
                  >
                    Find Classes ({filteredClasses.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setDiscoverTab("institutes")}
                    className={`rounded-md px-3 py-1 font-medium transition-colors cursor-pointer ${
                      discoverTab === "institutes"
                        ? "bg-white text-[#0F172A] shadow-xs"
                        : "text-[#475569] hover:text-[#0F172A]"
                    }`}
                  >
                    Find Institutes ({filteredInstitutes.length})
                  </button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2.5">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
                  <Input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={
                      discoverTab === "classes"
                        ? "Search class, subject, teacher, or institute..."
                        : "Search institute name or city..."
                    }
                    className="pl-8"
                  />
                </div>
                {discoverTab === "classes" && (
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                    <Select
                      value={levelFilter}
                      onChange={(e) => setLevelFilter(e.target.value)}
                    >
                      <option value="all">All Levels (AL / OL)</option>
                      <option value="AL">A/L</option>
                      <option value="OL">O/L</option>
                    </Select>
                    <Select
                      value={yearFilter}
                      onChange={(e) => setYearFilter(e.target.value)}
                    >
                      <option value="all">All Exam Years</option>
                      {availableYears.map((y) => (
                        <option key={y} value={y}>
                          {y}
                        </option>
                      ))}
                    </Select>
                    <Select
                      value={subjectFilter}
                      onChange={(e) => setSubjectFilter(e.target.value)}
                    >
                      <option value="all">All Subjects</option>
                      {availableSubjects.map((sub) => (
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
                )}
              </div>

              {discoverTab === "classes" ? (
                filteredClasses.length === 0 ? (
                  <p className="py-8 text-center text-xs text-[#475569]">
                    No matching classes found. Try clearing your search filter.
                  </p>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {filteredClasses.map((cls) => (
                      <div
                        key={cls.id}
                        className="flex flex-col justify-between rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4"
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="text-sm font-bold text-[#0F172A]">
                              {cls.title}
                            </h3>
                            <Badge variant="neutral">{cls.subject}</Badge>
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
                                <span className="truncate">{cls.institute_name}</span>
                              </p>
                              <p className="flex items-center gap-1.5 font-mono-num">
                                <Clock className="h-3.5 w-3.5 shrink-0" />
                                {getDayName(cls.day_of_week)}{" "}
                                {formatTime12h(cls.start_time)}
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
                          <Button
                            size="sm"
                            disabled={enrollingId === cls.id}
                            onClick={() =>
                              setConfirmState({
                                title: "Confirm Class Enrollment",
                                description: `Join "${cls.title}" (${cls.subject}) with Teacher ${cls.teacher_name} at ${cls.institute_name} for ${formatCurrency(
                                  cls.monthly_fee
                                )}/month?`,
                                confirmLabel: "Confirm & Enroll",
                                variant: "primary",
                                onConfirm: () => executeEnroll(cls),
                              })
                            }
                          >
                            <Plus className="h-3.5 w-3.5" />
                            {enrollingId === cls.id ? "Enrolling..." : "Enroll"}
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {filteredInstitutes.length === 0 ? (
                    <p className="col-span-2 py-6 text-center text-xs text-[#475569]">
                      No institutes matched your search.
                    </p>
                  ) : (
                    filteredInstitutes.map((inst) => (
                      <div
                        key={inst.id}
                        className="flex flex-col justify-between rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-sm font-semibold text-[#0F172A]">
                              {inst.name}
                            </p>
                            <Badge variant="indigo">
                              {inst.classCount} classes
                            </Badge>
                          </div>
                          {inst.address && (
                            <p className="mt-1.5 flex items-center gap-1 text-xs text-[#475569]">
                              <MapPin className="h-3 w-3 shrink-0" />
                              <span className="truncate">{inst.address}</span>
                            </p>
                          )}
                        </div>
                        <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#E2E8F0] pt-3">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setInstituteFilter(inst.id);
                              setDiscoverTab("classes");
                            }}
                          >
                            View Classes
                          </Button>
                          <Link
                            href={`/institutes/${inst.slug}`}
                            className="text-xs font-medium text-[#4F46E5] hover:underline"
                          >
                            Public Page
                          </Link>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right: Notices */}
        <Card className="lg:col-span-4 h-fit">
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
