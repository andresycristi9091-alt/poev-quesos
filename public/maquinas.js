/* Máquinas: una ficha por máquina con sus manuales y diagramas, lo que se observa en planta en tiempo real,
   el cruce entre ambos (qué coincide, qué es distinto, qué falta) y el manual final con su diagrama de flujo.
   La lógica del cruce está en cruce.js; aquí solo las pantallas. */
(function(){
const A=()=>window.APP,K=()=>window.CRUCE,esc=window.escapeHTML,$=s=>document.querySelector(s);
const M={tab:{},texts:null,loading:false,busy:'',lastF:0,form:null,ver:{}};
const SV=p=>'<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+p+'</svg>';
const ICF=SV('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/>'),ICN=SV('<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>');
const icObs=t=>NAVEG.icono(t.ic)||t.ic; // el tipo de observación trae el nombre del icono; el texto de un manual, su dibujo
const TABS=[['docs','1. Manuales'],['planta','2. En planta'],['cruce','3. Comparar'],['final','4. Manual final'],['mant','Mantención']];
const tabT=(k,t)=>k==='planta'?'2. En '+T('lugar'):t; // la palabra del lugar sale del vocabulario del rubro
const S=()=>A().S();
const lista=()=>Object.entries(S().maquinas||{}).filter(([id])=>id[0]!=='_').map(([id,m])=>({...m,id})).sort((a,b)=>String(a.nombre||'').localeCompare(String(b.nombre||''),'es'));
const getM=id=>{const m=id&&id[0]!=='_'&&(S().maquinas||{})[id];return m?{...m,id,obs:Array.isArray(m.obs)?m.obs:[],fuentes:Array.isArray(m.fuentes)?m.fuentes:[]}:null};
/* Guardar en una ficha sin pisar lo que otra persona guardó mientras tanto. Se envía la versión que se tenía abierta;
   si alguien guardó después, se trae la ficha actual y el cambio se vuelve a calcular sobre ella (hasta 3 intentos).
   «cambio» recibe la ficha vigente y devuelve lo que se guarda, o null si ya no corresponde. */
async function guardarM(id,cambio){
 const a=A(),ruta='maquinas/'+id;
 for(let i=0;i<3;i++){
  const m=id===BANDEJA?{items:bandeja()}:getM(id);if(!m)return false;
  const patch=cambio(m);if(!patch)return false;
  const v=a.db&&a.db.ver?a.db.ver(ruta):0;
  const r=await a.write(ruta,patch,true,v?{base:v,onConflict:()=>'otra'}:undefined);
  if(r!=='otra')return r;
  if(!a.db.comprobar||!await a.db.comprobar())break;
 }
 a.toast('Otra persona está guardando en esta ficha. Espera un momento y vuelve a intentar: lo escrito no se perdió.');return false;
}
const agregar=(d,x)=>{let n=d.obs.reduce((p,o)=>Math.max(p,+o.n||0),0);const patch={actualizado:A().today()};
 if(x.obs.length)patch.obs=[...d.obs,...x.obs.map(o=>({...o,n:++n}))];if(x.fuentes.length)patch.fuentes=[...new Set([...d.fuentes,...x.fuentes])];return patch};
const fuentesDe=m=>m.fuentes.filter(f=>S().fuentes[f]).map(f=>({id:f,...S().fuentes[f]}));
const hora=ts=>{try{return new Date(ts).toLocaleString(Region.idioma(),{timeZone:Region.zona(),dateStyle:'short',timeStyle:'short'})}catch(e){return ''}};
const opt=(list,sel,first)=>(first!=null?`<option value="">${esc(first)}</option>`:'')+list.map(([v,t])=>`<option value="${esc(v)}" ${sel===v?'selected':''}>${esc(t)}</option>`).join('');
const etOpts=()=>A().etapas().map(e=>[e.id,e.id+' · '+e.nombre]);
const slug=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toUpperCase().replace(/[^A-Z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,24)||'MAQ';
const tipoManual=()=>{const t=A().tiposL();return (t.find(x=>x[0]==='MAQ')||t.find(x=>/maquin|equipo/i.test(x[1]))||t[0]||['POEV'])[0]};

/* ---------- textos leídos de los manuales (se cargan una vez) ---------- */
async function cargarTextos(){
 if(M.texts||M.loading)return;M.loading=true;
 try{const s=await A().db.collection('textos').get(),o={};s.docs.forEach(d=>o[d.id]=d.data());M.texts=o}catch(e){M.texts={}}
 M.loading=false;A().render();
}
function analisis(m){
 const fs=fuentesDe(m),TX=M.texts||{};
 const key=fs.map(f=>f.id+':'+((TX[f.id]||{}).texto||'').length).join('|');
 if(M.ver[m.id]&&M.ver[m.id].key===key)return M.ver[m.id].an;
 const an=K().analizar(fs.map(f=>({id:f.id,titulo:f.titulo,texto:(TX[f.id]||{}).texto||'',orig:f.orig})));
 M.ver[m.id]={key,an};return an;
}
const pct=cov=>{const v=cov.filter(c=>c.estado!=='na');return v.length?Math.round(v.filter(c=>c.estado==='cubierto').length/v.length*100):0};

/* ---------- lista de máquinas ---------- */
function vMaquinas(){
 const a=A(),L=lista();if(!M.texts)cargarTextos();
 const card=m=>{const x=getM(m.id),cov=K().cobertura(x,analisis(x)),p=pct(cov),fal=cov.filter(c=>c.estado==='vacio'||c.estado==='soloPlanta').length;
  return`<a class="card mqc" data-buscar="${esc([m.id,m.nombre,m.marca,m.modelo,m.serie,m.ubicacion,m.etapa,m.etapa?a.etName(m.etapa):''].join(' '))}" href="#maquina-${encodeURIComponent(m.id)}"><div class="row" style="justify-content:space-between;align-items:flex-start"><h3 class="k-nombre">${NAVEG.icono("maquinas")}${esc(m.nombre||m.id)}</h3><span class="chip">Manual · ${p}%</span></div>
  <p class="sm mut" style="margin:6px 0">${esc([m.marca,m.modelo].filter(Boolean).join(' · ')||'Sin marca ni modelo')}${m.etapa?' · '+esc(m.etapa+' '+a.etName(m.etapa)):''}</p>
  <div class="bar lt"><span style="width:${p}%;background:var(--ok)"></span></div>
  <p class="sm" style="margin:8px 0 0">${x.fuentes.length} ${x.fuentes.length===1?'archivo':'archivos'} · ${x.obs.length} ${x.obs.length===1?'observación':'observaciones'}${fal?` · <b class="pc">${fal} ${fal===1?'tema':'temas'} sin cubrir</b>`:''}</p></a>`};
 return`<div class="pgh k-maquinas"><h1>${esc(T('Equipos'))}</h1>${a.canW&&L.length?`<div class="row">${L.some(m=>(getM(m.id).obs||[]).length)?'<button data-mq="xall">Planilla de todas</button>':''}${L.length?'<button data-mq="nueva">+ Agregar una máquina</button><button class="p" data-mq="anotar" data-id="">Anotar (texto o fotos)</button>':''}</div>`:''}</div>
 ${tBandeja()}
 ${L.length?`${a.buscadorLista('Máquina, marca o modelo')}<div class="grid">${L.map(card).join('')}</div>`:a.canW?NAVEG.inicioModulo('maquinas','Crea la primera ficha de equipo',
 'Empieza con el nombre de la máquina. Después podrás conectar sus manuales con lo que observes en planta.',
 '<button class="p" data-mq="nueva">+ '+esc(T('equipo.nuevo'))+'</button><button data-mq="anotar" data-id="">Anotar texto o fotos</button>',
 [['Identifica el equipo','Nombre y, si los conoces, marca, modelo y ubicación.'],['Registra lo observado','Adjunta el manual, fotos y notas del operador.'],['Revisa el borrador','Compara las fuentes y resuelve lo que falta antes de aprobar.']]):
 '<div class="empty">Todavía no hay máquinas. El equipo de edición puede agregar la primera ficha.</div>'}`;
}

function formMaquina(m){
 const edita=!!m;m=m||{};
 return`<div class="k-form">${edita?'':'<p class="k-aviso">Solo el nombre es obligatorio. Podrás completar la ficha en cualquier momento.</p>'}<label for="mqn">Nombre de la máquina *</label><input id="mqn" required value="${esc(m.nombre||'')}" placeholder="Ej.: Envasadora de bolsas 1" autocomplete="off">
 <label for="mqe">Etapa del proceso (opcional)</label><select id="mqe" aria-describedby="mqeh">${opt(etOpts(),m.etapa||'','Elegir después…')}</select>
 <p class="sm mut" id="mqeh">El manual aparecerá junto a los documentos de la etapa que elijas.</p>
 <label for="mqf">Para qué sirve (opcional)</label><textarea id="mqf" placeholder="Ej.: ${esc(T('ej.funcion'))}">${esc(m.funcion||'')}</textarea>
 <details class="more mq-tecnica" ${edita?'open':''}><summary>Datos técnicos opcionales</summary>
 <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr))">
 <label>Marca<input id="mqm" value="${esc(m.marca||'')}" placeholder="Ej.: Tetra Pak"></label>
 <label>Modelo<input id="mqo" value="${esc(m.modelo||'')}" placeholder="Ej.: A3/Flex"></label>
 <label>N.º de serie<input id="mqs" value="${esc(m.serie||'')}"></label>
 <label>Ubicación / línea<input id="mqu" value="${esc(m.ubicacion||'')}" placeholder="Ej.: Sala de envasado, línea 2"></label></div>
 </details></div>`;
}
const leerForm=()=>{const a=A();return{nombre:a.val('mqn'),marca:a.val('mqm'),modelo:a.val('mqo'),serie:a.val('mqs'),ubicacion:a.val('mqu'),etapa:a.val('mqe'),funcion:a.val('mqf')}};

/* ---------- ficha de una máquina ---------- */
function vMaquina(id){
 const a=A(),m=getM(id);
 if(!m)return`<p><a href="${esc(a.volverLista('maquinas'))}">← ${esc(T('Equipos'))}</a></p><div class="empty">Esta máquina no existe o fue borrada.</div>`;
 if(!M.texts)cargarTextos();
 const an=analisis(m),cov=K().cobertura(m,an),p=pct(cov);
 const tab=M.tab[id]||(m.fuentes.length||m.obs.length?'planta':'docs');
 const body={docs:tDocs,planta:tPlanta,cruce:tCruce,final:tFinal,mant:x=>window.MANT?window.MANT.tab(x):''}[tab](m,an,cov);
 return`<p class="sm"><a href="${esc(a.volverLista('maquinas'))}">← ${esc(T('Equipos'))}</a></p>
 <div class="pgh"><div><h1 style="margin:0">${esc(m.nombre||id)}</h1>
 <p class="mut" style="margin:4px 0">${esc([m.marca,m.modelo,m.serie&&'serie '+m.serie,m.ubicacion].filter(Boolean).join(' · ')||'Sin datos de marca y modelo')}${m.etapa?' · Etapa '+esc(m.etapa+' '+a.etName(m.etapa)):''}</p></div>
 <div class="row k-editar"><button class="sm" data-mq="sacar" data-id="${esc(id)}">Exportar</button>${a.canW?`<button class="sm" data-mq="editar" data-id="${esc(id)}">Editar datos</button>`:''}</div></div>
 <section class="k-equipo" aria-label="Estado del manual">
 <div class="k-progreso"><div class="k-aro" style="--avance:${p}%"><b>${p}%</b></div><div><b>Cobertura del manual</b><p>Archivos · ${m.fuentes.length} &nbsp; Observaciones · ${m.obs.length}</p></div></div>
 ${siguiente(m,an,tab)}</section>
 <input id="mqfile" type="file" multiple accept="image/*,.pdf,.doc,.docx,.txt,.md,.csv" hidden><input id="mqcam" type="file" accept="image/*" capture="environment" hidden>
 ${M.busy?`<p class="banner" role="status">${esc(M.busy)}</p>`:''}
 <nav class="mqtabs" role="tablist" aria-label="Partes de la ficha">${TABS.map(([k,t])=>`<button role="tab" aria-selected="${k===tab}" class="${k===tab?'on':''}" data-mq="tab" data-id="${esc(id)}" data-v="${k}">${esc(tabT(k,t))}</button>`).join('')}</nav>
 <div class="mqbody">${body}</div>
 ${a.canW?`<details class="k-admin"><summary>Administrar máquina</summary><button class="sm x" data-mq="borrar" data-id="${esc(id)}">Borrar máquina</button></details>`:''}`;
}

/* 1. manuales y diagramas */
function tDocs(m,an){
 const a=A(),fs=fuentesDe(m),TX=M.texts||{};
 const q=encodeURIComponent(['manual',m.marca,m.modelo||m.nombre,'pdf'].filter(Boolean).join(' '));
 const libres=Object.entries(S().fuentes).filter(([fid,f])=>!m.fuentes.includes(fid)&&(f.blob||f.rol)).sort((x,y)=>y[0].localeCompare(x[0]));
 const fila=f=>{const img=f.mime&&f.mime.startsWith('image/')&&f.blob;
  return`<div class="src"><div class="th">${img?`<img src="${esc(a.img(f.blob))}" alt="${esc(f.titulo||f.id)}" loading="lazy">`:(f.rol==='nota'?ICN:ICF)}</div><div><b>${esc(f.id)}</b> · ${esc(f.titulo||f.archivo||'')}<br>
  ${a.canW?`<select class="sm" data-mqf="rol" data-id="${esc(m.id)}" data-f="${esc(f.id)}" aria-label="Qué es ${esc(f.id)}">${opt([['manual','Manual o instructivo'],['diagrama','Diagrama de flujo antiguo'],['equipo','Foto de la máquina o placa'],['nota','Nota o entrevista']],f.rol)}</select>
  <select class="sm" data-mqf="orig" data-id="${esc(m.id)}" data-f="${esc(f.id)}" aria-label="Origen de ${esc(f.id)}">${opt([[Origen.AUT,'Oficial (fabricante o empresa)'],[Origen.OBS,'Hecho en '+T('lugar')+', por validar']],Origen.clave(f.orig)||Origen.OBS)}</select>`:`<span class="chip">${esc(f.tipo||f.rol||'')}</span>`}
  ${(TX[f.id]||{}).texto?`<span class="chip">Texto leído: ${((TX[f.id]||{}).texto||'').length} caracteres</span>`:f.sinTexto?'<span class="chip pc">No se pudo leer el texto (¿escaneado?)</span>':''}</div>
  <div class="ac2 row">${f.blob?`<a class="sm" href="${esc(a.img(f.blob))}" target="_blank" rel="noopener">Abrir</a>`:''}${(TX[f.id]||{}).texto?`<button class="sm" data-mq="vtxt" data-f="${esc(f.id)}">Ver texto</button>`:''}${a.canW?`<button class="sm x" data-mq="desv" data-id="${esc(m.id)}" data-f="${esc(f.id)}" aria-label="Quitar ${esc(f.id)} de esta máquina">Quitar</button>`:''}</div></div>`};
 return`${a.canW?`<div class="dz" data-mqdz="${esc(m.id)}"><div style="font-size:2rem" aria-hidden="true">⇪</div><div class="big2">Suelta aquí el manual, el diagrama o la foto de la placa</div>
 <p class="mut">PDF, Word, fotos o texto; varios a la vez (hasta 4 MB cada uno). Se guardan al seleccionar los archivos. El texto se usa para comparar las fuentes.</p>
 <div class="row" style="justify-content:center"><button class="p" data-mq="pick" data-id="${esc(m.id)}">Elegir archivos</button><button data-mq="cam" data-id="${esc(m.id)}">Foto de un diagrama o de la placa</button><button data-mq="pegar" data-id="${esc(m.id)}">Pegar texto de un manual</button></div></div>`:''}
 <div class="card" style="margin:12px 0"><b>¿No tienes el manual?</b><p class="sm mut" style="margin:4px 0 8px">Busca el del fabricante con la marca y el modelo${m.marca||m.modelo?'':' (agrégalos en «Editar datos» para una mejor búsqueda)'}, descárgalo y súbelo aquí. También pídelo a mantención o a bodega técnica.</p>
 <a class="btn" href="https://www.google.com/search?q=${q}" target="_blank" rel="noopener noreferrer">Buscar el manual en internet</a></div>
 <h2>Documentos de esta máquina (${fs.length})</h2>
 ${fs.length?fs.map(fila).join(''):'<div class="empty">Todavía no hay documentos. Sube el manual del fabricante, instructivos internos y los diagramas de flujo antiguos.</div>'}
 ${a.canW&&libres.length?`<details class="more" style="margin-top:12px"><summary>Usar algo que ya subiste en «Subir» (${libres.length})</summary><div style="margin-top:8px">${libres.slice(0,60).map(([fid,f])=>`<label class="ck"><input type="checkbox" data-mqlink="${esc(fid)}"> <b>${esc(fid)}</b> · ${esc(f.titulo||f.archivo||'')} <span class="sm mut">${esc(f.tipo||'')}</span></label>`).join('')}<p><button class="sm p" data-mq="vincular" data-id="${esc(m.id)}">Agregar los marcados</button></p></div></details>`:''}`;
}

/* 2. en planta: anotar rápido, en tiempo real */
function tPlanta(m,an){
 const a=A(),obs=[...m.obs].sort((x,y)=>String(y.ts).localeCompare(String(x.ts)));
 const pasos=m.obs.filter(o=>o.tipo==='paso').sort((x,y)=>(x.orden||1e9)-(y.orden||1e9)||String(x.ts).localeCompare(String(y.ts)));
 const nPaso=o=>pasos.indexOf(o)+1;
 const fila=o=>{const t=K().tipoObs(o.tipo),cz=K().cruzar(an,o);
  const extra=[o.tipo==='paso'?`Paso ${nPaso(o)}`:'',o.codigo?'Código '+o.codigo:'',o.paso&&o.tipo==='error'?'En el paso '+o.paso:'',o.valor?'Valor: '+o.valor:'',o.resultado?'Qué pasa: '+o.resultado:'',o.accion?(o.tipo==='malUso'?'Cómo se volvió: ':o.tipo==='riesgo'?'Cómo evitarlo: ':o.tipo==='control'?'Qué hace: ':'Qué hizo el operador: ')+o.accion:''].filter(Boolean);
  return`<li class="mqo"><div class="ic" aria-hidden="true">${icObs(t)}</div><div class="tx"><div class="sm mut">${esc(t.t)} · ${esc(hora(o.ts))}${o.usr?' · '+esc(o.usr):''} · N.º ${esc(o.n||'')}</div><div>${esc(o.texto)}</div>${extra.length?`<div class="sm">${extra.map(esc).join(' · ')}</div>`:''}
  <div class="row sm" style="margin-top:4px">${chipCruce(cz)}${a.canW?`${o.tipo==='paso'?`<button class="sm" data-mq="sube" data-id="${esc(m.id)}" data-o="${esc(o.id)}" aria-label="Subir el paso">↑</button><button class="sm" data-mq="baja" data-id="${esc(m.id)}" data-o="${esc(o.id)}" aria-label="Bajar el paso">↓</button>`:''}<button class="sm" data-mq="obsed" data-id="${esc(m.id)}" data-o="${esc(o.id)}">Editar</button><button class="sm x" data-mq="obsdel" data-id="${esc(m.id)}" data-o="${esc(o.id)}">Borrar</button>`:''}</div></div>
  ${o.foto?`<a href="${esc(a.img(o.foto))}" target="_blank" rel="noopener" class="ph"><img src="${esc(a.img(o.foto))}" alt="Foto de la observación ${esc(o.n||'')}" loading="lazy"></a>`:''}</li>`};
 return`${a.canW?`<h2 style="margin-top:8px">¿Qué estás viendo?</h2><p class="sm mut">Usa «Anotar texto o fotos» para registrar una observación por línea. Si prefieres un formulario, elige una categoría. Se guardan la hora y tu usuario.</p>
 <div class="mqtipos">${K().TIPOS_OBS.map(t=>`<button data-mq="obs" data-id="${esc(m.id)}" data-tipo="${t.id}"><span aria-hidden="true">${icObs(t)}</span>${esc(t.t)}</button>`).join('')}</div>`:''}
 <h2>Lo anotado (${obs.length})</h2>
 ${obs.length?`<ul class="mqol">${obs.map(fila).join('')}</ul>`:'<div class="empty">Todavía no hay observaciones. Aquí podrás consultar los pasos, las alarmas y las fallas registradas.</div>'}`;
}
function chipCruce(cz){
 const L={coincide:['st-Aprobado','✓ Coincide con el manual'],distinto:['warnc','≠ Distinto al manual'],falta:['pc','✗ No está en el manual'],revisar:['','? Por revisar']}[cz.estado]||['',''];
 return`<span class="chip ${L[0]}" title="${cz.sugerido?'Sugerencia de la app: confírmala en «3. Cruce»':'Confirmado'}">${esc(L[1])}${cz.sugerido&&cz.estado!=='revisar'?' (sugerido)':''}</span>`;
}

/* formulario de una observación, distinto según lo que se vio */
const CAMPOS={
 paso:[['texto','¿Qué hace el operador? (un verbo primero)','Ej.: Presionar el botón verde de partida','ta'],['critico','★ Si se hace mal se pierde la calidad','','chk'],['criterio','Cómo se sabe que quedó bien','Ej.: la luz verde queda fija'],['peligro','⚠ Tiene riesgo para la persona','','chk'],['riesgoTxt','Qué riesgo y cómo evitarlo','Ej.: atrapamiento: no meter la mano con la cinta en marcha'],['punto','✋ Truco del operador','Ej.: esperar 3 s antes de soltar']],
 error:[['codigo','Código o mensaje que muestra la máquina','Ej.: E12, ALARMA 5, «Falta presión de aire»'],['texto','¿Qué pasó?','Ej.: Se detuvo la cinta y sonó la alarma','ta'],['causa','¿Por qué pasó? (si se sabe)','Ej.: bobina de film vacía'],['accion','¿Qué hizo el operador para resolverlo?','Ej.: Cambió la bobina y presionó RESET','ta'],['aviso','¿A quién avisó?','Ej.: Mantención / supervisor'],['paso','¿En qué paso ocurrió? (N.º, opcional)','Ej.: 4']],
 malUso:[['texto','¿Qué botón o acción equivocada?','Ej.: Se apretó STOP en vez de PAUSA','ta'],['resultado','¿Qué pasó en la máquina?','Ej.: Se perdió la bolsa en proceso y pidió reinicio'],['accion','¿Cómo se volvió a la normalidad?','Ej.: Retirar la bolsa, presionar RESET y luego START','ta']],
 control:[['texto','Botón, perilla, pantalla o luz','Ej.: Botón azul RESET','ta'],['accion','¿Qué hace?','Ej.: Borra la alarma después de corregir la falla']],
 dato:[['texto','¿Qué valor o parámetro?','Ej.: Temperatura de sellado','ta'],['valor','Valor que marca','Ej.: 165 °C'],['rango','Rango que se considera normal','Ej.: 160–170 °C'],['critico','★ Es crítico para la calidad','','chk'],['accion','Qué se hace si está fuera de rango','Ej.: Detener y avisar a mantención']],
 riesgo:[['texto','¿Qué riesgo o peligro?','Ej.: Mordazas calientes sin protección','ta'],['accion','¿Cómo se evita?','Ej.: Usar guantes y esperar que enfríe']],
 diferencia:[['texto','¿Qué se hace en planta?','Ej.: El operador no purga el aire antes de partir','ta'],['manualDice','¿Qué dice el manual o el diagrama antiguo?','Ej.: Purgar 30 s antes de partir']],
 nota:[['texto','Nota','','ta']]
};
function obsForm(id,o,tipo){
 const a=A(),t=K().tipoObs(tipo),f=CAMPOS[tipo]||CAMPOS.nota;
 const temas=[['','(según el tipo)'],...K().TEMAS.map(x=>[x.id,x.t])];
 M.form={id,oid:o?o.id:'',tipo,foto:o?o.foto||'':'',o};
 const campo=([k,l,ph,ty])=>ty==='chk'?`<label class="ck"><input type="checkbox" id="mo_${k}" ${o&&o[k]?'checked':''}> ${esc(l)}</label>`
  :ty==='ta'?`<label for="mo_${k}">${esc(l)}</label><textarea id="mo_${k}" rows="2" placeholder="${esc(ph)}">${esc(o?o[k]||'':'')}</textarea>`
  :`<label for="mo_${k}">${esc(l)}</label><input id="mo_${k}" value="${esc(o?o[k]||'':'')}" placeholder="${esc(ph)}" ${k==='paso'?'inputmode="numeric"':''}>`;
 const vuelve=tipo==='error'?`<label for="mo_vuelve">Después de resolverlo, el proceso…</label><select id="mo_vuelve">${opt([['','repite el paso'],['sigue','sigue con el paso siguiente'],['fin','se detiene']],o?o.vuelve||'':'')}</select>`:'';
 const mover=o&&a.canW?`<div class="mqmove"><div><label for="mo_tipo">Es un…</label><select id="mo_tipo">${opt(K().TIPOS_OBS.map(x=>[x.id,x.t]),tipo)}</select></div><div><label for="mo_maq">Máquina</label><select id="mo_maq">${opt(lista().map(m=>[m.id,m.nombre||m.id]),id)}</select></div></div>`:'';
 a.modal((o?'Editar: ':'')+t.t,`<div class="mqform">${mover}${f.map(campo).join('')}${vuelve}
 <div class="row" style="margin-top:10px"><button type="button" data-mq="ofoto">${M.form.foto?'Cambiar foto':'Agregar foto'}</button><span id="mofs" class="sm mut">${M.form.foto?'Foto lista ✓':''}</span></div>
 <details class="more"><summary>Más opciones</summary><label for="mo_tema">Tema del manual</label><select id="mo_tema">${opt(temas,o?o.tema||'':'')}</select></details></div>`,
 `<button class="p" data-mq="osave" data-v="1">Guardar</button>${o?'':'<button data-mq="osave" data-v="2">Guardar y anotar otra</button>'}`);
 a.foco('#'+(f[0][3]==='ta'||!f[0][3]?'mo_'+f[0][0]:'mo_texto'));
}
async function obsSave(otra){
 const a=A(),F=M.form;if(!F)return;const m=getM(F.id);if(!m)return;
 const f=CAMPOS[F.tipo]||CAMPOS.nota,o={};
 for(const [k,,,ty] of f){const e=document.getElementById('mo_'+k);if(e)o[k]=ty==='chk'?e.checked:e.value.trim()}
 const ev=document.getElementById('mo_vuelve');if(ev)o.vuelve=ev.value;
 o.tema=a.val('mo_tema');
 if(!o.texto&&!o.codigo){a.toast('Escribe qué viste');return}
 if(!o.texto)o.texto=o.codigo;
 const dest=F.oid?(a.val('mo_maq')||F.id):F.id;
 if(F.oid&&dest!==F.id&&getM(dest)){const x=m.obs.find(y=>y.id===F.oid);if(!x)return;const dm=getM(dest);
  const nv=limpiar({...x,...o,foto:F.foto,cruce:'',orden:''},F.tipo);
  if(!await guardarM(dest,d=>({obs:[...d.obs,{...nv,n:d.obs.reduce((p,y)=>Math.max(p,+y.n||0),0)+1}],actualizado:a.today()})))return;
  await guardarM(F.id,d=>({obs:d.obs.filter(y=>y.id!==F.oid)}));
  a.toast('Movida a '+(dm.nombre||dest)+' ✓');M.form=null;a.closeModal();a.render();return}
 const nueva=F.oid?null:{id:a.rid(),tipo:F.tipo,ts:new Date().toISOString(),usr:a.me().name||'',foto:F.foto,...o};
 if(!await guardarM(F.id,d=>{
   if(F.oid)return d.obs.some(x=>x.id===F.oid)?{obs:d.obs.map(x=>x.id===F.oid?limpiar({...x,...o,foto:F.foto},F.tipo):x),actualizado:a.today()}:null;
   return{obs:[...d.obs,{...nueva,n:d.obs.reduce((x,y)=>Math.max(x,+y.n||0),0)+1}],actualizado:a.today()}}))return;
 a.toast(F.oid?'Observación actualizada':'Anotado ✓');
 if(otra==='2')obsForm(F.id,null,F.tipo);else{M.form=null;a.closeModal();a.render()}
}

/* 3. cruce */
function tCruce(m,an,cov){
 const a=A(),E=K().ESTADO_TEMA,errs=K().errores(m,an),vac=K().vacios(m,an);
 const sinTexto=fuentesDe(m).filter(f=>f.rol!=='equipo'&&f.rol!=='diagrama'&&!((M.texts||{})[f.id]||{}).texto);
 const cls={cubierto:'st-Aprobado',soloManual:'',soloPlanta:'warnc',vacio:'pc',na:''};
 const fila=c=>`<tr><td><b>${esc(c.t)}</b><div class="sm mut">${esc(c.q)}</div>${c.extractos.length?`<details class="sm"><summary>Lo que dice el manual (${c.manual})</summary>${c.extractos.map(x=>`<blockquote>${esc(x.t)} <span class="chip">${esc(x.f)}</span></blockquote>`).join('')}</details>`:''}</td>
  <td style="text-align:center">${c.manual?c.manual+' párr.':'—'}</td><td style="text-align:center">${c.obs||'—'}</td><td><span class="chip ${cls[c.estado]}" title="${esc(E[c.estado][1])}">${esc(E[c.estado][0])}</span></td>
  <td>${a.canW?`<div class="row"><button class="sm" data-mq="obs" data-id="${esc(m.id)}" data-tipo="${c.id==='errores'?'error':c.id==='malUso'?'malUso':c.id==='controles'?'control':c.id==='parametros'?'dato':c.id==='seguridad'?'riesgo':c.id==='operacion'||c.id==='arranque'?'paso':'nota'}" data-tema="${esc(c.id)}">Anotar</button><button class="sm" data-mq="na" data-id="${esc(m.id)}" data-t="${esc(c.id)}">${c.estado==='na'?'Sí aplica':'No aplica'}</button></div>`:''}</td></tr>`;
 const efila=e=>`<tr><td><b>${esc(e.codigo)}</b></td><td class="sm">${e.manual?esc(e.manual)+` <span class="chip">${esc(e.f)}</span>`:'<span class="pc">No está en el manual</span>'}</td><td style="text-align:center">${e.obs.length||'—'}</td><td class="sm">${e.accion?esc(e.accion):'<span class="pc">Falta</span>'}</td></tr>`;
 const ofila=o=>{const cz=K().cruzar(an,o),t=K().tipoObs(o.tipo);
  return`<li class="mqx"><div><span class="ic" aria-hidden="true">${icObs(t)}</span> <b>N.º ${esc(o.n||'')}</b> · ${esc(o.texto)}${o.codigo?' <span class="chip">'+esc(o.codigo)+'</span>':''}</div>
  <div class="sm mqcmp"><div><b>En ${esc(T('lugar'))}</b><br>${esc([o.texto,o.accion].filter(Boolean).join(' → '))}</div><div><b>Lo más parecido en el manual</b><br>${cz.match?esc(cz.match.t)+` <span class="chip">${esc(cz.match.f)}</span> <span class="sm mut">${Math.round(cz.match.s*100)}% de palabras en común</span>`:'<span class="mut">Nada parecido en los manuales subidos.</span>'}</div></div>
  <div class="row">${chipCruce(cz)}${a.canW?Object.entries(K().CRUCE).map(([k,l])=>`<button class="sm${o.cruce===k?' on':''}" aria-pressed="${o.cruce===k}" data-mq="cz" data-id="${esc(m.id)}" data-o="${esc(o.id)}" data-v="${k}">${esc(l)}</button>`).join(''):''}</div></li>`};
 const obs=[...m.obs].sort((x,y)=>(+x.n||0)-(+y.n||0));
 return`${!M.texts?'<p class="mut">Leyendo los manuales…</p>':''}${sinTexto.length?`<p class="warn sm">No se pudo leer el texto de ${sinTexto.map(f=>esc(f.id)).join(', ')} (¿PDF escaneado?). Para cruzarlo, copia sus partes importantes con «Pegar texto de un manual» en «1. Manuales y diagramas».</p>`:''}
 <h2>¿Está todo cubierto?</h2><p class="sm mut">Cada fila es una pregunta que el manual final debe responder. «Falta en el manual» y «Sin información» son los huecos donde un operador quedaría sin respuesta.</p>
 <div class="tw"><table class="mqt"><thead><tr><th>Tema</th><th>Manual</th><th>En ${esc(T('lugar'))}</th><th>Estado</th><th></th></tr></thead><tbody>${cov.map(fila).join('')}</tbody></table></div>
 <h2>Errores y alarmas (${errs.length})</h2>
 ${errs.length?`<p class="sm mut">Los códigos que trae el manual y los que viste en planta. Un código que aparece en planta y no está en el manual, o un error sin «qué hacer», es un hueco.</p><div class="tw"><table class="mqt"><thead><tr><th>Código</th><th>Qué dice el manual</th><th>Visto en planta</th><th>Qué hace el operador</th></tr></thead><tbody>${errs.map(efila).join('')}</tbody></table></div>`:'<div class="empty">Ningún código de error todavía: ni en los manuales subidos ni en lo anotado.</div>'}
 <h2>Lo observado contra el manual (${obs.length})</h2>
 ${obs.length?`<p class="sm mut">La app sugiere el resultado comparando las palabras; tú decides. Lo «Distinto al manual» queda marcado [CONTRADICCIÓN] en el manual final hasta que jefatura defina cuál rige.</p><ul class="mqxl">${obs.map(ofila).join('')}</ul>`:'<div class="empty">Anota lo que ves en «2. En planta» para cruzarlo.</div>'}
 <h2>Huecos por cerrar (${vac.length})</h2>
 ${vac.length?`<ul class="mqv">${vac.map(v=>`<li class="${v.n==='falta'?'pc':''}">${esc(v.t)}</li>`).join('')}</ul>`:'<div class="empty">Sin huecos: el manual cubre todo lo que se vio.</div>'}`;
}

/* 4. manual final */
function borrador(m,an){
 const a=A(),diag=fuentesDe(m).find(f=>f.rol==='diagrama'&&f.blob&&/^image\//.test(f.mime||''));
 const base=a.blankDoc(m.etapa||'',tipoManual());
 return K().armar(m,an,base,{PC:a.PC,CT:a.CT,hoy:a.today(),resp:a.yo(),diagrama:diag?diag.blob:''});
}
function tFinal(m,an,cov){
 const a=A(),d=borrador(m,an),doc=m.poev&&S().poev[m.poev]?m.poev:'',vac=K().vacios(m,an).filter(v=>v.n==='falta').length;
 let svg='';try{svg=(d.pasos||[]).length&&window.FLOW?FLOW.docSVG({...d,codigo:doc||'BORRADOR'}):''}catch(e){svg=''}
 const n=x=>(d[x]||[]).length;
 return`<p class="mut">Con lo anotado en planta y lo que dicen los manuales, la app arma el <b>manual de operación de la máquina</b> en el formato de la empresa: pasos con fotos, botones y mandos, valores normales, tabla de errores y qué hacer, acciones equivocadas y cómo volver, seguridad, apagado y limpieza. Nace como borrador: lo revisas, lo validas con el operador y la jefatura lo aprueba.</p>
 <div class="kp">${[['Pasos',n('pasos')],['Errores en la tabla',n('fallas')],['Botones y mandos',n('componentes')],['Valores',n('parametros')],['Huecos',vac]].map(([t,v])=>`<div class="card"><div class="big2">${v}</div><div class="sm mut">${t}</div></div>`).join('')}</div>
 ${vac?`<p class="warn sm">Quedan ${vac} hueco(s). Puedes generar igual: cada uno queda escrito en «Pendientes» del borrador y lo que falta se marca ${esc(a.PC)}. Revísalos en «3. Cruce».</p>`:''}
 ${!m.etapa?`<label for="mqfe">Etapa del proceso a la que pertenece *</label><select id="mqfe">${opt(etOpts(),'','Elegir etapa…')}</select>`:''}
 <div class="row" style="margin:12px 0">${a.canW?`<button class="p big" data-mq="generar" data-id="${esc(m.id)}">${doc?'Generar de nuevo el manual':'Generar el manual de la máquina'}</button>`:''}${doc?`<a class="btn" href="#poev-${esc(doc.toLowerCase())}">Abrir ${esc(doc)}</a>`:''}<button data-mq="informe" data-id="${esc(m.id)}">Informe del cruce (PDF)</button><button data-mq="sacar" data-id="${esc(m.id)}">Más formas de sacarlo</button></div>
 ${doc?`<p class="sm mut">En el documento ${esc(doc)} están el PDF y Word controlados, la ficha de estación, el modo capacitación y el diagrama en BPMN para Bizagi.</p>`:''}
 <h2>Diagrama de flujo de la operación</h2>
 ${svg?`<div class="mqsvg">${svg}</div><p class="sm mut">Se dibuja solo con los pasos observados; cada error anotado con «¿En qué paso ocurrió?» aparece como una flecha roja con qué hacer.</p>`:'<div class="empty">Anota los pasos que hace el operador en «2. En planta» y aquí aparece el diagrama.</div>'}
 ${fuentesDe(m).filter(f=>f.rol==='diagrama'&&f.blob&&/^image\//.test(f.mime||'')).map(f=>`<figure class="mqold"><img src="${esc(a.img(f.blob))}" alt="Diagrama antiguo ${esc(f.id)}" loading="lazy"><figcaption class="sm mut">Diagrama antiguo ${esc(f.id)} · ${esc(f.titulo||'')}: compáralo con el nuevo</figcaption></figure>`).join('')}`;
}
async function generar(id){
 const a=A(),m=getM(id);if(!m)return;
 let et=m.etapa;if(!et){et=a.val('mqfe');if(!et){a.toast('Elige la etapa del proceso');return}await a.write('maquinas/'+id,{etapa:et},true)}
 const mm=getM(id),an=analisis(mm),d=borrador(mm,an),prev=mm.poev&&S().poev[mm.poev];
 if(prev&&(prev.estado||'Borrador')==='Borrador'&&!M.reemplazar){
  a.modal('¿Reemplazar el borrador '+mm.poev+'?',`<p>El borrador <b>${esc(mm.poev)}</b> se vuelve a armar con lo que hay hoy en la ficha de la máquina. <b>Lo que hayas escrito a mano en ese borrador se reemplaza.</b> Si prefieres conservarlo, crea uno nuevo.</p>`,`<button class="d" data-mq="gen2" data-id="${esc(id)}" data-v="r">Reemplazar</button><button class="p" data-mq="gen2" data-id="${esc(id)}" data-v="n">Crear uno nuevo</button>`);return}
 const reusar=prev&&(prev.estado||'Borrador')==='Borrador'&&M.reemplazar==='r';M.reemplazar=null;
 d.actualizado=a.today();d.etapa=et;
 let code=mm.poev;
 if(reusar){if(!await a.write('poev/'+code,d))return}
 else{
  // antes de crear, revisar si la empresa ya tiene un documento para esta operación (nada se fusiona solo)
  d.idc=M.idc||(M.idc=a.rid()+a.rid());
  const C=a.parecidosA(d).filter(x=>x.codigo!==mm.poev);
  if(C.length){const r=await a.avisoParecidos(d,C,{nota:'La ficha de la máquina no cambia. Si continúas el existente, complétalo en su editor con lo observado en planta.'});if(r!=='otro'){if(r==='existente')a.closeModal();return}}
  code=await a.crearDoc(a.codigoNuevo(et,d.tipo||'POEV',C),d);if(!code)return;M.idc=null;
 }
 await a.write('maquinas/'+id,{poev:code},true);
 a.closeModal();a.EVT('doc_nuevo',{codigo:code,...d});
 a.toast(`Manual ${code} listo: ${d.pasos.length} pasos, ${d.fallas.length} errores`);
 location.hash='poev-'+code.toLowerCase();
}

/* informe imprimible del cruce */
function informe(id){
 const a=A(),m=getM(id);if(!m)return;const an=analisis(m),cov=K().cobertura(m,an),E=K().ESTADO_TEMA,errs=K().errores(m,an),vac=K().vacios(m,an),d=borrador(m,an),G=a.G();
 let svg='';try{svg=(d.pasos||[]).length&&window.FLOW?FLOW.docSVG({...d,codigo:m.poev||'BORRADOR'}):''}catch(e){}
 const tr=(cs,th)=>'<tr>'+cs.map(c=>th?`<th>${c}</th>`:`<td>${c}</td>`).join('')+'</tr>';
 const html=`<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Cruce ${esc(m.nombre)}</title><style>body{font:13px/1.45 Arial,sans-serif;color:#111;max-width:1000px;margin:auto;padding:20px}h1{font-size:20px;margin:0}h2{font-size:15px;border-bottom:2px solid #0e1a3a;padding-bottom:3px;margin-top:22px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #bbb;padding:5px;vertical-align:top;text-align:left}th{background:#eef1f4}.f{color:#b00020;font-weight:700}.bar{margin-bottom:14px}svg{max-width:100%;height:auto}@media print{.bar{display:none}h2{break-after:avoid}tr{break-inside:avoid}}</style></head><body>
 <div class="bar"><button id="pr">Imprimir o guardar como PDF</button></div>
 <h1>Cruce de documentación y observación en planta · ${esc(m.nombre)}</h1><p>${esc(G.empresa||'')} · ${esc([m.marca,m.modelo,m.ubicacion].filter(Boolean).join(' · '))} · ${esc(a.fmtD(a.today()))} · Elaboró: ${esc(a.yo())}</p>
 <p>Documentos cruzados: ${fuentesDe(m).map(f=>esc(f.id+' '+(f.titulo||''))).join('; ')||'ninguno'}. Observaciones en planta: ${m.obs.length}. Manual cubierto: ${pct(cov)}%.</p>
 <h2>Cobertura por tema</h2><table>${tr(['Tema','Manual','Planta','Estado'],1)}${cov.map(c=>tr([esc(c.t),c.manual||'—',c.obs||'—',`<span class="${c.estado==='vacio'||c.estado==='soloPlanta'?'f':''}">${esc(E[c.estado][0])}</span>`])).join('')}</table>
 <h2>Errores y alarmas</h2>${errs.length?`<table>${tr(['Código','Manual','Visto en planta','Qué hace el operador'],1)}${errs.map(e=>tr([esc(e.codigo),e.manual?esc(e.manual)+' ('+esc(e.f)+')':'<span class="f">No está en el manual</span>',e.obs.length||'—',e.accion?esc(e.accion):'<span class="f">Falta</span>'])).join('')}</table>`:'<p>Sin códigos registrados.</p>'}
 <h2>Observaciones contra el manual</h2><table>${tr(['N.º','Tipo','Observado','Resultado','Manual más parecido'],1)}${[...m.obs].sort((x,y)=>(+x.n||0)-(+y.n||0)).map(o=>{const cz=K().cruzar(an,o);return tr([esc(o.n||''),esc(K().tipoObs(o.tipo).t),esc([o.codigo,o.texto,o.accion].filter(Boolean).join(' · ')),esc((K().CRUCE[cz.estado]||'Por revisar')+(cz.sugerido?' (sugerido)':'')),cz.match?esc(cz.match.t)+' ('+esc(cz.match.f)+')':'—'])}).join('')}</table>
 <h2>Huecos por cerrar</h2>${vac.length?'<ol>'+vac.map(v=>`<li class="${v.n==='falta'?'f':''}">${esc(v.t)}</li>`).join('')+'</ol>':'<p>Sin huecos.</p>'}
 ${svg?`<h2>Diagrama de flujo de la operación (observado)</h2>${svg}`:''}</body></html>`;
 const w=window.open('','_blank');
 if(w){w.document.open();w.document.write(html);w.document.close();const b=w.document.getElementById('pr');if(b)b.addEventListener('click',()=>w.print());w.focus()}
 else if(a.dl)a.dl.save({filename:'Cruce_'+slug(m.nombre)+'.html',data:html});
}

/* ---------- subir archivos a la máquina ---------- */
async function subir(id,files,camara){
 const a=A(),X=window.XTRA,m=getM(id);if(!m||!files.length||!X)return;
 const nuevos=[],errs=[];let i=0;
 for(const f of files){
  i++;M.busy=`Subiendo ${i} de ${files.length}: ${f.name}…`;a.render();
  try{
   let blob=f,mime=f.type||'application/octet-stream',texto='';const img=mime.startsWith('image/');
   if(img){blob=await X.shrink(f);mime='image/jpeg'}else{if(f.size>4e6)throw new Error('pesa más de 4 MB');texto=(await X.readText(f)||'').slice(0,60000)}
   if(blob.size>4e6)throw new Error('pesa más de 4 MB');
   const r=await fetch('/api/blob',{method:'POST',credentials:'same-origin',headers:{'Content-Type':mime},body:blob}),j=await r.json().catch(()=>({}));
   if(!r.ok)throw new Error(j.error||'error '+r.status);
   const rol=img?(camara&&!/diagrama|flujo/i.test(f.name)?'equipo':'diagrama'):(/diagrama|flujo/i.test(f.name)?'diagrama':'manual');
   const orig=camara?Origen.OBS:Origen.AUT;
   const code=await a.crearFuente({titulo:(f.name||'Foto').replace(/\.[^.]+$/,''),tipo:X.rolName(rol),por:'',fecha:a.today(),etapas:m.etapa||'',productos:'',poev:'',estado:Origen.esAut(orig)?'vigente':'por revisar',vacios:'',archivo:f.name||'',rol,orig,blob:j.id,mime,desc:'',paso:'',nchars:texto.length,sinTexto:!texto&&!img,maquina:id});if(!code)throw new Error('no se pudo guardar');
   if(texto){await a.write('textos/'+code,{texto});if(M.texts)M.texts[code]={texto}}
   nuevos.push(code);
  }catch(e){errs.push((f.name||'archivo')+': '+(e.message||e))}
 }
 if(nuevos.length)await guardarM(id,d=>({fuentes:[...new Set([...d.fuentes,...nuevos])]}));
 M.busy='';M.tab[id]=M.tab[id]||'docs';a.render();
 a.toast(errs.length?'No se subió: '+errs.join(' · '):`${nuevos.length} archivo(s) guardado(s) ✓`);
}
async function fotoObs(file){
 const a=A(),X=window.XTRA;if(!file||!M.form||!X)return;const s=document.getElementById('mofs');if(s)s.textContent='Subiendo foto…';
 try{const b=await X.shrink(file),r=await fetch('/api/blob',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'image/jpeg'},body:b}),j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.error||'error');M.form.foto=j.id;if(s)s.textContent='Foto lista ✓'}
 catch(e){if(s)s.textContent='';a.toast('No se pudo subir la foto: '+(e.message||e))}
}

/* ---------- anotar rápido: texto libre o fotos; la app decide dónde va cada cosa ---------- */
const BANDEJA='_bandeja';
const bandeja=()=>{const b=(S().maquinas||{})[BANDEJA]||{};return Array.isArray(b.items)?b.items:[]};
const FOTO_T=[['obs','Foto de lo que anoté'],['manual','Página de un manual'],['diagrama','Diagrama de flujo antiguo'],['equipo','Placa o foto de la máquina']];
const tipoOpts=()=>[...K().TIPOS_OBS.map(t=>[t.id,t.t]),['documento','Texto largo de un manual']];
const maqOpts=sel=>opt([['','Por ordenar (lo decido después)'],...lista().map(m=>[m.id,(m.nombre||m.id)])],sel||'');
const META=['id','n','ts','usr','foto','cruce','orden','tema','via','vuelve','manualDice'];
const SUELTOS=['accion','resultado','valor','rango','manualDice','codigo','causa','criterio','riesgoTxt','punto','aviso'];
/* deja solo los campos del tipo elegido; lo que no cabe se agrega al texto para no perderlo */
function limpiar(o,tipo){
 const ok=new Set([...(CAMPOS[tipo]||CAMPOS.nota).map(c=>c[0]),...META,'texto']),r={tipo},extra=[];
 for(const [k,v] of Object.entries(o||{})){
  if(v==null||v===''||v===false||k==='tipo')continue;
  if(ok.has(k))r[k]=v;else if(typeof v==='string'&&SUELTOS.includes(k))extra.push(v);
 }
 if(extra.length)r.texto=[r.texto,...extra].filter(Boolean).join(' → ');
 return r;
}
let CAP=null;
function capItems(){
 const L=lista();
 return K().trocear(CAP.text).map(it=>{
  const c=it.largo?{texto:it.texto,tipo:'documento',maquina:K().maquinaDe(it.texto,L)}:K().clasificar(it.texto,L);
  const ov=CAP.over[it.texto]||{},tipo=ov.tipo||c.tipo,maq='maq' in ov?ov.maq:(c.maquina||CAP.maq||'');
  return{...c,tipo,maq,key:it.texto,reconocida:!('maq' in ov)&&!!c.maquina&&c.maquina!==CAP.maq};
 });
}
function anotar(id){
 const a=A();
 CAP={maq:id&&getM(id)?id:'',text:'',over:{},fotos:[],docs:[]};
 a.modal('Anotar',`<div class="cap">
 <label for="capm">¿De qué máquina?</label><select id="capm">${opt([['','La app la reconoce (o queda por ordenar)'],...lista().map(m=>[m.id,m.nombre||m.id])],CAP.maq)}</select>
 <label for="capt">Escribe como te salga, una cosa por línea</label>
 <textarea id="capt" rows="5" placeholder="Ej.:&#10;E12 en la envasadora → cambió la bobina y apretó RESET&#10;Presionar el botón verde de partida&#10;Temperatura de sellado 165 °C, normal 160 a 170 °C&#10;Ojo: mordazas calientes, usar guantes"></textarea>
 <p class="sm mut" style="margin:4px 0 10px">Puedes dictar con el micrófono del teclado. La app reconoce si es un paso, un error, un botón, un valor o un riesgo, y a qué máquina va. Si se equivoca, lo cambias abajo antes de guardar.</p>
 <div class="capbtns"><button type="button" data-mq="capcam">Sacar foto</button><button type="button" data-mq="capgal">Fotos de la galería</button><button type="button" data-mq="capdoc">Manual (PDF o Word)</button></div>
 <input id="capcamf" type="file" accept="image/*" capture="environment" hidden><input id="capgalf" type="file" accept="image/*" multiple hidden><input id="capdocf" type="file" accept=".pdf,.doc,.docx,.txt,.md,.csv" multiple hidden>
 <div id="capprev" aria-live="polite"></div></div>`,
 `<button class="p big" data-mq="capsave" id="capok">Guardar</button>`,'#modal','mcap');
 capPrev();a.foco('#capt');
}
function capPrev(){
 const el=document.getElementById('capprev');if(!el||!CAP)return;
 const a=A(),items=capItems(),n=items.length+CAP.fotos.length+CAP.docs.length;
 const fila=(it,i)=>{const t=it.tipo==='documento'?{ic:ICF,t:'Texto de manual'}:K().tipoObs(it.tipo);
  const det=[it.codigo&&'Código '+it.codigo,it.accion&&(it.tipo==='control'?'Qué hace: ':it.tipo==='riesgo'?'Cómo evitarlo: ':'Qué hacer: ')+it.accion,it.resultado&&'Qué pasó: '+it.resultado,it.valor&&'Valor '+it.valor,it.rango&&'Normal '+it.rango,it.manualDice&&'Manual dice: '+it.manualDice,it.critico&&'★ crítico'].filter(Boolean);
  const fotos=CAP.fotos.filter(f=>f.tipo==='obs'&&f.va===i).length;
  return`<li class="capi"><div class="ic" aria-hidden="true">${icObs(t)}</div><div class="tx"><div class="capt">${esc(it.tipo==='documento'?it.texto.slice(0,160)+'…':it.texto)}</div>
  ${det.length?`<div class="sm">${det.map(esc).join(' · ')}</div>`:''}${fotos?`<div class="sm mut">${fotos} foto(s)</div>`:''}
  <div class="capsel"><select data-capo="tipo" data-k="${i}" aria-label="Qué es la línea ${i+1}">${opt(tipoOpts(),it.tipo)}</select><select data-capo="maq" data-k="${i}" aria-label="Máquina de la línea ${i+1}">${maqOpts(it.maq)}</select></div>
  ${it.reconocida?'<div class="sm mut">La app reconoció la máquina en lo que escribiste.</div>':''}</div></li>`};
 const ffila=(f,j)=>`<li class="capi"><div class="ph">${f.estado==='ok'?`<img src="${esc(a.img(f.blob))}" alt="Foto ${j+1}">`:f.estado==='error'?'⚠':'…'}</div><div class="tx"><div class="sm mut">${f.estado==='subiendo'?'Subiendo foto…':f.estado==='error'?'No se pudo subir: '+esc(f.err||''):'Foto '+(j+1)+' lista ✓'}</div>
  <div class="capsel"><select data-capf="tipo" data-k="${j}" aria-label="Qué es la foto ${j+1}">${opt(FOTO_T,f.tipo)}</select>
  ${f.tipo==='obs'&&items.length?`<select data-capf="va" data-k="${j}" aria-label="Con qué línea va la foto ${j+1}">${opt([['-1','Sola, como nota'],...items.map((it,i)=>[String(i),'Con: '+(i+1)+'. '+it.texto.slice(0,40)])],String(f.va))}</select>`:''}
  ${f.tipo!=='obs'||f.va<0||f.va>=items.length?`<select data-capf="maq" data-k="${j}" aria-label="Máquina de la foto ${j+1}">${maqOpts(f.maq)}</select>`:''}
  <button type="button" class="sm x" data-mq="capfx" data-k="${j}">Quitar</button></div></div></li>`;
 const dfila=(d,j)=>`<li class="capi"><div class="ic" aria-hidden="true">${ICF}</div><div class="tx"><div class="capt">${esc(d.file.name)}</div><div class="sm mut">Se sube como manual y la app lee su texto para el cruce.</div>
  <div class="capsel"><select data-capd="maq" data-k="${j}" aria-label="Máquina de ${esc(d.file.name)}">${opt(lista().map(m=>[m.id,(m.nombre||m.id)]),d.maq,'Elige la máquina…')}</select><button type="button" class="sm x" data-mq="capdx" data-k="${j}">Quitar</button></div></div></li>`;
 const porM={};for(const it of items){const k=it.maq||'';porM[k]=(porM[k]||0)+1}
 const res=Object.entries(porM).map(([k,v])=>`${v} → ${k?esc((getM(k)||{}).nombre||k):'por ordenar'}`).join(' · ');
 el.innerHTML=n?`<h3 class="caph">Así lo voy a guardar${res?` <span class="sm mut">(${res})</span>`:''}</h3><ul class="capl">${items.map(fila).join('')}${CAP.fotos.map(ffila).join('')}${CAP.docs.map(dfila).join('')}</ul>`:'';
 const b=document.getElementById('capok');if(b)b.textContent=n?`Guardar ${n} ${n===1?'cosa':'cosas'}`:'Guardar';
}
async function capFotos(files){
 const a=A(),X=window.XTRA;if(!CAP||!X)return;
 const nItems=capItems().length;
 for(const file of files){
  const f={id:a.rid(),estado:'subiendo',tipo:'obs',va:nItems?nItems-1:-1,maq:CAP.maq||''};CAP.fotos.push(f);capPrev();
  try{const b=await X.shrink(file),r=await fetch('/api/blob',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'image/jpeg'},body:b}),j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.error||'error '+r.status);f.blob=j.id;f.estado='ok'}
  catch(e){f.estado='error';f.err=e.message||String(e)}
  capPrev();
 }
}
function fuenteBase(m,extra){const a=A();return{titulo:'',tipo:'',por:'',fecha:a.today(),etapas:(m&&m.etapa)||'',productos:'',poev:'',estado:'por revisar',vacios:'',archivo:'',rol:'manual',orig:Origen.OBS,blob:'',mime:'',desc:'',paso:'',nchars:0,maquina:(m&&m.id)||'',...extra}}
async function capGuardar(){
 const a=A(),X=window.XTRA;if(!CAP)return;
 if(CAP.fotos.some(f=>f.estado==='subiendo')){a.toast('Espera un momento: todavía se están subiendo fotos');return}
 const items=capItems(),fotos=CAP.fotos.filter(f=>f.estado==='ok'),docs=CAP.docs.slice();
 if(!items.length&&!fotos.length&&!docs.length){a.toast('Escribe algo o agrega una foto');return}
 const sinM=docs.find(d=>!d.maq);if(sinM){a.toast('Elige la máquina de «'+sinM.file.name+'»');return}
 const b=document.getElementById('capok');if(b){b.disabled=true;b.textContent='Guardando…'}
 const usr=a.me().name||'',ts=new Date().toISOString(),add={},band=[];
 const slot=id=>add[id]=add[id]||{obs:[],fuentes:[]};
 const push=(maq,o)=>{const x={...o,id:a.rid(),ts,usr,via:'rapida'};if(maq&&getM(maq))slot(maq).obs.push(x);else band.push(x)};
 const fuente=async(maq,data,texto)=>{const m=maq&&getM(maq),rol=data.rol||'manual';
  const code=await a.crearFuente(fuenteBase(m,{...data,tipo:X?X.rolName(rol):rol}));if(!code)return'';
  if(texto){await a.write('textos/'+code,{texto});if(M.texts)M.texts[code]={texto}}
  if(m)slot(maq).fuentes.push(code);else band.push({id:a.rid(),ts,usr,tipo:'fuente',fuente:code,texto:data.titulo});return code};
 const fotoDe={};for(const f of fotos)if(f.tipo==='obs'&&f.va>=0&&f.va<items.length)(fotoDe[f.va]=fotoDe[f.va]||[]).push(f.blob);
 try{
  for(const [i,it] of items.entries()){
   if(it.tipo==='documento'){const tx=it.texto.slice(0,60000);await fuente(it.maq,{titulo:'Texto anotado: '+it.texto.slice(0,50).replace(/\s+/g,' ')+'…',mime:'text/plain',nchars:tx.length},tx);continue}
   const o=limpiar(it,it.tipo),fs=fotoDe[i]||[];if(fs[0])o.foto=fs[0];
   push(it.maq,o);for(const bl of fs.slice(1))push(it.maq,{tipo:'nota',texto:'Otra foto de: '+o.texto,foto:bl});
  }
  for(const f of fotos){
   if(f.tipo==='obs'){if(f.va>=0&&f.va<items.length)continue;push(f.maq,{tipo:'nota',texto:'Foto tomada en planta',foto:f.blob});continue}
   await fuente(f.maq,{titulo:(FOTO_T.find(x=>x[0]===f.tipo)||['',''])[1]+' · '+hora(ts),rol:f.tipo,blob:f.blob,mime:'image/jpeg'});
  }
  const hecho=[];
  const fallo=[];
  for(const [id,x] of Object.entries(add)){const m=getM(id);
   if(await guardarM(id,d=>agregar(d,x)))hecho.push(`${x.obs.length+x.fuentes.length} en ${m.nombre||id}`);else fallo.push(m.nombre||id)}
  if(band.length){if(await guardarM(BANDEJA,d=>({items:[...d.items,...band]})))hecho.push(`${band.length} por ordenar`);else fallo.push('Por ordenar')}

  CAP=null;a.closeModal();
  for(const d of docs)await subir(d.maq,[d.file],false);
  a.render();a.toast((hecho.length||docs.length?'Guardado ✓ '+[...hecho,docs.length?docs.length+' manual(es)':''].filter(Boolean).join(' · '):'No se guardó nada')+(fallo.length?'. Quedó sin guardar en: '+fallo.join(', ')+'; vuelve a anotarlo allí.':''));
 }catch(e){a.toast('No se pudo guardar todo: '+(e.message||e));if(b){b.disabled=false;capPrev()}}
}

