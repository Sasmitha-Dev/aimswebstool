"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  BookOpen,
  CalendarCheck,
  ClipboardCheck,
  CreditCard,
  Search,
  UserCheck,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { formatCurrency, formatTime12h, getDayName } from "@/lib/utils";

export interface StudentListItem {
  id: string;
  fullName: string;
  email: string;
  qrCodeToken: string;
}

interface JoinedClassProgress {
  enrollmentId: string;
  classId: string;
  title: string;
  subject: string;
  teacherName: string;
  instituteName: string;
  hallName: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  monthlyFee: number;
  admissionStatus: "active" | "suspended" | "completed";
  enrolledAt: string;
  isFreeCard: boolean;
  currentFeeStatus: "paid" | "unpaid" | "free_card";
  receiptNumber: string | null;
}

interface ExamProgressItem {
  examId: string;
  title: string;
  classTitle: string;
  examDate: string;
  maxMarks: number;
  marks: number | null;
  grade: string | null;
  remarks: string | null;
  examStatus: "published" | "draft" | "not_graded";
}

interface AttendanceProgressItem {
  id: string;
  date: string;
  checkInTime: string | null;
  status: "present" | "late" | "absent";
  classTitle: string;
}

interface FeeHistoryItem {
  id: string;
  billingMonth: string;
  amount: number;
  status: "paid" | "unpaid" | "free_card";
  receiptNumber: string;
  paidAt: string | null;
  classTitle: string;
}

interface StudentProgressDetail {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  guardianContact: string | null;
  qrCodeToken: string;
  joinedPlatformAt: string | null;
  billingMonth: string;
  joinedClasses: JoinedClassProgress[];
  examProgress: ExamProgressItem[];
  attendanceRecords: AttendanceProgressItem[];
  feeHistory: FeeHistoryItem[];
}

