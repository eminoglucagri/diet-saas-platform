
Kullanıcı haklı: şu an sistem sadece "günlük kalori hedefi + AI freestyle plan" mantığında çalışıyor. Kurumsal bir diyetisyen platformunda olması gereken **bilimsel diyet metodolojileri** (Akdeniz, DASH, Ketojenik, IF, düşük FODMAP, Diyabetik mübadele, vb.) ve **diyetisyenin metodu seçip danışana özelleştirmesi** akışı yok.

## Araştırma: Klinik diyetisyenlikte kullanılan ana metodlar

**Genel sağlık / Kronik hastalık:**
- **Akdeniz Diyeti** — kardiyovasküler, anti-inflamatuar; zeytinyağı, balık, kuruyemiş, sebze ağırlıklı
- **DASH** — hipertansiyon; sodyum kısıtlı, potasyum/magnezyum/kalsiyum yüksek
- **TLC (Therapeutic Lifestyle Changes)** — kolesterol; doymuş yağ <%7
- **MIND** — Akdeniz+DASH bilişsel sağlık için

**Kilo yönetimi:**
- **Kalori Açığı (klasik)** — TDEE -%15-25
- **Aralıklı Oruç (16:8, 18:6, 5:2, OMAD)** — yeme penceresi tabanlı
- **Düşük Karbonhidrat / Ketojenik** — <50g karb, %70+ yağ
- **Yüksek Protein** — 1.6-2.2 g/kg, sporcu/sarkopeni
- **Volumetrik (Rolls)** — düşük kalori yoğunluğu, doygunluk odaklı

**Tıbbi koşullar:**
- **Diyabetik Mübadele Listeleri** (TDA/ADA) — karbonhidrat sayımı + değişim grupları
- **Düşük FODMAP** — IBS; eliminasyon-yeniden tanıtma fazlı
- **Glütensiz** — çölyak
- **Renal (düşük protein/potasyum/fosfor)** — kronik böbrek hastalığı
- **Gut/Düşük Pürin** — gut hastalığı

**Özel popülasyon:**
- **Gebelik / Emzirme** — folat, demir, +300/500 kcal
- **Sporcu beslenmesi** — periyodizasyon, karb döngüsü
- **Pediatrik / Geriatrik** — yaşa özel

## Çözüm Mimarisi

### 1. Veritabanı: `diet_methods` tablosu (yeni)
Bilimsel metod katalogu. Her metod şunları taşır:
- `code` (akdeniz, dash, keto, if_16_8, fodmap, diyabetik_exchange, vb.)
- `name`, `description`, `evidence_level` (A/B/C), `category` (kilo/tıbbi/genel)
- `default_macros` (protein/karb/yağ %), `restrictions` (yasak/sınırlı yiyecekler)
- `meal_pattern` (öğün sayısı, zamanlama önerisi)
- `monitoring_metrics` (kilo/HbA1c/tansiyon/lipid)
- `contraindications` (kimde kullanılmaz)
- `ai_prompt_template` — AI'ya bu metodla plan üretirken verilecek özel sistem prompt'u
- `educational_content` (md) — danışana gösterilecek "Bu diyet nedir?" sayfası
- `is_active`, `display_order`

Seed: yukarıdaki ~12 metod hazır gelir.

### 2. `diet_plans` tablosu güncellemesi
- `method_id uuid` (FK → diet_methods, nullable — eski planlar için)
- `method_customizations jsonb` — diyetisyenin metoda yaptığı özelleştirmeler (örn: "haftada 2 gün hayvansal protein yok", "akşam 19:00 sonrası yemek yok")
- `phase text` — bazı metodların fazları var (FODMAP: eliminasyon/reintroduksiyon/idame; keto: adaptasyon/idame)
- `medical_review_required boolean` — tıbbi metodlarda doktor onayı gerekli flag'i

### 3. Diyetisyen tarafı: `admin/diyet-planlari/yeni` yeniden tasarımı
Tek "Plan Üret" butonu yerine **3 adımlı sihirbaz**:

**Adım 1 — Metod Seçimi:**
- Danışan profili (yaş, cinsiyet, sağlık durumları, alerjiler) gösterilir
- Metod kartları listelenir, her birinde "Bu danışana uygun mu?" rozeti (AI ön değerlendirmesi: kontrendikasyon kontrolü)
- Diyetisyen 1 ana metod seçer + opsiyonel ek modifier (örn: Akdeniz + Aralıklı Oruç)

**Adım 2 — Özelleştirme:**
- Seçilen metodun varsayılan parametreleri form olarak gelir (kalori, makro %, öğün sayısı, yasak liste)
- Diyetisyen düzenler: özel öğün saatleri, danışana özgü kısıtlamalar, hedef metrikler
- "Eğitim materyali" preview — danışana ne göstereceğiz

