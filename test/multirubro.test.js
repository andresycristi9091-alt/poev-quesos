const { test } = require('node:test');
const assert = require('node:assert/strict');
const { montar, cargarApi } = require('./_db');
const { migrar } = require('../lib/multirubro/migraciones');
const { catalogos } = require('../lib/multirubro/catalogos');

test('los catálogos migran y revierten en una copia, conservando datos y aislamiento', async t => {
  const { db, sql } = await montar();
  t.after(() => db.close());
  await cargarApi().L.ensure();
  await sql`insert into empresas(id,nombre) values ('uno','Uno'),('dos','Dos')`;
  await sql`insert into docs(emp,col,id,data) values
    ('uno','etapas','REC','{"nombre":"Recepción","riesgos":["Original"]}'),
    ('uno','poev','POEV-REC-001','{"titulo":"Manual","firmas":{"aprobo":{"usr":"admin"}}}'),
    ('dos','etapas','REC','{"nombre":"Compras"}')`;
  const original = await sql`select data from docs where emp='uno' and col='poev'`;
  await migrar(sql,'up');
  const uno = catalogos(sql,'uno'), dos = catalogos(sql,'dos');
  await uno.guardar({ clase:'etapa', codigo:'ADQ', nombre:'Adquisiciones', orden:2 });
  await uno.guardar({ clase:'etapa', codigo:'REC', nombre:'Recepción', archivado:true });
  assert.equal((await uno.listar()).find(x => x.codigo === 'REC').archivado, true);
  assert.equal((await dos.listar()).find(x => x.codigo === 'REC').nombre, 'Compras');
  assert.equal((await dos.listar()).some(x => x.codigo === 'ADQ'), false);
  assert.deepEqual(await sql`select data from docs where emp='uno' and col='poev'`, original);
  assert.deepEqual((await sql`select data from docs where emp='uno' and col='etapas' and id='REC'`)[0].data.riesgos, ['Original']);
  while ((await migrar(sql,'down')).length) { /* revierte en orden */ }
  await migrar(sql,'up');
  assert.equal((await uno.listar()).find(x => x.codigo === 'REC').archivado, true);
});

const {crearDAF,titulos,pasosAgil}=require('./fixtures/daf');
const { interpretar } = require('../lib/multirubro/lectura');
const { candidatos,indicadores } = require('../lib/multirubro/interpretar');
const { acceso } = require('../lib/multirubro/repositorio');

test('separa el Word sintético DAF y verifica los seis pasos y la alerta 23/25 sin IA',async()=>{
  const doc=await interpretar('DAF muestra.docx',await crearDAF());
  const grupos=candidatos(doc);
  assert.deepEqual(grupos.map(c=>c.modelo.proceso.nombre),titulos);
  assert.ok(grupos.every(c=>c.estructurado));
  const m=grupos[0].modelo;
  assert.deepEqual(m.pasos.map(x=>x.actividad),pasosAgil);
  assert.deepEqual(m.pasos.map(x=>x.plazo.valor),[3,5,3,5,4,3]);
  assert.equal(m.pasos[1].sistema_plataforma,'Mercado Público');
  assert.equal(m.trazabilidad.evidencia_por_campo['pasos.1.responsable'].fila,3);
  assert.deepEqual(indicadores(m).discrepancia,{calculado:23,declarado:25,unidad:'dias_habiles'});
});

