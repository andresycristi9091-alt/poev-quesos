/* Fase 3: el editor tiene dos modos sobre el mismo documento («Paso a paso» de siete pantallas y «Editor completo»).
   Criterios de aceptación con datos ficticios:
   - un documento nuevo se arma en Paso a paso con dos pasos y una foto; se reordena, se cambia de modo, se guarda,
     se vuelve a abrir y la ficha conserva el mismo orden, la misma foto y el mismo texto;
   - una sección propia de la plantilla de la empresa aparece en «Completar»;
   - un corte de red al guardar muestra el error real, deja la copia en este equipo y al volver se recupera mostrando
     qué cambia respecto del servidor;
   - consultar la guía o ir a un campo desde la revisión no pierde lo escrito ni deja al usuario en otra pantalla. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { preparar, entrar, texto, hayNavegador } = require('./_navegador');

const opc = { skip: hayNavegador ? false : 'Playwright no está instalado en este equipo' };
let E;
test.before(async () => { if (hayNavegador) E = await preparar() });
test.after(async () => { if (E) await E.cerrar() });

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const pregunta = page => texto(page, '#edg-q');
const siguiente = async page => { await page.click('#ed .edg-nav [data-act=edpa][data-d="1"]'); await page.waitForTimeout(120) };
/* «Nuevo documento» pide primero tipo, etapa y título (formulario corto) y después abre el editor */
const nuevo = async (page, titulo = 'Documento de prueba guiada') => {
  await page.click('[data-act=nuevo]'); await page.waitForSelector('#nd-f');
  await page.selectOption('#nd-e', { index: 1 }); await page.fill('#nd-ti', titulo);
  await page.click('#nd-f button[type=submit]');
};
/* en el editor completo las secciones van en grupos plegados: se abre el del paso a paso */
const abrirGrupo = async (page, g) => { if (!(await page.locator(`#eg-${g}[open]`).count())) await page.click(`#eg-${g} > summary`) };
const irA = async (page, n) => { await page.click(`#edx [data-act=edirp][data-p="${n}"]`); await page.waitForTimeout(120) };
const valor = (page, k) => page.locator(`#ed [data-k="${k}"]`).inputValue();

