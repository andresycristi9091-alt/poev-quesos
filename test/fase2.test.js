/* Fase 2 (hoja de ruta de docs/ANALISIS_MULTIRUBRO.md): plataforma para organizaciones de cualquier tamaño.
   Datos ficticios. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { montar, cargarApi } = require('./_db');
const { migrar } = require('../lib/multirubro/migraciones');
const P = require('../lib/multirubro/paquetes');
const { norm } = require('../lib/multirubro/interpretar');

test('rubro con puntaje: gana el que suma más, un empate no se adivina y el genérico solo si no hay otro', () => {
  assert.equal(P.reglaRubro(norm('Compra Ágil desde la oficina')), 'municipal', '«compra agil» (2) pesa más que «oficina» (1)');
  assert.equal(P.reglaRubro(norm('Mantención de la máquina de la oficina')), null, 'manufactura y servicios empatan: la persona elige');
  assert.equal(P.reglaRubro(norm('Control de registros del inventario')), 'logistica', 'el genérico cede ante un rubro con señales');
  assert.equal(P.reglaRubro(norm('Control de registros')), 'generico');
  assert.equal(P.reglaRubro(norm('Revisión de superoficinas')), null, 'la señal cuenta al comienzo de una palabra, no dentro');
  assert.equal(P.reglaRubro(norm('Pasteurización de leche')), 'alimentos', 'un prefijo como «pasteur» sigue valiendo');
  const r = P.puntajes(norm('Licitación y trato directo en la unidad municipal'));
  assert.equal(r[0].id, 'municipal');
  assert.deepEqual(r[0].senales.sort(), ['licitacion', 'trato directo', 'unidad municipal']);
  assert.equal(r[0].puntaje, 5);
});

test('versión nueva de un paquete: llega lo nuevo, se conserva lo de la organización y queda en el historial', async t => {
  const { db, sql } = await montar();
  t.after(() => db.close());
  await cargarApi().L.ensure();
  await migrar(sql, 'up');
  await sql`insert into empresas(id,nombre) values('org','Organización ficticia')`;
  const p = P.paquete('alimentos');
  await sql.transaction(P.consultasSemilla(sql, 'org', p));
  assert.deepEqual(await P.actualizarPaquetes(sql, 'org'), [], 'recién instalado: nada que actualizar');

  // la organización está en una versión anterior que no traía la etapa CAL ni el tipo LYM, y ya ajustó lo suyo
  await sql`update mr_paquetes set version=0 where emp='org'`;
  // reactivar el paquete no sube la versión a escondidas (antes quedaba en la nueva sin aplicar nada)
  await sql.transaction(P.consultasSemilla(sql, 'org', p));
  assert.equal((await sql`select version from mr_paquetes where emp='org'`)[0].version, 0);
  await sql`delete from mr_catalogos where emp='org' and clase='etapa' and codigo='CAL'`;
  await sql`delete from docs where emp='org' and col='etapas' and id='CAL'`;
  await sql`update docs set data=jsonb_set(data,'{nombre}','"Recepción (nombre propio)"') where emp='org' and col='etapas' and id='REC'`;
  await sql`update docs set data=jsonb_set(data,'{tipos}',(select jsonb_agg(x) from jsonb_array_elements(data->'tipos') x where x->>'id'<>'LYM')) where emp='org' and col='config' and id='listas'`;
  await sql`update docs set data=data||'{"version":0,"vocabulario":{},"terminos":{"magnitudes":[],"unidades":[]},"propio":{"Equipos":"Equipos de la planta"},"politica":{"pcc":false,"epp":true,"segbad":true},"menuOcultar":["fuentes"]}'::jsonb where emp='org' and col='config' and id='rubro'`;

  const [r] = await P.actualizarPaquetes(sql, 'org');
  assert.equal(r.rubro, 'alimentos');
  assert.deepEqual([r.de, r.a], [0, p.version]);
  assert.ok(r.catalogos >= 1, 'la etapa CAL vuelve al catálogo');
  assert.deepEqual(r.tipos, ['LYM']);
  assert.equal(r.rubroPrincipal, true);
  const doc = async (col, id) => (await sql`select data from docs where emp='org' and col=${col} and id=${id}`)[0]?.data;
  assert.equal((await doc('etapas', 'CAL')).tipo, 'apoyo');
  assert.equal((await doc('etapas', 'REC')).nombre, 'Recepción (nombre propio)', 'lo que la organización renombró no se toca');
  assert.ok((await doc('config', 'listas')).tipos.some(x => x.id === 'LYM'));
  const rub = await doc('config', 'rubro');
  assert.equal(rub.version, p.version);
  assert.deepEqual(rub.terminos, p.terminos, 'los términos del paquete se actualizan');
  assert.deepEqual(rub.propio, { Equipos: 'Equipos de la planta' }, 'las palabras propias se conservan');
  assert.deepEqual(rub.politica, { pcc: false, epp: true, segbad: true }, 'la política que decidió la organización se conserva');
  assert.deepEqual(rub.menuOcultar, ['fuentes']);
  assert.equal((await sql`select version from mr_paquetes where emp='org'`)[0].version, p.version);
  const h = await P.historialPaquetes(sql, 'org');
  assert.equal(h.length, 1);
  assert.deepEqual([h[0].rubro, h[0].de, h[0].a], ['alimentos', 0, p.version]);
  assert.deepEqual(await P.actualizarPaquetes(sql, 'org'), [], 'una sola vez');
});

test('planes: cada plan trae su cupo; sin plan sigue el techo de siempre', async t => {
  const { db, sql } = await montar();
  t.after(() => db.close());
  const SECRETO = 'secreto-fase2-'.repeat(3);
  process.env.SUPERSUITE_WEBHOOK_SECRET = SECRETO;
  delete process.env.SUPERSUITE_URL; delete process.env.SUPERSUITE_KEY;
  t.after(() => { delete process.env.SUPERSUITE_WEBHOOK_SECRET });
  const A = cargarApi();
  await A.L.ensure();
  const { firmar } = require('../scripts/orden');
  const { llamar } = require('./_db');
  let n = 0;
  const orden = async (tipo, datos, clienteId = null) => {
    const cuerpo = JSON.stringify({ id: 'f2-' + (++n), tipo, clienteId, datos, creadaEn: new Date().toISOString(), intento: 1 });
    return (await llamar(A.ordenes, { method: 'POST', raw: cuerpo, headers: { 'content-type': 'application/json', 'x-supersuite-firma': firmar(SECRETO, cuerpo) } })).body;
  };
  const r = await orden('empresa.crear', { razonSocial: 'Clínica Ficticia', adminUsuario: 'clinica.admin', plan: 'equipo' });
  assert.equal(r.ok, true, r.mensaje);
  const emp = r.datos.empresaId;
  assert.deepEqual(await A.L.accesos(emp), { usados: 1, max: 25, plan: 'Equipo' }, 'sin usuariosMax, el cupo del plan');
  assert.match((await orden('empresa.crear', { razonSocial: 'Otra', adminUsuario: 'otra.admin', plan: 'equipo', usuariosMax: 30 })).mensaje, /Equipo permite como máximo 25/);
  assert.match((await orden('empresa.crear', { razonSocial: 'Otra', adminUsuario: 'otra.admin', usuariosMax: 5 })).mensaje, /sin plan/, 'sin plan, el techo de KAIROTH_MAX_ACCESOS');
  assert.match((await orden('empresa.crear', { razonSocial: 'Otra', adminUsuario: 'otra.admin', plan: 'oro' })).mensaje, /plan no válido/);
  const sube = await orden('limites.ajustar', { plan: 'organizacion', usuariosMax: 120 }, emp);
  assert.equal(sube.ok, true, sube.mensaje);
  assert.deepEqual(await A.L.accesos(emp), { usados: 1, max: 120, plan: 'Organización' });
  assert.equal((await orden('limites.ajustar', { usuariosMax: 200 }, emp)).ok, true, 'sin plan en la orden, vale el plan que ya tiene');
  assert.match((await orden('limites.ajustar', { usuariosMax: 300 }, emp)).mensaje, /Organización permite como máximo 250/);
  assert.equal((await orden('planes.listar', {})).datos.planes.corporativo.accesos, 5000);
  assert.equal((await sql`select plan from empresas where id=${emp}`)[0].plan, 'organizacion');
});

test('sincronización: carga completa por páginas, borrados desde tombstones (con audit purgada) y recarga si el cliente está muy atrasado', async t => {
  const { db, sql } = await montar();
  t.after(() => db.close());
  const A = cargarApi();
  const { llamar, cookieDe } = require('./_db');
  const { sembrar, CLAVE } = require('../scripts/semilla');
  await sembrar(A, llamar, cookieDe);
  const c = cookieDe(await llamar(A.auth, { method: 'POST', body: { action: 'login', name: 'demo.admin', password: CLAVE } }));
  const get = query => llamar(A.db, { cookie: c, query: { cols: 'maquinas', ...query } });
  const post = body => llamar(A.db, { method: 'POST', cookie: c, body });
  for (let i = 1; i <= 5; i++) assert.equal((await post({ path: 'maquinas/MQ-P' + i, op: 'set', data: { nombre: 'Máquina ' + i } })).statusCode, 200);

  const todo = await get({});
  assert.equal(todo.body.sig, undefined, 'sin «n», todo de una vez (como antes)');
  const total = Object.keys(todo.body.d.maquinas).length;
  assert.ok(total >= 5);
  const vistos = [], ts = [];
  let r = await get({ n: '2' });
  for (let k = 0; k < 20; k++) {
    assert.equal(r.statusCode, 200);
    assert.ok(Object.keys(r.body.d.maquinas).length <= 2);
    vistos.push(...Object.keys(r.body.d.maquinas)); ts.push(r.body.t);
    if (!r.body.sig) break;
    r = await get({ n: '2', pag: r.body.sig });
  }
  assert.deepEqual(vistos.sort(), Object.keys(todo.body.d.maquinas).sort(), 'las páginas traen todo, sin repetir');

  const t0 = todo.body.t;
  assert.equal((await post({ path: 'maquinas/MQ-P2', op: 'delete' })).statusCode, 200);
  await sql`delete from audit`; // la auditoría se puede purgar: los borrados no dependen de ella
  const inc = await get({ since: String(t0) });
  assert.deepEqual(inc.body.del.maquinas, ['MQ-P2']);
  assert.equal((await sql`select count(*)::int n from tombstones where col='maquinas' and id='MQ-P2'`)[0].n, 1);

  // volver a crear el mismo código: aparece como cambio, no como borrado
  await post({ path: 'maquinas/MQ-P2', op: 'set', data: { nombre: 'De nuevo' } });
  const otra = await get({ since: String(t0) });
  assert.equal(otra.body.d.maquinas['MQ-P2'].nombre, 'De nuevo');
  assert.equal((otra.body.del.maquinas || []).includes('MQ-P2'), false);

  assert.deepEqual((await get({ since: '1000' })).body, { reset: true }, 'más atrasado que las marcas que se guardan: recargar todo');
});

test('membresías: una cuenta entra con su correo, se une a otra empresa con un enlace y cambia de empresa con su rol de cada una', async t => {
  const { db, sql } = await montar();
  t.after(() => db.close());
  const { llamar, cookieDe } = require('./_db');
  const A = cargarApi();
  await A.L.ensure();
  const CL = 'Clave-de-prueba-77';
  await sql`insert into empresas(id,nombre,max_usuarios) values('ea','Empresa A ficticia',5),('eb','Empresa B ficticia',3)`;
  for (const [emp, name, role, correo] of [['ea', 'ana.ruiz', 'editor', 'ana@ejemplo.test'], ['ea', 'a.jefe', 'admin', null], ['eb', 'b.jefe', 'admin', null]])
    await sql`insert into users(emp,name,pw,role,correo) values(${emp},${name},${A.L.hashPw(CL)},${role},${correo})`;
  const entra = async (name, ip = '10.1.0.1') => llamar(A.auth, { method: 'POST', headers: { 'x-forwarded-for': ip }, body: { action: 'login', name, password: CL } });
  const post = (cookie, body) => llamar(A.auth, { method: 'POST', cookie, body });
  const yo = async cookie => (await llamar(A.auth, { method: 'GET', cookie })).body.user;

  // entra con su correo (sin importar mayúsculas) y la respuesta trae su nombre de usuario
  const l = await entra('ANA@ejemplo.test');
  assert.equal(l.statusCode, 200); assert.equal(l.body.name, 'ana.ruiz');
  const cA = cookieDe(l);
  assert.equal((await yo(cA)).empresa.id, 'ea');

  // el supervisor de B la invita como aprobadora; el enlace sirve una sola vez
  const cB = cookieDe(await entra('b.jefe', '10.1.0.2'));
  const inv = await post(cB, { action: 'invitar', role: 'aprobador', nota: 'Ana (calidad)' });
  assert.equal(inv.statusCode, 200);
  const token = /#unirse=([A-Za-z0-9_-]+)$/.exec(inv.body.enlace)[1];
  assert.equal(inv.body.invitaciones.length, 1);
  const info = await post(cA, { action: 'unirse_info', token });
  assert.deepEqual(info.body, { empresa: 'Empresa B ficticia', rol: 'aprobador', cuenta: 'ana.ruiz' });
  assert.equal((await post(cA, { action: 'unirse', token })).statusCode, 200);
  assert.equal((await post(cA, { action: 'unirse', token })).statusCode, 400, 'el enlace ya se usó');
  assert.equal((await sql`select count(*)::int n from invitaciones`)[0].n, 0);

  const emps = (await yo(cA)).empresas;
  assert.deepEqual(emps.map(e => [e.id, e.rol, e.propia, e.actual]), [['ea', 'editor', true, true], ['eb', 'aprobador', false, false]]);

  // cambia a B: ahí es aprobadora y ve los datos de B, no los de A
  await sql`insert into docs(emp,col,id,data) values('ea','poev','SOLO-A','{"t":"a"}'),('eb','poev','SOLO-B','{"t":"b"}')`;
  const cambio = await post(cA, { action: 'entrar_empresa', emp: 'eb' });
  assert.equal(cambio.statusCode, 200);
  const cAB = cookieDe(cambio);
  const u = await yo(cAB);
  assert.equal(u.empresa.id, 'eb'); assert.equal(u.role, 'aprobador'); assert.equal(u.name, 'ana.ruiz');
  const datos = await llamar(A.db, { method: 'GET', cookie: cAB, query: { cols: 'poev' } });
  assert.deepEqual(Object.keys(datos.body.d.poev), ['SOLO-B']);
  assert.equal((await post(cAB, { action: 'entrar_empresa', emp: 'zz' })).statusCode, 404, 'no se entra a una empresa ajena');

  // el supervisor de B la ve como miembro externo; no puede tocar su contraseña ni su correo
  const lista = (await post(cB, { action: 'list' })).body;
  const ana = lista.users.find(x => x.name === 'ana.ruiz');
  assert.equal(ana.externo, true); assert.equal(ana.correo, 'ana@ejemplo.test');
  assert.deepEqual(lista.accesos, { usados: 2, max: 3 });
  assert.match((await post(cB, { action: 'reset', name: 'ana.ruiz', password: 'Otra-clave-segura-9' })).body.error, /otra empresa/);
  assert.match((await post(cB, { action: 'correo', name: 'ana.ruiz', correo: 'x@ejemplo.test' })).body.error, /otra empresa/);

  // la contraseña es de la cuenta: cambiarla desde B cierra la sesión que tenía abierta en A
  const pw = await post(cAB, { action: 'password', actual: CL, password: 'Nueva-clave-segura-5' });
  assert.equal(pw.statusCode, 200);
  assert.equal(await yo(cA), null);
  assert.equal((await yo(cookieDe(pw))).empresa.id, 'eb', 'la sesión renovada sigue en B');
  // al volver a entrar, retoma la última empresa en que trabajó
  const l2 = await llamar(A.auth, { method: 'POST', headers: { 'x-forwarded-for': '10.1.0.3' }, body: { action: 'login', name: 'ana.ruiz', password: 'Nueva-clave-segura-5' } });
  assert.equal((await yo(cookieDe(l2))).empresa.id, 'eb');

  // el correo es único y no puede ser el nombre de otra cuenta
  const cJ = cookieDe(await entra('a.jefe', '10.1.0.4'));
  assert.match((await post(cJ, { action: 'create', name: 'luis', password: 'Clave-luis-segura-1', correo: 'ana@ejemplo.test' })).body.error, /ya lo usa/);
  assert.match((await post(cJ, { action: 'mi_correo', correo: 'b.jefe', actual: CL })).body.error, /no parece válido/);
  assert.equal((await post(cJ, { action: 'mi_correo', correo: 'jefe@ejemplo.test', actual: CL })).statusCode, 200);
  assert.equal((await entra('jefe@ejemplo.test', '10.1.0.5')).body.name, 'a.jefe');

  // cupo: B está llena (2 de 2) y no puede invitar a nadie más
  await sql`update empresas set max_usuarios=2 where id='eb'`;
  assert.equal((await post(cB, { action: 'invitar', role: 'editor' })).statusCode, 403);

  // quitarla de B borra solo la membresía: su cuenta sigue en A y su sesión en B deja de servir
  const cAB2 = cookieDe(l2);
  const bo = await post(cB, { action: 'delete', name: 'ana.ruiz' });
  assert.equal(bo.statusCode, 200);
  assert.equal(await yo(cAB2), null);
  assert.equal((await sql`select count(*)::int n from users where name='ana.ruiz'`)[0].n, 1);
  const l3 = await llamar(A.auth, { method: 'POST', headers: { 'x-forwarded-for': '10.1.0.6' }, body: { action: 'login', name: 'ana@ejemplo.test', password: 'Nueva-clave-segura-5' } });
  assert.equal((await yo(cookieDe(l3))).empresa.id, 'ea', 'sin la membresía vuelve a su empresa');
});

test('perfiles y unidades: un perfil solo recorta su rol base, y quien tiene unidad ve y escribe solo su rama', async t => {
  const { db, sql } = await montar();
  t.after(() => db.close());
  const { llamar, cookieDe } = require('./_db');
  const Perm = require('../public/permisos');
  const A = cargarApi();
  await A.L.ensure();
  const CL = 'Clave-de-prueba-77';
  await sql`insert into empresas(id,nombre,max_usuarios) values('eo','Organización ficticia',10)`;
  for (const [name, role] of [['jefa', 'admin'], ['pedro', 'aprobador'], ['rosa', 'editor']])
    await sql`insert into users(emp,name,pw,role) values('eo',${name},${A.L.hashPw(CL)},${role})`;
  let ip = 0;
  const entra = async name => cookieDe(await llamar(A.auth, { method: 'POST', headers: { 'x-forwarded-for': '10.2.0.' + (++ip) }, body: { action: 'login', name, password: CL } }));
  const cJ = await entra('jefa');
  const adm = body => llamar(A.auth, { method: 'POST', cookie: cJ, body });

  // catálogo: cada rol da lo mismo que antes
  assert.deepEqual(Perm.de('editor'), ['doc.editar', 'archivos.subir']);
  assert.deepEqual(Perm.de('aprobador', { permisos: ['doc.aprobar', 'usuarios.admin'] }), ['doc.aprobar'], 'lo que el rol base no tiene, el perfil no lo da');

  // perfil «comité» sobre aprobador: aprueba y ve auditoría, pero no edita; el permiso de más se descarta al guardar
  const pf = await adm({ action: 'perfil_guardar', clave: 'comite', nombre: 'Comité', base: 'aprobador', permisos: ['doc.aprobar', 'auditoria.ver', 'config.editar'] });
  assert.equal(pf.statusCode, 200);
  assert.deepEqual(pf.body.perfiles[0].permisos, ['doc.aprobar', 'auditoria.ver']);
  assert.match((await adm({ action: 'asignar', name: 'rosa', perfil: 'comite' })).body.error, /rol aprobador/, 'el perfil exige su rol base');
  assert.equal((await adm({ action: 'asignar', name: 'pedro', perfil: 'comite' })).statusCode, 200);
  const cP = await entra('pedro');
  const yoP = (await llamar(A.auth, { method: 'GET', cookie: cP })).body.user;
  assert.deepEqual(yoP.permisos, ['doc.aprobar', 'auditoria.ver']);
  assert.equal(yoP.perfil.nombre, 'Comité');
  const w = await llamar(A.db, { method: 'POST', cookie: cP, body: { path: 'poev/X-1', op: 'set', data: { titulo: 'x' } } });
  assert.equal(w.statusCode, 403, 'sin doc.editar no escribe');
  assert.equal((await llamar(A.audit, { method: 'GET', cookie: cP, query: {} })).statusCode, 200, 'con auditoria.ver ve la auditoría');
  // cambiar su rol le quita el perfil (que era para aprobador)
  await adm({ action: 'role', name: 'pedro', role: 'editor' });
  assert.equal((await sql`select perfil from users where name='pedro'`)[0].perfil, null);

  // unidades: sede → unidad; sin ciclos
  assert.equal((await adm({ action: 'unidad_guardar', id: 'norte', nombre: 'Sede Norte', tipo: 'sede' })).statusCode, 200);
  await adm({ action: 'unidad_guardar', id: 'BODEGA', nombre: 'Bodega norte', padre: 'NORTE' });
  await adm({ action: 'unidad_guardar', id: 'SUR', nombre: 'Sede Sur', tipo: 'sede' });
  assert.match((await adm({ action: 'unidad_guardar', id: 'NORTE', nombre: 'Sede Norte', padre: 'BODEGA' })).body.error, /colgando/);
  assert.equal((await adm({ action: 'asignar', name: 'rosa', unidad: 'NORTE' })).statusCode, 200);
  assert.match((await adm({ action: 'asignar', name: 'jefa', unidad: 'SUR' })).body.error, /tu propio acceso/);

  await sql`insert into docs(emp,col,id,data) values('eo','poev','D-NORTE','{"titulo":"n","unidad":"NORTE"}'),('eo','poev','D-BOD','{"titulo":"b","unidad":"BODEGA"}'),
    ('eo','poev','D-SUR','{"titulo":"s","unidad":"SUR"}'),('eo','poev','D-TODOS','{"titulo":"t"}')`;
  const cR = await entra('rosa');
  const leer = async (since, c = cR) => (await llamar(A.db, { method: 'GET', cookie: c, query: { cols: 'poev', ...(since ? { since: String(since) } : {}) } })).body;
  const full = await leer();
  assert.deepEqual(Object.keys(full.d.poev).sort(), ['D-BOD', 'D-NORTE', 'D-TODOS'], 'su sede, lo que cuelga de ella y lo de toda la organización');
  assert.equal(Object.keys((await leer(0, cJ)).d.poev).length, 4, 'sin unidad ve todo');

  // lo que crea queda en su unidad; no puede escribir en otra ni sacar un documento de su rama
  const nuevo = await llamar(A.db, { method: 'POST', cookie: cR, body: { path: 'poev/D-NUEVO', op: 'set', base: 0, data: { titulo: 'nuevo' } } });
  assert.equal(nuevo.statusCode, 200);
  assert.equal((await sql`select data->>'unidad' u from docs where id='D-NUEVO'`)[0].u, 'NORTE');
  assert.equal((await llamar(A.db, { method: 'POST', cookie: cR, body: { path: 'poev/D-SUR', op: 'update', data: { titulo: 'mío' } } })).statusCode, 403);
  assert.equal((await llamar(A.db, { method: 'POST', cookie: cR, body: { path: 'poev/D-BOD', op: 'update', data: { unidad: 'SUR' } } })).statusCode, 403);

  // si la jefa mueve un documento fuera de su rama, a Rosa le llega como borrado
  await llamar(A.db, { method: 'POST', cookie: cJ, body: { path: 'poev/D-BOD', op: 'update', data: { unidad: 'SUR' } } });
  const inc = await leer(full.t);
  assert.ok((inc.del.poev || []).includes('D-BOD'));
  assert.ok(!('D-BOD' in inc.d.poev));
  assert.match((await adm({ action: 'unidad_borrar', id: 'NORTE' })).body.error, /No se puede borrar/);

  // plantillas del paquete: se instalan una vez; si la organización borra una, no vuelve
  await migrar(sql, 'up');
  await sql`insert into mr_paquetes(emp,rubro,version) values('eo','clinico',1)`;
  assert.deepEqual((await P.instalarPerfiles(sql, 'eo')).sort(), ['comite-calidad', 'jefatura-enfermeria']);
  await adm({ action: 'perfil_borrar', clave: 'comite-calidad' });
  assert.deepEqual(await P.instalarPerfiles(sql, 'eo'), []);
  assert.deepEqual((await adm({ action: 'organizacion' })).body.perfiles.map(x => x.clave).sort(), ['comite', 'jefatura-enfermeria']);
});

test('RLS: con la empresa declarada, Postgres no deja ver ni escribir filas de otra (aunque la consulta no filtre)', async t => {
  const { db, sql } = await montar();
  t.after(() => db.close());
  const { llamar, cookieDe } = require('./_db');
  const A = cargarApi();
  await A.L.ensure();
  const pol = await sql`select tablename from pg_policies where policyname = 'kairoth_emp' order by 1`;
  assert.deepEqual(pol.map(x => x.tablename), ['blobs', 'docs', 'perfiles', 'tombstones', 'unidades']);
  const CL = 'Clave-de-prueba-77';
  await sql`insert into empresas(id,nombre) values('r1','Uno ficticia'),('r2','Dos ficticia')`;
  await sql`insert into users(emp,name,pw,role) values('r1','uno.ed',${A.L.hashPw(CL)},'editor'),('r2','dos.ed',${A.L.hashPw(CL)},'editor')`;
  await sql`insert into docs(emp,col,id,data) values('r1','poev','A1','{"t":1}'),('r2','poev','B1','{"t":2}')`;
  // la app en Neon se conecta como dueña de las tablas, no como superusuario: así se prueba aquí
  await sql`create role kairoth_app nosuperuser`;
  await sql`grant all on all tables in schema public to kairoth_app`;
  await sql`grant all on all sequences in schema public to kairoth_app`;
  await sql`set role kairoth_app`;
  t.after(() => sql`reset role`.catch(() => {}));

  const ver = await A.L.conEmpresa('r1', [sql`select emp, id from docs`, sql`select count(*)::int n from docs`]);
  assert.deepEqual(ver[0].map(x => x.id), ['A1'], 'una consulta sin «emp =» solo ve lo de su empresa');
  await assert.rejects(A.L.conEmpresa('r1', [sql`insert into docs(emp,col,id,data) values('r2','poev','INTRUSO','{}')`]), /row-level security/);
  assert.equal((await A.L.conEmpresa('r1', [sql`update docs set data = '{"x":1}' where id = 'B1' returning id`]))[0].length, 0, 'no modifica la fila de otra empresa');
  assert.equal((await sql`select count(*)::int n from docs`)[0].n, 2, 'sin empresa declarada (mantenimiento) se ve todo');

  // la API completa sigue funcionando bajo RLS: leer, escribir, borrar (tombstone por disparador) e incremental
  const c1 = cookieDe(await llamar(A.auth, { method: 'POST', headers: { 'x-forwarded-for': '10.3.0.1' }, body: { action: 'login', name: 'uno.ed', password: CL } }));
  const full = await llamar(A.db, { method: 'GET', cookie: c1, query: { cols: 'poev' } });
  assert.deepEqual(Object.keys(full.body.d.poev), ['A1']);
  assert.equal((await llamar(A.db, { method: 'POST', cookie: c1, body: { path: 'poev/A2', op: 'set', base: 0, data: { titulo: 'nuevo' } } })).statusCode, 200);
  assert.equal((await llamar(A.db, { method: 'POST', cookie: c1, body: { path: 'poev/A2', op: 'delete' } })).statusCode, 200);
  const inc = await llamar(A.db, { method: 'GET', cookie: c1, query: { cols: 'poev', since: String(full.body.t) } });
  assert.deepEqual(inc.body.del.poev, ['A2']);
});

test('archivos fuera de Postgres: con S3 configurado los bytes van al bucket (pedidos firmados) y la base guarda solo la ficha', async t => {
  const http = require('node:http');
  const Arch = require('../lib/archivos');
  const objetos = new Map(), pedidos = [];
  const srv = http.createServer(async (rq, rs) => {
    const ch = []; for await (const c of rq) ch.push(c);
    const cuerpo = Buffer.concat(ch), h = rq.headers;
    // el servidor falso recalcula la firma con lo que llegó por la red: una ruta mal codificada o un cuerpo distinto no pasa
    const f = new Date(h['x-amz-date'].replace(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/, '$1-$2-$3T$4:$5:$6Z'));
    const firmadas = /SignedHeaders=([^,]+)/.exec(h.authorization)[1].split(';').filter(k => !['host', 'x-amz-content-sha256', 'x-amz-date'].includes(k));
    const esperado = Arch.firmar({ metodo: rq.method, url: 'http://' + h.host + rq.url, region: 'auto', key: 'clave-falsa', secret: 'secreto-falso',
      cabeceras: Object.fromEntries(firmadas.map(k => [k, h[k]])), cuerpoHash: require('crypto').createHash('sha256').update(cuerpo).digest('hex'), fecha: f }).authorization;
    pedidos.push(rq.method + ' ' + decodeURIComponent(rq.url));
    if (h.authorization !== esperado) { rs.statusCode = 403; return rs.end('firma') }
    if (rq.method === 'PUT') { objetos.set(rq.url, cuerpo); return rs.end() }
    if (rq.method === 'GET') { if (!objetos.has(rq.url)) { rs.statusCode = 404; return rs.end() } return rs.end(objetos.get(rq.url)) }
    if (rq.method === 'DELETE') { objetos.delete(rq.url); rs.statusCode = 204; return rs.end() }
    rs.statusCode = 405; rs.end();
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  t.after(() => srv.close());
  const { db, sql } = await montar();
  t.after(() => db.close());
  const { llamar, cookieDe } = require('./_db');
  const A = cargarApi();
  await A.L.ensure();
  const CL = 'Clave-de-prueba-77';
  await sql`insert into empresas(id,nombre) values('fa','Archivos ficticia')`;
  await sql`insert into users(emp,name,pw,role) values('fa','fa.jefe',${A.L.hashPw(CL)},'admin')`;
  // un archivo antiguo, todavía dentro de la base
  await sql`insert into blobs(emp,id,mime,data) values('fa','viejo1','text/plain',decode('aG9sYQ==','base64'))`;
  const ENV = { KAIROTH_S3_ENDPOINT: `http://127.0.0.1:${srv.address().port}`, KAIROTH_S3_BUCKET: 'kairoth-prueba', KAIROTH_S3_KEY: 'clave-falsa', KAIROTH_S3_SECRET: 'secreto-falso', KAIROTH_S3_PREFIX: 'datos/' };
  Object.assign(process.env, ENV);
  t.after(() => { for (const k of Object.keys(ENV)) delete process.env[k] });

  const c = cookieDe(await llamar(A.auth, { method: 'POST', headers: { 'x-forwarded-for': '10.4.0.1' }, body: { action: 'login', name: 'fa.jefe', password: CL } }));
  const png = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');
  const sub = await llamar(A.blob, { method: 'POST', cookie: c, headers: { 'content-type': 'image/png' }, raw: png });
  assert.equal(sub.statusCode, 200);
  const [fila] = await sql`select data, bytes, ubicacion from blobs where emp='fa' and id=${sub.body.id}`;
  assert.equal(fila.data, null, 'los bytes no quedan en la base');
  assert.equal(fila.bytes, png.length);
  assert.equal(fila.ubicacion, 's3:datos/fa/' + sub.body.id);
  assert.ok(objetos.has('/kairoth-prueba/datos/fa/' + sub.body.id));
  const baja = await llamar(A.blob, { method: 'GET', cookie: c, query: { id: sub.body.id } });
  assert.equal(baja.statusCode, 200); assert.deepEqual(baja.raw, png);
  // el archivo antiguo se sigue leyendo de la base, y el script de migración lo pasa al bucket
  assert.equal((await llamar(A.blob, { method: 'GET', cookie: c, query: { id: 'viejo1' } })).raw.toString(), 'hola');
  assert.equal(await Arch.mover(sql), 1);
  assert.equal((await sql`select data is null fuera from blobs where id='viejo1'`)[0].fuera, true);
  assert.equal((await llamar(A.blob, { method: 'GET', cookie: c, query: { id: 'viejo1' } })).raw.toString(), 'hola');
  // restaurar con un id que ya existe no lo pisa; liberar un archivo sin uso borra la ficha y el objeto
  assert.equal((await llamar(A.blob, { method: 'POST', cookie: c, query: { id: 'viejo1' }, headers: { 'content-type': 'text/plain' }, raw: 'otro' })).body.existia, true);
  await sql`update blobs set creado = now() - interval '40 days' where id = 'viejo1'`;
  const lib = await llamar(A.blob, { method: 'DELETE', cookie: c, raw: JSON.stringify({ ids: ['viejo1'] }) });
  assert.equal(lib.body.n, 1);
  assert.ok(!objetos.has('/kairoth-prueba/datos/fa/viejo1'));
  const est = await llamar(A.blob, { method: 'GET', cookie: c, query: { estado: '1' } });
  assert.deepEqual([est.body.archivos.n, est.body.archivos.externos, est.body.archivos.almacenamiento], [1, 1, 'externo']);
  assert.ok(pedidos.every(x => /^(PUT|GET|DELETE) \/kairoth-prueba\/datos\/fa\//.test(x)));
});

test('borrados: con la estructura al día un arranque no vuelve a crear los disparadores; si falta uno, se repone', async t => {
  const { db, sql } = await montar();
  t.after(() => db.close());
  const { L } = cargarApi();
  await L.ensure();
  const oid = async () => (await sql`select oid::text o from pg_trigger where tgname = 'docs_tombstone_del'`).map(x => x.o);
  const antes = await oid();
  assert.equal(antes.length, 1);
  await L.ensureTombstones();
  assert.deepEqual(await oid(), antes, 'sin cambios: no se toca «docs» (borrar y crear el disparador lo bloquea entero)');
  await sql`drop trigger docs_tombstone_del on docs`;
  await L.ensureTombstones();
  assert.equal((await oid()).length, 1, 'se repone el disparador que faltaba');
  await sql`insert into docs(emp, col, id, data) values('principal', 'maquinas', 'MQ-T', '{}'::jsonb)`;
  await sql`delete from docs where emp = 'principal' and col = 'maquinas' and id = 'MQ-T'`;
  assert.equal((await sql`select count(*)::int n from tombstones where col = 'maquinas' and id = 'MQ-T'`)[0].n, 1, 'y el borrado queda anotado');
});
