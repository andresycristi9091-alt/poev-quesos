/* Documentos en pocos pasos: crear con la lista de pasos escrita de una vez, sumar varias fotos juntas, ver lo que falta
   agrupado por tarea (no requisito por requisito) y resolver varios iguales en una sola pantalla.
   Usa las mismas reglas de siempre (evaluacion.js, secciones.js y el servidor): no cambia qué se exige ni aprueba nada;
   solo junta en una pantalla lo que antes había que hacer uno por uno. */
(function(){
/* ---------- parte pura (se prueba en test/doc-simple.test.js) ---------- */
/* una línea = un paso; se quita la numeración o la viñeta con que venga («1. », «2) », «Paso 3: », «- ») */
const MARCA=/^\s*(?:paso\s+\d{1,2}\s*[.):\-–]?\s+|\d{1,2}[.)]\s+|[-•*–·]\s+)/i;
const pasosDe=t=>String(t||'').split(/\r?\n/).map(l=>l.replace(MARCA,'').replace(/\s+/g,' ').trim()).filter(Boolean);
/* lo que impide aprobar, juntado por lo que hay que hacer. Conserva el orden en que conviene hacerlo. */
const TAREAS=[
 ['ident','Completar el título y la etapa',()=>'Completar el título y la etapa',['identificacion']],
 ['pasos','Escribir los pasos',n=>n===1?'Escribir los pasos':`Escribir ${n} pasos`,['paso_sin_accion']],
 ['criticos','Puntos críticos',n=>n===1?'Completar 1 punto crítico ★':`Completar ${n} datos de puntos críticos ★`,['pcc_sin_criterio','pcc_sin_respuesta']],
 ['datos','Datos pendientes',n=>n===1?'Resolver 1 dato pendiente':`Resolver ${n} datos pendientes`,['dato_pendiente']],
 ['vacias','Secciones vacías',n=>n===1?'Completar 1 sección':`Completar ${n} secciones`,['seccion_vacia']],
 ['fuente','Datos sin fuente',n=>n===1?'Indicar la fuente de 1 dato':`Indicar la fuente de ${n} datos`,['sin_fuente']],
 ['autorizar','Por confirmar',n=>n===1?'Confirmar 1 dato o paso':`Confirmar ${n} datos y pasos`,['sin_autorizar']]];
const esPasos=o=>o.regla==='seccion_vacia'&&/^s?(pasos|13)$/.test((o.donde||{}).sec||'');
function tareas(obs){
 const r=TAREAS.map(([id,,t,reglas])=>({id,t,L:(obs||[]).filter(o=>id==='pasos'?o.regla==='paso_sin_accion'||esPasos(o):reglas.includes(o.regla)&&!esPasos(o))}));
 const ya=new Set(r.flatMap(x=>x.L)),otras=(obs||[]).filter(o=>!ya.has(o));
 if(otras.length)r.push({id:'otras',t:n=>n===1?'Revisar 1 punto más':`Revisar ${n} puntos más`,L:otras});
 return r.filter(x=>x.L.length).map(x=>({id:x.id,t:x.t(x.L.length),L:x.L}))}
/* fotos elegidas juntas: van a los pasos sin foto en el orden en que se tomaron; las que sobran no se asignan */
function repartir(fotos,pasos){
 const libres=(pasos||[]).map((s,i)=>s&&s.foto?-1:i).filter(i=>i>=0);
 return(fotos||[]).map((f,i)=>({f,i})).sort((x,y)=>(x.f.lastModified||0)-(y.f.lastModified||0)||x.i-y.i).map(({f},k)=>({f,paso:k<libres.length?libres[k]:-1}))}
/* escribe un valor en una ruta del documento ('pasos.0.origen', 'sec.s12.fuente'); solo si el lugar existe */
function poner(doc,ruta,valor){const ks=String(ruta).split('.'),u=ks.pop();let o=doc;
 for(const k of ks){if(k==='__proto__'||!o||typeof o!=='object'||!Object.prototype.hasOwnProperty.call(o,k))return false;o=o[k]}
 if(!o||typeof o!=='object'||u==='__proto__')return false;o[u]=valor;return true}
/* secciones que conviene exigir en un documento corto: propuesta, la decide quien administra */
const ESENCIAL=['objetivo','epp','previas','pasos','controles','advertencias'];
/* aplica a la plantilla qué secciones se exigen; no agrega, quita ni reordena secciones */
function exigir(lista,ids){const s=new Set(ids),S=SEC();
 return lista.map(x=>{const o={...x};if(S.AUTO.includes(x.tabla)||S.siempre(x))return o;if(s.has(String(x.id)))delete o.opcional;else o.opcional=1;return o})}
