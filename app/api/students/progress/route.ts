import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/utils/supabase/server";
import { createAdminClient } from "@/utils/supabase/admin";
import { getCurrentBillingMonth } from "@/lib/utils";

const querySchema = z.object({
  studentId: z.string().uuid(),
  scope: z.enum(["institute", "teacher"]),
  instituteId: z.string().uuid().optional(),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = querySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { studentId, scope, instituteId } = parsed.data;
    const billingMonth = getCurrentBillingMonth();

    let db = supabase;
    try {
      db = createAdminClient();
    } catch {
      // Fallback to authenticated user client
    }

    let allowedClassIds: string[] = [];

    if (scope === "institute") {
      if (!instituteId) {
        return NextResponse.json({ error: "Missing instituteId" }, { status: 400 });
      }
      const { data: inst } = await supabase
        .from("institutes")
        .select("id")
        .eq("id", instituteId)
        .eq("admin_id", user.id)
        .single();
      if (!inst) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
      const { data: instClasses } = await db
        .from("classes")
        .select("id")
        .eq("institute_id", instituteId);
      allowedClassIds = (instClasses ?? []).map((c) => c.id);
    } else {
      const { data: teacherClasses } = await db
        .from("classes")
        .select("id")
        .eq("teacher_id", user.id);
      allowedClassIds = (teacherClasses ?? []).map((c) => c.id);
    }

    if (allowedClassIds.length === 0) {
      return NextResponse.json({ error: "No classes in scope" }, { status: 404 });
    }

    // Fetch student profile & QR record
    const { data: studentRow, error: stuErr } = await db
      .from("students")
      .select("id, qr_code_token, guardian_contact, profiles(full_name, email, phone, created_at)")
      .eq("id", studentId)
      .single();

    if (stuErr || !studentRow) {
      return NextResponse.json({ error: "Student not found" }, { status: 404 });
    }

    // Fetch enrollments, fees, attendance, and exams scoped to allowedClassIds
    const [{ data: enrollments }, { data: fees }, { data: attendance }, { data: exams }] =
      await Promise.all([
        db
          .from("enrollments")
          .select(
            "id, class_id, institute_id, is_free_card, status, enrolled_at, classes(id, title, subject, monthly_fee, day_of_week, start_time, end_time, profiles(full_name), classrooms(name_or_number)), institutes(name)"
          )
          .eq("student_id", studentId)
          .in("class_id", allowedClassIds)
          .order("enrolled_at", { ascending: false }),
        db
          .from("fee_payments")
          .select("id, class_id, billing_month, amount, status, receipt_number, paid_at, classes(title)")
          .eq("student_id", studentId)
          .in("class_id", allowedClassIds)
          .order("billing_month", { ascending: false }),
        db
          .from("attendance")
          .select("id, class_id, date, check_in_time, status, classes(title)")
          .eq("student_id", studentId)
          .in("class_id", allowedClassIds)
          .order("date", { ascending: false })
          .limit(50),
        db
          .from("exams")
          .select("id, class_id, title, exam_date, max_marks, classes(title)")
          .in("class_id", allowedClassIds)
          .order("exam_date", { ascending: false }),
      ]);

    const enrolledClassIds = (enrollments ?? []).map((e) => e.class_id);
    const relevantExams = (exams ?? []).filter((ex) =>
      enrolledClassIds.includes(ex.class_id)
    );
    const relevantExamIds = relevantExams.map((ex) => ex.id);

    const { data: examResults } =
      relevantExamIds.length > 0
        ? await db
            .from("exam_results")
            .select("id, exam_id, marks, grade, remarks, is_published")
            .eq("student_id", studentId)
            .in("exam_id", relevantExamIds)
        : { data: [] };

    const profile = studentRow.profiles as {
      full_name?: string;
      email?: string;
      phone?: string | null;
      created_at?: string;
    } | null;

    const joinedClasses = (enrollments ?? []).map((en) => {
      const cls = en.classes as unknown as {
        id: string;
        title: string;
        subject: string;
        monthly_fee: number;
        day_of_week: number;
        start_time: string;
        end_time: string;
        profiles?: { full_name?: string } | null;
        classrooms?: { name_or_number?: string } | null;
      };
      const inst = en.institutes as { name?: string } | null;
      const currentPay = (fees ?? []).find(
        (f) => f.class_id === en.class_id && f.billing_month === billingMonth
      );

      let currentFeeStatus: "paid" | "unpaid" | "free_card" = "unpaid";
      if (en.is_free_card || currentPay?.status === "free_card") {
        currentFeeStatus = "free_card";
      } else if (currentPay?.status === "paid") {
        currentFeeStatus = "paid";
      }

      return {
        enrollmentId: en.id,
        classId: en.class_id,
        title: cls.title,
        subject: cls.subject,
        teacherName: cls.profiles?.full_name ?? "Teacher",
        instituteName: inst?.name ?? "Institute",
        hallName: cls.classrooms?.name_or_number ?? "TBA",
        dayOfWeek: cls.day_of_week,
        startTime: cls.start_time,
        endTime: cls.end_time,
        monthlyFee: Number(cls.monthly_fee),
        admissionStatus: en.status as "active" | "suspended" | "completed",
        enrolledAt: en.enrolled_at,
        isFreeCard: en.is_free_card,
        currentFeeStatus,
        receiptNumber: currentPay?.receipt_number ?? null,
      };
    });

    const examProgress = relevantExams.map((ex) => {
      const res = (examResults ?? []).find((r) => r.exam_id === ex.id);
      return {
        examId: ex.id,
        title: ex.title,
        classTitle: (ex.classes as { title?: string } | null)?.title ?? "Class",
        examDate: ex.exam_date,
        maxMarks: Number(ex.max_marks),
        marks: res ? Number(res.marks) : null,
        grade: res?.grade ?? null,
        remarks: res?.remarks ?? null,
        examStatus: !res
          ? "not_graded"
          : res.is_published
          ? "published"
          : "draft",
      };
    });

    const attendanceRecords = (attendance ?? []).map((a) => ({
      id: a.id,
      date: a.date,
      checkInTime: a.check_in_time,
      status: a.status as "present" | "late" | "absent",
      classTitle: (a.classes as { title?: string } | null)?.title ?? "Class",
    }));

    const feeHistory = (fees ?? []).map((f) => ({
      id: f.id,
      billingMonth: f.billing_month,
      amount: Number(f.amount),
      status: f.status as "paid" | "unpaid" | "free_card",
      receiptNumber: f.receipt_number,
      paidAt: f.paid_at,
      classTitle: (f.classes as { title?: string } | null)?.title ?? "Class",
    }));

    return NextResponse.json({
      student: {
        id: studentRow.id,
        fullName: profile?.full_name ?? "Student",
        email: profile?.email ?? "",
        phone: profile?.phone ?? null,
        guardianContact: studentRow.guardian_contact,
        qrCodeToken: studentRow.qr_code_token,
        joinedPlatformAt: profile?.created_at ?? null,
        billingMonth,
        joinedClasses,
        examProgress,
        attendanceRecords,
        feeHistory,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load progress" },
      { status: 500 }
    );
  }
}
