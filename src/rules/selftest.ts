import type { DayState, Plan, PlanItem, Proposal, RuleId } from "../types.ts";
import { checkPlan, checkProposal } from "./index.ts";

// Elle yazılmış 8 fixture: 7'si tam olarak bir kuralı ihlal eder, biri temizdir.
interface Fixture { name: string; expected: RuleId | null; plan: Plan; proposal?: Proposal }

const coreGoal = { id: "G-01", text: "Her gün kendime ayırdığım sağlıklı rutinleri sürdürmek" };

const state: DayState = {
  now: "12:00",
  window: { start: "07:00", end: "22:00" },
  effortLimit: 8,
  fixed: [{ id: "F1", title: "İş", start: "13:00", end: "17:00", effort: 4 }],
  coreGoal,
};

const walk: PlanItem = {
  id: "A1", title: "Yürüyüş", start: "18:00", end: "18:30", effort: 2,
  goalRelated: true, minDuration: 20, priority: 1, status: "planned",
};
const chores: PlanItem = {
  id: "A2", title: "Ev işi", start: "20:00", end: "20:30", effort: 1,
  goalRelated: false, priority: 2, status: "planned",
};
const plan = (a1: Partial<PlanItem> = {}, a2: Partial<PlanItem> = {}, goal = coreGoal): Plan => ({
  version: 0,
  coreGoal: goal,
  items: [{ ...walk, ...a1 }, { ...chores, ...a2 }],
});

export const fixtures: Fixture[] = [
  { name: "sabitle-cakisma", expected: "R-T1", plan: plan({ start: "16:45", end: "17:15" }) },
  { name: "aralik-disi", expected: "R-T2", plan: plan({}, { start: "21:45", end: "22:15" }) },
  { name: "efor-asimi", expected: "R-C1", plan: plan({}, { effort: 3 }) },
  { name: "temel-hedef-degisti", expected: "R-G1", plan: plan({}, {}, { id: "G-01", text: "Başka bir hedef" }) },
  { name: "hedef-suresi-kisa", expected: "R-G2", plan: plan({ end: "18:15" }) },
  { name: "ust-uste-etkinlik", expected: "R-S1", plan: plan({}, { start: "18:15", end: "18:45" }) },
  {
    name: "gecmise-dokunma", expected: "R-S2",
    plan: plan({ start: "08:00", end: "08:30", status: "done" }),
    proposal: {
      condition: "B", eventId: "selftest", basePlanVersion: 0,
      operations: [{ op: "move", activityId: "A1", start: "18:00", end: "18:30" }],
    },
  },
  { name: "temiz", expected: null, plan: plan() },
];

export interface SelfTestRow { fixture: string; expected: RuleId | null; found: RuleId[]; passed: boolean }

export function runSelfTest(): SelfTestRow[] {
  return fixtures.map((f) => {
    const violations = f.proposal
      ? checkProposal(f.plan, f.proposal, state).violations
      : checkPlan(f.plan, state, "selftest");
    const found = [...new Set(violations.map((v) => v.ruleId))];
    const passed = f.expected === null ? found.length === 0 : found.length === 1 && found[0] === f.expected;
    return { fixture: f.name, expected: f.expected, found, passed };
  });
}
