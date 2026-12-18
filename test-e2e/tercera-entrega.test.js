/* Auditoría de experiencia, tercera entrega: editor por grupos (sin perder secciones, datos ni criterios de aprobación),
   diagramas con «Crear etapa» y «Exportar», SIPOC explicado y Configuración por temas con guardado persistente.
   Lácteos Ficticios Demo y Empresa Vacía Demo (datos ficticios). La prueba de Configuración va al final: cambia la base. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { preparar, entrar, texto, hayNavegador } = require('./_navegador');

const opc = { skip: hayNavegador ? false : 'Playwright no está instalado en este equipo' };
let E;
test.before(async () => { if (hayNavegador) E = await preparar() });
test.after(async () => { if (E) await E.cerrar() });

const abrirEditor = async (page, code) => {
  await page.evaluate(c => { location.hash = 'poev-' + c.toLowerCase() }, code);
  await page.click('[data-act=editar]');
  await page.waitForSelector('#ed details.edg');
};
/* lo guardado, sin las fechas del día */
const guardado = (page, code) => page.evaluate(c => {
  const p = structuredClone(APP.S().poev[c]); delete p.actualizado;
  (p.cambios || []).forEach(x => { x.fecha = '*' });
  const ev = APP.EVAL({ ...p, codigo: c });
  return { p, aprobar: ev.aprobar.length, enviar: ev.enviar.length, sec: ev.metricas.secciones };
}, code);

test('editor por grupos: cinco grupos plegables con todas las secciones; Guardar sin cambios no altera el documento', opc, async () => {
  const { page, ctx, errores } = await entrar(E, 'demo.admin', '#manuales');
  // el primer guardado completa campos vacíos (igual que antes de esta entrega); desde ahí, guardar no cambia nada
  await abrirEditor(page, 'POEV-REC-001');
  await page.click('#modal .mh [data-act=guardar]');
  await page.waitForFunction(() => !document.querySelector('#ed'));
  const antes = await guardado(page, 'POEV-REC-001');
  await abrirEditor(page, 'POEV-REC-001');
  const g = await page.evaluate(() => [...document.querySelectorAll('#ed details.edg')].map(d => d.dataset.g));
  assert.deepEqual(g, ['ident', 'prep', 'pasos', 'evid', 'firmas']);
  const n = await page.evaluate(() => ({ fs: document.querySelectorAll('#ed fieldset[id^="es-"]').length, sec: APP.S().config.estructura ? -1 : 24 }));
  assert.equal(n.fs, 24 + 2, 'las 24 secciones, Tipo/etapa/título y Pendientes');
  assert.equal(await page.evaluate(() => document.querySelector('#eg-ident').open), true, 'Identificación abierta');
  assert.match(await texto(page, '#eg-pasos > summary'), /Paso a paso/);
  assert.equal(await page.locator('#edx .edxg').count(), 5, 'el índice también va por grupos');
  // Guardar siempre a la vista en la cabecera fija del editor
  assert.equal(await page.locator('#modal .mh [data-act=guardar]').count(), 1);
  // el grupo abierto se recuerda al redibujar (agregar un paso redibuja todo el editor)
  await page.click('#eg-pasos > summary');
  await page.click('#ed [data-act=padd]');
  assert.equal(await page.evaluate(() => document.querySelector('#eg-pasos').open), true);
  await page.click('#ed [data-act=pdel] >> nth=-1');
  await page.click('#modal .mh [data-act=guardar]');
  await page.waitForFunction(() => !document.querySelector('#ed'));
  const despues = await guardado(page, 'POEV-REC-001');
  assert.deepEqual(despues, antes, 'mismas secciones, pasos, fotos, origen, historial y criterios de aprobación');
  assert.deepEqual(errores, []);
  await ctx.close();
});

