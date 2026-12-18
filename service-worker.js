const CACHE_NAME = "starforge-v98";
const APP_FILES = [
  "./", "./index.html", "./style.css", "./game.js",
  "./manifest.webmanifest", "./icons/starforge-mark.svg", "./icons/starforge-icon-192.png", "./icons/icon-192.png", "./icons/icon-512.png", "./config.js", "./auth.js"
];
self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_FILES)));
  self.skipWaiting();
});
self.addEventListener("activate", event => {
  event.waitUntil((async()=>{
    const keys=await caches.keys();
    await Promise.all(keys.filter(k=>(k.startsWith("project-galaxy-")||k.startsWith("starforge-"))&&k!==CACHE_NAME).map(k=>caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener("fetch", event => {
  const request=event.request;
  const url=new URL(request.url);
  if(url.origin!==self.location.origin||request.method!=="GET")return;
  // Always prefer the live app files; use cache only when offline.
  event.respondWith((async()=>{
    try {
      const response=await fetch(request,{cache:"no-store"});
      if(response.ok && !/\\.(?:html|js|css)$/.test(url.pathname)) {
        const cache=await caches.open(CACHE_NAME);
        await cache.put(request,response.clone());
      }
      return response;
    } catch(error) {
      const cached=await caches.match(request);
      return cached||Response.error();
    }
  })());
});