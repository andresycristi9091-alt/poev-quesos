/* Fase 5: consulta operativa, QR y capacitación (empresa ficticia «demo-versiones»).
   - Con v1 aprobada y v2 en borrador, el mismo enlace del QR abre v1; al aprobar la v2 abre v2; al retirarla muestra
     «No hay un procedimiento vigente disponible» y el canal de consulta configurado.
   - El QR no lleva credenciales; con varios productos se elige antes de ver la instrucción.
   - Quien rinde la evaluación no ve el solucionario; el evaluador sí.
   - El supervisor registra prueba, observación práctica y, aparte, la autorización para operar; los registros de una
     versión anterior se conservan y la matriz pide evaluar si se actualiza la capacitación. Nadie queda habilitado solo. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { preparar, entrar, texto, hayNavegador } = require('./_navegador');

const opc = { skip: hayNavegador ? false : 'Playwright no está instalado en este equipo' };
let E;
test.before(async () => { if (hayNavegador) E = await preparar() });
test.after(async () => { if (E) await E.cerrar() });

const escribir = (page, path, data, op = 'set') => page.evaluate(async ([path, data, op]) => {
  const r = await fetch('/api/db', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ op, path, data }) });
  return { status: r.status, body: await r.json().catch(() => ({})) };
}, [path, data, op]);
const leer = async (page, c) => (await page.evaluate(async () => (await (await fetch('/api/db?cols=poev', { credentials: 'same-origin' })).json()).d)).poev[c];
const consulta = async (page, c, extra = '') => { const v = (await leer(page, c)); await page.waitForFunction(([c, e, n]) => { const p = window.APP.S().poev[c]; return p && (p.estado || 'Borrador') === e && +p.version === n }, [c, v.estado || 'Borrador', +v.version], { timeout: 15000 }); await page.goto(E.url + '/#inicio'); await page.goto(E.url + '/#consulta-' + c.toLowerCase() + extra); await page.waitForFunction(() => !/Verificando qué versión/.test(document.querySelector('#main').innerText)); return texto(page, '#main') };

test('evaluación: el participante no ve el solucionario; el supervisor registra y la autorización es aparte', opc, async () => {
  const ed = await entrar(E, 'ver.editor', '#poev-poev-rec-001');
  await ed.page.evaluate(() => { window.APP.setTab('eval'); window.APP.render() });
  const vista = await texto(ed.page, '#main');
  assert.match(vista, /Evaluación del participante/);
  assert.doesNotMatch(vista, /Respuesta esperada/);
  const r = await ed.page.evaluate(async () => (await fetch('/api/equipo?capacitacion=1', { credentials: 'same-origin' })).status);
  assert.equal(r, 403, 'la matriz no se entrega a quien no es supervisor');
  await ed.ctx.close();
  const ap = await entrar(E, 'ver.aprobador', '#poev-poev-rec-001');
  await ap.page.evaluate(() => { window.APP.setTab('eval'); window.APP.render() });
  assert.match(await texto(ap.page, '#main'), /Pauta del evaluador[\s\S]*Respuesta esperada/);
  await ap.ctx.close();
  // el supervisor registra en la matriz (capacitación en COC-001, que hoy rige en v1)
  const sup = await entrar(E, 'ver.admin', '#capacitacion');
  await sup.page.waitForSelector('.cqt');
  const celda = sup.page.locator('[data-cq=reg][data-u="ver.editor"][data-c="POEV-COC-001"]');
  assert.match(await celda.innerText(), /Sin registro/);
  await celda.click(); await sup.page.waitForSelector('#modal2 #cqv');
  assert.equal(await sup.page.inputValue('#modal2 #cqv'), '1', 'propone la versión vigente');
  await sup.page.selectOption('#modal2 #cqtr', 'aprobada');
  await sup.page.check('#modal2 #cqh');
  await sup.page.click('#modal2 [data-cq=reg-ok]');
  await sup.page.waitForFunction(() => [...document.querySelectorAll('.toast')].some(t => /requiere una observación práctica que cumple/.test(t.textContent)));
  await sup.page.selectOption('#modal2 #cqpr', 'cumple');
  await sup.page.fill('#modal2 #cqpo', 'Cargó el autoclave sin ayuda y verificó el cierre');
  await sup.page.click('#modal2 [data-cq=reg-ok]');
  await sup.page.waitForFunction(() => /Autorizado · v1/.test((document.querySelector('[data-cq=reg][data-u="ver.editor"][data-c="POEV-COC-001"]') || {}).innerText || ''));
  // una prueba aprobada sin observación práctica no autoriza
  await sup.page.click('[data-cq=reg][data-u="ver.aprobador"][data-c="POEV-REC-001"]'); await sup.page.waitForSelector('#modal2 #cqv');
  await sup.page.selectOption('#modal2 #cqtr', 'aprobada'); await sup.page.click('#modal2 [data-cq=reg-ok]');
  await sup.page.waitForFunction(() => /Teórica aprobada · v1/.test((document.querySelector('[data-cq=reg][data-u="ver.aprobador"][data-c="POEV-REC-001"]') || {}).innerText || ''));
  assert.deepEqual(sup.errores, []);
  await sup.ctx.close();
  // la persona ve su registro compartido en «Mi trabajo»
  const ed2 = await entrar(E, 'ver.editor', '#mi-avance');
  await ed2.page.waitForFunction(() => /POEV-COC-001 v1/.test(document.querySelector('#main').innerText), null, { timeout: 15000 });
  assert.match(await texto(ed2.page, '#main'), /POEV-COC-001 v1 · .* · autorizado para operar/);
  await ed2.ctx.close();
});

test('el mismo enlace abre la versión vigente: v1 con v2 en borrador, v2 al aprobarla y ninguna al retirarla', opc, async () => {
  const sup = await entrar(E, 'ver.admin', '#inicio');
  assert.equal((await escribir(sup.page, 'config/general', { canalConsulta: 'Llamar a jefatura de turno, anexo 214' }, 'update')).status, 200);
  await sup.ctx.close();
  const ed = await entrar(E, 'ver.editor', '#inicio');
  // el borrador v2 cambia el primer paso; la consulta sigue mostrando la v1
  const d = await leer(ed.page, 'POEV-COC-001');
  assert.equal(d.estado, 'Borrador'); assert.equal(+d.version, 2);
  assert.equal((await escribir(ed.page, 'poev/POEV-COC-001', { ...d, pasos: [{ ...d.pasos[0], accion: 'Cargar el autoclave con canastillos nuevos' }, ...d.pasos.slice(1)] })).status, 200);
  let t = await consulta(ed.page, 'POEV-COC-001', '?ver=pasos');
  assert.match(t, /Versión\s*v1/); assert.match(t, /Vigente/);
  assert.match(t, /Cargar el autoclave/); assert.doesNotMatch(t, /canastillos nuevos/);
  assert.match(t, /Hay un borrador v2 en preparación/);
  assert.match(t, /no registra capacitación ni autoriza a operar/);
  // QR: enlace estable, sin credenciales, con el código legible
  await ed.page.click('[data-cq=qr]'); await ed.page.waitForSelector('#modal2 svg');
  const qr = await texto(ed.page, '#modal2');
  assert.match(qr, /\/#consulta-poev-coc-001/); assert.match(qr, /POEV-COC-001/);
  assert.doesNotMatch(qr, /token|clave|password|contraseña=/i);
  await ed.page.click('#modal2 [data-act=cerrar]');
  await ed.ctx.close();
  // se aprueba la v2: el mismo enlace abre la v2
  const ap = await entrar(E, 'ver.aprobador', '#inicio');
  const d2 = await leer(ap.page, 'POEV-COC-001');
  assert.equal((await escribir(ap.page, 'poev/POEV-COC-001', { ...d2, estado: 'Aprobado' })).status, 200);
  t = await consulta(ap.page, 'POEV-COC-001', '?ver=pasos');
  assert.match(t, /Versión\s*v2/); assert.match(t, /canastillos nuevos/);
  // la matriz conserva el registro v1 y pide evaluar si se actualiza
  const sup2 = await entrar(E, 'ver.admin', '#capacitacion');
  await sup2.page.waitForSelector('.cqt');
  assert.match(await sup2.page.locator('[data-cq=reg][data-u="ver.editor"][data-c="POEV-COC-001"]').innerText(), /Autorizado · v1 · hay v2: evaluar si se actualiza/);
  assert.match(await texto(sup2.page, '#main'), /corresponde a una versión anterior/);
  await sup2.ctx.close();
  // al retirarla (obsoleta), no hay vigente y se muestra el canal configurado
  const d3 = await leer(ap.page, 'POEV-COC-001');
  assert.equal((await escribir(ap.page, 'poev/POEV-COC-001', { ...d3, estado: 'Obsoleto' })).status, 200);
  t = await consulta(ap.page, 'POEV-COC-001');
  assert.match(t, /No hay un procedimiento vigente disponible/);
  assert.match(t, /Llamar a jefatura de turno, anexo 214/);
  assert.doesNotMatch(t, /Cargar el autoclave/);
  // varios productos: se elige antes de ver la instrucción
  const env = await leer(ap.page, 'POEV-ENV-001');
  assert.equal((await escribir(ap.page, 'poev/POEV-ENV-001', { ...env, productos: ['ATUN', 'JUREL'], estado: 'Aprobado' })).status, 200);
  t = await consulta(ap.page, 'POEV-ENV-001');
  assert.match(t, /¿Para qué producto vas a operar\?/); assert.doesNotMatch(t, /Llenar el envase/);
  await ap.page.click('a.btn:has-text("JUREL")'); await ap.page.waitForTimeout(300);
  t = await texto(ap.page, '#main');
  assert.match(t, /Producto\s*JUREL/); assert.match(t, /Llenar el envase/);
  // buscar sin cámara, por código
  await ap.page.goto(E.url + '/#consulta'); await ap.page.fill('#cqc', 'poev-rec-001'); await ap.page.click('[data-cq=buscar] button');
  await ap.page.waitForFunction(() => location.hash === '#consulta-poev-rec-001' && /Vigente/.test(document.querySelector('#main').innerText));
  assert.match(await texto(ap.page, '#main'), /Recepción de materia prima[\s\S]*Vigente/);
  assert.deepEqual(ap.errores, []);
  await ap.ctx.close();
});
