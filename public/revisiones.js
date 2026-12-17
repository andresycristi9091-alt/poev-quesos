/* Supervisión: revisión con observaciones, asignación de responsables y plazos, columnas del tablero y métricas del equipo.
   Lo comparten la app (pantallas de Supervisión, Tablero, documento y editor) y el servidor (api/revision.js), para que
   las reglas que se ven sean exactamente las que se aplican.

   Modelo (dentro de cada documento de la colección poev; solo el servidor lo escribe):
   - revisiones: [{ id, v, decision, usr, rol, ts, comentario, obs: [{ id, tipo, texto, donde, estado, resp, verif, reab }] }]
       decision: devuelto (vuelve a borrador con observaciones), comentario (seguimiento sin cambiar el estado) o
       aprobado (nota de quien aprobó; sus observaciones son sugerencias para la próxima versión).
       estado de cada observación: abierta → corregida (lo marca quien elabora, con su respuesta) → verificada (lo confirma
       quien supervisa; también puede reabrirla).
   - asignado: usuario responsable del documento. plazo: fecha límite (AAAA-MM-DD).
   Nadie borra ni reescribe una ronda: queda como historial de la retroalimentación. */
(function(){
const TIPOS={falta:'Falta',corregir:'Corregir',mejorar:'Mejorar',sugerencia:'Sugerencia'};
const ESTADOS={abierta:'Por corregir',corregida:'Corregida, por verificar',verificada:'Verificada'};
const DECISIONES={devuelto:'Devuelto con observaciones',comentario:'Comentario de seguimiento',aprobado:'Nota de aprobación'};
/* columnas del tablero de documentos, en el orden del flujo */
const COLUMNAS=[
  {id:'sin',t:'Por iniciar',d:'Borradores todavía sin contenido'},
  {id:'ela',t:'En elaboración',d:'Borradores con contenido'},
  {id:'dev',t:'Devueltos',d:'Con observaciones por corregir'},
  {id:'rev',t:'En revisión',d:'Esperan la revisión del supervisor'},
  {id:'apr',t:'Aprobados',d:'Vigentes en planta'}
];
const MAX_OBS=40,MAX_TXT=1000,MAX_COM=2000;
const FECHA=/^\d{4}-\d{2}-\d{2}$/;
const cut=(s,n)=>String(s==null?'':s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g,'').trim().slice(0,n);
const dia=t=>String(t||'').slice(0,10);
const diasEntre=(a,b)=>{const x=Date.parse(a),y=Date.parse(b);return isFinite(x)&&isFinite(y)?(y-x)/864e5:null};

/* ---------- lectura ---------- */
const rondas=p=>Array.isArray(p&&p.revisiones)?p.revisiones.filter(r=>r&&typeof r==='object'):[];
const version=p=>+(p&&p.version)||0;
const lista=(p,f)=>rondas(p).flatMap(r=>(Array.isArray(r.obs)?r.obs:[]).map(o=>({r,o}))).filter(x=>!f||f(x));
/* por corregir en la versión actual (devoluciones y comentarios; las sugerencias de una aprobación no cuentan) */
const pendientes=p=>lista(p,({r,o})=>r.decision!=='aprobado'&&+r.v===version(p)&&o.estado==='abierta');
const porVerificar=p=>lista(p,({r,o})=>r.decision!=='aprobado'&&o.estado==='corregida');
const sugerencias=p=>lista(p,({r,o})=>r.decision==='aprobado'&&o.estado==='abierta');
const ultima=(p,dec)=>rondas(p).filter(r=>!dec||r.decision===dec).sort((a,b)=>String(a.ts).localeCompare(String(b.ts))).at(-1)||null;
/* devolución vigente: el documento está en borrador y su última decisión en esta versión fue devolverlo */
function devolucion(p){
  if(!p||(p.estado||'Borrador')!=='Borrador')return null;
  const d=rondas(p).filter(r=>(r.decision==='devuelto'||r.decision==='aprobado')&&+r.v===version(p)).sort((a,b)=>String(a.ts).localeCompare(String(b.ts))).at(-1);
  return d&&d.decision==='devuelto'?d:null;
}
/* documentos antiguos: «… → Borrador» como última línea del historial (antes de que existieran las observaciones) */
function devueltoAntiguo(p){if(!p||(p.estado||'Borrador')!=='Borrador'||rondas(p).length)return false;const c=(p.cambios||[]).at(-1);return!!(c&&/→ Borrador$/.test(String(c.desc||'')))}
const sinContenido=p=>!(p.pasos||[]).length&&!(p.parametros||[]).length&&!Object.values(p.sec||{}).some(x=>x&&(x.t||x.na));
function columna(p){const st=(p&&p.estado)||'Borrador';
  if(st==='Obsoleto')return null;if(st==='Aprobado')return'apr';if(st==='En revisión')return'rev';
  if(pendientes(p).length||devueltoAntiguo(p))return'dev';return sinContenido(p)?'sin':'ela'}
/* responsable: el asignado (vacío = se dejó sin responsable a propósito); en documentos anteriores a la asignación,
   quien lo envió a revisión o quien aparece en su historial (si es del equipo) */
function responsable(p,nombres){
  if(p&&typeof p.asignado==='string')return{usr:p.asignado,inferido:false};
  const ok=n=>n&&(!nombres||nombres.has(String(n).toLowerCase()));
  const c=[(p&&p.envioRevision||{}).usr,...((p&&p.cambios)||[]).map(x=>x&&x.resp)].find(ok);
  return c?{usr:c,inferido:true}:{usr:'',inferido:true};
}
const vencido=(p,hoy)=>!!(p&&p.plazo&&FECHA.test(p.plazo)&&p.plazo<hoy&&(p.estado||'Borrador')!=='Aprobado'&&p.estado!=='Obsoleto');
const porVencer=(p,hoy,dias=7)=>{if(!p||!p.plazo||vencido(p,hoy)||(p.estado||'Borrador')==='Aprobado'||p.estado==='Obsoleto')return false;const d=diasEntre(hoy,p.plazo);return d!=null&&d>=0&&d<=dias};
/* desde cuándo está en su columna: envío a revisión, última ronda, aprobación o última actualización */
function desde(p){const st=(p&&p.estado)||'Borrador';
  if(st==='En revisión'&&p.envioRevision&&p.envioRevision.ts)return p.envioRevision.ts;
  if(st==='Aprobado'&&p.aprobacion&&p.aprobacion.ts)return p.aprobacion.ts;
  const d=devolucion(p);if(d)return d.ts;return p.actualizado||null}

/* ---------- métricas ----------
   docs: documentos con su código. usr: usuario (o null para todo el equipo). opt: {hoy, nombres (Set en minúsculas), pct(p) 0–100}
   Todo se calcula con lo que el servidor registró: rondas con hora del servidor, firma de aprobación y plazos. */
function metricas(docs,usr,opt){
  const o=opt||{},hoy=o.hoy||new Date().toISOString().slice(0,10),lc=s=>String(s||'').toLowerCase();
  const mios=docs.filter(p=>p&&p.estado!=='Obsoleto'&&(!usr||lc(responsable(p,o.nombres).usr)===lc(usr)));
  const col={sin:0,ela:0,dev:0,rev:0,apr:0};mios.forEach(p=>{const c=columna(p);if(c)col[c]++});
  let devol=0,aprob=0,primera=0,obsT=0,abiertas=0,corregidas=0,verificadas=0,tCorr=[],ciclo=[],conPlazo=0,enPlazo=0,sug=0;
  for(const p of mios){
    const R=rondas(p);devol+=R.filter(r=>r.decision==='devuelto').length;
    for(const {r,o:x} of lista(p)){if(r.decision==='aprobado'){if(x.estado==='abierta')sug++;continue}
      obsT++;if(x.estado==='abierta'&&+r.v===version(p))abiertas++;if(x.estado==='corregida')corregidas++;if(x.estado==='verificada')verificadas++;
      const t=x.resp&&x.resp.ts?diasEntre(r.ts,x.resp.ts):null;if(t!=null&&t>=0)tCorr.push(t)}
    /* versión aprobada: la vigente (aprobada o rigiendo mientras se prepara otra) */
    const va=(p.estado==='Aprobado'&&p.aprobacion)?version(p):(p.vigente&&+p.vigente.v)||0;
    /* lo hecho para esa versión: el borrador de la primera es v0 y se aprueba como v1; las siguientes conservan su número */
    const deVa=x=>+x.v===va||(va===1&&!(+x.v));
    if(va>0){aprob++;if(!R.some(r=>r.decision==='devuelto'&&deVa(r)))primera++;
      const ini=((p.cambios||[]).find(deVa)||(p.cambios||[])[0]||{}).fecha,fin=p.estado==='Aprobado'&&p.aprobacion?p.aprobacion.ts:(p.vigente||{}).ts;
      const d=ini&&fin?diasEntre(ini,fin):null;if(d!=null&&d>=0)ciclo.push(d);
      if(p.plazo&&FECHA.test(p.plazo)&&p.estado==='Aprobado'){conPlazo++;if(String(p.fechaAprob||dia(fin))<=p.plazo)enPlazo++}}
  }
  const prom=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:null;
  const pcts=o.pct?mios.filter(p=>p.estado!=='Aprobado').map(o.pct):[];
  return{total:mios.length,col,vencidos:mios.filter(p=>vencido(p,hoy)).length,porVencer:mios.filter(p=>porVencer(p,hoy)).length,
    devoluciones:devol,aprobados:aprob,primera,tasaPrimera:aprob?primera/aprob:null,
    obs:{total:obsT,abiertas,corregidas,verificadas,sugerencias:sug},diasCorreccion:prom(tCorr),diasCiclo:prom(ciclo),
    plazos:{con:conPlazo,cumplidos:enPlazo},avance:prom(pcts),docs:mios};
}
/* Semáforo de una persona: nunca un puntaje; dice qué mirar y por qué. act = {ultima:{at}} del registro de auditoría */
function semaforo(m,act,opt){
  const o=opt||{},ahora=o.ahora||Date.now(),mot=[];let nivel='ok';
  const sube=n=>{if(n==='riesgo'||(n==='atencion'&&nivel==='ok'))nivel=n};
  if(m.vencidos){sube('riesgo');mot.push(`${m.vencidos} ${m.vencidos===1?'documento vencido':'documentos vencidos'}`)}
  const viejas=(m.docs||[]).flatMap(p=>pendientes(p)).filter(({r})=>diasEntre(r.ts,new Date(ahora).toISOString())>3).length;
  if(viejas){sube('atencion');mot.push(`${viejas} ${viejas===1?'observación lleva':'observaciones llevan'} más de 3 días sin corregir`)}
  const pend=m.col.sin+m.col.ela+m.col.dev,ult=act&&act.ultima&&act.ultima.at?Date.parse(act.ultima.at):null;
  if(pend&&(!ult||ahora-ult>5*864e5)){sube('atencion');mot.push(ult?'sin actividad en los últimos 5 días con trabajo pendiente':'sin actividad registrada con trabajo pendiente')}
  if(m.porVencer){mot.push(`${m.porVencer} ${m.porVencer===1?'vence':'vencen'} en los próximos 7 días`);sube('atencion')}
  return{nivel,motivos:mot,t:{ok:'Al día',atencion:'Requiere atención',riesgo:'Con atrasos'}[nivel]};
}

/* ---------- escritura (solo en el servidor: api/revision.js) ----------
   u = {n: usuario, r: rol, aprobar: puede aprobar, escribir: puede editar}
   ctx = {ts: hora del servidor (ISO), hoy: fecha de Chile, id: generador de ids, miembros: nombres de usuario de la empresa}
   Devuelve {doc, op, info, resp} o {error, status}. Nunca modifica `doc`. */
function limpiarObs(L,tipoFijo,id){
  return(Array.isArray(L)?L:[]).slice(0,MAX_OBS).map(x=>{const d=x&&x.donde||{};return{
    id:id(),tipo:tipoFijo||(TIPOS[x&&x.tipo]?x.tipo:'corregir'),texto:cut(x&&x.texto,MAX_TXT),
    donde:{ubic:cut(d.ubic,120),campo:cut(d.campo,120),ancla:cut(d.ancla,120)},estado:'abierta'}}).filter(x=>x.texto);
}
const err=(status,error)=>({status,error});
function aplicar(doc,accion,b,u,ctx){
  const p=structuredClone(doc||{}),st=p.estado||'Borrador',id=ctx.id,nota=o=>o&&(o.comentario||o.obs&&o.obs.length);
  if(!u||!u.escribir)return err(403,'Tu usuario es solo de lectura');
  if(st==='Obsoleto')return err(409,'El documento está obsoleto: ya no se revisa ni se asigna');
  const ronda=(decision,tipoFijo)=>({id:id(),v:version(p),decision,usr:u.n,rol:u.r,ts:ctx.ts,comentario:cut(b.comentario,MAX_COM),obs:limpiarObs(b.obs,tipoFijo,id)});
  if(accion==='devolver'){
    if(!u.aprobar)return err(403,'Solo el supervisor o un aprobador puede devolver un documento con observaciones');
    if(st!=='En revisión')return err(409,'El documento ya no está en revisión (otra persona lo cambió). Actualiza la página.');
    const r=ronda('devuelto');if(!nota(r))return err(400,'Escribe qué falta o qué mejorar: al menos una observación o un comentario');
    p.revisiones=[...rondas(p),r];p.estado='Borrador';delete p.envioRevision;p.actualizado=ctx.hoy;
    const n=r.obs.length;p.cambios=[...(p.cambios||[]),{v:version(p),fecha:ctx.hoy,desc:`Devuelto con ${n?n+' '+(n===1?'observación':'observaciones'):'comentarios'} → Borrador`,resp:u.n}];
    return{doc:p,op:'revision_devuelta',info:{estado:'Borrador',de:'En revisión',version:version(p),obs:n,titulo:cut(p.titulo,120)||undefined},resp:{ronda:r.id}};
  }
  if(accion==='comentar'){
    if(!u.aprobar)return err(403,'Solo el supervisor o un aprobador puede dejar observaciones');
    const ap=b.decision==='aprobado';
    if(ap&&st!=='Aprobado')return err(409,'La nota de aprobación se agrega a un documento aprobado');
    if(!ap&&!['Borrador','En revisión'].includes(st))return err(409,'Para comentar un documento aprobado, crea una versión nueva o agrega una nota de aprobación');
    const r=ronda(ap?'aprobado':'comentario',ap?'sugerencia':null);if(!nota(r))return err(400,'Escribe un comentario o al menos una observación');
    p.revisiones=[...rondas(p),r];
    return{doc:p,op:ap?'revision_nota_aprobacion':'revision_comentario',info:{version:version(p),obs:r.obs.length,titulo:cut(p.titulo,120)||undefined},resp:{ronda:r.id}};
  }
  if(accion==='responder'||accion==='verificar'){
    const R=rondas(p).map(r=>({...r,obs:(r.obs||[]).map(o=>({...o}))})),r=R.find(x=>x.id===b.ronda),o=r&&r.obs.find(x=>x.id===b.obs);
    if(!o)return err(404,'No se encontró esa observación (puede que se haya actualizado). Actualiza la página.');
    const a=b.estado;
    if(accion==='responder'){
      if(!['corregida','abierta'].includes(a))return err(400,'Estado no válido');
      if(o.estado==='verificada')return err(409,'Esa observación ya fue verificada por el supervisor');
      if(a==='abierta'&&o.resp&&o.resp.usr!==u.n&&!u.aprobar)return err(403,'Solo quien la marcó como corregida puede deshacerlo');
      if(a==='corregida')o.resp={usr:u.n,ts:ctx.ts,texto:cut(b.texto,MAX_TXT)};else delete o.resp;
      o.estado=a;
    }else{
      if(!u.aprobar)return err(403,'Solo el supervisor o un aprobador puede verificar una observación');
      if(!['verificada','abierta'].includes(a))return err(400,'Estado no válido');
      if(a==='verificada'){o.verif={usr:u.n,ts:ctx.ts};delete o.reab}else{o.reab={usr:u.n,ts:ctx.ts,texto:cut(b.texto,MAX_TXT)};delete o.verif}
      o.estado=a;
    }
    p.revisiones=R;
    return{doc:p,op:accion==='responder'?(a==='corregida'?'observacion_corregida':'observacion_abierta'):(a==='verificada'?'observacion_verificada':'observacion_reabierta'),info:{obs:o.id,ronda:r.id,titulo:cut(p.titulo,120)||undefined}};
  }
  if(accion==='asignar'){
    const nuevo=cut(b.asignado,60),plazo=b.plazo==null?p.plazo||'':cut(b.plazo,10),M=ctx.miembros||[];
    if(plazo&&!FECHA.test(plazo))return err(400,'La fecha del plazo no es válida');
    const real=nuevo?M.find(n=>n.toLowerCase()===nuevo.toLowerCase()):'';
    if(nuevo&&!real)return err(400,'Esa persona no tiene acceso a esta empresa');
    if(!u.aprobar){
      const toma=real===u.n&&!p.asignado&&plazo===(p.plazo||'');
      if(!toma)return err(403,'Solo el supervisor o un aprobador puede asignar o reasignar documentos y fijar plazos. Puedes tomar un documento que no tenga responsable.');
    }
    const antes={asignado:p.asignado||'',plazo:p.plazo||''};
    p.asignado=real||'';
    if(plazo)p.plazo=plazo;else delete p.plazo;
    return{doc:p,op:'asignado',info:{asignado:real||null,plazo:plazo||null,antes,titulo:cut(p.titulo,120)||undefined}};
  }
  return err(400,'Acción desconocida');
}

const API={TIPOS,ESTADOS,DECISIONES,COLUMNAS,FECHA,rondas,lista,pendientes,porVerificar,sugerencias,ultima,devolucion,devueltoAntiguo,sinContenido,columna,responsable,vencido,porVencer,desde,metricas,semaforo,aplicar,diasEntre};
if(typeof module==='object'&&module.exports)module.exports=API;else window.Revisiones=API;
})();
