"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Download, FileBarChart, Printer, RefreshCw } from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatBillingMonth, formatCurrency, getCurrentBillingMonth } from "@/lib/utils";
import type { MonthlyReport } from "@/lib/types";

export function ReportsViewer({
  instituteId,
  instituteName,
  reports,
}: {
  instituteId: string;
  instituteName: string;
  reports: MonthlyReport[];
}) {
  const router = useRouter();
  const [selectedId, setSelectedId] = useState(reports[0]?.id ?? "");
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeReport =
    reports.find((r) => r.id === selectedId) ?? reports[0] ?? null;

  async function generateCurrentMonthReport() {
    setGenerating(true);
    setError(null);
    const supabase = createClient();
    const reportMonth = getCurrentBillingMonth();
    const monthStart = `${reportMonth}-01`;
    const [y, m] = reportMonth.split("-").map(Number);
    const monthEnd = new Date(y, m, 1).toISOString().slice(0, 10);

    const [{ data: classes }, { data: enrollments }, { data: payments }, { data: attendance }] =
      await Promise.all([
        supabase
          .from("classes")
          .select("id, title, subject")
          .eq("institute_id", instituteId)
          .eq("is_active", true),
        supabase
          .from("enrollments")
          .select("student_id, class_id, is_free_card")
          .eq("institute_id", instituteId)
          .eq("status", "active"),
        supabase
          .from("fee_payments")
          .select("class_id, amount, status")
          .eq("institute_id", instituteId)
          .eq("billing_month", reportMonth),
        supabase
          .from("attendance")
          .select("class_id, status")
          .eq("institute_id", instituteId)
          .gte("date", monthStart)
          .lt("date", monthEnd),
      ]);

    const uniqueStudents = new Set((enrollments ?? []).map((e) => e.student_id)).size;
    const freeCardCount = (enrollments ?? []).filter((e) => e.is_free_card).length;
    const totalRevenue = (payments ?? [])
      .filter((p) => p.status === "paid")
      .reduce((s, p) => s + Number(p.amount), 0);
    const unpaidBalance = (payments ?? [])
      .filter((p) => p.status === "unpaid")
      .reduce((s, p) => s + Number(p.amount), 0);

    const attTotal = (attendance ?? []).length;
    const attPresent = (attendance ?? []).filter(
      (a) => a.status === "present" || a.status === "late"
    ).length;
    const attRate = attTotal > 0 ? Math.round((attPresent / attTotal) * 10000) / 100 : 0;

    const classBreakdown = (classes ?? []).map((cls) => {
      const clsEn = (enrollments ?? []).filter((e) => e.class_id === cls.id);
      const clsPay = (payments ?? []).filter((p) => p.class_id === cls.id);
      const clsAtt = (attendance ?? []).filter((a) => a.class_id === cls.id);
      const clsPres = clsAtt.filter(
        (a) => a.status === "present" || a.status === "late"
      ).length;
      return {
        class_id: cls.id,
        title: cls.title,
        subject: cls.subject,
        enrolled: clsEn.length,
        collected: clsPay
          .filter((p) => p.status === "paid")
          .reduce((s, p) => s + Number(p.amount), 0),
        unpaid: clsPay
          .filter((p) => p.status === "unpaid")
          .reduce((s, p) => s + Number(p.amount), 0),
        attendance_rate:
          clsAtt.length > 0 ? Math.round((clsPres / clsAtt.length) * 10000) / 100 : 0,
      };
    });

    const { data: saved, error: saveErr } = await supabase
      .from("monthly_reports")
      .upsert(
        {
          institute_id: instituteId,
          report_month: reportMonth,
          total_revenue: totalRevenue,
          total_attendance_rate: attRate,
          active_students: uniqueStudents,
          report_payload: {
            unpaid_balance: unpaidBalance,
            free_card_count: freeCardCount,
            class_breakdown: classBreakdown,
          },
          generated_at: new Date().toISOString(),
        },
        { onConflict: "institute_id,report_month" }
      )
      .select()
      .single();

    if (saveErr) {
      setError(saveErr.message);
    } else if (saved) {
      setSelectedId(saved.id);
      router.refresh();
    }
    setGenerating(false);
  }

  function exportCsv() {
    if (!activeReport) return;
    const rows = activeReport.report_payload?.class_breakdown ?? [];
    const header = "Class,Subject,Enrolled,Collected,Unpaid,Attendance Rate (%)";
    const lines = rows.map(
      (r) =>
        `"${r.title}","${r.subject}",${r.enrolled},${r.collected},${r.unpaid},${r.attendance_rate}`
    );
    const csv = [header, ...lines].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${instituteName.replace(/\s+/g, "_")}_${activeReport.report_month}_report.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
            Automated Monthly Reports
          </h1>
          <p className="text-xs text-[#475569]">
            Compiled automatically at month-end via Supabase Edge Functions &
            pg_cron, or triggered on demand.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            onClick={generateCurrentMonthReport}
            disabled={generating}
          >
            <RefreshCw className={`h-4 w-4 ${generating ? "animate-spin" : ""}`} />
            {generating ? "Compiling..." : "Compile Current Month"}
          </Button>
          {activeReport && (
            <>
              <Button variant="outline" onClick={exportCsv}>
                <Download className="h-4 w-4" /> Export CSV
              </Button>
              <Button variant="secondary" onClick={() => window.print()}>
                <Printer className="h-4 w-4" /> Print / PDF
              </Button>
            </>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
          {error}
        </div>
      )}

      {!activeReport ? (
        <Card className="p-12 text-center">
          <FileBarChart className="mx-auto h-10 w-10 text-slate-300" />
          <h2 className="mt-3 text-sm font-semibold text-[#0F172A]">
            No monthly reports generated yet
          </h2>
          <p className="mt-1 text-xs text-[#475569]">
            Click &ldquo;Compile Current Month&rdquo; to generate your first
            financial and attendance breakdown.
          </p>
        </Card>
      ) : (
        <div className="space-y-6">
          {reports.length > 1 && (
            <div className="no-print flex flex-wrap gap-2">
              {reports.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setSelectedId(r.id)}
                  className={`rounded-lg border px-3 py-1.5 font-mono-num text-xs font-medium cursor-pointer ${
                    r.id === activeReport.id
                      ? "border-[#4F46E5] bg-indigo-50 text-[#4F46E5]"
                      : "border-[#E2E8F0] bg-white text-[#475569] hover:bg-slate-50"
                  }`}
                >
                  {r.report_month}
                </button>
              ))}
            </div>
          )}

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base">
                    {instituteName} —{" "}
                    {formatBillingMonth(activeReport.report_month)}
                  </CardTitle>
                  <CardDescription>
                    Generated{" "}
                    {new Date(activeReport.generated_at).toLocaleString()}
                  </CardDescription>
                </div>
                <Badge variant="indigo">{activeReport.report_month}</Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-4">
                <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                  <p className="text-xs text-[#475569]">Total Revenue</p>
                  <p className="mt-1 font-mono-num text-lg font-bold text-emerald-700">
                    {formatCurrency(Number(activeReport.total_revenue))}
                  </p>
                </div>
                <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                  <p className="text-xs text-[#475569]">Unpaid Balance</p>
                  <p className="mt-1 font-mono-num text-lg font-bold text-rose-700">
                    {formatCurrency(
                      Number(activeReport.report_payload?.unpaid_balance ?? 0)
                    )}
                  </p>
                </div>
                <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                  <p className="text-xs text-[#475569]">Attendance Rate</p>
                  <p className="mt-1 font-mono-num text-lg font-bold text-[#0F172A]">
                    {activeReport.total_attendance_rate}%
                  </p>
                </div>
                <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                  <p className="text-xs text-[#475569]">
                    Active Students / Free Cards
                  </p>
                  <p className="mt-1 font-mono-num text-lg font-bold text-[#0F172A]">
                    {activeReport.active_students} /{" "}
                    <span className="text-sky-700">
                      {activeReport.report_payload?.free_card_count ?? 0}
                    </span>
                  </p>
                </div>
              </div>

              <div>
                <h3 className="mb-3 text-sm font-semibold text-[#0F172A]">
                  Class-Wise Breakdown
                </h3>
                <div className="overflow-x-auto rounded-lg border border-[#E2E8F0]">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] uppercase text-[#475569]">
                      <tr>
                        <th className="px-4 py-2.5">Class</th>
                        <th className="px-4 py-2.5">Subject</th>
                        <th className="px-4 py-2.5">Enrolled</th>
                        <th className="px-4 py-2.5">Collected</th>
                        <th className="px-4 py-2.5">Unpaid</th>
                        <th className="px-4 py-2.5">Attendance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8F0]">
                      {(activeReport.report_payload?.class_breakdown ?? []).map(
                        (row) => (
                          <tr key={row.class_id}>
                            <td className="px-4 py-2.5 font-medium text-[#0F172A]">
                              {row.title}
                            </td>
                            <td className="px-4 py-2.5 text-[#475569]">
                              {row.subject}
                            </td>
                            <td className="px-4 py-2.5 font-mono-num">
                              {row.enrolled}
                            </td>
                            <td className="px-4 py-2.5 font-mono-num text-emerald-700">
                              {formatCurrency(row.collected)}
                            </td>
                            <td className="px-4 py-2.5 font-mono-num text-rose-700">
                              {formatCurrency(row.unpaid)}
                            </td>
                            <td className="px-4 py-2.5 font-mono-num">
                              {row.attendance_rate}%
                            </td>
                          </tr>
                        )
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
