/* Auditoría de experiencia, primera entrega: la etapa vacía en las tres rutas (Nuevo documento, Ingresar proceso,
   Subir material), Inicio sin datos con un solo botón principal, el enlace del panel azul, los filtros recortados y la
   biblioteca vacía distinta de «sin resultados». Empresa Vacía Demo y Lácteos Ficticios Demo (datos ficticios).
   Las pruebas comparten la base: el orden importa (primero lo que exige que no haya etapas). */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { preparar, entrar, texto, hayNavegador } = require('./_navegador');

const opc = { skip: hayNavegador ? false : 'Playwright no está instalado en este equipo' };
let E;
test.before(async () => { if (hayNavegador) E = await preparar() });
test.after(async () => { if (E) await E.cerrar() });

const crearEtapa = async (page, nombre) => {
  await page.waitForSelector('#er-n');
  await page.fill('#er-n', nombre);
  const cod = await page.inputValue('#er-c');
  await page.click('#er-ok');
  await page.waitForFunction(c => !!(APP.S().etapas || {})[c], cod);
  await page.waitForFunction(() => !document.querySelector('#modal2').innerHTML);
  return cod;
};

test('biblioteca vacía: «Crea tu primer documento», sin buscador ni filtros ni «sin coincidencias»', opc, async () => {
  const { page, ctx, errores } = await entrar(E, 'vacia.admin', '#manuales');
  await page.waitForSelector('#list .k-entrada');
  const t = await texto(page, '#main');
  assert.match(t, /Crea tu primer documento/);
  assert.doesNotMatch(t, /Sin resultados|con estos filtros/);
  assert.equal(await page.locator('#fq, #fbox').count(), 0);
  assert.equal(await page.locator('#main button.p').count(), 1, 'un solo botón principal');
  assert.equal(await page.locator('[data-pa="lote"]').count(), 0, 'sin fichas que imprimir');
  assert.deepEqual(errores, []);
  await ctx.close();
});

test('Ingresar proceso sin etapas: «Crear una etapa nueva» elegida, prioridad sin marcar y Cancelar vuelve al origen', opc, async () => {
  const { page, ctx, errores } = await entrar(E, 'vacia.admin');
  await page.evaluate(() => { location.hash = '#nuevo-proceso' });
  await page.waitForSelector('h1:has-text("Ingresar nuevo proceso")');
  assert.equal(await page.isChecked('input[name=wet][value="1"]'), true);
  assert.equal(await page.isDisabled('input[name=wet][value="0"]'), true);
  assert.match(await texto(page, '.wet'), /Aún no hay etapas: esta será la primera/);
  assert.equal(await page.isChecked('[data-w=nl]'), false);
  assert.match(await texto(page, '.wnl'), /Marca esta opción solo si lo sabes/);
  await page.click('a.btn[data-pa=wcancel]');
  await page.waitForFunction(() => location.hash === '#inicio');
  assert.deepEqual(errores, []);
  await ctx.close();
});

test('Nuevo documento sin etapas: se crea la etapa ahí mismo, queda elegida y el título se conserva', opc, async () => {
  const { page, ctx, errores } = await entrar(E, 'vacia.admin', '#manuales');
  await page.click('[data-act=nuevo]');
  await page.waitForSelector('#nd-f');
  assert.match(await texto(page, '#nd-f'), /Aún no hay etapas/);
  await page.fill('#nd-ti', 'Cambio de bobina');
  // el selector ofrece «+ Crear etapa…»; si se cancela, vuelve a lo que tenía
  await page.selectOption('#nd-e', '__crear_etapa__');
  await page.waitForSelector('#er-n');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('#modal2').innerHTML);
  assert.equal(await page.inputValue('#nd-e'), '');
  await page.click('#nd-sinet button');
  const cod = await crearEtapa(page, 'Envasado');
  assert.equal(cod, 'ENV');
  assert.equal(await page.inputValue('#nd-e'), 'ENV');
  assert.equal(await page.inputValue('#nd-ti'), 'Cambio de bobina');
  assert.match(await texto(page, '#nd-cod'), /POEV-ENV-001/);
  await page.click('#nd-ed');
  await page.waitForSelector('#ed [data-k=titulo]');
  assert.equal(await page.inputValue('#ed [data-k=titulo]'), 'Cambio de bobina');
  assert.equal(await page.inputValue('#ed [data-k=etapa]'), 'ENV');
  assert.deepEqual(errores, []);
  await ctx.close();
});

