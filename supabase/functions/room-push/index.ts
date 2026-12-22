import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2.95.3";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  try {
    const authHeader = req.headers.get("Authorization") || "";
    const token = authHeader.replace(/^Bearer\s+/i, "");
    if (!token || token === authHeader) return json({ error: "unauthorized" }, 401);

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const authClient = createClient(supabaseUrl, anonKey, { auth: { persistSession: false } });
    const { data: userData, error: authError } = await authClient.auth.getUser(token);
    if (authError || !userData.user) return json({ error: "unauthorized" }, 401);
    const userId = userData.user.id;
    const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });

    const payload = await req.json();
    if (payload.action === "register") {
      const sub = payload.subscription;
      if (!sub || typeof sub.endpoint !== "string" || !sub.endpoint.startsWith("https://") ||
          !sub.keys || typeof sub.keys.p256dh !== "string" || typeof sub.keys.auth !== "string") {
        return json({ error: "invalid_subscription" }, 400);
      }
      const { error } = await admin.from("push_subscriptions").upsert({
        endpoint: sub.endpoint,
        user_id: userId,
        subscription: sub,
        updated_at: new Date().toISOString(),
      }, { onConflict: "endpoint" });
      if (error) throw error;
      return json({ ok: true });
    }

    if (payload.action === "room-created") {
      const roomToken = String(payload.roomToken || "");
      const roomCode = String(payload.roomCode || "").slice(0, 8);
      const hostName = String(payload.hostName || "یک بازیکن").slice(0, 18);
      if (!/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(roomToken) || !roomCode) {
        return json({ error: "invalid_room" }, 400);
      }
      const publicKey = Deno.env.get("VAPID_PUBLIC_KEY");
      const privateKey = Deno.env.get("VAPID_PRIVATE_KEY");
      const subject = Deno.env.get("VAPID_SUBJECT");
      if (!publicKey || !privateKey || !subject) {
        return json({ error: "push_keys_not_configured" }, 503);
      }
      webpush.setVapidDetails(subject, publicKey, privateKey);

      const { error: eventError } = await admin.from("room_push_events").insert({
        room_token: roomToken,
        created_by: userId,
      });
      if (eventError?.code === "23505") return json({ ok: true, duplicate: true });
      if (eventError) throw eventError;

      const { data: subscriptions, error: readError } = await admin
        .from("push_subscriptions")
        .select("endpoint,subscription")
        .neq("user_id", userId);
      if (readError) throw readError;
      const notification = JSON.stringify({
        title: "🎮 اتاق جدید در با دانایی؛ دانا شو",
        body: "بازیکن «" + hostName + "» منتظر هم‌بازی است. کد اتاق: " + roomCode,
        roomCode,
        tag: "danayi-room-" + roomToken,
        url: "./index.html",
      });
      const results = await Promise.allSettled((subscriptions || []).map(async (row) => {
        try {
          await webpush.sendNotification(row.subscription, notification, { TTL: 60 * 60 * 24 });
        } catch (error) {
          const status = (error as { statusCode?: number }).statusCode;
          if (status === 404 || status === 410) {
            await admin.from("push_subscriptions").delete().eq("endpoint", row.endpoint);
          }
          throw error;
        }
      }));
      return json({
        ok: true,
        targeted: subscriptions?.length || 0,
        delivered: results.filter((r) => r.status === "fulfilled").length,
        failed: results.filter((r) => r.status === "rejected").length,
      });
    }
    return json({ error: "unsupported_action" }, 400);
  } catch (error) {
    console.error("room-push failed:", error);
    return json({ error: "internal_error" }, 500);
  }
});
