const { neon } = require('@neondatabase/serverless');
const crypto = require('crypto');
const SS = require('./_supersuite');
function sinBasePreview() {
  const error=/** @type {Error & {code?: string}} */ (new Error('Configura la base de datos aislada para esta vista previa.'));
  error.code='KAIROTH_PREVIEW_DB';
  throw error;
}
sinBasePreview.transaction=sinBasePreview;
const preview=process.env.VERCEL_ENV==='preview';
const destino=preview?process.env.KAIROTH_PREVIEW_DATABASE_URL:process.env.DATABASE_URL;
/** @type {import('@neondatabase/serverless').NeonQueryFunction<false, false>} */
// @ts-ignore: sin base aislada, una vista previa usa sinBasePreview, que rechaza cualquier consulta
const sql=preview && (!destino || !process.env.KAIROTH_PREVIEW_AUTH_SECRET || destino===process.env.DATABASE_URL)?sinBasePreview:neon(destino);
const SECRET = (preview ? process.env.KAIROTH_PREVIEW_AUTH_SECRET : process.env.AUTH_SECRET) || '';
const ROLES = ['supervisor', 'admin', 'aprobador', 'editor', 'validador', 'lector'];
const DAYS = 30, HOURS_SHORT = 12; // sesión recordada: 30 días deslizantes · sin recordar: 12 h y se borra al cerrar el navegador
/* Cupo del plan histórico. Las licencias multirubro se asignan desde la Supersuite. */
const limite=Number(process.env.KAIROTH_MAX_ACCESOS);
const MAX_ACCESOS = Number.isSafeInteger(limite) && limite>=3 && limite<=100000 ? limite : 3;
/* Planes: cada uno trae su cupo de accesos. Una orden con plan acepta hasta el cupo del plan (y ese es el cupo si no
   indica usuariosMax); una orden sin plan sigue como antes, con el techo de KAIROTH_MAX_ACCESOS. El cupo de cada empresa
   queda guardado en empresas.max_usuarios y su plan en empresas.plan. */
const PLANES = {
  basico: { nombre: 'Básico', accesos: 3 },
  equipo: { nombre: 'Equipo', accesos: 25 },
  organizacion: { nombre: 'Organización', accesos: 250 },
  corporativo: { nombre: 'Corporativo', accesos: 5000 }
};
/* plan y cupo pedidos en una orden → {plan, max} o error con el motivo */
function cupoDe(d, porDefecto) {
  const plan = d.plan == null || d.plan === '' ? null : String(d.plan).toLowerCase();
  if (plan && !PLANES[plan]) throw new Error('plan no válido: usa ' + Object.keys(PLANES).join(', '));
  const techo = plan ? PLANES[plan].accesos : MAX_ACCESOS;
  const max = d.usuariosMax == null || d.usuariosMax === '' ? (plan ? techo : porDefecto) : Number(d.usuariosMax);
  if (!Number.isInteger(max) || max < 1) throw new Error(`usuariosMax debe ser un número de 1 a ${techo} (en Kairoth no existe «sin tope»)`);
  if (max > techo) throw new Error(plan ? `El plan ${PLANES[plan].nombre} permite como máximo ${techo} accesos por empresa` : `Kairoth permite como máximo ${techo} accesos por empresa sin plan: indica un plan (${Object.keys(PLANES).join(', ')})`);
  return { plan, max };
}
const PRINCIPAL = 'principal'; // la planta que ya usaba Kairoth antes de ser multiempresa
const b64 = b => Buffer.from(b).toString('base64url');

/* ---------- esquema ----------
   Multiempresa: cada registro (docs, blobs, users, audit) lleva `emp`, el id de su empresa (tabla empresas).
   migrar() lleva una base de una sola planta al esquema multiempresa en UNA transacción, con candado, y una sola vez
   (marca `multiempresa` en kairoth_meta): los datos que había pasan a la empresa `principal` y su configuración guarda
   los valores que antes venían escritos en el código. En una base vacía crea las tablas. Si falla, no queda nada a medias
   y el próximo pedido lo vuelve a intentar. */
/* La compatibilidad histórica migra automáticamente en producción. En una preview aislada se puede
   habilitar la migración explícitamente con KAIROTH_MIGRAR=1. */
const puedeMigrar = () => { const v = process.env.VERCEL_ENV; return !v || v === 'production' || process.env.KAIROTH_MIGRAR === '1' };
/* Columnas que el esquema fue sumando con las fases. Van aparte de migrar() porque una base que YA tenía la marca
   `multiempresa` (migrada antes de que existieran) también las necesita: sin ellas el inicio de sesión falla.
   Solo agregan lo que falta (idempotente). */
