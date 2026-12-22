/* Búsqueda global: documentos, procesos (etapas), máquinas, productos y fuentes.
   Se abre con el botón de la barra superior, con la tecla «/» o con Ctrl/⌘ + K. La página #buscar?q=…&tipo=…&vig=1
   guarda la búsqueda en la dirección: al abrir un resultado y volver atrás, la búsqueda y sus filtros siguen ahí.
   Busca por nombre, código, máquina, etapa, producto y estado, sin importar tildes ni mayúsculas; en consulta
   (solo lectura o «Solo vigentes») lo aprobado y vigente va primero. */
(()=>{
const A=()=>window.APP,$=s=>document.querySelector(s),esc=window.escapeHTML,enc=encodeURIComponent;
/* normaliza: minúsculas y sin tildes, para que «valvula» encuentre «Válvula» */
const nz=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const SKIP=new Set(['foto','diagrama','blob','logo','firmas','cambios','aprobacion','retiro','envioRevision','niveles','nivV','induccion','sub','mime','creada','orden','idc','vigente']);
function textos(o,out=[],d=0){if(d>5||o==null)return out;if(typeof o==='string'){if(o.trim())out.push(o)}else if(typeof o==='number'){/* los números no se indexan */}else if(Array.isArray(o))o.forEach(x=>textos(x,out,d+1));else if(typeof o==='object')for(const [k,v] of Object.entries(o))if(!SKIP.has(k))textos(v,out,d+1);return out}
const TIPOS=[['doc','Documentos'],['etapa','Procesos'],['maq','Máquinas'],['prod','Productos'],['fuente','Fuentes'],['universal','Procedimientos importados'],['seccion','Secciones de Kairoth']];
/* vigencia en palabras: qué rige hoy en planta */
function vigencia(p){const st=p.estado||'Borrador',v=+p.version||0,vv=p.vigente&&+p.vigente.v;
  if(st==='Aprobado')return{txt:'Vigente · versión '+(v||1),cls:'st-Aprobado',vig:true};
  if(st==='Obsoleto')return{txt:'Obsoleto · no se usa',cls:'st-Obsoleto',vig:false};
  if(vv)return{txt:'Vigente · versión '+vv+' (hay una versión '+v+' '+st.toLowerCase()+' en preparación)',cls:'st-Aprobado',vig:true}; // en planta sigue rigiendo la aprobada
  return{txt:st+' · '+(v?'versión '+v:'sin versión aprobada')+' · todavía no rige',cls:st==='En revisión'?'st-En':'st-Borrador',vig:false}}
let IDX=null,IREF=[];
function index(){
  const a=A(),S=a.S(),ref=['poev','etapas','productos','fuentes','maquinas'].map(c=>S[c]);   // cada sincronización reemplaza la colección: se reindexa solo si cambió
  if(IDX&&ref.every((r,i)=>r===IREF[i]))return IDX;
  const L=[],tipoCorto=t=>String(a.tipoNom(t)||t).split(' · ')[0];
  for(const p of a.poevs()){const vg=vigencia(p),tp=a.tipoDe(p),et=p.etapa?a.etName(p.etapa):'',prods=(p.productos||[]).map(q=>q==='TOD'?'Todos los productos':a.qName(q));
    L.push({t:'doc',href:'#poev-'+p.codigo.toLowerCase(),tit:p.codigo+' · '+(p.titulo||'(sin título)'),chips:[tipoCorto(tp),vg],ctx:[p.etapa?p.etapa+' '+et:'Sin etapa',prods.length?prods.join(', '):''].filter(Boolean).join(' · '),
      key:nz([p.codigo,p.titulo,p.etapa,et,tp,a.tipoNom(tp),p.estado||'Borrador',vg.vig?'vigente':'',...prods].join(' ')),body:textos(p),obs:p.estado==='Obsoleto',vig:vg.vig,enEdicion:!!a.vigenteDe(p)})}
  for(const e of a.etapas())L.push({t:'etapa',href:'#proceso-'+enc(e.id),tit:e.id+' · '+(e.nombre||''),chips:['Etapa'],ctx:'Levantamiento: '+(e.lev||'Por levantar'),key:nz(e.id+' '+e.nombre),body:textos(e)});
  for(const [id,m] of Object.entries(S.maquinas||{})){if(id[0]==='_'||!m)continue;const et=m.etapa?m.etapa+' '+a.etName(m.etapa):'';
    L.push({t:'maq',href:'#maquina-'+enc(id),tit:m.nombre||id,chips:['Máquina'],ctx:[[m.marca,m.modelo].filter(Boolean).join(' '),et?'Etapa '+et:'Sin etapa',m.poev?'Manual '+m.poev:''].filter(Boolean).join(' · '),
      key:nz([id,m.nombre,m.marca,m.modelo,m.serie,m.ubicacion,et].join(' ')),body:textos({funcion:m.funcion,ubicacion:m.ubicacion})})}
  for(const q of a.productos())L.push({t:'prod',href:'#productos',tit:q.nombre||q.id,chips:['Producto'],ctx:'Código '+q.id,key:nz(q.id+' '+q.nombre),body:textos(q)});
  for(const [id,f] of Object.entries(S.fuentes||{}))L.push({t:'fuente',href:'#fuentes',tit:id+' · '+(f.titulo||f.archivo||''),chips:['Fuente'],ctx:[f.tipo,f.estado,f.etapas?'Etapa '+f.etapas+' '+a.etName(f.etapas):''].filter(Boolean).join(' · '),key:nz(id+' '+f.titulo+' '+(f.archivo||'')+' '+(f.etapas||'')),body:textos({desc:f.desc,etapas:f.etapas,por:f.por,tipo:f.tipo})});
  L.forEach(x=>{x.nb=x.body.map(nz)});
  IDX=L;IREF=ref;return L;
}
const consulta=()=>!A().canW;
/* puntaje: coincidencia en nombre, código, etapa, producto o estado pesa más que en el contenido; todas las palabras deben aparecer.
   Con «Solo vigentes» quedan solo los aprobados; en consulta, lo vigente sube y lo obsoleto baja. */
function buscar(q,o={}){
  const w=nz(q).split(/\s+/).filter(Boolean),pri=o.vig||consulta();if(!w.length&&!o.vig)return[];
  const out=[];
  for(const x of index()){if(o.tipo&&x.t!==o.tipo)continue;if(o.vig&&!x.vig)continue;
    // Los pasos en edición no son instrucciones de la versión que rige en planta.
    const soloFicha=o.vig&&x.enEdicion;
    let sc=0,ok=true,hit='';
    for(const t of w){if(x.key.includes(t)){sc+=x.key.startsWith(t)?12:8}else{if(soloFicha){ok=false;break}const i=x.nb.findIndex(s=>s.includes(t));if(i<0){ok=false;break}sc+=2;if(!hit)hit=x.body[i]}}
    if(!ok)continue;if(x.obs)sc-=pri?8:3;if(pri&&x.vig)sc+=6;out.push({...x,sc,hit,w,href:o.vig?x.href.replace(/^#poev-/,'#consulta-'):x.href});
  }
  if(!o.vig&&(!o.tipo||o.tipo==='seccion')){
    for(const [href,tit] of NAVEG.secciones()){
      const key=nz(tit);
      if(w.every(t=>key.includes(t)))out.push({t:'seccion',href,tit,sc:0,w,chips:['Ir a la sección']});
    }
  }
  return out.sort((a,b)=>b.sc-a.sc||a.tit.localeCompare(b.tit));
}
/* fragmento del texto donde apareció la palabra, con la palabra resaltada */
function frag(s,w){const n=nz(s);let i=-1,len=0;for(const t of w){const j=n.indexOf(t);if(j>=0){i=j;len=t.length;break}}
  if(i<0)return esc(s.slice(0,110));const a=Math.max(0,i-45),b=Math.min(s.length,i+len+65);
  return(a?'…':'')+esc(s.slice(a,i))+'<mark>'+esc(s.slice(i,i+len))+'</mark>'+esc(s.slice(i+len,b))+(b<s.length?'…':'')}
function hl(s,w){const n=nz(s);let i=-1,len=0;for(const t of w){const j=n.indexOf(t);if(j>=0){i=j;len=t.length;break}}return i<0?esc(s):esc(s.slice(0,i))+'<mark>'+esc(s.slice(i,i+len))+'</mark>'+esc(s.slice(i+len))}
const chip=c=>typeof c==='string'?`<span class="chip">${esc(c)}</span>`:`<span class="chip ${c.cls}">${esc(c.txt)}</span>`;
const item=(x,i,sel,modal)=>`<a class="gsi${modal&&i===sel?' on':''}" href="${esc(x.href)}" ${modal?`id="gs-op-${i}" data-gi="${i}" role="option" tabindex="-1" aria-selected="${i===sel}"`:''}><b>${hl(x.tit,x.w)}</b><span class="gsc">${x.chips.map(chip).join('')}<span class="sm mut">${esc(x.ctx||'')}</span></span>${x.hit?`<span class="sm gsf">${frag(x.hit,x.w)}</span>`:''}</a>`;
function grupos(R,lim,sel,modal){let i=0;return TIPOS.map(([t,n])=>{const T=R.filter(x=>x.t===t),G=T.slice(0,t==='doc'?lim:Math.ceil(lim/2));if(!G.length)return'';
  return`<h3 class="gsh">${n} <span class="mut sm">${T.length}</span></h3>`+G.map(x=>item(x,i++,sel,modal)).join('')+(T.length>G.length&&modal?`<p class="sm mut" style="margin:4px 2px">y ${T.length-G.length} más: Enter en «Ver todos los resultados».</p>`:'')}).join('')}

/* procedimientos importados (módulo multirubro): se piden al servidor aparte y se suman cuando llegan.
   Si el módulo está apagado, sin conexión o en la demostración, queda la búsqueda local. No cuentan como vigentes. */
const REM={q:null,R:[],t:null,cb:null};
function remotos(q,o={}){if(o.vig||(o.tipo&&o.tipo!=='universal'))return[];return REM.q===String(q||'').trim()?REM.R:[]}
function pedirRemotos(q,listo){const c=String(q||'').trim();REM.cb=listo; // avisa a la vista que pidió último (diálogo o página), aunque el pedido ya esté en curso
  if(REM.q===c)return;clearTimeout(REM.t);REM.q=c;REM.R=[];if(!c||!window.MRUI)return;
  REM.t=setTimeout(async()=>{try{const r=await window.MRUI.api(null,'?solo=1&buscar='+enc(c));if(REM.q!==c)return;const w=nz(c).split(/\s+/).filter(Boolean);
    REM.R=(r.procesos||[]).map(p=>({t:'universal',href:'#analizar-'+enc(p.id),tit:p.codigo+' · '+p.nombre,chips:['Procedimiento importado'],ctx:[p.estado,p.etapa].filter(Boolean).join(' · '),w,sc:0}));
    if(REM.R.length&&REM.cb)REM.cb()}catch(e){/* se conserva la búsqueda local */}},220)}

/* ---------- diálogo rápido ---------- */
let Q='',SEL=0;
function pintar(){
  const el=$('#gsr');if(!el)return;
  const q=$('#gsq'),hay=!!Q.trim(),R=hay?buscar(Q).concat(remotos(Q)):(window.Jornada?.accesos()||[]);
  const ayuda='<p class="mut sm" style="margin:10px 2px">Busca por código, título, paso, equipo o sección. Puedes omitir las tildes.</p>';
  const total=hay?TIPOS.reduce((n,[t])=>n+Math.min(t==='doc'?12:6,R.filter(x=>x.t===t).length),0):R.length;
  SEL=Math.min(SEL,Math.max(0,total-1));
  q.removeAttribute('aria-activedescendant');
  q.setAttribute('aria-expanded',String(!!total));
  const preguntar=hay&&Q.trim().length>=3?`<p class="sm" style="margin:10px 2px 0"><a href="#asistente?q=${enc(Q.trim())}" data-gall>¿No sabes cómo hacerlo? Pregúntale al asistente</a></p>`:'';
  if(!total){el.innerHTML=hay?`<p role="status" class="mut" style="margin:10px 2px">Sin resultados para «${esc(Q)}».</p>${preguntar}`:ayuda;return}
  const opciones=hay?grupos(R,12,SEL,true):R.map((x,i)=>item(x,i,SEL,true)).join('');
  el.innerHTML=`${hay?'':ayuda+'<h3 class="gsh">Fijados y recientes</h3>'}<div id="gs-lista" role="listbox" aria-label="Resultados">${opciones}</div>${hay?`<p class="sm" style="margin:10px 2px 0"><a href="#buscar?q=${enc(Q)}" data-gall>Ver todos los resultados con filtros</a></p>${preguntar}`:''}`;
  const s=el.querySelector('.gsi.on');
  if(s){q.setAttribute('aria-activedescendant',s.id);s.scrollIntoView({block:'nearest'})}
}
function abrir(){
  const a=A();if(!a||$('#lg')||$('#modal').innerHTML||$('#modal2').innerHTML)return;
  a.modal('Buscar en toda la app',`<input id="gsq" type="search" autocomplete="off" placeholder="Documento, etapa, máquina…" aria-label="Buscar" role="combobox" aria-autocomplete="list" aria-controls="gs-lista" aria-expanded="false" value="${esc(Q)}"><div id="gsr" class="gsr"></div><p class="sm mut con-raton" style="margin:10px 2px 0">↑ ↓ para moverse · Enter para abrir · Esc para cerrar</p>`,'','#modal2','gsbox');
  pedirRemotos(Q,pintar);pintar();setTimeout(()=>{const i=$('#gsq');if(i){i.focus();i.select()}},40);
}
function cerrar(){A().closeModal('#modal2')}
/* al salir del diálogo hacia un resultado se deja la búsqueda como paso anterior: «atrás» vuelve a ella */
function ir(href){const a=A();cerrar();if(Q.trim()&&!href.startsWith('#buscar'))a.rutaApilar('#buscar?q='+enc(Q.trim()));if(location.hash===href)a.render();else location.hash=href}

/* ---------- página de resultados ---------- */
const P={t:null};
function params(){const q=A().qp();return{q:q.get('q')||'',tipo:TIPOS.some(([t])=>t===q.get('tipo'))?q.get('tipo'):'',vig:q.get('vig')==='1'}}
function hashDe(o){const u=new URLSearchParams();if(o.q)u.set('q',o.q);if(o.tipo)u.set('tipo',o.tipo);if(o.vig)u.set('vig','1');const s=u.toString();return'#buscar'+(s?'?'+s:'')}
function resultados(o){
  if(!o.q.trim()&&!o.vig)return`<p class="mut">Escribe lo que buscas: nombre, código, máquina, etapa, producto o estado. También puedes marcar «Solo vigentes» para ver lo que rige hoy en planta.</p>`;
  const R=buscar(o.q,o).concat(remotos(o.q,o));
  if(!R.length)return`<div class="empty">${o.vig?'No hay documentos vigentes':'Sin resultados'}${o.q?` para «${esc(o.q)}»`:''}${o.tipo?' en '+esc(TIPOS.find(([t])=>t===o.tipo)[1].toLowerCase()):''}.${o.vig||o.tipo?' Prueba quitando los filtros.':''}</div>`;
  return`<p class="sm mut" style="margin:0 0 6px">${R.length} ${R.length===1?'resultado':'resultados'}${o.vig?(R.length===1?' vigente':' vigentes'):''}. ${consulta()&&!o.vig?'Lo aprobado y vigente aparece primero.':''}</p><div class="gsr gsp">${grupos(R,Infinity,-1,false)}</div>`}
const repintar=()=>{const r=$('#bsr'),o=params();if(r&&o.q.trim()===REM.q)r.innerHTML=resultados(o)};
function vBuscar(){const o=params(),tipos=[['','Todo'],...TIPOS];pedirRemotos(o.q,repintar);
  return`<h1 id="bs-h" tabindex="-1">Buscar</h1>
  <form role="search" class="row" data-bs><label for="bsq" class="sr">Buscar por nombre, código, máquina, etapa, producto o estado</label><input id="bsq" type="search" autocomplete="off" value="${esc(o.q)}" placeholder="Nombre o código"><button class="p">Buscar</button></form>
  <div class="row bsf" role="group" aria-label="Filtrar resultados"><select id="bs-tipo" aria-label="Tipo de resultado">${tipos.map(([t,n])=>`<option value="${t}" ${t===o.tipo?'selected':''}>${n}</option>`).join('')}</select>
    ${tipos.map(([t,n])=>`<button type="button" class="sm ${t===o.tipo?'on':''}" data-bt="${t}" aria-pressed="${t===o.tipo}">${n}</button>`).join('')}<label class="ck"><input type="checkbox" data-bv ${o.vig?'checked':''}> Solo vigentes</label></div>
  <div id="bsr" aria-live="polite">${resultados(o)}</div>`}
function actualizar(o){const a=A();a.rutaReemplazar(hashDe(o));pedirRemotos(o.q,repintar);const r=$('#bsr');if(r)r.innerHTML=resultados(o);
  const tipo=$('#bs-tipo');if(tipo)tipo.value=o.tipo;
  document.querySelectorAll('.bsf [data-bt]').forEach(b=>{const on=b.dataset.bt===o.tipo;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)})}

document.addEventListener('input',e=>{
  if(e.target.id==='gsq'){Q=e.target.value;SEL=0;pedirRemotos(Q,pintar);pintar();return}
  if(e.target.id==='bsq'){clearTimeout(P.t);const v=e.target.value;P.t=setTimeout(()=>{if(A().cur()!=='buscar')return;Q=v;actualizar({...params(),q:v})},180)}});
/* al salir de la página de resultados se descarta lo que quedaba por actualizar: nunca reescribe la dirección de otra pantalla */
addEventListener('hashchange',()=>clearTimeout(P.t));
document.addEventListener('submit',e=>{if(!e.target.matches||!e.target.matches('form[data-bs]'))return;e.preventDefault();const v=$('#bsq').value;Q=v;clearTimeout(P.t);actualizar({...params(),q:v})});
function elegirTipo(tipo){
  const vig=$('[data-bv]');
  if(tipo&&tipo!=='doc')vig.checked=false;
  actualizar({q:$('#bsq').value,tipo,vig:vig.checked});
}
document.addEventListener('change',e=>{
  if(e.target.id==='bs-tipo')elegirTipo(e.target.value);
  if(e.target.matches('[data-bv]'))elegirTipo(e.target.checked?'doc':params().tipo);
});
document.addEventListener('keydown',e=>{
  if($('#lg'))return;
  const t=e.target,typing=t&&(/INPUT|TEXTAREA|SELECT/.test(t.tagName)||t.isContentEditable);
  if((e.key==='k'||e.key==='K')&&(e.ctrlKey||e.metaKey)){e.preventDefault();abrir();return}
  if(e.key==='/'&&!typing&&!e.ctrlKey&&!e.metaKey&&!e.altKey){e.preventDefault();abrir();return}
  if(t&&t.id==='gsq'){const n=document.querySelectorAll('#gsr .gsi').length;
    if(e.key==='ArrowDown'&&n){e.preventDefault();SEL=(SEL+1)%n;pintar()}
    else if(e.key==='ArrowUp'&&n){e.preventDefault();SEL=(SEL-1+n)%n;pintar()}
    else if(e.key==='Enter'){e.preventDefault();const s=document.querySelector('#gsr .gsi.on')||document.querySelector('#gsr .gsi');if(s)ir(s.getAttribute('href'))}}
});
document.addEventListener('click',e=>{
  if(e.target.closest('#gsb')){abrir();return}
  const r=e.target.closest('#gsr .gsi,#gsr [data-gall]');if(r&&r.closest('#modal2')){e.preventDefault();ir(r.getAttribute('href'));return}
  const f=e.target.closest('.bsf [data-bt]');if(f)elegirTipo(f.dataset.bt);
});
window.XV=Object.assign(window.XV||{},{buscar:vBuscar});
window.BUSCAR={buscar,abrir,vigencia};
})();
