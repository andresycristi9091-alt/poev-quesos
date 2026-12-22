#!/usr/bin/env node
/* Verificación rápida antes de publicar (la corre también GitHub en cada cambio):
   1. sintaxis de todo el JavaScript propio (app, API, librerías, scripts y pruebas), sin las librerías de terceros;
   2. que el service worker guarde para uso sin conexión cada script que carga index.html, y que todos existan;
   3. que existan los iconos, las capturas y las descargas que anuncian los manifiestos de las dos apps;
   4. que vercel.json conserve las cabeceras de seguridad. */
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const raiz = path.join(__dirname, '..');
const errores = [];
function archivos(dir) {
  const out = [];
  for (const e of fs.readdirSync(path.join(raiz, dir), { withFileTypes: true })) {
    const rel = path.join(dir, e.name);
    if (e.isDirectory()) { if (!['vendor', 'node_modules'].includes(e.name)) out.push(...archivos(rel)) }
    else if (/\.(c?js|mjs)$/.test(e.name)) out.push(rel);
  }
  return out;
}
const js = ['public', 'api', 'lib', 'scripts', 'test', 'test-e2e'].flatMap(archivos);
for (const f of js) {
  try { execFileSync(process.execPath, ['--check', path.join(raiz, f)], { stdio: 'pipe' }) }
  catch (e) { errores.push('Sintaxis: ' + f + '\n' + String(e.stderr || e.message).split('\n').slice(0, 4).join('\n')) }
}
const index = fs.readFileSync(path.join(raiz, 'public/index.html'), 'utf8');
const sw = fs.readFileSync(path.join(raiz, 'public/sw.js'), 'utf8');
const shell = JSON.parse(sw.match(/SHELL=(\[[^\]]+\])/)[1].replace(/'/g, '"'));
const movil = fs.readFileSync(path.join(raiz, 'public/movil/index.html'), 'utf8');
for (const [pagina, html] of [['index.html', index], ['movil/index.html', movil]])
  for (const s of [...html.matchAll(/(?:src|href)="(\/[^"]+\.(?:js|css))"/g)].map(m => m[1])) {
    if (!shell.includes(s)) errores.push(`Sin conexión: ${s} se carga en ${pagina} pero el service worker no lo guarda (public/sw.js)`);
  }
if (!shell.includes('/movil/')) errores.push('Sin conexión: el service worker no guarda la app del celular (/movil/)');
for (const s of shell) if (!s.endsWith('/') && !fs.existsSync(path.join(raiz, 'public', s))) errores.push(`El service worker guarda ${s}, que no existe`);
const existe = u => fs.existsSync(path.join(raiz, 'public', new URL(u, 'https://x').pathname));
for (const m of ['manifest.webmanifest', 'movil/manifest.webmanifest']) {
  const man = JSON.parse(fs.readFileSync(path.join(raiz, 'public', m), 'utf8'));
  const usa = [...man.icons, ...(man.screenshots || []), ...(man.shortcuts || []).flatMap(s => s.icons || [])].map(x => x.src);
  for (const u of new Set(usa)) if (!existe(u)) errores.push(`${m} anuncia ${u}, que no existe`);
}
const instalar = fs.readFileSync(path.join(raiz, 'public/instalar.js'), 'utf8');
const capturas = [...instalar.match(/CAPTURAS=\[(.+?)\];/)[1].matchAll(/\['([a-z]+)',/g)].map(m => `/capturas/${m[1]}.webp`);
for (const u of [instalar.match(/APK='([^']+)'/)[1], ...capturas]) if (!existe(u)) errores.push(`La página para instalar la app usa ${u}, que no existe`);
/* la app de Android abre a pantalla completa solo si el sitio la reconoce: mismo paquete y una huella de firma válida */
const paquete = fs.readFileSync(path.join(raiz, 'android/app/build.gradle'), 'utf8').match(/applicationId '([^']+)'/)[1];
const enlace = JSON.parse(fs.readFileSync(path.join(raiz, 'public/.well-known/assetlinks.json'), 'utf8')).map(x => x.target);
if (!enlace.some(t => t.package_name === paquete && (t.sha256_cert_fingerprints || []).some(f => /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/.test(f))))
  errores.push('public/.well-known/assetlinks.json no reconoce a la app de Android ' + paquete);
const cab = (require('../vercel.json').headers.find(h => h.source === '/(.*)') || { headers: [] }).headers.map(h => h.key);
for (const k of ['Content-Security-Policy', 'X-Frame-Options', 'X-Content-Type-Options', 'Strict-Transport-Security', 'Referrer-Policy'])
  if (!cab.includes(k)) errores.push('vercel.json perdió la cabecera ' + k);
if (errores.length) { console.error(errores.join('\n\n')); console.error(`\n${errores.length} problema(s).`); process.exit(1) }
console.log(`Verificación correcta: ${js.length} archivos sin errores de sintaxis, ${shell.length} recursos sin conexión y cabeceras de seguridad.`);
