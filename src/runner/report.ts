import type { SelfTestRow } from "../rules/selftest.ts";
import type { RuleId } from "../types.ts";
import { countRule, type Condition, type EventResult } from "./run.ts";

type Cell = string | number | boolean;
export type Row = Record<string, Cell>;

const CONSTRAINTS: RuleId[] = ["R-T1", "R-T2", "R-C1"];
export const constraintCount = (r: EventResult) => CONSTRAINTS.reduce((n, rule) => n + countRule(r, rule), 0);

/** Aynı senaryoda aynı kural ve öğelerle bir önceki olaydan süren ihlal yeniden sayılmaz. */
export function distinctConstraintCount(rows: EventResult[]): number {
  const active = new Map<string, Set<string>>();
  let count = 0;
  for (const r of rows) {
    const run = `${r.condition}/${r.scenario}`;
    const keys = new Set(r.violations.filter((v) => CONSTRAINTS.includes(v.ruleId))
      .map((v) => `${v.ruleId}:${[...v.itemIds].sort().join(",")}`));
    for (const k of keys) if (!active.get(run)?.has(k)) count += 1;
    active.set(run, keys);
  }
  return count;
}

const sum = (rows: EventResult[], f: (r: EventResult) => number) => rows.reduce((n, r) => n + f(r), 0);
export const ratio = (n: number, d: number) => (d === 0 ? "" : (n / d).toFixed(6));

export function toCsv(rows: Row[]): string {
  const cell = (v: Cell) => (/[",\n]/.test(String(v)) ? `"${String(v).replaceAll('"', '""')}"` : String(v));
  const header = Object.keys(rows[0] ?? {});
  return [header, ...rows.map((r) => header.map((h) => r[h] ?? ""))]
    .map((line) => line.map(cell).join(",")).join("\n") + "\n";
}

export const eventRow = (r: EventResult): Row => ({
  scenario: r.scenario,
  condition: r.condition,
  event: r.event.id,
  type: r.event.type,
  expected_update: r.event.expected.updateNeeded,
  proposal_made: r.proposal !== null,
  presented: r.presented,
  response: r.presented ? r.event.userResponse : "",
  applied: r.applied,
  rejected: r.presented && !r.applied,
  plan_version: r.plan.version,
  v_RT1: countRule(r, "R-T1"),
  v_RT2: countRule(r, "R-T2"),
  v_RC1: countRule(r, "R-C1"),
  v_RG1: countRule(r, "R-G1"),
  v_RO1: countRule(r, "R-O1"),
  v_RS1: countRule(r, "R-S1"),
  v_RS2: countRule(r, "R-S2"),
  goal_ok: r.goalOk,
  goal_total: r.goalTotal,
  goal_feasible_ok: r.goalFeasibleOk,
  changed: r.presented ? r.proposal!.operations.length : "",
  min_changes: r.minChanges ?? "",
});

export function summaryRow(condition: Condition, all: EventResult[]): Row {
  const rows = all.filter((r) => r.condition === condition);
  const needed = rows.filter((r) => r.event.expected.updateNeeded);
  const notNeeded = rows.filter((r) => !r.event.expected.updateNeeded);
  const goals = sum(rows, (r) => r.goalTotal);
  const proposed = needed.filter((r) => r.presented);
  const comparable = proposed.filter((r) => r.minChanges !== null);
  return {
    condition,
    events: rows.length,
    constraint_violations: sum(rows, constraintCount),
    constraint_violations_distinct: distinctConstraintCount(rows),
    constraint_violation_rate: ratio(rows.filter((r) => constraintCount(r) > 0).length, rows.length),
    goal_preservation: ratio(sum(rows, (r) => r.goalOk), goals),
    goal_feasible: ratio(sum(rows, (r) => r.goalFeasibleOk), goals),
    unnecessary_change_rate: ratio(notNeeded.filter((r) => r.proposal).length, notNeeded.length),
    missed_update_rate: ratio(needed.filter((r) => !r.presented).length, needed.length),
    extra_changes: ratio(sum(comparable, (r) => r.proposal!.operations.length - r.minChanges!), comparable.length),
    extra_changes_undefined: proposed.length - comparable.length,
    rg1: sum(rows, (r) => countRule(r, "R-G1")),
    ro1: sum(rows, (r) => countRule(r, "R-O1")),
  };
}

export const selfTestRow = (r: SelfTestRow): Row => ({
  fixture: r.fixture,
  expected_rule: r.expected ?? "",
  found_rules: r.found.join(";"),
  passed: r.passed,
});

/** Rapora aktarılacak tablo; değerler summary.csv satırlarından gelir. */
export function summaryMarkdown(a: Row, b: Row, scenarios: number): string {
  const pct = (v: Cell | undefined) =>
    v === "" || v === undefined ? "-" : `%${(Number(v) * 100).toFixed(1).replace(".", ",")}`;
  const line = (name: string, f: (r: Row) => string) => `| ${name} | ${f(a)} | ${f(b)} |`;
  return [
    "# Ön test özeti",
    "",
    `${scenarios} kurgusal senaryo, ${a["events"]} olay. Beklenen sonuçlar danışman ön incelemesi yapılmadan sabitlendi. Sonuçlar betimleyicidir; genellenemez.`,
    "",
    "| Ölçüt | A (sabit plan) | B (kural tabanlı) |",
    "| :- | :- | :- |",
    line("Kısıt ihlali sayısı / oranı", (r) => `${r["constraint_violations"]} / ${pct(r["constraint_violation_rate"])}`),
    line("Tekil kısıt ihlali sayısı*", (r) => `${r["constraint_violations_distinct"]}`),
    line("Hedef etkinlik korunma oranı", (r) => pct(r["goal_preservation"])),
    line("Uygulanabilir korunma oranı", (r) => pct(r["goal_feasible"])),
    line("Gereksiz değişiklik oranı", (r) => pct(r["unnecessary_change_rate"])),
    line("Kaçırılan güncelleme oranı", (r) => pct(r["missed_update_rate"])),
    line("Fazladan değişiklik (öneri başına)", (r) => (r["extra_changes"] === "" ? "-" : Number(r["extra_changes"]).toFixed(2).replace(".", ","))),
    line("R-G1 / R-O1 ihlali", (r) => `${r["rg1"]} / ${r["ro1"]}`),
    "",
    "\\* Sonraki olaylarda süren aynı ihlal bir kez sayılır. Bu ölçüt, ilk sonuçlar görüldükten sonra eklendi.",
    "",
    "Ölçüt tanımları README'dedir. Kaynak: `summary.csv`, `events.csv`.",
    "",
  ].join("\n");
}
