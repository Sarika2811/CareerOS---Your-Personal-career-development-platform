import type { Proof, SkillClaim, SkillLevel } from "@/lib/types/domain";

export interface SkillLevelState {
  skillId: string;
  level: SkillLevel;
  claimedOnly: boolean;
  proofIds: string[];
  l1Count: number;
  l2Count: number;
  l3Count: number;
  bestInterviewScore: number | null;
  reason: string;
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).filter(Boolean).length;
}

function getProofScore(proof: Proof): number {
  if (typeof proof.score === "number") return proof.score;
  if (typeof proof.aiReview?.score === "number") return proof.aiReview.score;
  return 0;
}

function isL1LessonProof(proof: Proof): boolean {
  if (proof.type !== "lesson") return false;
  const text = `${proof.artifactText ?? ""} ${proof.description ?? ""}`.trim();
  return countWords(text) >= 20;
}

function hasValidEvidenceUrl(proof: Proof): boolean {
  return (proof.evidenceLinks ?? []).some((l) => /^https?:\/\/\S+/i.test(l.trim()));
}

function isL2PractisedProof(proof: Proof): boolean {
  if (proof.type === "checkpoint") {
    return getProofScore(proof) >= 70;
  }
  if (proof.type === "certificate") {
    return proof.verification === "ai_checked" || hasValidEvidenceUrl(proof);
  }
  if (proof.verification === "ai_checked" && getProofScore(proof) >= 70) {
    return true;
  }
  return false;
}

function isL3AppliedProof(proof: Proof): boolean {
  const validTypes = ["project", "contribution", "competition", "work"];
  if (!validTypes.includes(proof.type)) return false;
  const isAiReviewed = proof.verification === "ai_checked";
  return hasValidEvidenceUrl(proof) || isAiReviewed;
}

/**
 * Pure function deriving L0..L4 skill levels strictly from proofs and claims.
 * - L0: Claimed only or unlinked external certificate (counts for 0 in Proof Coverage).
 * - L1: Lesson proof with >= 20 words of explanation.
 * - L2: Checkpoint >= 70%, link-backed external certificate, or AI-checked exercise >= 70%.
 * - L3: Project/contribution/competition/work proof with valid http(s) evidence link or AI review.
 * - L4: 2 independent L3 proofs (different titles or dates) OR 1 L3 proof + interview_practice >= 75%.
 */
export function computeSkillLevels(
  proofs: Proof[],
  claims: SkillClaim[] = []
): Record<string, SkillLevelState> {
  const map: Record<string, SkillLevelState> = {};

  const ensure = (skillId: string): SkillLevelState => {
    if (!map[skillId]) {
      map[skillId] = {
        skillId,
        level: 0,
        claimedOnly: false,
        proofIds: [],
        l1Count: 0,
        l2Count: 0,
        l3Count: 0,
        bestInterviewScore: null,
        reason: "No evidence recorded yet",
      };
    }
    return map[skillId];
  };

  for (const claim of claims) {
    const entry = ensure(claim.skillId);
    entry.claimedOnly = true;
    entry.reason = "L0 Claimed only — needs a lesson, checkpoint, or project proof";
  }

  // Track independent L3 keys per skill
  const l3KeysBySkill = new Map<string, Set<string>>();
  const l3ProofsBySkill = new Map<string, Proof[]>();

  for (const proof of proofs) {
    for (const skillId of proof.skillIds) {
      const entry = ensure(skillId);
      entry.proofIds.push(proof.id);

      if (isL1LessonProof(proof)) {
        entry.l1Count += 1;
      }
      if (isL2PractisedProof(proof)) {
        entry.l2Count += 1;
      }
      if (isL3AppliedProof(proof)) {
        entry.l3Count += 1;
        const list = l3ProofsBySkill.get(skillId) ?? [];
        list.push(proof);
        l3ProofsBySkill.set(skillId, list);

        const keys = l3KeysBySkill.get(skillId) ?? new Set<string>();
        const day = (proof.createdAt || "").slice(0, 10);
        const normTitle = proof.title.trim().toLowerCase();
        keys.add(`${normTitle}::${day}`);
        l3KeysBySkill.set(skillId, keys);
      }
      if (proof.type === "interview_practice") {
        const sc = getProofScore(proof);
        if (entry.bestInterviewScore === null || sc > entry.bestInterviewScore) {
          entry.bestInterviewScore = sc;
        }
      }
    }
  }

  for (const skillId of Object.keys(map)) {
    const entry = map[skillId];
    const l3Proofs = l3ProofsBySkill.get(skillId) ?? [];
    const distinctTitles = new Set(l3Proofs.map((p) => p.title.trim().toLowerCase()));
    const distinctDates = new Set(l3Proofs.map((p) => (p.createdAt || "").slice(0, 10)));
    const hasTwoIndependentL3 =
      l3Proofs.length >= 2 && (distinctTitles.size >= 2 || distinctDates.size >= 2);
    const hasL3PlusInterview =
      entry.l3Count >= 1 && entry.bestInterviewScore !== null && entry.bestInterviewScore >= 75;

    if (hasTwoIndependentL3 || hasL3PlusInterview) {
      entry.level = 4;
      entry.claimedOnly = false;
      entry.reason = hasTwoIndependentL3
        ? "L4 Demonstrated via 2 independent applied proofs"
        : `L4 Demonstrated via applied proof + ${entry.bestInterviewScore}% interview defense`;
    } else if (entry.l3Count >= 1) {
      entry.level = 3;
      entry.claimedOnly = false;
      entry.reason = "L3 Applied via project, contribution, or competition with evidence";
    } else if (entry.l2Count >= 1) {
      entry.level = 2;
      entry.claimedOnly = false;
      entry.reason = "L2 Practised via passed checkpoint (70%+), link-backed certificate, or AI-checked exercise";
    } else if (entry.l1Count >= 1) {
      entry.level = 1;
      entry.claimedOnly = false;
      entry.reason = "L1 Learned via 20+ word explanation log";
    } else if (entry.claimedOnly) {
      entry.level = 0;
      entry.reason = "L0 Claimed only (counts 0 toward Proof Coverage)";
    } else {
      entry.level = 0;
      entry.reason = "Recorded signal only (taste test or application outcome)";
    }
  }

  return map;
}
