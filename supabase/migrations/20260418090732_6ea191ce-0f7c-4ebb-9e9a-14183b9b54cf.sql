-- ============================================================
-- Faz 1: Lead Generation & Pazarlama altyapısı
-- ============================================================

-- 1) assessment_submissions — Ücretsiz ön değerlendirme formu
CREATE TABLE public.assessment_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL,
  email text NOT NULL,
  phone text,
  age integer,
  gender public.gender_type,
  height_cm numeric,
  weight_kg numeric,
  goal text,
  activity_level text,
  health_conditions text[],
  allergies text[],
  notes text,
  kvkk_consent boolean NOT NULL DEFAULT false,
  ip_address text,
  is_read boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'new',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.assessment_submissions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can submit assessment"
  ON public.assessment_submissions
  FOR INSERT
  WITH CHECK (
    char_length(full_name) BETWEEN 1 AND 200
    AND char_length(email) BETWEEN 3 AND 320
    AND kvkk_consent = true
    AND is_read = false
  );

CREATE POLICY "Staff manages assessments"
  ON public.assessment_submissions
  FOR ALL
  USING (public.is_dietitian_or_admin(auth.uid()))
  WITH CHECK (public.is_dietitian_or_admin(auth.uid()));

CREATE TRIGGER trg_assessment_submissions_updated_at
  BEFORE UPDATE ON public.assessment_submissions
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX idx_assessment_submissions_created_at
  ON public.assessment_submissions (created_at DESC);

-- 2) success_stories — Müşteri başarı hikayeleri (öncesi/sonrası)
CREATE TABLE public.success_stories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  client_display_name text,
  story text,
  before_image_url text,
  after_image_url text,
  weight_lost_kg numeric,
  duration_weeks integer,
  consent_granted boolean NOT NULL DEFAULT false,
  is_published boolean NOT NULL DEFAULT false,
  display_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.success_stories ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public reads published stories"
  ON public.success_stories
  FOR SELECT
  USING (is_published = true AND consent_granted = true);

CREATE POLICY "Staff manages stories"
  ON public.success_stories
  FOR ALL
  USING (public.is_dietitian_or_admin(auth.uid()))
  WITH CHECK (public.is_dietitian_or_admin(auth.uid()));

CREATE TRIGGER trg_success_stories_updated_at
  BEFORE UPDATE ON public.success_stories
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX idx_success_stories_published
  ON public.success_stories (is_published, display_order);

-- 3) certificates — Diyetisyen sertifika & diploma vitrini
CREATE TABLE public.certificates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  institution text,
  year integer,
  image_url text,
  description text,
  display_order integer NOT NULL DEFAULT 0,
  is_visible boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.certificates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public reads visible certificates"
  ON public.certificates
  FOR SELECT
  USING (is_visible = true);

CREATE POLICY "Staff manages certificates"
  ON public.certificates
  FOR ALL
  USING (public.is_dietitian_or_admin(auth.uid()))
  WITH CHECK (public.is_dietitian_or_admin(auth.uid()));

CREATE TRIGGER trg_certificates_updated_at
  BEFORE UPDATE ON public.certificates
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX idx_certificates_visible
  ON public.certificates (is_visible, display_order);

-- 4) Storage buckets — public okuma, sadece staff yazma
INSERT INTO storage.buckets (id, name, public)
VALUES ('success-stories', 'success-stories', true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.buckets (id, name, public)
VALUES ('certificates', 'certificates', true)
ON CONFLICT (id) DO NOTHING;

-- Public read
CREATE POLICY "Public reads success-stories"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'success-stories');

CREATE POLICY "Public reads certificates"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'certificates');

-- Staff write
CREATE POLICY "Staff uploads success-stories"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'success-stories' AND public.is_dietitian_or_admin(auth.uid()));

CREATE POLICY "Staff updates success-stories"
  ON storage.objects FOR UPDATE
  USING (bucket_id = 'success-stories' AND public.is_dietitian_or_admin(auth.uid()));

CREATE POLICY "Staff deletes success-stories"
  ON storage.objects FOR DELETE
  USING (bucket_id = 'success-stories' AND public.is_dietitian_or_admin(auth.uid()));

CREATE POLICY "Staff uploads certificates"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'certificates' AND public.is_dietitian_or_admin(auth.uid()));

CREATE POLICY "Staff updates certificates"
  ON storage.objects FOR UPDATE
  USING (bucket_id = 'certificates' AND public.is_dietitian_or_admin(auth.uid()));

CREATE POLICY "Staff deletes certificates"
  ON storage.objects FOR DELETE
  USING (bucket_id = 'certificates' AND public.is_dietitian_or_admin(auth.uid()));