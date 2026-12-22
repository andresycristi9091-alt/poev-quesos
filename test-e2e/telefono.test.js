/* Kairoth en el teléfono: la app completa (no Terreno). Criterios de aceptación con datos ficticios:
   - el menú y la barra de abajo llevan a las mismas secciones que la barra del computador;
   - ninguna pantalla se sale del ancho, de 320 px a 1920 px y con el teléfono acostado;
   - «atrás» de Android cierra lo que está abierto encima antes de cambiar de pantalla;
   - los avisos se muestran por el service worker, que es la única vía que Android acepta;
   - al publicar una versión, se avisa a la pantalla que quedó atrás y no a la que ya se abrió con lo nuevo;
   - la página para instalarla explica los pasos y entrega el archivo de Android;
   - los formularios en diálogo ordenan sus campos en columnas y no roban el foco;
   - si el servidor no responde, se ve el motivo y cómo seguir, sin barras vacías. */
const test = require('node:test');
const http = require('node:http');
const assert = require('node:assert/strict');
const { preparar, entrar, texto, hayNavegador } = require('./_navegador');
const opc = { skip: hayNavegador ? false : 'Requiere Playwright' };
const TEL = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
let E;
test.before(async () => { if (hayNavegador) E = await preparar() });
test.after(async () => { if (E) await E.cerrar() });
/* cambia de pantalla y espera a que esté dibujada: el manejador de la app corre antes que este */
const ir = (page, ruta) => page.evaluate(r => new Promise(ok => {
  if (location.hash === '#' + r) return ok();
  addEventListener('hashchange', function listo(e) {
    if (!e.newURL.endsWith('#' + r)) return;
    removeEventListener('hashchange', listo); requestAnimationFrame(() => requestAnimationFrame(() => ok()));
  });
  location.hash = r;
}), ruta);
const secciones = page => page.evaluate(() => [...new Set([...document.querySelectorAll('#lat a[href^="#"],#bot a[href^="#"]')].map(a => a.getAttribute('href')))].sort());

test('el menú del teléfono tiene todas las secciones del computador y cada una abre', opc, async () => {
  const pc = await entrar(E, 'demo.admin'), tel = await entrar(E, 'demo.admin', '#inicio', TEL);
  try {
    await tel.page.click('#bot [data-nav=abrir]');
    const en = await secciones(tel.page);
    assert.deepEqual(en, await secciones(pc.page), 'son las mismas secciones');
    assert.ok(en.length >= 25, 'hay ' + en.length + ' secciones');
    const fuera = await tel.page.evaluate(() => [...document.querySelectorAll('#lat a[href^="#"]')].filter(a => a.checkVisibility() && (a.getBoundingClientRect().right > innerWidth + 1 || a.getBoundingClientRect().height < 44)).map(a => a.textContent.trim()));
    assert.deepEqual(fuera, [], 'caben y se pueden tocar con el dedo');
    await tel.page.keyboard.press('Escape');
    const mal = [];
    for (const h of en) {
      await ir(tel.page, h.slice(1));
      const t = await tel.page.evaluate(() => ({ t: document.querySelector('main h1')?.innerText, e: /Error al dibujar|No encontramos esta página/.test(document.querySelector('main').innerText), w: document.documentElement.scrollWidth - innerWidth }));
      if (!t.t || t.e || t.w > 1) mal.push([h, t]);
    }
    assert.deepEqual(mal, []);
    assert.deepEqual(tel.errores, []);
  } finally { await pc.ctx.close(); await tel.ctx.close() }
});

test('ninguna pantalla se sale del ancho entre 320 y 1920 px ni con el teléfono acostado', opc, async () => {
  const { page, ctx, errores } = await entrar(E, 'demo.admin');
  try {
    const mal = [];
    for (const ruta of ['inicio', 'supervision', 'procesos', 'proceso-REC', 'mapa', 'manuales', 'poev-poev-rec-001', 'maestra', 'riesgos', 'pedido', 'instalar', 'capturar']) {
      await ir(page, ruta);
      for (const [width, height] of [[320, 640], [600, 960], [768, 1024], [844, 390], [1920, 1080]]) {
        await page.setViewportSize({ width, height });
        await page.evaluate(() => new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(() => ok()))));
        const f = await page.evaluate(() => {
          const fijos = [...document.querySelectorAll('header.top button,header.top a,#bot a,#bot button')].filter(e => e.checkVisibility()).filter(e => { const r = e.getBoundingClientRect(); return r.right > innerWidth + 1 || r.left < -1 || r.width < 30 }).map(e => e.id || e.textContent.trim());
          return { de: document.documentElement.scrollWidth - innerWidth, fijos };
        });
        if (f.de > 1 || f.fijos.length) mal.push([ruta, width, f]);
      }
    }
    assert.deepEqual(mal, []);
    assert.deepEqual(errores, []);
  } finally { await ctx.close() }
});

