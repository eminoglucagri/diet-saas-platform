
-- ============ ENUMS ============
CREATE TYPE public.app_role AS ENUM ('super_admin', 'dietitian', 'client');
CREATE TYPE public.appointment_type AS ENUM ('online', 'in_person');
CREATE TYPE public.appointment_status AS ENUM ('pending', 'confirmed', 'completed', 'cancelled');
CREATE TYPE public.post_status AS ENUM ('draft', 'published', 'scheduled');
CREATE TYPE public.gender_type AS ENUM ('male', 'female', 'other', 'prefer_not_to_say');

-- ============ UPDATED_AT TRIGGER FN ============
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$ LANGUAGE plpgsql SET search_path = public;

-- ============ PROFILES ============
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT,
  full_name TEXT,
  phone TEXT,
  avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER trg_profiles_updated BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============ USER ROLES (separate, critical for security) ============
CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role app_role NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role app_role)
RETURNS BOOLEAN
LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;

CREATE OR REPLACE FUNCTION public.is_dietitian_or_admin(_user_id UUID)
RETURNS BOOLEAN
LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role IN ('dietitian','super_admin'))
$$;

-- ============ HANDLE NEW USER TRIGGER ============
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (user_id, email, full_name)
  VALUES (NEW.id, NEW.email, COALESCE(NEW.raw_user_meta_data->>'full_name', ''));
  -- Default role: client. First user becomes super_admin.
  IF (SELECT COUNT(*) FROM auth.users) = 1 THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'super_admin');
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'dietitian');
  ELSE
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'client');
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Profile policies
CREATE POLICY "Profiles viewable by self or staff" ON public.profiles
  FOR SELECT USING (auth.uid() = user_id OR public.is_dietitian_or_admin(auth.uid()));
CREATE POLICY "Users update own profile" ON public.profiles
  FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users insert own profile" ON public.profiles
  FOR INSERT WITH CHECK (auth.uid() = user_id);

-- User_roles policies
CREATE POLICY "Users view own roles" ON public.user_roles
  FOR SELECT USING (auth.uid() = user_id OR public.has_role(auth.uid(),'super_admin'));
CREATE POLICY "Super admin manages roles" ON public.user_roles
  FOR ALL USING (public.has_role(auth.uid(),'super_admin'))
  WITH CHECK (public.has_role(auth.uid(),'super_admin'));

-- ============ SITE SETTINGS (single row) ============
CREATE TABLE public.site_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  site_name TEXT NOT NULL DEFAULT 'NutriPro',
  tagline TEXT DEFAULT 'Sağlıklı yaşamın profesyonel rehberi',
  logo_url TEXT,
  hero_image_url TEXT,
  about_text TEXT,
  about_image_url TEXT,
  phone TEXT,
  whatsapp TEXT,
  email TEXT,
  address TEXT,
  instagram TEXT,
  facebook TEXT,
  youtube TEXT,
  linkedin TEXT,
  kvkk_text TEXT,
  cookie_text TEXT,
  active_theme TEXT NOT NULL DEFAULT 'modern-klinik',
  meta_title TEXT,
  meta_description TEXT,
  google_analytics_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER trg_settings_updated BEFORE UPDATE ON public.site_settings
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE POLICY "Anyone can read settings" ON public.site_settings FOR SELECT USING (true);
CREATE POLICY "Staff can update settings" ON public.site_settings FOR UPDATE
  USING (public.is_dietitian_or_admin(auth.uid()));
CREATE POLICY "Staff can insert settings" ON public.site_settings FOR INSERT
  WITH CHECK (public.is_dietitian_or_admin(auth.uid()));

-- ============ BLOG POSTS ============
CREATE TABLE public.blog_posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  excerpt TEXT,
  content TEXT NOT NULL,
  cover_image_url TEXT,
  category TEXT,
  tags TEXT[] DEFAULT '{}',
  status post_status NOT NULL DEFAULT 'draft',
  published_at TIMESTAMPTZ,
  meta_title TEXT,
  meta_description TEXT,
  reading_time INT,
  view_count INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.blog_posts ENABLE ROW LEVEL SECURITY;
CREATE INDEX idx_blog_status_pub ON public.blog_posts(status, published_at DESC);
CREATE INDEX idx_blog_slug ON public.blog_posts(slug);
CREATE TRIGGER trg_blog_updated BEFORE UPDATE ON public.blog_posts
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE POLICY "Public reads published" ON public.blog_posts FOR SELECT
  USING (status = 'published' AND published_at <= now());
