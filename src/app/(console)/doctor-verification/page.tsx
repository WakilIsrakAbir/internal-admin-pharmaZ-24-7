import { Suspense } from "react";
import type { Metadata } from "next";
import { DoctorVerificationView } from "@/features/doctors/components/doctor-verification-view";

export const metadata: Metadata = { title: "Doctor Verification" };

export default function Page() {
  return (
    <Suspense>
      <DoctorVerificationView />
    </Suspense>
  );
}
