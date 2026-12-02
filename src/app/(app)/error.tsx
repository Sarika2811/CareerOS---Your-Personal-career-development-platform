"use client";

import Link from "next/link";
import { ErrorBanner, SecondaryButton } from "@/components/ui/FieldAtlas";

export default function AppGroupError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto max-w-2xl space-y-4 py-10">
      <ErrorBanner
        title="Something unexpected interrupted this view"
        message={error.message || "Your local Proof Ledger data is safe in IndexedDB."}
        onRetry={reset}
      />
      <Link href="/today">
        <SecondaryButton>Return to Today</SecondaryButton>
      </Link>
    </div>
  );
}
