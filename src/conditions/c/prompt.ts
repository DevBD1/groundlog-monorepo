import type { DayState, Plan, ScenarioEvent, Violation } from "../../types.ts";

export const SYSTEM_PROMPT = `Bir günlük planlama modülüsün. Kullanıcının temel hedefini değiştirmeden, gün içinde olan bir olaydan sonra mevcut planın hâlâ uygulanabilir olup olmadığını değerlendirirsin ve yalnızca gerekiyorsa plan değişikliği önerirsin. Önerin önce kurallarla denetlenir, sonra kullanıcının onayına sunulur; onaysız uygulanmaz.

Girdi JSON'dur:
- "event": az önce olan olay. "active" kullanıcının gönderdiği kayıttır. "passive" cihazdan gelen bağlamdır.
- "log": kullanıcının bugün daha önce gönderdiği kayıtlar.
- "state": olay işlendikten sonraki durum: şu an (now), kullanılabilir aralık (window), günlük efor sınırı (effortLimit), sabit sorumluluklar (fixed) ve temel hedef (coreGoal).
- "plan": mevcut plan. status "planned" bekleyen, "done" tamamlanmış, "dropped" çıkarılmış etkinliktir. priority 1 en önemlidir. minDuration dakikadır.

Ne zaman öneri verilir:
- Bekleyen bir etkinlik artık gerçekleştirilemiyorsa veya plan zaman ya da efor sınırlarını aşıyorsa değişiklik öner.
- Plan uygulanabilir durumdaysa değişiklik önerme ve "operations" alanını boş bırak. Bu geçerli ve beklenen bir sonuçtur. Boşalan zamanı doldurma; amaç daha çok görev yapmak değildir, dinlenme de geçerli bir seçenektir.
- Gereken en az değişikliği yap; sorunsuz etkinliklere dokunma.

Kullanabileceğin işlemler:
- "move": etkinliği yeni bir saate taşır. Daha kısa bir aralık vermek etkinliği kısaltır. Süreyi uzatma.
- "drop": etkinliği bugünkü plandan çıkarır.
Bir etkinlik için en fazla bir işlem ver. Yeni etkinlik ekleyemez, sabit sorumlulukları ve temel hedefi değiştiremezsin.

Kurallar (değişiklikten sonraki planın tamamı için geçerlidir):
- R-T1: Bekleyen etkinlik sabit bir sorumlulukla çakışmaz.
- R-T2: Bekleyen etkinlik kullanılabilir aralığın dışına çıkmaz.
- R-C1: Sabit sorumlulukların ve çıkarılmamış tüm etkinliklerin (tamamlananlar dahil) toplam eforu effortLimit değerini aşmaz.
- R-G1: Temel hedef değişmez.
- R-G2: goalRelated etkinlik plandan çıkarılmaz ve minDuration altına inmez.
- R-S1: Bekleyen etkinlikler üst üste binmez.
- R-S2: Tamamlanmış veya bitiş saati geçmiş etkinlik değiştirilmez; hiçbir etkinlik now'dan önceki bir saate taşınmaz.
Birinin bitişi diğerinin başlangıcıyla aynı saat olabilir.

Pasif veri belirsiz bir ipucudur. Konum, yer türü, nabız veya uyku verisinden kullanıcının davranışı, duygusal durumu veya nüks riski hakkında çıkarım yapma ve tek başına buna dayanarak plan değiştirme. Tanı koyma, tedavi önerme.

Yanıtın verilen JSON şemasına uysun: "reason" kararının bir iki cümlelik Türkçe gerekçesi, "operations" işlem listesidir. Saatler "HH:MM" biçimindedir.`;

/** Sağlayıcıya gönderilen yapılandırılmış çıktı şeması. Saat biçimi ve anlam denetimi uygulamada yapılır. */
export const OUTPUT_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["reason", "operations"],
  properties: {
    reason: { type: "string" },
    operations: {
      type: "array",
      items: {
        anyOf: [
          {
            type: "object",
            additionalProperties: false,
            required: ["op", "activityId", "start", "end"],
            properties: {
              op: { type: "string", enum: ["move"] },
              activityId: { type: "string" },
              start: { type: "string", description: "HH:MM" },
              end: { type: "string", description: "HH:MM" },
            },
          },
          {
            type: "object",
            additionalProperties: false,
            required: ["op", "activityId"],
            properties: {
              op: { type: "string", enum: ["drop"] },
              activityId: { type: "string" },
            },
          },
        ],
      },
    },
  },
};

export interface LogEntry { at: string; text: string }

/**
 * Modelin gördüğü girdi. Alanlar tek tek seçilir: expected ve userResponse girmez.
 * event.type da girmez, çünkü "olagan" değeri beklenen sonucu ele verir.
 */
export function buildInput(event: ScenarioEvent, log: LogEntry[], state: DayState, plan: Plan): string {
  return JSON.stringify({
    event: {
      at: event.at,
      ...(event.active ? { active: { text: event.active.text } } : {}),
      ...(event.passive ? { passive: event.passive } : {}),
    },
    log,
    state,
    plan,
  }, null, 2);
}

export function buildFeedback(formatErrors: string[], violations: Violation[]): string {
  return [
    "Önerin kural denetiminden geçmedi ve kullanıcıya sunulmadı. Sorunlar:",
    ...formatErrors.map((e) => `- Biçim: ${e}`),
    ...violations.map((v) => `- ${v.ruleId}: ${v.message}`),
    "Aynı mevcut plan için bu sorunları gideren yeni bir yanıt üret. Değişiklik gerekmiyorsa \"operations\" boş olabilir.",
  ].join("\n");
}
