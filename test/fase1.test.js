/* Fase 1 (hoja de ruta de docs/ANALISIS_MULTIRUBRO.md): Kairoth deja de suponer lácteos y Chile.
   Región por organización, claves internas, vocabulario y políticas por rubro, y paquetes como fuente de lo propio de cada rubro.
   Datos ficticios (semilla de demostración). */
const test = require('node:test');
const assert = require('node:assert/strict');
const { montar, cargarApi, llamar, cookieDe } = require('./_db');
const { sembrar, CLAVE } = require('../scripts/semilla');
const Region = require('../public/region');

let A, sql, db, C = {};
const entrar = name => llamar(A.auth, { method: 'POST', body: { action: 'login', name, password: CLAVE } });
const escribir = (quien, body) => llamar(A.db, { method: 'POST', cookie: C[quien], body });

test('preparar: datos ficticios', async () => {
  ({ sql, db } = await montar());
  A = cargarApi();
  await sembrar(A, llamar, cookieDe);
  for (const n of ['demo.admin', 'demo.editor', 'demo.lector']) C[n] = cookieDe(await entrar(n));
  assert.ok(C['demo.admin']);
});

test('región: sin datos es Chile; con país completa zona, idioma e identificador fiscal; lo inválido no rompe', () => {
  assert.deepEqual(Region.region({}), { pais: 'CL', zona: 'America/Santiago', idioma: 'es-CL', idFiscal: 'RUT' });
  assert.deepEqual(Region.region({ pais: 'pe' }), { pais: 'PE', zona: 'America/Lima', idioma: 'es-PE', idFiscal: 'RUC' });
  const r = Region.region({ pais: 'MX', zona: 'Zona/Inventada', idioma: 'no es un idioma', idFiscal: ' RFC ' });
  assert.equal(r.zona, 'America/Mexico_City');
  assert.equal(r.idioma, 'es-MX');
  assert.equal(r.idFiscal, 'RFC');
  assert.equal(Region.region({ pais: 'ES', zona: 'Atlantic/Canary' }).zona, 'Atlantic/Canary');
  // 02:00 UTC del 1 de enero: en Santiago (UTC-3 en verano) todavía es 31 de diciembre; en Kiritimati (UTC+14) ya es 1 de enero
  const d = new Date('2026-01-01T02:00:00Z');
  assert.equal(Region.hoy('America/Santiago', d), '2025-12-31');
  assert.equal(Region.hoy('Pacific/Kiritimati', d), '2026-01-01');
  assert.equal(Region.fecha('2026-03-05', null, Region.region({ pais: 'US' })), '03/05/2026', 'una fecha sin hora no se corre de día');
});

test('región: el servidor usa la zona de la organización para «hoy»', async () => {
  const lejos = 'Pacific/Kiritimati';
  const r = await escribir('demo.admin', { path: 'config/empresa', op: 'update', data: { zona: lejos } });
  assert.equal(r.statusCode, 200, JSON.stringify(r.body));
  const eq = await llamar(A.equipo, { cookie: C['demo.admin'] });
  assert.equal(eq.statusCode, 200, JSON.stringify(eq.body));
  assert.equal(eq.body.hoy, Region.hoy(lejos));
  const f = A.db.firma({ n: 'demo.admin', r: 'admin' }, { estado: 'En revisión' }, { estado: 'Aprobado' }, 'En revisión', 'Aprobado', Region.hoy(lejos));
  assert.equal(f.fix.fechaAprob, Region.hoy(lejos));
  await escribir('demo.admin', { path: 'config/empresa', op: 'update', data: { zona: '' } });
  assert.equal((await llamar(A.equipo, { cookie: C['demo.admin'] })).body.hoy, Region.hoy('America/Santiago'), 'vacío vuelve a la del país');
});

test('vocabulario: base < paquete < propio; solo claves conocidas; los valores antiguos de origen se leen como clave', () => {
  const V = require('../public/vocab');
  const d = V.dicDe({ vocabulario: { lugar: 'bodega', Equipos: 'Equipos de bodega', inventada: 'x' }, propio: { Equipos: '  Grúas  ', operador: 'y'.repeat(200) } });
  assert.equal(d.lugar, 'bodega');
  assert.equal(d.Equipos, 'Grúas', 'lo propio de la organización gana y se recorta');
  assert.equal(d.operador.length, 80);
  assert.equal(d.inventada, undefined, 'una clave que no existe en la base no entra');
  assert.equal(d.equipo, V.BASE.equipo);
  for (const [v, k] of [['Autorizado', 'autorizado'], ['Autorizado (manual oficial)', 'autorizado'], ['autorizado', 'autorizado'], ['Observado en planta', 'observado'], ['Hecho en planta, por validar', 'observado'], ['observado', 'observado'], ['', '']])
    assert.equal(V.Origen.clave(v), k, v);
  V.fijar({ vocabulario: { 'origen.observado': 'Visto en bodega' } });
  assert.equal(V.Origen.etiqueta('Observado en planta'), 'Visto en bodega', 'la etiqueta sale del vocabulario del rubro, no del valor guardado');
  assert.equal(V.T('lugar'), V.BASE.lugar);
  V.fijar(null);
});

