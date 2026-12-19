const L = require('./_lib');
const WIN = 15, LIM_USER = 5, LIM_IP = 50, LIM_ACT = 20, LIM_CUENTA = 30; // minutos de bloqueo; fallos permitidos por usuario en un equipo, por red (la planta suele salir por una sola IP) y de enlaces de activación por red
const DUMMY = L.hashPw('x'.repeat(12));
const SUSPENDIDA = 'El acceso de tu empresa a Kairoth está suspendido. Habla con quien te entregó la cuenta.';

const quiet = async f => { try { return await f() } catch (e) { console.error('auth', e.message); return null } };
/* El bloqueo por intentos fallidos no puede apagarse en silencio: si no se puede consultar o anotar un intento (tabla
   ausente, base caída), se rechaza el ingreso con 503 en vez de dejar probar claves sin tope. */
const SIN_CONTROL = 'No pudimos comprobar los intentos de acceso. Espera un momento y vuelve a intentar.';
class SinControl extends Error {}
async function bloqueado(keys) {
  try { return (await L.sql`select k from auth_fail where k = any(${keys}) and until > now()`).length > 0 }
  catch (e) { console.error('auth_fail', e.message); throw new SinControl(e.message) }
}
async function fallo(k, lim) {
  try { return await falloQ(k, lim) } catch (e) { console.error('auth_fail', e.message); throw new SinControl(e.message) }
}
async function falloQ(k, lim) {
  const r = await L.sql`insert into auth_fail(k, n, first_at) values(${k}, 1, now())
    on conflict(k) do update set
      n = case when auth_fail.first_at < now() - make_interval(mins => ${WIN}) then 1 else auth_fail.n + 1 end,
      first_at = case when auth_fail.first_at < now() - make_interval(mins => ${WIN}) then now() else auth_fail.first_at end
    returning n`;
  if (r[0].n >= lim) await L.sql`update auth_fail set until = now() + make_interval(mins => ${WIN}) where k = ${k}`;
  return r[0].n >= lim;
}
/* Usuario dueño de un enlace de activación vigente (de una empresa activa) */
async function porEnlace(token) {
  const t = String(token || '');
  if (!/^[A-Za-z0-9_-]{20,100}$/.test(t)) return null;
  const r = await L.sql`select u.id, u.name, u.role, u.sv, u.emp, e.nombre en, e.estado from users u join empresas e on e.id = u.emp where u.act_hash = ${L.sha256(t)} and u.act_exp > now()`;
  return r[0] || null;
}
const sinEnlace = 'El enlace no es válido o ya venció. Pide uno nuevo a quien te entregó la cuenta (o al supervisor de tu empresa).';

