const L = require('./_lib');
const Asistente = require('../lib/asistente');
const Planillas = require('../lib/planillas');
/* Asistente de ayuda (lib/asistente.js).
   - GET  → { ia: true|false, proveedor }: si hay una clave gratuita configurada (la app lo dice antes de preguntar).
   - POST { pregunta, pantalla, historial } → { modo: 'ia', respuesta, fuentes } o { modo: 'local', secciones, fuentes }.
   - POST { planilla: { mime, datos (base64) }, segunda, pistas } → una lectura de la foto de una planilla (lib/planillas.js).
     Solo quien edita. Va aquí y no en otra función porque el plan de Vercel admite 12. La foto no se guarda.
   Cualquier persona con sesión puede preguntar. Tope: 30 preguntas por persona y hora, 200 por empresa y hora, para
   cuidar la cuota gratuita. La pregunta no se guarda; solo queda la métrica de la llamada (proveedor, tokens, duración). */
const POR_PERSONA = 30, POR_EMPRESA = 200, FOTOS = 90, FOTO_MAX = 4e6;
const MOTIVO = { 'sin-clave': 'La lectura de fotos necesita una clave de Gemini en el servidor.', clave: 'Google rechazó la clave configurada en el servidor.', cuota: 'Se acabó la cuota gratuita de Google por ahora. Espera un rato o anota las horas a mano.' };
async function planilla(res, u, b, env, registrar) {
  if (!L.canWrite(u)) return res.status(403).json({ error: 'Tu usuario no puede editar.' });
  const f = b.planilla || {}, datos = typeof f.datos === 'string' ? f.datos : '';
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(f.mime) || !datos || datos.length > FOTO_MAX || !/^[A-Za-z0-9+/]+={0,2}$/.test(datos) || L.tipoReal(f.mime, Buffer.from(datos.slice(0, 400), 'base64')) !== f.mime) return res.status(400).json({ error: 'La foto no se puede leer. Usa JPG, PNG o WebP de hasta 3 MB.' });
  if (await L.frenar('planilla:' + u.e, FOTOS, 60)) { res.setHeader('Retry-After', '600'); return res.status(429).json({ error: 'Se leyeron muchas fotos seguidas. Espera unos minutos.' }); }
  const r = await Planillas.leer({ mime: f.mime, datos, segunda: b.segunda === true, pistas: b.pistas, env, registrar: (uso, ms, estado) => registrar('gemini', uso, ms, estado, 'planilla') });
  return r.error ? res.status(503).json({ error: MOTIVO[r.error] || 'Google no respondió. Vuelve a intentarlo en un momento.' }) : res.json(r);
}
module.exports = async (req, res) => {
  L.nocache(res);
  try {
    await L.ensure();
    const u = await L.me(req);
    if (!u) return res.status(401).json({ error: 'Vuelve a iniciar sesión.' });
    /* KAIROTH_ASISTENTE=0 apaga el uso de IA externa: el asistente sigue respondiendo con la búsqueda local */
    const env = process.env.KAIROTH_ASISTENTE === '0' ? { ...process.env, GEMINI_API_KEY: '', GROQ_API_KEY: '' } : process.env;
    const orden = env.KAIROTH_AI_PROVIDER === 'groq' ? ['groq', 'gemini'] : ['gemini', 'groq'];
    const proveedor = orden.find(p => env[p === 'gemini' ? 'GEMINI_API_KEY' : 'GROQ_API_KEY']) || null;
    if (req.method === 'GET') return res.json({ ia: !!proveedor, proveedor });
    if (req.method !== 'POST') return res.status(405).json({ error: 'Método no permitido.' });
    const b = await L.body(req);
    const registrar = async (proveedor, r, ms, estado, operacion = 'asistente') => {
      try {
        await L.sql`insert into mr_llamadas_ia(emp,proveedor,operacion,tokens_entrada,tokens_salida,duracion_ms,estado)
          values(${u.e},${proveedor},${operacion},${r.entrada ?? null},${r.salida ?? null},${ms},${estado})`;
      } catch { /* la tabla de métricas llega con el módulo multirubro; sin ella no se registra */ }
    };
    if (b.planilla) return await planilla(res, u, b, env, registrar);
    const pregunta = typeof b.pregunta === 'string' ? b.pregunta.trim() : '';
    if (pregunta.length < 3) return res.status(400).json({ error: 'Escribe tu pregunta.' });
    if (pregunta.length > Asistente.MAX_PREGUNTA) return res.status(400).json({ error: `La pregunta puede tener hasta ${Asistente.MAX_PREGUNTA} caracteres.` });
    /* el tope cuenta solo las preguntas que irían a un proveedor; la búsqueda local no gasta cuota */
    if (proveedor && (await L.frenar('asistente:' + u.e + ':' + u.id, POR_PERSONA, 60) || await L.frenar('asistente:' + u.e, POR_EMPRESA, 60))) {
      res.setHeader('Retry-After', '600');
      return res.status(429).json({ error: 'Hiciste muchas preguntas seguidas. Espera unos minutos y vuelve a intentarlo.' });
    }
    const r = await Asistente.responder({ pregunta, pantalla: typeof b.pantalla === 'string' ? b.pantalla : null,
      historial: b.historial, env, registrar });
    return res.json(r);
  } catch (e) { L.fail(res, e); }
};
