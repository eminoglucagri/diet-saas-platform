-- ============================================
-- 1. ENUM: diet_plan_status
-- ============================================
DO $$ BEGIN
  CREATE TYPE public.diet_plan_status AS ENUM ('active', 'paused', 'archived');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- ============================================
-- 2. diet_plans tablosuna kolonlar
-- ============================================
ALTER TABLE public.diet_plans
  ADD COLUMN IF NOT EXISTS adaptive_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS weekly_adaptive_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS status public.diet_plan_status NOT NULL DEFAULT 'active';

-- ============================================
-- 3. daily_meal_schedule
-- ============================================
CREATE TABLE IF NOT EXISTS public.daily_meal_schedule (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  plan_id uuid NOT NULL REFERENCES public.diet_plans(id) ON DELETE CASCADE,
  schedule_date date NOT NULL,
  meal_index integer NOT NULL,
  meal_type public.meal_type NOT NULL,
  planned_name text,
  planned_kcal numeric,
  planned_protein_g numeric,
  planned_carbs_g numeric,
  planned_fat_g numeric,
  status text NOT NULL DEFAULT 'planned' CHECK (status IN ('planned','completed','deviated','skipped','unknown')),
  actual_kcal numeric,
  actual_protein_g numeric,
  actual_carbs_g numeric,
  actual_fat_g numeric,
  food_log_id uuid,
  adapted boolean NOT NULL DEFAULT false,
  adapted_from_kcal numeric,
  adaptation_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (client_id, schedule_date, meal_index)
);

CREATE INDEX IF NOT EXISTS idx_dms_client_date ON public.daily_meal_schedule(client_id, schedule_date);
CREATE INDEX IF NOT EXISTS idx_dms_plan ON public.daily_meal_schedule(plan_id);
CREATE INDEX IF NOT EXISTS idx_dms_status ON public.daily_meal_schedule(status);

ALTER TABLE public.daily_meal_schedule ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Client views own schedule" ON public.daily_meal_schedule
  FOR SELECT USING (EXISTS (SELECT 1 FROM public.clients c WHERE c.id = client_id AND c.user_id = auth.uid()));
CREATE POLICY "Client updates own schedule" ON public.daily_meal_schedule
  FOR UPDATE USING (EXISTS (SELECT 1 FROM public.clients c WHERE c.id = client_id AND c.user_id = auth.uid()));
CREATE POLICY "Staff manages all schedule" ON public.daily_meal_schedule
  FOR ALL USING (public.is_dietitian_or_admin(auth.uid()))
  WITH CHECK (public.is_dietitian_or_admin(auth.uid()));

