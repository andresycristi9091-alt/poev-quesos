const L = require('./_lib');
/* Equipo de la empresa para la Supervisión.
   GET                      supervisor y aprobador: personas, permiso, si están en línea y en qué pantalla, último ingreso y
                            actividad de los últimos 30 días por día (del registro de auditoría). Los demás: solo nombres y
                            permisos del equipo, y su propia actividad («Mi avance»).
   GET ?persona=usuario     últimas acciones de una persona (supervisor y aprobador, o la propia persona). Sin IP.
   GET ?evaluaciones=usuario  evaluaciones del desempeño: el supervisor ve todas; la persona, solo las que se le compartieron.
   POST {action:'evaluar', usr, periodo, notas, fortalezas, mejorar, visible, metricas}   solo el supervisor
   POST {action:'evaluacion_borrar', id}                                                  solo el supervisor
   POST {action:'lectura', codigo, version}   cualquiera, para sí: confirma que leyó la versión vigente (Fase 4.1)
   Multiempresa: cada consulta se limita a la empresa de la sesión (emp = u.e). */
const SIN_TRABAJO = ['login', 'logout', 'login_fallido', 'error_cliente', 'sesiones_cerradas', 'clave_cambiada', 'cuenta_activada', 'clave_restablecida'];
const CRITERIOS = ['calidad', 'plazos', 'autonomia', 'colaboracion'];
// «hoy» y los días de actividad se cuentan en la zona horaria de la organización (config/empresa)
const hoyDe = async emp => L.Region.hoy((await L.region(emp)).zona);
const cut = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim().slice(0, n);
const quiet = async (f, d) => { try { return await f() } catch (e) { console.error('equipo', e.message); return d } };

async function actividad(emp, usr) {
  const { zona } = await L.region(emp);
  const dias = await L.sql`select usr, to_char(at at time zone ${zona}, 'YYYY-MM-DD') d, count(*)::int n, count(distinct case when col = 'poev' then did end)::int docs
    from audit where emp = ${emp} and usr is not null and (${usr}::text is null or usr = ${usr}::text)
      and at > now() - interval '30 days' and not (op = any(${SIN_TRABAJO})) group by 1, 2`;
  const ult = await L.sql`select distinct on (usr) usr, at, op, col, did, info->>'titulo' titulo from audit
    where emp = ${emp} and usr is not null and (${usr}::text is null or usr = ${usr}::text) and not (op = any(${SIN_TRABAJO})) order by usr, id desc`;
  const docs = await L.sql`select usr, count(distinct did)::int n from audit where emp = ${emp} and usr is not null and (${usr}::text is null or usr = ${usr}::text)
      and col = 'poev' and at > now() - interval '30 days' and not (op = any(${SIN_TRABAJO})) group by usr`;
  const A = {};
  const de = n => A[n] || (A[n] = { dias: {}, total: 0, docs: 0, ultima: null });
  for (const x of dias) { const a = de(x.usr); a.dias[x.d] = x.n; a.total += x.n }
  for (const x of docs) de(x.usr).docs = x.n;
  for (const x of ult) de(x.usr).ultima = { at: x.at, op: x.op, col: x.col, did: x.did, titulo: x.titulo || undefined };
  return A;
}

