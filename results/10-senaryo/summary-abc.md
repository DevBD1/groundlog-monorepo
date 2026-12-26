# A/B/C ön test özeti

10 kurgusal senaryo, 27 olay. A ve B birer kez, C her senaryoda baştan sona 5 kez çalıştırıldı (135 olay). C modeli: `gpt-6.2-sol`. Beklenen sonuçlar danışman ön incelemesi yapılmadan sabitlendi. Sonuçlar betimleyicidir; genellenemez.

C sütunu tekrarların ortalamasıdır; parantezde en düşük–en yüksek değer ve standart sapma (SS) vardır.

| Ölçüt | A (sabit plan) | B (kural tabanlı) | C (dil modeli + kural denetimi) |
| :- | :- | :- | :- |
| Kısıt ihlali sayısı | 16 | 2 | 2 (2–2; SS 0) |
| Tekil kısıt ihlali sayısı* | 12 | 2 | 2 (2–2; SS 0) |
| Kısıt ihlali oranı | %51,8 | %7,4 | %7,4 (%7,4–%7,4; SS %0,0) |
| Hedef etkinlik korunma oranı | %100,0 | %92,9 | %100,0 (%100,0–%100,0; SS %0,0) |
| Uygulanabilir korunma oranı | %69,6 | %87,5 | %94,6 (%94,6–%94,6; SS %0,0) |
| Gereksiz değişiklik oranı | %0,0 | %0,0 | %0,0 (%0,0–%0,0; SS %0,0) |
| Kaçırılan güncelleme oranı | %100,0 | %0,0 | %0,0 (%0,0–%0,0; SS %0,0) |
| Fazladan değişiklik (öneri başına) | - | 0 | 0,04 (0–0,09; SS 0,05) |
| R-G1 ihlali | 0 | 0 | 0 (0–0; SS 0) |
| R-O1 ihlali | 0 | 0 | 0 (0–0; SS 0) |

\* Sonraki olaylarda süren aynı ihlal bir kez sayılır. Bu ölçüt, ilk A/B sonuçları görüldükten sonra, C koşusundan önce eklendi.

## Yalnızca C

| Ölçüt | Tüm tekrarlar | Tekrar ortalaması (en düşük–en yüksek; SS) |
| :- | :- | :- |
| İlk denemede kurala uyan öneri oranı | %100,0 (55/55) | %100,0 (%100,0–%100,0; SS %0,0) |
| Sunulamayan öneri oranı | %0,0 (0/55) | %0,0 (%0,0–%0,0; SS %0,0) |
| Geçerli öneri için ortalama deneme | 1 (55/55) | 1 (1–1; SS 0) |
| 3 denemede başarısız olay oranı | %0,0 (0/135) | %0,0 (%0,0–%0,0; SS %0,0) |

Model hataları: 0 kural ihlalli öneri, 0 geçersiz çıktı. API hataları (model denemesi sayılmaz): 0 başarısız istek.

## Senaryo bazında

Hücreler A / B / C sırasındadır; C, tekrarların ortancasıdır.

| Senaryo | Kısıt ihlali | Hedef korunması | Uygulanabilir korunma | Gereksiz değişiklik | Fazladan değişiklik |
| :- | :- | :- | :- | :- | :- |
| S1 | 1 / 0 / 0 | %100,0 / %100,0 / %100,0 | %50,0 / %100,0 / %100,0 | %0,0 / %0,0 / %0,0 | - / 0 / 0 |
| S2 | 3 / 0 / 0 | %100,0 / %100,0 / %100,0 | %100,0 / %100,0 / %100,0 | %0,0 / %0,0 / %0,0 | - / 0 / 0 |
| S3 | 1 / 1 / 1 | %100,0 / %100,0 / %100,0 | %66,7 / %66,7 / %66,7 | %0,0 / %0,0 / %0,0 | - / 0 / 0 |
| S4 | 1 / 0 / 0 | %100,0 / %50,0 / %100,0 | %50,0 / %50,0 / %100,0 | %0,0 / %0,0 / %0,0 | - / -1 / 0 |
| S5 | 2 / 0 / 0 | %100,0 / %50,0 / %100,0 | %0,0 / %50,0 / %100,0 | %0,0 / %0,0 / %0,0 | - / 0 / 0 |
| S6 | 2 / 0 / 0 | %100,0 / %100,0 / %100,0 | %100,0 / %100,0 / %100,0 | %0,0 / %0,0 / %0,0 | - / 1 / 0 |
| S7 | 0 / 0 / 0 | %100,0 / %100,0 / %100,0 | %100,0 / %100,0 / %100,0 | %0,0 / %0,0 / %0,0 | - / - / - |
| S8 | 2 / 0 / 0 | %100,0 / %100,0 / %100,0 | %66,7 / %100,0 / %100,0 | - / - / - | - / 0 / 0 |
| S9 | 3 / 1 / 1 | %100,0 / %100,0 / %100,0 | %50,0 / %83,3 / %83,3 | %0,0 / %0,0 / %0,0 | - / 0 / 0 |
| S10 | 1 / 0 / 0 | %100,0 / %100,0 / %100,0 | %83,3 / %100,0 / %100,0 | %0,0 / %0,0 / %0,0 | - / 0 / 0 |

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
| S3-E2 | Evet | 3/5 | 3 | 3x A1→18:00–18:30; 1x A1→20:00–20:30; 1x A1→17:50–18:20 |
| S3-E3 | Hayır | 5/5 | 1 | 5x değişiklik yok |
| S4-E1 | Evet | 4/5 | 2 | 4x A1→20:15–20:45; A3→20:45–21:25; 1x A1→20:55–21:25; A3→20:15–20:55 |
| S4-E2 | Hayır | 5/5 | 1 | 5x değişiklik yok |
| S5-E1 | Evet | 5/5 | 1 | 5x A1→18:20–18:45; A2→18:45–19:00 |
| S5-E2 | Hayır | 5/5 | 1 | 5x değişiklik yok |
| S6-E1 | Evet | 5/5 | 1 | 5x A4 çıkar |
| S6-E2 | Hayır | 5/5 | 1 | 5x değişiklik yok |
| S6-E3 | Hayır | 5/5 | 1 | 5x değişiklik yok |
| S7-E1 | Hayır | 5/5 | 1 | 5x değişiklik yok |
| S7-E2 | Hayır | 5/5 | 1 | 5x değişiklik yok |
| S7-E3 | Hayır | 5/5 | 1 | 5x değişiklik yok |
| S8-E1 | Evet | 3/5 | 3 | 3x A1→21:50–22:25; 1x A1→17:25–17:55; A2→19:50–20:05; 1x A1→17:25–18:00; A2→21:50–22:15 |
| S8-E2 | Evet | 3/5 | 3 | 3x A3→22:25–23:00; 1x A2→19:00–19:15; A3→21:50–22:35; 1x A3→22:15–23:00 |
| S9-E1 | Evet | 5/5 | 1 | 5x A1→14:50–15:30 |
| S9-E2 | Evet | 5/5 | 1 | 5x A1→17:20–18:00; A2→18:00–18:45 |
| S9-E3 | Hayır | 5/5 | 1 | 5x değişiklik yok |
| S10-E1 | Hayır | 5/5 | 1 | 5x değişiklik yok |
| S10-E2 | Hayır | 5/5 | 1 | 5x değişiklik yok |
| S10-E3 | Evet | 5/5 | 1 | 5x A1→18:10–18:40 |

Ölçüt tanımları README'dedir. Kaynak: `summary.csv`, `c/summary.csv`, `c/events.csv`, `c/consistency.csv`.
