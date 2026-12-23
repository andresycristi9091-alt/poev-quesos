const crypto = require('crypto');
const L = require('./_lib');
const Reg = require('../public/registros');
const Det = require('../public/detenciones');
/* Fase 4.7 · API pública de solo lectura, con claves por organización.
   Claves (con sesión, quien cambia la configuración):
     GET  /api/v1?claves=1                         lista (nombre, creada, último uso, revocada); nunca la clave
     POST /api/v1 {action:'crear', nombre}         devuelve la clave UNA vez (kai_…); se guarda solo su huella SHA-256
     POST /api/v1 {action:'revocar', id}
   Datos (cabecera Authorization: Bearer kai_…), siempre de la organización de la clave:
     GET /api/v1?r=documentos                      lista maestra: código, título, tipo, etapa, estado, versión vigente y fecha
     GET /api/v1?r=documento&codigo=X              la versión VIGENTE del documento (nunca un borrador)
     GET /api/v1?r=registros&desde=AAAA-MM-DD      registros en terreno firmados (hasta 1000, del más nuevo)
     GET /api/v1?r=detenciones&desde=AAAA-MM-DD    para la macro del Excel: texto con los días marcados «listo» (hasta 31)
     GET /api/v1?r=kpi | r=riesgos                 indicadores con sus mediciones y matriz de riesgos
   Límite: 600 consultas cada 10 minutos por clave. Cada consulta actualiza «último uso». */
const PREFIJO = 'kai_';
let listo = null;
const tabla = () => listo || (listo = L.sql`create table if not exists api_claves(hash text primary key, emp text not null, id text not null, nombre text not null,
  por text, creada timestamptz not null default now(), ultimo timestamptz, revocada timestamptz)`.catch(e => { listo = null; throw e; }));
const vigente = d => { const est = d.estado || 'Borrador'; return est === 'Aprobado' ? +d.version || 1 : est !== 'Obsoleto' && d.vigente && +d.vigente.v ? +d.vigente.v : 0; };
const FECHA = /^\d{4}-\d\d-\d\d$/;

async function claves(req, res, u) {
  if (!L.puede(u, 'config.editar')) return res.status(403).json({ error: 'Solo quien cambia la configuración administra las claves de la API' });
  if (req.method === 'GET') {
    const rows = await L.sql`select id, nombre, por, creada, ultimo, revocada from api_claves where emp = ${u.e} order by creada desc`;
    return res.json({ claves: rows });
  }
  const b = await L.body(req);
  if (b.action === 'crear') {
    const nombre = String(b.nombre || '').trim().slice(0, 80);
    if (!nombre) return res.status(400).json({ error: 'Ponle un nombre a la clave (para qué sistema es)' });
    const [n] = await L.sql`select count(*)::int n from api_claves where emp = ${u.e} and revocada is null`;
    if (n.n >= 20) return res.status(400).json({ error: 'Hay 20 claves activas: revoca alguna antes de crear otra' });
    const token = PREFIJO + crypto.randomBytes(24).toString('base64url'), id = crypto.randomBytes(5).toString('hex');
    await L.sql`insert into api_claves(hash, emp, id, nombre, por) values(${L.sha256(token)}, ${u.e}, ${id}, ${nombre}, ${u.n})`;
    await L.audit(req, u, 'api_clave_creada', 'api', id, { nombre });
    return res.json({ ok: true, id, token });
  }
  if (b.action === 'revocar') {
    const r = await L.sql`update api_claves set revocada = now() where emp = ${u.e} and id = ${String(b.id || '')} and revocada is null returning id`;
    if (!r.length) return res.status(404).json({ error: 'No hay una clave activa con ese id' });
    await L.audit(req, u, 'api_clave_revocada', 'api', r[0].id, {});
    return res.json({ ok: true });
  }
  res.status(400).json({ error: 'Acción desconocida' });
}

