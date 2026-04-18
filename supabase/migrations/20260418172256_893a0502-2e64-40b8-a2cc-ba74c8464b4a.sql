-- 1) diet_methods tablosu
CREATE TABLE public.diet_methods (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  short_description text,
  description text,
  category text NOT NULL DEFAULT 'general',
  evidence_level text DEFAULT 'B',
  default_macros jsonb NOT NULL DEFAULT '{}'::jsonb,
  restrictions jsonb NOT NULL DEFAULT '{}'::jsonb,
  meal_pattern jsonb NOT NULL DEFAULT '{}'::jsonb,
  monitoring_metrics text[] DEFAULT '{}',
  contraindications text[] DEFAULT '{}',
  ai_prompt_template text,
  educational_content text,
  phases text[] DEFAULT '{}',
  medical_review_required boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  display_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.diet_methods ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone reads active diet methods"
  ON public.diet_methods FOR SELECT
  USING (is_active = true);

CREATE POLICY "Staff manages diet methods"
  ON public.diet_methods FOR ALL
  USING (public.is_dietitian_or_admin(auth.uid()))
  WITH CHECK (public.is_dietitian_or_admin(auth.uid()));

CREATE TRIGGER trg_diet_methods_updated_at
  BEFORE UPDATE ON public.diet_methods
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 2) diet_plans yeni kolonlar
ALTER TABLE public.diet_plans
  ADD COLUMN IF NOT EXISTS method_id uuid REFERENCES public.diet_methods(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS method_customizations jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS phase text,
  ADD COLUMN IF NOT EXISTS medical_review_required boolean NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS idx_diet_plans_method_id ON public.diet_plans(method_id);

-- 3) 12 bilimsel metod seed
INSERT INTO public.diet_methods (code, name, short_description, description, category, evidence_level, default_macros, restrictions, meal_pattern, monitoring_metrics, contraindications, medical_review_required, phases, display_order, ai_prompt_template, educational_content) VALUES
('akdeniz', 'Akdeniz Diyeti', 'Kardiyovasküler sağlık için altın standart', 'Zeytinyağı, balık, kuruyemiş, sebze ve tam tahıl ağırlıklı, kırmızı et ve işlenmiş gıda kısıtlı.', 'general', 'A',
 '{"carbs_pct":45,"protein_pct":20,"fat_pct":35,"notes":"Yağın çoğu zeytinyağı kaynaklı"}'::jsonb,
 '{"avoid":["işlenmiş et","şeker eklenmiş içecek","trans yağ","beyaz un"],"limit":["kırmızı et (haftada 1-2)","tereyağı","tatlı"],"encourage":["zeytinyağı","balık (haftada 2-3)","kuruyemiş","baklagil","tam tahıl","sebze-meyve"]}'::jsonb,
 '{"meals_per_day":3,"snacks":2,"notes":"Akşam yemeği erken (19:00 öncesi tercih)"}'::jsonb,
 ARRAY['kilo','kan basıncı','LDL kolesterol','HbA1c'], ARRAY['ciddi balık alerjisi (modifikasyon gerekir)'], false, ARRAY[]::text[], 10,
 'AKDENIZ DİYETİ KURALLARI: Her gün zeytinyağı (3-4 yemek kaşığı), bol sebze ve meyve, baklagil. Haftada en az 2-3 kez balık. Kırmızı eti haftada 1-2 ile sınırla. İşlenmiş gıda, şekerli içecek, trans yağ kullanma. Tahıllar mutlaka tam tahıl olsun.',
 E'# Akdeniz Diyeti\n\nAkdeniz havzasındaki ülkelerin geleneksel beslenme tarzından esinlenir ve **kardiyovasküler hastalık riskini düşürdüğü** en güçlü kanıt seviyesindeki diyet metodudur.\n\n## Bol tüketin\n- Zeytinyağı (her öğünde)\n- Sebze, meyve, baklagil\n- Balık (haftada 2-3 kez)\n- Tam tahıl, kuruyemiş, tohum\n\n## Sınırlı\n- Kırmızı et (haftada 1-2)\n- Tereyağı, tatlı\n\n## Kaçının\n- İşlenmiş et, şekerli içecek, trans yağ, beyaz un'),

