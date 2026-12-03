import Link from "next/link";
import { FieldPanel, MonoLabel, PrimaryButton, SecondaryButton } from "@/components/ui/FieldAtlas";

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-paper px-4 py-10 text-ink md:px-8">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink pb-4">
          <div>
            <MonoLabel>Transparency &amp; Methodology</MonoLabel>
            <h1 className="mt-1 font-display text-3xl font-bold md:text-4xl">
              How CareerOS Scoring &amp; Data Work
            </h1>
          </div>
          <div className="flex gap-2">
            <Link href="/">
              <SecondaryButton className="min-h-[38px] text-xs">Landing</SecondaryButton>
            </Link>
            <Link href="/today">
              <PrimaryButton className="min-h-[38px] text-xs">Go to Today</PrimaryButton>
            </Link>
          </div>
        </div>

        <FieldPanel className="p-5">
          <h2 className="font-display text-xl font-bold">1. Evidence-Based Skill Levels (L0–L4)</h2>
          <p className="mt-2 text-sm text-ink-soft">
            Skill levels are computed deterministically by code in <code>src/lib/engines/skillLevels.ts</code>, never by AI guesswork or self-rating sliders:
          </p>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm">
            <li><strong>L0 Claimed:</strong> You marked it during intake. Counts for 0% in Proof Coverage.</li>
            <li><strong>L1 Learned:</strong> At least one lesson log with 20+ words explaining what you learned.</li>
            <li><strong>L2 Practised:</strong> Passed a 5-question checkpoint with 70%+ score (3 code-graded MCQs + 2 rubric-graded short answers) or logged a certificate with a valid verification URL.</li>
            <li><strong>L3 Applied:</strong> Shipped a project, open-source contribution, competition, or practical work experience with a valid evidence URL or AI review.</li>
            <li><strong>L4 Demonstrated:</strong> Two independent L3 proofs (different projects or dates) OR one L3 proof plus an interview defense score of 75%+.</li>
          </ul>
        </FieldPanel>

        <FieldPanel className="p-5" deep>
          <h2 className="font-display text-xl font-bold">2. Proof Coverage &amp; Next Move Formulas</h2>
          <p className="mt-2 text-sm text-ink-soft">
            <strong>Proof Coverage</strong> = <code>sum(weight * min(level, requiredLevel) / requiredLevel) / sum(weight) * 100</code>.
            It measures recorded evidence against a role blueprint—it is <strong>not</strong> a guarantee or probability of getting hired.
          </p>
          <p className="mt-2 text-sm text-ink-soft">
            <strong>One Next Move</strong> scores open milestones, skill gaps, expiring watchlist opportunities, stale applications, and weekly reviews using <code>priority = impact * urgency / max(effort, 1)</code>.
          </p>
        </FieldPanel>

        <FieldPanel className="p-5">
          <h2 className="font-display text-xl font-bold">3. Data Sources &amp; Honest Limitations</h2>
          <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-ink-soft">
            <li><strong>Local-first storage:</strong> All student data stays in browser IndexedDB (Dexie). It does not sync automatically across devices—use Privacy Center export/import JSON to move devices.</li>
            <li><strong>Curated datasets:</strong> Resources and recurring opportunities in <code>data/*.json</code> are curated manually. Program dates change annually; always verify on the official link.</li>
            <li><strong>Jobs feed:</strong> Live jobs proxy uses Remotive&apos;s public API (remote-focused) cached 15 minutes, paired with deep search links to Internshala, LinkedIn, Naukri, and Wellfound.</li>
            <li><strong>No hidden integrations:</strong> CareerOS does not integrate with LinkedIn OAuth, paid resume parsers, or automated job-apply bots.</li>
            <li><strong>AI checks:</strong> Checkpoints, Taste Tests, and Repo Reviews are labeled <em>AI-checked, not a certification</em>.</li>
          </ul>
        </FieldPanel>
      </div>
    </div>
  );
}