module.exports = async (req, res) => {
  L.nocache(res);
  try {
    await L.ensure();
    const u = await L.me(req);
    if (req.method === 'GET') {
      // Renueva la sesión de quien la usa a diario (deslizante): la recordada caduca tras 30 días sin entrar; la otra, tras 12 h sin uso
      if (u && u.exp - Date.now() < (u.rm ? (L.DAYS - 1) * 864e5 : (L.HOURS_SHORT - 1) * 36e5)) L.setSession(res, { id:u.id, name: u.n, sv: u.sv }, u.rm);
      let prev = null, brand = null, acc = null;
      if (u) {
        const x = await quiet(() => L.sql`select prev_login from users where name = ${u.n}`); prev = x && x[0] ? x[0].prev_login : null;
        const e = await L.sql`select data->>'nombre' nombre, data->>'planta' planta from docs where emp = ${u.e} and col = 'config' and id = 'empresa'`;
        brand = { nombre: (e[0] && e[0].nombre) || u.en || '', planta: (e[0] && e[0].planta) || '' };
        if (L.isAdmin(u)) acc = await L.accesos(u.e);
      }
      // Ya no hay «crear el primer administrador»: las empresas y su primer acceso los habilita la Supersuite
      return res.json({ user: u ? { name: u.n, role: u.r, rm: u.rm, prev, cambiar: !!u.cambiar, empresa: { id: u.e, nombre: u.en, accesos: acc } } : null, setup: false, brand });
    }
    if (L.origenAjeno(req)) return res.status(403).json({ error: 'Pedido de otro sitio rechazado' });
    const b = await L.body(req);
    const a = b.action;
    if (a === 'logout') { if (u) await L.audit(req, u, 'logout'); L.clearSession(res); return res.json({ ok: true }); }
    if (a === 'setup') return res.status(403).json({ error: 'Las empresas y su primer acceso se habilitan desde la Supersuite de Aether.' });
    if (a === 'login') {
      /* tres topes: la cuenta en un equipo (5), la red (50) y la cuenta desde cualquier red (30, contra intentos repartidos
         entre muchas direcciones). El de la cuenta no se borra al entrar: vence solo, a los 15 minutos */
      const name = String(b.name || '').trim().slice(0, 120), kU = 'u:' + name.toLowerCase() + '|' + L.ip(req), kI = 'ip:' + L.ip(req), kC = 'c:' + name.toLowerCase();
      if (await bloqueado([kU, kI, kC])) return res.status(429).json({ error: `Demasiados intentos fallidos. Por seguridad, espera ${WIN} minutos o pide al supervisor que revise tu clave.` });
      const r = await L.sql`select u.id, u.name, u.pw, u.role, u.sv, u.emp, e.estado from users u left join empresas e on e.id = u.emp where lower(u.name) = lower(${name})`;
      const ok = L.checkPw(String(b.password || '').slice(0, 200), r.length ? r[0].pw : DUMMY) && r.length > 0;
      if (!ok) {
        const lu = await fallo(kU, LIM_USER), li = await fallo(kI, LIM_IP), lc = await fallo(kC, LIM_CUENTA);
        await L.audit(req, null, 'login_fallido', null, null, { usuario: name.slice(0, 60), ...(lc ? { cuentaBloqueada: true } : {}) }, r.length ? r[0].emp : null);
        return res.status(lu || li || lc ? 429 : 401).json({ error: lu || li || lc ? `Demasiados intentos fallidos. Espera ${WIN} minutos.` : 'Usuario o contraseña incorrectos' });
      }
      const x = r[0];
      // la suspensión se informa solo a quien sabe la contraseña: así no se revela a terceros
      if (x.estado !== 'activa') return res.status(403).json({ error: SUSPENDIDA });
      await quiet(() => L.sql`delete from auth_fail where k = ${kU}`);
      await quiet(() => L.sql`update users set prev_login = last_login, last_login = now() where name = ${x.name}`);
      const rm = b.remember !== false;
      await L.audit(req, { id: x.id, n: x.name, r: x.role, e: x.emp }, 'login', null, null, rm ? null : { recordar: false });
      L.setSession(res, x, rm); return res.json({ ok: true, name: x.name });
    }
    /* Enlace de activación (lo entrega la Supersuite al crear la empresa o al restablecer un acceso):
       la persona crea su propia contraseña sin que nadie más la conozca. */
    if (a === 'activar_info' || a === 'activar') {
      const k = 'act:' + L.ip(req);
      if (await bloqueado([k])) return res.status(429).json({ error: `Demasiados intentos. Espera ${WIN} minutos.` });
      const x = await porEnlace(b.token);
      if (!x) { await fallo(k, LIM_ACT); return res.status(400).json({ error: sinEnlace }); }
      if (x.estado !== 'activa') return res.status(403).json({ error: SUSPENDIDA });
      if (a === 'activar_info') return res.json({ usuario: x.name, empresa: x.en });
      const pw = String(b.password || '');
      const dbl = L.claveDebil(pw, x.name); if (dbl) return res.status(400).json({ error: dbl });
      // el enlace se usa una sola vez: la condición sobre act_hash va en la misma instrucción que lo borra
      const [y] = await L.sql`update users set pw = ${L.hashPw(pw)}, sv = sv + 1, cambiar = false, act_hash = null, act_exp = null, prev_login = last_login, last_login = now()
        where id = ${x.id} and act_hash = ${L.sha256(String(b.token))} and act_exp > now() returning name, sv, role, emp`;
      if (!y) return res.status(400).json({ error: sinEnlace });
      L.forget();
      await quiet(() => L.sql`delete from auth_fail where k like ${'u:' + y.name.toLowerCase().replace(/[%_\\]/g, '\\$&') + '|%'}`);
      await L.audit(req, { id: x.id, n: y.name, r: y.role, e: y.emp }, 'cuenta_activada', 'users', y.name);
      L.setSession(res, { id:x.id, name: y.name, sv: y.sv }, b.remember !== false);
      return res.json({ ok: true, name: y.name });
    }
    if (!u) return res.status(401).json({ error: 'No autenticado' });
    if (a === 'password') {
      const pw = String(b.password || '');
      const dbl = L.claveDebil(pw, u.n); if (dbl) return res.status(400).json({ error: dbl });
      const [x] = await L.sql`select pw from users where name = ${u.n}`;
      if (!L.checkPw(String(b.actual || '').slice(0, 200), x.pw)) return res.status(400).json({ error: 'La contraseña actual no es correcta' });
      if (L.checkPw(pw, x.pw)) return res.status(400).json({ error: 'La contraseña nueva debe ser distinta de la actual' });
      const [y] = await L.sql`update users set pw = ${L.hashPw(pw)}, sv = sv + 1, cambiar = false, act_hash = null, act_exp = null where name = ${u.n} returning sv`;
      L.forget(); L.setSession(res, { id:u.id, name: u.n, sv: y.sv }, u.rm);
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
      L.forget(); L.setSession(res, { id:u.id, name: u.n, sv: y.sv }, u.rm);
      await L.audit(req, u, 'sesiones_cerradas', 'users', u.n);
      return res.json({ ok: true });
    }
    /* ---- administración de usuarios: solo el administrador y SOLO dentro de su empresa ---- */
    if (u.r !== 'admin') return res.status(403).json({ error: 'Solo el supervisor administra los usuarios' });
    if (u.cambiar) return res.status(403).json({ error: 'Primero cambia tu contraseña (menú de tu usuario, arriba a la derecha)' });
    if (a === 'list') {
      return res.json({ users: await L.sql`select name, role, last_login, cambiar from users where emp = ${u.e} order by id`, accesos: await L.accesos(u.e) });
    }
    const role = L.ROLES.includes(b.role) ? b.role : null, target = String(b.name || '').trim();
    if (a === 'create') {
      const pw = String(b.password || ''), cambiar = b.cambiar !== false;
      if (!L.okName(target)) return res.status(400).json({ error: 'El nombre de usuario debe tener de 2 a 60 caracteres' });
      const dbl = L.claveDebil(pw, target); if (dbl) return res.status(400).json({ error: dbl });
      const h = L.hashPw(pw);
      /* Tope de accesos: la fila de la empresa se bloquea y el conteo va en la misma instrucción que inserta,
         así dos administradores creando a la vez no pueden pasarse del máximo. */
      let r;
      try {
        r = (await L.sql.transaction([
          L.sql`select id from empresas where id = ${u.e} for update`,
          L.sql`insert into users(emp, name, pw, role, cambiar) select ${u.e}, ${target}, ${h}, ${role || 'editor'}, ${cambiar}
            where not exists (select 1 from users where lower(name) = lower(${target}))
              and (select count(*) from users where emp = ${u.e}) < (select max_usuarios from empresas where id = ${u.e})
            returning name`
        ]))[1];
      } catch (e) { if (e && e.code === '23505') return res.status(400).json({ error: 'Ese nombre de usuario ya está en uso en Kairoth: elige otro (por ejemplo, nombre.apellido)' }); throw e }
      if (!r.length) {
        const [d] = await L.sql`select exists(select 1 from users where lower(name) = lower(${target})) existe`;
        if (d.existe) return res.status(400).json({ error: 'Ese nombre de usuario ya está en uso en Kairoth: elige otro (por ejemplo, nombre.apellido)' });
        const ac = await L.accesos(u.e);
        return res.status(403).json({ error: `Tu empresa ya usa sus ${ac.max} accesos (máximo ${ac.max} por empresa). Borra un usuario que ya no se use para agregar otro.`, accesos: ac });
      }
      await L.audit(req, u, 'usuario_creado', 'users', target, { rol: role || 'editor', cambiar });
      await L.fichaEmpresa(u.e);
      return res.json({ ok: true, accesos: await L.accesos(u.e) });
    }
    if (a === 'role') {
      if (!role) return res.status(400).json({ error: 'Rol no válido' });
      if (target === u.n) return res.status(400).json({ error: 'No puedes cambiar tu propio rol' });
      if (!(await L.sql`with cambio as (update users set role = ${role} where name = ${target} and emp = ${u.e} returning name,id),
        limpiar as (delete from sv_vinculos where supervisor in(select id from cambio) or autor in(select id from cambio))
        select name from cambio`).length) return res.status(404).json({ error: 'No existe ese usuario' });
      L.forget();
      await L.audit(req, u, 'rol_cambiado', 'users', target, { rol: role });
      return res.json({ ok: true });
    }
    if (a === 'delete') {
      if (target === u.n) return res.status(400).json({ error: 'No puedes borrarte a ti mismo' });
      if (!(await L.sql`delete from users where name = ${target} and emp = ${u.e} returning name`).length) return res.status(404).json({ error: 'No existe ese usuario' });
      await quiet(() => L.sql`delete from evaluaciones where emp = ${u.e} and usr = ${target}`); // sus evaluaciones se van con su acceso; la auditoría queda
      L.forget();
      await L.audit(req, u, 'usuario_borrado', 'users', target);
      await L.fichaEmpresa(u.e);
      return res.json({ ok: true, accesos: await L.accesos(u.e) });
    }
    if (a === 'reset') {
      const pw = String(b.password || ''), cambiar = b.cambiar !== false;
      const dbl = L.claveDebil(pw, target); if (dbl) return res.status(400).json({ error: dbl });
      const h = L.hashPw(pw);
      const r = await L.sql`update users set pw = ${h}, sv = sv + 1, cambiar = ${cambiar}, act_hash = null, act_exp = null where name = ${target} and emp = ${u.e} returning name`;
      if (!r.length) return res.status(404).json({ error: 'No existe ese usuario' });
      L.forget();
      await L.sql`delete from auth_fail where k like ${'u:' + target.toLowerCase().replace(/[%_\\]/g, '\\$&') + '|%'}`;
      await L.audit(req, u, 'clave_restablecida', 'users', target, { cambiar });
      return res.json({ ok: true });
    }
    res.status(400).json({ error: 'Acción desconocida' });
  } catch (e) {
    if (e instanceof SinControl) { res.setHeader('Retry-After', '30'); return res.status(503).json({ error: SIN_CONTROL }); }
    L.fail(res, e);
  }
};
