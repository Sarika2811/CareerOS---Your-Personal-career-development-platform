import type { Proof, RoleBlueprint, StudentProfile } from "@/lib/types/domain";
import type { SkillLevelState } from "@/lib/engines/skillLevels";

export interface ScenarioOption {
  id: string;
  label: string;
  families: Array<RoleBlueprint["family"]>;
}

export interface DiscoverScenario {
  id: string;
  prompt: string;
  options: ScenarioOption[];
}

export const DISCOVER_SCENARIOS: DiscoverScenario[] = [
  {
    id: "s1",
    prompt: "Pick a weekend project you would genuinely enjoy finishing:",
    options: [
      { id: "a", label: "Build an interactive site people can click and explore", families: ["frontend", "design", "mobile"] },
      { id: "b", label: "Design an API that handles requests and stores clean data", families: ["backend", "fullstack", "cloud"] },
      { id: "c", label: "Find hidden patterns and trends inside a messy CSV dataset", families: ["data", "ml"] },
      { id: "d", label: "Inspect logs and lock down weak spots in a test server", families: ["security", "qa"] },
    ],
  },
  {
    id: "s2",
    prompt: "When a piece of software annoys you, what bothers you most?",
    options: [
      { id: "a", label: "Clunky buttons, confusing layout, or laggy mobile screens", families: ["frontend", "design", "mobile"] },
      { id: "b", label: "Slow responses, dropped saves, or confusing server errors", families: ["backend", "fullstack", "cloud"] },
      { id: "c", label: "Misleading numbers, bad charts, or weak predictions", families: ["data", "ml"] },
      { id: "d", label: "Broken edge cases, crashes, or unsafe permissions", families: ["qa", "security"] },
    ],
  },
  {
    id: "s3",
    prompt: "Which college lab or assignment sounded most interesting?",
    options: [
      { id: "a", label: "Turning a wireframe into a polished interactive web page", families: ["frontend", "design"] },
      { id: "b", label: "Writing database schemas and server endpoints", families: ["backend", "fullstack"] },
      { id: "c", label: "Probability, statistics, and running Python notebooks", families: ["data", "ml"] },
      { id: "d", label: "Linux terminal, networking packets, or automated test scripts", families: ["cloud", "security", "qa"] },
    ],
  },
  {
    id: "s4",
    prompt: "What kind of feedback feels most rewarding to you?",
    options: [
      { id: "a", label: "Someone says 'this interface feels effortless to use'", families: ["frontend", "design", "mobile"] },
      { id: "b", label: "A system runs cleanly under heavy load with zero crashes", families: ["backend", "cloud", "fullstack"] },
      { id: "c", label: "A chart or model settles a real decision with clear numbers", families: ["data", "ml"] },
      { id: "d", label: "You catch a subtle bug or vulnerability before launch", families: ["qa", "security"] },
    ],
  },
  {
    id: "s5",
    prompt: "How do you prefer spending 2 uninterrupted study hours?",
    options: [
      { id: "a", label: "Tweaking components, layout spacing, and interactions", families: ["frontend", "mobile", "design"] },
      { id: "b", label: "Structuring APIs, queries, and end-to-end data flow", families: ["backend", "fullstack"] },
      { id: "c", label: "Querying tables, testing hypotheses, and plotting metrics", families: ["data", "ml"] },
      { id: "d", label: "Automating checks, containers, or security audits", families: ["cloud", "qa", "security"] },
    ],
  },
  {
    id: "s6",
    prompt: "If you join a 4-person hackathon team, which hat do you grab first?",
    options: [
      { id: "a", label: "Screen flow, visual design, and browser/mobile UI", families: ["frontend", "design", "mobile"] },
      { id: "b", label: "Backend endpoints, auth, and database wiring", families: ["backend", "fullstack"] },
      { id: "c", label: "Data pipeline, analysis, or prediction model", families: ["data", "ml"] },
      { id: "d", label: "Deployment scripts, security checks, and QA testing", families: ["cloud", "security", "qa"] },
    ],
  },
  {
    id: "s7",
    prompt: "Which kind of puzzle feels naturally fun to untangle?",
    options: [
      { id: "a", label: "Why does this menu break on a 390px phone screen?", families: ["frontend", "mobile", "design"] },
      { id: "b", label: "Why did two simultaneous requests corrupt this balance?", families: ["backend", "fullstack"] },
      { id: "c", label: "Why did signups double while verified users dropped?", families: ["data", "ml"] },
      { id: "d", label: "How did an attacker bypass this check or break this test?", families: ["security", "qa", "cloud"] },
    ],
  },
  {
    id: "s8",
    prompt: "What type of artifact do you want on your portfolio most?",
    options: [
      { id: "a", label: "A live interactive web/mobile app anyone can open", families: ["frontend", "mobile", "fullstack", "design"] },
      { id: "b", label: "A documented API service with clean tests and architecture", families: ["backend", "cloud"] },
      { id: "c", label: "A sharp data teardown or ML experiment notebook", families: ["data", "ml"] },
      { id: "d", label: "A security audit writeup or automated E2E test suite", families: ["security", "qa"] },
    ],
  },
];

