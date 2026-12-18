#!/usr/bin/env node
/* Verificación rápida antes de publicar (la corre también GitHub en cada cambio):
   1. sintaxis de todo el JavaScript propio (app, API, librerías, scripts y pruebas), sin las librerías de terceros;
   2. que el service worker guarde para uso sin conexión cada script que carga index.html, y que todos existan;
   3. que vercel.json conserve las cabeceras de seguridad. */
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
for (const s of [...index.matchAll(/src="(\/[^"]+\.js)"/g)].map(m => m[1])) {
  if (!shell.includes(s)) errores.push(`Sin conexión: ${s} se carga en index.html pero el service worker no lo guarda (public/sw.js)`);
}
for (const s of shell) if (s !== '/' && !fs.existsSync(path.join(raiz, 'public', s))) errores.push(`El service worker guarda ${s}, que no existe`);
const cab = (require('../vercel.json').headers.find(h => h.source === '/(.*)') || { headers: [] }).headers.map(h => h.key);
for (const k of ['Content-Security-Policy', 'X-Frame-Options', 'X-Content-Type-Options', 'Strict-Transport-Security', 'Referrer-Policy'])
  if (!cab.includes(k)) errores.push('vercel.json perdió la cabecera ' + k);
if (errores.length) { console.error(errores.join('\n\n')); console.error(`\n${errores.length} problema(s).`); process.exit(1) }
console.log(`Verificación correcta: ${js.length} archivos sin errores de sintaxis, ${shell.length} recursos sin conexión y cabeceras de seguridad.`);
