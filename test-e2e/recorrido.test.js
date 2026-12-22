/* Recorrido principal de la fase 1, en un navegador real y con datos ficticios:
   Inicio → Continuar Recepción → resolver un pendiente → volver a Inicio. Más la navegación a la etapa (clic, enlace
   directo, recarga, atrás, adelante) y rutas inválidas. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { preparar, entrar, texto, hayNavegador } = require('./_navegador');

const opc = { skip: hayNavegador ? false : 'Playwright no está instalado en este equipo' };
let E;
test.before(async () => { if (hayNavegador) E = await preparar() });
test.after(async () => { if (E) await E.cerrar() });

test('la etapa se abre por su identificador desde Inicio, enlace directo, recarga, atrás y adelante', opc, async () => {
  const { page, ctx, errores } = await entrar(E, 'demo.admin');
  const fila = page.locator('.etr', { hasText: 'Recepción de leche e insumos' });
  await assert.doesNotReject(fila.waitFor());
  const ir = fila.getByRole('link', { name: /Continuar levantamiento/ });
  assert.equal(await ir.getAttribute('href'), '#proceso-REC');
  await ir.click();
  await page.waitForSelector('h1:has-text("Recepción de leche e insumos")');
  assert.equal(new URL(page.url()).hash, '#proceso-REC');
  await page.reload();
  await page.waitForSelector('h1:has-text("Recepción de leche e insumos")', { timeout: 15000 });
  await page.goBack();
  await page.waitForSelector('h1:has-text("Inicio")');
  await page.goForward();
  await page.waitForSelector('h1:has-text("Recepción de leche e insumos")');
  // «Ver documentos de la etapa» abre Documentos filtrado por esa etapa
  await page.goto(E.url + '/#inicio');
  await page.waitForSelector('h1:has-text("Inicio")');
  await page.locator('.etr', { hasText: 'Recepción de leche e insumos' }).getByRole('link', { name: /Ver documentos de la etapa/ }).click();
  await page.waitForSelector('#list .drow');
  assert.equal(await page.locator('#fe').inputValue(), 'REC');
  assert.deepEqual(await page.locator('#list .dc').allInnerTexts(), ['POEV-REC-001']);
  assert.deepEqual(errores, []);
  await ctx.close();
});

test('el foco va al contenido o al primer campo del cuadro, sin quitárselo al campo que ya se eligió', opc, async () => {
  const { page, ctx, errores } = await entrar(E, 'demo.editor');
  // sin diálogo: el foco pasa al contenido, como siempre
  await page.evaluate(() => { location.hash = '#manuales' });
  await page.waitForFunction(() => document.activeElement && document.activeElement.id === 'main');
  // diálogo abierto apenas cambia la pantalla (antes, 60 ms después el foco saltaba al contenido y lo escrito se perdía)
  const foco = await page.evaluate(async () => {
    const llego = new Promise(r => addEventListener('hashchange', r, { once: true }));
    location.hash = '#inicio'; await llego;
    APP.modal('Prueba de foco', '<label for="t-foco">Campo</label><input id="t-foco">');
    document.getElementById('t-foco').focus();
    await new Promise(r => setTimeout(r, 200));
    return document.activeElement.id;
  });
  assert.equal(foco, 't-foco');
  await page.keyboard.type('Revisora Ficticia');
  assert.equal(await page.inputValue('#t-foco'), 'Revisora Ficticia');
  await page.evaluate(() => APP.closeModal());
  // al abrir un cuadro el foco va a su primer campo, salvo que ya esté dentro (antes, 30 ms después volvía al primero)
  const foco2 = await page.evaluate(async () => {
    APP.modal('Prueba de foco', '<label for="t-uno">Uno</label><input id="t-uno"><label for="t-dos">Dos</label><input id="t-dos">');
    document.getElementById('t-dos').focus();
    await new Promise(r => setTimeout(r, 200));
    return document.activeElement.id;
  });
  assert.equal(foco2, 't-dos');
  await page.evaluate(() => APP.closeModal());
  await page.evaluate(() => APP.modal('Prueba de foco', '<label for="t-tres">Tres</label><input id="t-tres">'));
  await page.waitForFunction(() => document.activeElement && document.activeElement.id === 't-tres');
  await page.evaluate(() => APP.closeModal());
  assert.deepEqual(errores, []);
  await ctx.close();
});

test('una dirección desconocida ya no muestra Inicio en silencio; una etapa retirada se explica', opc, async () => {
  const { page, ctx } = await entrar(E, 'demo.admin', '#no-existe');
  assert.match(await texto(page, '#main'), /No encontramos esta página/);
  await page.goto(E.url + '/#proceso-EST');
  await page.waitForSelector('h1:has-text("no está en Procesos")');
  const t = await texto(page, '#main');
  assert.match(t, /POEV-EST-001/);
  assert.match(t, /Volver a Procesos/);
  // «Saltar al contenido» lleva el foco al contenido sin cambiar de pantalla. Se carga la página completa: tras un cambio
  // de dirección dentro de la app, el foco pasa solo al contenido a los 60 ms y, si llega tarde, se cruza con la tecla Tab
  await page.goto('about:blank');
  await page.goto(E.url + '/#procesos');
  await page.waitForSelector('h1:has-text("Procesos")');
  await page.waitForFunction(() => window.APP && window.APP.ready && Object.keys(window.APP.ready).length >= window.coleccionesActivas.length);
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(()=>document.activeElement.matches('a.skip')),true);
  await page.keyboard.press('Enter');
  assert.equal(new URL(page.url()).hash, '#procesos');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'main');
  await ctx.close();
});

test('Inicio → Continuar Recepción → completar el paso 2 → vuelve a Inicio con la siguiente tarea', opc, async () => {
  const { page, ctx, errores } = await entrar(E, 'demo.editor');
  const nxt = page.locator('.nxt');
  assert.match(await nxt.innerText(), /Continuar Recepción de leche e insumos/);
  assert.match(await nxt.innerText(), /El paso 2 todavía no indica qué se hace/);
  await page.evaluate(() => scrollTo(0, 0));
  await nxt.getByRole('button', { name: 'Completar paso 2' }).click();
  // el editor se abre con el foco en la acción del paso 2 y el aviso de retorno
  await page.waitForSelector('#ed [data-k="pasos.1.accion"]:focus');
  assert.match(await texto(page, '.edvuelta'), /Vienes de Inicio/);
  await page.keyboard.type('Registrar la temperatura de la leche');
  await page.locator('#modal [data-act=guardar]').first().click();
  await page.waitForSelector('h1:has-text("Inicio")');
  await page.waitForFunction(() => !document.querySelector('#modal').innerHTML);
  assert.equal(new URL(page.url()).hash, '#inicio');
  // la tarea resuelta se reemplaza por la siguiente
  await page.waitForFunction(() => /criterio del paso 3/.test(document.querySelector('.nxt').innerText));
  assert.doesNotMatch(await nxt.innerText(), /paso 2 todavía/);
  // y el documento conserva el cambio
  const accion = await page.evaluate(() => APP.S().poev['POEV-REC-001'].pasos[1].accion);
  assert.equal(accion, 'Registrar la temperatura de la leche');
  assert.deepEqual(errores, []);
  await ctx.close();
});

test('con la carga lenta, el enlace directo a la etapa dice «Cargando» y luego la abre (nunca «no existe»)', opc, async () => {
  const { page, ctx } = await entrar(E, 'demo.admin', '#procesos');
  // segunda pestaña sin copia local y con la base demorada 2,5 s
  // Compartir solo la sesión. Dos pestañas en el mismo contexto comparten IndexedDB.
  const limpio = await E.nav.newContext({storageState:await ctx.storageState()});
  const p2 = await limpio.newPage();
  await p2.route('**/api/db**', r => setTimeout(() => r.continue().catch(() => {}), 2500));
  await p2.goto(E.url + '/#proceso-REC');
  await p2.waitForSelector('text=Cargando la etapa REC', { timeout: 5000 });
  assert.doesNotMatch(await texto(p2, '#main'), /no está en Procesos|No existe/);
  await p2.waitForSelector('h1:has-text("Recepción de leche e insumos")', { timeout: 15000 });
  await limpio.close();
  await page.close();
  await ctx.close();
});

