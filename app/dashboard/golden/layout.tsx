import React from "react";
import { requireRole } from "@/lib/auth";
import { DashboardShell } from "@/components/layout/dashboard-shell";

export default async function GoldenLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { profile } = await requireRole("golden_admin");

  return (
    <DashboardShell
      role="golden_admin"
      fullName={profile.full_name}
      email={profile.email}
      avatarUrl={profile.avatar_url}
    >
      {children}
    </DashboardShell>
  );
}
