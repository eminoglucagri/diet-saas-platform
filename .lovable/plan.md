
Kullanıcı, sitede kurumsal bir diyetisyen platformunda olması gereken **kişiselleştirilmiş AI araçlarının** danışana özel diyet planı bağlamında çalışmadığını söylüyor. Şu an mevcut durum:

**Mevcut durumun analizi:**
- `ai-assistant`, `ai-recipe-suggest`, `ai-shopping-list`, `ai-food-vision` edge fonksiyonları mevcut
- `panel.asistan.tsx`, `panel.tarifler.tsx` gibi danışan panel sayfaları var
- `diet_plans` tablosu danışana atanmış aktif plan tutuyor (`is_active`, `plan_data`, kalori/makro hedefleri)
- `clients` tablosu alerjiler, sağlık durumu, hedef, tercihler içeriyor
- Ama AI araçları çağrılırken bu plan + danışan profili **context olarak verilmiyor** → genel cevaplar üretiyor

**Sorun:** AI fonksiyonları danışanın aktif diyet planını ve profilini bilmediği için kişiselleştirilmiş öneri yapamıyor.

## Çözüm Planı: Kişiselleştirilmiş AI Bağlamı

### 1. Ortak `client-context` helper'ı (edge functions tarafı)
`supabase/functions/_shared/client-context.ts` oluştur:
- JWT'den `user_id` çek → `clients` tablosundan profili al
- Aktif `diet_plans` (en son `is_active=true`) çek
- Son 7 günün `food_logs` ve `measurements` kayıtlarını çek
- Tek bir `ClientContext` objesi döndür: `{ profile, activePlan, recentLogs, lastMeasurement }`
- Türkçe formatlı bir `buildContextPrompt(ctx)` üret (system prompt'a enjekte edilecek)

### 2. AI edge functions güncellemesi
Aşağıdaki fonksiyonlara `useClientContext: true` parametresi ekle ve system prompt'a enjekte et:
- **`ai-assistant`**: "Danışanın aktif planı X kcal, alerjisi Y, hedefi Z" → cevaplar plana referansla
- **`ai-recipe-suggest`**: Plan makrolarına ve alerjilere uygun tarif önerir
- **`ai-food-vision`**: Çekilen yemek fotoğrafını **plan hedefiyle karşılaştırır** ("bugün 1200/1800 kcal, bu öğün uygun")
- **`ai-shopping-list`**: Zaten plana göre çalışıyor, danışan tarafından da çağrılabilir hale getir

### 3. Yeni edge function: `ai-meal-swap`
Danışan "öğle yemeğini değiştir" derse → aktif plandaki o öğünü, aynı kalori/makro aralığında, alerji uyumlu bir alternatifle değiştirir ve `diet_plans.plan_data`'yı **opsiyonel olarak güncelleme önerisi** döndürür (otomatik kaydetmez, danışan onaylar).

### 4. Danışan paneli güncellemeleri
- **`panel.asistan.tsx`**: Üstte "Aktif planınız: X kcal/gün" badge'i göster. Quick action butonları ekle: "Bugünün öğününü değiştir", "Alışveriş listemi oluştur", "Tarif öner".
- **`panel.tarifler.tsx`**: "Planıma uygun tarif öner" butonu (kişiselleştirilmiş çağrı yapar).
- **`panel.gunluk.tsx`** (food log): Fotoğraf yükledikten sonra AI yorumunda "Plan hedefinize göre bugün %X tamamlandı" göster.
- Yeni: **`panel.plan.$id.tsx`** içinde "Bu öğünü değiştir" butonu → `ai-meal-swap` çağırır.

### 5. Plan yokken davranış
Eğer danışana atanmış aktif plan yoksa AI nazikçe: "Diyetisyeniniz size henüz bir plan atamamış. Genel öneriler verebilirim ama kişiselleştirilmiş planlama için diyetisyeninizle iletişime geçin." der + sohbet sayfasına link.

## Teknik Detaylar
- Auth: Edge function'da `Authorization` header'dan `supabase.auth.getUser()` ile user çek, sonra service role ile `clients` join'le
- RLS zaten doğru (client own data); service role read için güvenli
- Token tasarrufu: Context'i kısa tut (~300 token), sadece relevant alanları gönder
- Caching: Aynı oturumda context 5 dk cache'lenebilir (in-memory map)

## Etkilenen dosyalar
**Yeni:** `supabase/functions/_shared/client-context.ts`, `supabase/functions/ai-meal-swap/index.ts`
**Güncellenecek:** `ai-assistant`, `ai-recipe-suggest`, `ai-food-vision`, `ai-shopping-list` (her biri client context kullanacak), `src/routes/panel.asistan.tsx`, `src/routes/panel.tarifler.tsx`, `src/routes/panel.gunluk.tsx`, `src/routes/panel.plan.$id.tsx`

## Out of scope (sonraya)
- Gerçek zamanlı kalori sayma (sadece günlük toplam)
- Çoklu plan versiyonlama
- AI'nın planı **otomatik** yeniden yazması (sadece öğün swap önerir)

Onay verirsen yapacaklarım sırası: (1) shared helper, (2) 4 mevcut edge function güncelleme, (3) yeni meal-swap fonksiyonu, (4) panel UI'larında plan-aware butonlar ve badge'ler.
