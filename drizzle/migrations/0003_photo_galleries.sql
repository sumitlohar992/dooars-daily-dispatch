ALTER TABLE public.articles
  ADD COLUMN IF NOT EXISTS image_urls text[] NOT NULL DEFAULT '{}'::text[],
  ADD COLUMN IF NOT EXISTS image_urls_ai text[] NOT NULL DEFAULT '{}'::text[],
  ADD COLUMN IF NOT EXISTS image_is_ai boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS media_watch_seconds integer NOT NULL DEFAULT 0;
UPDATE public.articles SET image_urls = ARRAY[image_url] WHERE image_url IS NOT NULL AND cardinality(image_urls) = 0;
DROP POLICY IF EXISTS "media public read" ON storage.objects;
CREATE POLICY "media owner read" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'media' AND (storage.foldername(name))[1] = (select auth.uid()::text));