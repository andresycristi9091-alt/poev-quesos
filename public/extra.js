/* Centro de subida, motor de armado de manuales, ayudas y accesibilidad */
(function(){
const A=()=>window.APP;
const $=s=>document.querySelector(s);
const esc=window.escapeHTML;
const ROLES=[['paso','Foto de un paso'],['equipo','Foto de equipo o lugar'],['diagrama','Diagrama de flujo'],['manual','Manual o instructivo existente'],['nota','Nota o entrevista']];
const rolName=r=>(ROLES.find(x=>x[0]===r)||['',r||'Archivo'])[1];
const ORIGS=[Origen.OBS,Origen.AUT]; // claves internas; la palabra que se ve sale del vocabulario del rubro
const X={q:[],busy:false,seq:0,lastF:0,fil:{etapa:''},gen:{etapa:'',tipo:'POEV',titulo:'',productos:[],nl:false},texts:null,note:{t:'',etapa:'',producto:'',orig:Origen.OBS}};
const MAXB=4e6;
const ICF='<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><path d="M6 2h8l4 4v16H6z"/><path d="M14 2v4h4"/></svg>',ICN='<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 4h16v12l-4 4H4z"/><path d="M8 9h8M8 13h5"/></svg>';

/* ---------- ayudas por pantalla: una frase; se apagan en Mi cuenta → Preferencias ---------- */
const HELP={
 inicio:'Inicio muestra tu siguiente tarea según la vista que elijas. Cambiar de vista conserva tus permisos. Pulsa / para buscar en toda la aplicación.',
 capturar:'Puedes elegir una máquina o etapa antes de guardar. También puedes clasificar tus notas más tarde.',
 bandeja:'Elige una pestaña para ver tus tareas, asignar trabajo o revisar los plazos del equipo.',
 pendientes:'Cada fila abre el campo o paso exacto. Al guardar vuelves aquí, en el mismo lugar.',
 subir:'Sube fotos, PDF, Word o notas y arma un borrador por etapa. Lo que falte queda marcado [PENDIENTE DE VALIDACIÓN]: la app no inventa datos.',
 manuales:'Solo los documentos aprobados están vigentes. Busca por código o palabra, o filtra por etapa, producto, tipo y estado.',
 productos:'Parámetros por producto. Lo marcado [PENDIENTE DE VALIDACIÓN] aún no tiene un valor confirmado; toca un producto para completarlo.',
 fuentes:'Cada archivo subido queda como fuente (F-001…) para que siempre se sepa de dónde sale un dato.',
 guia:'Ayuda para empezar, el glosario de Kairoth y las reglas para que todos los documentos se lean igual: un paso, una foto, una acción, con el verbo primero.',
 respaldo:'El respaldo completo (ZIP) trae los datos y todos los archivos. Descárgalo al menos una vez al mes y guárdalo fuera de este equipo.',
 poev:'En ⋯ están el modo capacitación, la ficha de estación, el PDF y el Word. En planta rige solo la versión aprobada. Al editar, «Diagrama en vivo» muestra el flujo mientras escribes.',
 procesos:'Cada etapa se levanta con su ficha: entradas, salidas, actividades, decisiones y responsables. Con todas levantadas, los diagramas salen como versión final.',
 proceso:'Completa lo que observes en terreno. Las actividades se dibujan solas como diagrama de flujo; las decisiones, como rombos Sí/No.',
 puesta:'Ingresa un proceso nuevo y la app crea todos sus documentos estándar. La hoja de ruta indica la siguiente acción de cada uno.',
 puesta1:'Cada barra muestra cuánto falta para que el proceso quede aprobado y listo para capacitar. Toca la siguiente acción para resolverla.',
 'nuevo-proceso':'Tres pasos. Todos los documentos nacen como borrador v0 con los firmantes de la empresa; nada se aprueba solo.',
 borrar:'Todo borrado pide confirmación y queda en la auditoría. Si un documento aprobado ya no se usa, es mejor dejarlo obsoleto.',
 empresa:'El logo, la razón social y los firmantes que pongas aquí salen en todos los documentos y fichas.',
 diagramas:'Se dibujan solos con los datos de la plataforma; míralos en vertical u horizontal (BPMN) y toca un paso para abrirlo. Descárgalos en SVG, PNG o BPMN 2.0 (Bizagi, Camunda, bpmn.io), o todos juntos en un ZIP.',
 sipoc:'Proveedores, entradas, proceso, salidas y clientes de cada etapa, armados con lo que completes en cada ficha de proceso.',
 maestra:'Registro oficial para auditorías: versión vigente, aprobación y revisión periódica de cada documento.',
 auditoria:'El servidor registra cada cambio, ingreso e intento fallido. Nadie puede editarlo ni borrarlo desde la app.',
 maquinas:'Una ficha por máquina: sus manuales y lo que se observa en planta. Lo más rápido es «Anotar»: escribe o sube fotos y la app decide a qué máquina va; lo que no reconoce queda en «Por ordenar».',
 maquina:'1) Sube el manual. 2) En planta, toca «Anotar» y escribe una cosa por línea o saca fotos. 3) En «Cruce» revisa los huecos. 4) En «Manual final» genera el borrador. «Sacar información» descarga el informe, el diagrama y la planilla.',
 instalar:'La app del teléfono es la misma de este computador: mismos datos, mismo usuario y mismos permisos. No tienes que volver a cargar nada.',
 ajustes:'Tipos de documento, secciones, tablas, campos y plantillas. Los cambios rigen para todos los usuarios de la empresa.'
};
const helpKey=r=>r.startsWith('maquina-')?'maquina':r.startsWith('poev-')?'poev':r.startsWith('proceso-')?'proceso':r.startsWith('puesta-')?'puesta1':r;
const helpOn=()=>{try{return localStorage.getItem('poev.help')!=='0'}catch(e){return true}};
function XAFTER(r,m){
 const H=helpOn()&&HELP[helpKey(r)],ayuda=document.getElementById('ayuda-pagina');
 if(ayuda)ayuda.hidden=!H;
 if(H)m.insertAdjacentHTML('afterbegin',`<aside id="pista" class="intro" popover aria-label="Ayuda de esta pantalla">
   <button type="button" class="cerrar-pista" popovertarget="pista" popovertargetaction="hide" aria-label="Cerrar ayuda">${NAVEG.icono('cerrar')}</button>
   <b>Ayuda de esta pantalla</b><p>${esc(H)}</p>
   <div class="row"><a href="#guia">Ayuda y guía</a><a href="${esc(window.ASISTENTE?window.ASISTENTE.href(r):'#asistente')}">Preguntar al asistente</a><button class="helpbtn" data-xa="help-off" title="Se vuelven a mostrar en Mi cuenta → Preferencias">Ocultar ayudas</button></div></aside>`);
 const T={inicio:'Inicio',indicadores:'Indicadores',capacitacion:'Capacitación',consulta:'Consulta por código',notas:'Notas de terreno',bandeja:'Bandeja de trabajo',pendientes:'Pendientes',subir:'Subir material',buscar:'Buscar',manuales:'Documentos',productos:'Productos',mas:'Más',fuentes:'Fuentes',guia:'Ayuda y guía',respaldo:'Respaldo',procesos:'Procesos',maquinas:'Máquinas',diagramas:'Diagramas',sipoc:'SIPOC',ajustes:'Configuración'};
 document.title=(T[r]||(r.startsWith('poev-')?r.slice(5).toUpperCase():r.startsWith('proceso-')?'Proceso '+decodeURIComponent(r.slice(8)):r.startsWith('maquina-')?'Máquina':'Kairoth'))+' · Kairoth';
}
window.XAFTER=XAFTER;

/* ---------- archivos: lectura de texto ---------- */
function loadScript(src){return new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>no(new Error('No se pudo cargar '+src));document.head.appendChild(s)})}
const decode=s=>s.replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&amp;/g,'&');
async function docxText(file){
 if(!window.JSZip)throw new Error('sin lector Word');
 const z=await JSZip.loadAsync(await file.arrayBuffer()),f=z.file('word/document.xml');if(!f)throw new Error('Word inválido');
 const xml=await f.async('string');
 return decode(xml.replace(/<\/w:p>/g,'\n').replace(/<w:tab\/>/g,' ').replace(/<w:br[^>]*\/>/g,'\n').replace(/<[^>]+>/g,'')).replace(/\n{3,}/g,'\n\n');
}
async function pdfText(file){
 if(!window.pdfjsLib){await loadScript('/vendor/pdf-3.11.174.min.js');pdfjsLib.GlobalWorkerOptions.workerSrc='/vendor/pdf.worker-3.11.174.min.js'}
 const doc=await pdfjsLib.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false,disableFontFace:true}).promise;let out='';
 for(let i=1;i<=Math.min(doc.numPages,60);i++){const c=await (await doc.getPage(i)).getTextContent();let y=null;for(const it of c.items){const yy=it.transform?it.transform[5]:0;if(y!==null&&Math.abs(yy-y)>3)out+='\n';else if(y!==null&&it.str&&!/\s$/.test(out))out+=' ';out+=it.str;y=yy}out+='\n\n'}
 return out;
}
async function readText(file){
 const n=file.name.toLowerCase();
 try{
  if(/\.(txt|md|csv|json)$/.test(n)||file.type.startsWith('text/'))return await file.text();
  if(/\.docx$/.test(n))return await docxText(file);
  if(/\.pdf$/.test(n)||file.type==='application/pdf')return await pdfText(file);
 }catch(e){return ''}
 return '';
}
async function shrink(file){
 let bmp;try{bmp=await createImageBitmap(file,{imageOrientation:'from-image'})}catch(e){bmp=await new Promise((ok,no)=>{const im=new Image(),u=URL.createObjectURL(file);im.onload=()=>ok(im);im.onerror=()=>no(new Error('No se pudo leer la imagen'));im.src=u})}
 const w=bmp.width||bmp.naturalWidth,h=bmp.height||bmp.naturalHeight,k=Math.min(1,1600/Math.max(w,h)),c=document.createElement('canvas');c.width=Math.round(w*k);c.height=Math.round(h*k);
 c.getContext('2d').drawImage(bmp,0,0,c.width,c.height);
 return new Promise((ok,no)=>c.toBlob(b=>b?ok(b):no(new Error('No se pudo reducir la foto')),'image/jpeg',.82));
}
function guessRol(f){const n=f.name.toLowerCase();if(f.type.startsWith('image/'))return /diagrama|flujo/.test(n)?'diagrama':'paso';return /\.(txt|md)$/.test(n)||f.type==='text/plain'?'nota':'manual'}
const sizeTxt=b=>b>1e6?(b/1e6).toFixed(1)+' MB':Math.max(1,Math.round(b/1e3))+' KB';

