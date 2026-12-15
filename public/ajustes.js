/* Configuración: todo lo que antes era fijo se edita aquí (nombres, tipos, secciones, tablas, campos, plantillas, capacitación, guía) */
(function(){
const A=()=>window.APP;
const S=()=>A().S();
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const slug=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^A-Za-z0-9]+/g,' ').trim().split(' ').map((w,i)=>i?w.charAt(0).toUpperCase()+w.slice(1).toLowerCase():w.toLowerCase()).join('').slice(0,30);
const getP=(o,p)=>String(p).split('.').reduce((x,k)=>x==null?x:x[k],o);
const setP=(o,p,v)=>{const k=String(p).split('.');let x=o;for(let i=0;i<k.length-1;i++)x=x[k[i]];x[k.at(-1)]=v};
const TABS=[['general','General'],['tipos','Tipos de documento'],['estructura','Secciones'],['tablas','Tablas y columnas'],['campos','Campos de fichas'],['plantillas','Plantillas'],['capacitacion','Capacitación'],['guia','Guía de redacción'],['respaldo','Respaldo y restablecer']];
const FT=[['','Texto corto'],['ta','Texto largo'],['num','Número'],['date','Fecha'],['chk','Sí / No'],['opt','Lista de opciones'],['sel','Origen (Autorizado / Observado)'],['src','Fuente (F-001…)']];
const GEN=[['lema','Frase grande del inicio'],['sub','Subtítulo del inicio'],['inicioFlujo','Entrada del mapa de procesos'],['finFlujo','Salida del mapa de procesos'],['meta','Meta: personas nivel 3 por documento y turno','num'],['maxPasos','Máximo de pasos por documento','num'],['maxPalabras','Máximo de palabras por acción','num'],['notaMin','Nota mínima para aprobar evaluación (%)','num'],['fichaPasos','Pasos en la ficha rápida','num'],['revisionMeses','Revisión periódica de documentos aprobados (cada cuántos meses)','num'],['avisoRevision','Avisar la revisión con cuántos días de anticipación','num']];
const CAMPOS_K=[['queso','Ficha de producto'],['etapa','Ficha de etapa (proceso)'],['persona','Ficha de persona'],['fuente','Ficha de fuente'],['tarea','Ficha de tarea']];
const NEW={tipos:()=>({id:'',nombre:''}),secs:()=>({id:'',t:'Nueva sección',tabla:'',ayuda:''}),cols:()=>({k:'',l:'',t:'',w:2,o:'',e:''}),responsables:()=>({rol:'',resp:''}),epp:()=>({item:'',obl:false}),inducciones:()=>({id:'',nombre:''}),secciones:()=>({t:'',items:''}),ejemplos:()=>({no:'',si:''}),conflictos:()=>({s:'',q:''}),vocab:()=>({t:'',no:'',d:''})};
const C={tab:'general',key:'',d:null,dirty:false};

/* ---------- borrador del tab ---------- */
function load(){
 const a=A(),c=S().config,g=a.G();C.dirty=false;
 switch(C.tab){
  case'general':return{g:Object.fromEntries(GEN.map(([k])=>[k,g[k]]))};
  case'tipos':return{tipos:a.tiposL().map(([id,nombre])=>({id,nombre})),old:a.tiposL().map(x=>x[0])};
  case'estructura':{const k=C.key||'default';C.key=k;return{secs:structuredClone(a.secciones(k==='default'?'\u0000':k)).map(s=>({...s,_old:1}))}}
  case'tablas':{const T=a.tablas(),k=T[C.key]?C.key:Object.keys(T)[0];C.key=k;const t=T[k];return{n:t.n,cols:structuredClone(t.cols).map(x=>({...x,_old:1}))}}
  case'campos':{const k=C.key&&CAMPOS_K.some(x=>x[0]===C.key)?C.key:'queso';C.key=k;const cols=k==='queso'?a.qf():k==='fuente'?a.ffields():k==='persona'?a.pfields():(Array.isArray((c.campos||{})[k])?c.campos[k]:[]);return{cols:structuredClone(cols).map(x=>({...x,_old:1}))}}
  case'plantillas':return structuredClone(a.plant());
  case'capacitacion':return{niveles:[...a.niv()],inducciones:a.ind().map(([id,nombre])=>({id,nombre})),secciones:((c.induccion||{}).secciones||[]).map(s=>({t:s.t,items:(s.items||[]).join('\n')}))};
  case'guia':{const x=a.guia();return{reglas:x.reglas.join('\n'),flujo:x.flujo.join('\n'),ejemplos:structuredClone(x.ejemplos),conflictos:structuredClone(x.conflictos),vocab:structuredClone(x.vocab)}}
 }return{};
}
const D=()=>{if(!C.d)C.d=load();return C.d};

