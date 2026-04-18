-- =========================================================================
-- WATER LOGS
-- =========================================================================
CREATE TABLE public.water_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  log_date DATE NOT NULL DEFAULT CURRENT_DATE,
  glasses INTEGER NOT NULL DEFAULT 0 CHECK (glasses >= 0 AND glasses <= 50),
  goal_glasses INTEGER NOT NULL DEFAULT 8 CHECK (goal_glasses > 0 AND goal_glasses <= 50),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(client_id, log_date)
);
CREATE INDEX idx_water_logs_client_date ON public.water_logs(client_id, log_date DESC);
ALTER TABLE public.water_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Client manages own water logs" ON public.water_logs
  FOR ALL USING (EXISTS(SELECT 1 FROM public.clients c WHERE c.id = water_logs.client_id AND c.user_id = auth.uid()))
  WITH CHECK (EXISTS(SELECT 1 FROM public.clients c WHERE c.id = water_logs.client_id AND c.user_id = auth.uid()));
CREATE POLICY "Staff manages all water logs" ON public.water_logs
  FOR ALL USING (public.is_dietitian_or_admin(auth.uid()))
  WITH CHECK (public.is_dietitian_or_admin(auth.uid()));
CREATE TRIGGER update_water_logs_updated_at BEFORE UPDATE ON public.water_logs FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- =========================================================================
-- GOALS
-- =========================================================================
CREATE TYPE public.goal_status AS ENUM ('active', 'achieved', 'abandoned');
CREATE TYPE public.goal_type AS ENUM ('weight', 'waist', 'body_fat', 'water', 'steps', 'habit', 'custom');

CREATE TABLE public.goals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  goal_type public.goal_type NOT NULL DEFAULT 'custom',
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 200),
  description TEXT,
  start_value NUMERIC,
  target_value NUMERIC,
  unit TEXT,
  start_date DATE NOT NULL DEFAULT CURRENT_DATE,
  target_date DATE,
  status public.goal_status NOT NULL DEFAULT 'active',
  achieved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_goals_client ON public.goals(client_id, status);
ALTER TABLE public.goals ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Client manages own goals" ON public.goals
  FOR ALL USING (EXISTS(SELECT 1 FROM public.clients c WHERE c.id = goals.client_id AND c.user_id = auth.uid()))
  WITH CHECK (EXISTS(SELECT 1 FROM public.clients c WHERE c.id = goals.client_id AND c.user_id = auth.uid()));
CREATE POLICY "Staff manages all goals" ON public.goals
  FOR ALL USING (public.is_dietitian_or_admin(auth.uid()))
  WITH CHECK (public.is_dietitian_or_admin(auth.uid()));
CREATE TRIGGER update_goals_updated_at BEFORE UPDATE ON public.goals FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- =========================================================================
-- BADGES
-- =========================================================================
CREATE TABLE public.badges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT,
  icon TEXT,
  criteria JSONB NOT NULL DEFAULT '{}'::jsonb,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.badges ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone reads active badges" ON public.badges FOR SELECT USING (is_active = true);
CREATE POLICY "Staff manages badges" ON public.badges
  FOR ALL USING (public.is_dietitian_or_admin(auth.uid()))
  WITH CHECK (public.is_dietitian_or_admin(auth.uid()));

CREATE TABLE public.user_badges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  badge_id UUID NOT NULL REFERENCES public.badges(id) ON DELETE CASCADE,
  awarded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  notes TEXT,
  UNIQUE(client_id, badge_id)
);
CREATE INDEX idx_user_badges_client ON public.user_badges(client_id);
ALTER TABLE public.user_badges ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Client views own badges" ON public.user_badges
  FOR SELECT USING (EXISTS(SELECT 1 FROM public.clients c WHERE c.id = user_badges.client_id AND c.user_id = auth.uid()));
CREATE POLICY "Staff manages user badges" ON public.user_badges
  FOR ALL USING (public.is_dietitian_or_admin(auth.uid()))
  WITH CHECK (public.is_dietitian_or_admin(auth.uid()));

-- Seed initial badges
INSERT INTO public.badges (code, name, description, icon, display_order) VALUES
  ('first_step', 'İlk Adım', 'Profilinizi tamamladınız ve yolculuğunuza başladınız!', '🌱', 1),
  ('weight_lost_5kg', '5 kg Kaybı', 'Toplam 5 kg verdiniz!', '🏆', 2),
  ('weight_lost_10kg', '10 kg Kaybı', 'Toplam 10 kg verdiniz!', '🥇', 3),
  ('water_streak_7', '7 Gün Su Şampiyonu', '7 gün üst üste su hedefini tutturdunuz', '💧', 4),
  ('water_streak_30', '30 Gün Su Şampiyonu', '30 gün üst üste su hedefini tutturdunuz', '🌊', 5),
  ('food_log_7', '7 Gün Yemek Günlüğü', '7 gün üst üste yemek günlüğünüzü tuttunuz', '📔', 6),
  ('measurement_consistency', 'Ölçüm Tutkunu', 'Düzenli olarak ölçümlerinizi paylaşıyorsunuz', '📏', 7),
  ('goal_achieved', 'Hedefe Ulaştın', 'Belirlediğiniz bir hedefe ulaştınız!', '🎯', 8);

