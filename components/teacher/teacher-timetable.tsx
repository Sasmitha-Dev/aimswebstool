"use client";

import React, { useEffect, useState } from "react";
import { Building2, Calendar, Clock, MapPin } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatTime12h, getDayName } from "@/lib/utils";

export interface TeacherTimetableItem {
  id: string;
  title: string;
  subject: string;
  instituteName: string;
  hallName: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  enrolledCount: number;
}

function isLiveNow(cls: TeacherTimetableItem, now: Date): boolean {
  if (cls.dayOfWeek !== now.getDay()) return false;
  const hh = String(now.getHours()).padStart(2, "0");
  const mm = String(now.getMinutes()).padStart(2, "0");
  const ss = String(now.getSeconds()).padStart(2, "0");
  const current = `${hh}:${mm}:${ss}`;
  return current >= cls.startTime && current <= cls.endTime;
}

export function TeacherTimetable({
  classes,
}: {
  classes: TeacherTimetableItem[];
}) {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(id);
  }, []);

  const dayOrder = [1, 2, 3, 4, 5, 6, 0];
  const liveCount = classes.filter((c) => isLiveNow(c, now)).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
            My Teaching Timetable
          </h1>
          <p className="text-xs text-[#475569]">
            Weekly schedule across all affiliated institutes — active classes
            glow green until end time.
          </p>
        </div>
        <Badge variant={liveCount > 0 ? "emerald" : "neutral"}>
          {liveCount > 0 ? `${liveCount} Class Live Now` : "No Class Active Right Now"}
        </Badge>
      </div>

      {classes.length === 0 ? (
        <Card className="p-12 text-center">
          <Calendar className="mx-auto h-10 w-10 text-slate-300" />
          <p className="mt-3 text-sm font-semibold text-[#0F172A]">
            No classes scheduled yet
          </p>
          <p className="mt-1 text-xs text-[#475569]">
            Once an institute assigns you a class, it will appear in your weekly
            timetable.
          </p>
        </Card>
      ) : (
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
                  <CardDescription>
                    {dayClasses.length} class(es)
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-2.5">
                  {dayClasses.map((c) => {
                    const live = isLiveNow(c, now);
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
                          {live ? (
                            <Badge variant="emerald">
                              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                              Active
                            </Badge>
                          ) : (
                            <Badge variant="indigo">{c.subject}</Badge>
                          )}
                        </div>
                        <p className="mt-1.5 flex items-center gap-1.5 text-[#475569]">
                          <Building2 className="h-3 w-3" />
                          {c.instituteName} • {c.enrolledCount} students
                        </p>
                        <p className="mt-0.5 flex items-center gap-1.5 text-[#475569]">
                          <MapPin className="h-3 w-3" />
                          {c.hallName}
                        </p>
                        <p className="mt-0.5 flex items-center gap-1.5 font-mono-num text-[#0F172A]">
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
      )}
    </div>
  );
}
