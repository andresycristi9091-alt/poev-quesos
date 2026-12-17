/* Supervisión contra un Postgres real (PGlite) con los datos ficticios de demo-equipo (scripts/semilla.js):
   qué puede hacer cada permiso al revisar, que nadie pise las observaciones, el responsable o el plazo con un guardado
   común, presencia en línea, actividad, evaluaciones y aislamiento entre empresas. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { montar, cargarApi, llamar, cookieDe } = require('./_db');
const { sembrar, CLAVE } = require('../scripts/semilla');
const RV = require('../public/revisiones');

let A, sql, C = {};
const entrar = async name => cookieDe(await llamar(A.auth, { method: 'POST', body: { action: 'login', name, password: CLAVE } }));
const rv = (quien, body) => llamar(A.revision, { method: 'POST', cookie: C[quien], body });
const eq = (quien, query = {}) => llamar(A.equipo, { method: 'GET', cookie: C[quien], query });
const eqPost = (quien, body) => llamar(A.equipo, { method: 'POST', cookie: C[quien], body });
const doc = async (c, emp = 'demo-equipo') => (await sql`select data from docs where emp = ${emp} and col = 'poev' and id = ${c}`)[0].data;
const guardar = (quien, path, data) => llamar(A.db, { method: 'POST', cookie: C[quien], body: { path, op: 'set', data } });

test('preparar: datos ficticios con supervisora y dos personas que crean documentos', async () => {
  ({ sql } = await montar());
  A = cargarApi();
  await sembrar(A, llamar, cookieDe);
  for (const n of ['eq.supervisora', 'eq.ana', 'eq.bruno', 'demo.lector', 'ver.admin']) C[n] = await entrar(n);
  const pas = await doc('POEV-PAS-001');
  assert.equal(pas.estado, 'Borrador');
  assert.equal(pas.asignado, 'eq.ana');
  assert.equal(pas.revisiones.length, 1);
  assert.deepEqual(pas.revisiones[0].obs.map(o => o.estado), ['abierta', 'corregida', 'abierta']);
  assert.equal(RV.columna(pas), 'dev');
  assert.equal((await doc('POEV-MAD-001')).asignado, '', 'se puede dejar sin responsable a propósito');
  assert.equal(RV.responsable(await doc('POEV-MAD-001')).usr, '');
  assert.equal(RV.columna(await doc('POEV-PAS-002')), 'rev');
  assert.equal(RV.columna(await doc('POEV-ENV-001')), 'apr');
});

test('quien crea documentos no devuelve, no verifica ni asigna a otros; puede tomar uno sin responsable', async () => {
  const pas2 = 'POEV-PAS-002';
  let r = await rv('eq.ana', { action: 'devolver', codigo: pas2, comentario: 'x', obs: [] });
  assert.equal(r.statusCode, 403);
  r = await rv('eq.ana', { action: 'comentar', codigo: pas2, decision: 'comentario', comentario: 'x' });
  assert.equal(r.statusCode, 403);
  const p = await doc('POEV-PAS-001'), ronda = p.revisiones[0];
  r = await rv('eq.ana', { action: 'verificar', codigo: 'POEV-PAS-001', ronda: ronda.id, obs: ronda.obs[1].id, estado: 'verificada' });
  assert.equal(r.statusCode, 403);
  r = await rv('eq.ana', { action: 'asignar', codigo: pas2, asignado: 'eq.ana' });
  assert.equal(r.statusCode, 403, 'no puede quitarle un documento a otra persona');
  r = await rv('eq.ana', { action: 'asignar', codigo: 'POEV-MAD-001', asignado: 'eq.ana', plazo: '2030-01-01' });
  assert.equal(r.statusCode, 403, 'no fija su propio plazo');
  r = await rv('eq.ana', { action: 'asignar', codigo: 'POEV-MAD-001', asignado: 'eq.ana' });
  assert.equal(r.statusCode, 200, JSON.stringify(r.body));
  assert.equal((await doc('POEV-MAD-001')).asignado, 'eq.ana');
  r = await rv('demo.lector', { action: 'asignar', codigo: 'POEV-REC-001', asignado: 'demo.lector' });
  assert.equal(r.statusCode, 403);
  const [a] = await sql`select usr, op, info from audit where emp = 'demo-equipo' and op = 'asignado' and did = 'POEV-MAD-001' order by id desc limit 1`;
  assert.equal(a.usr, 'eq.ana');
  assert.equal(a.info.asignado, 'eq.ana');
});

test('el supervisor devuelve con observaciones y la persona las corrige; el supervisor verifica', async () => {
  const c = 'POEV-PAS-002';
  let r = await rv('eq.supervisora', { action: 'devolver', codigo: c, comentario: '', obs: [{ texto: '   ' }] });
  assert.equal(r.statusCode, 400, 'sin texto no se devuelve');
  r = await rv('eq.supervisora', { action: 'devolver', codigo: 'POEV-MDE-001', comentario: 'x' });
  assert.equal(r.statusCode, 409, 'solo se devuelve lo que está en revisión');
  r = await rv('eq.supervisora', { action: 'devolver', codigo: c, comentario: 'Revisa el registro diario.', obs: [
    { tipo: 'falta', texto: 'Falta cada cuánto se cambia el papel.', donde: { ubic: 'Paso 1', campo: 'pasos.0.accion' } },
    { tipo: 'inventado', texto: 'Tipo desconocido queda como «corregir».' }] });
  assert.equal(r.statusCode, 200, JSON.stringify(r.body));
  let d = await doc(c);
  assert.equal(d.estado, 'Borrador');
  assert.equal(d.envioRevision, undefined);
  assert.match(d.cambios.at(-1).desc, /^Devuelto con 2 observaciones → Borrador$/);
  assert.equal(d.cambios.at(-1).resp, 'eq.supervisora');
  const ronda = d.revisiones.at(-1);
  assert.equal(ronda.usr, 'eq.supervisora');
  assert.equal(ronda.obs[1].tipo, 'corregir');
  assert.equal(RV.pendientes(d).length, 2);
  r = await rv('eq.supervisora', { action: 'devolver', codigo: c, comentario: 'otra vez' });
  assert.equal(r.statusCode, 409, 'no se devuelve dos veces');
  // Bruno corrige; Ana no puede deshacer lo que marcó Bruno
  r = await rv('eq.bruno', { action: 'responder', codigo: c, ronda: ronda.id, obs: ronda.obs[0].id, estado: 'corregida', texto: 'Agregué: cada turno.' });
  assert.equal(r.statusCode, 200, JSON.stringify(r.body));
  r = await rv('eq.ana', { action: 'responder', codigo: c, ronda: ronda.id, obs: ronda.obs[0].id, estado: 'abierta' });
  assert.equal(r.statusCode, 403);
  r = await rv('eq.supervisora', { action: 'verificar', codigo: c, ronda: ronda.id, obs: ronda.obs[0].id, estado: 'verificada' });
  assert.equal(r.statusCode, 200);
  r = await rv('eq.bruno', { action: 'responder', codigo: c, ronda: ronda.id, obs: ronda.obs[0].id, estado: 'abierta' });
  assert.equal(r.statusCode, 409, 'lo verificado no se reabre desde quien elabora');
  r = await rv('eq.supervisora', { action: 'verificar', codigo: c, ronda: ronda.id, obs: ronda.obs[1].id, estado: 'abierta', texto: 'Sigue faltando.' });
  assert.equal(r.statusCode, 200);
  d = await doc(c);
  const o = d.revisiones.at(-1).obs;
  assert.equal(o[0].estado, 'verificada'); assert.equal(o[0].verif.usr, 'eq.supervisora'); assert.equal(o[0].resp.usr, 'eq.bruno');
  assert.equal(o[1].estado, 'abierta'); assert.equal(o[1].reab.texto, 'Sigue faltando.');
  const ops = (await sql`select op from audit where emp = 'demo-equipo' and did = ${c} order by id`).map(x => x.op);
  for (const op of ['revision_devuelta', 'observacion_corregida', 'observacion_verificada', 'observacion_reabierta']) assert.ok(ops.includes(op), op);
});

test('un guardado común no pisa las observaciones, el responsable ni el plazo', async () => {
  const c = 'POEV-PAS-001', antes = await doc(c);
  let r = await guardar('eq.ana', 'poev/' + c, { ...antes, titulo: 'Pasteurización HTST (v2)', revisiones: [], asignado: 'eq.bruno', plazo: '2030-01-01' });
  assert.equal(r.statusCode, 200, JSON.stringify(r.body));
  let d = await doc(c);
  assert.equal(d.titulo, 'Pasteurización HTST (v2)');
  assert.deepEqual(d.revisiones, antes.revisiones);
  assert.equal(d.asignado, 'eq.ana');
  assert.equal(d.plazo, antes.plazo);
  // sin esos campos (un editor antiguo): tampoco se pierden
  const { revisiones, asignado, plazo, ...resto } = d;
  r = await guardar('eq.ana', 'poev/' + c, resto);
  assert.equal(r.statusCode, 200);
  d = await doc(c);
  assert.equal(d.revisiones.length, 1); assert.equal(d.asignado, 'eq.ana'); assert.equal(d.plazo, antes.plazo);
  // al crear: sin historial inventado, responsable del equipo y plazo solo si lo pone quien supervisa
  const base = { tipo: 'POEV', titulo: 'Nuevo', etapa: 'PAS', estado: 'Borrador', pasos: [], sec: {}, firmas: {}, cambios: [] };
  r = await guardar('eq.ana', 'poev/POEV-PAS-090', { ...base, revisiones: [{ id: 'x', decision: 'aprobado', obs: [] }], asignado: 'alguien.de.afuera', plazo: '2030-01-01' });
  assert.equal(r.statusCode, 200);
  d = await doc('POEV-PAS-090');
  assert.equal(d.revisiones, undefined); assert.equal(d.asignado, 'eq.ana'); assert.equal(d.plazo, undefined);
  r = await guardar('eq.supervisora', 'poev/POEV-PAS-091', { ...base, asignado: 'EQ.BRUNO', plazo: '2030-01-01' });
  d = await doc('POEV-PAS-091');
  assert.equal(d.asignado, 'eq.bruno'); assert.equal(d.plazo, '2030-01-01');
});

test('solo el supervisor cambia los datos de la empresa', async () => {
  const r = await guardar('eq.ana', 'config/empresa', { nombre: 'Otra' });
  assert.equal(r.statusCode, 403);
  assert.match(r.body.error, /supervisor/);
});

test('presencia: quien supervisa ve quién está en línea y en qué pantalla; el resto, solo nombres', async () => {
  const r0 = await llamar(A.db, { method: 'GET', cookie: C['eq.bruno'], query: { cols: 'poev' }, headers: { 'x-kairoth-donde': 'editor:POEV-MDE-001<script>' } });
  assert.equal(r0.statusCode, 200);
  const r = await eq('eq.supervisora');
  assert.equal(r.statusCode, 200);
  const b = r.body.equipo.find(x => x.name === 'eq.bruno');
  assert.equal(b.enLinea, true);
  assert.equal(b.donde, 'editor:POEV-MDE-001script', 'la pantalla se guarda saneada');
  assert.equal(r.body.equipo.find(x => x.name === 'eq.ana').enLinea, false, 'Ana se vio hace 25 minutos');
  assert.ok(r.body.actividad['eq.ana'].total > 0);
  assert.equal(r.body.equipo.length, 3, 'solo la empresa de la sesión');
  const e = await eq('eq.ana');
  assert.equal(e.statusCode, 200);
  assert.deepEqual(Object.keys(e.body.equipo[0]).sort(), ['name', 'role']);
  assert.deepEqual(Object.keys(e.body.actividad), ['eq.ana']);
  const otra = await eq('ver.admin');
  assert.ok(!otra.body.equipo.some(x => x.name.startsWith('eq.')));
  assert.equal((await eq('eq.ana', { persona: 'eq.bruno' })).statusCode, 403);
  const p = await eq('eq.supervisora', { persona: 'eq.ana' });
  assert.ok(p.body.rows.length > 0);
  assert.ok(p.body.rows.every(x => !('ip' in x)), 'sin IP');
});

test('evaluaciones: las registra el supervisor; la persona ve solo las que se le comparten', async () => {
  assert.equal((await eqPost('eq.ana', { action: 'evaluar', usr: 'eq.bruno', notas: { calidad: 3 } })).statusCode, 403);
  assert.equal((await eqPost('eq.supervisora', { action: 'evaluar', usr: 'eq.supervisora', notas: { calidad: 5 } })).statusCode, 400);
  assert.equal((await eqPost('eq.supervisora', { action: 'evaluar', usr: 'ver.editor', notas: { calidad: 5 } })).statusCode, 400, 'no evalúa a otra empresa');
  assert.equal((await eqPost('eq.supervisora', { action: 'evaluar', usr: 'eq.ana', notas: {} })).statusCode, 400, 'algo hay que decir');
  const priv = await eqPost('eq.supervisora', { action: 'evaluar', usr: 'eq.ana', periodo: '2026-11', notas: { calidad: 4, plazos: 9 }, mejorar: 'Responder antes', visible: false, metricas: { total: 3, 'mal-nombre': 1, texto: 'x' } });
  assert.equal(priv.statusCode, 200, JSON.stringify(priv.body));
  const vis = await eqPost('eq.supervisora', { action: 'evaluar', usr: 'eq.ana', periodo: '2026-12', notas: { calidad: 5, autonomia: 4 }, fortalezas: 'Corrige rápido', visible: true });
  assert.equal(vis.statusCode, 200);
  const suyas = await eq('eq.ana', { evaluaciones: 'eq.ana' });
  assert.equal(suyas.body.rows.length, 1);
  assert.equal(suyas.body.rows[0].periodo, '2026-12');
  assert.equal((await eq('eq.ana', { evaluaciones: 'eq.bruno' })).statusCode, 403);
  const todas = await eq('eq.supervisora', { evaluaciones: 'eq.ana' });
  assert.equal(todas.body.rows.length, 2);
  const p = todas.body.rows.find(x => x.periodo === '2026-11');
  assert.deepEqual(p.data.notas, { calidad: 4 }, 'notas fuera de 1–5 no se guardan');
  assert.deepEqual(p.data.metricas, { total: 3 });
  assert.equal((await eqPost('ver.admin', { action: 'evaluacion_borrar', id: priv.body.id })).statusCode, 404, 'otra empresa no la borra');
  assert.equal((await eqPost('eq.supervisora', { action: 'evaluacion_borrar', id: priv.body.id })).statusCode, 200);
  assert.equal((await eq('eq.supervisora', { evaluaciones: 'eq.ana' })).body.rows.length, 1);
  const ops = (await sql`select op from audit where emp = 'demo-equipo' and col = 'equipo'`).map(x => x.op);
  assert.deepEqual(ops.sort(), ['evaluacion_borrada', 'evaluacion_registrada', 'evaluacion_registrada']);
});

test('aislamiento: otra empresa no revisa ni asigna documentos ajenos', async () => {
  let r = await rv('ver.admin', { action: 'devolver', codigo: 'POEV-PAS-001', comentario: 'x' });
  assert.equal(r.statusCode, 404);
  r = await rv('ver.admin', { action: 'asignar', codigo: 'POEV-ENV-001', asignado: 'eq.ana' });
  assert.equal(r.statusCode, 400, 'no se asigna a personas de otra empresa');
  assert.equal((await doc('POEV-PAS-001')).revisiones.length, 1);
});

test('métricas y semáforo: se calculan con lo registrado, sin puntajes', async () => {
  const docs = (await sql`select id, data from docs where emp = 'demo-equipo' and col = 'poev'`).map(x => ({ ...x.data, codigo: x.id }));
  const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago' }).format(new Date());
  const nombres = new Set(['eq.supervisora', 'eq.ana', 'eq.bruno']);
  const b = RV.metricas(docs, 'eq.bruno', { hoy, nombres });
  assert.equal(b.vencidos, 1, 'POEV-MDE-001 venció hace 2 días');
  assert.equal(b.aprobados, 1); assert.equal(b.primera, 0, 'POEV-ENV-001 se aprobó tras una devolución');
  const s = RV.semaforo(b, { ultima: { at: new Date().toISOString() } });
  assert.equal(s.nivel, 'riesgo');
  assert.ok(s.motivos.some(m => /vencido/.test(m)));
  const a = RV.metricas(docs, 'eq.ana', { hoy, nombres });
  assert.equal(a.primera, 1); assert.equal(a.tasaPrimera, 1);
  const todos = RV.metricas(docs, null, { hoy, nombres });
  assert.equal(Object.values(todos.col).reduce((x, y) => x + y, 0), todos.total);
});
