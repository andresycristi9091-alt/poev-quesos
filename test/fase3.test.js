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
  assert.deepEqual(d.productos, ['Q1']); assert.deepEqual(d.registros, [{ reg: 'Registro de cambios de bobina' }]);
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

test('productos en lugar de quesos: traducción de nombres antiguos en un solo módulo', () => {
  const C = require('../public/compat');
  assert.equal(C.coleccion('quesos'), 'productos'); assert.equal(C.coleccion('poev'), 'poev');
  const p = { titulo: 'X', quesos: ['A'] };
  assert.deepEqual(C.doc('poev', 'P1', p), { titulo: 'X', productos: ['A'] });
  assert.deepEqual(p, { titulo: 'X', quesos: ['A'] }, 'no modifica el original');
  assert.deepEqual(C.doc('poev/P1/versiones', 'v1', { quesos: [] }), { productos: [] });
  const nuevo = { titulo: 'X', productos: ['A'] };
  assert.equal(C.doc('poev', 'P1', nuevo), nuevo, 'sin nada antiguo devuelve el mismo objeto');
  assert.deepEqual(C.doc('poev', 'P1', { quesos: ['B'], productos: ['A'] }), { productos: ['B'] }, 'una app antigua manda los dos: gana el que editó');
  assert.deepEqual(C.doc('config', 'campos', { queso: [{ k: 'a' }], fuente: [{ k: 'quesos', l: 'P' }, { k: 'por' }] }),
    { producto: [{ k: 'a' }], fuente: [{ k: 'productos', l: 'P' }, { k: 'por' }] });
  assert.deepEqual(C.doc('config', 'procesos', { items: { a: { quesos: ['A'] }, b: { nombre: 'b' } } }), { items: { a: { productos: ['A'] }, b: { nombre: 'b' } } });
  assert.deepEqual(C.antiguo('fuentes', 'F1', { productos: 'A' }), { productos: 'A', quesos: 'A' });
  assert.deepEqual(C.antiguo('config', 'campos', { producto: [] }), { producto: [], queso: [] });
  // el código ya no trae los valores de la quesería
  assert.equal(fs.existsSync(path.join(__dirname, '../api/_legado.js')), false);
  for (const f of ['api/_lib.js', 'api/db.js'])
    assert.doesNotMatch(fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), /ALSUR|require\('\.\/_legado'\)/);
});