/* bandeja: lo que quedó sin máquina */
function tBandeja(){
 const a=A(),L=lista(),it=bandeja();if(!it.length||!a.canW)return'';
 const fila=x=>{const sug=K().maquinaDe(x.texto||'',L);return`<li class="capi"><div class="ic" aria-hidden="true">${x.tipo==='fuente'?ICF:icObs(K().tipoObs(x.tipo))}</div><div class="tx"><div class="capt">${esc(x.texto||'')}</div><div class="sm mut">${esc(hora(x.ts))}${x.usr?' · '+esc(x.usr):''}</div>
  <div class="capsel">${x.tipo==='fuente'?'':`<select data-bdt="${esc(x.id)}" aria-label="Qué es">${opt(K().TIPOS_OBS.map(t=>[t.id,t.t]),x.tipo)}</select>`}<select data-bdm="${esc(x.id)}" aria-label="Máquina">${opt(L.map(m=>[m.id,(m.nombre||m.id)]),sug,'¿A qué máquina va?')}</select><button class="sm x" data-mq="bdx" data-o="${esc(x.id)}">Borrar</button></div></div>
  ${x.foto?`<a class="ph" href="${esc(a.img(x.foto))}" target="_blank" rel="noopener"><img src="${esc(a.img(x.foto))}" alt="Foto" loading="lazy"></a>`:''}</li>`};
 return`<section class="card mqband"><h2 style="margin-top:0">Por ordenar (${it.length})</h2><p class="sm mut">Lo que anotaste sin decir de qué máquina. Elige la máquina y toca «Ordenar»; lo que no tenga máquina se queda aquí.</p>
 ${L.length?'':'<p class="warn sm">Primero agrega una máquina para poder ordenar esto.</p>'}<ul class="capl">${it.map(fila).join('')}</ul>${L.length?'<p><button class="p" data-mq="bdmove">Ordenar</button></p>':''}</section>`;
}
async function bandejaMover(){
 const a=A(),it=bandeja(),add={},queda=[];
 for(const x of it){const sm=document.querySelector(`[data-bdm="${CSS.escape(x.id)}"]`),maq=sm&&sm.value;if(!maq||!getM(maq)){queda.push(x);continue}
  const s=add[maq]=add[maq]||{obs:[],fuentes:[]};
  if(x.tipo==='fuente'){if(x.fuente){s.fuentes.push(x.fuente);await a.write('fuentes/'+x.fuente,{maquina:maq},true)}continue}
  const st=document.querySelector(`[data-bdt="${CSS.escape(x.id)}"]`);s.obs.push(limpiar(x,st?st.value:x.tipo))}
 if(!Object.keys(add).length){a.toast('Elige la máquina de al menos una');return}
 for(const [id,x] of Object.entries(add))if(!await guardarM(id,d=>agregar(d,x)))return;
 const movidos=new Set(it.filter(x=>!queda.includes(x)).map(x=>x.id));
 if(await guardarM(BANDEJA,d=>({items:d.items.filter(y=>!movidos.has(y.id))}))){a.toast(`Ordenado ✓ ${it.length-queda.length} cosa(s)`);a.render()}
}

