const V='poev-v7',SHELL=['/','/shim.js','/styles.css','/app.js','/flujos.js','/procesos.js','/tareas.js','/ajustes.js','/extra.js','/pro.js','/borrar.js','/control.js','/buscar.js','/manifest.webmanifest','/icons/icon-192.png','/vendor/jszip-3.10.1.min.js','/vendor/qrcode-1.4.4.js','/vendor/fonts/figtree-latin-400-normal.woff2','/vendor/fonts/figtree-latin-600-normal.woff2','/vendor/fonts/figtree-latin-800-normal.woff2'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==location.origin||u.pathname.startsWith('/api/')||u.pathname.startsWith('/_blob/'))return;
  e.respondWith(fetch(e.request).then(r=>{const c=r.clone();caches.open(V).then(x=>x.put(e.request,c));return r}).catch(()=>caches.match(e.request).then(r=>r||caches.match('/'))));
});
