/* Fase 6.2: definiciones de los indicadores con datos ficticios. */
const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../public/medicion.js');

const AHORA = Date.parse('2026-12-17T12:00:00Z');
const docs = [
  { codigo: 'A', estado: 'Aprobado', version: 1, etapa: 'REC', cambios: [{ v: 0, fecha: '2026-12-01' }], envioRevision: { ts: '2026-12-05T12:00:00Z' }, aprobacion: { ts: '2026-12-06T12:00:00Z' }, revisiones: [{ v: 1, decision: 'aprobado', ts: '2026-12-06T12:00:00Z' }], pasos: [{ accion: 'Abrir', foto: 'f1' }, { accion: 'Cerrar' }], medicion: { inicio: '2026-12-01T10:00:00Z', primerAvance: '2026-12-01T10:04:00Z' } },
  { codigo: 'B', estado: 'Borrador', version: 1, etapa: 'COC', cambios: [{ v: 0, fecha: '2026-12-02' }], envioRevision: { ts: '2026-12-04T12:00:00Z' }, revisiones: [{ v: 1, decision: 'devuelto', ts: '2026-12-07T12:00:00Z' }], pasos: [{ accion: 'Cargar', foto: 'f2' }], medicion: { inicio: '2026-12-02T10:00:00Z', primerAvance: '2026-12-02T10:10:00Z' } },
  { codigo: 'B', estado: 'Borrador', version: 1, pasos: [{ accion: 'duplicado', foto: 'x' }] },
  { codigo: 'C', estado: 'Obsoleto', version: 1, etapa: 'ENV', pasos: [{ accion: 'Viejo' }] },
];
const etapas = [{ id: 'REC' }, { id: 'COC' }, { id: 'ENV' }, { id: 'LAB', tipo: 'apoyo' }];

test('cada indicador usa su definición, sin obsoletos ni duplicados', () => {
  const R = M.calcular({ docs, etapas, abiertos: [], cap: null, ahora: AHORA });
  assert.equal(R.primerAvance.n, 2); assert.equal(R.primerAvance.valor, 7); // mediana de 4 y 10 minutos
  assert.equal(R.elaboracion.n, 2); assert.equal(M.mostrar(R.elaboracion), '3,1 días'); // mediana de 4,08 y 2,08 días (desde que se abrió el editor)
  assert.equal(R.revision.n, 2); assert.equal(R.revision.valor, 2); // 1 y 3 días
  assert.equal(R.coberturaDoc.n, 3); assert.equal(R.coberturaDoc.num, 1); // solo REC tiene vigente; LAB es de apoyo
  assert.equal(R.coberturaFoto.n, 3); assert.equal(R.coberturaFoto.num, 2); // sin el duplicado ni el obsoleto
  assert.equal(R.primeraVez.n, 2); assert.equal(R.primeraVez.num, 1);
});

test('sin denominador dice «Sin datos suficientes»; sin acceso, la capacitación no se calcula', () => {
  const R = M.calcular({ docs: [], etapas: [], abiertos: [], cap: null, ahora: AHORA });
  for (const k of ['primerAvance', 'elaboracion', 'revision', 'coberturaDoc', 'coberturaFoto', 'primeraVez', 'capacitacion']) assert.equal(M.mostrar(R[k]), 'Sin datos suficientes', k);
  assert.equal(R.capacitacion.acceso, false);
});

test('capacitación al día: el último registro debe autorizar en la versión vigente; antigüedad por tramos', () => {
  const cap = [
    { usr: 'ana', creada: '2026-12-01', data: { codigo: 'A', version: 1, habilitado: true } },
    { usr: 'luis', creada: '2026-12-01', data: { codigo: 'A', version: 1, habilitado: true } },
    { usr: 'luis', creada: '2026-12-10', data: { codigo: 'A', version: 1, habilitado: false } },
    { usr: 'ana', creada: '2026-12-01', data: { codigo: 'C', version: 1, habilitado: true } },
  ];
  const abiertos = [{ desde: '2026-12-15T12:00:00Z', resp: 'ana', etapa: 'REC' }, { desde: '2026-11-30T12:00:00Z', resp: 'ana', etapa: 'COC' }, { desde: '2026-10-01T12:00:00Z', etapa: 'COC' }];
  const R = M.calcular({ docs, etapas, abiertos, cap, ahora: AHORA });
  assert.equal(R.capacitacion.n, 2); assert.equal(R.capacitacion.num, 1); // el obsoleto no cuenta; luis quedó sin autorizar
  assert.deepEqual(R.antiguedad.tramos.map(x => x.n), [1, 1, 1]);
  assert.deepEqual(R.antiguedad.porResp, [['ana', 2], ['Sin responsable', 1]]);
});

test('el período filtra por la fecha del evento medido', () => {
  const R = M.calcular({ docs, etapas, abiertos: [], cap: null, ahora: AHORA, desde: Date.parse('2026-12-05T00:00:00Z') });
  assert.equal(R.elaboracion.n, 1); // solo el envío del 5
  assert.equal(R.primerAvance.n, 0);
});
