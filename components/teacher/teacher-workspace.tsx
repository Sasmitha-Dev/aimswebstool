"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Building2, Calendar, GraduationCap, Plus, Trash2, Users } from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ConfirmDialog, type ConfirmState } from "@/components/ui/confirm-dialog";
import { formatCurrency, formatTime12h, getDayName } from "@/lib/utils";

interface AffiliatedInstitute {
  id: string;
  name: string;
  status: "active" | "pending";
}

interface TeacherClassSummary {
  id: string;
  institute_id: string;
  institute_name: string;
  title: string;
  subject: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  hall_name: string;
  monthly_fee: number;
  enrolled_count: number;
  collected_amount: number;
}

export function TeacherWorkspace({
  teacherId,
  affiliations,
  allInstitutes,
  classes,
}: {
  teacherId: string;
  affiliations: AffiliatedInstitute[];
  allInstitutes: { id: string; name: string }[];
  classes: TeacherClassSummary[];
}) {
  const router = useRouter();
  const [selectedInstitute, setSelectedInstitute] = useState<string>("all");
  const [joinInstituteId, setJoinInstituteId] = useState<string>("");
  const [joining, setJoining] = useState(false);
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(id);
  }, []);

  function isClassLive(cls: TeacherClassSummary) {
    if (cls.day_of_week !== now.getDay()) return false;
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    const ss = String(now.getSeconds()).padStart(2, "0");
    const current = `${hh}:${mm}:${ss}`;
    return current >= cls.start_time && current <= cls.end_time;
  }

  const unaffiliated = allInstitutes.filter(
    (inst) => !affiliations.some((a) => a.id === inst.id)
  );

  const filteredClasses = useMemo(() => {
    if (selectedInstitute === "all") return classes;
    return classes.filter((c) => c.institute_id === selectedInstitute);
  }, [classes, selectedInstitute]);

  const totalStudents = filteredClasses.reduce((s, c) => s + c.enrolled_count, 0);
  const totalCollected = filteredClasses.reduce((s, c) => s + c.collected_amount, 0);

  function requestAffiliation(e: React.FormEvent) {
    e.preventDefault();
    if (!joinInstituteId) return;
    const inst = allInstitutes.find((i) => i.id === joinInstituteId);
    setConfirmState({
      title: "Confirm Join Institute",
      description: `Send an affiliation request to join "${inst?.name ?? "this institute"}"?`,
      confirmLabel: "Send Join Request",
      variant: "primary",
      onConfirm: async () => {
        setJoining(true);
        const supabase = createClient();
        await supabase.from("institute_teachers").insert({
          institute_id: joinInstituteId,
          teacher_id: teacherId,
          status: "pending",
        });
        setJoinInstituteId("");
        setJoining(false);
        router.refresh();
      },
    });
  }

  async function leaveInstitute(instituteId: string) {
    const supabase = createClient();
    await supabase
      .from("institute_teachers")
      .delete()
      .eq("institute_id", instituteId)
      .eq("teacher_id", teacherId);
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <ConfirmDialog
        state={confirmState}
        onClose={() => setConfirmState(null)}
        loading={joining}
      />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
            Teacher Workspace
          </h1>
          <p className="text-xs text-[#475569]">
            Unified multi-institute timetable, class sizes, and fee collection
            overview.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Select
            value={selectedInstitute}
            onChange={(e) => setSelectedInstitute(e.target.value)}
            className="w-56"
          >
            <option value="all">All Affiliated Institutes</option>
            {affiliations
              .filter((a) => a.status === "active")
              .map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
          </Select>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#475569]">
                Affiliated Institutes
              </span>
              <Building2 className="h-4 w-4 text-slate-400" />
            </div>
            <p className="mt-2 font-mono-num text-2xl font-bold text-[#0F172A]">
              {affiliations.filter((a) => a.status === "active").length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#475569]">
                Active Classes / Enrolled
              </span>
              <Users className="h-4 w-4 text-slate-400" />
            </div>
            <p className="mt-2 font-mono-num text-2xl font-bold text-[#0F172A]">
              {filteredClasses.length}{" "}
              <span className="text-sm font-normal text-[#475569]">
                ({totalStudents} students)
              </span>
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#475569]">
                Current Month Collections
              </span>
              <GraduationCap className="h-4 w-4 text-slate-400" />
            </div>
            <p className="mt-2 font-mono-num text-2xl font-bold text-emerald-700">
              {formatCurrency(totalCollected)}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Consolidated Timetable */}
        <Card className="lg:col-span-8">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Consolidated Weekly Timetable</CardTitle>
                <CardDescription>
                  Your scheduled classes across selected institute(s)
                </CardDescription>
              </div>
              <Link
                href="/dashboard/teacher/halls"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4F46E5] hover:underline"
              >
                <Calendar className="h-3.5 w-3.5" /> Book Extra Hall
              </Link>
            </div>
          </CardHeader>
          <CardContent className="divide-y divide-[#E2E8F0]">
            {filteredClasses.length === 0 ? (
              <p className="py-8 text-center text-xs text-[#475569]">
                No classes assigned yet. Request affiliation with an institute
                or ask your institute admin to assign you to a class.
              </p>
            ) : (
              filteredClasses.map((cls) => {
                const live = isClassLive(cls);
                return (
                  <div
                    key={cls.id}
                    className={`flex flex-col gap-2 py-3.5 px-2 rounded-lg first:pt-2 last:pb-2 sm:flex-row sm:items-center sm:justify-between ${
                      live ? "bg-emerald-50" : ""
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-semibold text-[#0F172A]">
                          {cls.title}
                        </p>
                        <Badge variant="indigo">{cls.institute_name}</Badge>
                        {live && (
                          <Badge variant="emerald">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                            Active Now
                          </Badge>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-[#475569]">
                        {cls.subject} • {cls.hall_name} •{" "}
                        <span className="font-mono-num">
                          {cls.enrolled_count} enrolled
                        </span>
                      </p>
                    </div>
                    <div className="text-left sm:text-right">
                      <p className="text-xs font-medium text-[#0F172A]">
                        {getDayName(cls.day_of_week)}
                      </p>
                      <p className="font-mono-num text-xs text-[#475569]">
                        {formatTime12h(cls.start_time)} –{" "}
                        {formatTime12h(cls.end_time)}
                      </p>
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        {/* Institute Affiliations */}
        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle>Institute Affiliations</CardTitle>
            <CardDescription>
              Join additional academies to teach across multiple centers
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {unaffiliated.length > 0 && (
              <form onSubmit={requestAffiliation} className="flex gap-2">
                <Select
                  value={joinInstituteId}
                  onChange={(e) => setJoinInstituteId(e.target.value)}
                >
                  <option value="">Select institute...</option>
                  {unaffiliated.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.name}
                    </option>
                  ))}
                </Select>
                <Button type="submit" size="sm" disabled={joining || !joinInstituteId}>
                  <Plus className="h-4 w-4" /> Join
                </Button>
              </form>
            )}

            <div className="divide-y divide-[#E2E8F0]">
              {affiliations.length === 0 ? (
                <p className="py-4 text-center text-xs text-[#475569]">
                  Not affiliated with any institute yet.
                </p>
              ) : (
                affiliations.map((a) => (
                  <div
                    key={a.id}
                    className="flex items-center justify-between py-2.5 first:pt-0 last:pb-0"
                  >
                    <span className="text-xs font-medium text-[#0F172A]">
                      {a.name}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <Badge variant={a.status === "active" ? "emerald" : "amber"}>
                        {a.status}
                      </Badge>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmState({
                            title: "Remove Institute Affiliation?",
                            description: `Are you sure you want to remove "${a.name}" from your teacher profile?`,
                            confirmLabel: "Yes, Remove",
                            variant: "danger",
                            onConfirm: () => leaveInstitute(a.id),
                          })
                        }
                        className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                        title="Remove institute from profile"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
