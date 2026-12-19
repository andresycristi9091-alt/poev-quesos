/* Pasa los archivos que siguen dentro de Postgres (tabla blobs, columna data) al almacenamiento S3-compatible configurado
   (lib/archivos.js). Se puede cortar y repetir: cada archivo se sube primero y solo después se vacía su fila.
   Uso:  KAIROTH_MIGRATION_URL=postgres://… KAIROTH_S3_ENDPOINT=… KAIROTH_S3_BUCKET=… KAIROTH_S3_KEY=… KAIROTH_S3_SECRET=… \
         node scripts/mover-archivos.js [máximo]   (por omisión, todos) */
const { neon } = require('@neondatabase/serverless');
const Archivos = require('../lib/archivos');

async function ejecutar() {
  const url = process.env.KAIROTH_MIGRATION_URL;
  if (!url) throw new Error('Configura KAIROTH_MIGRATION_URL para la base de destino.');
  if (!Archivos.externo()) throw new Error('Configura KAIROTH_S3_ENDPOINT, KAIROTH_S3_BUCKET, KAIROTH_S3_KEY y KAIROTH_S3_SECRET.');
  process.env.DATABASE_URL = url;
  await require('../api/_lib').ensure(); // columnas bytes y ubicacion
  const sql = neon(url), max = Number(process.argv[2]) || Infinity;
  let total = 0;
  while (total < max) {
    const n = await Archivos.mover(sql, Math.min(50, max - total));
    if (!n) break;
    total += n;
    console.log(`Movidos ${total} archivos…`);
  }
  console.log(total ? `Listo: ${total} archivos ahora están en el almacenamiento externo.` : 'No quedan archivos dentro de la base.');
}
ejecutar().catch(error => {
  console.error(error.code ? 'Error ' + error.code + ': ' + (error.code === 'KAIROTH_ARCHIVOS' ? error.message : '') : error.message);
  process.exitCode = 1;
});
