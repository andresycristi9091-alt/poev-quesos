const L = require('./_lib');
const WIN = 15, LIM_USER = 5, LIM_IP = 50; // minutos de bloqueo; fallos permitidos por usuario en un equipo y por red (la planta suele salir por una sola IP)
const okName = n => n.length >= 2 && n.length <= 40 && !/[\u0000-\u001f<>]/.test(n);
const DUMMY = L.hashPw('x'.repeat(12));

const quiet = async f => { try { return await f() } catch (e) { console.error('auth', e.message); return null } };
async function bloqueado(keys) {
  const r = await quiet(() => L.sql`select k from auth_fail where k = any(${keys}) and until > now()`);
  return !!(r && r.length);
}
async function fallo(k, lim) { return !!(await quiet(() => falloQ(k, lim))) }
async function falloQ(k, lim) {
  const r = await L.sql`insert into auth_fail(k, n, first_at) values(${k}, 1, now())
    on conflict(k) do update set
      n = case when auth_fail.first_at < now() - make_interval(mins => ${WIN}) then 1 else auth_fail.n + 1 end,
      first_at = case when auth_fail.first_at < now() - make_interval(mins => ${WIN}) then now() else auth_fail.first_at end
    returning n`;
  if (r[0].n >= lim) await L.sql`update auth_fail set until = now() + make_interval(mins => ${WIN}) where k = ${k}`;
  return r[0].n >= lim;
}

