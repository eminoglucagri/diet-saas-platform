CREATE TYPE public.testimonial_status AS ENUM ('pending', 'approved', 'rejected');

CREATE TABLE public.testimonials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID REFERENCES public.clients(id) ON DELETE SET NULL,
  display_name TEXT NOT NULL,
  rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
  title TEXT,
  content TEXT NOT NULL CHECK (char_length(content) BETWEEN 10 AND 2000),
  category TEXT,
  status public.testimonial_status NOT NULL DEFAULT 'pending',
  is_published BOOLEAN NOT NULL DEFAULT false,
  display_order INTEGER NOT NULL DEFAULT 0,
  approved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_testimonials_updated_at
  BEFORE UPDATE ON public.testimonials
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.testimonials ENABLE ROW LEVEL SECURITY;

-- Public reads only approved + published
CREATE POLICY "Public reads approved testimonials"
  ON public.testimonials FOR SELECT
  USING (status = 'approved' AND is_published = true);

-- Client can insert own
CREATE POLICY "Client submits own testimonial"
  ON public.testimonials FOR INSERT
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.clients c WHERE c.id = testimonials.client_id AND c.user_id = auth.uid())
    AND status = 'pending'
    AND is_published = false
  );

-- Client reads own
CREATE POLICY "Client reads own testimonials"
  ON public.testimonials FOR SELECT
  USING (EXISTS (SELECT 1 FROM public.clients c WHERE c.id = testimonials.client_id AND c.user_id = auth.uid()));

-- Staff manages all
CREATE POLICY "Staff manages testimonials"
  ON public.testimonials FOR ALL
  USING (public.is_dietitian_or_admin(auth.uid()))
  WITH CHECK (public.is_dietitian_or_admin(auth.uid()));

CREATE INDEX idx_testimonials_published ON public.testimonials (is_published, status, display_order DESC) WHERE is_published = true;
CREATE INDEX idx_testimonials_client ON public.testimonials (client_id);