const columnas = () => sql`do $$ begin
  alter table docs add column if not exists emp text;
  alter table blobs add column if not exists emp text;
  alter table blobs add column if not exists creado timestamptz default now();
  alter table blobs add column if not exists bytes int;
  alter table blobs add column if not exists ubicacion text;
  alter table users add column if not exists emp text;
  alter table empresas add column if not exists plan text;
  alter table users add column if not exists sv int not null default 0;
  alter table users add column if not exists last_login timestamptz;
  alter table users add column if not exists prev_login timestamptz;
  alter table users add column if not exists cambiar boolean not null default false;
  alter table users add column if not exists act_hash text;
  alter table users add column if not exists act_exp timestamptz;
  alter table users add column if not exists cuenta int references users(id) on delete cascade;
  alter table users add column if not exists correo text;
  alter table users add column if not exists ultima text;
  alter table users add column if not exists perfil text;
  alter table users add column if not exists unidad text;
  alter table audit add column if not exists emp text;
end $$`;
async function migrar() {
  const [{ t }] = await sql`select to_regclass('kairoth_meta') is not null t`;
  if (t && (await sql`select 1 from kairoth_meta where k = 'multiempresa'`).length) return columnas();
  if (!puedeMigrar()) {
    const [{ hay }] = await sql`select (to_regclass('docs') is not null or to_regclass('users') is not null) hay`;
    if (hay) throw new Error('Migración multiempresa pendiente: la aplica solo el despliegue de producción (o KAIROTH_MIGRAR=1). Esta vista previa no toca la base.');
  }
  const P = PRINCIPAL;
  await sql.transaction([
    sql`select pg_advisory_xact_lock(7272027)`,
    sql`create table if not exists kairoth_meta(k text primary key, v jsonb, at timestamptz not null default now())`,
    sql`create table if not exists empresas(id text primary key, nombre text not null, estado text not null default 'activa', max_usuarios int not null default 3, rut text, origen text unique, creada timestamptz not null default now(), actualizada timestamptz not null default now())`,
    sql`create table if not exists docs(emp text, col text not null, id text not null, data jsonb, updated_at timestamptz default now())`,
    sql`create table if not exists blobs(emp text, id text not null, mime text, data bytea, creado timestamptz default now())`,
    sql`create table if not exists users(id serial primary key, emp text, name text unique not null, pw text not null, role text not null default 'editor')`,
    sql`create table if not exists audit(id bigserial primary key, at timestamptz not null default now(), emp text, usr text, rol text, ip text, op text not null, col text, did text, info jsonb)`,
    columnas(),
    // la planta que ya existía pasa a ser la empresa `principal` (solo si había datos)
    sql`insert into empresas(id, nombre)
      select ${P}, coalesce(nullif(btrim((select data->>'nombre' from docs where col = 'config' and id = 'empresa' and emp is null limit 1)), ''), 'Empresa principal')
      where not exists (select 1 from kairoth_meta where k = 'multiempresa')
        and (exists (select 1 from users where emp is null) or exists (select 1 from docs where emp is null) or exists (select 1 from blobs where emp is null))
      on conflict (id) do nothing`,
    sql`update docs set emp = ${P} where emp is null and exists (select 1 from empresas where id = ${P}) and not exists (select 1 from kairoth_meta where k = 'multiempresa')`,
    sql`update blobs set emp = ${P} where emp is null and exists (select 1 from empresas where id = ${P}) and not exists (select 1 from kairoth_meta where k = 'multiempresa')`,
    sql`update users set emp = ${P} where emp is null and exists (select 1 from empresas where id = ${P}) and not exists (select 1 from kairoth_meta where k = 'multiempresa')`,
    sql`update audit set emp = ${P} where emp is null and exists (select 1 from empresas where id = ${P}) and not exists (select 1 from kairoth_meta where k = 'multiempresa')`,
    // llaves primarias por empresa: el mismo código o id puede existir en dos empresas sin chocar
    sql`do $$ declare c text; begin
      if exists (select 1 from docs where emp is null) or exists (select 1 from blobs where emp is null) or exists (select 1 from users where emp is null) then
        raise exception 'Kairoth: quedan registros sin empresa; la migración multiempresa no se completó';
      end if;
      alter table docs alter column emp set not null;
      alter table blobs alter column emp set not null;
      alter table users alter column emp set not null;
      select conname into c from pg_constraint where conrelid = 'docs'::regclass and contype = 'p' and pg_get_constraintdef(oid) not like '%emp%';
      if c is not null then execute format('alter table docs drop constraint %I', c); end if;
      if not exists (select 1 from pg_constraint where conrelid = 'docs'::regclass and contype = 'p') then
        alter table docs add constraint docs_pkey primary key (emp, col, id);
      end if;
      c := null;
      select conname into c from pg_constraint where conrelid = 'blobs'::regclass and contype = 'p' and pg_get_constraintdef(oid) not like '%emp%';
      if c is not null then execute format('alter table blobs drop constraint %I', c); end if;
      if not exists (select 1 from pg_constraint where conrelid = 'blobs'::regclass and contype = 'p') then
        alter table blobs add constraint blobs_pkey primary key (emp, id);
      end if;
    end $$`,
    /* Hasta la Fase 3 aquí se guardaban en la principal los valores de la quesería que venían escritos en el código
       (api/_legado.js). Ya no hay datos de ninguna empresa en el código: si alguna vez se restaura una base de una sola
       planta, esos valores se aplican a mano con scripts/legado-principal.js. */
    sql`insert into kairoth_meta(k, v) values ('multiempresa', jsonb_build_object('principal', exists (select 1 from empresas where id = ${P}))) on conflict (k) do nothing`
  ]);
}