/* ---------- cola de subida ---------- */
function addFiles(list){
 const d=X.def||(X.def={etapa:'',producto:'',orig:Origen.OBS});
 for(const f of list){X.q.push({id:++X.seq,file:f,name:f.name,rol:guessRol(f),etapa:d.etapa,producto:d.producto,orig:d.orig,desc:'',paso:'',st:'',err:'',url:f.type.startsWith('image/')?URL.createObjectURL(f):''})}
 A().render();
}
async function uploadAll(){
 if(X.busy)return;X.busy=true;A().render();
 for(const it of X.q){
  if(it.st==='ok')continue;
  it.st='subiendo';it.err='';paint(it);
  try{
   if(!it.etapa)throw new Error('Falta marcar la etapa');
   let blob=it.file,mime=it.file.type||'application/octet-stream',texto='';
   if(mime.startsWith('image/')){blob=await shrink(it.file);mime='image/jpeg'}
   else{if(it.file.size>MAXB)throw new Error('Pesa más de 4 MB: comprímelo o divídelo');texto=await readText(it.file)}
   if(blob.size>MAXB)throw new Error('Pesa más de 4 MB');
   const r=await fetch('/api/blob',{method:'POST',credentials:'same-origin',headers:{'Content-Type':mime},body:blob});const j=await r.json().catch(()=>({}));
   if(!r.ok)throw new Error(j.error||('Error '+r.status));
   const texto2=texto.slice(0,60000);
   const code=await A().crearFuente({titulo:it.desc||it.name,tipo:rolName(it.rol),por:'',fecha:A().today(),etapas:it.etapa,productos:it.producto,poev:'',estado:Origen.esAut(it.orig)?'vigente':'por revisar',vacios:'',archivo:it.name,rol:it.rol,orig:it.orig,blob:j.id,mime,desc:it.desc,paso:it.paso,nchars:texto2.length,sinTexto:!texto2&&!mime.startsWith('image/')});
   if(!code)throw new Error('No se pudo guardar la fuente');
   if(texto2)await A().write('textos/'+code,{texto:texto2});
   it.st='ok';it.code=code;
  }catch(e){it.st='error';it.err=e.message||String(e)}
  paint(it);
 }
 X.busy=false;X.q.filter(i=>i.st==='ok').forEach(i=>{if(i.url)URL.revokeObjectURL(i.url)});X.q=X.q.filter(i=>i.st!=='ok');X.texts=null;A().render();
 A().toast(X.q.length?'Algunos archivos no se subieron: revisa los avisos en rojo':'Archivos subidos y guardados como fuentes');
}
function paint(it){const e=document.getElementById('qi'+it.id);if(!e)return;e.className='qi '+(it.st==='ok'?'ok':it.st==='error'?'err':'');const s=e.querySelector('.stt');if(s)s.innerHTML=it.st==='subiendo'?'Subiendo…':it.st==='error'?`<span class="pc">${esc(it.err)}</span>`:it.st==='ok'?'<span class="good">Listo</span>':''}

