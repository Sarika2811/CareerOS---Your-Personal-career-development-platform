"use client";

import Link from "next/link";
import { ErrorBanner, SecondaryButton } from "@/components/ui/FieldAtlas";

export default function MarketingError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto max-w-2xl space-y-4 px-4 py-12">
      <ErrorBanner
        title="Unable to render this page"
        message={error.message || "A rendering error occurred."}
        onRetry={reset}
      />
      <Link href="/">
        <SecondaryButton>Return to Landing</SecondaryButton>
      </Link>
    </div>
  );
}
