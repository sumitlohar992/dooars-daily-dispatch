import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Bookmark, Heart, MessageCircle, Share2, Volume2, VolumeX, Play, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { canBrowseSocialLists } from "@/lib/social-access";
import { timeAgo } from "@/lib/news";
import { useT } from "@/lib/i18n";
import {
  canSubmitReelLike,
  isReelDoubleTap,
  REEL_DOUBLE_TAP_WINDOW_MS,
} from "@/lib/reel-interactions";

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
  const lastTapRef = useRef(0);
  const playbackTimerRef = useRef<number | null>(null);
  const likePendingRef = useRef(false);
  const [muted, setMuted] = useState(false);
  const [likeSubmitting, setLikeSubmitting] = useState(false);
  const [needsPlay, setNeedsPlay] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [heartBurst, setHeartBurst] = useState(false);
  const heartTimerRef = useRef<number | null>(null);
  const { t } = useT();
  const { user } = useAuth();
  const canBrowse = canBrowseSocialLists(user?.id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const followKey = ["follow", reel.author_id, user?.id] as const;
  const socialKey = ["reel-social", reel.id, user?.id] as const;

  const follow = useQuery({
    queryKey: followKey,
    enabled: canBrowse && !!reel.author_id,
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

  const social = useQuery({
    queryKey: socialKey,
    queryFn: async () => {
      const [likes, ownLike, ownSave, comments] = await Promise.all([
        supabase.from("reactions").select("*", { count: "exact", head: true }).eq("article_id", reel.id),
        user ? supabase.from("reactions").select("user_id").eq("article_id", reel.id).eq("user_id", user.id).maybeSingle() : Promise.resolve({ data: null, error: null }),
        user ? supabase.from("bookmarks").select("user_id").eq("article_id", reel.id).eq("user_id", user.id).maybeSingle() : Promise.resolve({ data: null, error: null }),
        supabase.from("comments").select("*", { count: "exact", head: true }).eq("article_id", reel.id),
      ]);
      const error = likes.error ?? ownLike.error ?? ownSave.error ?? comments.error;
      if (error) throw error;
      return { likes: likes.count ?? 0, liked: !!ownLike.data, saved: !!ownSave.data, comments: comments.count ?? 0 };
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

  const toggleSocial = useMutation({
    mutationFn: async (table: "reactions" | "bookmarks") => {
      if (!user) throw new Error("Sign in to like or save this story.");
      const active = table === "reactions" ? social.data?.liked : social.data?.saved;
      if (active) {
        const { error } = await supabase.from(table).delete().eq("article_id", reel.id).eq("user_id", user.id);
        if (error) throw error;
      } else if (table === "reactions") {
        const { error } = await supabase
          .from("reactions")
          .upsert({ article_id: reel.id, user_id: user.id }, { onConflict: "article_id,user_id", ignoreDuplicates: true });
        if (error) throw error;
      } else {
        const { error } = await supabase.from(table).insert({ article_id: reel.id, user_id: user.id });
        if (error) throw error;
      }
      return { table, active: !!active };
    },
    onSuccess: async ({ table, active }) => {
      await queryClient.invalidateQueries({ queryKey: socialKey });
      if (table === "bookmarks") toast(active ? "Removed from saved" : "Saved for later");
    },
    onError: (error) => toast.error(error.message || "Could not update this story."),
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
      if (playbackTimerRef.current !== null) window.clearTimeout(playbackTimerRef.current);
      if (heartTimerRef.current !== null) window.clearTimeout(heartTimerRef.current);
    };
  }, []);

  const promptSignIn = () => {
    toast("Sign in to like, save, comment, or follow");
    void navigate({ to: "/auth" });
  };

  const likeOnce = async () => {
    if (!user) {
      promptSignIn();
      return;
    }
    if (!canSubmitReelLike(!!social.data?.liked, toggleSocial.isPending || likePendingRef.current)) return;
    likePendingRef.current = true;
    setLikeSubmitting(true);
    try {
      const { error } = await supabase
        .from("reactions")
        .upsert({ article_id: reel.id, user_id: user.id }, { onConflict: "article_id,user_id", ignoreDuplicates: true });
      if (error) throw error;
      await queryClient.invalidateQueries({ queryKey: socialKey });
    } catch {
      toast.error("Could not like this story. Please try again.");
    } finally {
      likePendingRef.current = false;
      setLikeSubmitting(false);
    }
  };

  const showHeart = () => {
    setHeartBurst(true);
    if (heartTimerRef.current !== null) window.clearTimeout(heartTimerRef.current);
    heartTimerRef.current = window.setTimeout(() => setHeartBurst(false), 850);
  };

  const handleVideoClick = () => {
    const now = Date.now();
    if (isReelDoubleTap(lastTapRef.current, now)) {
      lastTapRef.current = 0;
      if (playbackTimerRef.current !== null) window.clearTimeout(playbackTimerRef.current);
      showHeart();
      void likeOnce();
      return;
    }
    lastTapRef.current = now;
    if (playbackTimerRef.current !== null) window.clearTimeout(playbackTimerRef.current);
    playbackTimerRef.current = window.setTimeout(() => {
      lastTapRef.current = 0;
      const video = videoRef.current;
      if (!video) return;
      if (video.paused) void video.play().catch(() => setNeedsPlay(true));
      else video.pause();
    }, REEL_DOUBLE_TAP_WINDOW_MS + 10);
  };

  const togglePlayback = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      void video.play().then(() => setNeedsPlay(false)).catch(() => setNeedsPlay(true));
    } else {
      video.pause();
    }
  };

  const onFollow = () => {
    if (!user) { promptSignIn(); return; }
    if (reel.author_id === user.id) return;
    toggleFollow.mutate();
  };

  const onShare = async () => {
    const url = `${window.location.origin}/article/${reel.id}`;
    try {
      if (navigator.share) await navigator.share({ title: reel.title, url });
      else {
        await navigator.clipboard.writeText(url);
        toast("Link copied");
      }
    } catch (error) {
      if ((error as Error).name !== "AbortError") toast.error("Could not share this story.");
    }
  };

  const openComments = () => {
    void navigate({ to: "/article/$id", params: { id: reel.id }, hash: "comments" });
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
        onClick={handleVideoClick}
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-black/35" />
      {heartBurst && <div className="pointer-events-none absolute left-1/2 top-1/2 z-30 -translate-x-1/2 -translate-y-1/2 animate-in zoom-in-50 fade-in"><Heart className="h-24 w-24 fill-red-500 text-red-500 drop-shadow-lg" /></div>}
      {!playing && !needsPlay && <button onClick={() => { const video = videoRef.current; if (video) void video.play().catch(() => setNeedsPlay(true)); }} aria-label="Play reel" className="absolute left-1/2 top-1/2 z-20 -translate-x-1/2 -translate-y-1/2 rounded-full bg-black/55 p-5 text-white"><Play className="h-8 w-8 fill-white" /></button>}
      {needsPlay && <button onClick={() => { const video = videoRef.current; if (video) void video.play().then(() => setNeedsPlay(false)).catch(() => setNeedsPlay(true)); }} className="absolute left-1/2 top-1/2 z-20 flex -translate-x-1/2 -translate-y-1/2 items-center gap-2 rounded-full bg-white px-5 py-3 font-bold text-black shadow-lg"><Play className="h-5 w-5 fill-current" />Tap to play with sound</button>}
      <div className="absolute inset-x-0 bottom-0 z-10 flex items-end justify-between gap-5 p-5 pb-[calc(env(safe-area-inset-bottom)+5.5rem)] text-white sm:px-8">
        <div className="min-w-0 max-w-[calc(100%-4rem)] drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]">
          <Link to="/article/$id" params={{ id: reel.id }} className="text-inherit no-underline">
            <p className="mb-2 text-xs font-extrabold uppercase tracking-widest text-white">REELS</p>
            <p className="line-clamp-4 text-xl font-extrabold leading-tight text-white sm:text-2xl">{reel.title}</p>
            <p className="mt-2 text-sm font-semibold text-white">{reel.author_name} · {timeAgo(reel.created_at)}</p>
          </Link>
          {reel.author_id && reel.author_id !== user?.id && (
            <button type="button" onClick={onFollow} disabled={toggleFollow.isPending} className={`mt-3 rounded-full border px-4 py-1.5 text-sm font-bold shadow-lg transition-colors disabled:opacity-70 ${follow.data?.following ? "border-white/50 bg-black/65 text-white" : "border-white bg-white text-black"}`}>
              {toggleFollow.isPending ? "Please wait…" : follow.data?.following ? "Following" : "Follow"}
              {typeof follow.data?.count === "number" ? ` · ${follow.data.count}` : ""}
            </button>
          )}
          <Link to="/article/$id" params={{ id: reel.id }} className="mt-3 inline-flex rounded-full border border-white/40 bg-black/50 px-3 py-1.5 text-sm font-bold text-white no-underline">{t("readStory")}</Link>
        </div>
        <div className="mb-1 flex shrink-0 flex-col items-center gap-4">
          <button onClick={() => setMuted((value) => !value)} aria-label={muted ? "Turn sound on" : "Mute reel"} className="flex h-12 w-12 items-center justify-center rounded-full bg-black/60 text-white ring-1 ring-white/40">{muted ? <VolumeX className="h-6 w-6" /> : <Volume2 className="h-6 w-6" />}</button>
          <button onClick={togglePlayback} aria-label={playing ? "Pause reel" : "Play reel"} className="flex h-12 w-12 items-center justify-center rounded-full bg-black/60 text-white ring-1 ring-white/40">{playing ? <span className="text-xl font-black">Ⅱ</span> : <RotateCcw className="h-6 w-6" />}</button>
          <button onClick={() => user ? toggleSocial.mutate("reactions") : promptSignIn()} disabled={toggleSocial.isPending || likeSubmitting} aria-label={social.data?.liked ? "Unlike" : "Like"} className="flex flex-col items-center gap-1 text-white disabled:opacity-70"><Heart className={`h-7 w-7 drop-shadow ${social.data?.liked ? "fill-red-500 text-red-500" : ""}`} /><span className="text-xs font-bold">{social.data?.likes ?? 0}</span></button>
          <button onClick={onShare} aria-label="Share story" className="flex flex-col items-center gap-1 text-white"><Share2 className="h-6 w-6 drop-shadow" /><span className="text-xs font-bold">Share</span></button>
          <button onClick={() => user ? toggleSocial.mutate("bookmarks") : promptSignIn()} aria-label={social.data?.saved ? "Remove saved story" : "Save story"} className="flex flex-col items-center gap-1 text-white"><Bookmark className={`h-6 w-6 drop-shadow ${social.data?.saved ? "fill-white" : ""}`} /><span className="text-xs font-bold">{social.data?.saved ? "Saved" : "Save"}</span></button>
          <button onClick={openComments} aria-label="View comments" className="flex flex-col items-center gap-1 text-white"><MessageCircle className="h-6 w-6 drop-shadow" /><span className="text-xs font-bold">{social.data?.comments ?? 0}</span></button>
        </div>
      </div>
    </article>
  );
}
