/* Supervisión en el navegador, con los datos ficticios de demo-equipo (scripts/semilla.js):
   menú según el permiso, presencia en línea, devolver arrastrando en el tablero, mover con el botón, ficha de la persona,
   evaluación compartida y pantallas de celular sin desplazamiento horizontal. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { preparar, entrar, texto, hayNavegador } = require('./_navegador');

const opc = { skip: hayNavegador ? false : 'Playwright con Chromium no está instalado', timeout: 120000 };
let E;
test.before(async () => { if (hayNavegador) E = await preparar() });
test.after(async () => { if (E) await E.cerrar() });
const tarjeta = (page, c) => page.locator(`.kc[data-kc="${c}"]`);
const columnaDe = (page, c) => tarjeta(page, c).evaluate(el => el.closest('.kcol').dataset.col);

test('menú y pantallas según el permiso', opc, async () => {
  const ana = await entrar(E, 'eq.ana');
  assert.equal(await ana.page.locator('#tabs a[href="#mi-avance"]').count(), 1);
  assert.equal(await ana.page.locator('#tabs a[href="#supervision"]').count(), 0);
  await ana.page.goto(E.url + '/#supervision');
  assert.match(await texto(ana.page, '#main'), /Esta pantalla es del supervisor/);
  await ana.page.goto(E.url + '/#mas');
  assert.match(await texto(ana.page, '#main'), /Los datos de la empresa, la configuración y los usuarios los cambia el supervisor/);
  await ana.page.goto(E.url + '/#mi-avance');
  await ana.page.waitForSelector('#pp-h');
  assert.match(await texto(ana.page, '#main'), /Lo que tienes que corregir.*Indicar el rango de temperatura/);
  assert.deepEqual(ana.errores, []);

  const sup = await entrar(E, 'eq.supervisora', '#supervision');
  assert.match(await texto(sup.page, '#tabs a[href="#supervision"]'), /Supervisión\s*2/, 'uno por revisar y uno por verificar');
  await sup.page.waitForSelector('.eqc');
  const anaCard = sup.page.locator('.eqc', { hasText: 'eq.ana' });
  assert.match(await anaCard.innerText(), /En línea/, 'Ana tiene la app abierta en otra pestaña');
  assert.match(await texto(sup.page, '#sv-bandeja'), /POEV-PAS-002/);
  assert.match(await texto(sup.page, '#sv-verif'), /El paso 3 debe decir quién autoriza/);
  assert.match(await sup.page.locator('.eqc', { hasText: 'eq.bruno' }).innerText(), /Con atrasos.*1 documento vencido/s);
  assert.equal(await sup.page.locator('.sgb-alto a.sgb-s').count(), 5, 'un tramo por estado');
  // verificar una corrección desde la bandeja
  await sup.page.click('#sv-verif [data-sv="verificar"]');
  await sup.page.waitForFunction(() => APP.S().poev['POEV-PAS-001'].revisiones[0].obs[1].estado === 'verificada');
  assert.deepEqual(sup.errores, []);
  await ana.ctx.close(); await sup.ctx.close();
});

test('tablero: arrastrar a «Devueltos» pide las observaciones y la persona las ve', opc, async () => {
  const sup = await entrar(E, 'eq.supervisora', '#tablero');
  await sup.page.waitForSelector('[data-kbd]');
  assert.equal(await columnaDe(sup.page, 'POEV-PAS-002'), 'rev');
  await sup.page.dragAndDrop('.kc[data-kc="POEV-PAS-002"]', '[data-kbd] .kcol[data-col="dev"]');
  await sup.page.waitForSelector('#svl');
  await sup.page.fill('#svo-0', 'Falta indicar cada cuánto se cambia el papel del termógrafo.');
  await sup.page.selectOption('#svl select[data-svi="tipo"]', 'falta');
  await sup.page.click('[data-sv="nota-ok"]');
  await sup.page.waitForFunction(() => APP.S().poev['POEV-PAS-002'].estado === 'Borrador');
  await sup.page.waitForFunction(() => document.querySelector('.kcol[data-col="dev"] .kc[data-kc="POEV-PAS-002"]'));
  // un aprobado no se mueve arrastrando
  assert.equal(await tarjeta(sup.page, 'POEV-REC-001').getAttribute('draggable'), null);
  assert.deepEqual(sup.errores, []);
  await sup.ctx.close();

  const bruno = await entrar(E, 'eq.bruno', '#poev-poev-pas-002');
  await bruno.page.waitForSelector('.sv-doc .ob');
  assert.match(await texto(bruno.page, '.sv-doc'), /1 observación por corregir.*Falta.*cada cuánto se cambia el papel/);
  await bruno.ctx.close();
});

test('mover con el botón: enviar a revisión desde el tablero pide lo mismo que el documento', opc, async () => {
  const ana = await entrar(E, 'eq.ana', '#tablero?persona=eq.ana');
  await ana.page.waitForSelector('[data-kbd]');
  assert.equal(await ana.page.locator('.kc[data-kc="POEV-PAS-002"]').count(), 0, 'filtrado a sus documentos');
  await tarjeta(ana.page, 'POEV-REC-002').locator('[data-sv="mover"]').click();
  await ana.page.click('[data-sv="mv"][data-a="enviar"]');
  await ana.page.fill('#fs', 'Supervisora de prueba');
  await ana.page.click('[data-act="flujo-ok"]');
  await ana.page.waitForFunction(() => APP.S().poev['POEV-REC-002'].estado === 'En revisión');
  await ana.page.waitForFunction(() => document.querySelector('.kcol[data-col="rev"] .kc[data-kc="POEV-REC-002"]'));
  assert.deepEqual(ana.errores, []);
  await ana.ctx.close();
});

test('ficha de la persona: el supervisor evalúa y la persona ve lo compartido', opc, async () => {
  const sup = await entrar(E, 'eq.supervisora', '#persona-eq.ana');
  await sup.page.waitForSelector('[data-sv="evaluar"]');
  assert.match(await texto(sup.page, '#main'), /Aprobados\s*1\s*1 a la primera \(100%\)/);
  await sup.page.click('[data-sv="evaluar"]');
  await sup.page.check('input[name="ev-calidad"][value="4"]', { force: true });
  await sup.page.check('input[name="ev-plazos"][value="5"]', { force: true });
  await sup.page.fill('#evf', 'Corrige rápido lo observado.');
  await sup.page.click('[data-sv="ev-ok"]');
  await sup.page.waitForSelector('.evc');
  assert.match(await texto(sup.page, '.evc'), /Compartida con eq\.ana.*Calidad de los documentos.*4 · Muy bien/);
  assert.deepEqual(sup.errores, []);
  await sup.ctx.close();
  const ana = await entrar(E, 'eq.ana', '#mi-avance');
  await ana.page.waitForSelector('.evc');
  assert.match(await texto(ana.page, '.evc'), /Corrige rápido lo observado/);
  assert.equal(await ana.page.locator('[data-sv="ev-del"]').count(), 0);
  await ana.ctx.close();
});

test('celular: sin desplazamiento horizontal', opc, async () => {
  for (const [usr, ruta] of [['eq.supervisora', '#supervision'], ['eq.supervisora', '#tablero'], ['eq.ana', '#mi-avance'], ['eq.ana', '#poev-poev-pas-001']]) {
    const m = await entrar(E, usr, ruta, { viewport: { width: 360, height: 780 }, isMobile: true, hasTouch: true });
    await m.page.waitForTimeout(600);
    const w = await m.page.evaluate(() => document.documentElement.scrollWidth);
    assert.ok(w <= 360, `${ruta} de ${usr} mide ${w}px`);
    assert.deepEqual(m.errores, []);
    await m.ctx.close();
  }
});