/* mejoras que no son imprescindibles (índices, tabla de bloqueos): si algo no se puede crear se registra y se sigue */
async function opcionales() {
  const run = async (n, q) => { try { await q() } catch (e) { console.error('ensure '+n, diagnostico(e)) } };
  await Promise.all([
    run('auth_fail', () => sql`create table if not exists auth_fail(k text primary key, n int not null default 0, first_at timestamptz not null default now(), until timestamptz)`),
    // contador de peticiones por ventana (subidas, ficha pública por QR): frena el abuso sin bloquear el uso normal
    run('limites', () => sql`create table if not exists limites(k text primary key, n int not null default 0, desde timestamptz not null default now())`),
    run('audit_emp_at', () => sql`create index if not exists audit_emp_at on audit(emp, at)`),
    run('audit_emp_doc', () => sql`create index if not exists audit_emp_doc on audit(emp, col, did, id)`),
    run('docs_emp_updated', () => sql`create index if not exists docs_emp_updated on docs(emp, updated_at)`),
    run('tombstones', ensureTombstones),
    /* Estructura de la organización: sedes y unidades en árbol (padre), y perfiles propios (rol base + permisos recortados) */
    run('organizacion', async () => {
      await sql`create table if not exists unidades(emp text not null, id text not null, nombre text not null, tipo text not null default 'unidad', padre text, creada timestamptz not null default now(), primary key(emp, id))`;
      await sql`create table if not exists perfiles(emp text not null, clave text not null, nombre text not null, base text not null, permisos text[] not null default '{}', origen text, borrado boolean not null default false, creado timestamptz not null default now(), primary key(emp, clave))`;
    }),
    run('users_emp', () => sql`create index if not exists users_emp on users(emp)`),
    /* Cuentas y membresías: una persona tiene UNA cuenta (fila principal, cuenta is null: contraseña y correo) y, por cada
       otra empresa a la que se une, una fila vinculada (cuenta = id de la principal) con su propio rol en esa empresa.
       El nombre de la cuenta es único en todo Kairoth, sin importar mayúsculas (así se entra sin escribir la empresa); dentro
       de cada empresa tampoco se repite. El correo, si lo tiene, también sirve para entrar y no se repite.
       Los índices nuevos se crean ANTES de quitar los antiguos: si algo falla, queda la unicidad global de siempre. */
    run('cuentas', async () => {
      await sql`create unique index if not exists users_nombre_cuenta on users(lower(name)) where cuenta is null`;
      await sql`create unique index if not exists users_emp_nombre on users(emp, lower(name))`;
      await sql`create unique index if not exists users_correo on users(lower(correo)) where correo is not null`;
      await sql`create index if not exists users_cuenta on users(cuenta) where cuenta is not null`;
      await sql`drop index if exists users_name_lower`;
      await sql`alter table users drop constraint if exists users_name_key`;
      // invitaciones a unirse a una empresa: enlace de un solo uso; en la base queda solo su SHA-256
      await sql`create table if not exists invitaciones(hash text primary key, emp text not null, role text not null, por text, nota text, exp timestamptz not null, creada timestamptz not null default now())`;
      await sql`create index if not exists invitaciones_emp on invitaciones(emp)`;
    }),
    run('users_act', () => sql`create index if not exists users_act on users(act_hash) where act_hash is not null`),
    // presencia (Supervisión → Equipo): última señal de la app abierta y en qué pantalla está, solo dentro de la empresa
    run('users_visto', () => sql`alter table users add column if not exists visto timestamptz, add column if not exists donde text`),
    // evaluaciones del desempeño que registra el supervisor (solo las lee el supervisor y, si las comparte, la persona)
    run('evaluaciones', async () => {
      await sql`create table if not exists evaluaciones(id bigserial primary key, emp text not null, usr text not null, autor text not null, periodo text, data jsonb not null default '{}'::jsonb, visible boolean not null default false, creada timestamptz not null default now())`;
      await sql`create index if not exists evaluaciones_emp_usr on evaluaciones(emp, usr)`;
      // la persona evaluada también se guarda por su id (el nombre queda para mostrar); las antiguas se completan por nombre
      await sql`alter table evaluaciones add column if not exists usr_id int`;
      await sql`create index if not exists evaluaciones_emp_usr_id on evaluaciones(emp, usr_id)`;
      await sql`update evaluaciones e set usr_id = u.id from users u where e.usr_id is null and u.emp = e.emp and lower(u.name) = lower(e.usr)`;
    })
  ]);
  /* RLS por empresa (defensa adicional al «emp = …» de cada consulta). Sin kairoth.emp declarado la política deja pasar
     (instalación, Supersuite, mantenimiento); con él (L.conEmpresa, api/db.js), solo las filas de esa empresa, también para el
     dueño de las tablas (force). Idempotente: solo toca lo que falta, así no bloquea tablas en cada arranque. */
  await run('rls', () => sql`do $$ declare t text; begin
    foreach t in array array['docs','blobs','tombstones','unidades','perfiles'] loop
      if to_regclass(t) is null then continue; end if;
      if not exists (select 1 from pg_class where oid = to_regclass(t) and relrowsecurity and relforcerowsecurity) then
        execute format('alter table %I enable row level security', t);
        execute format('alter table %I force row level security', t);
      end if;
      if not exists (select 1 from pg_policies where schemaname = current_schema() and tablename = t and policyname = 'kairoth_emp') then
        execute format('create policy kairoth_emp on %I using (coalesce(current_setting(''kairoth.emp'', true), '''') in ('''', emp)) with check (coalesce(current_setting(''kairoth.emp'', true), '''') in ('''', emp))', t);
      end if;
    end loop; end $$`);
}

