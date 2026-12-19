const crypto = require('crypto');
const L = require('../_lib');
const SS = require('../_supersuite');
const PAQ = require('../../lib/multirubro/paquetes');
/* Órdenes de la Supersuite (consola SaaS del ecosistema Aether) para Kairoth.
   Es la ÚNICA vía para crear empresas, habilitar su primer acceso, suspenderlas o reactivarlas y ajustar su tope de accesos:
   Kairoth no tiene superusuarios ni pantalla de plataforma (igual que Aether). Dentro de cada empresa, su administrador
   gestiona sus propios usuarios (hasta MAX_ACCESOS).

   Protocolo (el mismo del SDK de la Supersuite que usa Aether): POST con el cuerpo JSON de la orden
   { id, tipo, clienteId, datos, creadaEn, intento } y la cabecera `X-Supersuite-Firma: t=<unix>,v1=<hmac>`, donde
   v1 = HMAC-SHA256(SUPERSUITE_WEBHOOK_SECRET, `${t}.${cuerpo}`) en hex; se rechaza si t tiene más de 5 minutos.
   Responde 200 { ok, mensaje, datos }; 401 si la firma no vale; 503 si Kairoth no tiene el secreto configurado.
   Todas las órdenes son idempotentes: si la confirmación se pierde, la Supersuite la reentrega. */
const QUIEN = { n: 'supersuite', r: 'plataforma' };
const MAX_BODY = 256 * 1024;
const VIGENCIA_ENLACE = 7; // días

function firmaValida(secreto, cabecera, cuerpo, tolS = 300) {
  if (!secreto || !cabecera) return false;
  const partes = Object.fromEntries(String(cabecera).split(',').map(p => { const i = p.indexOf('='); return [p.slice(0, i).trim(), p.slice(i + 1).trim()] }));
  const t = Number(partes.t);
  if (!Number.isFinite(t) || Math.abs(Date.now() / 1000 - t) > tolS || !partes.v1) return false;
  const esperado = Buffer.from(crypto.createHmac('sha256', secreto).update(`${t}.${cuerpo}`).digest('hex'));
  const recibido = Buffer.from(String(partes.v1));
  return esperado.length === recibido.length && crypto.timingSafeEqual(esperado, recibido);
}
/* Cuerpo crudo, tal como llegó (la firma se calcula sobre esos bytes). Vercel lo deja disponible en el stream. */
async function crudo(req) {
  if (typeof req.rawBody === 'string') return req.rawBody;
  const ch = []; let n = 0;
  for await (const c of req) { n += c.length; if (n > MAX_BODY) return null; ch.push(Buffer.from(c)); }
  if (n) return Buffer.concat(ch).toString('utf8');
  return typeof req.body === 'string' ? req.body : Buffer.isBuffer(req.body) ? req.body.toString('utf8') : '';
}

const texto = (v, max = 200) => (typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '').slice(0, max);
const primero = (d, ...ks) => { for (const k of ks) { const v = texto(d[k]); if (v) return v } return '' };
async function empresaDe(o) {
  if (!o.clienteId) throw new Error('La orden no indica la empresa (clienteId)');
  const [e] = await L.sql`select id, nombre, estado, max_usuarios, plan from empresas where id = ${String(o.clienteId)}`;
  if (!e) throw new Error(`La empresa ${o.clienteId} no existe en Kairoth`);
  return e;
}
const enlaceDe = (req, token) => L.urlBase(req) + '/#activar=' + token;
const audita = (req, emp, op, did, info) => L.audit(req, QUIEN, op, 'empresas', did, info, emp);

/* Usuario por el nombre que trae la orden, o el primer administrador de la empresa */
async function usuarioDe(e, d) {
  const n = primero(d, 'usuario', 'adminUsuario', 'correoDueno', 'adminCorreo');
  /* solo cuentas propias de la empresa (las de quienes se unieron desde otra empresa se restablecen allá); por nombre o correo */
  const r = n ? await L.sql`select id, name, role from users where emp = ${e.id} and cuenta is null and (lower(name) = lower(${n}) or lower(correo) = lower(${n}))`
    : await L.sql`select id, name, role from users where emp = ${e.id} and cuenta is null and role = 'admin' order by id limit 1`;
  if (!r.length) throw new Error(n ? `${n} no es un usuario de ${e.nombre}` : `${e.nombre} no tiene administrador`);
  return r[0];
}

