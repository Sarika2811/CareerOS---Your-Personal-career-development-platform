import type { JdXrayResult, RoleBlueprint } from "@/lib/types/domain";
import type { SkillLevelState } from "@/lib/engines/skillLevels";
import { getSkillName } from "@/lib/data/catalog";

export interface ExtractedJdInput {
  title: string;
  seniority: string;
  mustHaveSkills: string[];
  niceToHaveSkills: string[];
  eligibility: string;
  redFlags: string[];
}

/**
 * Computes Ready / Stretch / Not Yet classification against the Proof Ledger
 * and generates a minimal bridge plan to reach Ready.
 */
export function computeJdFit(
  extracted: ExtractedJdInput,
  skillStates: Record<string, SkillLevelState>,
  blueprint?: RoleBlueprint
): JdXrayResult {
  const mustHave = Array.from(new Set(extracted.mustHaveSkills));
  const niceToHave = Array.from(new Set(extracted.niceToHaveSkills)).filter(
    (id) => !mustHave.includes(id)
  );

  const matchedSkillIds: string[] = [];
  const missingSkillIds: string[] = [];
  let points = 0;

  for (const id of mustHave) {
    const level = skillStates[id]?.level ?? 0;
    if (level >= 2) {
      matchedSkillIds.push(id);
      points += 1;
    } else if (level === 1) {
      points += 0.5;
      missingSkillIds.push(id);
    } else {
      missingSkillIds.push(id);
    }
  }

  const ratio = mustHave.length > 0 ? points / mustHave.length : 0.5;
  const fitLabel: JdXrayResult["fitLabel"] =
    ratio >= 0.75 ? "Ready" : ratio >= 0.4 ? "Stretch" : "Not Yet";

  const bpMap = new Map((blueprint?.skills ?? []).map((s) => [s.skillId, s]));

  // Smallest meaningful bridge plan to lift missing skills to L2 (or L3 if core)
  const bridgePlan = missingSkillIds.slice(0, 5).map((id) => {
    const cur = skillStates[id]?.level ?? 0;
    const targetLevel = 2;
    const bpSkill = bpMap.get(id);
    const estHours = bpSkill
      ? Math.max(4, Math.round((bpSkill.estHoursToRequired * (targetLevel - cur)) / bpSkill.requiredLevel))
      : 8;
    return {
      skillId: id,
      targetLevel,
      estHours,
      reason: `Required by JD (${getSkillName(id)} is currently L${cur}; earn L2 checkpoint or L3 project proof).`,
    };
  });

  return {
    title: extracted.title,
    seniority: extracted.seniority,
    mustHaveSkills: mustHave,
    niceToHaveSkills: niceToHave,
    eligibility: extracted.eligibility,
    redFlags: extracted.redFlags,
    fitLabel,
    matchedSkillIds,
    missingSkillIds,
    bridgePlan,
  };
}

/**
 * Deterministic fallback JD skill extractor when AI is unavailable.
 */
export function extractJdDeterministic(jdText: string, allSkillIds: string[]): ExtractedJdInput {
  const lower = jdText.toLowerCase();
  const matched = allSkillIds.filter((id) => {
    const variants = [id, id.replace(/-/g, " ")];
    if (id === "html-css") variants.push("html", "css");
    if (id === "http-apis") variants.push("rest api", "rest", "api");
    if (id === "nodejs") variants.push("node.js", "node", "express");
    if (id === "nextjs") variants.push("next.js", "nextjs");
    if (id === "data-structures") variants.push("dsa", "algorithms", "data structures");
    if (id === "excel-sheets") variants.push("excel", "sheets", "spreadsheet");
    if (id === "data-viz") variants.push("visualization", "tableau", "power bi", "charts");
    if (id === "auth-security") variants.push("jwt", "oauth", "security", "owasp");
    return variants.some((v) => lower.includes(v));
  });

  const redFlags: string[] = [];
  if (lower.includes("unpaid")) redFlags.push("Mentions unpaid role — verify stipend or learning value.");
  if (/\b[3-9]\+?\s*years?\b/.test(lower) && lower.includes("intern")) {
    redFlags.push("Lists 3+ years experience for an internship.");
  }

  const lines = jdText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const title = lines[0]?.slice(0, 80) || "Target Internship / Junior Role";

  return {
    title,
    seniority: lower.includes("intern") ? "Intern" : "Entry-Level / Junior",
    mustHaveSkills: matched.slice(0, 6),
    niceToHaveSkills: matched.slice(6, 10),
    eligibility: lower.includes("cgpa") || lower.includes("batch")
      ? "Check JD text for batch year or CGPA criteria"
      : "Not explicitly restricted in pasted text",
    redFlags,
  };
}
