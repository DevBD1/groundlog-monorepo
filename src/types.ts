export type HHMM = string; // "18:40"
export type RuleId = "R-T1" | "R-T2" | "R-C1" | "R-G1" | "R-O1" | "R-G2" | "R-S1" | "R-S2";

// Girdi: scenarios/S*.json
export interface Scenario {
  id: string;                 // "S1"
  title: string;
  eventTypes: string[];
  persona: { id: string; note: "kurgusal" };
  coreGoal: { id: string; text: string };   // temel hedef, değişmez
  window: { start: HHMM; end: HHMM };       // kullanılabilir zaman
  effortLimit: number;                       // günlük efor sınırı
  fixed: FixedItem[];                        // sabit sorumluluklar
  activities: Activity[];                    // P₀'daki esnek etkinlikler
  events: ScenarioEvent[];                   // zaman sırasıyla
}

export interface FixedItem { id: string; title: string; start: HHMM; end: HHMM; effort: number }

export interface Activity {
  id: string; title: string; start: HHMM; end: HHMM;
  effort: number;          // 0–4 tam sayı (öneri)
  goalRelated: boolean;    // hedefle ilişkili mi
  minDuration?: number;    // dakika; goalRelated ise zorunlu
  priority: number;        // 1 = en önemli; B'nin düşürme sırası (öneri)
}

export interface ScenarioEvent {
  id: string; at: HHMM;
  type: "gecikme" | "iptal" | "beklenmedik_sorumluluk" | "yetersiz_uyku" | "konum_degisikligi" | "olagan";
  active?: { text: string };              // Gönder'le gelen kayıt (Aktif Veri)
  passive?: {                             // Pasif Veri, belirsiz ipucu
    sleepMinutes?: number; heartRateBpm?: number;
    location?: { placeTypeHints: string[]; accuracyM: number };
  };
  changes: Change[];                      // olayın girdilere etkisi (öneri)
  userResponse: "accept" | "reject";      // öneri gelirse verilecek yanıt
  expected: {
    updateNeeded: boolean;
    mustNotViolate: RuleId[];
    minDurations: Record<string, number>; // etkinlik id → dakika
  };
}

export type Change =
  | { kind: "extendFixed"; id: string; newEnd: HHMM }
  | { kind: "addFixed"; item: FixedItem }
  | { kind: "removeFixed"; id: string }
  | { kind: "setEffortLimit"; value: number }
  | { kind: "markDone"; activityId: string };

// Durum ve plan
export interface DayState {
  now: HHMM; window: { start: HHMM; end: HHMM };
  effortLimit: number; fixed: FixedItem[];
  coreGoal: { id: string; text: string };   // senaryodaki asıl hedef
}

export interface Plan {
  version: number;                          // P₀ = 0
  coreGoal: { id: string; text: string };
  items: PlanItem[];
}
export interface PlanItem extends Activity { status: "planned" | "done" | "dropped" }

// Planlayıcı çıktısı (değişiklik yoksa null)
export interface Proposal {
  condition: "A" | "B" | "C";
  eventId: string;
  basePlanVersion: number;
  operations: Operation[];
}
export type Operation =
  | { op: "move"; activityId: string; start: HHMM; end: HHMM }  // taşıma; kısa aralık kısaltmadır
  | { op: "drop"; activityId: string };

// Kural ihlali kaydı
export interface Violation {
  ruleId: RuleId;
  eventId: string;
  itemIds: string[];   // ilgili etkinlik ve sorumluluklar
  message: string;     // örn. "A1 18:15–18:45, F1 ile 25 dk çakışıyor"
}