('dash', 'DASH Diyeti', 'Hipertansiyon yönetiminde 1. tercih', 'Sodyum kısıtlı, potasyum-magnezyum-kalsiyum yüksek; meyve, sebze, az yağlı süt, tam tahıl ağırlıklı.', 'medical', 'A',
 '{"carbs_pct":55,"protein_pct":18,"fat_pct":27,"sodium_mg_max":2300,"potassium_mg_min":4700}'::jsonb,
 '{"avoid":["tuzlu işlenmiş gıda","turşu","salamura","fast food"],"limit":["sodyum < 2300 mg/gün","kırmızı et","tatlı (haftada <5 porsiyon)"],"encourage":["meyve (4-5 porsiyon)","sebze (4-5 porsiyon)","az yağlı süt (2-3 porsiyon)","tam tahıl"]}'::jsonb,
 '{"meals_per_day":3,"snacks":2,"notes":"Tuz yerine baharat/limon"}'::jsonb,
 ARRAY['kan basıncı','kilo','sodyum alımı','potasyum'], ARRAY['ileri böbrek yetmezliği (potasyum kısıtlı diyete geçilmeli)'], true, ARRAY[]::text[], 20,
 'DASH KURALLARI: Günlük sodyumu 2300 mg altında tut (ideal 1500 mg). Her gün 4-5 porsiyon meyve + 4-5 porsiyon sebze + 2-3 porsiyon az yağlı süt. Tuzlu atıştırmalık, işlenmiş et, turşu yasak. Et porsiyonları küçük tut.',
 E'# DASH Diyeti\n\n**D**ietary **A**pproaches to **S**top **H**ypertension. Hipertansiyon tedavisinde ilaç kadar etkili olabilen bilimsel beslenme programı.\n\n## Hedefler\n- Sodyum: < 2300 mg/gün (ideal 1500 mg)\n- Potasyum: > 4700 mg/gün\n- 4-5 porsiyon meyve + sebze\n\n## Kaçının\n- Tuzlu atıştırmalık, işlenmiş et, hazır çorba, turşu'),

('keto', 'Ketojenik Diyet', 'Çok düşük karbonhidrat, yüksek yağ', 'Karbonhidrat 50g altında, yağ %70+, protein orta düzey. Vücut keton üreterek yağı yakıt olarak kullanır.', 'weight', 'B',
 '{"carbs_pct":5,"protein_pct":25,"fat_pct":70,"net_carbs_g_max":50}'::jsonb,
 '{"avoid":["şeker","ekmek","makarna","pirinç","patates","çoğu meyve","baklagil"],"limit":["süt (laktoz)","havuç-pancar"],"encourage":["et-balık","yumurta","peynir-yağlı süt","avokado","zeytinyağı-tereyağı","yeşil yapraklı sebze","kuruyemiş"]}'::jsonb,
 '{"meals_per_day":3,"snacks":1,"notes":"Aralıklı oruçla kombine edilebilir"}'::jsonb,
 ARRAY['kilo','keton (idrar/kan)','LDL','HDL','trigliserid','HbA1c'],
 ARRAY['Tip 1 diyabet','pankreatit','karaciğer yetmezliği','safra kesesi alınmış (dikkat)','gebelik-emzirme','yeme bozukluğu öyküsü'], true,
 ARRAY['adaptasyon (1-4 hafta)','idame'], 30,
 'KETO KURALLARI: Net karbonhidrat (toplam karb - lif) 50g/gün altında olmak ZORUNDA. Her öğün yağ ağırlıklı (>%65 kalori yağdan). Şeker, tahıl, pirinç, makarna, patates, ekmek, çoğu meyve YASAK. Ekstra tuz öner (keto-flu için). Bol su.',
 E'# Ketojenik Diyet\n\nVücudunuzun yakıt kaynağını glikozdan **ketonlara** çevirir. Net karbonhidrat 50g altına indirilir.\n\n## Bol tüketin\n- Yağlı et, balık, yumurta\n- Tereyağı, zeytinyağı, avokado\n- Yeşil yapraklı sebze\n\n## Yasak\n- Şeker, ekmek, makarna, pirinç, patates, meyve (çoğu)\n\n⚠ Tıbbi gözetim önerilir.'),