test('en el teléfono la cabecera dice dónde se está y vuelve un nivel', opc, async () => {
  const { page, ctx } = await entrar(E, 'demo.admin', '#manuales', TEL);
  try {
    assert.equal(await page.isVisible('#vol'), false, 'en una sección principal no hay a dónde volver');
    await page.click('#list a[href^="#poev-"]');
    await page.waitForSelector('#vol:visible');
    assert.match(await page.getAttribute('#vol', 'aria-label'), /Documentos/);
    await page.click('#vol');
    await page.waitForFunction(() => location.hash.startsWith('#manuales'));
    for (const r of ['empresa', 'respaldo']) { await ir(page, r); assert.ok((await texto(page, 'main h1')).length > 3); }
  } finally { await ctx.close() }
});

test('volver desde «Ingresar nuevo proceso» lo cancela, igual que el enlace de la página', opc, async () => {
  const { page, ctx } = await entrar(E, 'demo.admin', '#inicio', TEL);
  try {
    await ir(page, 'procesos'); await ir(page, 'nuevo-proceso');
    await page.fill('#wn', 'Prensa nueva');
    await page.selectOption('[data-w=etapa]', { index: 1 });
    await page.click('[data-pa=wnext]');
    await page.waitForSelector('.wdocs');
    await page.click('#vol');
    await page.waitForFunction(() => APP.cur() === 'procesos');
    await page.goBack();
    await page.waitForFunction(() => APP.cur() === 'inicio');
    await ir(page, 'nuevo-proceso');
    assert.equal(await page.inputValue('#wn'), '', 'empieza de cero, no en el paso que quedó abandonado');
  } finally { await ctx.close() }
});

/* Chromium manda la petición de cierre (tecla Escape aquí, gesto o botón «atrás» en Android) al CloseWatcher. La tecla se le
   oculta a la app desde antes de que cargue, para comprobar solo ese camino. */
test('«atrás» de Android cierra el menú, la búsqueda y los diálogos sin salir de la pantalla', opc, async () => {
  const { page, ctx, errores } = await entrar(E, 'demo.admin', '#procesos', TEL);
  try {
    if (!await page.evaluate(() => 'CloseWatcher' in window)) return;
    await page.addInitScript(() => addEventListener('keydown', e => { if (e.isTrusted && e.key === 'Escape') e.stopImmediatePropagation() }, true));
    await page.reload(); await page.waitForFunction(() => window.APP && APP.ready);
    const atras = () => page.keyboard.press('Escape');
    await page.click('#gsb'); await page.waitForSelector('#modal2 .box');
    await atras(); await page.waitForSelector('#modal2 .box', { state: 'detached' });
    await page.click('#bot [data-nav=abrir]'); await page.click('.lat-yo'); await page.waitForSelector('.um');
    await atras(); await page.waitForSelector('.um', { state: 'detached' });
    await ir(page, 'poev-poev-rec-001');
    await page.click('[data-act=editar]:visible'); await page.waitForSelector('#modal .box');
    await page.locator('#modal input[type=text]:visible,#modal input:not([type]):visible').first().fill('Recepción de leche cruda');
    let preguntas = 0; page.on('dialog', d => { preguntas++; preguntas === 1 ? d.dismiss() : d.accept() });
    await atras(); await page.waitForTimeout(300);
    assert.equal(await page.isVisible('#modal .box'), true, 'con cambios sin guardar pregunta, y al cancelar sigue abierto');
    await atras(); await page.waitForSelector('#modal .box', { state: 'detached' });
    assert.equal(preguntas, 2);
    assert.equal(new URL(page.url()).hash, '#poev-poev-rec-001', 'sigue en el mismo documento');
    assert.deepEqual(errores, []);
  } finally { await ctx.close() }
});

