/* Interacciones comunes en la interfaz compacta y de escritorio. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { preparar, entrar, hayNavegador } = require('./_navegador');
const opc = { skip: hayNavegador ? false : 'Se necesita Playwright con Chromium' };
const movil = { viewport: { width: 360, height: 740 } };
let E;
test.before(async () => { if (hayNavegador) E = await preparar() });
test.after(async () => { if (E) await E.cerrar() });

test('Ingreso en equipo compartido desactiva ambas preferencias y permite consultar ayuda', opc, async () => {
  const p = await E.nav.newPage(movil);
  try {
    await p.goto(E.url);
    await p.check('#lgr');
    await p.check('#lgk');
    await p.click('#lg-shared');
    assert.equal(await p.isChecked('#lgr'), false);
    assert.equal(await p.isChecked('#lgk'), false);
    assert.equal(await p.isDisabled('#lg-shared'), true);
    await p.locator('.lg-help summary').last().click();
    assert.equal(await p.isVisible('.lg-help details[open] p'), true);
    await p.check('#lgr');
    assert.equal(await p.isEnabled('#lg-shared'), true);
  } finally { await p.close() }
});

test('Procesos en móvil permite cambiar de vista y filtrar desde el resumen sin perder la búsqueda', opc, async () => {
  const { page: p, ctx, errores } = await entrar(E, 'demo.admin', '#procesos', movil);
  try {
    const mas = p.locator('.vistas-doc [data-nav=vistas]');
    const sipoc = p.locator('.vistas-doc a[href="#sipoc"]');
    assert.equal(await sipoc.isVisible(), false);
    await mas.click();
    assert.equal(await sipoc.isVisible(), true);
    await sipoc.press('Escape');
    assert.equal(await mas.getAttribute('aria-expanded'), 'false');
    assert.ok(await mas.evaluate(el => el === document.activeElement));
    await p.fill('#lista-q', 'recepcion');
    const estado = p.locator('[data-estado-etapa="En levantamiento"]');
    await estado.click();
    assert.equal(await p.inputValue('#lista-estado'), 'En levantamiento');
    assert.equal(await estado.getAttribute('aria-pressed'), 'true');
    const hash = new URL(p.url()).hash;
    await p.click('#main a[href="#proceso-REC"]');
    await p.waitForSelector('#vol:visible');
    assert.equal(await p.locator('#main a[href^="#procesos?"]').isVisible(), false, 'en el teléfono se vuelve desde la cabecera');
    assert.match(await p.getAttribute('#vol', 'aria-label'), /Procesos/);
    await p.click('#vol');
    await p.waitForSelector('#lista-q');
    assert.equal(new URL(p.url()).hash, hash);
    assert.equal(await estado.getAttribute('aria-pressed'), 'true');
    await estado.click();
    assert.equal(await p.inputValue('#lista-estado'), '');
    assert.equal(await p.inputValue('#lista-q'), 'recepcion');
    assert.deepEqual(errores, []);
  } finally { await ctx.close() }
});

test('Documentos permite quitar un filtro a la vez y mantiene sincronizados la lista y el tablero', opc, async () => {
  const { page: p, ctx, errores } = await entrar(E, 'demo.editor', '#manuales?etapa=REC&estado=Borrador&q=leche', movil);
  try {
    await p.click('#fact [data-filtro=etapa]');
    assert.equal(await p.inputValue('#fe'), '');
    assert.equal(await p.inputValue('#fq'), 'leche');
    for (const url of [p.url(), await p.getAttribute('#doc-tablero', 'href')]) {
      const q = new URLSearchParams(url.split('?')[1]);
      assert.equal(q.get('estado'), 'Borrador');
      assert.equal(q.get('q'), 'leche');
      assert.equal(q.has('etapa'), false);
    }
    const total = await p.locator('#list .drow').count();
    await p.click('#doc-tablero');
    await p.waitForSelector('#kbw .kc');
    assert.equal(await p.locator('#kbw .kc').count(), total);
    assert.equal(await p.isVisible('[data-sv=kf-quitar][data-filtro=estado]'), true);
    await p.click('#kb-lista');
    await p.waitForSelector('#fact [data-filtro=estado]');
    assert.equal(await p.inputValue('#fq'), 'leche');
    await p.click('#fact [data-act=fclear]');
    assert.equal(new URL(p.url()).hash, '#manuales');
    assert.equal(await p.isVisible('#fact'), false);
    assert.deepEqual(errores, []);
  } finally { await ctx.close() }
});

test('Foto y nota se ven antes de la guía de instalación y la etapa seleccionada se conserva', opc, async () => {
  const { page: p, ctx, errores } = await entrar(E, 'demo.admin', '#capturar', movil);
  try {
    assert.equal(await p.isVisible('#cp-e'), false);
    const acciones = await p.locator('.cpos li button').evaluateAll(botones => botones.slice(0, 2).map(b => b.getBoundingClientRect().bottom));
    assert.equal(acciones.length, 2);
    const limite = await p.locator('#bot').evaluate(barra => barra.getBoundingClientRect().top);
    assert.ok(acciones.every(y => y > 0 && y <= limite));
    await p.click('.cpx summary');
    await p.selectOption('#cp-e', 'REC');
    assert.match(p.url(), /etapa=REC/);
    await p.reload();
    await p.waitForSelector('.cpx[open] #cp-e');
    assert.equal(await p.inputValue('#cp-e'), 'REC');
    assert.deepEqual(errores, []);
  } finally { await ctx.close() }
});

test('Inicio muestra los requisitos del borrador y permite plegar el menú sin perder accesos', opc, async () => {
  const { page: p, ctx, errores } = await entrar(E, 'demo.admin', '#inicio');
  try {
    const administracion = p.locator('[aria-controls=lat-admin]');
    assert.equal(await administracion.getAttribute('aria-expanded'), 'false', 'lo ocasional parte plegado');
    assert.equal(await p.isVisible('#lat-admin'), false);
    await administracion.click();
    assert.equal(await p.isVisible('#lat-admin'), true);
    assert.ok(await p.locator('#lat-admin').evaluate(el => el.getBoundingClientRect().bottom <= document.querySelector('.lat-pie').getBoundingClientRect().top));
    await p.reload(); await p.waitForSelector('#lat-admin a');
    assert.equal(await p.isVisible('#lat-admin'), true, 'el equipo recuerda cómo se dejó');
    await p.click('[aria-controls=lat-lugar]');
    assert.equal(await p.isVisible('#lat-lugar'), false);
    await p.click('.lat-pl');
    assert.equal(await p.isVisible('#lat-lugar a[href="#manuales"]'), true);
    await p.click('.lat-pl');
    assert.equal(await p.isVisible('#lat-lugar'), false);
    await p.click('.nxt a[href$="ver=requisitos"]');
    await p.waitForSelector('details.req[open]');
    assert.equal(await p.isVisible('#lat-lugar a[href="#manuales"]'), true);
    await p.click('.req>summary');
    await p.click('.subtabs [data-act=ptab]:not(.on)');
    assert.equal(await p.isVisible('details.req[open]'), false);
    assert.deepEqual(errores, []);
  } finally { await ctx.close() }
});

test('Marcas inserta en el campo elegido y Escape cierra solo el menú en móvil', opc, async () => {
  const { page: p, ctx, errores } = await entrar(E, 'demo.admin', '#poev-poev-rec-001', movil);
  try {
    await p.click('.doc-actions [data-act=editar]');
    const titulo = p.locator('#ed [data-k=titulo]').first();
    await titulo.focus();
    await titulo.press('End');
    const inicial = await titulo.inputValue();
    await p.click('.ed-marcas summary');
    await p.keyboard.press('Escape');
    assert.equal(await p.isVisible('.ed-marcas[open]'), false);
    assert.equal(await p.isVisible('#ed'), true);
    await p.click('.ed-marcas summary');
    await p.click('.ed-marcas [data-m=p]');
    assert.equal(await titulo.inputValue(), inicial + '[PENDIENTE DE VALIDACIÓN]');
    assert.ok(await titulo.evaluate(el => el === document.activeElement));
    assert.deepEqual(errores, []);
  } finally { await ctx.close() }
});