/* ---------- piezas de formulario ---------- */
const lab=(t,inner)=>`<div><span class="sm mut" style="display:block;font-weight:700;margin-bottom:3px">${esc(t)}</span>${inner}</div>`;
function cell(p,v,f){const al=`aria-label="${esc(f.l)}"`;
 if(f.t==='chk')return`<label class="ck"><input type="checkbox" data-cv="${p}" ${v?'checked':''}> ${esc(f.l)}</label>`;
 if(f.t==='ta')return lab(f.l,`<textarea data-cv="${p}" ${al} ${f.ph?`placeholder="${esc(f.ph)}"`:''}>${esc(v)}</textarea>`);
 if(f.t==='sel')return lab(f.l,`<select data-cv="${p}" ${al}>${f.o.map(([k,l])=>`<option value="${esc(k)}" ${String(v??'')===String(k)?'selected':''}>${esc(l)}</option>`).join('')}</select>`);
 if(f.t==='ro')return lab(f.l,`<code style="display:block;padding:12px 0">${esc(v)||'—'}</code>`);
 return lab(f.l,`<input data-cv="${p}" ${f.t==='num'?'type="number" step="any"':''} value="${esc(v)}" ${al} ${f.ph?`placeholder="${esc(f.ph)}"`:''}>`)}
const mv=(p,i,n)=>`<div class="row" style="gap:4px;align-self:end"><button class="sm" data-ca="up" data-p="${p}" data-i="${i}" ${i?'':'disabled'} aria-label="Subir">↑</button><button class="sm" data-ca="down" data-p="${p}" data-i="${i}" ${i<n-1?'':'disabled'} aria-label="Bajar">↓</button><button class="x sm" data-ca="del" data-p="${p}" data-i="${i}" aria-label="Quitar">✕ Quitar</button></div>`;
function rows(path,fields,add){const arr=getP(D(),path)||[];
 return`<div class="et">${arr.map((r,i)=>`<div class="r">${(typeof fields==='function'?fields(r,i):fields).map(f=>cell(path+'.'+i+'.'+f.k,r[f.k],f)).join('')}${mv(path,i,arr.length)}</div>`).join('')||'<p class="mut sm">Vacío.</p>'}</div><button class="sm" data-ca="add" data-p="${path}" style="margin-top:8px">+ ${esc(add||'Agregar')}</button>`}
const save=(l='Guardar cambios')=>A().isAdmin?`<div class="row savebar"><button class="p" data-cs="save">${esc(l)}</button><button data-cs="undo">Descartar cambios</button>${C.dirty?'<span class="pc sm">Hay cambios sin guardar</span>':''}</div>`:'<p class="mut">Solo lectura.</p>';
function colFields(kind){const a=A();return(r)=>[{k:'l',l:'Nombre visible'},r._old?{k:'k',l:'Clave interna',t:'ro'}:{k:'k',l:'Clave interna (opcional)',ph:'se genera sola'},{k:'t',l:'Tipo de dato',t:'sel',o:FT},{k:'o',l:'Opciones (si es lista): A|B|C',ph:'Sí|No'},...(kind==='tabla'?[{k:'w',l:'Ancho relativo (1–10)',t:'num'}]:[]),...(kind==='queso'?[{k:'e',l:'Etapa donde se usa (para el diagrama)',t:'sel',o:[['','(ninguna)'],...a.etapas().map(e=>[e.id,e.id+' · '+e.nombre])]}]:[])]}

