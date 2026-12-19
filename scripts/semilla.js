/* Datos ficticios para desarrollo y pruebas de recorrido (fase 0 del plan de mejora).
   Nunca se carga en producción: lo usan scripts/dev.js y las pruebas de test/. Ningún nombre corresponde a una empresa real.

   Cuatro empresas aisladas:
   - demo-lacteos  «Lácteos Ficticios Demo»: 11 etapas (9 principales y 2 de apoyo), 9 documentos en borrador v0:
       2 con pasos iniciados (REC con 4 pasos, PAS con 2: 6 pasos en total, todos sin foto)
       7 sin levantar, de los cuales 2 llevan referencias de etapa antiguas (EST y MOL) que ya no están entre las 11.
     REC lleva, a propósito, un paso vacío, datos observados en planta sin autorizar, un punto crítico sin criterio
     y 3 datos [PENDIENTE DE VALIDACIÓN] (casos de la fase 1.3 y 1.4).
   - demo-vacia    «Empresa Vacía Demo»: sin datos.
   - demo-versiones «Conservas Ficticias Demo»: versiones vigentes, archivadas, obsoletas y en revisión, creadas con la API
     (el servidor pone versión, firmas y archivo como en producción).
   - demo-equipo «Quesería Ficticia Equipo»: supervisión del trabajo. Una supervisora y dos personas que crean documentos;
     responsables y plazos (relativos a hoy: uno vencido y otro por vencer), un documento devuelto con observaciones (una
     ya marcada como corregida), uno en revisión, uno aprobado a la primera y otro aprobado tras una devolución, con una
     nota de aprobación; uno sin responsable y actividad de las últimas dos semanas. Todo por la API, como en producción.

   Usuarios (contraseña común CLAVE, solo para el entorno local):
     demo.admin (admin), demo.editor (editor), demo.lector (lector)          → demo-lacteos
     vacia.admin (admin)                                                    → demo-vacia
     ver.admin (admin), ver.aprobador (aprobador), ver.editor (editor)      → demo-versiones
     eq.supervisora (admin), eq.ana (editor), eq.bruno (editor)             → demo-equipo */
const CLAVE = 'Prueba-Local-2026';
const EMPRESAS = [
  { id: 'demo-lacteos', nombre: 'Lácteos Ficticios Demo', usuarios: [['demo.admin', 'admin'], ['demo.editor', 'editor'], ['demo.lector', 'lector']] },
  { id: 'demo-vacia', nombre: 'Empresa Vacía Demo', usuarios: [['vacia.admin', 'admin']] },
  { id: 'demo-versiones', nombre: 'Conservas Ficticias Demo', usuarios: [['ver.admin', 'admin'], ['ver.aprobador', 'aprobador'], ['ver.editor', 'editor']] },
  { id: 'demo-equipo', nombre: 'Quesería Ficticia Equipo', usuarios: [['eq.supervisora', 'admin'], ['eq.ana', 'editor'], ['eq.bruno', 'editor']] }
];
const PC = '[PENDIENTE DE VALIDACIÓN]';
const HOY = '2026-12-01';

const ETAPAS = [
  ['REC', 'Recepción de leche e insumos', 'principal', 'En levantamiento'],
  ['PAS', 'Pasteurización', 'principal', 'Levantado'],
  ['CUA', 'Cuajado', 'principal'],
  ['COR', 'Corte y desuerado', 'principal'],
  ['MDE', 'Moldeo y prensado', 'principal'],
  ['SAL', 'Salado', 'principal'],
  ['MAD', 'Maduración', 'principal'],
  ['ENV', 'Envasado y etiquetado', 'principal'],
  ['DES', 'Despacho', 'principal'],
  ['LIM', 'Limpieza y sanitización', 'apoyo'],
  ['MAN', 'Mantención de equipos', 'apoyo']
];

