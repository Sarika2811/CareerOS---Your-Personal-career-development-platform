import { filterValidBecauseIds } from "@/lib/ai/client";
import type { NextMoveCandidate } from "@/lib/engines/nextMove";
import type { SkillLevelState } from "@/lib/engines/skillLevels";
import type {
  CareerGoal,
  ChatMessage,
  Proof,
  RoadmapMilestone,
  RoleBlueprint,
  StudentProfile,
} from "@/lib/types/domain";

export interface AgentReplyContext {
  nextMoveTop: NextMoveCandidate | null;
  proofs: Proof[];
  milestones: RoadmapMilestone[];
  profile: StudentProfile | null | undefined;
  activeBlueprint: RoleBlueprint | null | undefined;
  backupGoal: CareerGoal | null | undefined;
  coveragePercentage: number;
  skillStates: Record<string, SkillLevelState>;
  validIds: Set<string>;
  getBlueprintName: (roleId: string) => string | undefined;
}

export const DETERMINISTIC_SLASH_COMMANDS = ["/why", "/replan", "/pivot", "/review-week"] as const;

export function isDeterministicSlashCommand(text: string): boolean {
  return (DETERMINISTIC_SLASH_COMMANDS as readonly string[]).includes(text.trim());
}

/**
 * Generates instant, ledger-exact deterministic replies for CareerOS slash commands
 * and offline/no-key fallbacks without hallucinating numbers or ungrounded ledger IDs.
 */
export function buildDeterministicAgentReply(text: string, ctx: AgentReplyContext): ChatMessage {
  const trimmed = text.trim();
  const nm = ctx.nextMoveTop;
  const nowTs = new Date().toISOString();
  const uid = Date.now();

  if (trimmed === "/why" || trimmed.toLowerCase().includes("should i do")) {
    if (!nm) {
      return {
        id: `m-${uid}-a`,
        role: "assistant",
        content:
          "You have not set a career goal yet. Start in **Discover** or click **Try with a sample student** so I can compute your Next Move.",
        because: [],
        ts: nowTs,
      };
    }

    return {
      id: `m-${uid}-a`,
      role: "assistant",
      content: `**Deterministic Next Move:** ${nm.title}\n\nPriority score **${nm.priority}** (weight ${nm.factors.skillWeight}, urgency ${nm.factors.urgency}x, effort ${nm.effortHours}h). ${nm.summary}`,
      because: filterValidBecauseIds(nm.becauseIds, ctx.validIds),
      actions: [
        {
          id: `act-${uid}`,
          type: "add_milestone",
          title: `Focus sprint: ${nm.title}`,
          rationale: `Locks ${nm.title} as an active milestone on your roadmap.`,
          because: filterValidBecauseIds(nm.becauseIds, ctx.validIds),
          payload: {
            title: nm.title,
            skillIds: nm.becauseIds.filter((x) => Boolean(ctx.skillStates[x]) || x.includes("-")),
            estHours: Math.min(8, nm.effortHours),
          },
        },
      ],
      ts: nowTs,
    };
  }

  if (trimmed === "/replan") {
    const doneCount = ctx.milestones.filter((m) => m.status === "done").length;
    const openMilestones = ctx.milestones.filter((m) => m.status !== "done");
    const openHours = openMilestones.reduce((acc, m) => acc + m.estHours, 0);
    const weeklyHours = ctx.profile?.constraints.hoursPerWeek ?? 8;
    const estWeeks = Math.ceil(openHours / Math.max(1, weeklyHours));

    return {
      id: `m-${uid}-a`,
      role: "assistant",
      content: `You have **${doneCount}/${ctx.milestones.length}** milestones completed and **${openHours}h** remaining across active work. At **${weeklyHours}h/week**, you need roughly **${estWeeks} week(s)**. Open **Roadmap** to toggle Reality Check and rebalance into smaller sessions.`,
      because: openMilestones.slice(0, 3).map((m) => m.id),
      actions: nm
        ? [
            {
              id: `act-${uid}-replan`,
              type: "replan",
              title: "Rebalance roadmap to current hours/week",
              rationale: `Recalculates open milestones around ${weeklyHours}h/week.`,
              because: filterValidBecauseIds(nm.becauseIds, ctx.validIds),
              payload: {},
            },
          ]
        : undefined,
      ts: nowTs,
    };
  }

  if (trimmed === "/review-week") {
    return {
      id: `m-${uid}-a`,
      role: "assistant",
      content: `You currently have **${ctx.proofs.length} proof(s)** recorded and **${ctx.coveragePercentage}% Proof Coverage** for ${ctx.activeBlueprint?.name ?? "your target role"}. Visit the full AI Career Agent page to log this week's blockers and rebalance.`,
      because: ctx.proofs.slice(0, 3).map((p) => p.id),
      ts: nowTs,
    };
  }

  if (trimmed === "/pivot") {
    const backupName = ctx.backupGoal ? ctx.getBlueprintName(ctx.backupGoal.roleId) : undefined;
    return {
      id: `m-${uid}-a`,
      role: "assistant",
      content: backupName
        ? `Your backup goal is **${backupName}**. Open **Discover → Direction Report** to see exact Pivot Cost transfer percentages without losing your existing proofs.`
        : "Open **Discover → Direction Report** to inspect Pivot Cost and see how much existing proof transfers to any other role.",
      because: ctx.proofs.slice(0, 2).map((p) => p.id),
      ts: nowTs,
    };
  }

  return {
    id: `m-${uid}-a`,
    role: "assistant",
    content: nm
      ? `AI chat is currently offline or missing \`GEMINI_API_KEY\`, so here is your deterministic guidance from the Proof Ledger: **${nm.title}** (${nm.effortHours}h est., priority ${nm.priority}).`
      : "AI chat is currently unavailable without `GEMINI_API_KEY`, and your ledger has no active goal yet. Complete Intake in **Discover** to generate a deterministic plan.",
    because: nm ? filterValidBecauseIds(nm.becauseIds, ctx.validIds) : [],
    ts: nowTs,
  };
}
