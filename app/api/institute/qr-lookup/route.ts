import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/utils/supabase/server";
import { createAdminClient } from "@/utils/supabase/admin";
import { getCurrentBillingMonth } from "@/lib/utils";

const querySchema = z.object({
  instituteId: z.string().uuid(),
  token: z.string().min(3),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = querySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid QR token or institute" }, { status: 400 });
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Verify caller is the admin of this institute
    const { data: inst } = await supabase
      .from("institutes")
      .select("id")
      .eq("id", parsed.data.instituteId)
      .eq("admin_id", user.id)
      .single();

    if (!inst) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const cleanToken = parsed.data.token.trim().toUpperCase();
    const billingMonth = getCurrentBillingMonth();
    const todayDate = new Date().toISOString().slice(0, 10);

    // Use admin client if configured so even not-yet-enrolled students can be identified at front desk
    let db = supabase;
    try {
      db = createAdminClient();
    } catch {
      // Fallback to authenticated user client
    }

    const { data: studentRow, error: stuErr } = await db
      .from("students")
      .select("id, qr_code_token, guardian_contact, profiles(full_name, email, phone, avatar_url)")
      .eq("qr_code_token", cleanToken)
      .single();

    if (stuErr || !studentRow) {
      return NextResponse.json(
        { error: `No student found with QR token "${cleanToken}".` },
        { status: 404 }
      );
    }

    const [{ data: enrollments }, { data: fees }, { data: attToday }] =
      await Promise.all([
        db
          .from("enrollments")
          .select(
            `
            id,
            class_id,
            is_free_card,
            classes(
              id,
              title,
              subject,
              monthly_fee,
              day_of_week,
              start_time,
              end_time,
              profiles(full_name),
              classrooms(name_or_number)
            )
          `
          )
          .eq("student_id", studentRow.id)
          .eq("institute_id", parsed.data.instituteId)
          .eq("status", "active"),
        db
          .from("fee_payments")
          .select("class_id, status, receipt_number")
          .eq("student_id", studentRow.id)
          .eq("institute_id", parsed.data.instituteId)
          .eq("billing_month", billingMonth),
        db
          .from("attendance")
          .select("class_id, status")
          .eq("student_id", studentRow.id)
          .eq("institute_id", parsed.data.instituteId)
          .eq("date", todayDate),
      ]);

    const profile = studentRow.profiles as {
      full_name?: string;
      email?: string;
      phone?: string | null;
      avatar_url?: string | null;
    } | null;

    const mappedEnrollments = (enrollments ?? []).map((e) => {
      const cls = e.classes as unknown as {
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
      const feeRow = (fees ?? []).find((f) => f.class_id === e.class_id);
      const attRow = (attToday ?? []).find((a) => a.class_id === e.class_id);

      let feeStatus: "paid" | "unpaid" | "free_card" = "unpaid";
      if (e.is_free_card || feeRow?.status === "free_card") {
        feeStatus = "free_card";
      } else if (feeRow?.status === "paid") {
        feeStatus = "paid";
      }

      return {
        enrollmentId: e.id,
        classId: e.class_id,
        title: cls.title,
        subject: cls.subject,
        monthlyFee: Number(cls.monthly_fee),
        dayOfWeek: cls.day_of_week,
        startTime: cls.start_time,
        endTime: cls.end_time,
        hallName: cls.classrooms?.name_or_number ?? "Hall TBA",
        teacherName: cls.profiles?.full_name ?? "Lecturer",
        isFreeCard: e.is_free_card,
        feeStatus,
        receiptNumber: feeRow?.receipt_number,
        attendanceToday: (attRow?.status as "present" | "late" | "absent") ?? null,
      };
    });

    return NextResponse.json({
      student: {
        studentId: studentRow.id,
        fullName: profile?.full_name ?? "Student",
        email: profile?.email ?? "",
        phone: profile?.phone ?? null,
        avatarUrl: profile?.avatar_url ?? null,
        guardianContact: studentRow.guardian_contact,
        qrCodeToken: studentRow.qr_code_token,
        enrollments: mappedEnrollments,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Lookup failed" },
      { status: 500 }
    );
  }
}
