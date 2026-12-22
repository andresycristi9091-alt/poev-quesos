/* Procesos en pocos pasos: varias etapas de una vez, actividades como lista, datos en un cuadro y documento con sus pasos.
   Datos ficticios. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { preparar, entrar, texto, hayNavegador } = require('./_navegador');

const opc = { skip: hayNavegador ? false : 'Se necesita Playwright con Chromium' };
let E;
test.before(async () => { if (hayNavegador) E = await preparar() });
test.after(async () => { if (E) await E.cerrar() });
const etapa = (page, id) => page.evaluate(i => APP.S().etapas[i], id);

test('de una empresa vacía a una etapa con documento, sin pasar por la ficha completa', opc, async () => {
  const { page, ctx, errores } = await entrar(E, 'vacia.admin', '#procesos');
  await page.click('#main [data-px=nuevas]');
  await page.click('[data-px=nuevas-ok]');
  assert.match(await texto(page, '#px-e'), /Escribe al menos una etapa/);
  await page.fill('#px-t', '1. Recepción\n2. Pasteurización\n3. Envasado\n4. envasado');
  assert.equal(await page.locator('#px-l li').count(), 3, 'la repetida no cuenta');
  await page.click('[data-px=nuevas-ok]');
  await page.waitForFunction(() => document.querySelectorAll('tr[data-buscar]').length === 3);
  const S = await page.evaluate(() => APP.etapas().map(e => [e.nombre, e.orden, e.lev, e.tipo]));
  assert.deepEqual(S, [['Recepción', 1, 'Por levantar', 'principal'], ['Pasteurización', 2, 'Por levantar', 'principal'], ['Envasado', 3, 'Por levantar', 'principal']]);
  // volver a pegar la lista con una más agrega solo esa
  await page.click('#main [data-px=nuevas]');
  await page.fill('#px-t', 'Recepción\nPasteurización\nEnvasado\nDespacho');
  assert.equal(await page.locator('#px-l li:has-text("ya existe")').count(), 3);
  await page.click('[data-px=nuevas-ok]');
  await page.waitForFunction(() => location.hash === '#proceso-DES');
  assert.equal((await etapa(page, 'DES')).orden, 4);
  // actividades desde la lista
  await page.goto(E.url + '/#procesos');
  await page.click('[data-px=act][data-id=REC]');
  await page.fill('#px-t', 'Recibir el camión\nMedir la temperatura\n¿Está en rango? Si no: avisar a calidad');
  assert.match(await texto(page, '#px-n'), /3 actividades · 1 es una decisión/);
  await page.click('[data-px=act-ok]');
  await page.waitForFunction(() => APP.S().etapas.REC.actividades.length === 3);
  assert.equal((await etapa(page, 'REC')).lev, 'En levantamiento');
  // datos: lo que sale de la anterior se ofrece, no se escribe solo
  await page.click('#main [data-px=datos][data-id=REC]');
  await page.fill('#px-resp', 'Jefe de recepción'); await page.fill('#px-entradas', 'Leche cruda'); await page.fill('#px-salidas', 'Leche recibida');
  await page.click('[data-px=datos-ok]');
  await page.waitForFunction(() => APP.S().etapas.REC.salidas === 'Leche recibida');
  await page.goto(E.url + '/#proceso-PAS');
  await page.evaluate(() => window.PROCS.abrirDatos('PAS'));
  assert.equal(await page.inputValue('#px-entradas'), '');
  await page.click('[data-px=usar][data-k=entradas]');
  assert.equal(await page.inputValue('#px-entradas'), 'Leche recibida');
  await page.click('#modal [data-act=cerrar]');
  // documento con las actividades como pasos
  await page.goto(E.url + '/#proceso-REC');
  await page.click('.px-p [data-px=lev]');
  await page.waitForFunction(() => APP.S().etapas.REC.lev === 'Levantado');
  await page.click('.px-p [data-px=doc]');
  assert.equal(await page.inputValue('#nd-e'), 'REC');
  assert.equal(await page.inputValue('#nd-ti'), 'Recepción');
  await page.click('#nd-f [type=submit]');
  await page.waitForFunction(() => location.hash.startsWith('#poev-'));
  assert.equal(await page.evaluate(() => Object.values(APP.S().poev)[0].pasos.length), 3);
  await page.goto(E.url + '/#proceso-REC');
  await page.waitForSelector('h1:has-text("Recepción")');
  assert.equal(await page.locator('.px-p').count(), 0, 'nada pendiente');
  assert.deepEqual(errores, []);
  await ctx.close();
});

test('si otra persona guarda la etapa mientras tanto, no se pisa y lo escrito sigue ahí', opc, async () => {
  const a = await entrar(E, 'demo.editor', '#proceso-CUA'), b = await entrar(E, 'demo.admin', '#proceso-CUA');
  await a.page.evaluate(() => window.PROCS.abrirActs('CUA'));
  await a.page.fill('#px-t', 'Agregar cuajo');
  await b.page.evaluate(() => APP.write('etapas/CUA', { resp: 'Quesero' }, true));
  await a.page.click('[data-px=act-ok]');
  await a.page.waitForFunction(() => /Otra persona guardó/.test(document.querySelector('#px-e').textContent));
  assert.equal(await a.page.inputValue('#px-t'), 'Agregar cuajo');
  await a.page.click('#modal [data-act=cerrar]');
  // la ficha completa tampoco pisa
  await a.page.waitForFunction(() => APP.S().etapas.CUA.resp === 'Quesero', null, { timeout: 40000 });
  await a.page.evaluate(() => window.PROC.openForm('CUA'));
  await a.page.fill('#pe-nombre', 'Cuajado lento');
  await b.page.evaluate(() => APP.write('etapas/CUA', { resp: 'Maestro quesero' }, true));
  await a.page.click('#modal [data-pa=guardar] >> nth=0');
  await a.page.waitForSelector('.toast:has-text("Otra persona guardó esta etapa")');
  assert.equal(await a.page.inputValue('#pe-nombre'), 'Cuajado lento');
  await b.page.reload();
  // al recargar aparece primero la copia del equipo y luego lo del servidor
  await b.page.waitForFunction(() => window.APP && (APP.S().etapas.CUA || {}).resp === 'Maestro quesero');
  assert.notEqual((await etapa(b.page, 'CUA')).nombre, 'Cuajado lento');
  assert.deepEqual([...a.errores, ...b.errores], []);
  await a.ctx.close(); await b.ctx.close();
});

test('quien solo consulta ve qué falta, sin botones para cambiarlo', opc, async () => {
  const { page, ctx, errores } = await entrar(E, 'demo.lector', '#procesos');
  assert.match(await texto(page, 'tr[data-buscar]'), /Falta: actividades/);
  for (const r of ['procesos', 'proceso-REC', 'sipoc']) {
    await page.goto(E.url + '/#' + r); await page.waitForTimeout(300);
    assert.equal(await page.locator('#main :is([data-px],[data-pa=editar],[data-pa=borrar],[data-pa=ordenar],[data-pl])').count(), 0, r);
  }
  await page.goto(E.url + '/#proceso-REC');
  assert.equal(await page.locator('.px-p li').count(), 4);
  assert.deepEqual(errores, []);
  await ctx.close();
});