/* documento vacío de la carga inicial («contenido por levantar») */
function vacio(etapa, titulo) {
  return {
    tipo: 'POEV', titulo, etapa, productos: [], version: 0, estado: 'Borrador', nuevaLinea: false, sec: {},
    responsables: [], epp: [], pq: [], pasos: [], anexos: [],
    cambios: [{ v: 0, fecha: HOY, desc: 'Documento por levantar (carga inicial)', resp: 'Carga inicial' }],
    firmas: {}, pendientes: '', actualizado: HOY
  };
}
function docsLacteos() {
  const rec = vacio('REC', 'Recepción de leche e insumos');
  rec.cambios = [{ v: 0, fecha: HOY, desc: 'Creación del documento', resp: 'demo.editor' }];
  rec.sec = { objetivo: { t: 'Recibir la leche y los insumos y registrar su estado antes de usarlos.' }, alcance: { t: 'Andén de recepción. ' + PC } };
  rec.pasos = [
    { accion: 'Registrar el código del lote', punto: 'Anotar en la planilla de recepción', origen: 'observado' },
    { accion: '', punto: '' }, // paso vacío: todavía no indica qué se hace
    { accion: 'Medir la temperatura de la leche', punto: 'Termómetro calibrado', sim: '★', control: '', origen: 'observado' }, // ★ sin criterio
    { accion: 'Tomar muestra para acidez', punto: 'Rango aceptado ' + PC, origen: 'observado', sino: '' }
  ];
  rec.parametros = [{ param: 'Temperatura de recepción', objetivo: PC, origen: 'observado' }];
  rec.pendientes = 'Confirmar con calidad el rango de acidez.';
  const pas = vacio('PAS', 'Pasteurización de la leche');
  pas.cambios = [{ v: 0, fecha: HOY, desc: 'Creación del documento', resp: 'demo.editor' }];
  pas.pasos = [
    { accion: 'Encender el pasteurizador', punto: 'Verificar agua caliente', origen: 'autorizado', fuente: 'F-001' },
    { accion: 'Registrar la temperatura de salida', punto: 'Cada 30 minutos', origen: 'autorizado', fuente: 'F-001' }
  ];
  return {
    'POEV-REC-001': rec,
    'POEV-PAS-001': pas,
    'POEV-CUA-001': vacio('CUA', 'Cuajado'),
    'POEV-COR-001': vacio('COR', 'Corte y desuerado'),
    'POEV-SAL-001': vacio('SAL', 'Salado en salmuera'),
    'POEV-MAD-001': vacio('MAD', 'Maduración en cámara'),
    'POEV-ENV-001': vacio('ENV', 'Envasado al vacío'),
    'POEV-EST-001': vacio('EST', 'Estandarización de la leche'), // referencia de etapa antigua
    'POEV-MOL-001': vacio('MOL', 'Moldeo') // referencia de etapa antigua
  };
}

/* documento completo según el estándar (todas las secciones obligatorias con contenido o «No aplica») */
function completo(etapa, titulo, pasos) {
  const sec = {};
  for (const id of ['objetivo', 'alcance', 'definiciones', 'descripcion', 'previas', 'advertencias', 'detencion', 'limpieza', 'referencias'])
    sec[id] = { t: 'Texto de prueba para ' + id + ' (dato ficticio).', origen: 'autorizado', fuente: 'F-001' };
  for (const id of ['componentes', 'parametros', 'controles', 'fallas', 'registros']) sec[id] = { na: true };
  return {
    tipo: 'POEV', titulo, etapa, productos: [], estado: 'Borrador', sec,
    responsables: [{ rol: 'Operador', resp: 'Ejecuta y registra' }], epp: [{ epp: 'Guantes', uso: 'Siempre' }],
    pasos: pasos.map(a => ({ accion: a, punto: 'Punto clave de prueba', origen: 'autorizado', fuente: 'F-001' })),
    pq: [], anexos: [], cambios: [{ v: 0, fecha: HOY, desc: 'Creación del documento', resp: 'ver.editor' }], firmas: {}, pendientes: ''
  };
}

/* Demos por rubro (npm run dev -- --rubros y la matriz de test-e2e/rubros.test.js): una organización por paquete, con su
   catálogo, vocabulario, requisitos y menú (config/rubro) y un país distinto para ver la región. Usuario <rubro>.admin. */
