const L = require('./_lib');
const { alDia } = require('./_paquetes');
const SS = require('./_supersuite');
const { estructura } = require('../public/secciones');
const EV = require('../public/evaluacion');
const RV = require('../public/revisiones');
const Estados = require('../public/estados'); // motor de estados único: el documento sigue el flujo «documento»
const Reg = require('../public/registros');
const Aprob = require('../public/aprobaciones'); // flujos de aprobación de N niveles (Fase 4.6) // listas de verificación en terreno (Fase 4.3)
const Compat = require('../public/compat'); // nombres antiguos (quesos → productos) de apps y respaldos anteriores
/* Documentos tipo Firestore: ruta "col/id" o "poev/CODIGO/versiones/vN".
   Reglas de control documental (se aplican aquí, en el servidor; la app solo las refleja):
   - lector: solo lee.
   - editor: crea y edita borradores.
   - aprobador: además aprueba o deja obsoletos documentos (firma electrónica con su usuario y hora del servidor).
   - admin (en la app, «Supervisor»): todo, incluida la configuración del sistema y borrar documentos ya controlados.
   - Supervisión: las observaciones de revisión (revisiones), el responsable (asignado) y el plazo de un documento los escribe
     solo api/revision.js con sus reglas; aquí se conservan tal como están aunque la app mande otra copia.
   Cada escritura queda en la tabla audit (quién, cuándo, qué cambió).
   Multiempresa: TODA consulta lleva `emp = u.e` (la empresa del usuario de la sesión); nunca se lee ni escribe otra empresa. */
const HISTORICAS = ['personas', 'capac', 'tareas', 'bitacora'];
const COLS = ['etapas', 'productos', 'poev', 'fuentes', 'config', 'textos', 'maquinas', 'registros', ...HISTORICAS];
const CONFIG_ADMIN = ['general', 'empresa', 'rubro', 'listas', 'estructura', 'campos', 'plantillas', 'induccion', 'guia', 'competencias', 'aprobacion'];
/* Alcance por unidad: quien tiene una unidad asignada ve y escribe los documentos de su unidad y de las que cuelgan de ella,
   más los que no tienen unidad (de toda la organización). Lo que crea queda en su unidad. Catálogos y configuración son
   de toda la organización. */
const POR_UNIDAD = ['poev', 'maquinas', 'fuentes', 'registros'];
const porUnidad = c => POR_UNIDAD.includes(c) || /^poev\/.+\/versiones$/.test(c);
const visible = (u, c, data) => !u.alcance || !porUnidad(c) || !data || !data.unidad || u.alcance.includes(data.unidad);
const MAX = 1.5e6; // tamaño máximo de un documento (bytes de JSON)
const SEG = /^[^\u0000-\u001f/]{1,120}$/;
const OVERLAP = 15000; // ms de solape entre consultas incrementales (escrituras que terminan tarde)

function parse(path) {
  const s = String(path || '').split('/');
  if (!s.every(x => SEG.test(x))) return null;
  s[0] = Compat.coleccion(s[0]); // una app antigua todavía escribe en quesos/…
  if (s.length === 2 && COLS.includes(s[0])) return { col: s[0], id: s[1], top: s[0] };
  if (s.length === 4 && s[0] === 'poev' && s[2] === 'versiones') return { col: s.slice(0, 3).join('/'), id: s[3], top: 'versiones', code: s[1] };
  return null;
}
const okCol = c => COLS.includes(Compat.coleccion(c)) || /^poev\/[^\u0000-\u001f/]{1,120}\/versiones$/.test(c);
const label = d => d && (d.titulo || d.nombre) ? String(d.titulo || d.nombre).slice(0, 120) : undefined;
function changed(a, b) {
  a = a || {}; b = b || {}; const out = [];
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) if (JSON.stringify(a[k] ?? null) !== JSON.stringify(b[k] ?? null)) out.push(k);
  return out.slice(0, 30);
}

