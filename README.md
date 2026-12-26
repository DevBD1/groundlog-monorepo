# Groundlog

Kullanıcının temel hedefini değiştirmeden günlük planı değişen koşullara göre uyarlayan, kural denetimli planlama modülü ve test senaryoları. TÜBİTAK 2209-A araştırma önerisinin İP1 ve İP2 iş paketlerini kapsar.

Tüm senaryolar kurgusaldır. Gerçek kişi veya kişisel sağlık verisi kullanılmaz. Tanı, tedavi önerisi ve nüks tahmini kapsam dışıdır.

## Durum

Yalnızca çalışma alanı kuruldu. Kural seti, şemalar, senaryolar ve planlama koşulları henüz yazılmadı.

## Klasörler

| Klasör | İçerik |
| :- | :- |
| `schemas/` | JSON Schema (2020-12) tanımları |
| `scenarios/` | Test senaryoları ve beklenen sonuçlar |
| `src/rules/` | Kural denetleyici |
| `src/conditions/a/` | A koşulu: sabit plan |
| `src/conditions/b/` | B koşulu: kural tabanlı yeniden planlama |
| `src/conditions/c/` | C koşulu: dil modeli ve kural denetimi |
| `src/runner/` | Senaryo koşucusu |
| `results/` | Çalıştırma sonuçları |

## Kurulum

Node 24 veya üstü ve pnpm gerekir.

```bash
pnpm install
pnpm typecheck
pnpm test
```

## Dayanak kararlar

Kaynak: 2209-A Araştırma Önerisi Formu.

| Karar | Formdaki yeri |
| :- | :- |
| Planlama modülü mobil arayüzden bağımsızdır | Yöntem; İş-Zaman Çizelgesi, İP2 |
| Üç koşul aynı başlangıç planını, kısıtları ve olay sırasını kullanır | Yöntem |
| Girdi ve öneriler JSON'dur, JSON Schema ile doğrulanır | Yöntem |
| Dil modeline değiştirilebilir bir servis arayüzünden erişilir | Yöntem; Risk Yönetimi Tablosu |
| Beklenen sonuçlar testlerden önce yazılıp sabitlenir | Yöntem; İş-Zaman Çizelgesi, İP1 |

Formdaki danışman incelemesi adımı henüz yapılmadı.
