/* Endurecimiento de la API (auditoría técnica, docs/AUDITORIA_TECNICA.md), contra un Postgres real (PGlite) con los
   datos ficticios de scripts/semilla.js: pedidos de otro sitio, tope de intentos por cuenta desde muchas redes, tipo real
   de los archivos, quien debe cambiar su clave no administra, filtros del registro y lectura de cambios en un solo viaje. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { montar, cargarApi, llamar, cookieDe } = require('./_db');
const { sembrar, CLAVE } = require('../scripts/semilla');

let A, sql, C = {};
const entrar = async (name, headers = {}) => llamar(A.auth, { method: 'POST', headers, body: { action: 'login', name, password: CLAVE } });

test('preparar: datos ficticios', async () => {
  ({ sql } = await montar());
  A = cargarApi();
  await sembrar(A, llamar, cookieDe);
  for (const n of ['demo.admin', 'demo.editor', 'demo.lector']) C[n] = cookieDe(await entrar(n));
  assert.ok(C['demo.admin'] && C['demo.editor']);
});

test('origen: un pedido que escribe desde otro sitio no usa la sesión; desde el propio sitio sí', async () => {
  const L = A.L;
  const r = (method, headers) => ({ method, headers: { host: 'www.kairoth.online', ...headers } });
  assert.equal(L.origenAjeno(r('POST', { origin: 'https://evil.example' })), true);
  assert.equal(L.origenAjeno(r('POST', { origin: 'null' })), true);
  assert.equal(L.origenAjeno(r('POST', { 'sec-fetch-site': 'cross-site' })), true);
  assert.equal(L.origenAjeno(r('POST', { origin: 'https://www.kairoth.online' })), false);
  assert.equal(L.origenAjeno(r('POST', { origin: 'https://www.kairoth.online', 'x-forwarded-host': 'www.kairoth.online' })), false);
  assert.equal(L.origenAjeno(r('POST', {})), false, 'sin cabeceras (servidor a servidor) sigue igual');
  assert.equal(L.origenAjeno(r('GET', { origin: 'https://evil.example' })), false, 'leer no cambia nada');

  const datos = { titulo: 'Intento desde otro sitio', estado: 'Borrador', pasos: [] };
  const ajeno = await llamar(A.db, { method: 'POST', cookie: C['demo.editor'], headers: { origin: 'https://evil.example' }, body: { path: 'poev/POEV-CSRF-001', op: 'set', data: datos } });
  assert.equal(ajeno.statusCode, 401);
  assert.equal((await sql`select 1 from docs where id = 'POEV-CSRF-001'`).length, 0, 'no se escribió nada');
  const propio = await llamar(A.db, { method: 'POST', cookie: C['demo.editor'], headers: { origin: 'https://kairoth.test' }, body: { path: 'poev/POEV-CSRF-001', op: 'set', data: datos } });
  assert.equal(propio.statusCode, 200, JSON.stringify(propio.body));
  const login = await llamar(A.auth, { method: 'POST', headers: { origin: 'https://evil.example' }, body: { action: 'login', name: 'demo.lector', password: CLAVE } });
  assert.equal(login.statusCode, 403, 'tampoco se puede iniciar sesión desde otro sitio');
});

test('intentos repartidos entre muchas redes: la cuenta se bloquea a los 30 fallos, sin afectar a otras cuentas', async () => {
  let ultimo;
  for (let i = 0; i < 30; i++) {
    ultimo = await llamar(A.auth, { method: 'POST', headers: { 'x-forwarded-for': '203.0.113.' + (i + 1) }, body: { action: 'login', name: 'demo.lector', password: 'equivocada-' + i } });
    if (i < 29) assert.equal(ultimo.statusCode, 401, 'intento ' + (i + 1));
  }
  assert.equal(ultimo.statusCode, 429, 'el 30.º fallo bloquea la cuenta');
  const correcta = await entrar('demo.lector', { 'x-forwarded-for': '198.51.100.7' });
  assert.equal(correcta.statusCode, 429, 'mientras dura el bloqueo ni la clave correcta entra');
  assert.equal((await entrar('demo.editor', { 'x-forwarded-for': '198.51.100.7' })).statusCode, 200, 'otra cuenta entra normal');
  const [a] = await sql`select info from audit where op = 'login_fallido' and info->>'cuentaBloqueada' = 'true'`;
  assert.ok(a, 'el bloqueo queda en la auditoría');
  // el supervisor restablece la clave: la nueva entra de inmediato, desde cualquier red
  const nueva = 'Clave-Nueva-Restablecida-2026';
  const rs = await llamar(A.auth, { method: 'POST', cookie: C['demo.admin'], body: { action: 'reset', name: 'demo.lector', password: nueva, cambiar: false } });
  assert.equal(rs.statusCode, 200, JSON.stringify(rs.body));
  assert.equal((await sql`select 1 from auth_fail where k = 'c:demo.lector'`).length, 0, 'restablecer quita el bloqueo de la cuenta');
  const tras = await llamar(A.auth, { method: 'POST', headers: { 'x-forwarded-for': '198.51.100.8' }, body: { action: 'login', name: 'demo.lector', password: nueva } });
  assert.equal(tras.statusCode, 200, 'con la clave restablecida entra aunque la cuenta estaba bloqueada');
  await sql`update users set pw = ${A.L.hashPw(CLAVE)}, sv = sv + 1 where name = 'demo.lector'`;
  // sin restablecer, el bloqueo vence solo
  for (let i = 0; i < 30; i++) await llamar(A.auth, { method: 'POST', headers: { 'x-forwarded-for': '203.0.114.' + (i + 1) }, body: { action: 'login', name: 'demo.lector', password: 'otra-' + i } });
  assert.equal((await entrar('demo.lector', { 'x-forwarded-for': '198.51.100.9' })).statusCode, 429);
  await sql`update auth_fail set until = now() - interval '1 minute' where k = 'c:demo.lector'`;
  assert.equal((await entrar('demo.lector', { 'x-forwarded-for': '198.51.100.7' })).statusCode, 200, 'al vencer, vuelve a entrar');
});

test('archivos: una «imagen» o «PDF» que no lo es se guarda como binario y se descarga, nunca se muestra', async () => {
  const subir = (ct, raw) => llamar(A.blob, { method: 'POST', cookie: C['demo.editor'], headers: { 'content-type': ct }, raw });
  const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(32)]);
  const casos = [
    ['image/png', png, 'image/png'],
    ['image/png', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'), 'application/octet-stream'],
    ['image/jpeg', Buffer.from('<html><script>alert(1)</script></html>'), 'application/octet-stream'],
    ['image/jpeg', Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0]), 'image/jpeg'],
    ['application/pdf', Buffer.from('%PDF-1.4\n%fin'), 'application/pdf'],
    ['application/pdf', Buffer.from('<html>no soy un pdf</html>'), 'application/octet-stream'],
    ['text/csv', Buffer.from('a;b\n1;2'), 'text/csv']
  ];
  for (const [ct, raw, esperado] of casos) {
    const r = await subir(ct, raw);
    assert.equal(r.statusCode, 200, JSON.stringify(r.body));
    const [b] = await sql`select mime from blobs where id = ${r.body.id}`;
    assert.equal(b.mime, esperado, ct + ' → ' + esperado);
    if (esperado === 'application/octet-stream') {
      const g = await llamar(A.blob, { method: 'GET', cookie: C['demo.editor'], query: { id: r.body.id } });
      assert.equal(g.headers['content-disposition'], 'attachment');
      assert.equal(g.headers['content-security-policy'], 'sandbox');
    }
  }
});

test('quien debe cambiar su contraseña no administra usuarios ni registra evaluaciones', async () => {
  await sql`update users set cambiar = true where name = 'demo.admin'`;
  const lista = await llamar(A.auth, { method: 'POST', cookie: C['demo.admin'], body: { action: 'list' } });
  assert.equal(lista.statusCode, 403);
  const crear = await llamar(A.auth, { method: 'POST', cookie: C['demo.admin'], body: { action: 'create', name: 'nuevo.usuario', password: 'Frase-larga-2026', role: 'editor' } });
  assert.equal(crear.statusCode, 403);
  const ev = await llamar(A.equipo, { method: 'POST', cookie: C['demo.admin'], body: { action: 'evaluar', usr: 'demo.editor', notas: { calidad: 4 } } });
  assert.equal(ev.statusCode, 403);
  await sql`update users set cambiar = false where name = 'demo.admin'`;
  assert.equal((await llamar(A.auth, { method: 'POST', cookie: C['demo.admin'], body: { action: 'list' } })).statusCode, 200);
});

test('registro de auditoría: fechas inválidas se ignoran y % o _ se buscan como texto', async () => {
  const q = query => llamar(A.audit, { method: 'GET', cookie: C['demo.admin'], query });
  const mala = await q({ desde: 'no-es-fecha', hasta: '2026-13-45' });
  assert.equal(mala.statusCode, 200, 'antes respondía 500');
  assert.ok(mala.body.rows.length > 0);
  assert.equal((await q({ q: '%' })).body.rows.length, 0, '«%» ya no calza con todo');
  assert.ok((await q({ q: 'demo' })).body.rows.length > 0);
});

test('sin AUTH_SECRET no se emiten sesiones inservibles: se responde 503 con el motivo', async () => {
  const antes = process.env.AUTH_SECRET;
  delete process.env.AUTH_SECRET;
  const B = cargarApi();
  try {
    const r = await llamar(B.auth, { method: 'POST', headers: { 'x-forwarded-for': '192.0.2.50' }, body: { action: 'login', name: 'demo.editor', password: CLAVE } });
    assert.equal(r.statusCode, 503);
    assert.match(r.body.error, /AUTH_SECRET/);
    assert.equal(r.headers['set-cookie'], undefined);
  } finally { process.env.AUTH_SECRET = antes; A = cargarApi() }
});

test('lectura incremental: trae lo cambiado y lo borrado desde la última consulta', async () => {
  const leer = since => llamar(A.db, { method: 'GET', cookie: C['demo.editor'], query: { cols: 'poev,etapas', ...(since ? { since: String(since) } : {}) } });
  const full = await leer();
  assert.equal(full.statusCode, 200);
  assert.equal(full.body.full, true);
  assert.ok(Object.keys(full.body.d.poev).length > 3);
  const t = full.body.t + 20000; // fuera del solape de 15 s
  const nada = await leer(t);
  assert.equal(nada.body.full, false);
  assert.deepEqual(nada.body.d.poev, {});
  await llamar(A.db, { method: 'POST', cookie: C['demo.editor'], body: { path: 'poev/POEV-CSRF-001', op: 'delete' } });
  const desp = await leer(full.body.t);
  assert.deepEqual(desp.body.del.poev, ['POEV-CSRF-001']);
});

test('salud: responde sin sesión, sin datos de empresas y sin caché', async () => {
  const r = await llamar(A.salud, { method: 'GET' });
  assert.equal(r.statusCode, 200);
  assert.equal(r.body.ok, true);
  assert.equal(r.body.base, 'ok');
  assert.deepEqual(Object.keys(r.body).sort(), ['base', 'ms', 'ok', 'version']);
  assert.equal(r.headers['cache-control'], 'no-store');
  assert.equal((await llamar(A.salud, { method: 'POST' })).statusCode, 405);
});
