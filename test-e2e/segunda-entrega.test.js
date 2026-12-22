/* Auditoría de experiencia, segunda entrega: lateral de 224/64 px que recuerda si está plegado, panel superpuesto entre
   768 y 1199 px, barra inferior en el teléfono, Capturar con el contexto de la máquina o la etapa y la ficha de
   Nueva etapa simplificada. Lácteos Ficticios Demo (datos ficticios). */
const test = require('node:test');
const assert = require('node:assert/strict');
const { preparar, entrar, texto, hayNavegador } = require('./_navegador');

const opc = { skip: hayNavegador ? false : 'Playwright no está instalado en este equipo' };
let E;
test.before(async () => { if (hayNavegador) E = await preparar() });
test.after(async () => { if (E) await E.cerrar() });

const ancho = (page, sel) => page.evaluate(s => document.querySelector(s).getBoundingClientRect().width, sel);
/* el ancho del lateral cambia con una transición corta */
const mide = async (page, px) => { await page.waitForFunction(p => Math.round(document.getElementById('lat').getBoundingClientRect().width) === p, px, { timeout: 3000 }).catch(() => {}); return Math.round(await ancho(page, '#lat')) };
const visible = (page, sel) => page.evaluate(s => { const e = document.querySelector(s); return !!e && getComputedStyle(e).display !== 'none' && getComputedStyle(e).visibility !== 'hidden' && e.getBoundingClientRect().width > 0 }, sel);

test('escritorio: lateral de 224 px, se pliega a 64 px y lo recuerda al recargar', opc, async () => {
  const { page, ctx, errores } = await entrar(E, 'demo.admin', '#inicio');
  assert.equal(await mide(page, 224), 224);
  assert.equal(await visible(page, '#bot'), false, 'sin barra inferior en escritorio');
  assert.equal(await visible(page, '#mnu'), false, 'sin botón Menú en escritorio');
  await page.click('[aria-controls=lat-admin]'); // parte plegado: es lo que se usa de vez en cuando
  const lat = await texto(page, '#lat');
  for (const s of ['Capturar', 'Inicio', 'Pendientes', 'Procesos', 'Máquinas', 'Documentos', 'Configuración', 'Auditoría', 'Respaldo', 'Estado del sistema', 'Gestión de datos'])
    assert.ok(lat.includes(s), 'falta ' + s);
  assert.equal(await page.getAttribute('#lat a[href="#inicio"]', 'aria-current'), 'page');
  await page.click('#lat [data-nav=plegar]');
  assert.equal(await mide(page, 64), 64);
  assert.equal(await page.evaluate(() => document.activeElement.dataset.nav), 'plegar', 'el foco sigue en el botón');
  await page.reload();
  await page.waitForFunction(() => window.APP && window.APP.ready && Object.keys(window.APP.ready).length >= window.coleccionesActivas.length, null, { timeout: 20000 });
  await page.waitForTimeout(300);
  assert.equal(await mide(page, 64), 64, 'recuerda el lateral plegado');
  await page.click('#lat [data-nav=plegar]');
  assert.equal(await mide(page, 224), 224);
  // los diagramas pliegan la navegación general sin cambiar la preferencia
  await page.evaluate(() => { location.hash = 'diagramas' });
  await page.waitForTimeout(400);
  assert.equal(await mide(page, 64), 64);
  await page.evaluate(() => { location.hash = 'procesos' });
  await page.waitForTimeout(400);
  assert.equal(await mide(page, 224), 224);
  assert.match(await texto(page, '#tabs'), /Procesos/, 'la ruta en la cabecera');
  assert.deepEqual(errores, []);
  await ctx.close();
});

test('el lector no ve Gestión de datos ni Auditoría; su barra inferior lleva Máquinas', opc, async () => {
  const { page, ctx, errores } = await entrar(E, 'demo.lector', '#inicio', { viewport: { width: 390, height: 844 } });
  assert.equal(await page.locator('#lat a[href="#borrar"], #lat a[href="#auditoria"]').count(), 0);
  assert.equal(await texto(page, '#bot'), 'Inicio Procesos Máquinas Documentos Menú');
  assert.deepEqual(errores, []);
  await ctx.close();
});

for (const [w, h, boton] of [[1024, 800, '#mnu'], [390, 844, '#bot [data-nav=abrir]']]) {
  test(`${w} px: el menú se abre superpuesto, lleva el foco adentro y Escape lo cierra y lo devuelve`, opc, async () => {
    const { page, ctx, errores } = await entrar(E, 'demo.editor', '#inicio', { viewport: { width: w, height: h } });
    assert.equal(await visible(page, '#lat'), false, 'cerrado al entrar');
    assert.equal(await visible(page, '#bot'), w < 768, 'barra inferior solo en el teléfono');
    if (w < 768) assert.equal(await texto(page, '#bot'), 'Inicio Procesos Capturar Documentos Menú');
    await page.click(boton);
    await page.waitForFunction(() => document.getElementById('lat').contains(document.activeElement));
    assert.equal(await page.getAttribute('#lat', 'role'), 'dialog');
    assert.equal(await page.getAttribute(boton, 'aria-expanded'), 'true');
    assert.match(await texto(page, '#lat'), /Pendientes/, 'el panel lleva los nombres');
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !document.body.classList.contains('lat-open'));
    assert.equal(await page.evaluate(b => document.activeElement === document.querySelector(b), boton), true, 'el foco vuelve al botón');
    // un enlace del panel navega y lo cierra
    await page.click(boton);
    await page.click('#lat a[href="#procesos"]');
    await page.waitForFunction(() => location.hash === '#procesos' && !document.body.classList.contains('lat-open'));
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'sin desborde horizontal');
    assert.deepEqual(errores, []);
    await ctx.close();
  });
}

