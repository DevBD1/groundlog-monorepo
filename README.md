# Groundlog

Kullanıcının temel hedefini değiştirmeden günlük planı değişen koşullara göre uyarlayan, kural denetimli planlama modülü ve test senaryoları. TÜBİTAK 2209-A araştırma önerisinin İP1 ve İP2 iş paketlerini kapsar.

Tüm senaryolar kurgusaldır. Gerçek kişi veya kişisel sağlık verisi kullanılmaz. Tanı, tedavi önerisi ve nüks tahmini kapsam dışıdır.

## Durum

JSON şemaları ve ön testin üç senaryosu (S1–S3) yazıldı. Kural denetleyici, A ve B koşulları ve senaryo koşucusu çalışıyor. C koşulu henüz yazılmadı.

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
pnpm scenarios
```

`pnpm scenarios`, senaryoları A ve B koşullarında çalıştırır ve `results/` dosyalarını yeniden yazar. Kodda veya senaryolarda commit'lenmemiş değişiklik varsa çalışmaz.

## Dayanak kararlar

Kaynak: 2209-A Araştırma Önerisi Formu.

| Karar | Formdaki yeri |
| :- | :- |
| Planlama modülü mobil arayüzden bağımsızdır | Yöntem; İş-Zaman Çizelgesi, İP2 |
| Üç koşul aynı başlangıç planını, kısıtları ve olay sırasını kullanır | Yöntem |
| Girdi ve öneriler JSON'dur, JSON Schema ile doğrulanır | Yöntem |
| Dil modeline değiştirilebilir bir servis arayüzünden erişilir | Yöntem; Risk Yönetimi Tablosu |
| Beklenen sonuçlar testlerden önce yazılıp sabitlenir | Yöntem; İş-Zaman Çizelgesi, İP1 |

Formdaki danışman incelemesi adımı henüz yapılmadı. Beklenen sonuçlar bu inceleme olmadan sabitlendi.

## Ön test

Bu tur yalnızca A ve B koşullarını ve 3 senaryoyu kapsar. Formdaki en az 10 senaryo ve C koşulu sonraki döneme kalır.

Aşağıdaki tanımlar planlayıcı kodundan ve ölçümlerden önce yazıldı:

- **Uygulanabilir korunma oranı:** Olay sonrası planda asgari süresini koruyan, sabit sorumlulukla çakışmayan ve kullanılabilir aralıkta kalan (olay, hedef etkinlik) çiftlerinin oranı. Çakışma ve aralık, geçmişte kalan ve tamamlanan etkinlikler için de denetlenir. Aksi hâlde A koşulunda iş saatine denk gelen bir yürüyüş, saati geçince uygulanabilir sayılırdı.
- **Kısıt ihlali sayımı:** Çakışma ve aralık ihlalleri yalnızca olay anında bitmemiş ve tamamlanmamış etkinliklerde sayılır. Efor günün tamamı için hesaplanır.
- **Önerinin sunulması:** Zaman, kapasite, temel hedef veya yapı kurallarından birini ihlal eden öneri kullanıcıya sunulmaz (kaynak: form).
- **S3'te ret:** S3-E2'deki öneri reddedilir ve plan değişmez. Sonrasında telafi önerisi beklenmemesi bilinçli bir tercihtir; senaryo onay kuralını sınar.

Aşağıdaki ölçüt ilk sonuçlar görüldükten sonra (26 Aralık 2026) eklendi. Senaryolar, beklenen sonuçlar ve olay bazlı sayım değişmedi:

- **Tekil kısıt ihlali sayısı:** Aynı koşul ve senaryoda, aynı kural ve aynı öğelerle sonraki olaylarda süren ihlal bir kez sayılır. İhlal ortadan kalkıp yeniden oluşursa yeni ihlal sayılır. `summary.csv` içinde `constraint_violations_distinct` sütunundadır.
