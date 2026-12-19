/* Fase 2 (hoja de ruta de docs/ANALISIS_MULTIRUBRO.md): plataforma para organizaciones de cualquier tamaño.
   Datos ficticios. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { montar, cargarApi } = require('./_db');
const { migrar } = require('../lib/multirubro/migraciones');
const P = require('../lib/multirubro/paquetes');
const { norm } = require('../lib/multirubro/interpretar');

test('rubro con puntaje: gana el que suma más, un empate no se adivina y el genérico solo si no hay otro', () => {
  assert.equal(P.reglaRubro(norm('Compra Ágil desde la oficina')), 'municipal', '«compra agil» (2) pesa más que «oficina» (1)');
  assert.equal(P.reglaRubro(norm('Mantención de la máquina de la oficina')), null, 'manufactura y servicios empatan: la persona elige');
  assert.equal(P.reglaRubro(norm('Control de registros del inventario')), 'logistica', 'el genérico cede ante un rubro con señales');
  assert.equal(P.reglaRubro(norm('Control de registros')), 'generico');
  assert.equal(P.reglaRubro(norm('Revisión de superoficinas')), null, 'la señal cuenta al comienzo de una palabra, no dentro');
  assert.equal(P.reglaRubro(norm('Pasteurización de leche')), 'alimentos', 'un prefijo como «pasteur» sigue valiendo');
  const r = P.puntajes(norm('Licitación y trato directo en la unidad municipal'));
  assert.equal(r[0].id, 'municipal');
  assert.deepEqual(r[0].senales.sort(), ['licitacion', 'trato directo', 'unidad municipal']);
  assert.equal(r[0].puntaje, 5);
});

test('versión nueva de un paquete: llega lo nuevo, se conserva lo de la organización y queda en el historial', async t => {
  const { db, sql } = await montar();
  t.after(() => db.close());
  await cargarApi().L.ensure();
  await migrar(sql, 'up');
  await sql`insert into empresas(id,nombre) values('org','Organización ficticia')`;
  const p = P.paquete('alimentos');
  await sql.transaction(P.consultasSemilla(sql, 'org', p));
  assert.deepEqual(await P.actualizarPaquetes(sql, 'org'), [], 'recién instalado: nada que actualizar');

  // la organización está en una versión anterior que no traía la etapa CAL ni el tipo LYM, y ya ajustó lo suyo
  await sql`update mr_paquetes set version=0 where emp='org'`;
  // reactivar el paquete no sube la versión a escondidas (antes quedaba en la nueva sin aplicar nada)
  await sql.transaction(P.consultasSemilla(sql, 'org', p));
  assert.equal((await sql`select version from mr_paquetes where emp='org'`)[0].version, 0);
  await sql`delete from mr_catalogos where emp='org' and clase='etapa' and codigo='CAL'`;
  await sql`delete from docs where emp='org' and col='etapas' and id='CAL'`;
  await sql`update docs set data=jsonb_set(data,'{nombre}','"Recepción (nombre propio)"') where emp='org' and col='etapas' and id='REC'`;
  await sql`update docs set data=jsonb_set(data,'{tipos}',(select jsonb_agg(x) from jsonb_array_elements(data->'tipos') x where x->>'id'<>'LYM')) where emp='org' and col='config' and id='listas'`;
  await sql`update docs set data=data||'{"version":0,"vocabulario":{},"terminos":{"magnitudes":[],"unidades":[]},"propio":{"Equipos":"Equipos de la planta"},"politica":{"pcc":false,"epp":true,"segbad":true},"menuOcultar":["fuentes"]}'::jsonb where emp='org' and col='config' and id='rubro'`;

  const [r] = await P.actualizarPaquetes(sql, 'org');
  assert.equal(r.rubro, 'alimentos');
  assert.deepEqual([r.de, r.a], [0, p.version]);
  assert.ok(r.catalogos >= 1, 'la etapa CAL vuelve al catálogo');
  assert.deepEqual(r.tipos, ['LYM']);
  assert.equal(r.rubroPrincipal, true);
  const doc = async (col, id) => (await sql`select data from docs where emp='org' and col=${col} and id=${id}`)[0]?.data;
  assert.equal((await doc('etapas', 'CAL')).tipo, 'apoyo');
  assert.equal((await doc('etapas', 'REC')).nombre, 'Recepción (nombre propio)', 'lo que la organización renombró no se toca');
  assert.ok((await doc('config', 'listas')).tipos.some(x => x.id === 'LYM'));
  const rub = await doc('config', 'rubro');
  assert.equal(rub.version, p.version);
  assert.deepEqual(rub.terminos, p.terminos, 'los términos del paquete se actualizan');
  assert.deepEqual(rub.propio, { Equipos: 'Equipos de la planta' }, 'las palabras propias se conservan');
  assert.deepEqual(rub.politica, { pcc: false, epp: true, segbad: true }, 'la política que decidió la organización se conserva');
  assert.deepEqual(rub.menuOcultar, ['fuentes']);
  assert.equal((await sql`select version from mr_paquetes where emp='org'`)[0].version, p.version);
  const h = await P.historialPaquetes(sql, 'org');
  assert.equal(h.length, 1);
  assert.deepEqual([h[0].rubro, h[0].de, h[0].a], ['alimentos', 0, p.version]);
  assert.deepEqual(await P.actualizarPaquetes(sql, 'org'), [], 'una sola vez');
});

test('planes: cada plan trae su cupo; sin plan sigue el techo de siempre', async t => {
  const { db, sql } = await montar();
  t.after(() => db.close());
  const SECRETO = 'secreto-fase2-'.repeat(3);
  process.env.SUPERSUITE_WEBHOOK_SECRET = SECRETO;
  delete process.env.SUPERSUITE_URL; delete process.env.SUPERSUITE_KEY;
  t.after(() => { delete process.env.SUPERSUITE_WEBHOOK_SECRET });
  const A = cargarApi();
  await A.L.ensure();
  const { firmar } = require('../scripts/orden');
  const { llamar } = require('./_db');
  let n = 0;
  const orden = async (tipo, datos, clienteId = null) => {
    const cuerpo = JSON.stringify({ id: 'f2-' + (++n), tipo, clienteId, datos, creadaEn: new Date().toISOString(), intento: 1 });
    return (await llamar(A.ordenes, { method: 'POST', raw: cuerpo, headers: { 'content-type': 'application/json', 'x-supersuite-firma': firmar(SECRETO, cuerpo) } })).body;
  };
  const r = await orden('empresa.crear', { razonSocial: 'Clínica Ficticia', adminUsuario: 'clinica.admin', plan: 'equipo' });
  assert.equal(r.ok, true, r.mensaje);
  const emp = r.datos.empresaId;
  assert.deepEqual(await A.L.accesos(emp), { usados: 1, max: 25, plan: 'Equipo' }, 'sin usuariosMax, el cupo del plan');
  assert.match((await orden('empresa.crear', { razonSocial: 'Otra', adminUsuario: 'otra.admin', plan: 'equipo', usuariosMax: 30 })).mensaje, /Equipo permite como máximo 25/);
  assert.match((await orden('empresa.crear', { razonSocial: 'Otra', adminUsuario: 'otra.admin', usuariosMax: 5 })).mensaje, /sin plan/, 'sin plan, el techo de KAIROTH_MAX_ACCESOS');
  assert.match((await orden('empresa.crear', { razonSocial: 'Otra', adminUsuario: 'otra.admin', plan: 'oro' })).mensaje, /plan no válido/);
  const sube = await orden('limites.ajustar', { plan: 'organizacion', usuariosMax: 120 }, emp);
  assert.equal(sube.ok, true, sube.mensaje);
  assert.deepEqual(await A.L.accesos(emp), { usados: 1, max: 120, plan: 'Organización' });
  assert.equal((await orden('limites.ajustar', { usuariosMax: 200 }, emp)).ok, true, 'sin plan en la orden, vale el plan que ya tiene');
  assert.match((await orden('limites.ajustar', { usuariosMax: 300 }, emp)).mensaje, /Organización permite como máximo 250/);
  assert.equal((await orden('planes.listar', {})).datos.planes.corporativo.accesos, 5000);
  assert.equal((await sql`select plan from empresas where id=${emp}`)[0].plan, 'organizacion');
});

test('sincronización: carga completa por páginas, borrados desde tombstones (con audit purgada) y recarga si el cliente está muy atrasado', async t => {
  const { db, sql } = await montar();
  t.after(() => db.close());
  const A = cargarApi();
  const { llamar, cookieDe } = require('./_db');
  const { sembrar, CLAVE } = require('../scripts/semilla');
  await sembrar(A, llamar, cookieDe);
  const c = cookieDe(await llamar(A.auth, { method: 'POST', body: { action: 'login', name: 'demo.admin', password: CLAVE } }));
  const get = query => llamar(A.db, { cookie: c, query: { cols: 'maquinas', ...query } });
  const post = body => llamar(A.db, { method: 'POST', cookie: c, body });
  for (let i = 1; i <= 5; i++) assert.equal((await post({ path: 'maquinas/MQ-P' + i, op: 'set', data: { nombre: 'Máquina ' + i } })).statusCode, 200);

  const todo = await get({});
  assert.equal(todo.body.sig, undefined, 'sin «n», todo de una vez (como antes)');
  const total = Object.keys(todo.body.d.maquinas).length;
  assert.ok(total >= 5);
  const vistos = [], ts = [];
  let r = await get({ n: '2' });
  for (let k = 0; k < 20; k++) {
    assert.equal(r.statusCode, 200);
    assert.ok(Object.keys(r.body.d.maquinas).length <= 2);
    vistos.push(...Object.keys(r.body.d.maquinas)); ts.push(r.body.t);
    if (!r.body.sig) break;
    r = await get({ n: '2', pag: r.body.sig });
  }
  assert.deepEqual(vistos.sort(), Object.keys(todo.body.d.maquinas).sort(), 'las páginas traen todo, sin repetir');

  const t0 = todo.body.t;
  assert.equal((await post({ path: 'maquinas/MQ-P2', op: 'delete' })).statusCode, 200);
  await sql`delete from audit`; // la auditoría se puede purgar: los borrados no dependen de ella
  const inc = await get({ since: String(t0) });
  assert.deepEqual(inc.body.del.maquinas, ['MQ-P2']);
  assert.equal((await sql`select count(*)::int n from tombstones where col='maquinas' and id='MQ-P2'`)[0].n, 1);

  // volver a crear el mismo código: aparece como cambio, no como borrado
  await post({ path: 'maquinas/MQ-P2', op: 'set', data: { nombre: 'De nuevo' } });
  const otra = await get({ since: String(t0) });
  assert.equal(otra.body.d.maquinas['MQ-P2'].nombre, 'De nuevo');
  assert.equal((otra.body.del.maquinas || []).includes('MQ-P2'), false);

  assert.deepEqual((await get({ since: '1000' })).body, { reset: true }, 'más atrasado que las marcas que se guardan: recargar todo');
});
