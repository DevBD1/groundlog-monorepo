import type { Operation } from "../types.ts";
import type { CEventResult } from "./run-c.ts";
import { eventRow, ratio, summaryRow, type Row } from "./report.ts";
import type { EventResult } from "./run.ts";

const opText = (o: Operation) => (o.op === "move" ? `${o.activityId}→${o.start}–${o.end}` : `${o.activityId} çıkar`);
const opsText = (ops: Operation[]) => ops.map(opText).sort().join("; ");

export const cEventRow = (r: CEventResult): Row => ({
  repetition: r.repetition,
  ...eventRow(r),
  outcome: r.decision.outcome,
  attempts: r.decision.attempts.length,
  first_attempt: r.decision.attempts[0]!.status,
  operations: r.proposal ? opsText(r.proposal.operations) : "",
});

export const attemptRows = (r: CEventResult): Row[] => r.decision.attempts.map((a, i) => ({
  repetition: r.repetition,
  scenario: r.scenario,
  event: r.event.id,
  attempt: i + 1,
  status: a.status,
  operations: a.proposal ? opsText(a.proposal.operations) : "",
  violated_rules: [...new Set(a.violations.map((v) => v.ruleId))].join(";"),
  format_errors: a.formatErrors.join("; "),
  reason: a.reason,
}));

/** C ölçütlerinin pay ve paydaları. Tanımlar README, "C koşulu ölçütleri" bölümünde. */
export function cCounts(rows: CEventResult[]) {
  const attempts = rows.flatMap((r) => r.decision.attempts);
  const produced = attempts.filter((a) => a.status !== "no_change");
  const first = rows.map((r) => r.decision.attempts[0]!).filter((a) => a.status !== "no_change");
  const valid = rows.filter((r) => r.decision.outcome === "valid");
  return {
    events: rows.length,
    first_proposals: first.length,
    first_proposals_valid: first.filter((a) => a.status === "valid").length,
    proposals: produced.length,
    proposals_not_presentable: produced.filter((a) => a.status !== "valid").length,
    rule_violation_outputs: attempts.filter((a) => a.status === "rule_violation").length,
    invalid_outputs: attempts.filter((a) => a.status === "invalid_output").length,
    valid_events: valid.length,
    attempts_in_valid_events: valid.reduce((n, r) => n + r.decision.attempts.length, 0),
    failed_events: rows.filter((r) => r.decision.outcome === "failed").length,
  };
}

const cMetrics = (rows: CEventResult[]): Row => {
  const c = cCounts(rows);
  return {
    first_try_valid_rate: ratio(c.first_proposals_valid, c.first_proposals),
    not_presentable_rate: ratio(c.proposals_not_presentable, c.proposals),
    mean_attempts_valid: ratio(c.attempts_in_valid_events, c.valid_events),
    failed_event_rate: ratio(c.failed_events, c.events),
  };
};

const metricsRow = (rows: CEventResult[]): Row => {
  const { condition: _c, events: _e, ...metrics } = summaryRow("C", rows);
  return { ...metrics, ...cMetrics(rows) };
};

const by = <T, K>(items: T[], key: (t: T) => K): [K, T[]][] => [...Map.groupBy(items, key)];

export function spread(values: number[]) {
  const s = [...values].sort((a, b) => a - b);
  const n = s.length;
  const mean = s.reduce((a, b) => a + b, 0) / n;
  return {
    mean,
    sd: n > 1 ? Math.sqrt(s.reduce((a, b) => a + (b - mean) ** 2, 0) / (n - 1)) : 0,
    min: s[0]!,
    median: n % 2 ? s[(n - 1) / 2]! : (s[n / 2 - 1]! + s[n / 2]!) / 2,
    max: s[n - 1]!,
  };
}

const STATS = ["mean", "sd", "min", "median", "max"] as const;
type Stats = Record<(typeof STATS)[number], number>;

/** Paydası sıfır olan tekrar (boş hücre) dağılıma girmez. */
const columnSpread = (rows: Row[], column: string): Stats | null => {
  const values = rows.map((r) => r[column]).filter((v) => v !== "" && v !== undefined).map(Number);
  return values.length ? spread(values) : null;
};

