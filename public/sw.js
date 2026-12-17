const V='kairoth-v24',SHELL=['/practica.js','/','/parecidos.js','/crear.js','/demo.js','/secciones.js','/evaluacion.js','/inicio.js','/revisiones.js','/supervision.js','/multirubro.js','/revision-procesos.js','/salidas-modelo.js','/salidas-procesos.js','/control-multirubro.js','/cruce.js','/maquinas.js','/shim.js','/styles.css','/app.js','/flujos.js','/procesos.js','/ajustes.js','/extra.js','/pro.js','/borrar.js','/control.js','/buscar.js','/manifest.webmanifest','/icons/icon-192.png','/vendor/jszip-3.10.1.min.js','/vendor/qrcode-1.4.4.js','/vendor/fonts/inter-latin-400-normal.woff2','/vendor/fonts/inter-latin-500-normal.woff2','/vendor/fonts/inter-latin-700-normal.woff2','/vendor/fonts/inter-latin-800-normal.woff2','/marca/kairoth-compacto.svg','/marca/kairoth-simbolo.svg','/marca/kairoth-vertical.svg','/marca/kairoth-horizontal.svg','/marca/kairoth-simbolo-azul.svg','/marca/favicon.svg'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==location.origin||u.pathname.startsWith('/api/')||u.pathname.startsWith('/_blob/'))return;
  e.respondWith(fetch(e.request).then(r=>{const c=r.clone();caches.open(V).then(x=>x.put(e.request,c));return r}).catch(()=>caches.match(e.request).then(r=>r||caches.match('/'))));
});
