
# Diyetisyen SaaS Platformu — "NutriPro" (çalışma adı)

Diyetisyenlere paket olarak satabileceğin, **her müşteriye ayrı kurulum** mantığıyla çalışan, **AI destekli, KVKK uyumlu, çok temalı** kurumsal bir diyetisyen sitesi + yönetim paneli.

## Mimari yaklaşım

- **Tek kod tabanı, kolay kurulum**: Her müşteri için klonlanıp kendi domainine deploy edilen tek bir uygulama. Kurulum sihirbazı (ilk girişte): site adı, logo, diyetisyen bilgileri, KVKK metni, tema seçimi.
- **Süper admin (sen)** + **Site sahibi diyetisyen** + **Danışan** olmak üzere 3 rol.
- **Lovable Cloud** üzerinde Postgres + Auth + Storage + AI Gateway (Lovable AI ile Türkçe diyet planı üretimi).

---

## 1) Halka açık kurumsal site (danışanların gördüğü taraf)

Ayrı route'lar olarak (SEO için): `/`, `/hakkimda`, `/hizmetler`, `/blog`, `/blog/$slug`, `/iletisim`, `/randevu`, `/kvkk`, `/cerez-politikasi`.

- Hero, hakkımda, uzmanlık alanları, hizmet paketleri, müşteri yorumları, blog, randevu CTA, iletişim formu, WhatsApp butonu, Instagram feed alanı.
- **Çerez onay banner'ı** (zorunlu/analitik/pazarlama ayrımı).
- KVKK aydınlatma metni + iletişim formunda **açık rıza checkbox**.
- Sağlık reklam mevzuatına uygun şablon metinler (sağlık beyanı içermeyen, "garanti", "kesin sonuç" gibi yasaklı ifadelerden arındırılmış varsayılan içerikler).

## 2) Tema sistemi (3-5 hazır tema)

Admin panelinden tek tıkla geçilebilen 4 hazır tema:
- **Modern Klinik** — temiz, mavi-beyaz, kurumsal
- **Sıcak & Doğal** — toprak tonları, yumuşak, samimi
- **Minimal Editorial** — bol beyaz alan, serif tipografi, premium hissi
- **Vibrant Wellness** — canlı yeşil/mercan, genç kitle

Her tema farklı **yerleşim planı** (hero stili, bölüm sıralaması, kart tasarımı) içerir. Admin renk, logo, font, ana görseli özelleştirebilir. Seçim DB'de saklanır, tüm site anında değişir.

## 3) Diyetisyen admin paneli (`/admin`)

**Dashboard**: bugünkü randevular, aktif danışan sayısı, gelir özeti, son blog yazıları.

**Danışan yönetimi**:
- Danışan profili: kişisel bilgi, antropometrik ölçümler (kilo, boy, BKİ, bel/kalça), sağlık geçmişi, alerjiler, hedefler.
- Ölçüm geçmişi grafiği (kilo/yağ takibi).
- Danışan dosyaları (kan tahlili PDF yükleme).
- Notlar ve seans kayıtları.

**Randevu sistemi**:
- Takvim görünümü (gün/hafta/ay).
- Çalışma saatleri ve müsaitlik ayarı.
- Online/yüz yüze randevu tipi.
- Danışan siteden randevu talep eder → diyetisyen onaylar.
- E-posta hatırlatması.

**AI diyet planı üreticisi** (Lovable AI):
- Danışan profilini (yaş, kilo, hedef, alerjiler, tercihler) seç → **kişisel haftalık diyet listesi** üretir.
- Türk mutfağına uygun (mercimek çorbası, bulgur pilavı vs.), kalori/makro hesaplı.
- PDF olarak danışana gönderilebilir / panele kaydedilebilir.
- **AI tarif üretici**: malzemeden tarif önerisi, kalori hesabı.

**Blog & SEO yönetimi**:
- Markdown editörü, kapak görseli, kategori, etiket.
- Yayın tarihi planlama.
- Her yazı için meta title, meta description, OG image.
- AI ile yazı taslağı oluşturma butonu (konu ver → taslak üretir).

**Site ayarları**: tema seçimi, renkler, logo, hakkımda metni, hizmetler, iletişim bilgileri, sosyal medya linkleri, KVKK metni.

## 4) Süper admin paneli (sen — `/superadmin`)

- Lisans/aktivasyon anahtarı yönetimi (kuruluma özel anahtar).
- Sürüm bilgisi, kurulu özellikler.
- Diyetisyene destek için "impersonate" (devralma) — opsiyonel.

## 5) KVKK & uyumluluk altyapısı

- Aydınlatma metni şablonu (otomatik diyetisyen adıyla doldurulan).
- Açık rıza onayları DB'de timestamp + IP ile saklanır (ispat için).
- Danışan "verilerimi sil" talebi formu → admin panelde işlenir.
- Çerez tercihleri DB'de saklanır.
- Tüm formlarda zod ile sunucu tarafı doğrulama.

## 6) Pazarlanabilirlik için ekstralar

- **Demo modu**: potansiyel müşteriye gösterebileceğin örnek verilerle dolu demo.
- **Kurulum sihirbazı**: ilk girişte 5 adımda site hazır.
- **Çok dilli altyapı hazır** (TR varsayılan, EN için anahtar yapı).
- **Mobil uyumlu** her ekran.

---

## Geliştirme sırası (parça parça gideceğiz)

Bu çok büyük bir kapsam — tek seferde değil, **adım adım** inşa edeceğiz. Önerilen sıra:

1. **Temel + 1. tema + halka açık site** (anasayfa, hakkımda, hizmetler, iletişim, KVKK sayfaları, çerez banner)
2. **Auth + admin paneli iskeleti + tema değiştirici** (4 tema arası geçiş)
3. **Blog modülü** (admin + halka açık)
4. **Danışan yönetimi + ölçüm takibi**
5. **Randevu sistemi**
6. **AI diyet planı + tarif üretici**
7. **Süper admin + lisans + kurulum sihirbazı + demo verisi**

İlk adımla başlayacağız: **temel altyapı + halka açık kurumsal site + ilk tema + KVKK/çerez sayfaları**. Onayladığında implementasyona geçiyorum.
