/* Matriz por rubro en el navegador: una organización de demostración por paquete (scripts/semilla.js → sembrarRubros).
   Cada una ve las palabras de su rubro, el menú que su rubro decide y la región de su país. Datos ficticios. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { preparar, entrar, hayNavegador } = require('./_navegador');
const P = require('../lib/multirubro/paquetes');
const V = require('../public/vocab');
const Region = require('../public/region');

const opc = { skip: hayNavegador ? false : 'Playwright no está instalado en este equipo' };
const PAIS = { alimentos: 'CL', clinico: 'PE', generico: 'ES', logistica: 'MX', manufactura: 'AR', municipal: 'CL', servicios: 'CO' };
let E;
test.before(async () => { if (hayNavegador) E = await preparar({ rubros: true }) });
test.after(async () => { if (E) await E.cerrar() });

for (const { id } of P.publicos()) {
  test(`rubro ${id}: palabras, menú y región de su organización`, opc, async () => {
    const p = P.paquete(id), voc = V.dicDe({ vocabulario: p.vocabulario });
    const { page, ctx, errores } = await entrar(E, id + '.admin', '#inicio');
    const r = await page.evaluate(() => ({ equipos: T('Equipos'), lugar: T('lugar.titulo'), rubro: (APP.S().config.rubro || {}).rubro,
      pais: Region.actual().pais, idioma: Region.idioma(), lat: document.getElementById('lat').innerHTML }));
    assert.equal(r.rubro, id, 'la organización quedó con su rubro (config/rubro)');
    assert.equal(r.equipos, voc.Equipos);
    assert.equal(r.pais, PAIS[id]);
    assert.equal(r.idioma, Region.region({ pais: PAIS[id] }).idioma);
    assert.ok(r.lat.includes(voc['lugar.titulo']), 'el grupo del menú usa la palabra del rubro');
    const ocultaMaq = p.menu.ocultar.includes('maquinas');
    assert.equal(r.lat.includes('href="#maquinas"'), !ocultaMaq, ocultaMaq ? 'el rubro oculta la entrada de equipos' : 'la entrada de equipos está');
    if (!ocultaMaq) assert.ok(r.lat.includes(voc.Equipos));
    assert.deepEqual(errores, []);
    await ctx.close();
  });
}

test('ajustes: la administración cambia una palabra y el menú la usa al instante', opc, async () => {
  const { page, ctx, errores } = await entrar(E, 'manufactura.admin', '#ajustes');
  await page.click('[data-ct="rubro"]');
  await page.waitForSelector('[data-cv="voc.Equipos"]');
  await page.fill('[data-cv="voc.Equipos"]', 'Prensas y tornos');
  await page.click('[data-cs="save"]');
  await page.waitForFunction(() => T('Equipos') === 'Prensas y tornos', null, { timeout: 10000 });
  assert.ok((await page.locator('#lat').innerHTML()).includes('Prensas y tornos'));
  const guardado = await page.evaluate(async () => (await (await fetch('/api/db?cols=config', { credentials: 'same-origin' })).json()).d.config.rubro);
  assert.equal(guardado.propio.Equipos, 'Prensas y tornos');
  assert.equal(guardado.rubro, 'manufactura', 'el rubro no cambia por ajustar una palabra');
  assert.deepEqual(guardado.apoyo, ['MAN']);
  assert.deepEqual(errores, []);
  await ctx.close();
});
