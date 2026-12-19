/* Fase 2: el primer uso se explica solo. Criterios de aceptación con datos ficticios:
   - una persona nueva distingue cómo documentar una máquina de cómo incorporar una línea;
   - entra con una foto y la adjunta al documento correcto sin crear otro;
   - al abandonar una búsqueda y volver, mantiene el contexto;
   - el ejemplo (demostración) nunca suma registros, aprobaciones ni métricas a la empresa real.
   Además: Inicio según la situación (vacía, trabajo iniciado, consulta o revisión), aviso de parecidos antes de crear,
   guía de 1 minuto que se omite y se vuelve a abrir, y anchos de 360 a 1920 px y zoom del 200 %. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { preparar, entrar, texto, hayNavegador } = require('./_navegador');

const opc = { skip: hayNavegador ? false : 'Playwright no está instalado en este equipo' };
const CAPTURAS = process.env.CAPTURAS;
let E;
test.before(async () => { if (hayNavegador) { E = await preparar(); if (CAPTURAS) fs.mkdirSync(CAPTURAS, { recursive: true }) } });
test.after(async () => { if (E) await E.cerrar() });

/* foto ficticia de 1 × 1 píxel */
const PNG = { name: 'paso.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64') };
/* lo que el servidor tiene guardado para la empresa de la sesión (no lo que muestra la pantalla) */
const servidor = page => page.evaluate(async () => (await (await fetch('/api/db?cols=etapas,poev,maquinas,fuentes,productos', { credentials: 'same-origin' })).json()).d);
const abrirMenu = async page => { await page.locator('#main [data-cr="abrir"]').first().click(); await page.waitForSelector('#modal .crl') };

test('«Crear o registrar» explica cada opción y separa máquina de línea nueva', opc, async () => {
  const { page, ctx, errores } = await entrar(E, 'demo.editor');
  await abrirMenu(page);
  const ops = await page.locator('#modal .cro').evaluateAll(b => b.map(x => [x.querySelector('b').textContent, x.querySelector('span').textContent]));
  assert.deepEqual(ops.map(o => o[0]), ['Documentar una operación existente', 'Incorporar una línea o proceso nuevo', 'Registrar una máquina', 'Agregar fotos, notas o un manual', 'Agregar una etapa al flujo', 'Aprender una operación']);
  for (const [t, d] of ops) assert.ok(d.length > 30, 'cada opción se explica en una línea: ' + t);
  assert.match(ops[2][1], /ficha de la máquina/);
  assert.match(ops[1][1], /asistente de tres pasos/);
  // máquina: se abre la ficha nueva en Máquinas
  await page.click('#modal [data-cr="maq"]');
  await page.waitForSelector('#modal h2:has-text("Agregar una máquina")');
  assert.equal(new URL(page.url()).hash, '#maquinas');
  assert.match(await texto(page, '#modal'), /El manual aparecerá junto a los documentos de la etapa que elijas/);
  await page.click('#modal [data-act="cerrar"]');
  // línea nueva: el asistente
  await page.goto(E.url + '/#inicio'); await page.waitForSelector('.nxt');
  await abrirMenu(page);
  await page.click('#modal [data-cr="linea"]');
  await page.waitForSelector('h1:has-text("Ingresar nuevo proceso")');
  assert.equal(new URL(page.url()).hash, '#nuevo-proceso');
  assert.deepEqual(errores, []);
  await ctx.close();
  // quien solo consulta no ve la entrada ni «Subir material»
  const lec = await entrar(E, 'demo.lector');
  assert.equal(await lec.page.locator('[data-cr="abrir"]').count(), 0);
  assert.equal(await lec.page.locator('#lat a[href="#subir"], #bot a[href="#subir"]').count(), 0);
  await lec.ctx.close();
});

