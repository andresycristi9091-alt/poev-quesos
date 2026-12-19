/* Sedes, unidades y perfiles en el navegador: el supervisor arma la estructura en Configuración, la asigna en «Mi cuenta» y
   la persona queda acotada (sus permisos, su unidad y lo que crea). Datos ficticios. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { preparar, entrar, hayNavegador } = require('./_navegador');

const opc = { skip: hayNavegador ? false : 'Playwright no está instalado en este equipo' };
let E;
test.before(async () => { if (hayNavegador) E = await preparar() });
test.after(async () => { if (E) await E.cerrar() });

test('estructura: sede y perfil en Configuración, asignación en Mi cuenta y acceso acotado', opc, async () => {
  const A = await entrar(E, 'demo.admin', '#ajustes');
  await A.page.click('[data-ct="organizacion"]');
  await A.page.waitForSelector('#ou-id');
  await A.page.fill('#ou-id', 'norte'); await A.page.fill('#ou-n', 'Sede Norte'); await A.page.selectOption('#ou-t', 'sede');
  await A.page.click('[data-org="ugu"]');
  await A.page.waitForSelector('.orgl:has-text("Sede Norte")');
  // perfil sobre «Creador de documentos» sin subir archivos
  await A.page.selectOption('#op-b', 'editor');
  await A.page.fill('#op-c', 'sin-fotos'); await A.page.fill('#op-n', 'Creador sin fotos');
  await A.page.uncheck('[data-perm="archivos.subir"]');
  assert.equal(await A.page.isDisabled('[data-perm="doc.aprobar"]'), true, 'lo que el rol no tiene no se puede marcar');
  await A.page.click('[data-org="pgu"]');
  await A.page.waitForSelector('#cfgb :text("Creador sin fotos")');

  await A.page.click('#ub');
  const fila = A.page.locator('[data-asig="demo.editor"]');
  await fila.locator('select[data-k="unidad"]').selectOption('NORTE');
  await A.page.waitForFunction(() => /Acceso de demo.editor actualizado/.test(document.getElementById('me').textContent));
  await fila.locator('select[data-k="perfil"]').selectOption('sin-fotos');
  await A.page.waitForFunction(() => /Acceso de demo.editor actualizado/.test(document.getElementById('me').textContent));
  assert.deepEqual(A.errores, []);
  await A.ctx.close();

  const B = await entrar(E, 'demo.editor', '#inicio');
  const r = await B.page.evaluate(async () => {
    const me = (await window.claude.use('user')).me();
    const sub = await window.claude.use('assets');
    const w = await fetch('/api/db', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ path: 'poev/E2E-NORTE-1', op: 'set', base: 0, data: { titulo: 'Creado en la sede' } }) });
    const doc = (await (await fetch('/api/db?cols=poev', { credentials: 'same-origin' })).json()).d.poev['E2E-NORTE-1'];
    return { unidad: me.unidad, perfil: me.perfil && me.perfil.nombre, permisos: me.permisos, sube: !!sub, escribe: w.status, docUnidad: doc && doc.unidad };
  });
  assert.equal(r.unidad, 'NORTE');
  assert.equal(r.perfil, 'Creador sin fotos');
  assert.deepEqual(r.permisos, ['doc.editar']);
  assert.equal(r.sube, false, 'sin archivos.subir la app no ofrece subir');
  assert.equal(r.escribe, 200);
  assert.equal(r.docUnidad, 'NORTE', 'lo que crea queda en su unidad');
  assert.deepEqual(B.errores, []);
  await B.ctx.close();
});
