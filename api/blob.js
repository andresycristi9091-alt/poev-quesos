const L = require('./_lib');
const crypto = require('crypto');
const OK = { 'image/jpeg': 1, 'image/png': 1, 'image/webp': 1, 'application/pdf': 1, 'text/plain': 1, 'text/markdown': 1, 'text/csv': 1, 'application/msword': 1, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 1, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 1, 'application/octet-stream': 1 };
module.exports = async (req, res) => {
  try {
    const u = await L.me(req); if (!u) return res.status(401).end();
    if (req.method === 'GET') {
      const id = String(req.query.id || ''); if (!/^[A-Za-z0-9_.~-]{1,100}$/.test(id)) return res.status(404).end();
      const r = await L.sql`select mime, encode(data, 'base64') d from blobs where id = ${id}`;
      if (!r.length) return res.status(404).end();
      const m = r[0].mime, img = /^image\//.test(m);
      res.setHeader('Content-Type', m); res.setHeader('Cache-Control', 'private, max-age=31536000, immutable');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      if (!img) { res.setHeader('Content-Security-Policy', 'sandbox'); res.setHeader('Content-Disposition', m === 'application/pdf' ? 'inline' : 'attachment'); }
      return res.send(Buffer.from(r[0].d, 'base64'));
    }
    if (req.method !== 'POST') return res.status(405).end();
    if (!L.canWrite(u)) return res.status(403).json({ error: 'Solo lectura' });
    const chunks = []; let n = 0;
    for await (const c of req) { n += c.length; if (n > 4e6) return res.status(413).json({ error: 'Archivo de más de 4 MB' }); chunks.push(c); }
    const buf = Buffer.concat(chunks); if (!buf.length) return res.status(400).json({ error: 'Archivo vacío' });
    const ct = String(req.headers['content-type'] || '').split(';')[0].trim();
    const mime = OK[ct] ? ct : 'application/octet-stream';
    // restaurar un respaldo completo: el administrador vuelve a subir cada archivo con su id original
    const rid = String(req.query.id || '');
    if (rid) {
      if (!L.isAdmin(u)) return res.status(403).json({ error: 'Solo el administrador puede restaurar archivos' });
      if (!/^[A-Za-z0-9_.~-]{1,100}$/.test(rid)) return res.status(400).json({ error: 'Id inválido' });
      const r = await L.sql`insert into blobs(id, mime, data) values(${rid}, ${mime}, decode(${buf.toString('base64')}, 'base64')) on conflict (id) do nothing returning id`;
      if (r.length) await L.audit(req, u, 'upload', 'blobs', rid, { mime, bytes: buf.length, restore: true });
      return res.json({ id: rid, existia: !r.length });
    }
    const id = crypto.randomBytes(9).toString('base64url');
    await L.sql`insert into blobs(id, mime, data) values(${id}, ${mime}, decode(${buf.toString('base64')}, 'base64'))`;
    await L.audit(req, u, 'upload', 'blobs', id, { mime, bytes: buf.length });
    res.json({ id });
  } catch (e) { L.fail(res, e); }
};
module.exports.config = { api: { bodyParser: false } };
