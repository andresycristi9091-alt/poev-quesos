const { neon } = require('@neondatabase/serverless');
const { migrar } = require('../lib/multirubro/migraciones');

async function ejecutar() {
  const sentido = process.argv[2];
  const url = process.env.KAIROTH_MIGRATION_URL;
  if (!url) throw new Error('Configura KAIROTH_MIGRATION_URL para la base de destino.');
  // Instala o reconoce primero el esquema multiempresa que usa el sitio.
  process.env.DATABASE_URL = url;
  await require('../api/_lib').ensure();
  const cambios = await migrar(neon(url), sentido);
  console.log(cambios.length ? cambios.join('\n') : 'Sin migraciones pendientes.');
}
ejecutar().catch(error => {
  // El diagnóstico de Postgres puede contener datos de la base.
  console.error(error.code ? 'Postgres: ' + error.code : error.message);
  process.exitCode = 1;
});
