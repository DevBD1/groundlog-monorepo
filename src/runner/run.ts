import type { Planner } from "../conditions/planner.ts";
import { checkPlan, checkProposal, fixedConflicts, meetsMinimum, outsideWindow } from "../rules/index.ts";
import type { Change, DayState, Plan, Proposal, RuleId, Scenario, ScenarioEvent, Violation } from "../types.ts";

export type Condition = "A" | "B";

export interface EventResult {
  scenario: string;
  condition: Condition;
  event: ScenarioEvent;
  proposal: Proposal | null;
  proposalViolations: Violation[];
  presented: boolean;
  applied: boolean;
  plan: Plan;
  /** Olay sonrası plandaki ihlaller; R-O1 ve öneriden gelen R-S2 dahil. */
  violations: Violation[];
  goalOk: number;
  goalTotal: number;
  goalFeasibleOk: number;
}

export function initialPlan(s: Scenario): Plan {
  return {
    version: 0,
    coreGoal: { ...s.coreGoal },
    items: s.activities.map((a) => ({ ...a, status: "planned" as const })),
  };
}

export function initialState(s: Scenario): DayState {
  return {
    now: s.window.start,
    window: { ...s.window },
    effortLimit: s.effortLimit,
    fixed: structuredClone(s.fixed),
    coreGoal: { ...s.coreGoal },
  };
}

function find<T extends { id: string }>(items: T[], id: string): T {
  const item = items.find((i) => i.id === id);
  if (!item) throw new Error(`Bilinmeyen id: ${id}`);
  return item;
}

/** Olayın bildirdiği gerçekleri uygular. Öneri değildir, plan sürümünü artırmaz. */
export function applyChanges(plan: Plan, state: DayState, changes: Change[]): { plan: Plan; state: DayState } {
  const p = structuredClone(plan);
  const s = structuredClone(state);
  for (const c of changes) {
    switch (c.kind) {
      case "extendFixed": find(s.fixed, c.id).end = c.newEnd; break;
      case "addFixed": s.fixed.push(structuredClone(c.item)); break;
      case "removeFixed": find(s.fixed, c.id); s.fixed = s.fixed.filter((f) => f.id !== c.id); break;
      case "setEffortLimit": s.effortLimit = c.value; break;
      case "markDone": find(p.items, c.activityId).status = "done"; break;
    }
  }
  return { plan: p, state: s };
}

/** R-O1: onay yoksa plan (sürüm ve içerik) aynı kalmalıdır. */
export function checkApproval(before: Plan, after: Plan, approved: boolean, eventId: string): Violation[] {
  if (approved || JSON.stringify(before) === JSON.stringify(after)) return [];
  return [{ ruleId: "R-O1", eventId, itemIds: [], message: "Plan onay olmadan değişti" }];
}

export function runScenario(s: Scenario, condition: Condition, planner: Planner): EventResult[] {
  let plan = initialPlan(s);
  let state = initialState(s);
  const results: EventResult[] = [];

  for (const event of s.events) {
    ({ plan, state } = applyChanges(plan, { ...state, now: event.at }, event.changes));
    const before = structuredClone(plan);

    const proposal = planner(plan, state, event.id);
    const check = proposal ? checkProposal(plan, proposal, state) : null;
    const presented = check?.presentable ?? false;
    const applied = presented && event.userResponse === "accept";
    if (check && applied) plan = check.next;

    const goals = plan.items.filter((i) => i.goalRelated);
    const kept = goals.filter(meetsMinimum);
    // Uygulanabilirlik geçmiş ve tamamlanmış etkinliklerde de denetlenir (README, "Ön test").
    const feasible = kept.filter(
      (i) => fixedConflicts(i, state.fixed).length === 0 && !outsideWindow(i, state.window),
    );
    results.push({
      scenario: s.id,
      condition,
      event,
      proposal,
      proposalViolations: check?.violations ?? [],
      presented,
      applied,
      plan: structuredClone(plan),
      violations: [
        ...checkPlan(plan, state, event.id),
        ...(check?.violations.filter((v) => v.ruleId === "R-S2") ?? []),
        ...checkApproval(before, plan, applied, event.id),
      ],
      goalOk: kept.length,
      goalTotal: goals.length,
      goalFeasibleOk: feasible.length,
    });
  }
  return results;
}

export const countRule = (r: EventResult, rule: RuleId): number =>
  r.violations.filter((v) => v.ruleId === rule).length;