test('una foto se adjunta al paso correcto de un documento existente sin crear otro', opc, async () => {
  const { page, ctx, errores } = await entrar(E, 'demo.editor');
  const antes = await servidor(page);
  await abrirMenu(page);
  await page.click('#modal [data-cr="mat"]');
  await page.click('#modal [data-cr="mat-doc"]');
  await page.fill('#crq', 'recepcion');
  await page.waitForFunction(() => document.querySelectorAll('#crdl [data-cr="mat-elegir"]').length === 1);
  await page.click('#crdl [data-cr="mat-elegir"][data-c="POEV-REC-001"]');
  await page.check('input[name="crw"][value="1"]');
  await page.setInputFiles('#crf', PNG);
  await page.waitForSelector('#crfs:has-text("Foto lista")');
  await page.fill('#crn', 'Abrir la válvula de entrada');
  await page.click('[data-cr="foto-ok"]');
  await page.waitForSelector('.toast:has-text("quedó en el paso 2 de POEV-REC-001. No se creó otro documento.")');
  await page.waitForFunction(() => location.hash === '#poev-poev-rec-001');
  const despues = await servidor(page);
  assert.equal(Object.keys(despues.poev).length, Object.keys(antes.poev).length, 'la cantidad de documentos no cambia');
  const p = despues.poev['POEV-REC-001'];
  assert.ok(p.pasos[1].foto, 'la foto quedó en el paso 2');
  assert.equal(p.pasos[1].accion, 'Abrir la válvula de entrada', 'el paso vacío toma la nota como acción');
  assert.ok(!p.pasos[0].foto && !p.pasos[2].foto, 'los otros pasos no cambian');
  assert.deepEqual(errores, []);
  await ctx.close();
});

test('antes de crear se avisa lo parecido: continuar el existente, ver diferencias o crear otro (una sola vez)', opc, async () => {
  const { page, ctx } = await entrar(E, 'demo.editor');
  const n0 = Object.keys((await servidor(page)).poev).length;
  const llenar = async () => {
    await page.evaluate(() => CREAR.rapido());
    await page.fill('#rqt', 'Recepción de leche e insumos');
    await page.selectOption('#rqe', 'REC');
    await page.click('[data-cr="rapido-ok"]');
    await page.waitForSelector('#modal2 h2:has-text("Ya existe algo parecido")');
  };
  await llenar();
  assert.match(await texto(page, '#modal2 .dupi'), /POEV-REC-001.*Mismo nombre de operación/);
  await page.click('#modal2 [data-act="dup-dif"]');
  assert.equal(await page.getAttribute('#modal2 [data-act="dup-dif"]', 'aria-expanded'), 'true');
  assert.match(await texto(page, '#dupd-POEV-REC-001'), /Operación \(título\).*Etapa.*Pasos/);
  assert.match(await texto(page, '#modal2'), /Nada se fusiona solo/);
  await page.click('#modal2 [data-act="dup-abrir"]');
  await page.waitForFunction(() => location.hash === '#poev-poev-rec-001' && !document.querySelector('#modal').innerHTML);
  assert.equal(Object.keys((await servidor(page)).poev).length, n0, '«Continuar existente» no crea nada');
  // «Crear otro» con doble clic: un solo documento nuevo
  await llenar();
  await page.locator('#modal2 [data-act="dup-otro"]').dblclick();
  await page.waitForFunction(() => /^#poev-poev-rec-00[2-9]$/.test(location.hash));
  await page.waitForTimeout(600);
  const P = (await servidor(page)).poev;
  assert.equal(Object.keys(P).length, n0 + 1);
  assert.equal(Object.values(P).filter(p => p.titulo === 'Recepción de leche e insumos').length, 2, 'el existente y uno nuevo, sin fusionar');
  await ctx.close();
});

test('la búsqueda encuentra por nombre sin tildes, máquina, etapa y producto, y conserva el contexto al volver', opc, async () => {
  const { page, ctx, errores } = await entrar(E, 'demo.editor');
  await page.evaluate(() => APP.write('maquinas/TINA-QUESERA-1', { nombre: 'Tina quesera 1', marca: 'Marca Ficticia', modelo: 'TQ-5', etapa: 'CUA', obs: [], fuentes: [] }));
  await page.goto(E.url + '/#buscar');
  await page.fill('#bsq', 'pasteurizacion');
  await page.waitForFunction(() => location.hash === '#buscar?q=pasteurizacion' && document.querySelector('#bsr') && /POEV-PAS-001/.test(document.querySelector('#bsr').innerText));
  const fila = await texto(page, '#bsr a[href="#poev-poev-pas-001"]');
  assert.match(fila, /POEV.*Borrador · sin versión aprobada · todavía no rige.*PAS Pasteurización/, 'muestra tipo, vigencia, versión y contexto');
  await page.click('[data-bt="doc"]');
  await page.waitForFunction(() => location.hash === '#buscar?q=pasteurizacion&tipo=doc');
  await page.click('#bsr a[href="#poev-poev-pas-001"]');
  await page.waitForSelector('h1:has-text("Pasteurización de la leche")');
  await page.goBack();
  await page.waitForSelector('#bsq');
  assert.equal(new URL(page.url()).hash, '#buscar?q=pasteurizacion&tipo=doc');
  assert.equal(await page.inputValue('#bsq'), 'pasteurizacion');
  assert.equal(await page.getAttribute('[data-bt="doc"]', 'aria-pressed'), 'true');
  assert.match(await texto(page, '#bsr'), /POEV-PAS-001/);
  // máquina por su marca, documento por el nombre de su etapa
  await page.click('[data-bt=""]');
  await page.fill('#bsq', 'marca ficticia');
  await page.waitForFunction(() => /Tina quesera 1/.test(document.querySelector('#bsr').innerText));
  assert.match(await texto(page, '#bsr a[href="#maquina-TINA-QUESERA-1"]'), /Máquina.*Etapa CUA Cuajado/);
  await page.fill('#bsq', 'desuerado');
  await page.waitForFunction(() => /POEV-COR-001/.test(document.querySelector('#bsr').innerText));
  // desde el diálogo rápido (tecla /): al volver aparece la búsqueda
  await page.goto(E.url + '/#inicio'); await page.waitForSelector('.nxt');
  await page.keyboard.press('/');
  await page.fill('#gsq', 'RECEPCION');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => location.hash === '#poev-poev-rec-001');
  await page.goBack();
  await page.waitForSelector('#bsq');
  assert.equal(new URL(page.url()).hash, '#buscar?q=RECEPCION');
  assert.match(await texto(page, '#bsr'), /POEV-REC-001/);
  assert.deepEqual(errores, []);
  await ctx.close();
});

