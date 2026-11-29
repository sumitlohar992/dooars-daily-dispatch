ALTER TABLE public.articles
  ADD COLUMN IF NOT EXISTS image_urls_ai text[] NOT NULL DEFAULT '{}';

UPDATE public.articles
SET image_urls_ai = CASE
  WHEN cardinality(image_urls) > 0 THEN image_urls
  WHEN image_url IS NOT NULL THEN ARRAY[image_url]
  ELSE '{}'
END
WHERE cardinality(image_urls_ai) = 0;

NOTIFY pgrst, 'reload schema';
