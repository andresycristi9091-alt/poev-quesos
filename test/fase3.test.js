/* Fase 3 (hoja de ruta de docs/ANALISIS_MULTIRUBRO.md): un solo modelo. Datos ficticios. */
const test = require('node:test');
const assert = require('node:assert/strict');
const Estados = require('../public/estados');
const Permisos = require('../public/permisos');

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
