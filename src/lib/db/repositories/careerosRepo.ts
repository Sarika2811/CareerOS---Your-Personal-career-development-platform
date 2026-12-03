import { db, CURRENT_DB_SCHEMA_VERSION, CareerOSDatabase } from "@/lib/db/dexie";
import { buildSampleStudentSeed } from "@/lib/db/sampleStudent";
import { ExportBundleSchema } from "@/lib/types/schemas";
import type {
  AppEvent,
  ApplicationRecord,
  AppSettings,
  CareerGoal,
  ChatThread,
  CheckpointCacheItem,
  InterviewSession,
  ModuleName,
  OpportunityRecord,
  ProjectRecord,
  Proof,
  RoadmapLeg,
  RoadmapMilestone,
  SkillClaim,
  StudentProfile,
  WeeklyReview,
} from "@/lib/types/domain";

const MAX_EVENTS = 2000;

async function requestPersistentStorageIfSupported() {
  if (typeof navigator !== "undefined" && navigator.storage?.persist) {
    try {
      await navigator.storage.persist();
    } catch {
      // Ignore silent browser denials
    }
  }
}

export async function logEvent(
  module: ModuleName,
  kind: string,
  payload: Record<string, unknown> = {},
  database: CareerOSDatabase = db
) {
  await database.events.add({
    ts: new Date().toISOString(),
    module,
    kind,
    payload,
  });

  // Cap event log to latest 2,000 entries
  const total = await database.events.count();
  if (total > MAX_EVENTS) {
    const excess = total - MAX_EVENTS;
    const oldest = await database.events.orderBy("id").limit(excess).primaryKeys();
    await database.events.bulkDelete(oldest as number[]);
  }
}

export async function addProof(
  proof: Proof,
  database: CareerOSDatabase = db
): Promise<Proof> {
  const existingCount = await database.proofs.count();
  await database.proofs.put(proof);
  await logEvent(
    proof.sourceModule,
    "proof_created",
    { proofId: proof.id, type: proof.type, skillIds: proof.skillIds },
    database
  );
  if (existingCount === 0) {
    await requestPersistentStorageIfSupported();
  }
  return proof;
}

export async function saveProofDisputeNote(
  proofId: string,
  disputeNote: string,
  database: CareerOSDatabase = db
) {
  const existing = await database.proofs.get(proofId);
  if (!existing) return false;
  const aiReview = existing.aiReview
    ? { ...existing.aiReview, disputeNote: disputeNote.trim() }
    : {
        summary: existing.description,
        score: existing.score,
        disputeNote: disputeNote.trim(),
        checkedAt: existing.createdAt,
      };
  await database.proofs.update(proofId, { aiReview });
  await logEvent(
    existing.sourceModule,
    "proof_dispute_noted",
    { proofId, length: disputeNote.trim().length },
    database
  );
  return true;
}

export async function updateMilestonesWording(
  updates: Array<{ id: string; title: string; acceptanceCriteria: string }>,
  database: CareerOSDatabase = db
) {
  await database.transaction("rw", database.milestones, database.events, async () => {
    for (const u of updates) {
      await database.milestones.update(u.id, {
        title: u.title,
        acceptanceCriteria: u.acceptanceCriteria,
      });
    }
    await logEvent("roadmap", "milestones_enriched", { count: updates.length }, database);
  });
}

export async function saveProfileAndClaims(
  profile: StudentProfile,
  claimedSkillIds: string[],
  database: CareerOSDatabase = db
) {
  await database.transaction("rw", database.profile, database.claims, database.events, async () => {
    await database.profile.put(profile);
    await database.claims.clear();
    const now = new Date().toISOString();
    if (claimedSkillIds.length > 0) {
      await database.claims.bulkPut(
        claimedSkillIds.map((skillId) => ({
          skillId,
          source: "intake",
          createdAt: now,
          isSample: profile.isSample,
        }))
      );
    }
    await logEvent("discover", "profile_saved", { claimedCount: claimedSkillIds.length }, database);
  });
}

export async function setCareerGoals(
  primaryRoleId: string,
  backupRoleId: string | undefined,
  targetDate: string,
  customBlueprint?: CareerGoal["customBlueprint"],
  database: CareerOSDatabase = db
) {
  const now = new Date().toISOString();
  await database.transaction("rw", database.goals, database.events, async () => {
    const prev = await database.goals.toArray();
    for (const g of prev) {
      if (g.status !== "archived") {
        await database.goals.update(g.id, { status: "archived", isPrimary: false });
      }
    }
    await database.goals.put({
      id: `goal-${Date.now()}-primary`,
      roleId: primaryRoleId,
      isPrimary: true,
      targetDate,
      status: "active",
      customBlueprint,
      createdAt: now,
    });
    if (backupRoleId && backupRoleId !== primaryRoleId) {
      await database.goals.put({
        id: `goal-${Date.now()}-backup`,
        roleId: backupRoleId,
        isPrimary: false,
        targetDate,
        status: "backup",
        createdAt: now,
      });
    }
    await logEvent("discover", "goals_selected", { primaryRoleId, backupRoleId }, database);
  });
}

