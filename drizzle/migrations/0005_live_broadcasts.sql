CREATE TABLE public.live_broadcasts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  host_name text NOT NULL DEFAULT 'Reporter',
  title text NOT NULL DEFAULT 'Live from Dooars',
  room_name text NOT NULL UNIQUE,
  mode text NOT NULL DEFAULT 'camera' CHECK (mode IN ('camera','screen')),
  status text NOT NULL DEFAULT 'connecting' CHECK (status IN ('connecting','live','ended')),
  started_at timestamptz NOT NULL DEFAULT now(),
  ended_at timestamptz
);
CREATE INDEX live_broadcasts_status_idx ON public.live_broadcasts(status, started_at DESC);
GRANT SELECT ON public.live_broadcasts TO anon;
GRANT SELECT, INSERT, UPDATE ON public.live_broadcasts TO authenticated;
GRANT ALL ON public.live_broadcasts TO service_role;
ALTER TABLE public.live_broadcasts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "active broadcasts readable" ON public.live_broadcasts FOR SELECT
  USING (status <> 'ended' OR auth.uid() = user_id);
CREATE POLICY "own broadcast insert" ON public.live_broadcasts FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own broadcast update" ON public.live_broadcasts FOR UPDATE TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);