-- Public listing politikalarını kaldır (bucket public=true olduğu için
-- direkt dosya URL'i ile erişim zaten çalışır; listeleme gizlenir)
DROP POLICY IF EXISTS "Public reads success-stories" ON storage.objects;
DROP POLICY IF EXISTS "Public reads certificates" ON storage.objects;

-- Staff listeleme/okuma için ayrı SELECT policy
CREATE POLICY "Staff reads success-stories"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'success-stories' AND public.is_dietitian_or_admin(auth.uid()));

CREATE POLICY "Staff reads certificates"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'certificates' AND public.is_dietitian_or_admin(auth.uid()));