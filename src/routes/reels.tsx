import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Volume2, VolumeX, Play } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Header } from "@/components/AppShell";
import { timeAgo } from "@/lib/news";
import { useT } from "@/lib/i18n";

export const Route = createFileRoute("/reels")({
  head: () => ({ meta: [{ title: "Reels — Dooars Khabar" }] }),
  component: ReelsPage,
});

type Reel = {
  id: string;
  title: string;
  author_name: string;
  created_at: string;
  video_url: string | null;
};

function ReelsPage() {
  const { t } = useT();
  const { data = [], isLoading, isError } = useQuery({
    queryKey: ["reels"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("articles")
        .select("id,title,author_name,created_at,video_url")
        .not("video_url", "is", null)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []).filter((item) => item.video_url) as Reel[];
    },
  });

  return (
    <>
      <Header title="reels" back={<Link to="/" aria-label="Back home" className="rounded-full p-2"><ArrowLeft className="h-5 w-5" /></Link>} />
      <main className="mx-auto max-w-xl pb-24 md:max-w-3xl lg:max-w-5xl">
        {isLoading ? <p className="p-10 text-center text-muted-foreground">Loading reels…</p> : null}
        {isError ? <p role="alert" className="p-10 text-center text-destructive">Could not load reels. Please try again.</p> : null}
        {!isLoading && !isError && data.length === 0 ? (
          <div className="p-10 text-center">
            <Play className="mx-auto h-10 w-10 text-sky" />
            <p className="mt-3 font-semibold">No reels yet</p>
            <p className="mt-1 text-sm text-muted-foreground">Videos uploaded with news stories will appear here.</p>
          </div>
        ) : null}
        <div className="space-y-4 p-3">
          {data.map((reel) => <ReelCard key={reel.id} reel={reel} />)}
        </div>
      </main>
    </>
  );
}

function ReelCard({ reel }: { reel: Reel }) {
  const cardRef = useRef<HTMLElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [muted, setMuted] = useState(true);
  const { t } = useT();

  useEffect(() => {
    const card = cardRef.current;
    const video = videoRef.current;
    if (!card || !video) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) void video.play().catch(() => {});
      else video.pause();
    }, { threshold: 0.65 });
    observer.observe(card);
    return () => observer.disconnect();
  }, []);

  return (
    <article ref={cardRef} className="relative mx-auto aspect-[9/16] max-h-[78dvh] w-full max-w-sm snap-start overflow-hidden rounded-2xl bg-black text-white shadow-card">
      <video ref={videoRef} src={reel.video_url ?? undefined} className="h-full w-full object-contain" loop playsInline muted={muted} controls={false} onClick={(event) => { const video = event.currentTarget; if (video.paused) void video.play(); else video.pause(); }} />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent p-5 pt-20">
        <Link to="/article/$id" params={{ id: reel.id }} className="pointer-events-auto block">
          <p className="line-clamp-3 text-lg font-bold">{reel.title}</p>
          <p className="mt-1 text-sm text-white/80">{reel.author_name} · {timeAgo(reel.created_at)}</p>
          <span className="mt-3 inline-block rounded-full bg-white/15 px-3 py-1 text-xs font-semibold">{t("readStory")}</span>
        </Link>
      </div>
      <button onClick={() => setMuted((value) => !value)} aria-label={muted ? "Unmute reel" : "Mute reel"} className="absolute bottom-5 right-4 rounded-full bg-black/50 p-3 text-white">
        {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
      </button>
      <span className="absolute left-4 top-4 rounded-full bg-black/45 px-3 py-1 text-xs font-bold">REELS</span>
    </article>
  );
}
