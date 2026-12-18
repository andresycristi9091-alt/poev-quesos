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
const CORREO_OCUPADO = 'Ese correo ya lo usa otra cuenta de Kairoth.';
const EXTERNO = 'Esa persona entra con su cuenta de otra empresa: su contraseña y su correo los maneja ella. Aquí puedes cambiar su rol o quitarla de tu empresa.';
/* ¿El correo ya es de otra cuenta, o choca con el nombre de otra? (así nunca hay dos cuentas que respondan al mismo texto) */
async function correoOcupado(c, salvo) {
  const [x] = await L.sql`select 1 from users where cuenta is null and id is distinct from ${salvo} and (lower(correo) = lower(${c}) or lower(name) = lower(${c})) limit 1`;
  return !!x;
}
async function fijarCorreo(id, c) {
  if (c && (await correoOcupado(c, id))) return CORREO_OCUPADO;
  try { await L.sql`update users set correo = ${c || null} where id = ${id} and cuenta is null` }
  catch (e) { if (e && e.code === '23505') return CORREO_OCUPADO; throw e }
  return '';
}
/* Empresas en que trabaja la cuenta: la suya y aquellas a las que se unió (solo las activas) */
async function misEmpresas(u) {
  const r = await L.sql`select u.emp id, e.nombre, u.role, u.cuenta is null propia from users u join empresas e on e.id = u.emp
    where (u.id = ${u.cid} or u.cuenta = ${u.cid}) and e.estado = 'activa' order by u.cuenta nulls first, e.nombre`;
  return r.map(x => ({ id: x.id, nombre: x.nombre, rol: x.role, propia: x.propia, actual: x.id === u.e }));
}
/* Sedes, unidades y perfiles de la empresa, con el catálogo de permisos (para la pantalla de administración) */
async function estructuraDe(emp) {
  const [unidades, perfiles] = await Promise.all([
    quiet(() => L.sql`select id, nombre, tipo, padre from unidades where emp = ${emp} order by nombre`),
    quiet(() => L.sql`select clave, nombre, base, permisos, origen from perfiles where emp = ${emp} and not borrado order by nombre`)
  ]);
  return { unidades: unidades || [], perfiles: perfiles || [], permisos: L.Permisos.PERMISOS, base: L.Permisos.BASE };
}
const invitacionesDe = async emp => (await quiet(() => L.sql`select left(hash, 12) id, role, por, nota, exp from invitaciones where emp = ${emp} and exp > now() order by creada`)) || [];
/* Abre la sesión de la cuenta `acc`, en la empresa de la fila vinculada `v` (o en la suya si v es null) */
async function entrar(req, res, acc, v, rm, kU) {
  if (kU) await quiet(() => L.sql`delete from auth_fail where k = ${kU}`);
  const fila = v || acc;
  await quiet(() => L.sql`update users set prev_login = last_login, last_login = now() where id = ${fila.id}`);
  await quiet(() => L.sql`update users set ultima = ${fila.emp} where id = ${acc.id}`);
  await L.audit(req, { id: fila.id, n: fila.name, r: fila.role, e: fila.emp }, kU ? 'login' : 'empresa_cambiada', null, null, rm ? null : { recordar: false });
  L.setSession(res, { id: acc.id, name: acc.name, sv: acc.sv, e: v ? v.emp : null, w: v ? v.sv : 0 }, rm);
  return res.json({ ok: true, name: acc.name, empresa: fila.emp });
}
const sinEnlace = 'El enlace no es válido o ya venció. Pide uno nuevo a quien te entregó la cuenta (o al supervisor de tu empresa).';