async function get(req, res, u) {
  const pedidas = String(req.query.cols || '').split(',').filter(Boolean);
  if (!pedidas.length || pedidas.length > 20 || !pedidas.every(okCol)) return res.status(400).json({ error: 'Colección no válida' });
  /* Una app abierta antes de la actualización pide `quesos`: recibe los productos con ese nombre y, en sus documentos,
     los campos antiguos junto a los nuevos (Compat.antiguo), hasta que se recargue. */
  const antigua = pedidas.some(c => Object.hasOwn(Compat.COLECCIONES, c));
  const cols = [...new Set(pedidas.map(Compat.coleccion))];
  const nombre = c => antigua && Compat.ANTIGUAS[c] && pedidas.includes(Compat.ANTIGUAS[c]) ? Compat.ANTIGUAS[c] : c;
  if (!Number(req.query.since) && cols.includes('config')) await alDia(u.e); // versiones nuevas de los paquetes de rubro
  // Formato incremental: solo lo que cambió desde "since" (ms del servidor), más los borrados (tabla tombstones)
  const since = Math.max(0, Number(req.query.since) || 0);
  // más atrasado que las marcas de borrado que se conservan: no se puede saber qué se borró, la app recarga todo
  if (since && since < await L.tombstonesDesde()) return res.json({ reset: true });
  /* Carga completa por páginas, en orden de (colección, id): «pag» es el último «col/id» recibido y «n» el tamaño
     (hasta 5000). La app pide la siguiente mientras venga «sig», y después sigue en incremental desde la «t» de la
     primera página: lo que cambie entre páginas llega en esa consulta. Sin «n», todo de una vez (como antes). */
  const n = req.query.n == null ? 1e9 : Math.min(5000, Math.max(1, Number(req.query.n) || 2000));
  const pag = !since && typeof req.query.pag === 'string' && req.query.pag.includes('/') ? req.query.pag : null;
  const [pc, pi] = pag ? [pag.slice(0, pag.indexOf('/')), pag.slice(pag.indexOf('/') + 1)] : ['', ''];
  const d = {}, v = {}, del = {}; for (const c of cols) { d[nombre(c)] = {}; v[nombre(c)] = {}; }
  /* La app consulta cada 6 s: la hora, los cambios y los borrados viajan juntos en UN pedido a la base,
     de solo lectura y sobre la misma fotografía de los datos. */
  const desde = (since - OVERLAP) / 1000;
  const [, [{ t }], rows, dr] = await L.sql.transaction([
    L.sql`select set_config('kairoth.emp', ${u.e}, true)`, // RLS: Postgres solo deja ver filas de esta empresa
    L.sql`select floor(extract(epoch from clock_timestamp())*1000)::bigint t`,
    since
      ? L.sql`select col, id, data, floor(extract(epoch from updated_at)*1000)::bigint v from docs where emp = ${u.e} and col = any(${cols}) and updated_at > to_timestamp(${desde})`
      : L.sql`select col, id, data, floor(extract(epoch from updated_at)*1000)::bigint v from docs where emp = ${u.e} and col = any(${cols}) and (col, id) > (${pc}, ${pi})
          and (${!u.alcance} or not (col = any(${POR_UNIDAD}) or col like 'poev/%/versiones') or data->>'unidad' is null or data->>'unidad' = any(${u.alcance || []}))
          order by col, id limit ${n + 1}`,
    since
      ? L.sql`select col, id did from tombstones where emp = ${u.e} and col = any(${cols}) and at > to_timestamp(${desde})`
      : L.sql`select null col, null did where false`
  ], { readOnly: true, isolationLevel: 'RepeatableRead' });
  const mas = !since && rows.length > n;
  // en incremental, lo que salió del alcance de la persona (cambió de unidad) le llega como borrado
  for (const x of mas ? rows.slice(0, n) : rows) {
    const c = nombre(x.col);
    if (!visible(u, x.col, x.data)) { (del[c] = del[c] || []).push(x.id); continue; }
    // las versiones archivadas no se reescriben al migrar: se traducen al leer
    const data = Compat.doc(x.col, x.id, x.data);
    d[c][x.id] = antigua ? Compat.antiguo(x.col, x.id, data) : data; v[c][x.id] = Number(x.v) || 0;
  }
  for (const x of dr) { const c = nombre(x.col); if (!(x.did in d[c])) (del[c] = del[c] || []).push(x.did); }
  // «sig» va con el nombre real de la colección: es la posición en la tabla, no el nombre que pidió la app
  res.json({ t: Number(t), full: !since, d, v, del, ...(mas ? { sig: rows[n - 1].col + '/' + rows[n - 1].id } : {}) });
}

/* Firma electrónica y control de versiones de un documento (lo decide el servidor, no el navegador):
   - aprobacion, retiro, envioRevision, vigente y la firma de quien aprobó (usuario y hora) solo los escribe el servidor.
   - la versión sube sola: v1 al primer aprobado; +1 al abrir una versión nueva de un aprobado u obsoleto.
   - la fecha de aprobación la fija el servidor (un aprobador puede indicar otra, para registrar una aprobación hecha en papel).
   - al abrir una versión nueva, la aprobada sigue rigiendo en planta (campo vigente) hasta que se apruebe la nueva. */