/* ---------- vista Subir material (antes «Subir y armar») ---------- */
function opt(list,sel,first){return (first!=null?`<option value="">${esc(first)}</option>`:'')+list.map(([v,t])=>`<option value="${esc(v)}" ${sel===v?'selected':''}>${esc(t)}</option>`).join('')}
function etOpts(){return A().etapas().map(e=>[e.id,e.id+' · '+e.nombre])}
/* selector de etapa con «+ Crear etapa…» al final (public/etapa-rapida.js): se crea sin salir de la pantalla */
function etSel(sel,first){return opt(etOpts(),sel,first)+(window.ETAPA?ETAPA.opcion():'')}
function qOpts(){return [...A().productos().map(q=>[q.id,q.nombre]),['TOD','Todos los productos']]}
function srcList(){return Object.entries(A().S().fuentes).map(([id,f])=>({id,...f})).filter(f=>f.blob||f.rol).sort((a,b)=>b.id.localeCompare(a.id))}
function qItem(it){
 const th=it.url?`<img src="${it.url}" alt="Vista previa de ${esc(it.name)}">`:(it.rol==='manual'?ICF:ICN);
 return `<li class="qi ${it.st==='ok'?'ok':it.st==='error'?'err':''}" id="qi${it.id}"><div class="th" aria-hidden="${it.url?'false':'true'}">${th}</div><div>
 <div class="nm">${esc(it.name)} <span class="mut sm">· ${sizeTxt(it.file.size)}</span></div>
 <div class="tg">
  <label><span>Qué es</span><select data-xf="rol" data-id="${it.id}">${opt(ROLES,it.rol)}</select></label>
  <label><span>Etapa *</span><select data-xf="etapa" data-id="${it.id}" required>${etSel(it.etapa,'Elegir etapa…')}</select></label>
  <label><span>Producto</span><select data-xf="producto" data-id="${it.id}">${opt(qOpts(),it.producto,'No sé / ninguno')}</select></label>
  <label><span>Origen del dato</span><select data-xf="orig" data-id="${it.id}">${opt(ORIGS.map(o=>[o,Origen.esAut(o)?T('origen.autorizado.largo'):T('origen.observado')]),Origen.clave(it.orig))}</select></label>
  <label style="grid-column:1/-1"><span>${it.rol==='paso'?'¿Qué acción muestra? (queda como el paso)':'Descripción corta (opcional)'}</span><input data-xf="desc" data-id="${it.id}" value="${esc(it.desc)}" placeholder="${it.rol==='paso'?'Ej.: Abrir la válvula de entrada':'Ej.: Manual del fabricante de la tina'}"></label>
  ${it.rol==='paso'?`<label><span>N.º de paso (opcional)</span><input data-xf="paso" data-id="${it.id}" inputmode="numeric" value="${esc(it.paso)}" placeholder="1, 2, 3…"></label>`:''}
 </div>
 <div class="row" style="margin-top:8px"><span class="stt sm" role="status">${it.st==='error'?`<span class="pc">${esc(it.err)}</span>`:''}</span><button class="x sm" data-xa="qdel" data-id="${it.id}" ${X.busy?'disabled':''} aria-label="Quitar ${esc(it.name)} de la lista">Quitar</button></div></div></li>`;
}
function vSubir(){
 const a=A(),W=a.canW&&a.assets;
 if(!W)return `<h1>Subir material</h1><p><a class="btn" href="#analizar">Analizar procedimientos</a></p><div class="empty">Tu usuario es de solo lectura. Pide al supervisor que te dé permiso de creador de documentos para subir archivos.</div>`;
 const d=X.def||(X.def={etapa:'',producto:'',orig:Origen.OBS});
 /* desde Capturar con una etapa (#subir?etapa=ENV): se propone para lo que aún no tiene etapa, una vez por dirección */
 const qe=a.qp().get('etapa')||'';if(qe&&a.S().etapas[qe]&&X.ctxEt!==qe){X.ctxEt=qe;if(!d.etapa)d.etapa=qe;if(!X.gen.etapa)X.gen.etapa=qe;X.q.forEach(i=>{if(!i.etapa)i.etapa=qe})}
 const S=srcList(),fil=S.filter(f=>!X.fil.etapa||f.etapas===X.fil.etapa);
 if(!a.etapas().length)return `<h1>Subir material</h1><div class="card nxt"><h2>Primero, ¿de qué etapa es?</h2><p>El material se ordena por etapa del proceso (por ejemplo, Recepción o Salado). Nombra la etapa y vuelves aquí a subirlo.</p><div class="row"><button class="p" data-cr="etapa-rapida" data-sig="subir">Nombrar la etapa</button></div></div>`;
 return `<p class="sm"><a href="${qe?'#capturar?etapa='+encodeURIComponent(qe):'#capturar'}">← Capturar</a></p><h1>Subir material</h1>
 <p class="sm mut" style="margin-top:0">Lo que subas queda guardado como fuente de su etapa y sirve para armar un borrador nuevo. ¿La foto es de un documento que ya existe? <button class="lnk" data-cr="mat-doc">Agrégala directo a su paso</button>, sin crear otro. ¿Es el manual de una máquina? Súbelo en su ficha, en <a href="#maquinas">Máquinas</a>.</p>
 <section aria-labelledby="h-up"><h2 id="h-up">1. Sube tu material</h2>
 <div class="dz" id="dz"><div class="dzi" aria-hidden="true"><svg viewBox="0 0 24 24" width="36" height="36" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V4"/><path d="m7 9 5-5 5 5"/><path d="M4 20h16"/></svg></div><div class="big2"><span class="con-raton">Arrastra aquí tus archivos</span><span class="con-dedo">Elige tus archivos</span></div><p class="mut">Fotos, PDF, Word y notas de texto. Puedes <span class="con-raton">soltar</span><span class="con-dedo">elegir</span> varios a la vez. Cada archivo puede pesar hasta 4 MB (las fotos se reducen solas).</p>
 <div class="row" style="justify-content:center"><button class="p" data-xa="pick">Elegir archivos</button><button data-xa="cam">Tomar foto</button><button data-xa="note">Escribir una nota</button></div>
 <input id="xf" type="file" multiple accept="image/*,.pdf,.doc,.docx,.txt,.md,.csv,.xlsx" hidden><input id="xcam" type="file" accept="image/*" capture="environment" hidden></div>
 ${X.q.length?`<div class="bulk"><b>Aplicar a todos los archivos de la lista</b><div class="tg row" style="margin-top:6px;align-items:end">
   <label style="margin:0;flex:1 1 180px"><span class="sm">Etapa</span><select data-xd="etapa">${etSel(d.etapa,'Elegir etapa…')}</select></label>
   <label style="margin:0;flex:1 1 160px"><span class="sm">Producto</span><select data-xd="producto">${opt(qOpts(),d.producto,'No sé / ninguno')}</select></label>
   <label style="margin:0;flex:1 1 180px"><span class="sm">Origen</span><select data-xd="orig">${opt(ORIGS.map(o=>[o,o]),d.orig)}</select></label>
   <button data-xa="applyall">Aplicar a todos</button></div></div>
  <ul class="q" aria-label="Archivos por subir">${X.q.map(qItem).join('')}</ul>
  <div class="row"><button class="p" data-xa="upload" ${X.busy?'disabled':''}>${X.busy?'Subiendo…':'Subir '+X.q.length+' archivo'+(X.q.length>1?'s':'')}</button><button data-xa="clear" ${X.busy?'disabled':''}>Vaciar lista</button></div>`:''}
 </section>
 <section aria-labelledby="h-gen"><h2 id="h-gen">2. Arma un borrador nuevo con ese material</h2>${genPanel(S)}</section>
 <section aria-labelledby="h-src"><div class="row" style="justify-content:space-between"><h2 id="h-src" style="margin:0">Lo que ya subiste (${fil.length})</h2><label style="margin:0;min-width:220px"><span class="sr">Filtrar por etapa</span><select data-xs="etapa">${opt(etOpts(),X.fil.etapa,'Todas las etapas')}</select></label></div>
 ${fil.length?fil.map(srcRow).join(''):'<div class="empty" style="margin-top:12px">Todavía no hay archivos. Arrastra los primeros arriba.</div>'}</section>`;
}
function srcRow(f){
 const th=f.mime&&f.mime.startsWith('image/')&&f.blob?`<img src="${esc(blobUrl(f.blob))}" alt="${esc(f.desc||f.titulo)}" loading="lazy">`:(f.rol==='nota'?ICN:ICF);
 const a=A();
 return `<div class="src"><div class="th">${th}</div><div><b>${esc(f.id)}</b> · ${esc(f.titulo||f.archivo)}<br><span class="chip">${esc(f.etapas?f.etapas+' · '+a.etName(f.etapas):'Sin etapa')}</span> <span class="chip">${esc(f.productos?a.qName(f.productos):'Sin producto')}</span> <span class="chip">${esc(rolName(f.rol))}</span> <span class="chip ${Origen.esAut(f.orig)?'st-Aprobado':'st-Borrador'}">${esc(f.orig?Origen.etiqueta(f.orig):'Sin clasificar')}</span> ${f.nchars?`<span class="chip">Texto leído: ${f.nchars} caracteres</span>`:(f.sinTexto?'<span class="chip pc">No se pudo leer el texto</span>':'')}</div>
 <div class="ac2 row">${f.blob?`<a class="sm" href="${esc(blobUrl(f.blob))}" target="_blank" rel="noopener">Abrir</a>`:''}${f.nchars?`<button class="sm" data-xa="vtxt" data-id="${esc(f.id)}">Ver texto leído</button>`:''}<button class="sm" data-xa="etq" data-id="${esc(f.id)}">Etiquetas</button><button class="sm x" data-xa="fdel" data-id="${esc(f.id)}" aria-label="Quitar ${esc(f.id)}">Quitar</button></div></div></div>`;
}
function matching(g){
 const S=srcList();
 return S.filter(f=>f.etapas===g.etapa&&f.estado!=='obsoleto'&&(!g.productos.length||!f.productos||f.productos==='TOD'||g.productos.includes(f.productos)));
}
function genPanel(S){
 const g=X.gen,a=A(),sinEt=!a.etapas().length;
 const ms=g.etapa?matching(g):[];
 const cnt=r=>ms.filter(f=>f.rol===r).length;
 return `<div class="gen"><p style="margin-top:0">Elige la etapa y la app arma un <b>borrador</b> con todas sus secciones usando lo que subiste. Lo que no encuentre queda marcado como <span class="pc">[PENDIENTE DE VALIDACIÓN]</span> y nada se aprueba solo.</p>
 ${sinEt?`<div class="er-aviso" id="gen-sinet" role="note"><p><b>Aún no hay etapas.</b> Crea una para organizar este material. Tus archivos, el título y el tipo se conservan.</p><button class="p" data-etapa-nueva data-para="select[data-xg='etapa']">+ Crear etapa</button></div>`:''}
 <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr))">
  <label>Etapa *<select data-xg="etapa" aria-describedby="${sinEt?'gen-sinet':''}">${etSel(g.etapa,sinEt?'Aún no hay etapas':'Elegir etapa…')}</select></label>
  <label>Tipo de documento<select data-xg="tipo">${opt(a.TIPOS,g.tipo)}</select></label>
  <label style="grid-column:1/-1">Título del documento<input data-xg="titulo" value="${esc(g.titulo)}" placeholder="Ej.: Carga de materia prima en la mezcladora"></label></div>
 <fieldset style="margin-top:12px"><legend>Productos a los que aplica</legend><div class="row">${[...a.productos(),{id:'TOD',nombre:'Todos'}].map(q=>`<label class="ck"><input type="checkbox" data-xq="${esc(q.id)}" ${g.productos.includes(q.id)?'checked':''}> ${esc(q.nombre)}</label>`).join('')}</div></fieldset>
 <label class="ck"><input type="checkbox" data-xg="nl" ${g.nl?'checked':''}> Es una estación de la nueva línea (prioridad)</label>
 ${g.etapa?`<div class="sum" aria-live="polite"><span>${ms.length} archivo${ms.length===1?'':'s'} de esta etapa</span><span>${cnt('paso')} foto${cnt('paso')===1?'':'s'} de pasos</span><span>${cnt('manual')+cnt('nota')} documento${cnt('manual')+cnt('nota')===1?'':'s'}/nota${cnt('manual')+cnt('nota')===1?'':'s'}</span><span>${cnt('diagrama')} diagrama${cnt('diagrama')===1?'':'s'}</span></div>`:''}
 <div class="row"><button class="p" data-xa="gen" ${g.etapa&&g.titulo.trim()?'':'disabled'}>Armar borrador</button>${g.etapa&&!g.titulo.trim()?'<span class="sm mut">Escribe el título para continuar.</span>':''}${!g.etapa?`<span class="sm mut">${sinEt?'Crea la primera etapa para continuar.':'Elige una etapa para continuar.'}</span>`:''}</div>
 <p class="sm mut" style="margin-bottom:0">Quedará en estado Borrador v0. Después lo revisas en el editor, lo validas con el operador y recién ahí se envía a revisión.</p></div>`;
}

