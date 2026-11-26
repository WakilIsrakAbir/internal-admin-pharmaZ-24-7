"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2Icon } from "lucide-react";
import { StatusBadge } from "@/components/feedback/status-badge";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useDoctorsStore } from "../doctors-store";
import { useDoctors } from "../hooks";
import { UUID_RE, type DoctorChamber, type DoctorProfile } from "../schemas";
import { ChamberForm } from "./chamber-form";

export function CreateChamberView() {
  const searchParams = useSearchParams();
  const initialId = searchParams.get("id")?.trim() ?? "";
  const localDoctors = useDoctorsStore((state) => state.doctors);
  const remoteVerified = useDoctors({ page: 1, size: 100, verified: "verified", active: "active" });

  const [doctorId, setDoctorId] = useState(initialId);
  const [uuidInput, setUuidInput] = useState(initialId);
  const [uuidError, setUuidError] = useState<string | null>(null);
  const [created, setCreated] = useState<DoctorChamber[]>([]);

  const remoteItems = remoteVerified.data?.items ?? [];
  const mergedVerified: DoctorProfile[] = [...remoteItems];
  for (const d of localDoctors) {
    if (d.verified && d.active && !mergedVerified.some((r) => r.doctorId === d.doctorId)) {
      mergedVerified.push({
        ...d,
        qualifications: d.qualifications ?? [],
      });
    }
  }

  const selectedDoctor =
    (doctorId ? mergedVerified.find((d) => d.doctorId === doctorId) : undefined) ??
    (doctorId ? localDoctors.find((d) => d.doctorId === doctorId) : undefined);

  function selectUuid(value: string) {
    const trimmed = value.trim();
    setUuidInput(value);
    if (!trimmed) {
      setUuidError("Enter a Doctor UUID.");
      return;
    }
    if (!UUID_RE.test(trimmed)) {
      setUuidError("Enter a valid UUID (xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx).");
      return;
    }
    setUuidError(null);
    setDoctorId(trimmed);
  }

  return (
    <>
      <PageHeader
        back={
          doctorId && UUID_RE.test(doctorId)
            ? { href: `/doctors/detail?id=${encodeURIComponent(doctorId)}`, label: selectedDoctor?.fullName ?? "Doctor" }
            : { href: "/doctors", label: "Doctors" }
        }
        title="Create independent chamber"
        description="Attach an independent chamber, visit fees, and availability sessions to a verified doctor."
      />

      <div className="flex max-w-4xl flex-col gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex flex-wrap items-center gap-2">
              Target doctor
              {selectedDoctor && (
                <StatusBadge tone={selectedDoctor.verified ? "success" : "warning"}>
                  {selectedDoctor.verified ? "Verified" : "Unverified"}
                </StatusBadge>
              )}
            </CardTitle>
            <CardDescription>
              {selectedDoctor
                ? `${selectedDoctor.fullName}${selectedDoctor.bmdcRegNo ? ` · BMDC ${selectedDoctor.bmdcRegNo}` : ""}`
                : "Choose a verified active doctor from the platform or enter a Doctor UUID."}
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            {mergedVerified.length > 0 && (
              <Field>
                <FieldLabel htmlFor="chamber-doctor-select">Verified active doctors</FieldLabel>
                <Select
                  value={mergedVerified.some((d) => d.doctorId === doctorId) ? doctorId : ""}
                  onValueChange={(id) => {
                    setDoctorId(id);
                    setUuidInput(id);
                    setUuidError(null);
                  }}
                >
                  <SelectTrigger id="chamber-doctor-select" className="w-full">
                    <SelectValue placeholder="Select a verified doctor…" />
                  </SelectTrigger>
                  <SelectContent>
                    {mergedVerified.map((d) => (
                      <SelectItem key={d.doctorId} value={d.doctorId}>
                        {d.fullName} {d.bmdcRegNo ? `(${d.bmdcRegNo})` : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            )}

            <Field data-invalid={Boolean(uuidError)}>
              <FieldLabel htmlFor="chamber-doctor-uuid">Doctor UUID</FieldLabel>
              <div className="flex gap-2">
                <Input
                  id="chamber-doctor-uuid"
                  value={uuidInput}
                  onChange={(e) => {
                    setUuidInput(e.target.value);
                    if (uuidError) setUuidError(null);
                  }}
                  placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                  className="font-mono text-xs"
                  aria-invalid={Boolean(uuidError)}
                />
                <Button type="button" variant="outline" onClick={() => selectUuid(uuidInput)}>
                  Use ID
                </Button>
              </div>
              <FieldDescription>Only verified, active doctors can own chambers.</FieldDescription>
              {uuidError && <FieldError errors={[{ message: uuidError }]} />}
            </Field>
          </CardContent>
        </Card>

        {created.length > 0 && (
          <Card className="border-success/30 bg-success/5">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <CheckCircle2Icon className="size-4 text-success" />
                Created chambers ({created.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap items-center justify-between gap-3">
              <ul className="flex flex-wrap gap-2">
                {created.map((c) => (
                  <li key={c.id} className="rounded-md border bg-background px-3 py-1 text-sm font-medium">
                    {c.name}
                  </li>
                ))}
              </ul>
              <div className="flex flex-wrap gap-2">
                {doctorId && UUID_RE.test(doctorId) && (
                  <Button variant="outline" size="sm" asChild>
                    <Link href={`/doctors/detail?id=${encodeURIComponent(doctorId)}`}>View doctor</Link>
                  </Button>
                )}
                <Button variant="ghost" size="sm" asChild>
                  <Link href="/doctors">Back to Doctors</Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {doctorId && UUID_RE.test(doctorId) && (
          <ChamberForm
            doctorId={doctorId}
            doctorName={selectedDoctor?.fullName}
            doctorVerified={selectedDoctor?.verified}
            submitLabel={created.length > 0 ? "Create another chamber" : "Create chamber"}
            onCreated={(chamber) => setCreated((prev) => [...prev, chamber])}
          />
        )}
      </div>
    </>
  );
}