test('«Solo vigentes» deja lo que rige hoy en planta, también si hay una versión nueva en preparación', opc, async () => {
  const { page, ctx } = await entrar(E, 'ver.editor', '#buscar?vig=1');
  await page.waitForSelector('#bsr .gsi');
  const t = await texto(page, '#bsr');
  assert.match(t, /POEV-REC-001/);
  assert.match(t, /POEV-COC-001.*Vigente · versión 1 \(hay una versión \d borrador en preparación\)/);
  assert.doesNotMatch(t, /POEV-ENV-001|POEV-ENV-002/, 'ni lo que está en revisión ni lo obsoleto');
  await ctx.close();
});

test('Inicio según la situación: revisar, consultar y cambiar de vista sin cambiar permisos', opc, async () => {
  const ap = await entrar(E, 'ver.aprobador');
  assert.equal(await ap.page.getAttribute('[data-in="vista"][data-v="revisar"]', 'aria-pressed'), 'true');
  const r = await texto(ap.page, '.nxt');
  assert.match(r, /Documentos que debo revisar/);
  assert.match(r, /POEV-ENV-001 Envasado y sellado.*Abrir la revisión/);
  await ap.page.click('[data-in="vista"][data-v="consultar"]');
  await ap.page.waitForFunction(() => /Buscar procedimiento vigente/.test(document.querySelector('.nxt').innerText));
  assert.match(await texto(ap.page, '.nxt'), /Hay 2 documentos vigentes/);
  assert.equal(await ap.page.evaluate(() => APP.canAprob && APP.canW), true, 'la vista no cambia los permisos');
  await ap.page.reload();
  await ap.page.waitForSelector('.nxt');
  await ap.page.waitForTimeout(500);
  assert.match(await texto(ap.page, '.nxt'), /Buscar procedimiento vigente/, 'la vista elegida se recuerda');
  // la búsqueda de la consulta abre los resultados vigentes
  await ap.page.fill('#in-q', 'coccion');
  await ap.page.click('.nxt button.p');
  await ap.page.waitForFunction(() => location.hash === '#buscar?vig=1&q=coccion' && document.querySelector('#bsr') && /POEV-COC-001/.test(document.querySelector('#bsr').innerText));
  await ap.ctx.close();
  // editor con trabajo iniciado: continuar donde quedó y acciones rápidas debajo
  const ed = await entrar(E, 'demo.editor');
  const n = await texto(ed.page, '.nxt');
  assert.match(n, /Continuar donde quedé/i);
  assert.match(n, /Continuar Recepción de leche e insumos/);
  assert.equal(await ed.page.locator('.acc [data-cr="abrir"]').count(), 1);
  assert.equal(await ed.page.locator('#mp-h:has-text("Mis pendientes")').count(), 1);
  assert.ok(await ed.page.evaluate(() => document.querySelector('.nxt').getBoundingClientRect().top < document.querySelector('.acc').getBoundingClientRect().top));
  await ed.ctx.close();
  // el lector solo tiene consulta: sin selector de vista
  const lec = await entrar(E, 'demo.lector');
  assert.equal(await lec.page.locator('.vsel').count(), 0);
  assert.match(await texto(lec.page, '.nxt'), /Aún no hay documentos vigentes/);
  assert.equal(await lec.page.locator("#in-q").count(), 0);
  await lec.ctx.close();
});