/* ---------- vistas por tab ---------- */
function tGeneral(){return`<div class="rec"><b>Empresa, logo y firmantes</b> (los nombres que salen en portadas, encabezados, Word, fichas y diagramas) se cambian en <a href="#empresa">Más → Empresa y formato</a>. Quien elabora es el usuario que inició sesión.</div><p class="mut">Textos del inicio, entrada y salida del mapa de procesos y metas. Si dejas un campo vacío se usa el valor de fábrica.</p>
 <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:4px 14px">${GEN.map(([k,l,t])=>cell('g.'+k,D().g[k],{k,l,t:t||''})).join('')}</div>${save()}
 <section><h2>Otros lugares donde se configura</h2><ul><li><a href="#empresa">Empresa y formato</a>: logo, razón social, firmantes y nota al pie.</li><li><a href="#procesos">Procesos</a>: etapas, su orden, flujo (qué etapa sigue), SIPOC y actividades de cada una.</li><li><a href="#quesos">Productos</a>: variedades, sus parámetros y qué etapas recorre cada una.</li><li><a href="#tareas" data-tcfg="auto">Tareas → Automatización</a>: qué tareas se crean solas y cuándo.</li><li><a href="#tareas" data-tcfg="practica">Tareas → Mi práctica</a>: fechas, horas, objetivos y plan semanal.</li><li><a href="#guia">Guía</a> · <a href="#diagramas">Diagramas</a> · <a href="#respaldo">Respaldo de datos</a></li></ul></section>`}
function tTipos(){const used={};A().poevs().forEach(p=>used[p.tipo||'POEV']=(used[p.tipo||'POEV']||0)+1);
 return`<p class="mut">Los tipos forman el código de cada documento (TIPO-ETAPA-001) y cada tipo puede tener su propia lista de secciones. La sigla de un tipo que ya tiene documentos no se cambia aquí: cambia el código del documento desde su editor.</p>
 ${rows('tipos',r=>[r.id&&(D().old||[]).includes(r.id)&&used[r.id]?{k:'id',l:`Sigla (${used[r.id]} doc.)`,t:'ro'}:{k:'id',l:'Sigla (mayúsculas, sin espacios)',ph:'POEV'},{k:'nombre',l:'Nombre completo'}],'Agregar tipo')}${save()}`}
