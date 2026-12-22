/* Procesos en pocos pasos: agregar varias etapas de una vez, escribir las actividades como una lista, completar
   responsable, entradas y salidas en un solo cuadro y ver qué falta de cada etapa.
   Guarda en los mismos campos de siempre (la ficha completa de procesos.js sigue disponible). No inventa datos: lo que
   propone sale de las etapas vecinas o de los documentos de la etapa, y solo se usa si la persona lo elige. */
(function(){
/* ---------- parte pura (se prueba en test/proceso-simple.test.js) ---------- */
const DS=()=>typeof module==='object'&&module.exports?require('./doc-simple'):window.DOCS;
const clave=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9ñ]+/g,' ').trim();
const lleno=v=>Array.isArray(v)?v.length>0:String(v==null?'':v).trim()!=='';
const con=e=>((e&&e.actividades)||[]).filter(x=>x&&lleno(x.desc));
const unaLinea=s=>String(s||'').replace(/\s+/g,' ').trim();
/* tipo de actividad según el verbo con que empieza; se puede cambiar en la ficha completa */
const VERBOS=[['insp',/^(controlar|medir|verificar|revisar|inspeccionar|comprobar|chequear) /],['doc',/^(registrar|anotar) /],
 ['wait',/^(esperar|(dejar )?reposar)( |$)/],['trans',/^(trasladar|transportar) /],['store',/^almacenar /]];
/* «¿Está en rango? Si no: ajustar» es una decisión con su salida */
function leer(l){const m=/^(.*\?)(?:\s*[-–—.,;]?\s*(?:si\s+)?no\s*[:,]\s*(.+))?$/i.exec(l);
 if(m||l.startsWith('¿'))return{tipo:'dec',desc:m?m[1].trim():l,...(m&&m[2]?{no:m[2].trim()}:{})};
 const k=clave(l)+' ',v=VERBOS.find(([,r])=>r.test(k));return{tipo:v?v[0]:'act',desc:l}}
const pregunta=x=>/\?$/.test(unaLinea(x.desc));
const textoDe=acts=>con({actividades:acts}).map(x=>unaLinea(x.desc)+(pregunta(x)&&lleno(x.no)?' Si no: '+unaLinea(x.no):'')).join('\n');
/* la lista escrita pasa a actividades sin perder lo que ya tenía cada una (quién, tiempo, ★, ⚠). «Vuelve a la N°»
   sigue apuntando a la misma actividad aunque cambie de lugar; si esa actividad se quitó, queda vacío */
function actividades(texto,previas){
 const P=con({actividades:previas}),L=DS().pasosDe(texto).map(leer),de=L.map(()=>-1),usada=new Set();
 L.forEach((x,i)=>{const j=P.findIndex((p,k)=>!usada.has(k)&&clave(p.desc)===clave(x.desc));if(j>=0){de[i]=j;usada.add(j)}});
 // misma cantidad de líneas y una sin pareja en el mismo lugar: es la misma actividad con el texto corregido
 if(L.length===P.length)L.forEach((x,i)=>{if(de[i]<0&&!usada.has(i)){de[i]=i;usada.add(i)}});
 const acts=L.map((x,i)=>{if(de[i]<0)return x;const p=P[de[i]],o={...p,desc:x.desc};
  if(clave(p.desc)!==clave(x.desc)&&(x.tipo==='dec')!==(p.tipo==='dec'))o.tipo=x.tipo;
  if(pregunta(x))o.no=x.no||'';
  const v=parseInt(p.vuelve,10);if(v>0){const n=de.indexOf(v-1);o.vuelve=n>=0?String(n+1):''}
  return o});
 return{acts,quitadas:P.filter((p,j)=>!usada.has(j))}}
