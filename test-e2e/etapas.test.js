/* Fase 1.5 y 1.6: etapas y documentos conciliados, y mapa sin desplazamiento horizontal.
   - EST y MOL aparecen en documentos pero no en Procesos: «Etapa por verificar» solo para quien puede gestionarlas.
   - Reasignar muestra el efecto antes de confirmar, conserva el código y deja registro; nada se cambia solo.
   - Estado documental y avance de captura se muestran separados: 9 borradores incluyen 7 sin iniciar.
   - Con 11 y con 25 etapas no hay desplazamiento horizontal en 360, 390, 768, 1366 ni 1920 px. */
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const fs = require('fs');
const { preparar, entrar, texto, hayNavegador } = require('./_navegador');

const opc = { skip: hayNavegador ? false : 'Playwright no está instalado en este equipo' };
let E;
test.before(async () => { if (hayNavegador) E = await preparar() });
test.after(async () => { if (E) await E.cerrar() });
const CAPTURAS = process.env.CAPTURAS; // carpeta opcional para guardar capturas comparables

test('estado documental separado del avance de captura', opc, async () => {
  const { page, ctx } = await entrar(E, 'demo.admin');
  const t = await texto(page, '.metro .mbar');
  assert.match(t, /Estado documental/);
  assert.match(t, /Borradores 9/);
  assert.match(t, /Los 9 borradores incluyen 7 sin iniciar/);
  assert.match(t, /Avance de captura/);
  assert.match(t, /Sin iniciar 7/);
  assert.match(t, /un documento completo puede seguir en borrador/);
  await ctx.close();
});

test('el lector no ve «Etapa por verificar» ni puede reasignar', opc, async () => {
  const { page, ctx } = await entrar(E, 'demo.lector');
  const t = await texto(page, '#main');
  assert.doesNotMatch(t, /Etapa por verificar|Revisar y reasignar/);
  assert.match(t, /Otros documentos/);
  await page.goto(E.url + '/#manuales');
  await page.waitForSelector('#list .dgh');
  assert.doesNotMatch(await texto(page, '#list'), /Etapa por verificar/);
  await ctx.close();
});

test('otra empresa no ve estas etapas ni documentos', opc, async () => {
  const { page, ctx } = await entrar(E, 'vacia.admin');
  const t = await texto(page, '#main');
  assert.doesNotMatch(t, /POEV-EST-001|POEV-MOL-001|Recepción/);
  assert.equal(await page.evaluate(() => Object.keys(APP.S().poev).length), 0);
  await ctx.close();
});

const ANCHOS = [360, 390, 683, 768, 1366, 1920]; // 683 px equivale a 1366 px con zoom del 200 %
async function revisarAnchos(page, n, nombre) {
  for (const w of ANCHOS) {
    await page.setViewportSize({ width: w, height: 900 });
    await page.waitForTimeout(150);
    const r = await page.evaluate(() => {
      const de = document.documentElement, filas = [...document.querySelectorAll('.ets .etr')];
      return {
        pagina: de.scrollWidth - de.clientWidth,
        filas: filas.length,
        fuera: filas.filter(f => { const b = f.getBoundingClientRect(); return b.left < -1 || b.right > de.clientWidth + 1 }).length,
        cortados: [...document.querySelectorAll('.ets .etnm')].filter(x => x.scrollWidth > x.clientWidth + 1).length,
        primero: document.querySelector('.nxt').getBoundingClientRect().top < document.querySelector('.ets').getBoundingClientRect().top
      };
    });
    assert.equal(r.pagina, 0, `${n} etapas a ${w} px: desplazamiento horizontal de ${r.pagina} px`);
    assert.equal(r.fuera, 0, `${n} etapas a ${w} px: filas fuera de la pantalla`);
    assert.equal(r.cortados, 0, `${n} etapas a ${w} px: nombres cortados`);
    assert.ok(r.primero, 'la próxima acción está arriba del mapa');
    if (CAPTURAS && (w === 390 || w === 1366)) await page.screenshot({ path: path.join(CAPTURAS, `inicio-${nombre}-${w}.png`), fullPage: true });
  }
}

test('mapa sin desplazamiento horizontal con las 11 etapas de ejemplo (y 2 por verificar)', opc, async () => {
  if (CAPTURAS) fs.mkdirSync(CAPTURAS, { recursive: true });
  const { page, ctx } = await entrar(E, 'demo.admin');
  assert.equal(await page.evaluate(() => APP.etapas().length), 11);
  await revisarAnchos(page, 11, '11etapas');
  await ctx.close();
});

test('reasignar no pisa lo que otra persona guardó mientras se revisaba', opc, async () => {
  const { page, ctx, errores } = await entrar(E, 'demo.admin');
  // la pestaña deja de sincronizar sola (como en segundo plano) para fijar el momento exacto del choque
  await page.evaluate(() => Object.defineProperty(document, 'hidden', { get: () => true, configurable: true }));
  await page.locator('.etr.etv [data-act="etverif"][data-et="EST"]').first().click();
  await page.selectOption('#etdest', 'PAS');
  // mientras tanto, otra persona guarda el mismo documento y deja su registro en el historial
  const otro = await entrar(E, 'demo.editor');
  await otro.page.evaluate(async () => {
    const db = await claude.use('db'), d = APP.S().poev['POEV-EST-001'];
    await db.doc('poev/POEV-EST-001').update({ pendientes: 'Confirmar con calidad', cambios: [...(d.cambios || []), { fecha: '2026-12-17', desc: 'Cambio de otra persona', usr: 'demo.editor' }] });
  });
  await otro.ctx.close();
  await page.locator('[data-act="etverif-ok"]').click();
  await page.waitForSelector('.toast:has-text("otra persona lo guardó mientras revisabas")');
  await page.waitForSelector('.toast:has-text("0 de 1 documento reasignado")');
  // al volver a sincronizar se ve el cambio ajeno intacto y la etapa sin reasignar
  await page.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')) });
  await page.waitForFunction(() => (APP.S().poev['POEV-EST-001'].cambios || []).some(c => c.desc === 'Cambio de otra persona'));
  const d = await page.evaluate(() => APP.S().poev['POEV-EST-001']);
  assert.equal(d.etapa, 'EST');
  assert.equal(d.pendientes, 'Confirmar con calidad');
  assert.ok(!d.cambios.some(c => /Etapa reasignada/.test(c.desc)), 'no se registró una reasignación que no ocurrió');
  assert.deepEqual(errores, []);
  await ctx.close();
});

