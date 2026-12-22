/* Asistente (#asistente): pregúntale cómo hacer algo en Kairoth.
   - La respuesta sale de la ayuda de Kairoth (api/asistente.js → lib/asistente.js). Con una clave gratuita de Gemini o Groq
     la redacta una IA; sin clave, muestra las secciones de ayuda más parecidas.
   - Se envía la pregunta, la pantalla de origen (#asistente?desde=procesos) y las últimas preguntas de esta conversación;
     nunca documentos ni datos de la empresa.
   - La conversación vive en esta pestaña (sessionStorage): se puede abrir un enlace de la respuesta y volver sin perderla.
   - #asistente?q=… (desde Buscar) hace la pregunta al abrir. */
(function(){
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const $=s=>document.querySelector(s);
const tr=s=>window.I18N?window.I18N.t(s):s;
/* la conversación es de cada persona y empresa: otra sesión en la misma pestaña no la ve (y al salir se borra, shim.js) */
const K=()=>{const a=window.APP,m=(a&&a.me&&a.me())||{};return'kairoth.asistente:'+((m.empresa&&m.empresa.id)||m.e||'')+':'+String(m.name||(a&&a.yo&&a.yo())||'').toLowerCase()};
const MAX=500;
const SUGERENCIAS=['¿Cómo creo un documento nuevo?','¿Cómo envío un documento a revisión?','¿Cómo apruebo un documento con firma?','¿Cómo descargo un diagrama para Bizagi?','¿Cómo creo un usuario?','¿Cómo hago un respaldo completo?'];
const lee=k=>{try{const x=JSON.parse(sessionStorage.getItem(k)||'null');return x&&Array.isArray(x.turnos)?x.turnos:[]}catch(e){return[]}};
const guarda=()=>{try{if(E.clave)sessionStorage.setItem(E.clave,JSON.stringify({turnos:E.turnos.slice(-20)}))}catch(e){}};
/* gen identifica la conversación: una respuesta que llega después de «Nueva conversación» se descarta */
const E={clave:'',turnos:[],ocupado:false,gen:0,pedido:null,ia:null,proveedor:null,desde:null,auto:'',consultado:false};
function cargar(){const k=K();if(k!==E.clave){reiniciar();E.clave=k;E.turnos=lee(k)}}
function reiniciar(){E.gen++;if(E.pedido)try{E.pedido.abort()}catch(e){}E.pedido=null;E.ocupado=false;E.turnos=[];E.auto=''}

/* formato mínimo y seguro: se escapa todo y solo se reconocen **negrita**, [nombre](#pantalla) y listas */
function formato(t){
  const linea=s=>esc(s).replace(/\*\*([^*]+)\*\*/g,'<b>$1</b>').replace(/(^|[^*])\*([^*\s][^*]*?)\*(?!\*)/g,'$1<i>$2</i>').replace(/\[([^\]]+)\]\((#[a-z-]+)\)/g,(m,n,h)=>`<a href="${h}">${n}</a>`);
  let html='',lista=null;
  const cerrar=()=>{if(lista){html+=`</${lista}>`;lista=null}};
  for(const l of String(t||'').split(/\r?\n/)){
    const num=/^\s*\d+[.)]\s+(.*)$/.exec(l),vi=/^\s*[-*•]\s+(.*)$/.exec(l);
    if(num||vi){const tipo=num?'ol':'ul';if(lista!==tipo){cerrar();html+=`<${tipo}>`;lista=tipo}html+=`<li>${linea((num||vi)[1])}</li>`;continue}
    cerrar();if(l.trim())html+=`<p>${linea(l.trim())}</p>`;
  }
  cerrar();return html;
}
const fuentes=f=>f&&f.length?`<p class="sm mut as-f">Según la ayuda: ${f.map(x=>esc(x.doc+' › '+x.titulo)).join(' · ')}</p>`:'';
function turno(t){
  if(t.rol==='persona')return`<div class="as-t as-p"><span class="sr">Tú:</span><p>${esc(t.texto)}</p></div>`;
  if(t.error)return`<div class="as-t as-a as-e" role="alert"><span class="sr">Asistente:</span><p>${esc(t.texto)}</p></div>`;
  if(t.secciones){
    const cuerpo=t.secciones.length?`<p>${esc(t.texto)}</p>${t.secciones.map((s,i)=>`<details class="as-s"${i?'':' open'}><summary>${esc(s.doc+' › '+s.titulo)}</summary>${formato(s.texto)}</details>`).join('')}`
      :`<p>No encontré esa función en la ayuda. Prueba con otras palabras o revisa <a href="#guia">Ayuda y guía</a>.</p>`;
    return`<div class="as-t as-a"><span class="sr">Asistente:</span>${cuerpo}</div>`}
  return`<div class="as-t as-a"><span class="sr">Asistente:</span>${formato(t.texto)}${fuentes(t.fuentes)}</div>`}
const vacio=()=>`<div class="as-vacio"><p class="sm mut">Prueba con una de estas preguntas o escribe la tuya:</p><div class="row">${SUGERENCIAS.map(s=>`<button type="button" class="sm" data-as="sugerir">${esc(s)}</button>`).join('')}</div></div>`;
const conversacion=()=>E.turnos.length?E.turnos.map(turno).join('')+(E.ocupado?'<div class="as-t as-a as-c" aria-busy="true"><p>Buscando en la ayuda…</p></div>':''):vacio();
function aviso(){
  if(E.ia===null)return'';
  return E.ia?`<p class="sm mut" id="as-aviso">Las respuestas las redacta una IA gratuita (${E.proveedor==='groq'?'Groq':'Google Gemini'}) a partir de la ayuda de Kairoth y pueden equivocarse. Solo se envía tu pregunta, no tus documentos: no escribas contraseñas ni datos personales.</p>`
    :'<p class="sm mut" id="as-aviso">Respondo con las secciones de la ayuda de Kairoth que más se parecen a tu pregunta. Con una clave gratuita de Gemini o Groq configurada en el servidor, las respuestas vienen redactadas paso a paso.</p>'}

function vista(q){
  cargar();
  E.desde=q&&q.get('desde')||null;
  const pedida=(q&&q.get('q')||'').trim().slice(0,MAX);
  /* la pregunta de la dirección se hace una vez: luego la dirección queda limpia (recargar no la repite) */
  if(pedida&&pedida!==E.auto){E.auto=pedida;setTimeout(()=>{try{window.APP.rutaReemplazar('#asistente')}catch(e){}preguntar(pedida)},0)}
  if(!E.consultado){E.consultado=true;estado()}
  return`<p class="sm"><a href="#guia">← ${esc(tr('Ayuda y guía'))}</a></p>
  <div class="pgh"><h1>${esc(tr('Asistente'))}</h1><div class="row"><button type="button" class="sm" data-as="nueva"${E.turnos.length?'':' hidden'}>Nueva conversación</button></div></div>
  <p>Pregúntame cómo hacer algo en Kairoth cuando no recuerdes dónde está o qué pasos seguir.</p>
  <div id="as-av">${aviso()}</div>
  <section class="card as-box" aria-label="Conversación con el asistente"><div id="as-log" role="log" aria-live="polite" aria-relevant="additions">${conversacion()}</div>
  <form id="as-form" class="as-form" novalidate><label for="as-q" class="sr">Tu pregunta</label>
   <textarea id="as-q" rows="2" maxlength="${MAX}" placeholder="Ej.: ¿Cómo devuelvo un documento con observaciones?" aria-describedby="as-ay"></textarea>
   <button type="submit" class="p" id="as-env">Preguntar</button></form>
  <p class="sm mut con-raton" id="as-ay">Enter envía · Mayús + Enter agrega una línea.</p></section>`}

async function estado(){
  try{const r=await fetch('/api/asistente',{credentials:'same-origin'});if(!r.ok)return;const j=await r.json();E.ia=!!j.ia;E.proveedor=j.proveedor||null;const el=$('#as-av');if(el)el.innerHTML=aviso()}catch(e){}
}
function pintar(){
  const el=$('#as-log');if(!el)return;el.innerHTML=conversacion();
  const nueva=document.querySelector('[data-as="nueva"]');if(nueva)nueva.hidden=!E.turnos.length;
  const env=$('#as-env');if(env)env.disabled=E.ocupado;
  const ult=el.lastElementChild;if(ult)ult.scrollIntoView({block:'nearest',behavior:'smooth'});
}
async function preguntar(texto){
  texto=String(texto||'').trim().slice(0,MAX);
  if(texto.length<3||E.ocupado)return;
  const historial=E.turnos.filter(t=>!t.error).map(t=>({rol:t.rol,texto:t.secciones?'':t.texto})).filter(t=>t.texto).slice(-6);
  E.turnos.push({rol:'persona',texto});E.ocupado=true;pintar();
  const gen=E.gen,pedido=new AbortController();E.pedido=pedido;
  let t;
  try{
    const r=await fetch('/api/asistente',{method:'POST',credentials:'same-origin',signal:pedido.signal,headers:{'Content-Type':'application/json'},body:JSON.stringify({pregunta:texto,pantalla:E.desde,historial})});
    const j=await r.json().catch(()=>({}));
    if(!r.ok)t={rol:'asistente',error:true,texto:j.error||'No pude responder ahora. Vuelve a intentarlo en un momento.'};
    else if(j.modo==='ia')t={rol:'asistente',texto:j.respuesta,fuentes:j.fuentes||[]};
    else t={rol:'asistente',texto:j.clave==='rechazada'?'La IA no está disponible: el servicio rechazó la clave configurada en el servidor (hay que revisarla). Esto es lo que dice la ayuda:':j.motivo==='sin-respuesta'?'El servicio de IA no respondió. Esto es lo que dice la ayuda:':'Esto es lo que dice la ayuda de Kairoth:',secciones:j.secciones||[]};
  }catch(e){t={rol:'asistente',error:true,texto:navigator.onLine===false?'Sin conexión: el asistente necesita internet. Mientras, revisa Ayuda y guía.':'No pude responder ahora. Vuelve a intentarlo en un momento.'}}
  if(gen!==E.gen)return; // la conversación cambió mientras esperaba
  E.pedido=null;E.turnos.push(t);E.ocupado=false;guarda();pintar();
  const q=$('#as-q');if(q&&document.activeElement!==q&&!document.activeElement?.closest('#as-log'))q.focus();
}

document.addEventListener('submit',e=>{if(e.target.id!=='as-form')return;e.preventDefault();const q=$('#as-q');if(!q)return;const v=q.value;if(v.trim().length<3){q.focus();return}q.value='';preguntar(v)});
document.addEventListener('keydown',e=>{if(e.target.id!=='as-q'||e.key!=='Enter'||e.shiftKey||e.isComposing)return;e.preventDefault();$('#as-form').requestSubmit()});
document.addEventListener('click',e=>{const b=e.target.closest('[data-as]');if(!b)return;
  if(b.dataset.as==='sugerir')preguntar(b.textContent);
  if(b.dataset.as==='nueva'){reiniciar();guarda();pintar();const q=$('#as-q');if(q)q.focus()}});

window.XV=Object.assign(window.XV||{},{asistente:vista});
/* pantalla de origen: las fichas (poev-…, proceso-…, maquina-…) cuentan como su lista */
const FICHA={poev:'manuales',proceso:'procesos',maquina:'maquinas',consulta:'consulta',entrenar:'capacitacion',puesta:'puesta',analizar:'analizar',registro:'registros',persona:'supervision'};
const origen=r=>{r=String(r||'');const i=r.indexOf('-'),p=i>0?r.slice(0,i):'';return FICHA[p]&&!['nuevo-proceso','api-claves','mi-avance','editar-guia'].includes(r)?FICHA[p]:r};
window.ASISTENTE={formato,preguntar,href:(r,q)=>'#asistente'+(q?'?q='+encodeURIComponent(q):r&&r!=='asistente'?'?desde='+encodeURIComponent(origen(r)):'')};
})();
