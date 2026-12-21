'use strict';
const CACHE_PREFIX = 'sarada-home-';
const CACHE_NAME = CACHE_PREFIX + 'v2';
const APP_SHELL=['./','./index.html','./dashboard.css?v=2.5','./dashboard.js?v=2.5','./dashboard-layout.js?v=1','./tool-core.js?v=0.8','./leave-window.js?v=2.0','./central-government-holidays.ics','./govt-calendar.html','./govt-calendar.css?v=2.3','./govt-calendar.js?v=2.2','./holiday-reference.json','./blog/','./blog/blog.css?v=2','./blog/blog-ui.js?v=2','./blog/blog.js?v=2','./blog/cubbon-park.webp','./favicon.svg?v=2.3','./manifest.webmanifest?v=2.3','./notice-board.json'];
const shellPaths = new Set(APP_SHELL.map(path => new URL(path, self.registration.scope).pathname));
const offlinePages = new Set(['/', '/index.html', '/govt-calendar.html', '/blog/']);

self.addEventListener('install',event=>{event.waitUntil(caches.open(CACHE_NAME).then(cache=>cache.addAll(APP_SHELL)).then(()=>self.skipWaiting()));});
self.addEventListener('activate',event=>{event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith(CACHE_PREFIX)&&key!==CACHE_NAME).map(key=>caches.delete(key)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',event=>{
 const request=event.request;
 if(request.method!=='GET'||new URL(request.url).origin!==self.location.origin)return;
 // The root also hosts other sites. Cache only files that belong to this dashboard.
 const path = new URL(request.url).pathname;
 if (!shellPaths.has(path) || (request.mode === 'navigate' && !offlinePages.has(path))) return;
 if(request.mode==='navigate'){
  event.respondWith(fetch(request).then(response=>{const copy=response.clone();response.ok&&caches.open(CACHE_NAME).then(cache=>cache.put(request,copy));return response;}).catch(()=>caches.open(CACHE_NAME).then(cache => cache.match(path))));
  return;
 }
 event.respondWith(caches.open(CACHE_NAME).then(cache => cache.match(request)).then(cached=>cached||fetch(request).then(response=>{if(response.ok){const copy=response.clone();caches.open(CACHE_NAME).then(cache=>cache.put(request,copy));}return response;})));
});