test('la demostración nunca escribe en la empresa real ni llama a su servidor', opc, async () => {
  const { page, ctx, errores } = await entrar(E, 'demo.editor', '#guia');
  const antes = await servidor(page);
  const llamadas = [];
  page.on('request', r => { const u = new URL(r.url()); if (u.pathname.startsWith('/api/') && u.pathname !== '/api/auth') llamadas.push(r.method() + ' ' + u.pathname) });
  await page.click('#main [data-demo="entrar"]');
  await page.waitForSelector('#demob');
  await page.waitForFunction(() => window.APP && APP.ready && APP.S().poev['POEV-PAS-001']);
  assert.match(await texto(page, '#demob'), /Demostración · Quesería de Ejemplo.*nada de lo que hagas aquí se guarda en Lácteos Ficticios Demo ni cuenta en sus indicadores/);
  assert.equal(await page.evaluate(() => APP.me().empresa.nombre), 'Quesería de Ejemplo (demostración)');
  // practicar: registrar una operación, adjuntar una foto y registrar una máquina
  await page.click('.prc [data-cr="rapido"]');
  await page.fill('#rqt', 'Volteo de quesos en cámara');
  await page.selectOption('#rqe', 'MAD');
  await page.fill('#rqp', 'Voltear cada queso una vez al día');
  await page.click('[data-cr="rapido-ok"]');
  await page.waitForFunction(() => /^#poev-poev-mad-00\d$/.test(location.hash));
  await page.evaluate(() => CREAR.adjuntar('POEV-REC-001'));
  await page.setInputFiles('#crf', PNG);
  await page.waitForSelector('#crfs:has-text("Foto lista")');
  await page.click('[data-cr="foto-ok"]');
  await page.waitForSelector('.toast:has-text("No se creó otro documento")');
  await page.goto(E.url + '/#maquinas'); await page.waitForSelector('[data-mq="nueva"]');
  await page.click('[data-mq="nueva"]');
  await page.fill('#mqn', 'Prensa de ejemplo');
  await page.click('[data-mq="crear"]');
  await page.waitForFunction(() => location.hash.startsWith('#maquina-'));
  assert.ok(await page.locator('#bot, #tabs').first().count());
  assert.deepEqual(llamadas, [], 'en la demostración no sale ninguna lectura ni escritura al servidor');
  // aunque algo se escapara, el servidor rechaza la sesión de la demostración
  const cookie = (await ctx.cookies()).map(c => c.name + '=' + c.value).join('; ');
  const r = await fetch(E.url + '/api/db?cols=poev', { headers: { cookie, 'X-Kairoth-Sesion': '~demostracion:demo.editor' } });
  assert.equal(r.status, 401);
  // volver a la empresa: todo igual que antes
  await page.click('#demob [data-demo="salir"]');
  await page.waitForFunction(() => !document.getElementById('demob') && window.APP && APP.ready && APP.me().empresa && APP.me().empresa.nombre !== 'Quesería de Ejemplo (demostración)');
  await page.waitForTimeout(500);
  const despues = await servidor(page);
  assert.deepEqual(despues, antes, 'etapas, documentos, máquinas, fuentes y productos de la empresa real no cambiaron');
  assert.equal(await page.evaluate(() => sessionStorage.getItem('kairoth.demo')), null);
  assert.deepEqual(errores, []);
  await ctx.close();
});

test('guía de 1 minuto: no bloquea, se recorre con teclado, se omite y se vuelve a abrir desde Ayuda', opc, async () => {
  const { page, ctx } = await entrar(E, 'demo.editor');
  await page.click('.gq [data-in="guia"]');
  await page.waitForSelector('#tour:has-text("Guía · 1 de 5")');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'tour-h');
  assert.equal(await page.locator('.nxt.tour-on').count(), 1);
  await page.click('#tour [data-in="tour-sig"]');
  await page.waitForSelector('#tour:has-text("Crear o registrar")');
  assert.equal(await page.locator('.acc [data-cr="abrir"].tour-on').count(), 1);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.getElementById('tour') && !document.querySelector('.gq'));
  assert.equal(await page.evaluate(() => document.activeElement.tagName), 'H1', 'el foco vuelve a la pantalla');
  await page.goto(E.url + '/#guia');
  await page.click('#main [data-in="guia"]');
  await page.waitForFunction(() => location.hash === '#inicio' && document.getElementById('tour'));
  assert.match(await texto(page, '#tour'), /Guía · 1 de 5/i);
  await ctx.close();
  const lec = await entrar(E, 'demo.lector');
  await lec.page.click('.gq [data-in="guia-no"]');
  await lec.page.waitForSelector('.toast:has-text("Más → Ayuda")');
  await lec.page.reload(); await lec.page.waitForSelector('.nxt'); await lec.page.waitForTimeout(400);
  assert.equal(await lec.page.locator('.gq').count(), 0, 'omitir se recuerda');
  await lec.ctx.close();
});

