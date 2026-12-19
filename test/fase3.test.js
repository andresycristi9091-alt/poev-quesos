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

test('historial y lista maestra únicos: el proceso importado queda en la auditoría, en la lista maestra y con la misma forma de historial', async t => {
  const { montar, cargarApi, llamar, cookieDe } = require('./_db');
  const { migrar } = require('../lib/multirubro/migraciones');
  const { catalogos } = require('../lib/multirubro/catalogos');
  const { acceso } = require('../lib/multirubro/repositorio');
  const { crearDAF } = require('./fixtures/daf');
  const { db, sql } = await montar(); t.after(() => db.close());
  const A = cargarApi(); await A.L.ensure(); await migrar(sql, 'up');
  const mr = require('../api/multirubro');
  const CL = 'Clave-de-prueba-77';
  await sql`insert into empresas(id,nombre) values('um','Unificada ficticia')`;
  for (const [name, role] of [['u.ed', 'editor'], ['u.val', 'validador'], ['u.ap', 'aprobador']])
    await sql`insert into users(emp,name,pw,role) values('um',${name},${A.L.hashPw(CL)},${role})`;
  const c = {};
  for (const n of ['u.ed', 'u.val', 'u.ap']) c[n] = cookieDe(await llamar(A.auth, { method: 'POST', body: { action: 'login', name: n, password: CL } }));
  await catalogos(sql, 'um').guardar({ clase: 'etapa', codigo: 'ADQ', nombre: 'Adquisiciones' });
  await sql`insert into blobs(emp,id,mime,data) values('um','demo123','application/octet-stream',decode(${(await crearDAF()).toString('base64')},'base64'))`;
  const autor = acceso(sql, { e: 'um' });
  const a = await autor.analizar({ nombre: 'DAF.docx', blob: 'demo123' });
  const [row] = await autor.confirmar(a.id, [{ indice: 0, tipo: 'FP', etapa: 'ADQ', rubro: 'municipal', productos: [], nombre: 'Compra Ágil' }]);
  const p = await autor.obtener(row.id);
  p.modelo.proceso.objetivo = 'Gestionar solicitudes.'; p.modelo.proceso.alcance = 'Compras ágiles.';
  await autor.guardar(row.id, 0, p.modelo);
  const paso = async (quien, revision, destino, comentario) => {
    const r = await llamar(mr, { method: 'POST', cookie: c[quien], body: { accion: 'transicion', id: row.id, revision, destino, comentario } });
    assert.equal(r.statusCode, 200, JSON.stringify(r.body)); return r.body.cambio;
  };
  await paso('u.ed', 1, 'En validación', 'Lista para validar');
  const r403 = await llamar(mr, { method: 'POST', cookie: c['u.ed'], body: { accion: 'transicion', id: row.id, revision: 2, destino: 'En revisión' } });
  assert.equal(r403.statusCode, 403, 'el editor no valida: el motor de estados lo decide también por la API');
  await paso('u.val', 2, 'En revisión');
  const ok = await paso('u.ap', 3, 'Aprobado');
  assert.equal(ok.anterior, 'En revisión');

  // el registro de auditoría único: los cambios de estado del proceso, con la misma forma que los de un documento
  const aud = await llamar(A.audit, { cookie: c['u.ap'], query: { col: 'multirubro' } });
  const cambios = aud.body.rows.filter(x => x.op === 'update' && x.info && x.info.de);
  assert.deepEqual(cambios.map(x => [x.usr, x.info.de, x.info.estado]).reverse(),
    [['u.ed', 'Borrador', 'En validación'], ['u.val', 'En validación', 'En revisión'], ['u.ap', 'En revisión', 'Aprobado']]);
  assert.equal(cambios.at(-1).info.comentario, 'Lista para validar');

  // un documento aprobado: su historial y el del proceso tienen la misma forma
  await sql`insert into docs(emp,col,id,data) values('um','etapas','ADQ','{"nombre":"Adquisiciones"}') on conflict do nothing`;
  const w = body => llamar(A.db, { method: 'POST', cookie: c['u.ap'], body });
  assert.equal((await w({ path: 'poev/POEV-ADQ-001', op: 'set', data: { titulo: 'Recepción de facturas', etapa: 'ADQ', estado: 'Borrador', pasos: [] } })).statusCode, 200);
  await w({ path: 'poev/POEV-ADQ-001', op: 'update', data: { estado: 'En revisión' } });
  const hd = await llamar(A.audit, { cookie: c['u.ed'], query: { estados: 'poev/POEV-ADQ-001' } });
  const hp = await llamar(A.audit, { cookie: c['u.ed'], query: { estados: 'multirubro/' + row.id } });
  assert.equal(hd.body.flujo, 'documento'); assert.equal(hp.body.flujo, 'proceso');
  for (const h of [hd.body, hp.body]) for (const e of h.eventos) assert.deepEqual(Object.keys(e).sort(), ['anterior', 'comentario', 'estado', 'fecha', 'rol', 'usuario', 'version']);
  assert.deepEqual(hd.body.eventos.map(e => [e.anterior, e.estado]), [['Borrador', 'En revisión'], [null, 'Borrador']]);
  assert.deepEqual(hp.body.versiones.map(v => [v.version, v.firmas.aprobo]), [[1, 'u.ap']]);
  assert.equal((await llamar(A.audit, { cookie: c['u.ed'], query: { estados: 'multirubro/00000000-0000-0000-0000-000000000000' } })).statusCode, 404);
  assert.equal((await llamar(A.audit, { cookie: c['u.ed'], query: { estados: 'config/general' } })).statusCode, 400);

  // lista maestra: el proceso llega con su versión vigente, quién aprobó y cuándo
  const lm = await llamar(mr, { cookie: c['u.ed'], query: { maestra: '1' } });
  const fila = lm.body.procesos.find(x => x.id === row.id);
  assert.equal(fila.estado, 'Aprobado'); assert.equal(fila.vigente, 1); assert.equal(fila.aprobo, 'u.ap'); assert.ok(fila.aprobada);
  assert.equal(fila.nombre, 'Compra Ágil'); assert.equal(fila.etapa, 'ADQ');
});