test('analizar, confirmar por lotes y reintentar conserva un borrador por candidato y empresa', async t=>{
  const {db,sql}=await montar();
  t.after(()=>db.close());
  await cargarApi().L.ensure();await migrar(sql,'up');
  await sql`insert into empresas(id,nombre) values ('a','Municipio'),('b','Otra')`;
  const blob=(await crearDAF()).toString('base64');
  await sql`insert into blobs(emp,id,mime,data) values('a','demo123','application/octet-stream',decode(${blob},'base64'))`;
  const a=acceso(sql,{e:'a'}),b=acceso(sql,{e:'b'});
  await catalogos(sql,'a').guardar({clase:'etapa',codigo:'ADQ',nombre:'Adquisiciones'});
  const ana=await a.analizar({nombre:'DAF.docx',blob:'demo123'});
  assert.equal((await a.analizar({nombre:'DAF.docx',blob:'demo123'})).id,ana.id);
  await assert.rejects(b.analizar({nombre:'DAF.docx',blob:'demo123'}),{status:404});
  const seleccion=ana.candidatos.map(c=>({indice:c.indice,tipo:'FP',etapa:'ADQ',rubro:'municipal',productos:[],nombre:c.modelo.proceso.nombre}));
  const confirmados=await a.confirmar(ana.id,seleccion);
  assert.equal(confirmados.length,6);
  assert.deepEqual(await a.confirmar(ana.id,seleccion),confirmados);
  assert.equal((await b.listar()).length,0);
  await assert.rejects(b.obtener(confirmados[0].id),{status:404});
  const uno=await a.obtener(confirmados[0].id);
  assert.equal(uno.codigo,'ADQ-FP-001');
  uno.modelo.proceso.nombre='Compra revisada';
  const cambio=await a.guardar(uno.id,uno.revision,uno.modelo);
  assert.equal(cambio.revision,1);
  assert.equal(cambio.modelo.trazabilidad.evidencia_por_campo['proceso.nombre'],undefined);
  await assert.rejects(a.guardar(uno.id,uno.revision,uno.modelo),{status:409});
});

const { crearIA,enriquecer } = require('../lib/multirubro/ia');
test('reintenta cuota, cambia a Groq y exige evidencia para conservar pasos extraídos',async()=>{
  let gemini=0,groq=0;
  const ia=crearIA({env:{GEMINI_API_KEY:'prueba',GROQ_API_KEY:'prueba'},esperar:async()=>{},
    fetcher:async url=>{
      if (url.includes('googleapis')) {gemini++;return new Response('{}',{status:429});}
      groq++;
      return Response.json({choices:[{message:{content:JSON.stringify({segmentos:[{indice:0,tipo:'IT',rubro:'generico',etapa:null,productos:[],confianza:0.8}]})}}]});
    }});
  const r=await ia.responder('gratuita','clasificar',{texto:{segmentos:[]}});
  assert.equal(r.segmentos[0].tipo,'IT');assert.equal(gemini,3);assert.equal(groq,1);
  const doc=await interpretar('Nota.txt',Buffer.from('1. Revisar el ingreso.\nResponsable: Secretaría\n2. Revisar el ingreso.\nResponsable: Finanzas'));
  const d=candidatos(doc);
  const out=await enriquecer({doc,bytes:Buffer.alloc(0),mime:'text/plain',config:{ia:'gratuita'},detectados:d},
    {responder:async (_,op)=>op==='clasificar'?r:{segmentos:[{indice:0,nombre:null,objetivo:null,alcance:null,pasos:[
      {actividad:{texto:'Revisar el ingreso',cita:'Revisar el ingreso',bloque:0},responsable:{texto:'Secretaría',cita:'Responsable: Secretaría',bloque:1},plazo:null,plataforma:null,registro:null},
      {actividad:{texto:'Revisar el ingreso',cita:'Revisar el ingreso',bloque:2},responsable:{texto:'Finanzas',cita:'Responsable: Finanzas',bloque:3},plazo:null,plataforma:null,registro:null},
      {actividad:{texto:'Inventado',cita:'Inventado',bloque:1},responsable:null,plazo:null,plataforma:null,registro:null}
    ]}]}});
  assert.equal(out.candidatos[0].modelo.pasos.length,2);
  assert.equal(out.candidatos[0].modelo.pasos[0].responsable,'Secretaría');
  assert.equal(out.candidatos[0].modelo.pasos[0].plazo.valor,null);
  assert.equal(out.candidatos[0].modelo.pasos[1].responsable,'Finanzas');
});

