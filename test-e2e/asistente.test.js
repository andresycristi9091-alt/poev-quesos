/* Asistente (#asistente) en el navegador: se llega desde el menú, la ayuda de cada pantalla y Buscar; la respuesta se
   muestra con formato seguro (sin HTML ajeno) y la conversación sigue al volver de un enlace. El servidor se simula con
   page.route: la prueba no depende de una clave de IA ni de internet. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { preparar, entrar, texto, hayNavegador } = require('./_navegador');

const opc = { skip: hayNavegador ? false : 'Playwright no está instalado en este equipo' };
let E;
test.before(async () => { if (hayNavegador) E = await preparar() });
test.after(async () => { if (E) await E.cerrar() });

test('asistente: se pregunta desde cualquier pantalla y responde con enlaces a la app', opc, async () => {
  const { page, errores } = await entrar(E, 'demo.editor', '#procesos');
  const pedidos = [];
  await page.route('**/api/asistente', r => {
    if (r.request().method() === 'GET') return r.fulfill({ json: { ia: true, proveedor: 'gemini' } });
    pedidos.push(r.request().postDataJSON());
    return r.fulfill({ json: { modo: 'ia', proveedor: 'gemini', fuentes: [{ doc: 'Funciones', titulo: 'Diagramas' }],
      respuesta: 'Se hace desde Diagramas.\n1. Abre [Diagramas](#diagramas).\n2. Pulsa **Exportar** y elige *BPMN 2.0*.\n<img src=x onerror="window.__x=1">' } });
  });

  // la ayuda de la pantalla lleva al asistente con la pantalla de origen
  await page.click('#ayuda-pagina');
  const enlace = page.locator('#pista a', { hasText: 'Preguntar al asistente' });
  assert.equal(await enlace.getAttribute('href'), '#asistente?desde=procesos');
  await enlace.click();
  await page.waitForSelector('#as-q');
  assert.equal(await page.locator('#lat a[href="#asistente"][aria-current="page"]').count(), 1, 'el menú marca el asistente');
  assert.match(await texto(page, '#as-aviso'), /IA gratuita \(Google Gemini\)/);

  await page.fill('#as-q', '¿Cómo descargo un diagrama para Bizagi?');
  await page.keyboard.press('Enter');
  await page.waitForSelector('#as-log .as-a ol');
  assert.equal(pedidos[0].pregunta, '¿Cómo descargo un diagrama para Bizagi?');
  assert.equal(pedidos[0].pantalla, 'procesos');
  assert.equal(await page.locator('#as-log a[href="#diagramas"]').count(), 1);
  assert.equal(await page.locator('#as-log b', { hasText: 'Exportar' }).count(), 1);
  assert.equal(await page.locator('#as-log img').count(), 0, 'el HTML de la respuesta se muestra como texto');
  assert.equal(await page.evaluate(() => window.__x), undefined);

  // abrir el enlace y volver conserva la conversación; la segunda pregunta lleva el historial
  await page.click('#as-log a[href="#diagramas"]');
  await page.waitForFunction(() => location.hash === '#diagramas');
  await page.goBack();
  await page.waitForSelector('#as-log .as-a ol');
  await page.click('[data-as="nueva"]');
  await page.waitForSelector('[data-as="sugerir"]');
  await page.click('[data-as="sugerir"] >> nth=0');
  await page.waitForFunction(() => document.querySelectorAll('#as-log .as-a').length === 1 && !document.querySelector('.as-c'));
  assert.deepEqual(pedidos[1].historial, [], 'una conversación nueva no arrastra la anterior');

  // Buscar ofrece preguntar al asistente con el mismo texto
  await page.keyboard.press('Control+k');
  await page.fill('#gsq', 'como paso un diagrama a bizagi');
  await page.click('#gsr a[href^="#asistente?q="]');
  await page.waitForFunction(n => document.querySelectorAll('#as-log .as-a').length === n + 1 && !document.querySelector('.as-c'), 1);
  assert.equal(pedidos.at(-1).pregunta, 'como paso un diagrama a bizagi');

  // la conversación se guarda con la persona y la empresa; «Nueva conversación» descarta una respuesta que aún no llega
  const claves = await page.evaluate(() => Object.keys(sessionStorage).filter(k => k.startsWith('kairoth.asistente')));
  assert.equal(claves.length, 1);
  assert.match(claves[0], /^kairoth\.asistente:[^:]+:demo\.editor$/);
  await page.unroute('**/api/asistente');
  let soltar;
  const espera = new Promise(ok => { soltar = ok; });
  await page.route('**/api/asistente', async r => {
    if (r.request().method() === 'GET') return r.fulfill({ json: { ia: true, proveedor: 'gemini' } });
    await espera;
    return r.fulfill({ json: { modo: 'ia', respuesta: 'Respuesta tardía', fuentes: [] } }).catch(() => {});
  });
  await page.fill('#as-q', '¿Cómo hago algo lento?');
  await page.keyboard.press('Enter');
  await page.waitForSelector('#as-log .as-c');
  await page.click('[data-as="nueva"]');
  soltar();
  await page.waitForTimeout(400);
  assert.equal(await page.locator('#as-log .as-t').count(), 0, 'la respuesta tardía no entra en la conversación nueva');
  assert.equal(await page.locator('#as-env').isDisabled(), false, 'se puede volver a preguntar');

  // sin desplazamiento lateral en el celular
  await page.setViewportSize({ width: 360, height: 740 });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  assert.deepEqual(errores, []);
});
