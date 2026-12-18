const CACHE='danayi-pwa-v18-countdown-fix-20261218';
// Cache the question bank during installation so first-run practice works offline.
const FILES=['./','./index.html','./manifest-v2.json','./icon.svg','./icon-192.png','./icon-512.png','./question-bank-v2.js'];
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(CACHE);
  // The bank is essential for first-use offline practice; fail installation if it cannot be cached.
  await cache.add('./question-bank-v2.js');
  await Promise.all(FILES.filter(file=>file!=='./question-bank-v2.js').map(async file=>{
    try{const response=await fetch(file,{cache:'reload'});if(response&&response.ok)await cache.put(file,response);}
    catch(error){console.warn('Precache skipped:',file,error);}
  }));
  await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  const keys=await caches.keys();
  await Promise.all(keys.filter(key=>key.startsWith('danayi-pwa-')&&key!==CACHE).map(key=>caches.delete(key)));
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET')return;
  const url=new URL(event.request.url);
  if(url.origin!==location.origin)return;
  const isDocument=event.request.mode==='navigate'||url.pathname.endsWith('/index.html');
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
      const cached=await cache.match(event.request)||(await cache.match('./index.html'))||(await cache.match('./'));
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
      // Never return index.html for a failed JS, image, manifest, or other asset request.
      return Response.error();
    }
  })());
});