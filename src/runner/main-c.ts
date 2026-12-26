import { execFileSync } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { planA } from "../conditions/a/index.ts";
import { planB } from "../conditions/b/index.ts";
import { createClient, REPETITIONS } from "../conditions/c/config.ts";
import { MAX_ATTEMPTS } from "../conditions/c/index.ts";
import { assertValid, loadScenarios } from "./load.ts";
import { abcMarkdown, attemptRows, cCounts, cEventRow, consistencyRows, cSummaryRows, scenarioAbcRows, scenarioMedianRows } from "./report-c.ts";
import { summaryRow, toCsv } from "./report.ts";
import { MAX_API_TRIES, runScenarioC, type CEventResult, type RawCall } from "./run-c.ts";
import { runScenario } from "./run.ts";

const root = new URL("../../", import.meta.url);
const git = (...args: string[]) => execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
const out = (name: string) => new URL(`results/10-senaryo/${name}`, root);

// İstem, model ve ölçütler ilk çağrıdan önce bir commit'e bağlı olmalı.
if (git("status", "--porcelain", "--", "src", "scenarios", "schemas", "package.json", "README.md")) {
  throw new Error("Commit'lenmemiş değişiklik var; C koşusu yalnızca sabitlenmiş kodla başlar");
}
// Önceki koşu, yarım kalmış olsa da, sessizce ezilmez.
if (existsSync(out("c/raw.jsonl"))) throw new Error("results/10-senaryo/c/raw.jsonl zaten var; önceki koşunun üzerine yazılmaz");

const scenarios = loadScenarios();
const ab = scenarios.flatMap((s) => [...runScenario(s, "A", planA), ...runScenario(s, "B", planB)]);
const [a, b] = [summaryRow("A", ab), summaryRow("B", ab)];
if (toCsv([a, b]) !== readFileSync(out("summary.csv"), "utf8")) {
  throw new Error("A/B değerleri results/10-senaryo/summary.csv ile aynı değil");
}

const client = createClient();
const codeCommit = git("rev-parse", "HEAD");
const startedAt = new Date().toISOString();
mkdirSync(out("c/"), { recursive: true });

const calls: RawCall[] = [];
const onCall = (call: RawCall) => {
  calls.push(call);
  appendFileSync(out("c/raw.jsonl"), JSON.stringify(call) + "\n");
};

const results: CEventResult[] = [];
for (let repetition = 1; repetition <= REPETITIONS; repetition += 1) {
  for (const s of scenarios) {
    results.push(...await runScenarioC(s, repetition, client, { onCall }));
    console.log(`Tekrar ${repetition}/${REPETITIONS}, ${s.id} bitti`);
  }
}
for (const r of results) {
  if (r.proposal) assertValid("proposal", r.proposal);
  assertValid("plan", r.plan);
  for (const v of [...r.violations, ...r.proposalViolations]) assertValid("violation", v);
}

const apiErrors = calls.filter((c) => c.apiError).length;
writeFileSync(out("c/events.csv"), toCsv(results.map(cEventRow)));
writeFileSync(out("c/attempts.csv"), toCsv(results.flatMap(attemptRows)));
writeFileSync(out("c/summary.csv"), toCsv(cSummaryRows(results)));
writeFileSync(out("c/scenario-medians.csv"), toCsv(scenarioMedianRows(results)));
writeFileSync(out("c/consistency.csv"), toCsv(consistencyRows(results)));
writeFileSync(out("scenario-abc.csv"), toCsv(scenarioAbcRows(ab, results)));
const markdown = abcMarkdown(a, b, ab, results, { model: client.model, apiErrors });
writeFileSync(out("summary-abc.md"), markdown);
writeFileSync(out("c/run.json"), JSON.stringify({
  codeCommit,
  expectedResultsCommit: git("log", "-1", "--format=%H", "--", "scenarios/*.json"),
  node: process.version,
  startedAt,
  finishedAt: new Date().toISOString(),
  provider: client.provider,
  model: client.model,
  modelVersionsReported: [...new Set(calls.flatMap((c) => c.modelVersion ?? []))],
  params: client.params,
  repetitions: REPETITIONS,
  maxAttempts: MAX_ATTEMPTS,
  maxApiTries: MAX_API_TRIES,
  requests: calls.length,
  apiErrors,
  counts: cCounts(results),
  scenarios: scenarios.map((s) => s.id),
  advisorReview: false,
}, null, 2) + "\n");
console.log(markdown);
