const crypto = require('crypto');
const L = require('./_lib');
const RV = require('../public/revisiones');
const AP = require('../public/aprobaciones');
/* Supervisión de un documento: las acciones que escriben observaciones, responsable y plazo (public/revisiones.js decide
   qué puede hacer cada permiso; aquí se lee el documento, se aplica la acción y se guarda sin pisar otro cambio).
   POST { action, codigo, ... }
   - devolver   {comentario, obs:[{tipo, texto, donde}]}   supervisor o aprobador; el documento vuelve a borrador
   - comentar   {decision: 'comentario'|'aprobado', comentario, obs}   supervisor o aprobador; no cambia el estado
   - responder  {ronda, obs, estado: 'corregida'|'abierta', texto}     quien edita: marca lo observado como corregido
   - verificar  {ronda, obs, estado: 'verificada'|'abierta', texto}    supervisor o aprobador: confirma o reabre
   - asignar    {asignado, plazo}   supervisor o aprobador; quien edita solo puede tomar un documento sin responsable
   - visto      {comentario}   visto bueno del nivel en curso de un flujo de aprobación (public/aprobaciones.js); lo da quien
                valida o aprueba y cumple la condición del nivel, o quien recibió su delegación vigente
   La hora y el usuario los pone el servidor. Cada acción queda en la auditoría. Multiempresa: solo la empresa de la sesión. */
// «hoy» en la zona horaria de la organización (config/empresa)
const SEG = /^[^\u0000-\u001f/]{1,120}$/;
const nuevoId = () => crypto.randomBytes(6).toString('base64url');

module.exports = async (req, res) => {
  L.nocache(res);
  try {
    await L.ensure();
    const u = await L.me(req); if (!u) return res.status(401).json({ error: 'Sesión vencida o usuario sin acceso. Vuelve a iniciar sesión.' });
    if (req.method !== 'POST') return res.status(405).json({ error: 'Método no permitido' });
    const b = await L.body(req), codigo = String(b.codigo || '').trim();
    if (b.action === 'visto') {
      if (u.cambiar || !(L.puede(u, 'doc.validar') || L.canApprove(u))) return res.status(403).json({ error: 'Tu permiso no habilita dar vistos buenos' });
      if (!SEG.test(codigo)) return res.status(400).json({ error: 'Documento no válido' });
      return await visto(req, res, u, b, codigo);
    }
    if (!L.canWrite(u)) return res.status(403).json({ error: u.cambiar ? 'Primero cambia tu contraseña (menú de tu usuario, arriba a la derecha)' : 'Tu usuario es solo de lectura' });
    if (!SEG.test(codigo)) return res.status(400).json({ error: 'Documento no válido' });
    const quien = { n: u.n, r: u.r, aprobar: L.canApprove(u), escribir: L.canWrite(u) };
    const hoy = L.Region.hoy((await L.region(u.e)).zona);
    const miembros = b.action === 'asignar' ? (await L.sql`select name from users where emp = ${u.e}`).map(x => x.name) : [];
    for (let intento = 0; intento < 3; intento++) {
      const [cur] = await L.sql`select data, updated_at::text t from docs where emp = ${u.e} and col = 'poev' and id = ${codigo}`;
      if (!cur) return res.status(404).json({ error: 'No existe el documento ' + codigo });
      const r = RV.aplicar(cur.data || {}, b.action, b, quien, { ts: new Date().toISOString(), hoy, id: nuevoId, miembros });
      if (r.error) return res.status(r.status || 400).json({ error: r.error });
      // se guarda solo si nadie cambió el documento desde que se leyó; si cambió, se vuelve a aplicar sobre lo nuevo
      const ok = await L.sql`update docs set data = ${JSON.stringify(r.doc)}::jsonb, updated_at = now()
        where emp = ${u.e} and col = 'poev' and id = ${codigo} and updated_at = ${cur.t}::timestamptz
        returning floor(extract(epoch from updated_at)*1000)::bigint v`;
      if (ok.length) {
        await L.audit(req, u, r.op, 'poev', codigo, r.info);
        return res.json({ ok: true, v: Number(ok[0].v), ...(r.resp || {}) });
      }
    }
    res.status(409).json({ error: 'Otra persona estaba guardando este documento. Intenta de nuevo.' });
  } catch (e) { L.fail(res, e); }
};

/* visto bueno de un nivel (Fase 4.6): misma escritura condicionada que las demás acciones */
async function visto(req, res, u, b, codigo) {
  const cfgs = Object.fromEntries((await L.sql`select id, data from docs where emp = ${u.e} and col = 'config' and id in ('aprobacion', 'general')`).map(r => [r.id, r.data || {}]));
  const cfg = cfgs.aprobacion || {}, separar = (cfgs.general || {}).separarFunciones === true;
  const hoy = L.Region.hoy((await L.region(u.e)).zona);
  const personas = {};
  for (const x of await L.sql`select name, role, perfil from users where emp = ${u.e}`) personas[String(x.name).toLowerCase()] = { n: x.name, r: x.role, perfil: x.perfil || null };
  const persona = { n: u.n, r: u.r, perfil: u.perfil ? u.perfil.clave : null };
  for (let intento = 0; intento < 3; intento++) {
    const [cur] = await L.sql`select data, updated_at::text t from docs where emp = ${u.e} and col = 'poev' and id = ${codigo}`;
    if (!cur) return res.status(404).json({ error: 'No existe el documento ' + codigo });
    const r = AP.firmar({ cfg, doc: cur.data || {}, persona, personas, hoy, separar, ts: new Date().toISOString(), comentario: b.comentario });
    if (r.error) return res.status(r.completo ? 409 : 403).json({ error: r.error });
    const ok = await L.sql`update docs set data = data || ${JSON.stringify({ aprobaciones: r.aprobaciones })}::jsonb, updated_at = now()
      where emp = ${u.e} and col = 'poev' and id = ${codigo} and updated_at = ${cur.t}::timestamptz
      returning floor(extract(epoch from updated_at)*1000)::bigint v`;
    if (ok.length) {
      const f = r.aprobaciones.firmas[r.aprobaciones.firmas.length - 1];
      await L.audit(req, u, 'visto_bueno', 'poev', codigo, { nivel: r.nivel + 1, nombre: r.estado.niveles[r.nivel].nombre, por: f.por || undefined, completo: r.completo });
      return res.json({ ok: true, v: Number(ok[0].v), completo: r.completo, nivel: r.nivel });
    }
  }
  res.status(409).json({ error: 'Otra persona estaba guardando este documento. Intenta de nuevo.' });
}
