import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Volume2, VolumeX, Play, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { timeAgo } from "@/lib/news";
import { useT } from "@/lib/i18n";

export const Route = createFileRoute("/reels")({
  head: () => ({ meta: [{ title: "Reels — Dooars Khabar" }] }),
  component: ReelsPage,
});

type Reel = {
  id: string;
  title: string;
  author_id: string | null;
  author_name: string;
  created_at: string;
  video_url: string | null;
};

function ReelsPage() {
  const { t } = useT();
  const { data = [], isLoading, isError, refetch } = useQuery({
    queryKey: ["reels"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("articles")
        .select("id,title,author_id,author_name,created_at,video_url")
        .not("video_url", "is", null)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []).filter((item) => item.video_url) as Reel[];
    },
  });

  return (
    <main className="reels-page fixed inset-0 z-30 bg-black text-white">
      <Link to="/" aria-label="Back home" className="reels-top-back absolute left-3 top-3 z-50 flex h-11 w-11 items-center justify-center rounded-full bg-black/50 text-white">
        <ArrowLeft className="h-5 w-5" />
      </Link>
      <h1 className="absolute left-16 top-4 z-40 text-lg font-bold text-white drop-shadow">{t("reels")}</h1>
      {isLoading && <div className="flex h-full items-center justify-center px-6 text-center text-white">Loading reels…</div>}
      {isError && <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center text-white"><p>Could not load reels. Please try again.</p><button onClick={() => void refetch()} className="rounded-full bg-white px-5 py-2 font-semibold text-black">Try again</button></div>}
      {!isLoading && !isError && data.length === 0 && <div className="flex h-full flex-col items-center justify-center px-6 text-center text-white"><Play className="h-10 w-10" /><p className="mt-3 text-lg font-semibold">No reels yet</p><p className="mt-1 text-sm text-white/80">Videos uploaded with news stories will appear here.</p></div>}
      {!isLoading && !isError && data.length > 0 && <div className="reels-feed h-full snap-y snap-mandatory overflow-y-auto overscroll-contain">{data.map((reel) => <ReelCard key={reel.id} reel={reel} />)}</div>}
    </main>
  );
}

