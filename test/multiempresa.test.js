/* Kairoth multiempresa contra un Postgres real (PGlite): migración de la base de una sola planta, aislamiento entre
   empresas, tope de accesos, suspensión y órdenes firmadas de la Supersuite. */
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const { montar, cargarApi, llamar, cookieDe } = require('./_db');
const { firmar } = require('../scripts/orden');

const SECRETO = 'secreto-supersuite-de-prueba';
process.env.SUPERSUITE_WEBHOOK_SECRET = SECRETO;
delete process.env.SUPERSUITE_URL; delete process.env.SUPERSUITE_KEY;

let base, A;
const sql = (...a) => base.sql(...a);
let nOrden = 100;
async function orden(tipo, datos = {}, clienteId = null, id) {
  const cuerpo = JSON.stringify({ id: id || ++nOrden, tipo, clienteId, datos, creadaEn: new Date().toISOString(), intento: 1 });
  return llamar(A.ordenes, { method: 'POST', raw: cuerpo, headers: { 'content-type': 'application/json', 'x-supersuite-firma': firmar(SECRETO, cuerpo) } });
}
async function entrar(name, password) {
  const r = await llamar(A.auth, { method: 'POST', body: { action: 'login', name, password } });
  return { r, c: cookieDe(r) };
}
const tokenDe = url => String(url).split('#activar=')[1];

test('migra la base de una sola planta sin perder nada', async () => {
  base = await montar();
  const { db } = base;
  // esquema y datos tal como estaban en producción antes del cambio (IMPLEMENTACION.md + columnas que agregaba ensure)
  await db.exec(`
    create table docs(col text not null, id text not null, data jsonb, updated_at timestamptz default now(), primary key (col, id));
    create table blobs(id text primary key, mime text, data bytea, creado timestamptz default now());
    create table users(id serial primary key, name text unique not null, pw text not null, role text not null default 'editor', sv int not null default 0, last_login timestamptz, prev_login timestamptz, cambiar boolean not null default false);
    create table audit(id bigserial primary key, at timestamptz not null default now(), usr text, rol text, ip text, op text not null, col text, did text, info jsonb);
  `);
  A = cargarApi();
  await sql`insert into users(name, pw, role) values('jefa', ${A.L.hashPw('clave-jefa-2026')}, 'admin'), ('practicante', ${A.L.hashPw('clave-prac-2026')}, 'editor'), ('lectora', ${A.L.hashPw('clave-lect-2026')}, 'lector'), ('aprobador', ${A.L.hashPw('clave-apro-2026')}, 'aprobador')`;
  await sql`insert into docs(col, id, data) values
    ('poev', 'POEV-REC-001', ${JSON.stringify({ titulo: 'Recepción', estado: 'Aprobado', version: 1 })}::jsonb),
    ('etapas', 'REC', ${JSON.stringify({ nombre: 'Recepción de leche' })}::jsonb),
    ('config', 'empresa', ${JSON.stringify({ planta: 'Planta Osorno', aprobN: '' })}::jsonb),
    ('config', 'general', ${JSON.stringify({ lema: 'Nuestro lema propio', sub: '' })}::jsonb)`;
  await sql`insert into blobs(id, mime, data) values('foto1', 'image/png', decode('aG9sYQ==', 'base64'))`;
  await sql`insert into audit(usr, rol, op, col, did) values('jefa', 'admin', 'create', 'poev', 'POEV-REC-001')`;

  // una vista previa de Vercel comparte la base con producción: no migra (producción sigue con el código anterior)
  process.env.VERCEL_ENV = 'preview';
  try {
    await assert.rejects(A.L.ensure(), /solo el despliegue de producción/);
    const [x] = await sql`select to_regclass('kairoth_meta') meta, to_regclass('empresas') emp, (select count(*)::int from information_schema.columns where table_name = 'docs' and column_name = 'emp') col`;
    assert.deepEqual({ ...x }, { meta: null, emp: null, col: 0 }, 'la base queda intacta');
  } finally { delete process.env.VERCEL_ENV }

  process.env.VERCEL_ENV = 'production';
  A = cargarApi();
  try { await A.L.ensure() } finally { delete process.env.VERCEL_ENV }

  const [e] = await sql`select id, nombre, estado, max_usuarios from empresas`;
  assert.deepEqual({ ...e }, { id: 'principal', nombre: 'Empresa principal', estado: 'activa', max_usuarios: 3 }, 'el código ya no trae el nombre de ninguna empresa');
  for (const t of ['docs', 'blobs', 'users', 'audit']) {
    const [x] = await base.db.query(`select count(*)::int n, count(*) filter (where emp = 'principal')::int p from ${t}`).then(r => r.rows);
    assert.equal(x.n, x.p, `${t}: todo queda en la empresa principal`);
  }
  // la migración ya no escribe valores de la quesería: config/empresa queda tal como estaba
  const propia = (await sql`select data from docs where col = 'config' and id = 'empresa'`)[0].data;
  assert.deepEqual(propia, { planta: 'Planta Osorno', aprobN: '' });
  assert.equal((await sql`select count(*)::int n from docs where col = 'config' and id in ('campos', 'guia')`)[0].n, 0);
  // los valores que antes estaban escritos en el código se aplican a mano (scripts/legado-principal.js), sin pisar lo propio
  await require('../scripts/legado-principal').aplicar(base.sql, 'principal');
  assert.equal((await sql`select nombre from empresas where id = 'principal'`)[0].nombre, 'ALSUR SPA');
  const cfg = Object.fromEntries((await sql`select id, data from docs where col = 'config'`).map(r => [r.id, r.data]));
  assert.equal(cfg.empresa.planta, 'Planta Osorno');
  assert.equal(cfg.empresa.nombre, 'ALSUR SPA');
  assert.equal(cfg.empresa.aprobN, '', 'un vacío propio de config/empresa se respeta (antes también ganaba)');
  assert.equal(cfg.general.lema, 'Nuestro lema propio');
  assert.equal(cfg.general.sub, 'Planta de producción · procesos levantados, documentados y estandarizados.', 'un vacío en general usaba el valor por defecto');
  assert.equal(cfg.campos.producto.length, 20);
  assert.equal(cfg.campos.queso, undefined);
  assert.equal(cfg.guia.vocab[0].t, 'Cuajada');
  // llaves primarias por empresa
  const pk = await sql`select conrelid::regclass::text t, pg_get_constraintdef(oid) d from pg_constraint where contype = 'p' and conrelid::regclass::text in ('docs', 'blobs')`;
  assert.deepEqual(Object.fromEntries(pk.map(x => [x.t, x.d])), { docs: 'PRIMARY KEY (emp, col, id)', blobs: 'PRIMARY KEY (emp, id)' });
});

