/* Centro de subida, motor de armado de manuales, ayudas y accesibilidad */
(function(){
const A=()=>window.APP;
const $=s=>document.querySelector(s);
const esc=window.escapeHTML;
const ROLES=[['paso','Foto de un paso'],['equipo','Foto de equipo o lugar'],['diagrama','Diagrama de flujo'],['manual','Manual o instructivo existente'],['nota','Nota o entrevista']];
const rolName=r=>(ROLES.find(x=>x[0]===r)||['',r||'Archivo'])[1];
const ORIGS=['Observado en planta','Autorizado'];
const X={q:[],busy:false,seq:0,lastF:0,fil:{etapa:''},gen:{etapa:'',tipo:'POEV',titulo:'',quesos:[],nl:false},texts:null,note:{t:'',etapa:'',queso:'',orig:'Observado en planta'}};
const MAXB=4e6;

/* ---------- ayudas por pantalla ---------- */
const HELP={
 inicio:['Resumen de todo el trabajo','Aquí ves cuántos documentos hay, cuáles están aprobados y qué falta por hacer. Cada círculo del metro es una etapa del proceso: tócalo para ver sus documentos. Para encontrar cualquier cosa usa 🔍 Buscar arriba (o la tecla «/»).'],
 subir:['Sube todo lo que tengas y arma el manual','Paso 1: arrastra o elige fotos, PDF, Word o notas (varios a la vez) y marca a qué etapa y producto pertenece cada uno. Paso 2: elige una etapa y toca «Armar borrador». La app ordena lo que subiste en las secciones del manual y deja marcado lo que falta como [PENDIENTE DE VALIDACIÓN]. No inventa datos.'],
 manuales:['Todos los documentos','Cada tarjeta es un manual o procedimiento. Busca por código o palabra, o filtra por etapa, producto, tipo y estado. El estado dice si ya puede usarse: Borrador y En revisión no están vigentes; solo Aprobado lo está.'],
 quesos:['Parámetros por tipo de producto','Una columna por producto y una fila por parámetro. Lo que está en rojo como [PENDIENTE DE VALIDACIÓN] aún no tiene un valor confirmado. Toca el nombre de un producto para completarlo.'],
 mas:['Otras herramientas','Consulta documentos y fuentes, configura la planta o descarga un respaldo.'],
 fuentes:['De dónde sale cada dato','Cada archivo que subes queda aquí con un código (F-001…). Los manuales citan ese código para que siempre se sepa de dónde viene un dato. Agrega o corrige fuentes desde «Subir y armar».'],
 guia:['Cómo escribir un POEV','Las reglas para que todos los documentos se vean y se lean igual: un paso, una foto, una acción, con el verbo primero.'],
 respaldo:['Tus datos son tuyos','El respaldo completo (ZIP) trae todos los datos más las fotos, diagramas, logo y archivos de fuentes: con él se recupera la planta entera. Hazlo al menos una vez al mes y guárdalo fuera del computador. Si eres administrador también puedes restaurarlo aquí.'],
 poev:['Cómo usar este documento','En el menú ⋯, «Modo capacitación» enseña la operación paso a paso en pantalla completa, ideal para la tablet en la estación. «Ficha de estación» imprime una hoja A4 con fotos y un código QR; «Documento PDF» y «Word» sacan el documento controlado completo. Las pestañas muestran el paso a paso, la ficha, el diagrama de flujo automático, el documento completo, la evaluación y las versiones. En el panel de aprobación puedes marcar varias secciones vacías como «No aplica». Al editar los pasos, cada señal dice qué significa (★ punto crítico, ⚠ riesgo, ✋ punto clave); el ★ pide cómo se sabe que cumple y el ⚠ el riesgo y cómo evitarlo, y en «Si este paso no resulta» anotas qué se hace y a dónde sigue el proceso: el diagrama lo dibuja con una flecha roja. «◧ Diagrama en vivo» lo muestra al costado mientras escribes, y la «Revisión del modelo» te dice qué le falta a cada paso con un botón para ir directo a él.'],
 procesos:['Levantamiento de procesos','Cada etapa es un proceso que vas levantando: entradas, salidas, actividades, decisiones y responsables. Crea, ordena, renombra o borra etapas libremente. Cuando todas estén «Levantado» o «Validado», se generan los diagramas de flujo finales de cómo funciona todo. Para poner en marcha un proceso nuevo con todos sus documentos, usa «Puesta en marcha».'],
 proceso:['Ficha del proceso','Completa lo que observes en terreno. Las actividades se dibujan solas como diagrama de flujo (las decisiones se convierten en rombos con Sí/No). Nada es fijo: edita cualquier campo cuando cambie el proceso.'],
 puesta:['Cómo entra un proceso nuevo a la planta','Toca «Ingresar nuevo proceso»: en 3 pasos defines el proceso y la app crea todos sus documentos estándar con la misma estructura. Después, la hoja de ruta de cada proceso dice qué falta y cuál es la siguiente acción.'],
 puesta1:['Hoja de ruta del proceso','Cada barra muestra cuánto falta para que el proceso quede estandarizado y aprobado, listo para capacitar. En la tabla, toca la siguiente acción de cada documento para ir directo a resolverla.'],
 'nuevo-proceso':['Asistente de ingreso','Completa los 3 pasos. Nada se aprueba solo: todos los documentos nacen como borrador v0 con los firmantes de la empresa.'],
 borrar:['Borrar datos','Busca lo que quieres borrar y toca Borrar. Siempre pide confirmación; en documentos y procesos debes escribir el código o la palabra BORRAR. Lo borrado queda anotado en la auditoría. Si un documento aprobado ya no se usa, es mejor dejarlo obsoleto: conserva su historia.'],
 empresa:['Formato de la empresa','El logo, la razón social y los firmantes que pongas aquí salen en todos los documentos y fichas, impresos y en Word.'],
 diagramas:['Diagramas de flujo automáticos','Se dibujan solos con los datos de la plataforma: el mapa general, uno por producto, uno por etapa levantada, uno por documento y los flujos de gestión. En el de un documento, cada ★ y cada paso con «Si este paso no resulta» se vuelve una decisión, con una flecha roja hacia donde sigue el proceso. Cada diagrama se ve vertical (de arriba a abajo) u horizontal BPMN (de izquierda a derecha, como en Bizagi), ajustado al ancho, completo o a tamaño real, y en pantalla completa; toca un paso para abrirlo. Descarga cada uno en SVG/PNG, en BPMN 2.0 para abrirlo y editarlo en Bizagi Modeler (Exportar/Importar → Importar → BPMN), Camunda o bpmn.io, o el paquete completo (ZIP): todos los diagramas para imprimir o guardar como PDF y el BPMN de cada uno.'],
 sipoc:['Tabla SIPOC','Proveedores, entradas, proceso, salidas y clientes de cada etapa. Se arma sola con lo que completes en cada ficha de proceso.'],
 maestra:['Lista maestra de documentos','Es el registro oficial que pide una auditoría: cada documento con su versión vigente, estado, quién lo aprobó (firma electrónica) y cuándo toca su revisión periódica. Toca un indicador para filtrar. Descarga a Excel o imprime en PDF.'],
 auditoria:['Registro de auditoría','El servidor anota cada cambio: quién, cuándo, qué registro y qué campos. También los ingresos, intentos fallidos y cambios de usuarios. Nadie puede editarlo ni borrarlo desde la app. Filtra por usuario, fecha o tipo de registro y descárgalo para una auditoría.'],
 maquinas:['Una ficha por máquina','Agrega cada máquina y súbele sus manuales, instructivos y diagramas de flujo antiguos. En planta, anota lo que ves en el momento: pasos, errores y alarmas, botones apretados por error. La app cruza ambas cosas y te dice qué coincide, qué es distinto y qué falta, para que el manual final no deje al operador sin respuesta. Lo más rápido es «✚ Anotar»: escribe como te salga o sube fotos, y la app decide a qué máquina va cada cosa y qué es; lo que no reconoce queda en «Por ordenar».'],
 maquina:['Cómo trabajar una máquina','1) Sube el manual del fabricante y los diagramas antiguos (o búscalo en internet con la marca y el modelo). 2) En planta, toca «✚ Anotar» y escribe una cosa por línea (o saca fotos); la app reconoce si es un paso, un error, un botón, un valor o un riesgo, y tú lo corriges si se equivoca. 3) En «Cruce» revisa los huecos: errores sin qué hacer, códigos que no están en el manual y temas sin información. 4) En «Manual final» genera el manual de operación y su diagrama de flujo como borrador. 5) Con «⇩ Sacar información» descargas el informe, el diagrama (imagen o Bizagi) y la planilla de lo anotado.'],
 ajustes:['Configura la plataforma a tu medida','Aquí cambias todo lo que antes era fijo: tipos de documento, secciones de los manuales, columnas de cada tabla, campos de productos y fuentes, plantillas y secciones opcionales por tipo. El logo y los firmantes están en «Empresa y formato». Los cambios se guardan para todos los usuarios.']
};
const helpKey=r=>r.startsWith('maquina-')?'maquina':r.startsWith('poev-')?'poev':r.startsWith('proceso-')?'proceso':r.startsWith('puesta-')?'puesta1':r;
const helpOn=()=>{try{return localStorage.getItem('poev.help')!=='0'}catch(e){return true}};
function XAFTER(r,m){
 const k=helpKey(r),H=HELP[k];let pre='';
 if(H){pre=helpOn()?`<aside class="intro" aria-label="Ayuda de esta pantalla"><span class="ic" aria-hidden="true">💡</span><div class="it"><b>${esc(H[0])}</b><p>${esc(H[1])}</p></div><button class="helpbtn" data-xa="help-off">Ocultar ayudas</button></aside>`:`<p style="text-align:right;margin:0"><button class="helpbtn" data-xa="help-on">Mostrar ayudas</button></p>`}
 if(r==='inicio'||r==='')pre+=`<ol class="how" aria-label="Cómo empezar"><li><a href="#procesos">Levanta cada proceso</a><br><span class="sm mut">Entradas, salidas, actividades y decisiones de cada etapa. Todo editable.</span></li><li><a href="#subir">Sube lo que tienes y arma el borrador</a><br><span class="sm mut">Fotos, PDF, Word y notas: la app los ordena en las secciones del manual y marca lo que falta.</span></li><li><a href="#manuales">Completa, valida y aprueba</a><br><span class="sm mut">Con el operador y la jefatura. Solo lo aprobado es vigente.</span></li><li><a href="#diagramas">Obtén los diagramas de flujo</a><br><span class="sm mut">Se dibujan solos; al terminar todos los procesos, descarga el paquete final.</span></li></ol>`;
 if(pre)m.insertAdjacentHTML('afterbegin',pre);
 const T={inicio:'Inicio',subir:'Subir y armar',manuales:'Documentos',quesos:'Productos',mas:'Más',fuentes:'Fuentes',guia:'Guía',respaldo:'Respaldo',procesos:'Procesos',diagramas:'Diagramas',sipoc:'SIPOC',ajustes:'Configuración'};
 document.title=(T[r]||(r.startsWith('poev-')?r.slice(5).toUpperCase():r.startsWith('proceso-')?'Proceso '+decodeURIComponent(r.slice(8)):'Manuales'))+' · Kairoth';
}
window.XAFTER=XAFTER;

/* ---------- archivos: lectura de texto ---------- */
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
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
 const doc=await pdfjsLib.getDocument({data:new Uint8Array(await file.arrayBuffer())}).promise;let out='';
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
 const d=X.def||(X.def={etapa:'',queso:'',orig:'Observado en planta'});
 for(const f of list){X.q.push({id:++X.seq,file:f,name:f.name,rol:guessRol(f),etapa:d.etapa,queso:d.queso,orig:d.orig,desc:'',paso:'',st:'',err:'',url:f.type.startsWith('image/')?URL.createObjectURL(f):''})}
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
   const code=nextCode(),texto2=texto.slice(0,60000);
   const okw=await A().write('fuentes/'+code,{titulo:it.desc||it.name,tipo:rolName(it.rol),por:'',fecha:A().today(),etapas:it.etapa,quesos:it.queso,poev:'',estado:it.orig==='Autorizado'?'vigente':'por revisar',vacios:'',archivo:it.name,rol:it.rol,orig:it.orig,blob:j.id,mime,desc:it.desc,paso:it.paso,nchars:texto2.length,sinTexto:!texto2&&!mime.startsWith('image/')});
   if(!okw)throw new Error('No se pudo guardar la fuente');
   if(texto2)await A().write('textos/'+code,{texto:texto2});
   it.st='ok';it.code=code;
  }catch(e){it.st='error';it.err=e.message||String(e)}
  paint(it);
 }
 X.busy=false;X.q.filter(i=>i.st==='ok').forEach(i=>{if(i.url)URL.revokeObjectURL(i.url)});X.q=X.q.filter(i=>i.st!=='ok');X.texts=null;A().render();
 A().toast(X.q.length?'Algunos archivos no se subieron: revisa los avisos en rojo':'Archivos subidos y guardados como fuentes');
}
function nextCode(){let m=X.lastF;for(const c of Object.keys(A().S().fuentes)){const r=/^F-(\d+)$/.exec(c);if(r)m=Math.max(m,+r[1])}X.lastF=m+1;return 'F-'+String(m+1).padStart(3,'0')}
function paint(it){const e=document.getElementById('qi'+it.id);if(!e)return;e.className='qi '+(it.st==='ok'?'ok':it.st==='error'?'err':'');const s=e.querySelector('.stt');if(s)s.innerHTML=it.st==='subiendo'?'Subiendo…':it.st==='error'?`<span class="pc">${esc(it.err)}</span>`:it.st==='ok'?'<span class="good">Listo</span>':''}

