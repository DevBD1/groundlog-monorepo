import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { planA } from "../conditions/a/index.ts";
import { planB } from "../conditions/b/index.ts";
import { runSelfTest } from "../rules/selftest.ts";
import { assertValid, loadScenarios } from "./load.ts";
import { eventRow, selfTestRow, summaryMarkdown, summaryRow, toCsv } from "./report.ts";
import { runScenario } from "./run.ts";

const root = new URL("../../", import.meta.url);
const git = (...args: string[]) => execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
/** S1–S3 ön testinin dosyaları results/ kökünde değişmeden kalır. */
const out = new URL("results/10-senaryo/", root);
const write = (name: string, text: string) => writeFileSync(new URL(name, out), text);

// Sonuçlar bir commit'e bağlanabilsin diye kod ve senaryolar temiz olmalı.
if (git("status", "--porcelain", "--", "src", "scenarios", "schemas", "package.json")) {
  throw new Error("src/, scenarios/ veya schemas/ altında commit'lenmemiş değişiklik var");
}

const scenarios = loadScenarios();
const results = scenarios.flatMap((s) => [...runScenario(s, "A", planA), ...runScenario(s, "B", planB)]);
for (const r of results) {
  if (r.proposal) assertValid("proposal", r.proposal);
  assertValid("plan", r.plan);
  for (const v of [...r.violations, ...r.proposalViolations]) assertValid("violation", v);
}

mkdirSync(out, { recursive: true });
const selfTest = runSelfTest();
const [a, b] = [summaryRow("A", results), summaryRow("B", results)];
write("events.csv", toCsv(results.map(eventRow)));
write("summary.csv", toCsv([a, b]));
write("summary.md", summaryMarkdown(a, b, scenarios.length));
write("checker-selftest.csv", toCsv(selfTest.map(selfTestRow)));
write("run.json", JSON.stringify({
  codeCommit: git("rev-parse", "HEAD"),
  expectedResultsCommit: git("log", "-1", "--format=%H", "--", "scenarios/*.json"),
  node: process.version,
  ranAt: new Date().toISOString(),
  scenarios: scenarios.map((s) => s.id),
  conditions: ["A", "B"],
  advisorReview: false,
}, null, 2) + "\n");

console.log(summaryMarkdown(a, b, scenarios.length));
if (selfTest.some((r) => !r.passed)) process.exitCode = 1;
