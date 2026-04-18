
Kullanıcı kritik bir entegrasyon sorunu bildiriyor: AI ile diyet planı oluşturulduğunda, danışan detay sayfasında bu plan görünmüyor — sanki hiç plan yokmuş gibi davranıyor ve diyetisyen tekrar plan üretmek zorunda kalıyor. Kapsamlı sistem analizi istiyor.

Önce ilgili dosyaları okuyup gerçek bağlantı kopuklarını tespit edeyim.
<lov-tool-use id="toolu_vrtx_017pfeHtgNk92m3B7YSKmm3C" name="code--view" integration-id="code" data="{\"file_path\": \"src/routes/admin.danisanlar.$id.tsx\"}">
</lov-tool-use>

<lov-tool-use id="toolu_vrtx_01PZureSk9ub7GdFu2BTqiMB" name="code--view" integration-id="code" data="{\"file_path\": \"src/routes/admin.diyet-planlari.yeni.tsx\"}">
</lov-tool-use>

<lov-tool-use id="toolu_vrtx_01Mw5aTHT13jUUgCeXguRogG" name="code--view" integration-id="code" data="{\"file_path\": \"src/routes/admin.diyet-planlari.index.tsx\"}">
</lov-tool-use>

<lov-tool-use id="toolu_vrtx_019LxjoRvVERiXNAuWEFCKy5" name="code--view" integration-id="code" data="{\"file_path\": \"src/routes/admin.danisanlar.$id.tsx\"}">
</lov-tool-use>

<lov-tool-use id="toolu_vrtx_0169QUQ4qELzoGeSY1hwzFvP" name="code--view" integration-id="code" data="{\"file_path\": \"src/routes/admin.diyet-planlari.yeni.tsx\"}">
</lov-tool-use>

<lov-tool-use id="toolu_vrtx_01268UeATAuSEh2K3HFkruW1" name="code--view" integration-id="code" data="{\"file_path\": \"src/routes/admin.diyet-planlari.index.tsx\"}">
</lov-tool-use>

<lov-tool-use id="toolu_vrtx_01Ftcta5CA4ctErjHhuZvqBj" name="code--view" integration-id="code" data="{\"file_path\": \"src/routes/panel.plan.index.tsx\"}">
</lov-tool-use>

<lov-tool-use id="toolu_vrtx_01V3jH8sebGmGK4KB7wTxjWF" name="code--view" integration-id="code" data="{\"file_path\": \"src/routes/panel.index.tsx\"}">
</lov-tool-use>

<lov-tool-use id="toolu_vrtx_013MfPCcxDLYySkuuX2PyMuN" name="code--view" integration-id="code" data="{\"file_path\": \"src/routes/panel.plan.$id.tsx\"}">
</lov-tool-use>
Şimdi tüm sistemi anladım. Sorunları analiz edip kapsamlı plan sunuyorum.
<lov-tool-use id="toolu_vrtx_017B34u4bPYmx7gXsHdW7x2H" name="code--view" integration-id="code" data="{\"file_path\": \"src/routes/admin.diyet-planlari.$id.tsx\", \"lines\": \"1-30\"}">
</lov-tool-use>
<lov-plan>

## Sorunun Kökü

Diyetisyen `admin/danisanlar/$id` sayfasında "AI Plan Üret" butonuna basıyor → sihirbaza gidiyor → plan üretiyor → sihirbaz `/admin/diyet-planlari/$id` (plan detay) sayfasına yönlendiriyor. Buraya kadar her şey çalışıyor. **Ama danışan profil sayfasında o danışana ait mevcut planlar HİÇ LİSTELENMİYOR.** Diyetisyen tekrar profile döndüğünde planı göremediği için "yine plan üret" diyor → her seferinde yeni plan üretiyor.

Ek olarak birkaç tutarsızlık daha var:
1. `admin/danisanlar/$id` → planlar bölümü, ölçüm grafiği üstünde değil hiç yok.
2. `admin/diyet-planlari/index` → plan listesinde metod adı, faz, uyum skoru, aktiflik durumu görünmüyor; tek başlık + kalori.
3. `admin/diyet-planlari/$id` (admin plan detay) → metod rozeti, faz, uyum rozeti, "aktif/pasif yap", "sil", "öğün swap" yok; sadece günleri listeliyor. Danışan tarafındaki `panel/plan/$id` çok daha zengin.
4. `admin/diyet-planlari/$id` plan detayında "geri" linki `/admin/diyet-planlari`'ne dönüyor — danışan profilinden geldiyse danışana dönmek pratik olmaz.
5. `panel/plan/index` (danışan tarafı) → metod adı, aktif rozeti yok detay sayfası kadar zengin değil.
6. Sihirbaz `nav` ile plan oluşturduktan sonra sadece admin plan detayına gidiyor; danışan sayfasından geldiyse danışana dönüş kolaylığı yok.

## Çözüm — Tüm sistemi birbirine bağlamak