const ANCHOS = [360, 390, 683, 768, 1366, 1920]; // 683 px equivale a 1366 px con zoom del 200 %
async function revisar(page, nombre) {
  for (const w of ANCHOS) {
    await page.setViewportSize({ width: w, height: 800 });
    await page.waitForTimeout(150);
    const r = await page.evaluate(() => {
      const de = document.documentElement, nxt = document.querySelector('.nxt');
      const chicos = [...document.querySelectorAll('.nxt button, .nxt a.btn, .acc button, .acc a.btn, .vsel button, .gq button, .nxt input')]
        .filter(b => b.getClientRects().length).map(b => b.getBoundingClientRect()).filter(b => b.height < 44 || b.width < 44).length;
      return { pagina: de.scrollWidth - de.clientWidth, arriba: nxt.getBoundingClientRect().top, chicos };
    });
    assert.equal(r.pagina, 0, `${nombre} a ${w} px: desplazamiento horizontal de ${r.pagina} px`);
    assert.ok(r.arriba < 800 - 120, `${nombre} a ${w} px: la acción principal queda en la primera pantalla (${r.arriba} px)`);
    assert.equal(r.chicos, 0, `${nombre} a ${w} px: botones de menos de 44 × 44 px`);
    if (CAPTURAS && (w === 360 || w === 1366)) await page.screenshot({ path: path.join(CAPTURAS, `f2-${nombre}-${w}.png`), fullPage: true });
  }
}
test('Inicio de 360 a 1920 px y con zoom del 200 %: sin desplazamiento lateral, acción principal visible, botones de 44 px', opc, async () => {
  for (const [u, n] of [['demo.editor', 'trabajo'], ['demo.lector', 'consulta'], ['ver.aprobador', 'revision']]) {
    const { page, ctx } = await entrar(E, u);
    await revisar(page, n);
    if (u === 'demo.editor') {
      await page.setViewportSize({ width: 360, height: 800 });
      await abrirMenu(page);
      const m = await page.evaluate(() => ({ lado: document.documentElement.scrollWidth - document.documentElement.clientWidth, bajos: [...document.querySelectorAll('#modal .cro')].filter(b => b.getBoundingClientRect().height < 44).length }));
      assert.deepEqual(m, { lado: 0, bajos: 0 }, 'el menú «Crear o registrar» cabe en 360 px');
      if (CAPTURAS) await page.screenshot({ path: path.join(CAPTURAS, 'f2-crear-360.png') });
    }
    await ctx.close();
  }
});

