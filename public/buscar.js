/* Búsqueda global: documentos, procesos, productos, personas, tareas y fuentes.
   Se abre con el botón de la barra superior, con la tecla «/» o con Ctrl/⌘ + K. */
(()=>{
const A=()=>window.APP,$=s=>document.querySelector(s),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),enc=encodeURIComponent;
/* normaliza: minúsculas y sin tildes, para que «valvula» encuentre «Válvula» */
const nz=s=>String(s??'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();
const SKIP=new Set(['foto','diagrama','blob','logo','firmas','cambios','aprobacion','retiro','envioRevision','niveles','nivV','induccion','sub','mime','creada','orden']);
function textos(o,out=[],d=0){if(d>5||o==null)return out;if(typeof o==='string'){if(o.trim())out.push(o)}else if(typeof o==='number'){}else if(Array.isArray(o))o.forEach(x=>textos(x,out,d+1));else if(typeof o==='object')for(const [k,v] of Object.entries(o))if(!SKIP.has(k))textos(v,out,d+1);return out}
const TIPOS=[['doc','Documentos'],['etapa','Procesos'],['prod','Productos'],['per','Personas'],['tarea','Tareas'],['fuente','Fuentes']];
let IDX=null,IREF=[];
function index(){
  const a=A(),S=a.S(),ref=['poev','etapas','quesos','personas','tareas','fuentes'].map(c=>S[c]);   // cada sincronización reemplaza la colección: se reindexa solo si cambió
  if(IDX&&ref.every((r,i)=>r===IREF[i]))return IDX;
  const L=[];
  for(const p of a.poevs())L.push({t:'doc',href:'#poev-'+p.codigo.toLowerCase(),tit:p.codigo+' · '+(p.titulo||'(sin título)'),sub:[p.estado||'Borrador','v'+(p.version||0),p.etapa?p.etapa+' '+a.etName(p.etapa):''].filter(Boolean).join(' · '),key:nz(p.codigo+' '+p.titulo),body:textos(p),obs:p.estado==='Obsoleto'});
  for(const e of a.etapas())L.push({t:'etapa',href:'#proceso-'+enc(e.id),tit:e.id+' · '+(e.nombre||''),sub:'Levantamiento: '+(e.lev||'Por levantar'),key:nz(e.id+' '+e.nombre),body:textos(e)});
  for(const q of a.quesos())L.push({t:'prod',href:'#quesos',tit:q.nombre||q.id,sub:'Producto · '+q.id,key:nz(q.id+' '+q.nombre),body:textos(q)});
  for(const [id,x] of Object.entries(S.personas||{}))L.push({t:'per',href:'#persona-'+id,tit:x.nombre||id,sub:[x.cargo,x.turno,x.activo===false?'inactiva':''].filter(Boolean).join(' · ')||'Persona',key:nz(x.nombre),body:textos({cargo:x.cargo,turno:x.turno,estacion:x.estacion,notas:x.notas}),obs:x.activo===false});
  for(const [id,t] of Object.entries(S.tareas||{}))L.push({t:'tarea',href:'#tarea-'+enc(id),tit:t.titulo||'(tarea)',sub:[t.estado||'Pendiente',t.resp?'@'+t.resp:'',t.fecha?'límite '+a.fmtD(t.fecha):''].filter(Boolean).join(' · '),key:nz(t.titulo),body:textos({desc:t.desc,notas:t.notas,resp:t.resp,cat:t.cat,doc:t.doc,etapa:t.etapa,sub:(t.sub||[]).map(s=>s.t)}),obs:t.estado==='Hecha'});
  for(const [id,f] of Object.entries(S.fuentes||{}))L.push({t:'fuente',href:'#fuentes',tit:id+' · '+(f.titulo||f.archivo||''),sub:[f.tipo,f.estado,f.etapas].filter(Boolean).join(' · ')||'Fuente',key:nz(id+' '+f.titulo+' '+(f.archivo||'')),body:textos({desc:f.desc,etapas:f.etapas,por:f.por,tipo:f.tipo})});
  L.forEach(x=>{x.nb=x.body.map(nz)});
  IDX=L;IREF=ref;return L;
}
/* puntaje: coincidencia en código/título pesa más que en el contenido; todas las palabras deben aparecer */
function buscar(q){
  const w=nz(q).split(/\s+/).filter(Boolean);if(!w.length)return[];
  const out=[];
  for(const x of index()){let sc=0,ok=true,hit='';
    for(const t of w){if(x.key.includes(t)){sc+=x.key.startsWith(t)?12:8}else{const i=x.nb.findIndex(s=>s.includes(t));if(i<0){ok=false;break}sc+=2;if(!hit)hit=x.body[i]}}
    if(!ok)continue;if(x.obs)sc-=3;out.push({...x,sc,hit,w});
  }
  return out.sort((a,b)=>b.sc-a.sc||a.tit.localeCompare(b.tit));
}
/* fragmento del texto donde apareció la palabra, con la palabra resaltada */
function frag(s,w){const n=nz(s);let i=-1,len=0;for(const t of w){const j=n.indexOf(t);if(j>=0){i=j;len=t.length;break}}
  if(i<0)return esc(s.slice(0,110));const a=Math.max(0,i-45),b=Math.min(s.length,i+len+65);
  return(a?'…':'')+esc(s.slice(a,i))+'<mark>'+esc(s.slice(i,i+len))+'</mark>'+esc(s.slice(i+len,b))+(b<s.length?'…':'')}
function hl(s,w){const n=nz(s);let i=-1,len=0;for(const t of w){const j=n.indexOf(t);if(j>=0){i=j;len=t.length;break}}return i<0?esc(s):esc(s.slice(0,i))+'<mark>'+esc(s.slice(i,i+len))+'</mark>'+esc(s.slice(i+len))}
let Q='',SEL=0;
function pintar(){
  const el=$('#gsr');if(!el)return;
  if(!Q.trim()){el.innerHTML=`<p class="mut sm" style="margin:10px 2px">Escribe parte de un código (POEV-B-001), un título, una palabra de un paso, el nombre de una persona o de una tarea. No importan las tildes ni las mayúsculas.</p>`;return}
  const R=buscar(Q);SEL=Math.min(SEL,Math.max(0,R.length-1));
  if(!R.length){el.innerHTML=`<p class="mut" style="margin:10px 2px">Sin resultados para «${esc(Q)}».</p>`;return}
  let i=0;const gr=TIPOS.map(([t,n])=>{const G=R.filter(x=>x.t===t).slice(0,t==='doc'?12:6);if(!G.length)return'';const tot=R.filter(x=>x.t===t).length;
    return`<h3 class="gsh">${n} <span class="mut sm">${tot}</span></h3>`+G.map(x=>`<a class="gsi${i===SEL?' on':''}" href="${x.href}" data-gi="${i++}" role="option" aria-selected="${i-1===SEL}"><b>${hl(x.tit,x.w)}</b><span class="sm mut">${esc(x.sub)}</span>${x.hit?`<span class="sm gsf">${frag(x.hit,x.w)}</span>`:''}</a>`).join('')}).join('');
  el.innerHTML=`<div role="listbox" aria-label="Resultados">${gr}</div>`;
  const s=$('#gsr').querySelector('.gsi.on');if(s)s.scrollIntoView({block:'nearest'});
}
function abrir(){
  const a=A();if(!a||$('#modal').innerHTML||$('#modal2').innerHTML)return;
  a.modal('Buscar en toda la app',`<input id="gsq" type="search" autocomplete="off" placeholder="Código, título, paso, persona, tarea…" aria-label="Buscar" aria-controls="gsr" value="${esc(Q)}"><div id="gsr" class="gsr"></div><p class="sm mut" style="margin:10px 2px 0">↑ ↓ para moverse · Enter para abrir · Esc para cerrar</p>`,'','#modal2','gsbox');
  pintar();setTimeout(()=>{const i=$('#gsq');if(i){i.focus();i.select()}},40);
}
function cerrar(){A().closeModal('#modal2')}
document.addEventListener('input',e=>{if(e.target.id!=='gsq')return;Q=e.target.value;SEL=0;pintar()});
document.addEventListener('keydown',e=>{
  const t=e.target,typing=t&&(/INPUT|TEXTAREA|SELECT/.test(t.tagName)||t.isContentEditable);
  if((e.key==='k'||e.key==='K')&&(e.ctrlKey||e.metaKey)){e.preventDefault();abrir();return}
  if(e.key==='/'&&!typing&&!e.ctrlKey&&!e.metaKey&&!e.altKey){e.preventDefault();abrir();return}
  if(t&&t.id==='gsq'){const n=document.querySelectorAll('#gsr .gsi').length;
    if(e.key==='ArrowDown'&&n){e.preventDefault();SEL=(SEL+1)%n;pintar()}
    else if(e.key==='ArrowUp'&&n){e.preventDefault();SEL=(SEL-1+n)%n;pintar()}
    else if(e.key==='Enter'){e.preventDefault();const s=document.querySelector('#gsr .gsi.on')||document.querySelector('#gsr .gsi');if(s){cerrar();location.hash=s.getAttribute('href')}}}
});
document.addEventListener('click',e=>{
  if(e.target.closest('#gsb')){abrir();return}
  const r=e.target.closest('#gsr .gsi');if(r){e.preventDefault();const href=r.getAttribute('href');cerrar();if(location.hash===href)A().render();else location.hash=href}
});
window.BUSCAR={buscar,abrir};
})();
