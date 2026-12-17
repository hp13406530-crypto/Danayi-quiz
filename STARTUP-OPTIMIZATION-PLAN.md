# Danayi startup optimization — preparation branch

This branch is isolated from `main` and was created from the last successful deployment commit:
`47fd7195db0be8cfa672f4b3f4245bc28ae37c14`.

## Live-site findings (2026-12-18)

- The live page is served successfully at `https://danayi-quiz.onrender.com/`.
- The live HTML contains a top-level static import of Supabase from esm.sh. This makes the browser resolve/download that remote module before the app's own module code can run, including for practice mode.
- `connectClient()` is only used from `joinRoom()`; Supabase is not needed to render the home screen or play a local practice game.
- The live service worker currently performs a network-first fetch for navigation/document requests, so a slow network can delay opening even when a cached copy exists.
- Live manifest path is `manifest.json`; do not replace it with the older archive's `manifest.webmanifest`.
- Live service worker cache key is `danayi-pwa-v09-manifest-json-20261217`.

## Safe source changes to apply after syncing the exact live files

1. Remove the static top-level Supabase import from the app module.
2. Replace synchronous `connectClient()` with an async lazy loader that imports Supabase only for a non-practice room:

```js
let supabaseModulePromise;
async function connectClient(){
  if(!CONFIG.supabaseUrl||!CONFIG.supabaseKey)return null;
  try {
    supabaseModulePromise ||= import('https://esm.sh/@supabase/supabase-js@2.119.0');
    const { createClient } = await supabaseModulePromise;
    return createClient(CONFIG.supabaseUrl,CONFIG.supabaseKey,{
      realtime:{params:{eventsPerSecond:10}}
    });
  } catch(e) {
    console.warn('Supabase load failed:', e);
    return null;
  }
}
```

3. In `joinRoom()`, only for `room !== 'تمرینی'`, await the lazy loader before subscribing:

```js
client = room !== 'تمرینی' ? await connectClient() : null;
```

Keep the existing online connection fallback intact. Verify all `connectClient` call sites before applying.

4. Change only the navigation/document strategy in the service worker to return the cached document immediately and refresh it in the background (stale-while-revalidate). Keep same-origin checks, offline fallback, all asset paths, and bump the cache key to a new unique value. Do not remove any existing cached icon or manifest assets.

## Important deployment constraint

The existing Render Build Command still references the removed `quiz_adventure_pwa_v0_3.zip`. Do not trigger a production deploy until that command has been corrected to match the actual repository contents. The currently live production version must remain untouched until a candidate build succeeds and is verified.

## Validation checklist

- Home screen opens without waiting for esm.sh.
- Practice mode works with network disabled after initial app caching.
- Online room still loads Supabase on demand and joins successfully.
- PWA install prompt, installed launch route, age selector, 60-question rounds, question timers, scores, and Persian RTL UI remain unchanged.
- Service worker updates cleanly and offline navigation works.