**Adım 3 — Plan Üretimi:**
- AI seçilen metod + özelleştirme + danışan profilini alır → metoda **sıkı sıkıya bağlı** plan üretir
- Edge function `ai-diet-plan` güncellenir: artık `method` parametresi alır ve `diet_methods.ai_prompt_template`'i system prompt olarak kullanır
- Veya: "AI olmadan boş şablon oluştur" seçeneği — diyetisyen elden doldurur

### 4. Yeni edge function: `ai-method-suitability`
Danışan profili + metod listesi alır → her metod için: uygunluk skoru (0-100), kontrendikasyon uyarıları, gerekçe döner. Diyetisyen "akıllı öneri" görür.

### 5. Edge function `ai-diet-plan` güncelleme
- `method_code` parametresi zorunlu
- System prompt'a metod kuralları enjekte edilir (örn: keto için "günlük net karb 50g'ı geçmemeli, her öğün yağ %65+ olmalı")
- Output validasyonu: üretilen plan metodun makro hedeflerine uyuyor mu, yasak yiyecek var mı kontrol et, uymuyorsa retry

### 6. Diğer AI fonksiyonlarının metod-aware hale gelmesi
- `client-context` helper'ı `activePlan.method` bilgisini de çeker
- `ai-meal-swap`: sadece kalori değil, **metod kurallarına da uyumlu** alternatif önerir (FODMAP'ta yüksek-FODMAP yiyecek önermez)
- `ai-recipe-suggest`: tarif önerirken metod filtresi uygular
- `ai-shopping-list`: metod yasak listesi dışındaki ürünleri filtreler
- `ai-assistant`: "siz Akdeniz diyeti uyguluyorsunuz, bu yüzden..." gibi metoda referansla cevap verir

### 7. Danışan paneli: `panel/plan/$id` güncelleme
- Üstte metod rozeti + "Bu diyet nedir?" tıklanabilir kart (eğitim içeriği)
- Faz bilgisi (varsa): "FODMAP — Eliminasyon Fazı (Hafta 1/6)"
- "Yasak/sınırlı yiyecekler" özet listesi
- "Hedef metrikler" panosu (örn: DASH için tansiyon takibi sekmesi açılır)

### 8. Yeni sayfa: `panel/plan/$id/metod` — eğitim sayfası
Markdown render, "ne yiyebilirim / ne yiyemem / örnek menü" bölümleri.

### 9. Admin paneli: `admin/metodlar` (opsiyonel ileri faz)
Süper admin metod katalogunu düzenleyebilir, yeni metod ekleyebilir.

## Teknik detaylar
- AI prompt mühendisliği: Her metod için `ai_prompt_template` titizlikle yazılmalı (kurallar, örnekler, yasaklar)
- Validasyon: AI çıktısı şemaya + metod kısıtlarına uyumlu mu zod ile doğrula
- Eski planlar (`method_id` null olanlar) "Klasik kalori planı" olarak işaretlenir, kırılma olmaz
- Tıbbi metodlarda (`renal`, `diyabetik`, `gebelik`) UI uyarısı: "Bu plan doktor onayı gerektirir"

## Etkilenen dosyalar

**Yeni migration:** `diet_methods` tablosu + 12 seed + `diet_plans`'e 3 kolon
**Yeni edge functions:** `ai-method-suitability`
**Güncellenecek edge functions:** `ai-diet-plan` (method-aware), `ai-meal-swap`, `ai-recipe-suggest`, `ai-shopping-list`, `ai-assistant`, `_shared/client-context.ts`
**Yeni route'lar:** `admin/diyet-planlari/yeni-v2.tsx` (3 adım sihirbaz), `panel/plan/$id/metod.tsx`
**Güncellenecek route'lar:** `admin/diyet-planlari/$id.tsx`, `panel/plan/$id.tsx`, `admin/danisanlar/$id.tsx` (uygun metod önerisi widget)

## Kapsam dışı (sonraki fazlar)
- Diyabetik mübadele listesi tam veritabanı (1500+ besin) — şimdilik AI üretir
- FODMAP besin veritabanı entegrasyonu (Monash lisanslı)
- Doktor rolü ve onay akışı
- Plan A/B karşılaştırma
- Otomatik faz geçiş (FODMAP eliminasyon → reintroduksiyon hatırlatıcısı)

## Uygulama sırası (onayladığında)
1. Migration: `diet_methods` tablosu + 12 metod seed + `diet_plans` kolonları
2. `_shared/client-context.ts` + `ai-diet-plan` method-aware
3. Diyetisyen 3 adım sihirbaz (`admin/diyet-planlari/yeni`)
4. `ai-method-suitability` + akıllı öneri rozeti
5. Diğer AI fonksiyonları metod-aware
6. Danışan tarafı: metod rozeti, eğitim sayfası, faz UI