test('el lector ve el estado sin botones para editar ni aprobar', opc, async () => {
  const { page, ctx } = await entrar(E, 'demo.lector');
  const t = await texto(page, '.nxt');
  assert.match(t, /documentos vigentes|Aún no hay documentos vigentes/);
  assert.equal(await page.locator('.nxt [data-act=ircampo]').count(), 0);
  assert.equal(await page.locator('[data-act=nuevo]').count(), 0);
  assert.doesNotMatch(await texto(page, '#main'), /Etapa por verificar/);
  await ctx.close();
});

test('las pantallas existentes siguen abriendo sin errores (prueba de humo)', opc, async () => {
  const { page, ctx, errores } = await entrar(E, 'demo.admin');
  const rutas = ['inicio', 'pendientes?tipo=datos', 'pendientes?tipo=fotos', 'procesos', 'proceso-REC', 'sipoc', 'diagramas', 'productos', 'maquinas', 'subir', 'manuales', 'manuales?etapa=REC', 'poev-poev-rec-001', 'entrenar-poev-pas-001', 'maestra', 'mas', 'fuentes', 'guia', 'respaldo', 'ajustes', 'empresa', 'auditoria', 'puesta', 'nuevo-proceso', 'borrar', 'sistema', 'buscar', 'buscar?q=recepcion&vig=1'];
  for (const r of rutas) {
    await page.goto(E.url + '/#' + r);
    await page.waitForTimeout(250);
    const t = await texto(page, '#main');
    assert.doesNotMatch(t, /Error al dibujar|No encontramos esta página/, '#' + r);
  }
  // la dirección anterior a la Fase 3 lleva a la nueva
  await page.goto(E.url + '/#quesos');
  await page.waitForFunction(() => location.hash === '#productos');
  assert.match(await texto(page, '#main'), /Tipos de producto/);
  // pestañas del documento: ficha, diagrama, documento completo, evaluación y versiones
  await page.goto(E.url + '/#poev-poev-rec-001');
  for (const t of ['ficha', 'flujo', 'completo', 'eval', 'hist', 'pasos']) {
    if (!['pasos', 'completo'].includes(t) && !(await page.locator('.ds-vistas[open]').count())) await page.click('.ds-vistas > summary');
    await page.click(`[data-act="ptab"][data-t="${t}"]`);
    await page.waitForTimeout(200);
    assert.doesNotMatch(await texto(page, '#main'), /Error al dibujar/, 'pestaña ' + t);
    // el diagrama usa las mismas categorías que los requisitos del documento
    if (t === 'flujo') assert.match(await texto(page, '.rev summary'), /[1-9]\d* impiden? aprobar/);
  }
  assert.deepEqual(errores, []);
  await ctx.close();
});