function ReelCard({ reel }: { reel: Reel }) {
  const cardRef = useRef<HTMLElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [muted, setMuted] = useState(false);
  const [needsPlay, setNeedsPlay] = useState(false);
  const [playing, setPlaying] = useState(false);
  const { t } = useT();
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const followKey = ["follow", reel.author_id, user?.id] as const;

  const follow = useQuery({
    queryKey: followKey,
    enabled: !!reel.author_id,
    queryFn: async () => {
      if (!reel.author_id) return { following: false, count: 0 };
      const [followers, mine] = await Promise.all([
        supabase.from("follows").select("*", { count: "exact", head: true }).eq("following_id", reel.author_id),
        user
          ? supabase.from("follows").select("follower_id").eq("follower_id", user.id).eq("following_id", reel.author_id).maybeSingle()
          : Promise.resolve({ data: null, error: null }),
      ]);
      if (followers.error) throw followers.error;
      if (mine.error) throw mine.error;
      return { following: !!mine.data, count: followers.count ?? 0 };
    },
  });

  const toggleFollow = useMutation({
    mutationFn: async () => {
      if (!user || !reel.author_id) return;
      if (follow.data?.following) {
        const { error } = await supabase.from("follows").delete().eq("follower_id", user.id).eq("following_id", reel.author_id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("follows").insert({ follower_id: user.id, following_id: reel.author_id });
        if (error) throw error;
      }
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["follow", reel.author_id] });
      toast.success(follow.data?.following ? "Unfollowed" : "Following this reporter");
    },
    onError: () => toast.error("Could not update follow. Please try again."),
  });

  useEffect(() => {
    const card = cardRef.current;
    const video = videoRef.current;
    if (!card || !video) return;

    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) {
        void video.play().then(() => {
          setPlaying(true);
          setNeedsPlay(false);
        }).catch(() => {
          setPlaying(false);
          setNeedsPlay(true);
        });
      } else {
        video.pause();
        setPlaying(false);
      }
    }, { threshold: 0.7 });
    observer.observe(card);

    const onPlay = () => { setPlaying(true); setNeedsPlay(false); };
    const onPause = () => setPlaying(false);
    video.addEventListener("play", onPlay);
    video.addEventListener("pause", onPause);
    return () => {
      observer.disconnect();
      video.removeEventListener("play", onPlay);
      video.removeEventListener("pause", onPause);
    };
  }, []);

  const onFollow = () => {
    if (!user) {
      toast("Sign in to follow reporters");
      void navigate({ to: "/auth" });
      return;
    }
    if (reel.author_id === user.id) return;
    toggleFollow.mutate();
  };

  const togglePlayback = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      void video.play().then(() => setNeedsPlay(false)).catch(() => setNeedsPlay(true));
    } else video.pause();
  };

  return (
    <article ref={cardRef} className="reel-slide relative h-[100dvh] min-h-[100svh] w-full snap-start snap-always overflow-hidden bg-black text-white">
      <video
        ref={videoRef}
        src={reel.video_url ?? undefined}
        // Contain preserves the entire uploaded frame for portrait, landscape,
        // and square videos; the remaining space is letterboxed in black.
        className="absolute inset-0 h-full w-full object-contain"
        loop
        playsInline
        autoPlay
        muted={muted}
        controls={false}
        preload="metadata"
        onClick={togglePlayback}
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-black/35" />
      {!playing && !needsPlay && <button onClick={togglePlayback} aria-label="Play reel" className="absolute left-1/2 top-1/2 z-20 -translate-x-1/2 -translate-y-1/2 rounded-full bg-black/55 p-5 text-white"><Play className="h-8 w-8 fill-white" /></button>}
      {needsPlay && <button onClick={togglePlayback} className="absolute left-1/2 top-1/2 z-20 flex -translate-x-1/2 -translate-y-1/2 items-center gap-2 rounded-full bg-white px-5 py-3 font-bold text-black shadow-lg"><Play className="h-5 w-5 fill-current" />Tap to play with sound</button>}
      <div className="absolute inset-x-0 bottom-0 z-10 flex items-end justify-between gap-5 p-5 pb-[calc(env(safe-area-inset-bottom)+5.5rem)] text-white sm:px-8">
        <div className="min-w-0 max-w-[calc(100%-4rem)] drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]">
          <Link to="/article/$id" params={{ id: reel.id }} className="text-inherit no-underline">
            <p className="mb-2 text-xs font-extrabold uppercase tracking-widest text-white">REELS</p>
            <p className="line-clamp-4 text-xl font-extrabold leading-tight text-white sm:text-2xl">{reel.title}</p>
            <p className="mt-2 text-sm font-semibold text-white">{reel.author_name} · {timeAgo(reel.created_at)}</p>
          </Link>
          {reel.author_id && reel.author_id !== user?.id && (
            <button
              type="button"
              onClick={onFollow}
              disabled={toggleFollow.isPending}
              className={`mt-3 rounded-full border px-4 py-1.5 text-sm font-bold shadow-lg transition-colors disabled:opacity-70 ${follow.data?.following ? "border-white/50 bg-black/65 text-white" : "border-white bg-white text-black"}`}
            >
              {toggleFollow.isPending ? "Please wait…" : follow.data?.following ? "Following" : "Follow"}
              {typeof follow.data?.count === "number" ? ` · ${follow.data.count}` : ""}
            </button>
          )}
          <Link to="/article/$id" params={{ id: reel.id }} className="mt-3 inline-flex rounded-full border border-white/40 bg-black/50 px-3 py-1.5 text-sm font-bold text-white no-underline">{t("readStory")}</Link>
        </div>
        <div className="mb-1 flex shrink-0 flex-col items-center gap-4">
          <button onClick={() => setMuted((value) => !value)} aria-label={muted ? "Turn sound on" : "Mute reel"} className="flex h-12 w-12 items-center justify-center rounded-full bg-black/60 text-white ring-1 ring-white/40">
            {muted ? <VolumeX className="h-6 w-6" /> : <Volume2 className="h-6 w-6" />}
          </button>
          <button onClick={togglePlayback} aria-label={playing ? "Pause reel" : "Play reel"} className="flex h-12 w-12 items-center justify-center rounded-full bg-black/60 text-white ring-1 ring-white/40">
            {playing ? <span className="text-xl font-black">Ⅱ</span> : <RotateCcw className="h-6 w-6" />}
          </button>
        </div>
      </div>
    </article>
  );
}
