/* Pedido de insumos en el navegador: importar la configuración, cargar el programa en Excel, ajustar tinas y cantidades,
   guardar en el historial y descargar el Excel. Datos ficticios. */
const test = require('node:test');
const assert = require('node:assert/strict');
const JSZip = require('../public/vendor/jszip-3.10.1.min.js');
const P = require('../public/pedido');
const { ficha } = require('../test/_ficha');
const { preparar, entrar, texto, hayNavegador } = require('./_navegador');

const CFG = { pedido: {
  programa: { hoja: '^SEM', colCodigo: 'B', desde: 'E', hasta: 'L', celdaSemana: 'H2' }, litrosTina: 10000,
  productos: [{ cod: 'QDUR_1', nombre: 'Queso duro', kgTina: 1000 }, { cod: 'QBLA_2', nombre: 'Queso blando', kgTina: 1400 }],
  grupos: [{ id: 'CULT', nombre: 'Cultivo base', opciones: ['100', '101'], usar: '101' }],
  recetas: [{ prod: 'QDUR_1', insumo: '@CULT', cant: 2 }, { prod: 'QDUR_1', insumo: '200', cant: 2 }, { prod: 'QBLA_2', insumo: '@CULT', cant: 1 }, { prod: 'QBLA_2', insumo: '200', cant: 2 }],
  insumos: [{ id: 'a', area: 'QUESERIA', sku: '101', desc: 'Cultivo B', um: 'UND', tipo: 'receta' }, { id: 'b', area: 'QUESERIA', sku: '200', desc: 'Sal de calcio', um: 'KG', tipo: 'receta', envase: 25 },
    { id: 'c', area: 'QUESERIA', sku: '400', desc: 'Cuajo', um: 'BIDON', tipo: 'manual', manual: 1 }]
} };
const FILAS = [[], [null, 'PLANTA', null, null, null, null, null, 7], [], [null, 'QDUR_1', 'Queso duro', null, 0, 3000, 4500], [null, 'QBLA_2', 'Queso blando', null, 1400, 1450]];

