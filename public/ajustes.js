/* Configuración, edición de la guía y respaldo de los ajustes. */
(function(){
const A=()=>window.APP;
const S=()=>A().S();
const esc=window.escapeHTML;
const slug=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^A-Za-z0-9]+/g,' ').trim().split(' ').map((w,i)=>i?w.charAt(0).toUpperCase()+w.slice(1).toLowerCase():w.toLowerCase()).join('').slice(0,30);
const getP=(o,p)=>String(p).split('.').reduce((x,k)=>x==null?x:x[k],o);
const setP=(o,p,v)=>{const k=String(p).split('.');let x=o;for(let i=0;i<k.length-1;i++)x=x[k[i]];x[k.at(-1)]=v};
/* índice por tema (auditoría, tercera entrega): reemplaza las siete pestañas, que a 1024 px dejaban Plantillas fuera de la vista */
const TEMAS=[['Empresa',[['empresa','Empresa y formato','Nombre, logo, firmantes y formato de impresión'],['general','Mapa y límites','Entrada y salida del mapa, máximos por documento y revisión periódica'],['rubro','Rubro y vocabulario','Palabras que ve la gente, requisitos que aplican y entradas del menú'],['organizacion','Sedes, unidades y perfiles','Estructura de la organización y permisos a medida']]],
 ['Documentos',[['tipos','Tipos de documento','Siglas y nombres que forman el código'],['estructura','Secciones','Qué secciones tiene cada tipo y en qué orden'],['plantillas','Plantillas','Responsables y EPP con que parte cada documento']]],
 ['Datos',[['tablas','Tablas y columnas','Columnas de parámetros, controles, fallas y otras tablas'],['campos','Campos de fichas','Campos extra de productos, etapas y fuentes']]]];
const FT=[['','Texto corto'],['ta','Texto largo'],['num','Número'],['date','Fecha'],['chk','Sí / No'],['opt','Lista de opciones'],['sel','Origen (Autorizado / Observado)'],['src','Fuente (F-001…)']];
const LIMITES=[
 ['Mapa de procesos','procesos',[
   ['inicioFlujo','Entrada del proceso'],['finFlujo','Salida del proceso']]],
 ['Límites de contenido','manuales',[
   ['maxPasos','Pasos por documento','num'],['maxPalabras','Palabras por acción','num'],['fichaPasos','Pasos en la ficha rápida','num']]],
 ['Revisión y aprobación','aprobado',[
   ['revisionMeses','Revisar cada (meses)','num'],['avisoRevision','Avisar con anticipación (días)','num'],
   ['separarFunciones','Impedir que quien elabora o valida un documento también lo apruebe','chk']]],
 ['Consulta en terreno','guia',[
   ['canalConsulta','A quién acudir si no hay un procedimiento vigente','', 'Ej. Llamar a la jefatura de turno, anexo 214']]]
];
const GEN=LIMITES.flatMap(([, ,campos])=>campos);
const CAMPOS_K=[['producto','Ficha de producto'],['etapa','Ficha de etapa (proceso)'],['fuente','Ficha de fuente']];
const NEW={tipos:()=>({id:'',nombre:''}),secs:()=>({id:'',t:'Nueva sección',tabla:'',ayuda:''}),cols:()=>({k:'',l:'',t:'',w:2,o:'',e:''}),responsables:()=>({rol:'',resp:''}),epp:()=>({item:'',obl:false}),secciones:()=>({t:'',items:''}),ejemplos:()=>({no:'',si:''}),conflictos:()=>({s:'',q:''}),vocab:()=>({t:'',no:'',d:''})};
const C={tab:'general',key:'',d:null,dirty:false,abiertas:new WeakSet()};

