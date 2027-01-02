'use strict';
const CACHE_PREFIX = 'sarada-home-';
const CACHE_NAME = CACHE_PREFIX + 'v46';
const APP_SHELL=['./','./index.html','./about.html','./projects.html','./interests.html','./travel.html','./travel.css?v=2','./travel.js?v=2','./home-journal.js?v=2','./about-milestones.js?v=1','./dashboard.css?v=4.4','./dashboard.js?v=4.8','./dashboard-layout.js?v=6','./tool-core.js?v=0.8','./leave-window.js?v=2.2','./central-government-holidays.ics','./govt-calendar.html','./govt-calendar.css?v=3.1','./govt-calendar.css?v=3.3','./govt-calendar.js?v=3.5','./calendar-editions.js?v=7','./calendar-editions.json?v=1','./site-sidebar.css?v=4','./public-design.css?v=2','./personal-brand.css?v=12','./personal-brand.css?v=13','./personal-photos.js?v=1','./assets/photos/gallery.json','./assets/icons/app-192.png','./assets/icons/apple-touch-icon.png','./assets/projects/sarni.svg','./assets/projects/mytrip.svg','./assets/projects/myfamily.svg','./assets/projects/analysis.svg','./site-sidebar.js?v=7','./site-search.js?v=8','./blog/','./blog/archive.html','./blog/archive-search.js?v=2','./blog/blog.css?v=3','./blog/blog-ui.js?v=3','./blog/blog.js?v=4','./blog/cubbon-park.webp','./favicon.svg?v=2.3','./manifest.webmanifest?v=5','./notice-board.json'];
const shellPaths = new Set(APP_SHELL.map(path => new URL(path, self.registration.scope).pathname));
const offlinePages = new Set(['/', '/index.html', '/about.html', '/projects.html', '/interests.html', '/travel.html', '/govt-calendar.html', '/blog/', '/blog/archive.html']);

self.addEventListener('install',event=>{event.waitUntil(caches.open(CACHE_NAME).then(cache=>cache.addAll(APP_SHELL)).then(()=>self.skipWaiting()));});
self.addEventListener('activate',event=>{event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith(CACHE_PREFIX)&&key!==CACHE_NAME).map(key=>caches.delete(key)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',event=>{
 const request=event.request;
 if(request.method!=='GET'||new URL(request.url).origin!==self.location.origin)return;
 // The root also hosts other sites. Cache only files that belong to this dashboard.
 const path = new URL(request.url).pathname;
 if (!shellPaths.has(path) || (request.mode === 'navigate' && !offlinePages.has(path))) return;
 if (request.mode === 'navigate' || path === '/calendar-editions.json') {
  const fallbackKey = request.mode === 'navigate' ? path : request;
  event.respondWith(caches.open(CACHE_NAME).then(async cache => {
   try {
    const response = await fetch(request, {cache:'no-cache'});
    if (!response.ok) throw Error('Resource unavailable');
    await cache.put(fallbackKey, response.clone());
    return response;
   } catch {
    return await cache.match(fallbackKey) || Response.error();
   }
  }));
  return;
 }
 event.respondWith(caches.open(CACHE_NAME).then(cache => cache.match(request)).then(cached=>cached||fetch(request).then(response=>{if(response.ok){const copy=response.clone();caches.open(CACHE_NAME).then(cache=>cache.put(request,copy));}return response;})));
});
