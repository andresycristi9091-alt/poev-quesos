/* Fase 4.6 · Flujos de aprobación por niveles en la app: panel en el documento (niveles, firmas y «Dar visto bueno»)
   y #aprobaciones para configurarlos (flujos, niveles, quórum y delegaciones). La lógica está en aprobaciones.js. */
(function(){
const AP=()=>window.Aprobaciones,A=()=>window.APP,h=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const cfg=()=>(A().S().config||{}).aprobacion||{};
const fh=ts=>{try{return new Date(ts).toLocaleString(window.Region?Region.idioma():'es',{timeZone:window.Region?Region.zona():undefined,dateStyle:'short',timeStyle:'short'})}catch(e){return String(ts||'')}};
/* panel del documento */
function panel(P){const a=A(),f=AP().flujoDe(cfg(),P);if(!f)return'';const est=P.estado||'Borrador';
  if(est!=='En revisión')return est==='Borrador'?`<p class="sm mut apx">Al enviarlo a revisión sigue el flujo «${h(f.nombre)}»: ${f.niveles.map(n=>h(n.nombre)+(n.quorum>1?' ('+n.quorum+')':'')).join(' → ')} → aprobación.</p>`:'';
  const E=AP().estado(f,AP().ronda(P)),me=a.me()||{},yo={n:me.name||a.yo(),r:me.role||'',perfil:(me.perfil&&me.perfil.clave)||me.perfil||null};
  const hoy=a.today(),sep=((a.S().config||{}).general||{}).separarFunciones===true,del=AP().delegantes(cfg(),yo.n,hoy);
  const r=E.completo?{completo:true}:AP().puedeFirmar({cfg:cfg(),doc:P,persona:yo,personas:{},hoy,separar:sep});
  const puede=!E.completo&&(!r.error||del.length);
  return`<section class="card apx" aria-label="Flujo de aprobación"><h2 style="margin-top:0;font-size:1.05rem">Flujo de aprobación: ${h(f.nombre)}</h2>
   <ol class="apn">${E.niveles.map((n,i)=>`<li class="${n.completo?'ok':i===E.actual?'cur':''}"><b>${h(n.nombre)}</b> <span class="chip ${n.completo?'ok':i===E.actual?'warn':''}">${n.completo?'Completo':i===E.actual?'En curso':'Pendiente'} · ${n.firmas.length}/${n.quorum}</span>
     <span class="sm mut">${h(AP().quienTxt(n))}</span>${n.firmas.length?`<ul class="sm">${n.firmas.map(x=>`<li>✔ ${h(x.usr)}${x.por?' en nombre de '+h(x.por):''} · ${h(fh(x.ts))}${x.comentario?' · '+h(x.comentario):''}</li>`).join('')}</ul>`:''}</li>`).join('')}
     <li class="${E.completo?'cur':''}"><b>Aprobación</b> <span class="sm mut">${E.completo?'Todos los niveles listos: ya se puede aprobar.':'Cuando todos los niveles estén completos.'}</span></li></ol>
   ${puede?`<div class="row"><input id="apc" maxlength="400" placeholder="Comentario (opcional)" style="flex:1;min-width:200px"><button class="p" data-ap="visto" data-c="${h(P.codigo)}">Dar visto bueno${del.length&&r.error?' (por delegación)':''}</button></div>`:!E.completo&&r.error?`<p class="sm mut">${h(r.error)}</p>`:''}</section>`}
async function visto(code,btn){const a=A();btn.disabled=true;
  try{const r=await fetch('/api/revision',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'visto',codigo:code,comentario:a.val('apc')})});
    const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.error||('Error '+r.status));
    a.toast(j.completo?'Visto bueno registrado. Todos los niveles listos: ya se puede aprobar.':'Visto bueno registrado');
    if(a.db&&a.db.refrescar)await a.db.refrescar();setTimeout(()=>a.render(),300)}
  catch(e){a.toast(e.message);btn.disabled=false}}

