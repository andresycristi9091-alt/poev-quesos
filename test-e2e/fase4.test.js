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
  // la línea de «Lo que se me exige» dice qué se confirmó y de qué versión (la lista de evaluaciones se carga aparte y no se espera)
  assert.match(await texto(ed.page, '#main'), /Al día · POEV-REC-001 [^\n]*· lectura confirmada · Leído · v1 · vence el \d{4}-\d\d-\d\d/);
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

test('registros en terreno: lista de verificación firmada, hallazgos y cola sin conexión', opc, async () => {
  const ed = await entrar(E, 'ver.editor', '#registros');
  await ed.page.waitForSelector('a[href="#registro-poev-rec-001"]', { timeout: 15000 });
  await ed.page.click('a[href="#registro-poev-rec-001"]');
  await ed.page.waitForSelector('[data-rx=firmar]');
  const n = await ed.page.locator('.rxi > li').count();
  assert.ok(n >= 2, 'un punto por paso');
  const toast = re => ed.page.waitForFunction(r => [...document.querySelectorAll('.toast')].some(t => new RegExp(r).test(t.textContent)), re.source, { timeout: 15000 });
  await ed.page.click('[data-rx=firmar]');
  await toast(/Falta|Faltan/);
  await ed.page.click('#rx-0 [data-rx=r][data-v=no]');
  for (let i = 1; i < n; i++) await ed.page.click(`#rx-${i} [data-rx=r][data-v=si]`);
  await ed.page.click('[data-rx=firmar]');
  await toast(/Explica qué pasó en el punto 1/);
  await ed.page.fill('#rx-0 [data-rx-f=obs]', 'Termómetro descalibrado; se cambió');
  await ed.page.click('[data-rx=firmar]');
  await ed.page.waitForFunction(() => /Firmado por/.test(document.querySelector('#main').innerText), null, { timeout: 15000 });
  const v = await texto(ed.page, '#main');
  assert.match(v, /Con observaciones|No conforme/); assert.match(v, /ver\.editor/); assert.match(v, /Termómetro descalibrado/);
  await ed.page.goto(E.url + '/#registros?ver=nc');
  await ed.page.waitForFunction(() => /POEV-REC-001/.test((document.querySelector('.tl:not(.rxdocs)') || {}).innerText || ''), null, { timeout: 15000 });

  // sin conexión: queda en este equipo y se envía sola al volver
  await ed.page.goto(E.url + '/#registro-poev-rec-001');
  await ed.page.waitForSelector('[data-rx=firmar]');
  for (let i = 0; i < n; i++) await ed.page.click(`#rx-${i} [data-rx=r][data-v=si]`);
  await ed.ctx.setOffline(true);
  await ed.page.click('[data-rx=firmar]');
  await toast(/quedó en este equipo/);
  await ed.page.waitForFunction(() => /sin enviar/.test(document.querySelector('#main').innerText), null, { timeout: 15000 });
  await ed.ctx.setOffline(false);
  await toast(/Se envió el registro/);
  const regs = await ed.page.evaluate(async () => Object.values((await (await fetch('/api/db?cols=registros')).json()).d.registros));
  assert.equal(regs.length, 2);
  assert.deepEqual(regs.map(r => r.resultado).sort(), ['conforme', regs.find(r => r.resultado !== 'conforme').resultado].sort());
  assert.ok(regs.every(r => r.firma && r.firma.usr === 'ver.editor'));
});