const SIGN = ['aprobacion', 'retiro', 'envioRevision', 'vigente'];
// «hoy» en la zona horaria de la organización (config/empresa); sin dato, la de Chile
const hoyDe = zona => L.Region.hoy(zona);
const FECHA = /^\d{4}-\d{2}-\d{2}$/;
function firma(u, old, neu, was, est, hoy = hoyDe()) {
  const ts = new Date().toISOString(), fix = {}, o = old || {}, r = { fix };
  for (const k of SIGN) fix[k] = o[k] != null ? o[k] : null;
  const fir = { ...(neu.firmas || {}) }, ap = { ...(fir.aprobo || {}) }, oap = (o.firmas || {}).aprobo || {};
  delete ap.usr; delete ap.ts; if (oap.usr) { ap.usr = oap.usr; ap.ts = oap.ts; }
  let version = old ? +o.version || 0 : 0;
  let fecha = o.fechaAprob || null;
  // Una fecha indicada a mano (aprobación hecha en papel) nunca puede ser futura; la hora real de la firma queda en aprobacion.ts.
  const pedida = L.canApprove(u) && FECHA.test(String(neu.fechaAprob || '')) && neu.fechaAprob <= hoy ? neu.fechaAprob : null;
  if (pedida && est === 'Aprobado' && was === 'Aprobado') fecha = pedida; // corrección de la fecha por un aprobador
  if (old && was !== est) {
    if (Estados.abreVersion('documento', was, est)) {
      if (was === 'Aprobado') {
        fix.vigente = o.vigente && o.vigente.v === version ? o.vigente : { v: version, usr: (o.aprobacion || {}).usr || '', ts: (o.aprobacion || {}).ts || '', fecha: o.fechaAprob || ((o.aprobacion || {}).ts || '').slice(0, 10), n: oap.n || '' };
        r.archivarPrevio = { ...o, version, archivado: hoy }; // por si no quedó archivada (documentos antiguos)
      } else fix.vigente = null;
      version += 1; fix.aprobacion = null; fix.retiro = null; fix.envioRevision = null; delete ap.usr; delete ap.ts; fecha = null;
    }
    if (est === 'En revisión') fix.envioRevision = { usr: u.n, ts };
    if (est === 'Borrador' && was === 'En revisión') fix.envioRevision = null; // devuelto a borrador
    if (est === 'Aprobado') {
      version = Math.max(version, 1); fecha = pedida || hoy;
      fix.aprobacion = { usr: u.n, rol: u.r, ts }; ap.usr = u.n; ap.ts = ts; fix.retiro = null;
      fix.vigente = { v: version, usr: u.n, ts, fecha, n: ap.n || '' };
      r.retirar = { marca: { estado: 'Obsoleto', reemplazada: { por: 'v' + version, usr: u.n, ts } }, salvo: 'v' + version };
    }
    if (est === 'Obsoleto') {
      fix.retiro = { usr: u.n, rol: u.r, ts }; fix.vigente = null;
      r.retirar = { marca: { estado: 'Obsoleto', retiro: { usr: u.n, ts } } };
    }
  } else if (!old) {
    version = 0; fecha = null;
    if (est === 'Aprobado') { version = 1; fecha = pedida || hoy; fix.aprobacion = { usr: u.n, rol: u.r, ts }; ap.usr = u.n; ap.ts = ts; fix.vigente = { v: 1, usr: u.n, ts, fecha, n: ap.n || '' }; }
    if (est === 'En revisión') fix.envioRevision = { usr: u.n, ts };
    if (est === 'Obsoleto') fix.retiro = { usr: u.n, rol: u.r, ts };
  }
  fir.aprobo = ap; fix.firmas = fir; fix.version = version; fix.fechaAprob = fecha;
  if (est === 'Aprobado' && was !== 'Aprobado') r.snap = { ...neu, ...fix, archivado: hoy };
  return r;
}

