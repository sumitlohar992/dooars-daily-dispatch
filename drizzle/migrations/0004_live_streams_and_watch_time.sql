CREATE TABLE IF NOT EXISTS public.social_live_streams (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE,
  platform text NOT NULL DEFAULT 'youtube',
  stream_url text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.social_live_streams TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.social_live_streams TO authenticated;
GRANT ALL ON public.social_live_streams TO service_role;
ALTER TABLE public.social_live_streams ENABLE ROW LEVEL SECURITY;
CREATE POLICY "live streams readable" ON public.social_live_streams FOR SELECT USING (true);
CREATE POLICY "own stream insert" ON public.social_live_streams FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own stream update" ON public.social_live_streams FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own stream delete" ON public.social_live_streams FOR DELETE TO authenticated USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.record_media_watch(_article_id uuid, _active boolean)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE public.articles SET media_watch_seconds = media_watch_seconds + 15
  WHERE id = _article_id AND _active AND auth.uid() IS NOT NULL AND author_id IS DISTINCT FROM auth.uid();
$$;
REVOKE EXECUTE ON FUNCTION public.record_media_watch(uuid, boolean) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.record_media_watch(uuid, boolean) TO authenticated;