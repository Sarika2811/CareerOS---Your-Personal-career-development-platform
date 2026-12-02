import Link from "next/link";
import { FieldPanel, MonoLabel, PrimaryButton } from "@/components/ui/FieldAtlas";

export default function NotFoundPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-paper px-4">
      <FieldPanel className="max-w-md p-6">
        <MonoLabel>404 · Off the Trail</MonoLabel>
        <h1 className="mt-2 font-display text-3xl font-bold text-ink">
          Page not found
        </h1>
        <p className="mt-2 text-sm text-ink-soft">
          This coordinate is not on the CareerOS map. Head back to your Today command center or the landing page.
        </p>
        <div className="mt-5 flex gap-3">
          <Link href="/today">
            <PrimaryButton>Back to Today</PrimaryButton>
          </Link>
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center border border-ink px-4 text-sm font-semibold hover:bg-paper-deep"
          >
            Landing
          </Link>
        </div>
      </FieldPanel>
    </main>
  );
}
