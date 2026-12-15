const test = require('node:test');
const assert = require('node:assert/strict');
const { estructura, faltantes, vacia } = require('../public/secciones');

test('el estándar mantiene sus 24 secciones y excluye las automáticas del control', () => {
  const lista = estructura({}, 'POEV');
  assert.equal(lista.length, 24);
  const doc = { pasos: [{ accion: 'Inspeccionar' }], sec: { objetivo: { t: 'Validar' } } };
  const pendientes = faltantes(doc, lista);
  assert.equal(pendientes.length, 15);
  assert.ok(pendientes.includes('6. Alcance'));
  assert.ok(!pendientes.includes('1. Portada'));
});

test('una estructura propia puede hacer opcional una sección sin cambiar otros tipos', () => {
  const alcance = { id: 'alcance', t: 'Alcance' };
  const config = { default: [alcance], IT: [{ ...alcance, opcional: 1 }] };
  assert.deepEqual(faltantes({}, estructura(config, 'IT')), []);
  assert.deepEqual(faltantes({}, estructura(config, 'POEV')), ['Alcance']);
  assert.equal(vacia({}, config.IT[0]), true);
});

test('la selección en grupo excluye secciones con contenido, automáticas y ya marcadas', () => {
  const doc = {
    sec: { objetivo: { t: '   ' }, alcance: { na: true }, s42: { t: 'Consulta' } },
    pasos: [{ accion: 'Revisar' }], pq: [{ param: 'Tiempo' }]
  };
  const lista = [
    { id: 'objetivo' }, { id: 'alcance' }, { id: '42' },
    { id: 'pasos', tabla: 'pasos' }, { id: 'parametros', tabla: 'parametros' },
    { id: 'firmas', tabla: 'firmas' }
  ];
  assert.deepEqual(lista.filter(s => vacia(doc, s)), [lista[0]]);
});

test('No aplica y los datos de una tabla personalizada satisfacen la obligación', () => {
  const lista = [{ id: 'ensayo', t: 'Ensayo', tabla: 'mediciones' }];
  assert.deepEqual(faltantes({ mediciones: [] }, lista), ['Ensayo']);
  assert.deepEqual(faltantes({ mediciones: [{ valor: '1' }] }, lista), []);
  assert.deepEqual(faltantes({ sec: { ensayo: { na: true } } }, lista), []);
});