/** Her tekrar bir satır (tüm senaryolar), ardından tekrarlar arası dağılım. */
export function cSummaryRows(all: CEventResult[]): Row[] {
  const reps = by(all, (r) => r.repetition).map(([rep, rows]): Row => ({ repetition: rep, ...metricsRow(rows) }));
  const columns = Object.keys(reps[0]!).filter((c) => c !== "repetition");
  const stats = STATS.map((stat): Row => ({
    repetition: stat,
    ...Object.fromEntries(columns.map((c) => [c, columnSpread(reps, c)?.[stat].toFixed(4) ?? ""])),
  }));
  return [...reps, ...stats];
}

/** Form: beş tekrarın değerleri senaryo bazında ortanca ile özetlenir. */
export const scenarioMedianRows = (all: CEventResult[]): Row[] =>
  by(all, (r) => r.scenario).map(([scenario, rows]): Row => {
    const median = cSummaryRows(rows).find((r) => r["repetition"] === "median")!;
    const { repetition: _r, ...metrics } = median;
    return { scenario, repetitions: new Set(rows.map((r) => r.repetition)).size, ...metrics };
  });

const SCENARIO_COLUMNS = [
  "constraint_violations", "goal_preservation", "goal_feasible", "unnecessary_change_rate", "missed_update_rate", "extra_changes",
] as const;

/** Senaryo bazında A, B ve C; C değeri tekrarların ortancasıdır (form). */
export const scenarioAbcRows = (ab: EventResult[], c: CEventResult[]): Row[] =>
  scenarioMedianRows(c).flatMap((median) => {
    const own = ab.filter((r) => r.scenario === median["scenario"]);
    const pick = (condition: string, r: Row): Row => ({
      scenario: median["scenario"]!, condition,
      ...Object.fromEntries(SCENARIO_COLUMNS.map((k) => [k, r[k] === "" ? "" : Number(r[k])])),
    });
    return [pick("A", summaryRow("A", own)), pick("B", summaryRow("B", own)), pick("C", median)];
  });

/** Aynı olayda tekrarların son kararı ne kadar örtüşüyor. */
export const consistencyRows = (all: CEventResult[]): Row[] =>
  by(all, (r) => r.event.id).map(([event, rows]): Row => {
    const decision = (r: CEventResult) =>
      r.decision.outcome === "valid" ? opsText(r.proposal!.operations)
        : r.decision.outcome === "failed" ? "3 denemede başarısız" : "değişiklik yok";
    const groups = by(rows.map(decision), (d) => d).sort((a, b) => b[1].length - a[1].length);
    return {
      event,
      expected_update: rows[0]!.event.expected.updateNeeded,
      repetitions: rows.length,
      proposals_presented: rows.filter((r) => r.presented).length,
      distinct_decisions: groups.length,
      most_common_count: groups[0]![1].length,
      agreement: ratio(groups[0]![1].length, rows.length),
      decisions: groups.map(([d, g]) => `${g.length}x ${d}`).join(" | "),
    };
  });

const comma = (n: number, digits = 1) => n.toFixed(digits).replace(".", ",");
const pct = (n: number) => `%${comma(n * 100)}`;

