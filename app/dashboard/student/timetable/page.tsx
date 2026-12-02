import { Bell, Calendar, Clock, MapPin, User } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/utils/supabase/server";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatTime12h, getDayName } from "@/lib/utils";

export default async function StudentTimetablePage() {
  const { userId } = await requireRole("student");
  const supabase = await createClient();

  const [{ data: enrollments }, { data: reminders }] = await Promise.all([
    supabase
      .from("enrollments")
      .select(
        `
        id,
        classes(
          id,
          title,
          subject,
          day_of_week,
          start_time,
          end_time,
          institutes(name),
          profiles(full_name),
          classrooms(name_or_number)
        )
      `
      )
      .eq("student_id", userId)
      .eq("status", "active"),
    supabase
      .from("class_reminders")
      .select("id, message, created_at")
      .eq("student_id", userId)
      .order("created_at", { ascending: false })
      .limit(10),
  ]);

  const classes = (enrollments ?? [])
    .map((e) => {
      const c = e.classes as unknown as {
        id: string;
        title: string;
        subject: string;
        day_of_week: number;
        start_time: string;
        end_time: string;
        institutes?: { name?: string } | null;
        profiles?: { full_name?: string } | null;
        classrooms?: { name_or_number?: string } | null;
      } | null;
      return c;
    })
    .filter((c): c is NonNullable<typeof c> => Boolean(c));

  // Order Monday (1) .. Saturday (6), Sunday (0)
  const dayOrder = [1, 2, 3, 4, 5, 6, 0];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
          Unified Weekly Timetable
        </h1>
        <p className="text-xs text-[#475569]">
          All your classes across multiple institutes and teachers, with
          automated 1-hour reminders.
        </p>
      </div>

      {reminders && reminders.length > 0 && (
        <Card className="border-indigo-200 bg-indigo-50/40">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-[#4F46E5]" />
              <CardTitle>1-Hour Class Reminders</CardTitle>
            </div>
            <CardDescription>
              Automatically dispatched by AIMS before your scheduled classes
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {reminders.map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between rounded-lg border border-indigo-200 bg-white px-3 py-2 text-xs"
              >
                <span className="text-[#0F172A]">{r.message}</span>
                <span className="font-mono-num text-[11px] text-slate-400">
                  {new Date(r.created_at).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {classes.length === 0 ? (
        <Card className="p-12 text-center">
          <Calendar className="mx-auto h-10 w-10 text-slate-300" />
          <p className="mt-3 text-sm font-semibold text-[#0F172A]">
            Your timetable is empty
          </p>
          <p className="mt-1 text-xs text-[#475569]">
            Enroll in classes from the Student Portal overview to populate your
            weekly schedule.
          </p>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {dayOrder.map((dow) => {
            const dayClasses = classes
              .filter((c) => c.day_of_week === dow)
              .sort((a, b) => a.start_time.localeCompare(b.start_time));

            if (dayClasses.length === 0) return null;

            return (
              <Card key={dow}>
                <CardHeader>
                  <CardTitle>{getDayName(dow)}</CardTitle>
                  <CardDescription>
                    {dayClasses.length} scheduled class(es)
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  {dayClasses.map((c) => (
                    <div
                      key={c.id}
                      className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-[#0F172A]">
                          {c.title}
                        </p>
                        <Badge variant="indigo">{c.subject}</Badge>
                      </div>
                      <div className="mt-2 space-y-1 text-xs text-[#475569]">
                        <p className="flex items-center gap-1.5 font-mono-num text-[#0F172A]">
                          <Clock className="h-3.5 w-3.5 text-slate-400" />
                          {formatTime12h(c.start_time)} –{" "}
                          {formatTime12h(c.end_time)}
                        </p>
                        <p className="flex items-center gap-1.5">
                          <User className="h-3.5 w-3.5 text-slate-400" />
                          {c.profiles?.full_name ?? "Teacher"}
                        </p>
                        <p className="flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5 text-slate-400" />
                          {c.institutes?.name ?? "Institute"} •{" "}
                          {c.classrooms?.name_or_number ?? "Hall TBA"}
                        </p>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