/* El navegador sin ventana niega el permiso: se finge concedido y se anota lo que recibe el service worker. */
test('los avisos se muestran por el service worker y al tocarlos llevan a su pantalla', opc, async () => {
  const { page, ctx, errores } = await entrar(E, 'demo.admin', '#inicio', { ...TEL, serviceWorkers: 'allow' });
  try {
    await page.addInitScript(() => {
      window.PEDIDOS = [];
      const N = function () { throw new TypeError("Failed to construct 'Notification': Illegal constructor.") };
      N.permission = 'granted'; N.requestPermission = async () => 'granted'; window.Notification = N;
      ServiceWorkerRegistration.prototype.showNotification = async function (t, o) { window.PEDIDOS.push([t, o]) };
    });
    await page.reload(); await page.waitForFunction(() => window.APP && APP.ready);
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => 1));
    await ir(page, 'avisos'); await page.click('[data-av="notif-si"]');
    await page.evaluate(() => {
      window.Avisos.calcular = () => [{ id: 'p1', t: 'Capacitación por vencer', d: 'POEV-REC-001', href: '#capacitacion', k: 'warn' }];
    });
    await page.waitForFunction(() => { dispatchEvent(new HashChangeEvent('hashchange')); return window.PEDIDOS.some(p => p[0] === 'Capacitación por vencer') }, null, { timeout: 15000, polling: 600 });
    const o = (await page.evaluate(() => window.PEDIDOS.find(p => p[0] === 'Capacitación por vencer')))[1];
    assert.equal(o.data.href, '#capacitacion'); assert.equal(o.badge, '/icons/aviso.png');
    const mensaje = href => page.evaluate(h => navigator.serviceWorker.dispatchEvent(new MessageEvent('message', { data: { t: 'ir', href: h } })), href);
    await mensaje('#capacitacion'); await page.waitForFunction(() => APP.cur() === 'capacitacion');
    await mensaje('https://otro.sitio/'); await page.waitForTimeout(150);
    assert.equal(new URL(page.url()).hash, '#capacitacion', 'solo abre pantallas de la app');
    assert.deepEqual(errores, []);
  } finally { await ctx.close() }
});

test('la página de la app explica cómo instalarla y entrega el archivo de Android', opc, async () => {
  const { page, ctx, errores } = await entrar(E, 'demo.lector', '#inicio', TEL);
  try {
    await page.click('#bot [data-nav=abrir]'); await page.click('#lat a[href="#instalar"]');
    await page.waitForSelector('.ins-app');
    assert.equal(await texto(page, 'main h1'), 'Kairoth en tu teléfono');
    assert.match(await texto(page, 'main'), /iPhone y iPad/);
    const r = await page.request.get(E.url + (await page.getAttribute('main a[href$=".apk"]', 'href')));
    assert.equal(r.status(), 200);
    assert.equal((await r.body()).subarray(0, 4).toString('hex'), '504b0304', 'es un archivo de aplicación');
    const rotas = await page.evaluate(async () => { const I = [...document.querySelectorAll('.ins-cap img')]; I.forEach(i => { i.loading = 'eager' }); await Promise.all(I.map(i => i.decode().catch(() => 0))); return I.filter(i => !i.naturalWidth).length });
    assert.equal(rotas, 0, 'las capturas cargan');
    assert.deepEqual(errores, []);
  } finally { await ctx.close() }
});

test('los diálogos alinean los campos de una fila y dejan escribir a quien ya empezó', opc, async () => {
  for (const vista of [TEL, {}]) {
    const { page, ctx, errores } = await entrar(E, 'demo.admin', '#kpi', vista);
    try {
      await page.locator('main button.p', { hasText: 'Nuevo indicador' }).click(); await page.waitForSelector('#kpm');
      const [meta, uni] = await page.evaluate(() => ['#kpm', '#kpu'].map(s => { const r = document.querySelector(s).getBoundingClientRect(); return [Math.round(r.top), Math.round(r.width)] }));
      assert.deepEqual(meta, uni, 'misma altura y mismo ancho');
      await page.keyboard.press('Escape'); await page.waitForSelector('#modal2 .box', { state: 'detached' });
      await ir(page, 'bandeja');
      await page.locator('main button', { hasText: /tarea/i }).first().click(); await page.waitForSelector('#tka');
      await page.fill('#tka', 'demo.editor'); await page.waitForTimeout(150);
      assert.equal(await page.evaluate(() => document.activeElement.id), 'tka', 'el foco no salta al primer campo');
      /* el cuadro lleva el foco a su primer campo un instante después de abrirse: si para entonces ya se escribe en otro, no se mueve */
      const salta = await page.evaluate(async () => {
        const mal = [], espera = ms => new Promise(ok => setTimeout(ok, ms));
        for (const [abrir, primero, otro] of [[() => window.PROCS.abrirDatos('REC'), '#px-resp', '#px-entradas'], [() => APP.nuevoDoc(), '#nd-ti', '#nd-ps'], [() => document.querySelector('main [data-tn=tarea]').click(), '#tkt', '#tkp']]) {
          APP.closeModal('#modal2'); APP.closeModal('#modal'); abrir(); document.querySelector(otro).focus(); await espera(140);
          if (document.activeElement !== document.querySelector(otro)) mal.push('quitó el foco de ' + otro);
          APP.closeModal('#modal2'); APP.closeModal('#modal'); abrir(); await espera(140);
          if (document.activeElement !== document.querySelector(primero)) mal.push('no llevó el foco a ' + primero);
        }
        return mal;
      });
      assert.deepEqual(salta, []);
      assert.deepEqual(errores, []);
    } finally { await ctx.close() }
  }
});

