import { requireRole } from "@/lib/auth";
import { createClient } from "@/utils/supabase/server";
import { QrPassCard } from "@/components/student/qr-pass-card";

export default async function StudentQrPassPage() {
  const { userId, profile } = await requireRole("student");
  const supabase = await createClient();

  let { data: student } = await supabase
    .from("students")
    .select("qr_code_token, guardian_contact")
    .eq("id", userId)
    .single();

  if (!student) {
    const { data: created } = await supabase
      .from("students")
      .insert({ id: userId })
      .select("qr_code_token, guardian_contact")
      .single();
    student = created;
  }

  return (
    <QrPassCard
      fullName={profile.full_name}
      email={profile.email}
      qrToken={student?.qr_code_token ?? `AIMS-${userId.slice(0, 8).toUpperCase()}`}
      guardianContact={student?.guardian_contact ?? null}
    />
  );
}