function tablaOpts(){const a=A();return[['','Texto libre'],['portada','Portada (automática)'],['codigo','Código (automático)'],['version','Versión y fecha (automático)'],['cambios','Control de modificaciones'],['pasos','Pasos con fotos'],['anexos','Anexos fotográficos'],['diagrama','Diagrama de flujo (automático)'],['aprobacion','Firmas de elaboración y aprobación'],...Object.entries(a.tablas()).filter(([k])=>k!=='cambios').map(([k,t])=>[k,'Tabla: '+t.n])]}
function tEstructura(){const a=A(),e=S().config.estructura||{},k=C.key,own=k==='default'?!!e.default:!!e[k];
 return`<p class="mut">Define qué secciones tiene cada documento, en qué orden y de qué tipo es cada una (texto, tabla, pasos con fotos, diagrama automático…). Lo escrito en una sección se conserva aunque la muevas; si la quitas, sus datos quedan guardados pero no se muestran.</p>
 <div class="row" style="flex-wrap:nowrap;align-items:end"><div style="flex:1"><label for="cfk">Estructura de</label><select id="cfk" data-ck="1"><option value="default" ${k==='default'?'selected':''}>Todos los tipos (por defecto)</option>${a.tiposL().map(([id,n])=>`<option value="${esc(id)}" ${k===id?'selected':''}>${esc(n)}${e[id]?' · propia':''}</option>`).join('')}</select></div>${a.isAdmin&&k!=='default'?`<button data-cs="copy">Copiar la estructura por defecto</button>`:''}</div>
 <p class="sm">${own?'Este tipo tiene estructura propia.':k==='default'?'Usando la estructura de fábrica (24 secciones).':'Este tipo usa la estructura por defecto: al guardar, tendrá una propia.'}</p>
 ${rows('secs',r=>[{k:'t',l:'Título (con número si quieres)'},{k:'tabla',l:'Contenido',t:'sel',o:tablaOpts()},{k:'ayuda',l:'Ayuda para quien redacta',t:'ta'},{k:'tecnica',l:'Técnica: exige fuente y origen',t:'chk'},{k:'sinTexto',l:'Sin cuadro de texto',t:'chk'}],'Agregar sección')}
 ${save()}${a.isAdmin&&own?`<p><button class="x" data-cs="reset">${k==='default'?'Volver a las secciones de fábrica':'Quitar estructura propia (usar la por defecto)'}</button></p>`:''}`}
function tTablas(){const a=A(),T=a.tablas(),c=(S().config.campos||{}).tablas||{},k=C.key,isDef=k in a.DEF.tablas;
 return`<p class="mut">Columnas de las tablas de los documentos (parámetros, puntos de control, fallas, EPP…). Puedes renombrar, agregar, quitar y reordenar columnas o crear tablas nuevas y ponerlas como sección en «Secciones». Una tabla con columna de tipo «Origen» entra en el control de calidad del documento.</p>
 <div class="row" style="flex-wrap:nowrap;align-items:end"><div style="flex:1"><label for="cfk">Tabla</label><select id="cfk" data-ck="1">${Object.entries(T).map(([id,t])=>`<option value="${esc(id)}" ${k===id?'selected':''}>${esc(t.n)}${c[id]?' · modificada':''}${id in a.DEF.tablas?'':' · nueva'}</option>`).join('')}</select></div>${a.isAdmin?'<button data-cs="newtable">+ Nueva tabla</button>':''}</div>
 ${cell('n',D().n,{k:'n',l:'Nombre de la tabla'})}<h3 style="margin-top:14px">Columnas</h3>${rows('cols',colFields('tabla'),'Agregar columna')}${save()}
 ${a.isAdmin&&c[k]?`<p><button class="x" data-cs="reset">${isDef?'Volver a las columnas de fábrica':'Borrar esta tabla'}</button></p>`:''}`}
function tCampos(){const a=A(),k=C.key;
 return`<p class="mut">Campos de las fichas. Los campos que agregues aparecen en el formulario y en la vista de cada ficha${k==='queso'?'; si les asignas una etapa, salen como parámetros en el diagrama de flujo de cada producto':''}.</p>
 <div class="subtabs" style="margin:10px 0">${CAMPOS_K.map(([id,l])=>`<button class="${k===id?'on':''}" data-ck2="${id}">${esc(l)}</button>`).join('')}</div>
 ${rows('cols',colFields(k),'Agregar campo')}${save()}${a.isAdmin&&(S().config.campos||{})[k]?`<p><button class="x" data-cs="reset">Volver a los campos de fábrica</button></p>`:''}`}
