import type {
  AppEvent,
  ApplicationRecord,
  CareerGoal,
  OpportunityRecord,
  ProjectRecord,
  Proof,
  RoadmapMilestone,
  StudentProfile,
} from "@/lib/types/domain";
import type { SkillLevelState } from "@/lib/engines/skillLevels";

export interface ContextPackInput {
  currentScreen: string;
  profile?: StudentProfile;
  goals: CareerGoal[];
  skillStates: Record<string, SkillLevelState>;
  proofs: Proof[];
  milestones: RoadmapMilestone[];
  projects: ProjectRecord[];
  opportunities: OpportunityRecord[];
  applications: ApplicationRecord[];
  events: AppEvent[];
}

export interface CompactContextPack {
  currentScreen: string;
  profile: {
    degree: string;
    year: string;
    hoursPerWeek: number;
    budget: string;
    targetDate: string;
    location: string;
  } | null;
  primaryGoal: { roleId: string; targetDate: string } | null;
  backupGoal: { roleId: string } | null;
  topSkills: Array<{ skillId: string; level: number; proofIds: string[] }>;
  recentProofs: Array<{ id: string; type: string; title: string; skillIds: string[] }>;
  openMilestones: Array<{ id: string; title: string; dueDate: string; skillIds: string[] }>;
  projectsSummary: Array<{ id: string; title: string; status: string; skillIds: string[] }>;
  trackerSummary: { total: number; byStage: Record<string, number> };
  watchlistCount: number;
  lastEvents: Array<{ ts: string; module: string; kind: string }>;
}

/**
 * Builds a compact (< 6 KB) JSON Context Pack from local IndexedDB state for AI requests.
 */
export function buildContextPack(input: ContextPackInput): CompactContextPack {
  const primary = input.goals.find((g) => g.isPrimary && g.status === "active");
  const backup = input.goals.find((g) => !g.isPrimary && g.status === "backup");

  const topSkills = Object.values(input.skillStates)
    .sort((a, b) => b.level - a.level)
    .slice(0, 12)
    .map((s) => ({
      skillId: s.skillId,
      level: s.level,
      proofIds: s.proofIds.slice(0, 3),
    }));

  const recentProofs = [...input.proofs]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 8)
    .map((p) => ({
      id: p.id,
      type: p.type,
      title: p.title.slice(0, 80),
      skillIds: p.skillIds,
    }));

  const openMilestones = input.milestones
    .filter((m) => m.status !== "done")
    .slice(0, 8)
    .map((m) => ({
      id: m.id,
      title: m.title.slice(0, 80),
      dueDate: m.dueDate,
      skillIds: m.skillIds,
    }));

  const byStage: Record<string, number> = {};
  for (const app of input.applications) {
    byStage[app.stage] = (byStage[app.stage] ?? 0) + 1;
  }

  const pack: CompactContextPack = {
    currentScreen: input.currentScreen,
    profile: input.profile
      ? {
          degree: input.profile.degree,
          year: input.profile.year,
          hoursPerWeek: input.profile.constraints.hoursPerWeek,
          budget: input.profile.constraints.budget,
          targetDate: input.profile.constraints.targetDate,
          location: input.profile.constraints.location,
        }
      : null,
    primaryGoal: primary ? { roleId: primary.roleId, targetDate: primary.targetDate } : null,
    backupGoal: backup ? { roleId: backup.roleId } : null,
    topSkills,
    recentProofs,
    openMilestones,
    projectsSummary: input.projects.slice(0, 5).map((p) => ({
      id: p.id,
      title: p.title.slice(0, 60),
      status: p.status,
      skillIds: p.skillIds,
    })),
    trackerSummary: {
      total: input.applications.length,
      byStage,
    },
    watchlistCount: input.opportunities.filter((o) => o.status === "watchlist").length,
    lastEvents: input.events.slice(-10).map((e) => ({
      ts: e.ts,
      module: e.module,
      kind: e.kind,
    })),
  };

  // Safety trim if pack exceeds 5.5 KB
  const raw = JSON.stringify(pack);
  if (raw.length > 5600) {
    pack.recentProofs = pack.recentProofs.slice(0, 4);
    pack.openMilestones = pack.openMilestones.slice(0, 4);
    pack.lastEvents = pack.lastEvents.slice(-5);
  }
  return pack;
}
