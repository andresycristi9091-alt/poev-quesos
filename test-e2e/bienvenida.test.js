/* Fase 1.2: el último paso de la bienvenida depende del estado real del documento y de los permisos del usuario.
   Recorre: sin documento → borrador incompleto → listo para enviar → en revisión (sin y con permiso) → devuelto con
   observaciones → primera aprobación (ver vigente y contraer). Ningún atajo aprueba. Datos ficticios. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { preparar, entrar, texto, hayNavegador } = require('./_navegador');

const opc = { skip: hayNavegador ? false : 'Playwright no está instalado en este equipo' };
let E;
test.before(async () => { if (hayNavegador) E = await preparar() });
test.after(async () => { if (E) await E.cerrar() });

const COD = 'POEV-MAD-002';
const ultimo = page => texto(page, '.start .ult');
const sinAtajos = async page => {
  assert.equal(await page.locator('.start [data-to="Aprobado"], .nxt [data-to="Aprobado"], .start [data-act="flujo"], .nxt [data-act="flujo"]').count(), 0, 'ningún atajo aprueba ni cambia el estado');
};
/* documento ficticio completo: todas las secciones que se llenan a mano con texto autorizado y fuente */
const crearCompleto = page => page.evaluate(async cod => {
  const a = APP, d = { tipo: 'POEV', titulo: 'Prensado de quesos', etapa: 'MAD', productos: [], version: 0, estado: 'Borrador', sec: {}, pasos: [{ accion: 'Cargar los moldes en la prensa', punto: 'Moldes parejos', origen: 'Autorizado', fuente: 'F-001' }], actualizado: a.today() };
  for (const s of a.secciones('POEV')) if (!['pasos', 'cambios', 'firmas', 'aprobacion', 'portada', 'codigo', 'version', 'anexos', 'diagrama'].includes(s.tabla)) d.sec[String(s.id).replace(/^\d+$/, 's$&')] = { t: 'Texto ficticio de prueba.', origen: 'Autorizado', fuente: 'F-001' };
  const e = a.EVAL({ ...d, codigo: cod });
  if (!e.listo.aprobar) throw new Error('el documento de prueba no quedó completo: ' + e.aprobar.map(o => o.regla).join(','));
  return a.write('poev/' + cod, d);
}, COD);
async function cambiarEstado(page, to, campos = {}) {
  await page.goto(E.url + '/#poev-' + COD.toLowerCase());
  await page.waitForSelector('.doc-actions');
  if (to === 'Borrador') { await page.click('.doc-more summary'); }
  await page.click(`[data-act="flujo"][data-to="${to}"]`);
  for (const [id, v] of Object.entries(campos)) await page.fill('#' + id, v);
  await page.click('[data-act="flujo-ok"]');
  await page.waitForFunction(([c, t]) => (APP.S().poev[c] || {}).estado === t, [COD, to]);
}

test('sin documentos: «¿Qué operación vas a documentar?» con tres caminos y sin indicadores en cero (fase 2.1)', opc, async () => {
  const { page, ctx } = await entrar(E, 'vacia.admin');
  const t = await texto(page, '.nxt');
  assert.match(t, /¿Qué operación vas a documentar\?/);
  assert.equal(await page.locator('.nxt [data-cr="rapido"]').innerText(), 'Registrar mi primera operación');
  assert.equal(await page.locator('.nxt', { hasText: 'Subir fotos o un manual' }).count(), 1);
  assert.equal(await page.locator('#main [data-demo="entrar"]').innerText(), 'Ver un ejemplo');
  assert.equal(await page.locator('.kpis, .start').count(), 0, 'una empresa vacía no muestra indicadores en cero ni la lista de primeros pasos');
  assert.match(await texto(page, '#main'), /datos de la empresa/, 'los datos administrativos quedan para después');
  await ctx.close();
});

test('borrador incompleto, criterio visible y elegir otro documento', opc, async () => {
  const { page, ctx } = await entrar(E, 'demo.editor');
  const u = await ultimo(page);
  assert.match(u, /Último paso: Continuar el borrador y ver qué falta/);
  assert.match(u, /POEV-REC-001/);
  assert.match(u, /Criterio: primero lo que está en revisión/);
  assert.equal(await page.locator('#bv-c optgroup[label="Del equipo"]').count(), 1);
  await page.selectOption('#bv-c', 'POEV-PAS-001');
  await page.waitForFunction(() => /POEV-PAS-001/.test(document.querySelector('.start .ult').innerText));
  assert.match(await ultimo(page), /Elegido por ti/);
  await sinAtajos(page);
  await page.evaluate(() => localStorage.clear());
  await ctx.close();
});

