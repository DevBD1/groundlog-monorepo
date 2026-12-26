import { readdirSync, readFileSync } from "node:fs";
import { Ajv2020 } from "ajv/dist/2020.js";
import type { Scenario } from "../types.ts";

const root = new URL("../../", import.meta.url);
const readJson = (path: string) => JSON.parse(readFileSync(new URL(path, root), "utf8"));
const listJson = (dir: string) => readdirSync(new URL(dir, root)).filter((f) => f.endsWith(".json"))
  .sort((a, b) => a.localeCompare(b, "en", { numeric: true }));

const ajv = new Ajv2020({ allErrors: true, strict: true });
for (const file of listJson("schemas/")) ajv.addSchema(readJson(`schemas/${file}`));

export function assertValid(schema: "scenario" | "plan" | "proposal" | "violation", data: unknown): void {
  const validate = ajv.getSchema(`https://groundlog.local/schemas/${schema}.schema.json`);
  if (!validate) throw new Error(`Şema bulunamadı: ${schema}`);
  if (!validate(data)) throw new Error(`${schema} şemaya uymuyor: ${ajv.errorsText(validate.errors)}`);
}

export function loadScenarios(): Scenario[] {
  return listJson("scenarios/").map((file) => {
    const scenario = readJson(`scenarios/${file}`);
    assertValid("scenario", scenario);
    return scenario as Scenario;
  });
}
