/* Fase 3 (hoja de ruta de docs/ANALISIS_MULTIRUBRO.md): un solo modelo. Datos ficticios. */
const test = require('node:test');
const assert = require('node:assert/strict');
const Estados = require('../public/estados');
const Permisos = require('../public/permisos');
const fs = require('node:fs');
const path = require('node:path');

const P = rol => new Set(Permisos.de(rol));

test('motor de estados único: el documento y el proceso son dos flujos del mismo motor', () => {
  assert.deepEqual(Estados.flujo('documento').estados, ['Borrador', 'En revisión', 'Aprobado', 'Obsoleto']);
  assert.deepEqual(Estados.flujo('proceso').estados, ['Borrador', 'En validación', 'En revisión', 'Aprobado', 'Obsoleto']);
  assert.throws(() => Estados.flujo('otro'), /desconocido/);
  // documento: los mismos permisos que antes (editar mueve entre estados de trabajo; aprobar u obsoleto exige aprobar)
  assert.equal(Estados.permite('documento', 'Borrador', 'En revisión', P('editor')), true);
  assert.equal(Estados.permite('documento', 'En revisión', 'Aprobado', P('editor')), false);
  assert.equal(Estados.permite('documento', null, 'Aprobado', P('aprobador')), true, 'crear aprobado: lo hace un aprobador');
  assert.equal(Estados.permite('documento', 'Pendiente', 'Borrador', P('editor')), true, 'un estado antiguo desconocido no traba el documento');
  assert.equal(Estados.permite('documento', 'Borrador', 'Archivado', P('admin')), false, 'un estado que el flujo no tiene, no');
  // proceso: cada paso con su permiso; el validador solo valida
  assert.equal(Estados.permite('proceso', 'Borrador', 'Aprobado', P('admin')), false, 'el proceso no se salta pasos');
  assert.equal(Estados.permite('proceso', 'En validación', 'En revisión', P('validador')), true);
  assert.equal(Estados.permite('proceso', 'En validación', 'En revisión', P('editor')), false);
  assert.equal(Estados.permite('proceso', 'En revisión', 'Aprobado', P('validador')), false);
  assert.deepEqual(Estados.opciones('proceso', 'Aprobado', P('editor')).map(o => o.accion), ['Crear versión nueva']);
  assert.deepEqual(Estados.opciones('proceso', 'Aprobado', P('aprobador')).map(o => o.a), ['Borrador', 'Obsoleto']);
  // un perfil que quita «validar» a un aprobador ya no valida, en ningún modelo
  const sinValidar = new Set(Permisos.de('aprobador', { permisos: ['doc.editar', 'doc.aprobar'] }));
  assert.equal(Estados.permite('proceso', 'En validación', 'En revisión', sinValidar), false);
});

test('versiones y funciones separadas: la misma regla para los dos flujos', () => {
  for (const f of ['documento', 'proceso']) {
    assert.equal(Estados.abreVersion(f, 'Aprobado', 'Borrador'), true, f);
    assert.equal(Estados.abreVersion(f, 'Obsoleto', 'Borrador'), true, f);
    assert.equal(Estados.abreVersion(f, 'Aprobado', 'Obsoleto'), false, f);
    assert.equal(Estados.abreVersion(f, 'Borrador', 'En revisión'), false, f);
  }
  assert.equal(Estados.abreVersion('documento', 'Aprobado', 'En revisión'), true);
  // documento: se aprueba desde revisión y no lo aprueba quien lo elaboró o envió
  assert.deepEqual(Estados.separacion('documento', 'Borrador', 'Aprobado', 'ana', {}), { motivo: 'orden', previo: 'En revisión' });
  assert.deepEqual(Estados.separacion('documento', 'En revisión', 'Aprobado', 'Ana', { elaboro: ['ana', 'beto'] }), { motivo: 'misma_persona', firma: 'elaboro' });
  assert.equal(Estados.separacion('documento', 'En revisión', 'Aprobado', 'carla', { elaboro: ['ana', null] }), null);
  assert.equal(Estados.separacion('documento', 'Aprobado', 'Aprobado', 'ana', { elaboro: 'ana' }), null, 'corregir la fecha no es un paso nuevo');
  // proceso: quien elaboró no valida; quien elaboró o validó no aprueba
  assert.equal(Estados.separacion('proceso', 'En validación', 'En revisión', 'ana', { elaboro: 'Ana' }).firma, 'elaboro');
  assert.equal(Estados.separacion('proceso', 'En revisión', 'Aprobado', 'val', { elaboro: 'ana', valido: 'val' }).firma, 'valido');
  assert.equal(Estados.separacion('proceso', 'En revisión', 'Aprobado', 'beto', { elaboro: 'ana', valido: 'val' }), null);
  assert.equal(Estados.separacion('proceso', 'Borrador', 'En validación', 'ana', {}), null, 'el primer paso no tiene a quién separar');
});