test('Paso a paso: dos pasos y una foto, reordenar, cambiar de modo, guardar y volver a abrir sin perder nada', opc, async () => {
  const { page, ctx, errores } = await entrar(E, 'demo.editor', '#manuales');
  await page.evaluate(() => localStorage.removeItem('poev.edmodo'));
  await nuevo(page);
  await page.waitForSelector('#ed .edg-h');
  // un documento nuevo empieza en Paso a paso, pantalla 1 de 7, y separa el avance del documento del paso en que va
  assert.match(await texto(page, '#ed .edg-n'), /^Paso 1 de 7 · Identificar$/);
  assert.equal(await page.locator('#ed [data-act=edmodo][data-v=guiado]').getAttribute('aria-pressed'), 'true');
  assert.match(await texto(page, '#ed .edg-c'), /Contenido listo del documento: \d+ de \d+ .*Es distinto del paso en que vas/);
  assert.equal(await page.locator('#edx [data-act=edirp]').count(), 7);
  await page.fill('#ed [data-k=titulo]', 'Carga de leche en tina de prueba guiada');
  const etapa = await page.locator('#ed [data-k=etapa] option').nth(1).getAttribute('value');
  await page.selectOption('#ed [data-k=etapa]', etapa);
  // pantalla 3: describir los pasos
  await siguiente(page); await siguiente(page);
  assert.equal(await pregunta(page), '¿Qué hace la persona en cada paso?');
  while (await page.locator('#ed [data-k^="pasos."][data-k$=".accion"]').count() < 2) await page.click('#ed [data-act=padd]');
  await page.fill('#ed [data-k="pasos.0.accion"]', 'Apertura de la válvula de entrada');
  await page.fill('#ed [data-k="pasos.1.accion"]', 'Encender el agitador de la tina');
  await page.fill('#ed [data-k="pasos.1.punto"]', 'Velocidad baja hasta cubrir las paletas');
  // la sugerencia de redacción propone el verbo y se aplica solo si la persona la acepta
  await page.waitForSelector('#sug-0 [data-act=edsug]');
  assert.match(await texto(page, '#sug-0'), /Abrir la válvula de entrada/);
  await page.click('#sug-0 [data-act=edsug][data-r=verbo]');
  assert.equal(await valor(page, 'pasos.0.accion'), 'Abrir la válvula de entrada');
  // el estado del paso se redibuja al terminar de escribir: se espera ese redibujo en vez de leerlo al instante
  await page.waitForFunction(() => /Punto clave: listo/.test((document.querySelector('#ep-1 .pst') || {}).textContent || ''), null, { timeout: 5000 }).catch(() => {});
  assert.match(await texto(page, '#ep-1 .pst'), /Acción: lista · Punto clave: listo · Foto: falta/);
  // pantalla 4: la foto va al paso 1
  await siguiente(page);
  assert.equal(await pregunta(page), '¿Qué foto o fuente corresponde a cada paso?');
  const elegido = page.waitForEvent('filechooser');
  await page.click('#ea-0 [data-act=foto]');
  await (await elegido).setFiles({ name: 'valvula.png', mimeType: 'image/png', buffer: PNG });
  await page.locator('[data-act=ph-ok]').click();
  await page.waitForSelector('#ea-0 .th img');
  // volver con «Anterior» no pierde lo escrito; el paso se mueve con su foto
  await page.click('#ed .edg-nav [data-act=edpa][data-d="-1"]');
  assert.equal(await valor(page, 'pasos.1.punto'), 'Velocidad baja hasta cubrir las paletas');
  await page.click('#ep-1 [data-act=mv][data-d="-1"]');
  assert.equal(await valor(page, 'pasos.0.accion'), 'Encender el agitador de la tina');
  assert.equal(await valor(page, 'pasos.1.accion'), 'Abrir la válvula de entrada');
  assert.match(await texto(page, '#ep-1 .pst'), /Foto: lista/);
  assert.match(await texto(page, '#ep-0 .pst'), /Foto: falta/);
  // el modo completo muestra el mismo documento
  await page.click('#ed [data-act=edmodo][data-v=completo]');
  await page.waitForSelector('#ed #es-ident');
  assert.equal(await page.locator('#ed .edg-h').count(), 0);
  assert.equal(await valor(page, 'titulo'), 'Carga de leche en tina de prueba guiada');
  assert.equal(await valor(page, 'pasos.1.accion'), 'Abrir la válvula de entrada');
  assert.equal(await page.locator('#ep-1 .th img').count(), 1);
  await page.click('#ed [data-act=edmodo][data-v=guiado]');
  await page.waitForSelector('#ed .edg-h');
  assert.equal(await pregunta(page), '¿Qué hace la persona en cada paso?', 'al volver al Paso a paso se queda en la misma pantalla');
  // última pantalla: vista previa, lo que falta y quién revisa; «Ir al campo» lleva a la pantalla que corresponde
  await irA(page, 6);
  assert.match(await texto(page, '#ed'), /Vista previa/);
  assert.match(await texto(page, '#ed'), /Encender el agitador de la tina/);
  const irCampo = page.locator('#ed [data-act=edircampo]').first();
  if (await irCampo.count()) {
    await irCampo.click(); await page.waitForTimeout(200);
    assert.doesNotMatch(await texto(page, '#ed .edg-n'), /Paso 7 de 7/, '«Ir al campo» abre la pantalla del campo');
  }
  await page.locator('#modal [data-act=guardar]').first().click();
  await page.waitForFunction(() => /^#poev-/.test(location.hash));
  const code = await page.evaluate(() => Object.keys(window.APP.S().poev).find(c => window.APP.S().poev[c].titulo === 'Carga de leche en tina de prueba guiada'));
  const guardado = await page.evaluate(c => window.APP.S().poev[c], code);
  assert.deepEqual(guardado.pasos.map(p => p.accion), ['Encender el agitador de la tina', 'Abrir la válvula de entrada']);
  assert.ok(guardado.pasos[1].foto && !guardado.pasos[0].foto, 'la foto sigue en el paso de la válvula');
  assert.ok(guardado.pasos.every(p => p.id), 'cada paso tiene un identificador estable');
  // la ficha muestra el mismo orden
  const ficha = await texto(page, '#main');
  assert.ok(ficha.indexOf('Encender el agitador') < ficha.indexOf('Abrir la válvula de entrada'), 'la ficha respeta el orden');
  // al volver a abrir se conserva el modo elegido y el contenido
  await page.evaluate(c => window.APP.openEditor(c), code);
  await page.waitForSelector('#ed .edg-h');
  await irA(page, 2);
  assert.equal(await valor(page, 'pasos.0.accion'), 'Encender el agitador de la tina');
  assert.equal(await valor(page, 'pasos.0.punto'), 'Velocidad baja hasta cubrir las paletas');
  assert.deepEqual(errores, []);
  await ctx.close();
});

test('agregar un paso no quita el foco a quien ya escribe en otro campo', opc, async () => {
  const { page, ctx, errores } = await entrar(E, 'demo.editor', '#manuales');
  await page.evaluate(() => localStorage.removeItem('poev.edmodo'));
  await nuevo(page); await page.waitForSelector('#ed .edg-h');
  await siguiente(page); await siguiente(page);
  const foco = () => page.evaluate(() => document.activeElement.dataset.k || '');
  const n = await page.locator('#ed [data-k^="pasos."][data-k$=".accion"]').count();
  await page.click('#ed [data-act=padd]'); await page.waitForTimeout(150);
  assert.equal(await foco(), `pasos.${n}.accion`, 'el paso nuevo queda listo para escribir');
  // en el mismo instante en que se agrega otro paso, la persona entra a «Punto clave»
  await page.evaluate(n => { document.querySelector('#ed [data-act=padd]').click(); document.querySelector(`#ed [data-k="pasos.${n}.punto"]`).focus() }, n);
  await page.waitForTimeout(150);
  assert.equal(await foco(), `pasos.${n}.punto`);
  assert.deepEqual(errores, []); await ctx.close();
});

test('una sección propia de la plantilla aparece en «Completar» y la guía se consulta sin perder lo escrito', opc, async () => {
  const { page, ctx, errores } = await entrar(E, 'demo.editor', '#manuales');
  await page.evaluate(() => {
    localStorage.setItem('poev.edmodo', 'guiado');
    const S = window.APP.S(), base = window.APP.secciones('POEV');
    S.config.estructura = { ...(S.config.estructura || {}), POEV: [...base, { id: 'sanitizacion-propia', t: 'Control de alérgenos de la planta' }] };
  });
  await nuevo(page);
  await page.waitForSelector('#ed .edg-h');
  await irA(page, 2);
  await page.click('#ed [data-act=padd]').catch(() => {});
  await page.fill('#ed [data-k="pasos.0.accion"]', 'Revisar la temperatura de la leche');
  await page.click('#ed details.ejg summary');
  await page.click('#ed [data-act=edguia]');
  await page.waitForSelector('#modal2 h2:has-text("Guía de redacción")');
  await page.click('#modal2 [data-act=cerrar]');
  assert.equal(await valor(page, 'pasos.0.accion'), 'Revisar la temperatura de la leche', 'la guía no descarta lo escrito');
  await irA(page, 5);
  assert.equal(await pregunta(page), '¿Qué falta según la plantilla de tu empresa?');
  assert.match(await texto(page, '#ed'), /Control de alérgenos de la planta\s*Propia de tu plantilla/);
  assert.deepEqual(errores, []);
  await ctx.close();
});

test('si se corta la red al guardar, se avisa de verdad, queda la copia en el equipo y se recupera con las diferencias', opc, async () => {
  const { page, ctx, errores } = await entrar(E, 'demo.editor', '#manuales');
  await page.evaluate(() => localStorage.setItem('poev.edmodo', 'completo'));
  const code = await page.evaluate(() => Object.keys(window.APP.S().poev).find(c => (window.APP.S().poev[c].pasos || []).length));
  await page.evaluate(c => window.APP.openEditor(c), code);
  await page.waitForSelector('#eg-pasos');
  await abrirGrupo(page, 'pasos');
  await page.waitForSelector('#ed [data-k="pasos.0.accion"]');
  assert.match(await texto(page, '#edst'), /Sin cambios/);
  await page.fill('#ed [data-k="pasos.0.accion"]', 'Cerrar la válvula de salida antes de cargar');
  await page.waitForFunction(() => document.querySelector('#edst').dataset.estado === 'local');
  assert.match(await texto(page, '#edst'), /Guardado en este equipo · \d\d:\d\d · todavía no se envía al servidor/);
  await ctx.setOffline(true);
  await page.locator('#modal [data-act=guardar]').first().click();
  await page.waitForFunction(() => document.querySelector('#edst') && document.querySelector('#edst').dataset.estado === 'error');
  assert.match(await texto(page, '#edst'), /No se pudo guardar/);
  assert.match(await texto(page, '#edst'), /sigue guardado en este equipo/);
  await page.waitForFunction(() => [...document.querySelectorAll('.toast')].some(t => /Sin conexión: no se pudo guardar\. Lo escrito no se perdió/.test(t.textContent)));
  assert.equal(await page.locator('#ed').count(), 1, 'el editor sigue abierto con lo escrito');
  // se cierra el editor sin red (la copia queda respaldada) y vuelve la conexión
  page.once('dialog', d => d.accept());
  await page.click('#modal [data-act=cerrar][data-m="#modal"]');
  await ctx.setOffline(false);
  await page.evaluate(c => window.APP.openEditor(c), code);
  await page.waitForSelector('#edrec .rec');
  const aviso = await texto(page, '#edrec');
  assert.match(aviso, /Hay una copia de este documento guardada en este equipo/);
  assert.match(aviso, /Paso 1: «Cerrar la válvula de salida antes de cargar» en tu copia/);
  assert.notEqual(await valor(page, 'pasos.0.accion'), 'Cerrar la válvula de salida antes de cargar', 'nada se reemplaza sin preguntar');
  await page.click('#edrec [data-act=edrec]');
  assert.equal(await valor(page, 'pasos.0.accion'), 'Cerrar la válvula de salida antes de cargar');
  await page.locator('#modal [data-act=guardar]').first().click();
  await page.waitForFunction(c => (window.APP.S().poev[c].pasos[0].accion === 'Cerrar la válvula de salida antes de cargar'), code);
  assert.equal(await page.evaluate(() => Continuidad.actual().lista().filter(k => JSON.stringify(k.D).includes('Cerrar la válvula')).length), 0, 'al guardar se borra la copia local');
  assert.deepEqual(errores.filter(e => !/Failed to fetch|NetworkError|ERR_INTERNET/.test(e)), []);
  await ctx.close();
});
