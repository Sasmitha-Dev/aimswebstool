import { requireRole } from "@/lib/auth";
import { createClient } from "@/utils/supabase/server";
import { InstituteOnboarding } from "@/components/institute/institute-onboarding";
import { ReportsViewer } from "@/components/institute/reports-viewer";
import type { MonthlyReport } from "@/lib/types";

export default async function InstituteReportsPage() {
  const { userId } = await requireRole("institute_admin");
  const supabase = await createClient();

  const { data: institute } = await supabase
    .from("institutes")
    .select("id, name")
    .eq("admin_id", userId)
    .single();

  if (!institute) return <InstituteOnboarding adminId={userId} />;

  const { data: reports } = await supabase
    .from("monthly_reports")
    .select("*")
    .eq("institute_id", institute.id)
    .order("report_month", { ascending: false });

  return (
    <ReportsViewer
      instituteId={institute.id}
      instituteName={institute.name}
      reports={(reports ?? []) as MonthlyReport[]}
    />
  );
}