CREATE POLICY "Staff sees all posts" ON public.blog_posts FOR SELECT
  USING (public.is_dietitian_or_admin(auth.uid()));
CREATE POLICY "Staff manages posts" ON public.blog_posts FOR ALL
  USING (public.is_dietitian_or_admin(auth.uid()))
  WITH CHECK (public.is_dietitian_or_admin(auth.uid()));

-- ============ CLIENTS (danışanlar) ============
CREATE TABLE public.clients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  full_name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  birth_date DATE,
  gender gender_type,
  height_cm NUMERIC(5,1),
  goal TEXT,
  activity_level TEXT,
  allergies TEXT[],
  health_conditions TEXT[],
  medications TEXT,
  dietary_preferences TEXT[],
  notes TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER trg_clients_updated BEFORE UPDATE ON public.clients
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE POLICY "Staff manages clients" ON public.clients FOR ALL
  USING (public.is_dietitian_or_admin(auth.uid()))
  WITH CHECK (public.is_dietitian_or_admin(auth.uid()));
CREATE POLICY "Client sees own record" ON public.clients FOR SELECT
  USING (auth.uid() = user_id);

-- ============ MEASUREMENTS ============
CREATE TABLE public.measurements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  measured_at DATE NOT NULL DEFAULT CURRENT_DATE,
  weight_kg NUMERIC(5,2),
  body_fat_pct NUMERIC(5,2),
  muscle_mass_kg NUMERIC(5,2),
  waist_cm NUMERIC(5,1),
  hip_cm NUMERIC(5,1),
  chest_cm NUMERIC(5,1),
  arm_cm NUMERIC(5,1),
  thigh_cm NUMERIC(5,1),
  bmi NUMERIC(5,2),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.measurements ENABLE ROW LEVEL SECURITY;
CREATE INDEX idx_measurements_client_date ON public.measurements(client_id, measured_at DESC);

CREATE POLICY "Staff manages measurements" ON public.measurements FOR ALL
  USING (public.is_dietitian_or_admin(auth.uid()))
  WITH CHECK (public.is_dietitian_or_admin(auth.uid()));
CREATE POLICY "Client views own measurements" ON public.measurements FOR SELECT
  USING (EXISTS (SELECT 1 FROM public.clients c WHERE c.id = client_id AND c.user_id = auth.uid()));

