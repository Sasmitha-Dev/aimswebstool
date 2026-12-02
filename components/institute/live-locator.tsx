"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Clock,
  MapPin,
  Radio,
  Search,
  User,
  UserCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { formatTime12h, getDayName } from "@/lib/utils";

export interface LiveClassItem {
  id: string;
  title: string;
  subject: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  teacherName: string;
  hallName: string;
}

interface StudentLocationResult {
  fullName: string;
  email: string;
  phone: string | null;
  qrCodeToken: string;
  classes: LiveClassItem[];
}

function isClassLiveNow(cls: LiveClassItem, now: Date): boolean {
  if (cls.dayOfWeek !== now.getDay()) return false;
  const hh = String(now.getHours()).padStart(2, "0");
  const mm = String(now.getMinutes()).padStart(2, "0");
  const ss = String(now.getSeconds()).padStart(2, "0");
  const current = `${hh}:${mm}:${ss}`;
  return current >= cls.startTime && current <= cls.endTime;
}

export function LiveLocator({
  instituteId,
  instituteName,
  classes,
}: {
  instituteId: string;
  instituteName: string;
  classes: LiveClassItem[];
}) {
  const [now, setNow] = useState<Date>(() => new Date());
  const [query, setQuery] = useState("");
  const [studentQuery, setStudentQuery] = useState("");
  const [studentLoading, setStudentLoading] = useState(false);
  const [studentError, setStudentError] = useState<string | null>(null);
  const [studentLoc, setStudentLoc] = useState<StudentLocationResult | null>(
    null
  );

  // Tick every 15 seconds so live class status updates automatically until end_time
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(id);
  }, []);

  const liveClasses = useMemo(
    () => classes.filter((c) => isClassLiveNow(c, now)),
    [classes, now]
  );

  const filteredClasses = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = !q
      ? classes
      : classes.filter(
          (c) =>
            c.title.toLowerCase().includes(q) ||
            c.subject.toLowerCase().includes(q) ||
            c.teacherName.toLowerCase().includes(q) ||
            c.hallName.toLowerCase().includes(q)
        );

    // Sort live classes to the top
    return [...list].sort((a, b) => {
      const aLive = isClassLiveNow(a, now) ? 0 : 1;
      const bLive = isClassLiveNow(b, now) ? 0 : 1;
      if (aLive !== bLive) return aLive - bLive;
      if (a.dayOfWeek !== b.dayOfWeek) return a.dayOfWeek - b.dayOfWeek;
      return a.startTime.localeCompare(b.startTime);
    });
  }, [classes, query, now]);

  async function findStudent(e: React.FormEvent) {
    e.preventDefault();
    if (!studentQuery.trim()) return;
    setStudentLoading(true);
    setStudentError(null);
    setStudentLoc(null);

    try {
      const res = await fetch("/api/institute/student-location", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          instituteId,
          identifier: studentQuery.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStudentError(data.error ?? "Student not found");
      } else {
        setStudentLoc(data.student);
      }
    } catch (err) {
      setStudentError(err instanceof Error ? err.message : "Lookup failed");
    } finally {
      setStudentLoading(false);
    }
  }

  const studentLiveClasses = useMemo(
    () => (studentLoc?.classes ?? []).filter((c) => isClassLiveNow(c, now)),
    [studentLoc, now]
  );

  const dayOrder = [1, 2, 3, 4, 5, 6, 0];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
            Live Classes, Locator & Timetable
          </h1>
          <p className="text-xs text-[#475569]">
            Real-time front-desk tracker for {instituteName} •{" "}
            <span className="font-mono-num">
              {getDayName(now.getDay())}{" "}
              {now.toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </span>
          </p>
        </div>
        <Badge variant={liveClasses.length > 0 ? "emerald" : "neutral"}>
          <Radio className="h-3.5 w-3.5" />
          {liveClasses.length} Class(es) Live Now
        </Badge>
      </div>

      {/* Top Grid: Live Class/Teacher Search + Student Location Lookup */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Class & Teacher Live Locator */}
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Where is a Class or Teacher Right Now?</CardTitle>
            <CardDescription>
              Search by class, subject, teacher name, or hall — active classes
              stay green until end time
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search class, teacher name, subject, or hall..."
                className="pl-8"
              />
            </div>

            <div className="max-h-80 divide-y divide-[#E2E8F0] overflow-y-auto rounded-lg border border-[#E2E8F0]">
              {filteredClasses.length === 0 ? (
                <p className="p-6 text-center text-xs text-[#475569]">
                  No matching classes found.
                </p>
              ) : (
                filteredClasses.map((cls) => {
                  const live = isClassLiveNow(cls, now);
                  return (
                    <div
                      key={cls.id}
                      className={`flex flex-col gap-2 p-3.5 sm:flex-row sm:items-center sm:justify-between ${
                        live ? "bg-emerald-50/60" : ""
                      }`}
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-semibold text-[#0F172A]">
                            {cls.title}
                          </p>
                          {live ? (
                            <Badge variant="emerald">
                              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                              Active Now
                            </Badge>
                          ) : (
                            <Badge variant="neutral">
                              {getDayName(cls.dayOfWeek)}
                            </Badge>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs font-medium text-[#4F46E5]">
                          Teacher: {cls.teacherName}
                        </p>
                        <p className="text-xs text-[#475569]">
                          {cls.subject} •{" "}
                          <span className="font-semibold text-[#0F172A]">
                            {cls.hallName}
                          </span>
                        </p>
                      </div>
                      <div className="text-left sm:text-right">
                        <p className="font-mono-num text-xs font-semibold text-[#0F172A]">
                          {formatTime12h(cls.startTime)} –{" "}
                          {formatTime12h(cls.endTime)}
                        </p>
                        <p className="text-[11px] text-[#475569]">
                          {live ? "In session now" : getDayName(cls.dayOfWeek)}
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </CardContent>
        </Card>

        {/* Student Right Now Lookup */}
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Where is this Student Right Now?</CardTitle>
            <CardDescription>
              Look up a student using their AIMS ID (`AIMS-...`) or email
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={findStudent} className="flex gap-2">
              <Input
                value={studentQuery}
                onChange={(e) => setStudentQuery(e.target.value)}
                placeholder="AIMS-XXXX... or student@email.com"
                className="text-xs"
                required
              />
              <Button type="submit" disabled={studentLoading}>
                {studentLoading ? "..." : "Find"}
              </Button>
            </form>

            {studentError && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {studentError}
              </div>
            )}

            {!studentLoc ? (
              <div className="rounded-lg border border-dashed border-[#E2E8F0] p-8 text-center text-xs text-[#475569]">
                <UserCheck className="mx-auto mb-2 h-8 w-8 text-slate-300" />
                Enter a student&apos;s AIMS ID or email to see which hall and
                class they are in right now.
              </div>
            ) : (
              <div className="space-y-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-[#0F172A]">
                      {studentLoc.fullName}
                    </p>
                    <p className="text-xs text-[#475569]">
                      {studentLoc.email} •{" "}
                      <span className="font-mono-num">
                        {studentLoc.qrCodeToken}
                      </span>
                    </p>
                  </div>
                  {studentLiveClasses.length > 0 ? (
                    <Badge variant="emerald">In Class Now</Badge>
                  ) : (
                    <Badge variant="neutral">Not in Active Slot</Badge>
                  )}
                </div>

                {studentLiveClasses.length > 0 && (
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs">
                    <p className="font-semibold text-emerald-700">
                      Currently Inside:
                    </p>
                    {studentLiveClasses.map((c) => (
                      <p key={c.id} className="mt-1 text-[#0F172A]">
                        <strong>{c.hallName}</strong> — {c.title} (Teacher:{" "}
                        {c.teacherName}) until {formatTime12h(c.endTime)}
                      </p>
                    ))}
                  </div>
                )}

                <div className="divide-y divide-[#E2E8F0] border-t border-[#E2E8F0] pt-2">
                  {studentLoc.classes.length === 0 ? (
                    <p className="py-2 text-xs text-[#475569]">
                      No active classes enrolled at {instituteName}.
                    </p>
                  ) : (
                    studentLoc.classes.map((c) => {
                      const live = isClassLiveNow(c, now);
                      return (
                        <div
                          key={c.id}
                          className="flex items-center justify-between py-2 text-xs"
                        >
                          <div>
                            <p className="font-medium text-[#0F172A]">
                              {c.title}
                            </p>
                            <p className="text-[11px] text-[#475569]">
                              Teacher: {c.teacherName} • {c.hallName}
                            </p>
                          </div>
                          <div className="text-right">
                            {live && (
                              <Badge variant="emerald" className="mb-0.5">
                                Active
                              </Badge>
                            )}
                            <p className="font-mono-num text-[11px] text-[#475569]">
                              {getDayName(c.dayOfWeek).slice(0, 3)}{" "}
                              {formatTime12h(c.startTime)}
                            </p>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Full Weekly Institute Timetable with Green Live Status */}
      <div>
        <h2 className="mb-3 text-lg font-semibold text-[#0F172A]">
          Institute Weekly Class Timetable
        </h2>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {dayOrder.map((dow) => {
            const dayClasses = classes
              .filter((c) => c.dayOfWeek === dow)
              .sort((a, b) => a.startTime.localeCompare(b.startTime));
            if (dayClasses.length === 0) return null;

            return (
              <Card key={dow}>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle>{getDayName(dow)}</CardTitle>
                    {dow === now.getDay() && (
                      <Badge variant="indigo">Today</Badge>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="space-y-2.5">
                  {dayClasses.map((c) => {
                    const live = isClassLiveNow(c, now);
                    return (
                      <div
                        key={c.id}
                        className={`rounded-lg border p-3 text-xs ${
                          live
                            ? "border-emerald-300 bg-emerald-50"
                            : "border-[#E2E8F0] bg-[#F8FAFC]"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-semibold text-[#0F172A]">
                            {c.title}
                          </p>
                          {live && (
                            <Badge variant="emerald">
                              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                              Active
                            </Badge>
                          )}
                        </div>
                        <p className="mt-1 flex items-center gap-1 font-medium text-[#4F46E5]">
                          <User className="h-3 w-3" />
                          {c.teacherName}
                        </p>
                        <p className="mt-0.5 flex items-center gap-1 text-[#475569]">
                          <MapPin className="h-3 w-3" />
                          {c.hallName}
                        </p>
                        <p className="mt-0.5 flex items-center gap-1 font-mono-num text-[#0F172A]">
                          <Clock className="h-3 w-3 text-slate-400" />
                          {formatTime12h(c.startTime)} –{" "}
                          {formatTime12h(c.endTime)}
                        </p>
                      </div>
                    );
                  })}
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>
    </div>
  );
}
