const L = require('./_lib');
const Asistente = require('../lib/asistente');
/* Asistente de ayuda (lib/asistente.js).
   - GET  → { ia: true|false, proveedor }: si hay una clave gratuita configurada (la app lo dice antes de preguntar).
   - POST { pregunta, pantalla, historial } → { modo: 'ia', respuesta, fuentes } o { modo: 'local', secciones, fuentes }.
   Cualquier persona con sesión puede preguntar. Tope: 30 preguntas por persona y hora, 200 por empresa y hora, para
   cuidar la cuota gratuita. La pregunta no se guarda; solo queda la métrica de la llamada (proveedor, tokens, duración). */
const POR_PERSONA = 30, POR_EMPRESA = 200;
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
    const pregunta = typeof b.pregunta === 'string' ? b.pregunta.trim() : '';
    if (pregunta.length < 3) return res.status(400).json({ error: 'Escribe tu pregunta.' });
    if (pregunta.length > Asistente.MAX_PREGUNTA) return res.status(400).json({ error: `La pregunta puede tener hasta ${Asistente.MAX_PREGUNTA} caracteres.` });
    /* el tope cuenta solo las preguntas que irían a un proveedor; la búsqueda local no gasta cuota */
    if (proveedor && (await L.frenar('asistente:' + u.e + ':' + u.id, POR_PERSONA, 60) || await L.frenar('asistente:' + u.e, POR_EMPRESA, 60))) {
      res.setHeader('Retry-After', '600');
      return res.status(429).json({ error: 'Hiciste muchas preguntas seguidas. Espera unos minutos y vuelve a intentarlo.' });
    }
    const registrar = async (proveedor, r, ms, estado) => {
      try {
        await L.sql`insert into mr_llamadas_ia(emp,proveedor,operacion,tokens_entrada,tokens_salida,duracion_ms,estado)
          values(${u.e},${proveedor},'asistente',${r.entrada ?? null},${r.salida ?? null},${ms},${estado})`;
      } catch { /* la tabla de métricas llega con el módulo multirubro; sin ella no se registra */ }
    };
    const r = await Asistente.responder({ pregunta, pantalla: typeof b.pantalla === 'string' ? b.pantalla : null,
      historial: b.historial, env, registrar });
    return res.json(r);
  } catch (e) { L.fail(res, e); }
};
