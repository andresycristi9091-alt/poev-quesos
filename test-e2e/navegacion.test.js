/* Flujos entre pantallas con datos ficticios, sin tocar la base de producción. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { preparar, entrar, texto, hayNavegador } = require('./_navegador');
const opc = { skip: hayNavegador ? false : 'Se necesita Playwright con Chromium' };
let E;
test.before(async () => { if (hayNavegador) E = await preparar() });
test.after(async () => { if (E) await E.cerrar() });

test('Etapas conserva búsqueda y estado al volver y al recargar', opc, async () => {
  const { page, ctx, errores } = await entrar(E, 'demo.admin', '#procesos');
  await page.fill('#lista-q', 'recepcion');
  await page.click('[data-estado-etapa="En levantamiento"]');
  assert.equal(await page.locator('tr[data-buscar]:visible').count(), 1);
  assert.equal(await page.locator('[data-pa=down]').count(), 0, 'las flechas aparecen solo al ordenar');
  await page.click('[data-pa=ordenar]');
  assert.equal(await page.isDisabled('[data-pa=down][data-id=REC]'), true);
  const hash = new URL(page.url()).hash;
  await page.click('#main a[href="#proceso-REC"]');
  await page.click('#main a[href^="#procesos?"]');
  assert.equal(new URL(page.url()).hash, hash);
  await page.reload();
  await page.waitForSelector('[data-px][data-id=REC]');
  assert.equal(await page.inputValue('#lista-q'), 'recepcion');
  assert.equal(await page.inputValue('#lista-estado'), 'En levantamiento');
  await page.click('[data-estado-etapa="Validado"]');
  assert.equal(await page.isVisible('#lista-vacia'), true);
  await page.click('#lista-limpiar');
  assert.equal(await page.locator('tr[data-buscar]:visible').count(), 11);
  await page.click('[data-pa=ordenar]');
  assert.equal(await page.isEnabled('[data-pa=down][data-id=REC]'), true);
  assert.equal(new URL(page.url()).hash, '#procesos');
  assert.deepEqual(errores, []);
  await ctx.close();
});

test('Documentos actualiza el enlace al tablero y recupera los filtros desde la ficha', opc, async () => {
  const { page, ctx, errores } = await entrar(E, 'demo.editor', '#manuales');
  await page.click('#fbox > summary'); // los filtros parten plegados
  await page.selectOption('#fe', 'REC');
  await page.fill('#fq', 'leche');
  assert.equal(await texto(page, '#doc-cuenta'), '1 documento');
  const destino = await page.getAttribute('#doc-tablero', 'href');
  assert.match(destino, /etapa=REC/);
  assert.match(destino, /q=leche/);
  await page.click('#list .drow');
  await page.waitForSelector('.doc-actions');
  assert.ok(await page.evaluate(() => document.querySelector('.doc-actions').offsetTop < document.querySelector('.req').offsetTop));
  await page.click('#tabs a[href^="#manuales?"]');
  assert.equal(await page.inputValue('#fe'), 'REC');
  assert.equal(await page.inputValue('#fq'), 'leche');
  await page.fill('#fq', 'no coincide');
  assert.equal(await page.isDisabled('[data-pa=lote]'), true);
  assert.deepEqual(errores, []);
  await ctx.close();
});

test('Máquinas permite buscar por modelo sin perder el filtro al visitar la ficha', opc, async () => {
  const { page, ctx, errores } = await entrar(E, 'demo.admin', '#maquinas');
  await page.click('[data-mq=nueva]');
  await page.fill('#mqn', 'Prensa');
  await page.click('.mq-tecnica summary');
  await page.fill('#mqo', 'M-55');
  await page.click('[data-mq=crear]');
  await page.waitForSelector('.k-equipo');
  assert.equal(await page.locator('#main [data-mq=anotar]').count(), 1);
  await page.click('#main a[href="#maquinas"]');
  await page.fill('#lista-q', 'm-55');
  await page.click('.mqc');
  await page.click('#main a[href^="#maquinas?"]');
  assert.equal(await page.inputValue('#lista-q'), 'm-55');
  assert.equal(await page.locator('.mqc:visible').count(), 1);
  assert.deepEqual(errores, []);
  await ctx.close();
});

test('Consulta abre la versión vigente aunque ya se edite la siguiente', opc, async () => {
  const { page, ctx, errores } = await entrar(E, 'ver.editor');
  await page.click('[data-v=consultar]');
  await page.click('.nxt a[href="#buscar?vig=1"]');
  await page.waitForSelector('#bsr .gsi');
  assert.equal(await page.locator('#bsr a[href^="#consulta-"]').count(), 2);
  const titulo = await page.evaluate(async () => {
    const archivo = await APP.archivo('POEV-COC-001');
    const doc = APP.S().poev['POEV-COC-001'];
    doc.titulo = 'Título del borrador sin aprobar';
    return archivo.v1.titulo;
  });
  await page.click('#bsr a[href="#consulta-poev-coc-001"]');
  await page.waitForSelector('.cqm');
  assert.match(await texto(page, '#main'), /Versión v1.*Vigente/);
  assert.equal(await texto(page, '#main h1'), titulo);
  await page.click('[data-cq=qr]');
  const qr = decodeURIComponent(await page.getAttribute('#modal2 a[download]', 'href'));
  assert.ok(qr.includes(titulo));
  assert.doesNotMatch(qr, /Título del borrador/);
  await page.click('#modal2 [data-act=cerrar]');
  await page.click('#main a[href^="#buscar?"]');
  await page.waitForSelector('#bsr .gsi');
  assert.equal(await page.isChecked('[data-bv]'), true);
  await page.setViewportSize({ width: 360, height: 740 });
  await page.selectOption('#bs-tipo', 'etapa');
  assert.equal(await page.isChecked('[data-bv]'), false);
  await page.check('[data-bv]');
  assert.equal(await page.inputValue('#bs-tipo'), 'doc');
  assert.equal(await page.locator('#bsr a[href^="#consulta-"]').count(), 2);
  assert.deepEqual(errores, []);
  await ctx.close();
});

test('Ayuda y búsqueda por sección respetan la vista del lector en móvil', opc, async () => {
  const { page, ctx, errores } = await entrar(E, 'demo.lector', '#inicio', { viewport: { width: 360, height: 740 } });
  await page.click('#ayuda-pagina');
  await page.waitForSelector('#pista:popover-open');
  await page.keyboard.press('Escape');
  assert.equal(await page.isVisible('#pista'), false);
  await page.click('#gsb');
  await page.fill('#gsq', 'auditoria');
  assert.equal(await page.locator('#gsr a[href="#auditoria"]').count(), 0);
  await page.fill('#gsq', 'lista maestra');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => location.hash === '#maestra');
  assert.deepEqual(errores, []);
  await ctx.close();
});