test('la migración no se repite y vuelve a correr sin dañar nada', async () => {
  const antes = await sql`select id, data from docs where col = 'config' order by id`;
  A = cargarApi(); // otra instancia de la función
  await A.L.ensure();
  await sql`delete from kairoth_meta where k = 'multiempresa'`; // aun si la marca se perdiera
  A = cargarApi();
  await A.L.ensure();
  assert.deepEqual((await sql`select id, data from docs where col = 'config' order by id`).map(x => ({ ...x })), antes.map(x => ({ ...x })));
  assert.equal((await sql`select count(*)::int n from empresas`)[0].n, 1);
});

test('los usuarios de siempre siguen entrando y ven sus datos', async () => {
  const { r, c } = await entrar('jefa', 'clave-jefa-2026');
  assert.equal(r.statusCode, 200);
  const g = await llamar(A.auth, { cookie: c });
  assert.equal(g.body.user.empresa.id, 'principal');
  assert.deepEqual(g.body.user.empresa.accesos, { usados: 4, max: 3 });
  const d = await llamar(A.db, { query: { cols: 'poev,etapas' }, cookie: c });
  assert.ok(d.body.d.poev['POEV-REC-001']);
  // ya no existe «crear el primer administrador»
  assert.equal(g.body.setup, false);
  assert.equal((await llamar(A.auth, { method: 'POST', body: { action: 'setup', name: 'x', password: 'otra-clave-larga-1' } })).statusCode, 403);
});

test('una empresa que tenía más de 3 usuarios los conserva, pero no puede sumar más', async () => {
  const { c } = await entrar('jefa', 'clave-jefa-2026');
  const r = await llamar(A.auth, { method: 'POST', cookie: c, body: { action: 'create', name: 'nuevo', password: 'clave-nueva-2026', role: 'editor' } });
  assert.equal(r.statusCode, 403);
  assert.match(r.body.error, /máximo 3/);
});

