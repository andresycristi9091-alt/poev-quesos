const L = require('./_lib');
const crypto = require('crypto');
const Archivos = require('../lib/archivos'); // bytes en la base o en un almacenamiento S3-compatible (lib/archivos.js)
const OK = { 'image/jpeg': 1, 'image/png': 1, 'image/webp': 1, 'application/pdf': 1, 'text/plain': 1, 'text/markdown': 1, 'text/csv': 1, 'application/msword': 1, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 1, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 1, 'application/octet-stream': 1 };
const ID = /^[A-Za-z0-9_.~-]{1,100}$/;
/* Archivos sin uso: los que no aparecen en ningún registro de la base (documentos, versiones archivadas, fuentes,
   configuración…), buscados como texto. Ante la duda se conservan: si el id aparece en cualquier parte, cuenta como usado.
   Solo se pueden borrar los que llevan más de GRACIA días subidos: uno reciente puede estar en un cambio guardado
   sin conexión que todavía no se sincroniza, o en un borrador del editor que aún no se guarda.
   Multiempresa: cada archivo es de una empresa (emp) y solo la ve, sube, restaura o libera esa empresa. */
const GRACIA = 30;
const num = x => Number(x) || 0;
async function referenciasMultirubro(e) {
  const [t]=await L.sql`select to_regclass('mr_versiones') is not null listo`;
  if (!t.listo) return '';
  const [r]=await L.sql`select coalesce(string_agg(b,' '),'') ids from (
    select blob b from mr_analisis where emp=${e} and blob is not null
    union all select (modelo#>'{proceso,metadatos_rubro,fotos_por_paso}')::text from mr_procesos where emp=${e}
    union all select (modelo#>'{proceso,metadatos_rubro,fotos_por_paso}')::text from mr_versiones where emp=${e}
  ) usados`;
  return r.ids;
}
async function estado(res, u) {
  await L.ensure();
  const e = u.e;
  // Espacio de ESTA empresa (la base se comparte entre empresas: su tamaño total no se muestra a ninguna)
  const [dt] = await L.sql`select coalesce(sum(pg_column_size(d.*)), 0)::bigint b from docs d where d.emp = ${e}`;
  const [at] = await L.sql`select count(*)::int n, min(at) desde, coalesce(sum(pg_column_size(a.*)), 0)::bigint b from audit a where a.emp = ${e}`;
  const dk = await L.sql`select case when col = 'poev' then 'poev' when col like 'poev/%/versiones' then 'versiones' else 'otros' end k, count(*)::int n from docs where emp = ${e} group by 1`;
  const [bl] = await L.sql`select count(*)::int n, coalesce(sum(coalesce(bytes, octet_length(data))), 0)::bigint b, count(*) filter (where data is null)::int fuera from blobs where emp = ${e}`;
  const multirubro=await referenciasMultirubro(e)+JSON.stringify(await L.sql`select distinct b.id from blobs b where b.emp=${e} and
    (exists(select 1 from sv_envios s where s.emp=b.emp and strpos(s.contenido::text,b.id)>0)
    or exists(select 1 from sv_productos p where p.emp=b.emp and strpos(p.publicado::text,b.id)>0))`);
  const su = await L.sql`with t as (select coalesce(string_agg(data::text, ' '), '') s from docs where emp = ${e})
    select b.id, b.mime, coalesce(b.bytes, octet_length(b.data))::bigint bytes, b.creado, (b.creado < now() - make_interval(days => ${GRACIA})) borrable
    from blobs b cross join t where b.emp = ${e} and strpos(t.s, b.id) = 0 and strpos(${multirubro},b.id)=0 order by b.creado nulls first, b.id`;
  const docs = { poev: 0, versiones: 0, otros: 0 }; for (const x of dk) docs[x.k] = x.n;
  const L2 = su.map(x => ({ id: x.id, mime: x.mime, bytes: num(x.bytes), creado: x.creado, borrable: !!x.borrable }));
  const B = L2.filter(x => x.borrable);
  const tablas = { docs: num(dt.b), blobs: num(bl.b), audit: num(at.b) };
  L.nocache(res);
  res.json({ gracia: GRACIA, empresa: true, db: tablas.docs + tablas.blobs + tablas.audit, tablas, docs, accesos: await L.accesos(e),
    archivos: { n: bl.n, bytes: num(bl.b), externos: bl.fuera, almacenamiento: Archivos.externo() ? 'externo' : 'base' }, audit: { n: at.n, desde: at.desde },
    sinUso: { n: L2.length, bytes: L2.reduce((a, x) => a + x.bytes, 0), borrables: B.length, bytesBorrables: B.reduce((a, x) => a + x.bytes, 0), lista: L2.slice(0, 300) } });
}
async function liberar(req, res, u) {
  const ch = []; let n = 0;
  for await (const c of req) { n += c.length; if (n > 2e5) return res.status(413).json({ error: 'Demasiados archivos de una vez' }); ch.push(c); }
  let b = {}; try { b = JSON.parse(Buffer.concat(ch).toString() || '{}') } catch { return res.status(400).json({ error: 'Pedido inválido' }) }
  const ids = [...new Set((Array.isArray(b.ids) ? b.ids : []).map(String).filter(x => ID.test(x)))].slice(0, 2000);
  if (!ids.length) return res.status(400).json({ error: 'No hay archivos para liberar' });
  // el servidor vuelve a comprobar, en la misma instrucción, que sigan sin uso y sean antiguos: nunca borra uno en uso
  const multirubro=await referenciasMultirubro(u.e);
  const r = await L.sql`with t as (select coalesce(string_agg(data::text, ' '), '') s from docs where emp = ${u.e})
    delete from blobs b using t where b.emp = ${u.e} and b.id = any(${ids}) and strpos(t.s, b.id) = 0 and strpos(${multirubro},b.id)=0 and not exists(select 1 from sv_envios s where s.emp=b.emp and strpos(s.contenido::text,b.id)>0)
      and not exists(select 1 from sv_productos p where p.emp=b.emp and strpos(p.publicado::text,b.id)>0)
      and b.creado < now() - make_interval(days => ${GRACIA})
    returning b.id, coalesce(b.bytes, octet_length(b.data))::bigint bytes, b.ubicacion`;
  await Archivos.quitar(r);
  const bytes = r.reduce((a, x) => a + num(x.bytes), 0);
  if (r.length) await L.audit(req, u, 'purge', 'blobs', null, { n: r.length, bytes, ids: r.slice(0, 200).map(x => x.id) });
  res.json({ ok: true, n: r.length, bytes, omitidos: ids.length - r.length });
}
module.exports = async (req, res) => {
  try {
    const u = await L.me(req);
    if (u?.r==='supervisor') return res.status(403).json({error:'Usa el panel de supervisión.'});
    if (!u) return res.status(401).end();
    if (req.method === 'GET' && req.query.estado != null) {
      if (!L.puede(u, 'config.editar')) return res.status(403).json({ error: 'Solo el supervisor ve el estado del sistema' });
      return await estado(res, u);
    }
    if (req.method === 'DELETE') {
      if (!L.puede(u, 'config.editar') || u.cambiar) return res.status(403).json({ error: 'Solo el supervisor puede liberar espacio' });
      return await liberar(req, res, u);
    }
    if (req.method === 'GET') {
      const id = String(req.query.id || ''); if (!ID.test(id)) return res.status(404).end();
      // /_blob/<empresa>/<id>: la URL lleva la empresa, así la caché del navegador (un año) nunca mezcla archivos de dos
      // empresas, y una pestaña que quedó abierta con otra empresa no recibe los de la sesión actual
      if (req.query.e != null && String(req.query.e) !== u.e) return res.status(404).end();
      const f = await Archivos.leer(L.sql, u.e, id);
      if (!f) return res.status(404).end();
      const m = f.mime, img = /^image\//.test(m);
      res.setHeader('Content-Type', m); res.setHeader('Cache-Control', 'private, no-store');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      if (!img) { res.setHeader('Content-Security-Policy', 'sandbox'); res.setHeader('Content-Disposition', m === 'application/pdf' ? 'inline' : 'attachment'); }
      return res.send(f.buf);
    }
    if (req.method !== 'POST') return res.status(405).end();
    if (!L.canWrite(u) || !L.puede(u, 'archivos.subir')) return res.status(403).json({ error: L.canWrite(u) ? 'Tu perfil no permite subir archivos' : 'Solo lectura' });
    // tope de subidas por persona (la restauración de un respaldo, que sube miles con su id, no cuenta)
    if (!req.query.id && await L.frenar('subir:' + u.id, 300, 10)) return res.status(429).json({ error: 'Subiste muchos archivos seguidos. Espera unos minutos y vuelve a intentar.' });
    const chunks = []; let n = 0;
    for await (const c of req) { n += c.length; if (n > 4e6) return res.status(413).json({ error: 'Archivo de más de 4 MB' }); chunks.push(c); }
    const buf = Buffer.concat(chunks); if (!buf.length) return res.status(400).json({ error: 'Archivo vacío' });
    const ct = String(req.headers['content-type'] || '').split(';')[0].trim();
    const mime = L.tipoReal(OK[ct] ? ct : 'application/octet-stream', buf);
    // restaurar un respaldo completo: el administrador vuelve a subir cada archivo con su id original
    const rid = String(req.query.id || '');
    if (rid) {
      if (!L.puede(u, 'config.editar')) return res.status(403).json({ error: 'Solo el supervisor puede restaurar archivos' });
      if (!ID.test(rid)) return res.status(400).json({ error: 'Id inválido' });
      const nuevo = await Archivos.guardar(L.sql, u.e, rid, mime, buf, { soloSiNuevo: true });
      if (nuevo) await L.audit(req, u, 'upload', 'blobs', rid, { mime, bytes: buf.length, restore: true });
      return res.json({ id: rid, existia: !nuevo });
    }
    const id = crypto.randomBytes(9).toString('base64url');
    await Archivos.guardar(L.sql, u.e, id, mime, buf);
    await L.audit(req, u, 'upload', 'blobs', id, { mime, bytes: buf.length });
    res.json({ id });
  } catch (e) { L.fail(res, e); }
};
module.exports.config = { api: { bodyParser: false } };
