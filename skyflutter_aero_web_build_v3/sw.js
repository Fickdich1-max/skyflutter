self.addEventListener('install', e=>{ self.skipWaiting();
  e.waitUntil(caches.open('sf-v3').then(c=>c.addAll([
    './','./index.html','./game.js','./manifest.json','./assets/icon-192.png','./assets/icon-512.png','./assets/bird.png'
  ])));
});
self.addEventListener('fetch', e=>{
  e.respondWith(caches.match(e.request).then(r=> r || fetch(e.request)));
});
self.addEventListener('activate', e=>{ e.waitUntil(self.clients.claim()); });
