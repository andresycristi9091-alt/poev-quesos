const L = require('./_lib');
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const u = L.me(req);
    if (req.method === 'GET') {
      const [{ n }] = await L.sql`select count(*)::int n from users`;
      return res.json({ user: u ? { name: u.n, role: u.r } : null, setup: n === 0 });
    }
    const b = await L.body(req);
    const a = b.action;
    if (a === 'logout') { L.clearSession(res); return res.json({ ok: true }); }
    if (a === 'setup') {
      const [{ n }] = await L.sql`select count(*)::int n from users`;
      if (n > 0) return res.status(403).json({ error: 'Ya existe un administrador' });
      const name = String(b.name || '').trim(), pw = String(b.password || '');
      if (!name || pw.length < 8) return res.status(400).json({ error: 'Nombre y contraseña de al menos 8 caracteres' });
      await L.sql`insert into users(name,pw,role) values(${name},${L.hashPw(pw)},'admin')`;
      L.setSession(res, { name, role: 'admin' }); return res.json({ ok: true });
    }
    if (a === 'login') {
      const name = String(b.name || '').trim();
      const r = await L.sql`select name,pw,role from users where lower(name)=lower(${name})`;
      if (!r.length || !L.checkPw(String(b.password || ''), r[0].pw)) return res.status(401).json({ error: 'Usuario o contraseña incorrectos' });
      L.setSession(res, r[0]); return res.json({ ok: true });
    }
    if (!u) return res.status(401).json({ error: 'No autenticado' });
    if (a === 'password') {
      const pw = String(b.password || ''); if (pw.length < 8) return res.status(400).json({ error: 'Mínimo 8 caracteres' });
      await L.sql`update users set pw=${L.hashPw(pw)} where name=${u.n}`; return res.json({ ok: true });
    }
    if (u.r !== 'admin') return res.status(403).json({ error: 'Solo el administrador' });
    if (a === 'list') return res.json({ users: await L.sql`select name,role from users order by id` });
    if (a === 'create') {
      const name = String(b.name || '').trim(), pw = String(b.password || ''), role = ['admin', 'editor', 'lector'].includes(b.role) ? b.role : 'editor';
      if (!name || pw.length < 8) return res.status(400).json({ error: 'Nombre y contraseña de al menos 8 caracteres' });
      try { await L.sql`insert into users(name,pw,role) values(${name},${L.hashPw(pw)},${role})` } catch { return res.status(400).json({ error: 'Ese usuario ya existe' }) }
      return res.json({ ok: true });
    }
    if (a === 'role') {
      if (b.name === u.n) return res.status(400).json({ error: 'No puedes cambiar tu propio rol' });
      await L.sql`update users set role=${b.role} where name=${b.name} and ${['admin', 'editor', 'lector'].includes(b.role)}`; return res.json({ ok: true });
    }
    if (a === 'delete') {
      if (b.name === u.n) return res.status(400).json({ error: 'No puedes borrarte a ti mismo' });
      await L.sql`delete from users where name=${b.name}`; return res.json({ ok: true });
    }
    if (a === 'reset') {
      const pw = String(b.password || ''); if (pw.length < 8) return res.status(400).json({ error: 'Mínimo 8 caracteres' });
      await L.sql`update users set pw=${L.hashPw(pw)} where name=${b.name}`; return res.json({ ok: true });
    }
    res.status(400).json({ error: 'Acción desconocida' });
  } catch (e) { res.status(500).json({ error: String(e.message || e) }); }
};
