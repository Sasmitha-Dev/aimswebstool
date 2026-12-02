"use client";

import React, { useRef } from "react";
import { QRCodeCanvas } from "qrcode.react";
import { Download, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export function QrPassCard({
  fullName,
  email,
  qrToken,
  guardianContact,
}: {
  fullName: string;
  email: string;
  qrToken: string;
  guardianContact: string | null;
}) {
  const canvasWrapRef = useRef<HTMLDivElement>(null);

  function downloadQrPng() {
    const canvas = canvasWrapRef.current?.querySelector("canvas");
    if (!canvas) return;
    const url = canvas.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = url;
    a.download = `AIMS-Pass-${qrToken}.png`;
    a.click();
  }

  return (
    <div className="mx-auto max-w-md space-y-6">
      <div className="no-print text-center">
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
          Personal Student QR Pass
        </h1>
        <p className="mt-1 text-xs text-[#475569]">
          Present this pass at any AIMS-powered institute front desk to mark
          attendance and verify your fee status.
        </p>
      </div>

      <Card className="overflow-hidden">
        <div className="bg-[#0F172A] px-6 py-4 text-white flex items-center justify-between">
          <div>
            <p className="text-[11px] uppercase tracking-widest text-slate-400">
              AIMS Universal Pass
            </p>
            <p className="text-base font-bold">{fullName}</p>
          </div>
          <Badge variant="indigo">Student</Badge>
        </div>

        <CardContent className="flex flex-col items-center p-6 text-center">
          <div
            ref={canvasWrapRef}
            className="rounded-xl border border-[#E2E8F0] bg-white p-4"
          >
            <QRCodeCanvas
              value={qrToken}
              size={220}
              level="H"
              includeMargin={false}
            />
          </div>

          <p className="mt-4 font-mono-num text-sm font-bold tracking-wider text-[#0F172A]">
            {qrToken}
          </p>
          <p className="mt-1 text-xs text-[#475569]">{email}</p>
          {guardianContact && (
            <p className="mt-0.5 text-[11px] text-slate-400">
              Guardian: {guardianContact}
            </p>
          )}

          <div className="no-print mt-6 flex w-full gap-2">
            <Button onClick={downloadQrPng} className="flex-1">
              <Download className="h-4 w-4" /> Download PNG
            </Button>
            <Button
              variant="outline"
              onClick={() => window.print()}
              className="flex-1"
            >
              <Printer className="h-4 w-4" /> Print Card
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