/* Fase 3: la colección `quesos` pasa a llamarse `productos`, y el campo `quesos` de documentos y fuentes, `productos`
   (también la ficha `queso` de config/campos y los procesos de config/procesos). Una vez (marca `productos` en
   kairoth_meta), en una transacción. Las versiones archivadas no se reescriben: api/db.js las traduce al leer
   (public/compat.js). Si un mismo producto quedó en las dos colecciones (una app antigua escribió después), gana el
   más reciente. El registro de auditoría conserva el nombre con que se escribió; api/audit.js lee los dos. */
async function migrarProductos() {
  if ((await sql`select 1 from kairoth_meta where k = 'productos'`).length) return;
  await sql.transaction([
    sql`select pg_advisory_xact_lock(hashtext('kairoth-productos'))`,
    sql`delete from docs p using docs q where p.col = 'productos' and q.col = 'quesos' and q.emp = p.emp and q.id = p.id and q.updated_at > p.updated_at
      and not exists (select 1 from kairoth_meta where k = 'productos')`,
    sql`update docs d set col = 'productos', updated_at = now() where col = 'quesos'
      and not exists (select 1 from docs p where p.emp = d.emp and p.col = 'productos' and p.id = d.id)
      and not exists (select 1 from kairoth_meta where k = 'productos')`,
    sql`delete from docs where col = 'quesos' and not exists (select 1 from kairoth_meta where k = 'productos')`,
    sql`update docs set data = (data - 'quesos') || jsonb_build_object('productos', data->'quesos'), updated_at = now()
      where col in ('poev', 'fuentes') and data ? 'quesos' and not exists (select 1 from kairoth_meta where k = 'productos')`,
    sql`update docs set data = (data - 'queso') || jsonb_build_object('producto', data->'queso'), updated_at = now()
      where col = 'config' and id = 'campos' and data ? 'queso' and not exists (select 1 from kairoth_meta where k = 'productos')`,
    sql`update docs set data = jsonb_set(data, '{fuente}', (select jsonb_agg(case when f->>'k' = 'quesos' then f || '{"k":"productos"}'::jsonb else f end order by n)
        from jsonb_array_elements(data->'fuente') with ordinality as x(f, n))), updated_at = now()
      where col = 'config' and id = 'campos' and jsonb_typeof(data->'fuente') = 'array'
        and exists (select 1 from jsonb_array_elements(data->'fuente') f where f->>'k' = 'quesos')
        and not exists (select 1 from kairoth_meta where k = 'productos')`,
    sql`update docs set data = jsonb_set(data, '{items}', (select jsonb_object_agg(k, case when jsonb_typeof(v) = 'object' and v ? 'quesos'
          then (v - 'quesos') || jsonb_build_object('productos', v->'quesos') else v end) from jsonb_each(data->'items') as x(k, v))), updated_at = now()
      where col = 'config' and id = 'procesos' and jsonb_typeof(data->'items') = 'object'
        and exists (select 1 from jsonb_each(data->'items') as x(k, v) where jsonb_typeof(v) = 'object' and v ? 'quesos')
        and not exists (select 1 from kairoth_meta where k = 'productos')`,
    sql`insert into kairoth_meta(k, v) values ('productos', to_jsonb(now())) on conflict (k) do nothing`
  ]);
}

let ensured = null;
function ensure() {
  if (!ensured) ensured = (async () => {
    await migrar();
    await migrarProductos();
    await require('./_supervision').instalar(sql);
    // órdenes de la Supersuite ya aplicadas (una reentrega no las repite); nunca guarda enlaces, solo su SHA-256
    await sql`create table if not exists ordenes(id text primary key, tipo text not null, emp text, at timestamptz not null default now(), resultado jsonb not null default '{}'::jsonb)`;
    await opcionales();
  })().catch(e => { ensured = null; throw e });
  return ensured;
}

let multirubro = null;
function ensureMultirubro() {
  if (process.env.VERCEL_ENV !== 'production') return;
  if (!multirubro) {
    const { migrar: instalar } = require('../lib/multirubro/migraciones');
    multirubro = instalar(sql, 'up', { automatico: true }).catch(error => {
      multirubro = null;
      throw error;
    });
  }
  return multirubro;
}

/* ---------- sesión firmada ---------- */
function sign(p) { const body = b64(JSON.stringify(p)); const sig = crypto.createHmac('sha256', SECRET).update(body).digest('base64url'); return body + '.' + sig; }
function verify(t) {
  if (!t || !SECRET) return null; const [body, sig] = t.split('.'); if (!body || !sig) return null;
  const ok = crypto.createHmac('sha256', SECRET).update(body).digest('base64url');
  if (sig.length !== ok.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(ok))) return null;
  try { const p = JSON.parse(Buffer.from(body, 'base64url').toString()); return p.exp > Date.now() ? p : null } catch { return null }
}
function hashPw(pw) { const salt = crypto.randomBytes(16).toString('hex'); return salt + ':' + crypto.scryptSync(pw, salt, 64).toString('hex'); }
function checkPw(pw, stored) { const [salt, h] = String(stored || '').split(':'); if (!salt || !h) return false; const x = crypto.scryptSync(pw, salt, 64).toString('hex'); return x.length === h.length && crypto.timingSafeEqual(Buffer.from(x), Buffer.from(h)); }
function cookie(req, n) { const m = (req.headers.cookie || '').split(/;\s*/).find(c => c.startsWith(n + '=')); return m ? m.slice(n.length + 1) : null; }

