/* Fase 1.4: los cuatro indicadores de Inicio llevan a su tarea, cada fila lleva al campo o paso exacto con foco
   visible y se vuelve a la misma lista. Criterios de aceptación: 0 de 6 → 6 faltantes; tras una foto, 1 de 6 y quedan 5;
   3 datos por validar en 1 documento; empresa sin pasos: «Aún no hay pasos registrados»; nunca «undefined» ni «NaN». */
const test = require('node:test');
const assert = require('node:assert/strict');
const { preparar, entrar, texto, hayNavegador } = require('./_navegador');

const opc = { skip: hayNavegador ? false : 'Playwright no está instalado en este equipo' };
let E;
test.before(async () => { if (hayNavegador) E = await preparar() });
test.after(async () => { if (E) await E.cerrar() });
// imagen PNG de 1×1 (ficticia) para simular la foto de un paso
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const kpi = (page, n) => page.locator('.kpis a.kpi-a').nth(n);

test('Datos por validar: 3 en 1 documento, agrupados, y cada uno abre su campo', opc, async () => {
  const { page, ctx, errores } = await entrar(E, 'demo.editor');
  assert.match(await kpi(page, 2).innerText(), /Datos por validar\s+3\s+en 1 documento/);
  await kpi(page, 2).click();
  await page.waitForSelector('h1:has-text("Datos por validar")');
  assert.equal(new URL(page.url()).hash, '#pendientes?tipo=datos');
  assert.equal(await page.locator('.pdg').count(), 1);
  assert.match(await texto(page, '.pdg h2'), /POEV-REC-001.*3 datos/);
  const filas = page.locator('.pdg .rq li');
  assert.equal(await filas.count(), 3);
  assert.deepEqual((await page.locator('.pdg .rq-u').allInnerTexts()), ['6. Alcance', 'Paso 4', '14. Parámetros operacionales · fila 1 · Valor objetivo']);
  // el del paso 4 abre el editor con el foco en su punto clave; con Escape se vuelve a la lista, al mismo botón
  await filas.nth(1).getByRole('button', { name: 'Ir al dato' }).click();
  await page.waitForSelector('#ed [data-k="pasos.3.punto"]:focus');
  assert.ok(await page.locator('#ep-3.foco').count(), 'el paso queda marcado');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('#modal').innerHTML);
  assert.equal(new URL(page.url()).hash, '#pendientes?tipo=datos');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'pd-POEV-REC-001-1');
  assert.deepEqual(errores, []);
  await ctx.close();
});

test('Pasos con foto: 0 de 6 → 6 faltantes; tras una foto, 1 de 6 y quedan 5', opc, async () => {
  const { page, ctx, errores } = await entrar(E, 'demo.editor');
  assert.match(await kpi(page, 3).innerText(), /Pasos con foto\s+0 de 6\s+Ver pasos sin foto/);
  await kpi(page, 3).click();
  await page.waitForSelector('h1:has-text("Pasos sin foto")');
  assert.match(await texto(page, '#main'), /Pasos con foto: 0 de 6\. Faltan 6\./);
  assert.equal(await page.locator('.pdg .rq li').count(), 6);
  // el aviso del selector de archivos se pide antes de abrir el editor: si se pide junto con la tecla, Playwright puede
  // activarlo después de que la app ya abrió el selector y la prueba espera para siempre (visto en corridas completas)
  const elegido = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Agregar foto' }).first().click();
  await page.waitForSelector('#ep-0 [data-act=foto]:focus');
  await page.keyboard.press('Enter');
  const fc = await elegido;
  await fc.setFiles({ name: 'paso1.png', mimeType: 'image/png', buffer: PNG });
  await page.locator('[data-act=ph-ok]').click();
  await page.waitForSelector('#ep-0 .th img');
  await page.locator('#modal [data-act=guardar]').first().click();
  await page.waitForSelector('h1:has-text("Pasos sin foto")');
  await page.waitForFunction(() => /Pasos con foto: 1 de 6\. Faltan 5\./.test(document.querySelector('#main').innerText));
  assert.equal(await page.locator('.pdg .rq li').count(), 5);
  await page.goto(E.url + '/#inicio');
  await page.waitForSelector('h1:has-text("Inicio")');
  assert.match(await kpi(page, 3).innerText(), /1 de 6/);
  assert.deepEqual(errores, []);
  await ctx.close();
});