export function StudentProgressInspector({
  students,
  scope,
  instituteId,
  initialStudentId,
}: {
  students: StudentListItem[];
  scope: "institute" | "teacher";
  instituteId?: string;
  initialStudentId?: string;
}) {
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string>(
    initialStudentId && students.some((s) => s.id === initialStudentId)
      ? initialStudentId
      : students[0]?.id ?? ""
  );
  const [detail, setDetail] = useState<StudentProgressDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        s.fullName.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        s.qrCodeToken.toLowerCase().includes(q)
    );
  }, [students, search]);

  const fetchProgress = useCallback(
    async (studentId: string) => {
      if (!studentId) return;
      setLoading(true);
      setError(null);
      try {
        const res = await fetch("/api/students/progress", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ studentId, scope, instituteId }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error ?? "Failed to load student progress");
          setDetail(null);
        } else {
          setDetail(data.student);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Network error");
      } finally {
        setLoading(false);
      }
    },
    [scope, instituteId]
  );

  useEffect(() => {
    if (selectedId) {
      fetchProgress(selectedId);
    }
  }, [selectedId, fetchProgress]);

  const attStats = useMemo(() => {
    const recs = detail?.attendanceRecords ?? [];
    const total = recs.length;
    const present = recs.filter((r) => r.status === "present").length;
    const late = recs.filter((r) => r.status === "late").length;
    const absent = recs.filter((r) => r.status === "absent").length;
    const rate = total > 0 ? Math.round(((present + late) / total) * 100) : 0;
    return { total, present, late, absent, rate };
  }, [detail]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
          Student Details & Progress
        </h1>
        <p className="text-xs text-[#475569]">
          Select a student to inspect admission status, joined classes, fee
          standing, exam results, and attendance history.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Student Selector */}
        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle>Students ({students.length})</CardTitle>
            <CardDescription>Search by name, email, or QR ID</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search student..."
                className="pl-8"
              />
            </div>

            <div className="max-h-[540px] divide-y divide-[#E2E8F0] overflow-y-auto rounded-lg border border-[#E2E8F0]">
              {filteredStudents.length === 0 ? (
                <p className="p-6 text-center text-xs text-[#475569]">
                  No students found.
                </p>
              ) : (
                filteredStudents.map((s) => {
                  const active = s.id === selectedId;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSelectedId(s.id)}
                      className={`flex w-full items-center justify-between px-3 py-2.5 text-left transition-colors cursor-pointer ${
                        active
                          ? "bg-indigo-50 text-[#4F46E5]"
                          : "bg-white text-[#0F172A] hover:bg-slate-50"
                      }`}
                    >
                      <div className="min-w-0 pr-2">
                        <p className="truncate text-sm font-medium">
                          {s.fullName}
                        </p>
                        <p className="truncate text-[11px] text-[#475569]">
                          {s.email}
                        </p>
                      </div>
                      <span className="font-mono-num shrink-0 text-[10px] text-slate-400">
                        {s.qrCodeToken.slice(0, 9)}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </CardContent>
        </Card>

        {/* Right: Student Progress Detail */}
        <div className="space-y-5 lg:col-span-8">
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
              {error}
            </div>
          )}

          {loading ? (
            <Card className="p-12 text-center text-xs text-[#475569]">
              Loading student progress...
            </Card>
          ) : !detail ? (
            <Card className="p-12 text-center">
              <UserCheck className="mx-auto h-10 w-10 text-slate-300" />
              <p className="mt-3 text-sm font-semibold text-[#0F172A]">
                Select a student to inspect progress
              </p>
            </Card>
          ) : (
            <>
              {/* 1. Profile & Admission Summary */}
              <Card>
                <CardContent className="p-5">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-3.5">
                      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-indigo-50 text-sm font-bold text-[#4F46E5]">
                        {detail.fullName.slice(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <h2 className="text-lg font-bold text-[#0F172A]">
                          {detail.fullName}
                        </h2>
                        <p className="text-xs text-[#475569]">
                          {detail.email}
                          {detail.phone ? ` • ${detail.phone}` : ""}
                          {detail.guardianContact
                            ? ` • Guardian: ${detail.guardianContact}`
                            : ""}
                        </p>
                        <p className="mt-0.5 font-mono-num text-[11px] text-slate-400">
                          QR Pass: {detail.qrCodeToken}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="indigo">
                        {detail.joinedClasses.length} Joined Class(es)
                      </Badge>
                      <Badge variant="emerald">
                        Attendance: {attStats.rate}%
                      </Badge>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* 2. Joined Classes, Admission Status & Current Fee Status */}
              <Card>
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <BookOpen className="h-4 w-4 text-[#4F46E5]" />
                    <CardTitle>
                      Joined Classes, Admission & Fee Status ({detail.billingMonth})
                    </CardTitle>
                  </div>
                  <CardDescription>
                    Admission standing, teacher assignment, and current month fee
                    status
                  </CardDescription>
                </CardHeader>
                <CardContent className="divide-y divide-[#E2E8F0]">
                  {detail.joinedClasses.length === 0 ? (
                    <p className="py-6 text-center text-xs text-[#475569]">
                      No joined classes found in your scope.
                    </p>
                  ) : (
                    detail.joinedClasses.map((cls) => (
                      <div
                        key={cls.enrollmentId}
                        className="flex flex-col gap-2 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div>
                          <p className="text-sm font-semibold text-[#0F172A]">
                            {cls.title}{" "}
                            <span className="text-xs font-normal text-[#475569]">
                              ({cls.subject})
                            </span>
                          </p>
                          <p className="text-xs font-medium text-[#4F46E5]">
                            Teacher: {cls.teacherName}
                          </p>
                          <p className="text-xs text-[#475569]">
                            {cls.instituteName} • {cls.hallName} •{" "}
                            {getDayName(cls.dayOfWeek)}{" "}
                            <span className="font-mono-num">
                              {formatTime12h(cls.startTime)}
                            </span>{" "}
                            • Admitted:{" "}
                            <span className="font-mono-num">
                              {new Date(cls.enrolledAt).toLocaleDateString()}
                            </span>
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge
                            variant={
                              cls.admissionStatus === "active"
                                ? "emerald"
                                : cls.admissionStatus === "completed"
                                ? "indigo"
                                : "amber"
                            }
                          >
                            Admission: {cls.admissionStatus}
                          </Badge>
                          {cls.currentFeeStatus === "paid" && (
                            <Badge variant="emerald">
                              Fee Paid ({formatCurrency(cls.monthlyFee)})
                            </Badge>
                          )}
                          {cls.currentFeeStatus === "unpaid" && (
                            <Badge variant="rose">
                              Fee Unpaid ({formatCurrency(cls.monthlyFee)})
                            </Badge>
                          )}
                          {cls.currentFeeStatus === "free_card" && (
                            <Badge variant="sky">Free Card</Badge>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>

              {/* 3. Exam Status & Results */}
              <Card>
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <ClipboardCheck className="h-4 w-4 text-[#4F46E5]" />
                    <CardTitle>Exam Status & Results</CardTitle>
                  </div>
                  <CardDescription>
                    Assessments, grading state, marks, and teacher remarks
                  </CardDescription>
                </CardHeader>
                <CardContent className="divide-y divide-[#E2E8F0]">
                  {detail.examProgress.length === 0 ? (
                    <p className="py-6 text-center text-xs text-[#475569]">
                      No exams scheduled for this student&apos;s classes yet.
                    </p>
                  ) : (
                    detail.examProgress.map((ex) => (
                      <div
                        key={ex.examId}
                        className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div>
                          <p className="text-sm font-medium text-[#0F172A]">
                            {ex.title}
                          </p>
                          <p className="text-xs text-[#475569]">
                            {ex.classTitle} • Date:{" "}
                            <span className="font-mono-num">{ex.examDate}</span>
                          </p>
                          {ex.remarks && (
                            <p className="mt-0.5 text-xs italic text-slate-500">
                              &ldquo;{ex.remarks}&rdquo;
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          {ex.marks !== null && (
                            <span className="font-mono-num text-xs font-bold text-[#0F172A]">
                              {ex.marks} / {ex.maxMarks} ({ex.grade ?? "—"})
                            </span>
                          )}
                          <Badge
                            variant={
                              ex.examStatus === "published"
                                ? "emerald"
                                : ex.examStatus === "draft"
                                ? "amber"
                                : "neutral"
                            }
                          >
                            {ex.examStatus === "published"
                              ? "Published"
                              : ex.examStatus === "draft"
                              ? "Draft"
                              : "Not Graded"}
                          </Badge>
                        </div>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>

              {/* 4. Attendance & Fee History */}
              <div className="grid gap-5 md:grid-cols-2">
                <Card>
                  <CardHeader>
                    <div className="flex items-center gap-2">
                      <CalendarCheck className="h-4 w-4 text-emerald-600" />
                      <CardTitle>
                        Attendance ({attStats.present}P / {attStats.late}L /{" "}
                        {attStats.absent}A)
                      </CardTitle>
                    </div>
                  </CardHeader>
                  <CardContent className="max-h-64 divide-y divide-[#E2E8F0] overflow-y-auto">
                    {detail.attendanceRecords.length === 0 ? (
                      <p className="py-6 text-center text-xs text-[#475569]">
                        No attendance records yet.
                      </p>
                    ) : (
                      detail.attendanceRecords.map((a) => (
                        <div
                          key={a.id}
                          className="flex items-center justify-between py-2.5 first:pt-0 last:pb-0 text-xs"
                        >
                          <div>
                            <p className="font-medium text-[#0F172A]">
                              {a.classTitle}
                            </p>
                            <p className="font-mono-num text-[11px] text-[#475569]">
                              {a.date}
                            </p>
                          </div>
                          <Badge
                            variant={
                              a.status === "present"
                                ? "emerald"
                                : a.status === "late"
                                ? "amber"
                                : "rose"
                            }
                          >
                            {a.status}
                          </Badge>
                        </div>
                      ))
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <div className="flex items-center gap-2">
                      <CreditCard className="h-4 w-4 text-[#4F46E5]" />
                      <CardTitle>Fee Payment History</CardTitle>
                    </div>
                  </CardHeader>
                  <CardContent className="max-h-64 divide-y divide-[#E2E8F0] overflow-y-auto">
                    {detail.feeHistory.length === 0 ? (
                      <p className="py-6 text-center text-xs text-[#475569]">
                        No fee payments recorded yet.
                      </p>
                    ) : (
                      detail.feeHistory.map((f) => (
                        <div
                          key={f.id}
                          className="flex items-center justify-between py-2.5 first:pt-0 last:pb-0 text-xs"
                        >
                          <div>
                            <p className="font-medium text-[#0F172A]">
                              {f.classTitle}
                            </p>
                            <p className="font-mono-num text-[11px] text-[#475569]">
                              {f.billingMonth} • {f.receiptNumber}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="font-mono-num font-semibold text-[#0F172A]">
                              {formatCurrency(f.amount)}
                            </p>
                            <Badge
                              variant={
                                f.status === "paid"
                                  ? "emerald"
                                  : f.status === "free_card"
                                  ? "sky"
                                  : "rose"
                              }
                            >
                              {f.status}
                            </Badge>
                          </div>
                        </div>
                      ))
                    )}
                  </CardContent>
                </Card>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