/* La cookie solo dice quién es. El rol, la empresa y la vigencia se leen de la base en cada pedido:
   si el administrador quita permisos, borra al usuario o le cambia la clave, o la Supersuite suspende la empresa, rige de inmediato.
   u = { id, n: nombre, r: rol, e: id de la empresa, en: nombre de la empresa, exp, sv, rm, cambiar }
   La app manda en cada pedido a /api la sesión con que se abrió la pestaña (X-Kairoth-Sesion: <empresa>:<usuario>). La cookie es
   una sola por navegador: si en otra pestaña se entró con otra cuenta (u otra empresa), esta pestaña no debe leer ni guardar con
   esa sesión. Si no coincide, se responde como sin sesión (401) y la app se recarga con la cuenta actual. */
const sesionDe = u => u.e + ':' + encodeURIComponent(u.n);

/* Defensa adicional contra pedidos de otro sitio (CSRF). La cookie ya es SameSite=Strict; además, un pedido que escribe y
   declara venir de otro origen (cabecera Origin o Sec-Fetch-Site) se trata como sin sesión. Los pedidos sin esas cabeceras
   (servidor a servidor, pruebas, navegadores antiguos) siguen igual. */
const LECTURA = new Set(['GET', 'HEAD', 'OPTIONS']);
function origenAjeno(req) {
  if (!req || !req.headers || LECTURA.has(String(req.method || 'GET').toUpperCase())) return false;
  const h = req.headers, sitio = String(h['sec-fetch-site'] || '').toLowerCase();
  if (sitio === 'cross-site') return true;
  const o = h.origin; if (!o) return false;
  if (o === 'null') return true;
  let host; try { host = new URL(String(o)).host.toLowerCase() } catch { return true }
  const propios = [h['x-forwarded-host'], h.host].map(x => String(x || '').split(',')[0].trim().toLowerCase()).filter(Boolean);
  return !propios.includes(host);
}

async function me(req) {
  if (origenAjeno(req)) return null;
  const u = await meCookie(req);
  const esperada = req && req.headers && req.headers['x-kairoth-sesion'];
  return u && esperada && String(esperada) !== sesionDe(u) ? null : u;
}
async function meCookie(req) {
  const t = cookie(req, 'poev'), p = verify(t); if (!p) return null;

  await ensure();
  /* p.id es la cuenta (fila principal). p.e, si viene, es la otra empresa en que trabaja ahora: se usa su fila vinculada
     (rol y datos de esa empresa) y además su propia versión de sesión (p.w), para poder cerrar sesiones por empresa. */
  const [a] = await sql`select u.id, u.name, u.role, u.sv, u.cambiar, u.emp, u.cuenta, e.nombre en, e.estado from users u join empresas e on e.id = u.emp where u.id = ${Number(p.id) || 0}`;
  if (!a || a.cuenta != null || a.name !== p.n || (a.sv || 0) !== (p.v || 0)) return null;
  let x = a;
  if (p.e && p.e !== a.emp) {
    [x] = await sql`select u.id, u.name, u.role, u.sv, u.emp, e.nombre en, e.estado from users u join empresas e on e.id = u.emp where u.cuenta = ${a.id} and u.emp = ${String(p.e)}`;
    if (!x || (x.sv || 0) !== (p.w || 0)) return null;
  }
  if (x.estado !== 'activa') return null;
  const r = ROLES.includes(x.role) ? x.role : 'lector';
  /* perfil propio y unidad de la persona en ESTA empresa (si las tablas aún no existen, rige el rol base sin alcance) */
  let perfil = null, unidad = null, alcance = null;
  try {
    const [o] = await sql`select u.unidad, p.clave, p.nombre, p.base, p.permisos from users u left join perfiles p on p.emp = u.emp and p.clave = u.perfil and not p.borrado and p.base = u.role where u.id = ${x.id}`;
    if (o && o.clave) perfil = { clave: o.clave, nombre: o.nombre, permisos: o.permisos || [] };
    if (o && o.unidad) { unidad = o.unidad; alcance = await alcanceDe(x.emp, o.unidad); }
  } catch (e) { /* tablas por crear */ }
  return { id: Number(x.id), n: x.name, r, e: x.emp, en: x.en, exp: p.exp, sv: a.sv || 0, rm: p.rm !== 0, cambiar: !!a.cambiar,
    cid: Number(a.id), cn: a.name, ce: x === a ? null : x.emp, svl: x === a ? 0 : (x.sv || 0),
    perfil, p: new Set(Permisos.de(r, perfil)), unidad, alcance };
}
/* Consultas con RLS: la transacción declara la empresa (kairoth.emp) y las políticas de las tablas de datos dejan ver y
   escribir solo sus filas. Devuelve la lista de resultados (uno por consulta). */