module.exports = async (req, res) => {
  L.nocache(res);
  try {
    await L.ensure();
    const u = await L.me(req);
    if (req.method === 'GET') {
      // Renueva la sesión de quien la usa a diario (deslizante): la recordada caduca tras 30 días sin entrar; la otra, tras 12 h sin uso
      if (u && u.exp - Date.now() < (u.rm ? (L.DAYS - 1) * 864e5 : (L.HOURS_SHORT - 1) * 36e5)) L.renovar(res, u);
      let prev = null, brand = null, acc = null, correo = null, empresas = [];
      if (u) {
        const x = await quiet(() => L.sql`select prev_login, correo from users where id = ${u.cid}`); prev = x && x[0] ? x[0].prev_login : null; correo = x && x[0] ? x[0].correo : null;
        empresas = (await quiet(() => misEmpresas(u))) || [];
        const e = await L.sql`select data->>'nombre' nombre, data->>'planta' planta from docs where emp = ${u.e} and col = 'config' and id = 'empresa'`;
        brand = { nombre: (e[0] && e[0].nombre) || u.en || '', planta: (e[0] && e[0].planta) || '' };
        if (L.puede(u, 'usuarios.admin')) acc = await L.accesos(u.e);
      }
      // Ya no hay «crear el primer administrador»: las empresas y su primer acceso los habilita la Supersuite
      const unidades = u ? ((await quiet(() => L.sql`select id, nombre, tipo, padre from unidades where emp = ${u.e} order by nombre`)) || []) : [];
      return res.json({ user: u ? { name: u.n, role: u.r, rm: u.rm, prev, cambiar: !!u.cambiar, correo, empresa: { id: u.e, nombre: u.en, accesos: acc }, empresas,
        permisos: [...u.p], perfil: u.perfil ? { clave: u.perfil.clave, nombre: u.perfil.nombre } : null, unidad: u.unidad, alcance: u.alcance, unidades } : null, setup: false, brand });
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
      /* se entra con el nombre de la cuenta o con su correo; las filas vinculadas (membresías) no tienen contraseña propia.
         Si un texto coincide con el correo de una cuenta y con el nombre de otra, manda el correo */
      const r = await L.sql`select u.id, u.name, u.pw, u.role, u.sv, u.emp, u.ultima, e.estado from users u left join empresas e on e.id = u.emp
        where u.cuenta is null and (lower(u.name) = lower(${name}) or lower(u.correo) = lower(${name}))
        order by (lower(u.correo) = lower(${name})) desc nulls last limit 1`;
      const ok = L.checkPw(String(b.password || '').slice(0, 200), r.length ? r[0].pw : DUMMY) && r.length > 0;
      if (!ok) {
        const lu = await fallo(kU, LIM_USER), li = await fallo(kI, LIM_IP), lc = await fallo(kC, LIM_CUENTA);
        await L.audit(req, null, 'login_fallido', null, null, { usuario: name.slice(0, 60), ...(lc ? { cuentaBloqueada: true } : {}) }, r.length ? r[0].emp : null);
        return res.status(lu || li || lc ? 429 : 401).json({ error: lu || li || lc ? `Demasiados intentos fallidos. Espera ${WIN} minutos.` : 'Usuario o contraseña incorrectos' });
      }
      const x = r[0];
      // vuelve a la última empresa en que trabajó (si sigue siendo miembro y está activa); si no, a la de su cuenta
      const [v] = x.ultima && x.ultima !== x.emp ? await L.sql`select u.id, u.name, u.role, u.sv, u.emp from users u join empresas e on e.id = u.emp and e.estado = 'activa' where u.cuenta = ${x.id} and u.emp = ${x.ultima}` : [];
      // la suspensión se informa solo a quien sabe la contraseña: así no se revela a terceros
      if (x.estado !== 'activa' && !v) {
        const [otra] = await L.sql`select u.id, u.name, u.role, u.sv, u.emp from users u join empresas e on e.id = u.emp and e.estado = 'activa' where u.cuenta = ${x.id} order by u.id limit 1`;
        if (!otra) return res.status(403).json({ error: SUSPENDIDA });
        return await entrar(req, res, x, otra, b.remember !== false, kU);
      }
      return await entrar(req, res, x, v || null, b.remember !== false, kU);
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
      await quiet(() => L.sql`delete from auth_fail where k like ${'u:' + y.name.toLowerCase().replace(/[%_\\]/g, '\\$&') + '|%'} or k = ${'c:' + y.name.toLowerCase()}`);
      await L.audit(req, { id: x.id, n: y.name, r: y.role, e: y.emp }, 'cuenta_activada', 'users', y.name);
      L.setSession(res, { id:x.id, name: y.name, sv: y.sv }, b.remember !== false);
      return res.json({ ok: true, name: y.name });
    }
    if (!u) return res.status(401).json({ error: 'No autenticado' });
    if (a === 'password') {
      const pw = String(b.password || '');
      const dbl = L.claveDebil(pw, u.cn); if (dbl) return res.status(400).json({ error: dbl });
      const [x] = await L.sql`select pw from users where id = ${u.cid}`;
      if (!L.checkPw(String(b.actual || '').slice(0, 200), x.pw)) return res.status(400).json({ error: 'La contraseña actual no es correcta' });
      if (L.checkPw(pw, x.pw)) return res.status(400).json({ error: 'La contraseña nueva debe ser distinta de la actual' });
      const [y] = await L.sql`update users set pw = ${L.hashPw(pw)}, sv = sv + 1, cambiar = false, act_hash = null, act_exp = null where id = ${u.cid} returning sv`;
      L.forget(); L.renovar(res, u, y.sv);
      await L.audit(req, u, 'clave_cambiada', 'users', u.cn);
      return res.json({ ok: true });
    }
    if (a === 'verify') { // confirma la contraseña de quien ya inició sesión (para guardarla en el gestor del navegador); cuenta como intento
      const kU = 'u:' + u.cn.toLowerCase() + '|' + L.ip(req);
      if (await bloqueado([kU])) return res.status(429).json({ error: `Demasiados intentos fallidos. Espera ${WIN} minutos.` });
      const [x] = await L.sql`select pw from users where id = ${u.cid}`;
      if (!L.checkPw(String(b.password || '').slice(0, 200), x.pw)) { const lu = await fallo(kU, LIM_USER); return res.status(lu ? 429 : 400).json({ error: lu ? `Demasiados intentos fallidos. Espera ${WIN} minutos.` : 'La contraseña no es correcta' }); }
      return res.json({ ok: true });
    }
    if (a === 'logout_others') { // invalida las demás sesiones de este usuario y deja abierta solo la de este equipo
      const [y] = await L.sql`update users set sv = sv + 1 where id = ${u.cid} returning sv`;
      L.forget(); L.renovar(res, u, y.sv);
      await L.audit(req, u, 'sesiones_cerradas', 'users', u.cn);
      return res.json({ ok: true });
    }
    if (a === 'mi_correo') { // el correo sirve para entrar; cambiarlo pide la contraseña actual
      const c = String(b.correo || '').trim().toLowerCase();
      if (c && !L.okCorreo(c)) return res.status(400).json({ error: 'Ese correo no parece válido' });
      const kU = 'u:' + u.cn.toLowerCase() + '|' + L.ip(req);
      if (await bloqueado([kU])) return res.status(429).json({ error: `Demasiados intentos fallidos. Espera ${WIN} minutos.` });
      const [x] = await L.sql`select pw from users where id = ${u.cid}`;
      if (!L.checkPw(String(b.actual || '').slice(0, 200), x.pw)) { const lu = await fallo(kU, LIM_USER); return res.status(lu ? 429 : 400).json({ error: lu ? `Demasiados intentos fallidos. Espera ${WIN} minutos.` : 'La contraseña no es correcta' }); }
      const e = await fijarCorreo(u.cid, c); if (e) return res.status(400).json({ error: e });
      await L.audit(req, u, 'correo_cambiado', 'users', u.cn);
      return res.json({ ok: true, correo: c || null });
    }
    /* Unirse a otra empresa con un enlace de invitación (#unirse=CÓDIGO) que entregó su supervisor: la persona entra con su
       cuenta de siempre y queda como miembro de esa empresa, con el rol de la invitación. Cuenta como un acceso de esa empresa. */
    if (a === 'unirse_info' || a === 'unirse') {
      const k = 'uni:' + L.ip(req);
      if (await bloqueado([k])) return res.status(429).json({ error: `Demasiados intentos. Espera ${WIN} minutos.` });
      const t = String(b.token || ''), h = /^[A-Za-z0-9_-]{20,100}$/.test(t) ? L.sha256(t) : '';
      const [inv] = h ? await L.sql`select i.emp, i.role, e.nombre, e.estado from invitaciones i join empresas e on e.id = i.emp where i.hash = ${h} and i.exp > now()` : [];
      if (!inv) { await fallo(k, LIM_ACT); return res.status(400).json({ error: 'La invitación no es válida o ya venció. Pide una nueva al supervisor de esa empresa.' }); }
      if (inv.estado !== 'activa') return res.status(403).json({ error: 'Esa empresa tiene el acceso a Kairoth suspendido.' });
      const [ya] = await L.sql`select 1 from users where (id = ${u.cid} or cuenta = ${u.cid}) and emp = ${inv.emp}`;
      if (ya) return res.status(400).json({ error: `Ya perteneces a ${inv.nombre}.` });
      const rol = L.ROLES.includes(inv.role) ? inv.role : 'editor';
      if (a === 'unirse_info') return res.json({ empresa: inv.nombre, rol, cuenta: u.cn });
      /* la empresa se bloquea; el cupo, el nombre libre y la invitación vigente se comprueban en la misma instrucción que
         inserta, y la invitación se borra solo si la membresía quedó creada (sirve una sola vez) */
      const [, ins] = await L.sql.transaction([
        L.sql`select id from empresas where id = ${inv.emp} for update`,
        L.sql`insert into users(emp, name, pw, role, cuenta) select ${inv.emp}, ${u.cn}, '!', ${rol}, ${u.cid}
          where exists (select 1 from invitaciones where hash = ${h} and exp > now())
            and not exists (select 1 from users where emp = ${inv.emp} and lower(name) = lower(${u.cn}))
            and (select count(*) from users where emp = ${inv.emp}) < (select max_usuarios from empresas where id = ${inv.emp})
          returning id`,
        L.sql`delete from invitaciones where hash = ${h} and exists (select 1 from users where cuenta = ${u.cid} and emp = ${inv.emp})`
      ]);
      if (!ins.length) {
        const [d] = await L.sql`select exists(select 1 from users where emp = ${inv.emp} and lower(name) = lower(${u.cn})) choca, exists(select 1 from invitaciones where hash = ${h}) vive`;
        if (!d.vive) return res.status(400).json({ error: 'La invitación ya se usó o venció.' });
        if (d.choca) return res.status(400).json({ error: `En ${inv.nombre} ya hay alguien con el usuario ${u.cn}. Pide al supervisor que lo revise.` });
        return res.status(403).json({ error: `${inv.nombre} ya usa todos sus accesos. Pide al supervisor que libere uno.` });
      }
      await L.audit(req, { id: ins[0].id, n: u.cn, r: rol, e: inv.emp }, 'membresia_aceptada', 'users', u.cn, { desde: u.e });
      await L.fichaEmpresa(inv.emp);
      return res.json({ ok: true, empresa: { id: inv.emp, nombre: inv.nombre } });
    }
    if (a === 'entrar_empresa') { // cambia la empresa en que trabaja (la cookie es una sola: las demás pestañas se recargan)
      const emp = String(b.emp || '');
      if (emp === u.e) return res.json({ ok: true });
      const [acc] = await L.sql`select u.id, u.name, u.role, u.sv, u.pw, u.emp, e.estado from users u join empresas e on e.id = u.emp where u.id = ${u.cid}`;
      if (emp === acc.emp) { if (acc.estado !== 'activa') return res.status(403).json({ error: SUSPENDIDA }); return await entrar(req, res, acc, null, u.rm, null); }
      const [v] = await L.sql`select u.id, u.name, u.role, u.sv, u.emp from users u join empresas e on e.id = u.emp and e.estado = 'activa' where u.cuenta = ${u.cid} and u.emp = ${emp}`;
      if (!v) return res.status(404).json({ error: 'No perteneces a esa empresa o su acceso está suspendido.' });
      return await entrar(req, res, acc, v, u.rm, null);
    }
    if (a === 'dejar_empresa') { // deja una empresa a la que se unió (no la de su cuenta)
      const emp = String(b.emp || '');
      const r = await L.sql`delete from users where cuenta = ${u.cid} and emp = ${emp} returning id, name, role`;
      if (!r.length) return res.status(404).json({ error: 'Solo puedes dejar empresas a las que te uniste con una invitación.' });
      await L.audit(req, { id: r[0].id, n: r[0].name, r: r[0].role, e: emp }, 'membresia_dejada', 'users', r[0].name);
      await L.fichaEmpresa(emp);
      if (emp === u.e) { const [acc] = await L.sql`select id, name, role, sv, emp from users where id = ${u.cid}`; return await entrar(req, res, acc, null, u.rm, null); }
      return res.json({ ok: true });
    }
    /* ---- administración de usuarios: solo el administrador y SOLO dentro de su empresa ---- */
    if (!L.puede(u, 'usuarios.admin')) return res.status(403).json({ error: 'Solo el supervisor administra los usuarios' });
    if (u.cambiar) return res.status(403).json({ error: 'Primero cambia tu contraseña (menú de tu usuario, arriba a la derecha)' });
    if (a === 'list') {
      return res.json({ users: await L.sql`select u.name, u.role, coalesce(u.last_login, c.last_login) last_login, coalesce(c.cambiar, u.cambiar) cambiar, coalesce(c.correo, u.correo) correo, u.cuenta is not null externo, u.perfil, u.unidad
        from users u left join users c on c.id = u.cuenta where u.emp = ${u.e} order by u.id`, accesos: await L.accesos(u.e), invitaciones: await invitacionesDe(u.e), ...(await estructuraDe(u.e)) });
    }
    const role = L.ROLES.includes(b.role) ? b.role : null, target = String(b.name || '').trim();
    if (a === 'create') {
      const pw = String(b.password || ''), cambiar = b.cambiar !== false, correo = String(b.correo || '').trim().toLowerCase();
      if (!L.okName(target)) return res.status(400).json({ error: 'El nombre de usuario debe tener de 2 a 60 caracteres' });
      if (correo && !L.okCorreo(correo)) return res.status(400).json({ error: 'Ese correo no parece válido' });
      if (correo && (await correoOcupado(correo, null))) return res.status(400).json({ error: CORREO_OCUPADO });
      const dbl = L.claveDebil(pw, target); if (dbl) return res.status(400).json({ error: dbl });
      const h = L.hashPw(pw);
      /* Tope de accesos: la fila de la empresa se bloquea y el conteo va en la misma instrucción que inserta,
         así dos administradores creando a la vez no pueden pasarse del máximo. */
      let r;
      try {
        r = (await L.sql.transaction([
          L.sql`select id from empresas where id = ${u.e} for update`,
          L.sql`insert into users(emp, name, pw, role, cambiar, correo) select ${u.e}, ${target}, ${h}, ${role || 'editor'}, ${cambiar}, ${correo || null}
            where not exists (select 1 from users where lower(name) = lower(${target}) or lower(correo) = lower(${target}))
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
      await L.audit(req, u, 'usuario_creado', 'users', target, { rol: role || 'editor', cambiar, ...(correo ? { correo: true } : {}) });
      await L.fichaEmpresa(u.e);
      return res.json({ ok: true, accesos: await L.accesos(u.e) });
    }
    if (a === 'role') {
      if (!role) return res.status(400).json({ error: 'Rol no válido' });
      // un perfil propio solo vale con su rol base: al cambiar el rol, el perfil se quita
      if (target === u.n) return res.status(400).json({ error: 'No puedes cambiar tu propio rol' });
      if (!(await L.sql`with cambio as (update users set role = ${role}, perfil = case when role = ${role} then perfil end where name = ${target} and emp = ${u.e} returning name,id),
        limpiar as (delete from sv_vinculos where supervisor in(select id from cambio) or autor in(select id from cambio))
        select name from cambio`).length) return res.status(404).json({ error: 'No existe ese usuario' });
      L.forget();
      await L.audit(req, u, 'rol_cambiado', 'users', target, { rol: role });
      return res.json({ ok: true });
    }
    if (a === 'delete') {
      if (target === u.n) return res.status(400).json({ error: 'No puedes borrarte a ti mismo' });
      /* si es miembro que viene de otra empresa, se le quita solo la membresía; su cuenta sigue en su empresa */
      const [bo] = await L.sql`delete from users where name = ${target} and emp = ${u.e} returning name, cuenta`;
      // (sus documentos conservan la unidad; su perfil y unidad se van con la fila)
      if (!bo) return res.status(404).json({ error: 'No existe ese usuario' });
      await quiet(() => L.sql`delete from evaluaciones where emp = ${u.e} and usr = ${target}`); // sus evaluaciones se van con su acceso; la auditoría queda
      L.forget();
      await L.audit(req, u, bo.cuenta ? 'membresia_quitada' : 'usuario_borrado', 'users', target);
      await L.fichaEmpresa(u.e);
      return res.json({ ok: true, accesos: await L.accesos(u.e) });
    }
    if (a === 'reset') {
      const pw = String(b.password || ''), cambiar = b.cambiar !== false;
      const dbl = L.claveDebil(pw, target); if (dbl) return res.status(400).json({ error: dbl });
      const h = L.hashPw(pw);
      const r = await L.sql`update users set pw = ${h}, sv = sv + 1, cambiar = ${cambiar}, act_hash = null, act_exp = null where name = ${target} and emp = ${u.e} and cuenta is null returning name`;
      if (!r.length) return res.status(404).json({ error: (await L.sql`select 1 from users where name = ${target} and emp = ${u.e}`).length ? EXTERNO : 'No existe ese usuario' });
      L.forget();
      // la clave nueva entra de inmediato: se borran los topes de esa cuenta en cada equipo y el de la cuenta desde cualquier red
      await L.sql`delete from auth_fail where k like ${'u:' + target.toLowerCase().replace(/[%_\\]/g, '\\$&') + '|%'} or k = ${'c:' + target.toLowerCase()}`;
      await L.audit(req, u, 'clave_restablecida', 'users', target, { cambiar });
      return res.json({ ok: true });
    }
    if (a === 'correo') { // el supervisor anota o corrige el correo de inicio de sesión de una cuenta de su empresa
      const c = String(b.correo || '').trim().toLowerCase();
      if (c && !L.okCorreo(c)) return res.status(400).json({ error: 'Ese correo no parece válido' });
      const [x] = await L.sql`select id, cuenta from users where name = ${target} and emp = ${u.e}`;
      if (!x) return res.status(404).json({ error: 'No existe ese usuario' });
      if (x.cuenta) return res.status(400).json({ error: EXTERNO });
      const e = await fijarCorreo(x.id, c); if (e) return res.status(400).json({ error: e });
      await L.audit(req, u, 'correo_cambiado', 'users', target);
      return res.json({ ok: true });
    }
    if (a === 'invitar') { // enlace para que alguien con cuenta en otra empresa se una a esta, con el rol elegido
      if (await L.frenar('inv:' + u.e, 30, 60)) return res.status(429).json({ error: 'Demasiadas invitaciones seguidas. Espera un rato.' });
      const ac = await L.accesos(u.e);
      if (ac.usados >= ac.max) return res.status(403).json({ error: `Tu empresa ya usa sus ${ac.max} accesos: libera uno antes de invitar.`, accesos: ac });
      const enl = L.nuevoEnlace(7), nota = String(b.nota || '').trim().slice(0, 80) || null;
      await L.sql`insert into invitaciones(hash, emp, role, por, nota, exp) values(${enl.hash}, ${u.e}, ${role || 'editor'}, ${u.n}, ${nota}, ${enl.exp.toISOString()})`;
      await L.audit(req, u, 'invitacion_creada', 'invitaciones', enl.hash.slice(0, 12), { rol: role || 'editor' });
      return res.json({ ok: true, enlace: L.urlBase(req) + '/#unirse=' + enl.token, vence: enl.exp, invitaciones: await invitacionesDe(u.e) });
    }
    /* ---- estructura: sedes y unidades, perfiles propios y asignación de cada persona ---- */
    if (a === 'organizacion') return res.json(await estructuraDe(u.e));
    if (a === 'unidad_guardar') {
      const id = String(b.id || '').trim().toUpperCase().slice(0, 40), nombre = String(b.nombre || '').trim().slice(0, 80);
      const tipo = b.tipo === 'sede' ? 'sede' : 'unidad', padre = b.padre ? String(b.padre) : null;
      if (!/^[A-Z0-9][A-Z0-9_-]{0,39}$/.test(id)) return res.status(400).json({ error: 'El código de la unidad usa letras, números, guion o guion bajo (por ejemplo SANTIAGO o BODEGA-1)' });
      if (nombre.length < 2) return res.status(400).json({ error: 'Escribe el nombre de la unidad' });
      if (padre) {
        if (padre === id) return res.status(400).json({ error: 'Una unidad no puede colgar de sí misma' });
        if (!(await L.sql`select 1 from unidades where emp = ${u.e} and id = ${padre}`).length) return res.status(400).json({ error: 'La unidad superior no existe' });
        // que no quede un ciclo: el padre no puede colgar (directa o indirectamente) de esta unidad
        if ((await L.alcanceDe(u.e, id)).includes(padre)) return res.status(400).json({ error: 'Así la unidad quedaría colgando de una de las suyas' });
      }
      const [n] = await L.sql`select count(*)::int n from unidades where emp = ${u.e}`;
      const ya = (await L.sql`select 1 from unidades where emp = ${u.e} and id = ${id}`).length;
      if (!ya && n.n >= 500) return res.status(400).json({ error: 'Se alcanzó el máximo de 500 unidades' });
      await L.sql`insert into unidades(emp, id, nombre, tipo, padre) values(${u.e}, ${id}, ${nombre}, ${tipo}, ${padre})
        on conflict(emp, id) do update set nombre = excluded.nombre, tipo = excluded.tipo, padre = excluded.padre`;
      await L.audit(req, u, ya ? 'unidad_cambiada' : 'unidad_creada', 'unidades', id, { nombre, tipo, padre });
      return res.json({ ok: true, ...(await estructuraDe(u.e)) });
    }
    if (a === 'unidad_borrar') {
      const id = String(b.id || '');
      const [uso] = await L.sql`select (select count(*)::int from unidades where emp = ${u.e} and padre = ${id}) hijas, (select count(*)::int from users where emp = ${u.e} and unidad = ${id}) personas,
        (select count(*)::int from docs where emp = ${u.e} and data->>'unidad' = ${id}) documentos`;
      if (uso.hijas || uso.personas || uso.documentos) return res.status(409).json({ error: `No se puede borrar: tiene ${[uso.hijas && uso.hijas + ' unidad(es) debajo', uso.personas && uso.personas + ' persona(s)', uso.documentos && uso.documentos + ' documento(s)'].filter(Boolean).join(', ')}. Muévelos primero.` });
      if (!(await L.sql`delete from unidades where emp = ${u.e} and id = ${id} returning id`).length) return res.status(404).json({ error: 'Esa unidad no existe' });
      await L.audit(req, u, 'unidad_borrada', 'unidades', id);
      return res.json({ ok: true, ...(await estructuraDe(u.e)) });
    }
    if (a === 'perfil_guardar') {
      const clave = String(b.clave || '').trim().toLowerCase().slice(0, 40), nombre = String(b.nombre || '').trim().slice(0, 60);
      if (!/^[a-z0-9][a-z0-9_-]{1,39}$/.test(clave) || L.ROLES.includes(clave)) return res.status(400).json({ error: 'El código del perfil usa minúsculas, números o guiones (por ejemplo jefe-turno) y no puede ser el de un rol' });
      if (nombre.length < 2) return res.status(400).json({ error: 'Escribe el nombre del perfil' });
      const [prev] = await L.sql`select base from perfiles where emp = ${u.e} and clave = ${clave} and not borrado`;
      const base = prev ? prev.base : (L.ROLES.includes(b.base) && b.base !== 'supervisor' ? b.base : null);
      if (!base) return res.status(400).json({ error: 'Elige el rol base del perfil' });
      const permisos = L.Permisos.limpiar(base, b.permisos);
      await L.sql`insert into perfiles(emp, clave, nombre, base, permisos) values(${u.e}, ${clave}, ${nombre}, ${base}, ${permisos})
        on conflict(emp, clave) do update set nombre = excluded.nombre, permisos = excluded.permisos, base = case when perfiles.borrado then excluded.base else perfiles.base end, borrado = false`;
      await L.audit(req, u, prev ? 'perfil_cambiado' : 'perfil_creado', 'perfiles', clave, { nombre, base, permisos });
      return res.json({ ok: true, ...(await estructuraDe(u.e)) });
    }
    if (a === 'perfil_borrar') {
      const clave = String(b.clave || '');
      // los que traen los paquetes se marcan como borrados (así una versión nueva del paquete no los repone)
      const r = await L.sql`update perfiles set borrado = true where emp = ${u.e} and clave = ${clave} and not borrado returning clave`;
      if (!r.length) return res.status(404).json({ error: 'Ese perfil no existe' });
      await L.sql`update users set perfil = null where emp = ${u.e} and perfil = ${clave}`;
      await L.audit(req, u, 'perfil_borrado', 'perfiles', clave);
      return res.json({ ok: true, ...(await estructuraDe(u.e)) });
    }
    if (a === 'asignar') { // unidad y perfil de una persona en esta empresa (vacío: toda la organización / solo su rol)
      const [x] = await L.sql`select id, role from users where name = ${target} and emp = ${u.e}`;
      if (!x) return res.status(404).json({ error: 'No existe ese usuario' });
      const unidad = b.unidad ? String(b.unidad) : null, perfil = b.perfil ? String(b.perfil) : null;
      if (unidad && !(await L.sql`select 1 from unidades where emp = ${u.e} and id = ${unidad}`).length) return res.status(400).json({ error: 'Esa unidad no existe' });
      if (perfil) {
        const [pf] = await L.sql`select base from perfiles where emp = ${u.e} and clave = ${perfil} and not borrado`;
        if (!pf) return res.status(400).json({ error: 'Ese perfil no existe' });
        if (pf.base !== x.role) return res.status(400).json({ error: `Ese perfil es para el rol ${pf.base}: cambia primero el rol de la persona` });
      }
      if (target === u.n && (unidad || perfil)) return res.status(400).json({ error: 'No puedes acotar tu propio acceso: pídelo a otro supervisor' });
      await L.sql`update users set unidad = ${unidad}, perfil = ${perfil} where id = ${x.id}`;
      await L.audit(req, u, 'acceso_asignado', 'users', target, { unidad, perfil });
      return res.json({ ok: true });
    }
    if (a === 'cancelar_invitacion') {
      const id = String(b.id || '');
      if (!/^[0-9a-f]{12}$/.test(id)) return res.status(400).json({ error: 'Invitación no válida' });
      const r = await L.sql`delete from invitaciones where emp = ${u.e} and left(hash, 12) = ${id} returning hash`;
      if (!r.length) return res.status(404).json({ error: 'Esa invitación ya no existe' });
      await L.audit(req, u, 'invitacion_cancelada', 'invitaciones', id);
      return res.json({ ok: true, invitaciones: await invitacionesDe(u.e) });
    }
    res.status(400).json({ error: 'Acción desconocida' });
  } catch (e) {
    if (e instanceof SinControl) { res.setHeader('Retry-After', '30'); return res.status(503).json({ error: SIN_CONTROL }); }
    L.fail(res, e);
  }
};
