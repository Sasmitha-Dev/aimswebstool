"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import { Bot, Send, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { UserRole } from "@/lib/types";

interface ChatMessage {
  id: string;
  sender: "user" | "bot";
  text: string;
  links?: { label: string; href: string }[];
}

const suggestionsByRole: Record<UserRole, string[]> = {
  golden_admin: [
    "Find institutes",
    "Find teacher",
    "Search student",
    "What classes are live now?",
  ],
  institute_admin: [
    "What classes are live now?",
    "Find teacher",
    "Search student",
    "Progress summary",
  ],
  teacher: [
    "My classes",
    "Search student",
    "Progress summary",
    "What classes are live now?",
  ],
  student: [
    "Find classes",
    "My progress summary",
    "Find teacher",
    "Live classes now",
  ],
};

export function AimsChatter({ role }: { role: UserRole }) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      sender: "bot",
      text: "Hi! I'm **AIMS Chatter**. Ask me to find classes, search teachers or students, check what's live right now, or summarize student progress.",
    },
  ]);
  const listRef = useRef<HTMLDivElement>(null);

  async function sendMessage(text: string) {
    const clean = text.trim();
    if (!clean || loading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      sender: "user",
      text: clean,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    try {
      const now = new Date();
      const localDay = now.getDay();
      const localTime = `${String(now.getHours()).padStart(2, "0")}:${String(
        now.getMinutes()
      ).padStart(2, "0")}:${String(now.getSeconds()).padStart(2, "0")}`;

      const res = await fetch("/api/chatter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: clean, localDay, localTime }),
      });
      const data = await res.json();
      setMessages((prev) => [
        ...prev,
        {
          id: `b-${Date.now()}`,
          sender: "bot",
          text: res.ok
            ? data.reply
            : data.error ?? "Sorry, I couldn't process that request.",
          links: data.links ?? [],
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `b-${Date.now()}`,
          sender: "bot",
          text: "Network error while contacting AIMS Chatter.",
        },
      ]);
    } finally {
      setLoading(false);
      setTimeout(() => {
        listRef.current?.scrollTo({
          top: listRef.current.scrollHeight,
          behavior: "smooth",
        });
      }, 50);
    }
  }

  return (
    <div className="no-print fixed bottom-5 right-5 z-50">
      {open && (
        <div className="aims-panel-in mb-3 flex h-[470px] w-[340px] sm:w-[390px] flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-2xl">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-gradient-to-r from-violet-600 via-blue-600 to-amber-500 px-4 py-3 text-white">
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/20 backdrop-blur-sm">
                <Bot className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-bold leading-none">AIMS Chatter</p>
                <p className="mt-0.5 text-[10px] text-white/85">
                  Classes • Students • Teachers • Progress
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-md p-1 text-white/80 hover:bg-white/20 hover:text-white cursor-pointer"
              aria-label="Close AIMS Chatter"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Messages */}
          <div
            ref={listRef}
            className="flex-1 space-y-3 overflow-y-auto bg-[#F8FAFC] p-3.5"
          >
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${
                  m.sender === "user" ? "items-end" : "items-start"
                }`}
              >
                <div
                  className={`max-w-[88%] whitespace-pre-line rounded-xl px-3.5 py-2.5 text-xs leading-relaxed ${
                    m.sender === "user"
                      ? "bg-[#4F46E5] text-white"
                      : "border border-[#E2E8F0] bg-white text-[#0F172A]"
                  }`}
                >
                  {m.text.split("**").map((part, idx) =>
                    idx % 2 === 1 ? (
                      <strong key={idx}>{part}</strong>
                    ) : (
                      <span key={idx}>{part}</span>
                    )
                  )}
                </div>

                {m.links && m.links.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {m.links.map((lk) => (
                      <Link
                        key={lk.href + lk.label}
                        href={lk.href}
                        onClick={() => setOpen(false)}
                        className="rounded-md border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-medium text-[#4F46E5] hover:underline"
                      >
                        {lk.label} →
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {loading && (
              <div className="text-xs text-[#475569]">Thinking...</div>
            )}
          </div>

          {/* Quick Prompt Chips */}
          <div className="flex gap-1.5 overflow-x-auto border-t border-[#E2E8F0] bg-white px-3 py-2">
            {suggestionsByRole[role].map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => sendMessage(chip)}
                className="shrink-0 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-[11px] font-medium text-[#475569] hover:border-[#4F46E5] hover:text-[#0F172A] cursor-pointer"
              >
                {chip}
              </button>
            ))}
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
            className="flex items-center gap-2 border-t border-[#E2E8F0] bg-white p-2.5"
          >
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask AIMS Chatter..."
              className="h-9 text-xs"
            />
            <Button type="submit" size="sm" disabled={loading || !input.trim()}>
              <Send className="h-3.5 w-3.5" />
            </Button>
          </form>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex h-12 items-center gap-2 rounded-full bg-gradient-to-r from-violet-600 via-blue-600 to-amber-500 px-4 text-xs font-semibold text-white shadow-lg transition-transform hover:scale-105 cursor-pointer"
        aria-label="Toggle AIMS Chatter"
      >
        <Sparkles className="h-4 w-4" />
        <span>AIMS Chatter</span>
      </button>
    </div>
  );
}
