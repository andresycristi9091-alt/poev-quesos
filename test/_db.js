/* Base Postgres real en memoria (PGlite) con la misma forma de uso que el driver HTTP de Neon:
   sql`...` (consulta perezosa que se ejecuta al esperarla) y sql.transaction([...]).
   Reemplaza a '@neondatabase/serverless' en require.cache ANTES de cargar la API, así el código de producción corre sin cambios. */
const path = require('path');
const { PGlite } = require('@electric-sql/pglite');

function crearSql(db) {
  const correr = (h, text, params) => h.query(text, params).then(r => r.rows);
  const sql = (strings, ...vals) => {
    let text = strings[0];
    vals.forEach((_, i) => { text += '$' + (i + 1) + strings[i + 1] });
    const q = { text, params: vals };
    q.then = (ok, no) => correr(db, text, vals).then(ok, no);
    q.catch = no => correr(db, text, vals).catch(no);
    return q;
  };
  sql.transaction = list => db.transaction(async tx => { const out = []; for (const q of list) out.push(await correr(tx, q.text, q.params)); return out });
  return sql;
}

async function montar() {
  const db = new PGlite({ parsers: { 20: v => v } }); // int8 como texto, igual que Neon
  const sql = crearSql(db);
  require.cache[require.resolve('@neondatabase/serverless')] = { id: 'neon-falso', filename: 'neon-falso', loaded: true, exports: { neon: () => sql } };
  process.env.AUTH_SECRET = 'secreto-de-prueba-'.repeat(3);
  return { db, sql };
}
/* Simula una instancia nueva de la función (vuelve a cargar los módulos de la API) */
function cargarApi() {
  const api = path.join(__dirname, '..', 'api');
  for (const k of Object.keys(require.cache)) if (k.startsWith(api)) delete require.cache[k];
  return {
    L: require('../api/_lib'), auth: require('../api/auth'), db: require('../api/db'), audit: require('../api/audit'),
    blob: require('../api/blob'), ordenes: require('../api/supersuite/ordenes'), revision: require('../api/revision'), equipo: require('../api/equipo'), salud: require('../api/salud'), v1: require('../api/v1')
  };
}

function req({ method = 'GET', query = {}, body, headers = {}, cookie, raw }) {
  const chunks = raw != null ? [Buffer.isBuffer(raw) ? raw : Buffer.from(String(raw))] : [];
  return {
    method, query, body, headers: { 'x-forwarded-for': '10.0.0.1', host: 'kairoth.test', ...headers, ...(cookie ? { cookie } : {}) },
    async *[Symbol.asyncIterator]() { for (const c of chunks) yield c }
  };
}
function res() {
  return {
    statusCode: 200, headers: {}, body: undefined, headersSent: false,
    status(n) { this.statusCode = n; return this },
    json(o) { this.body = JSON.parse(JSON.stringify(o)); this.headersSent = true; return this },
    setHeader(k, v) { this.headers[k.toLowerCase()] = v },
    send(b) { this.raw = b; this.headersSent = true; return this },
    end() { this.headersSent = true; return this }
  };
}
async function llamar(fn, opts) { const r = res(); await fn(req(opts), r); return r }
const cookieDe = r => { const c = String(r.headers['set-cookie'] || ''); const m = c.match(/^poev=([^;]*)/); return m && m[1] ? 'poev=' + m[1] : null };

module.exports = { montar, cargarApi, req, res, llamar, cookieDe };