export function computeInterestVector(
  scenarioAnswers: Record<string, string>
): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const scenario of DISCOVER_SCENARIOS) {
    const chosenId = scenarioAnswers[scenario.id];
    const option = scenario.options.find((o) => o.id === chosenId);
    if (!option) continue;
    for (const fam of option.families) {
      counts[fam] = (counts[fam] ?? 0) + 1;
    }
  }
  const maxCount = Math.max(1, ...Object.values(counts));
  const normalized: Record<string, number> = {};
  for (const [k, v] of Object.entries(counts)) {
    normalized[k] = Math.round((v / maxCount) * 1000) / 1000;
  }
  return normalized;
}

export interface DirectionMatch {
  roleId: string;
  roleName: string;
  family: RoleBlueprint["family"];
  score: number; // 0..100
  confidence: "low" | "medium" | "high";
  whyMatches: string[];
  normalWeek: string[];
  reasonsNotToFit: string[];
  scoreBreakdown: {
    interestPoints: number;
    tastePoints: number;
    skillPoints: number;
    constraintPoints: number;
    tasteRedistributed: boolean;
  };
}

export function computeDirectionRecommendations(
  profile: Pick<StudentProfile, "scenarioAnswers" | "interestsVector" | "constraints" | "subjectsEnjoyed">,
  claimedSkillIds: string[],
  tasteTestProofs: Proof[],
  blueprints: RoleBlueprint[],
  skillStates: Record<string, SkillLevelState>
): DirectionMatch[] {
  const vector =
    Object.keys(profile.interestsVector || {}).length > 0
      ? profile.interestsVector
      : computeInterestVector(profile.scenarioAnswers || {});

  const hasAnyTasteTest = tasteTestProofs.length > 0;
  // Base weights: 35% interest + 35% taste + 15% claimed/existing skill + 15% constraint fit.
  // When no taste test has been taken, redistribute 35% proportionally across the remaining 65%.
  const wInterest = hasAnyTasteTest ? 0.35 : 0.35 / 0.65;
  const wTaste = hasAnyTasteTest ? 0.35 : 0;
  const wSkill = hasAnyTasteTest ? 0.15 : 0.15 / 0.65;
  const wConstraint = hasAnyTasteTest ? 0.15 : 0.15 / 0.65;

  const claimedSet = new Set(claimedSkillIds);

  const matches: DirectionMatch[] = blueprints.map((bp) => {
    const interestRaw = Math.min(1, vector[bp.family] ?? 0.15);

    // Taste signal from taste_test proofs matching this blueprint's tasteTest.id or role name/skills
    const roleTaste = tasteTestProofs.find(
      (p) =>
        p.type === "taste_test" &&
        (p.artifactText.includes(bp.id) ||
          p.title.toLowerCase().includes(bp.name.toLowerCase()) ||
          (bp.tasteTest && p.title.toLowerCase().includes(bp.tasteTest.title.toLowerCase())))
    );
    const tasteRaw = roleTaste ? Math.min(1, Math.max(0.2, (roleTaste.score ?? 65) / 100)) : 0;

    // Skill overlap (claimed or proven skills in blueprint)
    const overlapCount = bp.skills.filter(
      (s) => claimedSet.has(s.skillId) || (skillStates[s.skillId]?.level ?? 0) > 0
    ).length;
    const skillRaw = Math.min(1, overlapCount / Math.max(3, Math.ceil(bp.skills.length * 0.4)));

    // Constraint fit: total core hours vs available hours before targetDate
    const coreHours = bp.skills
      .filter((s) => s.category === "core")
      .reduce((acc, s) => acc + s.estHoursToRequired, 0);
    const daysLeft = Math.max(
      14,
      Math.round((new Date(profile.constraints.targetDate).getTime() - Date.now()) / 86400000)
    );
    const weeksLeft = Math.max(2, daysLeft / 7);
    const availableHours = weeksLeft * Math.max(1, profile.constraints.hoursPerWeek) * 0.8;
    const constraintRaw = Math.min(1, Math.max(0.25, availableHours / Math.max(40, coreHours)));

    const totalScore =
      (interestRaw * wInterest +
        tasteRaw * wTaste +
        skillRaw * wSkill +
        constraintRaw * wConstraint) *
      100;

    // Build grounded reasons citing student's actual choices
    const matchedScenarioPrompts = DISCOVER_SCENARIOS.filter((s) => {
      const opt = s.options.find((o) => o.id === profile.scenarioAnswers?.[s.id]);
      return opt?.families.includes(bp.family);
    }).map((s) => {
      const opt = s.options.find((o) => o.id === profile.scenarioAnswers?.[s.id]);
      return opt ? `You picked "${opt.label}"` : "";
    }).filter(Boolean);

    const whyMatches: string[] = [];
    if (matchedScenarioPrompts.length > 0) {
      whyMatches.push(`${matchedScenarioPrompts[0]} (${matchedScenarioPrompts.length} scenario alignment${matchedScenarioPrompts.length > 1 ? "s" : ""}).`);
    } else {
      whyMatches.push(`Aligns moderately with your ${profile.constraints.hoursPerWeek} hrs/week study pace.`);
    }
    if (overlapCount > 0) {
      const names = bp.skills
        .filter((s) => claimedSet.has(s.skillId) || (skillStates[s.skillId]?.level ?? 0) > 0)
        .slice(0, 3)
        .map((s) => s.name);
      whyMatches.push(`Builds on skills you already marked: ${names.join(", ")}.`);
    }
    if (roleTaste) {
      whyMatches.push(`Your Taste Test score (${roleTaste.score ?? 0}%) gave a concrete signal for this role.`);
    }

    const reasonsNotToFit: string[] = [];
    if (coreHours > availableHours) {
      reasonsNotToFit.push(
        `Core foundation needs ~${coreHours}h, while your schedule provides ~${Math.round(availableHours)}h before ${profile.constraints.targetDate}.`
      );
    }
    if (!roleTaste && bp.tasteTest) {
      reasonsNotToFit.push(`You haven't tried the ${bp.name} Taste Test yet, so day-to-day fit is still unverified.`);
    }
    if (overlapCount === 0) {
      reasonsNotToFit.push(`You have zero claimed or proven overlapping skills yet — expect a steeper first month.`);
    }
    if (reasonsNotToFit.length === 0) {
      reasonsNotToFit.push(`Requires consistent proof-building rather than passive tutorials.`);
    }

    const signalCount =
      (Object.keys(profile.scenarioAnswers || {}).length >= 6 ? 1 : 0) +
      (roleTaste ? 1 : 0) +
      (overlapCount > 0 ? 1 : 0);
    const confidence: "low" | "medium" | "high" =
      signalCount >= 3 ? "high" : signalCount === 2 ? "medium" : "low";

    return {
      roleId: bp.id,
      roleName: bp.name,
      family: bp.family,
      score: Math.round(totalScore * 10) / 10,
      confidence,
      whyMatches,
      normalWeek: bp.dayInTheLife,
      reasonsNotToFit,
      scoreBreakdown: {
        interestPoints: Math.round(interestRaw * wInterest * 1000) / 10,
        tastePoints: Math.round(tasteRaw * wTaste * 1000) / 10,
        skillPoints: Math.round(skillRaw * wSkill * 1000) / 10,
        constraintPoints: Math.round(constraintRaw * wConstraint * 1000) / 10,
        tasteRedistributed: !hasAnyTasteTest,
      },
    };
  });

  return matches.sort((a, b) => b.score - a.score);
}