let emp, adminB, cB;
test('la Supersuite crea una empresa con su administrador y un enlace de activación', async () => {
  const mala = JSON.stringify({ id: 1, tipo: 'ping', clienteId: null, datos: {} });
  assert.equal((await llamar(A.ordenes, { method: 'POST', raw: mala, headers: { 'x-supersuite-firma': firmar('otro', mala) } })).statusCode, 401);
  const vieja = firmar(SECRETO, mala, Math.floor(Date.now() / 1000) - 600);
  assert.equal((await llamar(A.ordenes, { method: 'POST', raw: mala, headers: { 'x-supersuite-firma': vieja } })).statusCode, 401, 'firma de hace más de 5 minutos');
  assert.equal((await orden('ping')).body.mensaje, 'pong');

  const r = await orden('empresa.crear', { razonSocial: 'Panadería Las Rosas', correoDueno: 'Camila@Ejemplo.cl', nombreDueno: 'Camila' }, null, 555);
  assert.equal(r.body.ok, true, r.body.mensaje);
  emp = r.body.datos.empresaId;
  adminB = r.body.datos.usuario;
  assert.equal(adminB, 'camila@ejemplo.cl');
  assert.match(r.body.datos.enlaceActivacion, /^https:\/\/kairoth\.test\/#activar=/);
  assert.match(r.body.mensaje, /#activar=/);

  // reentrega de la misma orden: no crea otra empresa y entrega un enlace nuevo (el anterior deja de servir)
  const r2 = await orden('empresa.crear', { razonSocial: 'Panadería Las Rosas', correoDueno: 'Camila@Ejemplo.cl' }, null, 555);
  assert.equal(r2.body.datos.empresaId, emp);
  assert.equal((await sql`select count(*)::int n from empresas`)[0].n, 2);
  const viejo = tokenDe(r.body.datos.enlaceActivacion), nuevo = tokenDe(r2.body.datos.enlaceActivacion);
  assert.equal((await llamar(A.auth, { method: 'POST', body: { action: 'activar_info', token: viejo } })).statusCode, 400);

  const info = await llamar(A.auth, { method: 'POST', body: { action: 'activar_info', token: nuevo } });
  assert.deepEqual(info.body, { usuario: adminB, empresa: 'Panadería Las Rosas' });
  assert.equal((await llamar(A.auth, { method: 'POST', body: { action: 'activar', token: nuevo, password: '12345678' } })).statusCode, 400, 'clave débil');
  const act = await llamar(A.auth, { method: 'POST', body: { action: 'activar', token: nuevo, password: 'Rosas-pan-2026' } });
  assert.equal(act.statusCode, 200);
  cB = cookieDe(act);
  assert.ok(cB);
  assert.equal((await llamar(A.auth, { method: 'POST', body: { action: 'activar', token: nuevo, password: 'Otra-clave-2026' } })).statusCode, 400, 'el enlace se usa una sola vez');
  const g = await llamar(A.auth, { cookie: cB });
  assert.equal(g.body.user.cambiar, false);
  assert.equal(g.body.user.empresa.nombre, 'Panadería Las Rosas');
  // empresa.crear con un usuario que ya existe en otra empresa: no se crea nada
  const dup = await orden('empresa.crear', { razonSocial: 'Otra', adminUsuario: 'JEFA' });
  assert.equal(dup.body.ok, false);
  assert.match(dup.body.mensaje, /ya existe/);
  assert.equal((await sql`select count(*)::int n from empresas`)[0].n, 2);
});

test('cada empresa ve y modifica solo lo suyo', async () => {
  const { c: cA } = await entrar('jefa', 'clave-jefa-2026');
  // B parte vacía: no ve los documentos, etapas ni configuración de la principal
  const d = await llamar(A.db, { query: { cols: 'poev,etapas,config' }, cookie: cB });
  assert.deepEqual(d.body.d, { poev: {}, etapas: {}, config: {} });
  // mismo código de documento en ambas empresas, sin chocar
  const w = await llamar(A.db, { method: 'POST', cookie: cB, body: { op: 'set', path: 'poev/POEV-REC-001', data: { titulo: 'Recepción de harina' } } });
  assert.equal(w.statusCode, 200, JSON.stringify(w.body));
  await llamar(A.db, { method: 'POST', cookie: cB, body: { op: 'set', path: 'config/empresa', data: { nombre: 'Panadería Las Rosas' } } });
  const a = await llamar(A.db, { query: { cols: 'poev,config' }, cookie: cA });
  assert.equal(a.body.d.poev['POEV-REC-001'].titulo, 'Recepción');
  assert.equal(a.body.d.config.empresa.nombre, 'ALSUR SPA');
  // fichas de máquinas: se guardan por empresa como el resto
  const mq = await llamar(A.db, { method: 'POST', cookie: cB, body: { op: 'set', path: 'maquinas/ENVASADORA-1', data: { nombre: 'Envasadora 1', obs: [{ id: 'o1', tipo: 'error', codigo: 'E12', texto: 'Se detuvo' }] } } });
  assert.equal(mq.statusCode, 200, JSON.stringify(mq.body));
  assert.equal((await llamar(A.db, { query: { cols: 'maquinas' }, cookie: cB })).body.d.maquinas['ENVASADORA-1'].obs[0].codigo, 'E12');
  assert.deepEqual((await llamar(A.db, { query: { cols: 'maquinas' }, cookie: cA })).body.d.maquinas, {});
  await llamar(A.db, { method: 'POST', cookie: cB, body: { op: 'delete', path: 'maquinas/ENVASADORA-1' } });
  // borrar en B no toca A, y el borrado incremental tampoco se cuela entre empresas
  const t0 = a.body.t;
  await llamar(A.db, { method: 'POST', cookie: cB, body: { op: 'delete', path: 'poev/POEV-REC-001' } });
  assert.ok((await sql`select 1 from docs where emp = 'principal' and col = 'poev' and id = 'POEV-REC-001'`).length);
  const inc = await llamar(A.db, { query: { cols: 'poev', since: String(t0) }, cookie: cA });
  assert.deepEqual(inc.body.del, {});
  // archivos: B no puede leer una foto de A aunque conozca su id
  assert.equal((await llamar(A.blob, { query: { id: 'foto1' }, cookie: cB })).statusCode, 404);
  assert.equal((await llamar(A.blob, { query: { id: 'foto1' }, cookie: cA })).statusCode, 200);
  // auditoría: B solo ve sus eventos
  const au = await llamar(A.audit, { query: {}, cookie: cB });
  assert.ok(au.body.rows.length > 0);
  assert.ok(au.body.rows.every(x => !['jefa', 'practicante'].includes(x.usr)));
  assert.ok(!au.body.users.includes('jefa'));
  assert.deepEqual((await llamar(A.audit, { query: { doc: 'poev/POEV-REC-001' }, cookie: cA })).body.rows.map(x => x.usr), ['jefa'], 'el historial de A no muestra lo que hizo B con el mismo código');
  // el administrador de B no puede tocar usuarios de A
  for (const action of ['role', 'delete', 'reset']) {
    const r = await llamar(A.auth, { method: 'POST', cookie: cB, body: { action, name: 'practicante', role: 'lector', password: 'clave-nueva-2026' } });
    assert.equal(r.statusCode, 404, action);
  }
  assert.deepEqual((await llamar(A.auth, { method: 'POST', cookie: cB, body: { action: 'list' } })).body.users.map(x => x.name), [adminB]);
  // estado del sistema: solo el espacio de su empresa
  const st = await llamar(A.blob, { query: { estado: '1' }, cookie: cB });
  assert.equal(st.body.archivos.n, 0);
  assert.equal(st.body.empresa, true);
});

test('una pestaña que quedó con otra sesión no lee ni guarda en la empresa de la cookie actual', async () => {
  const { c: cA } = await entrar('jefa', 'clave-jefa-2026');
  const deA = { 'x-kairoth-sesion': 'principal:jefa' }, deB = { 'x-kairoth-sesion': emp + ':' + encodeURIComponent(adminB) };
  // la cookie ahora es de B (alguien activó otra cuenta en otra pestaña), pero esta pestaña se abrió como jefa de la principal
  assert.equal((await llamar(A.db, { query: { cols: 'poev' }, cookie: cB, headers: deA })).statusCode, 401);
  const w = await llamar(A.db, { method: 'POST', cookie: cB, headers: deA, body: { op: 'set', path: 'poev/POEV-TAB-001', data: { titulo: 'Escrito desde la pestaña vieja' } } });
  assert.equal(w.statusCode, 401);
  assert.equal((await sql`select count(*)::int n from docs where id = 'POEV-TAB-001'`)[0].n, 0, 'no se guardó en ninguna empresa');
  assert.equal((await llamar(A.blob, { method: 'POST', cookie: cB, headers: deA, raw: 'x' })).statusCode, 401);
  assert.equal((await llamar(A.audit, { query: {}, cookie: cB, headers: deA })).statusCode, 401);
  // con la sesión que corresponde (o sin cabecera, como los clientes antiguos) todo sigue igual
  assert.equal((await llamar(A.db, { query: { cols: 'poev' }, cookie: cB, headers: deB })).statusCode, 200);
  assert.equal((await llamar(A.db, { query: { cols: 'poev' }, cookie: cA, headers: deA })).statusCode, 200);
  assert.equal((await llamar(A.db, { query: { cols: 'poev' }, cookie: cA })).statusCode, 200);
  // fotos: la URL lleva la empresa (/_blob/<empresa>/<id>) y debe ser la de la sesión
  assert.equal((await llamar(A.blob, { query: { id: 'foto1', e: 'principal' }, cookie: cA })).statusCode, 200);
  assert.equal((await llamar(A.blob, { query: { id: 'foto1', e: emp }, cookie: cA })).statusCode, 404);
  assert.equal((await llamar(A.blob, { query: { id: 'foto1', e: 'principal' }, cookie: cB })).statusCode, 404);
});

test('cada empresa tiene como máximo 3 accesos', async () => {
  const crear = (name, c = cB) => llamar(A.auth, { method: 'POST', cookie: c, body: { action: 'create', name, password: 'clave-inicial-2026', role: 'editor' } });
  assert.equal((await crear('jefa')).statusCode, 400, 'nombre ya usado en otra empresa');
  assert.equal((await crear('rosas.editor')).statusCode, 200);
  const r3 = await crear('rosas.lector');
  assert.equal(r3.statusCode, 200);
  assert.deepEqual(r3.body.accesos, { usados: 3, max: 3 });
  const r4 = await crear('rosas.cuarto');
  assert.equal(r4.statusCode, 403);
  assert.match(r4.body.error, /máximo 3/);
  assert.equal((await sql`select count(*)::int n from users where emp = ${emp}`)[0].n, 3);
  // borrar libera un acceso
  assert.equal((await llamar(A.auth, { method: 'POST', cookie: cB, body: { action: 'delete', name: 'rosas.lector' } })).statusCode, 200);
  assert.equal((await crear('rosas.cuarto')).statusCode, 200);
});

test('la Supersuite ajusta el tope (nunca más de 3 ni bajo los usuarios que ya hay)', async () => {
  assert.match((await orden('limites.ajustar', { usuariosMax: 4 }, emp)).body.mensaje, /máximo 3/);
  assert.match((await orden('limites.ajustar', { usuariosMax: 2 }, emp)).body.mensaje, /ya tiene 3 usuarios/);
  assert.equal((await llamar(A.auth, { method: 'POST', cookie: cB, body: { action: 'delete', name: 'rosas.cuarto' } })).statusCode, 200);
  const ok = await orden('limites.ajustar', { usuariosMax: 2 }, emp);
  assert.equal(ok.body.ok, true, ok.body.mensaje);
  const r = await llamar(A.auth, { method: 'POST', cookie: cB, body: { action: 'create', name: 'rosas.otro', password: 'clave-inicial-2026' } });
  assert.equal(r.statusCode, 403);
  assert.equal((await orden('limites.ajustar', { bodegasMax: 2 }, emp)).body.ok, false);
  assert.equal((await orden('plan.cambiar', { plan: 'Total' }, emp)).body.ok, false);
  assert.equal((await orden('limites.ajustar', { usuariosMax: 3 }, emp)).body.ok, true);
});

test('suspender quita el acceso de inmediato sin borrar datos; reactivar lo devuelve', async () => {
  const s = await orden('cuenta.suspender', { motivo: 'fin del semestre' }, emp);
  assert.equal(s.body.ok, true);
  assert.equal((await orden('cuenta.suspender', {}, emp)).body.mensaje, 'Ya estaba suspendida');
  assert.equal((await llamar(A.db, { query: { cols: 'poev' }, cookie: cB })).statusCode, 401);
  const l = await entrar(adminB, 'Rosas-pan-2026');
  assert.equal(l.r.statusCode, 403);
  assert.match(l.r.body.error, /suspendido/);
  const mal = await entrar(adminB, 'clave-equivocada');
  assert.equal(mal.r.statusCode, 401, 'a quien no sabe la clave no se le revela la suspensión');
  // la otra empresa sigue normal
  assert.equal((await entrar('jefa', 'clave-jefa-2026')).r.statusCode, 200);
  assert.equal((await orden('cuenta.reactivar', {}, emp)).body.ok, true);
  const l2 = await entrar(adminB, 'Rosas-pan-2026');
  assert.equal(l2.r.statusCode, 200);
  cB = l2.c;
  assert.equal((await sql`select count(*)::int n from docs where emp = ${emp}`)[0].n, 1, 'los datos siguen ahí');
});

test('cerrar sesiones y restablecer el acceso del administrador', async () => {
  assert.equal((await orden('sesiones.cerrar', {}, emp)).body.ok, true);
  assert.equal((await llamar(A.db, { query: { cols: 'poev' }, cookie: cB })).statusCode, 401);
  const r = await orden('usuario.restablecer', {}, emp);
  assert.equal(r.body.ok, true, r.body.mensaje);
  assert.equal(r.body.datos.usuario, adminB);
  assert.equal((await entrar(adminB, 'Rosas-pan-2026')).r.statusCode, 401, 'la clave anterior ya no sirve');
  const act = await llamar(A.auth, { method: 'POST', body: { action: 'activar', token: tokenDe(r.body.datos.enlaceActivacion), password: 'Rosas-nueva-2027' } });
  assert.equal(act.statusCode, 200);
  assert.equal((await entrar(adminB, 'Rosas-nueva-2027')).r.statusCode, 200);
  assert.equal((await orden('usuario.restablecer', { usuario: 'jefa' }, emp)).body.ok, false, 'no restablece usuarios de otra empresa');
  assert.equal((await orden('cuenta.suspender', {}, 'emp_no_existe')).body.ok, false);
});

test('una orden reentregada no se vuelve a aplicar', async () => {
  const ver = async () => (await sql`select sv, pw, act_hash from users where emp = ${emp} and name = ${adminB}`)[0];
  // restablecer reentregado ANTES de que la persona use el enlace: enlace nuevo, sin volver a tocar su clave ni sus sesiones
  const r1 = await orden('usuario.restablecer', {}, emp, 'rst-1');
  assert.equal(r1.body.ok, true, r1.body.mensaje);
  const v1 = await ver();
  const r2 = await orden('usuario.restablecer', {}, emp, 'rst-1');
  assert.equal(r2.body.ok, true, r2.body.mensaje);
  assert.match(r2.body.mensaje, /ya aplicada/i);
  const v2 = await ver();
  assert.equal(v2.sv, v1.sv);
  assert.equal(v2.pw, v1.pw);
  assert.equal((await llamar(A.auth, { method: 'POST', body: { action: 'activar_info', token: tokenDe(r1.body.datos.enlaceActivacion) } })).statusCode, 400, 'el enlace que no llegó deja de servir');
  const act = await llamar(A.auth, { method: 'POST', body: { action: 'activar', token: tokenDe(r2.body.datos.enlaceActivacion), password: 'Rosas-otra-2028' } });
  assert.equal(act.statusCode, 200);
  cB = cookieDe(act);
  // reentregado DESPUÉS de que creó su clave: no cambia nada (no la desconecta ni le borra la clave)
  const antes = await ver();
  const r3 = await orden('usuario.restablecer', {}, emp, 'rst-1');
  assert.equal(r3.body.ok, true);
  assert.equal(r3.body.datos.enlaceActivacion, undefined);
  assert.deepEqual({ ...(await ver()) }, { ...antes });
  assert.equal((await llamar(A.db, { query: { cols: 'poev' }, cookie: cB })).statusCode, 200);
  assert.equal((await entrar(adminB, 'Rosas-otra-2028')).r.statusCode, 200);

  // cerrar sesiones reentregado: no vuelve a sacar a quienes ya entraron de nuevo
  assert.equal((await orden('sesiones.cerrar', {}, emp, 'ses-1')).body.ok, true);
  cB = (await entrar(adminB, 'Rosas-otra-2028')).c;
  const s1 = await ver();
  assert.equal((await orden('sesiones.cerrar', {}, emp, 'ses-1')).body.ok, true);
  assert.equal((await ver()).sv, s1.sv);
  assert.equal((await llamar(A.db, { query: { cols: 'poev' }, cookie: cB })).statusCode, 200);

  // una suspensión que llega tarde no deshace la reactivación posterior
  assert.equal((await orden('cuenta.suspender', {}, emp, 'sus-1')).body.ok, true);
  assert.equal((await orden('cuenta.reactivar', {}, emp, 'rea-1')).body.ok, true);
  assert.equal((await orden('cuenta.suspender', {}, emp, 'sus-1')).body.ok, true);
  assert.equal((await sql`select estado from empresas where id = ${emp}`)[0].estado, 'activa');
  // un id ya usado por otra orden no se aplica
  const otra = await orden('cuenta.suspender', {}, emp, 'ses-1');
  assert.equal(otra.body.ok, false);
  assert.match(otra.body.mensaje, /ya se usó/);
  assert.equal((await sql`select estado from empresas where id = ${emp}`)[0].estado, 'activa');
  // el registro nunca guarda un enlace de activación
  assert.equal((await sql`select count(*)::int n from ordenes where resultado::text like '%activar=%'`)[0].n, 0);
  cB = (await entrar(adminB, 'Rosas-otra-2028')).c;
});

test('empresa.crear con clave inicial obliga a cambiarla al entrar', async () => {
  const r = await orden('empresa.crear', { razonSocial: 'Taller Sur', adminUsuario: 'taller.admin', adminClave: 'Inicial-Taller-26', usuariosMax: 2 });
  assert.equal(r.body.ok, true, r.body.mensaje);
  assert.equal(r.body.datos.enlaceActivacion, undefined);
  const { c } = await entrar('taller.admin', 'Inicial-Taller-26');
  const g = await llamar(A.auth, { cookie: c });
  assert.equal(g.body.user.cambiar, true);
  assert.deepEqual(g.body.user.empresa.accesos, { usados: 1, max: 2 });
  const w = await llamar(A.db, { method: 'POST', cookie: c, body: { op: 'set', path: 'etapas/X', data: { nombre: 'x' } } });
  assert.equal(w.statusCode, 403, 'hasta cambiarla solo puede leer');
  assert.equal((await orden('empresa.crear', { razonSocial: 'Mala', adminUsuario: 'x.y', adminClave: '12345678' })).body.ok, false);
  assert.equal((await orden('empresa.crear', { razonSocial: 'Mala', adminUsuario: 'x.y', usuariosMax: 5 })).body.ok, false);
});

test('órdenes sin secreto configurado no se aceptan', async () => {
  delete process.env.SUPERSUITE_WEBHOOK_SECRET;
  const cuerpo = JSON.stringify({ id: 9, tipo: 'ping', datos: {} });
  assert.equal((await llamar(A.ordenes, { method: 'POST', raw: cuerpo, headers: { 'x-supersuite-firma': firmar(SECRETO, cuerpo) } })).statusCode, 503);
  process.env.SUPERSUITE_WEBHOOK_SECRET = SECRETO;
});

test('telemetría: solo ids, sin nombres de personas ni contenido', async () => {
  const SS = require('../api/_supersuite');
  const f = SS.datosFicha({ id: emp, nombre: 'Panadería Las Rosas', estado: 'activa', max_usuarios: 3, creada: new Date(), usuarios: 2 }, 3);
  assert.equal(f.clienteId, emp);
  assert.equal(f.metadata.usuariosMax, 3);
  assert.ok(!JSON.stringify(f).includes('camila'));
  assert.equal(SS.moduloDe('poev/X/versiones'), 'documentos');
  assert.equal(SS.moduloDe('users'), 'plataforma');
  // sin SUPERSUITE_URL/KEY no se envía nada (y no falla)
  assert.equal(SS.activa(), false);
  assert.equal(await SS.ficha(f, 3), false);
  assert.equal(crypto.randomBytes(1).length, 1);
});
