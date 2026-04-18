

Kullanıcı çok geniş bir özellik listesi seçti — bunların hepsini tek seferde yapmak mümkün değil. Mantıklı fazlara bölüp her fazı ayrı ayrı uygulayalım. Önce planı sunuyorum.

## Seçilen Özellikler — 6 Faza Bölünmüş Plan

### Faz 1 — Lead Generation & Pazarlama (1-2 gün iş yükü)
1. **Ücretsiz ön değerlendirme formu** — `/on-degerlendirme` rotası; isim, yaş, boy, kilo, hedef, sağlık geçmişi. Sonuç DB'ye kaydedilir + admin paneline "Lead'ler" sekmesi gelir.
2. **Online kalori/makro hesaplayıcılar** — `/hesaplayicilar` rotası: BMI, BMR (Mifflin-St Jeor), günlük kalori ihtiyacı, makro dağılımı, ideal kilo. Her biri SEO için ayrı route.
3. **Müşteri öncesi/sonrası galerisi** — `/basari-hikayeleri` rotası; admin'den KVKK onaylı before/after görselleri yüklenir.
4. **Sertifikalar/diploma showcase** — `/hakkimda` sayfasına logo şeridi + büyütülebilir sertifika galerisi.

### Faz 2 — SEO & İçerik
5. **Tarif filtreleme** — mevcut `/tarifler` sayfasına vegan, glutensiz, düşük karb, kalori aralığı filtreleri (recipes tablosunda `tags` ve `category` zaten var).
6. **Kategori sayfaları** — `/kategori/$slug` dinamik route: hamilelik, diyabet, sporcu, PCOS. İlgili blog yazıları + tarifler + AI özet.
7. **SSS + schema.org markup** — `/sss` rotası, FAQPage JSON-LD.
8. **Yerel SEO** — `__root.tsx`'e LocalBusiness JSON-LD (adres, telefon, çalışma saatleri).

### Faz 3 — Danışan Portalı (Mobile-First Yenileme)
9. **`/panel` mobile-first redesign** — alt navigasyon barı (Ana sayfa, Plan, Ölçümler, Sohbet, Profil).
10. **Diyet planı detay görüntüleme** — `/panel/plan/$id` günlük öğün kartları.
11. **Ölçüm grafikleri** — `/panel/olcumler` recharts ile kilo/bel/yağ oranı zaman serisi.
12. **Hedef & rozet sistemi** — `goals` + `badges` tabloları; "5kg verdim", "30 gün üst üste su içtim" rozetleri.
13. **Su takibi** — `water_logs` tablosu; günlük bardak sayısı + grafik.

### Faz 4 — Sohbet & Yemek Günlüğü
14. **Mesajlaşma** — `messages` tablosu + Realtime; danışan ↔ diyetisyen güvenli sohbet, dosya eki, okundu bilgisi.
15. **Yemek günlüğü** — `food_logs` tablosu; fotoğraf + açıklama, diyetisyen yorum yapabilir.
16. **Yemek fotoğrafı analizi (Gemini Vision)** — yüklenen foto → kalori/makro tahmini → günlüğe otomatik eklenir.

### Faz 5 — AI Genişletmeleri
17. **Tarif öneri motoru** — danışanın `dietary_preferences` + `allergies` + `goal` alanlarına göre AI tarif önerir.
18. **Haftalık alışveriş listesi üretimi** — diyet planından otomatik kategorize alışveriş listesi (PDF olarak indirilebilir).
19. **AI sohbet asistanı** — `/panel/asistan`; danışanın profili + diyet planı bağlamı ile 7/24 "bunu yiyebilir miyim?" cevabı.

### Faz 6 — Entegrasyonlar & PWA
20. **PWA** — manifest.json + service worker; "ana ekrana ekle" desteği.
21. **Online görüşme entegrasyonu** — randevu onayında otomatik Google Meet linki oluşturulur (Lovable AI veya basit `meet.google.com/new` placeholder).
22. **Müşteri yorumları + schema** — `testimonials` tablosu + Review/AggregateRating JSON-LD.

### Bilinçli Olarak Ertelenenler (Daha Sonraki Fazlar)
- **Apple Health / Google Fit entegrasyonu** — native SDK gerektirir, web'den OAuth + Fitness API ile sınırlı; diyetisyen sitesi için ROI düşük. Manuel adım girişi alanı eklenebilir.
- **Google Business / Google Reviews API** — Google Business Profile API onay süreci 2-4 hafta sürer; şimdilik manuel testimonials sistemi yeterli.

## Önerim

Hepsini tek seferde uygulamak hem token bütçesi hem de kalite açısından sağlıksız. **Faz 1'den başlayalım** (Lead Gen & Pazarlama): en yüksek ROI'li, hızlı kazanım sağlayan ve sonraki fazlara bağımlılığı olmayan kısım.

Onaylarsan Faz 1'i şu sırayla yaparım:
1. Migration: `assessment_submissions`, `success_stories`, `certificates` tabloları + RLS + storage bucket'lar.
2. `/on-degerlendirme` formu (4-5 adımlı wizard, sonuç ekranı).
3. `/hesaplayicilar` + alt rotalar (BMI, BMR, makro, ideal kilo).
4. `/basari-hikayeleri` galeri sayfası.
5. `/hakkimda` sayfasına sertifikalar bölümü.
6. Admin paneline: Leads sekmesi, Başarı hikayeleri yönetimi, Sertifika yönetimi.
7. `SiteHeader` ve `SiteFooter`'a yeni sayfa linkleri.

Hangisinden başlamak istersin?

