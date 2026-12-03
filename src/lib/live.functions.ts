import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

function livekitConfig() {
  const url = process.env["LIVEKIT_URL"];
  const key = process.env["LIVEKIT_API_KEY"];
  const secret = process.env["LIVEKIT_API_SECRET"];
  if (!url || !key || !secret) throw new Error("Live video is not configured yet");
  return { url, key, secret };
}

const idInput = z.object({ broadcastId: z.string().uuid() });

/** Host token: only the owner of the broadcast row may publish into its room. */
export const getHostToken = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => idInput.parse(d))
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase
      .from("live_broadcasts")
      .select("id, room_name, user_id, host_name")
      .eq("id", data.broadcastId)
      .eq("user_id", context.userId)
      .maybeSingle();
    if (error || !row) throw new Error("Broadcast not found");
    const { url, key, secret } = livekitConfig();
    const { AccessToken } = await import("livekit-server-sdk");
    const at = new AccessToken(key, secret, {
      identity: `host-${context.userId}`,
      name: row.host_name,
      ttl: "4h",
    });
    at.addGrant({ room: row.room_name, roomJoin: true, canPublish: true, canSubscribe: true });
    return { url, token: await at.toJwt() };
  });

/** Viewer token: signed-in users may watch active broadcasts only. */
export const getViewerToken = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => idInput.parse(d))
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase
      .from("live_broadcasts")
      .select("room_name,status")
      .eq("id", data.broadcastId)
      .maybeSingle();
    if (error || !row || row.status === "ended") throw new Error("Broadcast not available");
    const { url, key, secret } = livekitConfig();
    const { AccessToken } = await import("livekit-server-sdk");
    const at = new AccessToken(key, secret, {
      identity: `viewer-${crypto.randomUUID()}`,
      ttl: "4h",
    });
    at.addGrant({
      room: row.room_name,
      roomJoin: true,
      canPublish: false,
      canPublishData: false,
      canSubscribe: true,
    });
    return { url, token: await at.toJwt() };
  });
