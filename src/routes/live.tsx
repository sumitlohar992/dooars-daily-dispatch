import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { ExternalLink, MonitorUp, Radio, Trash2, Youtube } from "lucide-react";
import { Header, Page } from "@/components/AppShell";
import { SignInPrompt } from "@/components/SignInPrompt";
import { HostRoom, ViewerRoom } from "@/components/LiveRoom";
import { useAuth } from "@/hooks/use-auth";
import { useT } from "@/lib/i18n";
import { canBrowseSocialLists } from "@/lib/social-access";
import { getYoutubeLiveEmbed } from "@/lib/youtube-live";
import { supabase } from "@/integrations/supabase/client";
import type { Tables, TablesInsert } from "@/integrations/supabase/types";

export const Route = createFileRoute("/live")({
  head: () => ({
    meta: [
      { title: "Live Hub — Dooars Khabar" },
      { name: "description", content: "Watch and host live broadcasts from the Dooars." },
      { property: "og:title", content: "Live Hub — Dooars Khabar" },
      { property: "og:description", content: "Watch and host live broadcasts from the Dooars." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: LivePage,
});

type BroadcastRow = Tables<"live_broadcasts">;
type BroadcastInsert = TablesInsert<"live_broadcasts">;

function LivePage() {
  const { user, displayName } = useAuth();
  const canBrowse = canBrowseSocialLists(user?.id);
  const { t } = useT();
  const queryClient = useQueryClient();
  const [streamUrl, setStreamUrl] = useState("");
  const [broadcastTitle, setBroadcastTitle] = useState("");
  const [hostBroadcastId, setHostBroadcastId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState("");

  const liveBroadcasts = useQuery({
    queryKey: ["live-broadcasts"],
    enabled: canBrowse,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("live_broadcasts")
        .select("id,user_id,host_name,title,room_name,mode,status,started_at,ended_at")
        .in("status", ["connecting", "live"])
        .order("started_at", { ascending: false });
      if (error) throw error;
      return data as BroadcastRow[];
    },
    refetchInterval: 5_000,
  });

  const startBroadcast = useMutation({
    mutationFn: async (title: string) => {
      if (!user) throw new Error("Sign in to start a live broadcast.");
      // Set the UUID explicitly so the room name is known before inserting the row.
      const id = crypto.randomUUID();
      const record: BroadcastInsert = {
        id,
        user_id: user.id,
        host_name: displayName || "Reporter",
        title: title.trim() || "Live from Dooars",
        room_name: `live-${id}`,
        mode: "camera",
        status: "connecting",
      };
      const { data, error } = await supabase.from("live_broadcasts").insert(record).select("*").single();
      if (error) throw error;
      return data;
    },
    onSuccess: async (broadcast) => {
      setErrorMessage("");
      setHostBroadcastId(broadcast.id);
      await queryClient.invalidateQueries({ queryKey: ["live-broadcasts"] });
    },
    onError: (error) => setErrorMessage(error.message),
  });

  const streams = useQuery({
    queryKey: ["youtube-live-streams"],
    enabled: canBrowse,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("social_live_streams")
        .select("*")
        .eq("platform", "youtube")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
    refetchInterval: 15_000,
  });

  const saveStream = useMutation({
    mutationFn: async (value: string) => {
      if (!user) throw new Error(t("signInToShareLive"));
      if (!getYoutubeLiveEmbed(value)) throw new Error(t("invalidYoutubeLiveUrl"));
      const { error } = await supabase.from("social_live_streams").upsert(
        { user_id: user.id, platform: "youtube", stream_url: value.trim() },
        { onConflict: "user_id" },
      );
      if (error) throw error;
    },
    onSuccess: async () => {
      setStreamUrl("");
      setErrorMessage("");
      await queryClient.invalidateQueries({ queryKey: ["youtube-live-streams"] });
    },
    onError: (error) => setErrorMessage(error.message),
  });

  const removeStream = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("social_live_streams").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: async () => {
      setErrorMessage("");
      await queryClient.invalidateQueries({ queryKey: ["youtube-live-streams"] });
    },
    onError: (error) => setErrorMessage(error.message),
  });

  const submitStream = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage("");
    saveStream.mutate(streamUrl);
  };
  const submitBroadcast = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage("");
    startBroadcast.mutate(broadcastTitle);
  };

  const featuredStream = streams.data?.[0];
  const featuredEmbed = featuredStream ? getYoutubeLiveEmbed(featuredStream.stream_url) : null;
  const otherStreams = streams.data?.filter((stream) => stream.id !== featuredStream?.id);
  const ownStream = streams.data?.find((stream) => stream.user_id === user?.id);
  const activeBroadcasts = liveBroadcasts.data ?? [];
  const hosting = hostBroadcastId
    ? activeBroadcasts.find((broadcast) => broadcast.id === hostBroadcastId)
    : undefined;

  return (
    <>
      <Header title="Live Hub" />
      <Page>
        <section className="space-y-4 border-b px-4 py-6">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-breaking/10 text-breaking"><Radio className="h-5 w-5" /></span>
            <div>
              <h2 className="font-display text-xl font-extrabold">Live Hub</h2>
              <p className="text-sm text-muted-foreground">Start a camera broadcast or share your screen live.</p>
            </div>
          </div>
          {hosting ? (
            <div className="rounded-xl border bg-card p-3">
              <p className="mb-3 text-sm font-semibold">Hosting: {hosting.title}</p>
              <HostRoom
                key={hosting.id}
                broadcastId={hosting.id}
                initialMode={hosting.mode === "screen" ? "screen" : "camera"}
                onEnded={() => {
                  setHostBroadcastId(null);
                  void queryClient.invalidateQueries({ queryKey: ["live-broadcasts"] });
                }}
              />
            </div>
          ) : (
            <form onSubmit={submitBroadcast} className="space-y-3 rounded-xl border bg-card p-4">
              <label htmlFor="broadcast-title" className="block text-sm font-bold">Broadcast title</label>
              <input
                id="broadcast-title"
                value={broadcastTitle}
                onChange={(event) => setBroadcastTitle(event.target.value)}
                maxLength={120}
                placeholder="Live from Dooars"
                className="w-full rounded-xl border bg-background px-4 py-3 text-sm"
              />
              <button
                type="submit"
                disabled={!user || startBroadcast.isPending}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-breaking px-5 py-3 text-sm font-bold text-breaking-foreground disabled:opacity-50 sm:w-auto"
              >
                <Radio className="h-4 w-4" />
                {startBroadcast.isPending ? "Preparing broadcast…" : "Start camera broadcast"}
              </button>
              {!user && <p className="text-xs text-muted-foreground">Sign in to start broadcasting.</p>}
            </form>
          )}
          {errorMessage && <p role="alert" className="text-sm text-destructive">{errorMessage}</p>}
          <p className="text-xs text-muted-foreground">Screen sharing is available after starting, using the Share screen control. Your browser may ask you to select a tab or window.</p>
        </section>

        <section className="space-y-3 border-b px-4 py-6">
          <div>
            <h2 className="font-display text-lg font-extrabold">Active broadcasts</h2>
            <p className="mt-1 text-sm text-muted-foreground">Join a live reporter's camera or screen broadcast.</p>
          </div>
          {!canBrowse ? (
            <SignInPrompt message="Sign in to browse live broadcasts." />
          ) : liveBroadcasts.isPending ? (
            <div className="h-24 animate-pulse rounded-xl bg-muted" />
          ) : liveBroadcasts.isError ? (
            <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">{liveBroadcasts.error.message}</p>
          ) : activeBroadcasts.length === 0 ? (
            <p className="text-sm text-muted-foreground">No active broadcasts right now. Start one to go live.</p>
          ) : (
            <div className="space-y-4">
              {activeBroadcasts.map((broadcast) => (
                <article key={broadcast.id} className="space-y-3 rounded-xl border bg-card p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="truncate font-bold">{broadcast.title}</h3>
                      <p className="text-sm text-muted-foreground">{broadcast.host_name} · {broadcast.mode === "screen" ? "Screen share" : "Camera"}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`rounded-full px-2.5 py-1 text-xs font-extrabold ${broadcast.status === "live" ? "bg-breaking text-breaking-foreground" : "bg-muted text-muted-foreground"}`}>
                        {broadcast.status === "live" ? "LIVE" : "CONNECTING"}
                      </span>
                      {broadcast.user_id === user?.id && broadcast.id !== hostBroadcastId && (
                        <button
                          type="button"
                          onClick={() => setHostBroadcastId(broadcast.id)}
                          className="rounded-full border px-3 py-1.5 text-xs font-bold"
                        >Resume host</button>
                      )}
                    </div>
                  </div>
                  {broadcast.user_id === user?.id ? (
                    broadcast.id !== hostBroadcastId && <p className="text-xs text-muted-foreground">This is your broadcast. Resume to reconnect host controls.</p>
                  ) : broadcast.status === "live" ? (
                    <ViewerRoom key={broadcast.id} broadcastId={broadcast.id} />
                  ) : (
                    <p className="text-sm text-muted-foreground">The reporter is connecting. This broadcast will be watchable once live.</p>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>

        {featuredStream && featuredEmbed && (
          <section className="space-y-3 border-b px-4 py-6">
            <h2 className="font-display text-lg font-extrabold">{t("youtubeLivePlayerTitle")}</h2>
            <div className="mx-auto aspect-video max-w-4xl overflow-hidden rounded-xl bg-foreground">
              <iframe src={featuredEmbed.embedUrl} title={t("youtubeLivePlayerTitle")} loading="lazy" referrerPolicy="strict-origin-when-cross-origin" allow="autoplay; encrypted-media; picture-in-picture; web-share" allowFullScreen className="h-full w-full border-0" />
            </div>
          </section>
        )}

        <section className="space-y-3 border-b px-4 py-6">
          <div>
            <h2 className="font-display text-lg font-extrabold">{t("youtubeLiveTitle")}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{t("youtubeLiveDescription")}</p>
          </div>
          <form onSubmit={submitStream} className="flex flex-col gap-2 sm:flex-row">
            <input type="url" value={streamUrl} onChange={(event) => setStreamUrl(event.target.value)} placeholder={t("youtubeLiveUrlPlaceholder")} aria-label={t("youtubeLiveUrlPlaceholder")} maxLength={2048} required className="min-w-0 flex-1 rounded-xl border bg-background px-4 py-3 text-sm" />
            <button type="submit" disabled={!user || saveStream.isPending} className="flex items-center justify-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-bold text-primary-foreground disabled:opacity-50">
              <Youtube className="h-4 w-4" />{ownStream ? t("replaceYouTubeLive") : t("publishYouTubeLive")}
            </button>
          </form>
          {!user && <p className="text-xs text-muted-foreground">{t("signInToShareLive")}</p>}
          <p className="text-xs text-muted-foreground">{t("youtubeEmbedNote")}</p>
        </section>

        <section className="space-y-3 px-4 py-6">
          <h2 className="font-display text-lg font-extrabold">{t("sharedYouTubeLive")}</h2>
          {!canBrowse ? <SignInPrompt message="Sign in to browse shared live streams." /> : streams.isPending ? <div className="h-24 animate-pulse rounded-xl bg-muted" /> : streams.isError ? (
            <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">{streams.error.message}</p>
          ) : streams.data.length === 0 ? <p className="text-sm text-muted-foreground">{t("noYouTubeLive")}</p> : (
            <div className="grid gap-5 md:grid-cols-2">
              {otherStreams?.map((stream) => {
                const embed = getYoutubeLiveEmbed(stream.stream_url);
                if (!embed) return null;
                return <article key={stream.id} className="space-y-2 rounded-xl border p-3">
                  <div className="flex items-center justify-between gap-2">
                    <a href={stream.stream_url} target="_blank" rel="noreferrer" className="flex min-w-0 items-center gap-2 text-sm font-bold text-primary">{t("youtubeLivePlayerTitle")}<ExternalLink className="h-4 w-4 shrink-0" /></a>
                    {stream.user_id === user?.id && <button onClick={() => removeStream.mutate(stream.id)} disabled={removeStream.isPending} aria-label={t("removeYouTubeLive")} className="rounded-full p-2 text-destructive hover:bg-destructive/10 disabled:opacity-50"><Trash2 className="h-4 w-4" /></button>}
                  </div>
                  <div className="aspect-video overflow-hidden rounded-lg bg-foreground"><iframe src={embed.embedUrl} title={t("youtubeLivePlayerTitle")} loading="lazy" referrerPolicy="strict-origin-when-cross-origin" allow="autoplay; encrypted-media; picture-in-picture; web-share" allowFullScreen className="h-full w-full border-0" /></div>
                </article>;
              })}
            </div>
          )}
          {featuredStream && user && featuredStream.user_id === user.id && <button onClick={() => removeStream.mutate(featuredStream.id)} disabled={removeStream.isPending} className="flex items-center gap-2 rounded-full px-3 py-2 text-sm font-semibold text-destructive hover:bg-destructive/10 disabled:opacity-50"><Trash2 className="h-4 w-4" />{t("removeYouTubeLive")}</button>}
        </section>
      </Page>
    </>
  );
}