test('Capturar conserva la máquina y la etapa de donde se abre', opc, async () => {
  const { page, ctx, errores } = await entrar(E, 'demo.admin', '#maquinas');
  await page.evaluate(() => APP.write('maquinas/MQCAP', { nombre: 'Envasadora de prueba', etapa: 'REC', obs: [], fuentes: [] }));
  await page.waitForFunction(() => !!(APP.S().maquinas || {}).MQCAP);
  await page.evaluate(() => { location.hash = 'maquina-MQCAP' });
  await page.waitForTimeout(500);
  assert.equal(await page.getAttribute('#lat .lat-cap', 'href'), '#capturar?maquina=MQCAP');
  await page.click('#lat .lat-cap');
  await page.waitForSelector('#cp-m');
  assert.equal(await page.inputValue('#cp-m'), 'MQCAP');
  assert.equal(await page.inputValue('#cp-e'), 'REC', 'hereda la etapa de la máquina');
  assert.match(await texto(page,'#main'), /IA externa/);
  await page.locator('.cpo .ux-info summary').first().click();
  const t = await texto(page, '#main');
  assert.match(t, /Envasadora de prueba/);
  for (const s of ['Foto', 'Nota', 'Manual de la máquina', 'Admite', 'Se guarda', 'IA externa']) assert.ok(t.includes(s), 'falta ' + s);
  assert.equal(await page.locator('#main .cpo button.p, #main .cpo a.p').count(), 1, 'una sola acción principal');
  // desde una etapa, el archivo va a Subir y armar con la etapa ya elegida
  await page.evaluate(() => { location.hash = 'proceso-REC' });
  await page.waitForTimeout(500);
  assert.equal(await page.getAttribute('#lat .lat-cap', 'href'), '#capturar?etapa=REC');
  await page.click('#lat .lat-cap');
  await page.waitForSelector('#cp-e');
  assert.equal(await page.inputValue('#cp-e'), 'REC');
  assert.equal(await page.inputValue('#cp-m'), '');
  await page.click('#main a[href="#subir?etapa=REC"]');
  await page.waitForFunction(() => location.hash.startsWith('#subir'));
  await page.waitForTimeout(400);
  assert.ok(await page.evaluate(() => [...document.querySelectorAll('#main select')].some(s => s.value === 'REC')), 'Subir y armar con la etapa elegida');
  assert.equal(await page.getAttribute('#lat .lat-cap', 'aria-current'), 'page', 'Subir cuenta como Capturar');
  assert.deepEqual(errores, []);
  await ctx.close();
});

test('Nueva etapa: el nombre primero, código sugerido editable, etiquetas unidas y grupos plegados', opc, async () => {
  const { page, ctx, errores } = await entrar(E, 'demo.admin', '#procesos');
  await page.click('#main [data-px=nuevas]');
  await page.click('#modal [data-pa=nueva]');
  await page.waitForSelector('#ped');
  await page.waitForFunction(() => document.activeElement && document.activeElement.id === 'pe-nombre');
  assert.equal(await page.getAttribute('#pe-nombre', 'aria-required'), 'true');
  assert.equal(await page.getAttribute('#pe-newId', 'aria-required'), 'true');
  const sueltas = await page.evaluate(() => [...document.querySelectorAll('#ped label:not(.ck)')].filter(l => !l.htmlFor || !document.getElementById(l.htmlFor)).map(l => l.textContent));
  assert.deepEqual(sueltas, [], 'cada etiqueta apunta a su campo');
  assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('#ped details.pgr')].map(d => d.open)), [false, false, false, false], 'grupos plegados');
  // guardar sin nombre marca el campo
  await page.click('#modal [data-pa=guardar] >> nth=0');
  assert.equal(await page.getAttribute('#pe-nombre', 'aria-invalid'), 'true');
  await page.fill('#pe-nombre', 'Envasado al vacío');
  const cod = await page.inputValue('#pe-newId');
  assert.match(cod, /^[A-Z0-9]{2,6}$/);
  assert.match(await texto(page, '#pe-cod-h'), new RegExp('POEV-' + cod + '-001'));
  // el código editado a mano ya no se reemplaza
  await page.fill('#pe-newId', 'ENVV');
  await page.fill('#pe-nombre', 'Envasado al vacío final');
  assert.equal(await page.inputValue('#pe-newId'), 'ENVV');
  // un grupo abierto sigue abierto después de agregar actividades
  await page.click('#ped details[data-pg=act] > summary');
  await page.click('#ped [data-pa=aadd]');
  await page.fill('#ped [data-pk="actividades.0.desc"]', 'Sellar la bolsa');
  await page.click('#ped [data-pa=aadd]');
  assert.equal(await page.evaluate(() => document.querySelector('#ped details[data-pg=act]').open), true);
  assert.match(await texto(page, '#ped details[data-pg=act] > summary'), /1 actividad/);
  await page.click('#modal [data-pa=guardar] >> nth=0');
  await page.waitForFunction(() => location.hash === '#proceso-ENVV');
  const et = await page.evaluate(() => APP.S().etapas.ENVV);
  assert.equal(et.nombre, 'Envasado al vacío final');
  assert.equal(et.actividades.length, 1);
  assert.equal(et.lev, 'En levantamiento', 'con el primer dato deja de estar por levantar');
  assert.equal('newId' in et, false);
  assert.deepEqual(errores, []);
  await ctx.close();
});