/* qué hacer ahora con esta máquina */
function siguiente(m,an,vista){
 const a=A(),vac=K().vacios(m,an).filter(v=>v.n==='falta').length,hayDoc=!!(m.poev&&S().poev[m.poev]);
 const nota=`<button class="${vista==='docs'?'p':''}" data-mq="anotar" data-id="${esc(m.id)}">Anotar texto o fotos</button>`;
 const subir=`<button data-mq="pick" data-id="${esc(m.id)}">Subir manual</button>`;
 const faltan=3-m.obs.length;
 const [texto,accion,titulo]=!m.fuentes.length?['Agrega el manual del fabricante o una foto para contrastar las observaciones.','pick','Subir manual']:
  faltan>0?[`Registra ${faltan===1?'una observación más':faltan+' observaciones'} para comparar el trabajo en planta con el manual.`,'anotar','Anotar texto o fotos']:
  vac?[`Quedan ${vac} ${vac===1?'tema por resolver':'temas por resolver'} al comparar las fuentes.`,'cruce','Revisar diferencias']:
  !hayDoc?['Revisa el contenido antes de generar el manual y el diagrama.','final','Revisar manual']:
  ['Puedes consultar el manual y exportar sus documentos.','final','Ver manual'];
 const tab=accion==='cruce'||accion==='final';
 const principal=accion===vista||(accion==='pick'&&vista==='docs')?'':tab||a.canW?`<button class="p" data-mq="${tab?'tab':accion}" ${tab?'data-v="'+accion+'"':''} data-id="${esc(m.id)}">${titulo}</button>`:'';
 return `<div class="k-siguiente"><p>${a.canW||tab?texto:'El equipo de edición está completando la ficha.'}</p><div class="row">${principal}${a.canW&&accion!=='anotar'?nota:''}${a.canW&&accion==='anotar'&&vista!=='docs'?subir:''}</div></div>`;

}

