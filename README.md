# Groundlog

Kullanıcının temel hedefini değiştirmeden günlük planı değişen koşullara göre uyarlayan, kural denetimli planlama modülü ve test senaryoları. TÜBİTAK 2209-A araştırma önerisinin İP1 ve İP2 iş paketlerini kapsar.

Tüm senaryolar kurgusaldır. Gerçek kişi veya kişisel sağlık verisi kullanılmaz. Tanı, tedavi önerisi ve nüks tahmini kapsam dışıdır.

## Durum

JSON şemaları ve ön testin üç senaryosu (S1–S3) yazıldı. Kural denetleyici, A ve B koşulları ve senaryo koşucusu çalışıyor. C koşulu `gpt-6.1-sol` ile 26 Aralık 2026'da çalıştırıldı; sonuçlar `results/summary-abc.md` dosyasındadır.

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

`pnpm scenarios:c`, C koşulunu gerçek modelle çalıştırır ve sonuçları `results/c/` ile `results/summary-abc.md` altına yazar. API anahtarı `.env` dosyasından okunur (bkz. `.env.example`). Önceki koşunun üzerine yazmaz.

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

Bu tur A, B ve C koşullarını ve 3 senaryoyu kapsar. Formdaki en az 10 senaryo sonraki döneme kalır.

Aşağıdaki tanımlar planlayıcı kodundan ve ölçümlerden önce yazıldı:

- **Uygulanabilir korunma oranı:** Olay sonrası planda asgari süresini koruyan, sabit sorumlulukla çakışmayan ve kullanılabilir aralıkta kalan (olay, hedef etkinlik) çiftlerinin oranı. Çakışma ve aralık, geçmişte kalan ve tamamlanan etkinlikler için de denetlenir. Aksi hâlde A koşulunda iş saatine denk gelen bir yürüyüş, saati geçince uygulanabilir sayılırdı.
- **Kısıt ihlali sayımı:** Çakışma ve aralık ihlalleri yalnızca olay anında bitmemiş ve tamamlanmamış etkinliklerde sayılır. Efor günün tamamı için hesaplanır.
- **Önerinin sunulması:** Zaman, kapasite, temel hedef veya yapı kurallarından birini ihlal eden öneri kullanıcıya sunulmaz (kaynak: form).
- **S3'te ret:** S3-E2'deki öneri reddedilir ve plan değişmez. Sonrasında telafi önerisi beklenmemesi bilinçli bir tercihtir; senaryo onay kuralını sınar.

Aşağıdaki ölçüt ilk sonuçlar görüldükten sonra (26 Aralık 2026) eklendi. Senaryolar, beklenen sonuçlar ve olay bazlı sayım değişmedi:

- **Tekil kısıt ihlali sayısı:** Aynı koşul ve senaryoda, aynı kural ve aynı öğelerle sonraki olaylarda süren ihlal bir kez sayılır. İhlal ortadan kalkıp yeniden oluşursa yeni ihlal sayılır. `summary.csv` içinde `constraint_violations_distinct` sütunundadır.

## C koşulu ölçütleri

Bu bölüm, istem ve üretim parametreleri ilk gerçek model çağrısından önce commit'lenir.

**Akış.** Model; olayı, günün önceki kayıtlarını, `DayState`'i ve mevcut planı görür. `expected`, `userResponse`, sonraki olaylar ve olay türü (`type`) gösterilmez; `olagan` türü beklenen sonucu ele verirdi. Çıktı B ile aynı `Proposal` biçimine çevrilir ve aynı denetleyiciden geçer. Sunulamayan öneri, ihlal listesiyle en fazla 2 kez yeniden üretilir. 3 denemede de geçerli öneri çıkmazsa plan korunur ve olay başarısız olarak kaydedilir.

**Model ayarları** (`src/conditions/c/config.ts`, istem `src/conditions/c/prompt.ts`):

