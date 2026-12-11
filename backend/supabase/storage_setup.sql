-- Create public media storage bucket for Agilam Yoga Centre
INSERT INTO storage.buckets (id, name, public)
VALUES ('agilam-media', 'agilam-media', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Public read agilam media"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'agilam-media');

CREATE POLICY "Admin upload agilam media"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'agilam-media' AND public.is_admin());

CREATE POLICY "Admin update agilam media"
  ON storage.objects FOR UPDATE
  USING (bucket_id = 'agilam-media' AND public.is_admin());

CREATE POLICY "Admin delete agilam media"
  ON storage.objects FOR DELETE
  USING (bucket_id = 'agilam-media' AND public.is_admin());
