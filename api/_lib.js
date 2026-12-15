const { neon } = require('@neondatabase/serverless');
const crypto = require('crypto');
const sql = neon(process.env.DATABASE_URL);
const SECRET = process.env.AUTH_SECRET || '';
const ROLES = ['admin', 'aprobador', 'editor', 'lector'];
const DAYS = 30, HOURS_SHORT = 12; // sesión recordada: 30 días deslizantes · sin recordar: 12 h y se borra al cerrar el navegador
const b64 = b => Buffer.from(b).toString('base64url');

/* ---------- esquema: tablas nuevas que se crean solas (idempotente, una vez por instancia) ---------- */
let ensured = null;
function ensure() {
  // Nunca bota la app: si algo no se puede crear (permisos de la base), se registra y se sigue sin esa mejora
  if (!ensured) ensured = (async () => {
    const run = async (n, q) => { try { await q() } catch (e) { console.error('ensure ' + n, e.message) } };
    await run('audit', () => sql`create table if not exists audit(id bigserial primary key, at timestamptz not null default now(), usr text, rol text, ip text, op text not null, col text, did text, info jsonb)`);
    await Promise.all([
      run('audit_at', () => sql`create index if not exists audit_at on audit(at)`),
      run('audit_col', () => sql`create index if not exists audit_col_at on audit(col, at)`),
      run('auth_fail', () => sql`create table if not exists auth_fail(k text primary key, n int not null default 0, first_at timestamptz not null default now(), until timestamptz)`),
      run('users_sv', () => sql`alter table users add column if not exists sv int not null default 0`),
      run('users_login', () => sql`alter table users add column if not exists last_login timestamptz`),
      run('users_prev', () => sql`alter table users add column if not exists prev_login timestamptz`),
      run('docs_updated', () => sql`create index if not exists docs_updated on docs(updated_at)`)
    ]);
  })();
  return ensured;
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

/* La cookie solo dice quién es. El rol y la vigencia se leen de la base en cada pedido (caché de 15 s por instancia):
   si el administrador quita permisos, borra al usuario o le cambia la clave, el cambio rige de inmediato. */
const cache = new Map();
async function me(req) {
  const t = cookie(req, 'poev'), p = verify(t); if (!p) return null;
  const c = cache.get(t); if (c && c.t > Date.now()) return c.u;
  await ensure();
  let r;
  try { r = await sql`select name, role, sv from users where name=${p.n}` }
  catch (e) { r = (await sql`select name, role from users where name=${p.n}`).map(x => ({ ...x, sv: 0 })) } // base sin la columna nueva
  const u = r.length && (r[0].sv || 0) === (p.v || 0) ? { n: r[0].name, r: ROLES.includes(r[0].role) ? r[0].role : 'lector', exp: p.exp, sv: r[0].sv || 0, rm: p.rm !== 0 } : null;
  if (cache.size > 500) cache.clear();
  cache.set(t, { u, t: Date.now() + 15000 });
  return u;
}
/* rm (recordar) = true: cookie persistente de 30 días. rm = false: cookie de sesión (sin Max-Age), vale 12 h como máximo */
function setSession(res, u, rm = true) {
  const exp = Date.now() + (rm ? DAYS * 864e5 : HOURS_SHORT * 36e5);
  res.setHeader('Set-Cookie', `poev=${sign({ n: u.name, v: u.sv || 0, exp, rm: rm ? 1 : 0 })}; Path=/; HttpOnly; Secure; SameSite=Strict${rm ? '; Max-Age=' + DAYS * 86400 : ''}`);
}
function clearSession(res) { res.setHeader('Set-Cookie', 'poev=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0'); }
function forget() { cache.clear(); }

/* ---------- permisos ---------- */
const canWrite = u => !!u && ['admin', 'aprobador', 'editor'].includes(u.r);
const canApprove = u => !!u && (u.r === 'admin' || u.r === 'aprobador');
const isAdmin = u => !!u && u.r === 'admin';

/* ---------- utilidades ---------- */
function ip(req) { return String(req.headers['x-forwarded-for'] || req.headers['x-real-ip'] || '').split(',')[0].trim().slice(0, 64); }
async function body(req) { if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) return req.body; try { return JSON.parse(Buffer.isBuffer(req.body) ? req.body.toString() : (req.body || '{}')) } catch { return {} } }
async function audit(req, u, op, col, did, info) {
  try { await ensure(); await sql`insert into audit(usr, rol, ip, op, col, did, info) values(${u ? u.n : null}, ${u ? u.r : null}, ${ip(req)}, ${op}, ${col || null}, ${did || null}, ${info ? JSON.stringify(info) : null}::jsonb)` }
  catch (e) { console.error('audit', e) }
}
/* Errores: el detalle queda en el registro del servidor; al navegador va un mensaje y un código para buscarlo */
function fail(res, e) {
  const ref = crypto.randomBytes(4).toString('hex');
  console.error('ERR', ref, e);
  if (!res.headersSent) res.status(500).json({ error: 'Error del servidor (ref. ' + ref + '). Intenta de nuevo; si sigue, avisa al administrador.' });
}
function nocache(res) { res.setHeader('Cache-Control', 'no-store'); }

module.exports = { DAYS, HOURS_SHORT, sql, ensure, me, setSession, clearSession, forget, hashPw, checkPw, canWrite, canApprove, isAdmin, body, audit, fail, ip, nocache, ROLES };