/* ---------- motor de armado (sin IA) ---------- */
const HD=[['objetivo',/^objetivo/],['alcance',/^alcance/],['responsabilidades',/^responsab/],['definiciones',/^(definicion|abreviatura|glosario)/],['previas',/^(condiciones previas|antes de|requisitos)/],['descripcion',/^descripci/],['componentes',/^(componentes|partes)/],['epp',/^(epp\b|elementos de protecci|protecci[oó]n personal)/],['detencion',/^(procedimiento de (detenci|parada)|detenci|parada|apagado)/],['parametros',/^(par[aá]metros|condiciones de operaci|variables)/],['controles',/^(puntos? de control|controles?\b|verificaci)/],['advertencias',/^(advertencias?|seguridad|riesgos?|precauciones|medidas de seguridad)/],['limpieza',/^(limpieza|sanitizaci|higiene)/],['fallas',/^(fallas?|problemas?|soluci[oó]n de|qu[eé] hacer si)/],['registros',/^(registros?|formatos?)/],['referencias',/^(referencias?|bibliograf|normativa|manual del fabricante)/],['pasos',/^(procedimiento|paso a paso|pasos|instrucciones|operaci[oó]n|secuencia|desarrollo)/]];
function headOf(line){
 const t=line.trim();if(!t||t.length>70||/[.;]$/.test(t))return null;
 const core=t.replace(/^(\d+(\.\d+)*[.)]?|[ivx]+\.)\s*/i,'').replace(/:$/,'').toLowerCase();if(core.length>48)return null;
 for(const [id,re] of HD)if(re.test(core))return id;return null;
}
/* unidades y palabras clave genéricas; las del rubro (°Bé, salmuera, cuajo…) vienen de Vocab.terminos() (paquetes/*.json) */
const UNIT_GEN=['°\\s?C','º\\s?C','%','min(?:utos?)?','h(?:oras?)?','seg(?:undos?)?','kg','ml','lt','litros?','bar','psi','rpm','mm','cm','g','l'];
const KEY_GEN='temperatura|tiempo|presi[oó]n|dosis|concentraci|acidez|caudal|velocidad|humedad|duraci|\\bph\\b|peso|volumen';
let RV=-1,VAL,KEY;
function armarRe(){if(RV===Vocab.terminosV())return;RV=Vocab.terminosV();const t=Vocab.terminos();
  VAL=new RegExp('(?<![\\w.,])-?\\d{1,4}(?:[.,]\\d{1,2})?(?:\\s?(?:a|-|–)\\s?-?\\d{1,4}(?:[.,]\\d{1,2})?)?\\s?(?:'+[...t.unidades,...UNIT_GEN].join('|')+')(?![\\wáéíóúñ])','i');
  KEY=new RegExp([KEY_GEN,...t.magnitudes.map(m=>m.patron),...(t.unidades.length?['b[eé]']:[])].join('|'),'i')}
