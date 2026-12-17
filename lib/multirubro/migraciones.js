const fs = require('node:fs');
const path = require('node:path');

const carpeta = path.resolve(__dirname, '../../migrations');
const archivos = () => fs.readdirSync(carpeta).filter(n => n.endsWith('.up.sql')).sort();
const prefijo = 'mr_';

async function migrar(sql, sentido) {
  if (!['up', 'down'].includes(sentido)) throw new Error('Indica up o down.');
  await sql`create table if not exists mr_migraciones (id text primary key, aplicada timestamptz not null default now())`;
  const nombres = archivos();
  const aplicadas = new Set((await sql`select id from mr_migraciones`).map(x => x.id));
  const pendientes = sentido === 'up' ? nombres.filter(n => !aplicadas.has(n)) : nombres.filter(n => aplicadas.has(n)).slice(-1);
  for (const nombre of pendientes) {
    const archivo = sentido === 'down' ? nombre.replace('.up.sql', '.down.sql') : nombre;
    const comandos = fs.readFileSync(path.join(carpeta, archivo), 'utf8').split(/^-- siguiente sentencia\s*$/m)
      .map(s => s.trim()).filter(Boolean).map(s => sql([s]));
    if (sentido === 'up') {
      // Una reversión conserva todos los registros. La reaplicación restaura las tablas archivadas antes del DDL.
      const tablas = [...fs.readFileSync(path.join(carpeta, nombre), 'utf8').matchAll(/create table if not exists (mr_\w+) \(/g)].map(x => x[1]);
      for (const tabla of tablas.reverse()) {
        if (!tabla.startsWith(prefijo)) throw new Error('Tabla de migración inválida.');
        comandos.unshift(sql([`alter table if exists ${tabla}_resguardo rename to ${tabla}`]));
      }
    }
    await sql.transaction([
      sql`select pg_advisory_xact_lock(7272028)`,
      ...comandos,
      sentido === 'up' ? sql`insert into mr_migraciones(id) values(${nombre}) on conflict do nothing` : sql`delete from mr_migraciones where id = ${nombre}`
    ]);
  }
  return pendientes;
}
module.exports = { migrar };
