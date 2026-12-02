"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BookOpen,
  Building2,
  Calendar,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Command,
  CreditCard,
  Crown,
  FileBarChart,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  MessageSquare,
  QrCode,
  Radio,
  ScanLine,
  UserCheck,
  UserCog,
  Users,
  X,
} from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import { Badge } from "@/components/ui/badge";
import { CommandPalette, type CommandItem } from "@/components/ui/command-palette";
import { NotificationBell } from "@/components/layout/notification-bell";
import { AimsChatter } from "@/components/shared/aims-chatter";
import { ThemeToggle, useTheme } from "@/components/theme-provider";
import { cn } from "@/lib/utils";
import type { UserRole } from "@/lib/types";

interface NavLinkItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

const navByRole: Record<UserRole, NavLinkItem[]> = {
  golden_admin: [
    { label: "Golden Portal", href: "/dashboard/golden", icon: Crown },
    { label: "Profile & Settings", href: "/dashboard/profile", icon: UserCog },
  ],
  institute_admin: [
    { label: "Overview", href: "/dashboard/institute", icon: LayoutDashboard },
    { label: "Live & Timetable", href: "/dashboard/institute/live", icon: Radio },
    { label: "QR Station", href: "/dashboard/institute/scanner", icon: ScanLine },
    { label: "Classes & Enrollment", href: "/dashboard/institute/classes", icon: GraduationCap },
    { label: "Students & Progress", href: "/dashboard/institute/students", icon: UserCheck },
    { label: "Classrooms & Halls", href: "/dashboard/institute/classrooms", icon: Building2 },
    { label: "Teachers & Notices", href: "/dashboard/institute/teachers", icon: Users },
    { label: "Special Events", href: "/dashboard/institute/events", icon: Megaphone },
    { label: "Monthly Reports", href: "/dashboard/institute/reports", icon: FileBarChart },
    { label: "Profile & Settings", href: "/dashboard/profile", icon: UserCog },
  ],
  teacher: [
    { label: "Workspace", href: "/dashboard/teacher", icon: LayoutDashboard },
    { label: "Timetable", href: "/dashboard/teacher/timetable", icon: Calendar },
    { label: "Classes & Free Cards", href: "/dashboard/teacher/classes", icon: GraduationCap },
    { label: "Students & Progress", href: "/dashboard/teacher/students", icon: UserCheck },
    { label: "Hall Booking", href: "/dashboard/teacher/halls", icon: Calendar },
    { label: "Exams & Results", href: "/dashboard/teacher/exams", icon: ClipboardCheck },
    { label: "Notices & Notes", href: "/dashboard/teacher/notices", icon: MessageSquare },
    { label: "Events", href: "/dashboard/teacher/events", icon: Megaphone },
    { label: "Profile & Settings", href: "/dashboard/profile", icon: UserCog },
  ],
  student: [
    { label: "Overview", href: "/dashboard/student", icon: LayoutDashboard },
    { label: "Classes", href: "/dashboard/student/classes", icon: BookOpen },
    { label: "My QR Pass", href: "/dashboard/student/qr-pass", icon: QrCode },
    { label: "Timetable & Reminders", href: "/dashboard/student/timetable", icon: Calendar },
    { label: "Events", href: "/dashboard/student/events", icon: Megaphone },
    { label: "Fees & Receipts", href: "/dashboard/student/fees", icon: CreditCard },
    { label: "Results & Attendance", href: "/dashboard/student/results", icon: ClipboardCheck },
    { label: "Profile & Settings", href: "/dashboard/profile", icon: UserCog },
  ],
};

const roleLabels: Record<UserRole, { label: string; variant: "indigo" | "emerald" | "sky" | "amber" }> = {
  golden_admin: { label: "Golden Portal", variant: "amber" },
  institute_admin: { label: "Institute Admin", variant: "indigo" },
  teacher: { label: "Teacher", variant: "emerald" },
  student: { label: "Student", variant: "sky" },
};

interface DashboardShellProps {
  role: UserRole;
  fullName: string;
  email: string;
  avatarUrl?: string | null;
  children: React.ReactNode;
}