### A. `admin/danisanlar/$id` (danışan profili)
**Yeni "Diyet Planları" bölümü** ekle (ölçüm geçmişinin hemen altına):
- O danışana ait tüm planları listele: başlık, metod adı, faz, kalori, oluşturma tarihi, **aktif/pasif rozeti**, **uyum skoru** (validation.ok), AI rozeti.
- Her satıra tıklayınca `/admin/diyet-planlari/$id` plan detayına gitsin (`from` query ile danışan id'sini taşı).
- Üstte 2 buton: **"AI Plan Üret"** (zaten var, sihirbaza gider, clientId preset) + **"Aktif planı görüntüle"** (varsa direkt kısayol).
- Plan yoksa: "Bu danışan için henüz plan üretilmemiş" boş durum kartı.

Bu değişiklik **asıl şikayet edilen sorunu çözer** — diyetisyen profilde mevcut planları görür, gereksiz tekrar üretmez.

### B. `admin/diyet-planlari/index` (plan listesi)
- Her plan kartına ekle: **metod adı + kategori rozeti**, **faz** (varsa), **aktif/pasif rozeti**, **danışan adı tıklanabilir** (danışan profiline kısayol), **uyum skoru** mini badge (validation.ok'a göre yeşil/sarı), **medical_review_required** uyarısı.
- Filtre çubuğu: arama (başlık/danışan), aktif/pasif filtresi, metod filtresi.
- Query'yi `*, clients(id, full_name), diet_methods(name, category)` join et.

### C. `admin/diyet-planlari/$id` (admin plan detayı) — büyük yenileme
Bu sayfayı danışan tarafıyla **paritetik** hale getir:
- Üstte metod rozeti (`diet_methods` join), faz, **uyum skoru rozeti** (validation.ok), **medical_review_required** uyarısı, AI badge.
- Aksiyon butonları: **Aktif Yap / Pasif Yap** (toggle `is_active`), **Sil** (confirm), **Alışveriş Listesi PDF** (zaten var), **Plan PDF İndir** (haftalık plan tablosu), **"Danışana Geri Dön"** linki.
- Günler/öğünler grid: her öğün için **"Bu öğünü değiştir" (AI swap)** butonu — danışan tarafıyla aynı `ai-meal-swap` akışını burada da çalıştır (diyetisyen onaylayıp uygulayabilsin).
- "İpuçları", "Disclaimer" bölümleri.
- Url query'sinden `from=clientId` geldiyse "Danışana dön" linki o danışana yönlendir.

### D. Sihirbaz (`admin/diyet-planlari/yeni`)
- Plan oluşturulduktan sonra: clientId preset varsa **danışan profiline geri dön** ve aşağı scroll et (planlar bölümü gösterilsin) + "Plan oluşturuldu" toast'a "Plan detayını gör" aksiyon butonu ekle. Yoksa şimdiki gibi plan detayına git.
- Yeni plan eklenince **mevcut aktif planı pasifleştir** seçeneği (checkbox, varsayılan: işaretli) — aynı anda 2 aktif plan kalmasın. Server-side: insert öncesi `update diet_plans set is_active=false where client_id=X and is_active=true`.

### E. `admin/danisanlar/index` (danışan listesi)
Her danışan kartına küçük bir **"Aktif plan" rozet/sayaç** (örn: "🟢 Akdeniz Diyeti" veya "Plan yok"). Tıklayınca danışan profiline gider, plan bölümünü açar.

### F. Danışan tarafı `panel/plan/index`
- Her plan kartına **metod adı badge'i**, **uyum skoru** mini badge ekle (görsel paritetik).

### G. Danışan paneli ana sayfası `panel/index` "Aktif Planım" kartı
- Metod adını ve faz bilgisini de göster (sadece title değil).

## Etkilenen dosyalar

- `src/routes/admin.danisanlar.$id.tsx` → Diyet Planları bölümü ekle
- `src/routes/admin.danisanlar.index.tsx` → aktif plan rozeti
- `src/routes/admin.diyet-planlari.index.tsx` → zenginleştirilmiş kartlar + filtreler
- `src/routes/admin.diyet-planlari.$id.tsx` → tam yenileme (metod, swap, aktif toggle, sil, geri dön)
- `src/routes/admin.diyet-planlari.yeni.tsx` → eski aktif planı pasifleştir + clientId varsa danışana yönlendir
- `src/routes/panel.plan.index.tsx` → metod badge
- `src/routes/panel.index.tsx` → Aktif Planım'a metod adı

Veritabanı değişikliği yok, mevcut şema yeterli.

## Kapsam dışı (sonra)
- Plan PDF (haftalık) export — şimdilik sadece alışveriş listesi PDF var, bu fazda eklenebilir ama opsiyonel
- Çoklu plan versiyonlama / karşılaştırma
- Plan şablonları (diyetisyen kendi şablonunu kaydedip reuse etsin)

## Uygulama sırası
1. `admin/danisanlar/$id` planlar bölümü (en kritik fix)
2. `admin/diyet-planlari/$id` admin plan detayı yenilemesi (metod, aktif toggle, swap, sil, geri dön)
3. Sihirbazda eski aktif planı pasifleştir + clientId yönlendirme
4. `admin/diyet-planlari/index` zengin kartlar + filtre
5. `admin/danisanlar/index` aktif plan rozeti
6. `panel/plan/index` ve `panel/index` küçük zenginleştirmeler
