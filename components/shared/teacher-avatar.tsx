"use client";

import React from "react";
import { cn } from "@/lib/utils";

interface TeacherAvatarProps {
  name: string;
  avatarUrl?: string | null;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const sizeClasses: Record<"sm" | "md" | "lg", string> = {
  sm: "h-7 w-7 text-[10px]",
  md: "h-10 w-10 text-xs",
  lg: "h-12 w-12 text-sm",
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "T";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function TeacherAvatar({
  name,
  avatarUrl,
  size = "lg",
  className,
}: TeacherAvatarProps) {
  return (
    <div
      title={name}
      className={cn(
        "flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#E2E8F0] bg-indigo-50 font-bold text-[#4F46E5] shadow-xs",
        sizeClasses[size],
        className
      )}
    >
      {avatarUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={avatarUrl}
          alt={name}
          className="h-full w-full object-cover"
        />
      ) : (
        <span>{getInitials(name)}</span>
      )}
    </div>
  );
}
