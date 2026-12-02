import React from "react";
import { requireRole } from "@/lib/auth";
import { DashboardShell } from "@/components/layout/dashboard-shell";

export default async function TeacherLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { profile } = await requireRole("teacher");

  return (
    <DashboardShell
      role="teacher"
      fullName={profile.full_name}
      email={profile.email}
      avatarUrl={profile.avatar_url}
    >
      {children}
    </DashboardShell>
  );
}
