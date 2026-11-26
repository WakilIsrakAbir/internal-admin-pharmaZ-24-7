import type { Metadata } from "next";
import { OnboardDoctorView } from "@/features/doctors/components/onboard-doctor-view";

export const metadata: Metadata = { title: "Onboard doctor" };

export default function Page() {
  return <OnboardDoctorView />;
}