export function DashboardShell({
  role,
  fullName,
  email,
  avatarUrl,
  children,
}: DashboardShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const { theme, toggleTheme } = useTheme();

  const navItems = navByRole[role] ?? [];
  const commandItems: CommandItem[] = [
    ...navItems.map((n) => ({
      label: n.label,
      href: n.href,
      section: roleLabels[role].label,
    })),
    { label: "Institute Directory", href: "/institutes", section: "Public" },
    { label: "Course Listings", href: "/courses", section: "Public" },
  ];

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          "no-print sticky top-0 hidden h-screen shrink-0 lg:flex flex-col border-r border-[#E2E8F0] bg-white transition-all duration-200",
          collapsed ? "w-[68px]" : "w-64"
        )}
      >
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-[#E2E8F0] px-4">
          <Link href="/" className="flex items-center gap-2.5 overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/aimslogo.jpeg"
              alt="AIMS Logo"
              className="h-8 w-8 shrink-0 rounded-lg object-cover border border-[#E2E8F0]"
            />
            {!collapsed && (
              <span className="text-sm font-bold tracking-tight text-[#0F172A]">
                AIMS
              </span>
            )}
          </Link>
          <button
            type="button"
            onClick={() => setCollapsed(!collapsed)}
            className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-[#0F172A] cursor-pointer"
            aria-label="Toggle sidebar"
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href ||
              (item.href !== "/dashboard/institute" &&
                item.href !== "/dashboard/teacher" &&
                item.href !== "/dashboard/student" &&
                item.href !== "/dashboard/golden" &&
                pathname.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  active
                    ? "bg-indigo-50 text-[#4F46E5]"
                    : "text-[#475569] hover:bg-slate-100 hover:text-[#0F172A]"
                )}
                title={collapsed ? item.label : undefined}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        <div className="shrink-0 border-t border-[#E2E8F0] p-3">
          {collapsed ? (
            <Link
              href="/dashboard/profile"
              title={`${fullName} (${email})`}
              className="mb-2 mx-auto flex h-9 w-9 items-center justify-center overflow-hidden rounded-full border border-[#E2E8F0] bg-indigo-50 text-xs font-bold text-[#4F46E5]"
            >
              {avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={avatarUrl}
                  alt={fullName}
                  className="h-full w-full object-cover"
                />
              ) : (
                fullName.slice(0, 2).toUpperCase()
              )}
            </Link>
          ) : (
            <Link
              href="/dashboard/profile"
              className="mb-2 block rounded-lg bg-[#F8FAFC] p-2.5 border border-[#E2E8F0] hover:border-[#4F46E5]"
            >
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#E2E8F0] bg-indigo-50 text-[11px] font-bold text-[#4F46E5]">
                  {avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={avatarUrl}
                      alt={fullName}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    fullName.slice(0, 2).toUpperCase()
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1.5">
                    <p className="truncate text-xs font-semibold text-[#0F172A]">
                      {fullName}
                    </p>
                    <Badge variant={roleLabels[role].variant}>
                      {roleLabels[role].label}
                    </Badge>
                  </div>
                  <p className="mt-0.5 truncate text-[11px] text-[#475569]">
                    {email}
                  </p>
                </div>
              </div>
            </Link>
          )}
          <button
            type="button"
            onClick={handleSignOut}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-[#475569] transition-colors hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!collapsed && <span>Sign out</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/35 lg:hidden"
          onClick={() => setMobileOpen(false)}
        >
          <aside
            className="flex h-full w-68 flex-col bg-white border-r border-[#E2E8F0]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex h-14 items-center justify-between border-b border-[#E2E8F0] px-4">
              <div className="flex items-center gap-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/aimslogo.jpeg"
                  alt="AIMS Logo"
                  className="h-8 w-8 shrink-0 rounded-lg object-cover border border-[#E2E8F0]"
                />
                <span className="text-sm font-bold text-[#0F172A]">AIMS</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 overflow-y-auto p-3">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium",
                      active
                        ? "bg-indigo-50 text-[#4F46E5]"
                        : "text-[#475569] hover:bg-slate-100"
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
            <div className="border-t border-[#E2E8F0] p-3 space-y-2">
              <Link
                href="/dashboard/profile"
                onClick={() => setMobileOpen(false)}
                className="block rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-2.5"
              >
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#E2E8F0] bg-indigo-50 text-[11px] font-bold text-[#4F46E5]">
                    {avatarUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={avatarUrl}
                        alt={fullName}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      fullName.slice(0, 2).toUpperCase()
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <p className="truncate text-xs font-semibold text-[#0F172A]">
                        {fullName}
                      </p>
                      <Badge variant={roleLabels[role].variant}>
                        {roleLabels[role].label}
                      </Badge>
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-[#475569]">
                      {email}
                    </p>
                  </div>
                </div>
              </Link>
              <div className="flex items-center justify-between rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2">
                <span className="text-xs font-medium text-[#0F172A]">
                  {theme === "dark" ? "Dark Theme" : "Light Theme"}
                </span>
                <button
                  type="button"
                  onClick={toggleTheme}
                  className="rounded-md border border-[#E2E8F0] bg-white px-2.5 py-1 text-xs font-medium text-[#0F172A] cursor-pointer"
                >
                  Switch to {theme === "dark" ? "Light" : "Dark"}
                </button>
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-rose-600 hover:bg-rose-50"
              >
                <LogOut className="h-4 w-4" />
                <span>Sign out</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[#E2E8F0] bg-white/95 px-4 backdrop-blur-sm lg:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg border border-[#E2E8F0] p-1.5 text-[#475569] hover:bg-slate-50 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              className="flex items-center gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-xs text-[#475569] transition-colors hover:border-slate-300 hover:text-[#0F172A] cursor-pointer"
            >
              <Command className="h-3.5 w-3.5" />
              <span>Quick search...</span>
              <kbd className="hidden rounded border border-[#E2E8F0] bg-white px-1.5 py-0.5 font-mono text-[10px] text-slate-500 sm:inline-block">
                ⌘K
              </kbd>
            </button>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href="/courses"
              className="hidden text-xs font-medium text-[#475569] hover:text-[#0F172A] sm:inline-block"
            >
              Browse Courses
            </Link>
            <div className="hidden sm:inline-flex">
              <ThemeToggle />
            </div>
            <Badge variant={roleLabels[role].variant}>
              {roleLabels[role].label}
            </Badge>
            <NotificationBell />
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6">
          <div className="mx-auto max-w-7xl">{children}</div>
        </main>
      </div>

      <CommandPalette
        items={commandItems}
        open={cmdOpen}
        onOpenChange={setCmdOpen}
      />
      <AimsChatter role={role} />
    </div>
  );
}
