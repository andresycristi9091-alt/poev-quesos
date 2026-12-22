/* Crear una etapa sin salir de la pantalla (auditoría de experiencia, primera entrega).
   Un solo formulario corto, el mismo en Inicio, Subir y armar, Nuevo documento y el editor: pide el nombre y propone
   un código único y el orden, ambos editables. Se abre encima (#modal2), así no se pierde lo que la persona ya
   eligió o escribió (archivos, título, tipo) y la etapa nueva queda seleccionada donde se pidió.
   - En cualquier selector de etapa: agregar ETAPA.opcion() como última opción. Al elegir «+ Crear etapa…» se abre el
     formulario; al crearla, el selector queda con la etapa nueva y se avisa con un evento «change», como si la
     persona la hubiera elegido. Si cancela, el selector vuelve a lo que tenía.
   - Botón: <button data-etapa-nueva>…</button>, opcional data-para="selector CSS del <select> que debe recibirla".
   - Siempre se emite «kairoth:etapa-creada» en document, con detail {id, nombre}. */
(function(){
const A=()=>window.APP;
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const NUEVA='__crear_etapa__';
const etapasS=()=>(A().S().etapas)||{};
const opcion=()=>A()&&A().canW?`<option value="${NUEVA}">+ Crear etapa…</option>`:'';
const sinTildes=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
/* código sugerido: tres primeras letras del nombre; si ya existe, iniciales y luego un número. Siempre de 2 a 6 */
function sugerir(nombre,usados){const E=etapasS(),pal=sinTildes(nombre).toUpperCase().replace(/[^A-Z0-9 ]/g,' ').split(/\s+/).filter(Boolean);
  if(!pal.length)return'';const libre=c=>/^[A-Z0-9]{2,6}$/.test(c)&&!E[c]&&!(usados&&usados.has(c));
  const base=pal[0].slice(0,3).padEnd(2,'X'),ini=pal.map(p=>p[0]).join('').slice(0,4);
  for(const c of [base,pal[0].slice(0,4),ini.length>=2?ini:'',base.slice(0,2)+(pal[1]||'')[0]])if(c&&libre(c))return c;
  for(let i=2;i<100;i++){const c=base.slice(0,Math.min(base.length,6-String(i).length))+i;if(libre(c))return c}return''}
const ordenSig=()=>Math.max(0,...Object.values(etapasS()).map(e=>+e.orden||0))+1;

let CB=null,editado=false;
function abrir(o={}){
  const a=A();CB=o.alCrear||null;editado=false;
  if(!a.canW){const emp=(a.EMP()||{}).nombre;
    a.modal('Crear etapa',`<p>Tu usuario es de consulta y no puede crear etapas.</p><p>Pide al supervisor${emp?` de <b>${esc(emp)}</b>`:''} que cree la etapa en <b>Procesos</b> o que te dé permiso de editor.</p><p class="row"><button data-act="cerrar" data-m="#modal2">Entendido</button></p>`,'','#modal2');return}
  const primera=!Object.keys(etapasS()).length;
  a.modal('Crear etapa',`<form id="er-f" novalidate>
   ${primera?`<div class="er-voc" role="note"><b>Cómo se ordena Kairoth</b><dl><dt>Proceso</dt><dd>El trabajo completo. Ej.: elaboración de queso.</dd><dt>Etapa</dt><dd>Una parte del flujo. Ej.: envasado.</dd><dt>Máquina</dt><dd>El equipo. Ej.: envasadora 1.</dd><dt>Documento</dt><dd>Explica una tarea. Ej.: cambio de bobina.</dd></dl></div>`:''}
   <label for="er-n">Nombre de la etapa <span aria-hidden="true">*</span></label><input id="er-n" required aria-required="true" autocomplete="off" placeholder="Ej.: Envasado" value="${esc(o.nombre||'')}">
   <div class="row er-cod"><div><label for="er-c">Código</label><input id="er-c" maxlength="6" autocomplete="off" aria-describedby="er-ch" style="text-transform:uppercase"></div><div><label for="er-o">Orden en el flujo</label><input id="er-o" type="number" min="1" step="1" inputmode="numeric" value="${ordenSig()}"></div></div>
   <p class="sm mut" id="er-ch">El código se propone solo a partir del nombre (2 a 6 letras o números) y se usa en los códigos de documento, por ejemplo POEV-<span id="er-cx">ENV</span>-001. Puedes cambiarlo ahora. El resto de la ficha (SIPOC, actividades, responsables) se completa después en Procesos.</p>
   <p class="pc sm" id="er-e" role="alert" aria-live="assertive"></p>
   <div class="row"><button class="p" type="submit" id="er-ok">Crear etapa</button><button type="button" data-act="cerrar" data-m="#modal2">Cancelar</button></div></form>`,'','#modal2');
  const n=document.getElementById('er-n');if(o.nombre)actualizar();setTimeout(()=>n&&n.focus(),30)}
function actualizar(){const n=document.getElementById('er-n'),c=document.getElementById('er-c'),x=document.getElementById('er-cx');if(!n||!c)return;
  if(!editado)c.value=sugerir(n.value);if(x)x.textContent=c.value.toUpperCase()||'…';document.getElementById('er-e').textContent=''}
async function crear(){const a=A(),n=(document.getElementById('er-n').value||'').trim(),id=(document.getElementById('er-c').value||'').trim().toUpperCase(),ord=+document.getElementById('er-o').value||ordenSig(),err=document.getElementById('er-e');
  const mal=(m,el)=>{err.textContent=m;const f=document.getElementById(el);if(f){f.setAttribute('aria-invalid','true');f.focus()}};
  if(!n)return mal('Escribe el nombre de la etapa.','er-n');
  if(!/^[A-Z0-9]{2,6}$/.test(id))return mal('El código debe tener de 2 a 6 letras o números, sin espacios.','er-c');
  if(etapasS()[id])return mal(`Ya existe la etapa ${id} · ${etapasS()[id].nombre||''}. Elige otro código.`,'er-c');
  const b=document.getElementById('er-ok');if(b)b.disabled=true;
  const d={nombre:n,descripcion:'',orden:ord,tipo:'principal',lev:'Por levantar',actividades:[]};
  if(!await a.write('etapas/'+id,d)){if(b)b.disabled=false;return}
  a.EVT('etapa_nueva',{id,...d});a.closeModal('#modal2');a.toast(`Etapa ${id} · ${n} creada`);
  const cb=CB;CB=null;document.dispatchEvent(new CustomEvent('kairoth:etapa-creada',{detail:{id,nombre:n}}));if(cb)cb(id,n)}

/* el mismo <select> después de que la pantalla se volvió a dibujar (por ejemplo, al llegar la etapa nueva) */
function selectorDe(el){if(el.id)return'#'+CSS.escape(el.id);const at=[...el.attributes].filter(x=>x.name.startsWith('data-')&&x.name!=='data-prev').map(x=>`[${x.name}="${CSS.escape(x.value)}"]`).join('');return at?'select'+at:null}
function elegirEn(sel,q,id,n){let s=sel&&document.contains(sel)?sel:q?document.querySelector(q):null;if(!s)return;
  if(![...s.options].some(o=>o.value===id)){const op=new Option(`${id} · ${n}`,id),nv=[...s.options].find(o=>o.value===NUEVA);s.insertBefore(op,nv||null)}
  s.value=id;s.dataset.prev=id;s.removeAttribute('aria-invalid');s.dispatchEvent(new Event('change',{bubbles:true}));s.focus()}

document.addEventListener('focusin',e=>{const s=e.target;if(s&&s.tagName==='SELECT'&&s.value!==NUEVA)s.dataset.prev=s.value});
/* se intercepta antes que los demás: el valor «crear» nunca llega a la pantalla ni a los datos */
document.addEventListener('change',e=>{const s=e.target;if(!s||s.tagName!=='SELECT'||s.value!==NUEVA)return;
  e.stopImmediatePropagation();const def=[...s.options].find(o=>o.defaultSelected&&o.value!==NUEVA);s.value=s.dataset.prev!=null?s.dataset.prev:def?def.value:'';const q=selectorDe(s);abrir({alCrear:(id,n)=>setTimeout(()=>elegirEn(s,q,id,n),0)})},true);
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-etapa-nueva]');if(!b)return;e.preventDefault();
  const q=b.dataset.para||'';abrir({alCrear:(id,n)=>setTimeout(()=>{if(q)elegirEn(null,q,id,n)},0)})});
document.addEventListener('input',e=>{if(e.target.id==='er-n')actualizar();if(e.target.id==='er-c'){editado=true;e.target.removeAttribute('aria-invalid');const x=document.getElementById('er-cx');if(x)x.textContent=e.target.value.toUpperCase()||'…'}});
document.addEventListener('submit',e=>{if(e.target.id!=='er-f')return;e.preventDefault();crear()});

window.ETAPA={opcion,abrir,sugerir,NUEVA};
})();