const PHV=/\bpH\s*[:=]?\s*\d+(?:[.,]\d+)?/i;
const words=s=>s.trim().split(/\s+/).filter(Boolean).length;
function parseText(texto){
 const blocks={};let cur=null,free=[];
 for(const raw of String(texto||'').split(/\r?\n/)){
  const ln=raw.replace(/\s+$/,'');if(!ln.trim()){if(cur)blocks[cur].push('');continue}
  const h=headOf(ln);if(h){cur=h;(blocks[cur]=blocks[cur]||[]);continue}
  if(cur)blocks[cur].push(ln);else free.push(ln);
 }
 return {blocks,free};
}
function stepsFrom(lines){
 const out=[];let any=false;
 for(const l of lines){
  const m=/^\s*(\d{1,2})\s*[.)\-–]\s+(.+)/.exec(l)||/^\s*[-•*▪●]\s+(.+)/.exec(l);
  if(m){any=true;out.push((m[2]||m[1]).trim())}
  else if(l.trim()&&any)out[out.length-1]+=' '+l.trim();
 }
 return any?out:null;
}
function buildDraft(g,srcs,texts){
 const a=A(),P=a.PC,doc=a.blankDoc(g.etapa,g.tipo);
 doc.titulo=g.titulo.trim();doc.productos=g.productos.slice();doc.nuevaLinea=!!g.nl;
 const ord=[...srcs].sort((x,y)=>x.id.localeCompare(y.id));
 const sec={},secSrc={},pend=[],noText=[],params=[],stepsT=[],seenParam=new Set();
 const origOf=f=>Origen.esAut(f.orig)?Origen.AUT:Origen.OBS;
 const mark=(id,f,txt)=>{(sec[id]=sec[id]||[]).push(txt);(secSrc[id]=secSrc[id]||new Map()).set(f.id,origOf(f))};
 for(const f of ord){
  if(f.rol!=='manual'&&f.rol!=='nota')continue;
  const t=(texts[f.id]||{}).texto||'';
  if(!t.trim()){noText.push(f.id);continue}
  const {blocks,free}=parseText(t);
  for(const [id,lines] of Object.entries(blocks)){
   const clean=lines.join('\n').trim();if(!clean)continue;
   if(id==='pasos'){const st=stepsFrom(lines);if(st)st.forEach(s=>stepsT.push({accion:s,f}));else pend.push(`En ${f.id} la parte de procedimiento no viene numerada: copiar los pasos a mano.`);continue}
   mark(id,f,clean);
  }
  const fl=free.join('\n').trim();
  if(fl&&Object.keys(blocks).length===0)pend.push(`${f.id} no tiene títulos de sección reconocibles. Texto sin clasificar: «${fl.replace(/\s+/g,' ').slice(0,400)}${fl.length>400?'…':''}». Ubicarlo a mano en su sección.`);
  else if(fl)pend.push(`${f.id} tiene texto antes del primer título que no se ubicó: «${fl.replace(/\s+/g,' ').slice(0,200)}…».`);
  const all=t.split(/\r?\n/);armarRe();
  for(const ln of all){
   const l=ln.trim();if(l.length<6||l.length>300)continue;
   const m=VAL.exec(l)||PHV.exec(l);
   if(!m||!(KEY.test(l)||PHV.test(l)))continue;
   const key=l.toLowerCase();if(seenParam.has(key)||params.length>=40)continue;seenParam.add(key);
   const lab=l.replace(/^\s*(\d{1,2}[.)\-–]|[-•*▪●])\s*/,'');
   params.push({param:lab.length>90?lab.slice(0,87)+'…':lab,critico:false,objetivo:m[0].trim(),rango:P,frec:P,quien:P,accion:P,origen:origOf(f),fuente:f.id});
  }
 }
 for(const [id,parts] of Object.entries(sec)){
  const m=secSrc[id],ors=[...m.values()];
  doc.sec[id]={t:parts.join('\n\n'),origen:ors.every(o=>Origen.esAut(o))?Origen.AUT:Origen.OBS,fuente:[...m.keys()].join(', ')};
  if(m.size>1)pend.push(`La sección «${id}» sale de ${m.size} fuentes (${[...m.keys()].join(', ')}): revisar si se contradicen y, si es así, marcar ${a.CT}.`);
 }
 /* fotos y diagramas */
 const fotos=ord.filter(f=>f.rol==='paso'&&f.blob),equipo=ord.filter(f=>f.rol==='equipo'&&f.blob),diag=ord.filter(f=>f.rol==='diagrama'&&f.blob);
 const pasos=[];
 if(stepsT.length){
  const byN={};fotos.forEach(f=>{const n=parseInt(f.paso,10);if(n>0&&!byN[n])byN[n]=f});
  if(!Object.keys(byN).length&&fotos.length===stepsT.length&&fotos.length){fotos.forEach((f,i)=>byN[i+1]=f);pend.push('Las '+fotos.length+' fotos se asignaron a los pasos según el orden en que se subieron: verificar que cada foto corresponda a su paso.')}
  stepsT.forEach((s,i)=>{const f=byN[i+1];pasos.push({accion:s.accion,punto:'',sim:'',control:'',foto:f?f.blob:'',origen:origOf(s.f),fuente:s.f.id+(f?', '+f.id:'')});if(words(s.accion)>15)pend.push(`El paso ${i+1} tiene más de 15 palabras: dividirlo.`)});
  fotos.filter(f=>!Object.values(byN).includes(f)).forEach(f=>{doc.anexos.push({titulo:f.desc||f.archivo||f.id,desc:`Foto ${f.id}${f.desc?'':': describir qué muestra'}`,ubic:'Sección 13',foto:f.blob});pend.push(`La foto ${f.id} no tiene número de paso: quedó en anexos; asignarla al paso que corresponda.`)});
 }else{
  [...fotos].sort((x,y)=>(parseInt(x.paso,10)||999)-(parseInt(y.paso,10)||999)||x.id.localeCompare(y.id)).forEach((f,i)=>{pasos.push({accion:f.desc||P,punto:'',sim:'',control:'',foto:f.blob,origen:origOf(f),fuente:f.id});if(!f.desc)pend.push(`El paso ${i+1} (foto ${f.id}) no tiene descripción de la acción.`)});
 }
 doc.pasos=pasos;
 equipo.forEach(f=>doc.anexos.push({titulo:f.desc||f.archivo||f.id,desc:`Foto ${f.id}${f.desc?'':': describir qué muestra'}`,ubic:'Sección 10',foto:f.blob}));
 if(diag[0]){doc.diagrama=diag[0].blob;if(diag.length>1)pend.push(`Hay ${diag.length} diagramas; se usó ${diag[0].id}.`)}
 doc.parametros=params;
 if(params.length)pend.push(`Se detectaron ${params.length} parámetros por su texto (valor tal como aparece en la fuente). Confirmar cada uno, completar rango, frecuencia, quién mide y acción si está fuera de rango, y marcar los críticos ★.`);
 if(noText.length)pend.push(`No se pudo leer el texto de ${noText.join(', ')} (¿PDF escaneado o formato no compatible?). Revisar el archivo a mano y copiar lo necesario.`);
 const obs=ord.filter(f=>!Origen.esAut(origOf(f))).map(f=>f.id);
 if(obs.length)pend.push(`Fuentes marcadas como «${T('origen.observado')}» (${obs.join(', ')}): validar con jefatura para dejarlas «${T('origen.autorizado')}» antes de aprobar.`);
 const faltan=window.Secciones.faltantes(doc,a.secciones(a.tipoDe(doc)).filter(s=>!s.tabla));
 if(faltan.length)pend.push(`Sin información en las fuentes para: ${faltan.join(', ')}.`);
 doc.pendientes=pend.map((x,i)=>(i+1)+'. '+x).join('\n');
 doc.cambios=[{v:0,fecha:a.today(),desc:'Borrador armado automáticamente (sin IA) desde '+(ord.map(f=>f.id).join(', ')||'ninguna fuente'),resp:A().yo()}];
 return {doc,stats:{pasos:pasos.length,params:params.length,secs:Object.keys(doc.sec).length,pend:pend.length}};
}
async function loadTexts(){
 if(X.texts)return X.texts;
 const s=await A().db.collection('textos').get(),o={};s.docs.forEach(d=>o[d.id]=d.data());X.texts=o;return o;
}
async function generate(){
 const g=X.gen;if(!g.etapa||!g.titulo.trim())return;
 const ms=matching(g);
 if(!ms.length){modalNote('No hay material de esta etapa','<p>Todavía no subiste archivos para esta etapa'+(g.productos.length?' y estos productos':'')+'. Puedes armar igual un borrador vacío con todas las secciones, pero todo quedará pendiente.</p><div class="row"><button class="p" data-xa="gen-empty">Armar borrador vacío</button><button data-act="cerrar" data-m="#modal">Volver</button></div>');return}
 await createFrom(ms);
}
async function createFrom(ms){
 const a=A(),g=X.gen;
 if(X.creando)return;X.creando=true; // doble clic o reintento: un solo borrador
 try{
  const texts0=await loadTexts();
  /* fase 6.1: asistencia con fuentes revisables. Si falla, se arma como siempre (flujo manual) */
  let rev=null,texts=texts0;
  if(window.Asistencia)try{
   const fs=ms.filter(f=>f.rol==='manual'||f.rol==='nota').sort((x,y)=>x.id.localeCompare(y.id)).map(f=>({id:f.id,titulo:f.titulo||f.archivo||f.id,texto:(texts0[f.id]||{}).texto||'',orig:f.orig}));
   rev=Asistencia.analizar(fs,{titulo:g.titulo});rev.ajenas=rev.ajenas.map(x=>({id:x.fuente,titulo:x.titulo,linea:x.linea,fragmento:x.fragmento}));
   texts=Object.fromEntries(Object.entries(texts0).map(([k,v])=>[k,{...v,texto:Asistencia.limpiar((v||{}).texto)}]));
  }catch(e){rev=null;texts=texts0;a.toast('La asistencia no respondió: el borrador se arma como siempre, sin sugerencias')}
  const {doc,stats}=buildDraft(g,ms,texts);
  if(rev&&(rev.sugerencias.length||rev.contradicciones.length||rev.ajenas.length||rev.vacios.length)){
   const ok=await revisarAsistencia(doc,rev);if(!ok)return;
   stats.params=doc.parametros.length;stats.pend=(doc.pendientes||'').split('\n').filter(Boolean).length}
  doc.actualizado=a.today();doc.idc=g.idc||(g.idc=a.rid()+a.rid());
  const C=a.parecidosA?a.parecidosA(doc):[];
  if(C.length){const r=await a.avisoParecidos(doc,C,{nota:'Lo que subiste queda guardado como fuentes de la etapa: si continúas el existente, ábrelo en el editor y usa esas fotos y textos ahí.'});
   if(r!=='otro'){if(r==='existente')a.closeModal();return}}
  const code=await a.crearDoc(a.codigoNuevo(g.etapa,g.tipo||'POEV',C),doc);
  if(!code)return;
  a.closeModal();
  a.EVT('doc_nuevo',{codigo:code,...doc});
  a.toast(`Borrador ${code} listo: ${stats.pasos} pasos, ${stats.params} parámetros por confirmar, ${stats.pend} avisos`);
  X.gen={etapa:g.etapa,tipo:g.tipo,titulo:'',productos:[],nl:false};
  location.hash='poev-'+code.toLowerCase();
 }catch(e){a.toast('No se pudo armar el borrador: '+(e.message||e))}
 finally{X.creando=false}
}
function modalNote(t,body){A().modal(t,body)}