/* ---- empresa.crear: la empresa y su primer acceso (administrador) ----
   datos: razonSocial (o nombre), rut (opcional), usuariosMax (1 a 3, por omisión 3),
          usuario del administrador: adminUsuario | usuario | correoDueno | adminCorreo | nombreDueno,
          adminClave (opcional). Con clave, debe cambiarla al primer ingreso; sin clave, la respuesta trae un enlace
          de activación de un solo uso (7 días) para que la persona cree la suya. */
async function crearEmpresa(o, req) {
  const d = o.datos || {};
  const nombre = primero(d, 'razonSocial', 'nombre', 'empresa');
  if (nombre.length < 2) throw new Error('Falta el nombre de la empresa (razonSocial)');
  const usuario = (primero(d, 'adminUsuario', 'usuario', 'correoDueno', 'adminCorreo') || primero(d, 'nombreDueno', 'adminNombre')).replace(/^(.*@.*)$/, m => m.toLowerCase());
  if (!usuario) throw new Error('Falta el usuario del administrador (adminUsuario o correoDueno)');
  if (!L.okName(usuario)) throw new Error('El usuario del administrador debe tener de 2 a 60 caracteres, sin < ni >');
  const { plan, max } = L.cupoDe(d, 3);
  const clave = typeof d.adminClave === 'string' ? d.adminClave : '';
  if (clave) { const dbl = L.claveDebil(clave, usuario); if (dbl) throw new Error('adminClave: ' + dbl) }
  const origen = 'supersuite:' + o.id;

  // Reentrega de la misma orden: no se crea otra empresa. Si el administrador aún no activa su cuenta, se le da un enlace nuevo.
  const [ya] = await L.sql`select id, nombre from empresas where origen = ${origen}`;
  if (ya) return reentrega(ya, req);
  const [ocupado] = await L.sql`select 1 from users where lower(name) = lower(${usuario}) or lower(correo) = lower(${usuario})`;
  if (ocupado) throw new Error(`El usuario «${usuario}» ya existe en Kairoth (los nombres de usuario son únicos en toda la plataforma): usa otro`);

  // el correo del dueño (si viene y nadie lo usa) también le sirve para entrar
  let correo = String(primero(d, 'correoDueno', 'adminCorreo') || '').trim().toLowerCase();
  if (correo && (!L.okCorreo(correo) || (await L.sql`select 1 from users where lower(correo) = ${correo} or (lower(name) = ${correo} and lower(name) <> lower(${usuario}))`).length)) correo = '';
  const id = 'emp_' + crypto.randomBytes(5).toString('hex');
  const p = d.rubro ? PAQ.paquete(d.rubro) : null;
  if (p) {
    await L.ensureMultirubro();
    const [tabla]=await L.sql`select to_regclass('mr_paquetes') is not null lista`;
    if (!tabla.lista) throw new Error('Aplica primero las migraciones multirubro.');
  }
  const enl = clave ? null : L.nuevoEnlace(VIGENCIA_ENLACE);
  const pw = L.hashPw(clave || crypto.randomBytes(24).toString('base64url')); // sin clave: una al azar que nadie conoce
  try {
    await L.sql.transaction([
      L.sql`insert into empresas(id, nombre, rut, max_usuarios, plan, origen) values(${id}, ${nombre}, ${texto(d.rut, 20) || null}, ${max}, ${plan}, ${origen})`,
      L.sql`insert into users(emp, name, pw, role, cambiar, act_hash, act_exp, correo) values(${id}, ${usuario}, ${pw}, 'admin', true, ${enl ? enl.hash : null}, ${enl ? enl.exp.toISOString() : null}, ${correo || null})`,
      ...(p ? PAQ.consultasSemilla(L.sql,id,p) : [])
    ]);
  } catch (e) {
    if (e && e.code === '23505') {
      const [otra] = await L.sql`select id, nombre from empresas where origen = ${origen}`;
      if (otra) return reentrega(otra, req); // la misma orden llegó dos veces a la vez
      throw new Error(`El usuario «${usuario}» ya existe en Kairoth: usa otro`);
    }
    throw e;
  }
  await audita(req, id, 'empresa_creada', id, { orden: o.id, usuario, max });
  await L.fichaEmpresa(id);
  /** @type {Record<string, any>} */
  const datos = { empresaId: id, usuario, accesosMax: max, ...(p?{rubro:p.id}:{}) };
  if (enl) Object.assign(datos, { enlaceActivacion: enlaceDe(req, enl.token), enlaceVence: enl.exp.toISOString() });
  return {
    mensaje: `Empresa ${nombre} creada en Kairoth (hasta ${max} accesos). Administrador: ${usuario}. ` +
      (enl ? `Entrégale este enlace para que cree su contraseña (un solo uso, vence en ${VIGENCIA_ENLACE} días): ${datos.enlaceActivacion}` : 'Entra con la clave inicial y deberá cambiarla en su primer ingreso.'),
    datos
  };
}
async function reentrega(e, req) {
  const [adm] = await L.sql`select id, name, act_hash from users where emp = ${e.id} and cuenta is null and role = 'admin' order by id limit 1`;
  if (!adm || !adm.act_hash) return { mensaje: `La empresa ${e.nombre} ya estaba creada`, datos: { empresaId: e.id } };
  const enl = L.nuevoEnlace(VIGENCIA_ENLACE);
  await L.sql`update users set act_hash = ${enl.hash}, act_exp = ${enl.exp.toISOString()} where id = ${adm.id} and act_hash is not null`;
  const url = enlaceDe(req, enl.token);
  return { mensaje: `La empresa ${e.nombre} ya estaba creada. Nuevo enlace de activación para ${adm.name}: ${url}`, datos: { empresaId: e.id, usuario: adm.name, enlaceActivacion: url, enlaceVence: enl.exp.toISOString() } };
}

