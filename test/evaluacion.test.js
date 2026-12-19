/* Evaluación común de requisitos (public/evaluacion.js): la usan la ficha, el editor, el diagrama, la lista, Inicio y
   el servidor. Se prueba con los documentos ficticios de scripts/semilla.js. */
const test = require('node:test');
const assert = require('node:assert/strict');
const EV = require('../public/evaluacion');
const { estructura } = require('../public/secciones');
const { docsLacteos, completo, sembrar, CLAVE } = require('../scripts/semilla');
const { montar, cargarApi, llamar, cookieDe } = require('./_db');

const ctx = { secciones: estructura({}, 'POEV'), tablas: EV.tablasDe({}) };
const D = docsLacteos();
const rec = { ...D['POEV-REC-001'], codigo: 'POEV-REC-001' };

test('separa lo que impide enviar, lo que impide aprobar y las sugerencias, sin duplicar', () => {
  const e = EV.evaluar(rec, ctx);
  assert.equal(e.enviar.length, 0, 'un borrador con título y etapa se puede enviar a revisión');
  assert.equal(e.aprobar.length, 24);
  assert.equal(e.sugerencias.length, 4, 'las 4 fotos faltantes son sugerencias, no bloqueos');
  const claves = e.obs.map(o => o.regla + '|' + o.donde.campo);
  assert.equal(new Set(claves).size, claves.length, 'ninguna observación aparece dos veces');
  assert.equal(e.total, new Set([...e.enviar, ...e.aprobar]).size, 'el total cuenta una vez lo que impide ambas cosas');
  assert.equal(e.listo.aprobar, false);
});

test('cada observación dice documento, versión, lugar, motivo, gravedad, acción bloqueada y destino', () => {
  const e = EV.evaluar(rec, ctx);
  for (const o of e.obs) {
    for (const k of ['regla', 'ubic', 'motivo', 'grav', 'accion']) assert.ok(o[k] != null && o[k] !== '', `falta ${k} en ${o.regla}`);
    assert.ok(Array.isArray(o.bloquea), 'bloquea es una lista');
    assert.ok(o.donde && (o.donde.campo || o.donde.ancla), 'tiene destino');
  }
  assert.equal(e.doc, 'POEV-REC-001');
  assert.equal(e.version, 0);
  const p2 = e.aprobar.find(o => o.regla === 'paso_sin_accion');
  assert.deepEqual([p2.ubic, p2.donde.campo, p2.accion], ['Paso 2', 'pasos.1.accion', 'Completar paso 2']);
});

test('un paso vacío no cuenta como «Paso a paso» completo y el ★ sin respuesta no usa una frase genérica', () => {
  const e = EV.evaluar(rec, ctx);
  assert.ok(e.aprobar.some(o => o.regla === 'pcc_sin_criterio' && o.ubic === 'Paso 3'));
  const r = e.aprobar.find(o => o.regla === 'pcc_sin_respuesta');
  assert.ok(r, 'el ★ sin «qué hacer si no cumple» impide aprobar');
  assert.doesNotMatch(JSON.stringify(e), /Detener, corregir y avisar al supervisor/);
});

test('métricas con nombre: secciones con contenido de las obligatorias y pasos con foto', () => {
  const m = EV.metricas(rec, ctx);
  assert.deepEqual([m.secciones.con, m.secciones.total, m.secciones.auto], [4, 17, 7]);
  assert.deepEqual([m.pasos.conFoto, m.pasos.total], [0, 4]);
});

test('datos por validar: 3 en 1 documento, cada uno con su lugar', () => {
  const conDatos = Object.entries(D).map(([c, d]) => [c, EV.marcas(d, ctx)]).filter(x => x[1].length);
  assert.equal(conDatos.length, 1);
  assert.equal(conDatos[0][0], 'POEV-REC-001');
  assert.deepEqual(conDatos[0][1].map(x => x.ubic), ['6. Alcance', 'Paso 4', '14. Parámetros operacionales · fila 1 · Valor objetivo']);
  const fotos = Object.values(D).flatMap(d => d.pasos || []);
  assert.deepEqual([fotos.filter(s => s.foto).length, fotos.length], [0, 6]);
});

test('«No aplica» respeta las secciones que se exigen siempre: el paso a paso sigue bloqueando', () => {
  const sc = ctx.secciones, ps = sc.find(s => s.tabla === 'pasos');
  const d = { ...D['POEV-CUA-001'], codigo: 'POEV-CUA-001', sec: { [ps.id]: { na: true } } };
  const e = EV.evaluar(d, ctx);
  assert.ok(e.aprobar.some(o => o.regla === 'seccion_vacia' && o.donde.sec === ps.id), 'el procedimiento no se puede omitir');
});

test('un documento completo no tiene bloqueos, pero sigue en borrador hasta que alguien lo apruebe', () => {
  const d = { ...completo('PAS', 'Documento ficticio completo', ['Abrir la válvula de entrada']), codigo: 'POEV-PAS-009' };
  const e = EV.evaluar(d, ctx);
  assert.deepEqual([e.enviar.length, e.aprobar.length, e.listo.aprobar], [0, 0, true]);
  assert.equal(d.estado || 'Borrador', 'Borrador');
});

