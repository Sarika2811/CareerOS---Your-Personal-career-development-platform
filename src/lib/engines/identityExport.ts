import type { Proof, RoleBlueprint, StudentProfile } from "@/lib/types/domain";
import type { ClaimGuardReport } from "@/lib/engines/claimGuard";

export interface ResumeComposeDraft {
  headline: string;
  bullets: Array<{
    proofId: string;
    title: string;
    bullet: string;
    missingMetricQuestion?: string;
  }>;
}

export interface LinkedinKitDraft {
  headlines: string[];
  about: string;
  projectBullets: Array<{ title: string; bullet: string }>;
  featuredSuggestions: string[];
}

/** Escapes HTML special characters to keep standalone portfolio HTML exports XSS-safe. */
export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Builds a deterministic, honest resume draft strictly from recorded Proof Ledger items. */
export function buildDeterministicResumeDraft(
  blueprint: RoleBlueprint,
  profile: StudentProfile | null | undefined,
  selectedProofs: Proof[],
  customMetrics: Record<string, string>,
  resolveSkillName: (skillId: string) => string
): ResumeComposeDraft {
  return {
    headline: `${blueprint.name} Candidate · ${profile?.degree ?? "Undergraduate"}`,
    bullets: selectedProofs.map((p) => {
      const metric = customMetrics[p.id];
      const hasNum = /\d+/.test(`${p.description} ${p.artifactText}`) || Boolean(metric);
      return {
        proofId: p.id,
        title: p.title,
        bullet: `${p.description || p.title} (${p.skillIds.map(resolveSkillName).join(", ")})${
          metric ? ` — ${metric}` : ""
        }`,
        missingMetricQuestion: hasNum
          ? undefined
          : "What measurable outcome, latency, score, or test count did you observe?",
      };
    }),
  };
}

/** Formats an ATS-friendly single-column Markdown resume from verified claims and proofs. */
export function buildResumeMarkdown(params: {
  profile: StudentProfile | null | undefined;
  blueprintName: string;
  resumeDraft: ResumeComposeDraft | null;
  claimGuard: ClaimGuardReport;
  currentlyLearningIds: string[];
  resolveSkillName: (skillId: string) => string;
}): string {
  const {
    profile,
    blueprintName,
    resumeDraft,
    claimGuard,
    currentlyLearningIds,
    resolveSkillName,
  } = params;

  const lines = [
    `# ${profile?.name ?? "Student Name"}`,
    `${resumeDraft?.headline ?? blueprintName}`,
    `${profile?.degree ?? ""} · ${profile?.year ?? ""} · ${profile?.constraints.location ?? ""}`,
    ``,
    `## Verified Skills (Evidence-Backed)`,
    claimGuard.verifiedSkills.map((v) => `${v.name} (L${v.level})`).join(" · ") || "None verified yet",
    ``,
    ...(currentlyLearningIds.length > 0
      ? [`## Currently Learning`, currentlyLearningIds.map(resolveSkillName).join(" · "), ``]
      : []),
    `## Evidence & Projects`,
    ...(resumeDraft?.bullets ?? []).map((b) => `- **${b.title}:** ${b.bullet}`),
  ];
  return lines.join("\n");
}

/** Builds a deterministic LinkedIn profile kit strictly from verified skills and eligible proofs. */
export function buildDeterministicLinkedinKit(
  blueprint: RoleBlueprint,
  profile: StudentProfile | null | undefined,
  eligibleProofs: Proof[],
  claimGuard: ClaimGuardReport
): LinkedinKitDraft {
  const topSkills = claimGuard.verifiedSkills
    .slice(0, 4)
    .map((s) => s.name)
    .join(" · ");

  return {
    headlines: [
      `${profile?.year ?? "CS"} Student | Building toward ${blueprint.name}${topSkills ? ` | ${topSkills}` : ""}`,
      `Aspiring ${blueprint.name} | ${eligibleProofs.length} Verified Project & Checkpoint Proofs`,
      `${profile?.degree ?? "Undergraduate"} | Hands-on ${topSkills || blueprint.name}`,
    ],
    about: `I am a ${profile?.year ?? "undergraduate"} ${profile?.degree ?? "CS"} student preparing for ${blueprint.name} roles. Instead of listing unverified buzzwords, I document my progress through checkpoints and shipped projects (${eligibleProofs.map((p) => p.title).slice(0, 3).join(", ") || "building initial proofs"}).`,
    projectBullets: eligibleProofs
      .filter((p) => p.type === "project" || p.type === "competition" || p.type === "work")
      .map((p) => ({ title: p.title, bullet: p.description })),
    featuredSuggestions: eligibleProofs.slice(0, 3).map((p) => `Pin proof: ${p.title}`),
  };
}

/** Exports an escaped, self-contained HTML proof portfolio page. */
export function buildPortfolioHtml(params: {
  profile: StudentProfile | null | undefined;
  blueprintName: string;
  coveragePercent: number;
  claimGuard: ClaimGuardReport;
  eligibleProofs: Proof[];
}): string {
  const { profile, blueprintName, coveragePercent, claimGuard, eligibleProofs } = params;
  const safeName = escapeHtml(profile?.name ?? "Student Proof Page");
  const safeRole = escapeHtml(blueprintName);

  const skillBadges = claimGuard.verifiedSkills
    .map((s) => `<span class="badge">${escapeHtml(s.name)} (L${s.level})</span>`)
    .join(" ");

  const projCards = eligibleProofs
    .map(
      (p) => `<article class="card">
          <h3>${escapeHtml(p.title)}</h3>
          <p class="meta">${escapeHtml(p.type)} · ${escapeHtml(p.createdAt.slice(0, 10))}</p>
          <p>${escapeHtml(p.description)}</p>
          ${p.evidenceLinks[0] ? `<p><a href="${escapeHtml(p.evidenceLinks[0])}">Evidence link</a></p>` : ""}
        </article>`
    )
    .join("\n");

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${safeName} — Proof Portfolio</title>
<style>
  body { font-family: system-ui, sans-serif; background: #F3EDE0; color: #1D1B16; max-width: 760px; margin: 40px auto; padding: 0 20px; line-height: 1.6; }
  .badge { display: inline-block; border: 1px solid #1D1B16; padding: 3px 8px; margin: 3px; font-size: 12px; background: #E8DFCB; }
  .card { border: 1px solid #1D1B16; padding: 16px; margin-bottom: 14px; background: #FFFFFF; }
  .meta { font-size: 12px; color: #4A463C; text-transform: uppercase; }
</style>
</head>
<body>
  <h1>${safeName}</h1>
  <p>Target Direction: <strong>${safeRole}</strong> · Proof Coverage: ${Math.round(coveragePercent)}%</p>
  <h2>Verified Skills</h2>
  <div>${skillBadges || "No verified skills exported."}</div>
  <h2>Proof Receipts</h2>
  ${projCards || "<p>No non-sample proofs recorded yet.</p>"}
</body>
</html>`;
}
