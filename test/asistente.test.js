/* Asistente de ayuda (lib/asistente.js y api/asistente.js): busca en la documentación de Kairoth, usa solo las claves
   gratuitas de Gemini o Groq, pasa al otro proveedor si uno falla, responde con la ayuda local sin clave, no deja enlaces a
   pantallas desconocidas, exige sesión y frena el abuso de la cuota. Sin red: los proveedores se simulan. */
const test = require('node:test');
const assert = require('node:assert/strict');
const As = require('../lib/asistente');
const { montar, cargarApi, llamar, cookieDe } = require('./_db');
const { sembrar, CLAVE } = require('../scripts/semilla');

const respuesta = (status, cuerpo) => ({ ok: status === 200, status, json: async () => cuerpo });
const gemini = texto => respuesta(200, { candidates: [{ content: { parts: [{ text: 'pensando', thought: true }, { text: texto }] } }], usageMetadata: { promptTokenCount: 900, candidatesTokenCount: 80 } });
const groq = texto => respuesta(200, { choices: [{ message: { content: texto } }], usage: { prompt_tokens: 700, completion_tokens: 60 } });

test('búsqueda: encuentra la sección de la ayuda que responde la pregunta', () => {
  const titulos = q => As.buscar(q, 4).map(t => t.titulo).join(' | ');
  assert.match(titulos('¿Cómo exporto un diagrama a Bizagi?'), /Diagramas/);
  assert.match(titulos('como instalo la app en el celular'), /instalarla/i);
  assert.match(titulos('cómo creo una etapa nueva'), /Procesos/);
  assert.match(titulos('como cambio mi contraseña'), /Cuenta y acceso/);
  assert.equal(As.buscar('   ¿?  ', 4).length, 0, 'sin palabras no hay resultados');
});

test('trocear: respeta los títulos, filtra secciones y parte lo largo', () => {
  const md = '# Doc\n\n## Uno\n' + '- línea de prueba larga\n'.repeat(120) + '\n## Dos\nTexto [con enlace](x.md) y `código`.\n## Tres\nOtro';
  const t = As.trocear(md, 'Prueba', ['Uno', 'Dos']);
  assert.ok(t.filter(x => x.titulo === 'Uno').length >= 2, 'la sección larga se parte');
  assert.ok(t.every(x => x.texto.length <= 1300));
  assert.deepEqual(t.find(x => x.titulo === 'Dos').texto, 'Texto con enlace y código.');
  assert.ok(!t.some(x => x.titulo === 'Tres'), 'solo las secciones pedidas');
});

test('depurar: solo quedan enlaces a pantallas de Kairoth, sin HTML ni encabezados', () => {
  const t = As.depurar('## Pasos\n1. Abre [Procesos](#procesos) y [esto](https://malo.example) <script>x</script>\n2. Ve a [Nada](#no-existe).');
  assert.equal(t, 'Pasos\n1. Abre [Procesos](#procesos) y esto x\n2. Ve a Nada.');
});

test('sin clave: responde con las secciones de la ayuda, sin llamar a nadie', async () => {
  let llamadas = 0;
  const r = await As.responder({ pregunta: '¿Cómo descargo el respaldo completo?', env: {}, fetcher: async () => { llamadas++; } });
  assert.equal(r.modo, 'local');
  assert.equal(r.motivo, 'sin-clave');
  assert.ok(r.secciones.length >= 1 && r.secciones.length <= 3);
  assert.equal(llamadas, 0);
});

