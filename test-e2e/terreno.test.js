/* Fase 4: trabajo en terreno y bandeja única. Criterios de aceptación con datos ficticios:
   - se anota desde el documento, desde una etapa y desde Inicio; la nota queda en «Por clasificar» con la persona, la hora y
     el lugar desde donde se anotó;
   - sin red, la nota queda en este equipo, se dice así, y se envía sola cuando vuelve la conexión;
   - una nota se convierte en pregunta (pendiente del documento), en evidencia (fuente por revisar vinculada) o en paso
     (se abre el editor con el paso agregado y queda al guardar); nada se aprueba ni se publica;
   - dos personas que anotan a la vez no se pisan;
   - la bandeja junta reglas y tareas manuales en Míos, Sin asignar, Vencidos, Por revisar y Resueltos. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { preparar, entrar, texto, hayNavegador } = require('./_navegador');

const opc = { skip: hayNavegador ? false : 'Playwright no está instalado en este equipo' };
let E;
test.before(async () => { if (hayNavegador) E = await preparar() });
test.after(async () => { if (E) await E.cerrar() });

const servidor = (page, cols) => page.evaluate(async c => (await (await fetch('/api/db?cols=' + c, { credentials: 'same-origin' })).json()).d, cols);
const notasSrv = async page => Object.values(((await servidor(page, 'config')).config || {}).notas || {});
async function anotar(page, txt) {
  await page.waitForSelector('#modal2 #trt');
  await page.fill('#modal2 #trt', txt);
  await page.click('#modal2 [data-tn=guardar]');
  await page.waitForSelector('#modal2 #trt', { state: 'detached' });
}

test('anotar desde el documento y clasificar como pregunta, evidencia y paso', opc, async () => {
  const { page, ctx, errores } = await entrar(E, 'demo.editor', '#manuales');
  const code = await page.evaluate(() => window.APP.activos().find(p => (p.estado || 'Borrador') === 'Borrador' && window.APP.editable(p)).codigo);
  await page.goto(E.url + '/#poev-' + code.toLowerCase()); await page.waitForTimeout(300);
  for (const t of ['¿Cuál es la temperatura máxima de la leche al recibir?', 'Foto de la placa del estanque', 'Tomar la muestra con el cucharón esterilizado']) {
    /* después de guardar la nota anterior la pantalla se vuelve a dibujar: si el clic cae en el botón que se acaba de
       reemplazar no llega a la app, así que se repite hasta que se abra el cuadro */
    for (let i = 0; i < 5 && !(await page.locator('#modal2 #trt').count()); i++) {
      await page.locator(`[data-tn=anotar][data-doc="${code}"]`).evaluate(b => b.click());
      await page.waitForSelector('#modal2 #trt', { timeout: 2000 }).catch(() => {});
    }
    await anotar(page, t);
  }
  await page.goto(E.url + '/#notas'); await page.waitForSelector('.trl');
  assert.equal(await page.locator('.trn').count(), 3);
  assert.match(await texto(page, '.trn'), new RegExp('demo\\.editor · desde Documento ' + code));
  const clasificar = async (t, k) => {
    await page.locator('.trn', { hasText: t }).locator('[data-tn=conv]').click();
    await page.waitForSelector('#modal2 #trd');
    assert.equal(await page.locator('#modal2 #trd').inputValue(), code, 'el documento desde el que se anotó viene elegido');
    await page.check(`#modal2 input[name=trk][value=${k}]`);
    await page.click('#modal2 [data-tn=conv-ok]');
  };
  await clasificar('temperatura máxima', 'pregunta');
  await page.waitForFunction(c => /\[PREGUNTA\] ¿Cuál es la temperatura máxima/.test(window.APP.S().poev[c].pendientes || ''), code);
  await clasificar('placa del estanque', 'evidencia');
  await page.waitForFunction(c => Object.values(window.APP.S().fuentes).some(f => f.poev === c && f.estado === 'por revisar' && /placa del estanque/.test(f.desc)), code);
  await clasificar('Tomar la muestra', 'paso');
  await page.waitForSelector('#ed');
  await page.waitForFunction(() => { const L = [...document.querySelectorAll('#ed [data-k^="pasos."][data-k$=".accion"]')]; return L.length && L.at(-1).value === 'Tomar la muestra con el cucharón esterilizado' });
  assert.equal(await page.evaluate(()=>TERRENO.porClasificar().filter(n=>n.texto.includes('Tomar la muestra')).length),1,'abrir el editor no resuelve la nota');
  await page.locator('#modal [data-act=guardar]').first().click();
  await page.waitForFunction(c => (window.APP.S().poev[c].pasos || []).some(p => p.accion === 'Tomar la muestra con el cucharón esterilizado' && p.origen === 'observado'), code);
  const d = (await servidor(page, 'poev')).poev[code];
  assert.equal(d.estado || 'Borrador', 'Borrador', 'clasificar no cambia el estado del documento');
  // las tres quedan resueltas y la bandeja lo muestra con su origen
  await page.goto(E.url + '/#notas'); await page.waitForTimeout(300);
  assert.equal(await page.locator('.trn').count(), 0);
  await page.goto(E.url + '/#bandeja?ver=resueltos'); await page.waitForSelector('.bdl');
  assert.match(await texto(page, '.bdl'), /Nota convertida en pregunta de/);
  assert.match(await texto(page, '.bdl'), /Nota convertida en evidencia de/);
  assert.match(await texto(page, '.bdl'), /Nota convertida en paso de/);
  assert.deepEqual(errores, []);
  await ctx.close();
});