-- =========================================================================
-- MESSAGES (Realtime chat)
-- =========================================================================
CREATE TABLE public.messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL,
  sender_role TEXT NOT NULL CHECK (sender_role IN ('client', 'dietitian')),
  content TEXT NOT NULL CHECK (char_length(content) BETWEEN 1 AND 5000),
  attachment_url TEXT,
  attachment_type TEXT,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_messages_client_created ON public.messages(client_id, created_at DESC);

ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages REPLICA IDENTITY FULL;
ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;

CREATE POLICY "Client reads own thread" ON public.messages
  FOR SELECT USING (EXISTS(SELECT 1 FROM public.clients c WHERE c.id = messages.client_id AND c.user_id = auth.uid()));
CREATE POLICY "Client sends own messages" ON public.messages
  FOR INSERT WITH CHECK (
    sender_id = auth.uid() AND sender_role = 'client'
    AND EXISTS(SELECT 1 FROM public.clients c WHERE c.id = messages.client_id AND c.user_id = auth.uid())
  );
CREATE POLICY "Client marks messages read" ON public.messages
  FOR UPDATE USING (EXISTS(SELECT 1 FROM public.clients c WHERE c.id = messages.client_id AND c.user_id = auth.uid()));
CREATE POLICY "Staff reads all messages" ON public.messages
  FOR SELECT USING (public.is_dietitian_or_admin(auth.uid()));
CREATE POLICY "Staff sends messages" ON public.messages
  FOR INSERT WITH CHECK (
    public.is_dietitian_or_admin(auth.uid())
    AND sender_id = auth.uid() AND sender_role = 'dietitian'
  );
CREATE POLICY "Staff updates messages" ON public.messages
  FOR UPDATE USING (public.is_dietitian_or_admin(auth.uid()));

-- =========================================================================
-- FOOD LOGS
-- =========================================================================
CREATE TYPE public.meal_type AS ENUM ('breakfast', 'morning_snack', 'lunch', 'afternoon_snack', 'dinner', 'evening_snack');

CREATE TABLE public.food_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  log_date DATE NOT NULL DEFAULT CURRENT_DATE,
  meal_type public.meal_type NOT NULL DEFAULT 'lunch',
  description TEXT,
  photo_url TEXT,
  calories INTEGER CHECK (calories >= 0 AND calories <= 10000),
  protein_g NUMERIC CHECK (protein_g >= 0 AND protein_g <= 1000),
  carbs_g NUMERIC CHECK (carbs_g >= 0 AND carbs_g <= 2000),
  fat_g NUMERIC CHECK (fat_g >= 0 AND fat_g <= 1000),
  ai_analyzed BOOLEAN NOT NULL DEFAULT false,
  ai_confidence NUMERIC,
  dietitian_comment TEXT,
  dietitian_commented_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_food_logs_client_date ON public.food_logs(client_id, log_date DESC);
ALTER TABLE public.food_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Client manages own food logs" ON public.food_logs
  FOR ALL USING (EXISTS(SELECT 1 FROM public.clients c WHERE c.id = food_logs.client_id AND c.user_id = auth.uid()))
  WITH CHECK (EXISTS(SELECT 1 FROM public.clients c WHERE c.id = food_logs.client_id AND c.user_id = auth.uid()));
CREATE POLICY "Staff manages all food logs" ON public.food_logs
  FOR ALL USING (public.is_dietitian_or_admin(auth.uid()))
  WITH CHECK (public.is_dietitian_or_admin(auth.uid()));
CREATE TRIGGER update_food_logs_updated_at BEFORE UPDATE ON public.food_logs FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- =========================================================================
-- STORAGE BUCKETS
-- =========================================================================
INSERT INTO storage.buckets (id, name, public) VALUES ('food-photos', 'food-photos', false) ON CONFLICT DO NOTHING;
INSERT INTO storage.buckets (id, name, public) VALUES ('chat-attachments', 'chat-attachments', false) ON CONFLICT DO NOTHING;

-- food-photos: clients upload to {auth.uid}/...; staff has full access
CREATE POLICY "Users upload own food photos" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'food-photos' AND auth.uid()::text = (storage.foldername(name))[1]);
CREATE POLICY "Users read own food photos" ON storage.objects
  FOR SELECT USING (bucket_id = 'food-photos' AND auth.uid()::text = (storage.foldername(name))[1]);
CREATE POLICY "Users delete own food photos" ON storage.objects
  FOR DELETE USING (bucket_id = 'food-photos' AND auth.uid()::text = (storage.foldername(name))[1]);
CREATE POLICY "Staff manages all food photos" ON storage.objects
  FOR ALL USING (bucket_id = 'food-photos' AND public.is_dietitian_or_admin(auth.uid()))
  WITH CHECK (bucket_id = 'food-photos' AND public.is_dietitian_or_admin(auth.uid()));

-- chat-attachments: same pattern
CREATE POLICY "Users upload own chat attachments" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'chat-attachments' AND auth.uid()::text = (storage.foldername(name))[1]);
CREATE POLICY "Users read own chat attachments" ON storage.objects
  FOR SELECT USING (bucket_id = 'chat-attachments' AND auth.uid()::text = (storage.foldername(name))[1]);
CREATE POLICY "Staff manages all chat attachments" ON storage.objects
  FOR ALL USING (bucket_id = 'chat-attachments' AND public.is_dietitian_or_admin(auth.uid()))
  WITH CHECK (bucket_id = 'chat-attachments' AND public.is_dietitian_or_admin(auth.uid()));