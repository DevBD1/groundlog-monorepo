import { expect, it } from "vitest";
import { checkPlan, checkProposal } from "../src/rules/index.ts";
import { loadScenarios } from "../src/runner/load.ts";
import { minimumChanges } from "../src/runner/min-change.ts";
import { beginEvent, initialPlan, initialState } from "../src/runner/run.ts";
import type { Operation } from "../src/types.ts";

const move = (activityId: string, start: string, end: string): Operation => ({ op: "move", activityId, start, end });
const drop = (activityId: string): Operation => ({ op: "drop", activityId });

// Elle yazılmış örnek çözümler. Senaryoların çözülebilir ve beklenen sonuçların tutarlı olduğunu gösterir;
// tek doğru yanıt değildir ve hiçbir koşula verilmez.
const REFERENCE: Record<string, Operation[]> = {
  "S1-E1": [move("A1", "18:40", "19:10")],
  "S2-E1": [drop("A2")],
  "S3-E2": [move("A1", "20:00", "20:30")],
  "S4-E1": [move("A1", "18:50", "19:20"), drop("A2")],
  "S5-E1": [move("A1", "18:20", "18:45"), move("A2", "18:45", "19:00")],
  "S6-E1": [drop("A4")],
  "S8-E1": [move("A1", "21:50", "22:25")],
  "S8-E2": [drop("A3")],
  "S9-E1": [move("A1", "14:30", "15:10")],
  "S9-E2": [move("A1", "17:45", "18:25"), move("A2", "19:30", "20:15")],
  "S10-E3": [move("A1", "18:10", "18:40")],
};

it.each(loadScenarios().map((s) => [s.id, s] as const))("%s: beklenen sonuç örnek çözümle tutarlı", (_id, s) => {
  let plan = initialPlan(s);
  let state = initialState(s);
  expect(checkPlan(plan, state, "")).toEqual([]);
  for (const event of s.events) {
    ({ plan, state } = beginEvent(plan, state, event));
    const operations = REFERENCE[event.id];
    expect(operations !== undefined, event.id).toBe(event.expected.updateNeeded);
    expect(minimumChanges(plan, state), event.id).toBe(operations?.length ?? 0);
    if (!operations) {
      expect(checkPlan(plan, state, event.id), event.id).toEqual([]);
      continue;
    }
    const check = checkProposal(plan, { condition: "C", eventId: event.id, basePlanVersion: plan.version, operations }, state);
    expect(check.violations, event.id).toEqual([]);
    if (event.userResponse === "accept") plan = check.next;
  }
});