('if_16_8', 'Aralıklı Oruç (16:8)', '16 saat oruç, 8 saat yeme penceresi', 'Günün 16 saatini su, kahve, çay (kalorisiz) ile geçirir; 8 saatte tüm öğünler tüketilir.', 'weight', 'B',
 '{"carbs_pct":40,"protein_pct":30,"fat_pct":30,"eating_window_hours":8}'::jsonb,
 '{"avoid":["oruç saatlerinde kalorili her şey"],"limit":["yeme penceresinde kalori hedefini aşmamak"],"encourage":["bol su","yeşil çay","kara kahve","yeme penceresinde dengeli protein-karb-yağ"]}'::jsonb,
 '{"meals_per_day":2,"snacks":1,"notes":"Tipik pencere 12:00-20:00"}'::jsonb,
 ARRAY['kilo','bel çevresi','açlık glikozu','enerji'],
 ARRAY['gebelik-emzirme','Tip 1 diyabet','yeme bozukluğu öyküsü','18 yaş altı','düşük kilolu (BMI<18.5)'], false,
 ARRAY[]::text[], 40,
 'ARALIKLI ORUÇ 16:8: Yemekler 8 saatlik pencerede (örn: 12:00-20:00). Kalan 16 saat sadece su, kara kahve, sade çay. Yeme penceresinde günlük kalori hedefini 2-3 öğüne böl. Protein her öğünde olsun.',
 E'# Aralıklı Oruç (16:8)\n\nGünün **16 saatini oruçla, 8 saatini yeme penceresinde** geçirirsiniz.\n\n## Tipik pencere\n12:00 - 20:00 (kahvaltıyı atla)\n\n## Oruçta serbest\nSu, kara kahve, sade çay\n\n## Kaçının\nOruçta süt, şeker, kalorili içecek'),

('fodmap', 'Düşük FODMAP', 'IBS / huzursuz bağırsak için', '3 fazlı eliminasyon-yeniden tanıtma diyeti. Fermente edilebilir karbonhidratları kısıtlar.', 'medical', 'A',
 '{"carbs_pct":50,"protein_pct":20,"fat_pct":30,"notes":"Faz 1''de katı eliminasyon"}'::jsonb,
 '{"avoid_phase1":["soğan","sarımsak","buğday","süt-yoğurt","elma-armut-karpuz","baklagil","mantar","bal","balık olmayan deniz ürünleri"],"encourage":["pirinç","yulaf","kinoa","laktozsuz süt","muz","portakal","havuç","ıspanak","yumurta","et-balık-tavuk"]}'::jsonb,
 '{"meals_per_day":3,"snacks":2,"notes":"Faz 2''de tek tek besin tanıtılır"}'::jsonb,
 ARRAY['IBS semptom skoru','şişkinlik','dışkı düzeni','kilo'],
 ARRAY['aktif yeme bozukluğu','gebelik (uzun süre)'], true,
 ARRAY['Eliminasyon (2-6 hafta)','Yeniden tanıtma (6-8 hafta)','Kişiselleştirme (idame)'], 50,
 'DÜŞÜK FODMAP KURALLARI: Faz 1 (eliminasyon) — soğan, sarımsak, buğday, süt, elma, armut, karpuz, baklagil, bal YASAK. Pirinç, yulaf, laktozsuz süt, muz, portakal, havuç, yumurta, et serbest. Her öğünde porsiyon kontrolü. Faz 2''de besinleri tek tek tanıt.',
 E'# Düşük FODMAP Diyeti\n\nFermente edilebilir oligo-, di-, monosakkarit ve poliolleri kısıtlar. **IBS** için altın standart.\n\n## 3 Faz\n1. Eliminasyon (2-6 hafta)\n2. Yeniden tanıtma (6-8 hafta)\n3. Kişiselleştirme\n\n## Faz 1''de yasak\nSoğan, sarımsak, buğday, süt, elma, baklagil'),