test('el foco automático de un cuadro no saca a la persona del campo donde ya está escribiendo', opc, async () => {
  // en un equipo lento el foco inicial del cuadro llegaba tarde y movía lo escrito al primer campo (lo vieron las pruebas)
  const { page, ctx, errores } = await entrar(E, 'vacia.admin');
  await page.evaluate(() => { document.querySelector('.nxt [data-cr="rapido"]').click(); document.getElementById('rqn').focus(); });
  await page.waitForTimeout(250);
  assert.equal(await page.evaluate(() => document.activeElement.id), 'rqn', 'sigue en el campo que eligió');
  await page.keyboard.type('Recepción');
  assert.equal(await page.inputValue('#rqn'), 'Recepción');
  assert.equal(await page.inputValue('#rqt'), '');
  // al abrir el cuadro sin tocar nada, el foco sí va al primer campo
  await page.click('#modal [data-act="cerrar"]');
  await page.click('.nxt [data-cr="rapido"]');
  await page.waitForTimeout(250);
  assert.equal(await page.evaluate(() => document.activeElement.id), 'rqt');
  assert.deepEqual(errores, []);
  await ctx.close();
});

test('empresa vacía: registrar la primera operación crea la etapa y un borrador, y Inicio pasa a «trabajo iniciado»', opc, async () => {
  const { page, ctx, errores } = await entrar(E, 'vacia.admin');
  await revisar(page, 'vacia');
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.click('.nxt [data-cr="rapido"]');
  assert.equal(await page.locator('#rqe').count(), 0, 'sin etapas no hay lista: se escribe el nombre');
  await page.fill('#rqt', 'Recepción de leche');
  await page.fill('#rqn', 'Recepción');
  await page.fill('#rqp', 'Registrar el número de guía y el proveedor');
  await page.click('[data-cr="rapido-ok"]');
  await page.waitForFunction(() => location.hash === '#poev-poev-rec-001');
  const s = await servidor(page);
  assert.deepEqual(Object.keys(s.etapas), ['REC']);
  assert.equal(s.poev['POEV-REC-001'].pasos[0].accion, 'Registrar el número de guía y el proveedor');
  assert.equal(s.poev['POEV-REC-001'].estado, 'Borrador');
  await page.goto(E.url + '/#inicio');
  await page.waitForSelector('.nxt');
  assert.doesNotMatch(await texto(page, '.nxt'), /¿Qué operación vas a documentar\?/);
  assert.equal(await page.locator('.kpis').count(), 1);
  assert.deepEqual(errores, []);
  await ctx.close();
});

/* ---------- hallazgos de la revisión del pull request #21: cada prueba reproduce el caso que se corrigió ---------- */