async function datos(req, res, token) {
  const [k] = await L.sql`select emp, id from api_claves where hash = ${L.sha256(token)} and revocada is null`;
  if (!k) return res.status(401).json({ error: 'Clave de API no válida o revocada' });
  if (await L.frenar('api:' + k.id, 600, 10)) return res.status(429).json({ error: 'Demasiadas consultas: espera unos minutos' });
  L.sql`update api_claves set ultimo = now() where hash = ${L.sha256(token)}`.catch(() => {});
  const emp = k.emp, r = String(req.query.r || '');
  if (r === 'documentos') {
    const rows = await L.sql`select id, data from docs where emp = ${emp} and col = 'poev' order by id`;
    return res.json({ documentos: rows.map(({ id, data: d }) => ({ codigo: id, titulo: d.titulo || '', tipo: d.tipo || 'POEV', etapa: d.etapa || '', estado: d.estado || 'Borrador',
      vigente: vigente(d) || null, fechaAprob: (d.estado === 'Aprobado' ? d.fechaAprob : (d.vigente || {}).fecha) || null, unidad: d.unidad || null })) });
  }
  if (r === 'documento') {
    const codigo = String(req.query.codigo || '').toUpperCase();
    const [p] = await L.sql`select data from docs where emp = ${emp} and col = 'poev' and id = ${codigo}`;
    if (!p) return res.status(404).json({ error: 'No existe el documento' });
    const v = vigente(p.data || {});
    if (!v) return res.status(404).json({ error: 'El documento no tiene una versión vigente' });
    const d = (p.data.estado || 'Borrador') === 'Aprobado' ? p.data
      : ((await L.sql`select data from docs where emp = ${emp} and col = ${'poev/' + codigo + '/versiones'} and id = ${'v' + v}`)[0] || {}).data;
    if (!d) return res.status(404).json({ error: 'No se encontró la versión vigente archivada' });
    const { revisiones, asignado, plazo, aprobaciones, medicion, ...pub } = d; // lo interno de la revisión no sale
    return res.json({ codigo, version: v, documento: pub });
  }
  if (r === 'registros') {
    const desde = FECHA.test(String(req.query.desde || '')) ? req.query.desde : '0000-01-01';
    const rows = await L.sql`select id, data from docs where emp = ${emp} and col = 'registros' and coalesce(data#>>'{firma,ts}', '') >= ${desde}
      order by data#>>'{firma,ts}' desc limit 1000`;
    return res.json({ registros: rows.map(x => ({ id: x.id, ...x.data, cuenta: Reg.cuenta(x.data) })) });
  }
  if (r === 'detenciones') {
    const desde = String(req.query.desde || '');
    if (!FECHA.test(desde) || isNaN(Date.parse(desde))) return res.status(400).json({ error: 'Falta desde=AAAA-MM-DD' });
    const rows = await L.sql`select id, data from docs where emp = ${emp} and col = 'config' and (id = 'detenciones' or (id >= ${Det.PRE + Det.mas(desde, -21)} and id <= ${Det.PRE + '9999-12-31'}))`;
    const c = Object.fromEntries(rows.map(x => [x.id, x.data])); if (!c.detenciones) return res.status(404).json({ error: 'Detenciones no está configurado' });
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    return res.send(Det.paraExcelDesde(Det.diasDe(c), c.detenciones, desde, 31));
  }
  if (r === 'kpi' || r === 'riesgos') {
    const [c] = await L.sql`select data from docs where emp = ${emp} and col = 'config' and id = ${r}`;
    const o = Object.entries((c && c.data) || {}).filter(([id, x]) => id[0] !== '_' && x && typeof x === 'object').map(([id, x]) => ({ id, ...x }));
    return res.json({ [r]: o });
  }
  res.status(400).json({ error: 'Recurso desconocido. Usa r=documentos, documento, registros, detenciones, kpi o riesgos.' });
}

module.exports = async (req, res) => {
  L.nocache(res);
  try {
    await L.ensure(); await tabla();
    const auth = String((req.headers && req.headers.authorization) || '');
    const m = /^Bearer\s+(kai_[A-Za-z0-9_-]{20,80})$/.exec(auth);
    if (m) { if (req.method !== 'GET') return res.status(405).json({ error: 'La API pública es de solo lectura' }); return await datos(req, res, m[1]); }
    const u = await L.me(req);
    if (!u) return res.status(401).json({ error: 'Falta la clave de API (Authorization: Bearer kai_…) o la sesión' });
    if (req.method === 'GET' && !req.query.claves) return res.status(400).json({ error: 'Con sesión solo se administran las claves (?claves=1)' });
    if (!['GET', 'POST'].includes(req.method)) return res.status(405).json({ error: 'Método no permitido' });
    return await claves(req, res, u);
  } catch (e) { L.fail(res, e); }
};
