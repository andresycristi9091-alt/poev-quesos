const L=require('./_lib');
const {sql}=L;
const {randomBytes,randomUUID}=require('crypto');
const {isDeepStrictEqual}=require('util');
const {estructura}=require('../public/secciones');
const EV=require('../public/evaluacion');
const {verificar}=require('../lib/multirubro/control');
const {acceso}=require('../lib/multirubro/repositorio');
const P=require('../lib/multirubro/paquetes');
const {firma}=require('./db');
const J=JSON.stringify;
const pendiente=f=>['Revisión de avance','Revisión final'].includes(f);
function exigir(ok,status=403,message='Acceso restringido'){
  if(!ok) throw Object.assign(new Error(message),{status});
}
const texto=(s,n=2000)=>typeof s==='string'?s.trim().slice(0,n):'';
const foto=id=>typeof id==='string' && /^[\w.~-]{1,100}$/.test(id)?id:null;

// Lista explícita de campos divulgables. Nunca serializar el modelo completo en la ruta pública.
function ficha(d){
  const m=d.datos, fotos=m.proceso?.metadatos_rubro?.fotos_por_paso||{};
  return {codigo:d.codigo,titulo:texto(d.titulo),version:d.version,
    pasos:(Array.isArray(m.pasos)?m.pasos:[]).map(s=>({
      accion:texto(s?.accion||s?.actividad,10000),punto:texto(s?.punto||s?.criterio,10000),
      foto:foto(s?.foto||fotos[s?.id])
    }))};
}
function adjuntos(d){
  const m=d.datos;
  return [foto(m.diagrama),...(Array.isArray(m.anexos)?m.anexos.map(a=>foto(a?.foto)):[])].filter(Boolean);
}
async function imagen(res,emp,id,f,extras=[]){
  exigir(extras.includes(id)||f.pasos.some(x=>x.foto===id),404);
  const [b]=await sql`select mime,encode(data,'base64') bytes from blobs where emp=${emp} and id=${id}
    and mime in ('image/jpeg','image/png','image/webp')`;
  exigir(b,404);
  res.setHeader('Content-Type',b.mime);
  res.setHeader('X-Content-Type-Options','nosniff');
  return res.send(Buffer.from(b.bytes,'base64'));
}
/* ¿La versión publicada sigue rigiendo? Al aprobar una versión nueva, dejar obsoleto el procedimiento o retirarlo, la
   ficha antigua deja de mostrarse aunque nadie haya retirado la publicación. */