test('si otra persona cambia los pasos mientras se elige dónde va la foto, la foto no cae en otro paso', opc, async () => {
  const { page, ctx, errores } = await entrar(E, 'demo.editor');
  const v0 = await page.evaluate(() => APP.db.ver('poev/POEV-REC-001'));
  await page.evaluate(() => CREAR.adjuntar('POEV-REC-001'));
  await page.check('input[name="crw"][value="2"]');
  await page.setInputFiles('#crf', PNG);
  await page.waitForSelector('#crfs:has-text("Foto lista")');
  // mientras tanto otra persona quita el primer paso: el «paso 3» que se eligió ahora es otro
  const otro = await entrar(E, 'demo.admin');
  assert.equal(await otro.page.evaluate(async () => APP.write('poev/POEV-REC-001', { pasos: APP.S().poev['POEV-REC-001'].pasos.slice(1) }, true)), true);
  await otro.ctx.close();
  await page.evaluate(() => APP.db.refrescar());
  await page.waitForFunction(v => APP.db.ver('poev/POEV-REC-001') !== v, v0);
  const antes = (await servidor(page)).poev['POEV-REC-001'];
  await page.click('[data-cr="foto-ok"]');
  await page.waitForSelector('.toast:has-text("Este documento cambió mientras elegías")');
  assert.deepEqual((await servidor(page)).poev['POEV-REC-001'].pasos, antes.pasos, 'no se guardó nada en un paso que la persona no eligió');
  assert.match(await texto(page, '#crfs'), /Foto lista/, 'la foto sigue elegida');
  assert.equal(await page.locator('input[name="crw"]').count(), antes.pasos.length + 2, 'la lista muestra los pasos actuales (más «paso nuevo» y «anexo»)');
  // con la lista al día se elige otra vez y se guarda
  await page.check('input[name="crw"][value="1"]');
  await page.click('[data-cr="foto-ok"]');
  await page.waitForSelector('.toast:has-text("quedó en el paso 2 de POEV-REC-001")');
  const fin = (await servidor(page)).poev['POEV-REC-001'];
  assert.ok(!antes.pasos[1].foto && fin.pasos[1].foto, 'la foto quedó en el paso que se eligió con la lista al día');
  assert.deepEqual(errores, []);
  await ctx.close();
});

