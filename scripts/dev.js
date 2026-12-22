#!/usr/bin/env node
/* Servidor local de desarrollo: la app de public/ y las funciones de api/ con un Postgres EN MEMORIA (PGlite) y datos
   ficticios (scripts/semilla.js). No usa Neon, no lee DATABASE_URL, no envía nada a la Supersuite ni a terceros:
   al cerrar el proceso, todo se pierde.

   Uso:  npm run dev            → http://localhost:5173
         npm run dev -- --rubros → además, una organización de demostración por rubro (usuario <rubro>.admin)
         PORT=8080 npm run dev
   Usuarios y contraseña: ver el comentario de scripts/semilla.js. */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { montar, cargarApi, llamar, cookieDe } = require('../test/_db');
const { sembrar, sembrarRubros, CLAVE } = require('./semilla');
const { migrar } = require('../lib/multirubro/migraciones');
const { paquete, consultasSemilla } = require('../lib/multirubro/paquetes');
const { crearDAF } = require('../test/fixtures/daf');

const RAIZ = path.join(__dirname, '..', 'public');
const VERCEL = require('../vercel.json');
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.apk': 'application/vnd.android.package-archive', '.webmanifest': 'application/manifest+json', '.json': 'application/json', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' };
const CABECERAS = (VERCEL.headers.find(x => x.source === '/(.*)') || { headers: [] }).headers.filter(h => h.key !== 'Strict-Transport-Security');

/* la misma forma de pedido y respuesta que las funciones de Vercel */
function adaptar(res) {
  res.status = n => { res.statusCode = n; return res };
  res.json = o => { if (!res.getHeader('Content-Type')) res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.end(JSON.stringify(o)); return res };
  res.send = b => { res.end(b); return res };
  return res;
}
async function leer(req) { const ch = []; for await (const c of req) ch.push(c); return Buffer.concat(ch) }

async function iniciar({ puerto = Number(process.env.PORT) || 5173, semilla = true, silencioso = false, multirubro = process.argv.includes('--multirubro'), rubros = process.argv.includes('--rubros') } = {}) {
  delete process.env.DATABASE_URL; delete process.env.SUPERSUITE_URL; delete process.env.SUPERSUITE_KEY;
  const { sql, db } = await montar();
  const A = cargarApi();
  if (semilla) await sembrar(A, llamar, cookieDe);
  if (multirubro) {
    await A.L.ensure();
    await migrar(sql,'up');
    const id='demo-municipal';
    await sql`insert into empresas(id,nombre) values(${id},'Municipio de prueba')`;
    for (const [nombre,rol] of [['daf.admin','admin'],['daf.editor','editor'],['daf.validador','validador']]) {
      await sql`insert into users(emp,name,pw,role) values(${id},${nombre},${A.L.hashPw(CLAVE)},${rol})`;
    }
    await sql.transaction(consultasSemilla(sql,id,paquete('municipal')));
  }
  if (rubros) await sembrarRubros(A, sql); // una organización por paquete: alimentos.admin, clinico.admin…
  const RUTAS = { '/api/supervision': require('../api/supervision'), '/api/multirubro': require('../api/multirubro'), '/api/auth': A.auth, '/api/db': A.db, '/api/audit': A.audit, '/api/blob': A.blob, '/api/supersuite/ordenes': A.ordenes, '/api/revision': A.revision, '/api/equipo': A.equipo, '/api/salud': require('../api/salud'), '/api/v1': require('../api/v1'), '/api/asistente': require('../api/asistente') };

  const srv = http.createServer(async (req, res) => {
    try {
      const u = new URL(req.url, 'http://localhost');
      let p = u.pathname;
      if (multirubro && p==='/muestra-daf.docx' && req.method==='GET') {
        res.setHeader('Content-Type','application/vnd.openxmlformats-officedocument.wordprocessingml.document');
        res.setHeader('Content-Disposition','attachment; filename="muestra-daf.docx"');
        return res.end(await crearDAF());
      }
      const bl = /^\/_blob\/(?:([^/]+)\/)?([^/]+)$/.exec(p);
      if (bl) { p = '/api/blob'; u.searchParams.set('id', decodeURIComponent(bl[2])); if (bl[1]) u.searchParams.set('e', decodeURIComponent(bl[1])); }
      if (RUTAS[p]) {
        const raw = await leer(req);
        const q = Object.fromEntries(u.searchParams);
        let body;
        if (/json/.test(req.headers['content-type'] || '') && raw.length) { try { body = JSON.parse(raw.toString()) } catch { body = undefined } }
        const r2 = { method: req.method, url: req.url, query: q, headers: { ...req.headers, 'x-forwarded-for': '127.0.0.1' }, body, async *[Symbol.asyncIterator]() { if (raw.length) yield raw } };
        return await RUTAS[p](r2, adaptar(res));
      }
      if (req.method !== 'GET' && req.method !== 'HEAD') { res.statusCode = 405; return res.end() }
      let f = path.normalize(path.join(RAIZ, p === '/' ? 'index.html' : decodeURIComponent(p)));
      // una carpeta con su propio index.html (la app del celular en /movil/) se sirve como en Vercel
      if (f.startsWith(RAIZ) && fs.existsSync(f) && fs.statSync(f).isDirectory() && fs.existsSync(path.join(f, 'index.html'))) f = path.join(f, 'index.html');
      if (!f.startsWith(RAIZ) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(RAIZ, 'index.html');
      for (const h of CABECERAS) res.setHeader(h.key, h.value);
      res.setHeader('Content-Type', TIPOS[path.extname(f)] || 'application/octet-stream');
      res.setHeader('Cache-Control', 'no-store');
      fs.createReadStream(f).pipe(res);
    } catch (e) { console.error(e); if (!res.headersSent) { res.statusCode = 500; res.end('Error del servidor local') } }
  });
  await new Promise(ok => srv.listen(puerto, '127.0.0.1', ok));
  const url = 'http://localhost:' + srv.address().port;
  if (!silencioso) console.log(`Kairoth local en ${url}\nBase en memoria con datos ficticios. Contraseña de todos los usuarios: ${CLAVE}\nUsuarios: demo.admin, demo.editor, demo.lector · vacia.admin · ver.admin, ver.aprobador, ver.editor · eq.supervisora, eq.ana, eq.bruno${multirubro?' · daf.admin, daf.editor, daf.validador':''}`);
  return { url, srv, A, cerrar: async () => { await new Promise(ok => srv.close(ok)); await db.close(); } };
}

if (require.main === module) iniciar().catch(e => { console.error(e); process.exit(1) });
module.exports = { iniciar };
