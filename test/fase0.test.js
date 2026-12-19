/* Fase 0 del análisis multirubro (docs/ANALISIS_MULTIRUBRO.md): riesgos de pérdida de datos y de seguridad, contra un
   Postgres real (PGlite) con los datos ficticios de scripts/semilla.js. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { montar, cargarApi, llamar, cookieDe } = require('./_db');
const { sembrar, CLAVE } = require('../scripts/semilla');

let A, sql, C = {};
const entrar = async (name, headers = {}) => llamar(A.auth, { method: 'POST', headers, body: { action: 'login', name, password: CLAVE } });
const escribir = (quien, body) => llamar(A.db, { method: 'POST', cookie: C[quien], body });

test('preparar: datos ficticios', async () => {
  ({ sql } = await montar());
  A = cargarApi();
  await sembrar(A, llamar, cookieDe);
  for (const n of ['demo.admin', 'demo.editor', 'demo.lector']) C[n] = cookieDe(await entrar(n));
  assert.ok(C['demo.admin'] && C['demo.editor']);
});

test('ficha de máquina: dos guardados sobre la misma versión no se pisan; el segundo recibe 409', async () => {
  const path = 'maquinas/MQ-FASE0';
  const alta = await escribir('demo.editor', { path, op: 'set', data: { nombre: 'Equipo de prueba', obs: [], fuentes: [] }, base: 0 });
  assert.equal(alta.statusCode, 200, JSON.stringify(alta.body));
  const v = alta.body.v;
  const una = await escribir('demo.editor', { path, op: 'update', data: { obs: [{ id: 'a', n: 1, texto: 'primera' }] }, base: v });
  assert.equal(una.statusCode, 200, JSON.stringify(una.body));
  const otra = await escribir('demo.admin', { path, op: 'update', data: { obs: [{ id: 'b', n: 1, texto: 'segunda' }] }, base: v });
  assert.equal(otra.statusCode, 409, 'la segunda persona abrió la versión anterior');
  const [fila] = await sql`select data from docs where col = 'maquinas' and id = 'MQ-FASE0'`;
  assert.deepEqual(fila.data.obs.map(o => o.id), ['a'], 'la observación de la primera persona sigue ahí');
  const reintento = await escribir('demo.admin', { path, op: 'update', data: { obs: [...fila.data.obs, { id: 'b', n: 2, texto: 'segunda' }] }, base: una.body.v });
  assert.equal(reintento.statusCode, 200, 'con la versión vigente sí se guarda');
});

test('ficha de máquina: la comprobación de versión y la escritura son atómicas', async () => {
  const path = 'maquinas/MQ-CARRERA';
  const alta = await escribir('demo.editor', { path, op: 'set', data: { nombre: 'Carrera', obs: [] }, base: 0 });
  const v = alta.body.v;
  const r = await Promise.all([1, 2, 3].map(i => escribir('demo.editor', { path, op: 'update', data: { obs: [{ id: 'o' + i }] }, base: v })));
  assert.equal(r.filter(x => x.statusCode === 200).length, 1, 'solo uno de los guardados simultáneos pasa: ' + r.map(x => x.statusCode));
  assert.ok(r.filter(x => x.statusCode !== 200).every(x => x.statusCode === 409));
});

test('fuentes: crear con base 0 nunca reemplaza una fuente con el mismo código', async () => {
  const path = 'fuentes/F-900';
  const uno = await escribir('demo.editor', { path, op: 'set', data: { titulo: 'Manual de una persona' }, base: 0 });
  assert.equal(uno.statusCode, 200);
  const dos = await escribir('demo.admin', { path, op: 'set', data: { titulo: 'Manual de otra persona' }, base: 0 });
  assert.equal(dos.statusCode, 409, 'el código ya estaba tomado');
  const [f] = await sql`select data from docs where col = 'fuentes' and id = 'F-900'`;
  assert.equal(f.data.titulo, 'Manual de una persona');
});

test('firma: una fecha de aprobación indicada a mano no puede ser futura', () => {
  const r = A.db.firma({ n: 'demo.admin', r: 'admin' }, { estado: 'En revisión' }, { estado: 'Aprobado', fechaAprob: '2999-01-01' }, 'En revisión', 'Aprobado');
  assert.notEqual(r.fix.fechaAprob, '2999-01-01');
  assert.match(r.fix.fechaAprob, /^\d{4}-\d{2}-\d{2}$/);
  const pasada = A.db.firma({ n: 'demo.admin', r: 'admin' }, { estado: 'En revisión' }, { estado: 'Aprobado', fechaAprob: '2020-03-02' }, 'En revisión', 'Aprobado');
  assert.equal(pasada.fix.fechaAprob, '2020-03-02', 'una aprobación en papel ya hecha sí se registra con su fecha');
});

test('funciones separadas: quien elaboró o envió a revisión no aprueba su documento', async () => {
  const doc = estado => ({ titulo: 'Separación de funciones', tipo: 'POEV', estado, pasos: [] });
  const sin = await escribir('demo.admin', { path: 'poev/POEV-SOD-000', op: 'set', data: doc('Borrador') });
  assert.equal(sin.statusCode, 200);
  const directo = await escribir('demo.admin', { path: 'poev/POEV-SOD-000', op: 'set', data: doc('Aprobado'), base: sin.body.v });
  assert.notEqual(directo.body.separacion, true, 'sin la política activa no se aplica');

  const cfg = await escribir('demo.admin', { path: 'config/general', op: 'update', data: { separarFunciones: true } });
  assert.equal(cfg.statusCode, 200);
  // el supervisor elabora y envía su propio documento: no puede aprobarlo
  const b = await escribir('demo.admin', { path: 'poev/POEV-SOD-001', op: 'set', data: doc('Borrador') });
  const sinRevision = await escribir('demo.admin', { path: 'poev/POEV-SOD-001', op: 'set', data: doc('Aprobado'), base: b.body.v });
  assert.equal(sinRevision.statusCode, 403);
  assert.equal(sinRevision.body.separacion, true, 'tiene que pasar por revisión');
  const enviado = await escribir('demo.admin', { path: 'poev/POEV-SOD-001', op: 'set', data: doc('En revisión'), base: b.body.v });
  assert.equal(enviado.statusCode, 200, JSON.stringify(enviado.body));
  const propio = await escribir('demo.admin', { path: 'poev/POEV-SOD-001', op: 'set', data: doc('Aprobado'), base: enviado.body.v });
  assert.equal(propio.statusCode, 403);
  assert.equal(propio.body.separacion, true);
  // lo elabora y envía otra persona: el supervisor sí puede aprobar (aquí lo frenan solo los requisitos del documento)
  const e = await escribir('demo.editor', { path: 'poev/POEV-SOD-002', op: 'set', data: doc('Borrador') });
  const e2 = await escribir('demo.editor', { path: 'poev/POEV-SOD-002', op: 'set', data: doc('En revisión'), base: e.body.v });
  assert.equal(e2.statusCode, 200, JSON.stringify(e2.body));
  const ajeno = await escribir('demo.admin', { path: 'poev/POEV-SOD-002', op: 'set', data: doc('Aprobado'), base: e2.body.v });
  assert.notEqual(ajeno.body.separacion, true, JSON.stringify(ajeno.body));
  await escribir('demo.admin', { path: 'config/general', op: 'update', data: { separarFunciones: false } });
});

test('evaluaciones: se guardan con el id de la persona y las antiguas se completan por su nombre', async () => {
  const equipo = (quien, opts) => llamar(A.equipo, { cookie: C[quien], ...opts });
  const r = await equipo('demo.admin', { method: 'POST', body: { action: 'evaluar', usr: 'DEMO.EDITOR', notas: { calidad: 4 }, visible: true } });
  assert.equal(r.statusCode, 200, JSON.stringify(r.body));
  const [ed] = await sql`select id from users where name = 'demo.editor'`;
  const [ev] = await sql`select usr, usr_id from evaluaciones where id = ${r.body.id}`;
  assert.deepEqual([ev.usr, Number(ev.usr_id)], ['demo.editor', Number(ed.id)]);
  // una evaluación anterior a este cambio (sin id) se completa al iniciar y sigue visible para la persona
  await sql`insert into evaluaciones(emp, usr, autor, periodo, data, visible) select emp, 'Demo.Editor', 'demo.admin', '2025-01', '{"notas":{"plazos":3}}', true from users where name = 'demo.editor'`;
  const api = cargarApi(); await api.L.ensure();
  assert.equal((await sql`select count(*)::int n from evaluaciones where usr_id is null`)[0].n, 0);
  const propias = await equipo('demo.editor', { query: { evaluaciones: 'demo.editor' } });
  assert.equal(propias.statusCode, 200);
  assert.equal(propias.body.rows.length, 2);
  const ajenas = await equipo('demo.lector', { query: { evaluaciones: 'demo.editor' } });
  assert.equal(ajenas.statusCode, 403, 'otra persona no ve las evaluaciones');
  const yo = await equipo('demo.admin', { method: 'POST', body: { action: 'evaluar', usr: 'Demo.Admin', notas: { calidad: 5 } } });
  assert.equal(yo.statusCode, 400, 'nadie se evalúa a sí mismo, aunque cambie mayúsculas');
});

test('QR público: deja de mostrarse al vencer o cuando la versión publicada ya no rige; cuenta lecturas', async () => {
  const sv = require('../api/supervision');
  const [{ emp, id: autor }] = await sql`select emp, id from users where name = 'demo.editor'`;
  const token = 'a'.repeat(32), vencido = 'b'.repeat(32);
  const ficha = (version, extra = {}) => JSON.stringify({ codigo: 'POEV-QR', titulo: 'Ficha QR', version, pasos: [], ...extra });
  await sql`insert into docs(emp, col, id, data) values(${emp}, 'poev', 'POEV-QR', ${JSON.stringify({ titulo: 'Ficha QR', estado: 'Aprobado', version: 1 })}::jsonb)`;
  await sql`insert into sv_productos(emp, clave, autor, token, publicado) values
    (${emp}, 'poev/POEV-QR', ${autor}, ${token}, ${ficha(1)}::jsonb),
    (${emp}, 'poev/POEV-QR-V', ${autor}, ${vencido}, ${ficha(1, { vence: '2020-01-01' })}::jsonb)`;
  await sql`insert into docs(emp, col, id, data) values(${emp}, 'poev', 'POEV-QR-V', ${JSON.stringify({ estado: 'Aprobado', version: 1 })}::jsonb)`;
  const ver = query => llamar(sv, { query });

  const r = await ver({ token });
  assert.equal(r.statusCode, 200, JSON.stringify(r.body));
  await ver({ token, repite: '1' });
  const [uso] = await sql`select lecturas, leida from sv_productos where token = ${token}`;
  assert.equal(uso.lecturas, 1, 'el refresco periódico no cuenta como otra lectura');
  assert.ok(uso.leida);

  const v = await ver({ token: vencido });
  assert.equal(v.statusCode, 410);
  assert.match(v.body.error, /venció/);

  // se aprueba una versión nueva sin volver a publicar: el QR antiguo ya no muestra la versión que dejó de regir
  await sql`update docs set data = data || '{"version":2}'::jsonb where emp = ${emp} and col = 'poev' and id = 'POEV-QR'`;
  assert.equal((await ver({ token })).statusCode, 410);
  // mientras se revisa la versión 2 (borrador), la 1 sigue vigente y el QR que la muestra vuelve a servir
  await sql`update docs set data = data || '{"estado":"Borrador","vigente":{"v":1}}'::jsonb where emp = ${emp} and col = 'poev' and id = 'POEV-QR'`;
  assert.equal((await ver({ token })).statusCode, 200);
  await sql`update docs set data = data || '{"estado":"Obsoleto"}'::jsonb where emp = ${emp} and col = 'poev' and id = 'POEV-QR'`;
  assert.equal((await ver({ token })).statusCode, 410, 'un procedimiento obsoleto no se muestra');
});

test('ip: en Vercel manda la dirección que escribe la plataforma; fuera, la que agregó el proxy más cercano', () => {
  const req = headers => ({ headers, socket: { remoteAddress: '192.0.2.9' } });
  const antes = process.env.VERCEL;
  try {
    delete process.env.VERCEL;
    assert.equal(A.L.ip(req({ 'x-forwarded-for': '6.6.6.6, 203.0.113.5' })), '203.0.113.5', 'la primera la inventa el cliente');
    assert.equal(A.L.ip(req({})), '192.0.2.9');
    process.env.VERCEL = '1';
    assert.equal(A.L.ip(req({ 'x-vercel-forwarded-for': '198.51.100.7', 'x-forwarded-for': '6.6.6.6' })), '198.51.100.7');
    assert.equal(A.L.ip(req({ 'x-real-ip': '198.51.100.8' })), '198.51.100.8');
  } finally { if (antes === undefined) delete process.env.VERCEL; else process.env.VERCEL = antes; }
});

test('límite de peticiones: frena subidas en exceso y la ficha pública por QR', async () => {
  assert.equal(await A.L.frenar('prueba:x', 2, 10), false);
  assert.equal(await A.L.frenar('prueba:x', 2, 10), false);
  assert.equal(await A.L.frenar('prueba:x', 2, 10), true, 'la tercera en la ventana supera el tope de 2');
  const [ed] = await sql`select id from users where name = 'demo.editor'`;
  await sql`insert into limites(k, n, desde) values(${'subir:' + ed.id}, 300, now())`;
  const r = await llamar(A.blob, { method: 'POST', cookie: C['demo.editor'], headers: { 'content-type': 'image/png' }, raw: Buffer.from('x') });
  assert.equal(r.statusCode, 429, JSON.stringify(r.body));
  await sql`delete from limites where k = ${'subir:' + ed.id}`;
  await sql`insert into limites(k, n, desde) values('qr:10.0.0.9', 1200, now())`;
  const q = await llamar(require('../api/supervision'), { query: { token: 'a'.repeat(32) }, headers: { 'x-forwarded-for': '10.0.0.9' } });
  assert.equal(q.statusCode, 429);
});

test('bloqueo de ingreso: si no se pueden contar los intentos fallidos, se rechaza en vez de dejar probar sin tope', async () => {
  await sql`alter table auth_fail rename to auth_fail_fuera`;
  try {
    const r = await llamar(A.auth, { method: 'POST', body: { action: 'login', name: 'demo.editor', password: 'mala' } });
    assert.equal(r.statusCode, 503, JSON.stringify(r.body));
    const ok = await entrar('demo.editor');
    assert.equal(ok.statusCode, 503, 'tampoco entra con la clave correcta mientras el control no funciona');
  } finally { await sql`alter table auth_fail_fuera rename to auth_fail`; }
  assert.equal((await entrar('demo.editor')).statusCode, 200);
});

test('funciones separadas en multirubro: quien elaboró no valida ni aprueba; quien validó no aprueba', async t => {
  const { migrar } = require('../lib/multirubro/migraciones');
  const { catalogos } = require('../lib/multirubro/catalogos');
  const { acceso } = require('../lib/multirubro/repositorio');
  const { crearDAF } = require('./fixtures/daf');
  const m = await montar(); t.after(() => m.db.close());
  await cargarApi().L.ensure(); await migrar(m.sql, 'up');
  await m.sql`insert into empresas(id,nombre) values('sod','Separación')`;
  await m.sql`insert into docs(emp,col,id,data) values('sod','config','general','{"separarFunciones":true}')`;
  const { control } = require('../lib/multirubro/control');
  const quien = (n, r) => control(m.sql, { e: 'sod', n, r });
  const autor = acceso(m.sql, { e: 'sod' });
  await catalogos(m.sql, 'sod').guardar({ clase: 'etapa', codigo: 'ADQ', nombre: 'Adquisiciones' });
  await m.sql`insert into blobs(emp,id,mime,data) values('sod','demo123','application/octet-stream',decode(${(await crearDAF()).toString('base64')},'base64'))`;
  const a = await autor.analizar({ nombre: 'DAF.docx', blob: 'demo123' });
  const [row] = await autor.confirmar(a.id, [{ indice: 0, tipo: 'FP', etapa: 'ADQ', rubro: 'municipal', productos: [], nombre: 'Compra Ágil' }]);
  const p = await autor.obtener(row.id);
  p.modelo.proceso.objetivo = 'Gestionar solicitudes.'; p.modelo.proceso.alcance = 'Compras ágiles.';
  await autor.guardar(row.id, 0, p.modelo);
  const ana = quien('Ana', 'aprobador'), val = quien('Valeria', 'validador'), beto = quien('Beto', 'aprobador');
  await ana.transicion(row.id, 1, 'En validación');
  await assert.rejects(ana.transicion(row.id, 2, 'En revisión'), { status: 403 }, 'Ana elaboró: no valida');
  await val.transicion(row.id, 2, 'En revisión');
  await assert.rejects(ana.transicion(row.id, 3, 'Aprobado'), { status: 403 }, 'Ana elaboró: no aprueba');
  const ok = await beto.transicion(row.id, 3, 'Aprobado');
  assert.equal(ok.estado, 'Aprobado');
  const [v] = (await beto.historial(row.id)).versiones;
  assert.deepEqual([v.firmas.elaboro, v.firmas.valido, v.firmas.aprobo], ['Ana', 'Valeria', 'Beto']);
});
