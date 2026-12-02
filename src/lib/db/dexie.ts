import Dexie, { type Table } from "dexie";
import type {
  AppEvent,
  ApplicationRecord,
  AppSettings,
  CareerGoal,
  ChatThread,
  CheckpointCacheItem,
  InterviewSession,
  OpportunityRecord,
  ProjectRecord,
  Proof,
  RoadmapLeg,
  RoadmapMilestone,
  SkillClaim,
  StudentProfile,
  WeeklyReview,
} from "@/lib/types/domain";

export const CURRENT_DB_SCHEMA_VERSION = 2;

export class CareerOSDatabase extends Dexie {
  profile!: Table<StudentProfile, string>;
  goals!: Table<CareerGoal, string>;
  claims!: Table<SkillClaim, string>;
  proofs!: Table<Proof, string>;
  roadmapLegs!: Table<RoadmapLeg, string>;
  milestones!: Table<RoadmapMilestone, string>;
  projects!: Table<ProjectRecord, string>;
  opportunities!: Table<OpportunityRecord, string>;
  applications!: Table<ApplicationRecord, string>;
  interviewSessions!: Table<InterviewSession, string>;
  chatThreads!: Table<ChatThread, string>;
  weeklyReviews!: Table<WeeklyReview, string>;
  events!: Table<AppEvent, number>;
  checkpointCache!: Table<CheckpointCacheItem, string>;
  settings!: Table<AppSettings, string>;

  constructor(name = "careeros_db") {
    super(name);

    this.version(1).stores({
      profile: "id",
      goals: "id, roleId, isPrimary, status, createdAt",
      claims: "skillId, source, createdAt",
      proofs: "id, type, *skillIds, sourceModule, createdAt, isSample",
      roadmapLegs: "id, roleId, order, status",
      milestones: "id, legId, status, dueDate, *skillIds, proofId",
      projects: "id, status, createdAt",
      opportunities: "id, source, status, deadline",
      applications: "id, stage, updatedAt",
      interviewSessions: "id, roleId, status, createdAt",
      chatThreads: "id, createdAt",
      weeklyReviews: "id, weekOf, createdAt",
      events: "++id, ts, module, kind",
      checkpointCache: "key, skillId, createdAt",
      settings: "id",
    });

    // Version 2: adds explicit schemaVersion bump & ensures settings default exists
    this.version(2)
      .stores({
        profile: "id",
        goals: "id, roleId, isPrimary, status, createdAt",
        claims: "skillId, source, createdAt",
        proofs: "id, type, *skillIds, sourceModule, createdAt, isSample",
        roadmapLegs: "id, roleId, order, status",
        milestones: "id, legId, status, dueDate, *skillIds, proofId",
        projects: "id, status, createdAt",
        opportunities: "id, source, status, deadline",
        applications: "id, stage, updatedAt",
        interviewSessions: "id, roleId, status, createdAt",
        chatThreads: "id, createdAt",
        weeklyReviews: "id, weekOf, createdAt",
        events: "++id, ts, module, kind",
        checkpointCache: "key, skillId, createdAt",
        settings: "id",
      })
      .upgrade(async (tx) => {
        const settingsTable = tx.table("settings");
        const primary = await settingsTable.get("primary");
        if (primary) {
          await settingsTable.update("primary", { schemaVersion: 2 });
        }
      });
  }
}

export const db = new CareerOSDatabase();
