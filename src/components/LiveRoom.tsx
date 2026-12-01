import { useEffect, useRef, useState } from "react";
import type { Room, LocalVideoTrack } from "livekit-client";
import {
  Camera,
  CameraOff,
  Loader2,
  Mic,
  MicOff,
  MonitorUp,
  PhoneOff,
  SwitchCamera,
  Users,
  Video,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { getHostToken, getViewerToken } from "@/lib/live.functions";

type Status = "connecting" | "live" | "ended" | "error";

function LiveBadge({ status, viewers }: { status: Status; viewers: number }) {
  return (
    <div className="absolute left-3 top-3 flex items-center gap-2">
      {status === "live" ? (
        <span className="flex items-center gap-1.5 rounded-md bg-breaking px-2 py-1 text-xs font-extrabold text-breaking-foreground">
          <span className="h-2 w-2 animate-pulse rounded-full bg-breaking-foreground" /> LIVE
        </span>
      ) : status === "connecting" ? (
        <span className="flex items-center gap-1.5 rounded-md bg-foreground/80 px-2 py-1 text-xs font-bold text-background">
          <Loader2 className="h-3 w-3 animate-spin" /> Connecting…
        </span>
      ) : (
        <span className="rounded-md bg-foreground/80 px-2 py-1 text-xs font-bold text-background">
          {status === "ended" ? "Broadcast ended" : "Offline"}
        </span>
      )}
      {status === "live" && (
        <span className="flex items-center gap-1 rounded-md bg-foreground/70 px-2 py-1 text-xs font-bold text-background">
          <Users className="h-3 w-3" /> {viewers}
        </span>
      )}
    </div>
  );
}

function CtlBtn(props: {
  onClick: () => void;
  label: string;
  active?: boolean;
  danger?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={props.onClick}
      aria-label={props.label}
      title={props.label}
      className={`flex flex-col items-center gap-1 text-[11px] font-semibold ${props.danger ? "text-destructive" : "text-foreground"}`}
    >
      <span
        className={`flex h-12 w-12 items-center justify-center rounded-full ${props.danger ? "bg-destructive text-destructive-foreground" : props.active ? "bg-primary text-primary-foreground" : "bg-muted"}`}
      >
        {props.children}
      </span>
      {props.label}
    </button>
  );
}

export function HostRoom({
  broadcastId,
  initialMode,
  onEnded,
}: {
  broadcastId: string;
  initialMode: "camera" | "screen";
  onEnded: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const roomRef = useRef<Room | null>(null);
  const [status, setStatus] = useState<Status>("connecting");
  const [viewers, setViewers] = useState(0);
  const [mode, setMode] = useState(initialMode);
  const [mic, setMic] = useState(true);
  const [cam, setCam] = useState(true);
  const [facing, setFacing] = useState<"user" | "environment">("user");

  const attachPreview = async (m: "camera" | "screen") => {
    const lk = await import("livekit-client");
    const room = roomRef.current;
    const el = videoRef.current;
    if (!room || !el) return;
    const src = m === "screen" ? lk.Track.Source.ScreenShare : lk.Track.Source.Camera;
    const track = room.localParticipant.getTrackPublication(src)?.track;
    if (track) track.attach(el);
  };

  const goCamera = async () => {
    const room = roomRef.current;
    if (!room) return;
    await room.localParticipant.setScreenShareEnabled(false);
    await room.localParticipant.setCameraEnabled(true, { facingMode: facing });
    setCam(true);
    setMode("camera");
    await attachPreview("camera");
    void supabase.from("live_broadcasts").update({ mode: "camera" }).eq("id", broadcastId);
  };

  const goScreen = async () => {
    const room = roomRef.current;
    if (!room) return;
    try {
      await room.localParticipant.setScreenShareEnabled(true, { audio: true });
      await room.localParticipant.setCameraEnabled(false);
      setMode("screen");
      await attachPreview("screen");
      void supabase.from("live_broadcasts").update({ mode: "screen" }).eq("id", broadcastId);
    } catch {
      toast.error("Screen sharing was cancelled or isn't supported on this device.");
      if (mode !== "camera") await goCamera();
    }
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const lk = await import("livekit-client");
        const { url, token } = await getHostToken({ data: { broadcastId } });
        const room = new lk.Room({ adaptiveStream: true, dynacast: true });
        roomRef.current = room;
        const count = () => setViewers(room.remoteParticipants.size);
        room.on(lk.RoomEvent.ParticipantConnected, count);
        room.on(lk.RoomEvent.ParticipantDisconnected, count);
        room.on(lk.RoomEvent.LocalTrackUnpublished, (pub) => {
          // Browser "Stop sharing" bar → fall back to the camera.
          if (pub.source === lk.Track.Source.ScreenShare && roomRef.current) void goCamera();
        });
        await room.connect(url, token);
        if (cancelled) return room.disconnect();
        await room.localParticipant.setMicrophoneEnabled(true);
        if (initialMode === "screen") {
          try {
            await room.localParticipant.setScreenShareEnabled(true, { audio: true });
          } catch {
            toast.error("Screen sharing isn't available — using your camera instead.");
            await room.localParticipant.setCameraEnabled(true, { facingMode: "user" });
            setMode("camera");
          }
        } else {
          await room.localParticipant.setCameraEnabled(true, { facingMode: "user" });
        }
        await attachPreview(
          room.localParticipant.isScreenShareEnabled ? "screen" : "camera",
        );
        count();
        setStatus("live");
        await supabase.from("live_broadcasts").update({ status: "live" }).eq("id", broadcastId);
      } catch (e) {
        setStatus("error");
        toast.error((e as Error).message || "Could not start the broadcast");
      }
    })();
    const endOnLeave = () => {
      void supabase
        .from("live_broadcasts")
        .update({ status: "ended", ended_at: new Date().toISOString() })
        .eq("id", broadcastId);
    };
    window.addEventListener("pagehide", endOnLeave);
    return () => {
      cancelled = true;
      window.removeEventListener("pagehide", endOnLeave);
      roomRef.current?.disconnect();
      endOnLeave();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [broadcastId]);

  const toggleMic = async () => {
    await roomRef.current?.localParticipant.setMicrophoneEnabled(!mic);
    setMic(!mic);
  };
  const toggleCam = async () => {
    await roomRef.current?.localParticipant.setCameraEnabled(!cam, { facingMode: facing });
    setCam(!cam);
    if (!cam) await attachPreview("camera");
  };
  const flip = async () => {
    const lk = await import("livekit-client");
    const next = facing === "user" ? "environment" : "user";
    const track = roomRef.current?.localParticipant.getTrackPublication(lk.Track.Source.Camera)
      ?.track as LocalVideoTrack | undefined;
    if (!track) return;
    try {
      await track.restartTrack({ facingMode: next });
      setFacing(next);
    } catch {
      toast.error("This device has only one camera.");
    }
  };
  const end = async () => {
    setStatus("ended");
    await roomRef.current?.disconnect();
    roomRef.current = null;
    await supabase
      .from("live_broadcasts")
      .update({ status: "ended", ended_at: new Date().toISOString() })
      .eq("id", broadcastId);
    onEnded();
  };

  return (
    <div className="space-y-4">
      <div className="relative mx-auto aspect-video max-w-4xl overflow-hidden rounded-xl bg-foreground">
        <video
          ref={videoRef}
          autoPlay
          muted
          playsInline
          className={`h-full w-full object-contain ${mode === "camera" && facing === "user" ? "-scale-x-100" : ""}`}
        />
        <LiveBadge status={status} viewers={viewers} />
      </div>
      <div className="flex flex-wrap items-start justify-center gap-4">
        <CtlBtn onClick={toggleMic} label={mic ? "Mute" : "Unmute"} active={mic}>
          {mic ? <Mic className="h-5 w-5" /> : <MicOff className="h-5 w-5" />}
        </CtlBtn>
        {mode === "camera" && (
          <>
            <CtlBtn onClick={toggleCam} label={cam ? "Camera off" : "Camera on"} active={cam}>
              {cam ? <Camera className="h-5 w-5" /> : <CameraOff className="h-5 w-5" />}
            </CtlBtn>
            <CtlBtn onClick={flip} label="Flip">
              <SwitchCamera className="h-5 w-5" />
            </CtlBtn>
          </>
        )}
        {mode === "camera" ? (
          <CtlBtn onClick={goScreen} label="Share screen">
            <MonitorUp className="h-5 w-5" />
          </CtlBtn>
        ) : (
          <CtlBtn onClick={goCamera} label="Use camera">
            <Video className="h-5 w-5" />
          </CtlBtn>
        )}
        <CtlBtn onClick={end} label="End" danger>
          <PhoneOff className="h-5 w-5" />
        </CtlBtn>
      </div>
    </div>
  );
}

