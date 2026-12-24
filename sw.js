const CACHE='danayi-pwa-v33-install-push-fix-20261224';
// Keep installation focused on the one asset required for first-use offline practice.
// The app shell, manifest, and icons are cached lazily by the fetch handler when requested.
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(CACHE);
  await Promise.all(['./index.html','./app.js','./question-bank-balanced-v1.js','./mascot.webp'].map(asset=>cache.add(asset).catch(error=>console.warn('Optional app cache failed:',asset,error))));
  await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  const keys=await caches.keys();
  await Promise.all(keys.filter(key=>key.startsWith('danayi-pwa-')&&key!==CACHE).map(key=>caches.delete(key)));
  await self.clients.claim();
})()));
self.addEventListener('push',event=>{
  event.waitUntil((async()=>{
    let data={title:'با دانایی؛ دانا شو',body:'یک اتاق جدید ساخته شد!',url:'./index.html'};
    try{if(event.data)data={...data,...event.data.json()};}catch(error){}
    await self.registration.showNotification(data.title||'با دانایی؛ دانا شو',{body:data.body||'یک اتاق جدید برای بازی ساخته شد.',icon:'./mascot.webp',badge:'./mascot.webp',tag:data.tag||'danayi-room-'+(data.roomCode||'new'),renotify:false,data:{url:data.url||'./index.html',roomCode:data.roomCode||''}});
  })());
});
self.addEventListener('notificationclick',event=>{
  event.notification.close();
  event.waitUntil((async()=>{
    const target=new URL(event.notification.data?.url||'./index.html',self.location.origin).href;
    const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});
    for(const windowClient of windows){if(new URL(windowClient.url).origin===self.location.origin){await windowClient.navigate(target);return windowClient.focus();}}
    return self.clients.openWindow(target);
  })());
});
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
      return Response.error();
    }
  })());
});