test('«Ir al siguiente pendiente» y los enlaces del índice abren el grupo plegado', opc, async () => {
  const { page, ctx, errores } = await entrar(E, 'demo.admin', '#manuales');
  await abrirEditor(page, 'POEV-REC-001');
  await page.click('#edx [data-act=edsig]');
  const s1 = await page.evaluate(() => document.activeElement.closest('fieldset').id);
  const est = await page.evaluate(id => document.querySelector(`#edx a[data-to="${id}"]`).className, s1);
  assert.match(est, /e-(no|pc)/, 'va a una sección por completar o que impide aprobar');
  await page.click('#edx [data-act=edsig]');
  const s2 = await page.evaluate(() => document.activeElement.closest('fieldset').id);
  assert.notEqual(s2, s1, 'avanza a la siguiente');
  assert.equal(await page.evaluate(id => document.getElementById(id).closest('details.edg').open, s2), true);
  await page.click('#edx a[data-to="es-anexos"]');
  assert.equal(await page.evaluate(() => document.querySelector('#eg-evid').open), true);
  assert.deepEqual(errores, []);
  await ctx.close();
});

test('documento nuevo: «De plantilla: revisar» y el diagrama en vivo aparece al agregar el primer paso', opc, async () => {
  const { page, ctx, errores } = await entrar(E, 'demo.editor', '#manuales');
  // los grupos son del «Editor completo»; un documento nuevo abre en «Paso a paso» salvo que la persona haya elegido otro modo
  await page.evaluate(() => { localStorage.removeItem('poev.edlive'); localStorage.setItem('poev.edmodo', 'completo') });
  await page.click('#main [data-act=nuevo]');
  await page.selectOption('#nd-e', 'REC');
  await page.fill('#nd-ti', 'Prueba de grupos');
  await page.click('#nd-f button[type=submit]');
  await page.waitForSelector('#ed details.edg');
  assert.ok(await page.locator('#edx a.e-tpl').count() >= 1, 'responsables y EPP vienen de la plantilla');
  assert.match(await texto(page, '#edx .edp'), /de plantilla por revisar/);
  assert.equal(await page.evaluate(() => document.getElementById('edl').classList.contains('live')), false, 'sin pasos no ocupa espacio');
  await page.click('#eg-pasos > summary');
  await page.click('#ed [data-act=padd]');
  assert.equal(await page.evaluate(() => document.getElementById('edl').classList.contains('live')), true, 'con pasos se muestra');
  await page.click('#modal .mh [data-act=cerrar]');
  assert.deepEqual(errores, []);
  await ctx.close();
});

test('teléfono: «Secciones» abre el índice con nombres completos y lleva a la sección', opc, async () => {
  const { page, ctx, errores } = await entrar(E, 'demo.admin', '#manuales', { viewport: { width: 390, height: 844 } });
  await abrirEditor(page, 'POEV-REC-001');
  assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('edx')).display), 'none', 'sin la tira horizontal');
  await page.click('#modal .mh [data-act=edsx]');
  await page.waitForSelector('#modal2 .edxm');
  assert.match(await texto(page, '#modal2'), /9\. Descripción general del equipo o proceso/);
  await page.click('#modal2 a[data-to="es-controles"]');
  assert.equal(await page.evaluate(() => document.querySelector('#modal2').innerHTML), '');
  assert.equal(await page.evaluate(() => document.querySelector('#eg-pasos').open), true);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  assert.deepEqual(errores, []);
  await ctx.close();
});

test('diagramas sin etapas: «Crear etapa» en vez de herramientas; SIPOC vacío también', opc, async () => {
  const { page, ctx, errores } = await entrar(E, 'vacia.admin', '#diagramas');
  await page.waitForSelector('#main .dg0');
  assert.match(await texto(page, '#main'), /Aún no hay etapas/);
  assert.equal(await page.locator('#main [data-etapa-nueva]').count(), 1);
  assert.equal(await page.locator('#main .fxbar, #main [data-fx=pack], #main .subtabs').count(), 0);
  await page.evaluate(() => { location.hash = 'sipoc' });
  await page.waitForTimeout(300);
  assert.equal(await page.locator('#main table.sipoc').count(), 0, 'sin tabla de solo encabezados');
  assert.equal(await page.locator('#main [data-etapa-nueva]').count(), 1);
  assert.equal(await page.locator('#main .sipq dt').count(), 5);
  assert.deepEqual(errores, []);
  await ctx.close();
});