/* una etapa por línea, en orden. Las que ya existen (mismo nombre) y las repetidas no se crean otra vez */
function etapasDe(texto,existentes,sugerir){
 const ya=new Map(Object.entries(existentes||{}).map(([id,e])=>[clave(e&&e.nombre),id])),usados=new Set(),vistas=new Set(),R=[];
 for(const nombre of DS().pasosDe(texto)){const k=clave(nombre);if(!k||vistas.has(k))continue;vistas.add(k);
  if(ya.has(k)){R.push({nombre,id:ya.get(k),ya:true});continue}
  const id=sugerir(nombre,usados);usados.add(id);R.push({nombre,id,ya:false})}
 return R}
/* etapas anterior y siguiente en el flujo: lo indicado a mano o, si no, el orden */
function vecinos(principales,id){const P=principales||[],sig=(e,i)=>Array.isArray(e.sig)?e.sig:P[i+1]?[P[i+1].id]:[],i=P.findIndex(e=>e.id===id);
 if(i<0)return{antes:[],despues:[]};
 return{antes:P.filter((e,k)=>sig(e,k).includes(id)),despues:sig(P[i],i).map(x=>P.find(e=>e.id===x)).filter(Boolean)}}
/* qué falta para tener la etapa descrita, en el orden en que conviene hacerlo */
const DATOS=[['resp','responsable'],['entradas','qué entra'],['salidas','qué sale']];
function pasos(e,nDocs){const f=DATOS.filter(([k])=>!lleno(e[k])).map(([,t])=>t),lev=['Levantado','Validado'].includes(e.lev);
 return[{id:'act',t:'Actividades',b:'Escribir actividades',ok:con(e).length>0},
  {id:'datos',t:'Responsable, entradas y salidas',b:'Completar datos',ok:!f.length,falta:f},
  {id:'lev',t:'Revisión de la etapa',b:'Marcar como levantada',ok:lev},
  {id:'doc',t:'Documento de la etapa',b:'Crear documento',ok:nDocs>0}]}
const sigue=(e,nDocs)=>pasos(e,nDocs).find(p=>!p.ok)||null;
/* escribir el primer dato ya es levantar: la etapa deja de estar «Por levantar». Levantado y Validado los decide una persona */
const conDatos=e=>con(e).length>0||['resp','entradas','salidas','proveedores','clientes','participantes','equipos','obs'].some(k=>lleno(e[k]));
const levAuto=e=>(e.lev||'Por levantar')==='Por levantar'&&conDatos(e)?'En levantamiento':e.lev||'Por levantar';
const PURO={leer,textoDe,actividades,etapasDe,vecinos,pasos,sigue,conDatos,levAuto};
if(typeof module==='object'&&module.exports){module.exports=PURO;return}

/* ---------- pantallas ---------- */
const A=()=>window.APP,h=window.escapeHTML,$=s=>document.querySelector(s),n1=(n,u,v)=>n===1?u:v;
const foco=sel=>setTimeout(()=>{const b=$(sel);if(b)b.focus()},40);
const et=id=>(A().S().etapas||{})[id];
const ver=id=>{const a=A();return a.db&&a.db.ver?a.db.ver('etapas/'+id):undefined};
const docsDe=id=>A().activos().filter(p=>p.etapa===id);
const nom=e=>`${e.id} · ${e.nombre||''}`;
const error=t=>{const e=$('#px-e');if(e)e.textContent=t||''};
let ocupado=false;

/* agregar etapas */
const leidas=()=>etapasDe(A().val('px-t'),A().S().etapas,window.ETAPA.sugerir);
function nuevas(){const a=A();if(!a.canW)return;const hay=a.etapas().length;
 a.modal('Agregar etapas',`<label for="px-t">Una etapa por línea, en el orden en que ocurren</label><textarea id="px-t" rows="8" placeholder="Recepción&#10;Pasteurización&#10;Envasado"></textarea>
 <p class="sm mut">Puedes pegar una lista que ya tengas. El código y el orden se ponen solos${hay?'; quedan después de las que ya existen':''}.</p>
 <label class="ck"><input type="checkbox" id="px-ap"> Son procesos de apoyo (por ejemplo, limpieza o mantención)</label>
 <ul class="px-l" id="px-l" aria-live="polite"></ul><p class="pc sm" id="px-e" role="alert"></p>
 <p class="sm"><button class="lnk" type="button" data-pa="nueva">Agregar una sola con su ficha completa</button></p>`,
 '<button class="p" data-px="nuevas-ok">Agregar</button>');foco('#px-t')}