test('riesgos y KPI: matriz con residual, indicador manual con meta e indicador automático', opc, async () => {
  const ed = await entrar(E, 'ver.editor', '#riesgos');
  const toast = re => ed.page.waitForFunction(r => [...document.querySelectorAll('.toast')].some(t => new RegExp(r).test(t.textContent)), re.source, { timeout: 15000 });
  await ed.page.click('[data-rk=nuevo]');
  await ed.page.fill('#modal2 #rkt', 'Quemadura con vapor al abrir el autoclave');
  await ed.page.selectOption('#modal2 #rkp', '4');
  await ed.page.selectOption('#modal2 #rki', '5');
  await ed.page.click('#modal2 [data-rk=ok]');
  await toast(/Riesgo guardado/);
  await ed.page.waitForFunction(() => /Crítico · 20/.test(document.querySelector('#main').innerText), null, { timeout: 15000 });
  assert.equal((await texto(ed.page, '.rkm a')).trim(), '1');
  // el residual no puede ser mayor que el inherente; con controles baja a medio
  await ed.page.click('[data-rk=editar]');
  await ed.page.fill('#modal2 #rkctl', 'Esperar despresurización y usar guantes térmicos');
  await ed.page.selectOption('#modal2 #rkrp', '2');
  await ed.page.selectOption('#modal2 #rkri', '3');
  await ed.page.click('#modal2 [data-rk=ok]');
  await toast(/Riesgo guardado/);
  await ed.page.waitForFunction(() => /Medio · 6/.test(document.querySelector('#main').innerText) && /inherente 20/.test(document.querySelector('#main').innerText), null, { timeout: 15000 });

  await ed.page.goto(E.url + '/#kpi');
  await ed.page.click('[data-kp=nuevo]');
  await ed.page.fill('#modal2 #kpn', 'Reclamos de clientes');
  await ed.page.fill('#modal2 #kpm', '5');
  await ed.page.selectOption('#modal2 #kps', 'menor');
  await ed.page.click('#modal2 [data-kp=ok]');
  await toast(/Indicador guardado/);
  await ed.page.waitForSelector('[data-kp=medir]');
  await ed.page.click('[data-kp=medir]');
  await ed.page.fill('#modal2 #kpv', '8');
  await ed.page.click('#modal2 [data-kp=medir-ok]');
  await toast(/Valor registrado/);
  await ed.page.waitForFunction(() => /No cumple la meta/.test(document.querySelector('#main').innerText), null, { timeout: 15000 });
  await ed.page.click('[data-kp=nuevo]');
  await ed.page.fill('#modal2 #kpn', 'Riesgos altos abiertos');
  await ed.page.selectOption('#modal2 #kpf', 'riesgosAltos');
  await ed.page.fill('#modal2 #kpm', '0');
  await ed.page.selectOption('#modal2 #kps', 'menor');
  await ed.page.click('#modal2 [data-kp=ok]');
  await toast(/Indicador guardado/);
  await ed.page.waitForFunction(() => /1 cumplen la meta/.test(document.querySelector('.kpis').innerText.replace(/\s+/g, ' ')), null, { timeout: 15000 });
});

test('mapa de procesos: macroproceso, subproceso y migas en la etapa', opc, async () => {
  const ed = await entrar(E, 'ver.editor', '#mapa?organizar=1');
  const toast = re => ed.page.waitForFunction(r => [...document.querySelectorAll('.toast')].some(t => new RegExp(r).test(t.textContent)), re.source, { timeout: 15000 });
  await ed.page.fill('#mpn', 'Producción');
  await ed.page.selectOption('#mpc', 'operativo');
  await ed.page.click('form[data-mp=nuevo-macro] button');
  await toast(/Macroproceso agregado/);
  await ed.page.waitForSelector('select[data-mp=macro] option:not([value=""])', { state: 'attached' });
  const ids = await ed.page.$$eval('select[data-mp=macro]', L => L.map(s => s.dataset.id));
  assert.ok(ids.length >= 2, 'hay al menos dos etapas');
  const [p, s] = ids;
  const mid = await ed.page.$eval(`select[data-mp=macro][data-id="${p}"] option:not([value=""])`, o => o.value);
  await ed.page.selectOption(`select[data-mp=macro][data-id="${p}"]`, mid);
  await toast(/macroproceso actualizado/);
  await ed.page.selectOption(`select[data-mp=padre][data-id="${s}"]`, p);
  await toast(new RegExp(s + ' queda dentro de ' + p));
  // el padre ya no puede quedar dentro de su hijo
  assert.equal(await ed.page.$eval(`select[data-mp=padre][data-id="${p}"]`, (el, s) => [...el.options].some(o => o.value === s), s), false);
  await ed.page.goto(E.url + '/#mapa');
  await ed.page.waitForSelector('.mp-operativo .mpm');
  const op = await texto(ed.page, '.mp-operativo');
  assert.match(op, /Producción/);
  assert.equal(await ed.page.$$eval(`.mpl > li a[href="#proceso-${encodeURIComponent(p)}"] ~ ul a[href="#proceso-${encodeURIComponent(s)}"]`, L => L.length), 1, 'el subproceso cuelga de su proceso');
  await ed.page.goto(E.url + '/#proceso-' + encodeURIComponent(s));
  await ed.page.waitForFunction(() => /Mapa/.test(document.querySelector('#main').innerText) && /Producción/.test(document.querySelector('#main').innerText), null, { timeout: 15000 });
});