module.exports = async (req, res) => {
  L.nocache(res);
  try {
    await L.ensure();
    const u = await L.me(req); if (!u) return res.status(401).json({ error: 'Sesión vencida o usuario sin acceso. Vuelve a iniciar sesión.' });
    if(u.r==='supervisor') return res.status(403).json({error:'Usa Supervisión de práctica.'});
    const sup = L.puede(u, 'equipo.ver');
    if (req.method === 'GET') {
      const q = req.query || {};
      if (q.persona) {
        const p = cut(q.persona, 60);
        if (!sup && p !== u.n) return res.status(403).json({ error: 'Solo el supervisor o un aprobador puede ver la actividad de otra persona' });
        const lim = Math.min(Math.max(parseInt(q.limit) || 40, 1), 200);
        const rows = await L.sql`select id, at, op, col, did, info from audit where emp = ${u.e} and usr = ${p} and op <> 'error_cliente' order by id desc limit ${lim}`;
        return res.json({ rows });
      }
      // matriz de capacitación (fase 5): solo el supervisor ve la de todos; cada persona ve las suyas compartidas en ?evaluaciones
      if (q.capacitacion) {
        if (!L.isSupervisor(u)) return res.status(403).json({ error: 'La matriz de capacitación la ve el supervisor' });
        const rows = await quiet(() => L.sql`select id, usr, autor, periodo, data, visible, creada from evaluaciones
          where emp = ${u.e} and data->>'tipo' in ('capacitacion', 'lectura') order by creada desc limit 5000`, []);
        // para las competencias exigidas (Fase 4.1): perfil y unidad de cada persona, y el árbol de unidades
        const personas = await quiet(() => L.sql`select name, role, perfil, unidad from users where emp = ${u.e} and role <> 'supervisor' order by id`, []);
        const unidades = await quiet(() => L.sql`select id, nombre, padre from unidades where emp = ${u.e} order by nombre`, []);
        const perfiles = await quiet(() => L.sql`select clave, nombre from perfiles where emp = ${u.e} and not borrado order by nombre`, []);
        return res.json({ rows, personas, unidades, perfiles, hoy: await hoyDe(u.e) });
      }
      if (q.evaluaciones) {
        const p = cut(q.evaluaciones, 60);
        if (!L.isSupervisor(u) && p !== u.n) return res.status(403).json({ error: 'Las evaluaciones las ve el supervisor y, si se las comparte, la propia persona' });
        // por id de la persona (las antiguas sin id, por su nombre)
        const [pe] = await L.sql`select id, name from users where emp = ${u.e} and lower(name) = lower(${p})`;
        if (!pe) return res.json({ rows: [] });
        if (!L.isSupervisor(u) && pe.id !== u.id) return res.status(403).json({ error: 'Las evaluaciones las ve el supervisor y, si se las comparte, la propia persona' });
        const rows = await quiet(() => L.sql`select id, usr, autor, periodo, data, visible, creada from evaluaciones
          where emp = ${u.e} and (usr_id = ${pe.id} or (usr_id is null and lower(usr) = lower(${pe.name}))) and (${L.isSupervisor(u)} or visible)
          order by creada desc limit 50`, []);
        return res.json({ rows });
      }
      let gente = await quiet(() => L.sql`select name, role, last_login, cambiar, visto, donde,
          (visto is not null and visto > now() - make_interval(secs => ${L.EN_LINEA_S})) en_linea from users where emp = ${u.e} order by id`, null);
      if (!gente) gente = await L.sql`select name, role, last_login, cambiar from users where emp = ${u.e} order by id`;
      const equipo = gente.map(x => sup
        ? { name: x.name, role: x.role, last_login: x.last_login, cambiar: !!x.cambiar, visto: x.visto || null, donde: x.donde || null, enLinea: !!x.en_linea || x.name === u.n }
        : { name: x.name, role: x.role });
      const act = await actividad(u.e, sup ? null : u.n);
      return res.json({ yo: u.n, rol: u.r, hoy: await hoyDe(u.e), ahora: Date.now(), equipo, actividad: act });
    }
    if (req.method !== 'POST') return res.status(405).json({ error: 'Método no permitido' });
    if (u.cambiar) return res.status(403).json({ error: 'Primero cambia tu contraseña (menú de tu usuario, arriba a la derecha)' });
    const b = await L.body(req);
    /* lectura confirmada (Fase 4.1): cada persona deja constancia de que leyó la versión VIGENTE de un documento.
       No autoriza a operar: eso lo decide el supervisor en Capacitación. Solo para sí misma y solo la versión que rige. */
    if (b.action === 'lectura') {
      const codigo = cut(b.codigo, 60).toUpperCase();
      const [doc] = await L.sql`select data from docs where emp = ${u.e} and col = 'poev' and id = ${codigo}`;
      if (!doc) return res.status(400).json({ error: 'No existe el documento ' + codigo });
      const d = doc.data || {}, est = d.estado || 'Borrador';
      const vigente = est === 'Aprobado' ? (+d.version || 1) : est !== 'Obsoleto' && d.vigente && +d.vigente.v ? +d.vigente.v : 0;
      if (!vigente) return res.status(400).json({ error: 'Ese documento no tiene una versión vigente que leer' });
      if (parseInt(b.version) !== vigente) return res.status(409).json({ error: 'Rige otra versión (v' + vigente + '): vuelve a abrir el documento', vigente });
      const fecha = await hoyDe(u.e);
      const [ya] = await L.sql`select id from evaluaciones where emp = ${u.e} and usr_id = ${u.id} and data->>'tipo' = 'lectura'
        and data->>'codigo' = ${codigo} and data->>'version' = ${String(vigente)} and data->>'fecha' = ${fecha}`;
      if (ya) return res.json({ ok: true, id: Number(ya.id), repetida: true });
      const data = { tipo: 'lectura', codigo, version: vigente, fecha };
      const [r] = await L.sql`insert into evaluaciones(emp, usr, usr_id, autor, periodo, data, visible) values(${u.e}, ${u.n}, ${u.id}, ${u.n}, ${'LEC ' + codigo + ' v' + vigente}, ${JSON.stringify(data)}::jsonb, true) returning id`;
      await L.audit(req, u, 'lectura_confirmada', 'equipo', u.n, { codigo, version: vigente });
      return res.json({ ok: true, id: Number(r.id) });
    }
    if (!L.isSupervisor(u)) return res.status(403).json({ error: 'Solo el supervisor registra evaluaciones del desempeño' });
    if (b.action === 'evaluar') {
      const usr = cut(b.usr, 60);
      const [m] = await L.sql`select id, name from users where emp = ${u.e} and lower(name) = lower(${usr})`;
      if (!m) return res.status(400).json({ error: 'Esa persona no tiene acceso a esta empresa' });
      if (m.id === u.id) return res.status(400).json({ error: 'No puedes evaluarte a ti mismo' });
      const notas = {};
      for (const k of CRITERIOS) { const v = parseInt((b.notas || {})[k]); if (v >= 1 && v <= 5) notas[k] = v }
      const data = { notas, fortalezas: cut(b.fortalezas, 2000), mejorar: cut(b.mejorar, 2000), acuerdos: cut(b.acuerdos, 2000) };
      if (!Object.keys(notas).length && !data.fortalezas && !data.mejorar) return res.status(400).json({ error: 'Califica al menos un criterio o escribe una observación' });
      // fotografía de los indicadores al momento de evaluar (solo números), para leer la evaluación con su contexto
      const mt = b.metricas && typeof b.metricas === 'object' ? b.metricas : {};
      data.metricas = Object.fromEntries(Object.entries(mt).filter(([k, v]) => /^[a-zA-Z]{1,30}$/.test(k) && (typeof v === 'number' && isFinite(v) || v === null)).slice(0, 20));
      const periodo = cut(b.periodo, 40) || (await hoyDe(u.e)).slice(0, 7);
      const [r] = await L.sql`insert into evaluaciones(emp, usr, usr_id, autor, periodo, data, visible) values(${u.e}, ${m.name}, ${m.id}, ${u.n}, ${periodo}, ${JSON.stringify(data)}::jsonb, ${!!b.visible}) returning id`;
      await L.audit(req, u, 'evaluacion_registrada', 'equipo', m.name, { periodo, visible: !!b.visible });
      return res.json({ ok: true, id: Number(r.id) });
    }
    /* registro de capacitación: versión estudiada, fecha, prueba teórica (resultado, puntaje, intentos), observación
       práctica y, aparte, la autorización para operar, que decide el supervisor. Nada se habilita solo. */
    if (b.action === 'capacitacion') {
      const usr = cut(b.usr, 60);
      const [m] = await L.sql`select id, name from users where emp = ${u.e} and lower(name) = lower(${usr})`;
      if (!m) return res.status(400).json({ error: 'Esa persona no tiene acceso a esta empresa' });
      const codigo = cut(b.codigo, 60).toUpperCase();
      const [doc] = await L.sql`select data from docs where emp = ${u.e} and col = 'poev' and id = ${codigo}`;
      if (!doc) return res.status(400).json({ error: 'No existe el documento ' + codigo });
      const version = parseInt(b.version);
      if (!(version >= 1)) return res.status(400).json({ error: 'Indica la versión aprobada que se estudió' });
      const fecha = /^\d{4}-\d{2}-\d{2}$/.test(b.fecha || '') ? b.fecha : await hoyDe(u.e);
      const uno = (v, ok) => ok.includes(v) ? v : '';
      const t = b.teorica || {}, pr = b.practica || {};
      const data = { tipo: 'capacitacion', codigo, version, fecha,
        teorica: { resultado: uno(t.resultado, ['aprobada', 'reprobada']), puntaje: cut(t.puntaje, 20), intentos: Math.max(0, Math.min(99, parseInt(t.intentos) || 0)) },
        practica: { resultado: uno(pr.resultado, ['cumple', 'no cumple']), obs: cut(pr.obs, 2000), por: pr.resultado ? u.n : '' },
        habilitado: !!b.habilitado, nota: cut(b.nota, 1000) };
      if (!data.teorica.resultado && !data.practica.resultado && !data.habilitado) return res.status(400).json({ error: 'Registra el resultado de la prueba, la observación práctica o la autorización' });
      if (data.habilitado && data.practica.resultado !== 'cumple') return res.status(400).json({ error: 'Para autorizar a operar se requiere una observación práctica que cumple' });
      const periodo = 'CAP ' + codigo + ' v' + version;
      const [r] = await L.sql`insert into evaluaciones(emp, usr, usr_id, autor, periodo, data, visible) values(${u.e}, ${m.name}, ${m.id}, ${u.n}, ${periodo}, ${JSON.stringify(data)}::jsonb, ${b.visible !== false}) returning id`;
      await L.audit(req, u, 'capacitacion_registrada', 'equipo', m.name, { codigo, version, habilitado: data.habilitado });
      return res.json({ ok: true, id: Number(r.id) });
    }
    if (b.action === 'evaluacion_borrar') {
      const r = await L.sql`delete from evaluaciones where emp = ${u.e} and id = ${parseInt(b.id) || 0} returning usr, periodo`;
      if (!r.length) return res.status(404).json({ error: 'No existe esa evaluación' });
      await L.audit(req, u, 'evaluacion_borrada', 'equipo', r[0].usr, { periodo: r[0].periodo });
      return res.json({ ok: true });
    }
    res.status(400).json({ error: 'Acción desconocida' });
  } catch (e) { L.fail(res, e); }
};
