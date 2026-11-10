import type { Metadata } from "next";
import { GeographyBrowser } from "@/features/geography/components/geography-browser";

export const metadata: Metadata = { title: "BD Geography" };

export default function Page() {
  return <GeographyBrowser />;
}
