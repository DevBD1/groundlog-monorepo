import { describe, expect, it } from "vitest";
import { MODEL, PARAMS } from "../src/conditions/c/config.ts";
import { openaiClient } from "../src/conditions/c/openai.ts";
import { OUTPUT_SCHEMA } from "../src/conditions/c/prompt.ts";

const request = { system: "sistem", messages: [{ role: "user" as const, text: "girdi" }], schema: OUTPUT_SCHEMA };

function setup(status: number, body: unknown) {
  const sent: { url: string; init: RequestInit }[] = [];
  const fetch = (async (url: string, init: RequestInit) => {
    sent.push({ url, init });
    return new Response(JSON.stringify(body), { status });
  }) as unknown as typeof globalThis.fetch;
  return { client: openaiClient({ apiKey: "test-anahtari", model: MODEL, params: PARAMS, fetch }), sent };
}
const ok = (content: object[], status = "completed") => ({
  model: "gpt-6.2-sol", status, output: [{ type: "reasoning" }, { type: "message", content }],
});

describe("OpenAI bağdaştırıcısı", () => {
  it("sabitlenen model ve parametrelerle yapılandırılmış çıktı ister", async () => {
    const { client, sent } = setup(200, ok([{ type: "output_text", text: "{}" }]));
    expect(await client.generate(request)).toMatchObject({ text: "{}", modelVersion: "gpt-6.2-sol" });
    const body = JSON.parse(String(sent[0]!.init.body));
    expect(body).toMatchObject({
      model: MODEL, ...PARAMS, instructions: "sistem", input: [{ role: "user", content: "girdi" }],
      text: { format: { type: "json_schema", strict: true, schema: OUTPUT_SCHEMA } },
    });
    expect(body).not.toHaveProperty("temperature");
  });
  it("reddi boş çıktı olarak döndürür", async () => {
    const { client } = setup(200, ok([{ type: "refusal", refusal: "hayır" }]));
    expect((await client.generate(request)).text).toBe("");
  });
  it.each([
    [500, "server_error", true],
    [429, "rate_limit_exceeded", true],
    [429, "credit_balance_exhausted", false],
    [401, "invalid_api_key", false],
    [400, "unsupported_value", false],
  ])("%i %s: yeniden denenebilir = %s; hata metni taşınmaz", async (status, code, retryable) => {
    const { client } = setup(status, { error: { code, message: "test-anahtari org-123" } });
    const error = await client.generate(request).catch((e) => e);
    expect(error).toMatchObject({ status, code, retryable });
    expect(String(error) + JSON.stringify(error)).not.toMatch(/test-anahtari|org-123/);
  });
});