test('aprobación por niveles: se configura el flujo y los vistos buenos avanzan nivel por nivel', opc, async () => {
  const ad = await entrar(E, 'ver.admin', '#aprobaciones');
  const toast = (pg, re) => pg.waitForFunction(r => [...document.querySelectorAll('.toast')].some(t => new RegExp(r).test(t.textContent)), re.source, { timeout: 15000 });
  await ad.page.click('[data-ap=flujo-add]');
  await ad.page.fill('[data-fi="0"] [data-af=nombre]', 'Dos niveles');
  await ad.page.fill('[data-fi="0"] [data-ni="0"] [data-an=nombre]', 'Dirección');
  await ad.page.uncheck('[data-fi="0"] [data-ni="0"] [data-an=rol][value=validador]');
  await ad.page.fill('[data-fi="0"] [data-ni="0"] [data-an=personas]', 'ver.admin');
  await ad.page.click('[data-ap=nivel-add]');
  await ad.page.fill('[data-fi="0"] [data-ni="1"] [data-an=nombre]', 'Aprobadores');
  await ad.page.check('[data-fi="0"] [data-ni="1"] [data-an=rol][value=aprobador]');
  await ad.page.click('[data-ap=guardar]');
  await toast(ad.page, /Flujos guardados/);

  const ed = await entrar(E, 'ver.editor', '#inicio');
  const st = await ed.page.evaluate(async () => (await fetch('/api/db', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ op: 'update', path: 'poev/POEV-COC-001', data: { estado: 'En revisión' } }) })).status);
  assert.equal(st, 200);

  const ap = await entrar(E, 'ver.aprobador', '#poev-poev-coc-001');
  await ap.page.waitForSelector('.apx');
  assert.match(await texto(ap.page, '.apx'), /El nivel «Dirección» lo firma ver\.admin/);
  assert.equal(await ap.page.$('[data-ap=visto]'), null, 'no es su nivel');

  await ad.page.goto(E.url + '/#poev-poev-coc-001');
  await ad.page.waitForSelector('[data-ap=visto]');
  await ad.page.fill('#apc', 'Conforme con la política');
  await ad.page.click('[data-ap=visto]');
  await toast(ad.page, /Visto bueno registrado/);

  await ap.page.reload();
  await ap.page.waitForSelector('[data-ap=visto]', { timeout: 20000 });
  assert.match(await texto(ap.page, '.apx'), /ver\.admin · .*Conforme con la política/s);
  await ap.page.click('[data-ap=visto]');
  await toast(ap.page, /ya se puede aprobar/);
  await ap.page.waitForFunction(() => /Todos los niveles listos/.test((document.querySelector('.apx') || {}).innerText || ''), null, { timeout: 15000 });
});

test('avisos, idioma del menú y claves de la API pública', opc, async () => {
  // quien aprueba ve que el documento con todos sus vistos buenos espera su aprobación (lo deja el flujo anterior)
  const ap = await entrar(E, 'ver.aprobador', '#avisos');
  await ap.page.waitForFunction(() => /POEV-COC-001 espera aprobación/.test(document.querySelector('#main').innerText), null, { timeout: 15000 });
  assert.ok(await ap.page.$('a[href="#avisos"] .li-n'), 'el menú cuenta los avisos nuevos');
  await ap.page.click('[data-av=vistos]');
  await ap.page.waitForFunction(() => !document.querySelector('a[href="#avisos"] .li-n'), null, { timeout: 10000 });
  assert.doesNotMatch(await texto(ap.page, '#main'), /Nuevo/);
  // idioma del menú: se elige en este equipo y vuelve al español
  await ap.page.goto(E.url + '/#preferencias');
  await ap.page.waitForSelector('#pf-idioma');
  await ap.page.selectOption('#pf-idioma', 'en');
  await ap.page.waitForFunction(() => /Notices/.test(document.querySelector('a[href="#avisos"]').innerText) && document.documentElement.lang === 'en', null, { timeout: 10000 });
  await ap.page.selectOption('#pf-idioma', 'es');
  await ap.page.waitForFunction(() => /Avisos/.test(document.querySelector('a[href="#avisos"]').innerText), null, { timeout: 10000 });

  // claves de la API: se crea, se usa con Bearer, se revoca
  const ad = await entrar(E, 'ver.admin', '#api-claves');
  ad.page.on('dialog', d => d.accept());
  await ad.page.waitForSelector('[data-av=clave-nueva]', { timeout: 15000 });
  await ad.page.click('[data-av=clave-nueva]');
  await ad.page.fill('#modal2 #ak-n', 'ERP de prueba');
  await ad.page.click('#modal2 [data-av=clave-crear]');
  await ad.page.waitForSelector('#modal2 #ak-t');
  const token = await ad.page.inputValue('#modal2 #ak-t');
  assert.match(token, /^kai_/);
  const usar = () => ad.page.evaluate(async t => { const r = await fetch('/api/v1?r=documentos', { headers: { Authorization: 'Bearer ' + t } }); return { s: r.status, b: await r.text() } }, token);
  const r1 = await usar();
  assert.equal(r1.s, 200); assert.match(r1.b, /POEV-REC-001/);
  await ad.page.evaluate(() => window.APP.closeModal('#modal2'));
  await ad.page.waitForFunction(() => /ERP de prueba/.test(document.querySelector('#main').innerText), null, { timeout: 15000 });
  await ad.page.click('[data-av=revocar]');
  await ad.page.waitForFunction(() => [...document.querySelectorAll('.toast')].some(t => /Clave revocada/.test(t.textContent)), null, { timeout: 15000 });
  assert.equal((await usar()).s, 401);
});