CREATE TRIGGER trg_dms_updated_at BEFORE UPDATE ON public.daily_meal_schedule
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============================================
-- 4. food_logs.schedule_id
-- ============================================
ALTER TABLE public.food_logs
  ADD COLUMN IF NOT EXISTS schedule_id uuid REFERENCES public.daily_meal_schedule(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_food_logs_schedule ON public.food_logs(schedule_id);

-- ============================================
-- 5. meal_compliance_events
-- ============================================
CREATE TABLE IF NOT EXISTS public.meal_compliance_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  schedule_id uuid REFERENCES public.daily_meal_schedule(id) ON DELETE CASCADE,
  event_type text NOT NULL CHECK (event_type IN ('followed','deviated','skipped','adapted','unknown')),
  deviation_kcal numeric,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_mce_client_date ON public.meal_compliance_events(client_id, created_at);

ALTER TABLE public.meal_compliance_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Client views own events" ON public.meal_compliance_events
  FOR SELECT USING (EXISTS (SELECT 1 FROM public.clients c WHERE c.id = client_id AND c.user_id = auth.uid()));
CREATE POLICY "Client inserts own events" ON public.meal_compliance_events
  FOR INSERT WITH CHECK (EXISTS (SELECT 1 FROM public.clients c WHERE c.id = client_id AND c.user_id = auth.uid()));
CREATE POLICY "Staff manages events" ON public.meal_compliance_events
  FOR ALL USING (public.is_dietitian_or_admin(auth.uid()))
  WITH CHECK (public.is_dietitian_or_admin(auth.uid()));

-- ============================================
-- 6. daily_compliance_summary
-- ============================================
CREATE TABLE IF NOT EXISTS public.daily_compliance_summary (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  plan_id uuid REFERENCES public.diet_plans(id) ON DELETE SET NULL,
  summary_date date NOT NULL,
  total_planned_kcal numeric,
  total_actual_kcal numeric,
  deviation_kcal numeric,
  compliance_pct numeric,
  meals_total integer NOT NULL DEFAULT 0,
  meals_followed integer NOT NULL DEFAULT 0,
  meals_deviated integer NOT NULL DEFAULT 0,
  meals_skipped integer NOT NULL DEFAULT 0,
  meals_logged integer NOT NULL DEFAULT 0,
  engagement_status text NOT NULL DEFAULT 'silent' CHECK (engagement_status IN ('engaged','partial','silent')),
  silent_days_streak integer NOT NULL DEFAULT 0,
  streak_day_number integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (client_id, summary_date)
);

CREATE INDEX IF NOT EXISTS idx_dcs_client_date ON public.daily_compliance_summary(client_id, summary_date DESC);

ALTER TABLE public.daily_compliance_summary ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Client views own daily summary" ON public.daily_compliance_summary
  FOR SELECT USING (EXISTS (SELECT 1 FROM public.clients c WHERE c.id = client_id AND c.user_id = auth.uid()));
CREATE POLICY "Staff manages daily summary" ON public.daily_compliance_summary
  FOR ALL USING (public.is_dietitian_or_admin(auth.uid()))
  WITH CHECK (public.is_dietitian_or_admin(auth.uid()));

CREATE TRIGGER trg_dcs_updated_at BEFORE UPDATE ON public.daily_compliance_summary
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============================================
-- 7. weekly_compliance_summary
-- ============================================
CREATE TABLE IF NOT EXISTS public.weekly_compliance_summary (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  plan_id uuid REFERENCES public.diet_plans(id) ON DELETE SET NULL,
  week_start date NOT NULL,
  total_planned_kcal numeric,
  total_actual_kcal numeric,
  weekly_deviation_kcal numeric,
  compliance_pct numeric,
  engaged_days integer NOT NULL DEFAULT 0,
  partial_days integer NOT NULL DEFAULT 0,
  silent_days integer NOT NULL DEFAULT 0,
  adapted_for_next_week boolean NOT NULL DEFAULT false,
  adaptation_notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (client_id, week_start)
);

CREATE INDEX IF NOT EXISTS idx_wcs_client_week ON public.weekly_compliance_summary(client_id, week_start DESC);

ALTER TABLE public.weekly_compliance_summary ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Client views own weekly summary" ON public.weekly_compliance_summary
  FOR SELECT USING (EXISTS (SELECT 1 FROM public.clients c WHERE c.id = client_id AND c.user_id = auth.uid()));
CREATE POLICY "Staff manages weekly summary" ON public.weekly_compliance_summary
  FOR ALL USING (public.is_dietitian_or_admin(auth.uid()))
  WITH CHECK (public.is_dietitian_or_admin(auth.uid()));

CREATE TRIGGER trg_wcs_updated_at BEFORE UPDATE ON public.weekly_compliance_summary
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============================================
-- 8. Yeni rozetler
-- ============================================
INSERT INTO public.badges (code, name, description, icon, display_order, is_active, criteria) VALUES
  ('perfect_day', 'Mükemmel Gün', 'Bir günde tüm öğünleri planına %100 uyumlu tamamladın', '🌟', 100, true, '{"type":"daily_compliance","threshold":100}'::jsonb),
  ('compliance_streak_7', '7 Gün Uyum Serisi', '7 gün üst üste %80+ uyum sağladın', '🔥', 110, true, '{"type":"weekly_streak","days":7,"threshold":80}'::jsonb),
  ('photo_logger_30', 'Fotoğraf Şampiyonu', '30 öğünü fotoğraflı olarak logladın', '📸', 120, true, '{"type":"photo_count","count":30}'::jsonb),
  ('quick_recovery', 'Hızlı Toparlanma', 'Bir öğünü atladıktan sonra adapte planı uyguladın', '💪', 130, true, '{"type":"recovery"}'::jsonb),
  ('perfect_week', 'Mükemmel Hafta', 'Bir haftada %90+ uyum sağladın', '🏆', 140, true, '{"type":"weekly_compliance","threshold":90}'::jsonb),
  ('comeback_week', 'Geri Dönüş', 'Önceki hafta <%60 uyumdayken bu hafta >%80 yaptın', '🚀', 150, true, '{"type":"comeback"}'::jsonb)
ON CONFLICT (code) DO NOTHING;