/* ---- limites.ajustar: plan y tope de accesos (usuariosMax hasta el cupo del plan; sin plan, hasta KAIROTH_MAX_ACCESOS) ---- */
async function ajustarLimites(o, req) {
  const e = await empresaDe(o), d = o.datos || {};
  if (d.usuariosMax === undefined && !d.plan) throw new Error('Envía plan (' + Object.keys(L.PLANES).join(', ') + ') o usuariosMax (1 a ' + L.MAX_ACCESOS + ' sin plan)');
  if (d.usuariosMax === null) throw new Error('usuariosMax debe ser un número (en Kairoth no existe «sin tope»)');
  const { plan, max } = L.cupoDe({ ...d, plan: d.plan || e.plan }, 3); // sin plan en la orden, el que ya tiene la empresa
  // la fila de la empresa se bloquea primero: el conteo no puede cambiar entre medio (crear usuario usa el mismo candado)
  const [, r] = await L.sql.transaction([
    L.sql`select id from empresas where id = ${e.id} for update`,
    L.sql`update empresas set max_usuarios = ${max}, plan = coalesce(${plan}, plan), actualizada = now() where id = ${e.id} and (select count(*) from users where emp = ${e.id}) <= ${max} returning id`
  ]);
  if (!r.length) { const ac = await L.accesos(e.id); throw new Error(`${e.nombre} ya tiene ${ac.usados} usuarios: su administrador debe borrar alguno antes de bajar el tope a ${max}`) }
  await audita(req, e.id, 'limites_ajustados', e.id, { usuariosMax: max, ...(plan ? { plan } : {}) });
  await L.fichaEmpresa(e.id);
  return { mensaje: `${e.nombre}: ${plan ? 'plan ' + L.PLANES[plan].nombre + ', ' : ''}hasta ${max} acceso${max === 1 ? '' : 's'}`, datos: { usuariosMax: max, ...(plan ? { plan } : {}) } };
}

/* ---- cuenta.suspender / cuenta.reactivar: sus usuarios pierden (o recuperan) el acceso de inmediato; no se borra nada ---- */
async function cambiarEstado(o, req, estado) {
  const e = await empresaDe(o);
  if (e.estado === estado) return { mensaje: estado === 'suspendida' ? 'Ya estaba suspendida' : 'Ya estaba activa' };
  await L.sql`update empresas set estado = ${estado}, actualizada = now() where id = ${e.id}`;
  L.forget();
  await audita(req, e.id, estado === 'suspendida' ? 'cuenta_suspendida' : 'cuenta_reactivada', e.id, { motivo: texto((o.datos || {}).motivo, 300) || undefined });
  await L.fichaEmpresa(e.id);
  return { mensaje: estado === 'suspendida' ? `${e.nombre} suspendida: sus usuarios pierden el acceso en segundos (sus datos se conservan)` : `${e.nombre} reactivada` };
}