const SEC=()=>typeof module==='object'&&module.exports?require('./secciones'):window.Secciones;
const PURO={pasosDe,tareas,repartir,poner,exigir,ESENCIAL};
if(typeof module==='object'&&module.exports){module.exports=PURO;return}

/* ---------- pantallas ---------- */
const A=()=>window.APP,h=window.escapeHTML,$=s=>document.querySelector(s);
const n1=(n,u,v)=>n===1?u:v;
let ocupado=false,FT=null;
const foco=sel=>setTimeout(()=>{const b=$(sel);if(b)b.focus()},40);
const borrador=code=>{const a=A(),p=a.S().poev[code];return p&&a.editable(p)&&(p.estado||'Borrador')==='Borrador'?p:null};
const ver=code=>{const a=A();return a.db&&a.db.ver?a.db.ver('poev/'+code):undefined};
const nota=(p,desc)=>[...(p.cambios||[]),{v:p.version||0,fecha:A().today(),desc,resp:A().yo()||A().G().elab}];
const CAMBIO='Otra persona guardó este documento recién. Revísalo y vuelve a intentarlo.';
async function guardar(code,data,base){
 return A().write('poev/'+code,{...data,actualizado:A().today()},true,{base,onConflict:()=>'otro'})}

/* crear con lo mínimo: devuelve el código, o '' si no se creó */
async function crear({tipo,etapa,titulo,pasos,idc,inicio}){const a=A();
 const d={...a.blankDoc(etapa,tipo||'POEV'),titulo,idc,actualizado:a.today()};
 if(pasos.length)d.pasos=pasos.map(t=>({id:a.rid(),accion:t,punto:'',origen:Origen.OBS}));
 if(inicio)d.medicion={inicio,...(pasos.length?{primerAvance:new Date().toISOString()}:{})};
 const P=a.parecidosA(d);
 if(P.length){const r=await a.avisoParecidos(d,P);if(r!=='otro'){if(r==='existente')a.closeModal();return''}}
 const code=await a.crearDoc(a.codigoNuevo(etapa,tipo||'POEV',P),d);if(!code)return'';
 a.closeModal();a.EVT('doc_nuevo',{codigo:code,...d});
 a.setTab('pasos');
 a.toast(`Guardado ${code} como borrador${pasos.length?` con ${pasos.length} ${n1(pasos.length,'paso','pasos')}`:''}.`);
 location.hash='poev-'+code.toLowerCase();return code}

/* barra de «Paso a paso»: escribir varios pasos y subir varias fotos sin abrir el editor */
function barra(p){if(!borrador(p.codigo))return'';const ps=p.pasos||[],sin=ps.filter(s=>!s.foto).length,c=h(p.codigo);
 if(!ps.length)return`<div class="empty ds-vacio"><b>Empieza por los pasos</b><p>Escribe qué se hace, un paso por línea. Las fotos y los detalles se agregan después.</p><button class="p" data-ds="pasos" data-c="${c}">Escribir los pasos</button></div>`;
 return`<div class="row ds-barra"><button data-ds="pasos" data-c="${c}">+ Agregar pasos</button>${sin?`<button data-ds="fotos" data-c="${c}">Subir fotos de los pasos</button><span class="sm mut">${sin===ps.length?'Ningún paso tiene foto':`${sin} ${n1(sin,'paso sin foto','pasos sin foto')}`}</span>`:''}</div>`}
function pasos(code){const a=A(),p=borrador(code);if(!p)return;const n=(p.pasos||[]).length;
 a.modal(n?'Agregar pasos':'Escribir los pasos',`<label for="ds-t">Un paso por línea</label><textarea id="ds-t" rows="9" placeholder="Abrir la válvula de entrada&#10;Encender el agitador&#10;Registrar la temperatura"></textarea>
 <p class="sm mut">Puedes pegar una lista que ya tengas: la numeración se quita sola. ${n?`Se agregan después del paso ${n}.`:'Empieza cada uno con un verbo.'}</p><p class="sm" id="ds-n" role="status"></p>`,
 `<button class="p" data-ds="pasos-ok" data-c="${h(code)}">Guardar</button>`);foco('#ds-t')}
