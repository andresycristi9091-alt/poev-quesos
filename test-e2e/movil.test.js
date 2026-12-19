/* Kairoth Terreno (app del celular, public/movil). Criterios de aceptación con datos ficticios:
   - se entra con el mismo usuario del PC y se anota una nota, una foto y un proceso paso a paso con fotos;
   - un proceso a medio hacer sobrevive a cerrar la app;
   - sin red, lo anotado (fotos incluidas) queda en el teléfono, la app abre igual y se envía sola al volver la red;
   - lo enviado llega a «Por clasificar» del PC con el formato de las notas de terreno, y un proceso se convierte en
     pasos del documento en el mismo orden;
   - lo anotado por una persona no se envía con la sesión de otra;
   - un usuario de consulta no puede anotar. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { preparar, entrar, hayNavegador } = require('./_navegador');
const { CLAVE } = require('../scripts/semilla');

const opc = { skip: hayNavegador ? false : 'Playwright no está instalado en este equipo' };
let E;
test.before(async () => { if (hayNavegador) E = await preparar() });
test.after(async () => { if (E) await E.cerrar() });

const notasSrv = async page => Object.values((await page.evaluate(async () => (await (await fetch('/api/db?cols=config', { credentials: 'same-origin' })).json()).d)).config?.notas || {});
async function celular(usuario) {
  const ctx = await E.nav.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'allow' });
  const page = await ctx.newPage();
  const errores = [];
  page.on('pageerror', e => errores.push(e.message));
  await page.goto(E.url + '/movil/');
  await page.fill('#mv-u', usuario); await page.fill('#mv-p', CLAVE); await page.click('button[type=submit]');
  await page.waitForSelector('.mv-acciones, .mv-card h1');
  return { ctx, page, errores };
}
const foto = { name: 'placa.png', mimeType: 'image/png',
  buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEklEQVR4nGP4z8DwHwqxMhgGAJ0YD/HXc/pKAAAAAElFTkSuQmCC', 'base64') };
/* espera a que el teléfono tenga n registros enviados y ninguno pendiente */
const todoEnviado = (page, n = 1) => page.waitForFunction(n => {
  const L = window.KTERRENO?.items() || [];
  return L.filter(i => i.estado === 'enviado').length >= n && !L.some(i => i.estado !== 'enviado') && document.querySelector('#mv-red')?.textContent === 'Todo enviado';
}, n, { timeout: 15000 });

test('nota, foto y proceso desde el celular llegan a «Por clasificar» y el proceso se vuelve pasos', opc, async () => {
  const { ctx, page, errores } = await celular('demo.editor');
  await page.click('.mv-acc.nota');
  await page.fill('#mv-tx', 'La válvula de vapor se abre antes que la de agua');
  await page.click('[data-a=guardar]');
  await page.waitForSelector('.mv-acciones'); await todoEnviado(page);

  await page.click('.mv-acc.foto'); await page.setInputFiles('#mv-cam', foto);
  await page.waitForSelector('.mv-fotos img');
  await page.fill('#mv-tx', 'Placa del pasteurizador');
  await page.click('[data-a=guardar]'); await todoEnviado(page, 2);

  await page.click('.mv-acc.proceso');
  await page.fill('#mv-ti', 'Recepción en celular');
  await page.fill('textarea[data-f=paso]', 'Medir la temperatura del camión');
  await page.click('.mv-paso [data-a=foto]'); await page.setInputFiles('#mv-cam', foto);
  await page.waitForSelector('.mv-paso .mv-fotos img');
  await page.click('[data-a=paso]'); await page.locator('textarea[data-f=paso]').nth(1).fill('Tomar muestra para acidez');
  await page.click('[data-a=paso]'); await page.locator('textarea[data-f=paso]').nth(2).fill('Descargar al estanque');
  await page.locator('[data-a=subir]').nth(2).click(); // el tercero pasa a segundo
  // cerrar y volver: el proceso sigue
  await page.waitForTimeout(500);
  await page.goto(E.url + '/movil/'); await page.waitForSelector('.mv-sigue');
  await page.click('.mv-sigue .mv-btn.p'); await page.waitForSelector('#mv-pasos');
  assert.equal(await page.inputValue('#mv-ti'), 'Recepción en celular');
  assert.deepEqual(await page.locator('textarea[data-f=paso]').evaluateAll(t => t.map(x => x.value)),
    ['Medir la temperatura del camión', 'Descargar al estanque', 'Tomar muestra para acidez']);
  await page.click('[data-a=guardar]'); await todoEnviado(page, 3);

  const N = await notasSrv(page);
  const pr = N.find(n => n.tipo === 'proceso');
  assert.ok(pr, 'el proceso llegó al servidor');
  assert.equal(pr.estado, 'por-clasificar'); assert.equal(pr.usr, 'demo.editor'); assert.equal(pr.ctx.desde, 'movil');
  assert.deepEqual(pr.pasos.map(p => p.texto), ['Medir la temperatura del camión', 'Descargar al estanque', 'Tomar muestra para acidez']);
  assert.equal(pr.pasos[0].fotos.length, 1); assert.equal(pr.foto, pr.pasos[0].fotos[0]);
  const ft = N.find(n => n.texto === 'Placa del pasteurizador');
  assert.ok(ft.foto, 'la foto se subió');
  assert.equal((await page.request.get(E.url + '/_blob/' + ft.foto)).status(), 200);
  assert.ok(N.some(n => n.tipo === 'nota' && /válvula de vapor/.test(n.texto)));
  await page.waitForSelector('.mv-chip.env');

  // en el PC
  const pc = await entrar(E, 'demo.editor', '#notas');
  await pc.page.waitForSelector('.trl');
  const li = pc.page.locator('.trn', { hasText: 'Recepción en celular' });
  assert.match(await li.innerText(), /3 pasos[\s\S]*desde el celular/);
  const code = await pc.page.evaluate(() => window.APP.activos().find(p => (p.estado || 'Borrador') === 'Borrador' && window.APP.editable(p)).codigo);
  const antes = await pc.page.evaluate(c => window.APP.S().poev[c].pasos.length, code);
  await li.locator('[data-tn=conv]').click();
  await pc.page.waitForSelector('#modal2 #trd');
  await pc.page.selectOption('#modal2 #trd', code);
  await pc.page.click('#modal2 [data-tn=conv-ok]');
  await pc.page.waitForSelector('#ed'); await pc.page.waitForTimeout(400);
  await pc.page.locator('#ed button', { hasText: /^Guardar$/ }).first().click();
  await pc.page.waitForFunction(([c, n]) => (window.APP.S().poev[c].pasos || []).length === n + 3, [code, antes], { timeout: 10000 });
  const pasos = await pc.page.evaluate(c => window.APP.S().poev[c].pasos.slice(-3), code);
  assert.deepEqual(pasos.map(p => p.accion), ['Medir la temperatura del camión', 'Descargar al estanque', 'Tomar muestra para acidez']);
  assert.equal(pasos[0].foto, pr.pasos[0].fotos[0]);
  await pc.page.waitForFunction(id => window.APP.S().config.notas[id]?.estado === 'convertida', pr.id, { timeout: 10000 });
  assert.deepEqual(errores, []); assert.deepEqual(pc.errores, []);
  await pc.ctx.close(); await ctx.close();
});

