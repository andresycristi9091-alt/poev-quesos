const L = require('./_lib');
/* Documentos tipo Firestore: ruta "col/id" o "poev/CODIGO/versiones/vN".
   Reglas de control documental (se aplican aquí, en el servidor; la app solo las refleja):
   - lector: solo lee.
   - editor: crea y edita borradores, tareas, personas, etc.
   - aprobador: además aprueba o deja obsoletos documentos (firma electrónica con su usuario y hora del servidor).
   - admin: todo, incluida la configuración del sistema y borrar documentos ya controlados.
   Cada escritura queda en la tabla audit (quién, cuándo, qué cambió). */
const COLS = ['etapas', 'quesos', 'poev', 'personas', 'capac', 'fuentes', 'config', 'tareas', 'bitacora', 'textos'];
const CONFIG_ADMIN = ['general', 'empresa', 'listas', 'estructura', 'campos', 'plantillas', 'induccion', 'guia'];
const MAX = 1.5e6; // tamaño máximo de un documento (bytes de JSON)
const SEG = /^[^\u0000-\u001f/]{1,120}$/;
const OVERLAP = 15000; // ms de solape entre consultas incrementales (escrituras que terminan tarde)

function parse(path) {
  const s = String(path || '').split('/');
  if (!s.every(x => SEG.test(x))) return null;
  if (s.length === 2 && COLS.includes(s[0])) return { col: s[0], id: s[1], top: s[0] };
  if (s.length === 4 && s[0] === 'poev' && s[2] === 'versiones') return { col: s.slice(0, 3).join('/'), id: s[3], top: 'versiones', code: s[1] };
  return null;
}
const okCol = c => COLS.includes(c) || /^poev\/[^\u0000-\u001f/]{1,120}\/versiones$/.test(c);
const ms = 'floor(extract(epoch from updated_at)*1000)::bigint';
const label = d => d && (d.titulo || d.nombre) ? String(d.titulo || d.nombre).slice(0, 120) : undefined;
function changed(a, b) {
  a = a || {}; b = b || {}; const out = [];
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) if (JSON.stringify(a[k]) !== JSON.stringify(b[k])) out.push(k);
  return out.slice(0, 30);
}

async function get(req, res, u) {
  const cols = String(req.query.cols || req.query.col || '').split(',').filter(Boolean);
  if (!cols.length || cols.length > 20 || !cols.every(okCol)) return res.status(400).json({ error: 'Colección no válida' });
  if (req.query.fmt !== '2') { // formato antiguo: { col: { id: data } }
    const out = {}; for (const c of cols) out[c] = {};
    const r = await L.sql`select col, id, data from docs where col = any(${cols})`;
    for (const x of r) out[x.col][x.id] = x.data;
    return res.json(out);
  }
  // Formato incremental: solo lo que cambió desde "since" (ms del servidor), más los borrados
  const since = Number(req.query.since) || 0;
  const [{ t }] = await L.sql`select floor(extract(epoch from clock_timestamp())*1000)::bigint t`;
  const d = {}, v = {}, del = {}; for (const c of cols) { d[c] = {}; v[c] = {}; }
  const rows = since
    ? await L.sql`select col, id, data, floor(extract(epoch from updated_at)*1000)::bigint v from docs where col = any(${cols}) and updated_at > to_timestamp(${(since - OVERLAP) / 1000})`
    : await L.sql`select col, id, data, floor(extract(epoch from updated_at)*1000)::bigint v from docs where col = any(${cols})`;
  for (const x of rows) { d[x.col][x.id] = x.data; v[x.col][x.id] = Number(x.v) || 0; }
  if (since) {
    const dr = await L.sql`select distinct col, did from audit where op = 'delete' and col = any(${cols}) and at > to_timestamp(${(since - OVERLAP) / 1000})`;
    for (const x of dr) if (!(x.did in d[x.col])) (del[x.col] = del[x.col] || []).push(x.did);
  }
  res.json({ t: Number(t), full: !since, d, v, del });
}

