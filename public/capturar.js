/* Capturar (auditoría de experiencia, segunda entrega): una entrada común para foto, nota, archivo y análisis de
   material, con la elección de propósito. Antes de elegir se ve qué formatos y qué tamaño se admiten, si se conserva el
   original, qué se analiza y si algo se envía a IA externa (el consentimiento sigue aparte, en cada carga).
   La dirección conserva el contexto: #capturar?maquina=ID o #capturar?etapa=ID. Sin contexto, lo anotado queda
   «por ordenar» y se decide después. Cada opción abre el flujo que ya existía (Anotar, Escribir una nota, Subir y
   armar, Analizar procedimientos, manual de la máquina); sus direcciones no cambian. */
(function(){
const A=()=>window.APP;
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const enc=encodeURIComponent;
const maquinas=()=>Object.entries(A().S().maquinas||{}).filter(([id])=>!id.startsWith('_')).map(([id,m])=>({id,...m})).sort((x,y)=>String(x.nombre||x.id).localeCompare(String(y.nombre||y.id),'es'));
const porOrdenar=()=>{const b=(A().S().maquinas||{})._bandeja||{};return Array.isArray(b.items)?b.items.length:0};
function ctx(){const a=A(),q=a.qp(),S=a.S(),m=q.get('maquina')||'',e=q.get('etapa')||'';
 const mq=m&&m[0]!=='_'&&(S.maquinas||{})[m],E=S.etapas||{};
 /* sin etapa en la dirección, se usa la etapa de la máquina elegida */
 const et=e&&E[e]?e:(!q.has('etapa')&&mq&&mq.etapa&&E[mq.etapa]?mq.etapa:'');
 return{maq:mq?m:'',et}}
const ruta=c=>{const q=new URLSearchParams();if(c.maq)q.set('maquina',c.maq);if(c.maq||c.et)q.set('etapa',c.et||'');const t=q.toString();return'#capturar'+(t?'?'+t:'')};

/* una opción: qué hace, qué admite y qué pasa con el material, antes de elegir */
function opcion({id,t,d,fmt,orig,ia,btn}){
 const icono={foto:'capturar',nota:'editar',manual:'maquinas',archivo:'subir',analizar:'analizar'}[id];
 return`<li class="cpo k-captura" aria-labelledby="cpo-${id}"><h2 id="cpo-${id}">${NAVEG.icono(icono)}${t}</h2><p>${d}</p>
 <div class="row">${btn}</div>
 <details class="ux-info"><summary>Formatos y destino</summary><dl class="cpo-d"><dt>Admite</dt><dd>${fmt}</dd><dt>Se guarda</dt><dd>${orig}</dd></dl></details>
 <p class="sm mut ux-ia">${ia==='No se envía.'?'Sin envío a IA externa.':'<b>IA externa</b> · '+ia}</p></li>`}

function vCapturar(){const a=A(),S=a.S(),c=ctx();
 if(!a.canW)return`<h1>Capturar</h1><div class="empty">Tu usuario es de consulta: no puede agregar fotos, notas ni archivos. Pide al supervisor permiso de creador de documentos.</div>`;
 const M=maquinas(),mq=c.maq?S.maquinas[c.maq]:null,et=c.et?S.etapas[c.et]:null;
 const volver=mq?`<a href="#maquina-${enc(c.maq)}">← ${esc(mq.nombre||c.maq)}</a>`:et?`<a href="#proceso-${enc(c.et)}">← Etapa ${esc(c.et)} · ${esc(et.nombre||'')}</a>`:'';
 const para=mq?`Máquina seleccionada · <b>${esc(mq.nombre||c.maq)}</b>`:et?`Etapa seleccionada · <b>${esc(c.et)} · ${esc(et.nombre||'')}</b>`:'Elige una máquina o etapa si la conoces. Puedes clasificar las notas después';
 const optM=`<option value="">${M.length?'Sin máquina':'Sin máquinas registradas'}</option>${M.map(m=>`<option value="${esc(m.id)}" ${m.id===c.maq?'selected':''}>${esc(m.nombre||m.id)}</option>`).join('')}`;
 const optE=`<option value="">Sin etapa</option>${a.etapas().map(e=>`<option value="${esc(e.id)}" ${e.id===c.et?'selected':''}>${esc(e.id+' · '+e.nombre)}</option>`).join('')}${window.ETAPA?ETAPA.opcion():''}`;
 const L=[
  opcion({id:'foto',t:'Foto',d:'Registra un paso, una placa, una alarma o un cartel.',fmt:'Cámara o galería (JPG, PNG y otros). Se reducen solas.',orig:mq?`La foto, en la ficha de ${esc(mq.nombre||c.maq)}.`:'La foto, por ordenar o en la máquina que la app reconozca.',ia:'No se envía.',
   btn:`<button class="p" data-mq="anotar" data-id="${esc(c.maq)}" data-foto="1" id="cp-go">Sacar o elegir foto</button>`}),
  opcion({id:'nota',t:'Nota',d:'Escribe o dicta una observación por línea. Revisa los datos antes de guardar.',fmt:'Texto libre.',orig:et&&!mq?`El texto, como fuente de la etapa ${esc(c.et)}.`:mq?`El texto, en la ficha de ${esc(mq.nombre||c.maq)}.`:'El texto, por ordenar.',ia:'No se envía.',
   btn:et&&!mq?`<button data-xa="note" data-et="${esc(c.et)}">Escribir una nota</button>`:`<button data-mq="anotar" data-id="${esc(c.maq)}">Escribir una nota</button>`}),
  mq?opcion({id:'manual',t:'Manual de la máquina',d:'PDF, Word o texto del fabricante. Se cruza con lo observado en planta para armar el manual de operación.',fmt:'PDF, Word, TXT, MD y CSV. Hasta 4 MB por archivo.',orig:'El archivo original, como fuente de la máquina. Nunca se edita.',ia:'No se envía: el texto se lee en este equipo.',
   btn:`<button data-mq="pick" data-id="${esc(c.maq)}">Elegir archivo</button><a class="btn" href="#maquina-${enc(c.maq)}">Ver la ficha</a>`})
  :opcion({id:'archivo',t:'Archivo para un documento',d:'Manuales, procedimientos, fotos de pasos o planillas para armar el borrador de un documento.',fmt:'Fotos, PDF, Word, TXT, MD, CSV y Excel. Hasta 4 MB por archivo; varios a la vez.',orig:'El archivo original, como fuente de la etapa. Nunca se edita.',ia:'No se envía: el borrador se arma con reglas, sin IA.',
   btn:`<a class="btn" href="#subir${c.et?'?etapa='+enc(c.et):''}">Subir y armar</a>`}),
  opcion({id:'analizar',t:'Analizar procedimientos',d:'Extrae pasos, responsables, tiempos y un diagrama con referencias al original.',fmt:'Word, PDF, Excel, CSV, texto o fotos. Hasta 4 MB.',orig:'El original y lo que se leyó de él, para revisarlo al lado del modelo.',ia:'Solo si tu organización la habilitó y marcas «Usar IA externa» en esa carga. Si no, se analiza con reglas.',
   btn:'<a class="btn" href="#analizar">Analizar procedimientos</a>'})];
 const n=porOrdenar();
 return`${volver?`<p class="sm">${volver}</p>`:''}<div class="pgh"><div><h1>Capturar</h1><p class="mut" style="margin:0">Elige qué quieres registrar.</p></div></div>
 <section class="card cpx" aria-labelledby="cpx-h"><h2 id="cpx-h" class="sr">Para qué es</h2><p style="margin:0 0 8px">${para}.</p>
  <div class="cpx-s"><label>Máquina<select ${M.length?'':'disabled'} id="cp-m" aria-describedby="cpx-h">${optM}</select></label><label>Etapa<select id="cp-e">${optE}</select></label></div>${M.length?'':'<a class="sm ux-link" href="#maquinas">Agregar la primera máquina</a>'}</section>
 <section class="card cpcel" aria-labelledby="cpcel-h"><div class="cpcel-t"><h2 id="cpcel-h" style="margin:0 0 4px">En el celular, usa Kairoth Terreno</h2>
  <p class="mut" style="margin:0 0 8px">Una app para anotar en planta con una mano: foto, nota, proceso paso a paso o archivo. Funciona sin señal y lo enviado llega a <a href="#notas">Por clasificar</a>, donde lo ordenas aquí.</p>
  <p class="sm" style="margin:0">Escanea el código con el celular o abre <a href="/movil/" target="_blank" rel="noopener"><b>${esc(location.host)}/movil/</b></a> e instálala con «Agregar a inicio».</p></div><div id="cp-qr" class="cpcel-qr" aria-hidden="true"></div></section>
 <ul class="cpos">${L.join('')}</ul>
 <section class="card cpm" aria-labelledby="cpm-h"><div class="row" style="justify-content:space-between"><h2 id="cpm-h" style="margin:0">Anotar en una máquina</h2><a href="#maquinas">Ver todas las máquinas</a></div>
  ${M.length?`<div class="row" style="margin-top:10px">${M.slice(0,8).map(m=>`<button class="sm" data-mq="anotar" data-id="${esc(m.id)}">${esc(m.nombre||m.id)}</button>`).join('')}</div>`:'<p class="mut" style="margin:8px 0 0">Aún no hay máquinas. <a href="#maquinas">Agregar una máquina</a>: solo pide el nombre.</p>'}
  ${n?`<p class="sm" style="margin:10px 0 0"><b>${n} ${n===1?'anotación por ordenar':'anotaciones por ordenar'}.</b> <a href="#maquinas">Ordenarlas</a></p>`:''}</section>`}

/* el contexto viaja en la dirección: al cambiarlo se reemplaza (no llena el historial) */
document.addEventListener('change',e=>{const t=e.target;if(t.id!=='cp-m'&&t.id!=='cp-e')return;const c=ctx();
 if(t.id==='cp-m'){c.maq=t.value;const m=(A().S().maquinas||{})[t.value];if(m&&m.etapa&&(A().S().etapas||{})[m.etapa])c.et=m.etapa}else c.et=t.value;A().rutaReemplazar(ruta(c));A().render();const s=document.getElementById(t.id);if(s)s.focus()});
document.addEventListener('kairoth:etapa-creada',e=>{if(A().cur()!=='capturar'||!e.detail)return;const c=ctx();c.et=e.detail.id;A().rutaReemplazar(ruta(c));setTimeout(()=>A().render(),0)});

const prevAfter=window.XAFTER;
window.XAFTER=function(r,m){if(prevAfter)prevAfter(r,m);if(r==='capturar'){document.title='Capturar · Kairoth';qrMovil()}};
/* código QR que abre la app del celular (la librería se carga solo al verlo) */
async function qrMovil(){const el=document.getElementById('cp-qr');if(!el||!window.PRO||!PRO.qrSVG)return;const svg=await PRO.qrSVG(location.origin+'/movil/');if(svg&&el.isConnected)el.innerHTML=svg}
window.XV=Object.assign(window.XV||{},{capturar:vCapturar});
window.CAPTURAR={ctx,ruta};
})();
