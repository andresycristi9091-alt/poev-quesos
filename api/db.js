const L = require('./_lib');
// Documentos tipo Firestore: ruta "col/id" o "col/id/sub/id2" -> col = todo menos el último tramo
const split = p => { const s = String(p).split('/').filter(Boolean); return [s.slice(0, -1).join('/'), s[s.length - 1]]; };
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const u = L.me(req); if (!u) return res.status(401).json({ error: 'No autenticado' });
    if (req.method === 'GET') {
      const cols = String(req.query.cols || req.query.col || '').split(',').filter(Boolean);
      const out = {};
      for (const c of cols) {
        const r = await L.sql`select id,data from docs where col=${c}`;
        out[c] = Object.fromEntries(r.map(x => [x.id, x.data]));
      }
      return res.json(out);
    }
    if (!L.canWrite(u)) return res.status(403).json({ error: 'Tu usuario es solo lectura' });
    const b = await L.body(req);
    const [col, id] = split(b.path); if (!col || !id) return res.status(400).json({ error: 'Ruta inválida' });
    if (b.op === 'set') { await L.sql`insert into docs(col,id,data) values(${col},${id},${JSON.stringify(b.data)}::jsonb) on conflict(col,id) do update set data=excluded.data, updated_at=now()`; }
    else if (b.op === 'update') { await L.sql`insert into docs(col,id,data) values(${col},${id},${JSON.stringify(b.data)}::jsonb) on conflict(col,id) do update set data=docs.data||excluded.data, updated_at=now()`; }
    else if (b.op === 'delete') { await L.sql`delete from docs where col=${col} and id=${id}`; }
    else return res.status(400).json({ error: 'Operación desconocida' });
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: String(e.message || e) }); }
};
