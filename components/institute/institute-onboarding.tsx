"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { Building2 } from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { slugify } from "@/lib/utils";

const onboardingSchema = z.object({
  name: z.string().min(3, "Institute name must be at least 3 characters"),
  address: z.string().min(3, "Address is required"),
  contactInfo: z.string().min(5, "Contact info is required"),
  classroomCount: z.number().int().min(1).max(100),
  defaultCapacity: z.number().int().min(5).max(1000),
});

export function InstituteOnboarding({ adminId }: { adminId: string }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [contactInfo, setContactInfo] = useState("");
  const [classroomCount, setClassroomCount] = useState("4");
  const [defaultCapacity, setDefaultCapacity] = useState("45");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const parsed = onboardingSchema.safeParse({
      name,
      address,
      contactInfo,
      classroomCount: Number(classroomCount),
      defaultCapacity: Number(defaultCapacity),
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Invalid input");
      return;
    }

    setLoading(true);
    const supabase = createClient();
    const baseSlug = slugify(parsed.data.name) || "institute";
    const slug = `${baseSlug}-${Math.random().toString(36).slice(2, 6)}`;

    const { data: institute, error: instError } = await supabase
      .from("institutes")
      .insert({
        admin_id: adminId,
        name: parsed.data.name,
        slug,
        address: parsed.data.address,
        contact_info: parsed.data.contactInfo,
      })
      .select()
      .single();

    if (instError || !institute) {
      const msg = instError?.message ?? "Failed to create institute";
      setError(
        msg.includes("schema cache")
          ? "Database tables are not initialized yet. Please run supabase/schema.sql in your Supabase Dashboard → SQL Editor and try again."
          : msg
      );
      setLoading(false);
      return;
    }

    const halls = Array.from({ length: parsed.data.classroomCount }, (_, idx) => ({
      institute_id: institute.id,
      name_or_number: `Hall ${String(idx + 1).padStart(2, "0")}`,
      max_capacity: parsed.data.defaultCapacity,
      facilities: ["Projector", "Whiteboard", "AC"],
      is_active: true,
    }));

    const { error: hallError } = await supabase.from("classrooms").insert(halls);
    if (hallError) {
      setError(hallError.message);
      setLoading(false);
      return;
    }

    router.refresh();
  }

  return (
    <div className="mx-auto max-w-2xl py-8">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-50 text-[#4F46E5]">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <CardTitle className="text-base">
                Register Your Academic Institute
              </CardTitle>
              <CardDescription>
                Configure your academy profile, classroom count, and hall
                capacities to launch your portal.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {error && (
            <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#0F172A]">
                Institute Name
              </label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Apex Science Academy"
                required
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#0F172A]">
                  Street Address / City
                </label>
                <Input
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="42 Galle Road, Colombo 03"
                  required
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#0F172A]">
                  Contact Phone / Email
                </label>
                <Input
                  value={contactInfo}
                  onChange={(e) => setContactInfo(e.target.value)}
                  placeholder="+94 11 234 5678"
                  required
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#0F172A]">
                  Total Classrooms / Halls
                </label>
                <Input
                  type="number"
                  min={1}
                  max={100}
                  value={classroomCount}
                  onChange={(e) => setClassroomCount(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#0F172A]">
                  Default Max Capacity per Hall
                </label>
                <Input
                  type="number"
                  min={5}
                  max={1000}
                  value={defaultCapacity}
                  onChange={(e) => setDefaultCapacity(e.target.value)}
                  required
                />
              </div>
            </div>

            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? "Provisioning Institute..." : "Complete Institute Setup"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