test('todos los procedimientos de la muestra producen BPMN con carriles, Mermaid, PDF y DOCX válidos',async()=>{
  const { DOMParser } = require('@xmldom/xmldom');
  const { bpmn,mermaid,raci } = require('../public/salidas-modelo');
  const { dto,pdf,word } = require('../lib/multirubro/exportar');
  const doc=await interpretar('DAF muestra.docx',await crearDAF());
  for (const c of candidatos(doc)) {
    const xml=new DOMParser().parseFromString(bpmn(c.modelo),'application/xml');
    assert.equal(xml.getElementsByTagName('bpmn:lane').length,2);
    assert.equal(xml.getElementsByTagName('bpmn:task').length,c.modelo.pasos.length);
    assert.match(mermaid(c.modelo),/^flowchart TD\n/);
    assert.equal(raci(c.modelo).length,c.modelo.pasos.length);
  }
  const m=candidatos(doc)[0].modelo;
  const d=dto({tipo:'FP',estado:'Borrador',version:0,codigo:'ADQ-FP-001',modelo:m},'Organización de prueba');
  assert.equal((await pdf(d,{})).subarray(0,5).toString(),'%PDF-');
  const bytes=await word(d,{});
  assert.equal(bytes.subarray(0,2).toString(),'PK');
  const leido=await interpretar('Exportado.docx',bytes);
  assert.ok(leido.bloques.some(b=>b.texto==='Compra Ágil'));
});

test('una orden firmada de alta instala el paquete clínico y luego aplica una licencia sin tocar otra empresa',async t=>{
  const {db,sql}=await montar();t.after(()=>db.close());
  const {L,ordenes}=cargarApi();await L.ensure();await migrar(sql,'up');
  const { firmar }=require('../scripts/orden');
  const { llamar }=require('./_db');
  process.env.SUPERSUITE_WEBHOOK_SECRET='secreto-pruebas-paquetes';
  t.after(()=>delete process.env.SUPERSUITE_WEBHOOK_SECRET);
  async function mandar(o) {
    const raw=JSON.stringify(o);
    return (await llamar(ordenes,{method:'POST',raw,headers:{'x-supersuite-firma':firmar(process.env.SUPERSUITE_WEBHOOK_SECRET,raw)}})).body;
  }
  const alta=await mandar({id:'clinico-1',tipo:'empresa.crear',datos:{nombre:'Laboratorio Prueba',usuario:'jefe.clinico',rubro:'clinico'}});
  assert.equal(alta.ok,true,alta.mensaje);
  const empresa=alta.datos.empresaId;
  const cat=await catalogos(sql,empresa).listar();
  assert.deepEqual(cat.filter(x=>x.clase==='etapa').map(x=>x.nombre),['Preanalítica','Analítica','Postanalítica','Gestión de calidad']);
  assert.ok(cat.some(x=>x.clase==='tipo'&&x.codigo==='FP'));
  const nuevo=await mandar({id:'plan-1',clienteId:empresa,tipo:'plan.cambiar',datos:{usuariosMax:8,rubros:['clinico'],modulos:['procesos','control']}});
  assert.equal(nuevo.ok,true,nuevo.mensaje);
  assert.equal((await L.accesos(empresa)).max,8);
  assert.deepEqual((await acceso(sql,{e:empresa}).ajustes()).licencia.modulos,['procesos','control']);
});

