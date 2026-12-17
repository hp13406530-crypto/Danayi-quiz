const CACHE='danayi-pwa-v10-fast-navigation-20261218';
const FILES=['./','./index.html','./manifest.json','./icon.svg','./icon-192.png','./icon-512.png'];
self.addEventListener('install',event=>event.waitUntil((async()=>{const cache=await caches.open(CACHE);await cache.addAll(FILES);await self.skipWaiting();})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{const keys=await caches.keys();await Promise.all(keys.filter(key=>key!==CACHE).map(key=>caches.delete(key)));await self.clients.claim();})()));
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET')return;
  const url=new URL(event.request.url);if(url.origin!==location.origin)return;
  const isDocument=event.request.mode==='navigate'||url.pathname.endsWith('/index.html')||url.pathname.endsWith('/manifest.json')||url.pathname.endsWith('/');
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    if(isDocument){
      const cached=await cache.match(event.request)||(await cache.match('./index.html'));
      const networkUpdate=fetch(event.request,{cache:'no-store'}).then(async response=>{
        if(response&&response.ok)await cache.put(event.request,response.clone());
        return response;
      }).catch(()=>null);
      if(cached){event.waitUntil(networkUpdate.then(()=>undefined));return cached;}
      const fresh=await networkUpdate;
      return fresh||Response.error();
    }
    const cached=await cache.match(event.request);if(cached)return cached;
    try{const response=await fetch(event.request);if(response&&response.ok)await cache.put(event.request,response.clone());return response;}
    catch(error){return (await cache.match('./index.html'))||Response.error();}
  })());
});