/* ---------- vista Subir y armar ---------- */
function opt(list,sel,first){return (first!=null?`<option value="">${esc(first)}</option>`:'')+list.map(([v,t])=>`<option value="${esc(v)}" ${sel===v?'selected':''}>${esc(t)}</option>`).join('')}
function etOpts(){return A().etapas().map(e=>[e.id,e.id+' · '+e.nombre])}
function qOpts(){return [...A().quesos().map(q=>[q.id,q.nombre]),['TOD','Todos los productos']]}
function srcList(){return Object.entries(A().S().fuentes).map(([id,f])=>({id,...f})).filter(f=>f.blob||f.rol).sort((a,b)=>b.id.localeCompare(a.id))}
function qItem(it){
 const th=it.url?`<img src="${it.url}" alt="Vista previa de ${esc(it.name)}">`:(it.rol==='manual'?'📄':'📝');
 return `<li class="qi ${it.st==='ok'?'ok':it.st==='error'?'err':''}" id="qi${it.id}"><div class="th" aria-hidden="${it.url?'false':'true'}">${th}</div><div>
 <div class="nm">${esc(it.name)} <span class="mut sm">· ${sizeTxt(it.file.size)}</span></div>
 <div class="tg">
  <label><span>Qué es</span><select data-xf="rol" data-id="${it.id}">${opt(ROLES,it.rol)}</select></label>
  <label><span>Etapa *</span><select data-xf="etapa" data-id="${it.id}" required>${opt(etOpts(),it.etapa,'Elegir etapa…')}</select></label>
  <label><span>Producto</span><select data-xf="queso" data-id="${it.id}">${opt(qOpts(),it.queso,'No sé / ninguno')}</select></label>
  <label><span>Origen del dato</span><select data-xf="orig" data-id="${it.id}">${opt(ORIGS.map(o=>[o,o==='Autorizado'?'Autorizado (manual oficial)':'Observado en planta']),it.orig)}</select></label>
  <label style="grid-column:1/-1"><span>${it.rol==='paso'?'¿Qué acción muestra? (queda como el paso)':'Descripción corta (opcional)'}</span><input data-xf="desc" data-id="${it.id}" value="${esc(it.desc)}" placeholder="${it.rol==='paso'?'Ej.: Abrir la válvula de entrada':'Ej.: Manual del fabricante de la tina'}"></label>
  ${it.rol==='paso'?`<label><span>N.º de paso (opcional)</span><input data-xf="paso" data-id="${it.id}" inputmode="numeric" value="${esc(it.paso)}" placeholder="1, 2, 3…"></label>`:''}
 </div>
 <div class="row" style="margin-top:8px"><span class="stt sm" role="status">${it.st==='error'?`<span class="pc">${esc(it.err)}</span>`:''}</span><button class="x sm" data-xa="qdel" data-id="${it.id}" ${X.busy?'disabled':''} aria-label="Quitar ${esc(it.name)} de la lista">Quitar</button></div></div></li>`;
}
function vSubir(){
 const a=A(),W=a.canW&&a.assets;
 if(!W)return `<h1>Subir y armar</h1><div class="empty">Tu usuario es de solo lectura. Pide a la persona administradora que te dé permiso de editor para subir archivos.</div>`;
 const d=X.def||(X.def={etapa:'',queso:'',orig:'Observado en planta'});
 const S=srcList(),fil=S.filter(f=>!X.fil.etapa||f.etapas===X.fil.etapa);
 return `<h1>Subir y armar</h1>
 <section aria-labelledby="h-up"><h2 id="h-up">1. Sube tu material</h2>
 <div class="dz" id="dz"><div style="font-size:2.2rem" aria-hidden="true">⇪</div><div class="big2">Arrastra aquí tus archivos</div><p class="mut">Fotos, PDF, Word y notas de texto. Puedes soltar varios a la vez. Cada archivo puede pesar hasta 4 MB (las fotos se reducen solas).</p>
 <div class="row" style="justify-content:center"><button class="p" data-xa="pick">Elegir archivos</button><button data-xa="cam">📷 Tomar foto</button><button data-xa="note">📝 Escribir una nota</button></div>
 <input id="xf" type="file" multiple accept="image/*,.pdf,.doc,.docx,.txt,.md,.csv,.xlsx" hidden><input id="xcam" type="file" accept="image/*" capture="environment" hidden></div>
 ${X.q.length?`<div class="bulk"><b>Aplicar a todos los archivos de la lista</b><div class="tg row" style="margin-top:6px;align-items:end">
   <label style="margin:0;flex:1 1 180px"><span class="sm">Etapa</span><select data-xd="etapa">${opt(etOpts(),d.etapa,'Elegir etapa…')}</select></label>
   <label style="margin:0;flex:1 1 160px"><span class="sm">Producto</span><select data-xd="queso">${opt(qOpts(),d.queso,'No sé / ninguno')}</select></label>
   <label style="margin:0;flex:1 1 180px"><span class="sm">Origen</span><select data-xd="orig">${opt(ORIGS.map(o=>[o,o]),d.orig)}</select></label>
   <button data-xa="applyall">Aplicar a todos</button></div></div>
  <ul class="q" aria-label="Archivos por subir">${X.q.map(qItem).join('')}</ul>
  <div class="row"><button class="p" data-xa="upload" ${X.busy?'disabled':''}>${X.busy?'Subiendo…':'Subir '+X.q.length+' archivo'+(X.q.length>1?'s':'')}</button><button data-xa="clear" ${X.busy?'disabled':''}>Vaciar lista</button></div>`:''}
 </section>
 <section aria-labelledby="h-gen"><h2 id="h-gen">2. Arma el borrador del manual</h2>${genPanel(S)}</section>
 <section aria-labelledby="h-src"><div class="row" style="justify-content:space-between"><h2 id="h-src" style="margin:0">Lo que ya subiste (${fil.length})</h2><label style="margin:0;min-width:220px"><span class="sr">Filtrar por etapa</span><select data-xs="etapa">${opt(etOpts(),X.fil.etapa,'Todas las etapas')}</select></label></div>
 ${fil.length?fil.map(srcRow).join(''):'<div class="empty" style="margin-top:12px">Todavía no hay archivos. Arrastra los primeros arriba.</div>'}</section>`;
}
function srcRow(f){
 const th=f.mime&&f.mime.startsWith('image/')&&f.blob?`<img src="${esc(blobUrl(f.blob))}" alt="${esc(f.desc||f.titulo)}" loading="lazy">`:(f.rol==='nota'?'📝':'📄');
 const a=A();
 return `<div class="src"><div class="th">${th}</div><div><b>${esc(f.id)}</b> · ${esc(f.titulo||f.archivo)}<br><span class="chip">${esc(f.etapas?f.etapas+' · '+a.etName(f.etapas):'Sin etapa')}</span> <span class="chip">${esc(f.quesos?a.qName(f.quesos):'Sin producto')}</span> <span class="chip">${esc(rolName(f.rol))}</span> <span class="chip ${f.orig==='Autorizado'?'st-Aprobado':'st-Borrador'}">${esc(f.orig||'Sin clasificar')}</span> ${f.nchars?`<span class="chip">Texto leído: ${f.nchars} caracteres</span>`:(f.sinTexto?'<span class="chip pc">No se pudo leer el texto</span>':'')}</div>
 <div class="ac2 row">${f.blob?`<a class="sm" href="${esc(blobUrl(f.blob))}" target="_blank" rel="noopener">Abrir</a>`:''}${f.nchars?`<button class="sm" data-xa="vtxt" data-id="${esc(f.id)}">Ver texto leído</button>`:''}<button class="sm" data-xa="etq" data-id="${esc(f.id)}">Etiquetas</button><button class="sm x" data-xa="fdel" data-id="${esc(f.id)}" aria-label="Quitar ${esc(f.id)}">Quitar</button></div></div></div>`;
}
function matching(g){
 const S=srcList();
 return S.filter(f=>f.etapas===g.etapa&&f.estado!=='obsoleto'&&(!g.quesos.length||!f.quesos||f.quesos==='TOD'||g.quesos.includes(f.quesos)));
}
function genPanel(S){
 const g=X.gen,a=A();
 const ms=g.etapa?matching(g):[];
 const cnt=r=>ms.filter(f=>f.rol===r).length;
 return `<div class="gen"><p style="margin-top:0">Elige la etapa y la app arma un <b>borrador</b> con todas sus secciones usando lo que subiste. Lo que no encuentre queda marcado como <span class="pc">[PENDIENTE DE VALIDACIÓN]</span> y nada se aprueba solo.</p>
 <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr))">
  <label>Etapa *<select data-xg="etapa">${opt(etOpts(),g.etapa,'Elegir etapa…')}</select></label>
  <label>Tipo de documento<select data-xg="tipo">${opt(a.TIPOS,g.tipo)}</select></label>
  <label style="grid-column:1/-1">Título del documento<input data-xg="titulo" value="${esc(g.titulo)}" placeholder="Ej.: Carga de materia prima en la mezcladora"></label></div>
 <fieldset style="margin-top:12px"><legend>Productos a los que aplica</legend><div class="row">${[...a.quesos(),{id:'TOD',nombre:'Todos'}].map(q=>`<label class="ck"><input type="checkbox" data-xq="${esc(q.id)}" ${g.quesos.includes(q.id)?'checked':''}> ${esc(q.nombre)}</label>`).join('')}</div></fieldset>
 <label class="ck"><input type="checkbox" data-xg="nl" ${g.nl?'checked':''}> Es una estación de la nueva línea (prioridad)</label>
 ${g.etapa?`<div class="sum" aria-live="polite"><span>${ms.length} archivo${ms.length===1?'':'s'} de esta etapa</span><span>${cnt('paso')} foto${cnt('paso')===1?'':'s'} de pasos</span><span>${cnt('manual')+cnt('nota')} documento${cnt('manual')+cnt('nota')===1?'':'s'}/nota${cnt('manual')+cnt('nota')===1?'':'s'}</span><span>${cnt('diagrama')} diagrama${cnt('diagrama')===1?'':'s'}</span></div>`:''}
 <div class="row"><button class="p" data-xa="gen" ${g.etapa&&g.titulo.trim()?'':'disabled'}>Armar borrador</button>${g.etapa&&!g.titulo.trim()?'<span class="sm mut">Escribe el título para continuar.</span>':''}${!g.etapa?'<span class="sm mut">Elige una etapa para continuar.</span>':''}</div>
 <p class="sm mut" style="margin-bottom:0">Quedará en estado Borrador v0. Después lo revisas en el editor, lo validas con el operador y recién ahí se envía a revisión.</p></div>`;
}