/** Rapora aktarılacak A/B/C tablosu. A ve B değerleri summary.csv'dekilerle aynıdır. */
export function abcMarkdown(
  a: Row, b: Row, abResults: EventResult[], all: CEventResult[], info: { model: string; apiErrors: number },
): string {
  const reps = cSummaryRows(all).filter((r) => typeof r["repetition"] === "number");
  const cell = (column: string, f: (n: number) => string) => {
    const s = columnSpread(reps, column);
    return s ? `${f(s.mean)} (${f(s.min)}–${f(s.max)}; SS ${f(s.sd)})` : "-";
  };
  const num = (n: number) => comma(n, Number.isInteger(n) ? 0 : 2);
  const ab = (r: Row, column: string, f: (n: number) => string) => (r[column] === "" ? "-" : f(Number(r[column])));
  const line = (name: string, column: string, f: (n: number) => string) =>
    `| ${name} | ${ab(a, column, f)} | ${ab(b, column, f)} | ${cell(column, f)} |`;
  const c = cCounts(all);
  const cLine = (name: string, column: string, n: number, d: number, f: (n: number) => string) =>
    `| ${name} | ${d ? f(n / d) : "-"} (${n}/${d}) | ${cell(column, f)} |`;
  const consistency = consistencyRows(all);
  return [
    "# A/B/C ön test özeti",
    "",
    `${new Set(all.map((r) => r.scenario)).size} kurgusal senaryo, ${a["events"]} olay. A ve B birer kez, C her senaryoda baştan sona ${reps.length} kez çalıştırıldı (${all.length} olay). C modeli: \`${info.model}\`. Beklenen sonuçlar danışman ön incelemesi yapılmadan sabitlendi. Sonuçlar betimleyicidir; genellenemez.`,
    "",
    "C sütunu tekrarların ortalamasıdır; parantezde en düşük–en yüksek değer ve standart sapma (SS) vardır.",
    "",
    "| Ölçüt | A (sabit plan) | B (kural tabanlı) | C (dil modeli + kural denetimi) |",
    "| :- | :- | :- | :- |",
    line("Kısıt ihlali sayısı", "constraint_violations", num),
    line("Tekil kısıt ihlali sayısı*", "constraint_violations_distinct", num),
    line("Kısıt ihlali oranı", "constraint_violation_rate", pct),
    line("Hedef etkinlik korunma oranı", "goal_preservation", pct),
    line("Uygulanabilir korunma oranı", "goal_feasible", pct),
    line("Gereksiz değişiklik oranı", "unnecessary_change_rate", pct),
    line("Kaçırılan güncelleme oranı", "missed_update_rate", pct),
    line("Fazladan değişiklik (öneri başına)", "extra_changes", num),
    line("R-G1 ihlali", "rg1", num),
    line("R-O1 ihlali", "ro1", num),
    "",
    "\\* Sonraki olaylarda süren aynı ihlal bir kez sayılır. Bu ölçüt, ilk A/B sonuçları görüldükten sonra, C koşusundan önce eklendi.",
    "",
    "## Yalnızca C",
    "",
    "| Ölçüt | Tüm tekrarlar | Tekrar ortalaması (en düşük–en yüksek; SS) |",
    "| :- | :- | :- |",
    cLine("İlk denemede kurala uyan öneri oranı", "first_try_valid_rate", c.first_proposals_valid, c.first_proposals, pct),
    cLine("Sunulamayan öneri oranı", "not_presentable_rate", c.proposals_not_presentable, c.proposals, pct),
    cLine("Geçerli öneri için ortalama deneme", "mean_attempts_valid", c.attempts_in_valid_events, c.valid_events, num),
    cLine("3 denemede başarısız olay oranı", "failed_event_rate", c.failed_events, c.events, pct),
    "",
    `Model hataları: ${c.rule_violation_outputs} kural ihlalli öneri, ${c.invalid_outputs} geçersiz çıktı. API hataları (model denemesi sayılmaz): ${info.apiErrors} başarısız istek.`,
    "",
    "## Senaryo bazında",
    "",
    "Hücreler A / B / C sırasındadır; C, tekrarların ortancasıdır.",
    "",
    "| Senaryo | Kısıt ihlali | Hedef korunması | Uygulanabilir korunma | Gereksiz değişiklik | Fazladan değişiklik |",
    "| :- | :- | :- | :- | :- | :- |",
    ...by(scenarioAbcRows(abResults, all), (r) => r["scenario"]).map(([scenario, rows]) => {
      const cells = (k: string, f: (n: number) => string) =>
        rows.map((r) => (r[k] === "" ? "-" : f(Number(r[k])))).join(" / ");
      return `| ${scenario} | ${cells("constraint_violations", num)} | ${cells("goal_preservation", pct)} | ${cells("goal_feasible", pct)} | ${cells("unnecessary_change_rate", pct)} | ${cells("extra_changes", num)} |`;
    }),
    "",
    "## Tekrarlar arası tutarlılık",
    "",
    "| Olay | Güncelleme gerekir mi | En sık karar / tekrar | Farklı karar | Kararlar |",
    "| :- | :- | :- | :- | :- |",
    ...consistency.map((r) =>
      `| ${r["event"]} | ${r["expected_update"] ? "Evet" : "Hayır"} | ${r["most_common_count"]}/${r["repetitions"]} | ${r["distinct_decisions"]} | ${String(r["decisions"]).replaceAll(" | ", "; ")} |`),
    "",
    "Ölçüt tanımları README'dedir. Kaynak: `summary.csv`, `c/summary.csv`, `c/events.csv`, `c/consistency.csv`.",
    "",
  ].join("\n");
}
