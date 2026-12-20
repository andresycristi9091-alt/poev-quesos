/* Fase 4 (hoja de ruta de docs/ANALISIS_MULTIRUBRO.md): funciones universales. Datos ficticios. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { montar, cargarApi, llamar, cookieDe } = require('./_db');
const C = require('../public/competencias');

test('competencias: qué se exige a quién, la regla más exigente manda y la sede alcanza a sus unidades', () => {
  const cfg = { reglas: [
    { id: 'a', quien: { tipo: 'todos' }, codigos: ['doc-1'], vigencia: 0, modo: 'lectura' },
    { id: 'b', quien: { tipo: 'unidad', valor: 'sede-norte' }, codigos: ['DOC-1', 'DOC-2'], vigencia: 12, modo: 'capacitacion' },
    { id: 'c', quien: { tipo: 'rol', valor: 'editor' }, codigos: ['DOC-2'], vigencia: 6 },
    { id: 'd', quien: { tipo: 'perfil', valor: '' }, codigos: ['DOC-3'] }, // sin a quién: se descarta
    { id: 'e', quien: { tipo: 'persona', valor: 'Ana' }, codigos: [] } // sin operaciones: se descarta
  ] };
  assert.equal(C.limpiar(cfg).reglas.length, 3);
  const unidades = [{ id: 'sede-norte', padre: null }, { id: 'linea-1', padre: 'sede-norte' }];
  assert.deepEqual(C.cadena('linea-1', unidades), ['linea-1', 'sede-norte']);
  const ana = C.exigidas(cfg, { name: 'ana', role: 'editor', unidades: C.cadena('linea-1', unidades) });
  assert.deepEqual(ana.get('DOC-1'), { modo: 'capacitacion', vigencia: 12, reglas: ['a', 'b'] }, 'capacitación gana a lectura');
  assert.equal(ana.get('DOC-2').vigencia, 6, 'la vigencia más corta');
  const luis = C.exigidas(cfg, { name: 'luis', role: 'lector', unidades: [] });
  assert.deepEqual([...luis.keys()], ['DOC-1']);
  assert.equal(luis.get('DOC-1').modo, 'lectura');
});

test('competencias: vencimientos, versión nueva y lo que falta', () => {
  assert.equal(C.vence('2026-01-31', 1), '2026-02-28', 'fin de mes');
  assert.equal(C.vence('2026-03-15', 12), '2027-03-15');
  assert.equal(C.vence('2026-03-15', 0), null, '0 meses: no vence');
  const cap = (fecha, version, habilitado = true) => ({ usr: 'ana', creada: fecha + 'T10:00:00Z', data: { tipo: 'capacitacion', codigo: 'DOC-1', version, fecha, habilitado } });
  const lec = (fecha, version) => ({ usr: 'ana', creada: fecha + 'T10:00:00Z', data: { tipo: 'lectura', codigo: 'DOC-1', version, fecha } });
  const ex = { modo: 'capacitacion', vigencia: 12 }, hoy = '2026-12-20';
  const e = (registros, vigente = 2, x = ex) => C.estado({ registros, codigo: 'doc-1', vigente, exig: x, hoy });
  assert.equal(e([]).k, 'falta');
  assert.equal(e([cap('2026-06-01', 2, false)]).k, 'parcial', 'registrada sin autorizar');
  assert.equal(e([lec('2026-06-01', 2)]).k, 'parcial', 'leer no autoriza a operar');
  assert.equal(e([cap('2026-06-01', 1)]).k, 'version');
  assert.equal(e([cap('2025-12-01', 2)]).k, 'vencida');
  const pv = e([cap('2026-01-05', 2)]);
  assert.equal(pv.k, 'porVencer'); assert.equal(pv.dias, 16);
  assert.equal(e([cap('2026-06-01', 2)]).k, 'ok');
  assert.equal(e([cap('2025-01-01', 2), cap('2026-06-01', 2)]).k, 'ok', 'manda el último registro');
  assert.equal(e([cap('2026-06-01', 2)], null).k, 'sinVigente');
  const lectura = { modo: 'lectura', vigencia: 0 };
  assert.equal(e([lec('2020-01-01', 2)], 2, lectura).k, 'ok', 'lectura sin vigencia: vale mientras no cambie la versión');
  assert.equal(e([cap('2020-01-01', 2)], 2, lectura).k, 'ok', 'estar autorizado también cumple la lectura');
  assert.equal(e([lec('2026-11-01', 1)], 2, lectura).k, 'version');

  const R = C.resumen({ cfg: { reglas: [{ quien: { tipo: 'todos' }, codigos: ['DOC-1', 'DOC-9'], vigencia: 12 }] }, personas: [{ name: 'ana' }, { name: 'luis' }],
    registros: [cap('2026-06-01', 2)], vigentes: { 'DOC-1': 2 }, hoy });
  assert.deepEqual({ ...R.cuenta }, { ok: 1, porVencer: 0, vencida: 0, version: 0, parcial: 0, falta: 1, sinVigente: 2 });
  assert.equal(R.exigibles, 2); assert.equal(R.pct, 0.5, 'lo que no tiene versión vigente no cuenta');
});

test('lectura confirmada y reglas de competencias en la API', async t => {
  const { db, sql } = await montar();
  t.after(() => db.close());
  const A = cargarApi();
  await A.L.ensure();
  const CL = 'Clave-de-prueba-77';
  await sql`insert into empresas(id,nombre,max_usuarios) values('eo','Organización ficticia',10)`;
  for (const [name, role] of [['jefa', 'admin'], ['rosa', 'editor'], ['tito', 'lector']])
    await sql`insert into users(emp,name,pw,role) values('eo',${name},${A.L.hashPw(CL)},${role})`;
  await sql`insert into docs(emp,col,id,data) values
    ('eo','poev','DOC-1',${JSON.stringify({ titulo: 'Uno', estado: 'Aprobado', version: 2 })}::jsonb),
    ('eo','poev','DOC-2',${JSON.stringify({ titulo: 'Dos', estado: 'Borrador', version: 3, vigente: { v: 2 } })}::jsonb),
    ('eo','poev','DOC-3',${JSON.stringify({ titulo: 'Tres', estado: 'Borrador', version: 0 })}::jsonb)`;
  let ip = 0;
  const entra = async name => cookieDe(await llamar(A.auth, { method: 'POST', headers: { 'x-forwarded-for': '10.4.0.' + (++ip) }, body: { action: 'login', name, password: CL } }));
  const cJ = await entra('jefa'), cT = await entra('tito'), cR = await entra('rosa');
  const leer = (c, codigo, version) => llamar(A.equipo, { method: 'POST', cookie: c, body: { action: 'lectura', codigo, version } });

  assert.equal((await leer(cT, 'DOC-1', 2)).statusCode, 200, 'un lector confirma su lectura');
  assert.equal((await leer(cT, 'DOC-1', 2)).body.repetida, true, 'el mismo día no se duplica');
  assert.equal((await leer(cT, 'DOC-1', 1)).statusCode, 409, 'solo la versión que rige');
  assert.equal((await leer(cT, 'DOC-2', 2)).statusCode, 200, 'con un borrador encima, la vigente es la archivada');
  assert.equal((await leer(cT, 'DOC-3', 0)).statusCode, 400, 'sin versión vigente no hay qué leer');
  assert.equal((await leer(cT, 'NO-EXISTE', 1)).statusCode, 400);
  const [x] = await sql`select usr, usr_id, autor, visible, data from evaluaciones where data->>'tipo' = 'lectura' and data->>'codigo' = 'DOC-1'`;
  assert.equal(x.usr, 'tito'); assert.equal(x.autor, 'tito'); assert.equal(x.visible, true);
  assert.equal(x.data.version, 2);
  // la persona la ve en sus registros; el supervisor, en la matriz con el perfil y la unidad de cada uno
  assert.equal((await llamar(A.equipo, { cookie: cT, query: { evaluaciones: 'tito' } })).body.rows.length, 2);
  const m = await llamar(A.equipo, { cookie: cJ, query: { capacitacion: '1' } });
  assert.equal(m.statusCode, 200);
  assert.equal(m.body.rows.filter(r => r.data.tipo === 'lectura').length, 2);
  assert.deepEqual(m.body.personas.map(p => p.name).sort(), ['jefa', 'rosa', 'tito']);
  assert.ok(m.body.hoy && Array.isArray(m.body.unidades));
  assert.equal((await llamar(A.equipo, { cookie: cR, query: { capacitacion: '1' } })).statusCode, 403);
  // otras acciones del equipo siguen siendo solo del supervisor
  assert.equal((await llamar(A.equipo, { method: 'POST', cookie: cT, body: { action: 'capacitacion', usr: 'tito', codigo: 'DOC-1', version: 2, habilitado: true } })).statusCode, 403);

  // qué se exige a quién: lo guarda solo quien cambia la configuración
  const cfg = { reglas: [{ id: 'r1', quien: { tipo: 'todos' }, codigos: ['DOC-1'], vigencia: 12, modo: 'lectura' }] };
  assert.equal((await llamar(A.db, { method: 'POST', cookie: cR, body: { path: 'config/competencias', op: 'set', data: cfg } })).statusCode, 403);
  assert.equal((await llamar(A.db, { method: 'POST', cookie: cJ, body: { path: 'config/competencias', op: 'set', data: cfg } })).statusCode, 200);
});

test('indicador de capacitación: con reglas, mide las exigencias al día', () => {
  const M = require('../public/medicion');
  const R = M.calcular({ docs: [], etapas: [], abiertos: [], cap: [], exig: { exigibles: 4, alDia: 3 } });
  assert.equal(R.capacitacion.valor, 0.75); assert.equal(R.capacitacion.n, 4);
  assert.match(R.capacitacion.def, /qué se exige a quién/);
  assert.equal(M.calcular({ docs: [], etapas: [], abiertos: [], cap: null, exig: { exigibles: 4, alDia: 3 } }).capacitacion.acceso, false, 'sin acceso sigue sin mostrarse');
});

test('mantención: próxima fecha desde la última ejecución, vencidas, no conformes y agenda', () => {
  const MT = require('../public/mantencion');
  assert.equal(MT.sumar('2026-01-31', 1, 'meses'), '2026-02-28');
  assert.equal(MT.sumar('2026-12-28', 1, 'semanas'), '2027-01-04');
  assert.equal(MT.sumar('2026-12-20', 10, 'dias'), '2026-12-30');
  const plan = { id: 'p1', tipo: 'calibracion', tarea: 'Calibrar termómetro', cada: 3, unidad: 'meses', desde: '2026-12-25' };
  const reg = (fecha, resultado = 'conforme') => ({ plan: 'p1', fecha, resultado, ts: fecha + 'T10:00:00Z' });
  const hoy = '2026-12-20';
  const e = (R, p = plan) => MT.estadoPlan(p, R, hoy);
  assert.equal(e([]).k, 'porVencer', 'sin ejecuciones: la primera vez es la fecha de inicio');
  assert.equal(e([]).proxima, '2026-12-25');
  assert.equal(e([], { ...plan, desde: '' }).k, 'sinFecha');
  assert.equal(e([reg('2026-08-01')]).k, 'vencida'); // 01-nov
  assert.equal(e([reg('2026-08-01')]).dias, -49);
  assert.equal(e([reg('2026-10-01')]).k, 'ok'); // 01-ene
  assert.equal(e([reg('2026-09-25')]).k, 'porVencer'); // 25-dic, en 5 días
  assert.equal(e([reg('2026-10-01'), reg('2026-12-01', 'no-conforme')]).k, 'noConforme', 'un no conforme queda a la vista');
  const tras = e([reg('2026-10-01'), reg('2026-12-01', 'no-conforme'), reg('2026-12-05', 'observaciones')]);
  assert.equal(tras.k, 'ok'); assert.equal(tras.proxima, '2027-03-05', 'cuenta desde la última ejecución que no fue no conforme');
  assert.equal(e([{ ...reg('2020-01-01'), plan: 'otro' }]).k, 'porVencer', 'los registros de otro plan no cuentan');
  const L = MT.agenda({
    _bandeja: { planes: [plan] },
    'MAQ-1': { nombre: 'Autoclave', planes: [plan], mant: [reg('2026-10-01')] },
    'MAQ-2': { nombre: 'Báscula', planes: [{ ...plan, id: 'b' }], mant: [] , estadoEquipo: 'fuera' }
  }, hoy);
  assert.deepEqual(L.map(x => [x.equipo, x.k]), [['MAQ-2', 'porVencer'], ['MAQ-1', 'ok']], 'lo urgente primero; lo interno (_) no cuenta');
  assert.equal(L[0].estadoEquipo, 'fuera');
  assert.equal(MT.limpiarPlan({ cada: 0, unidad: 'años', tipo: 'x' }, 2).cada, 1);
  assert.equal(MT.limpiarPlan({ unidad: 'años' }, 2).unidad, 'meses');
  assert.equal(MT.limpiarPlan({}, 2).id, 'p3');
  assert.equal(MT.cadaTxt({ cada: 1, unidad: 'meses' }), 'cada mes');
  assert.equal(MT.cadaTxt({ cada: 2, unidad: 'semanas' }), 'cada 2 semanas');
});

test('registros en terreno: lista desde los pasos, validación y resultado', () => {
  const R = require('../public/registros');
  const doc = { pasos: [{ accion: 'Medir pH', sim: '★', control: 'pH 6,5–6,7' }, { accion: 'Lavar manos', sim: '⚠', control: 'Químico' }, { accion: 'Anotar' }] };
  const it = R.items(doc);
  assert.deepEqual(it.map(x => [x.id, x.critico, x.crit, x.riesgo]), [['p1', true, 'pH 6,5–6,7', ''], ['p2', false, '', 'Químico'], ['p3', false, '', '']]);
  const x = { items: R.combinar(it, [{ id: 'p1', r: 'si', valor: '6,6', txt: 'otra cosa' }, { id: 'p2', r: 'no' }, { id: 'zz', r: 'si' }]) };
  assert.equal(x.items[0].txt, 'Medir pH', 'el texto lo pone la plantilla, no el navegador');
  assert.equal(x.items.length, 3);
  assert.equal(R.resultado(x), 'incompleto');
  assert.match(R.validar(x).errores.join(' '), /punto 3/);
  x.items[2].r = 'na';
  assert.match(R.validar(x).errores[0], /punto 2/, 'un No cumple pide observación');
  x.items[1].obs = 'Faltaba jabón; se repuso';
  assert.equal(R.validar(x).ok, true);
  assert.equal(R.resultado(x), 'observaciones', 'no cumple un punto no crítico');
  x.items[0].r = 'no'; x.items[0].obs = 'pH 7,1';
  assert.equal(R.resultado(x), 'no-conforme', 'no cumple un punto ★');
  const L = R.limpiar({ plantilla: 'doc-1', version: '2', items: x.items, geo: { lat: 200, lng: 1 }, firma: { usr: 'falsa' } });
  assert.equal(L.plantilla, 'DOC-1'); assert.equal(L.version, 2); assert.equal(L.geo, null); assert.equal(L.firma, undefined);
  const s = R.resumen([{ plantilla: 'A', resultado: 'no-conforme', firma: { ts: '2026-12-20T10:00:00Z' } }, { plantilla: 'A', resultado: 'conforme', firma: { ts: '2026-12-19T10:00:00Z' } }], '2026-12-20');
  assert.deepEqual([s.total, s.hoy, s.noConformes, s.por.A.n, s.por.A.ultimo.resultado], [2, 1, 1, 2, 'no-conforme']);
});

test('registros en terreno en la API: un lector registra, el servidor firma y nadie modifica', async t => {
  const { db, sql } = await montar();
  t.after(() => db.close());
  const A = cargarApi();
  await A.L.ensure();
  const CL = 'Clave-de-prueba-77';
  await sql`insert into empresas(id,nombre,max_usuarios) values('er','Organización ficticia',10)`;
  for (const [name, role] of [['jefa', 'admin'], ['tito', 'lector']])
    await sql`insert into users(emp,name,pw,role) values('er',${name},${A.L.hashPw(CL)},${role})`;
  const pasos = [{ accion: 'Medir pH', sim: '★', control: 'pH 6,5–6,7' }, { accion: 'Anotar' }];
  await sql`insert into docs(emp,col,id,data) values
    ('er','poev','CHK-1',${JSON.stringify({ titulo: 'Control', estado: 'Aprobado', version: 2, pasos })}::jsonb),
    ('er','poev','CHK-2',${JSON.stringify({ titulo: 'Borrador encima', estado: 'Borrador', version: 3, vigente: { v: 2 }, pasos: [{ accion: 'Nuevo' }] })}::jsonb),
    ('er','poev/CHK-2/versiones','v2',${JSON.stringify({ titulo: 'Archivada', estado: 'Aprobado', version: 2, pasos })}::jsonb)`;
  let ip = 0;
  const entra = async name => cookieDe(await llamar(A.auth, { method: 'POST', headers: { 'x-forwarded-for': '10.5.0.' + (++ip) }, body: { action: 'login', name, password: CL } }));
  const cT = await entra('tito'), cJ = await entra('jefa');
  const reg = (c, id, data, op = 'set') => llamar(A.db, { method: 'POST', cookie: c, body: { op, path: 'registros/' + id, data, base: 0 } });
  const items = [{ id: 'p1', r: 'no', obs: 'pH 7,2' }, { id: 'p2', r: 'si' }];

  const ok = await reg(cT, 'R1', { plantilla: 'CHK-1', version: 2, items, por: 'otra persona', firma: { usr: 'falsa' }, resultado: 'conforme' });
  assert.equal(ok.statusCode, 200, JSON.stringify(ok.body));
  const [r1] = await sql`select data from docs where emp = 'er' and col = 'registros' and id = 'R1'`;
  assert.equal(r1.data.por, 'tito'); assert.equal(r1.data.firma.usr, 'tito'); assert.equal(r1.data.resultado, 'no-conforme', 'el resultado lo calcula el servidor');
  assert.equal(r1.data.items[0].txt, 'Medir pH');

  assert.equal((await reg(cT, 'R1', { plantilla: 'CHK-1', version: 2, items })).statusCode, 409, 'un registro firmado no se reescribe');
  assert.equal((await reg(cJ, 'R1', { plantilla: 'CHK-1', version: 2, items })).statusCode, 409, 'ni siquiera la administración');
  assert.equal((await reg(cJ, 'R1', null, 'delete')).statusCode, 409);
  assert.equal((await reg(cT, 'R2', { plantilla: 'CHK-1', version: 1, items })).statusCode, 409, 'solo contra la versión vigente');
  assert.equal((await reg(cT, 'R3', { plantilla: 'CHK-1', version: 2, items: [{ id: 'p1', r: 'no' }, { id: 'p2', r: 'si' }] })).statusCode, 400, 'No cumple sin observación');
  assert.equal((await reg(cT, 'R4', { plantilla: 'NO-HAY', version: 1, items })).statusCode, 400);
  const v2 = await reg(cT, 'R5', { plantilla: 'CHK-2', version: 2, items: [{ id: 'p1', r: 'si' }, { id: 'p2', r: 'na' }] });
  assert.equal(v2.statusCode, 200, 'con un borrador encima, rige la archivada');
  const [r5] = await sql`select data from docs where emp = 'er' and col = 'registros' and id = 'R5'`;
  assert.equal(r5.data.titulo, 'Archivada'); assert.equal(r5.data.items.length, 2); assert.equal(r5.data.resultado, 'conforme');

  assert.equal((await llamar(A.db, { method: 'POST', cookie: cT, body: { op: 'set', path: 'poev/CHK-9', data: { titulo: 'x' } } })).statusCode, 403, 'el lector sigue sin poder escribir documentos');
  const g = await llamar(A.db, { cookie: cT, query: { cols: 'registros' } });
  assert.deepEqual(Object.keys(g.body.d.registros).sort(), ['R1', 'R5']);
});

test('riesgos: nivel, clase, residual, matriz, vencidos y sugerencias desde pasos ⚠', () => {
  const R = require('../public/riesgos');
  assert.deepEqual([4, 5, 9, 10, 16, 20, 25].map(n => R.clase(n).k), ['bajo', 'medio', 'medio', 'alto', 'alto', 'critico', 'critico']);
  assert.equal(R.nivel(6, 2), 0, 'fuera de 1–5 no se evalúa');
  const L = [
    R.limpiarRiesgo({ titulo: 'Quemadura', prob: 4, imp: 5, resProb: 2, resImp: 3, revisar: '2026-01-01' }),
    R.limpiarRiesgo({ titulo: 'Corte', prob: 3, imp: 3 }),
    R.limpiarRiesgo({ titulo: 'Sin evaluar' }),
    R.limpiarRiesgo({ titulo: 'Cerrado', prob: 5, imp: 5, estado: 'cerrado', revisar: '2026-01-01' })
  ];
  const e = R.evaluar(L[0], '2026-12-20');
  assert.deepEqual([e.nivel, e.residual, e.actual, e.claseActual.k, e.vencido], [20, 6, 6, 'medio', true]);
  assert.equal(R.evaluar(L[3], '2026-12-20').vencido, false, 'un cerrado no vence');
  const M = R.matriz(L);
  assert.equal(M[2][3], 1, 'la matriz usa el residual'); assert.equal(M[3][3], 1); assert.equal(M[5][5], 0, 'los cerrados no cuentan');
  assert.deepEqual(R.resumen(L, '2026-12-20'), { total: 4, abiertos: 3, bajo: 0, medio: 2, alto: 0, critico: 0, sinEvaluar: 1, vencidos: 1 });
  const docs = [{ codigo: 'D-1', etapa: 'REC', pasos: [{ accion: 'Abrir', sim: '⚠', control: 'Vapor a presión' }, { accion: 'Medir', sim: '★', control: 'pH' }, { accion: 'Cortar', sim: '★⚠', control: 'pH', riesgo: 'Filo' }] }];
  const s = R.sugerencias(docs, []);
  assert.deepEqual(s.map(x => [x.origen, x.titulo]), [['D-1 · paso 1', 'Vapor a presión'], ['D-1 · paso 3', 'Filo']]);
  assert.equal(R.sugerencias(docs, [{ origen: 'D-1 · paso 1' }]).length, 1, 'lo ya registrado no se vuelve a sugerir');
});

test('KPI: periodos, semáforo con tolerancia, tendencia y fuentes automáticas', () => {
  const R = require('../public/riesgos');
  assert.equal(R.periodo('2026-12-20', 'mensual'), '2026-12');
  assert.equal(R.periodo('2026-12-20', 'trimestral'), '2026-T4');
  assert.equal(R.periodo('2026-01-01', 'semanal'), '2026-S01');
  assert.equal(R.periodo('2024-12-30', 'semanal'), '2025-S01', 'semana ISO');
  const k = R.limpiarKpi({ nombre: 'Conformes', meta: '95', sentido: 'mayor' });
  assert.equal(k.tolerancia, 10);
  assert.deepEqual([96, 90, 80, null].map(v => R.semaforo(k, v).k), ['ok', 'warn', 'bad', 'sin']);
  const m = R.limpiarKpi({ meta: 5, sentido: 'menor', tolerancia: 20 });
  assert.deepEqual([4, 6, 7].map(v => R.semaforo(m, v).k), ['ok', 'warn', 'bad']);
  assert.equal(R.tendencia([{ periodo: '2026-11', valor: 7 }, { periodo: '2026-12', valor: 4 }], 'menor').k, 'mejora');
  assert.equal(R.limpiarKpi({ mediciones: [{ periodo: '2026-12', valor: '3,5' }, { periodo: '', valor: 1 }] }).mediciones[0].valor, 3.5);
  const hoy = '2026-12-20';
  assert.deepEqual(R.automatico('registros', { hoy, registros: [{ resultado: 'conforme', firma: { ts: '2026-12-19T10:00:00Z' } }, { resultado: 'no-conforme', firma: { ts: '2026-12-01T10:00:00Z' } }, { resultado: 'conforme', firma: { ts: '2026-10-01T10:00:00Z' } }] }), { valor: 50, n: 2 });
  assert.deepEqual(R.automatico('mantencion', { planes: [{ k: 'ok' }, { k: 'vencida' }, { k: 'porVencer' }, { k: 'sinFecha' }] }), { valor: 66.7, n: 3 });
  assert.deepEqual(R.automatico('vigentes', { docs: [{ estado: 'Aprobado' }, { estado: 'Borrador', vigente: { v: 1 } }, { estado: 'Borrador' }, { estado: 'Obsoleto' }] }), { valor: 66.7, n: 3 });
  assert.equal(R.automatico('riesgosAltos', { hoy, riesgos: [{ prob: 4, imp: 4 }, { prob: 5, imp: 5, estado: 'cerrado' }, { prob: 1, imp: 1 }] }).valor, 1);
});

test('mapa de procesos: jerarquía sin ciclos ni más de tres niveles, macroproceso heredado y bandas', () => {
  const M = require('../public/mapa');
  const et = { A: { nombre: 'Recepción', orden: 1, macro: 'prod' }, B: { padre: 'A', orden: 2 }, C: { padre: 'B' }, D: { orden: 3, tipo: 'apoyo' }, X: { padre: 'Y' }, Y: { padre: 'X' } };
  assert.equal(M.puedePadre(et, 'A', 'C').ok, false, 'sin ciclos');
  assert.match(M.puedePadre(et, 'D', 'C').motivo, /3 niveles/);
  assert.equal(M.puedePadre(et, 'D', 'B').ok, true);
  assert.equal(M.puedePadre(et, 'D', 'D').ok, false);
  assert.equal(M.macroDe(et, 'C'), 'prod', 'el subproceso hereda el macroproceso');
  assert.equal(M.enCiclo(et, 'X'), true);
  const T = M.arbol({ macros: { prod: { nombre: 'Producción', categoria: 'operativo' }, dir: { nombre: 'Dirección', categoria: 'estrategico' } }, etapas: et,
    docs: [{ etapa: 'C', estado: 'Aprobado' }, { etapa: 'A', estado: 'Borrador' }, { etapa: 'A', estado: 'Obsoleto' }], esApoyo: e => e.tipo === 'apoyo' });
  const prod = T.operativo.macros[0];
  assert.deepEqual([prod.nombre, prod.procesos[0].id, prod.procesos[0].hijos[0].hijos[0].id], ['Producción', 'A', 'C']);
  assert.deepEqual(prod.procesos[0].docsTotal, { total: 2, vigentes: 1 }, 'suma lo de los subprocesos; los obsoletos no cuentan');
  assert.deepEqual(T.apoyo.sueltos.map(n => n.id), ['D']);
  assert.deepEqual(T.operativo.sueltos.map(n => n.id).sort(), ['X', 'Y'], 'un ciclo no hace desaparecer etapas');
  assert.equal(T.estrategico.macros[0].procesos.length, 0);
  assert.deepEqual(M.ruta({ prod: { nombre: 'Producción' } }, et, 'C').map(x => x.nombre), ['Producción', 'Recepción', 'B', 'C']);
});

test('aprobación por niveles: quórum, una firma por persona, delegación y ronda nueva al devolver', () => {
  const AP = require('../public/aprobaciones');
  const cfg = { flujos: [{ id: 'f', nombre: 'Dos niveles', tipos: ['POEV'], niveles: [{ nombre: 'Calidad', roles: ['validador'], quorum: 2 }, { nombre: 'Gerencia', personas: ['gina'] }] }],
    delegaciones: [{ de: 'gina', a: 'pablo', desde: '2026-12-01', hasta: '2026-12-31', motivo: 'Vacaciones' }] };
  const P = { vale: { n: 'vale', r: 'validador' }, vico: { n: 'vico', r: 'validador' }, gina: { n: 'gina', r: 'aprobador' }, pablo: { n: 'pablo', r: 'aprobador' }, edu: { n: 'edu', r: 'editor' } };
  let doc = { tipo: 'POEV', estado: 'En revisión', version: 1, envioRevision: { usr: 'edu', ts: 't1' }, asignado: 'edu' };
  assert.equal(AP.flujoDe(cfg, { tipo: 'PLAN' }), null);
  assert.equal(AP.listoParaAprobar(cfg, doc).ok, false);
  const go = (n, hoy = '2026-12-20', extra = {}) => AP.firmar({ cfg, doc, persona: P[n], personas: P, hoy, separar: true, ts: 'x', ...extra });
  assert.match(go('gina').error, /Calidad/, 'primero el nivel en curso');
  let r = go('vale'); assert.equal(r.completo, false); doc = { ...doc, aprobaciones: r.aprobaciones };
  assert.match(go('vale').error, /Ya diste/);
  r = go('vico'); doc = { ...doc, aprobaciones: r.aprobaciones };
  assert.equal(AP.estado(AP.flujoDe(cfg, doc), AP.ronda(doc)).actual, 1, 'quórum 2 cumplido: pasa a Gerencia');
  assert.match(go('pablo', '2027-01-05').error, /Gerencia/, 'delegación vencida');
  r = go('pablo'); assert.equal(r.completo, true); assert.equal(r.aprobaciones.firmas[2].por, 'gina', 'firma en nombre de quien delegó');
  doc = { ...doc, aprobaciones: r.aprobaciones };
  assert.equal(AP.listoParaAprobar(cfg, doc).ok, true);
  assert.equal(go('gina').completo, true, 'nada más que firmar');
  assert.equal(AP.listoParaAprobar(cfg, { ...doc, envioRevision: { ts: 't2' } }).ok, false, 'un envío nuevo empieza de cero');
  assert.equal(AP.listoParaAprobar(cfg, { ...doc, version: 2 }).ok, false);
  const sep = AP.firmar({ cfg: { flujos: [{ niveles: [{ roles: ['editor'] }] }] }, doc: { ...doc, aprobaciones: null }, persona: P.edu, personas: P, hoy: '2026-12-20', separar: true, ts: 'x' });
  assert.match(sep.error, /funciones separadas/);
});

test('aprobación por niveles en la API: vistos buenos y aprobar solo con todo completo', async t => {
  const { db, sql } = await montar();
  t.after(() => db.close());
  const A = cargarApi();
  await A.L.ensure();
  const CL = 'Clave-de-prueba-77';
  await sql`insert into empresas(id,nombre,max_usuarios) values('ea','Organización ficticia',10)`;
  for (const [name, role] of [['jefa', 'admin'], ['vale', 'validador'], ['gina', 'aprobador'], ['edu', 'editor']])
    await sql`insert into users(emp,name,pw,role) values('ea',${name},${A.L.hashPw(CL)},${role})`;
  let ip = 0;
  const entra = async name => cookieDe(await llamar(A.auth, { method: 'POST', headers: { 'x-forwarded-for': '10.6.0.' + (++ip) }, body: { action: 'login', name, password: CL } }));
  const cJ = await entra('jefa'), cV = await entra('vale'), cG = await entra('gina'), cE = await entra('edu');
  const w = (c, body) => llamar(A.db, { method: 'POST', cookie: c, body });
  const flujo = { flujos: [{ id: 'f', nombre: 'Dos niveles', niveles: [{ nombre: 'Calidad', roles: ['validador'] }, { nombre: 'Gerencia', personas: ['gina'] }] }] };
  assert.equal((await w(cG, { path: 'config/aprobacion', op: 'set', data: flujo })).statusCode, 403, 'solo quien cambia la configuración');
  assert.equal((await w(cJ, { path: 'config/aprobacion', op: 'set', data: flujo })).statusCode, 200);
  const doc = estado => ({ titulo: 'Niveles', tipo: 'POEV', estado, pasos: [] });
  const b = await w(cE, { path: 'poev/DOC-N', op: 'set', data: doc('Borrador') });
  const env = await w(cE, { path: 'poev/DOC-N', op: 'set', data: doc('En revisión'), base: b.body.v });
  assert.equal(env.statusCode, 200, JSON.stringify(env.body));
  const visto = c => llamar(A.revision, { method: 'POST', cookie: c, body: { action: 'visto', codigo: 'DOC-N' } });
  const ap0 = await w(cG, { path: 'poev/DOC-N', op: 'update', data: { estado: 'Aprobado' } });
  assert.equal(ap0.statusCode, 403); assert.equal(ap0.body.niveles, true); assert.match(ap0.body.error, /Calidad/);
  assert.equal((await visto(cE)).statusCode, 403, 'un editor no da vistos buenos');
  assert.equal((await visto(cG)).statusCode, 403, 'Gerencia espera a Calidad');
  assert.equal((await visto(cV)).statusCode, 200);
  // el navegador no puede escribir las firmas
  await w(cE, { path: 'poev/DOC-N', op: 'update', data: { aprobaciones: { flujo: 'f', v: 0, envio: 'x', firmas: [] } } });
  const [d1] = await sql`select data from docs where emp = 'ea' and col = 'poev' and id = 'DOC-N'`;
  assert.equal(d1.data.aprobaciones.firmas.length, 1);
  assert.equal(d1.data.aprobaciones.firmas[0].usr, 'vale');
  const g = await visto(cG); assert.equal(g.statusCode, 200); assert.equal(g.body.completo, true);
  const ap1 = await w(cG, { path: 'poev/DOC-N', op: 'update', data: { estado: 'Aprobado' } });
  assert.notEqual(ap1.body.niveles, true, 'los niveles ya no frenan'); assert.match(ap1.body.error || '', /pendientes? impide/, 'solo quedan las revisiones de contenido de siempre');
  const [au] = await sql`select count(*)::int n from audit where emp = 'ea' and op = 'visto_bueno'`;
  assert.equal(au.n, 2);
});

test('API pública: claves por organización, solo lectura, solo lo vigente y revocación', async t => {
  const { db, sql } = await montar();
  t.after(() => db.close());
  const A = cargarApi();
  await A.L.ensure();
  const CL = 'Clave-de-prueba-77';
  for (const e of ['ek', 'ex']) await sql`insert into empresas(id,nombre,max_usuarios) values(${e},'Organización ficticia',10)`;
  for (const [emp, name, role] of [['ek', 'jefa', 'admin'], ['ek', 'rosa', 'editor'], ['ex', 'otra', 'admin']])
    await sql`insert into users(emp,name,pw,role) values(${emp},${name},${A.L.hashPw(CL)},${role})`;
  await sql`insert into docs(emp,col,id,data) values
    ('ek','poev','DOC-A',${JSON.stringify({ titulo: 'Aprobado', estado: 'Aprobado', version: 2, pasos: [{ accion: 'Uno' }], revisiones: [{ x: 1 }] })}::jsonb),
    ('ek','poev','DOC-B',${JSON.stringify({ titulo: 'Borrador nuevo', estado: 'Borrador', version: 3, vigente: { v: 2 }, pasos: [{ accion: 'Cambio sin aprobar' }] })}::jsonb),
    ('ek','poev/DOC-B/versiones','v2',${JSON.stringify({ titulo: 'Vigente archivada', estado: 'Aprobado', version: 2, pasos: [{ accion: 'Lo que rige' }] })}::jsonb),
    ('ek','poev','DOC-C',${JSON.stringify({ titulo: 'Sin aprobar', estado: 'Borrador', version: 0 })}::jsonb),
    ('ex','poev','DOC-X',${JSON.stringify({ titulo: 'De otra empresa', estado: 'Aprobado', version: 1 })}::jsonb)`;
  let ip = 0;
  const entra = async name => cookieDe(await llamar(A.auth, { method: 'POST', headers: { 'x-forwarded-for': '10.7.0.' + (++ip) }, body: { action: 'login', name, password: CL } }));
  const cJ = await entra('jefa'), cR = await entra('rosa');
  assert.equal((await llamar(A.v1, { method: 'POST', cookie: cR, body: { action: 'crear', nombre: 'ERP' } })).statusCode, 403);
  const c = await llamar(A.v1, { method: 'POST', cookie: cJ, body: { action: 'crear', nombre: 'ERP' } });
  assert.equal(c.statusCode, 200); assert.match(c.body.token, /^kai_/);
  const [fila] = await sql`select hash from api_claves where id = ${c.body.id}`;
  assert.notEqual(fila.hash, c.body.token, 'solo se guarda la huella');
  const lista = await llamar(A.v1, { cookie: cJ, query: { claves: '1' } });
  assert.equal(lista.body.claves.length, 1); assert.equal(lista.body.claves[0].token, undefined);
  const api = (query, extra = {}) => llamar(A.v1, { query, headers: { authorization: 'Bearer ' + c.body.token }, ...extra });
  const d = await api({ r: 'documentos' });
  assert.equal(d.statusCode, 200);
  assert.deepEqual(d.body.documentos.map(x => [x.codigo, x.vigente]), [['DOC-A', 2], ['DOC-B', 2], ['DOC-C', null]], 'solo su organización');
  const b = await api({ r: 'documento', codigo: 'DOC-B' });
  assert.equal(b.body.documento.titulo, 'Vigente archivada', 'nunca el borrador');
  assert.equal((await api({ r: 'documento', codigo: 'DOC-A' })).body.documento.revisiones, undefined, 'lo interno de la revisión no sale');
  assert.equal((await api({ r: 'documento', codigo: 'DOC-C' })).statusCode, 404);
  assert.equal((await api({ r: 'documento', codigo: 'DOC-X' })).statusCode, 404);
  assert.equal((await api({ r: 'registros' })).body.registros.length, 0);
  assert.equal((await api({ r: 'documentos' }, { method: 'POST' })).statusCode, 405, 'solo lectura');
  assert.equal((await llamar(A.v1, { query: { r: 'documentos' }, headers: { authorization: 'Bearer kai_' + 'x'.repeat(30) } })).statusCode, 401);
  assert.equal((await llamar(A.v1, { method: 'POST', cookie: cJ, body: { action: 'revocar', id: c.body.id } })).statusCode, 200);
  assert.equal((await api({ r: 'documentos' })).statusCode, 401, 'revocada deja de servir');
});

test('avisos: juntan lo que toca a la persona y distinguen los nuevos', () => {
  const AV = require('../public/avisos');
  const L = AV.calcular({ yo: 'rosa', hoy: '2026-12-20', puedeAprobar: true, puedeEditar: true,
    exigencias: [{ codigo: 'D-1', k: 'vencida', modo: 'capacitacion' }, { codigo: 'D-2', k: 'falta', modo: 'lectura', version: 2 }, { codigo: 'D-3', k: 'ok' }],
    revision: [{ codigo: 'D-4', visto: true, ronda: 't1' }, { codigo: 'D-5', aprobar: true }],
    mantencion: [{ equipo: 'M1', nombre: 'Autoclave', k: 'vencida', plan: { id: 'p1', tarea: 'Calibrar' } }, { equipo: 'M2', k: 'ok' }],
    riesgos: [{ id: 'r1', titulo: 'Vapor', responsable: 'rosa', vencido: true, clase: 'alto' }, { id: 'r2', titulo: 'Ajeno', responsable: 'otro', vencido: true }],
    kpis: [{ id: 'k1', nombre: 'Reclamos', responsable: 'Rosa', semaforo: 'bad' }, { id: 'k2', nombre: 'Otro', responsable: 'rosa', semaforo: 'ok' }],
    registros: [{ id: 'g1', plantilla: 'D-1', resultado: 'no-conforme', ts: '2026-12-19T10:00:00Z' }, { id: 'g2', plantilla: 'D-1', resultado: 'no-conforme', ts: '2026-11-01T10:00:00Z' }] });
  assert.deepEqual(L.map(a => a.id).sort(), ['ap:D-4:t1', 'apr:D-5:', 'cap:D-1:v', 'cap:D-2:l:2', 'kp:k1:', 'mt:M1:p1:vencida:', 'rg:g1', 'rk:r1:'].sort());
  assert.equal(L[0].k, 'bad', 'lo grave primero');
  assert.deepEqual(AV.nuevos(L, ['rg:g1', 'cap:D-1:v']).length, L.length - 2);
  assert.equal(AV.calcular({ yo: 'x', mantencion: [{ equipo: 'M1', k: 'vencida' }] }).length, 0, 'mantención solo a quien edita');
});

test('idioma: traduce las frases del menú y deja en español lo que no conoce', () => {
  const I = require('../public/idioma');
  assert.equal(I.t('Mantención', 'en'), 'Maintenance');
  assert.equal(I.t('Avisos', 'pt'), 'Avisos');
  assert.equal(I.t('Matriz de riesgos', 'pt'), 'Matriz de riscos');
  assert.equal(I.t('Algo sin traducir', 'en'), 'Algo sin traducir');
  assert.equal(I.t('Inicio', 'es'), 'Inicio');
  for (const l of ['en', 'pt']) assert.deepEqual(Object.keys(I.D[l]).sort(), Object.keys(I.D.en).sort(), 'mismas frases en ' + l);
});
