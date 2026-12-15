const L = require('./_lib');
const crypto = require('crypto');
const OK = { 'image/jpeg': 1, 'image/png': 1, 'image/webp': 1, 'application/pdf': 1, 'text/plain': 1, 'text/markdown': 1, 'text/csv': 1, 'application/msword': 1, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 1, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 1, 'application/octet-stream': 1 };
module.exports = async (req, res) => {
  try {
    const u = L.me(req); if (!u) return res.status(401).end();
    if (req.method === 'GET') {
      const r = await L.sql`select mime,encode(data,'base64') d from blobs where id=${String(req.query.id)}`;
      if (!r.length) return res.status(404).end();
      const m = r[0].mime, img = /^image\//.test(m);
      res.setHeader('Content-Type', m); res.setHeader('Cache-Control', 'private, max-age=31536000, immutable');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      if (!img) { res.setHeader('Content-Security-Policy', 'sandbox'); res.setHeader('Content-Disposition', m === 'application/pdf' ? 'inline' : 'attachment'); }
      return res.send(Buffer.from(r[0].d, 'base64'));
    }
    if (!L.canWrite(u)) return res.status(403).json({ error: 'Solo lectura' });
    const chunks = []; for await (const c of req) chunks.push(c);
    const buf = Buffer.concat(chunks); if (!buf.length || buf.length > 4e6) return res.status(400).json({ error: 'Archivo vacío o de más de 4 MB' });
    const ct = String(req.headers['content-type'] || '').split(';')[0].trim();
    const mime = OK[ct] ? ct : 'application/octet-stream';
    const id = crypto.randomBytes(9).toString('base64url');
    await L.sql`insert into blobs(id,mime,data) values(${id},${mime},decode(${buf.toString('base64')},'base64'))`;
    res.json({ id });
  } catch (e) { res.status(500).json({ error: String(e.message || e) }); }
};
module.exports.config = { api: { bodyParser: false } };
