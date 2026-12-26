import type { ModelClient } from "./model.ts";

/** Her senaryo baştan sona bu kadar kez çalışır (2209-A formu). */
export const REPETITIONS = 5;

/** Sağlayıcı, model sürümü ve üretim parametreleri ilk gerçek çağrıdan önce burada sabitlenir. */
export function createClient(): ModelClient {
  throw new Error("C koşulu için sağlayıcı henüz seçilmedi");
}
