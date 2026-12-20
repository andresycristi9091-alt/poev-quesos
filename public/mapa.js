/* Fase 4.5 · Jerarquía y mapa de procesos.
   Niveles: macroproceso → proceso → subproceso → procedimiento.
     - Macroprocesos: config/mapa, una clave por macroproceso { nombre, categoria 'estrategico'|'operativo'|'apoyo', orden, dueno }.
     - Proceso: cada etapa de «Procesos». Campo «macro» (a qué macroproceso pertenece) y «padre» (otra etapa: entonces es
       subproceso de ella). Hasta tres niveles de etapas; el servidor no necesita saberlo, la app no deja crear ciclos.
     - Procedimiento: los documentos de la etapa (campo «etapa» del documento), como hasta ahora.
   El mapa muestra los estratégicos arriba, la cadena de valor (operativos, en su orden) al centro y los de apoyo abajo.
   Una etapa sin macroproceso se ubica por su tipo: apoyo o principal (operativo). */
(function(){
const CATEGORIAS={estrategico:'Estratégicos',operativo:'Operativos (cadena de valor)',apoyo:'De apoyo'};
const MAX_NIVEL=3;
const txt=(v,n)=>String(v==null?'':v).replace(/[\u0000-\u001f]/g,' ').trim().slice(0,n);
function limpiarMacro(x){x=x||{};return{nombre:txt(x.nombre,120),categoria:Object.hasOwn(CATEGORIAS,x.categoria)?x.categoria:'operativo',orden:Math.max(0,parseInt(x.orden)||0),dueno:txt(x.dueno,80),descripcion:txt(x.descripcion,400)}}
/* cadena de padres de una etapa (sin ella); se corta si hay un ciclo */
function ancestros(etapas,id){const out=[],visto=new Set([id]);let e=etapas[id];
  while(e&&e.padre&&etapas[e.padre]&&!visto.has(e.padre)){out.push(e.padre);visto.add(e.padre);e=etapas[e.padre]}return out}
/* ¿la cadena de padres vuelve sobre sí misma? (datos importados o editados a mano) */
function enCiclo(etapas,id){const visto=new Set([id]);let e=etapas[id];while(e&&e.padre&&etapas[e.padre]){if(visto.has(e.padre))return true;visto.add(e.padre);e=etapas[e.padre]}return false}
function profundidad(etapas,id){let max=0;const hijos=Object.keys(etapas).filter(k=>etapas[k]&&etapas[k].padre===id);
  for(const h of hijos)if(h!==id)max=Math.max(max,1+profundidad({...etapas,[id]:{...etapas[id],padre:'\u0000'}},h));return max}
/* ¿puede «padre» ser el padre de «id»? sin ciclos y sin pasar de MAX_NIVEL niveles */
function puedePadre(etapas,id,padre){if(!padre)return{ok:true};if(padre===id)return{ok:false,motivo:'Una etapa no puede estar dentro de sí misma.'};
  if(!etapas[padre])return{ok:false,motivo:'Esa etapa no existe.'};
  if(ancestros(etapas,padre).includes(id))return{ok:false,motivo:'Se formaría un ciclo: '+padre+' ya está dentro de '+id+'.'};
  if(ancestros(etapas,padre).length+1+profundidad(etapas,id)+1>MAX_NIVEL)return{ok:false,motivo:'Se pasaría de '+MAX_NIVEL+' niveles (proceso, subproceso y sub-subproceso).'};
  return{ok:true}}
/* macroproceso efectivo de una etapa: el suyo o el de su proceso raíz */
function macroDe(etapas,id){const a=ancestros(etapas,id),raiz=a.length?a[a.length-1]:id;const e=etapas[id]||{},r=etapas[raiz]||{};return e.macro||r.macro||''}
/* árbol completo para el mapa */
function arbol({macros,etapas,docs,esApoyo,vigente}){macros=macros||{};etapas=etapas||{};
  const ds={};for(const d of docs||[]){if(!d||!d.etapa||d.estado==='Obsoleto')continue;const x=ds[d.etapa]=ds[d.etapa]||{total:0,vigentes:0};x.total++;if(vigente?vigente(d):d.estado==='Aprobado')x.vigentes++}
  const nodo=id=>{const e=etapas[id]||{};const hijos=Object.keys(etapas).filter(k=>k!==id&&etapas[k]&&etapas[k].padre===id&&!enCiclo(etapas,k)).sort((a,b)=>(+etapas[a].orden||99)-(+etapas[b].orden||99)||a.localeCompare(b)).map(nodo);
    const d=ds[id]||{total:0,vigentes:0},sub=hijos.reduce((s,h)=>({total:s.total+h.docsTotal.total,vigentes:s.vigentes+h.docsTotal.vigentes}),{total:0,vigentes:0});
    return{id,nombre:e.nombre||id,resp:e.resp||'',docs:d,docsTotal:{total:d.total+sub.total,vigentes:d.vigentes+sub.vigentes},hijos}};
  const raices=Object.keys(etapas).filter(k=>k[0]!=='_'&&etapas[k]&&(!ancestros(etapas,k).length||enCiclo(etapas,k)))
    .sort((a,b)=>(+etapas[a].orden||99)-(+etapas[b].orden||99)||a.localeCompare(b));
  const M=Object.entries(macros).filter(([id,m])=>id[0]!=='_'&&m).map(([id,m])=>({id,...limpiarMacro(m),procesos:[]})).sort((a,b)=>a.orden-b.orden||a.nombre.localeCompare(b.nombre));
  const porId=new Map(M.map(m=>[m.id,m])),sueltos={estrategico:[],operativo:[],apoyo:[]};
  for(const r of raices){const m=porId.get((etapas[r]||{}).macro);const n=nodo(r);if(m)m.procesos.push(n);else sueltos[esApoyo&&esApoyo({id:r,...etapas[r]})?'apoyo':'operativo'].push(n)}
  const out={};for(const c of Object.keys(CATEGORIAS))out[c]={macros:M.filter(m=>m.categoria===c),sueltos:sueltos[c]};
  return out}
/* migas: macroproceso › proceso › subproceso */
function ruta(macros,etapas,id){const a=ancestros(etapas,id).reverse(),m=macroDe(etapas,id),L=[];
  if(m&&macros&&macros[m])L.push({k:'macro',id:m,nombre:(macros[m]||{}).nombre||m});
  for(const x of [...a,id])if(etapas[x])L.push({k:'etapa',id:x,nombre:etapas[x].nombre||x});return L}
const API={CATEGORIAS,MAX_NIVEL,limpiarMacro,ancestros,enCiclo,profundidad,puedePadre,macroDe,arbol,ruta};
if(typeof module==='object'&&module.exports)module.exports=API;else window.Mapa=API;
})();