function tPlant(){return`<p class="mut">Con estas filas parte cada documento nuevo. Después se pueden cambiar dentro de cada documento.</p><h3>Responsabilidades</h3>${rows('responsables',[{k:'rol',l:'Rol'},{k:'resp',l:'Responsabilidad',t:'ta'}],'Agregar rol')}<h3 style="margin-top:16px">Elementos de protección personal</h3>${rows('epp',[{k:'item',l:'EPP / medida'},{k:'obl',l:'Obligatorio',t:'chk'}],'Agregar EPP')}${save()}`}
function tCap(){const d=D();return`<p class="mut">Nombres de los niveles de la matriz (el nivel 3 es «opera solo» y es el que cuenta para la meta), inducciones obligatorias y checklist del día 1.</p>
 <h3>Niveles (0 a 4)</h3><div class="et">${d.niveles.map((n,i)=>`<div class="r">${cell('niveles.'+i,n,{l:'Nivel '+i})}</div>`).join('')}</div>
 <h3 style="margin-top:16px">Inducciones obligatorias</h3><p class="sm mut">La primera es requisito para quedar habilitado. Cambiar el código de una inducción que ya tiene registros hace que esos registros no se vean.</p>${rows('inducciones',[{k:'id',l:'Código',ph:'IND-SEG'},{k:'nombre',l:'Nombre'}],'Agregar inducción')}
 <h3 style="margin-top:16px">Checklist de inducción del día 1</h3>${rows('secciones',[{k:'t',l:'Bloque'},{k:'items',l:'Ítems (uno por línea)',t:'ta'}],'Agregar bloque')}${save()}`}
function tGuia(){return`<p class="mut">Lo que muestra la pantalla «Guía». Si dejas una lista vacía se usa la de fábrica.</p>${cell('reglas',D().reglas,{l:'Reglas de redacción (una por línea)',t:'ta'})}${cell('flujo',D().flujo,{l:'Método de levantamiento (un paso por línea)',t:'ta'})}
 <h3 style="margin-top:16px">Ejemplos (no / sí)</h3>${rows('ejemplos',[{k:'no',l:'Así no',t:'ta'},{k:'si',l:'Así sí',t:'ta'}],'Agregar ejemplo')}
 <h3 style="margin-top:16px">Qué hacer si…</h3>${rows('conflictos',[{k:'s',l:'Situación'},{k:'q',l:'Qué hacer',t:'ta'}],'Agregar caso')}
 <h3 style="margin-top:16px">Vocabulario de planta</h3>${rows('vocab',[{k:'t',l:'Término'},{k:'no',l:'No decir'},{k:'d',l:'Definición',t:'ta'}],'Agregar término')}${save()}`}
const CFGDOCS=[['general','Nombres y metas'],['listas','Tipos, niveles e inducciones'],['estructura','Secciones'],['campos','Tablas y campos'],['plantillas','Plantillas'],['guia','Guía'],['induccion','Checklist de inducción'],['tareas','Automatizaciones y categorías de tareas'],['practica','Datos y plan de la práctica'],['empresa','Empresa, logo y firmantes'],['diagramas','Registro de diagramas finales']];
function tResp(){const a=A(),c=S().config;return`<p class="mut">Guarda toda la configuración en un archivo para copiarla a otra planta o recuperarla. Los datos (documentos, etapas, tareas…) se respaldan en <a href="#respaldo">Respaldo</a>.</p>
 <div class="row"><button class="p" data-cs="export">Descargar configuración (.json)</button>${a.isAdmin?'<label class="ck" style="margin:0"><span class="sm">Importar configuración:</span> <input type="file" id="cfimp" accept=".json,application/json" style="min-height:0;width:auto"></label>':''}</div>
 ${a.isAdmin?`<h3 style="margin-top:20px">Restablecer a fábrica</h3><p class="sm mut">Marca lo que quieres volver a los valores de fábrica. No borra documentos, etapas ni tareas.</p><div class="et">${CFGDOCS.map(([k,l])=>`<label class="ck"><input type="checkbox" data-rs="${k}" ${c[k]?'':'disabled'}> ${esc(l)} ${c[k]?'<span class="chip">modificado</span>':'<span class="sm mut">(de fábrica)</span>'}</label>`).join('')}</div><p><button class="x" data-cs="factory">Restablecer lo marcado</button></p>`:''}`}