module.exports = async (req, res) => {
  L.nocache(res);
  try {
    await L.ensure();
    const u = await L.me(req);
    if (req.method === 'GET') {
      const [{ n }] = await L.sql`select count(*)::int n from users`;
      const e = await L.sql`select data->>'nombre' nombre, data->>'planta' planta from docs where col='config' and id='empresa'`;
      // Renueva la sesión de quien la usa a diario (deslizante): la recordada caduca tras 30 días sin entrar; la otra, tras 12 h sin uso
      if (u && u.exp - Date.now() < (u.rm ? (L.DAYS - 1) * 864e5 : (L.HOURS_SHORT - 1) * 36e5)) L.setSession(res, { name: u.n, sv: u.sv }, u.rm);
      let prev = null;
      if (u) { const x = await quiet(() => L.sql`select prev_login from users where name = ${u.n}`); prev = x && x[0] ? x[0].prev_login : null; }
      return res.json({ user: u ? { name: u.n, role: u.r, rm: u.rm, prev, cambiar: !!u.cambiar } : null, setup: n === 0, brand: e[0] ? { nombre: e[0].nombre || '', planta: e[0].planta || '' } : null });
    }
    const b = await L.body(req);
    const a = b.action;
    if (a === 'logout') { if (u) await L.audit(req, u, 'logout'); L.clearSession(res); return res.json({ ok: true }); }
    if (a === 'setup') {
      const name = String(b.name || '').trim(), pw = String(b.password || '');
      if (!okName(name)) return res.status(400).json({ error: 'El nombre de usuario debe tener de 2 a 40 caracteres' });
      const dbl = L.claveDebil(pw, name); if (dbl) return res.status(400).json({ error: dbl });
      const r = await L.sql`insert into users(name, pw, role) select ${name}, ${L.hashPw(pw)}, 'admin' where not exists (select 1 from users) returning name`;
      if (!r.length) return res.status(403).json({ error: 'Ya existe un administrador' });
      await L.audit(req, { n: name, r: 'admin' }, 'setup');
      L.setSession(res, { name, sv: 0 }, b.remember !== false); return res.json({ ok: true });
    }
    if (a === 'login') {
      const name = String(b.name || '').trim(), kU = 'u:' + name.toLowerCase() + '|' + L.ip(req), kI = 'ip:' + L.ip(req);
      if (await bloqueado([kU, kI])) return res.status(429).json({ error: `Demasiados intentos fallidos. Por seguridad, espera ${WIN} minutos o pide al administrador que revise tu clave.` });
      const r = await L.sql`select name, pw, role, sv from users where lower(name) = lower(${name})`;
      const ok = L.checkPw(String(b.password || '').slice(0, 200), r.length ? r[0].pw : DUMMY) && r.length > 0;
      if (!ok) {
        const lu = await fallo(kU, LIM_USER), li = await fallo(kI, LIM_IP);
        await L.audit(req, null, 'login_fallido', null, null, { usuario: name.slice(0, 40) });
        return res.status(lu || li ? 429 : 401).json({ error: lu || li ? `Demasiados intentos fallidos. Espera ${WIN} minutos.` : 'Usuario o contraseña incorrectos' });
      }
      await quiet(() => L.sql`delete from auth_fail where k = ${kU}`);
      await quiet(() => L.sql`update users set prev_login = last_login, last_login = now() where name = ${r[0].name}`);
      const rm = b.remember !== false;
      await L.audit(req, { n: r[0].name, r: r[0].role }, 'login', null, null, rm ? null : { recordar: false });
      L.setSession(res, r[0], rm); return res.json({ ok: true, name: r[0].name });
    }
    if (!u) return res.status(401).json({ error: 'No autenticado' });
    if (a === 'password') {
      const pw = String(b.password || '');
      const dbl = L.claveDebil(pw, u.n); if (dbl) return res.status(400).json({ error: dbl });
      const [x] = await L.sql`select pw from users where name = ${u.n}`;
      if (!L.checkPw(String(b.actual || '').slice(0, 200), x.pw)) return res.status(400).json({ error: 'La contraseña actual no es correcta' });
      if (L.checkPw(pw, x.pw)) return res.status(400).json({ error: 'La contraseña nueva debe ser distinta de la actual' });
      let y; try { [y] = await L.sql`update users set pw = ${L.hashPw(pw)}, sv = sv + 1, cambiar = false where name = ${u.n} returning sv` }
      catch (e) { [y] = await L.sql`update users set pw = ${L.hashPw(pw)}, sv = sv + 1 where name = ${u.n} returning sv` }
      L.forget(); L.setSession(res, { name: u.n, sv: y.sv }, u.rm);
      await L.audit(req, u, 'clave_cambiada', 'users', u.n);
      return res.json({ ok: true });
    }
    if (a === 'verify') { // confirma la contraseña de quien ya inició sesión (para guardarla en el gestor del navegador); cuenta como intento
      const kU = 'u:' + u.n.toLowerCase() + '|' + L.ip(req);
      if (await bloqueado([kU])) return res.status(429).json({ error: `Demasiados intentos fallidos. Espera ${WIN} minutos.` });
      const [x] = await L.sql`select pw from users where name = ${u.n}`;
      if (!L.checkPw(String(b.password || '').slice(0, 200), x.pw)) { const lu = await fallo(kU, LIM_USER); return res.status(lu ? 429 : 400).json({ error: lu ? `Demasiados intentos fallidos. Espera ${WIN} minutos.` : 'La contraseña no es correcta' }); }
      return res.json({ ok: true });
    }
    if (a === 'logout_others') { // invalida las demás sesiones de este usuario y deja abierta solo la de este equipo
      const [y] = await L.sql`update users set sv = sv + 1 where name = ${u.n} returning sv`;
      L.forget(); L.setSession(res, { name: u.n, sv: y.sv }, u.rm);
      await L.audit(req, u, 'sesiones_cerradas', 'users', u.n);
      return res.json({ ok: true });
    }
    if (u.r !== 'admin') return res.status(403).json({ error: 'Solo el administrador' });
    if (a === 'list') { // (base sin la columna «cambiar»: se lista igual)
      try { return res.json({ users: await L.sql`select name, role, last_login, cambiar from users order by id` }) }
      catch (e) { return res.json({ users: await L.sql`select name, role, last_login from users order by id` }) }
    }
    const role = L.ROLES.includes(b.role) ? b.role : null, target = String(b.name || '').trim();
    if (a === 'create') {
      const pw = String(b.password || ''), cambiar = b.cambiar !== false;
      if (!okName(target)) return res.status(400).json({ error: 'El nombre de usuario debe tener de 2 a 40 caracteres' });
      const dbl = L.claveDebil(pw, target); if (dbl) return res.status(400).json({ error: dbl });
      const h = L.hashPw(pw); let r;
      try { r = await L.sql`insert into users(name, pw, role, cambiar) select ${target}, ${h}, ${role || 'editor'}, ${cambiar} where not exists (select 1 from users where lower(name) = lower(${target})) returning name` }
      catch (e) { r = await L.sql`insert into users(name, pw, role) select ${target}, ${h}, ${role || 'editor'} where not exists (select 1 from users where lower(name) = lower(${target})) returning name` }
      if (!r.length) return res.status(400).json({ error: 'Ese usuario ya existe' });
      await L.audit(req, u, 'usuario_creado', 'users', target, { rol: role || 'editor', cambiar });
      return res.json({ ok: true });
    }
    if (a === 'role') {
      if (!role) return res.status(400).json({ error: 'Rol no válido' });
      if (target === u.n) return res.status(400).json({ error: 'No puedes cambiar tu propio rol' });
      if (!(await L.sql`update users set role = ${role} where name = ${target} returning name`).length) return res.status(404).json({ error: 'No existe ese usuario' });
      L.forget();
      await L.audit(req, u, 'rol_cambiado', 'users', target, { rol: role });
      return res.json({ ok: true });
    }
    if (a === 'delete') {
      if (target === u.n) return res.status(400).json({ error: 'No puedes borrarte a ti mismo' });
      if (!(await L.sql`delete from users where name = ${target} returning name`).length) return res.status(404).json({ error: 'No existe ese usuario' });
      L.forget();
      await L.audit(req, u, 'usuario_borrado', 'users', target);
      return res.json({ ok: true });
    }
    if (a === 'reset') {
      const pw = String(b.password || ''), cambiar = b.cambiar !== false;
      const dbl = L.claveDebil(pw, target); if (dbl) return res.status(400).json({ error: dbl });
      const h = L.hashPw(pw); let r;
      try { r = await L.sql`update users set pw = ${h}, sv = sv + 1, cambiar = ${cambiar} where name = ${target} returning name` }
      catch (e) { r = await L.sql`update users set pw = ${h}, sv = sv + 1 where name = ${target} returning name` }
      if (!r.length) return res.status(404).json({ error: 'No existe ese usuario' });
      L.forget();
      await L.sql`delete from auth_fail where k like ${'u:' + target.toLowerCase().replace(/[%_\\]/g, '\\$&') + '|%'}`;
      await L.audit(req, u, 'clave_restablecida', 'users', target, { cambiar });
      return res.json({ ok: true });
    }
    res.status(400).json({ error: 'Acción desconocida' });
  } catch (e) { L.fail(res, e); }
};
