import { CheckCircle2, ClipboardCheck, Clock } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/utils/supabase/server";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export default async function StudentResultsPage() {
  const { userId } = await requireRole("student");
  const supabase = await createClient();

  const [{ data: results }, { data: attendance }] = await Promise.all([
    supabase
      .from("exam_results")
      .select("id, marks, grade, remarks, exams(title, exam_date, max_marks, classes(title, subject, profiles(full_name)))")
      .eq("student_id", userId)
      .eq("is_published", true),
    supabase
      .from("attendance")
      .select("id, date, status, check_in_time, classes(title, subject, profiles(full_name)), institutes(name)")
      .eq("student_id", userId)
      .order("date", { ascending: false })
      .limit(25),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
          Academic Progress & Attendance History
        </h1>
        <p className="text-xs text-[#475569]">
          View published exam marks, teacher remarks, and your verified QR
          check-in log.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <div className="flex items-center gap-2">
              <ClipboardCheck className="h-4 w-4 text-[#4F46E5]" />
              <CardTitle>Published Exam Results</CardTitle>
            </div>
            <CardDescription>
              Only results released by your teachers appear here
            </CardDescription>
          </CardHeader>
          <CardContent className="divide-y divide-[#E2E8F0]">
            {!results || results.length === 0 ? (
              <p className="py-8 text-center text-xs text-[#475569]">
                No published exam results yet.
              </p>
            ) : (
              results.map((r) => {
                const exam = r.exams as unknown as {
                  title: string;
                  exam_date: string;
                  max_marks: number;
                  classes?: {
                    title?: string;
                    subject?: string;
                    profiles?: { full_name?: string } | null;
                  } | null;
                } | null;

                return (
                  <div
                    key={r.id}
                    className="flex flex-col gap-2 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#0F172A]">
                        {exam?.title ?? "Exam"}
                      </p>
                      <p className="text-xs text-[#475569]">
                        {exam?.classes?.title} • Teacher:{" "}
                        {exam?.classes?.profiles?.full_name ?? "Teacher"} •{" "}
                        {exam?.exam_date}
                      </p>
                      {r.remarks && (
                        <p className="mt-1 text-xs italic text-slate-500">
                          &ldquo;{r.remarks}&rdquo;
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono-num text-sm font-bold text-[#0F172A]">
                        {r.marks} / {exam?.max_marks ?? 100}
                      </span>
                      <Badge variant="indigo">Grade {r.grade ?? "—"}</Badge>
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-emerald-600" />
              <CardTitle>Recent Attendance Log</CardTitle>
            </div>
            <CardDescription>Last 25 QR check-ins</CardDescription>
          </CardHeader>
          <CardContent className="divide-y divide-[#E2E8F0]">
            {!attendance || attendance.length === 0 ? (
              <p className="py-8 text-center text-xs text-[#475569]">
                No attendance records yet.
              </p>
            ) : (
              attendance.map((a) => {
                const cls = a.classes as {
                  title?: string;
                  profiles?: { full_name?: string } | null;
                } | null;
                const inst = a.institutes as { name?: string } | null;
                return (
                  <div
                    key={a.id}
                    className="flex items-center justify-between py-2.5 first:pt-0 last:pb-0"
                  >
                    <div>
                      <p className="text-xs font-medium text-[#0F172A]">
                        {cls?.title ?? "Class"}
                      </p>
                      <p className="text-[11px] text-[#475569]">
                        Teacher: {cls?.profiles?.full_name ?? "Teacher"} •{" "}
                        {inst?.name ?? "Institute"} •{" "}
                        <span className="font-mono-num">{a.date}</span>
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
                      <CheckCircle2 className="h-3 w-3" />
                      {a.status}
                    </Badge>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
