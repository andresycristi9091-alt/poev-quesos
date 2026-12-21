/* Fase 4.3 · Listas de verificación y registros en terreno.
   Cualquier documento con versión vigente se puede ejecutar como lista de verificación: cada paso es un punto a revisar
   (Cumple / No cumple / No aplica), con valor medido y observación. Un «No cumple» exige observación. El resultado es
   conforme, con observaciones (algún punto no crítico no cumple) o no conforme (algún punto ★ crítico no cumple).
   Datos: colección «registros» (api/db.js), un documento por ejecución, solo se crea: un registro firmado no se corrige,
   se registra otro. El servidor rehace la lista desde la versión vigente, valida, calcula el resultado y pone la firma
   (quién y cuándo). Lo puede crear cualquier persona con usuario, también un operador de solo lectura.
   Sin red, el registro queda en una cola en este equipo y se envía solo cuando vuelve la conexión.
   La ubicación se agrega solo si la persona la pide (botón «Agregar mi ubicación»). */
(function(){
const RESP={si:'Cumple',no:'No cumple',na:'No aplica'};
const RESULTADOS={conforme:'Conforme',observaciones:'Con observaciones','no-conforme':'No conforme',incompleto:'Incompleto'};
const txt=(v,n)=>String(v==null?'':v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').trim().slice(0,n);
const num=v=>{const x=Number(v);return Number.isFinite(x)?x:null};
function partes(s){
  s=s||{};const sim=String(s.sim||''),ctl=String(s.control||'').trim();
  if(s.riesgo!=null)return{crit:ctl,riesgo:String(s.riesgo||'').trim()};
  return sim.includes('⚠')&&!sim.includes('★')?{crit:'',riesgo:ctl}:{crit:ctl,riesgo:''};
}
/* la lista sale de los pasos de la versión vigente */
function items(doc){
  return ((doc&&doc.pasos)||[]).map((s,i)=>{s=s||{};const q=partes(s),sim=String(s.sim||'');
    return{id:'p'+(i+1),n:i+1,txt:txt(s.accion,300)||('Paso '+(i+1)),crit:txt(q.crit,300),riesgo:txt(q.riesgo,300),critico:sim.includes('★')}});
}
function limpiarItem(x){x=x||{};return{id:txt(x.id,20),n:Math.max(0,parseInt(x.n)||0),txt:txt(x.txt,300),crit:txt(x.crit,300),riesgo:txt(x.riesgo,300),critico:!!x.critico,
  r:Object.hasOwn(RESP,x.r)?x.r:'',valor:txt(x.valor,80),obs:txt(x.obs,500)}}
function limpiar(x){x=x&&typeof x==='object'?x:{};
  const g=x.geo&&typeof x.geo==='object'?{lat:num(x.geo.lat),lng:num(x.geo.lng),acc:num(x.geo.acc)}:null;
  const geo=g&&g.lat!=null&&g.lng!=null&&Math.abs(g.lat)<=90&&Math.abs(g.lng)<=180?{lat:+g.lat.toFixed(6),lng:+g.lng.toFixed(6),acc:g.acc==null?null:Math.round(g.acc)}:null;
  const o={plantilla:txt(x.plantilla,120).toUpperCase(),version:Math.max(0,parseInt(x.version)||0),titulo:txt(x.titulo,200),
    items:(Array.isArray(x.items)?x.items:[]).slice(0,200).map(limpiarItem),nota:txt(x.nota,1000),geo,
    inicio:/^\d{4}-\d\d-\d\dT[\d:.]+Z$/.test(String(x.inicio||''))?String(x.inicio):'',lote:txt(x.lote,60),maquina:txt(x.maquina,120),cid:txt(x.cid,40)};
  if(x.enCola)o.enCola=true;
  return o;
}
/* respuestas del navegador sobre la lista rehecha por el servidor: solo cuentan r, valor y obs de cada punto */
function combinar(base,resp){const m=new Map((resp||[]).map(r=>[r&&r.id,r||{}]));
  return(base||[]).map(b=>{const r=m.get(b.id)||{};return limpiarItem({...b,r:r.r,valor:r.valor,obs:r.obs})})}
function validar(x){const e=[];x=x||{};const L=x.items||[];
  if(!L.length)e.push('La lista no tiene puntos que revisar.');
  const sin=L.filter(i=>!i.r);if(sin.length)e.push(sin.length===1?'Falta responder el punto '+sin[0].n+'.':'Faltan '+sin.length+' puntos por responder (el primero es el '+sin[0].n+').');
  const obs=L.filter(i=>i.r==='no'&&!String(i.obs||'').trim());if(obs.length)e.push('Explica qué pasó en el punto '+obs[0].n+' (No cumple).');
  return{ok:!e.length,errores:e}}
function resultado(x){const L=(x&&x.items)||[];if(!L.length||L.some(i=>!i.r))return'incompleto';
  if(L.some(i=>i.r==='no'&&i.critico))return'no-conforme';if(L.some(i=>i.r==='no'))return'observaciones';return'conforme'}
function cuenta(x){const c={si:0,no:0,na:0,falta:0};for(const i of (x&&x.items)||[])c[i.r||'falta']++;return c}
/* resumen por documento: cuántas ejecuciones, cuántas no conformes y la última */
function resumen(regs,hoy){const por={};let total=0,hoyN=0,nc=0,obs=0;
  for(const r of regs||[]){if(!r||!r.plantilla)continue;total++;const f=String((r.firma&&r.firma.ts)||'').slice(0,10);if(hoy&&f===hoy)hoyN++;
    if(r.resultado==='no-conforme')nc++;else if(r.resultado==='observaciones')obs++;
    const p=por[r.plantilla]=por[r.plantilla]||{n:0,nc:0,ultimo:null};p.n++;if(r.resultado==='no-conforme')p.nc++;
    if(!p.ultimo||String((r.firma||{}).ts)>String((p.ultimo.firma||{}).ts))p.ultimo=r}
  return{total,hoy:hoyN,noConformes:nc,observaciones:obs,por}}
const vigenteDe=p=>{p=p||{};const est=p.estado||'Borrador';if(est==='Aprobado')return+p.version||1;if(est==='Obsoleto')return 0;return p.vigente&&+p.vigente.v?+p.vigente.v:0};
const API={RESP,RESULTADOS,partes,items,limpiar,limpiarItem,combinar,validar,resultado,cuenta,resumen,vigenteDe};
if(typeof module==='object'&&module.exports)module.exports=API;else window.Registros=API;
})();
