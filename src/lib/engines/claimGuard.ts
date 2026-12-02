import type { SkillClaim } from "@/lib/types/domain";
import type { SkillLevelState } from "@/lib/engines/skillLevels";
import { getSkillName } from "@/lib/data/catalog";

export interface ClaimGuardReport {
  verifiedSkills: Array<{ skillId: string; name: string; level: number; proofCount: number }>;
  unprovenClaims: Array<{
    skillId: string;
    name: string;
    level: number;
    reason: string;
  }>;
}

/**
 * Claim Guard prevents unproven (L0) skills from appearing as demonstrated skills on resumes or profiles.
 */
export function evaluateClaimGuard(
  requestedSkillIds: string[],
  claims: SkillClaim[],
  skillStates: Record<string, SkillLevelState>
): ClaimGuardReport {
  const uniqueIds = Array.from(
    new Set([...requestedSkillIds, ...claims.map((c) => c.skillId)])
  );

  const verifiedSkills: ClaimGuardReport["verifiedSkills"] = [];
  const unprovenClaims: ClaimGuardReport["unprovenClaims"] = [];

  for (const skillId of uniqueIds) {
    const state = skillStates[skillId];
    const level = state?.level ?? 0;
    const name = getSkillName(skillId);

    if (level >= 1) {
      verifiedSkills.push({
        skillId,
        name,
        level,
        proofCount: state?.proofIds.length ?? 0,
      });
    } else {
      unprovenClaims.push({
        skillId,
        name,
        level: 0,
        reason:
          "Claimed at L0 with no proof yet. Log a 20+ word learning note, pass a checkpoint, or ship a project first.",
      });
    }
  }

  return {
    verifiedSkills: verifiedSkills.sort((a, b) => b.level - a.level),
    unprovenClaims,
  };
}