test('Subir material: el material, el título y el tipo se conservan al crear la etapa en la misma pantalla', opc, async () => {
  const { page, ctx, errores } = await entrar(E, 'vacia.admin', '#subir');
  await page.waitForSelector('h1:has-text("Subir material")');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kairoth-'));
  const f = path.join(dir, 'nota.txt');
  fs.writeFileSync(f, 'Procedimiento:\n1. Cambiar la bobina\n');
  await page.setInputFiles('#xf', f);
  await page.waitForSelector('.qi');
  await page.fill('[data-xg=titulo]', 'Limpieza de la envasadora');
  await page.selectOption('[data-xg=tipo]', { index: 1 });
  const tipo = await page.inputValue('[data-xg=tipo]');
  // ya existe ENV (prueba anterior): se crea otra desde el selector del archivo
  await page.selectOption('[data-xf=etapa]', '__crear_etapa__');
  const cod = await crearEtapa(page, 'Sellado');
  await page.waitForFunction(c => document.querySelector('[data-xf=etapa]').value === c, cod);
  assert.equal(await page.locator('.qi').count(), 1, 'el archivo sigue en la lista');
  assert.equal(await page.inputValue('[data-xg=titulo]'), 'Limpieza de la envasadora');
  assert.equal(await page.inputValue('[data-xg=tipo]'), tipo);
  assert.equal(await page.inputValue('[data-xg=etapa]'), cod, 'el borrador también la toma, porque no tenía etapa');
  assert.equal(await page.isEnabled('[data-xa=gen]'), true);
  fs.rmSync(dir, { recursive: true, force: true });
  assert.deepEqual(errores, []);
  await ctx.close();
});

test('Inicio con etapas y sin documentos: el panel de etapas con enlaces legibles y «Nuevo documento» sin etapa elegida', opc, async () => {
  const { page, ctx, errores } = await entrar(E, 'vacia.admin');
  // la tarjeta de Inicio sin documentos es la de la fase 2 («¿Qué operación vas a documentar?»); ver bienvenida.test.js
  assert.equal(await page.locator('#nx-go').innerText(), 'Registrar mi primera operación');
  assert.equal(await page.locator('.kpis').count(), 0);
  assert.doesNotMatch(await texto(page, '#main'), /Nada pendiente/);
  const enlaces = await page.locator('.metro a').evaluateAll(L => {
    const rgb = c => (c.match(/[\d.]+/g) || []).map(Number), lum = c => { const [r, g, b] = c.map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4 }); return .2126 * r + .7152 * g + .0722 * b };
    const fondo = e => { for (; e; e = e.parentElement) { const c = rgb(getComputedStyle(e).backgroundColor); if (c.length < 4 || c[3] === 1) return c.slice(0, 3) } return [255, 255, 255] };
    return L.map(a => { const x = lum(rgb(getComputedStyle(a).color).slice(0, 3)), y = lum(fondo(a)); return { t: a.textContent.trim(), c: (Math.max(x, y) + .05) / (Math.min(x, y) + .05) } });
  });
  assert.ok(enlaces.length >= 2, 'cada etapa lleva a su ficha');
  assert.deepEqual(enlaces.filter(x => x.c < 4.5), [], 'los enlaces del panel de etapas se leen sobre su fondo');
  await page.evaluate(() => { location.hash = '#manuales' });
  await page.click('#list [data-act=nuevo]');
  await page.waitForSelector('#nd-f');
  assert.equal(await page.inputValue('#nd-e'), '', 'con dos etapas no se elige ninguna sola');
  assert.deepEqual(errores, []);
  await ctx.close();
});

test('Documentos: los filtros no se recortan a 390 y 1024 px y «Sin resultados» ofrece limpiar los filtros', opc, async () => {
  const { page, ctx, errores } = await entrar(E, 'demo.admin', '#manuales');
  for (const w of [390, 1024]) {
    await page.setViewportSize({ width: w, height: 900 });
    await page.evaluate(() => { location.hash = '#inicio' });
    await page.evaluate(() => { location.hash = '#manuales' });
    await page.waitForSelector('#list a.drow');
    // plegados en todo ancho mientras no haya un filtro puesto
    assert.match(await texto(page, '.fbox > summary'), /Filtros/);
    await page.click('.fbox > summary');
    const r = await page.evaluate(() => {
      const de = document.documentElement;
      /* el texto visible de cada selector cabe: ancho del texto de la opción elegida frente al ancho útil */
      const c = document.createElement('canvas').getContext('2d');
      return [...document.querySelectorAll('.fsel select')].map(s => {
        const cs = getComputedStyle(s), b = s.getBoundingClientRect();
        c.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
        const txt = s.options[s.selectedIndex].text, util = b.width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
        return { txt, cabe: c.measureText(txt).width <= util + 1, dentro: b.left >= 0 && b.right <= de.clientWidth + 1 };
      });
    });
    assert.equal(r.length, 4);
    for (const x of r) assert.ok(x.cabe && x.dentro, `${w} px: «${x.txt}» se recorta o sale de la pantalla`);
  }
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto(E.url + '/#manuales?estado=Aprobado&q=zzz');
  await page.waitForSelector('#list .empty');
  const t = await texto(page, '#list');
  assert.match(t, /Sin resultados con la búsqueda «zzz» y 1 filtro/);
  assert.doesNotMatch(t, /Aún no hay documentos/);
  await page.click('#list [data-act=fclear]');
  await page.waitForSelector('#list a.drow');
  assert.equal(new URL(page.url()).hash, '#manuales');
  // «Imprimir fichas de estación» toma las filas de la lista (antes buscaba filas que ya no existían)
  assert.ok(await page.locator('[data-pa="lote"]').count() === 1);
  assert.ok(await page.locator('#list a.drow').count() > 0);
  assert.deepEqual(errores, []);
  await ctx.close();
});