| Ayar | Değer |
| :- | :- |
| Sağlayıcı ve uç nokta | OpenAI, Responses API |
| Model | `gpt-6.1-sol`. OpenAI bu model için tarihli sürüm yayımlamıyor; yanıtta bildirilen model adı da kaydedilir. |
| `reasoning.effort` | `medium` |
| `max_output_tokens` | 16000 |
| `store` | `false` |
| `temperature`, `top_p` | Gönderilmez; model desteklemiyor. Çıktı değişkenliği sıcaklıkla denetlenemez, tekrarlarla ölçülür. API yanıtları sabit olarak `temperature: 1`, `top_p: 0.98` bildiriyor. |
| Çıktı | Yapılandırılmış çıktı (`json_schema`, `strict`) |

Değerler 26 Aralık 2026'da OpenAI dokümanından doğrulandı: [model sayfası](https://developers.openai.com/api/docs/models/gpt-6.1-sol), [desteklenmeyen parametreler](https://developers.openai.com/api/docs/guides/latest-model/gpt-6-astra), [yapılandırılmış çıktı](https://developers.openai.com/api/docs/guides/structured-outputs).

İlk sabitlenen model `gpt-6.2-sol` idi (`2691614`). İlk istek 403 `model_not_found` ile reddedildi, çünkü kullanılan API projesinin bu modele erişimi yoktu. Hiçbir model çıktısı alınmadan, projenin eriştiği modellerden en yakın sürüm olan `gpt-6.1-sol` seçildi; istem ve diğer ayarlar değişmedi. Yarım kalan koşunun kaydı `results/c-aborted/` altındadır.

**Tekrar.** Her senaryo baştan sona 5 kez çalışır (45 olay). Bir tekrar 3 senaryonun 9 olayıdır. A/B ölçütleri her tekrar için hesaplanır; ortalama, standart sapma, en düşük, ortanca ve en yüksek değer verilir. Formdaki senaryo ortancaları `c/scenario-medians.csv` dosyasındadır.

**Yalnızca C için:**

- **İlk denemede kurala uyan öneri oranı:** İlk çıktısı sunulabilir öneri olan olay ÷ ilk çıktısı "değişiklik yok" olmayan olay.
- **Sunulamayan öneri oranı:** Kural ihlalli veya geçersiz çıktı ÷ "değişiklik yok" dışındaki tüm çıktılar (yeniden denemeler dahil).
- **Geçerli öneri için ortalama deneme:** Sunulabilir öneriyle biten olaylardaki deneme sayısının ortalaması.
- **3 denemede başarısız olay oranı:** 3 denemede de geçerli öneri çıkmayan olay ÷ tüm olaylar.
- **Tutarlılık:** Aynı olayda tekrarların son kararlarından en sık görülenin payı.

**Sayım kuralları:**

- Başarısız olay, güncelleme gerekiyorsa kaçırılan güncelleme sayılır; gerekmiyorsa ve okunabilir bir öneri içeriyorsa gereksiz değişiklik sayılır.
- R-G2 (asgari süre) öneriyi engellemez; hedef korunma oranında ölçülür. Bu, B ile aynıdır.
- Geçersiz çıktı: JSON veya şema hatası, bilinmeyen ya da çıkarılmış etkinlik, aynı etkinliğe birden fazla işlem, bitişi başlangıcından sonra olmayan aralık.
- API hatası (bağlantı, kota, sunucu) model denemesi sayılmaz ve ayrı raporlanır. Aynı istek en fazla 6 kez gönderilir; hata sürerse koşu durur ve özet yazılmaz.
- `Proposal` biçimi temel hedefi içermediği için R-G1 ihlali C'de yapısal olarak oluşamaz.
- Biçim yalnızca taşıma, kısaltma ve çıkarmayı destekler. Formdaki düşük eforlu alternatif ve açık dinlenme önerisi bu turda temsil edilmez.