/* ---------- fase 6.1: revisar las sugerencias campo por campo antes de crear el borrador ---------- */
let AS_RES=null;
function revisarAsistencia(doc,rev){const a=A();
 const fr=f=>`<span class="sm mut">${esc(f.id)} · ${esc(f.titulo)} · línea ${esc(f.linea)}</span><blockquote class="asq">${esc(f.fragmento)}</blockquote>`;
 const libres=rev.sugerencias.filter(s=>!s.enContradiccion);
 const fila=s=>`<fieldset class="asf" data-as="${esc(s.id)}"><legend>${esc(s.param)}</legend><p class="sm"><b>Valor:</b> ${esc(s.valor)} · <span class="chip">${esc(s.estado)}</span> <span class="chip">${esc(s.origen)}</span></p>${fr(s.fuente)}
  <div class="row"><label class="ck"><input type="radio" name="as-${esc(s.id)}" value="pendiente" checked> Revisar después</label><label class="ck"><input type="radio" name="as-${esc(s.id)}" value="aceptar"> Aceptar</label><label class="ck"><input type="radio" name="as-${esc(s.id)}" value="corregir"> Corregir</label><label class="ck"><input type="radio" name="as-${esc(s.id)}" value="rechazar"> Rechazar</label></div>
  <input class="asc" data-asc="${esc(s.id)}" placeholder="Valor corregido" aria-label="Valor corregido para ${esc(s.param)}" hidden></fieldset>`;
 const cfila=c=>`<fieldset class="asf asx" data-asx="${esc(c.id)}"><legend>Las fuentes no coinciden: ${esc(c.clave)}</legend>${c.opciones.map((o,i)=>`<label class="ck"><input type="radio" name="ax-${esc(c.id)}" value="${i}"> <span><b>${esc(o.valor)}</b> ${fr(o.fuente)}</span></label>`).join('')}
  <label class="ck"><input type="radio" name="ax-${esc(c.id)}" value="pendiente" checked> Dejar pendiente: preguntar al responsable</label><p class="sm mut">Elegir una registra quién resolvió la diferencia. No se elige por cuántas veces aparece.</p></fieldset>`;
 a.modal('Revisar lo que encontró la asistencia',`<p class="sm">Todo sale de lo que subiste; nada se inventa. Aceptar una sugerencia no es una autorización técnica: el documento sigue en borrador y pasa por revisión y aprobación.</p>
  ${rev.contradicciones.length?`<h3>Fuentes que no coinciden (${rev.contradicciones.length})</h3>${rev.contradicciones.map(cfila).join('')}`:''}
  ${libres.length?`<h3>Parámetros encontrados (${libres.length})</h3>${libres.map(fila).join('')}`:''}
  ${rev.vacios.length?`<h3>Falta información (${rev.vacios.length})</h3><ul>${rev.vacios.map(v=>`<li>${esc(v.pregunta)}</li>`).join('')}</ul><p class="sm mut">Quedan como preguntas en «Pendientes para validar».</p>`:''}
  ${rev.ajenas.length?`<h3>Texto ignorado (${rev.ajenas.length})</h3><p class="sm">Estas líneas parecen instrucciones para el sistema. No se ejecutaron ni se copiaron al borrador.</p>${rev.ajenas.map(x=>`<div>${fr(x)}</div>`).join('')}`:''}`,
  `<button data-as-fin="manual">Armar sin sugerencias</button><button class="p" data-as-fin="ok">Crear borrador con estas decisiones</button>`,'#modal','masis');
 return new Promise(res=>{AS_RES=r=>{AS_RES=null;if(r==='ok')aplicarAsistencia(doc,rev);else if(r==='manual')aplicarAsistencia(doc,rev,true);res(r==='ok'||r==='manual')}})}
function aplicarAsistencia(doc,rev,manual){const a=A(),P=a.PC,yo=a.yo(),ts=new Date().toISOString(),pend=[],dec=[];
 const val=n=>(document.querySelector(`input[name="${CSS.escape(n)}"]:checked`)||{}).value;
 const fte=f=>`${f.id}, línea ${f.linea}`;
 const prm=(s,objetivo,origen,fuente)=>({param:s.param,critico:false,objetivo,rango:P,frec:P,quien:P,accion:P,origen,fuente});
 const out=[];
 for(const s of rev.sugerencias.filter(s=>!s.enContradiccion)){const d=manual?'pendiente':val('as-'+s.id)||'pendiente';
  if(d==='rechazar'){dec.push({clave:s.clave,valor:s.valor,fuente:fte(s.fuente),decision:'rechazada',por:yo,ts});continue}
  if(d==='corregir'){const v=((document.querySelector(`[data-asc="${CSS.escape(s.id)}"]`)||{}).value||'').trim();
   if(v){out.push(prm(s,v,Origen.OBS,'Propuesto por '+yo+' (la fuente '+fte(s.fuente)+' decía '+s.valor+')'));dec.push({clave:s.clave,valor:s.valor,corregido:v,fuente:fte(s.fuente),decision:'corregida',por:yo,ts});continue}}
  out.push(prm(s,s.valor,s.origen,fte(s.fuente)));
  dec.push({clave:s.clave,valor:s.valor,fuente:fte(s.fuente),decision:d==='aceptar'?'aceptada':'pendiente',por:d==='aceptar'?yo:'',ts});
  if(d!=='aceptar')pend.push(`Confirmar «${s.param}» (${s.valor}), extraído de ${fte(s.fuente)}.`)}
 const con=[];
 for(const c of rev.contradicciones){const d=manual?'pendiente':val('ax-'+c.id)||'pendiente',L=c.opciones.map(o=>`${o.valor} (${fte(o.fuente)}: «${o.fuente.fragmento}»)`).join(' / ');
  if(d!=='pendiente'){const o=c.opciones[+d];out.push({param:c.clave,critico:false,objetivo:o.valor,rango:P,frec:P,quien:P,accion:P,origen:o.fuente.id&&rev.sugerencias.find(s=>s.id===o.sug)?.origen||Origen.OBS,fuente:fte(o.fuente)});
   con.push({clave:c.clave,opciones:c.opciones.map(o=>({valor:o.valor,fuente:fte(o.fuente)})),resuelta:{elegido:o.valor,fuente:fte(o.fuente),por:yo,ts}});
   pend.push(`Diferencia entre fuentes en «${c.clave}»: ${L}. Resuelta por ${yo} el ${a.fmtD(a.today())}: se usó ${o.valor}. Confirmar con quien aprueba.`)}
  else{out.push({param:c.clave,critico:false,objetivo:a.CT,rango:P,frec:P,quien:P,accion:P,origen:Origen.OBS,fuente:c.opciones.map(o=>fte(o.fuente)).join(' / ')});
   con.push({clave:c.clave,opciones:c.opciones.map(o=>({valor:o.valor,fuente:fte(o.fuente)})),resuelta:null});
   pend.push(`${a.CT} Las fuentes no coinciden en «${c.clave}»: ${L}. Pregunta para el responsable: ¿cuál es el valor correcto?`)}}
 for(const v of rev.vacios)pend.push(`${P} Pregunta para el responsable: ${v.pregunta}`);
 for(const x of rev.ajenas)pend.push(`Se ignoró en ${fte(x)} un texto que parecía una instrucción para el sistema: «${x.fragmento.slice(0,140)}». No se ejecutó ni se copió.`);
 doc.parametros=out;
 const prev=String(doc.pendientes||'').split('\n').map(l=>l.replace(/^\d+\.\s*/,'')).filter(l=>l&&!/^Se detectaron \d+ parámetros/.test(l));
 doc.pendientes=[...prev,...pend].map((x,i)=>(i+1)+'. '+x).join('\n');
 doc.asistencia={ts,por:yo,modo:manual?'sin sugerencias':'revisada',decisiones:dec,contradicciones:con,ajenas:rev.ajenas.map(x=>({fuente:fte(x),fragmento:x.fragmento})),vacios:rev.vacios.map(v=>v.pregunta),nota:'Sugerencias aceptadas por quien redacta: no equivalen a una autorización técnica.'}}