test('EST: vista previa, confirmación, código conservado y registro en el historial', opc, async () => {
  const { page, ctx, errores } = await entrar(E, 'demo.admin');
  const fila = page.locator('.etr.etv', { hasText: 'EST' });
  assert.match(await fila.innerText(), /Etapa por verificar/);
  await page.goto(E.url + '/#manuales');
  await page.waitForSelector('#list .dgh');
  const enc = await page.locator('#list .dgh').allInnerTexts();
  assert.ok(enc.some(x => /^EST ·\s*Etapa por verificar/.test(x)), 'el encabezado ya no dice «EST · EST»: ' + enc.join(' | '));
  await page.locator('[data-act="etverif"][data-et="EST"]').first().click();
  const ok = page.locator('[data-act="etverif-ok"]');
  assert.equal(await ok.isDisabled(), true, 'no se puede confirmar sin elegir');
  assert.match(await texto(page, '#modal'), /Nada se ha cambiado/);
  await page.selectOption('#etdest', 'PAS');
  const prev = await texto(page, '#etprev');
  assert.match(prev, /POEV-EST-001 \(Borrador\) → PAS\. El código POEV-EST-001 se conserva/);
  assert.equal(await page.evaluate(() => APP.S().poev['POEV-EST-001'].etapa), 'EST', 'la vista previa no cambia nada');
  if (CAPTURAS) await page.screenshot({ path: path.join(CAPTURAS, 'reasignar-vista-previa.png') });
  await ok.click();
  await page.waitForFunction(() => APP.S().poev['POEV-EST-001'].etapa === 'PAS');
  const d = await page.evaluate(() => APP.S().poev['POEV-EST-001']);
  assert.equal(d.estado, 'Borrador');
  assert.match(d.cambios.at(-1).desc, /Etapa reasignada de EST a PAS \(el código se conserva\)/);
  assert.ok(await page.evaluate(() => !!APP.S().poev['POEV-EST-001']), 'el código no cambió');
  await page.goto(E.url + '/#inicio');
  await page.waitForSelector('h1:has-text("Inicio")');
  assert.equal(await page.locator('.etr.etv', { hasText: 'POEV-EST-001' }).count(), 0);
  assert.deepEqual(errores, []);
  await ctx.close();
});

test('MOL: crear la etapa en Procesos sin tocar los documentos', opc, async () => {
  const { page, ctx } = await entrar(E, 'demo.admin');
  await page.locator('.etr.etv [data-act="etverif"][data-et="MOL"]').click();
  await page.check('input[name=etop][value=crear]');
  await page.fill('#etnom', 'Moldeo');
  assert.match(await texto(page, '#etprev'), /se agrega la etapa MOL · Moldeo.*Ningún documento cambia/);
  await page.locator('[data-act="etverif-ok"]').click();
  await page.waitForFunction(() => !!APP.S().etapas.MOL);
  assert.equal(await page.evaluate(() => APP.S().poev['POEV-MOL-001'].etapa), 'MOL');
  await page.waitForFunction(() => [...document.querySelectorAll('.ets .etr:not(.etv) .etnm')].some(x => x.textContent === 'Moldeo'));
  assert.equal(await page.locator('.etr.etv').count(), 0);
  await ctx.close();
});

test('mapa sin desplazamiento horizontal con 25 etapas de nombres largos', opc, async () => {
  const { page, ctx } = await entrar(E, 'demo.admin');
  await page.evaluate(async () => {
    const nombres = ['Recepción de cultivos lácticos y fermentos liofilizados', 'Control de calidad de la leche cruda en laboratorio', 'Termización', 'Descremado parcial', 'Homogeneización', 'Adición de cloruro de calcio', 'Coagulación enzimática con cuajo microbiano', 'Lavado de la cuajada', 'Pre-prensado bajo suero', 'Volteo de moldes', 'Secado en cámara de oreo', 'Parafinado o recubrimiento', 'Etiquetado y trazabilidad de lotes', 'Gestión de residuos y suero'];
    const faltan = 25 - APP.etapas().length;
    let o = 100;
    for (let i = 0; i < faltan; i++) await APP.write('etapas/X' + String(i + 1).padStart(2, '0'), { nombre: nombres[i % nombres.length], orden: o++, tipo: i % 5 === 4 ? 'apoyo' : 'principal', lev: 'Por levantar', actividades: [] });
  });
  await page.waitForFunction(() => APP.etapas().length === 25);
  await page.goto(E.url + '/#inicio');
  await page.waitForSelector('.ets');
  await revisarAnchos(page, 25, '25etapas');
  await ctx.close();
});