const conEmpresa = (emp, qs) => sql.transaction([sql`select set_config('kairoth.emp', ${String(emp)}, true)`, ...qs]).then(r => r.slice(1));
/* Unidades que alcanza quien está asignado a `unidad`: ella y todas las que cuelgan de ella */
async function alcanceDe(emp, unidad) {
  const r = await sql`with recursive a(id, n) as (select id, 0 from unidades where emp = ${emp} and id = ${unidad}
      union all select u.id, a.n + 1 from unidades u join a on u.padre = a.id where u.emp = ${emp} and a.n < 20)
    select distinct id from a`;
  return r.length ? r.map(x => x.id) : [unidad];
}
/* rm (recordar) = true: cookie persistente de 30 días. rm = false: cookie de sesión (sin Max-Age), vale 12 h como máximo */
function setSession(res, u, rm = true) {
  // sin secreto, la cookie no se podría verificar y la persona quedaría entrando y saliendo: se avisa claro y no se emite
  if (!SECRET) throw Object.assign(new Error('Falta configurar AUTH_SECRET en el servidor: no se pueden abrir sesiones.'), { code: 'KAIROTH_SIN_SECRETO' });
  const exp = Date.now() + (rm ? DAYS * 864e5 : HOURS_SHORT * 36e5);
  const p = { id: Number(u.id), n: u.name, v: u.sv || 0, exp, rm: rm ? 1 : 0 };
  if (u.e) { p.e = u.e; p.w = u.w || 0; }
  res.setHeader('Set-Cookie', `poev=${sign(p)}; Path=/; HttpOnly; Secure; SameSite=Strict${rm ? '; Max-Age=' + DAYS * 86400 : ''}`);
}
/* Renueva la cookie de quien ya tiene sesión, en la misma cuenta y empresa (sv: nueva versión si se cambió la clave) */
const renovar = (res, u, sv) => setSession(res, { id: u.cid, name: u.cn, sv: sv == null ? u.sv : sv, e: u.ce, w: u.svl }, u.rm);
function clearSession(res) { res.setHeader('Set-Cookie', 'poev=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0'); }
function forget() {} // El rol se consulta en cada petición.

/* ---------- permisos ---------- */
// quien debe cambiar su contraseña (cuenta nueva o clave restablecida) solo puede leer hasta cambiarla
/* ¿Tiene el permiso atómico k? (rol base recortado por su perfil; ver public/permisos.js) */
const Permisos = require('../public/permisos');
const puede = (u, k) => !!u && (u.p instanceof Set ? u.p.has(k) : (Permisos.BASE[u.r] || []).includes(k));
const canWrite = u => !!u && !u.cambiar && puede(u, 'doc.editar');
const canApprove = u => puede(u, 'doc.aprobar');
const isAdmin = u => !!u && u.r === 'admin';
/* El rol interno `admin` es el que la app llama «Supervisor»: aprueba, supervisa al equipo y administra la empresa. */
const isSupervisor = isAdmin;

/* ---------- presencia ----------
   La app consulta /api/db cada 6 s mientras está visible y manda en qué pantalla está (X-Kairoth-Donde). Se guarda la
   última señal de cada usuario (a lo más una escritura cada 20 s por instancia, o al cambiar de pantalla). Solo la ven
   el supervisor y los aprobadores de la misma empresa. Si las columnas aún no existen, no hace nada. */
const PRES = new Map();
const EN_LINEA_S = 75;
const lugar = d => String(d || '').replace(/[^A-Za-z0-9._:%-]/g, '').slice(0, 80) || null;
async function presencia(u, donde) {
  if (!u || !u.id) return;
  const k = u.e + '|' + u.id, d = lugar(donde), x = PRES.get(k);
  if (x && x.d === d && Date.now() - x.t < 20000) return;
  if (PRES.size > 2000) PRES.clear();
  PRES.set(k, { t: Date.now(), d });
  try { await sql`update users set visto = now(), donde = ${d} where id = ${u.id} and emp = ${u.e}` } catch (e) { /* columnas por crear */ }
}

/* ---------- usuarios y contraseñas ---------- */
const okCorreo = c => c.length <= 190 && /^[^\s@<>"]{1,64}@[^\s@<>"]+\.[A-Za-z]{2,}$/.test(c);
const okName = n => n.length >= 2 && n.length <= 60 && !/[\u0000-\u001f<>]/.test(n);
const COMUNES = new Set(['12345678', '123456789', '1234567890', '87654321', '11111111', '00000000', '12341234', '123123123', 'password', 'password1', 'contraseña', 'contrasena', 'qwerty123', 'qwertyui', 'abcd1234', 'abc12345', 'iloveyou', 'admin123', 'administrador', 'poev1234', 'queso123', 'quesos123', 'planta123', 'alsur123', 'surlat123', 'cambiar123', 'bienvenido', 'chile123', 'asdfghjk', '11223344', 'kairoth', 'kairoth1', 'kairoth123', 'aether123', 'empresa123', 'supersuite']);
function claveDebil(pw, name) {
  pw = String(pw || ''); const l = pw.toLowerCase();
  if (pw.length < 8) return 'La contraseña debe tener al menos 8 caracteres';
  if (pw.length > 128) return 'La contraseña es demasiado larga (máx. 128 caracteres)';
  if (name && l.includes(String(name).toLowerCase())) return 'La contraseña no puede contener el nombre de usuario';
  if (COMUNES.has(l) || /^(.)\1+$/.test(pw) || '01234567890123456789'.includes(pw) || '98765432109876543210'.includes(pw)) return 'Esa contraseña es demasiado común: usa una frase o mezcla palabras y números';
  return '';
}
/* Enlace de activación: la persona crea su propia contraseña con él. En la base queda solo el SHA-256 del código. */
const sha256 = t => crypto.createHash('sha256').update(String(t)).digest('hex');
function nuevoEnlace(dias = 7) { const token = crypto.randomBytes(32).toString('base64url'); return { token, hash: sha256(token), exp: new Date(Date.now() + dias * 864e5) }; }
function urlBase(req) {
  const env = String(process.env.KAIROTH_URL || '').trim().replace(/\/+$/, '');
  if (env) return env;
  const h = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
  return h ? 'https://' + h : '';
}
/* Borrados para la sincronización incremental (antes se deducían de audit, que así no se podía purgar).
   Un disparador anota cada documento borrado, o que cambió de código, sea cual sea la ruta que lo hizo. Las marcas viven
   TOMBSTONE_DIAS días; un cliente más atrasado que eso (o que sincronizó antes de que existieran) recarga todo. */
