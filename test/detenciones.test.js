/* Detenciones diarias (public/detenciones.js): horas, huecos entre producciones, cierres, fallas y salida al Excel.
   Datos ficticios. */
const test = require('node:test');
const assert = require('node:assert/strict');
const D = require('../public/detenciones');

const CFG = { planta: 'Planta Uno', area: 'Elaboración', tinas: [{ id: 'Tina_1', cip: 60 }, { id: 'Tina_2', cip: 60, lineas: true }], productos: [{ cod: 'QA', nombre: 'Queso A', kg: 1000 }, { cod: 'QB', kg: 1200.5 }] };
const H = t => { const m = D.hora(t); assert.notEqual(m, null, t); return m };
const P = (n, tina, ini, fin, mas) => ({ id: 'p' + n + tina, n: String(n), tina, prod: 'QA', ini: H(ini), fin: D.despues(H(fin), H(ini)), kg: 1000, mq: 'AA', ...mas });
const dia = (fecha, prods, mas) => ({ [fecha]: D.limpiarDia({ fecha, prods, ...mas }, fecha) });
const ver = (dias, fecha, tina, cfg = CFG) => D.generar(dias, cfg, fecha).find(g => g.tina === tina).filas.map(x => `${D.hh(x.ini)}-${D.hFin(x.fin)} ${x.cod}${x.equipo ? ' ' + x.equipo : ''}`);

test('detenciones: horas escritas rápido', () => {
  for (const [t, m] of [['735', 455], ['0735', 455], ['7:35', 455], ['7.35', 455], ['24:43', 1483], ['2443', 1483], ['0', 0], ['7', 420], ['', null], ['0760', null], ['99:00', null], ['hola', null]]) assert.equal(D.hora(t), m, t);
  assert.equal(D.despues(43, 1257), 1483, 'después de medianoche'); assert.equal(D.hh(1483), '00:43'); assert.equal(D.hFin(1440), '24:00');
  assert.equal(D.llenado(12, 1300), 1452, 'la planilla sigue en el día siguiente'); assert.equal(D.llenado(600, 700), 600);
});

test('detenciones: aclarado y espera entre dos producciones', () => {
  const x = dia('2026-03-10', [P(1, 'Tina_1', '0000', '0335'), P(2, 'Tina_1', '0400', '0730', { lfin: H('0745') }), P(3, 'Tina_1', '0750', '1200'), P(4, 'Tina_1', '1203', '2400')]);
  assert.deepEqual(ver(x, '2026-03-10', 'Tina_1'), ['03:35-03:41 501 Aclarado', '03:41-04:00 601', '07:30-07:45 501 Aclarado', '07:45-07:50 601', '12:00-12:03 501 Aclarado']);
});

test('detenciones: el hueco de las 00:00 sale del día anterior y el cierre usa el término real del CIP', () => {
  const x = { ...dia('2026-03-09', [P(1, 'Tina_1', '1900', '2245', { lfin: H('2348') }), P(2, 'Tina_2', '2000', '0102', { lfin: H('2602'), lineas: H('2915') })]), ...dia('2026-03-10', [P(3, 'Tina_1', '0403', '2340'), P(4, 'Tina_2', '0518', '2400')]) };
  assert.deepEqual(ver(x, '2026-03-10', 'Tina_1'), ['00:00-04:03 507', '23:40-24:00 501 CIP Final Diario']);
  assert.deepEqual(ver(x, '2026-03-10', 'Tina_2'), ['01:02-05:15 501 CIP Final Diario', '05:15-05:18 507'], 'con lavado de líneas: hasta el último término');
  assert.deepEqual(ver(x, '2026-03-09', 'Tina_1').slice(-2), ['22:45-23:48 501 CIP Final Diario', '23:48-24:00 507']);
  assert.deepEqual(D.cierres(x, CFG, '2026-03-10').map(c => [c.n, c.tipo, c.ultima]), [['3', 'final', true], ['4', 'final', true]]);
});