test('productos en lugar de quesos: la base se migra una vez y las apps y respaldos anteriores siguen funcionando', async t => {
  const { montar, cargarApi, llamar, cookieDe } = require('./_db');
  const { db, sql } = await montar(); t.after(() => db.close());
  let A = cargarApi(); await A.L.ensure();
  const CL = 'Clave-de-prueba-77';
  await sql`insert into empresas(id,nombre) values('pq','Productos ficticios')`;
  await sql`insert into users(emp,name,pw,role) values('pq','p.admin',${A.L.hashPw(CL)},'admin')`;
  // datos tal como los dejaba la versión anterior
  const J = o => JSON.stringify(o);
  await sql`insert into docs(emp,col,id,data) values
    ('pq','quesos','GAU',${J({ nombre: 'Gauda', orden: 1 })}::jsonb),
    ('pq','poev','POEV-REC-001',${J({ titulo: 'Recepción', estado: 'Borrador', version: 0, quesos: ['GAU'] })}::jsonb),
    ('pq','poev/POEV-REC-001/versiones','v1',${J({ titulo: 'Recepción', estado: 'Obsoleto', version: 1, quesos: ['GAU'] })}::jsonb),
    ('pq','fuentes','F001',${J({ titulo: 'Manual', quesos: 'GAU' })}::jsonb),
    ('pq','config','campos',${J({ queso: [{ k: 'formato', l: 'Formato' }], fuente: [{ k: 'quesos', l: 'Producto(s)' }] })}::jsonb),
    ('pq','config','procesos',${J({ items: { P1: { nombre: 'Línea', quesos: ['GAU'] } } })}::jsonb)`;
  await sql`insert into audit(emp,usr,rol,op,col,did) values('pq','p.admin','admin','create','quesos','GAU')`;
  await sql`delete from kairoth_meta where k = 'productos'`;
  A = cargarApi(); await A.L.ensure();
  const fila = async (col, id) => (await sql`select data from docs where emp='pq' and col=${col} and id=${id}`)[0]?.data;
  assert.deepEqual(await fila('productos', 'GAU'), { nombre: 'Gauda', orden: 1 });
  assert.equal(await fila('quesos', 'GAU'), undefined);
  assert.deepEqual((await fila('poev', 'POEV-REC-001')).productos, ['GAU']);
  assert.equal((await fila('poev', 'POEV-REC-001')).quesos, undefined);
  assert.deepEqual((await fila('poev/POEV-REC-001/versiones', 'v1')).quesos, ['GAU'], 'las versiones archivadas no se reescriben');
  assert.equal((await fila('fuentes', 'F001')).productos, 'GAU');
  assert.deepEqual(await fila('config', 'campos'), { producto: [{ k: 'formato', l: 'Formato' }], fuente: [{ k: 'productos', l: 'Producto(s)' }] });
  assert.deepEqual(await fila('config', 'procesos'), { items: { P1: { nombre: 'Línea', productos: ['GAU'] } } });
  // una segunda instancia no repite nada
  const antes = (await sql`select count(*)::int n from docs where emp='pq'`)[0].n;
  A = cargarApi(); await A.L.ensure();
  assert.equal((await sql`select count(*)::int n from docs where emp='pq'`)[0].n, antes);

  const c = cookieDe(await llamar(A.auth, { method: 'POST', body: { action: 'login', name: 'p.admin', password: CL } }));
  // la app actual
  const g = await llamar(A.db, { query: { cols: 'productos,poev,poev/POEV-REC-001/versiones' }, cookie: c });
  assert.equal(g.statusCode, 200, JSON.stringify(g.body));
  assert.deepEqual(Object.keys(g.body.d.productos), ['GAU']);
  assert.deepEqual(g.body.d['poev/POEV-REC-001/versiones'].v1.productos, ['GAU'], 'la versión archivada se traduce al leer');
  assert.equal(g.body.d.poev['POEV-REC-001'].quesos, undefined);
  // una pestaña abierta antes de la actualización: pide quesos y recibe los dos nombres
  const v = await llamar(A.db, { query: { cols: 'quesos,poev,fuentes' }, cookie: c });
  assert.equal(v.statusCode, 200, JSON.stringify(v.body));
  assert.deepEqual(Object.keys(v.body.d), ['quesos', 'poev', 'fuentes']);
  assert.deepEqual(Object.keys(v.body.d.quesos), ['GAU']);
  assert.deepEqual(v.body.d.poev['POEV-REC-001'].quesos, ['GAU']);
  assert.equal(v.body.d.fuentes.F001.quesos, 'GAU');
  // y escribe con los nombres antiguos (o restaura un respaldo descargado antes)
  const w = (path, data, extra = {}) => llamar(A.db, { method: 'POST', cookie: c, body: { op: 'set', path, data, ...extra } });
  assert.equal((await w('quesos/FRE', { nombre: 'Fresco' })).statusCode, 200);
  assert.deepEqual(await fila('productos', 'FRE'), { nombre: 'Fresco' });
  const doc = { ...v.body.d.poev['POEV-REC-001'], quesos: ['GAU', 'FRE'] };
  assert.equal((await w('poev/POEV-REC-001', doc)).statusCode, 200);
  const guardado = await fila('poev', 'POEV-REC-001');
  assert.deepEqual(guardado.productos, ['GAU', 'FRE'], 'la app antigua editó quesos: ese valor queda');
  assert.equal(guardado.quesos, undefined);
  assert.equal((await w('fuentes/F002', { titulo: 'Respaldo', quesos: 'FRE' }, { restore: true })).statusCode, 200);
  assert.deepEqual(await fila('fuentes', 'F002'), { titulo: 'Respaldo', productos: 'FRE' });
  // el registro: lo escrito antes como quesos aparece al filtrar por productos
  const au = await llamar(A.audit, { query: { col: 'productos' }, cookie: c });
  assert.equal(au.statusCode, 200);
  assert.deepEqual(au.body.rows.map(r => r.col + '/' + r.did).sort(), ['productos/FRE', 'quesos/GAU']);
  const hi = await llamar(A.audit, { query: { doc: 'productos/GAU' }, cookie: c });
  assert.equal(hi.body.rows.length, 1);
});

