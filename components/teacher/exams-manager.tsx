"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, ClipboardPlus, Printer, Send } from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

interface ExamClass {
  id: string;
  title: string;
  students: { id: string; full_name: string }[];
}

interface ExamItem {
  id: string;
  class_id: string;
  class_title: string;
  title: string;
  exam_date: string;
  max_marks: number;
  results: {
    id: string;
    student_id: string;
    marks: number;
    grade: string | null;
    remarks: string | null;
    is_published: boolean;
  }[];
}

function computeGrade(marks: number, max: number): string {
  const pct = (marks / max) * 100;
  if (pct >= 75) return "A";
  if (pct >= 65) return "B";
  if (pct >= 55) return "C";
  if (pct >= 40) return "S";
  return "F";
}

export function ExamsManager({
  teacherId,
  classes,
  exams,
}: {
  teacherId: string;
  classes: ExamClass[];
  exams: ExamItem[];
}) {
  const router = useRouter();
  const [classId, setClassId] = useState(classes[0]?.id ?? "");
  const [title, setTitle] = useState("");
  const [examDate, setExamDate] = useState(new Date().toISOString().slice(0, 10));
  const [maxMarks, setMaxMarks] = useState("100");
  const [creating, setCreating] = useState(false);

  const [selectedExamId, setSelectedExamId] = useState(exams[0]?.id ?? "");
  const activeExam = exams.find((e) => e.id === selectedExamId) ?? exams[0];
  const activeExamClass = classes.find((c) => c.id === activeExam?.class_id);

  const [marksDraft, setMarksDraft] = useState<
    Record<string, { marks: string; remarks: string }>
  >({});
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function handleCreateExam(e: React.FormEvent) {
    e.preventDefault();
    if (!classId || !title.trim()) return;
    setCreating(true);
    const supabase = createClient();
    const { data, error } = await supabase
      .from("exams")
      .insert({
        class_id: classId,
        teacher_id: teacherId,
        title: title.trim(),
        exam_date: examDate,
        max_marks: Number(maxMarks),
      })
      .select()
      .single();

    if (!error && data) {
      setSelectedExamId(data.id);
      setTitle("");
      router.refresh();
    }
    setCreating(false);
  }

  async function saveMarks(publish: boolean) {
    if (!activeExam || !activeExamClass) return;
    setSaving(true);
    setMsg(null);
    const supabase = createClient();

    const rows = activeExamClass.students.map((stu) => {
      const existing = activeExam.results.find((r) => r.student_id === stu.id);
      const draft = marksDraft[stu.id];
      const marksVal = Number(draft?.marks ?? existing?.marks ?? 0);
      const remarksVal = draft?.remarks ?? existing?.remarks ?? "";
      return {
        exam_id: activeExam.id,
        student_id: stu.id,
        marks: marksVal,
        grade: computeGrade(marksVal, activeExam.max_marks),
        remarks: remarksVal || null,
        is_published: publish,
      };
    });

    if (rows.length > 0) {
      const { error } = await supabase
        .from("exam_results")
        .upsert(rows, { onConflict: "exam_id,student_id" });
      if (error) setMsg(error.message);
      else
        setMsg(
          publish
            ? "Results saved and published to students."
            : "Draft marks saved."
        );
    }

    setSaving(false);
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
            Exams, Grading & Performance Reports
          </h1>
          <p className="text-xs text-[#475569]">
            Create assessments, enter marks, publish results, and print student
            report sheets.
          </p>
        </div>
        {activeExam && (
          <Button variant="outline" onClick={() => window.print()}>
            <Printer className="h-4 w-4" /> Print Report Sheet
          </Button>
        )}
      </div>

      {msg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs text-emerald-700">
          {msg}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="no-print lg:col-span-4">
          <CardHeader>
            <CardTitle>Organize New Exam</CardTitle>
            <CardDescription>
              Schedule an assessment for one of your classes
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <form onSubmit={handleCreateExam} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Class</label>
                <Select
                  value={classId}
                  onChange={(e) => setClassId(e.target.value)}
                >
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">
                  Exam Title
                </label>
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Term 1 Mechanics Evaluation"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-xs font-medium">Date</label>
                  <Input
                    type="date"
                    value={examDate}
                    onChange={(e) => setExamDate(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">
                    Max Marks
                  </label>
                  <Input
                    type="number"
                    min={1}
                    value={maxMarks}
                    onChange={(e) => setMaxMarks(e.target.value)}
                    required
                  />
                </div>
              </div>
              <Button
                type="submit"
                className="w-full"
                disabled={creating || !classId}
              >
                <ClipboardPlus className="h-4 w-4" />
                {creating ? "Creating..." : "Create Exam"}
              </Button>
            </form>

            <div className="border-t border-[#E2E8F0] pt-4">
              <p className="mb-2 text-xs font-semibold text-[#0F172A]">
                Your Exams
              </p>
              <div className="space-y-1.5">
                {exams.map((ex) => (
                  <button
                    key={ex.id}
                    type="button"
                    onClick={() => setSelectedExamId(ex.id)}
                    className={`w-full rounded-lg border px-3 py-2 text-left text-xs cursor-pointer ${
                      ex.id === activeExam?.id
                        ? "border-[#4F46E5] bg-indigo-50 text-[#4F46E5]"
                        : "border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-slate-50"
                    }`}
                  >
                    <p className="font-semibold">{ex.title}</p>
                    <p className="text-[11px] opacity-75">
                      {ex.class_title} • {ex.exam_date}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-8">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>
                  {activeExam ? activeExam.title : "Select an Exam"}
                </CardTitle>
                <CardDescription>
                  {activeExam
                    ? `${activeExam.class_title} • Max Marks: ${activeExam.max_marks}`
                    : "Create or select an exam to enter marks"}
                </CardDescription>
              </div>
              {activeExam &&
                activeExam.results.some((r) => r.is_published) && (
                  <Badge variant="emerald">Published</Badge>
                )}
            </div>
          </CardHeader>
          <CardContent>
            {!activeExam || !activeExamClass ? (
              <p className="py-8 text-center text-xs text-[#475569]">
                No exam selected.
              </p>
            ) : activeExamClass.students.length === 0 ? (
              <p className="py-8 text-center text-xs text-[#475569]">
                No students enrolled in {activeExamClass.title}.
              </p>
            ) : (
              <div className="space-y-4">
                <div className="overflow-x-auto rounded-lg border border-[#E2E8F0]">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] uppercase text-[#475569]">
                      <tr>
                        <th className="px-3 py-2.5">Student</th>
                        <th className="px-3 py-2.5 w-28">
                          Marks (/{activeExam.max_marks})
                        </th>
                        <th className="px-3 py-2.5 w-20">Grade</th>
                        <th className="px-3 py-2.5">Teacher Remarks</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8F0]">
                      {activeExamClass.students.map((stu) => {
                        const existing = activeExam.results.find(
                          (r) => r.student_id === stu.id
                        );
                        const draft = marksDraft[stu.id];
                        const valStr =
                          draft?.marks ??
                          (existing ? String(existing.marks) : "");
                        const grade = valStr
                          ? computeGrade(Number(valStr), activeExam.max_marks)
                          : "—";

                        return (
                          <tr key={stu.id}>
                            <td className="px-3 py-2 font-medium text-[#0F172A]">
                              {stu.full_name}
                            </td>
                            <td className="px-3 py-2">
                              <Input
                                type="number"
                                min={0}
                                max={activeExam.max_marks}
                                value={valStr}
                                onChange={(e) =>
                                  setMarksDraft((prev) => ({
                                    ...prev,
                                    [stu.id]: {
                                      marks: e.target.value,
                                      remarks:
                                        prev[stu.id]?.remarks ??
                                        existing?.remarks ??
                                        "",
                                    },
                                  }))
                                }
                                className="h-8 font-mono-num text-xs"
                              />
                            </td>
                            <td className="px-3 py-2">
                              <Badge variant="indigo">{grade}</Badge>
                            </td>
                            <td className="px-3 py-2">
                              <Input
                                value={draft?.remarks ?? existing?.remarks ?? ""}
                                onChange={(e) =>
                                  setMarksDraft((prev) => ({
                                    ...prev,
                                    [stu.id]: {
                                      marks:
                                        prev[stu.id]?.marks ??
                                        (existing ? String(existing.marks) : "0"),
                                      remarks: e.target.value,
                                    },
                                  }))
                                }
                                placeholder="Good progress..."
                                className="h-8 text-xs"
                              />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="no-print flex flex-wrap justify-end gap-2">
                  <Button
                    variant="outline"
                    onClick={() => saveMarks(false)}
                    disabled={saving}
                  >
                    <CheckCircle2 className="h-4 w-4" /> Save Draft
                  </Button>
                  <Button onClick={() => saveMarks(true)} disabled={saving}>
                    <Send className="h-4 w-4" /> Save & Publish Results
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