module.exports = async (req, res) => {
  L.nocache(res);
  try {
    await L.ensure();
    const u = await L.me(req); if (!u) return res.status(401).json({ error: 'Sesión vencida o usuario sin acceso. Vuelve a iniciar sesión.' });
    if (req.method === 'GET') return await get(req, res, u);
    if (req.method !== 'POST') return res.status(405).json({ error: 'Método no permitido' });
    if (!L.canWrite(u)) return res.status(403).json({ error: 'Tu usuario es solo de lectura' });
    const b = await L.body(req);
    const P = parse(b.path); if (!P) return res.status(400).json({ error: 'Ruta inválida' });
    const { col, id } = P, op = b.op;
    if (!['set', 'update', 'delete'].includes(op)) return res.status(400).json({ error: 'Operación desconocida' });
    let data = op === 'delete' ? null : b.data;
    if (op !== 'delete' && (!data || typeof data !== 'object' || Array.isArray(data))) return res.status(400).json({ error: 'Datos inválidos' });
    if (data && JSON.stringify(data).length > MAX) return res.status(413).json({ error: 'El documento es demasiado grande (máx. 1,5 MB). Usa fotos en vez de texto pegado muy largo.' });

    const cur = (await L.sql`select data, floor(extract(epoch from updated_at)*1000)::bigint v from docs where col = ${col} and id = ${id}`)[0];
    const old = cur ? cur.data || {} : null;

    /* --- permisos --- */
    if (col === 'config' && CONFIG_ADMIN.includes(id) && !L.isAdmin(u)) return res.status(403).json({ error: 'Solo el administrador puede cambiar la configuración del sistema' });
    const neu = op === 'delete' ? null : op === 'update' ? { ...(old || {}), ...data } : data;
    if (col === 'poev') {
      const was = old ? old.estado || 'Borrador' : null, est = neu ? neu.estado || 'Borrador' : null;
      if (neu && est !== was && (est === 'Aprobado' || est === 'Obsoleto') && !L.canApprove(u))
        return res.status(403).json({ error: 'Solo un aprobador o el administrador puede ' + (est === 'Aprobado' ? 'aprobar' : 'dejar obsoleto') + ' un documento' });
      if (op === 'delete' && old && ((was && was !== 'Borrador') || (+old.version || 0) > 0) && !L.isAdmin(u))
        return res.status(403).json({ error: 'Solo el administrador puede borrar un documento que ya fue revisado o aprobado' });
    }
    if (P.top === 'versiones' && neu && neu.estado === 'Aprobado' && !L.canApprove(u)) return res.status(403).json({ error: 'Solo un aprobador puede registrar una versión aprobada' });

    /* --- edición simultánea: si otro usuario guardó después de que abriste el documento --- */
    const base = Number(b.base);
    if (b.base != null && cur && Number(cur.v) > base && !b.force) {
      const w = (await L.sql`select usr, at from audit where col = ${col} and did = ${id} and op <> 'delete' order by id desc limit 1`)[0];
      return res.status(409).json({ error: 'Otra persona guardó cambios en este documento mientras lo editabas', conflict: { usr: w ? w.usr : '', at: w ? w.at : null } });
    }

    /* --- firma electrónica de aprobación y retiro (la pone el servidor, no se puede escribir a mano) --- */
    let snap = null;
    const restore = !!b.restore && L.isAdmin(u); // restaurar respaldo: conserva las firmas originales del archivo
    if (col === 'poev' && neu && !restore) {
      const was = old ? old.estado || 'Borrador' : null, ts = new Date().toISOString();
      if (neu.estado === 'Aprobado' && was !== 'Aprobado') {
        if (!(+neu.version > 0)) neu.version = 1;
        neu.firmas = { ...(neu.firmas || {}) };
        neu.firmas.aprobo = { ...(neu.firmas.aprobo || {}), usr: u.n, ts };
        neu.aprobacion = { usr: u.n, rol: u.r, ts };
        snap = { ...neu, archivado: ts.slice(0, 10) };
      }
      if (neu.estado === 'Obsoleto' && was !== 'Obsoleto') neu.retiro = { usr: u.n, rol: u.r, ts };
      if (neu.estado === 'En revisión' && was !== 'En revisión') neu.envioRevision = { usr: u.n, ts };
      data = op === 'update' ? { ...data, ...(neu.firmas ? { firmas: neu.firmas } : {}), ...(neu.aprobacion ? { aprobacion: neu.aprobacion, version: neu.version } : {}), ...(neu.retiro ? { retiro: neu.retiro } : {}), ...(neu.envioRevision ? { envioRevision: neu.envioRevision } : {}) } : neu;
    }

    let v = null;
    if (op === 'set') v = (await L.sql`insert into docs(col, id, data, updated_at) values(${col}, ${id}, ${JSON.stringify(data)}::jsonb, now()) on conflict(col, id) do update set data = excluded.data, updated_at = now() returning floor(extract(epoch from updated_at)*1000)::bigint v`)[0].v;
    else if (op === 'update') v = (await L.sql`insert into docs(col, id, data, updated_at) values(${col}, ${id}, ${JSON.stringify(data)}::jsonb, now()) on conflict(col, id) do update set data = docs.data || excluded.data, updated_at = now() returning floor(extract(epoch from updated_at)*1000)::bigint v`)[0].v;
    else await L.sql`delete from docs where col = ${col} and id = ${id}`;
    if (snap) await L.sql`insert into docs(col, id, data, updated_at) values(${'poev/' + id + '/versiones'}, ${'v' + snap.version}, ${JSON.stringify(snap)}::jsonb, now()) on conflict(col, id) do update set data = excluded.data, updated_at = now()`;

    const info = { restore: restore || undefined, campos: op === 'delete' ? undefined : changed(old, neu), nuevo: !old || undefined, estado: (neu || old || {}).estado, version: (neu || old || {}).version, titulo: label(neu || old) };
    if (old && neu && (old.estado || '') !== (neu.estado || '')) info.de = old.estado || 'Borrador';
    await L.audit(req, u, op === 'delete' ? 'delete' : old ? 'update' : 'create', col, id, info);
    res.json({ ok: true, v: v == null ? null : Number(v), stamp: snap ? neu.aprobacion : undefined });
  } catch (e) { L.fail(res, e); }
};
