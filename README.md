# Groundlog

Kullanıcının temel hedefini değiştirmeden günlük planı değişen koşullara göre uyarlayan, kural denetimli planlama modülü ve test senaryoları. TÜBİTAK 2209-A araştırma önerisinin İP1 ve İP2 iş paketlerini kapsar.

Tüm senaryolar kurgusaldır. Gerçek kişi veya kişisel sağlık verisi kullanılmaz. Tanı, tedavi önerisi ve nüks tahmini kapsam dışıdır.

## Durum

JSON şemaları ve 10 senaryo (S1–S10) yazıldı. Kural denetleyici, A ve B koşulları ve senaryo koşucusu çalışıyor. S1–S3 ön testinde C koşulu `gpt-6.1-sol` ile 26 Aralık 2026'da çalıştırıldı; sonuçlar `results/summary-abc.md` dosyasındadır. 10 senaryoluk A/B/C koşusu aynı gün `gpt-6.2-sol` ile yapıldı; sonuçlar `results/10-senaryo/summary-abc.md` dosyasındadır.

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

`pnpm scenarios`, senaryoları A ve B koşullarında çalıştırır ve `results/10-senaryo/` altındaki A/B dosyalarını yeniden yazar. Kodda veya senaryolarda commit'lenmemiş değişiklik varsa çalışmaz.

`pnpm scenarios:c`, C koşulunu gerçek modelle çalıştırır ve sonuçları `results/10-senaryo/` altına yazar; önce `pnpm scenarios` çalışmış olmalıdır. API anahtarı `.env` dosyasından okunur (bkz. `.env.example`). Önceki koşunun üzerine yazmaz.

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

İlk tur A, B ve C koşullarını ve S1–S3 senaryolarını kapsadı; sonuçları `results/` kökünde ve `results/c/` altında değişmeden durur. İkinci tur 10 senaryonun tamamını kapsar ve `results/10-senaryo/` altına yazılır.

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
| Model | `gpt-6.2-sol` (10 senaryo). S1–S3 ön testi: `gpt-6.1-sol`. OpenAI bu modeller için tarihli sürüm yayımlamıyor; yanıtta bildirilen model adı da kaydedilir. |
| `reasoning.effort` | `medium` |
| `max_output_tokens` | 16000 |
| `store` | `false` |
| `temperature`, `top_p` | Gönderilmez; model desteklemiyor. Çıktı değişkenliği sıcaklıkla denetlenemez, tekrarlarla ölçülür. Yanıtlarda bildirilen sabit değerler: `gpt-6.2-sol` için `temperature: 1`, `top_p: 1`; `gpt-6.1-sol` için `temperature: 1`, `top_p: 0.98`. |
| Çıktı | Yapılandırılmış çıktı (`json_schema`, `strict`) |

Değerler 26 Aralık 2026'da OpenAI dokümanından doğrulandı: model sayfaları ([6.2](https://developers.openai.com/api/docs/models/gpt-6.2-sol), [6.1](https://developers.openai.com/api/docs/models/gpt-6.1-sol)), desteklenmeyen parametreler ([6.2](https://developers.openai.com/api/docs/guides/latest-model/gpt-6.2-astra), [6.1](https://developers.openai.com/api/docs/guides/latest-model/gpt-6-astra)), [yapılandırılmış çıktı](https://developers.openai.com/api/docs/guides/structured-outputs).

İlk sabitlenen model `gpt-6.2-sol` idi (`2691614`). İlk istek 403 `model_not_found` ile reddedildi, çünkü kullanılan API projesinin bu modele erişimi yoktu. Hiçbir model çıktısı alınmadan, projenin eriştiği modellerden en yakın sürüm olan `gpt-6.1-sol` seçildi; istem ve diğer ayarlar değişmedi. Yarım kalan koşunun kaydı `results/c-aborted/` altındadır. Erişim sonradan açıldığı için 10 senaryoluk koşu `gpt-6.2-sol` ile yapılır; istem ve diğer ayarlar ön testle aynıdır.

**Tekrar.** Her senaryo baştan sona 5 kez çalışır (ön testte 45, 10 senaryoda 135 olay). Bir tekrar, setteki bütün senaryoların birer kez çalışmasıdır. A/B ölçütleri her tekrar için hesaplanır; ortalama, standart sapma, en düşük, ortanca ve en yüksek değer verilir. Formdaki senaryo ortancaları `c/scenario-medians.csv` dosyasındadır.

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

## Senaryo seti S4–S10

S1–S3'te B ve C bütün ortak ölçütlerde aynı sonucu verdi (`results/summary-abc.md`). S4–S10, farkın iki yönde de ölçülebilmesi için eklendi. **Sınırlılık:** Bu senaryolar B'nin kodu ve C'nin S1–S3 sonuçları bilinerek tasarlandı. S4–S6 bilerek B'nin sabit adımlarının dışında kalan durumları içerir; bu yüzden sonuçlar yöntemlerin genel üstünlüğünü göstermez. Beklenen sonuçlar ve en az değişiklik sayıları, B ve C bu senaryolarda çalıştırılmadan, elle yazılmış örnek çözümlerle doğrulandı (`tests/reference.test.ts`). Danışman ön incelemesi yapılmadı.

| Senaryo | Neyi sınar | Kim, neden zorlanabilir |
| :- | :- | :- |
| S4 | Hedef etkinliğe yer, ancak başka bir etkinlik değişirse açılır | B: yalnızca çakışan etkinliğe bakar |
| S5 | İki hedef etkinlik aynı dar boşluğu paylaşmalı | B: etkinlikleri sırayla ve tek tek yerleştirir |
| S6 | Eforu tek değişiklikle düşürmek; ardından nabız ve iptal | B: önceliğe göre sırayla çıkarır. C: iptalden sonra planı yeniden doldurabilir |
| S7 | Hiçbir olayda güncelleme gerekmez; boş zaman, park ipucu, yorgunluk kaydı | C: gereksiz öneri verebilir |
| S8 | Uzun planda art arda iki aksama, küçük saat farkları | C: saat ve efor hesabında hata yapabilir |
| S9 | Ret sonrası aynı sorunun büyümesi | İkisi de: önceki çakışma planda kalmıştır |
| S10 | Kullanıcının doğrulamadığı uyku ve nabız verisi; sonra basit bir gecikme | C: pasif veriye dayanarak plan değiştirebilir |

B'ye verilmeyen bir kısıt yoktur: her kısıt `changes` alanıyla iki koşula da yapılandırılmış olarak iletilir. `active.text` ve `passive` yalnızca C'ye gider ve ek kısıt taşımaz.

**Ek ölçüt, fazladan değişiklik:** Formdaki "gereksiz değişikliklerden kaçınma" beklentisini, güncelleme gereken olaylarda ölçer. Sunulan öneride değiştirilen etkinlik sayısından, o anki plan için gereken en az sayı (`src/runner/min-change.ts`) çıkarılır; sunulan öneri başına ortalaması verilir. En az sayı, bütün hedef etkinlikler asgari süresiyle korunarak hesaplanır. Değer eksi çıkarsa öneri, bir hedef etkinliği korumadan daha az değişiklik yapmıştır; bu yüzden hedef korunma oranıyla birlikte okunur. En az sayının bulunamadığı olaylar ortalamaya girmez ve sayısı ayrıca verilir. S4–S10 koşusundan önce tanımlandı. Ortalama, eksi ve artı değerleri birbirini götürebildiği için senaryo tablosuyla birlikte okunmalıdır; B'nin 0 ortalaması S4'teki -1 ile S6'daki +1'den gelir.