test('el flujo distingue validación y firma, archiva versiones y mantiene vigente la anterior',async t=>{
  const {db,sql}=await montar();t.after(()=>db.close());
  await cargarApi().L.ensure();await migrar(sql,'up');
  await sql`insert into empresas(id,nombre) values('control','Control')`;
  const {control}=require('../lib/multirubro/control');
  const permisos=rol=>control(sql,{e:'control',n:rol,r:rol});
  const autor=acceso(sql,{e:'control'}), editor=permisos('editor'), validador=permisos('validador'), aprobador=permisos('aprobador');
  await catalogos(sql,'control').guardar({clase:'etapa',codigo:'ADQ',nombre:'Adquisiciones'});
  const blob=(await crearDAF()).toString('base64');
  await sql`insert into blobs(emp,id,mime,data) values('control','demo123','application/octet-stream',decode(${blob},'base64'))`;
  const a=await autor.analizar({nombre:'DAF.docx',blob:'demo123'});
  const [row]=await autor.confirmar(a.id,[{indice:0,tipo:'FP',etapa:'ADQ',rubro:'municipal',productos:[],nombre:'Compra Ágil'}]);
  const id=row.id;
  await assert.rejects(editor.transicion(id,0,'Aprobado'),{status:403});
  const p=await autor.obtener(id);
  p.modelo.proceso.objetivo='Gestionar solicitudes.';p.modelo.proceso.alcance='Compras ágiles.';
  await autor.guardar(id,0,p.modelo);
  await editor.transicion(id,1,'En validación','Revisar con operador');
  await assert.rejects(editor.transicion(id,2,'En revisión'),{status:403});
  await validador.transicion(id,2,'En revisión');
  await assert.rejects(validador.transicion(id,3,'Aprobado'),{status:403});
  const aprobado=await aprobador.transicion(id,3,'Aprobado');
  assert.equal(aprobado.vigente,1);
  const [primera]= (await aprobador.historial(id)).versiones;
  assert.equal(primera.firmas.valido,'validador');assert.equal(primera.firmas.aprobo,'aprobador');
  const nueva=await editor.transicion(id,4,'Borrador');
  assert.equal(nueva.version,2);assert.equal(nueva.vigente,1);
  assert.equal((await aprobador.version(id,1)).modelo.proceso.version,'1');
  assert.equal((await aprobador.historial(id)).eventos.length,4);
  assert.equal((await autor.obtener(id)).modelo.proceso.version,'2');
});

test('lee hojas XLSX, respeta celdas Word combinadas y mapea CSV de los siete rubros',async()=>{
  const Zip=require('../public/vendor/jszip-3.10.1.min.js');
  const wb=new Zip();
  wb.file('xl/workbook.xml','<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Compras" sheetId="1" r:id="rId1"/></sheets></workbook>');
  wb.file('xl/_rels/workbook.xml.rels','<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>');
  wb.file('xl/worksheets/sheet1.xml','<worksheet><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>Paso</t></is></c><c r="B1" t="inlineStr"><is><t>Actividad</t></is></c></row><row r="2"><c r="A2"><v>1</v></c><c r="B2" t="inlineStr"><is><t>Publicar</t></is></c></row></sheetData></worksheet>');
  const x=await interpretar('Tabla.xlsx',await wb.generateAsync({type:'nodebuffer'}));
  assert.equal(x.bloques[0].ubicacion,'Hoja Compras');
  assert.equal(candidatos(x)[0].modelo.pasos[0].actividad,'Publicar');
  const z=new Zip();
  z.file('word/document.xml','<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:tbl>'+
    '<w:tr><w:tc><w:tcPr><w:gridSpan w:val="2"/></w:tcPr><w:p><w:r><w:t>Encabezado</w:t></w:r></w:p></w:tc></w:tr>'+
    '<w:tr><w:tc><w:tcPr><w:vMerge w:val="restart"/></w:tcPr><w:p><w:r><w:t>Responsable</w:t></w:r></w:p></w:tc></w:tr>'+
    '<w:tr><w:tc><w:tcPr><w:vMerge/></w:tcPr><w:p/></w:tc></w:tr></w:tbl></w:body></w:document>');
  const w=await interpretar('Combinado.docx',await z.generateAsync({type:'nodebuffer'}));
  assert.deepEqual(w.bloques[0].filas,[['Encabezado','Encabezado'],['Responsable'],['Responsable']]);
  const ejemplos={generico:'Sistema de gestión de calidad',alimentos:'Pasteurización',municipal:'Compra Ágil',
    clinico:'Preanalítica',logistica:'Inventario',manufactura:'Ensamblaje',servicios:'Mesa de ayuda'};
  for (const [rubro,titulo] of Object.entries(ejemplos)) {
    const csv=await interpretar(titulo+'.csv',Buffer.from('Paso;Actividad;Responsable;Plazo\n1;Registrar solicitud;Operador;1 día hábil'));
    assert.equal(candidatos(csv)[0].rubro,rubro);
    assert.equal(candidatos(csv)[0].modelo.pasos[0].plazo.valor,1);
  }
});