export async function replaceRoadmap(
  legs: RoadmapLeg[],
  milestones: RoadmapMilestone[],
  database: CareerOSDatabase = db
) {
  await database.transaction("rw", database.roadmapLegs, database.milestones, database.events, async () => {
    await database.roadmapLegs.clear();
    await database.milestones.clear();
    if (legs.length > 0) await database.roadmapLegs.bulkPut(legs);
    if (milestones.length > 0) await database.milestones.bulkPut(milestones);
    await logEvent("roadmap", "roadmap_updated", { legs: legs.length, milestones: milestones.length }, database);
  });
}

export async function completeMilestoneWithProof(
  milestoneId: string,
  proof: Proof,
  database: CareerOSDatabase = db
) {
  await database.transaction("rw", database.milestones, database.proofs, database.events, async () => {
    await database.proofs.put(proof);
    await database.milestones.update(milestoneId, { status: "done", proofId: proof.id });
    await logEvent("roadmap", "milestone_completed", { milestoneId, proofId: proof.id }, database);
  });
}

export async function addSingleMilestone(
  milestone: RoadmapMilestone,
  database: CareerOSDatabase = db
) {
  await database.milestones.put(milestone);
  await logEvent("roadmap", "milestone_added", { milestoneId: milestone.id, title: milestone.title }, database);
}

export async function saveProject(project: ProjectRecord, database: CareerOSDatabase = db) {
  await database.projects.put(project);
  await logEvent("build", "project_saved", { projectId: project.id, status: project.status }, database);
}

export async function saveOpportunity(opp: OpportunityRecord, database: CareerOSDatabase = db) {
  await database.opportunities.put(opp);
  await logEvent("opportunities", "opportunity_updated", { oppId: opp.id, status: opp.status }, database);
}

export async function saveApplication(app: ApplicationRecord, database: CareerOSDatabase = db) {
  await database.applications.put(app);
  await logEvent("jobs", "application_updated", { appId: app.id, stage: app.stage }, database);
}

export async function saveInterviewSession(
  session: InterviewSession,
  database: CareerOSDatabase = db
) {
  await database.interviewSessions.put(session);
  await logEvent("jobs", "interview_updated", { sessionId: session.id, status: session.status }, database);
}

export async function saveChatThread(thread: ChatThread, database: CareerOSDatabase = db) {
  await database.chatThreads.put(thread);
}

export async function saveWeeklyReview(review: WeeklyReview, database: CareerOSDatabase = db) {
  await database.weeklyReviews.put(review);
  await logEvent("agent", "weekly_review_saved", { reviewId: review.id, hours: review.hoursLogged }, database);
}

export async function getOrUpdateSettings(
  patch?: Partial<AppSettings>,
  database: CareerOSDatabase = db
): Promise<AppSettings> {
  const existing = (await database.settings.get("primary")) ?? {
    id: "primary" as const,
    aiConsentAccepted: false,
    sampleModeActive: false,
    schemaVersion: CURRENT_DB_SCHEMA_VERSION,
  };
  if (!patch) {
    await database.settings.put(existing);
    return existing;
  }
  const updated: AppSettings = { ...existing, ...patch, id: "primary" };
  await database.settings.put(updated);
  return updated;
}

export async function getCachedCheckpoint(
  skillId: string,
  level: number,
  database: CareerOSDatabase = db
): Promise<CheckpointCacheItem | undefined> {
  return database.checkpointCache.get(`${skillId}:${level}`);
}

export async function setCachedCheckpoint(
  item: CheckpointCacheItem,
  database: CareerOSDatabase = db
) {
  await database.checkpointCache.put(item);
}

export async function deleteAllData(database: CareerOSDatabase = db) {
  await database.transaction(
    "rw",
    [
      database.profile,
      database.goals,
      database.claims,
      database.proofs,
      database.roadmapLegs,
      database.milestones,
      database.projects,
      database.opportunities,
      database.applications,
      database.interviewSessions,
      database.chatThreads,
      database.weeklyReviews,
      database.events,
      database.checkpointCache,
      database.settings,
    ],
    async () => {
      await Promise.all([
        database.profile.clear(),
        database.goals.clear(),
        database.claims.clear(),
        database.proofs.clear(),
        database.roadmapLegs.clear(),
        database.milestones.clear(),
        database.projects.clear(),
        database.opportunities.clear(),
        database.applications.clear(),
        database.interviewSessions.clear(),
        database.chatThreads.clear(),
        database.weeklyReviews.clear(),
        database.events.clear(),
        database.checkpointCache.clear(),
        database.settings.clear(),
      ]);
    }
  );
}

