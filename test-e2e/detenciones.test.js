/* Detenciones en el navegador: importar la configuración, anotar el día escribiendo solo horas, cerrar los CIP, agregar una
   falla y copiar para el Excel. Datos ficticios. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { preparar, entrar, texto, hayNavegador } = require('./_navegador');

const CFG = { detenciones: { planta: 'Planta Uno', area: 'Elaboración', documento: 'REG-01', tinas: [{ id: 'Tina_1', cip: 60 }, { id: 'Tina_2', cip: 60, lineas: true }],
  productos: [{ cod: 'QDUR_1', nombre: 'Queso duro', kg: 1000 }, { cod: 'QBLA_2', nombre: 'Queso blando', kg: 1400 }], queseros: ['AA', 'BB'], equipos: [{ cod: 606, nombre: 'Prensa', detalles: ['Sensor', 'Motor'] }] } };
const importar = async page => { await page.setInputFiles('#dtcimp', { name: 'c.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(CFG)) }); await page.waitForSelector('text=Configuración importada') };
const planilla = (page, i) => page.locator('.dtp > div').nth(i).locator('tbody tr').evaluateAll(L => L.map(r => [...r.cells].map(c => c.querySelector('select') ? c.querySelector('select').value : c.innerText.trim()).join(' ')));

test('detenciones: un día completo escribiendo solo las horas', { skip: !hayNavegador && 'sin Playwright' }, async () => {
  const E = await preparar();
  try {
    const { page, ctx, errores } = await entrar(E, 'demo.editor', '#detenciones');
    await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: E.url });
    assert.match(await texto(page, '#main'), /Aún no hay configuración/);
    await importar(page); await page.goto(E.url + '/#detenciones'); await page.waitForSelector('#dtadd');
    const fecha = await page.inputValue('#dtfecha');
    await page.click('#dtadd'); // la primera fila; desde aquí, puro teclado
    await page.locator('.dtt tbody tr').first().locator('[data-f=prod]').selectOption('QDUR_1');
    await page.locator('.dtt tbody tr').first().locator('[data-f=mq]').fill('AA'); await page.locator('.dtt tbody tr').first().locator('[data-f=ini]').click();
    await page.keyboard.type('0403' + '0735' + '0440' + '0835' + '0800' + '1132' + '0858' + '1240' + '2020' + '2340' + '2057' + '0043', { delay: 5 });
    assert.equal(await page.locator('.dtt tbody tr').count(), 7, 'cada fila terminada abre la siguiente');
    const filas = await page.evaluate(() => [...document.querySelectorAll('.dtt tbody tr')].map(r => [...r.querySelectorAll('input,select')].map(x => x.value).join(' ')));
    assert.equal(filas[1], '2 Tina_2 04:40 08:35 QDUR_1 1000 AA '); assert.equal(filas[5], '6 Tina_2 20:57 00:43 QDUR_1 1000 AA ');
    assert.match(await texto(page, '#dtrev'), /Tina 1 00:00–04:03: No se sabe cuándo terminó la producción anterior/);
    // cierre del día anterior y CIP del final
    await page.locator('#dtv-fin-Tina_1').click(); await page.keyboard.type('2245', { delay: 5 }); assert.equal(await page.evaluate(() => document.activeElement.id), 'dtv-lfin-Tina_1');
    await page.keyboard.type('2348', { delay: 5 }); await page.keyboard.type('0002' + '0100' + '0220', { delay: 5 });
    await page.locator('#dtcie .dtc', { hasText: 'N.º 6' }).locator('[data-f=lfin]').fill('0150');
    await page.locator('.dtt tbody tr').nth(6).locator('[data-dt=pdel]').click(); // la fila de más, vacía
    await page.waitForFunction(() => document.querySelectorAll('.dtt tbody tr').length === 6);
    assert.deepEqual((await planilla(page, 0)).slice(0, 5), ['00:00 04:03 507 Espera de producto programada', '07:35 07:41 501 Aclarado', '07:41 08:00 601 Espera de producto', '11:32 12:32 501 CIP Final Diario', '12:32 19:20 302 Sin programa']);
    assert.deepEqual((await planilla(page, 1)).slice(0, 4), ['00:02 02:20 501 CIP Final Diario', '02:20 04:40 507 Espera de producto programada', '08:35 08:41 501 Aclarado', '08:41 08:58 601 Espera de producto']);
    // cambiar un código a mano y agregar una falla
    await page.locator('.dtp select').nth(2).selectOption('507');
    await page.click('[data-dt=fadd]'); const f = page.locator('.dtf');
    await f.locator('[data-t=Tina_1]').check(); await f.locator('[data-f=ini]').fill('0745'); await f.locator('[data-f=fin]').fill('0755');
    await f.locator('[data-f=equipo]').fill('Prensa'); await f.locator('[data-f=equipo]').press('Tab'); await f.locator('[data-f=detalle]').fill('Sensor'); await f.locator('[data-f=detalle]').press('Tab');
    await page.waitForFunction(() => /606/.test(document.querySelector('.dtp').innerText));
    assert.deepEqual((await planilla(page, 0)).slice(2, 5), ['07:41 07:45 601 Espera de producto', '07:45 07:55 606 Falla de máquina Sensor'.replace('Falla de máquina', 'Prensa'), '07:55 08:00 601 Espera de producto']);
    await page.waitForFunction(() => document.getElementById('dtest').textContent === 'Guardado');
    // se guardó: al recargar está igual, y se copia para el Excel
    await page.reload(); await page.waitForSelector('.dtp'); await page.fill('#dtfecha', fecha); await page.waitForFunction(() => document.querySelectorAll('.dtt tbody tr').length === 6);
    page.on('dialog', d => d.accept()); await page.click('[data-q=macro]'); await page.waitForSelector('text=Copiado');
    const t = (await page.evaluate(() => navigator.clipboard.readText())).split(/\r?\n/);
    assert.equal(t[0].trim(), `KAIROTH\t1\t${fecha.replace(/-/g, '')}\tPlanta Uno\tElaboración`); assert.equal(t.filter(x => x.startsWith('P\t')).length, 6); assert.ok(t.some(x => x.startsWith('D\tTina_1\t465\t475\t606\tPrensa\tSensor')));
    const [hoja] = await Promise.all([ctx.waitForEvent('page'), page.click('[data-dt=imp]')]); assert.match(await hoja.locator('body').innerText(), /Registro de detenciones diarias[\s\S]*REG-01[\s\S]*TINA 1/);
    assert.ok(await page.locator('#lat a[href="#detenciones"]').count(), 'configurado, queda en el menú');
    assert.deepEqual(errores, []);
  } finally { await E.cerrar() }
});

test('detenciones: en el teléfono no se sale de la pantalla, y quien solo consulta no edita', { skip: !hayNavegador && 'sin Playwright' }, async () => {
  const E = await preparar();
  try {
    const { page } = await entrar(E, 'demo.editor', '#detenciones', { viewport: { width: 375, height: 780 } });
    await importar(page); await page.goto(E.url + '/#detenciones'); await page.click('#dtadd');
    await page.locator('[data-f=prod]').selectOption('QDUR_1'); await page.locator('[data-f=ini]').click(); await page.keyboard.type('04030735', { delay: 5 });
    await page.waitForSelector('.dtp table'); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'sin desplazamiento lateral');
    await page.waitForFunction(() => document.getElementById('dtest').textContent === 'Guardado');
    const fecha = await page.inputValue('#dtfecha'), l = await entrar(E, 'demo.lector', '#detenciones');
    await l.page.fill('#dtfecha', fecha); await l.page.waitForSelector('.dtp table');
    assert.equal(await l.page.locator('.dtt :is(input,select):enabled').count(), 0); assert.equal(await l.page.locator('#dtadd').count(), 0);
  } finally { await E.cerrar() }
});

test('detenciones: de la foto al día, confirmar lo dudoso y dejarlo listo para el Excel', { skip: !hayNavegador && 'sin Playwright' }, async () => {
  const E = await preparar();
  try {
    const { page, errores } = await entrar(E, 'demo.editor', '#detenciones', { viewport: { width: 390, height: 844 } });
    await importar(page); await page.goto(E.url + '/#detenciones'); await page.waitForSelector('#dtadd');
    const fecha = await page.inputValue('#dtfecha'), f = (n, tina, a, b, x) => ({ n, tina, sku: '', inicio: a, termino: b, quesero: '', dudas: [], ...x }), pedidos = [];
    // la IA se simula: la primera respuesta dice que la hoja está de lado; después, dos lecturas que difieren en una hora
    await page.route('**/api/asistente', async r => { const b = r.request().postDataJSON(); pedidos.push(b); await r.fulfill({ json: { hoja: 'produccion', giro: pedidos.length === 1 ? 90 : 0, fecha, aseos: [], fallas: [], producciones: [f('1', '1', 243, 455, { sku: 'QDUR_1', quesero: 'Ana Arce' }), f('2', '2', 280, 515), f('3', '1', 480, b.segunda ? 682 : 692)] } }) });
    await page.setInputFiles('#dtfotos', 'public/icons/icon-512.png'); await page.waitForSelector('text=Confirma 1 dato en amarillo');
    assert.equal(pedidos.length, 3, 'derecha: una lectura para girarla y dos para contrastar'); assert.deepEqual(pedidos.map(p => p.segunda), [false, false, true]); assert.deepEqual(pedidos[0].pistas.queseros, ['AA', 'BB']);
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('.dtt tbody tr')].map(r => [...r.querySelectorAll('input,select')].map(x => x.value).join(' '))), ['1 Tina_1 04:03 07:35 QDUR_1 1000 AA ', '2 Tina_2 04:40 08:35 QDUR_1 1000 AA ', '3 Tina_1 08:00 11:32 QDUR_1 1000 AA ']);
    assert.match(await texto(page, '#dtrev'), /Falta confirmar N\.º 3 \(Tina 1\): confirma el fin de moldeado, 11:32 o 11:22/);
    await page.click('[data-dt=listo]'); await page.waitForSelector('text=Antes hay que revisar 1 dato');
    await page.click('[data-dt=duno]'); await page.waitForFunction(() => !document.querySelector('.dtdu')); assert.equal(await page.locator('.dtt tbody tr').nth(2).locator('[data-f=fin]').inputValue(), '11:22');
    await page.click('[data-dt=listo]'); await page.waitForSelector('text=✓ Listo para el Excel'); await page.waitForFunction(() => document.getElementById('dtest').textContent === 'Guardado');
    // un cambio quita la marca, y la lectura se puede deshacer
    await page.locator('.dtt tbody tr').first().locator('[data-f=kg]').fill('900'); await page.locator('.dtt tbody tr').first().locator('[data-f=kg]').press('Tab'); await page.waitForSelector('text=Dejar listo para el Excel');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no se sale de la pantalla');
    await page.click('[data-dt=deshacer]'); await page.waitForFunction(() => !document.querySelector('.dtt')); assert.deepEqual(errores, []);
  } finally { await E.cerrar() }
});
