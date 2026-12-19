/* Kairoth en el ecosistema Aether: telemetría hacia la Supersuite (centro de mando).
   Mismo protocolo que el SDK de la Supersuite que usa Aether (POST {SUPERSUITE_URL}/ingesta/<tipo> con X-Api-Key).
   Reglas:
   - Sin SUPERSUITE_URL y SUPERSUITE_KEY no hace nada.
   - Nunca lanza ni frena la app: cada envío tiene tope de tiempo y un fallo solo queda en el registro del servidor.
   - Solo salen ids (empresa, id numérico del usuario), módulo y operación: nunca nombres de personas, correos,
     contenido de documentos ni fotos.
   En Vercel las funciones se congelan al responder: el envío se registra con waitUntil para que termine igual. */
const VERSION = 'kairoth-1';
const cfg = () => process.env.VERCEL_ENV==='preview' ? {url:'',key:''} : ({ url: String(process.env.SUPERSUITE_URL || '').trim().replace(/\/+$/, ''), key: String(process.env.SUPERSUITE_KEY || '').trim() });
const activa = () => { const c = cfg(); return !!(c.url && c.key) };

/* Igual que waitUntil de @vercel/functions (mismo símbolo del runtime de Vercel), sin agregar una dependencia.
   Fuera de Vercel no hace nada: la promesa sigue corriendo sola. */
function despues(p) {
  try { const ctx = globalThis[Symbol.for('@vercel/request-context')]; const c = ctx && ctx.get && ctx.get(); if (c && c.waitUntil) c.waitUntil(p) } catch (e) { /* sin contexto de Vercel */ }
  return p;
}
function enviar(tipo, items) {
  const c = cfg(); if (!c.url || !c.key) return Promise.resolve(false);
  const p = fetch(c.url + '/ingesta/' + tipo, {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Api-Key': c.key }, body: JSON.stringify(items), signal: AbortSignal.timeout(4000)
  }).then(async r => { if (!r.ok) console.error('supersuite ' + tipo + ': ' + r.status + ' ' + (await r.text().catch(() => '')).slice(0, 200)); return r.ok })
    .catch(e => { console.error('supersuite ' + tipo + ': ' + (e && e.message)); return false });
  return despues(p);
}

/* Áreas de Kairoth que la Supersuite cuenta como adopción. Lo que no es de un área (cuenta, usuarios, configuración) va como `plataforma`. */
const MODULOS = ['procesos', 'documentos', 'productos', 'fuentes', 'archivos'];
function moduloDe(col) {
  const c = String(col || '');
  if (c === 'poev' || /^poev\//.test(c)) return 'documentos';
  if (c === 'etapas') return 'procesos';
  if (c === 'productos' || c === 'quesos') return 'productos'; // quesos: nombre anterior a la Fase 3
  if (c === 'fuentes') return 'fuentes';
  if (c === 'blobs') return 'archivos';
  return 'plataforma';
}
const SIN_EVENTO = new Set(['login_fallido', 'error_cliente']);

/* Una acción auditada (crear, cambiar, aprobar, borrar, subir, ingresar…) */
function evento(emp, op, col, usuarioId) {
  if (!activa() || !emp || SIN_EVENTO.has(op)) return;
  enviar('eventos', [{ clienteId: String(emp), modulo: moduloDe(col), accion: String(op).slice(0, 60), usuarioId: usuarioId ? String(usuarioId) : undefined, fecha: new Date().toISOString() }]);
}

/* Presencia: a lo más una señal por usuario cada 60 s por instancia (la app consulta cada 6 s) */
const visto = new Map();
function presencia(emp, usuarioId) {
  if (!activa() || !emp || !usuarioId) return;
  const k = emp + '|' + usuarioId, t = visto.get(k) || 0;
  if (Date.now() - t < 60000) return;
  if (visto.size > 2000) visto.clear();
  visto.set(k, Date.now());
  enviar('presencia', [{ clienteId: String(emp), usuarioId: String(usuarioId), fecha: new Date().toISOString() }]);
}

/* Ficha de la empresa (alta, suspensión, cambio de tope de accesos). x = fila de empresas con `usuarios` contados. */
function datosFicha(x, max) {
  return {
    clienteId: String(x.id), nombre: x.nombre, plan: 'Kairoth',
    activo: x.estado === 'activa', suspendida: x.estado === 'suspendida',
    clienteDesde: x.creada ? new Date(x.creada).toISOString() : undefined,
    modulos: MODULOS,
    metadata: { producto: 'kairoth', version: VERSION, usuarios: Number(x.usuarios) || 0, usuariosMax: Number(x.max_usuarios) || max, ...(x.plan ? { planKairoth: x.plan } : {}) }
  };
}
function ficha(x, max) { if (!activa() || !x) return Promise.resolve(false); return enviar('clientes', [datosFicha(x, max)]) }
function fichas(lista, max) {
  if (!activa() || !lista.length) return Promise.resolve(true);
  const lotes = []; for (let i = 0; i < lista.length; i += 200) lotes.push(enviar('clientes', lista.slice(i, i + 200).map(x => datosFicha(x, max))));
  return Promise.all(lotes).then(r => r.every(Boolean));
}

module.exports = { activa, evento, presencia, ficha, fichas, datosFicha, moduloDe, MODULOS, VERSION };
