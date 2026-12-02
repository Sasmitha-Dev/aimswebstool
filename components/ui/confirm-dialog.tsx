"use client";

import React from "react";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface ConfirmState {
  title: string;
  description: string;
  confirmLabel?: string;
  variant?: "danger" | "primary";
  onConfirm: () => void | Promise<void>;
}

export function ConfirmDialog({
  state,
  onClose,
  loading,
}: {
  state: ConfirmState | null;
  onClose: () => void;
  loading?: boolean;
}) {
  if (!state) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 px-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="aims-panel-in w-full max-w-md rounded-xl border border-[#E2E8F0] bg-white p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3">
          <div
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
              state.variant === "danger"
                ? "bg-rose-50 text-rose-600"
                : "bg-indigo-50 text-[#4F46E5]"
            }`}
          >
            <AlertTriangle className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-base font-bold text-[#0F172A]">
              {state.title}
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[#475569]">
              {state.description}
            </p>
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClose}
            disabled={loading}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant={state.variant === "danger" ? "danger" : "primary"}
            size="sm"
            disabled={loading}
            onClick={async () => {
              await state.onConfirm();
              onClose();
            }}
          >
            {loading ? "Processing..." : state.confirmLabel ?? "Confirm"}
          </Button>
        </div>
      </div>
    </div>
  );
}
