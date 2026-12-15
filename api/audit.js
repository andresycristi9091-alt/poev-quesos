const L = require('./_lib');
/* Registro de auditoría (solo lectura).
   - ?doc=col/id : historial de un registro (cualquier usuario con sesión; sin IP).
   - sin doc     : registro completo con filtros (administrador y aprobador; la IP solo la ve el administrador). */
module.exports = async (req, res) => {
  L.nocache(res);
  try {
    await L.ensure();
    const u = await L.me(req); if (!u) return res.status(401).json({ error: 'No autenticado' });
    if (req.method !== 'GET') return res.status(405).json({ error: 'Método no permitido' });
    const q = req.query, lim = Math.min(Math.max(parseInt(q.limit) || 100, 1), 500), before = parseInt(q.before) || null;
    if (q.doc) {
      const s = String(q.doc), i = s.lastIndexOf('/'); if (i < 1) return res.status(400).json({ error: 'Ruta inválida' });
      const rows = await L.sql`select id, at, usr, rol, op, col, did, info from audit where col = ${s.slice(0, i)} and did = ${s.slice(i + 1)} order by id desc limit ${lim}`;
      return res.json({ rows });
    }
    if (!L.canApprove(u)) return res.status(403).json({ error: 'Solo el administrador o un aprobador puede ver el registro completo' });
    const col = q.col ? String(q.col) : null, usr = q.usr ? String(q.usr) : null, op = q.op ? String(q.op) : null;
    const desde = q.desde ? String(q.desde) : null, hasta = q.hasta ? String(q.hasta) : null, txt = q.q ? '%' + String(q.q).toLowerCase() + '%' : null;
    const rows = await L.sql`select id, at, usr, rol, op, col, did, info, ip from audit
      where (${before}::bigint is null or id < ${before}::bigint)
        and (${col}::text is null or col = ${col}::text or col like ${(col || '') + '/%'})
        and (${usr}::text is null or usr = ${usr}::text)
        and (${op}::text is null or op = ${op}::text)
        and (${desde}::date is null or at >= ${desde}::date)
        and (${hasta}::date is null or at < ${hasta}::date + 1)
        and (${txt}::text is null or lower(coalesce(did, '') || ' ' || coalesce(usr, '') || ' ' || coalesce(info::text, '')) like ${txt}::text)
      order by id desc limit ${lim}`;
    if (!L.isAdmin(u)) rows.forEach(r => delete r.ip);
    const users = await L.sql`select distinct usr from audit where usr is not null order by usr limit 200`;
    res.json({ rows, users: users.map(x => x.usr), more: rows.length === lim });
  } catch (e) { L.fail(res, e); }
};