test('«Duplicar como base» con doble clic crea un solo borrador', opc, async () => {
  const { page, ctx, errores } = await entrar(E, 'demo.editor', '#poev-poev-pas-001');
  await page.waitForSelector('h1:has-text("Pasteurización de la leche")');
  const n0 = Object.keys((await servidor(page)).poev).length;
  await page.evaluate(() => PRO.duplicar('POEV-PAS-001'));
  await page.fill('#dt', 'Pasteurización de prueba (copia única)');
  await page.locator('[data-pa="dup-ok"]').dblclick();
  await page.waitForFunction(() => /^#poev-poev-pas-\d{3}$/.test(location.hash) && location.hash !== '#poev-poev-pas-001');
  await page.waitForTimeout(800);
  const P = (await servidor(page)).poev;
  assert.equal(Object.keys(P).length, n0 + 1);
  assert.equal(Object.values(P).filter(p => p.titulo === 'Pasteurización de prueba (copia única)').length, 1);
  assert.deepEqual(errores, []);
  await ctx.close();
});

test('al ingresar un proceso, el documento existente que se elige usar queda en la lista del proceso sin modificarlo', opc, async () => {
  const { page, ctx, errores } = await entrar(E, 'demo.admin', '#nuevo-proceso');
  await page.waitForSelector('[data-w="nombre"]');
  await page.fill('[data-w="nombre"]', 'Salado en salmuera');
  await page.selectOption('[data-w="etapa"]', 'SAL');
  await page.click('[data-pa="wnext"]');
  await page.click('[data-pa="wnext"]');
  await page.click('[data-pa="wcreate"]');
  await page.waitForSelector('#modal2 [data-act="dup-abrir"]');
  const usado = await page.getAttribute('#modal2 [data-act="dup-abrir"]', 'data-c');
  const antes = (await servidor(page)).poev[usado];
  await page.locator('#modal2 [data-act="dup-abrir"]').first().click();
  await page.waitForFunction(() => location.hash.startsWith('#puesta-'));
  await page.waitForSelector('.toast:has-text("queda en la lista del proceso")');
  const id = decodeURIComponent(new URL(page.url()).hash.slice('#puesta-'.length));
  const pr = await page.evaluate(i => APP.S().config.procesos.items[i], id);
  assert.deepEqual(pr.usa, [usado], 'el proceso recuerda qué documento existente usa');
  await page.waitForSelector(`#main a[href="#poev-${usado.toLowerCase()}"]`);
  assert.deepEqual((await servidor(page)).poev[usado], antes, 'el documento existente no se modifica (borrar el proceso nunca lo borra)');
  // el cuadro para borrar el proceso avisa que ese documento no se toca
  await page.goto(E.url + '/#borrar');
  await page.click(`[data-bx="proc"][data-id="${id}"]`);
  assert.match(await texto(page, '#modal'), new RegExp(`solo usa \\(${usado}\\) no se tocan`));
  await page.click('#modal [data-act="cerrar"]');
  assert.deepEqual(errores, []);
  await ctx.close();
});

test('la página de resultados muestra todos los resultados y no reescribe la dirección después de salir', opc, async () => {
  const { page, ctx, errores } = await entrar(E, 'ver.editor');
  await page.evaluate(async () => { for (let i = 0; i < 65; i++) await APP.write('poev/POEV-REC-' + (200 + i), { ...APP.blankDoc('REC', 'POEV'), titulo: 'Limpieza ficticia ' + (i + 1) }) });
  await page.goto(E.url + '/#buscar?q=limpieza%20ficticia');
  await page.waitForSelector('#bsr .gsi');
  assert.equal(await page.locator('#bsr a[href^="#poev-poev-rec-2"]').count(), 65, 'los 65 documentos, no solo los primeros 60');
  assert.match(await texto(page, '#bsr'), /65 resultados/);
  // escribir y salir enseguida: lo que quedaba por actualizar no devuelve a la persona a Buscar
  await page.fill('#bsq', 'limpieza ficticia 7');
  await page.evaluate(() => { location.hash = '#procesos' });
  await page.waitForTimeout(500);
  assert.equal(new URL(page.url()).hash, '#procesos');
  assert.equal(await page.locator('#bsq').count(), 0);
  assert.deepEqual(errores, []);
  await ctx.close();
});

test('los procedimientos importados que llegan tarde aparecen en la página aunque se pidieran desde el diálogo', opc, async () => {
  const { page, ctx, errores } = await entrar(E, 'demo.editor');
  // el módulo de procedimientos importados se reemplaza por uno que responde tarde
  // (600 ms, como una red lenta): la persona alcanza a pasar a la página de resultados antes de que llegue la respuesta
  await page.evaluate(() => { window.MRUI = window.MRUI || {}; MRUI.api = () => new Promise(r => setTimeout(() => r({ procesos: [{ id: 'imp-1', codigo: 'REC-IMP-001', nombre: 'Recepción importada ficticia', estado: 'Borrador', etapa: 'REC' }] }), 600)) });
  await page.keyboard.press('/');
  await page.fill('#gsq', 'recepcion');
  await page.click('#gsr [data-gall]'); // hay resultados locales: el enlace está desde el principio
  await page.waitForFunction(() => location.hash === '#buscar?q=recepcion' && document.querySelector('#bsr a[href="#poev-poev-rec-001"]'));
  assert.equal(await page.locator('#bsr a[href="#analizar-imp-1"]').count(), 0, 'la respuesta todavía no llega');
  await page.waitForSelector('#bsr a[href="#analizar-imp-1"]', { timeout: 2500 });
  assert.match(await texto(page, '#bsr'), /REC-IMP-001 · Recepción importada ficticia.*Procedimiento importado/);
  assert.deepEqual(errores, []);
  await ctx.close();
});
