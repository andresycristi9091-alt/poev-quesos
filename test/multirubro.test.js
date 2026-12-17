const { test } = require('node:test');
const assert = require('node:assert/strict');
const { montar, cargarApi, llamar, cookieDe } = require('./_db');
const { migrar } = require('../lib/multirubro/migraciones');
const { catalogos } = require('../lib/multirubro/catalogos');

test('los catálogos migran y revierten en una copia, conservando datos y aislamiento', async t => {
  const { db, sql } = await montar();
  t.after(() => db.close());
  await cargarApi().L.ensure();
  await sql`insert into empresas(id,nombre) values ('uno','Uno'),('dos','Dos')`;
  await sql`insert into docs(emp,col,id,data) values
    ('uno','etapas','REC','{"nombre":"Recepción","riesgos":["Original"]}'),
    ('uno','poev','POEV-REC-001','{"titulo":"Manual","firmas":{"aprobo":{"usr":"admin"}}}'),
    ('dos','etapas','REC','{"nombre":"Compras"}')`;
  const original = await sql`select data from docs where emp='uno' and col='poev'`;
  await migrar(sql,'up');
  const uno = catalogos(sql,'uno'), dos = catalogos(sql,'dos');
  await uno.guardar({ clase:'etapa', codigo:'ADQ', nombre:'Adquisiciones', orden:2 });
  await uno.guardar({ clase:'etapa', codigo:'REC', nombre:'Recepción', archivado:true });
  assert.equal((await uno.listar()).find(x => x.codigo === 'REC').archivado, true);
  assert.equal((await dos.listar()).find(x => x.codigo === 'REC').nombre, 'Compras');
  assert.equal((await dos.listar()).some(x => x.codigo === 'ADQ'), false);
  assert.deepEqual(await sql`select data from docs where emp='uno' and col='poev'`, original);
  assert.deepEqual((await sql`select data from docs where emp='uno' and col='etapas' and id='REC'`)[0].data.riesgos, ['Original']);
  while ((await migrar(sql,'down')).length) { /* revierte en orden */ }
  await migrar(sql,'up');
  assert.equal((await uno.listar()).find(x => x.codigo === 'REC').archivado, true);
});
