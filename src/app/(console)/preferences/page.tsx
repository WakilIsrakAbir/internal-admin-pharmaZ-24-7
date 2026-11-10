import type { Metadata } from "next";
import { PreferencesView } from "@/features/preferences/components/preferences-view";

export const metadata: Metadata = { title: "Preferences" };

export default function Page() {
  return <PreferencesView />;
}