test('sin red la nota queda en este equipo y se envía sola al volver la conexión; dos personas no se pisan', opc, async () => {
  const uno = await entrar(E, 'demo.editor', '#inicio');
  const dos = await entrar(E, 'demo.admin', '#inicio');
  await uno.page.click('.acc [data-tn=anotar]');
  await uno.ctx.setOffline(true);
  await uno.page.click('#modal2 [data-act=cerrar]').catch(() => {});
  await uno.page.evaluate(() => document.querySelector('.acc [data-tn=anotar]').click());
  await uno.page.waitForSelector('#modal2 #trt');
  assert.match(await texto(uno.page, '#modal2'), /Sin conexión: la nota se guarda en este equipo/);
  await anotar(uno.page, 'Válvula V3 gotea al cerrar');
  await uno.page.waitForFunction(() => [...document.querySelectorAll('.toast')].some(t => /quedó guardada en este equipo/.test(t.textContent)));
  await uno.page.evaluate(() => { location.hash = 'notas' }); await uno.page.waitForSelector('.trn');
  assert.match(await texto(uno.page, '.trn'), /En este equipo, sin enviar/);
  // mientras tanto, otra persona anota con conexión
  await dos.page.click('.acc [data-tn=anotar]');
  await anotar(dos.page, 'Falta el letrero de EPP en la sala de salmuera');
  await uno.ctx.setOffline(false);
  await uno.page.waitForFunction(() => [...document.querySelectorAll('.toast')].some(t => /se envió al servidor/.test(t.textContent)), null, { timeout: 15000 });
  const N = await notasSrv(dos.page);
  assert.ok(N.some(n => n.texto === 'Válvula V3 gotea al cerrar' && n.usr === 'demo.editor'), 'llegó la nota que estaba en el equipo');
  assert.ok(N.some(n => n.texto === 'Falta el letrero de EPP en la sala de salmuera' && n.usr === 'demo.admin'), 'la nota de la otra persona sigue ahí');
  assert.equal(await uno.page.evaluate(() => window.TERRENO.cola().length), 0);
  assert.deepEqual(uno.errores.filter(e => !/Failed to fetch|NetworkError|ERR_INTERNET/.test(e)), []);
  assert.deepEqual(dos.errores, []);
  await uno.ctx.close(); await dos.ctx.close();
});