export interface PivotCostReport {
  fromRoleId: string;
  toRoleId: string;
  toRoleName: string;
  transferPercentage: number; // % of current proven skill weight that carries over
  transferredSkills: Array<{ skillId: string; name: string; currentLevel: number }>;
  newSkillsNeeded: Array<{ skillId: string; name: string; requiredLevel: number; estHours: number }>;
  estimatedNewHours: number;
}

export function computePivotCost(
  fromRoleId: string,
  toRoleId: string,
  skillStates: Record<string, SkillLevelState>,
  blueprints: RoleBlueprint[]
): PivotCostReport | null {
  const target = blueprints.find((b) => b.id === toRoleId);
  if (!target) return null;

  const provenSkills = Object.values(skillStates).filter((s) => s.level >= 1);
  const targetSkillMap = new Map(target.skills.map((s) => [s.skillId, s]));

  const transferredSkills = provenSkills
    .filter((s) => targetSkillMap.has(s.skillId))
    .map((s) => ({
      skillId: s.skillId,
      name: targetSkillMap.get(s.skillId)!.name,
      currentLevel: s.level,
    }));

  const transferPercentage =
    provenSkills.length > 0
      ? Math.round((transferredSkills.length / provenSkills.length) * 100)
      : 0;

  const newSkillsNeeded = target.skills
    .filter((s) => (skillStates[s.skillId]?.level ?? 0) < s.requiredLevel)
    .map((s) => {
      const cur = skillStates[s.skillId]?.level ?? 0;
      const gap = Math.max(0, s.requiredLevel - cur);
      const estHours = Math.max(1, Math.round((s.estHoursToRequired * gap) / s.requiredLevel));
      return { skillId: s.skillId, name: s.name, requiredLevel: s.requiredLevel, estHours };
    });

  const estimatedNewHours = newSkillsNeeded.reduce((acc, s) => acc + s.estHours, 0);

  return {
    fromRoleId,
    toRoleId,
    toRoleName: target.name,
    transferPercentage,
    transferredSkills,
    newSkillsNeeded,
    estimatedNewHours,
  };
}
