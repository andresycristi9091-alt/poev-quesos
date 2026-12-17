/* Datos ficticios para desarrollo y pruebas de recorrido (fase 0 del plan de mejora).
   Nunca se carga en producción: lo usan scripts/dev.js y las pruebas de test/. Ningún nombre corresponde a una empresa real.

   Tres empresas aisladas:
   - demo-lacteos  «Lácteos Ficticios Demo»: 11 etapas (9 principales y 2 de apoyo), 9 documentos en borrador v0:
       2 con pasos iniciados (REC con 4 pasos, PAS con 2: 6 pasos en total, todos sin foto)
       7 sin levantar, de los cuales 2 llevan referencias de etapa antiguas (EST y MOL) que ya no están entre las 11.
     REC lleva, a propósito, un paso vacío, datos observados en planta sin autorizar, un punto crítico sin criterio
     y 3 datos [PENDIENTE DE VALIDACIÓN] (casos de la fase 1.3 y 1.4).
   - demo-vacia    «Empresa Vacía Demo»: sin datos.
   - demo-versiones «Conservas Ficticias Demo»: versiones vigentes, archivadas, obsoletas y en revisión, creadas con la API
     (el servidor pone versión, firmas y archivo como en producción).

   Usuarios (contraseña común CLAVE, solo para el entorno local):
     demo.admin (admin), demo.editor (editor), demo.lector (lector)          → demo-lacteos
     vacia.admin (admin)                                                    → demo-vacia
     ver.admin (admin), ver.aprobador (aprobador), ver.editor (editor)      → demo-versiones */
const CLAVE = 'Prueba-Local-2026';
const EMPRESAS = [
  { id: 'demo-lacteos', nombre: 'Lácteos Ficticios Demo', usuarios: [['demo.admin', 'admin'], ['demo.editor', 'editor'], ['demo.lector', 'lector']] },
  { id: 'demo-vacia', nombre: 'Empresa Vacía Demo', usuarios: [['vacia.admin', 'admin']] },
  { id: 'demo-versiones', nombre: 'Conservas Ficticias Demo', usuarios: [['ver.admin', 'admin'], ['ver.aprobador', 'aprobador'], ['ver.editor', 'editor']] }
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
    tipo: 'POEV', titulo, etapa, quesos: [], version: 0, estado: 'Borrador', nuevaLinea: false, sec: {},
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
    { accion: 'Registrar el código del lote', punto: 'Anotar en la planilla de recepción', origen: 'Observado en planta' },
    { accion: '', punto: '' }, // paso vacío: todavía no indica qué se hace
    { accion: 'Medir la temperatura de la leche', punto: 'Termómetro calibrado', sim: '★', control: '', origen: 'Observado en planta' }, // ★ sin criterio
    { accion: 'Tomar muestra para acidez', punto: 'Rango aceptado ' + PC, origen: 'Observado en planta', sino: '' }
  ];
  rec.parametros = [{ param: 'Temperatura de recepción', objetivo: PC, origen: 'Observado en planta' }];
  rec.pendientes = 'Confirmar con calidad el rango de acidez.';
  const pas = vacio('PAS', 'Pasteurización de la leche');
  pas.cambios = [{ v: 0, fecha: HOY, desc: 'Creación del documento', resp: 'demo.editor' }];
  pas.pasos = [
    { accion: 'Encender el pasteurizador', punto: 'Verificar agua caliente', origen: 'Autorizado', fuente: 'F-001' },
    { accion: 'Registrar la temperatura de salida', punto: 'Cada 30 minutos', origen: 'Autorizado', fuente: 'F-001' }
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
    sec[id] = { t: 'Texto de prueba para ' + id + ' (dato ficticio).', origen: 'Autorizado', fuente: 'F-001' };
  for (const id of ['componentes', 'parametros', 'controles', 'fallas', 'registros']) sec[id] = { na: true };
  return {
    tipo: 'POEV', titulo, etapa, quesos: [], estado: 'Borrador', sec,
    responsables: [{ rol: 'Operador', resp: 'Ejecuta y registra' }], epp: [{ epp: 'Guantes', uso: 'Siempre' }],
    pasos: pasos.map(a => ({ accion: a, punto: 'Punto clave de prueba', origen: 'Autorizado', fuente: 'F-001' })),
    pq: [], anexos: [], cambios: [{ v: 0, fecha: HOY, desc: 'Creación del documento', resp: 'ver.editor' }], firmas: {}, pendientes: ''
  };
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
  await put('demo-lacteos', 'fuentes', 'F-001', { titulo: 'Manual del pasteurizador (ficticio)', tipo: 'Manual o instructivo existente', estado: 'vigente', etapas: 'PAS', orig: 'Autorizado', fecha: HOY });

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
  await w(ed, 'fuentes/F-001', { titulo: 'Ficha técnica (ficticia)', estado: 'vigente', orig: 'Autorizado', fecha: HOY });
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
  return { ya: false };
}

module.exports = { sembrar, CLAVE, EMPRESAS, ETAPAS, docsLacteos, completo };