test('el servidor rechaza aprobar con pendientes y acepta un documento completo', async () => {
  const {sql} = await montar();
  const A = cargarApi();
  await sembrar(A, llamar, cookieDe);
  const entrar = async name => cookieDe(await llamar(A.auth, { method: 'POST', body: { action: 'login', name, password: CLAVE } }));
  const admin = await entrar('demo.admin');
  const leer = async () => (await llamar(A.db, { method: 'GET', cookie: admin, query: { cols: 'poev' } })).body;
  const recDb = (await leer()).d.poev['POEV-REC-001'];
  const r = await llamar(A.db, { method: 'POST', cookie: admin, body: { path: 'poev/POEV-REC-001', op: 'set', data: { ...recDb, estado: 'Aprobado' } } });
  assert.equal(r.statusCode, 400);
  assert.match(r.body.error, /No se puede aprobar: 24 pendientes impiden aprobar/);
  assert.equal(r.body.bloqueos.length, 24);
  assert.ok(r.body.bloqueos.some(b => b.campo === 'pasos.1.accion'));
  // Simular un fallo al insertar el archivo de la versión. No puede quedar un
  // original aprobado sin su correspondiente instantánea, ni un producto huérfano.
  const path='poev/POEV-PAS-009';
  const data={ ...completo('PAS', 'Documento ficticio completo', ['Abrir la válvula de entrada']), estado:'Aprobado' };
  await sql`alter table docs add constraint simular_fallo check(col <> 'poev/POEV-PAS-009/versiones')`;
  const log=[],antes=console.error;
  let fallo;
  try{
    console.error=(...args)=>log.push(args);
    fallo=await llamar(A.db,{method:'POST',cookie:admin,body:{path,op:'set',data}});
  }finally{console.error=antes}
  assert.match(JSON.stringify(log),/23514/);
  assert.doesNotMatch(JSON.stringify(log),/Documento ficticio completo|params|insert into|demo-lacteos/);
  assert.equal(fallo.statusCode,500);
  assert.equal((await leer()).d.poev['POEV-PAS-009'],undefined);
  assert.equal((await sql`select clave from sv_productos where clave=${path}`).length,0);
  await sql`alter table docs drop constraint simular_fallo`;
  const borrado=await llamar(A.db,{method:'POST',cookie:admin,body:{path,op:'set',data,base:123}});
  assert.equal(borrado.statusCode,409);
  assert.equal((await leer()).d.poev['POEV-PAS-009'],undefined);
  const ok = await llamar(A.db, { method: 'POST', cookie: admin, body: { path: 'poev/POEV-PAS-009', op: 'set', data: { ...completo('PAS', 'Documento ficticio completo', ['Abrir la válvula de entrada']), estado: 'Aprobado' } } });
  assert.equal(ok.statusCode, 200, JSON.stringify(ok.body));
  const operar=async body=>llamar(A.db,{method:'POST',cookie:admin,body});
  const borrador=await operar({op:'update',path,data:{estado:'Borrador'}});
  assert.equal(borrador.statusCode,200);
  const editado=(await leer()).d.poev['POEV-PAS-009'];
  const renombrar=nuevoCodigo=>operar({op:'rename',path,base:borrador.body.v,nuevoCodigo,data:editado});
  assert.equal((await renombrar('POEV-REC-001')).statusCode,409);
  assert.equal((await renombrar('POEV-PAS-011')).statusCode,200);
  const trasCambio=(await leer()).d.poev;
  assert.equal(trasCambio['POEV-PAS-009'],undefined);
  assert.equal(trasCambio['POEV-PAS-011'].version,2);
  assert.equal(trasCambio['POEV-PAS-011'].vigente.v,1);
  assert.equal((await sql`select id from docs where col='poev/POEV-PAS-011/versiones' and id='v1'`).length,1);
  assert.equal((await sql`select clave from sv_productos where clave='poev/POEV-PAS-011'`).length,1);
  const tarea=(id,t,prev)=>llamar(A.db,{method:'POST',cookie:admin,body:{path:'config/tareas',op:'update',data:{[id]:t},previos:{[id]:prev}}});
  const primera={titulo:'Turno',asignado:''};
  assert.equal((await tarea('ta',primera,null)).statusCode,200);
  assert.equal((await tarea('tb',primera,null)).statusCode,200);
  assert.equal((await tarea('ta',{...primera,asignado:'uno'},primera)).statusCode,200);
  assert.equal((await tarea('ta',{...primera,asignado:'dos'},primera)).statusCode,409);
  assert.equal((await tarea('ta',primera,null)).statusCode,409);
  const actual=await sql`select data from docs where col='config' and id='tareas' and emp='demo-lacteos'`;
  assert.equal(actual[0].data.ta.asignado,'uno');
  assert.deepEqual(actual[0].data.tb,primera);
  const lector = await entrar('demo.lector');
  const no = await llamar(A.db, { method: 'POST', cookie: lector, body: { path: 'poev/POEV-PAS-010', op: 'set', data: completo('PAS', 'x', ['Abrir']) } });
  assert.equal(no.statusCode, 403);
});