test('Terreno: el ingreso muestra su ícono y no dice «Todo enviado» antes de entrar', opc, async () => {
  const ctx = await E.nav.newContext(TEL), page = await ctx.newPage();
  try {
    await page.goto(E.url + '/movil/'); await page.waitForSelector('#mv-u');
    assert.equal((await page.textContent('#mv-red')).trim(), '');
    assert.ok(await page.evaluate(() => { const i = document.querySelector('.mv-card img, form img, main img'); return i && i.complete && i.naturalWidth > 0 }));
    assert.equal(await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle), 'none', 'el contenido recibe el foco sin dibujar un marco');
  } finally { await ctx.close() }
});

test('al publicar una versión se avisa a la pantalla que quedó atrás, no a la que ya se abrió con lo nuevo', opc, async () => {
  let version = 'kairoth-v900001';
  /* el mismo servidor, con la versión publicada que se indique */
  const sitio = http.createServer((q, r) => q.pipe(http.request(E.url + q.url, { method: q.method, headers: q.headers }, x => {
    if (q.url !== '/sw.js') { r.writeHead(x.statusCode, x.headers); x.pipe(r); return }
    const partes = []; x.on('data', d => partes.push(d));
    x.on('end', () => { r.writeHead(200, { 'content-type': 'text/javascript', 'cache-control': 'no-cache' }); r.end(String(Buffer.concat(partes)).replace(/kairoth-v\d+/, version)) });
  })));
  await new Promise(ok => sitio.listen(0, ok));
  const url = 'http://localhost:' + sitio.address().port;
  const cambios = (page, n) => page.waitForFunction(k => window.cambios >= k, n, { timeout: 20000 });
  const contar = () => navigator.serviceWorker.addEventListener('controllerchange', () => { window.cambios = (window.cambios || 0) + 1 });
  const { page, ctx } = await entrar({ url, nav: { newContext: async o => { const c = await E.nav.newContext(o); await c.addInitScript(contar); return c } } }, 'demo.admin', '#inicio', TEL);
  try {
    await cambios(page, 1);
    assert.equal(await page.locator('#upd').count(), 0, 'la primera instalación no es una versión nueva');
    version = 'kairoth-v900002';
    const nueva = await ctx.newPage(); await nueva.goto(url + '/#inicio');
    await cambios(nueva, 1); await cambios(page, 2);
    await page.waitForSelector('#upd', { timeout: 5000 });
    assert.equal(await nueva.locator('#upd').count(), 0, 'la que se abrió con lo nuevo no tiene nada que actualizar');
    assert.equal(await page.locator('#upd button.p').evaluate(b => b.scrollWidth <= b.clientWidth), true, '«Actualizar» se lee completo');
    await page.click('#upd button.p');
    await page.waitForFunction(() => !document.querySelector('#upd') && document.querySelector('main h1'));
  } finally { await ctx.close(); sitio.closeAllConnections(); await new Promise(ok => sitio.close(ok)) }
});

test('si el servidor no responde, dice el motivo y deja reintentar, sin barras vacías', opc, async () => {
  for (const vista of [TEL, { viewport: { width: 1440, height: 900 } }]) {
    const ctx = await E.nav.newContext({ ...vista, serviceWorkers: 'block' }), page = await ctx.newPage(), cae = '**/api/auth*';
    try {
      await page.route(cae, r => r.fulfill({ status: 503, contentType: 'application/json', body: '{"error":"El servidor no responde. Inténtalo en unos minutos."}' }));
      await page.goto(E.url + '/'); await page.waitForSelector('main h1:has-text("No se pudo abrir la plataforma")');
      assert.match(await texto(page, 'main'), /El servidor no responde/);
      assert.deepEqual(await page.evaluate(() => ['#bot', '#lat', '#atajos', '#gsb', '#mnu', '#vol'].filter(s => document.querySelector(s)?.getClientRects().length)), [], 'nada que no sirva sin sesión');
      await page.unroute(cae); await page.click('main button:has-text("Reintentar")'); await page.waitForSelector('#lgn');
    } finally { await ctx.close() }
  }
});