-- ============ CLIENT FILES ============
CREATE TABLE public.client_files (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL,
  file_path TEXT NOT NULL,
  file_type TEXT,
  description TEXT,
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.client_files ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff manages client files" ON public.client_files FOR ALL
  USING (public.is_dietitian_or_admin(auth.uid()))
  WITH CHECK (public.is_dietitian_or_admin(auth.uid()));
CREATE POLICY "Client views own files" ON public.client_files FOR SELECT
  USING (EXISTS (SELECT 1 FROM public.clients c WHERE c.id = client_id AND c.user_id = auth.uid()));

-- ============ SESSION NOTES ============
CREATE TABLE public.session_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  session_date DATE NOT NULL DEFAULT CURRENT_DATE,
  title TEXT,
  content TEXT NOT NULL,
  is_private BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.session_notes ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER trg_session_notes_updated BEFORE UPDATE ON public.session_notes
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE POLICY "Staff manages session notes" ON public.session_notes FOR ALL
  USING (public.is_dietitian_or_admin(auth.uid()))
  WITH CHECK (public.is_dietitian_or_admin(auth.uid()));
CREATE POLICY "Client views own non-private notes" ON public.session_notes FOR SELECT
  USING (NOT is_private AND EXISTS (SELECT 1 FROM public.clients c WHERE c.id = client_id AND c.user_id = auth.uid()));

-- ============ AVAILABILITY ============
CREATE TABLE public.availability (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  day_of_week INT NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.availability ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone reads availability" ON public.availability FOR SELECT USING (true);
CREATE POLICY "Staff manages availability" ON public.availability FOR ALL
  USING (public.is_dietitian_or_admin(auth.uid()))
  WITH CHECK (public.is_dietitian_or_admin(auth.uid()));

-- ============ APPOINTMENTS ============
CREATE TABLE public.appointments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID REFERENCES public.clients(id) ON DELETE SET NULL,
  client_name TEXT NOT NULL,
  client_email TEXT,
  client_phone TEXT,
  appointment_date DATE NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  type appointment_type NOT NULL DEFAULT 'in_person',
  status appointment_status NOT NULL DEFAULT 'pending',
  notes TEXT,
  meeting_link TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;
CREATE INDEX idx_appointments_date ON public.appointments(appointment_date, start_time);
CREATE TRIGGER trg_appointments_updated BEFORE UPDATE ON public.appointments
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE POLICY "Staff manages appointments" ON public.appointments FOR ALL
  USING (public.is_dietitian_or_admin(auth.uid()))
  WITH CHECK (public.is_dietitian_or_admin(auth.uid()));
CREATE POLICY "Client views own appointments" ON public.appointments FOR SELECT
  USING (EXISTS (SELECT 1 FROM public.clients c WHERE c.id = client_id AND c.user_id = auth.uid()));
CREATE POLICY "Anyone can request appointment" ON public.appointments FOR INSERT
  WITH CHECK (status = 'pending');

-- ============ DIET PLANS ============
CREATE TABLE public.diet_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  daily_calorie_target INT,
  protein_g INT,
  carbs_g INT,
  fat_g INT,
  start_date DATE,
  end_date DATE,
  plan_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  ai_generated BOOLEAN NOT NULL DEFAULT false,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.diet_plans ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER trg_diet_plans_updated BEFORE UPDATE ON public.diet_plans
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE POLICY "Staff manages diet plans" ON public.diet_plans FOR ALL
  USING (public.is_dietitian_or_admin(auth.uid()))
  WITH CHECK (public.is_dietitian_or_admin(auth.uid()));
CREATE POLICY "Client views own diet plans" ON public.diet_plans FOR SELECT
  USING (EXISTS (SELECT 1 FROM public.clients c WHERE c.id = client_id AND c.user_id = auth.uid()));

-- ============ RECIPES ============
CREATE TABLE public.recipes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  description TEXT,
  ingredients JSONB NOT NULL DEFAULT '[]'::jsonb,
  instructions TEXT,
  prep_time_min INT,
  cook_time_min INT,
  servings INT DEFAULT 1,
  calories_per_serving INT,
  protein_g NUMERIC(6,2),
  carbs_g NUMERIC(6,2),
  fat_g NUMERIC(6,2),
  category TEXT,
  tags TEXT[],
  image_url TEXT,
  is_public BOOLEAN NOT NULL DEFAULT false,
  ai_generated BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.recipes ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER trg_recipes_updated BEFORE UPDATE ON public.recipes
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE POLICY "Public reads public recipes" ON public.recipes FOR SELECT USING (is_public = true);
CREATE POLICY "Staff manages recipes" ON public.recipes FOR ALL
  USING (public.is_dietitian_or_admin(auth.uid()))
  WITH CHECK (public.is_dietitian_or_admin(auth.uid()));

-- ============ KVKK CONSENTS (legal proof) ============
CREATE TABLE public.kvkk_consents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT,
  full_name TEXT,
  consent_type TEXT NOT NULL,
  consent_text_version TEXT NOT NULL DEFAULT 'v1.0',
  ip_address TEXT,
  user_agent TEXT,
  granted BOOLEAN NOT NULL DEFAULT true,
  related_entity TEXT,
  related_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.kvkk_consents ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone records consent" ON public.kvkk_consents FOR INSERT WITH CHECK (true);
CREATE POLICY "Staff reads consents" ON public.kvkk_consents FOR SELECT
  USING (public.is_dietitian_or_admin(auth.uid()));

-- ============ COOKIE CONSENTS ============
CREATE TABLE public.cookie_consents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id TEXT,
  necessary BOOLEAN NOT NULL DEFAULT true,
  analytics BOOLEAN NOT NULL DEFAULT false,
  marketing BOOLEAN NOT NULL DEFAULT false,
  ip_address TEXT,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.cookie_consents ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone records cookie consent" ON public.cookie_consents FOR INSERT WITH CHECK (true);
CREATE POLICY "Staff reads cookie consents" ON public.cookie_consents FOR SELECT
  USING (public.is_dietitian_or_admin(auth.uid()));

-- ============ CONTACT SUBMISSIONS ============
CREATE TABLE public.contact_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  subject TEXT,
  message TEXT NOT NULL,
  kvkk_consent BOOLEAN NOT NULL DEFAULT false,
  ip_address TEXT,
  is_read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.contact_submissions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone submits contact" ON public.contact_submissions FOR INSERT WITH CHECK (true);
CREATE POLICY "Staff manages submissions" ON public.contact_submissions FOR ALL
  USING (public.is_dietitian_or_admin(auth.uid()))
  WITH CHECK (public.is_dietitian_or_admin(auth.uid()));

-- ============ STORAGE BUCKETS ============
INSERT INTO storage.buckets (id, name, public) VALUES
  ('site-assets', 'site-assets', true),
  ('blog-images', 'blog-images', true),
  ('client-files', 'client-files', false),
  ('avatars', 'avatars', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Public reads site-assets" ON storage.objects FOR SELECT USING (bucket_id = 'site-assets');
CREATE POLICY "Staff manages site-assets" ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'site-assets' AND public.is_dietitian_or_admin(auth.uid()));
CREATE POLICY "Staff updates site-assets" ON storage.objects FOR UPDATE
  USING (bucket_id = 'site-assets' AND public.is_dietitian_or_admin(auth.uid()));
CREATE POLICY "Staff deletes site-assets" ON storage.objects FOR DELETE
  USING (bucket_id = 'site-assets' AND public.is_dietitian_or_admin(auth.uid()));

CREATE POLICY "Public reads blog-images" ON storage.objects FOR SELECT USING (bucket_id = 'blog-images');
CREATE POLICY "Staff manages blog-images" ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'blog-images' AND public.is_dietitian_or_admin(auth.uid()));
CREATE POLICY "Staff updates blog-images" ON storage.objects FOR UPDATE
  USING (bucket_id = 'blog-images' AND public.is_dietitian_or_admin(auth.uid()));
CREATE POLICY "Staff deletes blog-images" ON storage.objects FOR DELETE
  USING (bucket_id = 'blog-images' AND public.is_dietitian_or_admin(auth.uid()));

CREATE POLICY "Staff reads client-files" ON storage.objects FOR SELECT
  USING (bucket_id = 'client-files' AND public.is_dietitian_or_admin(auth.uid()));
CREATE POLICY "Staff uploads client-files" ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'client-files' AND public.is_dietitian_or_admin(auth.uid()));
CREATE POLICY "Staff updates client-files" ON storage.objects FOR UPDATE
  USING (bucket_id = 'client-files' AND public.is_dietitian_or_admin(auth.uid()));
