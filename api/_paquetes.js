/* Versiones nuevas de los paquetes de rubro: se aplican una vez por organización y por instancia (cada 10 min como mucho),
   al abrir la app (api/db.js, carga completa) o el módulo multirubro, y siempre al activar un paquete.
   Si las tablas multirubro no existen todavía, no hace nada. */
const L = require('./_lib');
const P = require('../lib/multirubro/paquetes');
const AL_DIA = new Map();
async function alDia(emp, forzar) {
  const t = AL_DIA.get(emp);
  if (!forzar && t && Date.now() - t < 10 * 60 * 1000) return [];
  AL_DIA.set(emp, Date.now());
  try {
    const [t2] = await L.sql`select to_regclass('mr_paquetes_historial') is not null lista, to_regclass('perfiles') is not null and to_regclass('mr_paquetes') is not null perfiles`;
    const hechas = t2.lista ? await P.actualizarPaquetes(L.sql, emp) : [];
    if (t2.perfiles) await P.instalarPerfiles(L.sql, emp); // perfiles que sugiere el rubro (una sola vez cada uno)
    return hechas;
  } catch (e) { AL_DIA.delete(emp); console.error('actualizar paquetes', e && e.message); return []; }
}
module.exports = { alDia };