async function rige(emp,clave,version){
  const id=clave.slice(clave.indexOf('/')+1);
  if(clave.startsWith('poev/')){
    const [d]=await sql`select data->>'estado' estado,data->>'version' ver,data#>>'{vigente,v}' vig
      from docs where emp=${emp} and col='poev' and id=${id}`;
    if(!d || d.estado==='Obsoleto') return false;
    const v=d.estado==='Aprobado'?d.ver:d.vig;
    return v!=null && Number(v)===Number(version);
  }
  if(!clave.startsWith('mr/') || !/^[a-f0-9-]{36}$/.test(id)) return false;
  const [d]=await sql`select vigente from mr_procesos where emp=${emp} and id=${id}`;
  return d?.vigente!=null && Number(d.vigente)===Number(version);
}
const hoyUTC=()=>new Date().toISOString().slice(0,10);
async function publico(q,res,req){
  // la ficha pública no pide sesión: un tope por dirección (holgado, una planta suele salir por una sola IP) frena el abuso
  exigir(!await L.frenar('qr:'+L.ip(req),1200,10),429,'Demasiadas consultas desde esta red. Espera unos minutos.');
  exigir(typeof q.token==='string' && /^[\w-]{32}$/.test(q.token),404);
  const [p]=await sql`select emp,clave,publicado from sv_productos join empresas on empresas.id=emp
    where token=${q.token} and estado='activa'`;
  exigir(p?.publicado,404,'Publicación retirada o no disponible.');
  exigir(!p.publicado.vence || p.publicado.vence>=hoyUTC(),410,'Esta ficha venció. Pide a tu jefatura la ficha actualizada.');
  exigir(await rige(p.emp,p.clave,p.publicado.version),410,'Esta ficha corresponde a una versión que ya no rige. Pide a tu jefatura la ficha actualizada.');
  if(q.foto) return imagen(res,p.emp,q.foto,p.publicado);
  if(!q.repite) await sql`update sv_productos set lecturas=lecturas+1,leida=now() where emp=${p.emp} and clave=${p.clave} and token=${q.token}`;
  return res.json(p.publicado);
}
async function producto(emp,k){
  const id=k.slice(k.indexOf('/')+1);
  if(k.startsWith('poev/')){
    const [d]=await sql`select id codigo,data datos,data->>'titulo' titulo,coalesce(data->>'estado','Borrador') estado,
      data->'version' version,updated_at::text marca from docs where emp=${emp} and col='poev' and id=${id}`;
    return d;
  }
  exigir(k.startsWith('mr/') && /^[a-f0-9-]{36}$/.test(id),400);
  const [d]=await sql`select codigo,modelo datos,modelo#>>'{proceso,nombre}' titulo,estado,version,
    revision::text marca,tipo from mr_procesos where emp=${emp} and id=${id}`;
  return d;
}
async function validar(u,k,d){
  if(k.startsWith('mr/')){
    const cfg=await acceso(sql,u).ajustes();
    exigir(P.modulo(cfg,'control'));
    const formato=P.plantilla(cfg,d.datos.proceso.rubro,d.tipo);
    verificar({modelo:d.datos},formato);
    return formato;
  }
  const c=Object.fromEntries((await sql`select id,data from docs where emp=${u.e} and col='config' and id in ('estructura','campos','rubro')`).map(r=>[r.id,r.data||{}]));
  const errores=EV.bloqueos({...d.datos,codigo:d.codigo},'aprobar',{
    secciones:estructura(c.estructura||{},d.datos.tipo||'POEV'),tablas:EV.tablasDe(c.campos||{}),politica:(c.rubro||{}).politica});
  exigir(!errores.length,400,errores.slice(0,5).map(e=>e.motivo).join(' · '));
}