function verLista(){const l=$('#px-l');if(!l)return;error('');l.innerHTML=leidas().map(x=>`<li${x.ya?' class="mut"':''}><b>${h(x.id)}</b> ${h(x.nombre)}${x.ya?' <span class="sm">ya existe, no se repite</span>':''}</li>`).join('')}
async function nuevasOk(){const a=A(),L=leidas(),N=L.filter(x=>!x.ya),tipo=$('#px-ap').checked?'apoyo':'principal';
 if(!N.length){error(L.length?'Todas esas etapas ya existen.':'Escribe al menos una etapa.');foco('#px-t');return}
 let orden=Math.max(0,...a.etapas().map(e=>+e.orden||0)),hechas=[];const usados=new Set();
 for(const x of N){let id=x.id,r='otro';const d={nombre:x.nombre,descripcion:'',orden:++orden,tipo,lev:'Por levantar',actividades:[]};
  for(let i=0;i<4&&r==='otro';i++){if(i||usados.has(id))id=window.ETAPA.sugerir(x.nombre,usados);
   usados.add(id);r=await a.write('etapas/'+id,d,false,{base:0,onConflict:()=>'otro'})}
  if(r!==true){verLista();error(`${hechas.length?`Se ${n1(hechas.length,'agregó','agregaron')} ${hechas.length}. `:''}No se pudo agregar «${x.nombre}». Lo que escribiste sigue aquí; vuelve a intentarlo.`);return}
  hechas.push(id);a.EVT('etapa_nueva',{id,...d})}
 a.closeModal();a.toast(hechas.length===1?`Etapa ${hechas[0]} agregada`:`${hechas.length} etapas agregadas`);
 if(hechas.length===1)location.hash='proceso-'+encodeURIComponent(hechas[0]);else if(location.hash.split('?')[0]!=='#procesos')location.hash='procesos';else a.render()}

/* guardar parte de la ficha: si otra persona la guardó mientras tanto, no se pisa y lo escrito sigue en el cuadro */
async function guardar(id,data,base){const a=A(),e=et(id);if(!e){error('Esta etapa ya no existe.');return false}
 const was=e.lev||'Por levantar',lev=levAuto({...e,...data});if(lev!==was)data.lev=lev;
 const r=await a.write('etapas/'+id,data,true,{base:+base||undefined,onConflict:()=>'otro'});
 if(r==='otro'){error('Otra persona guardó esta etapa recién. Lo que escribiste sigue aquí: cópialo, cierra este cuadro y ábrelo otra vez.');return false}
 if(r!==true)return false;
 if(lev!==was)a.EVT('etapa_estado',{id,lev,was});
 return true}

/* actividades como lista */
function abrirActs(id){const a=A(),e=et(id);if(!e||!a.canW)return;const n=con(e).length,D=n?[]:docsDe(id).filter(p=>(p.pasos||[]).some(s=>lleno(s.accion))).slice(0,3);
 a.modal(n?'Editar actividades':'Escribir actividades',`<label for="px-t">Qué se hace en ${h(e.nombre||id)}, una actividad por línea</label><textarea id="px-t" rows="10" placeholder="Recibir el camión&#10;Medir la temperatura&#10;¿Está en rango? Si no: avisar a calidad&#10;Registrar la recepción">${h(textoDe(e.actividades))}</textarea>
 ${D.map(p=>`<p><button class="sm" type="button" data-px="traer" data-c="${h(p.codigo)}">Traer los pasos de ${h(p.codigo)}</button></p>`).join('')}
 <p class="sm mut">Una pregunta entre ¿…? se dibuja como decisión. Después de «Si no:» escribe qué se hace en ese caso.${n?' Lo que ya indicaste de cada actividad (quién, tiempo, ★, ⚠) se conserva.':''}</p>
 <p class="sm" id="px-n" role="status"></p><p class="pc sm" id="px-e" role="alert"></p>`,
 `<button class="p" data-px="act-ok" data-id="${h(id)}" data-v="${h(ver(id))}">Guardar</button>`);foco('#px-t');contar()}