test('lo recién guardado no vuelve atrás cuando llega tarde una sincronización que salió antes de guardar', opc, async () => {
  const { page, ctx, errores } = await entrar(E, 'demo.admin');
  const cod = 'POEV-PAS-001';
  // un primer cambio: queda dentro de la ventana que el servidor reenvía en cada consulta de cambios
  await page.evaluate(c => APP.db.doc('poev/' + c).update({ titulo: 'Título uno' }), cod);
  await page.waitForFunction(c => APP.S().poev[c].titulo === 'Título uno', cod);
  // la próxima consulta de cambios se lee en el servidor ahora (con «Título uno»), pero su respuesta se entrega después
  let leida, soltar, n = 0;
  const yaLeida = new Promise(r => { leida = r }), suelta = new Promise(r => { soltar = r });
  await page.route(/\/api\/db\?cols=.*since=/, async route => {
    if (n++) return route.continue();
    const resp = await route.fetch(); leida(); await suelta; await route.fulfill({ response: resp });
  });
  await page.evaluate(() => { APP.db.refrescar() });
  await yaLeida;
  // se guarda otro cambio mientras esa respuesta vieja viene en camino
  await page.evaluate(c => APP.db.doc('poev/' + c).update({ titulo: 'Título dos' }), cod);
  assert.equal(await page.evaluate(c => APP.S().poev[c].titulo, cod), 'Título dos');
  await page.evaluate(c => { window.__volvio = false; window.__vigia = setInterval(() => { if (APP.S().poev[c].titulo !== 'Título dos') window.__volvio = true }, 5) }, cod);
  soltar();
  await page.waitForTimeout(1500);
  assert.equal(await page.evaluate(() => window.__volvio), false, 'la pantalla no debe volver a «Título uno»');
  assert.ok(n >= 2, 'después de guardar se consulta de nuevo, sin quedarse con la respuesta que ya venía en camino');
  await page.unroute(/\/api\/db\?cols=.*since=/);
  const otra = await entrar(E, 'demo.editor');
  assert.equal(await otra.page.evaluate(c => APP.S().poev[c].titulo, cod), 'Título dos');
  await otra.ctx.close();
  assert.deepEqual(errores, []);
  await ctx.close();
});
