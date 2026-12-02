import { BLUEPRINTS, RESOURCES, CURATED_OPPORTUNITIES, SKILL_MAP } from "../src/lib/data/catalog";

let errors = 0;

function assert(cond: boolean, msg: string) {
  if (!cond) {
    console.error("VALIDATION ERROR:", msg);
    errors += 1;
  }
}

const resourceIds = new Set(RESOURCES.map((r) => r.id));

// Check resources skillIds
for (const r of RESOURCES) {
  for (const sid of r.skillIds) {
    assert(SKILL_MAP.has(sid), `Resource ${r.id} references unknown skillId "${sid}"`);
  }
}

// Check opportunities skillIds
for (const o of CURATED_OPPORTUNITIES) {
  for (const sid of o.skillIds) {
    assert(SKILL_MAP.has(sid), `Opportunity ${o.id} references unknown skillId "${sid}"`);
  }
}

// Check blueprints: skill IDs, resource IDs, and prerequisite DAG acyclicity
for (const bp of BLUEPRINTS) {
  const bpSkills = new Set(bp.skills.map((s) => s.skillId));
  for (const sk of bp.skills) {
    assert(SKILL_MAP.has(sk.skillId), `Blueprint ${bp.id} references unknown skillId "${sk.skillId}"`);
    for (const pre of sk.prerequisites) {
      assert(bpSkills.has(pre), `Blueprint ${bp.id} skill ${sk.skillId} has unknown prerequisite "${pre}"`);
    }
    for (const rid of sk.resources) {
      assert(resourceIds.has(rid), `Blueprint ${bp.id} skill ${sk.skillId} references unknown resource "${rid}"`);
    }
  }

  // Cycle detection via DFS
  const state = new Map<string, "visiting" | "done">();
  const hasCycle = (id: string): boolean => {
    const st = state.get(id);
    if (st === "visiting") return true;
    if (st === "done") return false;
    state.set(id, "visiting");
    const node = bp.skills.find((s) => s.skillId === id);
    for (const pre of node?.prerequisites ?? []) {
      if (hasCycle(pre)) return true;
    }
    state.set(id, "done");
    return false;
  };
  for (const sk of bp.skills) {
    assert(!hasCycle(sk.skillId), `Blueprint ${bp.id} has a prerequisite cycle involving "${sk.skillId}"`);
  }
}

if (errors > 0) {
  console.error(`Data validation failed with ${errors} error(s).`);
  process.exit(1);
}

console.log(
  `Data validation passed: ${SKILL_MAP.size} skills, ${BLUEPRINTS.length} blueprints, ${RESOURCES.length} resources, ${CURATED_OPPORTUNITIES.length} opportunities.`
);
