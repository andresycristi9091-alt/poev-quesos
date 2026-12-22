/* Documentos en pocos pasos (public/doc-simple.js): lista de pasos pegada, tareas agrupadas, reparto de fotos y secciones exigidas. */
const test = require('node:test');
const assert = require('node:assert/strict');
const D = require('../public/doc-simple');
const EV = require('../public/evaluacion');
const S = require('../public/secciones');

test('pasos: una línea por paso, sin numeración ni viñetas y sin tocar cantidades', () => {
  assert.deepEqual(D.pasosDe('1. Abrir la válvula\r\n2) Encender el agitador\n\n- Medir  la temperatura\nPaso 4: Registrar\n• Cerrar'),
    ['Abrir la válvula', 'Encender el agitador', 'Medir la temperatura', 'Registrar', 'Cerrar']);
  assert.deepEqual(D.pasosDe('1.5 litros de cuajo\n30 min de reposo\n2 - 4 °C en cámara\nPasos previos\nPaso a paso'),
    ['1.5 litros de cuajo', '30 min de reposo', '2 - 4 °C en cámara', 'Pasos previos', 'Paso a paso'], 'no son numeración');
  assert.deepEqual(D.pasosDe('  \n'), []);
});

test('tareas: agrupa todo lo que impide aprobar, sin perder ni repetir ninguno', () => {
  const ctx = { secciones: S.DEFAULT_SEC };
  const p = { titulo: 'X', etapa: 'REC', sec: { limpieza: { t: 'Enjuagar' } }, pasos: [{ accion: 'Abrir', sim: '★' }, { accion: '', punto: 'algo' }, { accion: 'Medir [PENDIENTE DE VALIDACIÓN]' }], parametros: [{ param: 'pH' }] };
  const ev = EV.evaluar(p, ctx), T = D.tareas(ev.aprobar);
  const todas = T.flatMap(t => t.L);
  assert.equal(todas.length, ev.aprobar.length);
  assert.equal(new Set(todas).size, ev.aprobar.length);
  assert.deepEqual(T.map(t => t.id), ['pasos', 'criticos', 'datos', 'vacias', 'fuente', 'autorizar']);
  const vacio = D.tareas(EV.evaluar({ titulo: 'X', etapa: 'REC' }, ctx).aprobar);
  assert.equal(vacio[0].t, 'Escribir los pasos', 'sin pasos, es lo primero');
  assert.ok(!vacio.find(t => t.id === 'vacias').L.some(o => /paso a paso/i.test(o.ubic)));
  assert.equal(D.tareas([{ regla: 'nueva', donde: {} }])[0].id, 'otras', 'una regla nueva no desaparece');
});

test('fotos: por hora de toma, a los pasos sin foto, y las que sobran quedan sin asignar', () => {
  const f = (n, t) => ({ name: n, lastModified: t });
  const r = D.repartir([f('c', 30), f('a', 10), f('b', 20)], [{}, { foto: 'x' }, {}]);
  assert.deepEqual(r.map(x => [x.f.name, x.paso]), [['a', 0], ['b', 2], ['c', -1]]);
});

test('poner: solo escribe donde ya existe el lugar', () => {
  const d = { pasos: [{ accion: 'a' }], sec: { limpieza: { t: 'x' } } };
  assert.equal(D.poner(d, 'pasos.0.origen', 'autorizado'), true);
  assert.equal(D.poner(d, 'sec.limpieza.fuente', 'F-001'), true);
  assert.equal(d.pasos[0].origen, 'autorizado');
  assert.equal(d.sec.limpieza.fuente, 'F-001');
  assert.equal(D.poner(d, 'pasos.5.origen', 'x'), false);
  assert.equal(D.poner(d, '__proto__.x', 'x'), false);
  assert.equal({}.x, undefined);
});

test('exigir: cambia solo qué es obligatorio; los pasos y lo automático no se tocan', () => {
  const L = D.exigir(S.DEFAULT_SEC, D.ESENCIAL);
  assert.deepEqual(L.map(s => s.id), S.DEFAULT_SEC.map(s => s.id));
  assert.ok(D.ESENCIAL.every(id => !L.find(s => s.id === id).opcional));
  assert.equal(L.find(s => s.id === 'fallas').opcional, 1);
  assert.equal(L.find(s => s.id === 'portada').opcional, undefined);
  assert.ok(!D.exigir(S.DEFAULT_SEC, []).find(s => s.id === 'pasos').opcional);
  assert.equal(D.exigir(L, ['fallas']).find(s => s.id === 'fallas').opcional, undefined);
  assert.equal(S.DEFAULT_SEC.find(s => s.id === 'fallas').opcional, undefined, 'no cambia la plantilla de fábrica');
});