test('pedido de insumos: del programa en Excel al pedido guardado', { skip: !hayNavegador && 'sin Playwright' }, async () => {
  const E = await preparar();
  try {
    const { page, errores } = await entrar(E, 'demo.editor', '#pedido');
    assert.match(await texto(page, '#main'), /Aún no hay configuración/, 'sin configuración abre Configuración');
    await page.setInputFiles('#pdcfgimp', { name: 'pedido.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(CFG)) });
    await page.waitForSelector('text=Configuración importada');
    await page.goto(E.url + '/#pedido');
    const xlsx = Buffer.from(await P.aXlsx(JSZip, [{ nombre: 'proyeccion', filas: [] }, { nombre: 'SEMANA 8', filas: FILAS }, { nombre: 'SEMANA 7', filas: FILAS }, { nombre: 'SEMANA 6', filas: [[], []] }]));
    await page.setInputFiles('#pdfile', { name: 'Programa.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: xlsx });
    await page.waitForSelector('.pdsems');
    await page.waitForSelector('text=Programa guardado');
    assert.match(await texto(page, '#main'), /El Excel trae 3 semanas/);
    assert.equal(await page.locator('.pdt').count(), 0, 'no calcula nada hasta elegir la semana');
    const sem = n => page.locator('.pdsems button', { hasText: 'Semana ' + n });
    assert.ok(await sem(6).isDisabled(), 'sin producción no se puede elegir');
    assert.match(await sem(7).innerText(), /11 tinas[\s\S]*Igual a la 8/);
    await Promise.all([page.waitForEvent('download'), sem(8).click()]); await page.waitForSelector('.pdt');
    await page.waitForSelector('text=guardada en el historial');
    assert.match(await texto(page, '.rec'), /idéntico al de la semana 7/);
    assert.match(await texto(page, '.rec'), /dice semana 7\. Se usa la del nombre de la hoja: 8/);
    await page.click('[data-pd=otra]'); assert.match(await sem(8).innerText(), /Pedida/); await Promise.all([page.waitForEvent('download'), sem(7).click()]); await page.waitForSelector('.pdt');
    await page.waitForFunction(() => window.APP.S().config.pedidos.lista.length === 2);
    assert.match(await texto(page, '#pdsel'), /semana 7 Pedida el/); assert.match(await texto(page, '.pdbar'), /11 tinas 110\.000 litros · 3 insumos/);
    const fila = d => page.locator('.pdt tr', { hasText: d }).first();
    const cant = d => fila(d).locator('.pdq').inputValue();
    assert.equal(await cant('Cultivo B'), '19');
    assert.equal(await cant('Sal de calcio'), '25', '22 kg → un saco de 25');
    await page.fill('#pdt-QDUR_1', '10'); await page.locator('#pdt-QDUR_1').dispatchEvent('change');
    await page.waitForFunction(() => /13 tinas/.test(document.querySelector('.pdbar').innerText));
    assert.equal(await cant('Cultivo B'), '23'); assert.match(await texto(page, '#pdsel'), /Cambios sin generar/);
    assert.match(await texto(page, '.pdres'), /Queso duro: 8 → 10 tinas/);
    const [baja] = await Promise.all([page.waitForEvent('download'), page.locator('[data-pd=excel]').first().click()]);
    assert.equal(baja.suggestedFilename(), 'Insumos_semana_7.xlsx');
    const pla = await (await P.abrirLibro(await JSZip.loadAsync(require('node:fs').readFileSync(await baja.path())))).hoja('semanal');
    assert.deepEqual([pla[8][2], pla[8][4]], [7, 13]); assert.deepEqual(pla[11].slice(3), ['101 Cultivo B', 23, 'UND']);
    // generar otra vez actualiza el pedido de la semana, no lo repite
    await page.waitForFunction(() => { const L = window.APP.S().config.pedidos.lista; return L.length === 2 && L[0].tinas === 13 });
    await page.goto(E.url + '/#pedido?ver=historial');
    assert.match(await texto(page, '.pdv'), /Semana 7 .* 13 tinas · 3 insumos/);
    // inventario: recibir el pedido suma, el consumo resta y el conteo corrige
    page.on('dialog', d => d.accept());
    await page.locator('[data-pd=hrec]').first().click();
    await page.waitForSelector('text=Pedido recibido');
    await page.waitForSelector('.chip.okc');
    await page.locator('[data-pd=hcon]').first().click();
    await page.waitForSelector('text=Consumo descontado del inventario');
    await page.goto(E.url + '/#pedido?ver=inventario');
    const stock = async d => (await page.locator('.pdt tr', { hasText: d }).first().innerText()).replace(/\s+/g, ' ');
    assert.match(await stock('Cultivo B'), /Cultivo B .* 0 UND/, '23 recibidos − 23 consumidos');
    assert.match(await stock('Sal de calcio'), /Sal de calcio .* 24 KG/, '50 recibidos (2 sacos) − 26 consumidos');
    await page.fill('#pdi-200', '40'); await page.click('[data-pd=iconteo]');
    await page.waitForSelector('text=Conteo guardado');
    assert.match(await stock('Sal de calcio'), /40 KG/);
    assert.match(await texto(page, '.pdv'), /Conteo .*200/);
    // con «Descontar stock» el pedido pide solo lo que falta
    await page.goto(E.url + '/#pedido?ver=config');
    await page.check('#pd-desc'); await page.waitForFunction(() => window.APP.S().config.pedido.descontarStock);
    await page.goto(E.url + '/#pedido'); await page.waitForSelector('.pdt'); await page.click('[data-pd=otra]');
    const [sel] = await Promise.all([page.waitForEvent('filechooser'), page.click('[data-pd=abrir]')]);
    await page.evaluate(() => window.APP.render()); // la pantalla se redibuja con el selector abierto
    await sel.setFiles({ name: 'Programa.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: xlsx });
    await page.waitForSelector('.pdsems'); await sem(7).click(); await page.waitForSelector('.pdbar'); await page.click('.pdbar [data-pd=excel]'); await page.waitForSelector('text=se conserva el pedido ya recibido');
    await page.fill('#pdt-QDUR_1', ''); await page.locator('#pdt-QDUR_1').dispatchEvent('change'); await page.waitForFunction(() => /11 tinas/.test(document.querySelector('.pdbar').innerText));
    assert.equal(await cant('Sal de calcio'), '0', '22 kg de consumo con 40 en bodega: no se pide');
    assert.match(await fila('Sal de calcio').innerText(), /40/, 'muestra el stock');
    assert.deepEqual(errores, []);
  } finally { await E.cerrar() }
});

test('pedido de insumos: ajustar tinas, comparar con otra ficha y dejarla igual', { skip: !hayNavegador && 'sin Playwright' }, async () => {
  const E = await preparar(), XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  try {
    const { page, errores } = await entrar(E, 'demo.editor', '#pedido?ver=config');
    await page.setInputFiles('#pdcfgimp', { name: 'pedido.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(CFG)) });
    await page.waitForSelector('text=Configuración importada');
    // el programa trae el queso duro del segundo día con una resta escrita a mano: 9.500 − 5.000 = 4.500
    const z = await JSZip.loadAsync(await P.aXlsx(JSZip, [{ nombre: 'SEMANA 7', filas: [...FILAS, [null, null, null, null, 46060, 46061, 46062, 46063, 46064, 46065]] }])), r = 'xl/worksheets/sheet1.xml';
    const xml = await z.file(r).async('string'), con = xml.replace(/<v>4500<\/v>/, '<f>9500-(1000*5)</f><v>4500</v>'); assert.notEqual(con, xml); z.file(r, con);
    await page.goto(E.url + '/#pedido');
    await page.setInputFiles('#pdfile', { name: 'Programa.xlsx', mimeType: XLSX, buffer: await z.generateAsync({ type: 'nodebuffer' }) });
    await page.waitForSelector('.pdsems button');
    await Promise.all([page.waitForEvent('download'), page.locator('.pdsems button').first().click()]);
    await page.waitForSelector('text=Pedida el');
    assert.match(await texto(page, '.pdp'), /viene restado a mano: \S+ 9\.500 → 4\.500 kg\. Antes eran 13 tinas/);
    // − y +, el foco se queda en el botón y volver a lo del programa borra los cambios
    await page.click('#pdp1-QDUR_1'); await page.click('#pdp1-QDUR_1'); assert.equal(await page.inputValue('#pdt-QDUR_1'), '10');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'pdp1-QDUR_1');
    await page.click('[data-pd=otra]'); assert.match(await texto(page, '#main'), /Con cambios sin generar/, 'los cambios no se pierden al salir');
    await page.locator('.pdsems button').first().click(); assert.equal(await page.inputValue('#pdt-QDUR_1'), '10');
    await page.click('[data-pd=deshacer]'); assert.equal(await page.inputValue('#pdt-QDUR_1'), '8'); assert.equal(await page.locator('.pdres').count(), 0);
    // escribir y tocar «Actualizar ficha» sin salir antes del campo: el clic no se pierde
    await page.locator('#pdt-QDUR_1').fill('9');
    const caja = await page.locator('.pdbar [data-pd=excel]').boundingBox();
    await Promise.all([page.waitForEvent('download'), page.mouse.click(caja.x + caja.width / 2, caja.y + caja.height / 2, { delay: 120 })]);
    await page.waitForFunction(() => window.APP.S().config.pedidos.lista[0].tinas === 12);
    await page.click('text=Volver a 8');
    // la ficha de otra persona cuenta 13 tinas de queso duro: lo explica y deja el pedido igual
    const otra = await P.llenarPlantilla(JSZip, await ficha(), { semana: '7', tinas: 16, litros: 160000, lineas: [{ sku: '101', desc: 'Cultivo B', cant: 29, um: 'UND' }, { sku: '200', desc: 'Sal de calcio', cant: 50, um: 'KG' }, { sku: '400', desc: 'Cuajo', cant: 2, um: 'BIDON' }] });
    await page.setInputFiles('#pdcmp', { name: 'Ficha de otra persona.xlsx', mimeType: XLSX, buffer: Buffer.from(otra.data) });
    await page.waitForSelector('#pdcomp >> text=Por qué');
    assert.match(await texto(page, '#pdcomp'), /para 16 tinas y este pedido para 11\. Cambian 3 insumos[\s\S]*Queso duro: esa ficha cuenta 13 tinas y aquí hay 8/);
    await page.click('[data-pd=igualar]'); assert.match(await texto(page, '#pdcomp'), /Son iguales/);
    assert.equal(await page.inputValue('#pdt-QDUR_1'), '13'); assert.equal(await page.inputValue('#pdm-c'), '2');
    assert.match(await texto(page, '.pdbar'), /16 tinas/);
    await Promise.all([page.waitForEvent('download'), page.click('.pdbar [data-pd=excel]')]);
    await page.waitForFunction(() => window.APP.S().config.pedidos.lista[0].tinas === 16);
    await page.setInputFiles('#pdcmp', { name: 'x.xlsx', mimeType: XLSX, buffer: Buffer.from(await P.aXlsx(JSZip, [{ nombre: 'x', filas: [['hola']] }])) });
    await page.waitForSelector('text=No se pudo leer la ficha');
    await page.setViewportSize({ width: 390, height: 844 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'cabe en el celular');
    assert.deepEqual(errores, []);
  } finally { await E.cerrar() }
});

test('pedido de insumos: con la ficha de la planta, un clic en la semana la genera', { skip: !hayNavegador && 'sin Playwright' }, async () => {
  const E = await preparar(), fs = require('node:fs'), XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  try {
    const { page, errores } = await entrar(E, 'demo.editor', '#pedido?ver=config');
    const leer = async d => (await P.abrirLibro(await JSZip.loadAsync(fs.readFileSync(await d.path())))).hoja('semanal');
    const conf = JSON.parse(JSON.stringify(CFG)); conf.pedido.insumos.push({ id: 'z', area: 'QUESERIA', sku: '700', desc: 'Sin fila', um: 'KG', tipo: 'manual', manual: 2 });
    await page.setInputFiles('#pdcfgimp', { name: 'pedido.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(conf)) });
    await page.waitForSelector('text=Configuración importada');
    await page.setInputFiles('#pdficha', { name: 'otra.xlsx', mimeType: XLSX, buffer: Buffer.from(await P.aXlsx(JSZip, [{ nombre: 'x', filas: [['hola']] }])) });
    await page.waitForSelector('text=No se pudo usar la ficha');
    await page.setInputFiles('#pdficha', { name: 'Ficha planta.xlsx', mimeType: XLSX, buffer: await ficha() });
    await page.waitForSelector('text=Sin fila en ella: 700');
    assert.match(await texto(page, '#main'), /En uso: Ficha planta\.xlsx/);
    // la configuración exportada lleva la ficha adentro y al importarla queda en uso
    const [ex] = await Promise.all([page.waitForEvent('download'), page.click('[data-pd=cfgexp]')]);
    const j = JSON.parse(fs.readFileSync(await ex.path(), 'utf8')); assert.equal(j.ficha.nombre, 'Ficha planta.xlsx'); assert.equal(j.pedido.plantilla, null);
    page.on('dialog', d => d.accept());
    await page.click('[data-pd=fichadel]'); await page.waitForSelector('text=Aún no hay ficha');
    await page.setInputFiles('#pdcfgimp', { name: 'c.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(j)) });
    await page.waitForSelector('text=En uso: Ficha planta.xlsx');
    await page.goto(E.url + '/#pedido');
    const fechas = [null, null, null, null, 46060, 46061, 46062, 46063, 46064, 46065];
    await page.setInputFiles('#pdfile', { name: 'Programa.xlsx', mimeType: XLSX, buffer: Buffer.from(await P.aXlsx(JSZip, [{ nombre: 'SEMANA 7', filas: [...FILAS, fechas] }])) });
    await page.waitForSelector('.pdsems');
    const [baja] = await Promise.all([page.waitForEvent('download'), page.locator('.pdsems button').first().click()]);
    assert.equal(baja.suggestedFilename(), 'Insumos_semana_7_2026.xlsx');
    const b = await leer(baja);
    assert.deepEqual([b[2][2], b[2][4], b[2][5]], [7, 11, 110000]);
    assert.deepEqual([5, 6, 7, 8, 9].map(i => b[i][4] ?? null), [null, 19, 25, 0, 1]);
    assert.match(await texto(page, '#modal2'), /700 Sin fila: 2 KG/, 'lo que no cabe en la ficha se avisa');
    assert.deepEqual(errores, []);
  } finally { await E.cerrar() }
});

test('pedido de insumos: el programa queda guardado; Inicio pide la semana con un clic y avisa si cambia', { skip: !hayNavegador && 'sin Playwright' }, async () => {
  const E = await preparar(), XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  try {
    const { page, errores } = await entrar(E, 'demo.editor', '#pedido?ver=config');
    await page.setInputFiles('#pdcfgimp', { name: 'pedido.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(CFG)) });
    await page.waitForSelector('text=Configuración importada');
    await page.goto(E.url + '/#inicio'); await page.waitForSelector('text=falta el programa de producción');
    // la semana que viene, según el calendario de hoy
    const hoy = await page.evaluate(() => window.APP.today()), lunes = P.masDias(P.lunesHoy(hoy), 7), jue = new Date(P.masDias(lunes, 3) + 'T00:00:00Z');
    const sem = Math.ceil(((jue - Date.UTC(jue.getUTCFullYear(), 0, 1)) / 864e5 + 1) / 7), anio = jue.getUTCFullYear(), s0 = Date.parse(lunes) / 864e5 + 25569;
    const libro = async kg => ({ name: 'Programa.xlsx', mimeType: XLSX, buffer: Buffer.from(await P.aXlsx(JSZip, [{ nombre: 'SEMANA ' + sem, filas: [[], [], [null, null, null, null, ...[0, 1, 2, 3, 4, 5, 6].map(i => s0 + i)], [null, 'QDUR_1', 'Queso duro', null, 0, kg]] }])) });
    await page.goto(E.url + '/#pedido'); await page.setInputFiles('#pdfile', await libro(5000));
    await page.waitForSelector('text=Programa guardado');
    // otra sesión: no hay que volver a subirlo; un clic en Inicio genera, descarga y guarda
    await page.goto(E.url + '/#inicio'); await page.reload(); await page.waitForSelector('text=Siguiente pedido de insumos');
    await page.click('#main [data-pd=detalle]'); await page.waitForSelector('.pdbar'); await page.goBack(); await page.waitForSelector('text=Siguiente pedido de insumos');
    const [baja] = await Promise.all([page.waitForEvent('download'), page.click('#main [data-pd=semana]')]);
    assert.equal(baja.suggestedFilename(), `Insumos_semana_${sem}_${anio}.xlsx`);
    await page.waitForFunction(() => (window.APP.S().config.pedidos || { lista: [] }).lista.length === 1);
    await page.waitForFunction(() => !/Siguiente pedido de insumos/.test(document.querySelector('#main').innerText));
    // llega un programa nuevo con menos producción
    await page.goto(E.url + '/#pedido'); await page.waitForSelector('text=Al día');
    await page.setInputFiles('#pdfile', await libro(3000));
    await page.waitForSelector(`text=La semana ${sem} cambió después de pedirla`);
    assert.match(await texto(page, '#main'), /Se pidió para 5 tinas y ahora son 3/);
    await page.goto(E.url + '/#avisos'); await page.evaluate(() => new Promise(r => setTimeout(r, 3100))); await page.evaluate(() => window.APP.render());
    assert.match(await texto(page, '#main'), new RegExp(`La semana ${sem} cambió después de pedir`));
    await page.goto(E.url + '/#pedido');
    await Promise.all([page.waitForEvent('download'), page.locator('section', { hasText: 'cambió después' }).locator('[data-pd=semana]').click()]);
    await page.waitForFunction(() => { const L = window.APP.S().config.pedidos.lista; return L.length === 1 && L[0].tinas === 3 });
    await page.click('[data-pd=otra]'); assert.doesNotMatch(await texto(page, '#main'), /cambió después/);
    // semana terminada: con la opción activa, el inventario se pone al día solo y una sola vez
    await page.evaluate(async l => { const a = window.APP, C = a.S().config, p = C.pedidos.lista[0];
      const m = window.Pedido.masDias(l, -14); let an, se; for (let i = 1; i < 54; i++) for (const z of [p.anio - 1, p.anio]) if (window.Pedido.lunesDe(z, i) === m) { an = z; se = i }
      await a.write('config/pedidos', { lista: [{ ...p, id: 'PVIEJO', lunes: m, anio: an, semana: String(se) }, p] }, false);
      await a.write('config/pedido', { ...C.pedido, cerrarSolo: true }, false) }, lunes);
    await page.evaluate(async () => { await window.PEDIDO_UI.cerrarSolas(); await window.PEDIDO_UI.cerrarSolas() });
    const I = await page.evaluate(() => window.APP.S().config.inventario);
    assert.equal(I.stock['200'].cant, 19, '25 recibidos − 6 usados'); assert.equal(I.movs.filter(m => m.sku === '200').length, 2);
    assert.deepEqual(errores, []);
  } finally { await E.cerrar() }
});

test('pedido de insumos: agregar filas desde Configuración', { skip: !hayNavegador && 'sin Playwright' }, async () => {
  const E = await preparar();
  try {
    const { page, errores } = await entrar(E, 'demo.editor', '#pedido?ver=config');
    await page.click('[data-pd=fadd][data-t=productos]');
    await page.click('[data-pd=fok]');
    await page.waitForSelector('text=Completa: Código');
    await page.fill('#pdn-cod', 'qnuevo_1'); await page.fill('#pdn-nombre', 'Queso nuevo'); await page.fill('#pdn-kgTina', '1200');
    await page.click('[data-pd=fok]');
    await page.waitForSelector('text=Fila agregada');
    await page.waitForFunction(() => (window.APP.S().config.pedido || {}).productos?.some(p => p.cod === 'QNUEVO_1' && p.kgTina === 1200));
    await page.locator('details', { hasText: 'Insumos del pedido' }).locator('summary').click();
    await page.click('[data-pd=fadd][data-t=insumos]');
    await page.fill('#pdn-desc', 'Sal'); await page.fill('#pdn-sku', '900'); await page.selectOption('#pdn-tipo', 'receta');
    await page.click('[data-pd=fok]');
    await page.waitForFunction(() => (window.APP.S().config.pedido || {}).insumos?.some(x => x.sku === '900' && x.tipo === 'receta'));
    await page.locator('details', { hasText: 'Recetas por tina' }).locator('summary').click();
    await page.click('[data-pd=fadd][data-t=recetas]');
    await page.fill('#pdn-prod', 'QNUEVO_1'); await page.fill('#pdn-insumo', '900'); await page.fill('#pdn-cant', '2');
    await page.click('[data-pd=fok]');
    await page.waitForFunction(() => (window.APP.S().config.pedido || {}).recetas?.some(r => r.prod === 'QNUEVO_1' && r.insumo === '900' && r.cant === 2));
    assert.deepEqual(errores, []);
  } finally { await E.cerrar() }
});

test('pedido de insumos: el lector consulta pero no cambia la configuración', { skip: !hayNavegador && 'sin Playwright' }, async () => {
  const E = await preparar();
  try {
    const { page, errores } = await entrar(E, 'demo.lector', '#pedido?ver=config');
    assert.equal(await page.locator('#pdcfgimp').count(), 0);
    assert.equal(await page.locator('[data-pd=fadd]').count(), 0);
    assert.ok(await page.locator('a[href="#pedido"]').count() > 0, 'en el menú');
    assert.deepEqual(errores, []);
  } finally { await E.cerrar() }
});

test('pedido de insumos: la revisión del cruce contrasta programa, recetas y Libro de Producto antes de pedir', { skip: !hayNavegador && 'sin Playwright' }, async () => {
  const E = await preparar(), XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  try {
    const { page, errores } = await entrar(E, 'demo.editor', '#pedido?ver=config');
    const cfg = { pedido: { ...CFG.pedido, recetas: CFG.pedido.recetas.map((r, i) => i === 0 ? { ...r, libro: 3 } : i === 1 ? { ...r, libro: 0 } : r) } };
    await page.setInputFiles('#pdcfgimp', { name: 'pedido.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(cfg)) });
    await page.waitForSelector('text=Configuración importada');
    // total del programa en la columna M: 5 tinas; los productos suman 5 en la semana 8 y 3 en la 9
    const hoja = blando => [[], [null, null, null, null, null, null, null, null], [null, 'QDUR_1', 'Queso duro', null, 0, 3000], [null, 'QBLA_2', 'Queso blando', null, 0, blando], [null, null, 'TOTAL FABRICACION TINAS', null, 0, 0, 0, 0, 0, 0, 0, 0, 5]];
    await page.goto(E.url + '/#pedido');
    await page.setInputFiles('#pdfile', { name: 'Programa.xlsx', mimeType: XLSX, buffer: Buffer.from(await P.aXlsx(JSZip, [{ nombre: 'SEMANA 9', filas: hoja(0) }, { nombre: 'SEMANA 8', filas: hoja(2800) }])) });
    await page.waitForSelector('text=Programa guardado');
    // la 9 no cuadra: el clic la abre para revisarla, sin descargar ni guardar nada
    let bajadas = 0; page.on('download', () => bajadas++);
    await page.locator('.pdsems button', { hasText: 'Semana 9' }).click(); await page.waitForSelector('#pdrev');
    await page.waitForSelector('text=No se generó'); assert.match(await texto(page, '#pdrev'), /No cuadra[\s\S]*El programa dice 5 tinas en total y los productos suman 3/);
    assert.equal(bajadas, 0); assert.equal(await page.evaluate(() => ((window.APP.S().config.pedidos || {}).lista || []).length), 0);
    // la 8 cuadra; quedan las dos diferencias con el libro
    await page.click('[data-pd=otra]'); await Promise.all([page.waitForEvent('download'), page.locator('.pdsems button', { hasText: 'Semana 8' }).click()]);
    await page.waitForSelector('#pdrev'); assert.match(await texto(page, '#pdrev'), /2 por confirmar/);
    const cant = d => page.locator('.pdt tr', { hasText: d }).first().locator('.pdq').inputValue(); assert.equal(await cant('Cultivo B'), '8', '3 tinas × 2 + 2 tinas × 1');
    await page.locator('#pdrev li', { hasText: 'Cultivo B' }).locator('button', { hasText: 'Usar lo del libro' }).click();
    await page.waitForFunction(() => /1 por confirmar/.test(document.querySelector('#pdrev').innerText)); assert.equal(await cant('Cultivo B'), '11', '3 × 3 + 2');
    await page.locator('#pdrev li', { hasText: 'Sal de calcio' }).locator('button', { hasText: 'La receta está bien' }).click();
    await page.waitForFunction(() => /Todo cuadra/.test(document.querySelector('#pdrev').innerText)); assert.equal(await cant('Sal de calcio'), '25', 'confirmar no cambia el pedido');
    const R = await page.evaluate(() => window.APP.S().config.pedido.recetas); assert.deepEqual([R[0].cant, R[0].libro, R[1].cant, R[1].ok], [3, 3, 2, true]);
    // al cambiar la receta confirmada, vuelve a contrastarse
    await page.goto(E.url + '/#pedido?ver=config'); await page.locator('details', { hasText: 'Recetas por tina' }).locator('summary').click();
    const c = page.locator('[data-t=recetas][data-f=cant]').nth(1); await c.fill('4'); await c.dispatchEvent('change');
    await page.waitForFunction(() => { const r = window.APP.S().config.pedido.recetas[1]; return r.cant === 4 && r.ok === false });
    const l = page.locator('[data-t=recetas][data-f=libro]').nth(1); await l.fill(''); await l.dispatchEvent('change');
    await page.waitForFunction(() => window.APP.S().config.pedido.recetas[1].libro === null);
    assert.deepEqual(errores, []);
  } finally { await E.cerrar() }
});

test('pedido de insumos: solo recetas, envases con remanente y balance', { skip: !hayNavegador && 'sin Playwright' }, async () => {
  const E = await preparar(), XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', q = CFG.pedido;
  const cfg = { pedido: { ...q, descontarStock: true, soloRecetas: true, recetas: [...q.recetas, { prod: 'QDUR_1', insumo: '400', cant: 2.375 }],
    insumos: [...q.insumos.slice(0, 2), { id: 'c', area: 'QUESERIA', sku: '400', desc: 'Cuajo', um: 'BIDON', tipo: 'receta', umReceta: 'L', contenido: 20 }, { id: 's', area: 'SALADERO', sku: '500', desc: 'Sal', um: 'PALLET', tipo: 'manual', manual: 1 }] } };
  try {
    const { page, errores } = await entrar(E, 'demo.editor', '#pedido?ver=config');
    await page.setInputFiles('#pdcfgimp', { name: 'pedido.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(cfg)) });
    await page.waitForSelector('text=Configuración importada'); assert.ok(await page.isChecked('#pd-solo'));
    await page.goto(E.url + '/#pedido');
    await page.setInputFiles('#pdfile', { name: 'Programa.xlsx', mimeType: XLSX, buffer: Buffer.from(await P.aXlsx(JSZip, [{ nombre: 'SEMANA 7', filas: FILAS }])) });
    await page.waitForSelector('.pdsems button'); await Promise.all([page.waitForEvent('download'), page.locator('.pdsems button').first().click()]); await page.waitForSelector('.pdbar');
    const fila = d => page.locator('.pdt tr', { hasText: d }).first(), t = async d => (await fila(d).innerText()).replace(/\s+/g, ' ');
    assert.match(await t('Cuajo'), /Necesita 19 L · hay 0 L · se pide 20 L · quedará 1 L/); assert.equal(await page.inputValue('#pdm-c'), '1');
    assert.equal(await page.inputValue('#pdm-s'), '0'); assert.match(await texto(page, '#pdrev'), /no tiene receta y no va en el pedido: Sal \(guía: 1 PALLET\)/);
    // toma de inventario: 1 bidón cerrado y 3,5 L en uno abierto
    await page.goto(E.url + '/#pedido?ver=inventario'); await page.fill('#pde-400', '1'); await page.fill('#pdi-400', '3.5'); await page.click('[data-pd=iconteo]'); await page.waitForSelector('text=Conteo guardado');
    assert.match(await t('Cuajo'), /1 BIDON \+ 3,5 L en uno abierto .* 1,175 BIDON/); assert.match(await texto(page, '.pdv'), /1 cerrados \+ 3,5 L en abiertos/);
    await page.selectOption('#pdmsku', '400'); await page.selectOption('#pdmtipo', 'salida'); await page.selectOption('#pdmen', 'suelto'); await page.fill('#pdmcant', '2.5'); await page.click('[data-pd=imov]'); await page.waitForSelector('text=Movimiento registrado');
    assert.match(await t('Cuajo'), /1 BIDON \+ 1 L en uno abierto/);
    if (process.env.FOTOS) await page.screenshot({ path: process.env.FOTOS + '/inv.png', fullPage: true });
    await page.setViewportSize({ width: 390, height: 844 }); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'cabe en el celular');
    if (process.env.FOTOS) await page.screenshot({ path: process.env.FOTOS + '/inv-m.png', fullPage: true });
    await page.goto(E.url + '/#pedido'); await page.waitForSelector('.pdbar');
    assert.match(await t('Cuajo'), /hay 21 L \(1 BIDON \+ 1 L en uno abierto\) · se pide 0 L · quedará 2 L/); assert.equal(await page.inputValue('#pdm-c'), '0');
    if (process.env.FOTOS) await page.screenshot({ path: process.env.FOTOS + '/ped-m.png', fullPage: true });
    await page.setViewportSize({ width: 1280, height: 900 }); if (process.env.FOTOS) await page.screenshot({ path: process.env.FOTOS + '/ped.png', fullPage: true });
    assert.deepEqual(errores, []);
  } finally { await E.cerrar() }
});