('diyabetik_exchange', 'Diyabetik Mübadele Listeleri', 'Karbonhidrat sayımı ile glisemik kontrol', 'TDA/ADA mübadele listelerine göre besin grupları arasında değişim. Karbonhidrat sayımı esas.', 'medical', 'A',
 '{"carbs_pct":45,"protein_pct":20,"fat_pct":35,"notes":"Karb yüklemesi öğüne göre"}'::jsonb,
 '{"avoid":["şeker","şekerli içecek","beyaz un mamulleri"],"limit":["meyve (porsiyon kontrolü)","tahıl"],"encourage":["lifli sebze","tam tahıl","yağsız protein","sağlıklı yağ"]}'::jsonb,
 '{"meals_per_day":3,"snacks":3,"notes":"3 ana + 3 ara öğün, glisemik dalgalanma için"}'::jsonb,
 ARRAY['HbA1c','açlık glikozu','tokluk glikozu','kilo','LDL'],
 ARRAY['hipoglisemi farkındalığı kaybı (dikkat)'], true,
 ARRAY[]::text[], 60,
 'DİYABETİK MÜBADELE: Her öğün için karbonhidrat porsiyonu (15g = 1 değişim) belirle. Sabit zamanlı 3 ana + 3 ara öğün. Şeker, şekerli içecek, beyaz un YASAK. Lif > 25g/gün. İlaç/insülin uyumu için öğün karbı sabit kalsın.',
 E'# Diyabetik Mübadele Diyeti\n\nBesinleri **karbonhidrat eşdeğerlerine** göre değişim grupları olarak ele alır. 1 değişim = 15g karbonhidrat.\n\n## Sabit\n- 3 ana + 3 ara öğün\n- Her öğünde planlanmış karb miktarı\n\n## Yasak\nŞeker, şekerli içecek, beyaz un'),

('glutensiz', 'Glütensiz Diyet', 'Çölyak ve gluten duyarlılığı', 'Buğday, arpa, çavdar (ve içerikli her şey) kesinlikle yasak. Yulaf saf-glütensiz olmalı.', 'medical', 'A',
 '{"carbs_pct":50,"protein_pct":20,"fat_pct":30}'::jsonb,
 '{"avoid":["buğday","arpa","çavdar","bulgur","irmik","makarna","ekmek","bira"],"caution":["paket gıda (gizli gluten)","sos-bouillon","glütensiz işaretsiz yulaf"],"encourage":["pirinç","mısır","kinoa","karabuğday","patates","baklagil","et-balık-yumurta","sebze-meyve"]}'::jsonb,
 '{"meals_per_day":3,"snacks":2}'::jsonb,
 ARRAY['kilo','demir','B12','D vitamini','anti-tTG IgA (çölyakta)'],
 ARRAY[]::text[], true,
 ARRAY[]::text[], 70,
 'GLÜTENSİZ KURALLARI: Buğday, arpa, çavdar ve TÜREVLERİ (bulgur, irmik, makarna) YASAK. Paket etiketi MUTLAKA "glütensiz" sertifikalı olmalı. Çapraz bulaşmaya dikkat. Pirinç, kinoa, mısır, karabuğday, patates serbest. Lif eksikliğine karşı baklagil + sebze artır.',
 E'# Glütensiz Diyet\n\n**Çölyak hastaları için yaşam boyu zorunlu.**\n\n## Yasak\n- Buğday, arpa, çavdar (her formda)\n- Bulgur, irmik, makarna, ekmek, bira\n\n## Serbest\n- Pirinç, mısır, kinoa, karabuğday, patates\n- Et, balık, yumurta, sebze, meyve\n\n⚠ Etiket okuyun, çapraz bulaşmaya dikkat.'),

('renal', 'Renal Diyet', 'Kronik böbrek hastalığı için', 'Düşük protein, düşük potasyum, düşük fosfor, sodyum kısıtlı. KBH evresine göre özelleştirilir.', 'medical', 'A',
 '{"carbs_pct":55,"protein_pct":12,"fat_pct":33,"protein_g_per_kg":0.8,"sodium_mg_max":2000,"potassium_mg_max":2500,"phosphorus_mg_max":900}'::jsonb,
 '{"avoid":["muz","kavun","portakal","domates","patates","kuru meyve","kuruyemiş","koyu süt","çikolata","cola","işlenmiş gıda"],"limit":["et porsiyonu küçük","tuz yok","fosfat katkılı (E338-E452) yasak"],"encourage":["elma-armut","beyaz pirinç","beyaz ekmek","salatalık","biber","lahana"]}'::jsonb,
 '{"meals_per_day":3,"snacks":2,"notes":"Sıvı kısıtı evreye göre"}'::jsonb,
 ARRAY['eGFR','kreatinin','potasyum','fosfor','PTH','albumin','kilo'],
 ARRAY['gebelik (özelleşmiş takip)'], true,
 ARRAY['evre 1-2','evre 3','evre 4-5','diyaliz öncesi','diyaliz'], 80,
 'RENAL KURALLARI: Protein 0.6-0.8 g/kg (KBH evresine göre). Sodyum < 2000 mg. Potasyum < 2500 mg — muz, portakal, domates, patates YASAK. Fosfor < 900 mg — süt, peynir, kola, kuruyemiş YASAK. Fosfat katkılı işlenmiş gıdaları (E338-E452) ASLA önerme. Doktor takibi şart.',
 E'# Renal Diyet\n\nKronik böbrek hastalığında ilerlemeyi yavaşlatmak için **protein, potasyum, fosfor ve sodyum kısıtlamalı** beslenme.\n\n## Yasak/Sınırlı\n- Muz, portakal, kavun, domates, patates (potasyum)\n- Süt ürünleri çok, kola, kuruyemiş (fosfor)\n- Tuz, işlenmiş gıda (sodyum)\n\n⚠ Mutlaka nefrolog takibi gerekir.'),