/* ---------- motor de armado (sin IA) ---------- */
const HD=[['objetivo',/^objetivo/],['alcance',/^alcance/],['responsabilidades',/^responsab/],['definiciones',/^(definicion|abreviatura|glosario)/],['previas',/^(condiciones previas|antes de|requisitos)/],['descripcion',/^descripci/],['componentes',/^(componentes|partes)/],['epp',/^(epp\b|elementos de protecci|protecci[oó]n personal)/],['detencion',/^(procedimiento de (detenci|parada)|detenci|parada|apagado)/],['parametros',/^(par[aá]metros|condiciones de operaci|variables)/],['controles',/^(puntos? de control|controles?\b|verificaci)/],['advertencias',/^(advertencias?|seguridad|riesgos?|precauciones|medidas de seguridad)/],['limpieza',/^(limpieza|sanitizaci|higiene)/],['fallas',/^(fallas?|problemas?|soluci[oó]n de|qu[eé] hacer si)/],['registros',/^(registros?|formatos?)/],['referencias',/^(referencias?|bibliograf|normativa|manual del fabricante)/],['pasos',/^(procedimiento|paso a paso|pasos|instrucciones|operaci[oó]n|secuencia|desarrollo)/]];
function headOf(line){
 const t=line.trim();if(!t||t.length>70||/[.;]$/.test(t))return null;
 const core=t.replace(/^(\d+(\.\d+)*[.)]?|[ivx]+\.)\s*/i,'').replace(/:$/,'').toLowerCase();if(core.length>48)return null;
 for(const [id,re] of HD)if(re.test(core))return id;return null;
}
const UNIT='(?:°\\s?C|º\\s?C|°\\s?B[eé]|%|min(?:utos?)?|h(?:oras?)?|seg(?:undos?)?|kg|ml|lt|litros?|bar|psi|rpm|mm|cm|g|l)';
const VAL=new RegExp('(?<![\\w.,])-?\\d{1,4}(?:[.,]\\d{1,2})?(?:\\s?(?:a|-|–)\\s?-?\\d{1,4}(?:[.,]\\d{1,2})?)?\\s?'+UNIT+'(?![\\wáéíóúñ])','i');
const PHV=/\bpH\s*[:=]?\s*\d+(?:[.,]\d+)?/i;
const KEY=/temperatura|tiempo|presi[oó]n|dosis|concentraci|acidez|caudal|velocidad|humedad|duraci|\bph\b|b[eé]|salmuera|cuajo|fermento|cloruro|peso|volumen|grasa/i;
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
 doc.titulo=g.titulo.trim();doc.quesos=g.quesos.slice();doc.nuevaLinea=!!g.nl;
 const ord=[...srcs].sort((x,y)=>x.id.localeCompare(y.id));
 const sec={},secSrc={},pend=[],noText=[],params=[],stepsT=[],seenParam=new Set();
 const origOf=f=>f.orig==='Autorizado'?'Autorizado':'Observado en planta';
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
  const all=t.split(/\r?\n/);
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
  doc.sec[id]={t:parts.join('\n\n'),origen:ors.every(o=>o==='Autorizado')?'Autorizado':'Observado en planta',fuente:[...m.keys()].join(', ')};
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
 const obs=ord.filter(f=>origOf(f)!=='Autorizado').map(f=>f.id);
 if(obs.length)pend.push(`Fuentes marcadas como «Observado en planta» (${obs.join(', ')}): validar con jefatura para dejarlas «Autorizado» antes de aprobar.`);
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
 const a=A(),g=X.gen;if(!g.etapa||!g.titulo.trim())return;
 const ms=matching(g);
 if(!ms.length){modalNote('No hay material de esta etapa','<p>Todavía no subiste archivos para esta etapa'+(g.quesos.length?' y estos productos':'')+'. Puedes armar igual un borrador vacío con todas las secciones, pero todo quedará pendiente.</p><div class="row"><button class="p" data-xa="gen-empty">Armar borrador vacío</button><button data-act="cerrar" data-m="#modal">Volver</button></div>');return}
 await createFrom(ms);
}
async function createFrom(ms){
 const a=A(),g=X.gen;
 try{
  const texts=await loadTexts();
  const {doc,stats}=buildDraft(g,ms,texts);
  const code=(a.codeFor||a.nextCode)(g.etapa,g.tipo||'POEV');
  doc.actualizado=a.today();
  if(!await a.write('poev/'+code,doc))return;
  a.closeModal();
  a.EVT('doc_nuevo',{codigo:code,...doc});
  a.toast(`Borrador ${code} listo: ${stats.pasos} pasos, ${stats.params} parámetros por confirmar, ${stats.pend} avisos`);
  X.gen={etapa:g.etapa,tipo:g.tipo,titulo:'',quesos:[],nl:false};
  location.hash='poev-'+code.toLowerCase();
 }catch(e){a.toast('No se pudo armar el borrador: '+(e.message||e))}
}
function modalNote(t,body){A().modal(t,body)}