function contar(){const s=$('#px-n'),b=$('[data-px=act-ok]');if(!s||!b)return;const {acts,quitadas}=actividades(A().val('px-t'),(et(b.dataset.id)||{}).actividades),d=acts.filter(x=>x.tipo==='dec').length;
 s.textContent=[acts.length?`${acts.length} ${n1(acts.length,'actividad','actividades')}`:'',d?`${d} ${n1(d,'es una decisión','son decisiones')}`:'',quitadas.length?`${n1(quitadas.length,'se quita','se quitan')} ${quitadas.length}`:''].filter(Boolean).join(' · ')}
async function actsOk(b){const a=A(),{id,v}=b.dataset,e=et(id);if(!e){error('Esta etapa ya no existe.');return}
 const {acts}=actividades(a.val('px-t'),e.actividades);
 if(!acts.length&&!con(e).length){error('Escribe al menos una actividad.');foco('#px-t');return}
 if(await guardar(id,{actividades:acts},v)){a.closeModal();a.toast(`${id}: ${acts.length} ${n1(acts.length,'actividad guardada','actividades guardadas')}`)}}

/* responsable, entradas y salidas */
const texto=v=>Array.isArray(v)?v.join('\n'):String(v||'');
function abrirDatos(id){const a=A(),e=et(id);if(!e||!a.canW)return;const F=window.FLOW,E=a.etapas(),V=vecinos(E.filter(x=>!(F&&F.esApoyo(x))),id);
 const R=[...new Set(E.map(x=>unaLinea(x.resp)).filter(Boolean))].sort();
 const uso=(k,t,v)=>lleno(v)?`<button class="sm" type="button" data-px="usar" data-k="${k}" data-t="${h(v)}">${h(t)}</button>`:'';
 const campo=(k,t,ayuda,B)=>`<label for="px-${k}">${t}</label><textarea id="px-${k}" rows="3" placeholder="${ayuda}">${h(texto(e[k]))}</textarea>${B.filter(Boolean).length?`<div class="row px-u">${B.join('')}</div>`:''}`;
 a.modal('Datos de '+(e.nombre||id),`<label for="px-resp">¿Quién responde por esta etapa?</label><input id="px-resp" list="px-rl" autocomplete="off" value="${h(e.resp||'')}" placeholder="Cargo o nombre"><datalist id="px-rl">${R.map(r=>`<option value="${h(r)}">`).join('')}</datalist>
 ${campo('entradas','¿Qué entra?','Uno por línea',V.antes.map(x=>uso('entradas','Usar lo que sale de '+nom(x),texto(x.salidas))))}
 ${campo('salidas','¿Qué sale?','Uno por línea',V.despues.map(x=>uso('salidas','Usar lo que entra en '+nom(x),texto(x.entradas))))}
 <details class="nd-tipo" ${lleno(e.proveedores)||lleno(e.clientes)?'open':''}><summary>Quién entrega y quién recibe</summary>
 ${campo('proveedores','¿Quién lo entrega?','Uno por línea',V.antes.map(x=>uso('proveedores','Usar '+nom(x),x.nombre)))}
 ${campo('clientes','¿Quién lo recibe?','Uno por línea',V.despues.map(x=>uso('clientes','Usar '+nom(x),x.nombre)))}</details>
 <p class="pc sm" id="px-e" role="alert"></p>`,`<button class="p" data-px="datos-ok" data-id="${h(id)}" data-v="${h(ver(id))}">Guardar</button>`);foco('#px-resp')}
function usar(b){const c=$('#px-'+b.dataset.k),ya=new Set(c.value.split('\n').map(clave)),N=b.dataset.t.split('\n').map(x=>x.trim()).filter(x=>x&&!ya.has(clave(x)));
 c.value=[c.value.trim(),...N].filter(Boolean).join('\n');b.disabled=true;c.focus()}
