/* Fase 0 en el navegador: dos personas anotan en la misma ficha de máquina y ninguna observación se pierde.
   Lácteos Ficticios Demo (datos ficticios). */
const test = require('node:test');
const assert = require('node:assert/strict');
const { preparar, entrar, hayNavegador } = require('./_navegador');

const opc = { skip: hayNavegador ? false : 'Playwright no está instalado en este equipo' };
let E;
test.before(async () => { if (hayNavegador) E = await preparar() });
test.after(async () => { if (E) await E.cerrar() });

const ficha = page => page.evaluate(async () => (await (await fetch('/api/db?cols=maquinas', { credentials: 'same-origin' })).json()).d.maquinas['MQ-DOS']);

test('máquina: quien tenía la ficha abierta anota después que otra persona y se guardan las dos observaciones', opc, async () => {
  const uno = await entrar(E, 'demo.admin', '#maquinas');
  await uno.page.evaluate(() => APP.write('maquinas/MQ-DOS', { nombre: 'Prensa de prueba', etapa: 'REC', obs: [], fuentes: [] }));
  await uno.page.waitForFunction(() => !!(APP.S().maquinas || {})['MQ-DOS']);
  await uno.page.evaluate(() => { location.hash = 'maquina-MQ-DOS' });
  await uno.page.click('[data-mq="tab"][data-v="planta"]');
  await uno.page.click('.mqtipos [data-mq="obs"][data-id="MQ-DOS"][data-tipo="nota"]');
  await uno.page.waitForSelector('#mo_texto');
  await uno.page.fill('#mo_texto', 'Anotada por quien tenía la ficha abierta');

  // mientras tanto, otra persona guarda una observación en la misma ficha (la pestaña abierta no se entera: sin refrescos)
  const bloquear = r => r.request().method() === 'GET' ? r.abort() : r.continue();
  await uno.page.route('**/api/db?*', bloquear);
  const dos = await entrar(E, 'demo.editor', '#maquinas');
  await dos.page.waitForFunction(() => !!(APP.S().maquinas || {})['MQ-DOS']);
  const r = await dos.page.evaluate(async () => {
    const v = APP.db.ver('maquinas/MQ-DOS');
    const res = await fetch('/api/db', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ path: 'maquinas/MQ-DOS', op: 'update', base: v, data: { obs: [{ id: 'otra', n: 1, tipo: 'nota', texto: 'Anotada por otra persona' }] } }) });
    return res.status;
  });
  assert.equal(r, 200);

  const respuestas = [];
  uno.page.on('response', x => { if (x.request().method() === 'POST' && x.url().endsWith('/api/db')) respuestas.push(x.status()) });
  await uno.page.unroute('**/api/db?*', bloquear);
  await uno.page.click('[data-mq="osave"][data-v="1"]');
  // se consulta desde aquí: el guardado tarda un instante y puede reintentar tras el conflicto
  let d;
  for (let i = 0; i < 60; i++) { d = await ficha(uno.page); if (d.obs.length === 2) break; await uno.page.waitForTimeout(250); }
  assert.deepEqual(d.obs.map(o => o.texto).sort(), ['Anotada por otra persona', 'Anotada por quien tenía la ficha abierta']);
  assert.deepEqual(d.obs.map(o => o.n).sort(), [1, 2], 'la numeración no se repite');
  assert.deepEqual(respuestas, [409, 200], 'el primer intento choca con la versión de la otra persona y el reintento guarda');
  assert.deepEqual(uno.errores, []);
  assert.deepEqual(dos.errores, []);
  await uno.ctx.close(); await dos.ctx.close();
});