// La firma, la versión y la decisión se confirman juntas. Una actualización vacía
// falla con 22012 y revierte toda la transacción incluso con el driver HTTP.
function aprobar(u,k,d,autor,formato){
  const emp=u.e,id=k.slice(k.indexOf('/')+1);
  if(k.startsWith('poev/')){
    const r=firma(u,d.datos,{...d.datos,estado:'Aprobado'},d.estado,'Aprobado');
    const nueva={...d.datos,...r.fix,estado:'Aprobado'};
    const col='poev/'+id+'/versiones';
    return [
      sql`with cambios as (update docs set data=${J(nueva)}::jsonb,updated_at=now()
        where emp=${emp} and col='poev' and id=${id} and updated_at=${d.marca} returning id)
        select 1/count(*) from cambios`,
      sql`update docs set data=data||${J(r.retirar.marca)}::jsonb where emp=${emp} and col=${col} and data->>'estado'='Aprobado'`,
      sql`insert into docs(emp,col,id,data) values(${emp},${col},${'v'+nueva.version},${J(r.snap)}::jsonb)`
    ];
  }
  const v=Math.max(1,d.version);
  return [
    sql`with cambios as (update mr_procesos set estado='Aprobado',version=${v},vigente=${v},revision=revision+1,
      modelo=jsonb_set(modelo,'{proceso,version}',to_jsonb(${String(v)}::text)),actualizada=now()
      where emp=${emp} and id=${id} and revision=${d.marca} returning id) select 1/count(*) from cambios`,
    sql`update mr_versiones set estado='Obsoleto' where emp=${emp} and proceso=${id} and estado='Aprobado'`,
    sql`insert into mr_versiones(emp,proceso,version,codigo,tipo,modelo,firmas,estado,fecha)
      select emp,id,version,codigo,tipo,modelo,${J({elaboro:autor,aprobo:u.n,reviso:u.n,rol:u.r,plantilla:formato,fecha:new Date()})}::jsonb,estado,actualizada
      from mr_procesos where emp=${emp} and id=${id}`,
    sql`insert into mr_eventos(emp,proceso,anterior,estado,version,usuario,rol,comentario)
      values(${emp},${id},${d.estado},'Aprobado',${v},${u.n},${u.r},'Revisión final de supervisión')`
  ];
}
async function panel(u,links,admin){
  const e=u.e;
  const usuarios=admin?await sql`select id,name,role from users where emp=${e} order by name`:[];
  const ids=[u.id,...links.filter(x=>x.supervisor===u.id).map(x=>x.autor)];
  const filas=await sql`select 'poev/'||id clave,id codigo,data->>'titulo' titulo,updated_at fecha,data->>'estado' estado
    from docs where emp=${e} and col='poev' and (${admin} or exists (
      select 1 from sv_productos sv where sv.emp=docs.emp and sv.clave='poev/'||docs.id and sv.autor=any(${ids}::int[])))`;
  if((await sql`select to_regclass('mr_eventos') ok`)[0].ok && P.modulo(await acceso(sql,u).ajustes(),'control'))
    filas.push(...await sql`select 'mr/'||id::text clave,codigo,modelo#>>'{proceso,nombre}' titulo,actualizada fecha,estado from mr_procesos where emp=${e}
      and (${admin} or exists (select 1 from sv_productos sv where sv.emp=mr_procesos.emp
        and sv.clave='mr/'||mr_procesos.id::text and sv.autor=any(${ids}::int[])))`);
  const datos=await sql`select clave,autor,rev,fase,ronda,eventos->-1 ultimo,token from sv_productos
    where emp=${e} and (${admin} or autor=any(${ids}::int[]))`;
  const porClave=new Map(datos.map(p=>[p.clave,p]));
  const lista=filas.filter(d=>admin||porClave.has(d.clave)).map(d=>{
    const p=porClave.get(d.clave);
    return {...d,...p,fase:d.estado==='Aprobado'?'Aprobado':p?.fase==='Aprobado'?'En desarrollo':p?.fase||d.estado};
  });
  for(const x of links.filter(x=>x.autor===u.id||x.supervisor===u.id)){
    const clave='chat/'+x.autor+'/'+x.supervisor;
    lista.push({...porClave.get(clave),clave,titulo:x.autor===u.id?x.revisor:x.nombre,fase:'Chat'});
  }
  return {id:u.id,admin,usuarios,links,lista};
}
async function solicitud(req,res){
  const q=req.query||{},get=req.method==='GET';
  await L.ensure();
  if(get && q.token!=null) return publico(q,res,req);
  const u=await L.me(req);
  exigir(u,401,'Vuelve a iniciar sesión.');
  exigir(!u.cambiar && (L.canWrite(u)||u.r==='supervisor'));
  exigir(get||req.method==='POST',405);
  const b=get?q:await L.body(req),a=b.accion,k=texto(b.clave,200),e=u.e,admin=L.isAdmin(u);
  const links=await sql`select v.*,s.name revisor,w.name nombre from sv_vinculos v
    join users s on s.id=v.supervisor and s.emp=v.emp and s.role='supervisor'
    join users w on w.id=v.autor and w.emp=v.emp
    where v.emp=${e} and (${admin} or v.autor=${u.id} or v.supervisor=${u.id})`;
  const link=links.find(x=>x.supervisor===u.id);
  if(get && !k) return res.json(await panel(u,links,admin));
  const ok=async(info={})=>{
    await L.audit(req,u,'sv_'+a,'supervision',k,info);
    return res.json({ok:true,...info});
  };
  if(!get && a==='permiso'){
    const [v]=await sql`update sv_vinculos set crear=${b.crear===true}
      where emp=${e} and autor=${u.id} and supervisor=${b.supervisor} and delegar returning supervisor,crear`;
    exigir(v);
    return ok(v);
  }
  if(!get && a==='vincular'){
    const {supervisor,autor}=b;
    exigir(admin && Number.isInteger(supervisor) && supervisor!==autor);
    exigir(autor==null || autor===0 || (Number.isInteger(autor) && autor>0),400,'Selecciona una persona válida.');
    if(!autor) await sql`delete from sv_vinculos where emp=${e} and supervisor=${supervisor}`;
    else {
      const [v]=await sql`insert into sv_vinculos(emp,supervisor,autor,crear,delegar)
        select ${e},s.id,w.id,${b.crear===true},${b.delegar===true} from users s,users w where s.emp=${e} and w.emp=${e}
          and s.id=${supervisor} and w.id=${autor} and s.role='supervisor' and w.role in ('admin','editor','aprobador')
        on conflict(supervisor) do update set autor=excluded.autor,crear=excluded.crear,delegar=excluded.delegar returning supervisor`;
      exigir(v);
    }
    return ok({supervisor,autor,crear:b.crear===true,delegar:b.delegar===true});
  }
  if(!get && a==='crear'){
    exigir(link?.crear);
    const id='POEV-SV-'+randomBytes(5).toString('hex').toUpperCase();
    const titulo=texto(b.titulo,200);
    exigir(titulo,400,'Escribe el título.');
    await sql.transaction([
      sql`select 1/count(*) from (select supervisor from sv_vinculos where emp=${e} and supervisor=${u.id} and crear for share) activo`,
      sql`insert into sv_productos(emp,clave,autor) values(${e},${'poev/'+id},${u.id})`,
      sql`insert into docs(emp,col,id,data) values(${e},'poev',${id},${J({tipo:'POEV',titulo,estado:'Borrador',version:0,sec:{},pasos:[],firmas:{},quesos:[]})}::jsonb)`
    ]);
    return ok({clave:'poev/'+id});
  }
  const chat=k.startsWith('chat/');
  if(chat) exigir(links.some(x=>k==='chat/'+x.autor+'/'+x.supervisor && [x.supervisor,x.autor].includes(u.id)));
  let [p]=await sql`select p.*,w.name nombre from sv_productos p left join users w on w.emp=p.emp and w.id=p.autor
    where p.emp=${e} and clave=${k}`;
  if(!get && a==='asignar'){
    exigir(Number.isInteger(b.autor)&&b.autor>0,400,'Selecciona un autor.');
    exigir(admin && !chat && await producto(e,k));
    exigir(!p || (!p.ronda && !p.rev && !p.token),409,'El historial ya tiene autor.');
    const [r]=await sql`insert into sv_productos(emp,clave,autor) select emp,${k},id from users where emp=${e} and id=${b.autor}
      and role in ('admin','editor','aprobador') on conflict(emp,clave) do update set autor=excluded.autor
      where sv_productos.rev=0 returning autor`;
    exigir(r);
    return ok({autor:r.autor});
  }
  const propio=p?.autor===u.id, revisa=link?.autor!=null && link.autor===p?.autor;
  exigir(chat||propio||revisa||admin);
  if(chat&&!p){
    if(get)return res.json({rev:0,eventos:[],fase:'Chat',propio:u.id===Number(k.split('/')[1])});
    [p]=await sql`insert into sv_productos(emp,clave,autor,fase) values(${e},${k},${Number(k.split('/')[1])},'Chat')
      on conflict do nothing returning *`;
    exigir(p,409,'La conversación cambió. Actualiza.');
    p.nombre=links.find(x=>x.autor===p.autor).nombre;
  }
  if(!chat && k.startsWith('mr/') && a!=='revocar'){
    const cfg=await acceso(sql,u).ajustes();
    exigir(P.modulo(cfg,'control'));
  }
  const d=chat?null:await producto(e,k);
  exigir(chat||d,404);
  if(!p){
    exigir(get && admin);
    const vista=ficha(d);
    if(q.foto)return imagen(res,e,q.foto,vista,adjuntos(d));
    return res.json({d,fase:d.estado,ronda:0,eventos:[],vista,adjuntos:adjuntos(d)});
  }
  let {eventos,rev,fase,ronda,token,publicado}=p;
  if(fase==='Aprobado' && d?.estado!=='Aprobado') fase='En desarrollo';
  const n=get && q.ronda?Number(q.ronda):ronda;
  exigir(Number.isInteger(n) && n>=0 && n<=ronda,400,'Ronda inválida.');
  const envio=n?(await sql`select contenido from sv_envios where emp=${e} and clave=${k} and ronda=${n}`)[0]?.contenido:null;
  if(get){
    exigir(!n||envio,404);
    const actual=q.ronda && n?envio:d;
    const vista=chat?null:ficha(actual);
    if(q.foto) {exigir(vista,404);return imagen(res,e,q.foto,vista,adjuntos(actual))}
    const uso=admin && token?{lecturas:p.lecturas||0,leida:p.leida||null}:{};
    return res.json({rev,fase,ronda,eventos,d:actual,vista,propio,revisa,token,publicado,...uso,adjuntos:actual?adjuntos(actual):[],
      editable:!!(propio && link?.crear && k.startsWith('poev/POEV-SV-') && d?.estado==='Borrador'),cambio:!!envio && envio.marca!==d?.marca});
  }
  exigir(rev===b.rev,409,'Hay novedades. Actualiza antes de continuar.');
  const nota=texto(b.texto),ops=[];
  const evento={id:randomUUID(),accion:a,usuario:u.n,uid:u.id,fecha:new Date(),texto:nota,ronda};
  const ref=eventos.find(x=>x.id===b.ref);
  const abierta=x=>!['resolver','completar'].includes(eventos.filter(y=>y.ref===x.id && ['resolver','reabrir','completar'].includes(y.accion)).at(-1)?.accion);
  const bloqueada=()=>eventos.some(x=>x.tipo==='Obligatoria' && abierta(x));
  if(chat) exigir(['mensaje','tarea','completar','responder'].includes(a));
  switch(a){
    case 'editar': {
      exigir(propio && link?.crear && d.estado==='Borrador' && k.startsWith('poev/POEV-SV-'));
      exigir(b.marca===d.marca,409,'El documento cambió.');
      const titulo=texto(b.titulo,200),etapa=texto(b.etapa,80);
      exigir(titulo && Array.isArray(b.pasos) && b.pasos.length<=150,400,'Revisa el título y los pasos.');
      const pasos=b.pasos.map(s=>({accion:texto(s.accion),punto:texto(s.punto)}));
      ops.push(sql`with cambios as (update docs set data=data||${J({titulo,etapa,pasos})}::jsonb,updated_at=now()
        where emp=${e} and col='poev' and id=${d.codigo} and updated_at=${d.marca} returning id)
        select 1/count(*) from cambios`);
      break;
    }
    case 'avance': case 'final':
      exigir(propio && L.canWrite(u) && links.some(x=>x.autor===u.id) && !pendiente(fase) && d.estado==='Borrador',403,'Se necesita un borrador propio y supervisión asignada.');
      exigir(d.marca===b.marca,409,'Actualiza el producto antes de enviarlo.');
      if(a==='final'){
        exigir(!bloqueada(),409,'Quedan observaciones obligatorias abiertas.');
        await validar(u,k,d);
      }
      fase=a==='avance'?'Revisión de avance':'Revisión final';
      evento.ronda=++ronda;
      ops.push(sql`insert into sv_envios(emp,clave,ronda,contenido) values(${e},${k},${ronda},${J(d)}::jsonb)`);
      break;
    case 'retirar':
      exigir(propio && pendiente(fase));fase='En desarrollo';break;
    case 'devolver': case 'rechazar': case 'validar': case 'aprobar':
      exigir(revisa && pendiente(fase));
      if(a==='devolver'||a==='rechazar'){
        exigir(a==='devolver'||fase==='Revisión final');
        exigir(nota,400,'Indica el motivo de la decisión.');
        fase=a==='devolver'?'Con observaciones':'Rechazado';
      } else {
        exigir((a==='aprobar')===(fase==='Revisión final'));
        exigir(!bloqueada(),409,'Quedan correcciones obligatorias abiertas.');
        if(a==='aprobar'){
          exigir(isDeepStrictEqual(d,envio),409,'El contenido cambió. Devuelve la solicitud para un nuevo envío.');
          ops.push(...aprobar(u,k,d,p.nombre,await validar(u,k,d)));
          fase='Aprobado';
        } else fase='Avance validado';
      }
      break;
    case 'observar':
      exigir(revisa && d.estado!=='Aprobado' && ['Obligatoria','Sugerencia','Consulta'].includes(b.tipo));
      exigir(nota,400,'Describe la observación.');
      evento.tipo=b.tipo;evento.lugar=texto(b.lugar,500);
      exigir(!b.ronda||(Number.isInteger(b.ronda)&&b.ronda>0&&b.ronda<=ronda),400);
      evento.ronda=b.ronda||0;break;
    case 'mensaje': case 'tarea': case 'responder':
      exigir(chat||revisa||(propio && links.some(x=>x.autor===u.id)));
      exigir(nota,400,'Escribe un mensaje.');
      if(a==='responder'){exigir(ref);evento.ref=ref.id}
      if(a==='tarea'){
        exigir(/^\d{4}-\d\d-\d\d$/.test(b.plazo),400,'Indica una fecha.');
        evento.plazo=b.plazo;evento.responsable=p.nombre;
      }
      break;
    case 'completar': case 'atender': case 'resolver': case 'reabrir':
      exigir(ref && (a==='completar'?ref.accion==='tarea' && propio:
        ref.accion==='observar' && (a==='atender'?propio:revisa) && d.estado!=='Aprobado'));
      evento.ref=ref.id;break;
    case 'publicar':
      exigir(admin && d.estado==='Aprobado' && d.marca===b.marca);
      // Impedir que una edición simultánea publique una ficha que ya no fue aprobada.
      ops.push(k.startsWith('poev/')
        ? sql`select 1/count(*) from (select id from docs where emp=${e} and col='poev'
            and id=${d.codigo} and updated_at=${d.marca} and data->>'estado'='Aprobado' for share) vigente`
        : sql`select 1/count(*) from (select id from mr_procesos where emp=${e} and id=${k.slice(3)}
            and revision=${d.marca} and estado='Aprobado' for share) vigente`);
      publicado=ficha(d);
      exigir(publicado.pasos.length && publicado.pasos.every(s=>s.accion),400,'La ficha requiere pasos completos.');
      if(!b.fotos) publicado.pasos.forEach(s=>s.foto=null);
      // vencimiento opcional de la ficha (días desde hoy); sin él, rige mientras la versión publicada siga vigente
      {const dias=Number(b.dias);if(Number.isInteger(dias) && dias>=1 && dias<=730) publicado.vence=new Date(Date.now()+dias*864e5).toISOString().slice(0,10);}
      token=token||randomBytes(24).toString('base64url');
      break;
    case 'revocar':
      exigir(admin && token);token=null;publicado=null;break;
    default: exigir(false,400,'Acción desconocida.');
  }
  evento.fase=fase;
  const permisos=[sql`select 1/count(*) from (select id from users where id=${u.id} and emp=${e}
    and role=${u.r} and sv=${u.ce?u.svl:u.sv} and not cambiar for share) autorizado`]; // miembro de otra empresa: su fila vinculada lleva su propia versión
  if(chat) permisos.push(sql`select 1/count(*) from (select supervisor from sv_vinculos where emp=${e}
    and supervisor=${Number(k.split('/')[2])} and autor=${p.autor} for share) v`);
  if(link) permisos.push(sql`select 1/count(*) from (select supervisor from sv_vinculos where emp=${e} and supervisor=${u.id}
    and autor=${link.autor} and crear=${link.crear} for share) v`);
  await sql.transaction([...permisos,
    sql`with cambios as (update sv_productos set eventos=eventos||${J([evento])}::jsonb,
      rev=rev+1,ronda=${ronda},fase=${fase},token=${token},publicado=${publicado?J(publicado):null}::jsonb
      where emp=${e} and clave=${k} and autor=${p.autor} and rev=${rev} returning rev)
      select 1/count(*) from cambios`,...ops]);
  return ok({fase,ronda});
}
module.exports=async(req,res)=>{
  L.nocache(res);
  try{return await solicitud(req,res)}
  catch(err){
    if(['22012','23505'].includes(err.code))return res.status(409).json({error:'El producto cambió. Actualiza la ficha.'});
    if(err.status>=400 && err.status<500)return res.status(err.status).json({error:err.message});
    L.fail(res,err);
  }
};
