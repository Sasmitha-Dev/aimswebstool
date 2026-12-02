"use client";

import React, { useState } from "react";
import { Printer, Receipt } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatBillingMonth, formatCurrency } from "@/lib/utils";

interface CurrentFeeItem {
  classId: string;
  classTitle: string;
  teacherName: string;
  instituteName: string;
  monthlyFee: number;
  status: "paid" | "unpaid" | "free_card";
  receiptNumber?: string;
}

interface ReceiptItem {
  id: string;
  billing_month: string;
  amount: number;
  status: "paid" | "unpaid" | "free_card";
  receipt_number: string;
  paid_at: string | null;
  class_title: string;
  teacher_name: string;
  institute_name: string;
}

export function FeesReceipts({
  studentName,
  billingMonth,
  currentStatus,
  receipts,
}: {
  studentName: string;
  billingMonth: string;
  currentStatus: CurrentFeeItem[];
  receipts: ReceiptItem[];
}) {
  const [selectedReceipt, setSelectedReceipt] = useState<ReceiptItem | null>(
    receipts[0] ?? null
  );

  return (
    <div className="space-y-6">
      <div className="no-print">
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
          Fees & Digital Receipts
        </h1>
        <p className="text-xs text-[#475569]">
          Current month ({formatBillingMonth(billingMonth)}) fee status and
          printable digital payment receipts.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="no-print space-y-6 lg:col-span-7">
          <Card>
            <CardHeader>
              <CardTitle>
                Current Month Status ({formatBillingMonth(billingMonth)})
              </CardTitle>
              <CardDescription>
                Your active classes and payment standing
              </CardDescription>
            </CardHeader>
            <CardContent className="divide-y divide-[#E2E8F0]">
              {currentStatus.length === 0 ? (
                <p className="py-6 text-center text-xs text-[#475569]">
                  Not enrolled in any classes yet.
                </p>
              ) : (
                currentStatus.map((item) => (
                  <div
                    key={item.classId}
                    className="flex items-center justify-between py-3 first:pt-0 last:pb-0"
                  >
                    <div>
                      <p className="text-sm font-medium text-[#0F172A]">
                        {item.classTitle}
                      </p>
                      <p className="text-xs text-[#475569]">
                        Teacher: {item.teacherName} • {item.instituteName} •{" "}
                        <span className="font-mono-num">
                          {formatCurrency(item.monthlyFee)}
                        </span>
                      </p>
                    </div>
                    {item.status === "paid" && (
                      <Badge variant="emerald">Paid</Badge>
                    )}
                    {item.status === "unpaid" && (
                      <Badge variant="rose">Unpaid</Badge>
                    )}
                    {item.status === "free_card" && (
                      <Badge variant="sky">Free Card</Badge>
                    )}
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Payment Receipt History</CardTitle>
              <CardDescription>
                Click any receipt to preview or print
              </CardDescription>
            </CardHeader>
            <CardContent className="divide-y divide-[#E2E8F0]">
              {receipts.length === 0 ? (
                <p className="py-6 text-center text-xs text-[#475569]">
                  No fee payment receipts recorded yet.
                </p>
              ) : (
                receipts.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setSelectedReceipt(r)}
                    className={`flex w-full items-center justify-between py-3 px-2 text-left transition-colors hover:bg-slate-50 cursor-pointer ${
                      selectedReceipt?.id === r.id ? "bg-indigo-50/50" : ""
                    }`}
                  >
                    <div>
                      <p className="text-sm font-medium text-[#0F172A]">
                        {r.class_title}
                      </p>
                      <p className="font-mono-num text-xs text-[#475569]">
                        Teacher: {r.teacher_name} • {r.receipt_number} •{" "}
                        {r.billing_month}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-mono-num text-sm font-semibold text-[#0F172A]">
                        {formatCurrency(r.amount)}
                      </p>
                      <Badge
                        variant={
                          r.status === "paid"
                            ? "emerald"
                            : r.status === "free_card"
                            ? "sky"
                            : "rose"
                        }
                      >
                        {r.status}
                      </Badge>
                    </div>
                  </button>
                ))
              )}
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-5">
          {!selectedReceipt ? (
            <Card className="p-10 text-center">
              <Receipt className="mx-auto h-10 w-10 text-slate-300" />
              <p className="mt-3 text-xs text-[#475569]">
                Select a payment receipt to view and print.
              </p>
            </Card>
          ) : (
            <Card className="overflow-hidden">
              <div className="border-b border-[#E2E8F0] bg-[#0F172A] px-6 py-4 text-white flex items-center justify-between">
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-slate-400">
                    Official Digital Receipt
                  </p>
                  <p className="font-mono-num text-sm font-bold">
                    {selectedReceipt.receipt_number}
                  </p>
                </div>
                <Badge variant="emerald">Verified</Badge>
              </div>
              <CardContent className="space-y-4 p-6 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#475569]">Student</span>
                  <span className="font-semibold text-[#0F172A]">
                    {studentName}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#475569]">Institute</span>
                  <span className="font-medium text-[#0F172A]">
                    {selectedReceipt.institute_name}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#475569]">Class</span>
                  <span className="font-medium text-[#0F172A]">
                    {selectedReceipt.class_title}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#475569]">Teacher</span>
                  <span className="font-medium text-[#0F172A]">
                    {selectedReceipt.teacher_name}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#475569]">Billing Month</span>
                  <span className="font-mono-num text-[#0F172A]">
                    {formatBillingMonth(selectedReceipt.billing_month)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#475569]">Paid At</span>
                  <span className="font-mono-num text-[#0F172A]">
                    {selectedReceipt.paid_at
                      ? new Date(selectedReceipt.paid_at).toLocaleString()
                      : "—"}
                  </span>
                </div>
                <div className="border-t border-dashed border-[#E2E8F0] pt-4 flex items-center justify-between">
                  <span className="text-sm font-semibold text-[#0F172A]">
                    Amount Paid
                  </span>
                  <span className="font-mono-num text-lg font-bold text-emerald-700">
                    {formatCurrency(selectedReceipt.amount)}
                  </span>
                </div>

                <Button
                  variant="outline"
                  className="no-print w-full mt-2"
                  onClick={() => window.print()}
                >
                  <Printer className="h-4 w-4" /> Print / Save Receipt PDF
                </Button>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