test('módulos separados de app.js y shim.js: comparar versiones, respaldo y contraseñas se prueban sin navegador', () => {
  const C = require('../public/comparar');
  const L = (t, ...xs) => ({ t, L: xs.map(x => ({ k: x, d: x })) });
  assert.match(C.html([L('Pasos', 'Medir la leche')], [L('Pasos', 'Medir la leche')]), /Sin cambios de contenido/);
  const r = C.html([L('Pasos', 'Medir la temperatura del estanque', 'Registrar')], [L('Pasos', 'Medir la temperatura del tanque', 'Registrar'), L('Seguridad', 'Usar guantes')]);
  assert.match(r, /\+ 1 agregado\(s\).*1 modificado\(s\).*− 0 quitado\(s\)/s);
  assert.match(r, /<del>estanque<\/del>.*<ins>tanque<\/ins>/);
  assert.match(r, /Seguridad <span class="chip okc">nueva<\/span>/);
  assert.match(C.porPalabra('a <b>', 'a <i>'), /&lt;b&gt;/, 'escapa el texto');
  assert.deepEqual(C.lcs([{ k: 1, d: 1 }], [{ k: 2, d: 2 }]).map(o => o.op), ['-', '+']);

  const R = require('../public/respaldo');
  const cols = ['etapas', 'productos', 'poev', 'fuentes', 'config'];
  const viejo = { exportado: '2026-01-02', quesos: { GAU: { nombre: 'Gauda' } }, poev: { 'POEV-1': { titulo: 'X', quesos: ['GAU'], foto: 'f1', pasos: [{ foto: 'f2' }] } },
    versiones: { 'POEV-1': { v1: { quesos: ['GAU'] } } }, config: { campos: { queso: [] } } };
  assert.equal(R.valido(viejo, cols), true); assert.equal(R.valido({ x: 1 }, cols), false);
  assert.deepEqual(R.registros(viejo, cols), [
    ['productos/GAU', { nombre: 'Gauda' }], ['poev/POEV-1', { titulo: 'X', productos: ['GAU'], foto: 'f1', pasos: [{ foto: 'f2' }] }],
    ['config/campos', { producto: [] }], ['poev/POEV-1/versiones/v1', { productos: ['GAU'] }]
  ], 'un respaldo anterior a la Fase 3 se restaura con los nombres de hoy');
  assert.deepEqual([...R.blobIds(viejo)].sort(), ['f1', 'f2']);

  const K = require('../public/claves');
  assert.equal(K.fuerza('').l, 0); assert.equal(K.fuerza('corta').l, 1); assert.equal(K.fuerza('aaaaaaaaaa').l, 1);
  assert.equal(K.fuerza('juanperez99', 'juanperez').t, 'Fácil de adivinar');
  assert.equal(K.fuerza('Larga-Clave-2026!').l, 4);
  assert.match(K.genPw(), /^[A-Za-z0-9]{4}-[A-Za-z0-9]{4}-[A-Za-z0-9]{4}$/);

  // app.js y shim.js los cargan desde index.html y el modo sin conexión los guarda
  const html = fs.readFileSync(path.join(__dirname, '../public/index.html'), 'utf8'), sw = fs.readFileSync(path.join(__dirname, '../public/sw.js'), 'utf8');
  for (const f of ['compat', 'copia-local', 'claves', 'comparar', 'word', 'respaldo']) {
    assert.ok(html.includes(`src="/${f}.js"`), f); assert.ok(sw.includes(`'/${f}.js'`), f);
  }
  assert.ok(html.indexOf('/claves.js') < html.indexOf('/shim.js') && html.indexOf('/respaldo.js') < html.indexOf('/app.js'));
});
