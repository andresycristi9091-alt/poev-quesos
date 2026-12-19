/* Una base que YA estaba en multiempresa antes de las Fases 0 a 3 (marca `multiempresa` puesta, sin las columnas nuevas)
   tiene que recibir las columnas que faltan al arrancar: así estaba producción el 2026-12-19 y el inicio de sesión
   fallaba («column u.cuenta does not exist»). Esquema copiado del de producción; datos ficticios. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { montar, cargarApi, llamar, cookieDe } = require('./_db');

test('una base multiempresa anterior recibe las columnas nuevas y se sigue entrando', async () => {
  const { db, sql } = await montar();
  await db.exec(`
    create table kairoth_meta(k text primary key, v jsonb, at timestamptz not null default now());
    insert into kairoth_meta(k, v) values ('multiempresa', '{"principal": true}');
    create table empresas(id text primary key, nombre text not null, estado text not null default 'activa', max_usuarios int not null default 3, rut text, origen text unique, creada timestamptz not null default now(), actualizada timestamptz not null default now());
    insert into empresas(id, nombre) values ('principal', 'Planta de prueba');
    create table docs(emp text not null, col text not null, id text not null, data jsonb, updated_at timestamptz default now(), primary key (emp, col, id));
    create table blobs(emp text not null, id text not null, mime text, data bytea, creado timestamptz default now(), created_at timestamptz default now(), primary key (emp, id));
    create table users(id serial primary key, emp text not null, name text not null, pw text not null, role text not null default 'editor', sv int not null default 0, last_login timestamptz, prev_login timestamptz, cambiar boolean not null default false, act_hash text, act_exp timestamptz, visto timestamptz, donde text, created_at timestamptz default now());
    create table audit(id bigserial primary key, at timestamptz not null default now(), emp text, usr text, rol text, ip text, op text not null, col text, did text, info jsonb);
  `);
  let A = cargarApi();
  await sql`insert into users(emp, name, pw, role) values('principal', 'jefa', ${A.L.hashPw('clave-jefa-2026')}, 'admin')`;
  await sql`insert into docs(emp, col, id, data) values('principal', 'quesos', 'Q1', ${JSON.stringify({ nombre: 'Producto de prueba' })}::jsonb)`;

  process.env.VERCEL_ENV = 'production';
  A = cargarApi();
  try { await A.L.ensure() } finally { delete process.env.VERCEL_ENV }

  const faltan = async (t, cs) => (await sql`select array_agg(c) f from unnest(${cs}::text[]) c
    where not exists (select 1 from information_schema.columns where table_name = ${t} and column_name = c)`)[0].f;
  assert.equal(await faltan('users', ['cuenta', 'correo', 'ultima', 'perfil', 'unidad']), null);
  assert.equal(await faltan('blobs', ['bytes', 'ubicacion']), null);
  assert.equal(await faltan('empresas', ['plan']), null);
  // los índices de cuentas, que dependen de esas columnas, también quedan creados
  assert.equal((await sql`select count(*)::int n from pg_indexes where indexname in ('users_nombre_cuenta', 'users_correo')`)[0].n, 2);

  const r = await llamar(A.auth, { method: 'POST', body: { action: 'login', name: 'jefa', password: 'clave-jefa-2026' } });
  assert.equal(r.statusCode, 200, JSON.stringify(r.body));
  const c = cookieDe(r);
  assert.equal((await llamar(A.auth, { cookie: c })).body.user.name, 'jefa');
  const d = await llamar(A.db, { query: { cols: 'productos' }, cookie: c });
  assert.ok(d.body.d.productos.Q1, 'los productos pasan de quesos a productos');
});
