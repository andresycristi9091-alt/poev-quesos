const fs=require('node:fs');
const path=require('node:path');
const { z }=require('zod');
const { ErrorMultirubro }=require('./catalogos');

const MODULOS=['procesos','ia','salidas','control'];
const carpeta=path.join(__dirname,'../../paquetes');
const item=z.strictObject({codigo:z.string().regex(/^[A-Z0-9_]{1,20}$/),nombre:z.string().min(1).max(160),
  orden:z.number().int().optional(),color:z.string().regex(/^#[0-9a-f]{6}$/i).optional()});
const tipo=item.extend({secciones:z.array(z.string()),obligatorias:z.array(z.string())});
const esquema=z.strictObject({
  id:z.string().regex(/^[a-z0-9_-]+$/),version:z.number().int().positive(),nombre:z.string(),
  etapas:z.array(item),productos:z.array(item),tipos:z.array(tipo),referencias:z.array(z.string()),
  metadatos:z.record(z.string(),z.string()),senales:z.array(z.string()),sinonimos:z.record(z.string(),z.array(z.string())).optional()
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
  return [...paquetes.values()].map(({id,nombre,version,etapas,referencias,metadatos})=>({id,nombre,version,etapas,referencias,metadatos}));
}
function sinonimos(ids) {
  const r={};
  for (const p of paquetes.values()) {
    if (ids?.length && !ids.includes(p.id)) continue;
    for (const [k,v] of Object.entries(p.sinonimos||{})) r[k]=[...new Set([...(r[k]||[]),...v])];
  }
  return r;
}
function reglaRubro(pista) {
  // Las reglas específicas tienen prioridad sobre los términos del paquete genérico.
  return [...paquetes.values()].filter(x=>x.id!=='generico').find(p=>p.senales.some(s=>pista.includes(s)))?.id ||
    paquetes.get('generico')?.senales.some(s=>pista.includes(s)) && 'generico' || null;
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
function consultasSemilla(sql,emp,p) {
  const filas=[
    ...p.etapas.map(x=>({...x,clase:'etapa'})),...p.productos.map(x=>({...x,clase:'producto'})),
    ...p.tipos.map((x,i)=>({...x,orden:i,clase:'tipo'}))
  ];
  const catalogos=JSON.stringify(filas);
  return [
    sql`insert into mr_organizaciones(emp,rubros) values(${emp},array[${p.id}]::text[])
      on conflict(emp) do update set rubros=case when ${p.id}=any(mr_organizaciones.rubros) then mr_organizaciones.rubros
        else mr_organizaciones.rubros||array[${p.id}]::text[] end`,
    sql`insert into mr_catalogos(emp,clase,codigo,nombre,orden,color)
      select ${emp},x.clase,x.codigo,x.nombre,coalesce(x.orden,0),coalesce(x.color,'') from
        jsonb_to_recordset(${catalogos}::jsonb) as x(clase text,codigo text,nombre text,orden integer,color text)
      on conflict(emp,clase,codigo) do nothing`,
    sql`insert into docs(emp,col,id,data)
      select ${emp},case x.clase when 'etapa' then 'etapas' else 'quesos' end,x.codigo,
        jsonb_build_object('nombre',x.nombre,'orden',coalesce(x.orden,0),'color',coalesce(x.color,''))
      from jsonb_to_recordset(${catalogos}::jsonb) as x(clase text,codigo text,nombre text,orden integer,color text)
      where x.clase in ('etapa','producto') on conflict(emp,col,id) do nothing`,
    sql`insert into docs(emp,col,id,data) values(${emp},'config','listas',jsonb_build_object('tipos',${JSON.stringify(p.tipos.map(x=>({id:x.codigo,nombre:x.nombre})))}::jsonb))
      on conflict(emp,col,id) do nothing`,
    sql`insert into mr_paquetes(emp,rubro,version) values(${emp},${p.id},${p.version})
      on conflict(emp,rubro) do update set version=greatest(mr_paquetes.version,excluded.version)`
  ];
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
module.exports={ paquete,publicos,sinonimos,reglaRubro,plantilla,MODULOS,modulo,permitido,consultasSemilla,asignarLicencia };