test('Aprobados y En revisión abren la lista filtrada; al volver se conserva el filtro', opc, async () => {
  const { page, ctx } = await entrar(E, 'demo.admin');
  await kpi(page, 1).click();
  await page.waitForSelector('#list');
  assert.equal(await page.locator('#fst').inputValue(), 'En revisión');
  await page.locator('#fst').selectOption('Borrador');
  await page.waitForFunction(() => /estado=Borrador/.test(location.hash));
  await page.locator('#list a.drow').first().click();
  await page.waitForSelector('.req');
  await page.goBack();
  await page.waitForSelector('#list a.drow');
  assert.equal(await page.locator('#fst').inputValue(), 'Borrador');
  await page.goto(E.url + '/#inicio');
  await kpi(page, 0).click();
  await page.waitForSelector('#list');
  assert.equal(await page.locator('#fst').inputValue(), 'Aprobado');
  assert.match(await texto(page, '#list'), /No hay documentos con estos filtros/);
  // «Documentos» sin filtros en la dirección (menú o volver atrás) muestra la lista completa y no reescribe el historial
  await page.evaluate(() => { location.hash = '#manuales' });
  await page.waitForFunction(() => location.hash === '#manuales' && document.querySelector('#fst') && document.querySelector('#fst').value === '');
  await page.waitForTimeout(200);
  assert.equal(new URL(page.url()).hash, '#manuales');
  assert.doesNotMatch(await texto(page, '#list'), /No hay documentos con estos filtros/);
  await page.goBack();
  await page.waitForFunction(() => location.hash === '#manuales?estado=Aprobado' && document.querySelector('#fst').value === 'Aprobado');
  await page.goForward();
  await page.waitForFunction(() => location.hash === '#manuales' && document.querySelector('#fst').value === '');
  await ctx.close();
});

test('lector: «Ver dónde» lleva a la sección o fila exacta del documento completo', opc, async () => {
  const { page, ctx, errores } = await entrar(E, 'demo.lector', '#pendientes?tipo=datos');
  await page.waitForSelector('h1:has-text("Datos por validar")');
  const boton = j => page.locator('.pdg .rq li').nth(j).getByRole('button', { name: 'Ver dónde' });
  await boton(0).click();
  await page.waitForFunction(() => document.activeElement && document.activeElement.textContent.trim() === '6. Alcance');
  assert.equal(new URL(page.url()).hash, '#poev-poev-rec-001');
  assert.ok(await page.evaluate(() => document.activeElement.classList.contains('foco')), 'la sección queda marcada');
  await page.goBack();
  await page.waitForSelector('h1:has-text("Datos por validar")');
  await boton(2).click();
  await page.waitForFunction(() => document.activeElement && document.activeElement.tagName === 'TR');
  const fila = await page.evaluate(() => {
    const tr = document.activeElement, t = tr.closest('table');
    let h = t; while (h && !/^H[2-4]$/.test(h.tagName)) h = h.previousElementSibling;
    return { titulo: h && h.textContent.trim(), i: [...t.querySelectorAll('tbody tr')].indexOf(tr), foco: tr.classList.contains('foco') };
  });
  assert.deepEqual(fila, { titulo: '14. Parámetros operacionales', i: 0, foco: true });
  assert.deepEqual(errores, []);
  await ctx.close();
});

test('empresa sin pasos: «Aún no hay pasos registrados» y ningún número indefinido', opc, async () => {
  const { page, ctx } = await entrar(E, 'vacia.admin');
  const t = await texto(page, '#main');
  assert.equal(await page.locator('.kpis').count(), 0, 'fase 2.1: sin documentos no se muestran indicadores en cero');
  assert.doesNotMatch(t, /undefined|NaN/);
  await page.goto(E.url + '/#pendientes?tipo=fotos');
  await page.waitForSelector('h1:has-text("Pasos sin foto")');
  assert.match(await texto(page, '#main'), /Aún no hay pasos registrados/);
  await ctx.close();
});
