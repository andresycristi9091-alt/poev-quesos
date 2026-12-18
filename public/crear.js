/* «Crear o registrar»: una sola entrada para empezar cualquier registro, con cada opción explicada en una línea.
   Lleva a la persona al lugar correcto (asistente, ficha de máquina, etapa, editor) y, antes de crear un documento,
   revisa si ya existe uno parecido (app.js: parecidosA / avisoParecidos / crearDoc). Nada se fusiona solo.
   También trae el registro rápido de la primera operación y el camino para sumar una foto a un documento que ya existe. */
(function(){
const A=()=>window.APP,esc=window.escapeHTML,$=s=>document.querySelector(s);
const nz=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ').trim();
const C={pend:null,busy:false,code:'',file:null,url:'',q:'',idc:''};

function opciones(){const w=A().canW;
 return[
  w&&['doc','Documentar una operación existente','Eliges la etapa y sigues el documento que ya tiene, o creas uno si todavía no hay.'],
  w&&['linea','Incorporar una línea o proceso nuevo','Un asistente de tres pasos arma la etapa y todos sus borradores de una vez.'],
  w&&['maq','Registrar una máquina','Creas la ficha de la máquina para guardar sus manuales y diagramas, y la asocias a una etapa.'],
  w&&['mat','Agregar fotos, notas o un manual','Lo sumas a un borrador que ya existe o empiezas uno nuevo con ese material.'],
  w&&['etapa','Agregar una etapa al flujo','Sumas un tramo grande del proceso, como «Salado» o «Despacho», al mapa de la planta.'],
  ['aprender','Aprender una operación','Buscas la ficha vigente para consultarla o practicas en una quesería de ejemplo.']
 ].filter(Boolean)}
const volver='<p class="sm" style="margin-top:0"><button class="lnk" data-cr="abrir">← Otras opciones</button></p>';
function abrir(){const a=A();
 a.modal('Crear o registrar',`<p class="sm mut" style="margin-top:0">Elige qué quieres hacer. Antes de crear un documento se revisa si ya existe uno parecido, para que no queden dos de lo mismo.</p>
 <ul class="crl">${opciones().map(([k,t,d])=>`<li><button class="cro" data-cr="${k}"><b>${esc(t)}</b><span>${esc(d)}</span></button></li>`).join('')}</ul>`);
 foco('#modal [data-cr]')}
/* foco diferido: no saca a la persona de un campo donde ya está escribiendo dentro del mismo cuadro (tras «Guardar» el foco está en el botón y sí va al campo que falta) */
const foco=sel=>setTimeout(()=>{const b=$(sel);if(!b)return;const ya=document.activeElement,box=b.closest('.box');if(ya&&ya!==b&&box&&box.contains(ya)&&ya.matches('input,textarea,select'))return;b.focus()},40);
const docsDe=et=>A().activos().filter(p=>p.etapa===et&&(p.estado||'Borrador')!=='Obsoleto').sort((x,y)=>x.codigo.localeCompare(y.codigo));
const estado=p=>`<span class="${A().stCls(p.estado||'Borrador')}">${esc(p.estado||'Borrador')} v${+p.version||0}</span>`;

/* 1. documentar una operación existente: primero la etapa, después el documento */
function elegirEtapa(){const a=A(),E=a.etapas();
 a.modal('Documentar una operación existente',volver+(E.length?`<p>¿En qué etapa del proceso ocurre la operación?</p><ul class="crl">${E.map(e=>{const n=docsDe(e.id).length;return`<li><button class="cro" data-cr="doc-et" data-e="${esc(e.id)}"><b>${esc(e.id+' · '+e.nombre)}</b><span>${n?n+' documento'+(n===1?'':'s'):'Todavía sin documentos'}</span></button></li>`}).join('')}</ul>`
  :`<div class="empty">Todavía no hay etapas. Empieza con el registro rápido: escribes la operación y su etapa en una sola pantalla.<br><br><button class="p" data-cr="rapido">Registrar mi primera operación</button></div>`));
 foco('#modal .cro')}
function docsEtapa(et){const a=A(),L=docsDe(et);
 a.modal(et+' · '+a.etName(et),'<p class="sm" style="margin-top:0"><button class="lnk" data-cr="doc">← Otras etapas</button></p>'+(L.length?`<p>Si la operación ya tiene documento, síguelo ahí: así no quedan dos para lo mismo.</p><ul class="crl">${L.map(p=>`<li class="crd"><div><b>${esc(p.titulo||'(sin título)')}</b><span class="sm mut">${esc(p.codigo)} ${estado(p)}${a.vacio(p)?' · Por levantar':''}</span></div>${a.editable(p)?`<button class="p sm" data-cr="cont" data-c="${esc(p.codigo)}">Continuar</button>`:`<a class="btn sm" href="#poev-${esc(p.codigo.toLowerCase())}" data-cr="cerrar">Ver</a>`}</li>`).join('')}</ul>`:'<p>Esta etapa todavía no tiene documentos.</p>')
  +`<p class="row"><button ${L.length?'':'class="p"'} data-cr="doc-nuevo" data-e="${esc(et)}">Crear un documento nuevo en esta etapa</button></p>`);
 foco('#modal [data-cr=cont],#modal [data-cr=doc-nuevo]')}

/* 4. agregar material: a un documento que ya existe o empezar uno nuevo */
function material(){const a=A();
 a.modal('Agregar fotos, notas o un manual',volver+`<ul class="crl">
  <li><button class="cro" data-cr="mat-doc"><b>A un documento que ya existe</b><span>Eliges el borrador y el paso; la foto queda ahí, sin crear otro documento.</span></button></li>
  <li><button class="cro" data-cr="mat-nuevo"><b>Empezar uno nuevo con este material</b><span>Subes fotos, PDF o notas de una etapa y la app arma el borrador con ellos.</span></button></li></ul>
  <p class="sm mut">¿Es el manual de una máquina? Súbelo en su ficha, en <a href="#maquinas" data-cr="cerrar">Máquinas</a>, para cruzarlo con lo que se hace en planta.</p>`);
 foco('#modal .cro')}
const borradores=()=>A().activos().filter(p=>(p.estado||'Borrador')==='Borrador'&&A().editable(p));
function elegirDoc(){const a=A(),L=borradores();
 a.modal('¿A qué documento va?','<p class="sm" style="margin-top:0"><button class="lnk" data-cr="mat">← Volver</button></p>'+(L.length?`<label for="crq">Buscar por nombre, código o etapa</label><input id="crq" type="search" autocomplete="off" value="${esc(C.q)}" placeholder="Ej.: recepción"><ul class="crl" id="crdl" aria-live="polite">${filaDocs(L)}</ul><p class="sm mut">Solo aparecen los borradores: un documento aprobado se cambia con una nueva versión, y uno en revisión vuelve primero a borrador.</p>`
  :'<div class="empty">No hay borradores donde sumar material. Puedes empezar uno nuevo con él.<br><br><button class="p" data-cr="mat-nuevo">Empezar uno nuevo con este material</button></div>'));
 foco('#crq')}
function filaDocs(L){const a=A(),q=nz(C.q);
 const F=L.filter(p=>!q||nz(p.titulo+' '+p.codigo+' '+p.etapa+' '+a.etName(p.etapa)).includes(q));
 return F.map(p=>`<li><button class="cro" data-cr="mat-elegir" data-c="${esc(p.codigo)}"><b>${esc(p.titulo||'(sin título)')}</b><span>${esc(p.codigo)} · ${esc(p.etapa+' '+a.etName(p.etapa))} · ${(p.pasos||[]).length} paso${(p.pasos||[]).length===1?'':'s'}</span></button></li>`).join('')||'<li class="sm mut">Ningún borrador coincide con lo que escribiste.</li>'}
function adjuntar(code){const a=A(),p=a.S().poev[code];if(!p)return;C.code=code;limpiarFoto();
 C.ver=a.db&&a.db.ver?a.db.ver('poev/'+code):undefined; // versión que la persona ve al elegir el paso
 const ps=p.pasos||[];
 a.modal('Agregar a '+code,`<p class="sm" style="margin-top:0"><button class="lnk" data-cr="mat-doc">← Otro documento</button></p><p><b>${esc(p.titulo||'(sin título)')}</b> · ${esc(p.etapa+' '+a.etName(p.etapa))}</p>
 <fieldset><legend>¿Dónde va la foto?</legend>${ps.map((s,i)=>`<label class="ck crp"><input type="radio" name="crw" value="${i}" ${i===primerSinFoto(ps)?'checked':''}> <span><b>Paso ${i+1}.</b> ${esc((s.accion||'').trim()||'Todavía no indica qué se hace')} <span class="sm mut">· ${s.foto?'ya tiene foto: la nueva la reemplaza':'sin foto'}</span></span></label>`).join('')}
 <label class="ck crp"><input type="radio" name="crw" value="nuevo" ${primerSinFoto(ps)<0?'checked':''}> <span><b>Un paso nuevo al final</b> <span class="sm mut">· la nota queda como la acción del paso</span></span></label>
 <label class="ck crp"><input type="radio" name="crw" value="anexo"> <span><b>Anexo fotográfico</b> <span class="sm mut">· para fotos de equipos o detalles que no son un paso</span></span></label></fieldset>
 <div class="row" style="margin-top:10px"><button class="p" data-cr="foto-cam">Tomar foto</button><button data-cr="foto-elegir">Elegir foto</button><span class="sm mut" id="crfs" role="status"></span></div>
 <input id="crf" type="file" accept="image/*" hidden><input id="crfc" type="file" accept="image/*" capture="environment" hidden><div id="crpv"></div>
 <label for="crn">Nota (opcional)</label><textarea id="crn" placeholder="Ej.: Abrir la válvula de entrada hasta el tope"></textarea>
 <p class="sm mut">Empieza con un verbo y usa menos de 15 palabras, como en la Guía: «Cargar la leche cuando el equipo esté a la temperatura indicada». Si el paso ya tiene texto, la nota queda en Pendientes para revisarla y no lo reemplaza.</p>`,
 `<button class="p" data-cr="foto-ok">Guardar en ${esc(code)}</button>`);
 foco('#modal input[name=crw]:checked')}
const primerSinFoto=ps=>ps.findIndex(s=>!s.foto);
function limpiarFoto(){if(C.url)URL.revokeObjectURL(C.url);C.file=null;C.url=''}
function verFoto(f){limpiarFoto();if(!f)return;C.file=f;C.url=URL.createObjectURL(f);const pv=$('#crpv'),st=$('#crfs');
 if(pv)pv.innerHTML=`<img src="${C.url}" alt="Foto elegida" style="max-width:220px;border-radius:8px;margin-top:8px">`;if(st)st.textContent='Foto lista: '+f.name}
async function guardarFoto(){const a=A(),code=C.code,p=a.S().poev[code];if(C.busy||!p)return;
 const w=(document.querySelector('input[name=crw]:checked')||{}).value,nota=a.val('crn').trim();
 if(!C.file&&!nota){a.toast('Toma o elige una foto, o escribe una nota');return}
 if(w==null){a.toast('Elige dónde va la foto');return}
 if(!a.editable(p)||(p.estado||'Borrador')!=='Borrador'){a.toast('Este documento ya no está en borrador: no se le puede sumar material');return}
 C.busy=true;const bt=$('[data-cr=foto-ok]');if(bt)bt.disabled=true;const st=$('#crfs');
 try{
  const numerado=w!=='nuevo'&&w!=='anexo',ahora=a.db&&a.db.ver?a.db.ver('poev/'+code):undefined;
  // el paso se eligió por su número: si el documento cambió desde que se mostró la lista (otra persona movió o borró pasos), se vuelve a mostrar antes de subir nada
  if(numerado&&C.ver!=null&&ahora!==C.ver){a.toast('Este documento cambió mientras elegías. Revisa el paso otra vez: la foto sigue elegida.');adjuntarDeNuevo();return}
  let id='';
  if(C.file){if(st)st.textContent='Subiendo foto…';const blob=window.XTRA&&XTRA.shrink?await XTRA.shrink(C.file):C.file;id=(await a.assets.upload(blob)).id}
  // paso elegido por número: vale la versión que se mostró; paso nuevo o anexo: se suman al final de lo último guardado
  const base=numerado&&C.ver!=null?C.ver:(a.db.ver?a.db.ver('poev/'+code):undefined),cur=a.S().poev[code];
  const pasos=structuredClone(cur.pasos||[]),anexos=structuredClone(cur.anexos||[]);let pend=cur.pendientes||'',donde;
  const notaPend=n=>{pend=(pend?pend.trim()+'\n':'')+`Nota de terreno (${a.today()}, ${a.yo()||'sin nombre'}${donde?', '+donde:''}): ${n}`};
  if(w==='nuevo'){pasos.push({accion:nota||'[PENDIENTE DE VALIDACIÓN] Describir la acción de esta foto',punto:'',foto:id,origen:'Observado en planta'});donde='paso '+pasos.length}
  else if(w==='anexo'){anexos.push({titulo:nota||'Foto de terreno',desc:nota?'':'Describir qué muestra',foto:id});donde='anexo '+anexos.length;if(!id&&nota)notaPend(nota)}
  else{const i=+w,s=pasos[i];if(!s)throw new Error('ese paso ya no existe');donde='paso '+(i+1);if(id)s.foto=id;if(nota){if(!(s.accion||'').trim()){s.accion=nota;s.origen=s.origen||'Observado en planta'}else notaPend(nota)}}
  const r=await a.write('poev/'+code,{pasos,anexos,pendientes:pend,actualizado:a.today()},true,{base,onConflict:()=>'otro'});
  if(r==='otro'){a.toast('Otra persona guardó este documento recién. Revisa el paso y vuelve a intentarlo: la foto sigue elegida.');adjuntarDeNuevo();return}
  if(r!==true)return;
  limpiarFoto();a.closeModal();
  a.toast(`Listo: quedó en el ${donde} de ${code}. No se creó otro documento.`);
  const hs='poev-'+code.toLowerCase();if(location.hash.slice(1)!==hs)location.hash=hs;else a.render();
 }catch(e){a.toast('No se pudo guardar: '+(e&&e.message||e))}
 finally{C.busy=false;const b2=$('[data-cr=foto-ok]');if(b2)b2.disabled=false}
}
function adjuntarDeNuevo(){const f=C.file,n=A().val('crn');adjuntar(C.code);if(f)verFoto(f);const t=$('#crn');if(t)t.value=n}

/* 6. aprender: ficha vigente o demostración */
function aprender(){const a=A(),demo=window.KDEMO;
 a.modal('Aprender una operación',(a.canW?volver:'')+`<ul class="crl">
  <li><button class="cro" data-cr="vigente"><b>Buscar la ficha vigente</b><span>Solo los documentos aprobados que rigen hoy en la planta, con su versión.</span></button></li>
  ${demo?'<li class="sm mut">Ya estás en la demostración. Para volver a tu empresa usa el botón de la franja de arriba.</li>':`<li><button class="cro" data-demo="entrar"><b>Practicar en la demostración</b><span>Entras a una quesería de ejemplo con datos ficticios. Nada de lo que hagas se guarda en tu empresa ni cuenta en sus indicadores.</span></button></li>`}</ul>`);
 foco('#modal .cro')}

/* registro rápido de la primera operación: solo lo necesario para guardar el primer avance */
function rapido(){const a=A(),E=a.etapas();C.idc=C.idc||a.rid()+a.rid();
 a.modal('Registrar mi primera operación',`<p class="sm mut" style="margin-top:0">Solo necesitas la operación y la etapa. Guardar crea un borrador que puedes completar después.</p>
 <label for="rqt">¿Qué operación quieres documentar? *</label><input id="rqt" required autocomplete="off" placeholder="Ej.: Verificar la temperatura de la leche">
 ${E.length?`<label for="rqe">¿En qué etapa del proceso ocurre? *</label><select id="rqe" required aria-describedby="rq-ayuda"><option value="">Elegir etapa…</option>${E.map(e=>`<option value="${esc(e.id)}">${esc(e.id+' · '+e.nombre)}</option>`).join('')}<option value="+">Es una etapa nueva…</option></select>`:''}
 <div id="rqnw" ${E.length?'hidden':''}><label for="rqn">${E.length?'Nombre de la etapa nueva *':'¿En qué etapa del proceso ocurre? *'}</label><input id="rqn" ${E.length?'':'required'} aria-describedby="rq-ayuda" autocomplete="off" placeholder="Ej.: Recepción"></div>
 <p class="sm mut" id="rq-ayuda">La etapa agrupa operaciones relacionadas. Por ejemplo, verificar la temperatura forma parte de la recepción de leche.</p>
 <label for="rqp">¿Qué se hace primero? (opcional)</label><input id="rqp" autocomplete="off" placeholder="Ej.: Identificar el lote de leche">
 <p class="sm mut">Empieza con un verbo y usa menos de 15 palabras. Si no lo sabes todavía, déjalo en blanco.</p>`,
 '<button class="p" data-cr="rapido-ok">Guardar borrador</button>');
 foco('#rqt')}
function codigoEtapa(nombre){const E=A().S().etapas||{},base=nz(nombre).toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,3)||'ETA';let c=base,i=1;while(E[c])c=base.slice(0,3)+(++i);return c}
async function rapidoOk(){const a=A();if(C.busy)return;
 const tit=a.val('rqt').trim(),sel=$('#rqe')?a.val('rqe'):'+',nn=(a.val('rqn')||'').trim(),p1=a.val('rqp').trim();
 if(!tit){a.toast('Escribe qué operación quieres documentar');foco('#rqt');return}
 if(!sel){a.toast('Elige la etapa');foco('#rqe');return}
 if(sel==='+'&&!nn){a.toast('Escribe el nombre de la etapa');foco('#rqn');return}
 C.busy=true;const bt=$('[data-cr=rapido-ok]');if(bt)bt.disabled=true;
 try{
  let et=sel;
  if(sel==='+'){ // si ya existe una etapa con ese nombre, se usa esa en vez de crear otra
   const ya=a.etapas().find(e=>nz(e.nombre)===nz(nn));
   if(ya)et=ya.id;
   else{et=codigoEtapa(nn);const ord=Math.max(0,...Object.values(a.S().etapas||{}).map(e=>+e.orden||0))+1;
    if(!await a.write('etapas/'+et,{nombre:nn,tipo:'principal',orden:ord,lev:'En levantamiento',actividades:[]},false,{base:0}))return;a.EVT('etapa_nueva',{id:et,nombre:nn})}}
  const d={...a.blankDoc(et,'POEV'),titulo:tit,idc:C.idc,actualizado:a.today()};
  if(p1)d.pasos=[{accion:p1,punto:'',origen:'Observado en planta'}];
  const P=a.parecidosA(d);
  if(P.length){const r=await a.avisoParecidos(d,P);if(r!=='otro'){if(r==='existente')a.closeModal();return}}
  const code=await a.crearDoc(a.codigoNuevo(et,'POEV',P),d);if(!code)return;
  C.idc='';a.closeModal();a.EVT('doc_nuevo',{codigo:code,...d});
  a.toast(`Guardado ${code} como borrador. Sigue con ${p1?'el paso 2':'el primer paso'} cuando quieras.`);
  location.hash='poev-'+code.toLowerCase();
 }catch(e){a.toast('No se pudo guardar: '+(e&&e.message||e))}
 finally{C.busy=false;const b2=$('[data-cr=rapido-ok]');if(b2)b2.disabled=false}
}

/* material sin etapas todavía: primero se nombra la etapa (un solo dato) y se sigue a Subir material */
function etapaRapida(sig){const a=A();C.sig=sig||'subir';
 a.modal('¿De qué etapa es el material?',`<p class="sm mut" style="margin-top:0">El material se ordena por etapa del proceso. Escribe el nombre de la etapa y sigues a subirlo.</p><label for="erq">Nombre de la etapa *</label><input id="erq" autocomplete="off" placeholder="Ej.: Recepción"><p class="sm mut">Una etapa es un tramo grande del proceso, como Recepción o Salado.</p>`,'<button class="p" data-cr="etapa-rapida-ok">Crear la etapa y seguir</button>');foco('#erq')}
async function etapaRapidaOk(){const a=A(),nn=a.val('erq').trim();if(!nn){a.toast('Escribe el nombre de la etapa');foco('#erq');return}if(C.busy)return;C.busy=true;
 try{const ya=a.etapas().find(e=>nz(e.nombre)===nz(nn));let et=ya&&ya.id;
  if(!et){et=codigoEtapa(nn);const ord=Math.max(0,...Object.values(a.S().etapas||{}).map(e=>+e.orden||0))+1;if(!await a.write('etapas/'+et,{nombre:nn,tipo:'principal',orden:ord,lev:'En levantamiento',actividades:[]},false,{base:0}))return;a.EVT('etapa_nueva',{id:et,nombre:nn})}
  a.closeModal();a.toast(ya?'Usaremos la etapa '+et+' que ya existía':'Etapa '+et+' creada');if(window.XTRA&&XTRA.etapaPorDefecto)XTRA.etapaPorDefecto(et);location.hash=C.sig||'subir'}
 finally{C.busy=false}}

/* ---------- eventos ---------- */
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-cr]');if(!b)return;const a=A(),k=b.dataset.cr;if(!a)return;
 if(b.tagName==='A'){if(k==='cerrar')a.closeModal();return}
 e.preventDefault();
 const ir=(hs,pend)=>{a.closeModal();C.pend=pend||null;if(location.hash.slice(1)===hs)a.render();else location.hash=hs};
 ({abrir,doc:elegirEtapa,'doc-et':()=>docsEtapa(b.dataset.e),
  'doc-nuevo':()=>{a.closeModal();window.__etapaNueva=b.dataset.e;a.openEditor()},
  cont:()=>{a.closeModal();location.hash='poev-'+b.dataset.c.toLowerCase();setTimeout(()=>a.openEditor(b.dataset.c),60)},
  linea:()=>ir('nuevo-proceso'),maq:()=>ir('maquinas','maquina'),etapa:()=>ir('procesos','etapa'),
  mat:material,'mat-doc':elegirDoc,'mat-nuevo':()=>ir('subir'),'mat-elegir':()=>adjuntar(b.dataset.c),
  'foto-cam':()=>{const x=$('#crfc');if(x)x.click()},'foto-elegir':()=>{const x=$('#crf');if(x)x.click()},'foto-ok':guardarFoto,
  aprender,vigente:()=>{a.closeModal();location.hash='buscar?vig=1'},
  rapido,'rapido-ok':rapidoOk,'etapa-rapida':()=>etapaRapida(b.dataset.sig),'etapa-rapida-ok':etapaRapidaOk,cerrar:()=>a.closeModal()
 }[k]||(()=>{}))();
});
document.addEventListener('change',e=>{const t=e.target;
 if(t.id==='crf'||t.id==='crfc'){verFoto(t.files&&t.files[0]);t.value='';return}
 if(t.id==='rqe'){const w=$('#rqnw');if(w){w.hidden=t.value!=='+';$('#rqn').required=!w.hidden;if(!w.hidden)foco('#rqn')}}});
document.addEventListener('input',e=>{if(e.target.id!=='crq')return;C.q=e.target.value;const l=$('#crdl');if(l)l.innerHTML=filaDocs(borradores())});

/* al llegar a Máquinas o Procesos desde «Crear o registrar», se abre el formulario correspondiente */
const prevAfter=window.XAFTER;
window.XAFTER=function(r,m){if(prevAfter)prevAfter(r,m);
 if(C.pend==='maquina'&&r==='maquinas'){C.pend=null;const b=m.querySelector('[data-mq=nueva]');if(b)b.click()}
 else if(C.pend==='etapa'&&r==='procesos'){C.pend=null;if(window.PROC&&A().canW)PROC.openForm(null)}
 else if(C.pend&&r!=='maquinas'&&r!=='procesos')C.pend=null};
window.CREAR={abrir,rapido,material,aprender,adjuntar,etapaRapida};
})();
