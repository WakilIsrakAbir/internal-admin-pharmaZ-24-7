import type { Metadata } from "next";
import { OnboardCompanyView } from "@/features/companies/components/onboard-company-view";

export const metadata: Metadata = { title: "Onboard company" };

export default function Page() {
  return <OnboardCompanyView />;
}
