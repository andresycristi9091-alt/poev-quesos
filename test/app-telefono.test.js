/* App del teléfono: lo que se publica tiene que calzar entre sí, porque un error aquí no se ve hasta instalarla.
   - las imágenes que anuncian los manifiestos tienen el tamaño que dicen;
   - el archivo de Android está firmado con el certificado que el sitio reconoce (si no, se abre con la barra del navegador);
   - la clave de firma no queda en el repositorio. */
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const raiz = path.join(__dirname, '..');
const leer = (...p) => fs.readFileSync(path.join(raiz, ...p));

/* ancho y alto de un PNG o WebP según su cabecera */
function tamano(b) {
  if (b.toString('latin1', 1, 4) === 'PNG') return b.readUInt32BE(16) + 'x' + b.readUInt32BE(20);
  assert.equal(b.toString('latin1', 8, 12), 'WEBP');
  const t = b.toString('latin1', 12, 16);
  if (t === 'VP8 ') return (b.readUInt16LE(26) & 0x3fff) + 'x' + (b.readUInt16LE(28) & 0x3fff);
  if (t === 'VP8L') { const n = b.readUInt32LE(21); return ((n & 0x3fff) + 1) + 'x' + (((n >> 14) & 0x3fff) + 1) }
  return (b.readUIntLE(24, 3) + 1) + 'x' + (b.readUIntLE(27, 3) + 1);
}
/* certificados del bloque de firma v2 de un APK: https://source.android.com/docs/security/features/apksigning/v2 */
function certificados(apk) {
  const fin = apk.lastIndexOf(Buffer.from('504b0506', 'hex')), central = apk.readUInt32LE(fin + 16);
  assert.equal(apk.toString('latin1', central - 16, central), 'APK Sig Block 42', 'el archivo está firmado');
  const largo = Number(apk.readBigUInt64LE(central - 24));
  const trozo = b => { const n = b.readUInt32LE(0); return [b.subarray(4, 4 + n), b.subarray(4 + n)] };
  for (let p = central - largo; p < central - 24;) {
    const n = Number(apk.readBigUInt64LE(p)), id = apk.readUInt32LE(p + 8), v = apk.subarray(p + 12, p + 8 + n);
    p += 8 + n;
    if (id !== 0x7109871a) continue;
    const [firmante] = trozo(trozo(v)[0]), [datos] = trozo(firmante), [, resto] = trozo(datos), [certs] = trozo(resto), L = [];
    for (let r = certs; r.length;) { const [c, q] = trozo(r); L.push(c); r = q }
    return L;
  }
  throw new Error('sin firma v2');
}

for (const m of ['public/manifest.webmanifest', 'public/movil/manifest.webmanifest']) {
  test('las imágenes de ' + m + ' miden lo que anuncian', () => {
    const x = JSON.parse(leer(m)), imgs = [...x.icons, ...(x.screenshots || []), ...(x.shortcuts || []).flatMap(s => s.icons || [])];
    assert.ok(imgs.length);
    for (const i of imgs) {
      if (i.type === 'image/svg+xml') { assert.equal(i.sizes, 'any'); continue }
      assert.equal(tamano(leer('public', i.src)), i.sizes, i.src);
    }
    for (const p of ['any', 'maskable']) assert.ok(x.icons.some(i => i.sizes === '512x512' && (i.purpose || 'any').split(' ').includes(p)), 'ícono de 512 px ' + p);
    for (const s of x.shortcuts || []) assert.ok(s.url.startsWith('/'), s.name + ' abre algo del sitio');
  });
}

test('el manifiesto principal describe la app completa', () => {
  const x = JSON.parse(leer('public/manifest.webmanifest'));
  assert.equal(x.id, '/'); assert.equal(x.scope, '/'); assert.equal(x.display, 'standalone');
  const tel = x.screenshots.filter(s => s.form_factor === 'narrow');
  assert.ok(tel.length >= 2 && x.screenshots.some(s => s.form_factor === 'wide'), 'hay capturas de teléfono y de computador');
  assert.equal(new Set(tel.map(s => s.sizes)).size, 1, 'las de teléfono tienen la misma medida (lo pide Chrome)');
  assert.ok(x.screenshots.every(s => s.label), 'cada captura tiene su descripción');
});

test('el sitio reconoce el certificado con que está firmado el archivo de Android', () => {
  const app = JSON.parse(leer('public/.well-known/assetlinks.json')).map(x => x.target).find(t => t.namespace === 'android_app');
  const [cert] = certificados(leer('public/descargas/kairoth.apk'));
  const huella = crypto.createHash('sha256').update(cert).digest('hex').toUpperCase().match(/../g).join(':');
  assert.ok(app.sha256_cert_fingerprints.includes(huella), 'huella ' + huella);
  assert.match(leer('android/app/build.gradle').toString(), new RegExp("applicationId '" + app.package_name.replace(/\./g, '\\.') + "'"));
});

test('los buscadores siguen fuera, salvo el archivo con que Android reconoce la app', () => {
  const L = leer('public/robots.txt').toString().split('\n').filter(x => /^(Allow|Disallow):/.test(x));
  assert.deepEqual(L, ['Allow: /.well-known/assetlinks.json', 'Disallow: /']);
});

test('la clave de firma queda fuera del repositorio', () => {
  const ig = leer('android/.gitignore').toString();
  for (const p of ['firma.properties', '*.keystore', '*.jks']) assert.ok(ig.split(/\s+/).includes(p), p);
});
