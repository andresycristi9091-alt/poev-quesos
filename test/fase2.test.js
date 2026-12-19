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