('yuksek_protein', 'Yüksek Protein Diyeti', 'Sporcu, sarkopeni, kilo verirken kas koruma', '1.6-2.2 g/kg protein hedefi. Doygunluk ve termojenez avantajı.', 'weight', 'B',
 '{"carbs_pct":35,"protein_pct":35,"fat_pct":30,"protein_g_per_kg_min":1.6,"protein_g_per_kg_max":2.2}'::jsonb,
 '{"avoid":["şekerli içecek","trans yağ"],"limit":["işlenmiş karbonhidrat"],"encourage":["yağsız et","tavuk","balık","yumurta beyazı","yoğurt-süzme peynir","baklagil","whey protein"]}'::jsonb,
 '{"meals_per_day":4,"snacks":2,"notes":"Protein her öğüne yayılır (~25-40g)"}'::jsonb,
 ARRAY['kilo','vücut yağ %','kas kütlesi','kreatinin (böbrek sağlam ise)'],
 ARRAY['ileri KBH','karaciğer yetmezliği'], false,
 ARRAY[]::text[], 90,
 'YÜKSEK PROTEİN: Günlük protein 1.6-2.2 g/kg (örn: 70 kg → 112-154 g). Her öğüne 25-40g protein dağıt. Yağsız et, tavuk göğsü, balık, yumurta beyazı, süzme peynir, yoğurt, baklagil, whey öncelikli. Bol su (lif + sıvı) önemli.',
 E'# Yüksek Protein Diyeti\n\nKas korumak, kilo vermek ve doygunluk için **1.6-2.2 g/kg** protein.\n\n## Bol tüketin\n- Tavuk göğsü, balık, yumurta beyazı\n- Süzme peynir, yoğurt, whey\n- Baklagil\n\n## Strateji\nHer öğüne 25-40g protein'),

('volumetrik', 'Volumetrik Diyet (Rolls)', 'Doygunluk odaklı, düşük kalori yoğunluğu', 'Yüksek hacimli ama düşük kalorili besinler önceliklendirilir. Tabağın çoğu sebze-meyve-çorba.', 'weight', 'B',
 '{"carbs_pct":50,"protein_pct":25,"fat_pct":25,"calorie_density_target":"<1.5 kcal/g"}'::jsonb,
 '{"avoid":["yağlı atıştırmalık","kuruyemiş aşırı","tatlı"],"limit":["yağlı et","yüksek kalori yoğunluklu (>4 kcal/g)"],"encourage":["sebze (tabağın yarısı)","çorba (öğün başı)","meyve","tam tahıl","yağsız protein","yoğurt"]}'::jsonb,
 '{"meals_per_day":3,"snacks":2,"notes":"Her öğün önce sebze/çorba"}'::jsonb,
 ARRAY['kilo','bel çevresi','tokluk skoru'],
 ARRAY[]::text[], false,
 ARRAY[]::text[], 100,
 'VOLUMETRİK KURALLARI: Tabağın YARISI sebze + meyve. Öğün başında çorba/salata. Kalori yoğunluğu < 1.5 kcal/g hedefle. Kuruyemiş, yağ, tatlı sınırlı. Yüksek lifli karbonhidrat (yulaf, baklagil) öncelikli.',
 E'# Volumetrik Diyet\n\nBarbara Rolls''un geliştirdiği, **kalori yoğunluğu** kavramına dayalı program. Az kaloride çok hacim → uzun doygunluk.\n\n## Strateji\n- Tabağın yarısı sebze\n- Öğün başında çorba/salata\n- Sulu, lifli, hacimli besinleri seç'),