module.exports = async (req, res) => {
  L.nocache(res);
  try {
    await L.ensure();
    const u = await L.me(req);
    if (u?.r==='supervisor') return res.status(403).json({error:'Usa el panel de supervisión.'});
    if (!u) return res.status(401).json({ error: 'Sesión vencida o usuario sin acceso. Vuelve a iniciar sesión.' });
    if (req.method === 'GET') { SS.presencia(u.e, u.id); const pr = L.presencia(u, req.headers && req.headers['x-kairoth-donde']); await get(req, res, u); return await pr; }
    if (req.method !== 'POST') return res.status(405).json({ error: 'Método no permitido' });
    const b = await L.body(req);
    /* registros en terreno (Fase 4.3): quien ejecuta una lista de verificación puede ser operador (lector); solo crea */
    const esRegistro = (String(b.path || '').split('/')[0] === 'registros');
    if (!L.canWrite(u) && !(esRegistro && u && !u.cambiar)) return res.status(403).json({ error: u.cambiar ? 'Primero cambia tu contraseña (menú de tu usuario, arriba a la derecha)' : 'Tu usuario es solo de lectura' });
    const E = q => L.conEmpresa(u.e, [q]).then(r => r[0]); // escrituras con RLS: Postgres rechaza cualquier fila de otra empresa
    const P = parse(b.path); if (!P) return res.status(400).json({ error: 'Ruta inválida' });
    const { col, id } = P, renombrar = b.op === 'rename', op = renombrar?'set':b.op;
    const destino = renombrar ? b.nuevoCodigo : id;
    if(renombrar&&(col!=='poev'||typeof destino!=='string'||destino===id||!/^[A-Z0-9][A-Z0-9._-]{0,119}$/.test(destino)||
       b.restore||b.force||!Number.isFinite(b.base)||b.base<=0))
      return res.status(400).json({error:'Revisa el código y vuelve a abrir el documento antes de cambiarlo.'});
    if (!['set', 'update', 'delete'].includes(op)) return res.status(400).json({ error: 'Operación desconocida' });
    let data = op === 'delete' ? null : b.data;
    if (op !== 'delete' && (!data || typeof data !== 'object' || Array.isArray(data))) return res.status(400).json({ error: 'Datos inválidos' });
    if (data) data = Compat.doc(col, id, data); // respaldo o app anterior: quesos → productos
    if (data && JSON.stringify(data).length > MAX) return res.status(413).json({ error: 'El documento es demasiado grande (máx. 1,5 MB). Usa fotos en vez de texto pegado muy largo.' });

    const cur = (await E(L.sql`select data, updated_at::text marca, floor(extract(epoch from updated_at)*1000)::bigint v from docs where emp = ${u.e} and col = ${col} and id = ${id}`))[0];
    const old = cur ? cur.data || {} : null;
    if (col === 'etapas' && op === 'delete') {
      const [instalado]=await L.sql`select to_regclass('mr_procesos') is not null listo`;
      if (instalado.listo) {
        const [vinculo]=await L.sql`select (
          exists(select 1 from docs where emp=${u.e} and (col='poev' or col like 'poev/%/versiones') and data->>'etapa'=${id})
          or exists(select 1 from mr_procesos where emp=${u.e} and modelo#>>'{proceso,area_etapa}'=${id})
        ) protegido`;
        if (vinculo.protegido) return res.status(409).json({error:'La etapa tiene documentos asociados. Puedes archivarla desde Catálogos y rubros.'});
      }
    }

    /* --- permisos --- */
    if (col === 'config' && CONFIG_ADMIN.includes(id) && !L.puede(u, 'config.editar')) return res.status(403).json({ error: 'Solo el supervisor puede cambiar ' + (id === 'empresa' ? 'los datos de la empresa' : 'la configuración del sistema') });
    const restore = !!b.restore && L.puede(u, 'config.editar'); // restaurar respaldo o mover un documento: conserva todo tal como viene
    if (HISTORICAS.includes(col) && !(restore && op === 'set'))
      return res.status(403).json({ error: 'Solo se pueden recuperar registros históricos desde un respaldo' });
    // El archivo de versiones lo escribe solo el servidor (al aprobar y al abrir una versión nueva): nadie más puede alterarlo
    if (P.top === 'versiones' && !L.puede(u, 'doc.borrar')) return res.status(403).json({ error: 'Las versiones archivadas no se pueden modificar: el servidor las guarda al aprobar' });
    let neu = op === 'delete' ? null : op === 'update' ? { ...(old || {}), ...data } : data;
    if (porUnidad(col)) {
      if (old && !visible(u, col, old)) return res.status(403).json({ error: 'Ese documento pertenece a otra unidad.' });
      if (neu && !restore) {
        // un guardado completo que no trae la unidad la conserva (para quitarla hay que mandarla vacía)
        if (old && old.unidad && !Object.hasOwn(neu, 'unidad')) { neu = { ...neu, unidad: old.unidad }; data = { ...data, unidad: old.unidad }; }
        if (!old && !neu.unidad && u.unidad) { neu = { ...neu, unidad: u.unidad }; data = { ...data, unidad: u.unidad }; } // lo nuevo queda en su unidad
        if (u.alcance && old && old.unidad && !neu.unidad) return res.status(403).json({ error: 'Solo quien ve toda la organización puede dejar un documento de una unidad como común.' });
        if (!visible(u, col, neu)) return res.status(403).json({ error: 'No puedes dejar un documento en una unidad fuera de la tuya.' });
        if (neu.unidad && neu.unidad !== (old || {}).unidad && !(await L.sql`select 1 from unidades where emp = ${u.e} and id = ${String(neu.unidad)}`).length)
          return res.status(400).json({ error: 'Esa unidad no existe.' });
      }
    }
    /* Un registro firmado no se corrige: se registra otro. La firma (quién y cuándo) la pone el servidor. */
    if (col === 'registros' && !restore) {
      if (op !== 'set' || old) return res.status(409).json({ error: 'Un registro firmado no se modifica. Si hubo un error, registra uno nuevo y explica en la nota.' });
      const x = Reg.limpiar(neu);
      if (!x.plantilla || !x.items.length) return res.status(400).json({ error: 'El registro no trae su lista de verificación' });
      const [pl] = await L.sql`select data from docs where emp = ${u.e} and col = 'poev' and id = ${x.plantilla}`;
      if (!pl || !visible(u, 'poev', pl.data || {})) return res.status(400).json({ error: 'No existe el documento ' + x.plantilla });
      const v = Reg.vigenteDe(pl.data || {});
      if (!v || v !== x.version) return res.status(409).json({ error: v ? 'Rige otra versión (v' + v + ') de ' + x.plantilla + ': vuelve a abrir la lista.' : x.plantilla + ' no tiene una versión vigente.' });
      // la lista se rehace desde la versión vigente: del navegador solo cuentan las respuestas
      const vig = (pl.data.estado || 'Borrador') === 'Aprobado' ? pl.data
        : ((await L.sql`select data from docs where emp = ${u.e} and col = ${'poev/' + x.plantilla + '/versiones'} and id = ${'v' + v}`)[0] || {}).data;
      if (!vig) return res.status(409).json({ error: 'No se encontró la versión archivada v' + v + ' de ' + x.plantilla });
      x.items = Reg.combinar(Reg.items(vig), x.items); x.titulo = String(vig.titulo || '').slice(0, 200);
      if (!x.unidad && pl.data.unidad) x.unidad = pl.data.unidad;
      const val = Reg.validar(x);
      if (!val.ok) return res.status(400).json({ error: val.errores[0] });
      x.resultado = Reg.resultado(x);
      x.firma = { usr: u.n, rol: u.r, ts: new Date().toISOString() };
      x.por = u.n; delete x.enCola;
      if (neu.unidad) x.unidad = neu.unidad;
      if (x.unidad && !visible(u, col, x)) delete x.unidad;
      neu = x; data = x;
    }
    if(col==='poev' && (!neu||neu.estado==='Obsoleto') &&
      (await L.sql`select 1 from sv_productos where emp=${u.e} and clave=${'poev/'+id} and token is not null`).length)
      return res.status(409).json({error:'Retira primero la publicación en Supervisión.'});
    const asignado = (col==='poev' || P.top==='versiones') &&
      await require('./_supervision').protegido(L.sql,u,'poev/'+(P.code||id));
    if (asignado && (P.top==='versiones' || asignado.autor!==u.id || restore || !neu ||
        (neu.estado||'Borrador')!=='Borrador' || (old?.estado==='Aprobado' && neu.estado!=='Borrador')))
      return res.status(403).json({error:'Producto protegido. Envía y revisa desde Supervisión.'});
    if (col==='poev' && !old && neu && (neu.estado||'Borrador')!=='Borrador' &&
        (await L.sql`select 1 from sv_vinculos where emp=${u.e} and autor=${u.id}`).length)
      return res.status(403).json({error:'Crea un borrador y envíalo desde Supervisión.'});
    let snap = null, retirar = null, previo = null;
    if(renombrar){
      if(!old)return res.status(409).json({error:'El documento ya no existe con este código.'});
      if(!['Borrador','En revisión'].includes(old.estado||'Borrador')||(data.estado||'Borrador')!=='Borrador')
        return res.status(409).json({error:'Solo se puede cambiar el código al guardar un borrador.'});
      if(asignado||(!L.puede(u,'doc.borrar')&&(old.version>0||old.vigente||old.revisiones?.length)))
        return res.status(403).json({error:'El documento tiene historial de revisión o está bajo supervisión.'});
      if((await L.sql`select 1 from docs where emp=${u.e} and ((col='poev' and id=${destino}) or col=${'poev/'+destino+'/versiones'}) limit 1`).length)
        return res.status(409).json({error:'El código de destino ya tiene documentos o versiones. Elige otro código.'});
    }
    if (col === 'poev' && neu && !restore) {
      // Supervisión: observaciones, responsable y plazo los escribe api/revision.js. Al crear, el responsable es quien crea
      // (o la persona del equipo indicada) y no se traen observaciones de otro documento.
      const fijo = {};
      if (old) for (const k of ['revisiones', 'asignado', 'plazo', 'aprobaciones']) fijo[k] = old[k] == null ? null : old[k];
      else {
        fijo.aprobaciones = null;
        const pedido = String(neu.asignado || '').trim();
        const real = pedido ? (await L.sql`select name from users where emp = ${u.e} and lower(name) = lower(${pedido})`)[0] : null;
        fijo.revisiones = null; fijo.asignado = real ? real.name : u.n;
        fijo.plazo = L.canApprove(u) && RV.FECHA.test(String(neu.plazo || '')) ? neu.plazo : null;
      }
      neu = { ...neu, ...fijo };
      if (op === 'update') data = { ...data, ...fijo };
      else { data = { ...data, ...fijo }; for (const k of Object.keys(fijo)) if (data[k] === null) delete data[k]; }
      for (const k of Object.keys(fijo)) if (neu[k] === null) delete neu[k];
    }
    if (col === 'poev') {
      const was = old ? old.estado || 'Borrador' : null, est = neu ? neu.estado || 'Borrador' : null;
      if (neu && !restore && est !== was && !Estados.flujo('documento').estados.includes(est)) return res.status(400).json({ error: 'Estado de documento desconocido: ' + est });
      if (neu && est !== was && Estados.flujo('documento').estados.includes(est) && !Estados.permite('documento', was, est, u.p))
        return res.status(403).json({ error: est === 'Aprobado' || est === 'Obsoleto' ? 'Solo un aprobador o el supervisor puede ' + (est === 'Aprobado' ? 'aprobar' : 'dejar obsoleto') + ' un documento' : 'Tu permiso no habilita ese cambio de estado' });
      if (op === 'delete' && old && ((was && was !== 'Borrador') || (+old.version || 0) > 0) && !L.puede(u, 'doc.borrar'))
        return res.status(403).json({ error: 'Solo el supervisor puede borrar un documento que ya fue revisado o aprobado' });
      if (neu && !restore) {
        // Un documento aprobado u obsoleto no se cambia en el lugar: se abre una versión nueva (la anterior queda archivada)
        if ((was === 'Aprobado' || was === 'Obsoleto') && est === was && !L.puede(u, 'doc.borrar')) {
          const libres = ['etapa', 'productos', 'pq', 'proceso', 'actualizado', ...(L.canApprove(u) ? ['revisionMeses', 'fechaAprob'] : [])];
          const otros = changed(old, neu).filter(k => !libres.includes(k));
          if (otros.length) return res.status(403).json({ error: 'Este documento está ' + (was === 'Aprobado' ? 'aprobado' : 'obsoleto') + ': para cambiarlo crea una nueva versión', aprobado: true, campos: otros });
        }
        if (est === 'Aprobado' && was !== est) {
          // la misma evaluación que muestra la app (public/evaluacion.js): lo que «impide aprobar» lo rechaza también el servidor
          const cfg = Object.fromEntries((await L.sql`select id, data from docs where emp = ${u.e} and col = 'config' and id in ('estructura', 'campos', 'general', 'rubro', 'aprobacion')`).map(r => [r.id, r.data || {}]));
          // Flujo de aprobación por niveles: todos los niveles con sus vistos buenos antes de aprobar
          if (!restore) { const o = old || {}, lp = Aprob.listoParaAprobar(cfg.aprobacion || {}, { ...o, ...neu, aprobaciones: o.aprobaciones, envioRevision: o.envioRevision, version: o.version });
            if (!lp.ok) return res.status(403).json({ error: lp.motivo, niveles: true }); }
          // Funciones separadas (Configuración → Mapa y límites): quien elaboró o envió a revisión no aprueba su propio documento.
          if (!restore && (cfg.general || {}).separarFunciones === true) {
            const sep = Estados.separacion('documento', was, est, u.n, { elaboro: [(old.envioRevision || {}).usr, old.asignado] });
            if (sep && sep.motivo === 'orden') return res.status(403).json({ error: 'Con funciones separadas, el documento se envía a revisión antes de aprobarlo.', separacion: true });
            if (sep) return res.status(403).json({ error: 'Con funciones separadas, quien elaboró o envió el documento a revisión no puede aprobarlo. Pide la aprobación a otra persona.', separacion: true });
          }
          const bl = EV.bloqueos({ ...neu, codigo: id }, 'aprobar', { secciones: estructura(cfg.estructura || {}, neu.tipo || 'POEV'), tablas: EV.tablasDe(cfg.campos || {}), politica: (cfg.rubro || {}).politica });
          if (bl.length) return res.status(400).json({ error: `No se puede aprobar: ${bl.length} ${bl.length === 1 ? 'pendiente impide' : 'pendientes impiden'} aprobar. ` + bl.slice(0, 6).map(o => o.motivo).join('; ') + (bl.length > 6 ? `; y ${bl.length - 6} más` : '') + '.', bloqueos: bl.map(o => ({ regla: o.regla, ubic: o.ubic, motivo: o.motivo, campo: o.donde.campo })) });
        }
        const r = firma(u, old, neu, was, est, hoyDe((await L.region(u.e)).zona));
        neu = { ...neu, ...r.fix };
        if (op === 'update') data = { ...data, ...r.fix };
        else { data = { ...neu }; for (const k of Object.keys(data)) if (data[k] === null) delete data[k]; }
        snap = r.snap; retirar = r.retirar; previo = r.archivarPrevio;
      }
    }

    /* --- edición simultánea: si otro usuario guardó después de que abriste el documento --- */
    const base = Number(b.base);
    if (b.base != null && cur && Number(cur.v) > base && !b.force) {
      const w = (await L.sql`select usr, at from audit where emp = ${u.e} and col = ${col} and did = ${id} and op <> 'delete' order by id desc limit 1`)[0];
      return res.status(409).json({ error: 'Otra persona guardó cambios en este documento mientras lo editabas', conflict: { usr: w ? w.usr : '', at: w ? w.at : null } });
    }

    let v = null;
    if (col==='poev') {
      if (!cur && base > 0) return res.status(409).json({error:'El documento se eliminó mientras lo editabas. Se conserva tu copia local si está disponible.'});
      const ops=[];
      // El bloqueo comprueba incluso los cambios dentro del mismo milisegundo.
      // Si la fila cambió, SQLSTATE 22012 revierte la operación completa y se devuelve 409.
      if (cur) ops.push(L.sql`with protegido as (select id from docs where emp=${u.e} and col='poev' and id=${id} and updated_at=${cur.marca} for update)
        select 1/count(*) from protegido`);
      if (!old && neu) ops.push(L.sql`insert into sv_productos(emp,clave,autor) values(${u.e},${'poev/'+id},${u.id})`);
      if (old && !neu) ops.push(L.sql`delete from sv_productos where emp=${u.e} and clave=${'poev/'+id} and ronda=0 and token is null`);
      if (previo) ops.push(L.sql`insert into docs(emp, col, id, data, updated_at) values(${u.e}, ${'poev/' + id + '/versiones'}, ${'v' + previo.version}, ${JSON.stringify(previo)}::jsonb, now()) on conflict(emp, col, id) do nothing`);
      const escritura=!neu
        ? L.sql`delete from docs where emp=${u.e} and col='poev' and id=${id} and updated_at=${cur?.marca||null} returning 0 v`
        : !cur
          ? L.sql`insert into docs(emp,col,id,data) values(${u.e},'poev',${id},${JSON.stringify(data)}::jsonb) returning floor(extract(epoch from updated_at)*1000)::bigint v`
          : L.sql`update docs set id=${destino}, data=${JSON.stringify(op==='update'?{...old,...data}:data)}::jsonb,updated_at=clock_timestamp()
              where emp=${u.e} and col='poev' and id=${id} and updated_at=${cur.marca} returning floor(extract(epoch from updated_at)*1000)::bigint v`;
      const posicion=ops.length;
      ops.push(escritura);
      if (snap) ops.push(L.sql`insert into docs(emp, col, id, data, updated_at) values(${u.e}, ${'poev/' + id + '/versiones'}, ${'v' + snap.version}, ${JSON.stringify(snap)}::jsonb, now()) on conflict(emp, col, id) do update set data = excluded.data, updated_at = now()`);
      // la versión aprobada anterior deja de regir (reemplazada por la nueva) o todo se retira (obsoleto)
      if (retirar) ops.push(L.sql`update docs set data = data || ${JSON.stringify(retirar.marca)}::jsonb, updated_at = now() where emp = ${u.e} and col = ${'poev/' + id + '/versiones'} and data->>'estado' = 'Aprobado' and id <> ${retirar.salvo || ''}`);
      // Mover el original, el archivo y su autor en una única transacción. No
      // concatenar historiales si existe un documento anterior con ese código.
      if(renombrar){
        ops.push(L.sql`with ocupado as (select 1 from docs where emp=${u.e} and col=${'poev/'+destino+'/versiones'}
            union all select 1 from sv_productos where emp=${u.e} and clave=${'poev/'+id} and (ronda>0 or token is not null))
          select 1/(case when count(*)=0 then 1 else 0 end) from ocupado`);
        ops.push(L.sql`update docs set col=${'poev/'+destino+'/versiones'},updated_at=clock_timestamp()
          where emp=${u.e} and col=${'poev/'+id+'/versiones'}`);
        ops.push(L.sql`update sv_productos set clave=${'poev/'+destino} where emp=${u.e} and clave=${'poev/'+id}`);
      }
      const [row]=(await L.conEmpresa(u.e, ops))[posicion];
      if(!row && cur) return res.status(409).json({error:'El producto cambió. Vuelve a abrirlo.'});
      v=neu?row.v:null;
    }
    // Comparar únicamente las claves de las tareas o notas modificadas. Dos
    // personas pueden trabajar en registros diferentes sin bloquear toda la bandeja.
    else if (col==='config' && ['tareas','notas'].includes(id) && op==='update' && b.previos!=null) {
      const a=b.previos,keys=Object.keys(data);
      if(typeof a!=='object'||Array.isArray(a)||!keys.length||Object.keys(a).length!==keys.length||
        !keys.every(k=>Object.hasOwn(a,k)))return res.status(400).json({error:'Falta el estado previo de los registros.'});
      const limpio=keys.every(k=>a[k]===null);
      const [fila]=limpio
        ? await E(L.sql`insert into docs(emp,col,id,data,updated_at) values(${u.e},${col},${id},${JSON.stringify(data)}::jsonb,clock_timestamp())
          on conflict(emp,col,id) do update set data=docs.data || excluded.data, updated_at=clock_timestamp()
          where not exists(select 1 from jsonb_object_keys(excluded.data) as x(k) where docs.data ? x.k)
          returning floor(extract(epoch from updated_at)*1000)::bigint v`)
        : await E(L.sql`update docs set data=data || ${JSON.stringify(data)}::jsonb, updated_at=clock_timestamp()
          where emp=${u.e} and col=${col} and id=${id} and not exists(
            select 1 from jsonb_each(${JSON.stringify(a)}::jsonb) as x(k,valor)
            where (docs.data->x.k) is distinct from nullif(x.valor,'null'::jsonb)
          ) returning floor(extract(epoch from updated_at)*1000)::bigint v`);
      if(!fila)return res.status(409).json({error:'El registro cambió en otra sesión. Actualiza la bandeja y revisa el cambio.'});
      v=fila.v;
    }
    // Al cargar por primera vez una evidencia o máquina, base 0 significa crear, nunca reemplazar.
    else if(op==='set'&&b.base!=null&&base===0&&!b.force&&!restore) {
      const [fila]=await E(L.sql`insert into docs(emp,col,id,data,updated_at) values(${u.e},${col},${id},${JSON.stringify(data)}::jsonb,now())
        on conflict(emp,col,id) do nothing returning floor(extract(epoch from updated_at)*1000)::bigint v`);
      if(!fila)return res.status(409).json({error:'Código ocupado. Actualiza la página y vuelve a intentar.'});
      v=fila.v;
    }
    // Con la versión abierta (base), el cambio se aplica solo si nadie guardó después. Comprobar y escribir van en una
    // sola sentencia: dos guardados simultáneos sobre la misma versión no pueden pasar los dos.
    else if ((op==='set'||op==='update') && b.base!=null && base>0 && cur && !b.force && !restore) {
      const [fila]=op==='update'
        ? await E(L.sql`update docs set data=data || ${JSON.stringify(data)}::jsonb, updated_at=clock_timestamp()
            where emp=${u.e} and col=${col} and id=${id} and updated_at=${cur.marca} returning floor(extract(epoch from updated_at)*1000)::bigint v`)
        : await E(L.sql`update docs set data=${JSON.stringify(data)}::jsonb, updated_at=clock_timestamp()
            where emp=${u.e} and col=${col} and id=${id} and updated_at=${cur.marca} returning floor(extract(epoch from updated_at)*1000)::bigint v`);
      if(!fila)return res.status(409).json({error:'Otra persona guardó cambios en este documento mientras lo editabas',conflict:{usr:'',at:null}});
      v=fila.v;
    }
    else if (op === 'set') v = (await E(L.sql`insert into docs(emp, col, id, data, updated_at) values(${u.e}, ${col}, ${id}, ${JSON.stringify(data)}::jsonb, now()) on conflict(emp, col, id) do update set data = excluded.data, updated_at = now() returning floor(extract(epoch from updated_at)*1000)::bigint v`))[0].v;
    else if (op === 'update') v = (await E(L.sql`insert into docs(emp, col, id, data, updated_at) values(${u.e}, ${col}, ${id}, ${JSON.stringify(data)}::jsonb, now()) on conflict(emp, col, id) do update set data = docs.data || excluded.data, updated_at = now() returning floor(extract(epoch from updated_at)*1000)::bigint v`))[0].v;
    else await E(L.sql`delete from docs where emp = ${u.e} and col = ${col} and id = ${id}`);

    const info = { restore: restore || undefined, campos: op === 'delete' ? undefined : changed(old, neu), nuevo: !old || undefined, estado: (neu || old || {}).estado, version: (neu || old || {}).version, titulo: label(neu || old) };
    if (old && neu && (old.estado || '') !== (neu.estado || '')) info.de = old.estado || 'Borrador';
    if(renombrar){
      await L.audit(req,u,'delete',col,id,{nuevoCodigo:destino,titulo:label(old)});
      await L.audit(req,u,'create',col,destino,{...info,codigoAnterior:id});
    }else await L.audit(req, u, op === 'delete' ? 'delete' : old ? 'update' : 'create', col, id, info);
    if (col === 'config' && id === 'empresa') L.olvidarRegion(u.e);
    res.json({ ok: true, v: v == null ? null : Number(v), stamp: snap ? neu.aprobacion : undefined });
  } catch (e) {
    if(e.code==='22012') return res.status(409).json({error:'El producto cambió.'});
    if(e.code==='23505') return res.status(409).json({error:'Código ocupado. Recarga la ficha.'});
    L.fail(res, e);
  }
};

module.exports.firma=firma;
