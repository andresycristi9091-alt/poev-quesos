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