test('conversión entre modelos: un documento se lee como proceso válido y un proceso vuelve a ser documento', () => {
  const C = require('../public/conversion');
  const { finalizar } = require('../lib/multirubro/modelo');
  const SM = require('../public/salidas-modelo');
  const doc = {
    codigo: 'POEV-ENV-004', titulo: 'Cambio de bobina', etapa: 'ENV', version: 2, quesos: ['Q1'], unidad: 'linea-2',
    sec: { objetivo: { t: 'Cambiar la bobina sin detener la línea más de 5 min.' }, alcance: { t: 'Envasadora 2.' } },
    responsables: [{ rol: 'Operador de envasado', resp: 'Ejecuta' }, { rol: 'Calidad', resp: 'Verifica' }],
    firmas: { aprobo: { n: 'Jefa de turno' } },
    pasos: [
      { accion: 'Detener la envasadora', punto: 'Con el botón de parada', sim: '⚠', control: 'Bloquear antes de abrir' },
      { accion: 'Montar la bobina nueva', sim: '★', control: 'Centrada en el eje', sino: 'Desmontar y volver a montar' },
      { accion: '', punto: '' }
    ],
    registros: [{ reg: 'Registro de cambios de bobina' }]
  };
  const m = C.documentoAModelo(doc, { rubro: 'alimentos' });
  const v = finalizar(structuredClone(m)); // el esquema estricto del multirubro lo acepta
  assert.equal(v.pasos.length, 2, 'un paso vacío no se convierte');
  assert.deepEqual(v.pasos.map(p => p.siguiente), [['p2'], []]);
  assert.equal(v.pasos[0].responsable, 'Operador de envasado', 'sin responsable por paso, el primer rol de la tabla');
  assert.deepEqual(v.pasos[0].riesgos, ['Bloquear antes de abrir']);
  assert.deepEqual(v.pasos[1].controles, ['Centrada en el eje']);
  assert.equal(v.pasos[1].punto_critico, true);
  assert.match(v.pasos[1].descripcion, /Si no resulta: Desmontar/);
  assert.equal(v.proceso.dueno, 'Jefa de turno');
  assert.equal(v.proceso.descripcion, C.PENDIENTE, 'lo que el documento no dice queda pendiente, no se inventa');
  assert.ok(v.trazabilidad.campos_pendientes.includes('proceso.descripcion'));
  assert.deepEqual(v.documentos, [{ nombre: 'Registro de cambios de bobina', tipo: 'registro', paso_origen: 'p2' }]);
  assert.match(SM.bpmn(v), /<bpmn:lane id="Carril_1" name="Operador de envasado">/, 'el mismo BPMN con carriles que los procesos');
  // y de vuelta: lo esencial se conserva
  const d = C.modeloADocumento(v);
  assert.equal(d.titulo, 'Cambio de bobina'); assert.equal(d.etapa, 'ENV');
  assert.equal(d.sec.objetivo.t, doc.sec.objetivo.t); assert.equal(d.sec.descripcion, undefined);
  assert.deepEqual(d.pasos.map(p => p.accion), ['Detener la envasadora', 'Montar la bobina nueva']);
  assert.equal(d.pasos[1].sim, '★'); assert.equal(d.pasos[0].sim, '⚠'); assert.equal(d.pasos[0].riesgo, 'Bloquear antes de abrir');
  assert.deepEqual(d.quesos, ['Q1']); assert.deepEqual(d.registros, [{ reg: 'Registro de cambios de bobina' }]);
  assert.deepEqual(d.responsables.map(r => r.rol), ['Operador de envasado']);
});

test('un solo escritor BPMN: los documentos y los procesos salen del mismo módulo', () => {
  const B = require('../public/bpmn');
  const xml = B.xml({ nombre: 'P & Q', piscinas: [{ id: 'Pool', nombre: 'P & Q', proceso: { id: 'Proc', nombre: 'P & Q' }, bounds: [0, 0, 400, 120],
    carriles: [{ id: 'L1', nombre: 'Área "A"', bounds: [30, 0, 370, 120], nodos: ['S', 'T'] }],
    nodos: [{ id: 'S', tipo: 'start', nombre: 'Inicio', bounds: [40, 40, 36, 36] }, { id: 'T', tipo: 'timer', nombre: 'Esperar', bounds: [120, 40, 36, 36] }],
    flujos: [{ id: 'F1', de: 'S', a: 'T', puntos: [[76, 58], [120, 58]] }] }] });
  const { DOMParser } = require('@xmldom/xmldom');
  const dom = new DOMParser().parseFromString(xml, 'application/xml');
  assert.equal(dom.getElementsByTagName('bpmn:lane')[0].getAttribute('name'), 'Área "A"');
  assert.equal(dom.getElementsByTagName('bpmn:timerEventDefinition').length, 1);
  assert.equal(dom.getElementsByTagName('bpmn:startEvent')[0].getElementsByTagName('bpmn:outgoing')[0].textContent, 'F1');
  assert.match(fs.readFileSync(path.join(__dirname, '../public/flujos.js'), 'utf8'), /window\.Bpmn\.xml/);
  assert.match(fs.readFileSync(path.join(__dirname, '../public/salidas-modelo.js'), 'utf8'), /Bpmn\.xml/);
});
