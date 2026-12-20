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
