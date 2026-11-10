import { StatusBadge } from "@/components/feedback/status-badge";
import { pluralize } from "@/lib/format";
import type { DgdaLicense } from "../schemas";

/** DGDA licence state of the main branch (DgdaLicenseSummary.status). */
export function DgdaBadge({ license }: { license: DgdaLicense | undefined }) {
  switch (license?.status) {
    case "VALID":
      return <StatusBadge tone="success">Valid</StatusBadge>;
    case "EXPIRING":
      return (
        <StatusBadge tone="warning">
          {license.daysUntilExpiry !== undefined ? `Expires in ${pluralize(license.daysUntilExpiry, "day")}` : "Expiring"}
        </StatusBadge>
      );
    case "EXPIRED":
      return <StatusBadge tone="danger">Expired</StatusBadge>;
    case "MISSING":
      return <StatusBadge tone="neutral">Missing</StatusBadge>;
    default:
      return <span className="text-muted-foreground">—</span>;
  }
}
