/* Membresías en el navegador: el supervisor de una organización invita con un enlace; una persona con cuenta en otra lo
   abre, entra con su correo, se une, cambia de organización desde «Mi cuenta» y luego la deja. Datos ficticios. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { preparar, entrar, hayNavegador } = require('./_navegador');
const { CLAVE } = require('../scripts/semilla');

const opc = { skip: hayNavegador ? false : 'Playwright no está instalado en este equipo' };
let E;
test.before(async () => { if (hayNavegador) E = await preparar({ rubros: true }) });
test.after(async () => { if (E) await E.cerrar() });

/* corre la acción y espera a que la página se recargue y la app quede lista otra vez */
async function recarga(page, accion) {
  await page.evaluate(() => { window.__antes = 1 });
  await accion();
  await page.waitForFunction(() => !window.__antes && window.APP && window.APP.ready && Object.keys(window.APP.ready).length >= window.coleccionesActivas.length, null, { timeout: 20000 });
}
const yo = page => page.evaluate(async () => (await window.claude.use('user')).me());

test('invitación, ingreso con correo, cambio de organización y salida', opc, async () => {
  // 1. el supervisor de manufactura crea el enlace de invitación (permiso: aprobador)
  const A = await entrar(E, 'manufactura.admin', '#inicio');
  await A.page.click('#ub');
  await A.page.waitForSelector('#inv');
  await A.page.selectOption('#ivr', 'aprobador');
  await A.page.fill('#ivn', 'Persona de servicios');
  await A.page.click('#inv');
  const enlace = await A.page.inputValue('#ivu');
  assert.match(enlace, /#unirse=[A-Za-z0-9_-]{20,}$/);
  assert.ok((await A.page.locator('#us').innerText()).includes('Persona de servicios'), 'queda en las invitaciones pendientes');
  assert.deepEqual(A.errores, []);
  await A.ctx.close();

  // 2. la persona de servicios anota su correo en «Mi cuenta»
  const B = await entrar(E, 'servicios.admin', '#inicio');
  await B.page.click('#ub');
  await B.page.fill('#coe', 'servicios@ejemplo.test');
  await B.page.fill('#cop', CLAVE);
  await B.page.click('#cof button[type=submit]');
  await B.page.waitForFunction(() => /servicios@ejemplo\.test/.test(document.getElementById('me').textContent));
  await B.ctx.close();

  // 3. abre el enlace, entra con su correo y acepta
  const ctx = await E.nav.newContext({ viewport: { width: 1366, height: 900 } });
  const page = await ctx.newPage(), errores = [];
  page.on('pageerror', e => errores.push(e.message));
  await page.goto(enlace.replace(/^https?:\/\/[^/]+/, E.url));
  await page.fill('#lgn', 'servicios@ejemplo.test'); await page.fill('#lgp', CLAVE);
  await page.click('button[type=submit]');
  await page.waitForSelector('#unt:has-text("Unirte a")');
  assert.ok((await page.locator('#lg .lead').innerText()).includes('Aprobador'));
  await recarga(page, () => page.click('#lg button[type=submit]'));
  let me = await yo(page);
  assert.equal(me.empresa.id, 'rubro-manufactura');
  assert.equal(me.role, 'aprobador');
  assert.equal(me.name, 'servicios.admin');
  assert.equal(me.empresas.length, 2);

  // 4. vuelve a su organización desde «Mi cuenta»
  await page.click('#ub');
  await recarga(page, () => page.click('#emps [data-emp="rubro-servicios"]'));
  me = await yo(page);
  assert.equal(me.empresa.id, 'rubro-servicios');
  assert.equal(me.role, 'admin');

  // 5. deja manufactura: ya no aparece la lista de organizaciones
  page.once('dialog', d => d.accept());
  await page.click('#ub');
  await page.click('#emps [data-dejar="rubro-manufactura"]');
  await page.waitForFunction(() => /Dejaste/.test(document.getElementById('me').textContent));
  const quedan = await page.evaluate(async () => (await (await fetch('/api/auth', { credentials: 'same-origin' })).json()).user.empresas.length);
  assert.equal(quedan, 1);
  assert.deepEqual(errores, []);
  await ctx.close();
});
