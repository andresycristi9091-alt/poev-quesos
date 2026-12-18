const L = require('./_lib');
/* Estado del servicio para monitoreo (uptime): responde sin sesión y no revela datos de ninguna empresa.
   GET /api/salud → 200 { ok: true, base: 'ok', ms, version } si la base responde; 503 si no. */
const VERSION = require('../package.json').version;
module.exports = async (req, res) => {
  L.nocache(res);
  if (req.method !== 'GET' && req.method !== 'HEAD') return res.status(405).json({ error: 'Método no permitido' });
  const t0 = Date.now();
  try {
    await L.sql`select 1`;
    return res.status(200).json({ ok: true, base: 'ok', ms: Date.now() - t0, version: VERSION });
  } catch (e) {
    console.error('salud', e && e.message);
    return res.status(503).json({ ok: false, base: e && e.code === 'KAIROTH_PREVIEW_DB' ? 'sin configurar' : 'sin respuesta', version: VERSION });
  }
};
