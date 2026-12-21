/* Fase 4.3 · Pantallas de registros en terreno (#registros y #registro-<código>). La lógica está en registros.js. */
(function(){
const R=window.Registros,A=()=>window.APP,h=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const $=s=>document.querySelector(s);
const CLS={conforme:'ok','no-conforme':'bad',observaciones:'warn',incompleto:''};
const chip=k=>`<span class="chip ${CLS[k]||''}">${h(R.RESULTADOS[k]||k)}</span>`;
const fh=ts=>{try{return new Date(ts).toLocaleString(window.Region?Region.idioma():'es',{timeZone:window.Region?Region.zona():undefined,dateStyle:'short',timeStyle:'short'})}catch(e){return String(ts||'')}};
/* registros del servidor: se piden al entrar (no viajan en la sincronización de cada 6 s) */
let LST={t:0,d:{},err:'',cargando:false};
async function cargar(forzar){
  if(LST.cargando||(!forzar&&Date.now()-LST.t<8000))return;
  LST.cargando=true;
  try{const r=await fetch('/api/db?cols=registros',{credentials:'same-origin'});const j=await r.json().catch(()=>({}));
    if(!r.ok)throw new Error(j.error||('Error '+r.status));LST={t:Date.now(),d:(j.d||{}).registros||{},err:'',cargando:false}}
  catch(e){LST={...LST,t:Date.now(),err:e.message||String(e),cargando:false}}
  const c=A().cur();if(c==='registros'||c==='kpi'||c.startsWith('registro-'))A().render();
}
/* cola en este equipo para lo que se registró sin red */
const KEY=()=>'kairoth-registros-cola:'+(((A().me&&A().me())||{}).e||'');
const cola=()=>{try{const x=JSON.parse(localStorage.getItem(KEY())||'[]');return Array.isArray(x)?x:[]}catch(e){return[]}};
const guardarCola=L=>{try{localStorage.setItem(KEY(),JSON.stringify(L));return true}catch(e){return false}};
const nuevoId=()=>{const d=new Date(),p=n=>String(n).padStart(2,'0');return'R'+d.getUTCFullYear()+p(d.getUTCMonth()+1)+p(d.getUTCDate())+'-'+p(d.getUTCHours())+p(d.getUTCMinutes())+p(d.getUTCSeconds())+'-'+Math.random().toString(36).slice(2,7).toUpperCase()};
async function enviar(id,data){
  let r;try{r=await fetch('/api/db',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({op:'set',path:'registros/'+id,data,base:0})})}
  catch(e){const x=new Error('Sin conexión');x.offline=true;throw x}
  const j=await r.json().catch(()=>({}));if(!r.ok){const x=new Error(j.error||('Error '+r.status));x.status=r.status;throw x}return j}
let vaciando=false;
async function vaciarCola(){
  if(vaciando||!navigator.onLine)return;const L=cola();if(!L.length)return;vaciando=true;let ok=0;const quedan=[];
  try{for(const x of L){try{await enviar(x.id,x.data);ok++}catch(e){if(e.offline||e.status===401||(e.status>=500))quedan.push(x);else quedan.push({...x,error:e.message})}}}
  finally{guardarCola(quedan);vaciando=false}
  if(ok){A().toast(ok===1?'Se envió el registro guardado en este equipo':'Se enviaron '+ok+' registros guardados en este equipo');cargar(true)}
}
addEventListener('online',()=>setTimeout(vaciarCola,600));
document.addEventListener('kairoth:conexion',e=>{if(e.detail&&e.detail.fase==='conectado')setTimeout(vaciarCola,300)});

function lista(){const reg=Object.entries(LST.d).map(([id,x])=>({id,...x})),q=cola();
  return[...q.map(x=>({id:x.id,...x.data,enCola:true,error:x.error})),...reg].sort((x,y)=>String((y.firma||{}).ts||y.inicio).localeCompare(String((x.firma||{}).ts||x.inicio)))}
function filaReg(r){const c=R.cuenta(r);
  return`<li><a href="#registro-${h(String(r.plantilla).toLowerCase())}?id=${encodeURIComponent(r.id)}"><b>${h(r.plantilla)}</b> v${h(r.version)} · ${h(r.titulo||'')}</a>
   <span class="sm mut">${r.enCola?'En este equipo, sin enviar'+(r.error?' · '+h(r.error):''):h(fh((r.firma||{}).ts))+' · '+h((r.firma||{}).usr||r.por||'')}${r.lote?' · Lote '+h(r.lote):''} · ${c.si} cumplen, ${c.no} no, ${c.na} n/a</span> ${r.enCola?'<span class="chip">Pendiente</span>':chip(r.resultado)}</li>`}
/* #registros: qué se puede ejecutar y lo último que se registró */
function vLista(q){const a=A();cargar();
  const ver=q&&q.get('ver')==='nc'?'nc':'todo',hoy=a.today(),regs=lista(),S=R.resumen(regs.filter(r=>!r.enCola),hoy);
  const docs=Object.entries(a.S().poev||{}).filter(([,p])=>p&&R.vigenteDe(p)&&(p.pasos||[]).length).map(([c,p])=>({c,p,s:S.por[c]})).sort((x,y)=>x.c.localeCompare(y.c));
  const filtro=String((q&&q.get('q'))||'').toLowerCase(),ds=filtro?docs.filter(x=>(x.c+' '+(x.p.titulo||'')).toLowerCase().includes(filtro)):docs;
  const L=ver==='nc'?regs.filter(r=>r.resultado==='no-conforme'||r.resultado==='observaciones'):regs;
  return`<div class="pgh"><h1>Registros en terreno</h1></div>
  <p class="mut">Elige un documento vigente para revisarlo punto por punto en terreno. Cada registro queda firmado con tu usuario, la fecha y la hora, y no se puede modificar después.</p>
  <div class="kpis"><div class="kpi"><b>${S.hoy}</b><span>registros hoy</span></div><div class="kpi"><b>${S.total}</b><span>en total</span></div><div class="kpi${S.noConformes?' bad':''}"><b>${S.noConformes}</b><span>no conformes</span></div><div class="kpi"><b>${S.observaciones}</b><span>con observaciones</span></div>${cola().length?`<div class="kpi warn"><b>${cola().length}</b><span>sin enviar</span></div>`:''}</div>
  ${LST.err?`<p class="pc" role="alert">No se pudieron cargar los registros: ${h(LST.err)}</p>`:''}
  <section class="card"><h2 style="margin-top:0">Ejecutar una lista de verificación</h2>
   <form class="row" data-rx="buscar"><label for="rxq" class="sr">Buscar documento</label><input id="rxq" placeholder="Código o título" value="${h(filtro)}" style="max-width:280px"><button>Buscar</button></form>
   ${ds.length?`<ul class="tl rxdocs">${ds.slice(0,60).map(x=>`<li><a class="btn sm p" href="#registro-${h(x.c.toLowerCase())}">Ejecutar</a> <b>${h(x.c)}</b> · ${h(x.p.titulo||'')} <span class="sm mut">${(x.p.pasos||[]).length} puntos${x.s?` · ${x.s.n} ${x.s.n===1?'registro':'registros'}${x.s.nc?`, ${x.s.nc} no conforme${x.s.nc===1?'':'s'}`:''} · último ${h(fh(x.s.ultimo.firma.ts))}`:''}</span></li>`).join('')}</ul>`
     :`<p class="mut">${filtro?'Ningún documento vigente coincide con la búsqueda.':'Todavía no hay documentos vigentes con pasos. Al aprobar un documento queda disponible aquí.'}</p>`}
  </section>
  <section class="card"><h2 style="margin-top:0">Últimos registros</h2>
   <div class="seg" role="tablist"><a class="btn sm${ver==='todo'?' on':''}" href="#registros">Todos</a><a class="btn sm${ver==='nc'?' on':''}" href="#registros?ver=nc">Con hallazgos</a></div>
   ${LST.t||cola().length?(L.length?`<ul class="tl">${L.slice(0,80).map(filaReg).join('')}</ul>`:'<p class="mut">Sin registros que mostrar.</p>'):'<p role="status" class="mut">Cargando registros…</p>'}
  </section>`}

/* #registro-<código>: ejecutar (o ver uno ya firmado con ?id=) */
let F=null;
function vRegistro(code,q){const a=A();q=q||new URLSearchParams();
  const id=q.get('id');if(id)return vVer(code,id);
  const C=window.CONSULTA,Rs=C?C.resolver(code):{estado:'no-existe'},volver=`<p class="sm"><a href="#registros">← Registros en terreno</a></p>`;
  if(Rs.estado==='cargando'){setTimeout(()=>{if(a.cur()==='registro-'+code.toLowerCase())a.render()},500);return volver+`<p role="status" class="card">Verificando la versión vigente de ${h(code)}…</p>`}
  if(Rs.estado!=='ok')return volver+`<div class="card trw bad" role="alert"><h1 style="font-size:1.4rem">${h(code)}</h1><p>${Rs.estado==='no-existe'?'No existe el documento.':h(Rs.motivo||Rs.err||'No hay una versión vigente.')} Solo se puede registrar contra una versión vigente.</p></div>`;
  const d=Rs.d,base=R.items(d);
  if(!base.length)return volver+`<div class="card" role="alert">La versión vigente v${h(Rs.v)} de ${h(code)} no tiene pasos que revisar.</div>`;
  if(!F||F.code!==code||F.v!==Rs.v)F={code,v:Rs.v,titulo:d.titulo||'',items:base.map(x=>({...x})),nota:'',lote:'',maquina:'',geo:null,inicio:new Date().toISOString()};
  const maqs=Object.entries(a.S().maquinas||{}).filter(([k,m])=>k[0]!=='_'&&m&&(m.etapa===d.etapa||(Array.isArray(m.poev)&&m.poev.includes(code))));
  const c=R.cuenta(F),res=R.resultado(F);
  return volver+`<p class="eyebrow">${h(code)} · v${h(Rs.v)} vigente</p><h1 style="margin-top:0">${h(d.titulo||code)}</h1>
  <p class="sm mut">Revisa cada punto en terreno. «No cumple» pide explicar qué pasó; en los puntos ★ críticos deja el resultado como no conforme.</p>
  <div class="card rxf">
   <div class="row"><label>Lote o turno <input data-rx-k="lote" value="${h(F.lote)}" maxlength="60" style="max-width:200px"></label>
   ${maqs.length?`<label>Equipo <select data-rx-k="maquina"><option value="">—</option>${maqs.map(([k,m])=>`<option value="${h(k)}"${F.maquina===k?' selected':''}>${h(m.nombre||k)}</option>`).join('')}</select></label>`:''}</div>
   <ol class="rxi">${F.items.map((x,i)=>`<li class="${x.r==='no'?'cqbad':x.r==='si'?'cqok':''}" id="rx-${i}"><div><b>${x.critico?'★ ':''}${h(x.txt)}</b>${x.crit?`<div class="sm"><b>Cómo se sabe que cumple:</b> ${h(x.crit)}</div>`:''}${x.riesgo?`<div class="sm prisk">⚠ ${h(x.riesgo)}</div>`:''}</div>
     <div class="seg rxr" role="radiogroup" aria-label="Punto ${x.n}">${Object.entries(R.RESP).map(([k,t])=>`<button type="button" role="radio" aria-checked="${x.r===k}" class="sm${x.r===k?' on':''}" data-rx="r" data-i="${i}" data-v="${k}">${t}</button>`).join('')}</div>
     <div class="row"><input class="sm" data-rx-i="${i}" data-rx-f="valor" placeholder="Valor medido (opcional)" value="${h(x.valor)}" maxlength="80" style="max-width:200px"><input class="sm" data-rx-i="${i}" data-rx-f="obs" placeholder="${x.r==='no'?'Qué pasó y qué se hizo (obligatorio)':'Observación'}" value="${h(x.obs)}" maxlength="500" style="flex:1;min-width:200px"></div></li>`).join('')}</ol>
   <label>Nota general <textarea data-rx-k="nota" maxlength="1000" rows="2">${h(F.nota)}</textarea></label>
   <p class="sm">${F.geo?`Ubicación: ${h(F.geo.lat)}, ${h(F.geo.lng)} (±${h(F.geo.acc)} m) <button type="button" class="sm" data-rx="sin-geo">Quitar</button>`:`<button type="button" class="sm" data-rx="geo">Agregar mi ubicación</button> <span class="mut">Opcional: solo se guarda si la agregas.</span>`}</p>
   <p id="rxres" aria-live="polite">${c.si} cumplen · ${c.no} no cumplen · ${c.na} no aplican · ${c.falta} por responder ${res!=='incompleto'?'· Resultado: '+chip(res):''}</p>
   <div class="row"><button class="p" data-rx="firmar">Firmar y registrar</button><button data-rx="descartar">Empezar de nuevo</button></div>
  </div>`}
function vVer(code,id){const a=A();cargar();
  const q=cola().find(x=>x.id===id),r=q?{...q.data,enCola:true,error:q.error}:LST.d[id];
  const volver=`<p class="sm"><a href="#registros">← Registros en terreno</a> · <a href="#registro-${h(code.toLowerCase())}">Ejecutar otra vez</a></p>`;
  if(!r)return volver+(LST.t?`<div class="card">No se encontró el registro ${h(id)}.</div>`:'<p role="status" class="card">Cargando…</p>');
  const m=r.maquina&&(a.S().maquinas||{})[r.maquina];
  return volver+`<p class="eyebrow">${h(r.plantilla)} · v${h(r.version)}</p><h1 style="margin-top:0">${h(r.titulo||r.plantilla)}</h1>
  <div class="card"><p>${r.enCola?'<span class="chip">Guardado en este equipo, sin enviar</span>'+(r.error?` <span class="pc">${h(r.error)}</span>`:''):chip(r.resultado)+` Firmado por <b>${h((r.firma||{}).usr||'')}</b> el ${h(fh((r.firma||{}).ts))}`}</p>
   <p class="sm mut">${r.lote?'Lote o turno: '+h(r.lote)+' · ':''}${m?'Equipo: '+h(m.nombre||r.maquina)+' · ':''}${r.geo?`Ubicación: ${h(r.geo.lat)}, ${h(r.geo.lng)}`:'Sin ubicación'}</p>
   <ol class="rxi">${(r.items||[]).map(x=>`<li class="${x.r==='no'?'cqbad':x.r==='si'?'cqok':''}"><b>${x.critico?'★ ':''}${h(x.txt)}</b> — ${h(R.RESP[x.r]||'Sin responder')}${x.valor?' · '+h(x.valor):''}${x.obs?`<div class="sm">${h(x.obs)}</div>`:''}</li>`).join('')}</ol>
   ${r.nota?`<p><b>Nota:</b> ${h(r.nota)}</p>`:''}
   <p class="sm mut">Un registro firmado no se modifica. Si hubo un error, registra uno nuevo y explícalo en la nota.</p></div>`}

function pintarResumen(){const el=$('#rxres');if(!el||!F)return;const c=R.cuenta(F),res=R.resultado(F);el.innerHTML=`${c.si} cumplen · ${c.no} no cumplen · ${c.na} no aplican · ${c.falta} por responder ${res!=='incompleto'?'· Resultado: '+chip(res):''}`}
async function firmar(btn){const a=A();if(!F)return;
  const data=R.limpiar({plantilla:F.code,version:F.v,titulo:F.titulo,items:F.items,nota:F.nota,lote:F.lote,maquina:F.maquina,geo:F.geo,inicio:F.inicio});
  const v=R.validar(data);if(!v.ok){a.toast(v.errores[0]);const i=data.items.findIndex(x=>!x.r||(x.r==='no'&&!x.obs));const el=document.getElementById('rx-'+i);if(el)el.scrollIntoView({block:'center'});return}
  const id=nuevoId();btn.disabled=true;
  try{await enviar(id,data);F=null;a.toast('Registro firmado');LST.t=0;location.hash='registro-'+data.plantilla.toLowerCase()+'?id='+encodeURIComponent(id);cargar(true)}
  catch(e){
    if(e.offline){const L=cola();L.push({id,data:{...data,resultado:R.resultado(data),por:(a.me()||{}).name||''}});if(guardarCola(L)){F=null;a.toast('Sin conexión: el registro quedó en este equipo y se enviará solo');location.hash='registros'}else a.toast('No se pudo guardar en este equipo: '+e.message)}
    else a.toast(e.message)}
  finally{btn.disabled=false}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-rx]');if(!b||b.tagName==='FORM')return;const k=b.dataset.rx,a=A();
  if(k==='r'&&F){const i=+b.dataset.i,x=F.items[i];if(!x)return;x.r=b.dataset.v;const li=document.getElementById('rx-'+i);
    if(li){li.className=x.r==='no'?'cqbad':x.r==='si'?'cqok':'';li.querySelectorAll('[data-rx=r]').forEach(z=>{const on=z.dataset.v===x.r;z.classList.toggle('on',on);z.setAttribute('aria-checked',on)});
      const o=li.querySelector('[data-rx-f=obs]');if(o)o.placeholder=x.r==='no'?'Qué pasó y qué se hizo (obligatorio)':'Observación';if(x.r==='no'&&o)o.focus()}
    pintarResumen()}
  else if(k==='firmar')firmar(b);
  else if(k==='descartar'){F=null;a.render()}
  else if(k==='sin-geo'&&F){F.geo=null;a.render()}
  else if(k==='geo'&&F){if(!navigator.geolocation){a.toast('Este equipo no entrega la ubicación');return}
    navigator.geolocation.getCurrentPosition(p=>{if(!F)return;F.geo={lat:+p.coords.latitude.toFixed(6),lng:+p.coords.longitude.toFixed(6),acc:Math.round(p.coords.accuracy||0)};a.render()},
      err=>a.toast('No se obtuvo la ubicación: '+(err.message||'permiso denegado')),{enableHighAccuracy:true,timeout:15000,maximumAge:60000})}
});
document.addEventListener('input',e=>{const t=e.target;if(!F||!t.closest)return;
  if(t.dataset.rxK)F[t.dataset.rxK]=t.value;
  else if(t.dataset.rxF){const x=F.items[+t.dataset.rxI];if(x)x[t.dataset.rxF]=t.value}});
document.addEventListener('change',e=>{const t=e.target;if(F&&t.dataset&&t.dataset.rxK)F[t.dataset.rxK]=t.value});
document.addEventListener('submit',e=>{const f=e.target.closest&&e.target.closest('form[data-rx=buscar]');if(!f)return;e.preventDefault();const v=($('#rxq')||{}).value||'';location.hash='registros'+(v.trim()?'?q='+encodeURIComponent(v.trim()):'')});
setTimeout(vaciarCola,1500);
window.XV=Object.assign(window.XV||{},{registros:vLista,registro:vRegistro});
window.REGISTROS={cargar,cola,vaciarCola,lista};
})();