/* ---------- borrador del tab ---------- */
function load(){
 const a=A(),c=S().config,g=a.G();C.dirty=false;
 switch(C.tab){
  case'general':return{g:Object.fromEntries(GEN.map(([k])=>[k,g[k]]))};
  case'tipos':return{tipos:a.tiposL().map(([id,nombre])=>({id,nombre})),old:a.tiposL().map(x=>x[0])};
  case'estructura':{const k=C.key||'default';C.key=k;return{secs:structuredClone(a.secciones(k==='default'?'\u0000':k)).map(s=>({...s,_old:1}))}}
  case'tablas':{const T=a.tablas(),k=T[C.key]?C.key:Object.keys(T)[0];C.key=k;const t=T[k];return{n:t.n,cols:structuredClone(t.cols).map(x=>({...x,_old:1}))}}
  case'campos':{const k=C.key&&CAMPOS_K.some(x=>x[0]===C.key)?C.key:'producto';C.key=k;const cols=k==='producto'?a.qf():k==='fuente'?a.ffields():(Array.isArray((c.campos||{})[k])?c.campos[k]:[]);return{cols:structuredClone(cols).map(x=>({...x,_old:1}))}}
  case'plantillas':return structuredClone(a.plant());
  case'rubro':{const r=c.rubro||{},pol={...POL_DEF,...(r.politica||{})},oc=r.menuOcultar||[];
   return{rubro:r.rubro||'',pol,menu:Object.fromEntries(MENU_OPC.map(([k])=>[k,!oc.includes(k)])),voc:Object.fromEntries(window.Vocab.CLAVES.map(k=>[k.replace(/\./g,'~'),(r.propio||{})[k]||'']))}}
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
const RESF={};
function rows(path,fields,add,res){const arr=getP(D(),path)||[];if(res)RESF[path]=res;
 const fila=(r,i)=>`${(typeof fields==='function'?fields(r,i):fields).map(f=>cell(path+'.'+i+'.'+f.k,r[f.k],f)).join('')}${mv(path,i,arr.length)}`;
 /* con resumen, cada fila se pliega (las nuevas vienen abiertas): Secciones pasaba de 5000 px de alto */
 const lista=res?arr.map((r,i)=>`<details class="cfr" data-p="${path}" data-i="${i}" ${!r._old||C.abiertas.has(r)?'open':''}><summary>${/^\d/.test(String(r.t||""))?"":`<b class="cfrn">${i+1}</b>`}<span class="cfrs">${esc(res(r))}</span></summary><div class="r">${fila(r,i)}</div></details>`).join(''):arr.map((r,i)=>`<div class="r">${fila(r,i)}</div>`).join('');
 return`<div class="et${res?' cfrl':''}">${lista||'<p class="mut sm">Vacío.</p>'}</div>${res&&arr.length>1?`<p class="sm"><button class="sm" data-ca="abrir" data-p="${path}">Abrir todas</button> <button class="sm" data-ca="cerrar" data-p="${path}">Plegar todas</button></p>`:''}<button class="sm" data-ca="add" data-p="${path}" style="margin-top:8px">+ ${esc(add||'Agregar')}</button>`}
const TIPO_L=Object.fromEntries(FT);
const resSec=r=>{const o=(tablaOpts().find(x=>x[0]===(r.tabla||''))||['','Texto libre'])[1];return[(r.t||'(sin título)'),o,...(r.opcional?['opcional']:[]),...(r.tecnica?['técnica']:[])].join(' · ')};
const resCol=r=>[(r.l||'(sin nombre)'),TIPO_L[r.t||'']||'Texto corto',...(r.o?['opciones: '+r.o]:[])].join(' · ');
/* barra de guardado fija al pie: dice si hay «Cambios sin guardar» o si todo está «Guardado» */
const estadoG=()=>C.dirty?'<span class="cfst sin" id="cfst" role="status">● Cambios sin guardar</span>':'<span class="cfst ok" id="cfst" role="status">✔ Guardado</span>';
const save=(l='Guardar cambios')=>A().isAdmin?`<div class="row savebar">${estadoG()}<button class="p" data-cs="save">${esc(l)}</button><button data-cs="undo" ${C.dirty?'':'disabled'}>Descartar cambios</button></div>`:'<p class="mut">Solo lectura.</p>';
function colFields(kind){const a=A();return(r)=>[{k:'l',l:'Nombre visible'},r._old?{k:'k',l:'Clave interna',t:'ro'}:{k:'k',l:'Clave interna (opcional)',ph:'se genera sola'},{k:'t',l:'Tipo de dato',t:'sel',o:FT},{k:'o',l:'Opciones (si es lista): A|B|C',ph:'Sí|No'},...(kind==='tabla'?[{k:'w',l:'Ancho relativo (1–10)',t:'num'}]:[]),...(kind==='producto'?[{k:'e',l:'Etapa donde se usa (para el diagrama)',t:'sel',o:[['','(ninguna)'],...a.etapas().map(e=>[e.id,e.id+' · '+e.nombre])]}]:[])]}

/* ---------- vistas por tab ---------- */
function tGeneral(){
 const g=D().g;
 return `<p class="mut sm">Si dejas un campo vacío, se usará su valor predeterminado.</p>
 ${LIMITES.map(([titulo,icono,campos])=>`<fieldset class="cfg-grupo" ${A().isAdmin?'':'disabled'}>
   <legend>${NAVEG.icono(icono)}${titulo}</legend><div>
   ${campos.map(([k,l,t,ph])=>cell('g.'+k,g[k],{k,l,t,ph})).join('')}
   </div></fieldset>`).join('')}${save()}`}
function tTipos(){const used={};A().poevs().forEach(p=>used[p.tipo||'POEV']=(used[p.tipo||'POEV']||0)+1);
 return`<p class="mut">Los tipos forman el código de cada documento (TIPO-ETAPA-001) y cada tipo puede tener su propia lista de secciones. La sigla de un tipo que ya tiene documentos no se cambia aquí: cambia el código del documento desde su editor.</p>
 ${rows('tipos',r=>[r.id&&(D().old||[]).includes(r.id)&&used[r.id]?{k:'id',l:`Sigla (${used[r.id]} doc.)`,t:'ro'}:{k:'id',l:'Sigla (mayúsculas, sin espacios)',ph:'POEV'},{k:'nombre',l:'Nombre completo'}],'Agregar tipo')}${save()}`}
function tablaOpts(){const a=A();return[['','Texto libre'],['portada','Portada (automática)'],['codigo','Código (automático)'],['version','Versión y fecha (automático)'],['cambios','Control de modificaciones'],['pasos','Pasos con fotos'],['anexos','Anexos fotográficos'],['diagrama','Diagrama de flujo (automático)'],['aprobacion','Firmas de elaboración y aprobación'],...Object.entries(a.tablas()).filter(([k])=>k!=='cambios').map(([k,t])=>[k,'Tabla: '+t.n])]}
function tEstructura(){const a=A(),e=S().config.estructura||{},k=C.key,own=k==='default'?!!e.default:!!e[k];
 return`<p class="mut">Las secciones son obligatorias salvo que marques «Opcional». Las automáticas nunca bloquean la aprobación. Define qué secciones tiene cada documento, en qué orden y de qué tipo es cada una (texto, tabla, pasos con fotos, diagrama automático…). Lo escrito en una sección se conserva aunque la muevas; si la quitas, sus datos quedan guardados pero no se muestran.</p>
 <div class="row" style="flex-wrap:nowrap;align-items:end"><div style="flex:1"><label for="cfk">Estructura de</label><select id="cfk" data-ck="1"><option value="default" ${k==='default'?'selected':''}>Todos los tipos (por defecto)</option>${a.tiposL().map(([id,n])=>`<option value="${esc(id)}" ${k===id?'selected':''}>${esc(n)}${e[id]?' · propia':''}</option>`).join('')}</select></div>${a.isAdmin&&k!=='default'?`<button data-cs="copy">Copiar la estructura por defecto</button>`:''}</div>
 <p class="sm">${own?'Este tipo tiene estructura propia.':k==='default'?'Usando la estructura de fábrica (24 secciones).':'Este tipo usa la estructura por defecto: al guardar, tendrá una propia.'}</p>
 ${rows('secs',r=>[{k:'t',l:'Título (con número si quieres)'},{k:'tabla',l:'Contenido',t:'sel',o:tablaOpts()},{k:'ayuda',l:'Ayuda para quien redacta',t:'ta'},...(window.Secciones.AUTO.includes(r.tabla)?[]:[{k:'opcional',l:'Opcional',t:'chk'}]),{k:'tecnica',l:'Técnica: exige fuente y origen',t:'chk'},{k:'sinTexto',l:'Sin cuadro de texto',t:'chk'}],'Agregar sección',resSec)}
 ${save()}${a.isAdmin&&own?`<p><button class="x" data-cs="reset">${k==='default'?'Volver a las secciones de fábrica':'Quitar estructura propia (usar la por defecto)'}</button></p>`:''}`}
function tTablas(){const a=A(),T=a.tablas(),c=(S().config.campos||{}).tablas||{},k=C.key,isDef=k in a.DEF.tablas;
 return`<p class="mut">Columnas de las tablas de los documentos (parámetros, puntos de control, fallas, EPP…). Puedes renombrar, agregar, quitar y reordenar columnas o crear tablas nuevas y ponerlas como sección en «Secciones». Una tabla con columna de tipo «Origen» entra en el control de calidad del documento.</p>
 <div class="row" style="flex-wrap:nowrap;align-items:end"><div style="flex:1"><label for="cfk">Tabla</label><select id="cfk" data-ck="1">${Object.entries(T).map(([id,t])=>`<option value="${esc(id)}" ${k===id?'selected':''}>${esc(t.n)}${c[id]?' · modificada':''}${id in a.DEF.tablas?'':' · nueva'}</option>`).join('')}</select></div>${a.isAdmin?'<button data-cs="newtable">+ Nueva tabla</button>':''}</div>
 ${cell('n',D().n,{k:'n',l:'Nombre de la tabla'})}<h3 style="margin-top:14px">Columnas</h3>${rows('cols',colFields('tabla'),'Agregar columna',resCol)}${save()}
 ${a.isAdmin&&c[k]?`<p><button class="x" data-cs="reset">${isDef?'Volver a las columnas de fábrica':'Borrar esta tabla'}</button></p>`:''}`}
function tCampos(){const a=A(),k=C.key;
 return`<p class="mut">Campos de las fichas. Los campos que agregues aparecen en el formulario y en la vista de cada ficha${k==='producto'?'; si les asignas una etapa, salen como parámetros en el diagrama de flujo de cada producto':''}.</p>
 <div class="subtabs" style="margin:10px 0">${CAMPOS_K.map(([id,l])=>`<button class="${k===id?'on':''}" data-ck2="${id}">${esc(l)}</button>`).join('')}</div>
 ${rows('cols',colFields(k),'Agregar campo',resCol)}${save()}${a.isAdmin&&(S().config.campos||{})[k]?`<p><button class="x" data-cs="reset">Volver a los campos de fábrica</button></p>`:''}`}
function tPlant(){return`<p class="mut">Con estas filas parte cada documento nuevo. Después se pueden cambiar dentro de cada documento.</p><h3>Responsabilidades</h3>${rows('responsables',[{k:'rol',l:'Rol'},{k:'resp',l:'Responsabilidad',t:'ta'}],'Agregar rol')}<h3 style="margin-top:16px">Elementos de protección personal</h3>${rows('epp',[{k:'item',l:'EPP / medida'},{k:'obl',l:'Obligatorio',t:'chk'}],'Agregar EPP')}${save()}`}
function tGuia(){return`<p class="mut">Lo que muestra la pantalla «Guía». Si dejas una lista vacía se usa la de fábrica.</p>${cell('reglas',D().reglas,{l:'Reglas de redacción (una por línea)',t:'ta'})}${cell('flujo',D().flujo,{l:'Método de levantamiento (un paso por línea)',t:'ta'})}
 <h3 style="margin-top:16px">Ejemplos (no / sí)</h3>${rows('ejemplos',[{k:'no',l:'Así no',t:'ta'},{k:'si',l:'Así sí',t:'ta'}],'Agregar ejemplo')}
 <h3 style="margin-top:16px">Qué hacer si…</h3>${rows('conflictos',[{k:'s',l:'Situación'},{k:'q',l:'Qué hacer',t:'ta'}],'Agregar caso')}
 <h3 style="margin-top:16px">${esc(T('vocabulario'))}</h3>${rows('vocab',[{k:'t',l:'Término'},{k:'no',l:'No decir'},{k:'d',l:'Definición',t:'ta'}],'Agregar término')}${save()}`}
const CFGDOCS=[['general','Nombres y metas'],['listas','Tipos de documento'],['estructura','Secciones'],['campos','Tablas y campos'],['plantillas','Plantillas'],['guia','Guía'],['empresa','Empresa, logo y firmantes'],['diagramas','Registro de diagramas finales']];
function tResp(){const a=A(),c=S().config;return`<p class="mut">Guarda toda la configuración en un archivo para copiarla a otra planta o recuperarla.</p>
 <div class="row"><button class="p" data-cs="export">Descargar configuración (.json)</button>${a.isAdmin?'<label class="ck" style="margin:0"><span class="sm">Importar configuración:</span> <input type="file" id="cfimp" accept=".json,application/json" style="min-height:0;width:auto"></label>':''}</div>
 ${a.isAdmin?`<h3 style="margin-top:20px">Restablecer a fábrica</h3><p class="sm mut">Marca lo que quieres volver a los valores de fábrica. No borra documentos ni etapas.</p><div class="et">${CFGDOCS.map(([k,l])=>`<label class="ck"><input type="checkbox" data-rs="${k}" ${c[k]?'':'disabled'}> ${esc(l)} ${c[k]?'<span class="chip">modificado</span>':'<span class="sm mut">(de fábrica)</span>'}</label>`).join('')}</div><p><button class="x" data-cs="factory">Restablecer lo marcado</button></p>`:''}`}
function editarGuia(){
 if(!A().isAdmin)return '<a href="#guia">Volver a la guía</a>';
 if(C.tab!=='guia'){C.tab='guia';C.d=null;C.dirty=false}
 if(!C.dirty)C.d=null;
 return `<p><a href="#guia">← Guía</a></p><h1>Editar la guía</h1><div id="cfgb">${tGuia()}</div>`;
}
function vAjustes(){
 if(C.tab==='guia'){C.tab='general';C.dirty=false}
 if(!C.dirty)C.d=null;
 const b={organizacion:tOrg,rubro:tRubro,general:tGeneral,empresa:()=>window.XV.empresa(true),tipos:tTipos,estructura:tEstructura,tablas:tTablas,campos:tCampos,plantillas:tPlant}[C.tab]||tGeneral;
 const act=TEMAS.flatMap(([,L])=>L).find(x=>x[0]===C.tab)||TEMAS[0][1][1];
 return`<div class="pgh"><h1>Configuración</h1><a class="sm" href="#mas">Ver menú completo</a></div>${A().isAdmin?'':'<p class="rec" role="note">Solo el <b>supervisor</b> puede cambiar la configuración (es la misma para todos los usuarios). Aquí ves los valores vigentes.</p>'}
 <div class="cfgl"><nav class="cfgx" aria-label="Temas de configuración">${TEMAS.map(([t,L])=>`<div class="cfgg"><b class="cfgh">${esc(t)}</b>${L.map(([k,l,d])=>`<button type="button" data-ct="${k}" class="${C.tab===k?'on':''}" ${C.tab===k?'aria-current="page"':''}><span>${esc(l)}</span><small>${esc(d)}</small></button>`).join('')}</div>`).join('')}
  <div class="cfgg"><b class="cfgh">Más</b><a href="#multirubro">Catálogos y rubros</a><a href="#respaldo">Respaldo de la configuración</a></div></nav>
 <div class="cfgm"><div class="cfgsel"><label for="cfgsel">Ajuste</label><select id="cfgsel">${TEMAS.map(([t,L])=>`<optgroup label="${esc(t)}">${L.map(([k,l])=>`<option value="${k}" ${C.tab===k?'selected':''}>${esc(l)}</option>`).join('')}</optgroup>`).join('')}</select><p class="sm"><a href="#multirubro">Catálogos y rubros</a> · <a href="#respaldo">Respaldo de la configuración</a></p></div>
 <h2 class="cfgt">${esc(act[1])}</h2><div id="cfgb">${b()}</div></div></div>`;
}

/* ---------- rubro y vocabulario (config/rubro) ----------
   Rubro principal: copia el vocabulario, la política de requisitos y el menú de su paquete (paquetes/*.json). Encima, la
   organización puede cambiar cualquier palabra (campo «propio») y decidir qué requisitos aplican y qué entradas ve. */
const POL_DEF={pcc:true,epp:true,segbad:true}; // sin rubro elegido: lo de siempre (planta de alimentos)
const POL_OPC=[['pcc','Exigir puntos críticos de control (PCC/HACCP): sin criterio de control no se aprueba'],['epp','Exigir elementos de protección personal (EPP) cuando el documento los marca'],['segbad','Alertar si un texto parece anular o puentear un dispositivo de seguridad']];
const MENU_OPC=[['mapa',()=>'Mapa de procesos'],['maquinas',()=>T('Equipos')],['mantencion',()=>'Mantención'],['registros',()=>'Registros en terreno'],['pedido',()=>'Pedido de insumos'],['detenciones',()=>'Detenciones'],['capturar',()=>'Capturar'],['indicadores',()=>'Indicadores'],['kpi',()=>'KPI y metas'],['riesgos',()=>'Matriz de riesgos'],['capacitacion',()=>'Capacitación'],['fuentes',()=>'Fuentes']];
const VOC_L={'lugar':'Dónde se trabaja («observado en…»)','lugar.titulo':'Título del grupo del menú','area':'Etiqueta del área en el encabezado','area.def':'Área por defecto','equipo':'Equipo (singular)','equipos':'Equipos (plural)','Equipo':'Equipo (singular, con mayúscula)','Equipos':'Equipos (menú y títulos)','equipo.nuevo':'Botón para agregar un equipo','operador':'Quien ejecuta la tarea','producto':'Producto (singular)','productos':'Productos (plural)','Productos':'Productos (títulos)','origen.autorizado':'Dato autorizado','origen.autorizado.largo':'Dato autorizado (explicado)','origen.observado':'Dato observado, por validar','origen.observado.corto':'Dato observado (corto)','vocabulario':'Título del glosario','ej.operacion':'Ejemplo de operación','ej.primero':'Ejemplo de primer paso','ej.etapa':'Ejemplo de qué agrupa una etapa','ej.funcion':'Ejemplo de para qué sirve un equipo'};
let PAQ=null; // paquetes disponibles (GET /api/multirubro); null = sin consultar, [] = no disponibles
async function cargarPaquetes(){try{const r=await fetch('/api/multirubro',{credentials:'same-origin'});PAQ=r.ok?((await r.json()).paquetes||[]):[]}catch(e){PAQ=[]}if(C.tab==='rubro')A().render()}
function tRubro(){
 const a=A(),d=D(),r=S().config.rubro||{},p=(PAQ||[]).find(x=>x.id===d.rubro),base=window.Vocab.dicDe({vocabulario:p?p.vocabulario:(d.rubro===r.rubro?r.vocabulario:{})});
 if(PAQ===null){PAQ=[];cargarPaquetes()}
 const ops=[['','Sin rubro (las palabras de siempre)'],...(PAQ||[]).map(x=>[x.id,x.nombre]),...(r.rubro&&!(PAQ||[]).some(x=>x.id===r.rubro)?[[r.rubro,r.nombre||r.rubro]]:[])];
 return`<p class="mut">El rubro define las palabras que ve la gente (por ejemplo, «Equipos médicos» en vez de «Máquinas»), qué requisitos impiden aprobar un documento y qué entradas muestra el menú. Las claves guardadas no cambian: cambiar una palabra no altera ningún documento.</p>
 ${cell('rubro',d.rubro,{k:'rubro',l:'Rubro principal',t:'sel',o:ops})}${a.isAdmin?'<p class="sm mut">Al elegir otro rubro se proponen su vocabulario, sus requisitos y su menú; revisa y guarda.</p>':''}
 <h3 style="margin-top:16px">Requisitos que aplican</h3>${POL_OPC.map(([k,l])=>cell('pol.'+k,d.pol[k],{k,l,t:'chk'})).join('')}
 <h3 style="margin-top:16px">Entradas del menú</h3><p class="sm mut">Quitar una entrada no borra nada: la pantalla sigue disponible por su enlace.</p>${MENU_OPC.map(([k,l])=>cell('menu.'+k,d.menu[k],{k,l:'Mostrar «'+l()+'»',t:'chk'})).join('')}
 <h3 style="margin-top:16px">Vocabulario</h3><p class="sm mut">Vacío = la palabra del rubro (en gris).</p>
 <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:4px 14px">${window.Vocab.CLAVES.map(k=>cell('voc.'+k.replace(/\./g,'~'),d.voc[k.replace(/\./g,'~')],{k,l:VOC_L[k]||k,ph:base[k]})).join('')}</div>${save()}`}

/* ---------- guardar ---------- */
async function wcfg(id,data,merge){if(!await A().write('config/'+id,data,merge))return false;const c=S().config;c[id]=merge?{...(c[id]||{}),...data}:data;return true}
const ok=m=>{C.dirty=false;A().toast(m||'Configuración guardada');C.d=null;A().render()};
async function doSave(){
 const a=A(),d=D(),c=S().config;
 const clean=arr=>arr.map(({_old,...r})=>r);
 switch(C.tab){
  case'rubro':{const r=S().config.rubro||{},p=(PAQ||[]).find(x=>x.id===d.rubro);
   const propio={};for(const k of window.Vocab.CLAVES){const v=String(d.voc[k.replace(/\./g,'~')]||'').trim();if(v)propio[k]=v.slice(0,80)}
   const doc={rubro:d.rubro,nombre:p?p.nombre:(d.rubro===r.rubro?r.nombre||'':''),version:p?p.version:(d.rubro===r.rubro?r.version||0:0),
    vocabulario:p?p.vocabulario:(d.rubro===r.rubro?r.vocabulario||{}:{}),politica:{pcc:!!d.pol.pcc,epp:!!d.pol.epp,segbad:!!d.pol.segbad},
    menuOcultar:MENU_OPC.map(([k])=>k).filter(k=>!d.menu[k]),propio,
    terminos:p?p.terminos:(d.rubro===r.rubro?r.terminos||{}:{}),apoyo:p?(p.etapas||[]).filter(e=>e.tipo==='apoyo').map(e=>e.codigo):(d.rubro===r.rubro?r.apoyo||[]:[])};
   if(await wcfg('rubro',doc))ok('Rubro y vocabulario guardados');return}
  case'general':{const g={};for(const [k,,t] of GEN){const v=d.g[k];g[k]=t==='chk'?v===true:t==='num'?(v===''||v==null?'':+v):String(v??'').trim()}if(await wcfg('general',g))ok();return}
  case'tipos':{const L=d.tipos.map(x=>({id:String(x.id||'').trim().toUpperCase().replace(/[^A-Z0-9]/g,''),nombre:String(x.nombre||'').trim()})).filter(x=>x.id);
   if(new Set(L.map(x=>x.id)).size!==L.length){a.toast('Hay siglas repetidas');return}if(!L.length){a.toast('Debe quedar al menos un tipo');return}
   const lost=[...new Set(a.poevs().map(p=>p.tipo||'POEV'))].filter(t=>!L.some(x=>x.id===t));if(lost.length&&!confirm('Hay documentos del tipo '+lost.join(', ')+' que quitaste. Seguirán existiendo pero el tipo no aparecerá en las listas. ¿Continuar?'))return;
   if(await wcfg('listas',{tipos:L.map(x=>({...x,nombre:x.nombre||x.id}))},true))ok();return}
  case'estructura':{const ids=new Set();const secs=clean(d.secs).map(s=>{let id=String(s.id||'').trim()||slug(s.t)||('s'+a.rid());while(ids.has(id))id+='_2';ids.add(id);const o={id,t:String(s.t||'').trim()||id};if(s.tabla)o.tabla=s.tabla;if(String(s.ayuda||'').trim())o.ayuda=String(s.ayuda).trim();if(s.opcional&&!window.Secciones.AUTO.includes(s.tabla))o.opcional=1;if(s.tecnica)o.tecnica=1;if(s.sinTexto)o.sinTexto=1;return o});
   if(!secs.length){a.toast('Debe quedar al menos una sección');return}
   const e={...(c.estructura||{})};e[C.key]=secs;if(await wcfg('estructura',e))ok();return}
  case'tablas':case'campos':{const ks=new Set(),bad=[];const cols=clean(d.cols).filter(x=>String(x.l||'').trim()).map(x=>{let k=String(x.k||'').trim()||slug(x.l)||('c'+a.rid());if(ks.has(k)){bad.push(x.l);k+='2'}ks.add(k);const o={k,l:String(x.l).trim(),t:x.t||'',w:Math.min(10,Math.max(1,+x.w||2)),o:String(x.o||'').trim(),e:x.e||''};return o});
   if(C.tab==='tablas'){if(!cols.length){a.toast('La tabla necesita al menos una columna');return}const t={...((c.campos||{}).tablas||{})};t[C.key]={n:String(d.n||'').trim()||C.key,cols};if(await wcfg('campos',{tablas:t},true))ok();return}
   if(await wcfg('campos',{[C.key]:cols},true))ok();return}
  case'plantillas':{if(await wcfg('plantillas',{responsables:d.responsables.filter(r=>r.rol||r.resp),epp:d.epp.filter(r=>r.item).map(r=>({item:r.item,obl:!!r.obl}))}))ok();return}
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
 const b=ev.target.closest('[data-ct],[data-ca],[data-cs],[data-ck2]');if(!b||!document.getElementById('cfgb'))return;const a=A();
 if(b.dataset.ct){if(C.dirty&&!confirm('Tienes cambios sin guardar en esta pestaña. ¿Salir sin guardar?'))return;C.tab=b.dataset.ct;C.key='';C.d=null;a.render();return}
 if(b.dataset.ck2){if(C.dirty&&!confirm('¿Cambiar sin guardar?'))return;C.key=b.dataset.ck2;C.d=null;a.render();return}
 if(b.dataset.ca){const p=b.dataset.p,arr=getP(D(),p),i=+b.dataset.i,last=p.split('.').at(-1);
  if(b.dataset.ca==='abrir'||b.dataset.ca==='cerrar'){arr.forEach(r=>b.dataset.ca==='abrir'?C.abiertas.add(r):C.abiertas.delete(r));document.querySelectorAll(`details.cfr[data-p="${p}"]`).forEach(d=>d.open=b.dataset.ca==='abrir');return}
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
 if(t.dataset.cv){sync(t);if(C.tab==='estructura'&&t.dataset.cv.endsWith('.tabla'))A().render();
  if(C.tab==='rubro'&&t.dataset.cv==='rubro'){const p=(PAQ||[]).find(x=>x.id===t.value);if(p){C.d.pol={...POL_DEF,...p.politica};const oc=(p.menu&&p.menu.ocultar)||[];C.d.menu=Object.fromEntries(MENU_OPC.map(([k])=>[k,!oc.includes(k)]))}A().render()}}
});
function sync(t){if(!C.d)return;const p=t.dataset.cv;setP(C.d,p,t.type==='checkbox'?t.checked:t.value);if(!C.dirty){C.dirty=true;const s=document.getElementById('cfst');if(s)s.outerHTML=estadoG();const u=document.querySelector('[data-cs=undo]');if(u)u.disabled=false}
 const r=t.closest('details.cfr');if(r&&RESF[r.dataset.p]){const x=r.querySelector(':scope>summary .cfrs'),row=(getP(C.d,r.dataset.p)||[])[+r.dataset.i];if(x&&row)x.textContent=RESF[r.dataset.p](row)}}
document.addEventListener('input',ev=>{if(ev.target.dataset&&ev.target.dataset.cv)sync(ev.target)});
document.addEventListener('toggle',ev=>{const d=ev.target;if(!d.matches||!d.matches('details.cfr')||!C.d)return;const r=(getP(C.d,d.dataset.p)||[])[+d.dataset.i];if(r){if(d.open)C.abiertas.add(r);else C.abiertas.delete(r)}},true);
document.addEventListener('change',ev=>{const t=ev.target;if(t.id!=='cfgsel')return;if(C.dirty&&!confirm('Tienes cambios sin guardar en este ajuste. ¿Salir sin guardar?')){t.value=C.tab;return}C.tab=t.value;C.key='';C.d=null;A().render();const s=document.getElementById('cfgsel');if(s)s.focus()});
/* ---------- sedes, unidades y perfiles (api/auth.js: organizacion, unidad_*, perfil_*) ----------
   Una persona con unidad asignada ve y edita solo los documentos de su unidad y de las que cuelgan de ella (más los de toda la
   organización). Un perfil parte de un rol y solo le quita permisos. Se asignan en Mi cuenta → Usuarios. */
let ORG=null,ORGE=null;const OF={u:null,p:null};
async function orgPost(body){const r=await fetch('/api/auth',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});let d={};try{d=await r.json()}catch(e){}if(!r.ok)throw new Error(d.error||'No se pudo guardar');return d}
async function cargarOrg(){try{ORG=await orgPost({action:'organizacion'});ORGE=null}catch(e){ORG={unidades:[],perfiles:[],permisos:[],base:{}};ORGE=e.message}if(C.tab==='organizacion')A().render()}
const ROLN={admin:'Supervisor',aprobador:'Aprobador',editor:'Creador de documentos',validador:'Validador / Operador',lector:'Solo lectura'};
function arbol(L){const hijos=p=>L.filter(x=>(x.padre||null)===p),out=[],vistos=new Set();const ir=(p,n)=>{for(const x of hijos(p)){if(vistos.has(x.id))continue;vistos.add(x.id);out.push([x,n]);ir(x.id,n+1)}};ir(null,0);L.forEach(x=>{if(!vistos.has(x.id))out.push([x,0])});return out}
function tOrg(){
 const me=A().me()||{},adm=(me.permisos||[]).includes('usuarios.admin');
 if(!adm){const L=me.unidades||[];return`<p class="mut">La estructura la administra quien gestiona los usuarios.${me.unidad?` Tu acceso está acotado a <b>${esc((L.find(x=>x.id===me.unidad)||{}).nombre||me.unidad)}</b> y lo que cuelga de ella.`:''}${me.perfil?` Tu perfil: <b>${esc(me.perfil.nombre)}</b>.`:''}</p>`+(L.length?`<ul>${arbol(L).map(([x,n])=>`<li style="margin-left:${n*18}px">${esc(x.nombre)} <span class="mut sm">${esc(x.id)}</span></li>`).join('')}</ul>`:'')}
 if(!ORG){cargarOrg();return'<p class="mut">Cargando…</p>'}
 const U=ORG.unidades,Pf=ORG.perfiles,fu=OF.u||{id:'',nombre:'',tipo:'unidad',padre:''},fp=OF.p||{clave:'',nombre:'',base:'editor',permisos:(ORG.base||{}).editor||[]},baseP=(ORG.base||{})[fp.base]||[],edP=!!OF.p&&!OF.p._nuevo;
 return`${ORGE?`<p class="rec" role="alert">${esc(ORGE)}</p>`:''}<p class="mut">Ordena la organización en sedes y unidades. A quien asignes una unidad (en <b>Mi cuenta → Usuarios</b>) verá y editará solo los documentos de esa unidad y de las que cuelgan de ella, además de los que son de toda la organización; lo que cree quedará en su unidad. Catálogos y configuración son comunes.</p>
 <h3>Sedes y unidades</h3>${U.length?`<div class="orgl">${arbol(U).map(([x,n])=>`<div class="r" style="padding-left:${n*20}px"><span class="who">${esc(x.nombre)}<small>${x.tipo==='sede'?'Sede':'Unidad'} · ${esc(x.id)}</small></span><div class="ctl"><button type="button" class="sm" data-org="ued" data-id="${esc(x.id)}">Editar</button><button type="button" class="sm x" data-org="ubo" data-id="${esc(x.id)}">Borrar</button></div></div>`).join('')}</div>`:'<p class="sm mut">Aún no hay unidades: toda la organización ve todos los documentos.</p>'}
 <fieldset class="orgf"><legend>${OF.u?'Editar unidad':'Nueva sede o unidad'}</legend>
  <label for="ou-id">Código</label><input id="ou-id" value="${esc(fu.id)}" ${OF.u?'readonly':''} placeholder="Ej.: SANTIAGO o BODEGA-1" autocapitalize="characters" spellcheck="false">
  <label for="ou-n">Nombre</label><input id="ou-n" value="${esc(fu.nombre)}" maxlength="80">
  <label for="ou-t">Tipo</label><select id="ou-t"><option value="sede"${fu.tipo==='sede'?' selected':''}>Sede</option><option value="unidad"${fu.tipo!=='sede'?' selected':''}>Unidad</option></select>
  <label for="ou-p">Depende de</label><select id="ou-p"><option value="">— (nivel superior)</option>${arbol(U).filter(([x])=>x.id!==fu.id).map(([x,n])=>`<option value="${esc(x.id)}"${x.id===fu.padre?' selected':''}>${'· '.repeat(n)}${esc(x.nombre)}</option>`).join('')}</select>
  <div class="acts"><button type="button" class="p sm" data-org="ugu">Guardar unidad</button>${OF.u?'<button type="button" class="sm" data-org="uno">Cancelar</button>':''}</div></fieldset>
 <h3 style="margin-top:18px">Perfiles propios</h3><p class="sm mut">Un perfil parte de un rol y le quita permisos (por ejemplo, un aprobador que no edita). Nunca da más que su rol.</p>
 ${Pf.length?Pf.map(x=>`<div class="r"><span class="who">${esc(x.nombre)}<small>${esc(ROLN[x.base]||x.base)}${x.origen?' · sugerido por el rubro':''} · ${(x.permisos||[]).map(k=>esc(((ORG.permisos||[]).find(p=>p.k===k)||{}).t||k)).join(', ')||'solo lectura'}</small></span><div class="ctl"><button type="button" class="sm" data-org="ped" data-id="${esc(x.clave)}">Editar</button><button type="button" class="sm x" data-org="pbo" data-id="${esc(x.clave)}">Borrar</button></div></div>`).join(''):'<p class="sm mut">Aún no hay perfiles propios.</p>'}
 <fieldset class="orgf"><legend>${edP?'Editar perfil':'Nuevo perfil'}</legend>
  <label for="op-c">Código</label><input id="op-c" value="${esc(fp.clave)}" ${edP?'readonly':''} placeholder="Ej.: jefe-turno" autocapitalize="none" spellcheck="false">
  <label for="op-n">Nombre</label><input id="op-n" value="${esc(fp.nombre)}" maxlength="60">
  <label for="op-b">Rol base</label><select id="op-b" ${edP?'disabled':''}>${Object.keys(ROLN).map(r=>`<option value="${r}"${r===fp.base?' selected':''}>${ROLN[r]}</option>`).join('')}</select>
  <div class="orgp">${(ORG.permisos||[]).map(p=>`<label class="ckl"><input type="checkbox" data-perm="${esc(p.k)}"${(fp.permisos||[]).includes(p.k)?' checked':''}${baseP.includes(p.k)?'':' disabled'}><span>${esc(p.t)}${baseP.includes(p.k)?'':' <small>(su rol no lo tiene)</small>'}</span></label>`).join('')}</div>
  <div class="acts"><button type="button" class="p sm" data-org="pgu">Guardar perfil</button>${OF.p?'<button type="button" class="sm" data-org="pno">Cancelar</button>':''}</div></fieldset>`;
}
document.addEventListener('change',ev=>{if(ev.target.id!=='op-b'||C.tab!=='organizacion')return;const b=ev.target.value;OF.p={clave:document.getElementById('op-c').value,nombre:document.getElementById('op-n').value,base:b,permisos:(ORG.base||{})[b]||[],_nuevo:true};A().render()});
document.addEventListener('click',async ev=>{const b=ev.target.closest&&ev.target.closest('[data-org]');if(!b||C.tab!=='organizacion')return;const a=A(),k=b.dataset.org,v=id=>document.getElementById(id);
 const fin=d=>{if(d&&d.unidades){ORG={...ORG,unidades:d.unidades,perfiles:d.perfiles}}a.render()};
 try{
  if(k==='ued'){OF.u={...ORG.unidades.find(x=>x.id===b.dataset.id)};a.render();return}
  if(k==='uno'){OF.u=null;a.render();return}
  if(k==='ugu'){const d=await orgPost({action:'unidad_guardar',id:v('ou-id').value,nombre:v('ou-n').value,tipo:v('ou-t').value,padre:v('ou-p').value});OF.u=null;a.toast('Unidad guardada');return fin(d)}
  if(k==='ubo'){if(!confirm('¿Borrar la unidad '+b.dataset.id+'?'))return;const d=await orgPost({action:'unidad_borrar',id:b.dataset.id});a.toast('Unidad borrada');return fin(d)}
  if(k==='ped'){const x=ORG.perfiles.find(p=>p.clave===b.dataset.id);OF.p={...x,permisos:[...(x.permisos||[])]};a.render();return}
  if(k==='pno'){OF.p=null;a.render();return}
  if(k==='pgu'){const permisos=[...document.querySelectorAll('[data-perm]:checked')].map(x=>x.dataset.perm);const d=await orgPost({action:'perfil_guardar',clave:v('op-c').value,nombre:v('op-n').value,base:v('op-b').value,permisos});OF.p=null;a.toast('Perfil guardado');return fin(d)}
  if(k==='pbo'){if(!confirm('¿Borrar el perfil? Quienes lo tengan quedan solo con su rol.'))return;const d=await orgPost({action:'perfil_borrar',clave:b.dataset.id});a.toast('Perfil borrado');return fin(d)}
 }catch(e){a.toast(e.message)}
});
window.XV=Object.assign(window.XV||{},{ajustes:vAjustes,'editar-guia':editarGuia});
window.CFG={respaldo:()=>`<details class="card" id="cfgb"><summary>Configuración de la planta</summary>${tResp()}</details>`};
})();