test('la bandeja junta reglas y tareas: sin asignar → tomar → míos → resuelta; vencidos; el lector no la usa', opc, async () => {
  const { page, ctx, errores } = await entrar(E, 'demo.editor', '#bandeja');
  await page.waitForSelector('.bdt');
  assert.deepEqual(await page.locator('.bdt a').evaluateAll(a => a.map(x => x.firstChild.textContent.trim())), ['Míos', 'Sin asignar', 'Vencidos', 'Por revisar', 'Resueltos']);
  const crear = async (t, asig, plazo) => {
    await page.click('[data-tn=tarea]'); await page.waitForSelector('#modal2 #tkt');
    await page.fill('#modal2 #tkt', t); await page.fill('#modal2 #tka', asig); if (plazo) await page.fill('#modal2 #tkp', plazo);
    await page.click('#modal2 [data-tn=tarea-ok]'); await page.waitForSelector('#modal2 #tkt', { state: 'detached' });
  };
  await crear('Confirmar con calidad el rango de pH de la salmuera', '');
  await crear('Medir el tiempo de prensado del turno noche', 'demo.editor', '2020-01-15');
  await page.goto(E.url + '/#bandeja?ver=sin'); await page.waitForTimeout(250);
  const fila = page.locator('.bdi', { hasText: 'rango de pH de la salmuera' });
  assert.match(await fila.innerText(), /Tarea creada por demo\.editor/);
  await fila.locator('[data-tn=tk-tomar]').click();
  await page.waitForFunction(() => Object.values(window.APP.S().config.tareas || {}).some(t => /rango de pH/.test(t.titulo) && t.asignado === 'demo.editor'));
  await page.goto(E.url + '/#bandeja?ver=mios'); await page.waitForTimeout(250);
  assert.match(await texto(page, '.bdl'), /rango de pH de la salmuera/);
  await page.fill('#bdq','salmuera PH');
  assert.equal(await page.locator('.bdi:visible').count(),1);
  await page.fill('#bdq','sin coincidencias xyz');
  assert.equal(await page.locator('.bdi:visible').count(),0);
  assert.equal(await page.isVisible('#bd-vacio'),true);
  await page.click('#bd-clear');
  assert.ok(await page.locator('.bdi:visible').count()>=2);
  await page.fill('#bdq','prensado');
  await page.goto(E.url + '/#bandeja?ver=vencidos'); await page.waitForTimeout(250);
  assert.match(await texto(page, '.bdl'), /tiempo de prensado/);
  await page.locator('.bdi', { hasText: 'tiempo de prensado' }).locator('[data-tn=tk-ok]').click();
  await page.waitForFunction(() => Object.values(window.APP.S().config.tareas || {}).some(t => /prensado/.test(t.titulo) && t.estado === 'resuelta'));
  await page.goto(E.url + '/#bandeja?ver=resueltos'); await page.waitForTimeout(250);
  assert.match(await texto(page, '.bdl'), /tiempo de prensado/);
  // una regla: documentos sin responsable aparecen solos, con su origen
  await page.goto(E.url + '/#bandeja?ver=sin'); await page.waitForTimeout(250);
  const reglas = await page.locator('.bdi', { hasText: 'Regla:' }).count();
  const sinResp = await page.evaluate(() => window.APP.activos().filter(p => p.estado !== 'Aprobado' && !window.Revisiones.responsable(p, null).usr).length);
  assert.ok(reglas >= Math.min(1, sinResp), 'las reglas aparecen junto a las tareas');
  assert.deepEqual(errores, []);
  await ctx.close();
  const lec = await entrar(E, 'demo.lector', '#bandeja');
  assert.match(await texto(lec.page, '#main'), /solo lectura/);
  assert.equal(await lec.page.locator('[data-tn=anotar]').count(), 0);
  await lec.ctx.close();
});
