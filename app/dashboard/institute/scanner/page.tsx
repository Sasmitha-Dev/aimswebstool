import { requireRole } from "@/lib/auth";
import { createClient } from "@/utils/supabase/server";
import { InstituteOnboarding } from "@/components/institute/institute-onboarding";
import { QrScannerStation } from "@/components/institute/qr-scanner-station";

export default async function InstituteScannerPage() {
  const { userId } = await requireRole("institute_admin");
  const supabase = await createClient();

  const { data: institute } = await supabase
    .from("institutes")
    .select("id, name")
    .eq("admin_id", userId)
    .single();

  if (!institute) {
    return <InstituteOnboarding adminId={userId} />;
  }

  return (
    <QrScannerStation
      instituteId={institute.id}
      instituteName={institute.name}
      adminId={userId}
    />
  );
}
