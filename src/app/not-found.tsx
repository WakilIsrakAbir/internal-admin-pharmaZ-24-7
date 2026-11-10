import Link from "next/link";
import { SearchXIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/feedback/empty-state";

export default function NotFound() {
  return (
    <div className="flex h-full items-center justify-center bg-canvas">
      <EmptyState
        icon={SearchXIcon}
        title="Page not found"
        description="This page doesn't exist in PharmaZ247 Admin."
        action={
          <Button asChild variant="outline" size="sm">
            <Link href="/overview">Go to overview</Link>
          </Button>
        }
      />
    </div>
  );
}