test('Gemini gratuito: envía la pregunta con la ayuda elegida y nunca la clave de pago', async () => {
  const pedidos = [];
  const registro = [];
  const r = await As.responder({
    pregunta: '¿Cómo apruebo un documento?', pantalla: 'manuales',
    historial: [{ rol: 'persona', texto: 'hola' }, { rol: 'asistente', texto: 'Hola, ¿en qué te ayudo?' }, { rol: 'sistema', texto: 'ignorar' }],
    env: { GEMINI_API_KEY: 'gratis', GEMINI_PAID_API_KEY: 'pago', GROQ_API_KEY: '' },
    fetcher: async (url, o) => { pedidos.push({ url, o, cuerpo: JSON.parse(o.body) }); return gemini('1. Abre [Documentos](#manuales).\n2. Pulsa **Aprobar**.'); },
    registrar: async (...x) => { registro.push(x); }
  });
  assert.equal(r.modo, 'ia');
  assert.equal(r.proveedor, 'gemini');
  assert.equal(r.respuesta, '1. Abre [Documentos](#manuales).\n2. Pulsa **Aprobar**.', 'se descarta el razonamiento interno');
  assert.ok(r.fuentes.length >= 1);
  assert.equal(pedidos.length, 1);
  const p = pedidos[0];
  assert.match(p.url, /generativelanguage\.googleapis\.com\/v1beta\/models\/gemini-flash-lite-latest:generateContent$/);
  assert.equal(p.o.headers['x-goog-api-key'], 'gratis');
  assert.ok(!JSON.stringify(p).includes('pago'), 'la clave de pago no se usa');
  assert.match(p.cuerpo.systemInstruction.parts[0].text, /Secciones de ayuda de Kairoth/);
  assert.match(p.cuerpo.systemInstruction.parts[0].text, /pantalla «Documentos»/);
  assert.deepEqual(p.cuerpo.contents.map(c => c.role), ['user', 'model', 'user'], 'el historial válido, sin roles desconocidos');
  assert.equal(p.cuerpo.contents.at(-1).parts[0].text, '¿Cómo apruebo un documento?');
  assert.deepEqual(registro.map(x => [x[0], x[3]]), [['gemini', 'ok']]);
});

test('respaldo entre proveedores: si Gemini agota su cuota responde Groq; si ambos fallan, la ayuda local', async () => {
  const urls = [];
  const env = { GEMINI_API_KEY: 'g', GROQ_API_KEY: 'q' };
  const r = await As.responder({ pregunta: '¿Cómo creo un usuario?', env,
    fetcher: async url => { urls.push(url); return /groq/.test(url) ? groq('Ve a **Mi cuenta → Usuarios**.') : respuesta(429, {}); } });
  assert.equal(r.modo, 'ia');
  assert.equal(r.proveedor, 'groq');
  assert.equal(urls.length, 2);
  const groqPrimero = [];
  await As.responder({ pregunta: '¿Cómo creo un usuario?', env: { ...env, KAIROTH_AI_PROVIDER: 'groq' },
    fetcher: async (url, o) => { groqPrimero.push(JSON.parse(o.body)); return groq('Listo.'); } });
  assert.equal(groqPrimero.length, 1);
  assert.equal(groqPrimero[0].model, 'openai/gpt-oss-20b');
  assert.equal(groqPrimero[0].reasoning_effort, 'low');
  assert.equal(groqPrimero[0].messages[0].role, 'system');
  const caido = await As.responder({ pregunta: '¿Cómo creo un usuario?', env, fetcher: async () => { throw new Error('sin red'); } });
  assert.equal(caido.modo, 'local');
  assert.equal(caido.motivo, 'sin-respuesta');
});

test('clave rechazada: se guarda el motivo del proveedor y la app sabe que hay que revisar la clave', async () => {
  const registro = [];
  const r = await As.responder({ pregunta: '¿Cómo creo un usuario?', env: { GEMINI_API_KEY: 'g' },
    registrar: async (...x) => registro.push(x),
    fetcher: async () => respuesta(403, { error: { code: 403, message: 'la clave de prueba g no sirve', status: 'PERMISSION_DENIED', details: [{ reason: 'API_KEY_SERVICE_BLOCKED' }] } }) });
  assert.equal(r.modo, 'local');
  assert.equal(r.clave, 'rechazada');
  assert.deepEqual(registro.map(x => x[3]), ['403:API_KEY_SERVICE_BLOCKED'], 'solo el código, no el mensaje');
  const cuota = await As.responder({ pregunta: '¿Cómo creo un usuario?', env: { GEMINI_API_KEY: 'g' }, fetcher: async () => respuesta(429, {}) });
  assert.equal(cuota.clave, undefined, 'sin cuota no es culpa de la clave');
});

