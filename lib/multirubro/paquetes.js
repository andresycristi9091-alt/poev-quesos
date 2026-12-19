const fs=require('node:fs');
const path=require('node:path');
const { z }=require('zod');
const { ErrorMultirubro }=require('./catalogos');

const MODULOS=['procesos','ia','salidas','control'];
const MENU_OCULTABLE=['maquinas','capturar','indicadores','capacitacion','fuentes'];
const carpeta=path.join(__dirname,'../../paquetes');
const item=z.strictObject({codigo:z.string().regex(/^[A-Z0-9_]{1,20}$/),nombre:z.string().min(1).max(160),
  orden:z.number().int().optional(),color:z.string().regex(/^#[0-9a-f]{6}$/i).optional()});
/* etapa: «apoyo» = proceso transversal (limpieza, calidad…), fuera del flujo del producto; claves = palabras que, si aparecen
   en un proceso importado de este rubro, proponen esta etapa (antes, «ADQ» para municipios estaba escrito en el código) */
const reOk=x=>{try{new RegExp(x);return true}catch{return false}};
const etapa=item.extend({tipo:z.enum(['principal','apoyo']).optional(),claves:z.array(z.string().min(2).max(60)).max(30).optional()});
const tipo=item.extend({secciones:z.array(z.string()),obligatorias:z.array(z.string())});
/* perfiles propios que el rubro sugiere (public/permisos.js): un rol base y los permisos que conserva; se instalan como
   plantillas que la organización puede editar o borrar */
const Permisos=require('../../public/permisos');
const perfil=z.strictObject({clave:z.string().regex(/^[a-z0-9][a-z0-9_-]{1,39}$/),nombre:z.string().min(2).max(60),
  base:z.enum(['admin','aprobador','editor','validador','lector']),permisos:z.array(z.enum(Permisos.TODOS))})
  .refine(x=>x.permisos.every(k=>Permisos.BASE[x.base].includes(k)),'Un perfil no puede tener permisos que su rol base no tiene');
const esquema=z.strictObject({
  id:z.string().regex(/^[a-z0-9_-]+$/),version:z.number().int().positive(),nombre:z.string(),
  etapas:z.array(etapa),productos:z.array(item),tipos:z.array(tipo),referencias:z.array(z.string()),
  metadatos:z.record(z.string(),z.string()),senales:z.array(z.string()),sinonimos:z.record(z.string(),z.array(z.string())).optional(),
  // palabras que ve la persona (public/vocab.js), requisitos que aplican (public/evaluacion.js) y entradas del menú que sobran
  vocabulario:z.record(z.string(),z.string().min(1).max(80)).default({}),
  politica:z.strictObject({pcc:z.boolean(),epp:z.boolean(),segbad:z.boolean()}).default({pcc:false,epp:false,segbad:true}),
  menu:z.strictObject({ocultar:z.array(z.enum(MENU_OCULTABLE))}).default({ocultar:[]}),
  // términos técnicos del rubro que la asistencia reconoce en las fuentes (public/vocab.js → terminos)
  terminos:z.strictObject({
    magnitudes:z.array(z.strictObject({clave:z.string().regex(/^[a-z0-9_]{2,30}$/),patron:z.string().min(2).max(120).refine(reOk,'Expresión no válida')})).max(40),
    unidades:z.array(z.string().min(1).max(40).refine(reOk,'Expresión no válida')).max(20)
  }).default({magnitudes:[],unidades:[]}),
  perfiles:z.array(perfil).max(20).default([])
});
const paquetes=new Map();
for (const archivo of fs.readdirSync(carpeta).filter(n=>/^[a-z0-9_-]+\.v\d+\.json$/.test(n)).sort()) {
  const p=esquema.parse(JSON.parse(fs.readFileSync(path.join(carpeta,archivo),'utf8')));
  if (!paquetes.has(p.id) || paquetes.get(p.id).version<p.version) paquetes.set(p.id,p);
}
function paquete(id) {
  const p=paquetes.get(id);
  if (!p) throw new ErrorMultirubro(400,'El rubro seleccionado no está disponible.');
  return p;
}
function publicos() {
  return [...paquetes.values()].map(({id,nombre,version,etapas,referencias,metadatos,vocabulario,politica,menu,terminos})=>({id,nombre,version,etapas,referencias,metadatos,vocabulario,politica,menu,terminos}));
}
/* config/rubro: lo que la app necesita del rubro principal (vocabulario, política de requisitos y menú). Se copia al instalar
   el primer rubro; la organización puede ajustarlo después en Configuración → Rubro y vocabulario (campo «propio»). */
const configRubro=p=>({rubro:p.id,nombre:p.nombre,version:p.version,vocabulario:p.vocabulario,politica:p.politica,menuOcultar:p.menu.ocultar,terminos:p.terminos,
  apoyo:p.etapas.filter(e=>e.tipo==='apoyo').map(e=>e.codigo)});
function sinonimos(ids) {
  const r={};
  for (const p of paquetes.values()) {
    if (ids?.length && !ids.includes(p.id)) continue;
    for (const [k,v] of Object.entries(p.sinonimos||{})) r[k]=[...new Set([...(r[k]||[]),...v])];
  }
  return r;
}
/* Detección del rubro con puntaje (antes ganaba el primer paquete con cualquier señal, y «oficina» o «maquina» bastaban).
   - Una señal cuenta si aparece al comienzo de una palabra («pasteur» en «pasteurización», no «agil» dentro de «fragil»).
   - Vale por sus palabras: «compra agil» (2) pesa más que «oficina» (1). Cada señal cuenta una vez.
   - Gana el puntaje más alto; si dos rubros empatan arriba, no se adivina: null («no sé») y la persona elige.
   - El genérico solo gana si ningún otro rubro tiene señales. pista: texto ya normalizado (sin tildes, minúsculas). */
function puntajes(pista) {
  const txt=' '+String(pista||'')+' ';
  return [...paquetes.values()].map(p=>{
    const vistas=p.senales.filter(s=>txt.includes(' '+s));
    return {id:p.id,puntaje:vistas.reduce((n,s)=>n+s.split(' ').length,0),senales:vistas};
  }).filter(x=>x.puntaje>0).sort((a,b)=>b.puntaje-a.puntaje);
}
function reglaRubro(pista) {
  const r=puntajes(pista),esp=r.filter(x=>x.id!=='generico');
  if (esp.length) return esp.length>1 && esp[0].puntaje===esp[1].puntaje ? null : esp[0].id;
  return r.length ? 'generico' : null;
}
function modulo(con,mod) {
  return con?.licencia ? con.licencia.modulos.includes(mod) : true;
}
function permitido(con,id) {
  return con?.licencia ? con.licencia.rubros.includes(id) : paquetes.has(id);
}
function plantilla(config,rubro,tipo) {
  return config?.plantillas?.[rubro+'/'+tipo] || paquetes.get(rubro)?.tipos.find(x=>x.codigo===tipo) || null;
}
function validarLicencia(datos) {
  const usuarios=Number(datos.usuariosMax);
  const rubros=datos.rubros;
  const modulos=datos.modulos;
  if (!Number.isInteger(usuarios)||usuarios<1||usuarios>5000 || !Array.isArray(rubros)||!rubros.length||
      !rubros.every(r=>paquetes.has(r)) || !Array.isArray(modulos) || !modulos.every(m=>MODULOS.includes(m))) {
    throw new ErrorMultirubro(400,'La licencia requiere usuariosMax, rubros disponibles y módulos válidos.');
  }
  return {usuariosMax:usuarios,rubros:[...new Set(rubros)],modulos:[...new Set(['procesos', ...modulos])]};
}
/* catálogos del paquete (solo códigos nuevos: lo que la organización ya tiene no se toca) */
function consultasCatalogo(sql,emp,p) {
  const filas=[
    ...p.etapas.map(({claves,...x})=>({...x,clase:'etapa'})),...p.productos.map(x=>({...x,clase:'producto'})),
    ...p.tipos.map((x,i)=>({...x,orden:i,clase:'tipo'}))
  ];
  const catalogos=JSON.stringify(filas);
  return [
    sql`insert into mr_catalogos(emp,clase,codigo,nombre,orden,color)
      select ${emp},x.clase,x.codigo,x.nombre,coalesce(x.orden,0),coalesce(x.color,'') from
        jsonb_to_recordset(${catalogos}::jsonb) as x(clase text,codigo text,nombre text,orden integer,color text)
      on conflict(emp,clase,codigo) do nothing`,
    sql`insert into docs(emp,col,id,data)
      select ${emp},case x.clase when 'etapa' then 'etapas' else 'productos' end,x.codigo,
        jsonb_build_object('nombre',x.nombre,'orden',coalesce(x.orden,0),'color',coalesce(x.color,''))||case when x.tipo is null then '{}'::jsonb else jsonb_build_object('tipo',x.tipo) end
      from jsonb_to_recordset(${catalogos}::jsonb) as x(clase text,codigo text,nombre text,orden integer,color text,tipo text)
      where x.clase in ('etapa','producto') on conflict(emp,col,id) do nothing`
  ];
}
function consultasSemilla(sql,emp,p) {
  return [
    sql`insert into mr_organizaciones(emp,rubros) values(${emp},array[${p.id}]::text[])
      on conflict(emp) do update set rubros=case when ${p.id}=any(mr_organizaciones.rubros) then mr_organizaciones.rubros
        else mr_organizaciones.rubros||array[${p.id}]::text[] end`,
    ...consultasCatalogo(sql,emp,p),
    sql`insert into docs(emp,col,id,data) values(${emp},'config','listas',jsonb_build_object('tipos',${JSON.stringify(p.tipos.map(x=>({id:x.codigo,nombre:x.nombre})))}::jsonb))
      on conflict(emp,col,id) do nothing`,
    sql`insert into docs(emp,col,id,data) values(${emp},'config','rubro',${JSON.stringify(configRubro(p))}::jsonb)
      on conflict(emp,col,id) do nothing`,
    // si ya lo tenía en una versión anterior, la versión la sube actualizarPaquetes() después de aplicar lo nuevo
    sql`insert into mr_paquetes(emp,rubro,version) values(${emp},${p.id},${p.version})
      on conflict(emp,rubro) do nothing`
  ];
}
/* Versionado real: al publicar una versión nueva de un paquete (paquetes/<id>.v2.json), cada organización que tenía la
   anterior recibe lo nuevo sin perder lo suyo, y queda registrado en mr_paquetes_historial.
   - catálogos (etapas, productos, tipos): se agregan los códigos nuevos; los existentes no se tocan (la organización pudo
     renombrarlos o archivarlos).
   - config/listas: se agregan los tipos nuevos.
   - config/rubro, si ese es su rubro principal: vocabulario, términos y etapas de apoyo pasan a los del paquete;
     las palabras propias, la política de requisitos y el menú, que decidió la organización, se conservan. */
async function actualizarPaquetes(sql,emp) {
  const filas=await sql`select rubro,version from mr_paquetes where emp=${emp}`;
  const hechas=[];
  for (const f of filas) {
    const p=paquetes.get(f.rubro);
    if (!p || p.version<=f.version) continue;
    const [antes]=await sql`select count(*)::int n from mr_catalogos where emp=${emp}`;
    const [listas]=await sql`select data from docs where emp=${emp} and col='config' and id='listas'`;
    const [rub]=await sql`select data from docs where emp=${emp} and col='config' and id='rubro'`;
    const tipos=[...((listas?.data||{}).tipos||[])];
    const nuevosTipos=p.tipos.filter(t=>!tipos.some(x=>x.id===t.codigo)).map(t=>({id:t.codigo,nombre:t.nombre}));
    const cambios={tipos:nuevosTipos.map(t=>t.id),rubroPrincipal:false};
    const extra=[];
    if (listas && nuevosTipos.length) extra.push(sql`update docs set data=jsonb_set(data,'{tipos}',${JSON.stringify([...tipos,...nuevosTipos])}::jsonb),updated_at=now() where emp=${emp} and col='config' and id='listas'`);
    if (rub && rub.data.rubro===p.id) {
      const c=configRubro(p);
      extra.push(sql`update docs set data=data||${JSON.stringify({nombre:c.nombre,version:c.version,vocabulario:c.vocabulario,terminos:c.terminos,apoyo:c.apoyo})}::jsonb,updated_at=now()
        where emp=${emp} and col='config' and id='rubro'`);
      cambios.rubroPrincipal=true;
    }
    await sql.transaction([
      ...consultasCatalogo(sql,emp,p),
      ...extra,
      sql`update mr_paquetes set version=${p.version},aplicado=now() where emp=${emp} and rubro=${p.id} and version=${f.version}`,
      sql`insert into mr_paquetes_historial(emp,rubro,de,a,cambios) values(${emp},${p.id},${f.version},${p.version},${JSON.stringify(cambios)}::jsonb)`
    ]);
    const [despues]=await sql`select count(*)::int n from mr_catalogos where emp=${emp}`;
    hechas.push({rubro:p.id,de:f.version,a:p.version,catalogos:despues.n-antes.n,...cambios});
  }
  return hechas;
}
/* Instala los perfiles que sugieren los paquetes de la organización. Los que ya existen (o que la organización borró: quedan
   marcados) no se tocan. Requiere la tabla perfiles (api/_lib.js). */
async function instalarPerfiles(sql,emp) {
  const filas=await sql`select rubro from mr_paquetes where emp=${emp}`;
  const q=[];
  for (const f of filas) for (const x of (paquetes.get(f.rubro)||{perfiles:[]}).perfiles)
    q.push(sql`insert into perfiles(emp,clave,nombre,base,permisos,origen) values(${emp},${x.clave},${x.nombre},${x.base},${x.permisos},${'paquete:'+f.rubro}) on conflict(emp,clave) do nothing returning clave`);
  return q.length?(await sql.transaction(q)).flat().map(r=>r.clave):[];
}
async function historialPaquetes(sql,emp) {
  return sql`select rubro,de,a,cambios,fecha from mr_paquetes_historial where emp=${emp} order by fecha desc limit 20`;
}
async function asignarLicencia(sql,emp,datos) {
  const l=validarLicencia(datos);
  const [,filas]=await sql.transaction([
    sql`select id from empresas where id=${emp} for update`,
    sql`with cambia as (
      update empresas set max_usuarios=${l.usuariosMax},actualizada=now()
      where id=${emp} and (select count(*) from users where emp=${emp})<=${l.usuariosMax} returning id
    )
    insert into mr_organizaciones(emp,licencia,rubros)
      select id,${JSON.stringify(l)}::jsonb,'{}'::text[] from cambia on conflict(emp) do update set
      licencia=excluded.licencia,rubros=array(select unnest(mr_organizaciones.rubros) intersect select unnest(${l.rubros}::text[]))
      returning licencia`
  ]);
  if (!filas.length) throw new ErrorMultirubro(409,'El cupo de la licencia es inferior a los usuarios actuales.');
  return filas[0].licencia;
}
module.exports={ paquete,publicos,configRubro,MENU_OCULTABLE,sinonimos,reglaRubro,puntajes,plantilla,MODULOS,modulo,permitido,consultasSemilla,actualizarPaquetes,instalarPerfiles,historialPaquetes,asignarLicencia };