/* ---------- eventos ---------- */
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-xa]');if(!b)return;const k=b.dataset.xa,a=A(),id=b.dataset.id;
 if(k==='help-off'||k==='help-on'){try{localStorage.setItem('poev.help',k==='help-on'?'1':'0')}catch(x){}a.render();return}
 if(k==='pick'){$('#xf').click();return}
 if(k==='cam'){$('#xcam').click();return}
 if(k==='qdel'){const it=X.q.find(i=>i.id==id);if(it&&it.url)URL.revokeObjectURL(it.url);X.q=X.q.filter(i=>i.id!=id);a.render();return}
 if(k==='clear'){X.q.forEach(i=>i.url&&URL.revokeObjectURL(i.url));X.q=[];a.render();return}
 if(k==='applyall'){const d=X.def;X.q.forEach(i=>{if(i.st!=='ok'){if(d.etapa)i.etapa=d.etapa;if(d.queso)i.queso=d.queso;i.orig=d.orig}});a.render();return}
 if(k==='upload'){uploadAll();return}
 if(k==='gen'){generate();return}
 if(k==='gen-empty'){createFrom([]);return}
 if(k==='note'){
  const n=X.note;a.modal('Escribir una nota','<p class="sm mut">Sirve para entrevistas o datos que alguien te dicta. Si usas títulos como «Objetivo:», «Procedimiento:» o «Parámetros:» y pasos numerados (1. 2. 3.), el borrador se arma mejor.</p><label for="nt">Texto</label><textarea id="nt" style="min-height:180px"></textarea><label for="ne">Etapa *</label><select id="ne">'+opt(etOpts(),n.etapa,'Elegir etapa…')+'</select><label for="nq">Producto</label><select id="nq">'+opt(qOpts(),n.queso,'No sé / ninguno')+'</select><label for="no">Origen</label><select id="no">'+opt(ORIGS.map(o=>[o,o]),n.orig)+'</select><label for="nd">Título corto</label><input id="nd" placeholder="Ej.: Entrevista a operador de tina"><p class="row"><button class="p" data-xa="note-ok">Guardar nota</button></p>');
  return;
 }
 if(k==='note-ok'){
  const t=a.val('nt'),et=a.val('ne');if(!t){a.toast('Escribe el texto');return}if(!et){a.toast('Elige la etapa');return}
  const code=nextCode(),orig=a.val('no');
  X.note={t:'',etapa:et,queso:a.val('nq'),orig};
  if(await a.write('fuentes/'+code,{titulo:a.val('nd')||'Nota '+code,tipo:'Nota o entrevista',por:'',fecha:a.today(),etapas:et,quesos:a.val('nq'),poev:'',estado:orig==='Autorizado'?'vigente':'por revisar',vacios:'',archivo:'',rol:'nota',orig,blob:'',mime:'text/plain',desc:'',paso:'',nchars:Math.min(t.length,60000)})&&await a.write('textos/'+code,{texto:t.slice(0,60000)})){X.texts=null;a.closeModal();a.toast('Nota guardada como '+code)}
  return;
 }
 if(k==='vtxt'){const T=await loadTexts();a.modal('Texto leído de '+id,`<p class="sm mut">Así lo leyó la app. Si faltan partes (tablas, imágenes), cópialas a mano en el documento.</p><pre class="txt">${esc((T[id]||{}).texto||'(vacío)')}</pre>`);return}
 if(k==='etq'){const f=a.S().fuentes[id];if(!f)return;a.modal('Etiquetas de '+id,`<label for="te">Etapa</label><select id="te">${opt(etOpts(),f.etapas,'Elegir etapa…')}</select><label for="tq">Producto</label><select id="tq">${opt(qOpts(),f.quesos,'No sé / ninguno')}</select><label for="tr">Qué es</label><select id="tr">${opt(ROLES,f.rol)}</select><label for="to">Origen</label><select id="to">${opt(ORIGS.map(o=>[o,o]),f.orig)}</select><label for="td">Descripción</label><input id="td" value="${esc(f.desc||'')}"><label for="tp">N.º de paso</label><input id="tp" inputmode="numeric" value="${esc(f.paso||'')}"><p class="row"><button class="p" data-xa="etq-ok" data-id="${esc(id)}">Guardar</button></p>`);return}
 if(k==='etq-ok'){const o=a.val('to');if(await a.write('fuentes/'+id,{etapas:a.val('te'),quesos:a.val('tq'),rol:a.val('tr'),orig:o,estado:o==='Autorizado'?'vigente':'por revisar',desc:a.val('td'),paso:a.val('tp'),tipo:rolName(a.val('tr'))},true)){a.closeModal();a.toast('Etiquetas guardadas')}return}
 if(k==='fdel'){a.modal('¿Quitar '+id+'?','<p>La fuente deja de usarse en los borradores nuevos. Los manuales que ya la citan no cambian.</p><p class="row"><button class="d" data-xa="fdel-ok" data-id="'+esc(id)+'">Sí, quitar</button><button data-act="cerrar" data-m="#modal">No</button></p>');return}
 if(k==='fdel-ok'){if(await a.del('fuentes/'+id)){await a.del('textos/'+id);X.texts=null;a.closeModal();a.toast('Fuente quitada')}return}
});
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
 if(t.dataset.xq){const s=new Set(X.gen.quesos);t.checked?s.add(t.dataset.xq):s.delete(t.dataset.xq);X.gen.quesos=[...s];a.render();return}
});
document.addEventListener('input',e=>{const t=e.target;if(t.dataset.xf==='desc'||t.dataset.xf==='paso'){const it=X.q.find(i=>i.id==t.dataset.id);if(it)it[t.dataset.xf]=t.value}if(t.dataset.xg==='titulo'){X.gen.titulo=t.value;const b=document.querySelector('[data-xa=gen]');if(b)b.disabled=!(X.gen.etapa&&t.value.trim())}});
['dragenter','dragover'].forEach(n=>document.addEventListener(n,e=>{const z=e.target.closest&&e.target.closest('#dz');if(z){e.preventDefault();z.classList.add('over')}else if(e.dataTransfer&&[...(e.dataTransfer.types||[])].includes('Files'))e.preventDefault()}));
document.addEventListener('dragleave',e=>{const z=e.target.closest&&e.target.closest('#dz');if(z&&!z.contains(e.relatedTarget))z.classList.remove('over')});
document.addEventListener('drop',e=>{const dt=e.dataTransfer;if(!dt||!dt.files||!dt.files.length)return;e.preventDefault();const z=$('#dz');if(z)z.classList.remove('over');if(location.hash!=='#subir'){location.hash='subir'}addFiles([...dt.files])});
window.XV=Object.assign(window.XV||{},{subir:vSubir});

