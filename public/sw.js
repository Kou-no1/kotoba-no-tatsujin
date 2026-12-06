/* アプリ内の静的資産だけをキャッシュする。別アプリの保存領域には触れない。 */
const scope = new URL(self.registration.scope);
const prefix = 'kotoba-tatsujin-' + scope.pathname + '-';
const cacheName = prefix + 'v55';
const within = url => url.origin === scope.origin && url.pathname.startsWith(scope.pathname);
self.addEventListener('install', event => {
  event.waitUntil((async()=>{
    const cache = await caches.open(cacheName);
    await cache.addAll(['./','./index.html','./manifest.webmanifest','./favicon.svg','./favicon-32.png','./apple-touch-icon.png','./icon-192.png','./icon-512.png','./icon-maskable-512.png','./favicon.ico','./art-catalog.json','./illustrations/catalog.json','./ehon/catalog.json','./adventure/catalog.json'].map(path=>new URL(path,scope).href));
    const catalog = await (await cache.match(new URL('./illustrations/catalog.json',scope).href)).json();
    const ehon = await (await cache.match(new URL('./ehon/catalog.json',scope).href)).json();
    const art = await (await cache.match(new URL('./art-catalog.json',scope).href)).json();
    const adventure = await (await cache.match(new URL('./adventure/catalog.json',scope).href)).json();
    await cache.addAll([...new Set([...catalog,...ehon,...art,...adventure])].map(path=>new URL(path,scope).href));
    const html = await (await cache.match(new URL('./index.html',scope).href)).text();
    const assets = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map(m=>new URL(m[1],scope)).filter(u=>within(u)&&u.pathname.startsWith(scope.pathname+'assets/')).map(u=>u.href);
    if(!assets.some(url=>url.endsWith('.js')))throw new Error('compiled app missing; do not cache a development page');
    await cache.addAll([...new Set(assets)]);
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async()=>{
    const keys=await caches.keys();
    await Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==cacheName).map(k=>caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const url=new URL(event.request.url);
  if(event.request.method!=='GET'||!within(url))return;
  event.respondWith((async()=>{
    const cache=await caches.open(cacheName);
    if(event.request.mode==='navigate'){
      try{const response=await fetch(event.request);if(response.ok)return response;}catch{/* オフライン */}
      return await cache.match(new URL('./index.html',scope).href)||Response.error();
    }
    const cached=await cache.match(event.request);
    if(cached)return cached;
    const response=await fetch(event.request);
    if(response.ok&&response.type!=='opaque')await cache.put(event.request,response.clone());
    return response;
  })());
});