const TOMBSTONE_DIAS = 60;
/* Versión de la estructura (tabla, función y disparadores). Súbela si cambias algo de esa estructura: así se vuelve a
   crear una sola vez. Con la versión al día no se toca la estructura: borrar y volver a crear los disparadores en cada
   arranque en frío bloquea «docs» por completo, y un borrado en curso (que tiene «docs» y quiere escribir en
   «tombstones») chocaba con ese arranque (bloqueo cruzado, 40P01). */
const TOMBSTONE_V = 1;
async function ensureTombstones() {
  const [x] = await sql`select (select v from kairoth_meta where k = 'tombstones_v') v,
    (select count(*)::int from pg_trigger where tgrelid = 'docs'::regclass and not tgisinternal and tgname in ('docs_tombstone_del', 'docs_tombstone_mov')) n`;
  if (!(x && Number(x.v) === TOMBSTONE_V && x.n === 2 && await existeTabla('tombstones'))) await crearTombstones();
  await sql`delete from tombstones where at < now() - make_interval(days => ${TOMBSTONE_DIAS})`;
}
const existeTabla = async t => { const [r] = await sql`select to_regclass(${t}) is not null e`; return !!(r && r.e); };
async function crearTombstones() {
  await sql.transaction([
    /* dos arranques a la vez: el segundo espera al primero en vez de cruzarse con él */
    sql`select pg_advisory_xact_lock(hashtext('kairoth_tombstones'))`,
    sql`create table if not exists tombstones(emp text not null, col text not null, id text not null, at timestamptz not null default clock_timestamp(), primary key(emp, col, id))`,
    sql`create index if not exists tombstones_emp_at on tombstones(emp, at)`,
    sql`create or replace function kairoth_tombstone() returns trigger language plpgsql as $f$
      begin
        insert into tombstones(emp, col, id, at) values(old.emp, old.col, old.id, clock_timestamp())
          on conflict(emp, col, id) do update set at = excluded.at;
        return null;
      end $f$`,
    sql`drop trigger if exists docs_tombstone_del on docs`,
    sql`create trigger docs_tombstone_del after delete on docs for each row execute function kairoth_tombstone()`,
    sql`drop trigger if exists docs_tombstone_mov on docs`,
    sql`create trigger docs_tombstone_mov after update of col, id on docs for each row when (old.col is distinct from new.col or old.id is distinct from new.id) execute function kairoth_tombstone()`,
    sql`insert into kairoth_meta(k, v) values('tombstones_desde', to_jsonb(floor(extract(epoch from clock_timestamp())*1000)::bigint)) on conflict(k) do nothing`,
    sql`insert into kairoth_meta(k, v) values('tombstones_v', to_jsonb(${TOMBSTONE_V}::int)) on conflict(k) do update set v = excluded.v, at = now()`
  ]);
}
let tombDesde = null;
async function tombstonesDesde() {
  if (tombDesde == null) { const [x] = await sql`select v from kairoth_meta where k = 'tombstones_desde'`; tombDesde = x ? Number(x.v) : Date.now(); }
  return Math.max(tombDesde, Date.now() - TOMBSTONE_DIAS * 864e5);
}

/* Cuántos accesos usa una empresa y cuántos tiene */
async function accesos(emp) {
  const [x] = await sql`select e.max_usuarios m, e.plan, (select count(*)::int from users where emp = ${emp}) n from empresas e where e.id = ${emp}`;
  return x ? { usados: x.n, max: Number(x.m) || MAX_ACCESOS, ...(x.plan && PLANES[x.plan] ? { plan: PLANES[x.plan].nombre } : {}) } : { usados: 0, max: 0 };
}

/* ---------- Supersuite: ficha de una empresa (nombre, estado y accesos; nunca datos de sus documentos ni de sus personas) ---------- */
async function fichaEmpresa(emp) {
  const [x] = await sql`select e.id, e.nombre, e.estado, e.max_usuarios, e.plan, e.creada, (select count(*)::int from users where emp = e.id) usuarios from empresas e where e.id = ${emp}`;
  if (x) SS.ficha(x, MAX_ACCESOS);
  return x || null;
}

/* ---------- utilidades ---------- */
/* El tipo de un archivo lo declara el navegador; para los que se muestran en pantalla (imágenes y PDF) se comprueba que los
   primeros bytes correspondan. Si no, se guarda como binario genérico: se descarga, nunca se muestra. */
const FIRMAS = {
  'image/jpeg': b => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  'image/png': b => b.length > 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  'image/webp': b => b.length > 12 && b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP',
  'application/pdf': b => b.length > 5 && b.subarray(0, 1024).toString('latin1').includes('%PDF-')
};
function tipoReal(mime, buf) { const f = FIRMAS[mime]; return !f || f(buf) ? mime : 'application/octet-stream' }
/* Dirección del cliente. En Vercel la escribe la plataforma (x-vercel-forwarded-for / x-real-ip, y reemplaza la
   x-forwarded-for que mande el navegador), así que no se puede falsear. Fuera de Vercel se toma la última dirección de
   x-forwarded-for, la que agregó el proxy más cercano (la primera la puede inventar cualquiera), o la del socket. */
