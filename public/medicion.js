/* Fase 6.2 · Indicadores para demostrar una mejora. Se calculan con los datos que la app ya guarda (fechas de creación,
   envío, decisiones y aprobación; pasos y fotos; observaciones, tareas y notas), sin registrar texto, fotos ni audio de la
   operación. Cada indicador dice su definición, el tamaño de la muestra y, si falta el denominador, «Sin datos suficientes».
   No suma obsoletos ni duplicados (un código cuenta una vez) y no mezcla la demostración con la empresa.
   Estos números no prueban un ahorro por sí solos: hace falta una línea base medida con la misma definición. */
(function(root){
const dia=864e5;
const t=x=>{const v=Date.parse(x);return isFinite(v)?v:null};
const mediana=L=>{const a=L.filter(x=>x!=null&&isFinite(x)).sort((x,y)=>x-y);if(!a.length)return null;const m=a.length>>1;return a.length%2?a[m]:(a[m-1]+a[m])/2};
const SIN='Sin datos suficientes';
const enPeriodo=(ts,desde)=>desde==null||(ts!=null&&ts>=desde);
/* docs: lista de documentos {codigo,estado,version,cambios,envioRevision,revisiones,aprobacion,vigente,pasos,etapa,medicion}
   etapas: [{id,tipo}] · tareas/notas/obs abiertas para antigüedad · cap: registros de capacitación (o null si no hay acceso) */
function calcular({docs,etapas,abiertos,cap,exig,ahora,desde,vigenteDe}){ahora=ahora||Date.now();
  const vistos=new Set(),D=(docs||[]).filter(p=>p&&p.codigo&&!vistos.has(p.codigo)&&vistos.add(p.codigo));
  const activos=D.filter(p=>p.estado!=='Obsoleto');
  const R={};
  /* 1 · tiempo al primer avance: inicio de la tarea → primer guardado con título y un paso (se registra desde esta versión) */
  {const L=activos.map(p=>p.medicion||{}).filter(m=>m.inicio&&m.primerAvance&&enPeriodo(t(m.inicio),desde)).map(m=>(t(m.primerAvance)-t(m.inicio))/6e4);
   R.primerAvance={t:'Tiempo al primer avance',def:'Desde que se abre el editor para un documento nuevo hasta el primer guardado con título y al menos un paso. Se mide desde esta versión de la app.',n:L.length,valor:L.length?mediana(L):null,unidad:'min',fmt:'mediana'}}
  /* 2 · tiempo de elaboración: creación → primer envío a revisión (tiempo transcurrido; el trabajo activo no se mide) */
  {const L=[];for(const p of activos){const c=(p.cambios||[])[0],ini=t(p.medicion&&p.medicion.inicio)||t(c&&c.fecha&&c.fecha+'T12:00:00'),env=t((p.envioRevision||{}).ts)||t(((p.revisiones||[]).map(r=>r.envio).filter(Boolean)[0]));
    if(ini!=null&&env!=null&&env>=ini&&enPeriodo(env,desde))L.push((env-ini)/dia)}
   R.elaboracion={t:'Tiempo de elaboración',def:'Mediana de días entre la creación del documento y su primer envío a revisión. Es tiempo transcurrido: el trabajo activo no se mide.',n:L.length,valor:mediana(L),unidad:'días',fmt:'mediana'}}
  /* 3 · tiempo de revisión: envío → primera decisión, por versión */
  {const L=[];for(const p of D){const env=t((p.envioRevision||{}).ts);const decs=(p.revisiones||[]).filter(r=>r&&(r.decision==='devuelto'||r.decision==='aprobado')).map(r=>t(r.ts)).filter(x=>x!=null);
    const ap=t((p.aprobacion||{}).ts),pri=Math.min(...[...decs,...(ap!=null?[ap]:[])].filter(x=>env==null||x>=env));
    if(env!=null&&isFinite(pri)&&enPeriodo(pri,desde))L.push((pri-env)/dia)}
   R.revision={t:'Tiempo de revisión',def:'Mediana de días entre el envío a revisión y la primera decisión (aprobar o devolver), por versión.',n:L.length,valor:mediana(L),unidad:'días',fmt:'mediana'}}
  /* 4 · cobertura documental: etapas principales con al menos un documento vigente / etapas principales */
  {const E=(etapas||[]).filter(e=>e&&e.tipo!=='apoyo'&&!e.archivada);const con=E.filter(e=>activos.some(p=>p.etapa===e.id&&(p.estado==='Aprobado'||(vigenteDe&&vigenteDe(p)))));
   R.coberturaDoc={t:'Cobertura documental',def:'Etapas principales del flujo con al menos un documento vigente, sobre el total de etapas principales (se supone que cada etapa principal requiere documento).',n:E.length,num:con.length,valor:E.length?con.length/E.length:null,fmt:'pct'}}
  /* 5 · cobertura fotográfica: pasos con foto / pasos (documentos no obsoletos) */
  {let tot=0,con=0;for(const p of activos)for(const s of p.pasos||[]){if(!s||!String(s.accion||'').trim())continue;tot++;if(s.foto)con++}
   R.coberturaFoto={t:'Cobertura fotográfica',def:'Pasos con foto sobre pasos con acción escrita, en documentos no obsoletos (se supone que cada paso requiere foto: 1 paso = 1 foto).',n:tot,num:con,valor:tot?con/tot:null,fmt:'pct'}}
  /* 6 · aprobación al primer envío: versiones cuya primera decisión fue aprobar / versiones con primera decisión */
  {let n=0,ok=0;for(const p of D){const por=new Map();for(const r of p.revisiones||[]){if(!r||!(r.decision==='devuelto'||r.decision==='aprobado'))continue;const v=+r.v||0,ts=t(r.ts);if(!por.has(v)||ts<por.get(v).ts)por.set(v,{ts,d:r.decision})}
    if(!por.size&&p.aprobacion&&p.aprobacion.ts&&(+p.version||0)>=1)por.set(+p.version,{ts:t(p.aprobacion.ts),d:'aprobado'});
    for(const [,x] of por){if(!enPeriodo(x.ts,desde))continue;n++;if(x.d==='aprobado')ok++}}
   R.primeraVez={t:'Aprobación al primer envío',def:'Versiones aprobadas en su primera decisión sobre versiones que ya tuvieron una primera decisión.',n,num:ok,valor:n?ok/n:null,fmt:'pct'}}
  /* 7 · capacitación al día: asignaciones registradas cuyo último registro está autorizado en la versión vigente */
  /* con reglas de competencias (Fase 4.1): exigencias al día (incluye las por vencer) sobre las exigibles */
  if(cap!=null&&exig&&exig.exigibles>0)R.capacitacion={t:'Capacitación al día',def:'Exigencias de Capacitación (qué se exige a quién) que están al día en la versión vigente y sin vencer, sobre las exigencias con documento vigente. Las que vencen en los próximos 30 días cuentan como al día.',n:exig.exigibles,num:exig.alDia,valor:exig.alDia/exig.exigibles,fmt:'pct'};
  else if(cap==null)R.capacitacion={t:'Capacitación al día',def:'Pares persona–operación registrados en Capacitación cuyo último registro autoriza a operar en la versión vigente, sobre los pares registrados.',n:0,valor:null,fmt:'pct',acceso:false};
  else{const ult=new Map();for(const r of cap){const d=r.data||{},k=r.usr+'|'+d.codigo;const o=ult.get(k);if(!o||String(r.creada)>String(o.creada))ult.set(k,r)}
   let n=0,ok=0;for(const [,r] of ult){const d=r.data||{},p=D.find(x=>x.codigo===d.codigo);if(!p||p.estado==='Obsoleto')continue;const vg=p.estado==='Aprobado'?+p.version:(vigenteDe&&vigenteDe(p)||{}).v;if(!vg)continue;n++;if(d.habilitado&&+d.version===+vg)ok++}
   R.capacitacion={t:'Capacitación al día',def:'Pares persona–operación registrados en Capacitación cuyo último registro autoriza a operar en la versión vigente, sobre los pares registrados (no hay todavía una lista de asignaciones exigibles).',n,num:ok,valor:n?ok/n:null,fmt:'pct'}}
  /* 8 · pendientes por antigüedad: tramos de días, por responsable y etapa */
  {const tr=[['0–7 días',0,7],['8–30 días',8,30],['Más de 30 días',31,1e9]],L=(abiertos||[]).map(x=>({...x,d:Math.floor((ahora-(t(x.desde)||ahora))/dia)}));
   R.antiguedad={t:'Pendientes por antigüedad',def:'Observaciones por corregir, tareas abiertas y notas por clasificar, por tramo de días desde que se abrieron.',n:L.length,tramos:tr.map(([k,a,b])=>({k,n:L.filter(x=>x.d>=a&&x.d<=b).length})),
    porResp:Object.entries(L.reduce((o,x)=>(o[x.resp||'Sin responsable']=(o[x.resp||'Sin responsable']||0)+1,o),{})).sort((a,b)=>b[1]-a[1]),
    porEtapa:Object.entries(L.reduce((o,x)=>(o[x.etapa||'Sin etapa']=(o[x.etapa||'Sin etapa']||0)+1,o),{})).sort((a,b)=>b[1]-a[1]),fmt:'tramos'}}
  return R}
function mostrar(x){if(x.fmt==='tramos')return x.n?String(x.n):'0';if(x.valor==null)return SIN;
  if(x.fmt==='pct')return Math.round(x.valor*100)+' %';const v=x.valor;return(v<10?Math.round(v*10)/10:Math.round(v)).toString().replace('.',',')+' '+x.unidad}
const API={calcular,mostrar,mediana,SIN};
if(typeof module==='object'&&module.exports)module.exports=API;else root.Medicion=API;
})(typeof window!=='undefined'?window:globalThis);
/* ---------- pantalla #indicadores (solo en el navegador) ---------- */
(function(){if(typeof window==='undefined'||typeof document==='undefined')return;
const A=()=>window.APP,h=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let CAP=null,CAPt=0;
let CAPD=null;
function cap(){const a=A();if(!a.isAdmin)return null;if(!CAP||Date.now()-CAPt>60e3){CAPt=Date.now();fetch('/api/equipo?capacitacion=1',{credentials:'same-origin'}).then(r=>r.ok?r.json():{rows:[]}).then(d=>{CAP=d.rows||[];CAPD=d;if(a.cur()==='indicadores')a.render()}).catch(()=>{CAP=[]})}return CAP||[]}
/* exigencias de competencias (Fase 4.1), si la organización las definió */
function exig(){const a=A(),C=window.Competencias,cfg=(a.S().config||{}).competencias;if(!a.isAdmin||!C||!CAPD||!cfg||!C.limpiar(cfg).reglas.length)return null;
  const vig={};for(const p of a.activos()){const v=p.estado==='Aprobado'?+p.version||1:(a.vigenteDe(p)||{}).v;if(v)vig[p.codigo]=v}
  return C.resumen({cfg,personas:CAPD.personas||[],unidades:CAPD.unidades||[],registros:CAP||[],vigentes:vig,hoy:CAPD.hoy||a.today()})}
function abiertos(){const a=A(),RV=window.Revisiones,L=[];
  for(const p of a.activos()){if(p.estado==='Obsoleto')continue;const r=RV?RV.responsable(p,null).usr:'';for(const x of RV?RV.pendientes(p):[])L.push({desde:x.r&&x.r.ts,resp:r,etapa:p.etapa})}
  for(const t of Object.values((a.S().config||{}).tareas||{}))if(t&&t.estado!=='resuelta')L.push({desde:t.creada,resp:t.asignado,etapa:t.doc&&a.S().poev[t.doc]?a.S().poev[t.doc].etapa:''});
  for(const n of Object.values((a.S().config||{}).notas||{}))if(n&&(n.estado||'por-clasificar')==='por-clasificar')L.push({desde:n.ts,resp:n.usr,etapa:n.ctx&&n.ctx.doc&&a.S().poev[n.ctx.doc]?a.S().poev[n.ctx.doc].etapa:''});
  return L}
const PER=[['30','Últimos 30 días'],['90','Últimos 90 días'],['365','Último año'],['todo','Todo']];
function vIndicadores(q){const a=A();if(!a.canW&&!a.canAprob)return`<div class="card" role="note" style="margin-top:18px"><h1 style="font-size:1.6rem">Indicadores</h1><p>Los indicadores de mejora los ven quienes documentan y revisan.</p></div>`;
  const per=PER.some(p=>p[0]===(q&&q.get('periodo')))?q.get('periodo'):'90',desde=per==='todo'?null:Date.now()-(+per)*864e5,et=(q&&q.get('etapa'))||'';
  const docs=a.poevs().map(p=>({...p})).filter(p=>!et||p.etapa===et);
  const R=window.Medicion.calcular({docs,etapas:a.etapas().filter(e=>!et||e.id===et),abiertos:abiertos().filter(x=>!et||x.etapa===et),cap:a.isAdmin?cap():null,exig:exig(),desde,vigenteDe:a.vigenteDe});
  const tarjeta=x=>`<article class="card k-metrica"><h3>${h(x.t)}</h3><p class="mdv">${h(window.Medicion.mostrar(x))}</p>
    ${x.fmt==='pct'&&x.valor!=null?`<div class="k-medidor" aria-hidden="true"><span style="width:${Math.max(0,Math.min(100,x.valor*100))}%"></span></div><p class="sm">${x.num} de ${x.n}</p>`:''}${x.fmt==='mediana'&&x.valor!=null?`<p class="sm">Mediana de ${x.n} ${x.n===1?'caso':'casos'}</p>`:''}
    ${x.fmt==='tramos'?`<ul class="sm">${x.tramos.map(r=>`<li>${h(r.k)}: <b>${r.n}</b></li>`).join('')}</ul>${x.porResp.length?`<p class="sm"><b>Por responsable:</b> ${x.porResp.slice(0,6).map(([k,v])=>h(k)+' '+v).join(' · ')}</p><p class="sm"><b>Por etapa:</b> ${x.porEtapa.slice(0,6).map(([k,v])=>h(k)+' '+v).join(' · ')}</p>`:''}`:''}
    ${x.acceso===false?'<p class="sm mut">Solo el supervisor ve la capacitación.</p>':''}<details class="k-def"><summary>Cómo se calcula</summary><p class="sm mut">${h(x.def)}</p><p class="sm mut">Muestra de ${x.n} ${x.n===1?'registro':'registros'}</p></details></article>`;
  const emp=a.EMP();
  const claves=['primerAvance','elaboracion','revision','coberturaDoc','coberturaFoto','primeraVez','capacitacion','antiguedad'];
  const disponibles=claves.filter(k=>R[k].valor!=null||R[k].fmt==='tramos');
  const faltan=claves.filter(k=>!disponibles.includes(k));
  const grupo=ks=>`<div class="mdg">${ks.map(k=>tarjeta(R[k])).join('')}</div>`;
  return`<div class="pgh"><h1>Indicadores de mejora</h1></div>
   ${window.KDEMO?'<p class="warn" role="note">Estás en el ejemplo: estos números son de datos ficticios y no se suman a tu empresa.</p>':''}
   <p class="sm mut">${h(emp.nombre||'')} · actualizado ${h(new Date().toLocaleString(Region.idioma(),{timeZone:Region.zona(),dateStyle:'short',timeStyle:'short',hourCycle:'h23'}))}. Se excluyen obsoletos y duplicados.</p>
   <form class="row" data-md="filtro"><label for="mdp" style="margin:0">Período</label><select id="mdp" style="width:auto;max-width:100%">${PER.map(([k,t])=>`<option value="${k}" ${k===per?'selected':''}>${t}</option>`).join('')}</select>
    <label for="mde" style="margin:0">Etapa</label><select id="mde" style="width:auto;max-width:100%"><option value="">Todas</option>${a.etapas().map(e=>`<option value="${h(e.id)}" ${e.id===et?'selected':''}>${h(e.id+' · '+e.nombre)}</option>`).join('')}</select></form>
   ${!docs.length?`<section class="card ux-inicio"><h2>${et?'No hay documentos en esta etapa':'Aún no hay documentos'}</h2>
    <p>${et?'Cambia de etapa para consultar otros registros.':'Los indicadores de tiempo y cobertura se completan a medida que el equipo documenta las operaciones.'}</p>
    ${et?`<a class="btn" href="#indicadores?periodo=${per}">Ver todas las etapas</a>`:a.canW?'<a class="btn p" href="#manuales">Ir a Documentos</a>':''}</section>`:''}
   ${grupo(disponibles)}
   ${faltan.length?`<details class="card ux-info"><summary>Indicadores sin datos disponibles (${faltan.length})</summary>${grupo(faltan)}</details>`:''}
   <p class="sm mut notap">Para estimar el ahorro, compara con una línea base de trabajo manual en operaciones de complejidad similar, usando la misma definición.</p>
   <p class="sm mut">Para medir no se guarda el texto, las fotos ni el audio de la operación: solo fechas, estados y conteos que la app ya registra.</p>`}
document.addEventListener('change',e=>{if(e.target.id!=='mdp'&&e.target.id!=='mde')return;const p=document.getElementById('mdp').value,et=document.getElementById('mde').value;location.hash='indicadores?periodo='+p+(et?'&etapa='+encodeURIComponent(et):'')});
window.XV=Object.assign(window.XV||{},{indicadores:vIndicadores});
})();