function vAjustes(){
 if(!C.dirty)C.d=null;
 const b={general:tGeneral,tipos:tTipos,estructura:tEstructura,tablas:tTablas,campos:tCampos,plantillas:tPlant,capacitacion:tCap,guia:tGuia,respaldo:tResp}[C.tab]||tGeneral;
 return`<p class="sm"><a href="#mas">← Más</a></p><h1>Configuración</h1><p class="lead">Nada es fijo: ajusta la plataforma a medida que vas levantando los procesos.</p>${A().isAdmin?'':'<p class="rec" role="note">🔒 Solo el <b>administrador</b> puede cambiar la configuración (es la misma para todos los usuarios). Aquí ves los valores vigentes.</p>'}
 <div class="subtabs" role="tablist">${TABS.map(([k,l])=>`<button class="${C.tab===k?'on':''}" data-ct="${k}" role="tab" aria-selected="${C.tab===k}">${l}</button>`).join('')}</div><div id="cfgb">${b()}</div>`;
}

/* ---------- guardar ---------- */
async function wcfg(id,data,merge){if(!await A().write('config/'+id,data,merge))return false;const c=S().config;c[id]=merge?{...(c[id]||{}),...data}:data;return true}
const ok=m=>{A().toast(m||'Configuración guardada');C.d=null;A().render()};
async function doSave(){
 const a=A(),d=D(),c=S().config;
 const clean=arr=>arr.map(({_old,...r})=>r);
 switch(C.tab){
  case'general':{const g={};for(const [k,,t] of GEN){const v=d.g[k];g[k]=t==='num'?(v===''||v==null?'':+v):String(v??'').trim()}if(await wcfg('general',g))ok();return}
  case'tipos':{const L=d.tipos.map(x=>({id:String(x.id||'').trim().toUpperCase().replace(/[^A-Z0-9]/g,''),nombre:String(x.nombre||'').trim()})).filter(x=>x.id);
   if(new Set(L.map(x=>x.id)).size!==L.length){a.toast('Hay siglas repetidas');return}if(!L.length){a.toast('Debe quedar al menos un tipo');return}
   const lost=[...new Set(a.poevs().map(p=>p.tipo||'POEV'))].filter(t=>!L.some(x=>x.id===t));if(lost.length&&!confirm('Hay documentos del tipo '+lost.join(', ')+' que quitaste. Seguirán existiendo pero el tipo no aparecerá en las listas. ¿Continuar?'))return;
   if(await wcfg('listas',{tipos:L.map(x=>({...x,nombre:x.nombre||x.id}))},true))ok();return}
  case'estructura':{const ids=new Set();const secs=clean(d.secs).map(s=>{let id=String(s.id||'').trim()||slug(s.t)||('s'+a.rid());while(ids.has(id))id+='_2';ids.add(id);const o={id,t:String(s.t||'').trim()||id};if(s.tabla)o.tabla=s.tabla;if(String(s.ayuda||'').trim())o.ayuda=String(s.ayuda).trim();if(s.tecnica)o.tecnica=1;if(s.sinTexto)o.sinTexto=1;return o});
   if(!secs.length){a.toast('Debe quedar al menos una sección');return}
   const e={...(c.estructura||{})};e[C.key]=secs;if(await wcfg('estructura',e))ok();return}
  case'tablas':case'campos':{const ks=new Set(),bad=[];const cols=clean(d.cols).filter(x=>String(x.l||'').trim()).map(x=>{let k=String(x.k||'').trim()||slug(x.l)||('c'+a.rid());if(ks.has(k)){bad.push(x.l);k+='2'}ks.add(k);const o={k,l:String(x.l).trim(),t:x.t||'',w:Math.min(10,Math.max(1,+x.w||2)),o:String(x.o||'').trim(),e:x.e||''};return o});
   if(C.tab==='tablas'){if(!cols.length){a.toast('La tabla necesita al menos una columna');return}const t={...((c.campos||{}).tablas||{})};t[C.key]={n:String(d.n||'').trim()||C.key,cols};if(await wcfg('campos',{tablas:t},true))ok();return}
   if(await wcfg('campos',{[C.key]:cols},true))ok();return}
  case'plantillas':{if(await wcfg('plantillas',{responsables:d.responsables.filter(r=>r.rol||r.resp),epp:d.epp.filter(r=>r.item).map(r=>({item:r.item,obl:!!r.obl}))}))ok();return}
  case'capacitacion':{const inds=d.inducciones.map(x=>({id:String(x.id||'').trim().toUpperCase(),nombre:String(x.nombre||'').trim()})).filter(x=>x.id);
   const r1=await wcfg('listas',{niveles:d.niveles.map((n,i)=>String(n||'').trim()||a.DEF.niveles[i]),inducciones:inds},true);
   const r2=r1&&await wcfg('induccion',{secciones:d.secciones.filter(s=>s.t||s.items).map(s=>({t:String(s.t||'').trim(),items:String(s.items||'').split('\n').map(x=>x.trim()).filter(Boolean)}))});if(r2)ok();return}
  case'guia':{const L=s=>String(s||'').split('\n').map(x=>x.trim()).filter(Boolean);const f=(arr,ks)=>arr.filter(r=>ks.some(k=>String(r[k]||'').trim()));
   if(await wcfg('guia',{reglas:L(d.reglas),flujo:L(d.flujo),ejemplos:f(d.ejemplos,['no','si']),conflictos:f(d.conflictos,['s','q']),vocab:f(d.vocab,['t','d'])}))ok();return}
 }
}
async function doReset(){
 const a=A(),c=S().config;
 if(C.tab==='estructura'){if(!confirm('¿Quitar esta estructura?'))return;const e={...(c.estructura||{})};delete e[C.key];if(await wcfg('estructura',e))ok('Estructura restablecida');return}
 if(C.tab==='tablas'){const isDef=C.key in a.DEF.tablas;if(!confirm(isDef?'¿Volver a las columnas de fábrica? Los datos de columnas agregadas quedan guardados pero no se muestran.':'¿Borrar esta tabla? Si está como sección de algún tipo, quítala también en «Secciones».'))return;const t={...((c.campos||{}).tablas||{})};delete t[C.key];if(!isDef)C.key='';if(await wcfg('campos',{tablas:t},true))ok('Tabla restablecida');return}
 if(C.tab==='campos'){if(!confirm('¿Volver a los campos de fábrica?'))return;if(await wcfg('campos',{[C.key]:null},true))ok('Campos restablecidos')}
}