/* Región de la organización (país, zona, idioma, identificador fiscal), leída de config/empresa con 30 s de caché */
const Region = require('../public/region');
const REGIONES = new Map();
async function region(emp) {
  const c = REGIONES.get(emp);
  if (c && c.t > Date.now()) return c.r;
  let d = {};
  try { const [x] = await sql`select data from docs where emp = ${emp} and col = 'config' and id = 'empresa'`; d = (x && x.data) || {} }
  catch (e) { console.error('region', e.message) }
  const r = Region.region(d);
  REGIONES.set(emp, { r, t: Date.now() + 30e3 });
  return r;
}
const olvidarRegion = emp => REGIONES.delete(emp);
function ip(req) {
  const h = req.headers || {}, lista = x => String(x || '').split(',').map(s => s.trim()).filter(Boolean);
  const v = process.env.VERCEL
    ? lista(h['x-vercel-forwarded-for'])[0] || lista(h['x-real-ip'])[0] || lista(h['x-forwarded-for'])[0]
    : lista(h['x-forwarded-for']).pop() || lista(h['x-real-ip'])[0] || (req.socket && req.socket.remoteAddress);
  return String(v || '').slice(0, 64);
}
/* ¿Se pasó del tope? Cuenta una petición más para la clave `k` en una ventana de `min` minutos y responde true si
   superó `lim`. Si la base no responde se deja pasar (es un freno contra abuso, no un control de acceso). */
async function frenar(k, lim, min = 10) {
  try {
    const [r] = await sql`insert into limites(k, n, desde) values(${k}, 1, now())
      on conflict(k) do update set
        n = case when limites.desde < now() - make_interval(mins => ${min}) then 1 else limites.n + 1 end,
        desde = case when limites.desde < now() - make_interval(mins => ${min}) then now() else limites.desde end
      returning n`;
    if (Math.random() < 0.01) sql`delete from limites where desde < now() - interval '1 day'`.catch(() => {});
    return r.n > lim;
  } catch (e) { console.error('limites', e.message); return false; }
}
async function body(req) { if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) return req.body; try { return JSON.parse(Buffer.isBuffer(req.body) ? req.body.toString() : (req.body || '{}')) } catch { return {} } }
/* Auditoría: cada registro queda en la empresa del usuario (o en `emp` si se indica: órdenes de la Supersuite, intentos fallidos).
   Además viaja a la Supersuite como evento (solo empresa, módulo, operación e id opaco del usuario). */
async function audit(req, u, op, col, did, info, emp) {
  const e = emp !== undefined ? emp : (u && u.e) || null;
  try { await ensure(); await sql`insert into audit(emp, usr, rol, ip, op, col, did, info) values(${e}, ${u ? u.n : null}, ${u ? u.r : null}, ${ip(req)}, ${op}, ${col || null}, ${did || null}, ${info ? JSON.stringify(info) : null}::jsonb)` }
  catch (x) { console.error('audit', diagnostico(x)) }
  if (e) SS.evento(e, op, col, u && u.id);
}
/* Errores: el detalle queda en el registro del servidor; al navegador va un mensaje y un código para buscarlo */
// Un error de Postgres puede adjuntar la consulta, los parámetros y hasta la
// fila completa. Solo registrar clase, código y ubicación en el código propio.
function diagnostico(e) {
  const codigo=String(e?.code||'');
  const sitio=String(e?.stack||'').split('\n').slice(1)
    .map(line=>line.match(/\b((?:api|lib)\/[\w./-]+\.js:\d+:\d+)\)?$/)?.[1]).find(Boolean);
  return {
    tipo:['TypeError','RangeError','ReferenceError','SyntaxError'].includes(e?.name)?e.name:'Error',
    codigo:/^[A-Z0-9]{5}$|^(ETIMEDOUT|ECONNRESET|ECONNREFUSED)$/.test(codigo)?codigo:undefined,
    sitio
  };
}
function fail(res, e) {
  if ((e.code==='KAIROTH_PREVIEW_DB' || e.code==='KAIROTH_SIN_SECRETO') && !res.headersSent) { if (e.code==='KAIROTH_SIN_SECRETO') console.error(e.message); return res.status(503).json({error:e.message}); }
  const ref = crypto.randomBytes(4).toString('hex');
  console.error('ERR', ref, diagnostico(e));
  if (!res.headersSent) res.status(500).json({ error: 'Error del servidor (ref. ' + ref + '). Intenta de nuevo; si sigue, avisa al supervisor de tu empresa.' });
}
function nocache(res) { res.setHeader('Cache-Control', 'no-store'); }

module.exports = { origenAjeno, tipoReal, DAYS, HOURS_SHORT, MAX_ACCESOS, PLANES, cupoDe, TOMBSTONE_DIAS, tombstonesDesde, ensureTombstones, PRINCIPAL, EN_LINEA_S, claveDebil, okName, sql, ensure, ensureMultirubro, me, puede, Permisos, alcanceDe, conEmpresa, setSession, renovar, clearSession, okCorreo, forget, hashPw, checkPw, canWrite, canApprove, isAdmin, isSupervisor, presencia, lugar, body, audit, fail, ip, frenar, region, olvidarRegion, Region, nocache, ROLES, sha256, nuevoEnlace, urlBase, accesos, fichaEmpresa };