test('detenciones: sin día anterior se pide el cierre, y el que se anota sirve', () => {
  const f = '2026-03-10', x = dia(f, [P(3, 'Tina_1', '0403', '0800')]);
  assert.equal(D.generar(x, CFG, f)[0].falta, true); assert.match(D.revision(x, CFG, f).map(r => r.t).join(' '), /No se sabe cuándo terminó/);
  x[f].previo = { Tina_1: { fin: H('2245') - 1440, lfin: H('0010'), lineas: null } };
  assert.deepEqual(ver(x, f, 'Tina_1').slice(0, 2), ['00:00-00:10 501 CIP Final Diario', '00:10-04:03 507']);
});

test('detenciones: hueco muy largo, tipo de lavado elegido y código cambiado a mano', () => {
  const f = '2026-03-10', x = dia(f, [P(1, 'Tina_1', '0000', '0400'), P(2, 'Tina_1', '1400', '1800', { lav: 'tina', lfin: H('1825') }), P(3, 'Tina_1', '1900', '2400')]);
  assert.deepEqual(ver(x, f, 'Tina_1'), ['04:00-05:00 501 CIP Final Diario', '05:00-13:00 302', '13:00-14:00 507', '18:00-18:25 501 Cip Tina', '18:25-19:00 507']);
  assert.match(D.generar(x, CFG, f)[0].filas[1].revisar, /302 o 507/);
  x[f].ajustes = { ['Tina_1|' + H('0500')]: 507 };
  assert.equal(ver(x, f, 'Tina_1')[1], '05:00-13:00 507'); assert.equal(D.generar(x, CFG, f)[0].filas[1].revisar, '', 'lo confirmado ya no se avisa');
});

test('detenciones: una falla le quita tiempo a la espera, no al lavado, y va en cada tina que detuvo', () => {
  const f = '2026-03-10', x = dia(f, [P(1, 'Tina_1', '0000', '1132'), P(2, 'Tina_1', '1217', '2400'), P(3, 'Tina_2', '0000', '2400')], { fallas: [{ id: 'f1', tinas: ['Tina_1', 'Tina_2'], ini: H('1135'), fin: H('1200'), cod: 606, equipo: 'Prensa', detalle: 'Sensor' }] });
  assert.deepEqual(ver(x, f, 'Tina_1'), ['11:32-11:38 501 Aclarado', '11:35-12:00 606 Prensa', '12:00-12:17 601']);
  assert.deepEqual(ver(x, f, 'Tina_2'), ['11:35-12:00 606 Prensa']);
});

test('detenciones: revisión de lo que falta y de lo que no cuadra', () => {
  const f = '2026-03-10', t = x => D.revision(x, CFG, f).filter(r => r.nivel === 'error').map(r => r.t).join(' | ');
  assert.equal(t(dia(f, [P(1, 'Tina_1', '0000', '0400'), P(2, 'Tina_1', '0410', '0800')])), '');
  assert.match(t(dia(f, [P(1, 'Tina_1', '0000', '0400'), P(2, 'Tina_1', '0330', '0800')])), /parte 03:30, antes de que termine la 1/);
  assert.match(t(dia(f, [P(1, 'Tina_1', '0000', '0400', { kg: null, mq: '' })])), /falta los kilos, el maestro quesero/);
  assert.match(t(dia(f, [P(1, 'Tina_1', '0000', '0400'), P(1, 'Tina_2', '0000', '0400')])), /repetido/);
  assert.match(t(dia(f, [P(1, 'Tina_1', '0000', '0400')], { fallas: [{ tinas: ['Tina_1'], ini: 10, fin: 20, cod: 606, equipo: 'X' }] })), /606 de las 00:10: falta el detalle/);
});

test('detenciones: la fila siguiente viene llena', () => {
  const x = { ...dia('2026-03-09', [P(8, 'Tina_1', '1900', '2245')]), ...dia('2026-03-10', []) };
  const s = D.sugerir(x, CFG, '2026-03-10');
  assert.deepEqual([s.n, s.tina, s.prod, s.kg, s.mq], ['9', 'Tina_2', 'QA', 1000, 'AA']);
  assert.equal(D.numeroDe(x, '2026-03-10', 'QB'), '1', 'cada producto lleva su correlativo'); assert.equal(D.numeroDe(x, '2026-04-01', 'QA'), '1', 'y parte de nuevo cada mes');
});