document.addEventListener('click',e=>{if(AS_RES&&e.target.closest('#modal [data-act=cerrar]')){AS_RES('cancelar');return}const b=e.target.closest('[data-as-fin]');if(b&&AS_RES){e.preventDefault();const r=b.dataset.asFin;const f=AS_RES;f(r);A().closeModal()}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&AS_RES)setTimeout(()=>{if(AS_RES&&!document.querySelector('#modal .masis, #modal [data-as-fin]'))AS_RES('cancelar')},50)});
document.addEventListener('change',e=>{const t=e.target;if(t.name&&t.name.startsWith('as-')){const i=document.querySelector(`[data-asc="${CSS.escape(t.name.slice(3))}"]`);if(i){i.hidden=t.value!=='corregir';if(!i.hidden)i.focus()}}});

/* ---------- eventos ---------- */
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-xa]');if(!b)return;const k=b.dataset.xa,a=A(),id=b.dataset.id;
 if(k==='help-off'||k==='help-on'){try{localStorage.setItem('poev.help',k==='help-on'?'1':'0')}catch(x){}a.render();return}
 if(k==='pick'){$('#xf').click();return}
 if(k==='cam'){$('#xcam').click();return}
 if(k==='qdel'){const it=X.q.find(i=>i.id==id);if(it&&it.url)URL.revokeObjectURL(it.url);X.q=X.q.filter(i=>i.id!=id);a.render();return}
 if(k==='clear'){X.q.forEach(i=>i.url&&URL.revokeObjectURL(i.url));X.q=[];a.render();return}
 if(k==='applyall'){const d=X.def;X.q.forEach(i=>{if(i.st!=='ok'){if(d.etapa)i.etapa=d.etapa;if(d.producto)i.producto=d.producto;i.orig=d.orig}});a.render();return}
 if(k==='upload'){uploadAll();return}
 if(k==='gen'){generate();return}
 if(k==='gen-empty'){createFrom([]);return}
 if(k==='note'){
  if(b.dataset.et&&a.S().etapas[b.dataset.et])X.note.etapa=b.dataset.et;
  const n=X.note;a.modal('Escribir una nota','<p class="sm mut">Sirve para entrevistas o datos que alguien te dicta. Si usas títulos como «Objetivo:», «Procedimiento:» o «Parámetros:» y pasos numerados (1. 2. 3.), el borrador se arma mejor.</p><label for="nt">Texto</label><textarea id="nt" style="min-height:180px"></textarea><label for="ne">Etapa *</label><select id="ne">'+etSel(n.etapa,'Elegir etapa…')+'</select><label for="nq">Producto</label><select id="nq">'+opt(qOpts(),n.producto,'No sé / ninguno')+'</select><label for="no">Origen</label><select id="no">'+opt(ORIGS.map(o=>[o,Origen.etiqueta(o)]),Origen.clave(n.orig))+'</select><label for="nd">Título corto</label><input id="nd" placeholder="Ej.: Entrevista a operador de tina"><p class="row"><button class="p" data-xa="note-ok">Guardar nota</button></p>');
  return;
 }
 if(k==='note-ok'){
  const t=a.val('nt'),et=a.val('ne');if(!t){a.toast('Escribe el texto');return}if(!et){a.toast('Elige la etapa');return}
  const orig=a.val('no');let code='';
  X.note={t:'',etapa:et,producto:a.val('nq'),orig};
  if((code=await a.crearFuente({titulo:a.val('nd')||'Nota de '+a.today(),tipo:'Nota o entrevista',por:'',fecha:a.today(),etapas:et,productos:a.val('nq'),poev:'',estado:Origen.esAut(orig)?'vigente':'por revisar',vacios:'',archivo:'',rol:'nota',orig,blob:'',mime:'text/plain',desc:'',paso:'',nchars:Math.min(t.length,60000)}))&&await a.write('textos/'+code,{texto:t.slice(0,60000)})){X.texts=null;a.closeModal();a.toast('Nota guardada como '+code)}
  return;
 }
 if(k==='vtxt'){const T=await loadTexts();a.modal('Texto leído de '+id,`<p class="sm mut">Así lo leyó la app. Si faltan partes (tablas, imágenes), cópialas a mano en el documento.</p><pre class="txt">${esc((T[id]||{}).texto||'(vacío)')}</pre>`);return}
 if(k==='etq'){const f=a.S().fuentes[id];if(!f)return;a.modal('Etiquetas de '+id,`<label for="te">Etapa</label><select id="te">${etSel(f.etapas,'Elegir etapa…')}</select><label for="tq">Producto</label><select id="tq">${opt(qOpts(),f.productos,'No sé / ninguno')}</select><label for="tr">Qué es</label><select id="tr">${opt(ROLES,f.rol)}</select><label for="to">Origen</label><select id="to">${opt(ORIGS.map(o=>[o,Origen.etiqueta(o)]),Origen.clave(f.orig))}</select><label for="td">Descripción</label><input id="td" value="${esc(f.desc||'')}"><label for="tp">N.º de paso</label><input id="tp" inputmode="numeric" value="${esc(f.paso||'')}"><p class="row"><button class="p" data-xa="etq-ok" data-id="${esc(id)}">Guardar</button></p>`);return}
 if(k==='etq-ok'){const o=a.val('to');if(await a.write('fuentes/'+id,{etapas:a.val('te'),productos:a.val('tq'),rol:a.val('tr'),orig:o,estado:Origen.esAut(o)?'vigente':'por revisar',desc:a.val('td'),paso:a.val('tp'),tipo:rolName(a.val('tr'))},true)){a.closeModal();a.toast('Etiquetas guardadas')}return}
 if(k==='fdel'){a.modal('¿Quitar '+id+'?','<p>La fuente deja de usarse en los borradores nuevos. Los manuales que ya la citan no cambian.</p><p class="row"><button class="d" data-xa="fdel-ok" data-id="'+esc(id)+'">Sí, quitar</button><button data-act="cerrar" data-m="#modal">No</button></p>');return}
 if(k==='fdel-ok'){if(await a.del('fuentes/'+id)){await a.del('textos/'+id);X.texts=null;a.closeModal();a.toast('Fuente quitada')}return}
});
/* etapa creada desde cualquier selector (public/etapa-rapida.js): se asigna a lo que todavía no tenía etapa en
   Subir y armar, sin tocar lo ya elegido. Los archivos de la lista, el título y el tipo del borrador se conservan. */
