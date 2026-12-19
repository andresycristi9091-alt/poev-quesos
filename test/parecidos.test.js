/* Fase 2.2: antes de crear un documento se buscan parecidos en la misma empresa (operación, etapa, tipo y producto).
   Solo sugiere: nunca fusiona por compartir nombre ni por estar en la misma etapa. Datos ficticios. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { parecidos, diferencias, similitud } = require('../public/parecidos');

const vacio = p => !(p.pasos || []).length && !Object.keys(p.sec || {}).length;
const DOCS = [
  { codigo: 'POEV-REC-001', titulo: 'Recepción de leche e insumos', etapa: 'REC', tipo: 'POEV', estado: 'Borrador', version: 0, productos: ['GAU'], pasos: [{ accion: 'Registrar el lote' }] },
  { codigo: 'POEV-CUA-001', titulo: 'Cuajado', etapa: 'CUA', tipo: 'POEV', estado: 'Borrador', version: 0, pasos: [] },
  { codigo: 'POEV-PAS-001', titulo: 'Pasteurización de la leche', etapa: 'PAS', tipo: 'POEV', estado: 'Aprobado', version: 1, pasos: [{ accion: 'Encender' }] },
  { codigo: 'POEV-ENV-002', titulo: 'Etiquetado manual', etapa: 'ENV', tipo: 'POEV', estado: 'Obsoleto', version: 1, pasos: [{ accion: 'Pegar' }] }
];
const buscar = n => parecidos(n, DOCS, { vacio, etName: id => ({ REC: 'Recepción', PAS: 'Pasteurización', CUA: 'Cuajado', SAL: 'Salado' })[id] || id });

test('la similitud de títulos ignora tildes, mayúsculas y palabras de relleno', () => {
  assert.equal(similitud('RECEPCION de la Leche', 'Recepción de leche e insumos'), 1);
  assert.equal(similitud('Recepción de leche', 'Recepción de insumos'), 0.5);
  assert.equal(similitud('Procedimiento de', 'Cuajado'), 0, 'solo palabras vacías: no hay con qué comparar');
});

test('mismo nombre en la misma etapa: candidato fuerte con sus razones', () => {
  const [c] = buscar({ titulo: 'Recepción de leche e insumos', etapa: 'REC', tipo: 'POEV', productos: ['GAU'] });
  assert.equal(c.codigo, 'POEV-REC-001');
  assert.equal(c.fuerte, true);
  assert.ok(c.razones.includes('Mismo nombre de operación'));
  assert.ok(c.razones.includes('Misma etapa: REC Recepción'));
});

test('el documento vacío de la etapa se sugiere para llenarlo en vez de crear otro', () => {
  const C = buscar({ titulo: 'Corte de la cuajada', etapa: 'CUA', tipo: 'POEV' });
  assert.equal(C.length, 1);
  assert.equal(C[0].codigo, 'POEV-CUA-001');
  assert.match(C[0].razones[0], /todavía no tiene contenido: conviene llenarlo/);
  assert.equal(C[0].fuerte, false, 'es una sugerencia, no un duplicado seguro');
});

test('otra operación con contenido en la misma etapa no se marca como parecida (nada se fusiona por la etapa)', () => {
  assert.deepEqual(buscar({ titulo: 'Toma de muestras de acidez', etapa: 'REC', tipo: 'POEV' }), []);
});

test('el mismo nombre en otra etapa se avisa, con menos peso y diciendo cuál es', () => {
  const [c] = buscar({ titulo: 'Pasteurización de la leche', etapa: 'SAL', tipo: 'POEV' });
  assert.equal(c.codigo, 'POEV-PAS-001');
  assert.ok(c.puntaje < 1);
  assert.ok(c.razones.includes('Está en otra etapa: PAS Pasteurización'));
});

test('para otros productos baja el puntaje y se explica; los obsoletos no se sugieren', () => {
  const [c] = buscar({ titulo: 'Recepción de leche e insumos', etapa: 'REC', tipo: 'POEV', productos: ['FRE'] });
  assert.equal(c.puntaje, 0.7);
  assert.ok(c.razones.includes('Pero es para otros productos'));
  assert.deepEqual(buscar({ titulo: 'Etiquetado manual', etapa: 'ENV', tipo: 'POEV' }), []);
});

test('«Ver diferencias» compara operación, etapa, tipo, productos, estado y pasos', () => {
  const n = { titulo: 'Recepción de leche', etapa: 'REC', tipo: 'POEV', productos: [], pasos: [{ accion: 'Medir la temperatura' }] };
  const R = diferencias(n, DOCS[0], { etName: () => 'Recepción', qName: q => ({ GAU: 'Gauda' })[q] || q });
  assert.deepEqual(R.map(r => r.campo), ['Operación (título)', 'Etapa', 'Tipo', 'Productos', 'Estado', 'Pasos']);
  assert.equal(R[1].igual, true);
  assert.equal(R[3].existente, 'Gauda');
  assert.equal(R[5].nuevo, '1: Medir la temperatura');
  assert.equal(R[0].igual, false);
});

test('otro tipo de documento con el nombre de la operación dentro no es un duplicado; el mismo título sí se avisa', () => {
  const D = [{ codigo: 'POEV-SAL-001', titulo: 'Salado en salmuera', etapa: 'SAL', tipo: 'POEV', estado: 'Borrador', pasos: [{ accion: 'Sumergir' }] }];
  assert.deepEqual(parecidos({ titulo: 'Checklist de puesta en marcha: Salado en salmuera', etapa: 'SAL', tipo: 'CHK' }, D), []);
  const [c] = parecidos({ titulo: 'Salado en salmuera', etapa: 'SAL', tipo: 'IT' }, D);
  assert.equal(c.codigo, 'POEV-SAL-001');
  assert.ok(c.razones.includes('Es de otro tipo: POEV'));
  assert.equal(parecidos({ titulo: 'Salado en salmuera: operación paso a paso', etapa: 'SAL', tipo: 'POEV' }, D)[0].fuerte, true, 'mismo tipo: el nombre de la operación basta');
});