async function pasosOk(code){const a=A(),p=borrador(code),L=pasosDe(a.val('ds-t'));if(!p){a.toast('Este documento ya no está en borrador.');return}
 if(!L.length){a.toast('Escribe al menos un paso');foco('#ds-t');return}
 // se suman al final de lo último guardado: no dependen de la posición de los pasos que ya estaban
 const data={pasos:[...(p.pasos||[]),...L.map(t=>({id:a.rid(),accion:t,punto:'',origen:Origen.OBS}))]};
 if(p.medicion&&p.medicion.inicio&&!p.medicion.primerAvance)data.medicion={...p.medicion,primerAvance:new Date().toISOString()};
 const r=await guardar(code,data,ver(code));if(r==='otro'){a.toast(CAMBIO+' Lo que escribiste sigue aquí.');return}if(r!==true)return;
 a.closeModal();a.toast(L.length===1?'Paso agregado':L.length+' pasos agregados')}

/* varias fotos a la vez */
function soltar(){if(FT)FT.L.forEach(x=>URL.revokeObjectURL(x.url));FT=null}
function fotos(code){if(!borrador(code))return;soltar();let i=$('#ds-f');
 if(!i){i=document.createElement('input');i.id='ds-f';i.type='file';i.accept='image/*';i.multiple=true;i.hidden=true;document.body.append(i)}
 i.dataset.c=code;i.value='';i.click()}
function fotosVer(code,files){const a=A(),p=borrador(code);if(!p||!files.length)return;const ps=p.pasos||[];soltar();
 FT={code,base:ver(code),L:repartir(files,ps).map(x=>({...x,url:URL.createObjectURL(x.f)}))};
 a.modal('Fotos de los pasos',`<p class="sm mut" style="margin-top:0">Se ordenaron según la hora en que se tomaron. Revisa que cada una quede en su paso.</p>
 <ul class="ds-fotos">${FT.L.map((x,i)=>`<li><img src="${x.url}" alt="Foto ${i+1}"><label for="ds-p${i}">Foto ${i+1}</label><select id="ds-p${i}" data-dsp="${i}"><option value="-1">No usar</option>${ps.map((s,j)=>`<option value="${j}" ${x.paso===j?'selected':''}>${h(`Paso ${j+1}. ${String(s.accion||'sin texto').slice(0,70)}${s.foto?' (reemplaza la foto)':''}`)}</option>`).join('')}</select></li>`).join('')}</ul><p class="pc sm" id="ds-e" role="alert"></p>`,
 `<button class="p" data-ds="fotos-ok">Guardar fotos</button><span class="sm mut" id="ds-s" role="status"></span>`)}
async function fotosOk(){const a=A();if(!FT||ocupado)return;const {code,base}=FT,U=FT.L.filter(x=>x.paso>=0),p=borrador(code),e=$('#ds-e');
 if(!U.length){e.textContent='Elige a qué paso va al menos una foto.';return}
 if(new Set(U.map(x=>x.paso)).size!==U.length){e.textContent='Hay dos fotos para el mismo paso. Cambia una o marca «No usar».';return}
 // el paso se eligió por su número: si alguien movió pasos mientras tanto, la foto no se guarda en otro
 if(!p||ver(code)!==base){e.textContent='El documento cambió mientras elegías. Cierra este cuadro y vuelve a elegir las fotos.';return}
 e.textContent='';ocupado=true;const b=$('[data-ds=fotos-ok]');if(b)b.disabled=true;
 try{const ps=structuredClone(p.pasos||[]);let k=0;
  for(const x of U){const s=$('#ds-s');if(s)s.textContent=`Subiendo ${++k} de ${U.length}…`;
   const bl=window.XTRA&&XTRA.shrink?await XTRA.shrink(x.f):x.f;x.id=x.id||(await a.assets.upload(bl)).id;ps[x.paso].foto=x.id}
  const r=await guardar(code,{pasos:ps},base);
  if(r==='otro'){e.textContent='El documento cambió mientras se subían. Cierra este cuadro y vuelve a elegir las fotos.';return}
  if(r!==true)return;soltar();a.closeModal();a.toast(U.length===1?'Foto guardada en su paso':U.length+' fotos guardadas en sus pasos')
 }catch(x){e.textContent='No se pudo subir: '+(x&&x.message||x)+'. Vuelve a intentarlo.'}
 finally{ocupado=false;const c=$('[data-ds=fotos-ok]');if(c)c.disabled=false;const s=$('#ds-s');if(s)s.textContent=''}}

