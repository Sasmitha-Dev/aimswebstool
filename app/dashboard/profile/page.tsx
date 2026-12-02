import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { ProfileSettings } from "@/components/shared/profile-settings";
import { isGoldenEmail } from "@/lib/golden";
import type { UserRole } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function DashboardProfilePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  const role = (isGoldenEmail(user.email)
    ? "golden_admin"
    : profile?.role ?? user.user_metadata?.role ?? "student") as UserRole;

  let guardianContact = "";
  if (role === "student") {
    const { data: stu } = await supabase
      .from("students")
      .select("guardian_contact")
      .eq("id", user.id)
      .single();
    guardianContact = stu?.guardian_contact ?? "";
  }

  return (
    <DashboardShell
      role={role}
      fullName={profile?.full_name ?? user.user_metadata?.full_name ?? "User"}
      email={profile?.email ?? user.email ?? ""}
      avatarUrl={profile?.avatar_url ?? user.user_metadata?.avatar_url ?? null}
    >
      <ProfileSettings
        role={role}
        initialFullName={profile?.full_name ?? ""}
        initialEmail={profile?.email ?? user.email ?? ""}
        initialPhone={profile?.phone ?? ""}
        initialSubject={profile?.subject ?? ""}
        initialGuardianContact={guardianContact}
        initialAvatarUrl={profile?.avatar_url ?? user.user_metadata?.avatar_url ?? null}
      />
    </DashboardShell>
  );
}