/* #aprobaciones: configuración (solo quien cambia la configuración) */
let C=null;
const ROLES={admin:'Supervisor',aprobador:'Aprobador',validador:'Validador / Operador',editor:'Creador de documentos'};
function vConfig(){const a=A();if(!a.isAdmin)return'<div class="card" role="alert">Solo quien administra la configuración define los flujos de aprobación.</div>';
  if(!C)C=structuredClone(AP().limpiarCfg(cfg()));
  const lista=v=>h((v||[]).join(', '));
  return`<div class="pgh"><h1>Flujos de aprobación</h1></div>
  <p class="mut">Un documento enviado a revisión al que se aplica un flujo junta vistos buenos nivel por nivel. Cada nivel se completa con su quórum de personas distintas, y recién entonces se puede aprobar. Una persona firma un solo nivel por ronda; si el documento se devuelve, empieza de cero. Se aplica el primer flujo que calce con el tipo y la etapa.</p>
  ${C.flujos.map((f,i)=>`<section class="card apf" data-fi="${i}"><div class="apf-c"><label>Nombre del flujo <input data-af="nombre" value="${h(f.nombre)}" maxlength="80"></label>
    <label>Tipos de documento <input data-af="tipos" value="${lista(f.tipos)}" placeholder="Todos (o POEV, INS)" style="text-transform:uppercase"></label>
    <label>Etapas <input data-af="etapas" value="${lista(f.etapas)}" placeholder="Todas (o REC, COC)" style="text-transform:uppercase"></label>
    <button class="sm x" data-ap="flujo-del" data-i="${i}">Quitar flujo</button></div>
   <ol class="apn">${f.niveles.map((n,j)=>`<li data-ni="${j}"><div class="apf-c"><label>Nombre del nivel <input data-an="nombre" value="${h(n.nombre)}" maxlength="80"></label><label>Firmas necesarias <input data-an="quorum" type="number" min="1" max="20" value="${h(n.quorum)}"></label></div>
     <div class="apf-r" role="group" aria-label="Permisos que pueden firmar"><b class="sm">Puede firmar</b>${Object.entries(ROLES).map(([r,t])=>`<label class="ck"><input type="checkbox" data-an="rol" value="${r}"${n.roles.includes(r)?' checked':''}> ${t}</label>`).join('')}</div>
     <div class="apf-c"><label>También estos perfiles (clave) <input data-an="perfiles" value="${lista(n.perfiles)}"></label><label>También estas personas (usuario) <input data-an="personas" value="${lista(n.personas)}"></label></div>
     <div class="row"><button class="sm" data-ap="nivel-up" data-i="${i}" data-j="${j}" ${j?'':'disabled'} aria-label="Subir nivel">↑ Subir</button><button class="sm x" data-ap="nivel-del" data-i="${i}" data-j="${j}">Quitar nivel</button></div></li>`).join('')}</ol>
   <button class="sm" data-ap="nivel-add" data-i="${i}">+ Nivel</button></section>`).join('')}
  <p><button data-ap="flujo-add">+ Flujo</button></p>
  <section class="card"><h2 style="margin-top:0">Delegaciones</h2><p class="sm mut">Mientras está vigente, la persona que recibe la delegación puede dar el visto bueno en nombre de quien delega (queda escrito así).</p>
   ${C.delegaciones.length?`<table class="tbl"><thead><tr><th>Delega</th><th>En</th><th>Desde</th><th>Hasta</th><th>Motivo</th><th></th></tr></thead><tbody>${C.delegaciones.map((d,i)=>`<tr data-di="${i}"><td><input data-ad="de" value="${h(d.de)}" aria-label="Delega"></td><td><input data-ad="a" value="${h(d.a)}" aria-label="En"></td><td><input type="date" data-ad="desde" value="${h(d.desde)}" aria-label="Desde"></td><td><input type="date" data-ad="hasta" value="${h(d.hasta)}" aria-label="Hasta"></td><td><input data-ad="motivo" value="${h(d.motivo)}" aria-label="Motivo"></td><td><button class="sm x" data-ap="del-del" data-i="${i}">Quitar</button></td></tr>`).join('')}</tbody></table>`:'<p class="mut">Sin delegaciones.</p>'}
   <button class="sm" data-ap="del-add">+ Delegación</button></section>
  <div class="row"><button class="p" data-ap="guardar">Guardar</button><button data-ap="descartar">Descartar cambios</button></div>`}
/* lee el formulario en C antes de cada cambio de estructura */
function leer(){if(!C)return;const sp=v=>String(v||'').split(/[,;]+/).map(x=>x.trim()).filter(Boolean);
  document.querySelectorAll('.apf').forEach(s=>{const f=C.flujos[+s.dataset.fi];if(!f)return;const g=k=>(s.querySelector(`[data-af=${k}]`)||{}).value;f.nombre=g('nombre');f.tipos=sp(g('tipos'));f.etapas=sp(g('etapas'));
    s.querySelectorAll('[data-ni]').forEach(li=>{const n=f.niveles[+li.dataset.ni];if(!n)return;const q=k=>(li.querySelector(`[data-an=${k}]`)||{}).value;n.nombre=q('nombre');n.quorum=q('quorum');n.perfiles=sp(q('perfiles'));n.personas=sp(q('personas'));n.roles=[...li.querySelectorAll('[data-an=rol]:checked')].map(x=>x.value)})});
  document.querySelectorAll('[data-di]').forEach(tr=>{const d=C.delegaciones[+tr.dataset.di];if(!d)return;for(const k of ['de','a','desde','hasta','motivo'])d[k]=(tr.querySelector(`[data-ad=${k}]`)||{}).value})}
async function guardar(){const a=A();leer();const x=AP().limpiarCfg(C);
  const vacio=x.flujos.find(f=>f.niveles.some(n=>!n.roles.length&&!n.perfiles.length&&!n.personas.length));
  if(vacio){a.toast('En «'+vacio.nombre+'» hay un nivel sin quién lo firma (rol, perfil o persona)');return}
  if(await a.write('config/aprobacion',x)){C=null;a.toast('Flujos guardados');a.render()}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-ap]');if(!b)return;const k=b.dataset.ap,a=A(),i=+b.dataset.i,j=+b.dataset.j;
  if(k==='visto'){visto(b.dataset.c,b);return}
  leer();
  if(k==='guardar'){guardar();return}
  if(k==='descartar')C=null;
  else if(k==='flujo-add')C.flujos.push(AP().limpiarFlujo({id:'f'+Date.now().toString(36),nombre:'Nuevo flujo',niveles:[{nombre:'Revisión técnica',roles:['validador']}]},C.flujos.length));
  else if(k==='flujo-del')C.flujos.splice(i,1);
  else if(k==='nivel-add')C.flujos[i].niveles.push({nombre:'Nivel '+(C.flujos[i].niveles.length+1),roles:[],perfiles:[],personas:[],quorum:1});
  else if(k==='nivel-del')C.flujos[i].niveles.splice(j,1);
  else if(k==='nivel-up'&&j>0){const L=C.flujos[i].niveles;[L[j-1],L[j]]=[L[j],L[j-1]]}
  else if(k==='del-add')C.delegaciones.push({de:'',a:'',desde:a.today(),hasta:'',motivo:''});
  else if(k==='del-del')C.delegaciones.splice(i,1);
  a.render()});
addEventListener('hashchange',()=>{if(!location.hash.startsWith('#aprobaciones'))C=null});
window.APROB_UI={panel};
window.XV=Object.assign(window.XV||{},{aprobaciones:vConfig});
})();
