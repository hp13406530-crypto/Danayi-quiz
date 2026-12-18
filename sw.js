const CACHE='danayi-pwa-v16-stable-cache-20261218';
// Cache only the small app shell during installation. The question bank is cached on demand.
const FILES=['./','./index.html','./manifest.json','./icon.svg','./icon-192.png','./icon-512.png'];
self.addEventListener('install',event=>event.waitUntil((async()=>{const cache=await caches.open(CACHE);await Promise.all(FILES.map(async file=>{try{const response=await fetch(file,{cache:'reload'});if(response&&response.ok)await cache.put(file,response);}catch(error){console.warn('Precache skipped:',file,error);}}));await self.skipWaiting();})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{const keys=await caches.keys();await Promise.all(keys.filter(key=>key.startsWith('danayi-pwa-')&&key!==CACHE).map(key=>caches.delete(key)));await self.clients.claim();})()));
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET')return;
  const url=new URL(event.request.url);if(url.origin!==location.origin)return;
  const isDocument=event.request.mode==='navigate'||url.pathname.endsWith('/index.html')||url.pathname.endsWith('/manifest.json')||url.pathname.endsWith('/');
  if(isDocument){
    const networkUpdate=(async()=>{
      const cache=await caches.open(CACHE);
      const response=await fetch(event.request,{cache:'no-store'});
      if(response&&response.ok)await cache.put(event.request,response.clone());
      return response;
    })().catch(()=>null);
    event.waitUntil(networkUpdate.then(()=>undefined));
    event.respondWith((async()=>{
      const cache=await caches.open(CACHE);
      const cached=await cache.match(event.request)||(await cache.match('./index.html'));
      if(cached)return cached;
      return (await networkUpdate)||Response.error();
    })());
    return;
  }
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    const cached=await cache.match(event.request);
    if(cached)return cached;
    try{
      const response=await fetch(event.request);
      if(response&&response.ok)await cache.put(event.request,response.clone());
      return response;
    }catch(error){
      return (await cache.match('./index.html'))||Response.error();
    }
  })());
});
