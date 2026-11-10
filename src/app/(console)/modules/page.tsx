import type { Metadata } from "next";
import { ModuleCatalogView } from "@/features/modules/components/module-catalog-view";

export const metadata: Metadata = { title: "Module Catalog" };

export default function Page() {
  return <ModuleCatalogView />;
}