test('paquetes: cada rubro trae vocabulario, política y menú válidos; al activarlo se guarda config/rubro sin pisar el elegido', async () => {
  const P = require('../lib/multirubro/paquetes');
  const V = require('../public/vocab');
  for (const p of P.publicos()) {
    for (const k of Object.keys(p.vocabulario)) assert.ok(V.CLAVES.includes(k), `${p.id}: «${k}» no es una palabra del vocabulario`);
    assert.deepEqual(Object.keys(p.politica).sort(), ['epp', 'pcc', 'segbad'], p.id);
    for (const k of p.menu.ocultar) assert.ok(P.MENU_OCULTABLE.includes(k), p.id + ': ' + k);
  }
  assert.equal(P.paquete('alimentos').politica.pcc, true, 'alimentos exige puntos críticos');
  assert.equal(P.paquete('municipal').politica.pcc, false, 'un municipio no');
  const fs = require('fs'), path = require('path'), dir = path.join(__dirname, '..', 'migrations');
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.up.sql')).sort()) for (const q of fs.readFileSync(path.join(dir, f), 'utf8').split('-- siguiente sentencia')) if (q.trim()) await db.exec(q);
  const [{ emp }] = await sql`select emp from docs where col='poev' limit 1`;
  await sql`delete from docs where emp=${emp} and col='config' and id='rubro'`;
  await sql.transaction(P.consultasSemilla(sql, emp, P.paquete('servicios')));
  await sql.transaction(P.consultasSemilla(sql, emp, P.paquete('alimentos')));
  const [{ data }] = await sql`select data from docs where emp=${emp} and col='config' and id='rubro'`;
  assert.equal(data.rubro, 'servicios', 'el primer rubro queda como principal; activar otro no lo cambia');
  assert.deepEqual(data.menuOcultar, ['maquinas']);
  assert.equal(data.politica.pcc, false);
  const lee = await llamar(A.db, { cookie: C['demo.lector'], query: { cols: 'config' } });
  assert.equal(lee.statusCode, 200, JSON.stringify(lee.body));
  assert.equal(lee.body.d.config.rubro.rubro, 'servicios', 'todos leen el rubro para ver sus palabras');
  const ed = await escribir('demo.editor', { path: 'config/rubro', op: 'update', data: { politica: { pcc: true, epp: true, segbad: true } } });
  assert.equal(ed.statusCode, 403, 'solo la administración cambia el rubro y sus requisitos');
});

test('política: sin rubro se exige todo; con PCC no exigido, un ★ sin criterio orienta pero no impide aprobar (app y servidor)', async () => {
  const EV = require('../public/evaluacion');
  const p = { titulo: 'Recepción', etapa: 'Recepción', pasos: [{ accion: 'Revisar carga', sim: '★', origen: 'autorizado', foto: 'x' }] };
  const sc = [{ id: 'epp', t: 'EPP', tabla: 'epp' }];
  const todo = EV.evaluar(p, { secciones: sc });
  assert.ok(todo.aprobar.some(o => o.regla === 'pcc_sin_criterio'));
  assert.ok(todo.aprobar.some(o => o.regla === 'seccion_vacia'), 'la sección de EPP vacía impide aprobar');
  const libre = EV.evaluar(p, { secciones: sc, politica: { pcc: false, epp: false, segbad: true } });
  assert.ok(!libre.aprobar.some(o => /^pcc_/.test(o.regla)), JSON.stringify(libre.aprobar));
  assert.ok(libre.sugerencias.some(o => o.regla === 'pcc_sin_criterio'), 'sigue apareciendo como sugerencia');
  assert.ok(!libre.aprobar.some(o => o.regla === 'seccion_vacia'));
  assert.equal(libre.metricas.secciones.total, 0, 'la sección de EPP no cuenta como obligatoria');
  const seg = { ...p, pasos: [{ ...p.pasos[0], accion: 'Puentear el sensor de seguridad' }] };
  assert.equal(EV.evaluar(seg, {}).revisar.length, 1);
  assert.equal(EV.evaluar(seg, { politica: { segbad: false } }).revisar.length, 0);
  assert.equal(EV.evaluar(seg, { politica: { segbad: 'no' } }).revisar.length, 1, 'un valor que no es sí/no no apaga nada');

  // servidor: la misma política decide qué rechaza al aprobar
  const reglas = async () => {
    const c = await escribir('demo.admin', { path: 'poev/POEV-POL-001', op: 'set', data: { ...p, tipo: 'POEV', estado: 'Borrador' } });
    const v = c.body.v;
    const r = await escribir('demo.admin', { path: 'poev/POEV-POL-001', op: 'set', data: { ...p, tipo: 'POEV', estado: 'Aprobado' }, base: v });
    await sql`delete from docs where col='poev' and id='POEV-POL-001'`;
    return r.statusCode === 200 ? [] : (r.body.bloqueos || []).map(b => b.regla);
  };
  await escribir('demo.admin', { path: 'config/rubro', op: 'update', data: { politica: { pcc: true, epp: true, segbad: true } } });
  assert.ok((await reglas()).includes('pcc_sin_criterio'));
  await escribir('demo.admin', { path: 'config/rubro', op: 'update', data: { politica: { pcc: false, epp: false, segbad: true } } });
  assert.ok(!(await reglas()).includes('pcc_sin_criterio'));
});

