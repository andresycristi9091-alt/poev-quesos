/* Procesos en pocos pasos (public/proceso-simple.js): etapas y actividades escritas como lista, etapas vecinas y qué falta. */
const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../public/proceso-simple');

test('actividades: una por línea, con decisiones y tipo según el verbo', () => {
  const { acts } = P.actividades('1. Recibir el camión\n2. Medir la temperatura\n3. ¿Está en rango? Si no: avisar a calidad\n4. Registrar la recepción\nTrasladar a cámara\nMedida de seguridad', []);
  assert.deepEqual(acts, [
    { tipo: 'act', desc: 'Recibir el camión' }, { tipo: 'insp', desc: 'Medir la temperatura' },
    { tipo: 'dec', desc: '¿Está en rango?', no: 'avisar a calidad' }, { tipo: 'doc', desc: 'Registrar la recepción' },
    { tipo: 'trans', desc: 'Trasladar a cámara' }, { tipo: 'act', desc: 'Medida de seguridad' }]);
});

test('actividades: escribir y volver a leer no cambia nada', () => {
  const a = [{ tipo: 'wait', desc: 'Dejar en frío', resp: 'Operador', tiempo: '30', pcc: true }, { tipo: 'dec', desc: '¿pH correcto?', no: 'ajustar', vuelve: '1' }, { tipo: 'dec', desc: 'Acidez en rango', no: 'botar', vuelve: '' }];
  const r = P.actividades(P.textoDe(a), a);
  assert.deepEqual(r.acts, a);
  assert.deepEqual(r.quitadas, []);
});

test('actividades: conserva quién, tiempo y ★ al mover, corregir o quitar; «vuelve a» sigue a su actividad', () => {
  const a = [{ tipo: 'act', desc: 'A', resp: 'Ana' }, { tipo: 'insp', desc: 'Medir pH', pcc: true }, { tipo: 'dec', desc: '¿Bien?', no: 'ajustar', vuelve: '2' }];
  const mov = P.actividades('Nuevo\nA\nMedir pH\n¿Bien? Si no: ajustar', a).acts;
  assert.equal(mov[1].resp, 'Ana');
  assert.equal(mov[2].pcc, true);
  assert.equal(mov[3].vuelve, '3', 'la actividad 2 ahora es la 3');
  const cor = P.actividades('A\nMedir el pH del suero\n¿Bien? Si no: ajustar', a).acts;
  assert.equal(cor[1].pcc, true, 'texto corregido en su lugar');
  const sin = P.actividades('A\n¿Bien?', a);
  assert.equal(sin.acts[1].vuelve, '', 'no apunta a otra actividad');
  assert.equal(sin.acts[1].no, '');
  assert.deepEqual(sin.quitadas.map(x => x.desc), ['Medir pH']);
});

test('etapas: no repite las que existen ni las escritas dos veces, y cada código es único', () => {
  const sugerir = (n, usados) => { let c = n.slice(0, 3).toUpperCase(), i = 2; while (usados.has(c)) c = c.slice(0, 2) + i++; return c };
  const L = P.etapasDe('1) recepcion\n2) Envasado\n3) Envío\nEnvasado\n---', { REC: { nombre: 'Recepción' } }, sugerir);
  assert.deepEqual(L.map(x => [x.nombre, x.id, x.ya]), [['recepcion', 'REC', true], ['Envasado', 'ENV', false], ['Envío', 'EN2', false]].map((x, i) => i === 2 ? ['Envío', L[2].id, false] : x));
  assert.equal(new Set(L.map(x => x.id)).size, 3);
});

test('vecinos: por orden o por lo indicado a mano', () => {
  const E = [{ id: 'A' }, { id: 'B', sig: ['D'] }, { id: 'C' }, { id: 'D', sig: [] }];
  const v = id => { const r = P.vecinos(E, id); return [r.antes.map(x => x.id), r.despues.map(x => x.id)] };
  assert.deepEqual(v('B'), [['A'], ['D']]);
  assert.deepEqual(v('C'), [[], ['D']]);
  assert.deepEqual(v('D'), [['B', 'C'], []]);
  assert.deepEqual(v('X'), [[], []]);
});

test('qué falta: en orden, y el estado solo avanza solo hasta «En levantamiento»', () => {
  assert.equal(P.sigue({}, 0).id, 'act');
  const e = { actividades: [{ desc: 'x' }], resp: 'Ana', entradas: 'Leche' };
  assert.deepEqual(P.sigue(e, 0).falta, ['qué sale']);
  assert.equal(P.sigue({ ...e, salidas: 'Queso' }, 1).id, 'lev');
  assert.equal(P.sigue({ ...e, salidas: 'Queso', lev: 'Validado' }, 0).id, 'doc');
  assert.equal(P.sigue({ ...e, salidas: 'Queso', lev: 'Levantado' }, 1), null);
  assert.equal(P.levAuto({}), 'Por levantar');
  assert.equal(P.levAuto(e), 'En levantamiento');
  assert.equal(P.levAuto({ ...e, lev: 'Validado' }), 'Validado');
});
