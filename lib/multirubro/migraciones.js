const fs = require('node:fs');
const path = require('node:path');

const carpeta = path.resolve(__dirname, '../../migrations');
const pausa = 'instalacion-automatica-pausada';
const archivos = () => fs.readdirSync(carpeta).filter(n => /^\d+-[a-z0-9-]+\.up\.sql$/.test(n)).sort();
const estados = filas => new Set(filas.map(x => x.id));

function sentencias(archivo) {
  return fs.readFileSync(path.join(carpeta, archivo), 'utf8')
    .split(/^-- siguiente sentencia\s*$/m).map(s => s.trim()).filter(Boolean);
}

function subir(nombres, automatico) {
  const filtro = automatico ? ` and not exists (select 1 from mr_migraciones where id = '${pausa}')` : '';
  const pasos = nombres.map(nombre => {
    const sql = sentencias(nombre);
    // Las tablas archivadas por down vuelven con sus datos al reaplicar up.
    const restaurar = sql.flatMap(s => {
      const tabla = /^create table if not exists (mr_\w+) \(/i.exec(s)?.[1];
      return tabla ? [`alter table if exists ${tabla}_resguardo rename to ${tabla}`] : [];
    });
    return `if not exists (select 1 from mr_migraciones where id = '${nombre}')${filtro} then
      ${[...restaurar, ...sql].join(';\n')};
      insert into mr_migraciones(id) values ('${nombre}');
    end if;`;
  });
  if (!automatico) pasos.push(`delete from mr_migraciones where id = '${pausa}';`);
  return pasos.join('\n');
}

function bajar(nombres) {
  const pasos = [...nombres].reverse().map(nombre => {
    const sql = sentencias(nombre.replace('.up.sql', '.down.sql'));
    return `if exists (select 1 from mr_migraciones where id = '${nombre}') then
      ${sql.join(';\n')};
      delete from mr_migraciones where id = '${nombre}';
      return;
    end if;`;
  });
  return `insert into mr_migraciones(id) values ('${pausa}') on conflict do nothing;
    ${pasos.join('\n')}`;
}

async function migrar(sql, sentido, { automatico = false } = {}) {
  if (!['up', 'down'].includes(sentido) || automatico && sentido !== 'up') throw new Error('Indica up o down.');
  const nombres = archivos();
  if (automatico) {
    const [tabla] = await sql`select to_regclass('mr_migraciones') is not null lista`;
    if (tabla.lista) {
      const aplicadas = estados(await sql`select id from mr_migraciones`);
      if (aplicadas.has(pausa) || nombres.every(n => aplicadas.has(n))) return [];
    }
  }
  const comandos = sentido === 'up' ? subir(nombres, automatico) : bajar(nombres);
  // Se lee y se escribe el registro bajo el mismo candado, incluso en la primera instalación.
  const [, , , antes, , despues] = await sql.transaction([
    sql`set local lock_timeout = '5s'`,
    sql`select pg_advisory_xact_lock(7272028)`,
    sql`create table if not exists mr_migraciones (id text primary key, aplicada timestamptz not null default now())`,
    sql`select id from mr_migraciones`,
    sql([`do $kairoth_multirubro$ begin\n${comandos}\nend $kairoth_multirubro$`]),
    sql`select id from mr_migraciones`
  ]);
  const a = estados(antes), d = estados(despues);
  return nombres.filter(n => sentido === 'up' ? !a.has(n) && d.has(n) : a.has(n) && !d.has(n));
}

module.exports = { migrar };