test('listo para enviar → en revisión: el editor consulta, el aprobador abre la revisión', opc, async () => {
  const ed = await entrar(E, 'demo.editor');
  await crearCompleto(ed.page);
  await ed.page.goto(E.url + '/#inicio');
  await ed.page.waitForFunction(c => /Revisar requisitos y enviar a revisión/.test(document.querySelector('.start .ult').innerText) && document.querySelector('.start .ult').innerText.includes(c), COD);
  assert.match(await texto(ed.page, '.nxt'), new RegExp('Enviar a revisión ' + COD));
  await sinAtajos(ed.page);
  await cambiarEstado(ed.page, 'En revisión', { fs: 'Revisora Ficticia' });
  await ed.page.goto(E.url + '/#inicio');
  await ed.page.waitForSelector('.start .ult');
  const u = await ultimo(ed.page);
  assert.match(u, /Consultar estado y responsable/);
  assert.match(u, /Revisa Revisora Ficticia; aprueba un aprobador o el supervisor/);
  assert.match(u, /porque es tuyo/);
  assert.equal(await ed.page.locator(`#bv-c optgroup[label="Míos"] option[value="${COD}"]`).count(), 1);
  await sinAtajos(ed.page);
  await ed.ctx.close();

  // fase 2.1: el lector entra a «Consulta» (buscar lo vigente) y ve que hay uno en revisión, sin botones para editar
  const lec = await entrar(E, 'demo.lector');
  const tl = await texto(lec.page, '.nxt');
  assert.match(tl, /Aún no hay documentos vigentes/);
  assert.equal(await lec.page.locator("#in-q").count(), 0);
  assert.match(tl, /1 en revisión\. Tu usuario es de consulta/);
  assert.equal(await lec.page.locator('.nxt [data-act], .nxt [data-cr]').count(), 0);
  await lec.ctx.close();

  const ad = await entrar(E, 'demo.admin');
  assert.match(await ultimo(ad.page), /Abrir la revisión de esta versión/);
  assert.match(await texto(ad.page, '.nxt'), new RegExp('Revisar ' + COD));
  await sinAtajos(ad.page);
  await ad.page.locator('.nxt').getByRole('link', { name: 'Abrir la revisión' }).click();
  await ad.page.waitForSelector(`[data-act="flujo"][data-to="Aprobado"]`);
  assert.equal(new URL(ad.page.url()).hash, '#poev-' + COD.toLowerCase());
  await ad.ctx.close();
});

test('devuelto con observaciones: el editor ve la observación y qué hacer', opc, async () => {
  const ad = await entrar(E, 'demo.admin');
  await ad.page.goto(E.url + '/#poev-' + COD.toLowerCase());
  await ad.page.click('.doc-actions [data-sv="devolver"]');
  await ad.page.fill('#svo-0', 'Falta la foto de la prensa');
  await ad.page.click('[data-sv="nota-ok"]');
  await ad.page.waitForFunction(c => (APP.S().poev[c] || {}).estado === 'Borrador', COD);
  await ad.ctx.close();
  const ed = await entrar(E, 'demo.editor');
  const u = await ultimo(ed.page);
  assert.match(u, /Corregir lo observado y volver a enviar/);
  assert.match(u, /Observación: «Falta la foto de la prensa» \(demo\.admin\)/);
  assert.match(await texto(ed.page, '.nxt'), new RegExp('Corregir lo observado en ' + COD));
  // en el documento: la observación, con el botón para marcarla corregida
  await ed.page.goto(E.url + '/#poev-' + COD.toLowerCase());
  await ed.page.waitForSelector('.sv-doc .ob');
  assert.match(await texto(ed.page, '.sv-doc'), /1 observación por corregir.*Falta la foto de la prensa/);
  await ed.page.click('.sv-doc [data-sv="responder"]');
  await ed.page.fill('#svr', 'Agregué la foto.');
  await ed.page.click('[data-sv="responder-ok"]');
  await ed.page.waitForFunction(c => APP.S().poev[c].revisiones[0].obs[0].estado === 'corregida', COD);
  await ed.page.waitForSelector('.sv-doc .ob-c');
  await ed.ctx.close();
});

test('primera aprobación: ver el documento vigente y contraer la bienvenida', opc, async () => {
  const ed = await entrar(E, 'demo.editor');
  await cambiarEstado(ed.page, 'En revisión', { fs: 'Revisora Ficticia' });
  await ed.ctx.close();
  const ad = await entrar(E, 'demo.admin');
  await cambiarEstado(ad.page, 'Aprobado', { fs: 'Revisora Ficticia', fn: 'Jefa Ficticia' });
  await ad.ctx.close();
  const { page, ctx } = await entrar(E, 'demo.editor');
  const u = await ultimo(page);
  assert.match(u, /Primera aprobación: Primera aprobación lista/);
  assert.equal(await page.locator('.start .ult a', { hasText: 'Ver documento vigente' }).getAttribute('href'), '#poev-' + COD.toLowerCase());
  await page.locator('.start .ult').getByRole('button', { name: 'Contraer la bienvenida' }).click();
  await page.waitForFunction(() => !document.querySelector('.start'));
  assert.equal(await page.getByRole('button', { name: 'Mostrar otra vez la bienvenida' }).count(), 1);
  await page.reload();
  await page.waitForSelector('h1:has-text("Inicio")');
  await page.waitForTimeout(800);
  assert.equal(await page.locator('.start').count(), 0, 'la preferencia queda guardada para este usuario');
  await ctx.close();
});
