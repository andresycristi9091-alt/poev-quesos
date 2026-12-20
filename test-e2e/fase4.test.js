/* Fase 4 en el navegador (empresa ficticia «demo-versiones»): qué se exige a quién, lectura confirmada y vencimientos. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { preparar, entrar, texto, hayNavegador } = require('./_navegador');

const opc = { skip: hayNavegador ? false : 'Playwright no está instalado en este equipo' };
let E;
test.before(async () => { if (hayNavegador) E = await preparar() });
test.after(async () => { if (E) await E.cerrar() });

test('competencias: el supervisor define qué se exige, la persona confirma la lectura y lo ve en Mi trabajo', opc, async () => {
  const sup = await entrar(E, 'ver.admin', '#capacitacion?ver=reglas');
  await sup.page.waitForSelector('[data-cq=rg-add]');
  await sup.page.click('[data-cq=rg-add]');
  await sup.page.waitForSelector('[data-rgi="0"]');
  await sup.page.selectOption('[data-rgi="0"] [data-rg=modo]', 'lectura');
  await sup.page.check('[data-rgi="0"] [data-rg=cod][value="POEV-REC-001"]');
  await sup.page.click('[data-cq=rg-ok]');
  await sup.page.waitForFunction(() => [...document.querySelectorAll('.toast')].some(t => /Reglas guardadas/.test(t.textContent)));
  await sup.page.goto(E.url + '/#capacitacion?ver=vencimientos');
  await sup.page.waitForFunction(() => /Lectura sin confirmar/.test(document.querySelector('#main').innerText), null, { timeout: 15000 });
  const v = await texto(sup.page, '#main');
  assert.match(v, /ver\.editor/); assert.match(v, /0 % al día/);
  // la matriz muestra solo lo exigido
  await sup.page.goto(E.url + '/#capacitacion');
  await sup.page.waitForSelector('.cqt');
  assert.match(await texto(sup.page, '.cqt thead'), /POEV-REC-001/);
  assert.doesNotMatch(await texto(sup.page, '.cqt thead'), /POEV-COC-001/);

  // la persona: lo que se le exige en Mi trabajo, confirma en la consulta y queda al día
  const ed = await entrar(E, 'ver.editor', '#mi-avance');
  await ed.page.waitForFunction(() => /Lo que se me exige/.test(document.querySelector('#main').innerText), null, { timeout: 15000 });
  assert.match(await texto(ed.page, '#main'), /Falta · POEV-REC-001/);
  await ed.page.goto(E.url + '/#consulta-poev-rec-001');
  await ed.page.waitForSelector('[data-cq=leer]', { timeout: 15000 });
  await ed.page.click('[data-cq=leer]');
  await ed.page.waitForFunction(() => /Confirmaste que leíste la v1/.test(document.querySelector('#main').innerText), null, { timeout: 15000 });
  await ed.page.goto(E.url + '/#mi-avance');
  await ed.page.waitForFunction(() => /Al día[\s·]*POEV-REC-001/.test(document.querySelector("#main").innerText), null, { timeout: 15000 });
  assert.match(await texto(ed.page, '#main'), /POEV-REC-001 v1 · .* · lectura confirmada/);
  assert.deepEqual(ed.errores, []);
  await ed.ctx.close();

  // el supervisor ve que ver.editor ya está al día
  await sup.page.goto(E.url + '/#inicio'); await sup.page.goto(E.url + '/#capacitacion?ver=vencimientos');
  await sup.page.waitForFunction(() => /al día/.test(document.querySelector('#main').innerText) && !/0 % al día/.test(document.querySelector('#main').innerText), null, { timeout: 25000 });
  assert.doesNotMatch(await texto(sup.page, 'table.cqt'), /ver\.editor/);
  assert.deepEqual(sup.errores, []);
  await sup.ctx.close();
});

test('mantención: plan en la ficha del equipo, ejecución no conforme a la vista y agenda', opc, async () => {
  const ed = await entrar(E, 'ver.editor', '#inicio');
  const st = await ed.page.evaluate(async () => (await fetch('/api/db', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ op: 'set', path: 'maquinas/MAQ-AUTO', data: { nombre: 'Autoclave de prueba', fuentes: [], obs: [] } }) })).status);
  assert.equal(st, 200);
  await ed.page.waitForFunction(() => (window.APP.S().maquinas || {})['MAQ-AUTO'], null, { timeout: 15000 });
  await ed.page.goto(E.url + '/#maquina-MAQ-AUTO');
  await ed.page.click('[data-mq=tab][data-v=mant]');
  await ed.page.click('[data-mt=plan]');
  await ed.page.selectOption('#modal2 #mtt', 'calibracion');
  await ed.page.fill('#modal2 #mtd', 'Calibrar el termómetro');
  await ed.page.fill('#modal2 #mtc', '3');
  await ed.page.click('#modal2 [data-mt=plan-ok]');
  await ed.page.waitForFunction(() => /Calibrar el termómetro/.test(document.querySelector('#main').innerText) && /Toca hoy/.test(document.querySelector('#main').innerText), null, { timeout: 15000 });
  // ejecución no conforme: sin nota no se guarda; con nota queda a la vista
  await ed.page.click('[data-mt=registrar]');
  await ed.page.selectOption('#modal2 #mrr', 'no-conforme');
  await ed.page.click('#modal2 [data-mt=reg-ok]');
  await ed.page.waitForFunction(() => [...document.querySelectorAll('.toast')].some(t => /Describe lo que se encontró/.test(t.textContent)));
  await ed.page.fill('#modal2 #mrn', 'Desvío de 2 °C');
  await ed.page.click('#modal2 [data-mt=reg-ok]');
  await ed.page.waitForFunction(() => /Última ejecución no conforme/.test(document.querySelector('#main').innerText), null, { timeout: 15000 });
  // la agenda lo muestra por atender; tras una conforme queda al día y la próxima en 3 meses
  await ed.page.goto(E.url + '/#mantencion');
  await ed.page.waitForSelector('table.cqt');
  assert.match(await texto(ed.page, 'table.cqt'), /No conforme Autoclave de prueba Calibración: Calibrar el termómetro · cada 3 meses/);
  await ed.page.click('table.cqt [data-mt=registrar]');
  await ed.page.click('#modal2 [data-mt=reg-ok]');
  await ed.page.waitForFunction(() => /Nada por atender/.test(document.querySelector('#main').innerText), null, { timeout: 15000 });
  await ed.page.goto(E.url + '/#mantencion?ver=todo');
  await ed.page.waitForSelector('table.cqt');
  assert.match(await texto(ed.page, 'table.cqt'), /Al día .* Próxima: \d{4}-\d{2}-\d{2}/);
  // estado del equipo
  await ed.page.goto(E.url + '/#maquina-MAQ-AUTO');
  await ed.page.selectOption('[data-mt=estado]', 'fuera');
  await ed.page.waitForFunction(() => /figura como fuera de servicio/.test(document.querySelector('#main').innerText), null, { timeout: 15000 });
  assert.match(await texto(ed.page, '#main'), /No conforme · ver\.editor/);
  assert.deepEqual(ed.errores, []);
  await ed.ctx.close();
});
