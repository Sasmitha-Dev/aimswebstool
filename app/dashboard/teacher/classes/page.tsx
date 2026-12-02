import { requireRole } from "@/lib/auth";
import { createClient } from "@/utils/supabase/server";
import { TeacherClassesManager } from "@/components/teacher/teacher-classes-manager";
import { getCurrentBillingMonth } from "@/lib/utils";

export default async function TeacherClassesPage() {
  const { userId } = await requireRole("teacher");
  const supabase = await createClient();
  const billingMonth = getCurrentBillingMonth();

  const { data: classes } = await supabase
    .from("classes")
    .select("id, institute_id, classroom_id, title, subject, monthly_fee, day_of_week, start_time, end_time, institutes(name)")
    .eq("teacher_id", userId)
    .eq("is_active", true)
    .order("title");

  const classIds = (classes ?? []).map((c) => c.id);
  const instIds = Array.from(new Set((classes ?? []).map((c) => c.institute_id)));

  const [{ data: enrollments }, { data: payments }, { data: attendance }, { data: classrooms }] =
    classIds.length > 0
      ? await Promise.all([
          supabase
            .from("enrollments")
            .select("id, class_id, student_id, is_free_card, students(id, profiles(full_name, email))")
            .in("class_id", classIds)
            .eq("status", "active"),
          supabase
            .from("fee_payments")
            .select("class_id, student_id, status")
            .in("class_id", classIds)
            .eq("billing_month", billingMonth),
          supabase
            .from("attendance")
            .select("class_id, student_id")
            .in("class_id", classIds),
          supabase
            .from("classrooms")
            .select("id, institute_id, name_or_number, max_capacity")
            .in("institute_id", instIds)
            .eq("is_active", true)
            .order("name_or_number"),
        ])
      : [{ data: [] }, { data: [] }, { data: [] }, { data: [] }];

  const detailedClasses = (classes ?? []).map((cls) => {
    const clsEnrollments = (enrollments ?? []).filter((e) => e.class_id === cls.id);
    const instHalls = (classrooms ?? [])
      .filter((h) => h.institute_id === cls.institute_id)
      .map((h) => ({
        id: h.id,
        name_or_number: h.name_or_number,
        max_capacity: h.max_capacity,
      }));
    return {
      id: cls.id,
      title: cls.title,
      subject: cls.subject,
      instituteName:
        (cls.institutes as { name?: string } | null)?.name ?? "Institute",
      monthlyFee: Number(cls.monthly_fee),
      dayOfWeek: cls.day_of_week,
      startTime: cls.start_time,
      endTime: cls.end_time,
      classroomId: cls.classroom_id,
      classrooms: instHalls,
      students: clsEnrollments.map((en) => {
        const stu = en.students as {
          id?: string;
          profiles?: { full_name?: string; email?: string } | null;
        } | null;
        const pay = (payments ?? []).find(
          (p) => p.class_id === cls.id && p.student_id === en.student_id
        );
        const attCount = (attendance ?? []).filter(
          (a) => a.class_id === cls.id && a.student_id === en.student_id
        ).length;

        let feeStatus: "paid" | "unpaid" | "free_card" = "unpaid";
        if (en.is_free_card || pay?.status === "free_card") feeStatus = "free_card";
        else if (pay?.status === "paid") feeStatus = "paid";

        return {
          enrollmentId: en.id,
          studentId: en.student_id,
          fullName: stu?.profiles?.full_name ?? "Student",
          email: stu?.profiles?.email ?? "",
          isFreeCard: en.is_free_card,
          feeStatus,
          attendanceCount: attCount,
        };
      }),
    };
  });

  return <TeacherClassesManager teacherId={userId} classes={detailedClasses} />;
}
