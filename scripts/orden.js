#!/usr/bin/env node
/* Envía a Kairoth una orden firmada, igual que la Supersuite (camino manual, por ejemplo antes de configurar los botones
   de Kairoth en la Supersuite, o para una instalación sin Supersuite).

   El secreto se lee SOLO de la variable de entorno SUPERSUITE_WEBHOOK_SECRET (el mismo valor que tiene Kairoth en Vercel);
   nunca va como argumento, para que no quede en el historial de la terminal.

   Uso:
     node scripts/orden.js --url https://www.kairoth.online --tipo ping
     node scripts/orden.js --url https://www.kairoth.online --tipo empresa.crear --datos '{"razonSocial":"Panadería Las Rosas","usuario":"camila.rojas"}'
     node scripts/orden.js --url https://www.kairoth.online --tipo usuario.restablecer --empresa emp_1a2b3c4d5e
     node scripts/orden.js --url https://www.kairoth.online --tipo cuenta.suspender --empresa emp_1a2b3c4d5e --datos '{"motivo":"terminó el semestre"}'
   Opciones: --id <id> repite una orden anterior (empresa.crear con el mismo id no crea otra empresa). */
const crypto = require('crypto');

function args(argv) {
  const o = {};
  for (let i = 0; i < argv.length; i++) { const a = argv[i]; if (a.startsWith('--')) { o[a.slice(2)] = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true } }
  return o;
}
function firmar(secreto, cuerpo, t = Math.floor(Date.now() / 1000)) {
  return `t=${t},v1=${crypto.createHmac('sha256', secreto).update(`${t}.${cuerpo}`).digest('hex')}`;
}
function orden({ tipo, empresa, datos, id }) {
  return { id: id || `manual-${Date.now()}`, tipo, clienteId: empresa || null, datos: datos || {}, creadaEn: new Date().toISOString(), intento: 1 };
}

async function main() {
  const a = args(process.argv.slice(2));
  const secreto = String(process.env.SUPERSUITE_WEBHOOK_SECRET || '').trim();
  if (!a.url || !a.tipo) { console.error('Faltan --url y --tipo. Ver el comentario al inicio de scripts/orden.js'); process.exit(2) }
  if (!secreto) { console.error('Define SUPERSUITE_WEBHOOK_SECRET en el entorno (no como argumento).'); process.exit(2) }
  let datos = {};
  if (a.datos) { try { datos = JSON.parse(a.datos) } catch { console.error('--datos debe ser JSON'); process.exit(2) } }
  if (a.rubro) {
    if (a.tipo!=='empresa.crear') throw new Error('--rubro se usa con empresa.crear.');
    datos.rubro=require('../lib/multirubro/paquetes').paquete(a.rubro).id;
  }
  const cuerpo = JSON.stringify(orden({ tipo: a.tipo, empresa: a.empresa, datos, id: a.id }));
  const url = String(a.url).replace(/\/+$/, '') + '/api/supersuite/ordenes';
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Supersuite-Firma': firmar(secreto, cuerpo) }, body: cuerpo });
  const txt = await r.text();
  let j; try { j = JSON.parse(txt) } catch { j = { mensaje: txt } }
  console.log(`${r.status} ${j.ok ? 'OK' : 'NO APLICADA'}: ${j.mensaje || ''}`);
  if (j.datos) console.log(JSON.stringify(j.datos, null, 2));
  process.exit(r.ok && j.ok ? 0 : 1);
}

if (require.main === module) main().catch(e => { console.error(e.message || e); process.exit(1) });
module.exports = { firmar, orden };
