import type { Metadata } from "next";
import { ComingSoon } from "@/components/feedback/coming-soon";

export const metadata: Metadata = { title: "Doctor Verification" };

export default function Page() {
  return (
    <ComingSoon
      href="/doctor-verification"
      description="A verification queue endpoint is not available yet. To verify a doctor now, open Tenants → Doctors."
    />
  );
}