test('lee un PDF de texto con columnas posicionadas y conserva los encabezados de la tabla',async()=>{
  const PDF=require('pdfkit');
  const archivo=new PDF({size:'A4'});
  const bloques=[];
  const terminado=new Promise((ok,no)=>{archivo.on('data',b=>bloques.push(b));archivo.on('end',()=>ok(Buffer.concat(bloques)));archivo.on('error',no);});
  archivo.fontSize(10).text('Procedimiento: Compra Ágil',50,50);
  const xs=[50,110,250,415];
  for (const [i,v] of ['Paso','Actividad','Responsable','Plazo'].entries()) archivo.text(v,xs[i],90);
  for (const [i,v] of ['1','Solicitar pedido','Unidad solicitante','3 días hábiles'].entries()) archivo.text(v,xs[i],108);
  archivo.end();
  const doc=await interpretar('Tabla.pdf',await terminado);
  const [c]=candidatos(doc);
  assert.equal(c.modelo.pasos[0].actividad,'Solicitar pedido');
  assert.equal(c.modelo.pasos[0].responsable,'Unidad solicitante');
  assert.deepEqual(c.modelo.pasos[0].plazo,{valor:3,unidad:'dias_habiles'});
});

test('producción prepara multirubro para empresas existentes y nuevas sin ampliar la IA externa', async t => {
  const { db, sql } = await montar();
  t.after(() => db.close());
  const anterior = process.env.VERCEL_ENV;
  t.after(() => anterior === undefined ? delete process.env.VERCEL_ENV : process.env.VERCEL_ENV = anterior);
  const { L } = cargarApi();
  await L.ensure();
  await sql`insert into empresas(id,nombre) values ('existente','Planta existente')`;
  await sql`insert into docs(emp,col,id,data) values ('existente','etapas','REC','{"nombre":"Recepción propia"}')`;

  process.env.VERCEL_ENV = 'production';
  const { L: produccion, auth } = cargarApi();
  const ruta = require('../api/multirubro');
  const { llamar, cookieDe } = require('./_db');
  assert.equal((await llamar(ruta, {})).statusCode, 401);
  assert.equal((await sql`select count(*)::int n from mr_migraciones`)[0].n, 6);
  const instalado = await sql`select nombre from mr_catalogos where emp='existente' and codigo='REC'`;
  assert.equal(instalado[0].nombre, 'Recepción propia');

  await sql`insert into empresas(id,nombre) values ('nueva','Organización nueva')`;
  await sql`insert into mr_organizaciones(emp,licencia)
    values ('existente','{"usuariosMax":3,"rubros":["generico"],"modulos":[]}')`;
  const clave = 'Ensayo local de acceso 483';
  for (const emp of ['existente','nueva']) {
    await sql`insert into users(emp,name,pw,role) values(${emp},${'editor.'+emp},${produccion.hashPw(clave)},'editor')`;
    const login = await llamar(auth, { method:'POST', body:{ action:'login', name:'editor.'+emp, password:clave } });
    const cookie = cookieDe(login);
    assert.ok(cookie);
    const ajustes = await llamar(ruta, { cookie });
    assert.equal(ajustes.statusCode, 200);
    assert.equal(ajustes.body.config.ia, 'desactivada');
    const resultado = await llamar(ruta, { method:'POST', cookie, body:{ accion:'analizar', nombre:'Nota', nota:'Recibir material' } });
    assert.equal(resultado.statusCode, 200);
    if (emp === 'existente') {
      const restringida = await llamar(ruta, { method:'POST', cookie,
        body:{ accion:'analizar', nombre:'Nota', nota:'Recibir material', asistencia:true } });
      assert.equal(restringida.statusCode, 403);
    }
  }
});