/* lo que falta, por tarea: un renglón por tarea con su botón, y el detalle a un toque */
function panel(P,ev){const a=A(),c=h(P.codigo),ed=!!borrador(P.codigo);
 return tareas(ev.aprobar).map(t=>{const o=t.L[0].donde||{},ir=`<button class="sm" data-act="ircampo" data-c="${c}" data-k="${h(o.campo||'')}" data-a="${h(o.ancla||'')}">${ed?'Completar':'Ver dónde'}</button>`;
  const sinPasos=t.id==='pasos'&&!(P.pasos||[]).length;
  const b=!ed?ir:sinPasos?`<button class="sm" data-ds="pasos" data-c="${c}">Escribir los pasos</button>`
   :t.id==='autorizar'?`<button class="sm" data-ds="autorizar" data-c="${c}">Confirmar</button>`
   :t.id==='fuente'?`<button class="sm" data-ds="fuente" data-c="${c}">Indicar fuente</button>`
   :ir+(t.id==='vacias'?'<button class="sm" data-act="na">No aplica…</button>':'');
  return`<details class="ds-t" data-t="${t.id}"><summary><span>${h(t.t)}</span></summary>${a.reqLista(t.L,P.codigo,30)}</details><div class="ds-b">${b}</div>`}).join('')}
const resumen=ev=>tareas(ev.aprobar).map(t=>t.t.charAt(0).toLowerCase()+t.t.slice(1)).join(' · ');

/* confirmar o indicar la fuente de varios a la vez: se marca uno por uno (o todos) y queda anotado en el control de cambios */
const MODO={
 autorizar:{regla:'sin_autorizar',t:'Confirmar datos y pasos',ok:'Confirmar',
  d:'Marca solo lo que ya revisaste con el responsable o en el manual. Quedará como «{aut}».',
  campo:'<label for="ds-q">¿Quién lo confirmó? *</label><input id="ds-q" autocomplete="off" placeholder="Ej.: jefe de turno, manual del fabricante">',falta:'Escribe quién lo confirmó'},
 fuente:{regla:'sin_fuente',t:'Indicar la fuente',ok:'Guardar la fuente',
  d:'Elige los datos que salen de la misma fuente.',
  campo:'<label for="ds-q">Fuente *</label><input id="ds-q" list="ds-fl" autocomplete="off" placeholder="Ej.: F-001"><datalist id="ds-fl">{fl}</datalist>',falta:'Escribe la fuente'}};
function lote(code,m){const a=A(),p=borrador(code),M=MODO[m];if(!p)return;
 const L=a.EVAL({...p,codigo:code}).aprobar.filter(o=>o.regla===M.regla),F=a.S().fuentes||{};if(!L.length)return;
 const txt=o=>{const i=/^pasos\.(\d+)\./.exec(o.donde.campo||'');if(i){const s=p.pasos[+i[1]];return`<b>Paso ${+i[1]+1}.</b> ${h(s.accion||'sin texto')}${s.punto?` <span class="mut">· ${h(s.punto)}</span>`:''}`}return`<b>${h(o.ubic)}</b> <span class="mut">· ${h(o.motivo)}</span>`};
 a.modal(M.t,`<p style="margin-top:0">${h(M.d.replace('{aut}',Origen.etiqueta(Origen.AUT)))}</p>
 <label class="ck"><input type="checkbox" id="ds-all"> <b>Marcar todos (${L.length})</b></label>
 <fieldset class="na-l"><legend class="sr">${h(M.t)}</legend>${L.map(o=>`<label class="ck"><input type="checkbox" name="dsl" value="${h(o.donde.campo)}"> <span>${txt(o)}</span></label>`).join('')}</fieldset>
 ${M.campo.replace('{fl}',Object.keys(F).sort().map(f=>`<option value="${h(f)}">${h((F[f]||{}).titulo||'')}</option>`).join(''))}<p class="pc sm" id="ds-e" role="alert"></p>`,
 `<button class="p" data-ds="lote-ok" data-m="${m}" data-c="${h(code)}" data-v="${h(ver(code))}">${M.ok}</button>`)}
async function loteOk(b){const a=A(),{c:code,m,v}=b.dataset,M=MODO[m],p=borrador(code),e=$('#ds-e'),q=a.val('ds-q').trim();
 const K=[...document.querySelectorAll('#modal input[name=dsl]:checked')].map(x=>x.value);
 if(!K.length){e.textContent='Marca al menos uno.';return}
 if(!q){e.textContent=M.falta+'.';foco('#ds-q');return}
 const base=ver(code);if(!p||String(base)!==v){e.textContent='El documento cambió mientras elegías. Cierra este cuadro y ábrelo otra vez.';return}
 const d=structuredClone(p),hechos=K.filter(k=>poner(d,k,m==='autorizar'?Origen.AUT:q)),data={};
 if(!hechos.length)return;
 hechos.forEach(k=>{const r=k.split('.')[0];data[r]=d[r]});
 const donde=hechos.map(k=>{const i=/^pasos\.(\d+)\./.exec(k);return i?'paso '+(+i[1]+1):''}).filter(Boolean),otros=hechos.length-donde.length;
 const que=[donde.join(', '),otros?otros+' '+n1(otros,'dato','datos'):''].filter(Boolean).join(' y ');
 data.cambios=nota(p,m==='autorizar'?`Confirmado por ${q}: ${que}`:`Fuente ${q} indicada en: ${que}`);
 b.disabled=true;const r=await guardar(code,data,base);b.disabled=false;
 if(r==='otro'){e.textContent='El documento cambió. Cierra este cuadro y ábrelo otra vez.';return}
 if(r===true){a.closeModal();a.toast(m==='autorizar'?`${hechos.length} ${n1(hechos.length,'confirmado','confirmados')}`:'Fuente guardada')}}