/* ---- registro de órdenes aplicadas ----
   La Supersuite reentrega una orden (mismo id) si no recibió la confirmación, a veces mucho después. Las que cambian algo
   quedan en la tabla `ordenes` y una reentrega no se vuelve a aplicar: un cuenta.suspender que llega tarde no deshace un
   cuenta.reactivar posterior, y un usuario.restablecer repetido no borra la clave que la persona ya creó. En las que tocan
   sesiones o credenciales, el registro entra en la MISMA transacción que el cambio (si la orden llega dos veces a la vez,
   solo una lo aplica). empresa.crear tiene su propio registro (empresas.origen). Nunca se guarda un enlace de activación:
   del restablecimiento solo el SHA-256 del enlace vigente. */
const REGISTRADAS = new Set(['plan.cambiar','limites.ajustar', 'cuenta.suspender', 'cuenta.reactivar', 'sesiones.cerrar', 'usuario.restablecer', 'acceso.restablecer']);
const idDe = o => String(o.id == null ? '' : o.id).trim().slice(0, 200);
const sinEnlaces = r => ({
  mensaje: String(r.mensaje || '').replace(/\S*#activar=\S*/g, '[enlace]').slice(0, 500),
  datos: r.datos ? Object.fromEntries(Object.entries(r.datos).filter(([k]) => !/^enlace/.test(k))) : undefined
});
const reclamo = (o, emp, extra = {}) => L.sql`insert into ordenes(id, tipo, emp, resultado) values(${idDe(o)}, ${o.tipo}, ${emp}, ${JSON.stringify(extra)}::jsonb)`;
const duplicada = err => !!err && err.code === '23505';

/* Respuesta a una orden ya aplicada (null si no lo está). La de un restablecimiento cuyo enlace la persona aún no usa trae un
   enlace nuevo: el anterior nunca llegó a la Supersuite (por eso la reentrega) y deja de servir. Su clave no se toca. */
async function repetida(o, req) {
  const oid = idDe(o);
  const [prev] = await L.sql`select tipo, emp, resultado from ordenes where id = ${oid}`;
  if (!prev) return null;
  if (prev.tipo !== o.tipo) return { ok: false, repetida: true, mensaje: `El id ${oid} ya se usó en otra orden (${prev.tipo})` };
  const r = prev.resultado || {};
  if (/restablecer$/.test(o.tipo) && r.uid && r.h) {
    const enl = L.nuevoEnlace(VIGENCIA_ENLACE);
    const [filas] = await L.sql.transaction([
      L.sql`update users set act_hash = ${enl.hash}, act_exp = ${enl.exp.toISOString()} where id = ${r.uid} and emp = ${prev.emp} and act_hash = ${r.h} returning name`,
      L.sql`update ordenes set resultado = jsonb_set(resultado, '{h}', to_jsonb(${enl.hash}::text)) where id = ${oid}
        and exists (select 1 from users where id = ${r.uid} and act_hash = ${enl.hash})`
    ]);
    if (filas.length) {
      const url = enlaceDe(req, enl.token);
      return { repetida: true, mensaje: `Orden ya aplicada. ${filas[0].name} aún no crea su contraseña: entrégale este enlace nuevo (un solo uso, vence en ${VIGENCIA_ENLACE} días; el anterior deja de servir): ${url}`, datos: { usuario: filas[0].name, enlaceActivacion: url, enlaceVence: enl.exp.toISOString() } };
    }
    const quien = (r.datos && r.datos.usuario) || 'La persona';
    return { repetida: true, mensaje: `Orden ya aplicada: ${quien} ya creó su contraseña (o recibió un restablecimiento posterior). No se cambió nada.`, datos: r.datos };
  }
  return { repetida: true, mensaje: 'Orden ya aplicada' + (r.mensaje ? ': ' + r.mensaje : '') + '. No se volvió a aplicar.', datos: r.datos };
}

/* ---- sesiones.cerrar: cierra las sesiones de toda la empresa o de un usuario (datos.usuario) ---- */
async function cerrarSesiones(o, req) {
  const e = await empresaDe(o), d = o.datos || {};
  const n = primero(d, 'usuario', 'adminUsuario', 'correoDueno');
  if (n && !(await L.sql`select 1 from users where emp = ${e.id} and lower(name) = lower(${n})`).length) throw new Error(`${n} no es un usuario de ${e.nombre}`);
  let r;
  try {
    [, r] = await L.sql.transaction([
      reclamo(o, e.id),
      n ? L.sql`update users set sv = sv + 1 where emp = ${e.id} and lower(name) = lower(${n}) returning name`
        : L.sql`update users set sv = sv + 1 where emp = ${e.id} returning name`
    ]);
  } catch (err) { if (duplicada(err)) return repetida(o, req); throw err }
  L.forget();
  await audita(req, e.id, 'sesiones_cerradas', n || e.id, { usuarios: r.length });
  return { mensaje: `Sesiones cerradas: ${r.length} usuario${r.length === 1 ? '' : 's'} de ${e.nombre} deben volver a entrar`, datos: { usuarios: r.length } };
}

/* ---- usuario.restablecer: alguien perdió su clave (por ejemplo el único administrador) ----
   La clave anterior deja de servir, se cierran sus sesiones y la respuesta trae un enlace para crear una nueva.
   datos.usuario (opcional): sin él, el primer administrador de la empresa. */
async function restablecer(o, req) {
  const e = await empresaDe(o), x = await usuarioDe(e, o.datos || {});
  const enl = L.nuevoEnlace(VIGENCIA_ENLACE);
  try {
    await L.sql.transaction([
      reclamo(o, e.id, { uid: Number(x.id), h: enl.hash }),
      L.sql`update users set pw = ${L.hashPw(crypto.randomBytes(24).toString('base64url'))}, sv = sv + 1, cambiar = true, act_hash = ${enl.hash}, act_exp = ${enl.exp.toISOString()} where id = ${x.id}`
    ]);
  } catch (err) { if (duplicada(err)) return repetida(o, req); throw err }
  L.forget();
  await L.sql`delete from auth_fail where k like ${'u:' + x.name.toLowerCase().replace(/[%_\\]/g, '\\$&') + '|%'}`;
  await audita(req, e.id, 'acceso_restablecido', x.name, {});
  const url = enlaceDe(req, enl.token);
  return { mensaje: `Acceso de ${x.name} (${e.nombre}) restablecido. Entrégale este enlace para crear su contraseña (un solo uso, vence en ${VIGENCIA_ENLACE} días): ${url}`, datos: { usuario: x.name, enlaceActivacion: url, enlaceVence: enl.exp.toISOString() } };
}

/* ---- ficha.sincronizar: reenvía la ficha de una empresa o, sin clienteId, de todas ---- */
async function sincronizar(o) {
  if (!SS.activa()) return { ok: false, mensaje: 'Kairoth no tiene SUPERSUITE_URL y SUPERSUITE_KEY configurados: no hay a dónde enviar las fichas' };
  const lista = o.clienteId
    ? await L.sql`select e.id, e.nombre, e.estado, e.max_usuarios, e.plan, e.creada, (select count(*)::int from users where emp = e.id) usuarios from empresas e where e.id = ${String(o.clienteId)}`
    : await L.sql`select e.id, e.nombre, e.estado, e.max_usuarios, e.plan, e.creada, (select count(*)::int from users where emp = e.id) usuarios from empresas e order by e.creada`;
  if (o.clienteId && !lista.length) throw new Error(`La empresa ${o.clienteId} no existe en Kairoth`);
  const ok = await SS.fichas(lista, L.MAX_ACCESOS);
  return { ok, mensaje: ok ? `Ficha${lista.length === 1 ? '' : 's'} enviada${lista.length === 1 ? '' : 's'}: ${lista.length}` : 'La Supersuite no recibió las fichas (ver el registro de Kairoth)', datos: { empresas: lista.length } };
}

async function licencia(o, req) {
  const e=await empresaDe(o);
  await L.ensureMultirubro();
  const [tabla]=await L.sql`select to_regclass('mr_paquetes') is not null lista`;
  if (!tabla.lista) throw new Error('Aplica primero las migraciones multirubro.');
  const l=await PAQ.asignarLicencia(L.sql,e.id,o.datos);
  await audita(req,e.id,'licencia_asignada',e.id,l);
  await L.fichaEmpresa(e.id);
  return {mensaje:'Licencia actualizada',datos:l};
}
const MANEJADORES = {
  'ping': () => ({ mensaje: 'pong', datos: { producto: 'kairoth', version: SS.VERSION, hora: new Date().toISOString() } }),
  'empresa.crear': crearEmpresa,
  'limites.ajustar': ajustarLimites,
  'cuenta.suspender': (o, req) => cambiarEstado(o, req, 'suspendida'),
  'cuenta.reactivar': (o, req) => cambiarEstado(o, req, 'activa'),
  'sesiones.cerrar': cerrarSesiones,
  'usuario.restablecer': restablecer,
  'acceso.restablecer': restablecer,
  'ficha.sincronizar': sincronizar,
  'rubros.listar': () => ({ datos: { rubros: PAQ.publicos() } }),
  'modulos.listar': () => ({ datos: { modulos: PAQ.MODULOS, accesosMax: L.MAX_ACCESOS, planes: L.PLANES } }),
  'planes.listar': () => ({ datos: { planes: L.PLANES, sinPlan: L.MAX_ACCESOS } }),
  'modulo.activar': () => { throw new Error('Actualiza los módulos con plan.cambiar'); },
  'modulo.desactivar': () => { throw new Error('Actualiza los módulos con plan.cambiar'); },
  'plan.cambiar': licencia
};

async function aplicar(o, req) {
  const fn = MANEJADORES[o.tipo];
  if (!fn) return { ok: false, mensaje: `Kairoth todavía no sabe aplicar "${String(o.tipo).slice(0, 60)}"` };
  try {
    const reg = REGISTRADAS.has(o.tipo);
    if (reg && !idDe(o)) throw new Error('La orden no trae id');
    const r = (reg && await repetida(o, req)) || await fn(o, req);
    const ok = r.ok === undefined ? true : r.ok;
    if (reg && ok && !r.repetida) await L.sql`insert into ordenes(id, tipo, emp, resultado) values(${idDe(o)}, ${o.tipo}, ${o.clienteId == null ? null : String(o.clienteId)}, ${JSON.stringify(sinEnlaces(r))}::jsonb)
      on conflict (id) do update set resultado = ordenes.resultado || excluded.resultado`;
    return { ok, mensaje: r.mensaje ? String(r.mensaje).slice(0, 500) : undefined, datos: r.datos };
  } catch (e) {
    return { ok: false, mensaje: (e instanceof Error ? e.message : String(e)).slice(0, 500) || 'Error al aplicar la orden' };
  }
}

module.exports = async (req, res) => {
  L.nocache(res);
  const secreto = String((process.env.VERCEL_ENV==='preview'?process.env.KAIROTH_PREVIEW_SUPERSUITE_WEBHOOK_SECRET:process.env.SUPERSUITE_WEBHOOK_SECRET) || '').trim();
  if (!secreto) return res.status(503).json({ ok: false, mensaje: 'Las órdenes de la Supersuite no están configuradas en Kairoth' });
  if (req.method !== 'POST') return res.status(405).json({ ok: false, mensaje: 'Método no permitido' });
  try {
    const cuerpo = await crudo(req);
    if (cuerpo === null) return res.status(413).json({ ok: false, mensaje: 'La orden supera el tamaño máximo' });
    if (!firmaValida(secreto, req.headers['x-supersuite-firma'], cuerpo)) return res.status(401).json({ ok: false, mensaje: 'Firma inválida' });
    let o; try { o = JSON.parse(cuerpo) } catch { return res.status(400).json({ ok: false, mensaje: 'Cuerpo inválido' }) }
    if (!o || typeof o !== 'object' || typeof o.tipo !== 'string') return res.status(400).json({ ok: false, mensaje: 'Cuerpo inválido' });
    if (!o.datos || typeof o.datos !== 'object' || Array.isArray(o.datos)) o.datos = {};
    await L.ensure();
    res.status(200).json(await aplicar(o, req));
  } catch (e) {
    console.error('supersuite ordenes', e);
    if (!res.headersSent) res.status(500).json({ ok: false, mensaje: 'Error interno de Kairoth' });
  }
};
module.exports.config = { api: { bodyParser: false } };
module.exports.firmaValida = firmaValida;