test('la instalación automática es idempotente y respeta una reversión manual', async t => {
  const { db, sql } = await montar();
  t.after(() => db.close());
  await cargarApi().L.ensure();
  const primera = await Promise.all([
    migrar(sql, 'up', { automatico:true }),
    migrar(sql, 'up', { automatico:true })
  ]);
  assert.equal(primera.flat().length, 6);
  assert.deepEqual(await migrar(sql,'down'), ['006-paquetes-historial.up.sql']);
  assert.deepEqual(await migrar(sql,'down'), ['005-control.up.sql']);
  assert.deepEqual(await migrar(sql,'up',{automatico:true}), []);
  assert.equal((await sql`select to_regclass('mr_eventos') is null archivada`)[0].archivada, true);
  assert.deepEqual(await migrar(sql,'up'), ['005-control.up.sql','006-paquetes-historial.up.sql']);
  assert.equal((await sql`select to_regclass('mr_eventos') is not null restaurada`)[0].restaurada, true);
});

test('el respaldo conserva modelos, firmas, fotos e historial y se restaura una sola vez por empresa',async t=>{
  const {db,sql}=await montar();t.after(()=>db.close());
  await cargarApi().L.ensure();await migrar(sql,'up');
  await sql`insert into empresas(id,nombre) values ('origen','Origen'),('destino','Destino')`;
  const {colecciones,exportar,restaurar}=require('../lib/multirubro/respaldo');
  const {control,verificar}=require('../lib/multirubro/control');
  const bytes=(await crearDAF()).toString('base64');
  await sql`insert into blobs(emp,id,mime,data) values
    ('origen','foto123','image/jpeg',decode('AQID','base64')),
    ('origen','daf123','application/octet-stream',decode(${bytes},'base64'))`;
  const servicio=acceso(sql,{e:'origen'});
  const admin=control(sql,{e:'origen',n:'sol',r:'admin'});
  await catalogos(sql,'origen').guardar({clase:'etapa',codigo:'ADQ',nombre:'Adquisiciones'});
  const a=await servicio.analizar({nombre:'DAF.docx',blob:'daf123'});
  const [p]=await servicio.confirmar(a.id,[{indice:0,tipo:'POEV',etapa:'ADQ',rubro:'municipal',productos:[],nombre:'Compra Ágil'}]);
  const {modelo}=await servicio.obtener(p.id);
  Object.assign(modelo.proceso,{objetivo:'Comprar',alcance:'DAF',unidad_responsable:'Compras',nivel_acceso:'interno'});
  modelo.proceso.metadatos_rubro.fotos_por_paso={p1:'foto123'};
  assert.doesNotThrow(()=>verificar({modelo},{obligatorias:['responsable','acceso','plazo']}));
  modelo.proceso.plazo_total.unidad=null;
  assert.throws(()=>verificar({modelo},{obligatorias:['plazo']}),{status:400});
  modelo.proceso.plazo_total.unidad='dias_habiles';
  await servicio.guardar(p.id,0,modelo);
  await admin.transicion(p.id,1,'En validación');
  await admin.transicion(p.id,2,'En revisión');
  await admin.transicion(p.id,3,'Aprobado');
  await sql`update mr_organizaciones set ia='pago',licencia='{"usuariosMax":5,"modulos":["ia"]}' where emp='origen'`;
  for (const tipo of colecciones) {
    const exp=await exportar(sql,'origen',tipo,0);
    if (!exp.datos.length) continue;
    assert.ok(exp.datos.every(f=>!Object.hasOwn(f,'emp')));
    await restaurar(sql,'destino',tipo,exp.datos);
    await restaurar(sql,'destino',tipo,exp.datos);
  }
  const recuperado=await acceso(sql,{e:'destino'}).obtener(p.id);
  assert.equal(recuperado.estado,'Aprobado');
  assert.equal(recuperado.modelo.proceso.metadatos_rubro.fotos_por_paso.p1,'foto123');
  assert.equal(recuperado.blob,'daf123');
  const historial=await control(sql,{e:'destino'}).historial(p.id);
  assert.equal(historial.eventos.length,3);
  assert.equal(historial.versiones[0].firmas.aprobo,'sol');
  const config=await acceso(sql,{e:'destino'}).ajustes();
  assert.equal(config.ia,'desactivada');
  assert.equal(config.licencia,null);
});
