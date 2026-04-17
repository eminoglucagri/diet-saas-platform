
-- Tighten anonymous INSERT policies (still allow inserts but with sane defaults)
DROP POLICY IF EXISTS "Anyone records consent" ON public.kvkk_consents;
CREATE POLICY "Anyone records consent" ON public.kvkk_consents FOR INSERT
  WITH CHECK (granted IS NOT NULL AND consent_type IS NOT NULL);

DROP POLICY IF EXISTS "Anyone records cookie consent" ON public.cookie_consents;
CREATE POLICY "Anyone records cookie consent" ON public.cookie_consents FOR INSERT
  WITH CHECK (necessary IS NOT NULL);

DROP POLICY IF EXISTS "Anyone submits contact" ON public.contact_submissions;
CREATE POLICY "Anyone submits contact" ON public.contact_submissions FOR INSERT
  WITH CHECK (
    char_length(full_name) BETWEEN 1 AND 200
    AND char_length(email) BETWEEN 3 AND 320
    AND char_length(message) BETWEEN 1 AND 5000
    AND is_read = false
  );

-- Make public buckets non-listable (objects still publicly readable via direct URL through policies)
UPDATE storage.buckets SET public = false WHERE id IN ('site-assets', 'blog-images', 'avatars');