test('sin red: la foto queda en el teléfono, la app abre igual y se envía al volver la conexión', opc, async () => {
  const { ctx, page, errores } = await celular('eq.ana');
  await page.evaluate(() => navigator.serviceWorker.ready); await page.waitForTimeout(800);
  await ctx.setOffline(true);
  await page.click('.mv-acc.foto'); await page.setInputFiles('#mv-cam', foto);
  await page.waitForSelector('.mv-fotos img');
  await page.fill('#mv-tx', 'Alarma de temperatura sin red');
  await page.click('[data-a=guardar]'); await page.waitForSelector('.mv-acciones');
  assert.equal(await page.textContent('#mv-red'), 'Sin red · 1 por enviar');
  assert.match(await page.locator('.mv-items li').first().innerText(), /En el teléfono/);
  await page.reload(); await page.waitForSelector('.mv-acciones'); // la abre el service worker
  assert.equal(await page.textContent('#mv-red'), 'Sin red · 1 por enviar');
  await ctx.setOffline(false); await page.evaluate(() => dispatchEvent(new Event('online')));
  await todoEnviado(page);
  const n = (await notasSrv(page)).find(x => x.texto === 'Alarma de temperatura sin red');
  assert.ok(n && n.foto && n.usr === 'eq.ana');
  assert.deepEqual(errores, []);
  await ctx.close();
});

test('lo anotado por una persona no se envía con la sesión de otra; consulta no anota', opc, async () => {
  const { ctx, page } = await celular('eq.bruno');
  await ctx.setOffline(true);
  await page.click('.mv-acc.nota'); await page.fill('#mv-tx', 'Nota de Bruno sin enviar');
  await page.click('[data-a=guardar]'); await page.waitForSelector('.mv-acciones');
  await ctx.setOffline(false);
  page.once('dialog', d => d.accept());
  await page.click('[data-a=salir]'); await page.waitForSelector('#mv-u');
  await page.fill('#mv-u', 'eq.ana'); await page.fill('#mv-p', CLAVE); await page.click('button[type=submit]');
  await page.waitForSelector('.mv-acciones'); await page.waitForTimeout(1500);
  assert.match(await page.textContent('#app'), /1 registro es de otra persona/);
  assert.ok(!(await notasSrv(page)).some(n => n.texto === 'Nota de Bruno sin enviar'));
  page.once('dialog', d => d.accept());
  await page.click('[data-a=salir]'); await page.waitForSelector('#mv-u');
  await page.fill('#mv-u', 'eq.bruno'); await page.fill('#mv-p', CLAVE); await page.click('button[type=submit]');
  await todoEnviado(page);
  assert.ok((await notasSrv(page)).some(n => n.texto === 'Nota de Bruno sin enviar' && n.usr === 'eq.bruno'));
  await ctx.close();

  const lector = await celular('demo.lector');
  assert.match(await lector.page.textContent('#app'), /solo consulta/);
  assert.equal(await lector.page.locator('.mv-acciones').count(), 0);
  await lector.ctx.close();
});
