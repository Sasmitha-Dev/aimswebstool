"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Send, Trash2 } from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

interface ClassOption {
  id: string;
  institute_id: string;
  title: string;
  institute_name: string;
}

interface InstituteOption {
  id: string;
  name: string;
}

interface NoticeRow {
  id: string;
  title: string;
  content: string;
  target_audience: string;
  institute_name: string;
  class_title: string | null;
  created_at: string;
}

export function NoticesManager({
  teacherId,
  institutes,
  classes,
  notices,
}: {
  teacherId: string;
  institutes: InstituteOption[];
  classes: ClassOption[];
  notices: NoticeRow[];
}) {
  const router = useRouter();
  const [audience, setAudience] = useState<"class_students" | "institute">(
    "class_students"
  );
  const [selectedClassId, setSelectedClassId] = useState(classes[0]?.id ?? "");
  const [selectedInstId, setSelectedInstId] = useState(institutes[0]?.id ?? "");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [sending, setSending] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);

    const cls = classes.find((c) => c.id === selectedClassId);
    const instituteId =
      audience === "class_students" ? cls?.institute_id : selectedInstId;
    if (!instituteId) return;

    setSending(true);
    const supabase = createClient();
    const { error } = await supabase.from("notices").insert({
      sender_id: teacherId,
      institute_id: instituteId,
      class_id: audience === "class_students" ? selectedClassId : null,
      target_audience: audience,
      title: title.trim(),
      content: content.trim(),
    });

    if (error) {
      setMsg(error.message);
    } else {
      setMsg(
        audience === "class_students"
          ? "Notice dispatched to class students."
          : "Special note sent to Institute Admin."
      );
      setTitle("");
      setContent("");
      router.refresh();
    }
    setSending(false);
  }

  async function removeNotice(noticeId: string) {
    setMsg(null);
    const supabase = createClient();
    const { error } = await supabase
      .from("notices")
      .delete()
      .eq("id", noticeId)
      .eq("sender_id", teacherId);
    if (error) setMsg(error.message);
    else setMsg("Notice removed.");
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
          Class Notices & Admin Notes
        </h1>
        <p className="text-xs text-[#475569]">
          Broadcast announcements to your students or send special operational
          notes directly to Institute Admins.
        </p>
      </div>

      {msg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs text-emerald-700">
          {msg}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Compose Message</CardTitle>
            <CardDescription>
              Choose whether to notify students or institute administration
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSend} className="space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-medium">
                  Recipient
                </label>
                <Select
                  value={audience}
                  onChange={(e) =>
                    setAudience(
                      e.target.value as "class_students" | "institute"
                    )
                  }
                >
                  <option value="class_students">Class Students Notice</option>
                  <option value="institute">
                    Special Note to Institute Admin
                  </option>
                </Select>
              </div>

              {audience === "class_students" ? (
                <div>
                  <label className="mb-1 block text-xs font-medium">
                    Target Class
                  </label>
                  <Select
                    value={selectedClassId}
                    onChange={(e) => setSelectedClassId(e.target.value)}
                  >
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title} ({c.institute_name})
                      </option>
                    ))}
                  </Select>
                </div>
              ) : (
                <div>
                  <label className="mb-1 block text-xs font-medium">
                    Target Institute
                  </label>
                  <Select
                    value={selectedInstId}
                    onChange={(e) => setSelectedInstId(e.target.value)}
                  >
                    {institutes.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.name}
                      </option>
                    ))}
                  </Select>
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-medium">Title</label>
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Extra Tute Distribution / Projector Request"
                  required
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium">
                  Message
                </label>
                <Textarea
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Write your notice or special note..."
                  required
                />
              </div>

              <Button type="submit" className="w-full" disabled={sending}>
                <Send className="h-4 w-4" />
                {sending ? "Sending..." : "Send Message"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Sent History</CardTitle>
            <CardDescription>
              Recent notices and notes you have dispatched
            </CardDescription>
          </CardHeader>
          <CardContent className="divide-y divide-[#E2E8F0]">
            {notices.length === 0 ? (
              <p className="py-8 text-center text-xs text-[#475569]">
                No messages sent yet.
              </p>
            ) : (
              notices.map((n) => (
                <div key={n.id} className="py-3.5 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-[#0F172A]">
                      {n.title}
                    </p>
                    <div className="flex items-center gap-1.5">
                      <Badge
                        variant={
                          n.target_audience === "institute" ? "amber" : "indigo"
                        }
                      >
                        {n.target_audience === "institute"
                          ? "To Admin"
                          : n.class_title ?? "Class"}
                      </Badge>
                      <button
                        type="button"
                        onClick={() => removeNotice(n.id)}
                        className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                        title="Remove notice"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <p className="mt-1 text-xs text-[#475569]">{n.content}</p>
                  <p className="mt-1 text-[11px] text-slate-400">
                    {n.institute_name} •{" "}
                    {new Date(n.created_at).toLocaleString()}
                  </p>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
