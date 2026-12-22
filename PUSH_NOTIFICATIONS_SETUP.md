# Web Push setup for v31

This branch adds browser-side opt-in and service-worker notification handling, plus a Supabase Edge Function and SQL migration.

## Supabase setup status
- [x] Database migration applied to the Danayi project.
- [x] Edge Function `room-push` deployed with JWT verification enabled.
- [x] Matching public VAPID key configured in `index.html`.
- [ ] Enable Anonymous Sign-Ins in Supabase Auth.
- [ ] Add the three Edge Function secrets listed below.

## Required Edge Function secrets
- `VAPID_PUBLIC_KEY`: the public key already configured in `index.html`.
- `VAPID_PRIVATE_KEY`: keep this value only in Supabase Edge Function secrets; never commit it or put it in browser code.
- `VAPID_SUBJECT`: a valid contact URI, for example `mailto:YOUR-REAL-EMAIL@example.com`.

## Important
- Production v30 is not changed by this branch.
- The function authenticates the anonymous Supabase JWT, stores subscriptions server-side, excludes the room creator, and deduplicates sends by room token.
- Web Push requires HTTPS and a browser/device that supports PushManager. iOS requires the installed web app and user permission.
- Push delivery remains disabled until Anonymous Sign-Ins and the Edge Function secrets are configured.
