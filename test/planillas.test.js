/* Foto de planillas → día de #detenciones: limpieza de lo que responde la IA, contraste de dos lecturas, reglas al pasar al
   día (rayitas, tina que falta, medianoche, CIP) y las dos puertas del servidor. Datos ficticios. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { montar, cargarApi, llamar, cookieDe } = require('./_db');
const { sembrar, CLAVE } = require('../scripts/semilla');
const P = require('../public/planillas'), D = require('../public/detenciones'), Lib = require('../lib/planillas');

const CFG = D.limpiarConfig({ planta: 'Uno', area: 'Sala', tinas: [{ id: 'Tina_1', cip: 60 }, { id: 'Tina_2', cip: 60 }, { id: 'Tina_3', cip: 240, lineas: true }], productos: [{ cod: 'QUESDURO4V', kg: 1400 }, { cod: 'QUESBLANDO', kg: 1000 }],
  queseros: ['AB', 'CD', 'EF'], equipos: [{ cod: 606, nombre: 'Desapilador_de_Moldes', detalles: ['Sensor', 'Aire'] }, { cod: 606, nombre: 'Pasteurizador', detalles: ['Otra(Comentario)'] }] });
const fila = (n, tina, inicio, termino, extra) => ({ n: String(n), tina, sku: '', inicio, termino, quesero: '', dudas: [], ...extra });
const HOJA = { hoja: 'produccion', giro: 90, fecha: '24/11/26', producciones: [fila(91, '1', '04:03', '0735', { sku: 'QUESDURO4U', quesero: 'Ana Bravo' }), fila(92, '2', '04:40', '08.35'), fila(93, '3', '05 18', '09:34'), fila(94, '1', '08:00', '19:36', { quesero: 'C. Díaz' }), fila(95, '', '20:57', '00:43'), fila(96, '', '21:52', '02:00')] };
const leida = (x, y) => P.combinar(Lib.limpiar(x), y ? Lib.limpiar(y) : null);

test('horas y fechas escritas de varias formas', () => {
  assert.deepEqual(['0735', '7:35', '23 40', '08.35', '24:00', '25:10', '12:75', 'x', ''].map(P.depurarHora), [455, 455, 1420, 515, 0, null, null, null, null]);
  assert.deepEqual(['24/11/26', '24-11-2026', '2026-11-24', '24. 11. 2026', '31/02/26', ''].map(P.depurarFecha), ['2026-11-24', '2026-11-24', '2026-11-24', '2026-11-24', '', '']);
  assert.equal(Lib.limpiar({ hoja: 'rara', producciones: 'no' }).hoja, 'otra');
  assert.deepEqual(Lib.limpiar({ hoja: 'produccion', producciones: [fila(1, '1', '99:99', '07:00')] }).producciones[0].dudas, ['inicio'], 'una hora ilegible queda como duda');
});

test('dos lecturas: donde no coinciden queda la duda con la otra hora', () => {
  const B = JSON.parse(JSON.stringify(HOJA)); B.producciones[3].termino = '19:26'; B.producciones[0].quesero = 'A. Bravo';
  const l = leida(HOJA, B); assert.deepEqual(l.producciones[3].dudas, { termino: '19:26' }); assert.deepEqual(l.producciones[0].dudas, {}, 'el mismo nombre escrito distinto no es duda');
  B.producciones.splice(1, 1); assert.deepEqual(Object.keys(leida(HOJA, B).producciones[1].dudas), ['inicio', 'termino'], 'una fila que vio una sola lectura se confirma');
});

test('al día: rayitas, tina en rotación, iniciales, medianoche y kilos', () => {
  const r = P.aplicar(D, CFG, {}, '2026-11-24', [leida(HOJA, HOJA)]), p = r.dia.prods;
  assert.equal(P.fechaDe([leida(HOJA)]), '2026-11-24');
  assert.deepEqual(p.map(x => [x.n, x.tina, x.prod, x.ini, x.fin, x.kg, x.mq].join(' ')), ['91 Tina_1 QUESDURO4V 243 455 1400 AB', '92 Tina_2 QUESDURO4V 280 515 1400 AB', '93 Tina_3 QUESDURO4V 318 574 1400 AB', '94 Tina_1 QUESDURO4V 480 1176 1400 CD', '95 Tina_2 QUESDURO4V 1257 1483 1400 CD', '96 Tina_3 QUESDURO4V 1312 1560 1400 CD']);
  assert.deepEqual(p[3].dudas, { ini: '', fin: '' }, 'once horas en la tina no es normal'); assert.deepEqual(p[4].dudas, {});
  const rev = D.revision({ '2026-11-24': r.dia }, CFG, '2026-11-24').filter(x => x.nivel === 'duda').map(x => x.t); assert.deepEqual(rev, ['N.º 94 (Tina 1): confirma el llenado, 08:00.', 'N.º 94 (Tina 1): confirma el fin de moldeado, 19:36.']);
  // leer de nuevo no repite: actualiza la misma fila y conserva su id
  const B = JSON.parse(JSON.stringify(HOJA)); B.producciones[3].termino = '11:32'; const r2 = P.aplicar(D, CFG, { '2026-11-24': r.dia }, '2026-11-24', [leida(B, B)]); assert.equal(r2.dia.prods.length, 6); assert.equal(r2.dia.prods[3].id, p[3].id); assert.equal(r2.dia.prods[3].fin, 692); assert.deepEqual(r2.dia.prods[3].dudas, {});
});

test('aseos CIP: cada término va a la producción que cerró; líneas a la tina que las espera', () => {
  const a = (equipo, inicio, termino, nota) => ({ equipo, inicio, termino, nota: nota || '', dudas: [] });
  const cip = leida({ hoja: 'cip', fecha: '24/11/26', aseos: [a('Tina 2', '11:33', '11:39', 'aclarado'), a('CIP 3.2 - Tina N° 2', '00:47', '01:50'), a('tina 3', '02:05', '03:10'), a('Línea desuerado', '04:40', '05:15'), a('Línea moldeadora', '03:20', '04:20')] });
  const r = P.aplicar(D, CFG, {}, '2026-11-24', [leida(HOJA, HOJA), cip]), por = n => r.dia.prods.find(p => p.n === n);
  assert.equal(por('95').lfin, 1550); assert.equal(por('96').lfin, 1630); assert.equal(por('96').lineas, 1755); assert.equal(r.cuenta.cip, 3);
  // primer día: la hoja del día anterior dice cómo cerró
  const ayer = leida({ hoja: 'cip', fecha: '23/11/26', aseos: [a('Tina 1', '23:55', '00:01', 'aclarado'), a('Tina 1', '22:48', '23:48')] });
  const s = P.aplicar(D, CFG, {}, '2026-11-24', [leida(HOJA, HOJA), ayer]); assert.deepEqual(s.dia.previo.Tina_1, { fin: -72, lfin: -12, lineas: null }); assert.ok(s.avisos.some(x => /22:48/.test(x)));
});

test('fallas: equipo parecido, tinas marcadas y sin repetir', () => {
  const f = leida({ hoja: 'fallas', fecha: '24/11/26', fallas: [{ inicio: '15:05', termino: '15:30', equipo: 'Desapilador moldes', descripcion: 'falla de sensor', tinas: ['1', '3'], dudas: [] }, { inicio: '16:00', termino: '16:10', equipo: 'Algo raro', descripcion: 'se trabó', tinas: ['2'], dudas: ['inicio'] }] });
  const r = P.aplicar(D, CFG, {}, '2026-11-24', [f]), [x, y] = r.dia.fallas; assert.deepEqual([x.equipo, x.detalle, x.tinas.join()], ['Desapilador_de_Moldes', 'Sensor', 'Tina_1,Tina_3']);
  assert.equal(y.equipo, ''); assert.equal(y.nota, 'Algo raro: se trabó'); assert.deepEqual(y.dudas, { ini: '' }); assert.equal(P.aplicar(D, CFG, { '2026-11-24': r.dia }, '2026-11-24', [f]).dia.fallas.length, 2);
});

test('el Excel recibe solo los días listos y sin nada por revisar', () => {
  const dia = P.aplicar(D, CFG, {}, '2026-11-24', [leida({ ...HOJA, producciones: HOJA.producciones.filter(x => x.n !== '94') }, null)]).dia, ok = { ...dia, listo: 'x' };
  const t = (x, y) => D.paraExcelDesde({ '2026-11-24': x, '2026-11-25': y }, CFG, '2026-11-24').split('\r\n');
  const a = t(ok, D.limpiarDia({ ...dia, listo: '' }, '2026-11-25')); assert.equal(a[0], 'KAIROTH-DIAS\t1\t1\t1'); assert.equal(a[1], 'X\t20261125'); assert.match(a[2], /^KAIROTH\t1\t20261124/); assert.ok(a.filter(x => x.startsWith('P\t')).length === 5);
  assert.equal(t({ ...ok, prods: ok.prods.map((p, i) => i ? p : { ...p, dudas: { fin: '' } }) }, dia)[0], 'KAIROTH-DIAS\t1\t0\t2', 'con dudas no sale aunque diga listo');
});

test('servidor: lee con la clave gratuita, pasa al modelo liviano si no hay cuota y avisa los motivos', async () => {
  await montar(); const A = cargarApi(); await sembrar(A, llamar, cookieDe);
  const conUsuario = async rol => cookieDe(await llamar(A.auth, { method: 'POST', body: { action: 'login', name: 'demo.' + rol, password: CLAVE } }));
  const api = require('../api/asistente'), antes = { ...process.env }, fetchAntes = globalThis.fetch, jpg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(60)]).toString('base64');
  const planilla = { mime: 'image/jpeg', datos: jpg }, pedir = (cookie, body) => llamar(api, { method: 'POST', cookie, body });
  try {
    delete process.env.GEMINI_API_KEY; delete process.env.GEMINI_MODEL; const ed = await conUsuario('editor'), le = await conUsuario('lector');
    assert.equal((await pedir(ed, { planilla })).statusCode, 503); process.env.GEMINI_API_KEY = 'gratis'; process.env.GEMINI_PAID_API_KEY = 'pago';
    assert.equal((await pedir(le, { planilla })).statusCode, 403); assert.equal((await pedir(ed, { planilla: { mime: 'image/jpeg', datos: 'aG9sYQ==' } })).statusCode, 400);
    const vistos = []; globalThis.fetch = async (url, o) => { vistos.push([String(url), o]); return vistos.length === 1 ? { ok: false, status: 429, json: async () => ({}) } : { ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text: '```json\n' + JSON.stringify(HOJA) + '\n```' }] } }] }) } };
    const r = await pedir(ed, { planilla, pistas: { productos: ['QUESDURO4V'], queseros: ['AB'] } }); assert.equal(r.statusCode, 200); assert.equal(r.body.producciones.length, 6); assert.equal(r.body.giro, 90); assert.equal(r.body.fecha, '2026-11-24');
    assert.match(vistos[1][0], /flash-lite/); assert.equal(vistos[0][1].headers['x-goog-api-key'], 'gratis'); assert.match(vistos[0][1].body, /QUESDURO4V/);
    globalThis.fetch = async () => ({ ok: false, status: 429, json: async () => ({}) }); assert.match((await pedir(ed, { planilla })).body.error, /cuota/);
  } finally { for (const k of ['GEMINI_API_KEY', 'GEMINI_PAID_API_KEY', 'GEMINI_MODEL']) if (k in antes) process.env[k] = antes[k]; else delete process.env[k]; globalThis.fetch = fetchAntes }
});

test('API del Excel: con clave entrega los días listos en texto', async () => {
  await montar(); const A = cargarApi(); await sembrar(A, llamar, cookieDe);
  const sup = cookieDe(await llamar(A.auth, { method: 'POST', body: { action: 'login', name: 'demo.admin', password: CLAVE } })), { token } = (await llamar(A.v1, { method: 'POST', cookie: sup, body: { action: 'crear', nombre: 'Excel' } })).body;
  const pedir = q => llamar(A.v1, { query: { r: 'detenciones', ...q }, headers: { authorization: 'Bearer ' + token } });
  assert.equal((await pedir({})).statusCode, 400); assert.equal((await pedir({ desde: '2026-11-01' })).statusCode, 404, 'sin configurar');
  const { sql } = require('../api/_lib'), [e] = await sql`select emp from api_claves limit 1`, dia = { ...P.aplicar(D, CFG, {}, '2026-11-24', [leida({ ...HOJA, producciones: HOJA.producciones.filter(x => x.n !== '94') }, null)]).dia, listo: 'x' };
  for (const [id, data] of [['detenciones', CFG], ['detenciones-2026-11-24', dia], ['detenciones-2026-11-10', dia]]) await sql`insert into docs(emp, col, id, data) values(${e.emp}, 'config', ${id}, ${JSON.stringify(data)}::jsonb)`;
  const r = await pedir({ desde: '2026-11-20' }); assert.equal(r.statusCode, 200); assert.match(String(r.raw), /^KAIROTH-DIAS\t1\t1\t0\r\nKAIROTH\t1\t20261124\tUno\tSala/);
});