CREATE POLICY "Staff deletes client-files" ON storage.objects FOR DELETE
  USING (bucket_id = 'client-files' AND public.is_dietitian_or_admin(auth.uid()));

CREATE POLICY "Public reads avatars" ON storage.objects FOR SELECT USING (bucket_id = 'avatars');
CREATE POLICY "Users upload own avatar" ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'avatars' AND auth.uid()::text = (storage.foldername(name))[1]);
CREATE POLICY "Users update own avatar" ON storage.objects FOR UPDATE
  USING (bucket_id = 'avatars' AND auth.uid()::text = (storage.foldername(name))[1]);

-- ============ SEED DEFAULT SETTINGS ============
INSERT INTO public.site_settings (
  site_name, tagline, about_text, phone, email, whatsapp,
  kvkk_text, cookie_text, active_theme, meta_title, meta_description
) VALUES (
  'NutriPro',
  'Sağlıklı yaşamın profesyonel rehberi',
  'Uzman diyetisyen olarak bilimsel temelli, kişiye özel beslenme programları sunuyorum. Sağlıklı yaşam yolculuğunuzda yanınızdayım.',
  '+90 555 000 00 00',
  'info@nutripro.com.tr',
  '+90 555 000 00 00',
  'KVKK kapsamında kişisel verileriniz, randevu ve danışmanlık hizmetlerimizin sunulması amacıyla işlenmektedir. Detaylı bilgi için Aydınlatma Metnimizi inceleyiniz.',
  'Sitemiz, deneyiminizi iyileştirmek için çerezler kullanır. Tercihlerinizi yönetebilirsiniz.',
  'modern-klinik',
  'NutriPro — Uzman Diyetisyen',
  'Uzman diyetisyen kişiselleştirilmiş beslenme programları, online ve yüz yüze danışmanlık hizmetleri sunar.'
);