/* qué secciones exige la empresa: la decisión que más acorta un documento. Solo quien administra. */
function exigencia(tipo){const a=A();if(!a.isAdmin)return;const cfg=a.S().config.estructura||{},S=window.Secciones,propia=Array.isArray(cfg[tipo])&&cfg[tipo].length>0;
 const L=S.estructura(cfg,tipo).filter(s=>!S.AUTO.includes(s.tabla)),v=a.db.ver('config/estructura');
 a.modal('Qué secciones se exigen',`<p style="margin-top:0">Las marcadas deben completarse para aprobar un documento. Las demás siguen disponibles, pero son opcionales. Vale para <b>${propia?h(a.tipoNom(tipo)):'todos los tipos de documento'}</b>, incluidos los que ya están en borrador.</p>
 <p><button class="sm" data-ds="esencial">Marcar solo una lista corta sugerida</button></p>
 <fieldset class="na-l"><legend class="sr">Secciones exigidas</legend>${L.map(s=>`<label class="ck"><input type="checkbox" name="dse" value="${h(s.id)}" ${s.opcional?'':'checked'} ${S.siempre(s)?'disabled':''}> ${h(s.t)}${S.siempre(s)?' <span class="mut">(siempre)</span>':''}</label>`).join('')}</fieldset>
 <p class="sm mut">La lista corta es una sugerencia. Antes de quitar una sección, confirma que tu sistema de calidad no la pida.</p>`,
 `<button class="p" data-ds="exigir-ok" data-k="${propia?h(tipo):'default'}" data-v="${h(v)}">Guardar</button>`)}
async function exigirOk(b){const a=A(),{k,v}=b.dataset,cfg=a.S().config.estructura||{},base=a.db.ver('config/estructura');
 if(String(base)!==v){a.toast('La configuración cambió. Ábrela otra vez.');a.closeModal();return}
 const ids=[...document.querySelectorAll('#modal input[name=dse]:checked')].map(x=>x.value);
 const r=await a.write('config/estructura',{...cfg,[k]:exigir(window.Secciones.estructura(cfg,k),ids)},false,{base,onConflict:()=>'otro'});
 if(r==='otro'){a.toast('La configuración cambió. Ábrela otra vez.');return}
 if(r===true){a.closeModal();a.toast('Listo: '+ids.length+' '+n1(ids.length,'sección exigida','secciones exigidas'));a.render()}}

document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-ds]');if(!b||!A())return;const c=b.dataset.c;
 ({pasos:()=>pasos(c),'pasos-ok':async()=>{if(ocupado)return;ocupado=true;b.disabled=true;try{await pasosOk(c)}finally{ocupado=false;b.disabled=false}},
  fotos:()=>fotos(c),'fotos-ok':fotosOk,autorizar:()=>lote(c,'autorizar'),fuente:()=>lote(c,'fuente'),'lote-ok':()=>loteOk(b),
  exigencia:()=>exigencia(b.dataset.t),'exigir-ok':()=>exigirOk(b),
  esencial:()=>document.querySelectorAll('#modal input[name=dse]').forEach(x=>{if(!x.disabled)x.checked=ESENCIAL.includes(x.value)})
 }[b.dataset.ds]||(()=>{}))()});
document.addEventListener('change',e=>{const t=e.target;
 if(t.id==='ds-f')fotosVer(t.dataset.c,[...t.files]);
 else if(t.dataset&&t.dataset.dsp&&FT)FT.L[+t.dataset.dsp].paso=+t.value;
 else if(t.id==='ds-all')document.querySelectorAll('#modal input[name=dsl]').forEach(x=>{x.checked=t.checked})});
document.addEventListener('input',e=>{if(e.target.id!=='ds-t')return;const n=pasosDe(e.target.value).length,s=$('#ds-n');if(s)s.textContent=n?`${n} ${n1(n,'paso','pasos')}`:''});
window.DOCS={...PURO,crear,barra,panel,resumen};
})();