test('diagramas a 1024 px: la barra cabe en una fila, formatos en «Exportar» y SIPOC con sus cinco conceptos', opc, async () => {
  const { page, ctx, errores } = await entrar(E, 'demo.admin', '#diagramas', { viewport: { width: 1024, height: 800 } });
  await page.waitForSelector('#main .fxbar');
  const alto = await page.evaluate(() => { const t = [...document.querySelector('#main .fxbar').children].filter(x => x.offsetWidth && !x.classList.contains('fxsp')).map(x => x.getBoundingClientRect().top); return Math.max(...t) - Math.min(...t) });
  assert.ok(alto < 20, 'Orientación, tamaño, pantalla completa y Exportar en una sola fila');
  assert.equal(await page.locator('#main .fxbar > [data-fx=svg]').count(), 0, 'SVG ya no está suelto');
  await page.click('#main details.fxexp > summary');
  assert.match(await texto(page, '#main details.fxexp .fxmenu'), /SVG.*PNG.*BPMN/);
  await page.keyboard.press('Escape');
  assert.equal(await page.evaluate(() => document.querySelector('#main details.fxexp').open), false);
  await page.click('[data-fx=tab][data-t=sipoc]');
  await page.waitForSelector('#main .sipq');
  assert.equal(await page.locator('#main .sipq dt').count(), 5);
  assert.match(await texto(page, '#main .sipq'), /Proveedores.*Entradas.*Proceso.*Salidas.*Clientes/);
  assert.deepEqual(errores, []);
  await ctx.close();
});

test('Configuración: índice por tema, selector en tablet, filas plegadas y «Cambios sin guardar» / «Guardado»', opc, async () => {
  const { page, ctx, errores } = await entrar(E, 'demo.admin', '#ajustes', { viewport: { width: 1024, height: 768 } });
  assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('.cfgsel')).display !== 'none'), true, 'selector visible en tablet');
  const ops = await page.evaluate(() => [...document.querySelectorAll('#cfgsel option')].map(o => o.textContent));
  assert.ok(ops.includes('Plantillas'), 'Plantillas al alcance a 1024 px');
  await page.selectOption('#cfgsel', 'estructura');
  await page.waitForSelector('details.cfr');
  assert.equal(await page.evaluate(() => [...document.querySelectorAll('details.cfr')].every(d => !d.open)), true, 'filas plegadas');
  assert.ok(await page.evaluate(() => document.documentElement.scrollHeight) < 3000, 'ya no mide más de 5000 px');
  assert.match(await texto(page, '#cfst'), /Guardado/);
  const enVista = () => page.evaluate(() => { const r = document.querySelector('.savebar').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight });
  assert.equal(await enVista(), true, 'guardar siempre a la vista');
  await page.click('details.cfr >> nth=4');
  await page.fill('[data-cv="secs.4.ayuda"]', 'Una línea: qué se logra.');
  assert.match(await texto(page, '#cfst'), /Cambios sin guardar/);
  await page.click('[data-cs=save]');
  await page.waitForFunction(() => /Guardado/.test(document.getElementById('cfst').textContent));
  assert.equal(await page.evaluate(() => APP.S().config.estructura.default[4].ayuda), 'Una línea: qué se logra.');
  await ctx.close();
  const W = await entrar(E, 'demo.admin', '#ajustes');
  assert.equal(await W.page.evaluate(() => getComputedStyle(document.querySelector('.cfgx')).display !== 'none'), true, 'índice a la vista en escritorio');
  assert.deepEqual(await W.page.evaluate(() => [...document.querySelectorAll('.cfgx .cfgh')].map(x => x.textContent)), ['Empresa', 'Documentos', 'Datos', 'Más']);
  await W.page.click('.cfgx [data-ct=plantillas]');
  assert.equal(await W.page.getAttribute('.cfgx [data-ct=plantillas]', 'aria-current'), 'page');
  assert.match(await texto(W.page, '.cfgt'), /Plantillas/);
  assert.deepEqual([...errores, ...W.errores], []);
  await W.ctx.close();
});