const PAIS_DEMO = { alimentos: 'CL', clinico: 'PE', generico: 'ES', logistica: 'MX', manufactura: 'AR', municipal: 'CL', servicios: 'CO' };
async function sembrarRubros(A, sql) {
  const { migrar } = require('../lib/multirubro/migraciones');
  const P = require('../lib/multirubro/paquetes');
  await A.L.ensure();
  await migrar(sql, 'up');
  const hechas = [];
  for (const { id, nombre } of P.publicos()) {
    const emp = 'rubro-' + id;
    if ((await sql`select 1 from empresas where id = ${emp}`).length) continue;
    await sql`insert into empresas(id, nombre, origen) values(${emp}, ${nombre + ' (demo ficticia)'}, ${'semilla:' + emp})`;
    for (const [n, r] of [['admin', 'admin'], ['editor', 'editor']]) await sql`insert into users(emp, name, pw, role) values(${emp}, ${id + '.' + n}, ${A.L.hashPw(CLAVE)}, ${r})`;
    await sql.transaction(P.consultasSemilla(sql, emp, P.paquete(id)));
    await sql`insert into docs(emp, col, id, data) values(${emp}, 'config', 'empresa', ${JSON.stringify({ nombre: nombre + ' Demo', pais: PAIS_DEMO[id] || 'CL' })}::jsonb) on conflict do nothing`;
    hechas.push(emp);
  }
  return hechas;
}

async function sembrar(A, llamar, cookieDe) {
  const { sql } = A.L;
  await A.L.ensure();
  const [{ n }] = await sql`select count(*)::int n from empresas where id like 'demo-%'`;
  if (n) return { ya: true };
  for (const e of EMPRESAS) {
    await sql`insert into empresas(id, nombre, origen) values(${e.id}, ${e.nombre}, ${'semilla:' + e.id})`;
    for (const [name, role] of e.usuarios) await sql`insert into users(emp, name, pw, role) values(${e.id}, ${name}, ${A.L.hashPw(CLAVE)}, ${role})`;
  }
  const put = (emp, col, id, data) => sql`insert into docs(emp, col, id, data, updated_at) values(${emp}, ${col}, ${id}, ${JSON.stringify(data)}::jsonb, now())`;
  // Lácteos: datos directos (como una carga inicial antigua)
  await put('demo-lacteos', 'config', 'empresa', { nombre: 'Lácteos Ficticios Demo', planta: 'Planta de prueba' });
  for (const [i, [id, nombre, tipo, lev]] of ETAPAS.entries())
    await put('demo-lacteos', 'etapas', id, { nombre, tipo, orden: i + 1, lev: lev || 'Por levantar', actividades: [] });
  for (const [c, d] of Object.entries(docsLacteos())) await put('demo-lacteos', 'poev', c, d);
  await put('demo-lacteos', 'fuentes', 'F-001', { titulo: 'Manual del pasteurizador (ficticio)', tipo: 'Manual o instructivo existente', estado: 'vigente', etapas: 'PAS', orig: 'autorizado', fecha: HOY });

  // Versiones: por la API, para que el servidor ponga versión, firmas, vigencia y archivo
  const login = async name => cookieDe(await llamar(A.auth, { method: 'POST', body: { action: 'login', name, password: CLAVE, rm: true } }));
  const ed = await login('ver.editor'), ap = await login('ver.aprobador');
  const w = async (cookie, path, data, op = 'set') => {
    const r = await llamar(A.db, { method: 'POST', cookie, body: { path, op, data } });
    if (r.statusCode !== 200) throw new Error('semilla ' + path + ': ' + JSON.stringify(r.body));
  };
  await put('demo-versiones', 'config', 'empresa', { nombre: 'Conservas Ficticias Demo', planta: 'Planta de prueba' });
  for (const [i, [id, nombre, tipo]] of [['REC', 'Recepción de materia prima', 'principal'], ['COC', 'Cocción', 'principal'], ['ENV', 'Envasado', 'principal']].entries())
    await w(ed, 'etapas/' + id, { nombre, tipo, orden: i + 1, lev: 'Levantado', actividades: [] });
  await w(ed, 'fuentes/F-001', { titulo: 'Ficha técnica (ficticia)', estado: 'vigente', orig: 'autorizado', fecha: HOY });
  const aprobar = async (c, extra = {}) => { const d = { ...(await doc('demo-versiones', c)), estado: 'Aprobado', ...extra }; await w(ap, 'poev/' + c, d) };
  const doc = async (emp, c) => (await sql`select data from docs where emp = ${emp} and col = 'poev' and id = ${c}`)[0].data;
  // A: v1 aprobada y vigente
  await w(ed, 'poev/POEV-REC-001', completo('REC', 'Recepción de materia prima', ['Registrar el código del lote', 'Revisar el estado del envase']));
  await aprobar('POEV-REC-001', { firmas: { aprobo: { n: 'Jefatura de prueba' } } });
  // B: v1 aprobada, luego v2 en borrador (en planta rige la v1)
  await w(ed, 'poev/POEV-COC-001', completo('COC', 'Cocción en autoclave', ['Cargar el autoclave', 'Registrar tiempo y temperatura']));
  await aprobar('POEV-COC-001', { firmas: { aprobo: { n: 'Jefatura de prueba' } } });
  { const d = await doc('demo-versiones', 'POEV-COC-001'); await w(ed, 'poev/POEV-COC-001', { ...d, estado: 'Borrador', cambios: [...d.cambios, { v: 2, fecha: HOY, desc: 'Ajuste del tiempo de cocción', resp: 'ver.editor' }] }); }
  // C: en revisión
  await w(ed, 'poev/POEV-ENV-001', { ...completo('ENV', 'Envasado y sellado', ['Llenar el envase', 'Sellar y rotular']), estado: 'En revisión', firmas: { reviso: { n: 'Calidad de prueba' } } });
  // D: aprobada y luego obsoleta (archivada)
  await w(ed, 'poev/POEV-ENV-002', completo('ENV', 'Etiquetado manual (método antiguo)', ['Pegar la etiqueta']));
  await aprobar('POEV-ENV-002');
  { const d = await doc('demo-versiones', 'POEV-ENV-002'); await w(ap, 'poev/POEV-ENV-002', { ...d, estado: 'Obsoleto' }); }
  await sembrarEquipo(A, llamar, login, w, sql);
  return { ya: false };
}