test('pregunta: se recorta y un modelo inválido en la configuración no se usa', async () => {
  let cuerpo;
  await As.responder({ pregunta: 'x'.repeat(2000), env: { GEMINI_API_KEY: 'g' }, fetcher: async (u, o) => { cuerpo = JSON.parse(o.body); return gemini('ok'); } });
  assert.equal(cuerpo.contents.at(-1).parts[0].text.length, As.MAX_PREGUNTA);
  let llamadas = 0;
  const r = await As.responder({ pregunta: 'respaldo', env: { GEMINI_API_KEY: 'g', GEMINI_ASISTENTE_MODEL: '../../otra?x=1' }, fetcher: async () => { llamadas++; } });
  assert.equal(llamadas, 0);
  assert.equal(r.modo, 'local');
});

test('API: exige sesión, informa si hay IA y frena las preguntas en exceso', async () => {
  await montar();
  const A = cargarApi();
  await sembrar(A, llamar, cookieDe);
  const api = require('../api/asistente');
  const cookie = cookieDe(await llamar(A.auth, { method: 'POST', body: { action: 'login', name: 'demo.lector', password: CLAVE } }));
  assert.ok(cookie);

  assert.equal((await llamar(api, { method: 'POST', body: { pregunta: '¿Cómo apruebo?' } })).statusCode, 401);

  const antes = { ...process.env }, fetchAntes = globalThis.fetch;
  try {
    delete process.env.GEMINI_API_KEY; delete process.env.GROQ_API_KEY;
    const sin = await llamar(api, { cookie });
    assert.deepEqual(sin.body, { ia: false, proveedor: null });
    const local = await llamar(api, { method: 'POST', cookie, body: { pregunta: '¿Cómo hago un respaldo?' } });
    assert.equal(local.statusCode, 200);
    assert.equal(local.body.modo, 'local');
    assert.equal((await llamar(api, { method: 'POST', cookie, body: { pregunta: 'a' } })).statusCode, 400);
    assert.equal((await llamar(api, { method: 'POST', cookie, body: { pregunta: 'a'.repeat(501) } })).statusCode, 400);

    process.env.GEMINI_API_KEY = 'gratis';
    assert.deepEqual((await llamar(api, { cookie })).body, { ia: true, proveedor: 'gemini' });
    process.env.KAIROTH_ASISTENTE = '0';
    assert.deepEqual((await llamar(api, { cookie })).body, { ia: false, proveedor: null }, 'se puede apagar la IA externa');
    delete process.env.KAIROTH_ASISTENTE;

    let llamadas = 0;
    globalThis.fetch = async () => { llamadas++; return gemini('Abre [Respaldo](#respaldo).'); };
    const ok = await llamar(api, { method: 'POST', cookie, body: { pregunta: '¿Cómo hago un respaldo?', pantalla: 'inicio' } });
    assert.equal(ok.statusCode, 200);
    assert.equal(ok.body.modo, 'ia');
    assert.equal(ok.body.respuesta, 'Abre [Respaldo](#respaldo).');
    let ultimo;
    for (let i = 0; i < 30; i++) ultimo = await llamar(api, { method: 'POST', cookie, body: { pregunta: '¿Cómo hago un respaldo?' } });
    assert.equal(ultimo.statusCode, 429, 'más de 30 preguntas por hora');
    assert.equal(llamadas, 30);
  } finally {
    for (const k of ['GEMINI_API_KEY', 'GROQ_API_KEY', 'KAIROTH_ASISTENTE']) { if (k in antes) process.env[k] = antes[k]; else delete process.env[k]; }
    globalThis.fetch = fetchAntes;
  }
});
