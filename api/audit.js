const L = require('./_lib');
const Compat = require('../public/compat');
/* el registro conserva el nombre con que se escribió: la colección `quesos` de antes de la Fase 3 es hoy `productos` */
const nombres = c => { c = Compat.coleccion(c); return Compat.ANTIGUAS[c] ? [c, Compat.ANTIGUAS[c]] : [c]; };
/* Registro de auditoría.
   - ?doc=col/id : historial de un registro (cualquier usuario con sesión; sin IP).
   - ?estados=poev/<código> | multirubro/<id> : estados y versiones, igual para documentos y procesos.
   - sin doc     : registro completo con filtros (administrador y aprobador; la IP solo la ve el administrador).
   - POST {error} : la app informa un error del navegador (máx. 20 por usuario y hora).
   Multiempresa: cada consulta se limita a la empresa del usuario de la sesión (emp = u.e). */
module.exports = async (req, res) => {
  L.nocache(res);
  try {
    await L.ensure();
    const u = await L.me(req);
    if (u?.r==='supervisor') return res.status(403).json({error:'Usa el panel de supervisión.'});
    if (!u) return res.status(401).json({ error: 'No autenticado' });
    if (req.method === 'POST') {
      // errores de la app en el navegador: quedan en la auditoría (op error_cliente) para que el administrador los vea
      const b = await L.body(req), e = b && b.error;
      if (!e || typeof e !== 'object') return res.status(400).json({ error: 'Falta el error' });
      const cut = (v, n) => String(v == null ? '' : v).slice(0, n);
      const n = await L.sql`select count(*)::int n from audit where emp = ${u.e} and op = 'error_cliente' and usr = ${u.n} and at > now() - interval '1 hour'`;
      if (n[0].n >= 20) return res.status(202).json({ ok: true, omitido: true });
      await L.audit(req, u, 'error_cliente', 'app', cut(e.ruta, 80) || null, { msg: cut(e.msg, 300), src: cut(e.src, 200), stack: cut(e.stack, 1200), ua: cut(req.headers['user-agent'], 160), ver: cut(e.ver, 20) });
      return res.json({ ok: true });
    }
    if (req.method !== 'GET') return res.status(405).json({ error: 'Método no permitido' });
    const q = req.query, lim = Math.min(Math.max(parseInt(q.limit) || 100, 1), 500), before = parseInt(q.before) || null;
    /* ?estados=poev/<código> o ?estados=multirubro/<id>: historial único de estados y versiones (lib/historial.js),
       con la misma forma para un documento y para un proceso importado */
    if (q.estados) {
      const s = String(q.estados), i = s.indexOf('/'), col = s.slice(0, i), id = s.slice(i + 1);
      const H = require('../lib/historial');
      if (col === 'poev' && /^[A-Z0-9][A-Z0-9._-]{0,119}$/.test(id)) return res.json(await H.documento(L.sql, u.e, id));
      if (col === 'multirubro' && /^[0-9a-f-]{36}$/i.test(id)) {
        if (!(await L.sql`select to_regclass('mr_procesos') is not null ok`)[0].ok) return res.status(404).json({ error: 'No se encontró ese proceso.' });
        if (!(await L.sql`select 1 from mr_procesos where emp = ${u.e} and id = ${id}`).length) return res.status(404).json({ error: 'No se encontró ese proceso.' });
        return res.json(await H.proceso(L.sql, u.e, id));
      }
      return res.status(400).json({ error: 'Ruta inválida' });
    }
    if (q.doc) {
      const s = String(q.doc), i = s.lastIndexOf('/'); if (i < 1) return res.status(400).json({ error: 'Ruta inválida' });
      const rows = await L.sql`select id, at, usr, rol, op, col, did, info from audit where emp = ${u.e} and col = any(${nombres(s.slice(0, i))}) and did = ${s.slice(i + 1)} order by id desc limit ${lim}`;
      return res.json({ rows });
    }
    if (!L.puede(u, 'auditoria.ver')) return res.status(403).json({ error: 'Solo el supervisor o un aprobador puede ver el registro completo' });
    const col = q.col ? String(q.col) : null, usr = q.usr ? String(q.usr) : null, op = q.op ? String(q.op) : null;
    // fechas solo AAAA-MM-DD (otra cosa haría fallar la consulta) y el texto se busca literal: % y _ no son comodines
    const fecha = v => /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) && !isNaN(Date.parse(String(v))) ? String(v) : null;
    const desde = fecha(q.desde), hasta = fecha(q.hasta), txt = q.q ? '%' + String(q.q).toLowerCase().slice(0, 200).replace(/[\\%_]/g, '\\$&') + '%' : null;
    const rows = await L.sql`select id, at, usr, rol, op, col, did, info, ip from audit
      where emp = ${u.e}
        and (${before}::bigint is null or id < ${before}::bigint)
        and (${col}::text is null or col = any(${nombres(col || '')}) or col like ${(col || '') + '/%'})
        and (${usr}::text is null or usr = ${usr}::text)
        and (${op}::text is null or op = ${op}::text)
        and (${desde}::date is null or at >= ${desde}::date)
        and (${hasta}::date is null or at < ${hasta}::date + 1)
        and (${txt}::text is null or lower(coalesce(did, '') || ' ' || coalesce(usr, '') || ' ' || coalesce(info::text, '')) like ${txt}::text)
      order by id desc limit ${lim}`;
    if (!L.puede(u, 'usuarios.admin')) rows.forEach(r => delete r.ip);
    const users = await L.sql`select distinct usr from audit where emp = ${u.e} and usr is not null order by usr limit 200`;
    res.json({ rows, users: users.map(x => x.usr), more: rows.length === lim });
  } catch (e) { L.fail(res, e); }
};
