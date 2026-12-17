/* Utilidades de las pruebas de navegador: levantan el servidor local (base en memoria con datos ficticios, ver
   scripts/semilla.js) y un Chromium sin ventana. Cada archivo de prueba corre en su propio proceso, con su propia base.
   Requiere Playwright con Chromium instalado (no es dependencia del proyecto: se usa el que tenga el equipo). */
const { iniciar } = require('../scripts/dev');
const { CLAVE } = require('../scripts/semilla');
let chromium;
try { ({ chromium } = require('playwright')) } catch { chromium = null }

async function preparar(opciones = {}) {
  const srv = await iniciar({ puerto: 0, silencioso: true, ...opciones });
  const nav = await chromium.launch(process.env.CHROMIUM_PATH ? {executablePath:process.env.CHROMIUM_PATH} : {});
  return { srv, nav, url: srv.url, cerrar: async () => { await nav.close(); await srv.cerrar() } };
}
/* abre una pestaña con sesión iniciada; la ruta puede ser profunda (#proceso-REC) */
async function entrar(E, usuario, ruta = '#inicio', opc = {}) {
  const ctx = await E.nav.newContext({ viewport: { width: 1366, height: 900 }, ...opc });
  const page = await ctx.newPage();
  const errores = [];
  page.on('pageerror', e => errores.push(e.message));
  await page.goto(E.url + '/' + ruta);
  await page.fill('#lgn', usuario); await page.fill('#lgp', CLAVE);
  await page.click('button[type=submit]');
  await page.waitForFunction(() => window.APP && window.APP.ready && Object.keys(window.APP.ready).length >= window.coleccionesActivas.length, null, { timeout: 20000 });
  await page.waitForTimeout(400);
  return { page, ctx, errores };
}
const texto = async (page, sel) => (await page.locator(sel).first().innerText()).replace(/\s+/g, ' ').trim();
module.exports = { preparar, entrar, texto, hayNavegador: !!chromium };