test('paquetes: CPAT/OAE y etiquetas de exportación salen del paquete municipal, no del código', async () => {
  const { interpretar } = require('../lib/multirubro/lectura');
  const { candidatos } = require('../lib/multirubro/interpretar');
  const { dto } = require('../lib/multirubro/exportar');
  const P = require('../lib/multirubro/paquetes');
  const txt = 'Compra Ágil municipal\nCodigo CPAT: 12.3\nId OAE: 55\nLímite crítico: 72 °C\n1. Registrar la solicitud.\nResponsable: Adquisiciones';
  const [c] = candidatos(await interpretar('Compra Ágil.txt', Buffer.from(txt)));
  assert.equal(c.rubro, 'municipal');
  assert.equal(c.modelo.proceso.metadatos_rubro.cpat, '12.3', '«Codigo» sin tilde también vale');
  assert.equal(c.modelo.proceso.metadatos_rubro.id_oae, '55');
  assert.equal(c.modelo.proceso.metadatos_rubro.limite_critico, undefined, 'con rubro detectado no se toman metadatos de otro rubro');
  const fila = { tipo: 'FP', estado: 'Borrador', version: 0, codigo: 'ADQ-FP-009', modelo: c.modelo };
  const d = dto(fila, 'Organización de prueba', null, { secciones: ['cpat', 'id_oae'] }, null, P.paquete('municipal').metadatos);
  assert.deepEqual(d.secciones, [['Código CPAT', '12.3'], ['Id OAE', '55']]);
  const crudo = dto(fila, 'Organización de prueba', null, { secciones: ['cpat'] });
  assert.equal(crudo.secciones[0][0], 'cpat', 'sin paquete, la clave tal cual (nada inventado)');
  // etapas: apoyo y claves sugeridas viven en el paquete
  assert.deepEqual(P.configRubro(P.paquete('alimentos')).apoyo, ['CAL', 'LIM', 'NUE']);
  assert.ok(P.paquete('municipal').etapas.find(e => e.codigo === 'ADQ').claves.includes('compra'));
});

test('términos técnicos: °Bé y salmuera son del paquete de alimentos (y de las organizaciones de antes); otro rubro no los compara', () => {
  const V = require('../public/vocab');
  const AS = require('../public/asistencia');
  const P = require('../lib/multirubro/paquetes');
  const f = [{ id: 'F-1', titulo: 'Manual', orig: 'autorizado', texto: 'Salmuera a 18 °Bé' }, { id: 'F-2', titulo: 'Nota', orig: 'observado', texto: 'Salmuera a 20 °Bé' }];
  V.fijar(null);
  assert.equal(AS.analizar(f).contradicciones.length, 1, 'sin rubro (organización anterior): como siempre');
  V.fijar(P.configRubro(P.paquete('alimentos')));
  assert.equal(AS.analizar(f).contradicciones.length, 1, 'alimentos trae salmuera y °Bé');
  V.fijar(P.configRubro(P.paquete('municipal')));
  assert.equal(AS.analizar(f).contradicciones.length, 0, 'un municipio no compara salmueras');
  V.fijar(P.configRubro(P.paquete('clinico')));
  const g = [{ id: 'F-1', titulo: 'Manual', orig: 'autorizado', texto: 'Glucosa en ayunas: 100 mg/dl' }, { id: 'F-2', titulo: 'Nota', orig: 'observado', texto: 'Glucosa en ayunas: 110 mg/dl' }];
  assert.equal(AS.analizar(g).contradicciones.length, 1, 'el clínico compara glicemias en mg/dl');
  assert.deepEqual(V.terminosDe({ rubro: 'x', terminos: { magnitudes: [{ clave: 'mala', patron: '(' }], unidades: ['['] } }), { magnitudes: [], unidades: [] }, 'una expresión rota se descarta');
  V.fijar(null);
});
