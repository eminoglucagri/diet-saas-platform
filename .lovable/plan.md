

## Soru: Danışan sisteme işlemezse ne olur?

Çok kritik bir endişe. Adaptif sistem **sadece kullanıcı log'larsa** çalışır. Log girilmezse plan da uyum da metabolik kontrol de "kör" kalır. Bunu üç katmanda çözüyorum: **varsayım**, **hatırlatma**, **diyetisyen görünürlüğü**.

---

## A. Engagement Status — kullanıcı ne kadar aktif?

Yeni kolon `daily_compliance_summary.engagement_status`:
- `engaged` — günün öğünlerinin ≥%50'si log'lanmış
- `partial` — %1–49 log
- `silent` — hiç log yok

`silent_days_streak` sayacı: üst üste log girmediği gün sayısı.

---

## B. Varsayılan davranış (user log'lamazsa)

Hard-coded kurallar, adaptasyon kaosa dönmesin:

| Sessizlik | Sistemin davranışı |
|---|---|
| Gün içinde geçen öğünler | "Plana uyduğu" varsayılır mı? **HAYIR** — `status=planned` kalır, adapte tetiklenmez |
| 1 gün full silent | `daily_compliance_summary.engagement_status='silent'`, gün için `compliance_pct=null` (sıfır değil — hesaba katılmaz) |
| 2+ gün silent | Haftalık özet'te o günler **null** olarak işlenir, haftalık ortalama mevcut günlerden alınır |
| Haftada ≥4 silent gün | Haftalık adaptasyon **devre dışı** — "yetersiz veri" notu, plan değişmez |
| 7 gün üst üste silent | Plan otomatik `paused` durumuna geçer (yeni kolon `diet_plans.status`); diyetisyen müdahale edene kadar günlük materialize durur |

**Neden sıfır değil null?** Sıfır compliance, "0 yedi" anlamına gelir → metabolik açık var sanılır → plan haftalık adaptasyonda yanlış telafi yapar. Null = "veri yok, varsayım yapma".

---

## C. Hatırlatma akışı (kullanıcı tarafı)

1. **In-app nudge** — `panel/bugun` her açılışta: önceki günün eksik öğünleri varsa "Dün öğle yemeğini logladın mı? [Evet/Atladım/Hatırlamıyorum]" prompt.
2. **PWA push notification** (opsiyonel, sonraki faz) — öğün saatlerinde +30dk hatırlatma. Şimdilik in-app banner.
3. **"Hatırlamıyorum" akışı** — log retroaktif olarak `status=unknown` işaretlenir, compliance hesabına dahil edilmez ama gün toplamından düşürülmez.
4. **Streak koruma**: Streak sadece engaged günlerde sayılır; silent gün streak'i sıfırlamaz ama uzatmaz da ("dondurulur"). Bu, hastalık/seyahatte kullanıcı motivasyonunu kırmaz.

---

## D. Diyetisyen görünürlüğü ve müdahale

**`admin/danisanlar/$id` Uyum bölümü** — engagement panel:
- Son 30 gün takvim ısı haritası: yeşil (engaged) / sarı (partial) / gri (silent)
- "Cansu son 5 gündür log girmiyor" üst banner uyarısı
- Aksiyonlar: "Hatırlatma mesajı gönder" (mevcut messages tablosu), "Planı duraklat", "Plana yeniden başlat (silent counter sıfırla)"

**Otomatik bildirim (mevcut messages üzerinden)**:
- 3 gün silent → diyetisyene düşük öncelik bildirim
- 7 gün silent → yüksek öncelik + plan otomatik paused, "Cansu sistemden uzaklaştı, durum değerlendirin"

**`admin/uyum.tsx` dashboard**:
- "Sessiz danışanlar" sekmesi — silent_days_streak ≥3 olanlar listesi, hızlı mesaj gönderme.

---

## E. Adaptasyon mantığına eklenen "veri yeterliliği" guard

Mevcut planda olan günlük & haftalık adaptasyon fonksiyonlarına önkoşul:

```
Günlük adaptasyon:
  IF logged_meals_count == 0 → return (hiçbir şey yapma)
  IF logged_meals_count < remaining_meals_count → adapte sadece sapma >%30 ise

Haftalık adaptasyon:
  IF engaged_days < 3 → "yetersiz veri, adaptasyon atlandı" notu, planı değiştirme
  IF engaged_days 3-4 → smoothing %50 hassasiyetle (yarı dozda)
  IF engaged_days 5-7 → tam smoothing
```

Bu, "1 öğün yiyip kalan 4'ü atladı, sistem akşam yemeğini 2000 kcal yaptı" gibi delilik senaryolarını engeller.

---

## F. Plan duraklatma (`diet_plans.status`)

Yeni enum kolon: `active | paused | archived`
- `active` — günlük materialize çalışır, adaptasyon devrede
- `paused` — materialize durur, danışan paneli "Diyetisyenin seninle iletişime geçecek" mesajı gösterir, log girişi açık kalır
- `archived` — pasif plan (mevcut `is_active=false` davranışı)

Diyetisyen tek tıkla pause/resume yapar.

---

## G. Bilimsel argüman

Klinik diyetisyenlikte **self-monitoring adherence** uyum'un birinci yordayıcısıdır (2018 Burke et al.). Sistem log yokken **"varsayımsal uyum" hesaplamamalı** — bu hem yanlış metabolik kararlar verir hem de danışana sahte motivasyon ("haftan %85 uyumlu" derken aslında hiç log girmemişse). Bizim yaklaşımımız: **"veri yoksa karar yok, sadece hatırlatma ve diyetisyen visibility"**.

---

## H. Uygulama sırası (ana plana entegre)

Mevcut adım sırasını şöyle güncelliyorum:

1. DB migration → +`engagement_status`, `silent_days_streak` kolonları, `diet_plans.status` enum, "veri yoksa null" kuralı
2. ... (mevcut adımlar)
3. `compute-daily-compliance` → engagement_status hesabı + null politikası
4. `panel/bugun` → "Dün eksik kalan log" prompt + retroaktif log
5. `adapt-remaining-meals` & `adapt-next-week` → veri yeterliliği guard'ı
6. Diyetisyen `admin/danisanlar/$id` → engagement ısı haritası + sessiz bannner + plan duraklat
7. Otomatik bildirim akışına: 3 gün silent → düşük, 7 gün → yüksek + auto-pause
8. `admin/uyum.tsx` → "Sessiz danışanlar" sekmesi

---

## Özet karar matrisi

| Senaryo | Sistem davranışı | Diyetisyen aksiyonu |
|---|---|---|
| 0 log/gün | Adaptasyon yok, gün null | 3 gün → bildirim |
| 1-2 öğün log | Sapma >%30 ise adapte | İzle |
| Tam log | Normal adaptasyon | Otomatik raporlar |
| 7 gün silent | Plan auto-paused | Yüksek öncelik bildirim |
| Hafta <3 engaged gün | Haftalık adaptasyon iptal | "Yetersiz veri" raporu |

