import { requireRole } from "@/lib/auth";
import { createClient } from "@/utils/supabase/server";
import { FeesReceipts } from "@/components/student/fees-receipts";
import { getCurrentBillingMonth } from "@/lib/utils";

export default async function StudentFeesPage() {
  const { userId, profile } = await requireRole("student");
  const supabase = await createClient();
  const billingMonth = getCurrentBillingMonth();

  const [{ data: enrollments }, { data: payments }] = await Promise.all([
    supabase
      .from("enrollments")
      .select("class_id, is_free_card, classes(title, monthly_fee, profiles(full_name)), institutes(name)")
      .eq("student_id", userId)
      .eq("status", "active"),
    supabase
      .from("fee_payments")
      .select("id, class_id, billing_month, amount, status, receipt_number, paid_at, classes(title, profiles(full_name)), institutes(name)")
      .eq("student_id", userId)
      .order("billing_month", { ascending: false }),
  ]);

  const currentStatus = (enrollments ?? []).map((en) => {
    const cls = en.classes as {
      title?: string;
      monthly_fee?: number;
      profiles?: { full_name?: string } | null;
    } | null;
    const inst = en.institutes as { name?: string } | null;
    const pay = (payments ?? []).find(
      (p) => p.class_id === en.class_id && p.billing_month === billingMonth
    );

    let status: "paid" | "unpaid" | "free_card" = "unpaid";
    if (en.is_free_card || pay?.status === "free_card") status = "free_card";
    else if (pay?.status === "paid") status = "paid";

    return {
      classId: en.class_id,
      classTitle: cls?.title ?? "Class",
      teacherName: cls?.profiles?.full_name ?? "Teacher",
      instituteName: inst?.name ?? "Institute",
      monthlyFee: Number(cls?.monthly_fee ?? 0),
      status,
      receiptNumber: pay?.receipt_number,
    };
  });

  const receipts = (payments ?? []).map((p) => {
    const cls = p.classes as {
      title?: string;
      profiles?: { full_name?: string } | null;
    } | null;
    return {
      id: p.id,
      billing_month: p.billing_month,
      amount: Number(p.amount),
      status: p.status as "paid" | "unpaid" | "free_card",
      receipt_number: p.receipt_number,
      paid_at: p.paid_at,
      class_title: cls?.title ?? "Class",
      teacher_name: cls?.profiles?.full_name ?? "Teacher",
      institute_name:
        (p.institutes as { name?: string } | null)?.name ?? "Institute",
    };
  });

  return (
    <FeesReceipts
      studentName={profile.full_name}
      billingMonth={billingMonth}
      currentStatus={currentStatus}
      receipts={receipts}
    />
  );
}