/* ---------- sacar información ---------- */
function sacar(id){
 const a=A(),m=getM(id);if(!m)return;const an=analisis(m),d=borrador(m,an),hay=(d.pasos||[]).length,doc=m.poev&&S().poev[m.poev]?m.poev:'';
 const b=(v,ic,t,s,off)=>`<button class="mqx1" data-mq="x" data-id="${esc(id)}" data-v="${v}" ${off?'disabled':''}><span aria-hidden="true">${ic}</span><b>${esc(t)}</b><small>${esc(s)}</small></button>`;
 a.modal('Exportar · '+(m.nombre||id),`<p class="sm mut" style="margin-top:0">Todo sale con lo que hay hoy en la ficha.</p><div class="mqexp">
 ${b('man',SV('<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/>'),doc?'Abrir el manual '+doc:'Armar el manual','Ahí lo descargas en PDF o Word, con ficha de estación y modo capacitación',!doc&&!a.canW)}
 ${b('informe',SV('<path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 14h12v8H6z"/>'),'Informe del cruce','Cobertura, errores, diferencias y huecos, listo para imprimir o PDF')}
 ${b('png',SV('<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/>'),'Diagrama de flujo (imagen)',hay?'PNG para el informe o una presentación':'Aparece cuando anotes pasos',!hay)}
 ${b('bpmn',SV('<rect x="3" y="3" width="6" height="6" rx="1"/><rect x="15" y="15" width="6" height="6" rx="1"/><path d="M6 9v3a3 3 0 0 0 3 3h6"/>'),'Diagrama para Bizagi',hay?'Archivo BPMN para editarlo en Bizagi o bpmn.io':'Aparece cuando anotes pasos',!hay)}
 ${b('svg',SV('<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>'),'Diagrama editable (SVG)',hay?'Para editar en PowerPoint, Illustrator o Inkscape':'Aparece cuando anotes pasos',!hay)}
 ${b('csv',SV('<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18"/>'),'Planilla de lo anotado','Abre en Excel: cada anotación con su tipo, fecha y resultado del cruce')}
 ${b('copiar',SV('<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/>'),'Copiar resumen','Para pegarlo en un correo o un mensaje')}</div>`,'','#modal','mxp');
}
async function bajar(name,data){const a=A();try{await a.dl.save({filename:name,data});a.toast('Descargado: '+name)}catch(e){if(!e||e.code!=='declined')a.toast('No se pudo descargar: '+(e&&e.message||e))}}
const celda=v=>'"'+String(v==null?'':v).replace(/"/g,'""').replace(/\r?\n/g,' ')+'"';
function csv(ms){
 const H=['Máquina','N.º','Fecha','Anotó','Tipo','Qué se vio','Código','Qué hacer / qué hace','Qué pasó','Valor','Rango normal','Cruce con el manual','Lo más parecido en el manual','Foto'];
 const rows=[H];
 for(const m of ms){const an=analisis(m);for(const o of [...m.obs].sort((x,y)=>(+x.n||0)-(+y.n||0))){const cz=K().cruzar(an,o);
  rows.push([m.nombre||m.id,o.n||'',hora(o.ts),o.usr||'',K().tipoObs(o.tipo).t,o.texto||'',o.codigo||'',o.accion||'',o.resultado||'',o.valor||'',o.rango||'',(K().CRUCE[cz.estado]||'Por revisar')+(cz.sugerido?' (sugerido)':''),cz.match?cz.match.t+' ('+cz.match.f+')':'',o.foto?A().img(o.foto):''])}}
 return'﻿'+rows.map(r=>r.map(celda).join(';')).join('\r\n');
}
function resumen(m){
 const an=analisis(m),cov=K().cobertura(m,an),errs=K().errores(m,an),vac=K().vacios(m,an),dif=m.obs.filter(o=>o.cruce==='distinto'||o.tipo==='diferencia');
 const L=[`Máquina: ${m.nombre||m.id}${[m.marca,m.modelo].filter(Boolean).length?' ('+[m.marca,m.modelo].filter(Boolean).join(' ')+')':''}`,`Manual cubierto: ${pct(cov)} %`,`Documentos cruzados: ${m.fuentes.length} · Anotaciones en planta: ${m.obs.length}`,
  `Errores y alarmas: ${errs.length}${errs.length?` (${errs.filter(e=>!e.manual).length} no están en el manual, ${errs.filter(e=>!e.accion).length} sin qué hacer)`:''}`];
 if(dif.length)L.push('','Distinto a lo que dice el manual:',...dif.slice(0,10).map(o=>'- '+o.texto+(o.manualDice?' (manual: '+o.manualDice+')':'')));
 if(vac.length)L.push('','Huecos por cerrar:',...vac.slice(0,12).map(v=>'- '+v.t));
 return L.join('\n');
}
async function exportar(id,v){
 const a=A(),m=getM(id);if(!m)return;const nom=slug(m.nombre||id);
 if(v==='man'){a.closeModal();if(m.poev&&S().poev[m.poev]){location.hash='poev-'+m.poev.toLowerCase();return}M.tab[id]='final';a.render();if(m.etapa)generar(id);else a.toast('Elige la etapa del proceso y toca «Generar el manual»');return}
 if(v==='informe'){informe(id);return}
 if(v==='csv'){await bajar('Anotaciones_'+nom+'.csv',csv([m]));return}
 if(v==='copiar'){const t=resumen(m);try{await navigator.clipboard.writeText(t);a.toast('Resumen copiado ✓')}catch(e){a.modal('Resumen',`<p class="sm mut">Selecciónalo y cópialo.</p><pre class="txt">${esc(t)}</pre>`)}return}
 const d=borrador(m,analisis(m)),dd={...d,codigo:m.poev||'BORRADOR'};if(!(d.pasos||[]).length||!window.FLOW){a.toast('Primero anota los pasos del operador');return}
 try{const svg=FLOW.docSVG(dd);
  if(v==='svg')await bajar('Diagrama_'+nom+'.svg',svg);
  else if(v==='png')await bajar('Diagrama_'+nom+'.png',await FLOW.png(svg));
  else if(v==='bpmn')await bajar('Diagrama_'+nom+'.bpmn',FLOW.bpmn(FLOW.docModel(dd)));
 }catch(e){a.toast('No se pudo armar el diagrama: '+(e.message||e))}
}

/* ---------- eventos ---------- */
let camObs=false;
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-mq]');if(!b)return;
 const a=A(),k=b.dataset.mq,id=b.dataset.id,m=id?getM(id):null;
 if(k==='tab'){M.tab[id]=b.dataset.v;a.render();return}
 if(k==='nueva'){a.modal(T('equipo.nuevo'),formMaquina(),'<button class="p" data-mq="crear">Crear ficha</button>');setTimeout(()=>{const x=$('#mqn');if(x)x.focus()},50);return}
 if(k==='crear'){const d=leerForm();if(!d.nombre.trim()){a.toast('Escribe el nombre de la máquina');$('#mqn').focus();return}if(M.creando)return;
  // misma máquina registrada dos veces: se avisa y la persona decide (nada se fusiona solo)
  const ig=lista().find(x=>slug(x.nombre)===slug(d.nombre));
  if(ig&&b.dataset.ok!=='1'){a.modal('Ya existe una máquina con ese nombre',`<p>Está registrada <b>${esc(ig.nombre)}</b>${ig.etapa?' en '+esc(ig.etapa+' '+a.etName(ig.etapa)):''}${ig.modelo?' · modelo '+esc(ig.modelo):''}.</p><p>Si es la misma, abre su ficha y súmale lo nuevo. Si es otra (por ejemplo, una segunda envasadora), créala igual y diferénciala en el nombre, como «Envasadora 2».</p>`,`<button class="p" data-mq="abrirex" data-id="${esc(ig.id)}">Abrir la ficha existente</button><button data-mq="crear" data-ok="1">Crear otra</button>`,'#modal2');return}
  let nid=slug(d.nombre),i=1;while(S().maquinas&&S().maquinas[nid])nid=slug(d.nombre)+'-'+(++i);
  M.creando=true;try{if(await a.write('maquinas/'+nid,{...d,fuentes:[],obs:[],creada:a.today(),por:a.me().name||''},false,{base:0})){a.closeModal('#modal2');a.closeModal();M.tab[nid]='docs';location.hash='maquina-'+encodeURIComponent(nid)}}finally{M.creando=false}return}
 if(k==='abrirex'){a.closeModal('#modal2');a.closeModal();location.hash='maquina-'+encodeURIComponent(id);return}
 if(k==='editar'&&m){a.modal('Datos de '+m.nombre,formMaquina(m),`<button class="p" data-mq="guardar" data-id="${esc(id)}">Guardar</button>`);return}
 if(k==='guardar'&&m){const d=leerForm();if(!d.nombre.trim()){a.toast('Escribe el nombre de la máquina');$('#mqn').focus();return}if(await a.write('maquinas/'+id,d,true)){a.closeModal();a.render()}return}
 if(k==='borrar'&&m){a.modal('¿Borrar '+m.nombre+'?',`<p>Se borra la ficha y sus ${m.obs.length} observaciones. Los archivos subidos siguen en Más → Fuentes y el manual generado no se toca.</p>`,`<button class="d" data-mq="borrar2" data-id="${esc(id)}">Sí, borrar</button>`);return}
 if(k==='borrar2'){if(await a.del('maquinas/'+id)){a.closeModal();location.hash='maquinas'}return}
 if(k==='pick'){camObs=false;M.up=id;$('#mqfile')&&$('#mqfile').click();return}
 if(k==='cam'){camObs=false;M.up=id;$('#mqcam')&&$('#mqcam').click();return}
 if(k==='ofoto'){camObs=true;$('#mqcam')&&$('#mqcam').click();return}
 if(k==='pegar'&&m){a.modal('Pegar texto de un manual',`<p class="sm mut">Para manuales escaneados o páginas web: copia aquí la parte que importa (alarmas, operación, seguridad). Se cruza igual que un PDF.</p><label for="mpt">Título</label><input id="mpt" placeholder="Ej.: Tabla de alarmas del manual, pág. 40"><label for="mpx">Texto</label><textarea id="mpx" style="min-height:200px"></textarea><label for="mpo">Origen</label><select id="mpo">${opt([[Origen.AUT,'Oficial (fabricante o empresa)'],[Origen.OBS,'Hecho en '+T('lugar')+', por validar']],Origen.AUT)}</select>`,`<button class="p" data-mq="pegar2" data-id="${esc(id)}">Guardar</button>`);return}
 if(k==='pegar2'&&m){const t=a.val('mpx');if(!t){a.toast('Pega el texto');return}const orig=a.val('mpo');let code='';
  if((code=await a.crearFuente({titulo:a.val('mpt')||'Texto de manual pegado',tipo:'Nota o entrevista',por:'',fecha:a.today(),etapas:m.etapa||'',productos:'',poev:'',estado:Origen.esAut(orig)?'vigente':'por revisar',vacios:'',archivo:'',rol:'manual',orig,blob:'',mime:'text/plain',desc:'',paso:'',nchars:Math.min(t.length,60000),maquina:id}))&&await a.write('textos/'+code,{texto:t.slice(0,60000)})){
   if(M.texts)M.texts[code]={texto:t.slice(0,60000)};await guardarM(id,d=>({fuentes:[...new Set([...d.fuentes,code])]}));a.closeModal();a.toast('Guardado como '+code);a.render()}return}
 if(k==='vtxt'){a.modal('Texto leído de '+b.dataset.f,`<pre class="txt">${esc(((M.texts||{})[b.dataset.f]||{}).texto||'(vacío)')}</pre>`);return}
 if(k==='desv'&&m){if(await guardarM(id,d=>({fuentes:d.fuentes.filter(f=>f!==b.dataset.f)}))){a.toast(b.dataset.f+' ya no se usa en esta máquina (sigue en Fuentes)');a.render()}return}
 if(k==='vincular'&&m){const ids=[...document.querySelectorAll('[data-mqlink]:checked')].map(x=>x.dataset.mqlink);if(!ids.length){a.toast('Marca al menos uno');return}if(await guardarM(id,d=>({fuentes:[...new Set([...d.fuentes,...ids])]}))){a.toast('Agregado(s) ✓');a.render()}return}
 if(k==='obs'&&m){let t=b.dataset.tipo;if(!t){a.modal('¿Qué estás viendo?',`<div class="mqtipos">${K().TIPOS_OBS.map(x=>`<button data-mq="obs" data-id="${esc(id)}" data-tipo="${x.id}"><span aria-hidden="true">${icObs(x)}</span>${esc(x.t)}</button>`).join('')}</div>`);return}
  obsForm(id,null,t);if(b.dataset.tema){const s=document.getElementById('mo_tema');if(s)s.value=b.dataset.tema}return}
 if(k==='obsed'&&m){const o=m.obs.find(x=>x.id===b.dataset.o);if(o)obsForm(id,o,o.tipo);return}
 if(k==='osave'){obsSave(b.dataset.v);return}
 if(k==='obsdel'&&m){const o=m.obs.find(x=>x.id===b.dataset.o);if(!o||!confirm('¿Borrar la observación N.º '+(o.n||'')+'?'))return;if(await guardarM(id,d=>({obs:d.obs.filter(x=>x.id!==o.id)})))a.render();return}
 if((k==='sube'||k==='baja')&&m){
  const ps=m.obs.filter(o=>o.tipo==='paso').sort((x,y)=>(x.orden||1e9)-(y.orden||1e9)||String(x.ts).localeCompare(String(y.ts)));
  const i=ps.findIndex(o=>o.id===b.dataset.o),j=k==='sube'?i-1:i+1;if(i<0||j<0||j>=ps.length)return;
  [ps[i],ps[j]]=[ps[j],ps[i]];const ord={};ps.forEach((o,n)=>ord[o.id]=n+1);
  if(await guardarM(id,d=>({obs:d.obs.map(o=>ord[o.id]?{...o,orden:ord[o.id]}:o)})))a.render();return}
 if(k==='cz'&&m){const an=analisis(m),v=b.dataset.v;
  const marcar=o=>{if(o.id!==b.dataset.o)return o;const n={...o,cruce:o.cruce===v?'':v};if(v==='distinto'&&!n.manualDice){const cz=K().cruzar(an,o);if(cz.match)n.manualDice=cz.match.t}return n};
  if(await guardarM(id,d=>({obs:d.obs.map(marcar)})))a.render();return}
 if(k==='na'&&m){const t=b.dataset.t,na=!((m.temas||{})[t]||{}).na;if(await guardarM(id,d=>{const tm={...(d.temas||{})};tm[t]={...(tm[t]||{}),na};return{temas:tm}}))a.render();return}
 if(k==='generar'){generar(id);return}
 if(k==='gen2'){M.reemplazar=b.dataset.v;if(b.dataset.v==='n'){const mm=getM(id);await a.write('maquinas/'+id,{poev:''},true);M.reemplazar=null;a.closeModal();if(mm)generar(id)}else{a.closeModal();generar(id)}return}
 if(k==='informe'){informe(id);return}
 if(k==='anotar'){anotar(id);/* «Foto» desde Capturar: abre la cámara en el mismo toque */if(b.dataset.foto){const f=document.getElementById('capcamf');if(f)f.click()}return}
 if(k==='capcam'||k==='capgal'||k==='capdoc'){const x=document.getElementById(k+'f');if(x)x.click();return}
 if(k==='capfx'&&CAP){CAP.fotos.splice(+b.dataset.k,1);capPrev();return}
 if(k==='capdx'&&CAP){CAP.docs.splice(+b.dataset.k,1);capPrev();return}
 if(k==='capsave'){capGuardar();return}
 if(k==='bdmove'){bandejaMover();return}
 if(k==='bdx'){const x=bandeja().find(y=>y.id===b.dataset.o);if(!x||!confirm('¿Borrar «'+String(x.texto||'').slice(0,60)+'»?'))return;if(await guardarM(BANDEJA,d=>({items:d.items.filter(y=>y.id!==x.id)})))a.render();return}
 if(k==='sacar'){sacar(id);return}
 if(k==='x'){exportar(id,b.dataset.v);return}
 if(k==='xall'){await bajar('Anotaciones_todas_las_maquinas.csv',csv(lista().map(m=>getM(m.id))));return}
});
document.addEventListener('input',e=>{if(e.target.id==='capt'&&CAP){CAP.text=e.target.value;capPrev()}});
document.addEventListener('paste',e=>{if(!CAP||!e.target.closest||!e.target.closest('.cap'))return;const fs=[...((e.clipboardData||{}).files||[])].filter(f=>/^image\//.test(f.type));if(fs.length){e.preventDefault();capFotos(fs)}});
document.addEventListener('change',async e=>{
 const t=e.target,a=A&&A();if(!a)return;
 if(t.id==='mqfile'||t.id==='mqcam'){const fs=[...t.files];t.value='';if(!fs.length)return;
  if(t.id==='mqcam'&&camObs){camObs=false;fotoObs(fs[0]);return}
  if(M.up)subir(M.up,fs,t.id==='mqcam');return}
 if(t.id==='capm'&&CAP){CAP.maq=t.value;for(const f of CAP.fotos)if(!f.maq)f.maq=t.value;for(const d of CAP.docs)if(!d.maq)d.maq=t.value;capPrev();return}
 if((t.id==='capcamf'||t.id==='capgalf'||t.id==='capdocf')&&CAP){const fs=[...t.files];t.value='';if(!fs.length)return;
  if(t.id==='capdocf'){const L=lista();for(const f of fs)CAP.docs.push({file:f,maq:CAP.maq||K().maquinaDe(f.name.replace(/[._-]+/g,' '),L)});capPrev()}else capFotos(fs);return}
 if(t.dataset.capo&&CAP){const it=capItems()[+t.dataset.k];if(!it)return;const ov=CAP.over[it.key]=CAP.over[it.key]||{};ov[t.dataset.capo]=t.value;capPrev();return}
 if(t.dataset.capf&&CAP){const f=CAP.fotos[+t.dataset.k];if(!f)return;const k2=t.dataset.capf;f[k2]=k2==='va'?+t.value:t.value;capPrev();return}
 if(t.dataset.capd&&CAP){const d=CAP.docs[+t.dataset.k];if(d)d.maq=t.value;return}
 if(t.id==='mo_tipo'&&M.form){const F=M.form,f=CAMPOS[F.tipo]||CAMPOS.nota,cur={...F.o};for(const [k,,,ty] of f){const x=document.getElementById('mo_'+k);if(x)cur[k]=ty==='chk'?x.checked:x.value.trim()}
  const mq=a.val('mo_maq');obsForm(F.id,{...cur,foto:F.foto},t.value);const s2=document.getElementById('mo_maq');if(s2&&mq)s2.value=mq;return}
 if(t.dataset.mqf){const f=t.dataset.f,k=t.dataset.mqf,X=window.XTRA,patch=k==='rol'?{rol:t.value,tipo:X?X.rolName(t.value):t.value}:{orig:t.value,estado:Origen.esAut(t.value)?'vigente':'por revisar'};
  if(await a.write('fuentes/'+f,patch,true))a.toast('Guardado')}
});
['dragenter','dragover'].forEach(n=>document.addEventListener(n,e=>{const z=e.target.closest&&e.target.closest('[data-mqdz]');if(z){e.preventDefault();e.stopPropagation();z.classList.add('over')}},true));
document.addEventListener('dragleave',e=>{const z=e.target.closest&&e.target.closest('[data-mqdz]');if(z&&!z.contains(e.relatedTarget))z.classList.remove('over')});
document.addEventListener('drop',e=>{const z=e.target.closest&&e.target.closest('[data-mqdz]');if(!z)return;e.preventDefault();e.stopImmediatePropagation();z.classList.remove('over');const fs=[...((e.dataTransfer||{}).files||[])];if(fs.length)subir(z.dataset.mqdz,fs,false)},true);

window.XV=Object.assign(window.XV||{},{maquinas:vMaquinas,maquina:vMaquina});
})();
