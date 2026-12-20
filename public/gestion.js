/* Fase 4.4 · Pantallas de la matriz de riesgos (#riesgos) y de KPI y metas (#kpi). La lógica está en riesgos.js.
   Datos en config/riesgos y config/kpi, una clave por riesgo o indicador: se guardan con «update» (el servidor une las
   claves), así dos personas que editan a la vez cosas distintas no se pisan. Quitar deja la clave en null. */
(function(){
const RK=()=>window.Riesgos,A=()=>window.APP,h=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const rid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const opt=(o,v)=>Object.entries(o).map(([k,t])=>`<option value="${h(k)}"${String(k)===String(v)?' selected':''}>${h(t)}</option>`).join('');
const opt15=(L,v)=>[1,2,3,4,5].map(n=>`<option value="${n}"${+v===n?' selected':''}>${n} · ${h(L[n])}</option>`).join('');
const cfg=k=>{const c=(A().S().config||{})[k]||{};return Object.entries(c).filter(([id,x])=>id[0]!=='_'&&x&&typeof x==='object')};
const riesgos=()=>cfg('riesgos').map(([id,x])=>({id,...RK().limpiarRiesgo(x)}));
const kpis=()=>cfg('kpi').map(([id,x])=>({id,...RK().limpiarKpi(x)}));
const CL={bajo:'ok',medio:'warn',alto:'bad',critico:'bad'};
const chipNivel=(n,c)=>c?`<span class="chip ${CL[c.k]} rk-${c.k}">${h(c.t)} · ${n}</span>`:'<span class="chip">Sin evaluar</span>';
const docsVig=()=>Object.entries(A().S().poev||{}).filter(([,p])=>p&&p.estado!=='Obsoleto').map(([c,p])=>({...p,codigo:c}));
async function guardar(k,id,data){const a=A();return a.write('config/'+k,{[id]:data},true)}

/* --- matriz de riesgos --- */
let FR={};
function vRiesgos(q){const a=A(),hoy=a.today(),L=riesgos(),c=RK().resumen(L,hoy),M=RK().matriz(L),w=a.canW;
  const f=(q&&q.get('f'))||'',sel=(q&&q.get('c'))||'';
  const vista=L.map(r=>({r,e:RK().evaluar(r,hoy)})).filter(({r,e})=>(f==='cerrados'?r.estado==='cerrado':r.estado!=='cerrado')&&(f!=='vencidos'||e.vencido)&&(!sel||(e.claseActual&&sel===(r.resProb&&r.resImp?r.resProb+'-'+r.resImp:r.prob+'-'+r.imp))))
    .sort((x,y)=>y.e.actual-x.e.actual||x.r.titulo.localeCompare(y.r.titulo));
  const sug=w?RK().sugerencias(docsVig().filter(d=>a.vigenteDe(d)||d.estado==='Aprobado'),L):[];
  const celda=(p,i)=>{const n=p*i,k=RK().clase(n).k,v=M[p][i];return`<td class="rkc rk-${k}${sel===p+'-'+i?' on':''}">${v?`<a href="#riesgos?c=${p}-${i}" aria-label="${v} riesgos con probabilidad ${p} e impacto ${i}">${v}</a>`:''}</td>`};
  return`<div class="pgh"><h1>Matriz de riesgos</h1>${w?'<button class="p" data-rk="nuevo">Nuevo riesgo</button>':''}</div>
  <p class="mut">Cada riesgo se evalúa con probabilidad × impacto (1 a 5). Si ya tiene controles, evalúa también el riesgo residual: la matriz usa ese nivel.</p>
  <div class="kpis"><div class="kpi"><b>${c.abiertos}</b><span>abiertos</span></div><div class="kpi${c.critico?' bad':''}"><b>${c.critico}</b><span>críticos</span></div><div class="kpi${c.alto?' bad':''}"><b>${c.alto}</b><span>altos</span></div><div class="kpi"><b>${c.medio}</b><span>medios</span></div><div class="kpi"><b>${c.bajo}</b><span>bajos</span></div>${c.vencidos?`<div class="kpi bad"><b>${c.vencidos}</b><span>revisión vencida</span></div>`:''}</div>
  <section class="card"><h2 style="margin-top:0">Mapa de calor</h2><div style="overflow:auto"><table class="rkm"><caption class="sr">Riesgos abiertos por probabilidad e impacto</caption>
   <thead><tr><th scope="col">Probabilidad \\ Impacto</th>${[1,2,3,4,5].map(i=>`<th scope="col">${i}<br><small>${h(RK().IMP[i])}</small></th>`).join('')}</tr></thead>
   <tbody>${[5,4,3,2,1].map(p=>`<tr><th scope="row">${p} · ${h(RK().PROB[p])}</th>${[1,2,3,4,5].map(i=>celda(p,i)).join('')}</tr>`).join('')}</tbody></table></div>
   ${sel?`<p class="sm">Mostrando la celda ${h(sel.replace('-',' × '))}. <a href="#riesgos">Ver todos</a></p>`:''}</section>
  <section class="card"><div class="seg" role="tablist"><a class="btn sm${!f?' on':''}" href="#riesgos">Abiertos</a><a class="btn sm${f==='vencidos'?' on':''}" href="#riesgos?f=vencidos">Revisión vencida</a><a class="btn sm${f==='cerrados'?' on':''}" href="#riesgos?f=cerrados">Cerrados</a></div>
   ${vista.length?`<ul class="tl rkl">${vista.map(({r,e})=>`<li><div><b>${h(r.titulo)}</b> ${chipNivel(e.actual,e.claseActual)}${e.residual?` <span class="sm mut">inherente ${e.nivel}</span>`:''}${e.vencido?' <span class="chip bad">Revisión vencida</span>':''}
     <div class="sm mut">${h(RK().ESTADOS[r.estado])}${r.etapa?' · Etapa '+h(r.etapa):''}${r.docs.length?' · '+r.docs.map(h).join(', '):''}${r.responsable?' · '+h(r.responsable):''}${r.revisar?' · revisar '+h(a.fmtD(r.revisar)):''}</div>${r.controles?`<div class="sm"><b>Controles:</b> ${h(r.controles)}</div>`:''}</div>
     ${w?`<button class="sm" data-rk="editar" data-id="${h(r.id)}">Editar</button>`:''}</li>`).join('')}</ul>`:`<p class="mut">${L.length?'No hay riesgos en esta vista.':'Todavía no hay riesgos registrados.'}</p>`}</section>
  ${sug.length?`<section class="card"><h2 style="margin-top:0">Sugeridos desde los documentos</h2><p class="sm mut">Pasos marcados con ⚠ en documentos vigentes que todavía no están en la matriz.</p>
   <ul class="tl">${sug.slice(0,30).map((s,i)=>`<li><b>${h(s.titulo)}</b> <span class="sm mut">${h(s.origen)}</span> <button class="sm" data-rk="sugerido" data-i="${i}">Agregar a la matriz</button></li>`).join('')}</ul></section>`:''}`}
function formRiesgo(id,base){const a=A(),r=id?riesgos().find(x=>x.id===id)||{}:RK().limpiarRiesgo(base||{});FR={id,base:base||null};
  const et=Object.entries(a.S().etapas||{}).filter(([k])=>k[0]!=='_');
  a.modal(id?'Editar riesgo':'Nuevo riesgo',`<label for="rkt">Riesgo</label><input id="rkt" maxlength="160" value="${h(r.titulo)}" placeholder="Ej.: quemadura con vapor al abrir el autoclave">
   <label for="rkca">Causa</label><textarea id="rkca" rows="2" maxlength="600">${h(r.causa)}</textarea>
   <label for="rkco">Consecuencia</label><textarea id="rkco" rows="2" maxlength="600">${h(r.consecuencia)}</textarea>
   <div class="row"><label>Probabilidad <select id="rkp"><option value="">—</option>${opt15(RK().PROB,r.prob)}</select></label><label>Impacto <select id="rki"><option value="">—</option>${opt15(RK().IMP,r.imp)}</select></label></div>
   <label for="rkctl">Controles existentes</label><textarea id="rkctl" rows="2" maxlength="1000">${h(r.controles)}</textarea>
   <div class="row"><label>Probabilidad residual <select id="rkrp"><option value="">—</option>${opt15(RK().PROB,r.resProb)}</select></label><label>Impacto residual <select id="rkri"><option value="">—</option>${opt15(RK().IMP,r.resImp)}</select></label></div>
   <div class="row"><label>Etapa <select id="rke"><option value="">—</option>${et.map(([k,e])=>`<option value="${h(k)}"${r.etapa===k?' selected':''}>${h(k)} · ${h((e&&e.nombre)||'')}</option>`).join('')}</select></label>
   <label>Documentos (códigos) <input id="rkd" value="${h((r.docs||[]).join(', '))}" style="text-transform:uppercase"></label></div>
   <div class="row"><label>Responsable <input id="rkr" value="${h(r.responsable)}" maxlength="80"></label><label>Próxima revisión <input id="rkf" type="date" value="${h(r.revisar)}"></label>
   <label>Estado <select id="rks">${opt(RK().ESTADOS,r.estado||'abierto')}</select></label></div>`,
   `${id?'<button class="x" data-rk="quitar">Quitar</button>':''}<button class="p" data-rk="ok">Guardar</button>`,'#modal2')}
async function riesgoOk(){const a=A(),v=k=>a.val(k),id=FR.id||'r'+rid(),prev=FR.id?(riesgos().find(x=>x.id===FR.id)||{}):{};
  const x=RK().limpiarRiesgo({...prev,titulo:v('rkt'),causa:v('rkca'),consecuencia:v('rkco'),prob:v('rkp'),imp:v('rki'),controles:v('rkctl'),resProb:v('rkrp'),resImp:v('rkri'),
    etapa:v('rke'),docs:String(v('rkd')||'').split(/[,;\s]+/),responsable:v('rkr'),revisar:v('rkf'),estado:v('rks'),origen:prev.origen||(FR.base&&FR.base.origen)||'',creado:prev.creado||new Date().toISOString(),por:prev.por||a.yo()});
  if(!x.titulo){a.toast('Describe el riesgo');return}
  if((x.resProb&&!x.resImp)||(!x.resProb&&x.resImp)){a.toast('El riesgo residual necesita probabilidad e impacto');return}
  if(x.resProb&&x.prob&&x.resProb*x.resImp>x.prob*x.imp){a.toast('El riesgo residual no puede ser mayor que el inherente');return}
  delete x.id;
  if(await guardar('riesgos',id,x)){a.closeModal('#modal2');a.toast('Riesgo guardado');a.render()}}

/* --- KPI y metas --- */
let FK={};
function datosAuto(){const a=A(),hoy=a.today(),MT=window.Mantencion;
  const regs=window.REGISTROS&&window.REGISTROS.lista?window.REGISTROS.lista().filter(r=>!r.enCola):[];
  return{registros:regs,planes:MT?MT.agenda(a.S().maquinas||{},hoy):[],docs:docsVig(),riesgos:riesgos(),hoy}}
function valorActual(k,D){if(k.fuente!=='manual'){const x=RK().automatico(k.fuente,D);return{valor:x.valor,n:x.n,auto:true}}
  const L=[...k.mediciones].sort((x,y)=>String(x.periodo).localeCompare(String(y.periodo)));const u=L[L.length-1];return{valor:u?u.valor:null,periodo:u?u.periodo:'',auto:false}}
const fmtV=(v,u)=>v==null?'—':(Math.round(v*100)/100).toLocaleString(window.Region?Region.idioma():'es')+(u?' '+u:'');
const SEMC={ok:'ok',warn:'warn',bad:'bad',sin:'',info:''};
function spark(meds){const L=[...meds].sort((x,y)=>String(x.periodo).localeCompare(String(y.periodo))).slice(-12);if(L.length<2)return'';
  const vs=L.map(m=>m.valor),mn=Math.min(...vs),mx=Math.max(...vs),W=120,H=28,sx=W/(L.length-1),sy=mx===mn?0:(H-4)/(mx-mn);
  return`<svg class="kpsp" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Tendencia de las últimas ${L.length} mediciones"><polyline fill="none" stroke="currentColor" stroke-width="2" points="${L.map((m,i)=>(i*sx).toFixed(1)+','+(H-2-(m.valor-mn)*sy).toFixed(1)).join(' ')}"/></svg>`}
function vKpi(){const a=A(),L=kpis(),D=datosAuto(),w=a.canW||a.canAprob;
  if(window.REGISTROS&&window.REGISTROS.cargar)window.REGISTROS.cargar();
  const filas=L.map(k=>{const v=valorActual(k,D),s=RK().semaforo(k,v.valor),t=k.fuente==='manual'?RK().tendencia(k.mediciones,k.sentido):null;return{k,v,s,t}});
  const n={ok:0,warn:0,bad:0};for(const f of filas)if(n[f.s.k]!=null)n[f.s.k]++;
  return`<div class="pgh"><h1>KPI y metas</h1>${w?'<button class="p" data-kp="nuevo">Nuevo indicador</button>':''}</div>
  <p class="mut">Indicadores de la organización con su meta. Los automáticos se calculan con lo que ya registra la app; los manuales se ingresan por periodo.</p>
  ${L.length?`<div class="kpis"><div class="kpi"><b>${n.ok}</b><span>cumplen la meta</span></div><div class="kpi"><b>${n.warn}</b><span>cerca de la meta</span></div><div class="kpi${n.bad?' bad':''}"><b>${n.bad}</b><span>no cumplen</span></div></div>`:''}
  <section class="card">${filas.length?`<ul class="tl kpl">${filas.map(({k,v,s,t})=>`<li class="kp-${s.k}"><div><b>${h(k.nombre)}</b> <span class="chip ${SEMC[s.k]}">${h(s.t)}</span>
     <div class="kpv"><b>${h(fmtV(v.valor,k.unidad))}</b> <span class="sm mut">meta ${k.meta==null?'sin definir':(k.sentido==='menor'?'≤ ':'≥ ')+h(fmtV(k.meta,k.unidad))}${v.auto?' · automático, '+v.n+' en la base':v.periodo?' · periodo '+h(v.periodo):''}${t?' · '+h(t.t):''}</span> ${k.fuente==='manual'?spark(k.mediciones):''}</div>
     <div class="sm mut">${h(RK().FUENTES[k.fuente])} · ${h(RK().FRECUENCIAS[k.frecuencia])}${k.responsable?' · '+h(k.responsable):''}</div></div>
     ${w?`<div class="row">${k.fuente==='manual'?`<button class="sm p" data-kp="medir" data-id="${h(k.id)}">Registrar valor</button>`:''}<button class="sm" data-kp="editar" data-id="${h(k.id)}">Editar</button></div>`:''}</li>`).join('')}</ul>`
    :`<p class="mut">Todavía no hay indicadores. ${w?'Crea uno manual o elige una fuente automática (registros conformes, mantención al día, documentos vigentes o riesgos altos abiertos).':''}</p>`}</section>`}
function formKpi(id){const a=A(),k=id?kpis().find(x=>x.id===id)||{}:RK().limpiarKpi({});FK={id};
  a.modal(id?'Editar indicador':'Nuevo indicador',`<label for="kpn">Nombre</label><input id="kpn" maxlength="120" value="${h(k.nombre)}" placeholder="Ej.: Reclamos de clientes por mes">
   <label for="kpf">Fuente</label><select id="kpf">${opt(RK().FUENTES,k.fuente)}</select>
   <div class="row"><label>Meta <input id="kpm" inputmode="decimal" value="${k.meta==null?'':h(k.meta)}" style="width:8em"></label><label>Unidad <input id="kpu" maxlength="20" value="${h(k.unidad)}" placeholder="%, h, n°" style="width:6em"></label>
   <label>Sentido <select id="kps">${opt(RK().SENTIDOS,k.sentido)}</select></label><label>Tolerancia (% de la meta) <input id="kpt" type="number" min="0" max="100" value="${h(k.tolerancia)}" style="width:6em"></label></div>
   <div class="row"><label>Frecuencia <select id="kpq">${opt(RK().FRECUENCIAS,k.frecuencia)}</select></label><label>Responsable <input id="kpr" maxlength="80" value="${h(k.responsable)}"></label></div>`,
   `${id?'<button class="x" data-kp="quitar">Quitar</button>':''}<button class="p" data-kp="ok">Guardar</button>`,'#modal2')}
async function kpiOk(){const a=A(),v=x=>a.val(x),id=FK.id||'k'+rid(),prev=FK.id?(kpis().find(x=>x.id===FK.id)||{}):{};
  const x=RK().limpiarKpi({...prev,nombre:v('kpn'),fuente:v('kpf'),meta:v('kpm'),unidad:v('kpu'),sentido:v('kps'),tolerancia:v('kpt'),frecuencia:v('kpq'),responsable:v('kpr')});
  if(!x.nombre){a.toast('Ponle un nombre al indicador');return}
  if(x.fuente!=='manual'&&!x.unidad)x.unidad=x.fuente==='riesgosAltos'?'':'%';
  delete x.id;if(await guardar('kpi',id,x)){a.closeModal('#modal2');a.toast('Indicador guardado');a.render()}}
function formMedir(id){const a=A(),k=kpis().find(x=>x.id===id);if(!k)return;FK={id};
  a.modal('Registrar valor',`<p><b>${h(k.nombre)}</b>${k.meta!=null?` · meta ${k.sentido==='menor'?'≤':'≥'} ${h(fmtV(k.meta,k.unidad))}`:''}</p>
   <div class="row"><label>Fecha del periodo <input id="kpd" type="date" value="${h(a.today())}"></label><label>Valor <input id="kpv" inputmode="decimal" style="width:8em"> ${h(k.unidad)}</label></div>
   <label for="kpo">Nota (opcional)</label><input id="kpo" maxlength="300">
   <p class="sm mut">Se guarda en el periodo ${h(RK().FRECUENCIAS[k.frecuencia].toLowerCase())} de esa fecha; si ya había un valor para ese periodo, se reemplaza.</p>
   ${k.mediciones.length?`<details><summary class="sm">Valores anteriores (${k.mediciones.length})</summary><ul class="tl">${[...k.mediciones].reverse().slice(0,24).map(m=>`<li>${h(m.periodo)}: <b>${h(fmtV(m.valor,k.unidad))}</b>${m.por?' · '+h(m.por):''}${m.nota?' · '+h(m.nota):''}</li>`).join('')}</ul></details>`:''}`,
   '<button class="p" data-kp="medir-ok">Guardar</button>','#modal2')}
async function medirOk(){const a=A(),k=kpis().find(x=>x.id===FK.id);if(!k)return;
  const val=RK().num(a.val('kpv')),per=RK().periodo(a.val('kpd'),k.frecuencia);
  if(val==null){a.toast('Escribe el valor (un número)');return}if(!per){a.toast('Indica la fecha');return}
  const m={periodo:per,valor:val,por:a.yo(),ts:new Date().toISOString(),nota:a.val('kpo')};
  const x={...k,mediciones:[...k.mediciones.filter(z=>z.periodo!==per),m].sort((p,q)=>p.periodo.localeCompare(q.periodo))};delete x.id;
  if(await guardar('kpi',k.id,x)){a.closeModal('#modal2');a.toast('Valor registrado');a.render()}}

document.addEventListener('click',async e=>{const b=e.target.closest('[data-rk],[data-kp]');if(!b)return;const a=A();
  const k=b.dataset.rk,p=b.dataset.kp;
  if(k==='nuevo')formRiesgo(null);else if(k==='editar')formRiesgo(b.dataset.id);else if(k==='ok')riesgoOk();
  else if(k==='sugerido'){const s=RK().sugerencias(docsVig().filter(d=>a.vigenteDe(d)||d.estado==='Aprobado'),riesgos())[+b.dataset.i];if(s)formRiesgo(null,s)}
  else if(k==='quitar'&&FR.id){if(!confirm('¿Quitar este riesgo de la matriz? Si ya no aplica, también puedes cerrarlo y queda en el historial.'))return;if(await guardar('riesgos',FR.id,null)){a.closeModal('#modal2');a.toast('Riesgo quitado');a.render()}}
  else if(p==='nuevo')formKpi(null);else if(p==='editar')formKpi(b.dataset.id);else if(p==='ok')kpiOk();
  else if(p==='medir')formMedir(b.dataset.id);else if(p==='medir-ok')medirOk();
  else if(p==='quitar'&&FK.id){if(!confirm('¿Quitar este indicador y sus valores?'))return;if(await guardar('kpi',FK.id,null)){a.closeModal('#modal2');a.toast('Indicador quitado');a.render()}}
});
window.XV=Object.assign(window.XV||{},{riesgos:vRiesgos,kpi:vKpi});
/* para los avisos: riesgos y KPI con su estado de hoy */
window.GESTION={riesgos:()=>{const hoy=A().today();return riesgos().map(r=>{const e=RK().evaluar(r,hoy);return{...r,vencido:e.vencido,clase:(e.claseActual||{}).k||''}})},
  kpis:()=>{const D=datosAuto();return kpis().map(k=>{const v=valorActual(k,D);return{...k,semaforo:RK().semaforo(k,v.valor).k,periodo:v.periodo||''}})}};
})();
