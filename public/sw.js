const V='kairoth-v64',SHELL=['/movil/','/movil/movil.js','/movil/movil.css','/movil/manifest.webmanifest','/icons/icon-512.png','/icons/apple-touch-icon.png','/region.js','/permisos.js','/estados.js','/compat.js','/vocab.js','/jornada.js','/jornada.css','/continuidad.js','/copia-local.js','/claves.js','/comparar.js','/word.js','/respaldo.js','/marca/planta.svg','/practica.js','/asistente.js','/medicion.js','/asistencia.js','/consulta.js','/registros.js','/registros-ui.js','/riesgos.js','/gestion.js','/mapa.js','/mapa-ui.js','/aprobaciones.js','/aprobaciones-ui.js','/avisos.js','/avisos-ui.js','/idioma.js','/mantencion.js','/pedido.js','/planillas.js','/detenciones.js','/competencias.js','/terreno.js','/pasoapaso.js','/redaccion.js','/','/parecidos.js','/crear.js','/doc-simple.js','/proceso-simple.js','/demo.js','/secciones.js','/evaluacion.js','/inicio.js','/revisiones.js','/supervision.js','/multirubro.js','/revision-procesos.js','/conversion.js','/salidas-modelo.js','/salidas-procesos.js','/control-multirubro.js','/cruce.js','/maquinas.js','/shim.js','/styles.css','/navegacion.css','/app.js','/bpmn.js','/flujos.js','/procesos.js','/ajustes.js','/extra.js','/pro.js','/borrar.js','/control.js','/buscar.js','/manifest.webmanifest','/icons/icon-192.png','/vendor/jszip-3.10.1.min.js','/vendor/qrcode-1.4.4.js','/vendor/fonts/inter-latin-wght-normal.woff2','/marca/kairoth-compacto.svg','/marca/kairoth-simbolo.svg','/marca/kairoth-vertical.svg','/marca/kairoth-horizontal.svg','/marca/kairoth-simbolo-azul.svg','/marca/favicon.svg','/etapa-rapida.js','/navegacion.js','/instalar.js','/capturar.js','/epp/arnes.png','/epp/atencion.png','/epp/auditiva.png','/epp/bata.png','/epp/calzado.png','/epp/careta.png','/epp/casco.png','/epp/cofia.png','/epp/cubrebocas.png','/epp/equipo.png','/epp/faja.png','/epp/guantes.png','/epp/lentes.png','/epp/mascarilla.png','/epp/pechera-calor.png','/epp/pechera-quimicos.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
// Este trabajador gestiona únicamente los recursos de la aplicación.
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(k => /^kairoth-v\d+$/.test(k) && k !== V)
    .map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
const archivos = new Set(SHELL), PAGINAS = new Set(['/', '/movil/']);
self.addEventListener('fetch', e => {
  const req = e.request, u = new URL(req.url);
  if (req.method !== 'GET' || u.origin !== location.origin) return;
  // las páginas (la app completa en / y la del celular en /movil/) se guardan con la dirección de su carpeta
  const path = u.pathname.endsWith('/index.html') ? u.pathname.slice(0, -10) : u.pathname === '/movil' ? '/movil/' : u.pathname;
  const pagina = PAGINAS.has(path);
  if (!archivos.has(path) || (pagina && req.mode !== 'navigate')) return;
  const red = fetch(req);
  const guardar = red.then(r => {
    if (r.status === 200 && r.type === 'basic' && !r.redirected &&
        !/no-store|private/i.test(r.headers.get('cache-control') || '') &&
        pagina === /text\/html/i.test(r.headers.get('content-type') || '') &&
        !u.search) {
      const copia = r.clone();
      return caches.open(V).then(c => c.put(path, copia));
    }
  });
  e.waitUntil(guardar.catch(() => {}));
  e.respondWith(red.catch(async err => {
    const local = await (await caches.open(V)).match(path);
    if (local) return local;
    throw err;
  }));
});
// Tocar un aviso lleva a su pantalla: en la ventana que ya está abierta, o en una nueva.
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const href = (e.notification.data || {}).href || '#avisos';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(ventanas => {
    const v = ventanas.find(c => new URL(c.url).pathname === '/');
    if (!v) return self.clients.openWindow('/' + href);
    v.postMessage({ t: 'ir', href });
    return v.focus();
  }));
});
