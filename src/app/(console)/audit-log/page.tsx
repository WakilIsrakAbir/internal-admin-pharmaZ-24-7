import { Suspense } from "react";
import type { Metadata } from "next";
import { AuditLogView } from "@/features/audit/components/audit-log-view";

export const metadata: Metadata = { title: "Audit Log" };

export default function Page() {
  return (
    <Suspense>
      <AuditLogView />
    </Suspense>
  );
}