/* ---------- eventos ---------- */
document.addEventListener('click',async ev=>{
 const cf=ev.target.closest('[data-cfg]');if(cf){const [t,k]=cf.dataset.cfg.split('-');C.tab=t;C.key=k||'';C.d=null}
 const b=ev.target.closest('[data-ct],[data-ca],[data-cs],[data-ck2]');if(!b||!document.getElementById('cfgb'))return;const a=A();
 if(b.dataset.ct){if(C.dirty&&!confirm('Tienes cambios sin guardar en esta pestaña. ¿Salir sin guardar?'))return;C.tab=b.dataset.ct;C.key='';C.d=null;a.render();return}
 if(b.dataset.ck2){if(C.dirty&&!confirm('¿Cambiar sin guardar?'))return;C.key=b.dataset.ck2;C.d=null;a.render();return}
 if(b.dataset.ca){const p=b.dataset.p,arr=getP(D(),p),i=+b.dataset.i,last=p.split('.').at(-1);
  if(b.dataset.ca==='add')arr.push((NEW[last]||(()=>({})))());
  else if(b.dataset.ca==='del'){const r=arr[i];if(r&&r._old&&!confirm('¿Quitar esta fila?'))return;arr.splice(i,1)}
  else{const j=b.dataset.ca==='up'?i-1:i+1;if(j<0||j>=arr.length)return;[arr[i],arr[j]]=[arr[j],arr[i]]}
  C.dirty=true;a.render();return}
 const k=b.dataset.cs;
 if(k==='save'){b.disabled=true;try{await doSave()}finally{b.disabled=false}return}
 if(k==='undo'){C.d=null;a.render();return}
 if(k==='reset')return doReset();
 if(k==='copy'){C.d.secs=structuredClone(a.secciones('\u0000'));C.dirty=true;a.render();a.toast('Copiada: ajústala y guarda');return}
 if(k==='newtable'){const n=prompt('Nombre de la nueva tabla (ej.: Insumos y dosis)');if(!n)return;let id=slug(n)||('t'+a.rid());while(a.tablas()[id])id+='2';const t={...((S().config.campos||{}).tablas||{})};t[id]={n:n.trim(),cols:[{k:'item',l:'Ítem',t:'',w:3,o:'',e:''},{k:'detalle',l:'Detalle',t:'',w:4,o:'',e:''}]};if(await wcfg('campos',{tablas:t},true)){C.key=id;ok('Tabla creada: agrégala como sección en «Secciones»')}return}
 if(k==='export'){const data=JSON.stringify({tipo:'configuracion-poev',fecha:a.today(),config:S().config},null,1);try{await a.dl.save({filename:'Configuracion_POEV_'+a.today()+'.json',data})}catch(e){if(!e||e.code!=='declined')a.toast(e.message)}return}
 if(k==='factory'){const ks=[...document.querySelectorAll('[data-rs]:checked')].map(x=>x.dataset.rs);if(!ks.length){a.toast('Marca qué restablecer');return}if(!confirm('¿Restablecer '+ks.length+' grupo(s) a los valores de fábrica?'))return;let n=0;for(const x of ks)if(await a.del('config/'+x)){delete S().config[x];n++}ok(n+' grupo(s) restablecidos')}
});
document.addEventListener('change',async ev=>{const t=ev.target;
 if(t.id==='cfk'&&t.dataset.ck){if(C.dirty&&!confirm('¿Cambiar sin guardar?')){t.value=C.key;return}C.key=t.value;C.d=null;A().render();return}
 if(t.id==='cfimp'&&t.files&&t.files[0]){const a=A();try{const j=JSON.parse(await t.files[0].text()),cfg=j.config||j;if(typeof cfg!=='object'||Array.isArray(cfg))throw new Error('Archivo no válido');const ks=Object.keys(cfg).filter(k=>cfg[k]&&typeof cfg[k]==='object');if(!confirm('Se reemplazarán '+ks.length+' grupos de configuración ('+ks.join(', ')+'). ¿Continuar?'))return;let n=0;for(const k of ks)if(await wcfg(k,cfg[k]))n++;ok(n+' grupos importados')}catch(e){a.toast('No se pudo importar: '+e.message)}t.value='';return}
 if(t.dataset.cv)sync(t);
});
function sync(t){if(!C.d)return;const p=t.dataset.cv;setP(C.d,p,t.type==='checkbox'?t.checked:t.value);if(!C.dirty){C.dirty=true;const s=document.querySelector('[data-cs=undo]');if(s&&!s.nextElementSibling)s.insertAdjacentHTML('afterend','<span class="pc sm">Hay cambios sin guardar</span>')}}
document.addEventListener('input',ev=>{if(ev.target.dataset&&ev.target.dataset.cv)sync(ev.target)});
window.XV=Object.assign(window.XV||{},{ajustes:vAjustes});
window.CFG={open:(tab,key)=>{C.tab=tab;C.key=key||'';C.d=null;location.hash='ajustes'}};
})();