export function ViewerRoom({ broadcastId }: { broadcastId: string }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const [status, setStatus] = useState<Status>("connecting");
  const [viewers, setViewers] = useState(0);
  const [needsTap, setNeedsTap] = useState(false);
  const roomRef = useRef<Room | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const lk = await import("livekit-client");
        const { url, token } = await getViewerToken({ data: { broadcastId } });
        const room = new lk.Room({ adaptiveStream: true });
        roomRef.current = room;
        const count = () => setViewers(Math.max(0, room.numParticipants - 1));
        const attachBest = () => {
          for (const p of room.remoteParticipants.values()) {
            const screen = p.getTrackPublication(lk.Track.Source.ScreenShare)?.track;
            const cam = p.getTrackPublication(lk.Track.Source.Camera)?.track;
            const v = screen ?? cam;
            if (v && videoRef.current) v.attach(videoRef.current);
            const a =
              p.getTrackPublication(lk.Track.Source.Microphone)?.track ??
              p.getTrackPublication(lk.Track.Source.ScreenShareAudio)?.track;
            if (a && audioRef.current) a.attach(audioRef.current);
            if (v) setStatus("live");
          }
        };
        room.on(lk.RoomEvent.TrackSubscribed, attachBest);
        room.on(lk.RoomEvent.TrackUnsubscribed, attachBest);
        room.on(lk.RoomEvent.ParticipantConnected, count);
        room.on(lk.RoomEvent.ParticipantDisconnected, () => {
          count();
          if (room.remoteParticipants.size === 0) setStatus("ended");
        });
        room.on(lk.RoomEvent.AudioPlaybackStatusChanged, () =>
          setNeedsTap(!room.canPlaybackAudio),
        );
        await room.connect(url, token);
        if (cancelled) return room.disconnect();
        count();
        attachBest();
        setNeedsTap(!room.canPlaybackAudio);
      } catch (e) {
        setStatus("error");
        toast.error((e as Error).message || "Could not join the broadcast");
      }
    })();
    return () => {
      cancelled = true;
      roomRef.current?.disconnect();
    };
  }, [broadcastId]);

  return (
    <div className="relative mx-auto aspect-video max-w-4xl overflow-hidden rounded-xl bg-foreground">
      <video ref={videoRef} autoPlay muted playsInline className="h-full w-full object-contain" />
      <audio ref={audioRef} autoPlay />
      <LiveBadge status={status} viewers={viewers} />
      {needsTap && (
        <button
          type="button"
          onClick={() => void roomRef.current?.startAudio()}
          className="absolute bottom-3 right-3 rounded-full bg-card px-4 py-2 text-sm font-bold shadow-card"
        >
          Tap for sound
        </button>
      )}
    </div>
  );
}
