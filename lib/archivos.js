/* Archivos (fotos, PDF, documentos subidos): dónde viven los bytes.
   - Sin configuración, en la tabla blobs de Postgres (columna data), como siempre.
   - Con un almacenamiento S3-compatible (AWS S3, Cloudflare R2, MinIO, Backblaze B2…), los bytes van ahí y la base guarda
     solo la ficha (empresa, id, tipo, tamaño y ubicación). Se activa con estas variables de entorno:
       KAIROTH_S3_ENDPOINT  https://<cuenta>.r2.cloudflarestorage.com  (o https://s3.<región>.amazonaws.com)
       KAIROTH_S3_BUCKET    nombre del bucket (privado)
       KAIROTH_S3_KEY / KAIROTH_S3_SECRET  credenciales con permiso de leer, escribir y borrar en ese bucket
       KAIROTH_S3_REGION    opcional (por omisión «auto», que sirve para R2; en AWS, la región del bucket)
       KAIROTH_S3_PREFIX    opcional, carpeta dentro del bucket (por ejemplo «kairoth/»)
   Las filas antiguas (con data) se siguen leyendo de la base; scripts/mover-archivos.js las pasa al almacenamiento.
   Cada objeto se guarda bajo <prefijo><empresa>/<id>: la empresa va en la ruta, igual que en la base. El navegador nunca ve
   la ubicación: los archivos se piden siempre por /api/blob, que comprueba la sesión y la empresa. Sin dependencias: la firma
   AWS Signature V4 se calcula aquí con crypto. */
const crypto = require('crypto');

/** @param {any} x @param {import('crypto').BinaryToTextEncoding} [enc] */
const sha = (x, enc = 'hex') => crypto.createHash('sha256').update(x).digest(enc);
/** @param {any} k @param {any} x @param {import('crypto').BinaryToTextEncoding} [enc] */
const hmac = (k, x, enc) => crypto.createHmac('sha256', k).update(x).digest(enc);
const enc = s => encodeURIComponent(s).replace(/[!'()*]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase());

function config(env = process.env) {
  const c = { endpoint: String(env.KAIROTH_S3_ENDPOINT || '').replace(/\/+$/, ''), bucket: env.KAIROTH_S3_BUCKET, key: env.KAIROTH_S3_KEY, secret: env.KAIROTH_S3_SECRET,
    region: env.KAIROTH_S3_REGION || 'auto', prefijo: String(env.KAIROTH_S3_PREFIX || '').replace(/^\/+/, '') };
  return c.endpoint && c.bucket && c.key && c.secret ? c : null;
}

/* Firma AWS Signature V4 de un pedido (cabeceras host, x-amz-content-sha256, x-amz-date y las que se pasen) */
function firmar({ metodo, url, region, servicio = 's3', key, secret, cabeceras = {}, cuerpoHash, fecha = new Date() }) {
  const u = new URL(url);
  const amz = fecha.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, ''), dia = amz.slice(0, 8);
  const h = { ...Object.fromEntries(Object.entries(cabeceras).map(([k, v]) => [k.toLowerCase(), String(v).trim()])), host: u.host, 'x-amz-content-sha256': cuerpoHash, 'x-amz-date': amz };
  const nombres = Object.keys(h).sort();
  const ruta = u.pathname.split('/').map(s => enc(decodeURIComponent(s))).join('/') || '/';
  const query = [...u.searchParams].map(([k, v]) => [enc(k), enc(v)]).sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] < b[1] ? -1 : 1).map(x => x.join('=')).join('&');
  const canonico = [metodo, ruta, query, nombres.map(k => k + ':' + h[k] + '\n').join(''), nombres.join(';'), cuerpoHash].join('\n');
  const alcance = `${dia}/${region}/${servicio}/aws4_request`;
  const aFirmar = ['AWS4-HMAC-SHA256', amz, alcance, sha(canonico)].join('\n');
  const llave = hmac(hmac(hmac(hmac('AWS4' + secret, dia), region), servicio), 'aws4_request');
  const firma = hmac(llave, aFirmar, 'hex');
  return { ...h, authorization: `AWS4-HMAC-SHA256 Credential=${key}/${alcance}, SignedHeaders=${nombres.join(';')}, Signature=${firma}` };
}

const clave = (c, emp, id) => c.prefijo + emp + '/' + id;
async function s3(c, metodo, k, cuerpo, cabeceras = {}) {
  const url = `${c.endpoint}/${enc(c.bucket)}/${k.split('/').map(enc).join('/')}`;
  const h = firmar({ metodo, url, region: c.region, key: c.key, secret: c.secret, cabeceras, cuerpoHash: sha(cuerpo || '') });
  delete h.host;
  const r = await fetch(url, { method: metodo, headers: h, body: cuerpo || undefined });
  if (metodo === 'GET' && r.status === 404) return null;
  if (!r.ok && !(metodo === 'DELETE' && r.status === 404)) throw Object.assign(new Error(`Almacenamiento de archivos: ${metodo} respondió ${r.status}`), { code: 'KAIROTH_ARCHIVOS' });
  return metodo === 'GET' ? Buffer.from(await r.arrayBuffer()) : true;
}

