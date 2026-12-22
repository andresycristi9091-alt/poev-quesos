/* Documentos en pocos pasos: crear con la lista de pasos, subir varias fotos juntas, ver lo que falta por tarea,
   confirmar varios pasos a la vez y elegir qué secciones se exigen. Datos ficticios. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { preparar, entrar, texto, hayNavegador } = require('./_navegador');
const opc = { skip: hayNavegador ? false : 'Playwright no está instalado' };
let E;
test.before(async () => { if (hayNavegador) E = await preparar() });
test.after(async () => { if (E) await E.cerrar() });
const PX = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const foto = n => ({ name: n, mimeType: 'image/png', buffer: PX });
const servidor = page => page.evaluate(async () => (await (await fetch('/api/db?cols=poev,config', { credentials: 'same-origin' })).json()).d);
const crear = async (page, titulo, pasos) => {
  await page.click('#main [data-act=nuevo]'); await page.waitForSelector('#nd-f');
  await page.fill('#nd-ti', titulo); await page.selectOption('#nd-e', 'PAS');
  if (pasos) await page.fill('#nd-ps', pasos);
  await page.click('#nd-f [type=submit]');
  // otro documento vacío en la etapa (lo deja una prueba anterior): se avisa y aquí se elige crear otro
  await page.waitForFunction(() => /^#poev-/.test(location.hash) || document.querySelector('#modal2 [data-act="dup-otro"]'));
  if (await page.locator('#modal2 [data-act="dup-otro"]').count()) await page.click('#modal2 [data-act="dup-otro"]');
  await page.waitForFunction(() => /^#poev-/.test(location.hash) && document.querySelector('.doc-actions'));
  return page.evaluate(() => location.hash.slice(6).toUpperCase());
};

test('crear en una pantalla: nombre, etapa y pasos pegados; después se agregan pasos y fotos sin abrir el editor', opc, async () => {
  const { page, ctx, errores } = await entrar(E, 'demo.editor', '#manuales');
  // sin nombre no se guarda y se dice qué falta
  await page.click('#main [data-act=nuevo]'); await page.waitForSelector('#nd-f');
  await page.click('#nd-f [type=submit]');
  assert.match(await texto(page, '#nd-err'), /qué operación/);
  await page.click('#modal .mh [data-act=cerrar]');

  const c = await crear(page, 'Lavado ficticio de prueba', '1. Drenar el equipo\n2. Enjuagar con agua');
  let d = (await servidor(page)).poev[c];
  assert.deepEqual(d.pasos.map(s => [s.accion, s.origen]), [['Drenar el equipo', 'observado'], ['Enjuagar con agua', 'observado']]);
  assert.equal(d.estado, 'Borrador');
  assert.ok(d.medicion.inicio && d.medicion.primerAvance);
  assert.equal(await page.locator('.step').count(), 2);

  await page.click('.ds-barra [data-ds=pasos]');
  await page.fill('#ds-t', '- Recircular la solución\n\n- Verificar el pH');
  assert.equal(await texto(page, '#ds-n'), '2 pasos');
  await page.click('[data-ds=pasos-ok]');
  await page.waitForFunction(() => document.querySelectorAll('.step').length === 4);

  // tres fotos juntas: se reparten en orden y se puede cambiar el paso antes de guardar
  const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.click('.ds-barra [data-ds=fotos]')]);
  await fc.setFiles([foto('a.png'), foto('b.png'), foto('c.png')]);
  await page.waitForSelector('.ds-fotos li:nth-child(3)');
  assert.deepEqual(await page.locator('.ds-fotos select').evaluateAll(s => s.map(x => x.value)), ['0', '1', '2']);
  await page.selectOption('#ds-p2', '1');
  await page.click('[data-ds=fotos-ok]');
  assert.match(await texto(page, '#ds-e'), /dos fotos para el mismo paso/);
  await page.selectOption('#ds-p2', '3');
  await page.click('[data-ds=fotos-ok]');
  await page.waitForFunction(() => document.querySelectorAll('.step .ph img').length === 3);
  d = (await servidor(page)).poev[c];
  assert.deepEqual(d.pasos.map(s => !!s.foto), [true, true, false, true]);
  assert.equal(d.pasos[3].accion, 'Verificar el pH');
  assert.deepEqual(errores, []);
  await ctx.close();
});

test('sin pasos, la ficha parte por escribirlos; el editor recibe lo que ya se escribió en el formulario', opc, async () => {
  const { page, ctx, errores } = await entrar(E, 'demo.editor', '#manuales');
  await crear(page, 'Operación ficticia sin pasos');
  assert.match(await texto(page, '.ds-vacio'), /Empieza por los pasos/);
  await page.click('.req > summary');
  assert.match(await texto(page, '.ds-t[data-t=pasos]'), /Escribir los pasos/);
  await page.goto(E.url + '/#manuales'); await page.waitForSelector('#list');
  await page.click('#main [data-act=nuevo]');
  await page.fill('#nd-ti', 'Con editor de prueba'); await page.selectOption('#nd-e', 'SAL'); await page.fill('#nd-ps', 'Preparar la salmuera\nMedir la concentración');
  await page.click('#nd-ed'); await page.waitForSelector('#ed .edg-h');
  assert.equal(await page.inputValue('#ed [data-k=titulo]'), 'Con editor de prueba');
  await page.click('#edx [data-act=edirp][data-p="2"]');
  assert.equal(await page.inputValue('#ed [data-k="pasos.1.accion"]'), 'Medir la concentración');
  assert.deepEqual(errores, []);
  await ctx.close();
});

test('lo que falta va por tarea; confirmar varios pasos exige decir quién y queda en el control de cambios', opc, async () => {
  const { page, ctx, errores } = await entrar(E, 'demo.editor', '#manuales');
  const c = await crear(page, 'Confirmación ficticia', 'Abrir\nMedir\nCerrar');
  await page.click('.req > summary');
  assert.ok(await page.locator('.ds-t').count() <= 7, 'pocas tareas, no un renglón por requisito');
  assert.equal(await page.locator('[data-ds=exigencia]').count(), 0, 'quien edita no cambia lo que exige la empresa');
  await page.click('[data-ds=autorizar]');
  assert.equal(await page.locator('#modal input[name=dsl]:checked').count(), 0, 'nada viene marcado');
  await page.click('[data-ds=lote-ok]');
  assert.match(await texto(page, '#ds-e'), /al menos uno/);
  await page.locator('#modal input[name=dsl]').nth(0).check(); await page.locator('#modal input[name=dsl]').nth(2).check();
  await page.click('[data-ds=lote-ok]');
  assert.match(await texto(page, '#ds-e'), /quién lo confirmó/);
  await page.fill('#ds-q', 'jefatura ficticia');
  await page.click('[data-ds=lote-ok]');
  await page.waitForFunction(() => !document.querySelector('#modal').innerHTML);
  const d = (await servidor(page)).poev[c];
  assert.deepEqual(d.pasos.map(s => s.origen), ['autorizado', 'observado', 'autorizado']);
  assert.match(d.cambios.at(-1).desc, /^Confirmado por jefatura ficticia: paso 1, paso 3$/);
  assert.equal(d.estado, 'Borrador', 'confirmar no aprueba');
  assert.deepEqual(errores, []);
  await ctx.close();
});

test('si otra persona mueve los pasos mientras se confirma, no se confirma otro paso', opc, async () => {
  const { page, ctx } = await entrar(E, 'demo.editor', '#manuales');
  const c = await crear(page, 'Cruce ficticio', 'Uno\nDos');
  await page.click('.req > summary'); await page.click('[data-ds=autorizar]');
  await page.locator('#modal input[name=dsl]').nth(0).check(); await page.fill('#ds-q', 'alguien');
  await page.evaluate(async k => { const a = window.APP, p = a.S().poev[k]; await a.write('poev/' + k, { pasos: [...p.pasos].reverse() }, true, { base: a.db.ver('poev/' + k) }) }, c);
  await page.click('[data-ds=lote-ok]');
  assert.match(await texto(page, '#ds-e'), /cambió/);
  assert.ok((await servidor(page)).poev[c].pasos.every(s => s.origen === 'observado'));
  await ctx.close();
});

test('quien administra elige qué secciones se exigen y baja lo que falta en los borradores', opc, async () => {
  const { page, ctx, errores } = await entrar(E, 'demo.admin', '#manuales');
  await crear(page, 'Exigencia ficticia', 'Abrir');
  await page.click('.req > summary');
  const n = async () => +(await texto(page, '.ds-t[data-t=vacias]')).match(/\d+/)[0];
  const antes = await n();
  await page.click('[data-ds=exigencia]');
  await page.click('[data-ds=esencial]');
  await page.click('[data-ds=exigir-ok]');
  await page.waitForFunction(() => !document.querySelector('#modal').innerHTML);
  assert.ok(await page.locator('details.req[open]').count(), 'el panel sigue abierto después de guardar');
  assert.ok(await n() < antes);
  const e = (await servidor(page)).config.estructura.default;
  assert.equal(e.find(s => s.id === 'fallas').opcional, 1);
  assert.ok(!e.find(s => s.id === 'pasos').opcional);
  assert.equal(e.length, 24, 'no se quita ninguna sección');
  assert.deepEqual(errores, []);
  await ctx.close();
});

test('teléfono: el formulario, la ficha y sus tareas caben a 360 px', opc, async () => {
  const { page, ctx, errores } = await entrar(E, 'demo.admin', '#manuales', { viewport: { width: 360, height: 760 } });
  const cabe = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('#modal *')].every(x => x.getBoundingClientRect().right <= innerWidth + 1));
  await page.click('#main [data-act=nuevo]'); await page.waitForSelector('#nd-f');
  assert.ok(await cabe());
  await page.click('#modal .mh [data-act=cerrar]');
  await crear(page, 'Teléfono ficticio', 'Abrir la válvula de entrada hasta el tope\nCerrar');
  await page.click('.req > summary');
  assert.ok(await cabe());
  assert.deepEqual(errores, []);
  await ctx.close();
});