document.addEventListener('kairoth:etapa-creada',e=>{const id=e.detail&&e.detail.id;if(!id)return;
 if(!X.gen.etapa)X.gen.etapa=id;if(X.def&&!X.def.etapa)X.def.etapa=id;if(!X.note.etapa)X.note.etapa=id;X.q.forEach(i=>{if(!i.etapa&&i.st!=='ok')i.etapa=id});
 const ne=document.getElementById('ne');if(ne&&!ne.value){if(![...ne.options].some(o=>o.value===id))ne.insertBefore(new Option(id+' · '+e.detail.nombre,id),ne.lastElementChild);ne.value=id}
 if(A().cur()==='subir')A().render()});
document.addEventListener('change',e=>{
 const t=e.target,a=A&&A();
 if(t.id==='xf'||t.id==='xcam'){addFiles([...t.files]);t.value='';return}
 if(t.dataset.xf){const it=X.q.find(i=>i.id==t.dataset.id);if(it){it[t.dataset.xf]=t.value;if(t.dataset.xf==='rol')a.render()}return}
 if(t.dataset.xd){X.def[t.dataset.xd]=t.value;return}
 if(t.dataset.xs){X.fil.etapa=t.value;a.render();return}
 if(t.dataset.xg){X.gen[t.dataset.xg]=t.type==='checkbox'?t.checked:t.value;
  // si la etapa ya tiene su documento vacío de la carga inicial, se propone su título (se llena ese mismo)
  const g=X.gen;if((t.dataset.xg==='etapa'||t.dataset.xg==='tipo')&&g.etapa&&!g.titulo.trim()&&a.codeFor){const c=a.codeFor(g.etapa,g.tipo||'POEV'),p=a.S().poev[c];if(p&&p.titulo)g.titulo=p.titulo}
  if(t.dataset.xg!=='titulo')a.render();return}
 if(t.dataset.xq){const s=new Set(X.gen.productos);t.checked?s.add(t.dataset.xq):s.delete(t.dataset.xq);X.gen.productos=[...s];a.render();return}
});
document.addEventListener('input',e=>{const t=e.target;if(t.dataset.xf==='desc'||t.dataset.xf==='paso'){const it=X.q.find(i=>i.id==t.dataset.id);if(it)it[t.dataset.xf]=t.value}if(t.dataset.xg==='titulo'){X.gen.titulo=t.value;const b=document.querySelector('[data-xa=gen]');if(b)b.disabled=!(X.gen.etapa&&t.value.trim())}});
['dragenter','dragover'].forEach(n=>document.addEventListener(n,e=>{const z=e.target.closest&&e.target.closest('#dz');if(z){e.preventDefault();z.classList.add('over')}else if(e.dataTransfer&&[...(e.dataTransfer.types||[])].includes('Files'))e.preventDefault()}));
document.addEventListener('dragleave',e=>{const z=e.target.closest&&e.target.closest('#dz');if(z&&!z.contains(e.relatedTarget))z.classList.remove('over')});
document.addEventListener('drop',e=>{const dt=e.dataTransfer;if(!dt||!dt.files||!dt.files.length)return;e.preventDefault();const z=$('#dz');if(z)z.classList.remove('over');if(location.hash!=='#subir'){location.hash='subir'}addFiles([...dt.files])});
window.XV=Object.assign(window.XV||{},{subir:vSubir});

/* ---------- preferencias de lectura: Mi cuenta → Preferencias (se guardan en este equipo) ---------- */
const PG=k=>{try{return localStorage.getItem(k)}catch(e){return null}},PS=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}};
const PFS={fs:['Tamaño del texto',[['100%','Normal'],['112%','Grande'],['125%','Muy grande']],'100%'],th:['Tema',[['auto','Automático'],['light','Claro'],['dark','Oscuro']],'auto']};
function prefsHTML(){
 return Object.entries(PFS).map(([k,[l,ops,d]])=>{const v=PG('poev.'+k)||d;return`<div class="pfr"><span id="pf-${k}">${l}</span><div class="pfs" role="group" aria-labelledby="pf-${k}">${ops.map(([o,t])=>`<button type="button" class="sm${o===v?' on':''}" aria-pressed="${o===v}" data-pf="${k}" data-v="${o}">${t}</button>`).join('')}</div></div>`}).join('')
  +`<label class="ckl"><input type="checkbox" data-pf="help"${helpOn()?' checked':''}><span>Mostrar ayudas en cada pantalla<small>Activa el botón de ayuda de la cabecera en las pantallas con instrucciones.</small></span></label>`;
}
function prefsWire(box){if(!box)return;
 box.addEventListener('click',e=>{const b=e.target.closest('button[data-pf]');if(!b)return;const k=b.dataset.pf,v=b.dataset.v,r=document.documentElement;PS('poev.'+k,v);
  if(k==='fs')r.style.setProperty('--fs',v);else if(v==='auto')delete r.dataset.theme;else r.dataset.theme=v;
  box.querySelectorAll(`button[data-pf=${k}]`).forEach(x=>{const on=x===b;x.classList.toggle('on',on);x.setAttribute('aria-pressed',on)});say(PFS[k][0]+': '+b.textContent)});
 box.addEventListener('change',e=>{const c=e.target.closest('input[data-pf=help]');if(!c)return;PS('poev.help',c.checked?'1':'0');A().render()});
}
window.PREFS={html:prefsHTML,wire:prefsWire};
function say(t){const s=$('#sr');if(s){s.textContent='';setTimeout(()=>s.textContent=t,30)}}
/* al cambiar de pantalla el foco pasa al contenido, salvo que en esos 60 ms algo más lo haya tomado (un cuadro de diálogo
   abierto o un campo que la app enfocó a propósito, p. ej. «Ir al campo»): antes se lo quitaba y lo que se escribía se perdía */
addEventListener('hashchange',()=>{const antes=document.activeElement;setTimeout(()=>{const m=$('#main'),ae=document.activeElement;if(!m||$('#modal').innerHTML||$('#modal2').innerHTML)return;if(ae&&ae!==antes&&ae!==document.body&&ae!==m)return;m.focus({preventScroll:true});say(document.title)},60)});
/* foco dentro de los cuadros de diálogo */
let lastFocus=null;
new MutationObserver(()=>{
 const md=$('#modal2')&&$('#modal2').firstChild?$('#modal2'):$('#modal');const box=md&&md.querySelector('.box');
 if(box&&!box.dataset.ft){box.dataset.ft='1';box.tabIndex=-1;if(!lastFocus)lastFocus=document.activeElement;setTimeout(()=>{if(!document.contains(box))return;const ya=document.activeElement;if(ya&&ya!==box&&box.contains(ya))return; // si la persona ya está en un campo del cuadro, no se le mueve (en equipos lentos el temporizador llega tarde)
  const f=box.querySelector('input:not([type=hidden]),select,textarea')||box.querySelector('button');(f||box).focus()},30)}
 if(!$('#modal').firstChild&&!$('#modal2').firstChild&&lastFocus){const l=lastFocus;lastFocus=null;if(document.contains(l))l.focus()}
}).observe(document.documentElement,{childList:true,subtree:true});
document.addEventListener('keydown',e=>{
 if(e.key!=='Tab')return;const md=$('#modal2')&&$('#modal2').firstChild?$('#modal2'):$('#modal'),box=md&&md.querySelector('.box');if(!box)return;
 const f=[...box.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]):not([type=hidden]),select:not([disabled]),textarea:not([disabled])')].filter(x=>x.offsetParent);if(!f.length)return;
 const a=f[0],z=f[f.length-1];if(e.shiftKey&&document.activeElement===a){e.preventDefault();z.focus()}else if(!e.shiftKey&&document.activeElement===z){e.preventDefault();a.focus()}
});
window.XTRA={readText,shrink,rolName,etapaPorDefecto:et=>{X.def={...(X.def||{etapa:'',producto:'',orig:Origen.OBS}),etapa:et};X.gen.etapa=et}};
})();
