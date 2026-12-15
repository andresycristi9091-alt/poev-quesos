/* Asistente con IA: chat de ayuda para saber dónde se cambia cada cosa y qué le falta al documento abierto.
   Habla con api/ia.js (el servidor llama a Google Gemini); solo aparece si el administrador activó la IA. */
(function(){
const A=()=>window.APP;
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
window.IA={on:false,modelo:null};
const C={open:false,msgs:[],busy:false,ctl:null,user:''};
const KEY=()=>'kairoth.chat.'+C.user;

/* ---------- ¿está activada la IA? (se pregunta una vez, después de iniciar sesión) ---------- */
async function estado(){
 try{const r=await fetch('/api/ia',{credentials:'same-origin'});if(!r.ok)return;const j=await r.json();
  IA.on=!!j.on;IA.modelo=j.modelo||null;
  if(IA.on){montar();if((location.hash||'').slice(1)==='subir')A().render()}}catch(e){}
}
const espera=setInterval(()=>{const a=A();if(!a||!a.me)return;const n=a.me().name;if(!n)return;clearInterval(espera);C.user=n;estado()},1000);

/* ---------- interfaz ---------- */
function montar(){
 if($('#iab'))return;
 try{C.msgs=JSON.parse(sessionStorage.getItem(KEY())||'[]').filter(m=>m&&m.role&&typeof m.content==='string')}catch(e){C.msgs=[]}
 document.body.classList.add('conia');
 document.body.insertAdjacentHTML('beforeend',`<button id="iab" class="iab" type="button" aria-expanded="false" aria-controls="iac" title="Asistente: pregúntale dónde se cambia algo"><span aria-hidden="true">💬</span><span class="t">Asistente</span></button>
 <section id="iac" class="iac" role="dialog" aria-modal="false" aria-labelledby="iact" hidden>
  <div class="iah"><div style="flex:1;min-width:0"><b id="iact">✨ Asistente</b><span>Pregúntame dónde se cambia algo o qué le falta a un documento</span></div><button type="button" class="sm" data-ia="nuevo" title="Empezar una conversación nueva">Nueva</button><button type="button" class="sm" data-ia="cerrar" aria-label="Cerrar el asistente">✕</button></div>
  <div class="iam" id="iam" aria-live="polite"></div>
  <form class="iaf" id="iaf"><label for="iaq" class="sr">Tu pregunta</label><textarea id="iaq" rows="2" placeholder="Ej.: ¿Dónde cambio los firmantes?" maxlength="4000"></textarea><button class="p" type="submit" id="ias">Enviar</button></form>
  <p class="iapie">Responde con IA (Google Gemini, plan gratuito) y puede equivocarse: confirma antes de cambiar algo importante. No escribas datos personales ni confidenciales.</p>
 </section>`);
 dibujar();
}
function abrir(v){
 C.open=v;const p=$('#iac'),b=$('#iab');if(!p)return;p.hidden=!v;b.setAttribute('aria-expanded',v?'true':'false');b.classList.toggle('on',v);
 if(v){dibujar();setTimeout(()=>{const q=$('#iaq');if(q)q.focus()},30)}else b.focus();
}
function sugerencias(){
 const r=(location.hash||'#inicio').slice(1),a=A(),s=[];
 if(r.startsWith('poev-'))s.push('¿Qué le falta a este documento para aprobarlo?','¿Cómo lo envío a revisión?');
 else if(r==='subir')s.push('¿Qué material conviene subir para que la IA arme un buen documento?');
 else if(r==='ajustes')s.push('¿Cómo agrego una columna a la tabla de parámetros?');
 s.push('¿Dónde cambio el logo y los firmantes?','¿Cómo agrego una sección nueva a los POEV?');
 if(a&&a.isAdmin)s.push('¿Cómo creo un usuario aprobador?');else s.push('¿Quién puede aprobar un documento?');
 return [...new Set(s)].slice(0,4);
}
function dibujar(){
 const m=$('#iam');if(!m)return;
 if(!C.msgs.length){m.innerHTML=`<div class="iav"><p>Hola. Te ayudo a encontrar <b>dónde se cambia cada cosa</b> en Kairoth y a ver <b>qué le falta</b> al documento que tengas abierto.</p><div class="iasg">${sugerencias().map(q=>`<button type="button" class="sm" data-iasug="${esc(q)}">${esc(q)}</button>`).join('')}</div></div>`;return}
 m.innerHTML=C.msgs.map(x=>x.role==='user'?`<div class="iau">${esc(x.content).replace(/\n/g,'<br>')}</div>`:`<div class="iaa${x.err?' err':''}">${x.content?md(x.content):'<span class="iadots" aria-label="Escribiendo"><i></i><i></i><i></i></span>'}</div>`).join('');
 m.scrollTop=m.scrollHeight;
}
function pintarUltima(){
 const m=$('#iam'),l=m&&m.lastElementChild,x=C.msgs[C.msgs.length-1];if(!l||!x)return;
 const abajo=m.scrollHeight-m.scrollTop-m.clientHeight<60;
 l.innerHTML=x.content?md(x.content):'';if(abajo)m.scrollTop=m.scrollHeight;
}
/* markdown mínimo y seguro: negritas, código, listas y enlaces solo a pantallas de la app (#…) */
function md(t){
 const link=(txt,href)=>{const k=/^#ajustes:([a-z]+)$/.exec(href);return k?`<a href="#ajustes" data-cfg="${k[1]}" data-ialink>${txt}</a>`:`<a href="${href}" data-ialink>${txt}</a>`};
 const inl=s=>s.replace(/\[([^\]]+)\]\((#[A-Za-z0-9:_\-.%]+)\)/g,(m,a,b)=>link(a,b)).replace(/\*\*([^*]+)\*\*/g,'<b>$1</b>').replace(/`([^`]+)`/g,'<code>$1</code>');
 let h='',list=null;
 for(const l of esc(t).split('\n')){
  const ul=/^\s*[-*•]\s+(.*)/.exec(l),ol=/^\s*\d+[.)]\s+(.*)/.exec(l);
  if(ul||ol){const tg=ul?'ul':'ol';if(list!==tg){if(list)h+=`</${list}>`;h+=`<${tg}>`;list=tg}h+=`<li>${inl((ul||ol)[1])}</li>`;continue}
  if(!l.trim())continue;
  if(list){h+=`</${list}>`;list=null}
  const hd=/^#{1,4}\s+(.*)/.exec(l);h+=hd?`<p><b>${inl(hd[1])}</b></p>`:`<p>${inl(l)}</p>`;
 }
 if(list)h+=`</${list}>`;return h;
}

/* ---------- lo que ve la persona: va como contexto de la pregunta ---------- */
function ctx(){
 const a=A(),r=(location.hash||'#inicio').slice(1),me=a.me();
 const c={ruta:r,pantalla:document.title,usuario:me.name,rol:me.role,etapas:a.etapas().map(e=>e.id+' · '+e.nombre),tipos:a.TIPOS.map(t=>t[0]+' · '+t[1]),productos:a.quesos().map(q=>q.id+' · '+q.nombre)};
 const m=/^(?:poev|entrenar)-(.+)$/.exec(r);
 if(m){const code=m[1].toUpperCase(),p=a.S().poev[code];
  if(p){const AUT=['cambios','firmas','aprobacion','portada','codigo','version','diagrama','anexos'];
   const vacias=a.secciones(a.tipoDe(p)).filter(s=>{if(AUT.includes(s.tabla))return false;const x=a.sx(p,s.id);if(x.na||x.t)return false;return s.tabla?!(Array.isArray(p[s.tabla])&&p[s.tabla].length):true}).map(s=>s.t);
   c.documento={codigo:code,titulo:p.titulo||'',tipo:p.tipo||'POEV',estado:p.estado||'Borrador',version:p.version||0,etapa:p.etapa||'',pasos:(p.pasos||[]).length,pasos_sin_foto:(p.pasos||[]).filter(s=>!s.foto).length,marcas_pendientes:a.pendCount(p),secciones_vacias:vacias,pendientes:String(p.pendientes||'').slice(0,2500),redactado_con_ia:!!p.ia}}}
 if(r.startsWith('proceso-')){const id=decodeURIComponent(r.slice(8)),e=a.S().etapas[id];if(e)c.proceso={id,nombre:e.nombre||'',estado:e.estado||'',siguiente:e.siguiente||''}}
 return c;
}

/* ---------- conversación ---------- */
function guardar(){try{sessionStorage.setItem(KEY(),JSON.stringify(C.msgs.filter(m=>!m.pend).slice(-30)))}catch(e){}}
async function enviar(q){
 q=String(q||'').trim();if(!q||C.busy)return;
 const hist=C.msgs.filter(m=>!m.err&&m.content).map(({role,content})=>({role,content}));
 C.msgs.push({role:'user',content:q});const yo={role:'assistant',content:'',pend:true};C.msgs.push(yo);
 C.busy=true;estadoForm();dibujar();
 const ctl=new AbortController();C.ctl=ctl;
 try{
  const r=await fetch('/api/ia',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'chat',mensajes:[...hist,{role:'user',content:q}],ctx:ctx()}),signal:ctl.signal});
  if(!r.ok){const j=await r.json().catch(()=>({}));throw new Error(j.error||'Error '+r.status)}
  let err='';
  await XIA.leerLineas(r,ev=>{if(ev.e==='texto'){yo.content+=ev.t;pintarUltima()}else if(ev.e==='error')err=ev.m});
  if(err)throw new Error(err);
  if(!yo.content)throw new Error('No llegó respuesta. Intenta de nuevo.');
 }catch(e){
  if(e.name==='AbortError'){if(!yo.content)C.msgs.pop();}
  else{yo.content=(yo.content?yo.content+'\n\n':'')+'⚠ '+(e.message||e);yo.err=true}
 }
 delete yo.pend;C.busy=false;C.ctl=null;guardar();estadoForm();dibujar();
 const qq=$('#iaq');if(qq&&C.open)qq.focus();
}
function estadoForm(){const b=$('#ias');if(b){b.textContent=C.busy?'Detener':'Enviar';b.classList.toggle('p',!C.busy)}}

/* ---------- eventos ---------- */
document.addEventListener('click',e=>{
 if(e.target.closest('#iab')){abrir(!C.open);return}
 const b=e.target.closest('[data-ia]');
 if(b){if(b.dataset.ia==='cerrar')abrir(false);else if(b.dataset.ia==='nuevo'){if(C.ctl)C.ctl.abort();C.msgs=[];guardar();dibujar();const q=$('#iaq');if(q)q.focus()}return}
 const s=e.target.closest('[data-iasug]');if(s){enviar(s.dataset.iasug);return}
 const l=e.target.closest('#iac a[data-ialink]');
 if(l){const same=location.hash===l.getAttribute('href');if(same)setTimeout(()=>A().render(),0);if(innerWidth<900)abrir(false)}
});
document.addEventListener('submit',e=>{if(e.target.id!=='iaf')return;e.preventDefault();if(C.busy){if(C.ctl)C.ctl.abort();return}const q=$('#iaq');const v=q.value;q.value='';enviar(v)});
document.addEventListener('keydown',e=>{
 if(e.target.id==='iaq'&&e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();if(!C.busy)$('#iaf').requestSubmit();return}
 if(e.key==='Escape'&&C.open&&$('#iac').contains(document.activeElement))abrir(false);
});
addEventListener('hashchange',()=>{if(C.open&&!C.msgs.length)dibujar()});
})();