test('detenciones: dos personas en el mismo día no se pisan', () => {
  const d = (...L) => D.limpiarDia({ prods: L }, '2026-03-10'), a = P(1, 'Tina_1', '0000', '0400'), b = P(2, 'Tina_2', '0100', '0500'), c = P(3, 'Tina_1', '0410', '0800');
  const r = D.fusionar(d(a, b), d({ ...a, kg: 900 }, b, c), d({ ...a, mq: 'BB' }));
  assert.deepEqual(r.prods.map(p => [p.n, p.kg, p.mq]), [['1', 900, 'BB'], ['3', 1000, 'AA']], 'junta los dos cambios, respeta lo borrado y suma lo nuevo');
});

test('detenciones: bloques para el Excel', () => {
  const f = '2026-03-31', x = dia(f, [P(1, 'Tina_1', '0000', '1132'), P(2, 'Tina_1', '2100', '0043', { prod: 'QB', kg: 1200, obs: 'con\ttab' })], { fallas: [{ tinas: ['Tina_1'], ini: 700, fin: 720, cod: 401, prog: 60 }] });
  const L = D.bloqueMacro(x, CFG, f).split('\r\n'); assert.equal(L.length, 200, 'las filas vacías borran lo anterior'); assert.ok(L.every(l => l.split('\t').length === 12));
  assert.equal(L[0].trim(), 'KAIROTH\t1\t20260331\tPlanta Uno\tElaboración');
  assert.equal(L[2].trim(), 'P\t2\tTina_1\tQB\t20260331\t1260\t20260401\t43\t1200000\tAA\tcon tab');
  assert.ok(L.some(l => l.startsWith('D\tTina_1\t700\t720\t401\t\t\t\t60')));
  const p = D.bloqueProduccion(x, f).split('\r\n')[1].split('\t'); assert.deepEqual(p.slice(3, 8), ['31-03-2026', '21:00', '01-04-2026', '00:43', '1200']);
  const i = D.bloquesIngreso(x, CFG, f, 'Tina_1'); assert.equal(i.horas.split('\r\n')[0], '11:32\t12:32\t501'); assert.equal(i.detalle.split('\r\n')[0], 'CIP Final Diario\t\t\t\t\t'); assert.equal(i.detalle.split('\r\n').length, 35);
});

test('detenciones: el equipo va solo donde el Excel lo busca', () => {
  const f = '2026-03-10', c = { ...CFG, equipos: [{ cod: 504, nombre: 'Chico a grande' }], codigos: [302, 501, 504, 505, 507, 601, 606, 401].map(cod => ({ cod })) }, F = (cod, equipo) => ({ id: 'f' + cod, tinas: ['Tina_1'], ini: 600, fin: 610, cod, equipo });
  const x = dia(f, [P(1, 'Tina_1', '0000', '0900'), P(2, 'Tina_1', '1100', '2400')], { fallas: [F(505, 'Tablero'), { ...F(504, 'Otro'), ini: 620, fin: 640 }] });
  assert.ok(D.bloqueMacro(x, c, f).split('\r\n').some(l => l.startsWith('D\tTina_1\t600\t610\t505\t\t\tTablero')), 'donde no va, pasa al comentario');
  assert.match(D.revision(x, c, f).map(r => r.t).join(' '), /«Otro» no está en la lista del Excel\. Elige Chico a grande/);
  assert.deepEqual(D.aEspera(D.limpiarConfig(c)).map(k => k.cod), [302, 505, 507, 601], 'una espera no se cambia a un código que exige más datos');
});

test('detenciones: datos raros no rompen nada', () => {
  assert.equal(D.vacia(D.limpiarConfig(null)), true); assert.equal(D.limpiarConfig(null).tinas.length, 3);
  assert.deepEqual(D.diasDe({ detenciones: {}, 'detenciones-2026-03-10': { prods: [null, { ini: 'x' }], fallas: 3 }, 'detenciones-x': {} })['2026-03-10'].prods.length, 2);
  assert.equal(D.generar({}, null, '2026-03-10').length, 3);
});