/* Guarda un archivo. soloSiNuevo: no reemplaza uno que ya existe con ese id (restaurar un respaldo). Devuelve true si lo guardó. */
async function guardar(sql, emp, id, mime, buf, { soloSiNuevo = false } = {}) {
  const c = config();
  if (!c) {
    const r = soloSiNuevo
      ? await sql`insert into blobs(emp, id, mime, data, bytes) values(${emp}, ${id}, ${mime}, decode(${buf.toString('base64')}, 'base64'), ${buf.length}) on conflict (emp, id) do nothing returning id`
      : await sql`insert into blobs(emp, id, mime, data, bytes) values(${emp}, ${id}, ${mime}, decode(${buf.toString('base64')}, 'base64'), ${buf.length}) returning id`;
    return r.length > 0;
  }
  if (soloSiNuevo && (await sql`select 1 from blobs where emp = ${emp} and id = ${id}`).length) return false;
  const k = clave(c, emp, id);
  await s3(c, 'PUT', k, buf, { 'content-type': mime }); // primero el objeto: una ficha nunca apunta a un archivo que no está
  const r = await sql`insert into blobs(emp, id, mime, data, bytes, ubicacion) values(${emp}, ${id}, ${mime}, null, ${buf.length}, ${'s3:' + k}) on conflict (emp, id) do nothing returning id`;
  return r.length > 0;
}
/** @returns {Promise<Buffer | null>} */
async function bytesDe(fila) {
  if (fila.d != null) return Buffer.from(fila.d, 'base64');
  const c = config(), u = String(fila.ubicacion || '');
  if (!u.startsWith('s3:')) return null;
  if (!c) throw Object.assign(new Error('Hay archivos en el almacenamiento externo, pero falta su configuración (KAIROTH_S3_*).'), { code: 'KAIROTH_ARCHIVOS' });
  return /** @type {Promise<Buffer | null>} */ (s3(c, 'GET', u.slice(3))); // GET devuelve los bytes (PUT y DELETE, true)
}
/* Lee un archivo: { mime, buf } o null */
async function leer(sql, emp, id) {
  const [f] = await sql`select mime, encode(data, 'base64') d, ubicacion from blobs where emp = ${emp} and id = ${id}`;
  if (!f) return null;
  const buf = await bytesDe(f);
  return buf ? { mime: f.mime, buf } : null;
}
async function leerVarios(sql, emp, ids) {
  const filas = await sql`select id, mime, encode(data, 'base64') d, ubicacion from blobs where emp = ${emp} and id = any(${ids})`;
  const out = [];
  for (const f of filas) { const buf = await bytesDe(f); if (buf) out.push({ id: f.id, mime: f.mime, buf }); }
  return out;
}
/* Después de borrar fichas (returning ubicacion), quita sus objetos. Si alguno falla, queda huérfano en el bucket, nunca al revés. */
async function quitar(filas) {
  const c = config(); if (!c) return 0;
  let n = 0;
  for (const f of filas) if (String(f.ubicacion || '').startsWith('s3:')) { try { await s3(c, 'DELETE', f.ubicacion.slice(3)); n++ } catch (e) { console.error('archivos', e.message) } }
  return n;
}
/* Pasa a almacenamiento externo hasta `lote` archivos que siguen en la base. Devuelve cuántos movió. */
async function mover(sql, lote = 50) {
  const c = config(); if (!c) throw new Error('Configura primero KAIROTH_S3_ENDPOINT, KAIROTH_S3_BUCKET, KAIROTH_S3_KEY y KAIROTH_S3_SECRET');
  const filas = await sql`select emp, id, mime, encode(data, 'base64') d from blobs where data is not null order by creado nulls first, id limit ${lote}`;
  for (const f of filas) {
    const k = clave(c, f.emp, f.id), buf = Buffer.from(f.d, 'base64');
    await s3(c, 'PUT', k, buf, { 'content-type': f.mime || 'application/octet-stream' });
    await sql`update blobs set data = null, bytes = ${buf.length}, ubicacion = ${'s3:' + k} where emp = ${f.emp} and id = ${f.id} and data is not null`;
  }
  return filas.length;
}

module.exports = { config, firmar, guardar, leer, leerVarios, quitar, mover, externo: () => !!config() };