export async function loadSampleStudent(database: CareerOSDatabase = db) {
  const seed = buildSampleStudentSeed();
  await deleteAllData(database);
  await database.transaction(
    "rw",
    [
      database.profile,
      database.goals,
      database.claims,
      database.proofs,
      database.roadmapLegs,
      database.milestones,
      database.projects,
      database.opportunities,
      database.applications,
      database.weeklyReviews,
      database.events,
      database.settings,
    ],
    async () => {
      await database.profile.put(seed.profile);
      await database.goals.bulkPut(seed.goals);
      await database.claims.bulkPut(seed.claims);
      await database.proofs.bulkPut(seed.proofs);
      await database.roadmapLegs.bulkPut(seed.roadmapLegs);
      await database.milestones.bulkPut(seed.milestones);
      await database.projects.bulkPut(seed.projects);
      await database.opportunities.bulkPut(seed.opportunities);
      await database.applications.bulkPut(seed.applications);
      await database.weeklyReviews.bulkPut(seed.weeklyReviews);
      await database.events.bulkAdd(seed.events);
      await database.settings.put(seed.settings);
    }
  );
}

export async function exportAllData(database: CareerOSDatabase = db, includeSample = true) {
  const filterSample = <T extends { isSample?: boolean }>(arr: T[]) =>
    includeSample ? arr : arr.filter((item) => !item.isSample);

  const [
    profile,
    goals,
    claims,
    proofs,
    roadmapLegs,
    milestones,
    projects,
    opportunities,
    applications,
    interviewSessions,
    chatThreads,
    weeklyReviews,
    events,
    settings,
  ] = await Promise.all([
    database.profile.toArray(),
    database.goals.toArray(),
    database.claims.toArray(),
    database.proofs.toArray(),
    database.roadmapLegs.toArray(),
    database.milestones.toArray(),
    database.projects.toArray(),
    database.opportunities.toArray(),
    database.applications.toArray(),
    database.interviewSessions.toArray(),
    database.chatThreads.toArray(),
    database.weeklyReviews.toArray(),
    database.events.toArray(),
    database.settings.toArray(),
  ]);

  return {
    schemaVersion: CURRENT_DB_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    app: "CareerOS" as const,
    data: {
      profile: filterSample(profile),
      goals: filterSample(goals),
      claims: filterSample(claims),
      proofs: filterSample(proofs),
      roadmapLegs: filterSample(roadmapLegs),
      milestones: filterSample(milestones),
      projects: filterSample(projects),
      opportunities: filterSample(opportunities),
      applications: filterSample(applications),
      interviewSessions: filterSample(interviewSessions),
      chatThreads: filterSample(chatThreads),
      weeklyReviews,
      events,
      settings,
    },
  };
}

export async function importAllData(
  rawJson: unknown,
  database: CareerOSDatabase = db
): Promise<{ ok: true } | { ok: false; error: string }> {
  const parsed = ExportBundleSchema.safeParse(rawJson);
  if (!parsed.success) {
    return {
      ok: false,
      error: `Invalid CareerOS export file: ${parsed.error.issues[0]?.message ?? "Schema mismatch"}`,
    };
  }

  const d = parsed.data.data;
  try {
    await database.transaction(
      "rw",
      [
        database.profile,
        database.goals,
        database.claims,
        database.proofs,
        database.roadmapLegs,
        database.milestones,
        database.projects,
        database.opportunities,
        database.applications,
        database.interviewSessions,
        database.chatThreads,
        database.weeklyReviews,
        database.events,
        database.settings,
      ],
      async () => {
        await Promise.all([
          database.profile.clear(),
          database.goals.clear(),
          database.claims.clear(),
          database.proofs.clear(),
          database.roadmapLegs.clear(),
          database.milestones.clear(),
          database.projects.clear(),
          database.opportunities.clear(),
          database.applications.clear(),
          database.interviewSessions.clear(),
          database.chatThreads.clear(),
          database.weeklyReviews.clear(),
          database.events.clear(),
          database.settings.clear(),
        ]);

        if (d.profile.length) await database.profile.bulkPut(d.profile as unknown as StudentProfile[]);
        if (d.goals.length) await database.goals.bulkPut(d.goals as unknown as CareerGoal[]);
        if (d.claims.length) await database.claims.bulkPut(d.claims as unknown as SkillClaim[]);
        if (d.proofs.length) await database.proofs.bulkPut(d.proofs as unknown as Proof[]);
        if (d.roadmapLegs.length) await database.roadmapLegs.bulkPut(d.roadmapLegs as unknown as RoadmapLeg[]);
        if (d.milestones.length) await database.milestones.bulkPut(d.milestones as unknown as RoadmapMilestone[]);
        if (d.projects.length) await database.projects.bulkPut(d.projects as unknown as ProjectRecord[]);
        if (d.opportunities.length) await database.opportunities.bulkPut(d.opportunities as unknown as OpportunityRecord[]);
        if (d.applications.length) await database.applications.bulkPut(d.applications as unknown as ApplicationRecord[]);
        if (d.interviewSessions.length) await database.interviewSessions.bulkPut(d.interviewSessions as unknown as InterviewSession[]);
        if (d.chatThreads.length) await database.chatThreads.bulkPut(d.chatThreads as unknown as ChatThread[]);
        if (d.weeklyReviews.length) await database.weeklyReviews.bulkPut(d.weeklyReviews as unknown as WeeklyReview[]);
        if (d.events.length) await database.events.bulkPut(d.events as unknown as AppEvent[]);
        if (d.settings.length) await database.settings.bulkPut(d.settings as unknown as AppSettings[]);
      }
    );
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to import CareerOS database",
    };
  }
}
