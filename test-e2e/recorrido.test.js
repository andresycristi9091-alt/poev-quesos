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

test('una dirección desconocida ya no muestra Inicio en silencio; una etapa retirada se explica', opc, async () => {
  const { page, ctx } = await entrar(E, 'demo.admin', '#no-existe');
  assert.match(await texto(page, '#main'), /No encontramos esta página/);
  await page.goto(E.url + '/#proceso-EST');
  await page.waitForSelector('h1:has-text("no está en Procesos")');
  const t = await texto(page, '#main');
  assert.match(t, /POEV-EST-001/);
  assert.match(t, /Volver a Procesos/);
  // «Saltar al contenido» lleva el foco al contenido sin cambiar de pantalla
  await page.goto(E.url + '/#procesos');
  await page.waitForSelector('h1:has-text("Procesos")');
  // Al cambiar el hash la aplicación enfoca main. Una carga nueva inicia el orden de tabulación.
  await page.reload();
  await page.waitForSelector('h1:has-text("Procesos")');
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
  const rutas = ['inicio', 'pendientes?tipo=datos', 'pendientes?tipo=fotos', 'procesos', 'proceso-REC', 'sipoc', 'diagramas', 'quesos', 'maquinas', 'subir', 'manuales', 'manuales?etapa=REC', 'poev-poev-rec-001', 'entrenar-poev-pas-001', 'maestra', 'mas', 'fuentes', 'guia', 'respaldo', 'ajustes', 'empresa', 'auditoria', 'puesta', 'nuevo-proceso', 'borrar', 'sistema'];
  for (const r of rutas) {
    await page.goto(E.url + '/#' + r);
    await page.waitForTimeout(250);
    const t = await texto(page, '#main');
    assert.doesNotMatch(t, /Error al dibujar|No encontramos esta página/, '#' + r);
  }
  // pestañas del documento: ficha, diagrama, documento completo, evaluación y versiones
  await page.goto(E.url + '/#poev-poev-rec-001');
  for (const t of ['ficha', 'flujo', 'completo', 'eval', 'hist', 'pasos']) {
    await page.click(`[data-act="ptab"][data-t="${t}"]`);
    await page.waitForTimeout(200);
    assert.doesNotMatch(await texto(page, '#main'), /Error al dibujar/, 'pestaña ' + t);
    // el diagrama usa las mismas categorías que los requisitos del documento
    if (t === 'flujo') assert.match(await texto(page, '.rev summary'), /[1-9]\d* impiden? aprobar/);
  }
  assert.deepEqual(errores, []);
  await ctx.close();
});
