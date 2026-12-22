# Web Push setup for v31

This branch adds browser-side opt-in and service-worker notification handling, plus a Supabase Edge Function and SQL migration.

## Required Supabase setup before testing
1. Enable Anonymous Sign-Ins in Supabase Auth (the app does not ask children to create accounts; Supabase issues a per-device anonymous identity).
2. Apply `supabase/migrations/20261222_push_notifications.sql`.
3. Deploy `supabase/functions/room-push/index.ts` with JWT verification enabled.
4. Configure Edge Function secrets: `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, and `VAPID_SUBJECT` (for example `mailto:admin@example.com`). Never put the private key in browser code.
5. Set the matching public VAPID key as `vapidPublicKey` in the CONFIG object in `index.html`.

## Important
- Production v30 is not changed by this branch.
- The function authenticates the anonymous Supabase JWT, stores subscriptions server-side, excludes the room creator, and deduplicates sends by room token.
- Web Push requires HTTPS and a browser/device that supports PushManager. iOS requires the installed web app and user permission.
- Until Auth anonymous sign-in is enabled, the migration is applied, the function is deployed, and VAPID secrets/public key are configured, push delivery will not work.