/* demo-equipo: supervisión. Fechas relativas a hoy (Chile), para que siempre haya un plazo vencido y otro por vencer. */
const diaCL = n => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago' }).format(new Date(Date.now() + n * 864e5));
async function sembrarEquipo(A, llamar, login, w, sql) {
  const E = 'demo-equipo', sup = await login('eq.supervisora'), ana = await login('eq.ana'), bruno = await login('eq.bruno');
  const doc = async c => (await sql`select data from docs where emp = ${E} and col = 'poev' and id = ${c}`)[0].data;
  const rv = async (cookie, body) => { const r = await llamar(A.revision, { method: 'POST', cookie, body }); if (r.statusCode !== 200) throw new Error('semilla revisión ' + body.codigo + ': ' + JSON.stringify(r.body)); return r.body };
  const estado = async (cookie, c, estado, extra = {}) => w(cookie, 'poev/' + c, { ...(await doc(c)), estado, ...extra });
  const conCambios = (d, resp) => ({ ...d, cambios: [{ v: 0, fecha: diaCL(-12), desc: 'Creación del documento', resp }] });
  await w(sup, 'config/empresa', { nombre: 'Quesería Ficticia Equipo', planta: 'Planta de prueba', aprobN: 'Supervisora de prueba', aprobC: 'Jefatura de calidad' });
  for (const [i, [id, nombre, lev]] of [['REC', 'Recepción de leche', 'Validado'], ['PAS', 'Pasteurización', 'Levantado'], ['MDE', 'Moldeo y prensado', 'En levantamiento'], ['ENV', 'Envasado', 'Levantado'], ['MAD', 'Maduración', 'Por levantar']].entries())
    await w(sup, 'etapas/' + id, { nombre, tipo: 'principal', orden: i + 1, lev, actividades: [] });
  await w(sup, 'fuentes/F-001', { titulo: 'Manual del pasteurizador (ficticio)', estado: 'vigente', orig: 'autorizado', fecha: diaCL(-20) });
  // Ana: aprobado a la primera
  await w(ana, 'poev/POEV-REC-001', conCambios(completo('REC', 'Recepción y muestreo de leche', ['Tomar la muestra del estanque', 'Medir la temperatura', 'Registrar el resultado']), 'eq.ana'));
  await rv(sup, { action: 'asignar', codigo: 'POEV-REC-001', asignado: 'eq.ana', plazo: diaCL(10) });
  await estado(ana, 'POEV-REC-001', 'En revisión', { firmas: { reviso: { n: 'Supervisora de prueba' } } });
  await estado(sup, 'POEV-REC-001', 'Aprobado', { firmas: { reviso: { n: 'Supervisora de prueba' }, aprobo: { n: 'Supervisora de prueba' } } });
  // Ana: devuelto con dos observaciones; una ya marcada como corregida. Plazo por vencer.
  await w(ana, 'poev/POEV-PAS-001', conCambios(completo('PAS', 'Pasteurización HTST', ['Verificar la temperatura de pasteurización', 'Registrar en el termógrafo', 'Desviar el flujo si baja la temperatura']), 'eq.ana'));
  await rv(sup, { action: 'asignar', codigo: 'POEV-PAS-001', asignado: 'eq.ana', plazo: diaCL(3) });
  await estado(ana, 'POEV-PAS-001', 'En revisión', { firmas: { reviso: { n: 'Supervisora de prueba' } } });
  await rv(sup, { action: 'devolver', codigo: 'POEV-PAS-001', comentario: 'Buen avance. Falta precisar el criterio del paso 1 y la acción si el termógrafo falla.', obs: [
    { tipo: 'falta', texto: 'Indicar el rango de temperatura aceptable (°C) y el tiempo mínimo de retención.', donde: { ubic: 'Paso 1: Verificar la temperatura de pasteurización', campo: 'pasos.0.accion' } },
    { tipo: 'corregir', texto: 'El paso 3 debe decir quién autoriza volver a la producción normal.', donde: { ubic: 'Paso 3: Desviar el flujo si baja la temperatura', campo: 'pasos.2.accion' } },
    { tipo: 'mejorar', texto: 'Agregar una foto del panel del pasteurizador.', donde: { ubic: 'Todo el documento' } }] });
  { const p = await doc('POEV-PAS-001'), r = p.revisiones[0];
    await rv(ana, { action: 'responder', codigo: 'POEV-PAS-001', ronda: r.id, obs: r.obs[1].id, estado: 'corregida', texto: 'Agregué que autoriza la jefatura de turno.' }); }
  // Ana: borrador con contenido y un comentario de seguimiento
  await w(ana, 'poev/POEV-REC-002', conCambios({ ...completo('REC', 'Limpieza de estanques de recepción', ['Vaciar el estanque', 'Enjuagar con agua potable']), tipo: 'LYM' }, 'eq.ana'));
  await rv(sup, { action: 'comentar', codigo: 'POEV-REC-002', decision: 'comentario', comentario: 'Revisa la concentración del detergente con la ficha técnica antes de enviarlo.', obs: [] });
  // Bruno: en revisión, con plazo
  await w(bruno, 'poev/POEV-PAS-002', conCambios(completo('PAS', 'Control del termógrafo', ['Revisar el papel del termógrafo', 'Firmar el registro diario']), 'eq.bruno'));
  await rv(sup, { action: 'asignar', codigo: 'POEV-PAS-002', asignado: 'eq.bruno', plazo: diaCL(5) });
  await estado(bruno, 'POEV-PAS-002', 'En revisión', { firmas: { reviso: { n: 'Supervisora de prueba' } } });
  // Bruno: borrador incompleto con el plazo vencido
  await w(bruno, 'poev/POEV-MDE-001', conCambios({ tipo: 'POEV', titulo: 'Moldeo y prensado', etapa: 'MDE', productos: [], estado: 'Borrador', sec: { objetivo: { t: 'Dar forma al queso y eliminar el suero.', origen: 'observado' } }, pasos: [{ accion: 'Llenar los moldes', punto: '' }], pq: [], anexos: [], firmas: {}, pendientes: '' }, 'eq.bruno'));
  await rv(sup, { action: 'asignar', codigo: 'POEV-MDE-001', asignado: 'eq.bruno', plazo: diaCL(-2) });
  // Bruno: devuelto una vez, corregido y aprobado; con una nota de aprobación
  await w(bruno, 'poev/POEV-ENV-001', conCambios(completo('ENV', 'Envasado al vacío', ['Ubicar el queso en la bolsa', 'Sellar al vacío', 'Rotular con el lote']), 'eq.bruno'));
  await estado(bruno, 'POEV-ENV-001', 'En revisión', { firmas: { reviso: { n: 'Supervisora de prueba' } } });
  await rv(sup, { action: 'devolver', codigo: 'POEV-ENV-001', comentario: '', obs: [{ tipo: 'falta', texto: 'Falta el formato del rótulo (lote y fecha).', donde: { ubic: 'Paso 3: Rotular con el lote', campo: 'pasos.2.accion' } }] });
  { const p = await doc('POEV-ENV-001'), r = p.revisiones[0];
    await rv(bruno, { action: 'responder', codigo: 'POEV-ENV-001', ronda: r.id, obs: r.obs[0].id, estado: 'corregida', texto: 'Agregué el formato LOTE-AAAAMMDD.' });
    await rv(sup, { action: 'verificar', codigo: 'POEV-ENV-001', ronda: r.id, obs: r.obs[0].id, estado: 'verificada' }); }
  await estado(bruno, 'POEV-ENV-001', 'En revisión', { firmas: { reviso: { n: 'Supervisora de prueba' } } });
  await estado(sup, 'POEV-ENV-001', 'Aprobado', { firmas: { reviso: { n: 'Supervisora de prueba' }, aprobo: { n: 'Supervisora de prueba' } } });
  await rv(sup, { action: 'comentar', codigo: 'POEV-ENV-001', decision: 'aprobado', comentario: '', obs: [{ texto: 'En la próxima versión, agregar la temperatura de la cámara de almacenamiento.' }] });
  // sin responsable y sin contenido
  await w(sup, 'poev/POEV-MAD-001', { tipo: 'POEV', titulo: 'Volteo de quesos en maduración', etapa: 'MAD', productos: [], estado: 'Borrador', sec: {}, pasos: [], pq: [], anexos: [], firmas: {}, pendientes: '', cambios: [{ v: 0, fecha: diaCL(-12), desc: 'Creación del documento', resp: 'eq.supervisora' }] });
  await rv(sup, { action: 'asignar', codigo: 'POEV-MAD-001', asignado: '' });
  // actividad de las dos últimas semanas (lo que dejaría el trabajo diario) y presencia de hace un rato
  const ops = [['eq.ana', [3, 5, 0, 4, 6, 2, 0, 0, 5, 7, 3, 4, 2, 0]], ['eq.bruno', [1, 0, 2, 0, 0, 3, 0, 0, 1, 0, 0, 2, 0, 0]], ['eq.supervisora', [1, 2, 1, 0, 2, 1, 0, 0, 2, 3, 1, 1, 2, 0]]];
  for (const [usr, serie] of ops) for (const [i, n] of serie.entries()) for (let k = 0; k < n; k++) {
    const did = usr === 'eq.bruno' ? ['POEV-MDE-001', 'POEV-PAS-002'][k % 2] : usr === 'eq.ana' ? ['POEV-PAS-001', 'POEV-REC-002', 'POEV-REC-001'][k % 3] : 'POEV-PAS-001';
    await sql`insert into audit(emp, usr, rol, op, col, did, info, at) values(${E}, ${usr}, ${usr === 'eq.supervisora' ? 'admin' : 'editor'}, 'update', 'poev', ${did}, '{"campos":["pasos"]}'::jsonb, now() - make_interval(days => ${14 - i}) + make_interval(hours => ${9 + k}))`;
  }
  await sql`update users set visto = now() - interval '25 minutes', donde = 'poev-poev-pas-001', last_login = now() - interval '2 hours' where emp = ${E} and name = 'eq.ana'`;
  await sql`update users set visto = now() - interval '3 days', donde = 'inicio', last_login = now() - interval '3 days' where emp = ${E} and name = 'eq.bruno'`;
}

module.exports = { sembrar, sembrarRubros, CLAVE, EMPRESAS, ETAPAS, docsLacteos, completo };