async function datosOk(b){const a=A(),{id,v}=b.dataset,e=et(id)||{},d={};
 for(const k of ['resp','entradas','salidas','proveedores','clientes']){const x=a.val('px-'+k).trim();if(x!==texto(e[k]).trim())d[k]=x}
 if(!Object.keys(d).length){a.closeModal();return}
 if(await guardar(id,d,v)){a.closeModal();a.toast(id+': datos guardados')}}

/* documento con las actividades ya escritas como pasos */
function documento(id){const a=A(),e=et(id);if(!e||!a.canW)return;window.__etapaNueva=id;a.nuevoDoc({pasos:textoDe(e.actividades),titulo:docsDe(id).length?'':e.nombre||''})}
const hacer={act:abrirActs,datos:abrirDatos,doc:documento,lev:id=>window.PROC.setLev(id,'Levantado')};
const boton=(p,id,cl)=>`<button class="${cl||'sm'}" data-px="${p.id}" data-id="${h(id)}">${p.b}</button>`;

/* en la lista: el paso que sigue, con su botón */
function celda(e,nDocs){const p=sigue(e,nDocs);if(!p)return'<span class="good sm">✓ Completa</span>';
 return A().canW?boton(p,e.id):`<span class="sm mut">Falta: ${h(p.t.charAt(0).toLowerCase()+p.t.slice(1))}</span>`}
/* en la ficha: los cuatro pasos con lo que falta */
function panel(e,nDocs){const L=pasos(e,nDocs),n=L.filter(p=>p.ok).length,s=L.find(p=>!p.ok),listo=L[0].ok&&L[1].ok;if(!s)return'';
 return`<section class="card px-p"><b>Qué falta · ${n} de ${L.length} listos</b><ol>${L.map(p=>`<li${p.ok?' class="ok"':''}><span>${p.ok?'<span aria-hidden="true">✓</span><span class="sr">Listo: </span> ':''}${h(p.t)}${!p.ok&&p.falta&&p.falta.length<3?` <span class="sm mut">falta ${h(p.falta.join(' y '))}</span>`:''}</span>${p.ok||!A().canW||(p.id==='lev'&&!listo)?'':boton(p,e.id,p===s?'p sm':'sm')}</li>`).join('')}</ol></section>`}

document.addEventListener('click',async ev=>{const b=ev.target.closest&&ev.target.closest('[data-px]');if(!b||!A())return;const k=b.dataset.px,id=b.dataset.id;
 if(k==='nuevas')return nuevas();if(k==='usar')return usar(b);
 if(k==='traer'){const p=A().S().poev[b.dataset.c],t=$('#px-t');if(p&&t){t.value=[t.value.trim(),...(p.pasos||[]).map(s=>unaLinea(s.accion)).filter(Boolean)].filter(Boolean).join('\n');b.disabled=true;t.focus();contar()}return}
 if(k==='act'||k==='datos'||k==='doc')return hacer[k](id);
 const f={'nuevas-ok':nuevasOk,'act-ok':actsOk,'datos-ok':datosOk,lev:()=>hacer.lev(id)}[k];if(!f||ocupado)return;
 ocupado=true;b.disabled=true;error('');try{await f(b)}finally{ocupado=false;b.disabled=false}});
document.addEventListener('input',ev=>{if(ev.target.id!=='px-t')return;$('#px-l')?verLista():contar()});
/* «Más acciones» se cierra al tocar fuera, al elegir una acción o con Escape */
const menu=()=>$('.px-mas[open]');
document.addEventListener('click',ev=>{const m=menu();if(m&&(!m.contains(ev.target)||ev.target.closest('.px-mm button')))m.open=false},true);
document.addEventListener('keydown',ev=>{const m=menu();if(m&&ev.key==='Escape'){m.open=false;m.querySelector('summary').focus()}});
window.PROCS={...PURO,nuevas,abrirActs,abrirDatos,documento,celda,panel};
})();
