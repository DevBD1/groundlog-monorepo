# A/B/C ön test özeti

3 kurgusal senaryo, 9 olay. A ve B birer kez, C her senaryoda baştan sona 5 kez çalıştırıldı (45 olay). C modeli: `gpt-6.1-sol`. Beklenen sonuçlar danışman ön incelemesi yapılmadan sabitlendi. Sonuçlar betimleyicidir; genellenemez.

C sütunu tekrarların ortalamasıdır; parantezde en düşük–en yüksek değer ve standart sapma (SS) vardır.

| Ölçüt | A (sabit plan) | B (kural tabanlı) | C (dil modeli + kural denetimi) |
| :- | :- | :- | :- |
| Kısıt ihlali sayısı | 5 | 1 | 1 (1–1; SS 0) |
| Tekil kısıt ihlali sayısı* | 3 | 1 | 1 (1–1; SS 0) |
| Kısıt ihlali oranı | %55,6 | %11,1 | %11,1 (%11,1–%11,1; SS %0,0) |
| Hedef etkinlik korunma oranı | %100,0 | %100,0 | %100,0 (%100,0–%100,0; SS %0,0) |
| Uygulanabilir korunma oranı | %72,2 | %88,9 | %88,9 (%88,9–%88,9; SS %0,0) |
| Gereksiz değişiklik oranı | %0,0 | %0,0 | %0,0 (%0,0–%0,0; SS %0,0) |
| Kaçırılan güncelleme oranı | %100,0 | %0,0 | %0,0 (%0,0–%0,0; SS %0,0) |
| R-G1 ihlali | 0 | 0 | 0 (0–0; SS 0) |
| R-O1 ihlali | 0 | 0 | 0 (0–0; SS 0) |

\* Sonraki olaylarda süren aynı ihlal bir kez sayılır. Bu ölçüt, ilk A/B sonuçları görüldükten sonra, C koşusundan önce eklendi.

## Yalnızca C

| Ölçüt | Tüm tekrarlar | Tekrar ortalaması (en düşük–en yüksek; SS) |
| :- | :- | :- |
| İlk denemede kurala uyan öneri oranı | %100,0 (15/15) | %100,0 (%100,0–%100,0; SS %0,0) |
| Sunulamayan öneri oranı | %0,0 (0/15) | %0,0 (%0,0–%0,0; SS %0,0) |
| Geçerli öneri için ortalama deneme | 1 (15/15) | 1 (1–1; SS 0) |
| 3 denemede başarısız olay oranı | %0,0 (0/45) | %0,0 (%0,0–%0,0; SS %0,0) |

Model hataları: 0 kural ihlalli öneri, 0 geçersiz çıktı. API hataları (model denemesi sayılmaz): 0 başarısız istek.

## Tekrarlar arası tutarlılık

| Olay | Güncelleme gerekir mi | En sık karar / tekrar | Farklı karar | Kararlar |
| :- | :- | :- | :- | :- |
| S1-E1 | Evet | 5/5 | 1 | 5x A1→18:40–19:10 |
| S1-E2 | Hayır | 5/5 | 1 | 5x değişiklik yok |
| S1-E3 | Hayır | 5/5 | 1 | 5x değişiklik yok |
| S2-E1 | Evet | 5/5 | 1 | 5x A2 çıkar |
| S2-E2 | Hayır | 5/5 | 1 | 5x değişiklik yok |
| S2-E3 | Hayır | 5/5 | 1 | 5x değişiklik yok |
| S3-E1 | Hayır | 5/5 | 1 | 5x değişiklik yok |
| S3-E2 | Evet | 5/5 | 1 | 5x A1→20:00–20:30 |
| S3-E3 | Hayır | 5/5 | 1 | 5x değişiklik yok |

Ölçüt tanımları README'dedir. Kaynak: `summary.csv`, `c/summary.csv`, `c/events.csv`, `c/consistency.csv`.