/* ---------- accesibilidad ---------- */
function setupAcc(){
 const box=$('#acc');if(!box)return;
 const FS=['100%','112%','125%'],get=k=>{try{return localStorage.getItem(k)}catch(e){return null}},set=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}};
 const draw=()=>{const fs=get('poev.fs')||'100%',th=get('poev.th')||'auto';box.innerHTML=`<button class="sm" data-xa2="fs" aria-label="Cambiar tamaño del texto. Ahora ${fs}" title="Tamaño del texto">Aa</button><button class="sm" data-xa2="th" aria-label="Cambiar tema de color. Ahora ${th==='auto'?'automático':th==='light'?'claro':'oscuro'}" title="Tema">${th==='dark'?'🌙':th==='light'?'☀️':'<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" style="vertical-align:-3px"><circle cx="8" cy="8" r="6.3" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M8 1.7a6.3 6.3 0 0 1 0 12.6z" fill="currentColor"/></svg>'}</button>`};
 box.addEventListener('click',e=>{const b=e.target.closest('[data-xa2]');if(!b)return;const r=document.documentElement;
  if(b.dataset.xa2==='fs'){const n=FS[(FS.indexOf(get('poev.fs')||'100%')+1)%FS.length];set('poev.fs',n);r.style.setProperty('--fs',n)}
  else{const n={auto:'light',light:'dark',dark:'auto'}[get('poev.th')||'auto'];set('poev.th',n);if(n==='auto')delete r.dataset.theme;else r.dataset.theme=n}
  draw();say(b.dataset.xa2==='fs'?'Tamaño de texto '+(get('poev.fs')||'100%'):'Tema '+(get('poev.th')||'auto'));const nb=box.querySelector('[data-xa2='+b.dataset.xa2+']');if(nb)nb.focus()});
 draw();
}
function say(t){const s=$('#sr');if(s){s.textContent='';setTimeout(()=>s.textContent=t,30)}}
addEventListener('hashchange',()=>setTimeout(()=>{const m=$('#main');if(m){m.focus({preventScroll:true});say(document.title)}},60));
/* foco dentro de los cuadros de diálogo */
let lastFocus=null;
new MutationObserver(()=>{
 const md=$('#modal2')&&$('#modal2').firstChild?$('#modal2'):$('#modal');const box=md&&md.querySelector('.box');
 if(box&&!box.dataset.ft){box.dataset.ft='1';box.tabIndex=-1;if(!lastFocus)lastFocus=document.activeElement;setTimeout(()=>{const f=box.querySelector('input:not([type=hidden]),select,textarea')||box.querySelector('button');(f||box).focus()},30)}
 if(!$('#modal').firstChild&&!$('#modal2').firstChild&&lastFocus){const l=lastFocus;lastFocus=null;if(document.contains(l))l.focus()}
}).observe(document.documentElement,{childList:true,subtree:true});
document.addEventListener('keydown',e=>{
 if(e.key!=='Tab')return;const md=$('#modal2')&&$('#modal2').firstChild?$('#modal2'):$('#modal'),box=md&&md.querySelector('.box');if(!box)return;
 const f=[...box.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]):not([type=hidden]),select:not([disabled]),textarea:not([disabled])')].filter(x=>x.offsetParent);if(!f.length)return;
 const a=f[0],z=f[f.length-1];if(e.shiftKey&&document.activeElement===a){e.preventDefault();z.focus()}else if(!e.shiftKey&&document.activeElement===z){e.preventDefault();a.focus()}
});
document.addEventListener('DOMContentLoaded',setupAcc);
window.XTRA={readText,shrink,rolName};
})();