('tlc', 'TLC (Therapeutic Lifestyle Changes)', 'LDL kolesterol düşürmek için', 'Doymuş yağ <%7, kolesterol <200 mg, çözünür lif 10-25 g, bitki sterolleri 2g.', 'medical', 'A',
 '{"carbs_pct":55,"protein_pct":15,"fat_pct":30,"saturated_fat_pct_max":7,"cholesterol_mg_max":200}'::jsonb,
 '{"avoid":["trans yağ","kızartma"],"limit":["doymuş yağ <%7","yumurta sarısı (haftada 2-3)","tam yağlı süt","kırmızı et"],"encourage":["yulaf-arpa (beta-glukan)","baklagil","balık (omega-3)","fındık-badem","zeytinyağı","bitki steroli (margarin)"]}'::jsonb,
 '{"meals_per_day":3,"snacks":2}'::jsonb,
 ARRAY['LDL','HDL','trigliserid','kilo','bel çevresi'],
 ARRAY[]::text[], true,
 ARRAY[]::text[], 110,
 'TLC KURALLARI: Doymuş yağ toplam kalorinin %7''sinden az. Kolesterol < 200 mg/gün. Trans yağ tamamen yasak. Çözünür lif 10-25 g (yulaf, arpa, baklagil). Bitki sterolleri 2g (zenginleştirilmiş margarin). Haftada 2 kez yağlı balık.',
 E'# TLC Diyeti\n\n**T**herapeutic **L**ifestyle **C**hanges. NIH/NCEP tarafından **LDL kolesterol** düşürmek için tasarlandı.\n\n## Hedefler\n- Doymuş yağ < %7 kalori\n- Kolesterol < 200 mg/gün\n- Çözünür lif 10-25 g\n- Bitki sterolü 2 g\n\n## Bol tüketin\nYulaf, arpa, baklagil, yağlı balık'),

('mind', 'MIND Diyeti', 'Bilişsel sağlık ve demans önleme', 'Akdeniz + DASH karması. Yeşil yapraklı sebze, yaban mersini, balık, kuruyemiş, zeytinyağı vurgulu.', 'general', 'B',
 '{"carbs_pct":45,"protein_pct":20,"fat_pct":35}'::jsonb,
 '{"avoid":["kızartma","fast food","tatlı","kırmızı et (sınırlı)"],"limit":["tereyağı (<1 yemek kaşığı/gün)","peynir (haftada <1)","kızarmış yiyecek (haftada <1)"],"encourage":["yeşil yapraklı sebze (her gün)","diğer sebze (her gün)","yaban mersini (haftada 2)","kuruyemiş (her gün)","baklagil","tam tahıl","balık (haftada 1)","tavuk","zeytinyağı","kırmızı şarap (opsiyonel, 1 kadeh)"]}'::jsonb,
 '{"meals_per_day":3,"snacks":2}'::jsonb,
 ARRAY['bilişsel skor','kilo','LDL','kan basıncı'],
 ARRAY[]::text[], false,
 ARRAY[]::text[], 120,
 'MIND KURALLARI: Her gün yeşil yapraklı sebze (ıspanak, marul, lahana). Haftada 2 porsiyon yaban mersini/böğürtlen. Her gün kuruyemiş. Haftada en az 1 balık. Zeytinyağı tek yağ. Tereyağı, peynir, kızartma minimize.',
 E'# MIND Diyeti\n\n**M**editerranean-DASH **I**ntervention for **N**eurodegenerative **D**elay. Demans riskini düşürmek için tasarlandı.\n\n## Vurgulu\n- Yeşil yapraklı sebze (her gün)\n- Yaban mersini (haftada 2)\n- Kuruyemiş (her gün)\n- Balık (haftada 1+)\n\n## Sınırlı\nTereyağı, peynir, kızartma, fast food, tatlı')
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  short_description = EXCLUDED.short_description,
  description = EXCLUDED.description,
  category = EXCLUDED.category,
  evidence_level = EXCLUDED.evidence_level,
  default_macros = EXCLUDED.default_macros,
  restrictions = EXCLUDED.restrictions,
  meal_pattern = EXCLUDED.meal_pattern,
  monitoring_metrics = EXCLUDED.monitoring_metrics,
  contraindications = EXCLUDED.contraindications,
  ai_prompt_template = EXCLUDED.ai_prompt_template,
  educational_content = EXCLUDED.educational_content,
  phases = EXCLUDED.phases,
  medical_review_required = EXCLUDED.medical_review_required,
  display_order = EXCLUDED.display_order,
  updated_at = now();