{
const $=s=>document.querySelector(s);
const h=window.escapeHTML;
const COLS=window.coleccionesActivas;
const RESPALDO=[...COLS,'registros','personas','capac','tareas','bitacora','textos'];
const S={};COLS.forEach(c=>S[c]={});
let db=null,assets=null,user=null,dl=null,audit=null,canW=false,isAdmin=false,canAprob=false,loaded={},ME={name:'',role:''},Dbase=null;
/* datos de la empresa (Más → Configuración → Empresa). Kairoth es multiempresa: por defecto, el nombre con que la Supersuite
   habilitó la empresa; nada de una empresa aparece en otra. */
const EMP=()=>({nombre:(ME.empresa&&ME.empresa.nombre)||'',planta:T('area.def'),aprobN:'',aprobC:'Jefatura',revN:'',revC:'',elabN:'',elabC:'',pie:'Copia impresa no controlada: verificar que la versión sea la vigente.',logo:'',...(S.config.empresa||{})});
const yo=()=>ME.name||EMP().elabN||'';
const ESTADOS=Estados.flujo('documento').estados; // public/estados.js: motor de estados único
/* ---------- valores por defecto: todo se puede cambiar en Más → Configuración ---------- */
const DEF_GENERAL={empresa:'',area:'Producción',elab:'',elabCargo:'Responsable de procesos',aprob:'',aprobCargo:'Jefatura',meta:2,maxPasos:12,maxPalabras:15,notaMin:80,fichaPasos:6,revisionMeses:12,avisoRevision:60,inicioFlujo:'Entradas e insumos',finFlujo:'Producto o servicio entregado'};
/* nombres de empresa y firmantes: vienen de Más → Configuración → Empresa y formato (config.empresa); quien elabora es el usuario que inició sesión */
const G=()=>{const g={...DEF_GENERAL};for(const [k,v] of Object.entries(S.config.general||{}))if(v!==''&&v!=null)g[k]=v;const E=EMP();g.empresa=E.nombre||g.empresa;g.area=E.planta||g.area;g.aprob=E.aprobN||g.aprob;g.aprobCargo=E.aprobC||g.aprobCargo;g.elab=E.elabN||ME.name||g.elab;g.elabCargo=E.elabC||g.elabCargo;['meta','maxPasos','maxPalabras','notaMin','fichaPasos','revisionMeses','avisoRevision'].forEach(k=>g[k]=+g[k]||DEF_GENERAL[k]);return g};
const DEF_TIPOS=[['POEV','POEV · Procedimiento estándar operacional visual'],['POE','POE · Procedimiento operacional estándar'],['MAQ','Manual de operación de maquinaria'],['IT','Instrucción de trabajo'],['FT','Ficha técnica'],['CHK','Checklist / lista de verificación'],['LYM','Limpieza y mantención']];
const LST=()=>S.config.listas||{};
const tiposL=()=>{const t=LST().tipos;return Array.isArray(t)&&t.length?t.map(x=>[x.id,x.nombre||x.id]):DEF_TIPOS};
const tipoNom=t=>(tiposL().find(x=>x[0]===t)||[t,t])[1];
const tipoDe=p=>p.tipo||'POEV';
const ORIG=()=>Origen.opciones(); // [clave, etiqueta]: se guarda la clave ('autorizado'/'observado'), se muestra la palabra del rubro
const {AUTO,DEFAULT_SEC,estructura,sk,sx,conTexto,tablaTiene,vacia,siempre}=window.Secciones;
/* con la política del rubro (config/rubro.politica.epp=false) la sección de EPP se ofrece, pero no impide aprobar */
const secciones=t=>{const L=estructura(S.config.estructura||{},t),pol=window.Evaluacion.politicaDe({politica:(S.config.rubro||{}).politica});return pol.epp?L:L.map(s=>s.tabla==='epp'&&!s.opcional?{...s,opcional:true}:s)};
/* campos: {k: clave, l: etiqueta, t: tipo ('' texto, ta, chk, date, num, sel=origen, src=fuente, opt=lista), w: ancho, o: opciones "A|B", e: etapa} */
const fl=a=>a.map(([k,l,t,w,o,e])=>({k,l,t:t||'',w:w||2,o:o||'',e:e||''}));
/* tablas estándar: viven en evaluacion.js, compartidas con el servidor (qué columnas son datos técnicos con origen y fuente) */
const DEF_TABLAS=window.Evaluacion.TABLAS_BASE;
const CAMPOS=()=>S.config.campos||{};
const tablas=()=>window.Evaluacion.tablasDe(CAMPOS());
const tcols=k=>(tablas()[k]||{}).cols||[];
const SPECIAL_T=['portada','codigo','version','pasos','anexos','diagrama','firmas','aprobacion'];

const vacio=p=>!(p.pasos||[]).length&&!(p.parametros||[]).length&&!Object.values(p.sec||{}).some(x=>x&&(x.t||x.na));
const riesgosText=p=>{const s=secciones(tipoDe(p)).find(s=>/seguridad|riesgo/i.test(s.id+' '+s.t));return s?sx(p,s.id).t||'':''};
const SYMS=[['★','s1','Punto crítico de calidad / inocuidad (PCC)'],['⚠','s2','Riesgo de seguridad'],['✋','s3','Punto clave de habilidad']];
// qué significa cada señal, en palabras de planta, y qué cambia en el diagrama
const SYMX={'★':['Punto crítico','si se hace mal se pierde la calidad o la inocuidad. En el diagrama crea la decisión «¿Cumple?»; en «Cómo se sabe que cumple» anota el criterio (ej.: pH 6,5–6,7).'],'⚠':['Riesgo','cuidado con la seguridad de la persona (quemadura, corte, químico, carga). El paso se marca en rojo; anota el riesgo y cómo evitarlo.'],'✋':['Punto clave','el truco del oficio que hace la diferencia y que se aprende mirando a quien lo sabe hacer.']};
const destino=(s,i,n)=>window.FLOW&&FLOW.destino?FLOW.destino(s,i,n).t:'';
const sinoTxt=(s,i,n)=>s.sino?`${s.sino} → ${destino(s,i,n)}`:'';
// criterio ★ y riesgo ⚠ de un paso (los documentos antiguos tenían un solo campo «control»)
const partes=s=>window.FLOW&&FLOW.partes?FLOW.partes(s):{crit:String((s&&s.control)||''),riesgo:''};
// lo que acompaña a un paso, en el orden en que se lee: criterio, riesgo y qué hacer si no resulta
const pasoExtra=(s,i,n)=>{const q=partes(s);return[q.crit?'★ Criterio: '+q.crit:'',q.riesgo?'⚠ Riesgo: '+q.riesgo:'',s.sino?'Si no resulta: '+sinoTxt(s,i,n):''].filter(Boolean)};
const DEF_QF=fl([['formato','Formato / presentación','',2],['seProduce','¿Se produce?','opt',2,'Por confirmar|Sí|No'],['especificacion','Especificación principal','',2],['envase','Envase','',2],['vidaUtil','Vida útil','',2],['notas','Notas','ta']]);
const qf=()=>{const c=CAMPOS().producto;return Array.isArray(c)&&c.length?c:DEF_QF};
const DEF_FF=fl([['titulo','Título del manual / fuente'],['tipo','Tipo (PDF, Word, foto, nota, audio)'],['por','Entregado por'],['fecha','Fecha recepción','date'],['etapas','Etapa(s)'],['productos','Producto(s)'],['poev','POEV a los que alimenta'],['vacios','Vacíos o contradicciones detectadas','ta'],['archivo','Archivo original']]);
const ffields=()=>{const c=CAMPOS().fuente;return Array.isArray(c)&&c.length?c:DEF_FF};
/* entrada genérica para un campo configurable: id del input = pre+k */
function fieldInput(f,v,pre){const id=pre+f.k,lab=`<label for="${id}">${h(f.l)}</label>`;
  if(f.t==='chk')return`<label class="ck"><input type="checkbox" id="${id}" ${v===true||v==='Sí'?'checked':''}> ${h(f.l)}</label>`;
  if(f.t==='ta')return lab+`<textarea id="${id}">${h(v)}</textarea>`;
  if(f.t==='opt'){const o=String(f.o||'').split('|').map(x=>x.trim()).filter(Boolean);return lab+`<select id="${id}"><option value=""></option>${o.map(x=>`<option ${v===x?'selected':''}>${h(x)}</option>`).join('')}</select>`}
  if(f.t==='sel')return lab+`<select id="${id}"><option value="">(sin clasificar)</option>${ORIG().map(([k,t])=>`<option value="${k}" ${Origen.clave(v)===k?'selected':''}>${h(t)}</option>`).join('')}</select>`;
  return lab+`<input id="${id}" value="${h(v)}" ${f.t==='date'?'type="date"':f.t==='num'?'type="number" step="any"':''} ${f.t==='src'?'list="fl"':''}>`}
const fieldVal=(f,pre)=>{const e=document.getElementById(pre+f.k);if(!e)return'';return f.t==='chk'?e.checked:e.value.trim()};
const fieldShow=(f,v)=>f.t==='chk'?(v?'Sí':'No'):f.t==='date'?fmtD(v):v;
const PC='[PENDIENTE DE VALIDACIÓN]',CT='[CONTRADICCIÓN]';
const F={etapa:'',producto:'',estado:'',tipo:'',q:'',nl:false};
const PEST={poevTab:'pasos'};
const today=()=>Region.hoyAqui(); // «hoy» en la zona horaria de la organización (Configuración → Empresa y formato → Región)
const fmtD=s=>{if(!s)return'';const m=/^(\d{4})-(\d\d)-(\d\d)/.exec(s);return m?m[3]+'-'+m[2]+'-'+m[1]:s};
const parseD=s=>{const m=/^(\d{4})-(\d\d)-(\d\d)/.exec(s||'');return m?new Date(+m[1],+m[2]-1,+m[3]):null};
const isoD=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const addBiz=(s,n)=>{const d=parseD(s);if(!d)return'';let k=0;while(k<n){d.setDate(d.getDate()+1);if(d.getDay()%6)k++}return isoD(d)};
const rid=()=>Math.random().toString(36).slice(2,10);
const img=id=>window.blobUrl(id);
const toast=m=>{const t=document.createElement('div');t.className='toast';t.setAttribute('role','status');t.textContent=m;document.body.append(t);setTimeout(()=>t.remove(),2600)};
const banner=m=>{$('#banner').innerHTML=m?'<div class="banner">'+h(m)+'</div>':''};

/* ---------- data helpers ---------- */
const etapas=()=>Object.entries(S.etapas).map(([id,e])=>({id,...e})).sort((a,b)=>(a.orden||99)-(b.orden||99));
const etOrd=c=>S.etapas[c]?.orden||99;
const etName=c=>S.etapas[c]?.nombre||c||'';
/* encabezado de una etapa en listas: si el código no está en Procesos no se repite «EST · EST»; quien puede gestionarlo ve «Etapa por verificar» */
const etTitulo=c=>!c?'Sin etapa':S.etapas[c]?`${h(c)} · ${h(S.etapas[c].nombre||'')}`:`${h(c)}${canW&&loaded.etapas?' · <span class="chip etvc">Etapa por verificar</span>':''}`;
const productos=()=>Object.entries(S.productos).map(([id,q])=>({id,...q})).sort((a,b)=>(a.orden||99)-(b.orden||99));
const qName=c=>S.productos[c]?.nombre||c;
const poevs=()=>Object.entries(S.poev).map(([id,p])=>({...p,codigo:id})).sort((a,b)=>etOrd(a.etapa)-etOrd(b.etapa)||a.codigo.localeCompare(b.codigo));
const activos=()=>poevs().filter(p=>p.estado!=='Obsoleto');
/* datos por validar: las mismas marcas, con lugar, que cuenta la evaluación común (Inicio, lista, ficha y Pendientes) */
const pendCount=p=>window.Evaluacion.marcas(p,{secciones:secciones(tipoDe(p)),tablas:tablas()}).length;
const stCls=e=>'chip st-'+String(e||'Borrador').split(' ')[0];
const origChip=o=>Origen.esAut(o)?`<span class="chip st-Aprobado">${h(T('origen.autorizado'))}</span>`:o?`<span class="chip st-Borrador">${h(T('origen.observado'))}</span>`:'<span class="chip">Sin clasificar</span>';
/* versión que rige en planta mientras se prepara una nueva (el servidor la anota al abrir la versión nueva) */
const vigenteDe=p=>p&&p.vigente&&p.vigente.v&&(p.estado||'Borrador')!=='Aprobado'&&p.estado!=='Obsoleto'?p.vigente:null;
/* Documento de la carga inicial que sigue vacío («contenido por levantar»): al crear un documento de esa etapa y tipo se llena ese
   en vez de dejarlo abandonado y crear un código duplicado. Nunca toca un documento creado o editado por alguien. */
const LLENAS=['responsables','epp','cambios'];
const hueco=(et,tp)=>Object.keys(S.poev).sort().find(c=>{const p=S.poev[c];if(!p||p.etapa!==et||(p.tipo||'POEV')!==tp||(p.estado||'Borrador')!=='Borrador'||+p.version>0||p.proceso||!vacio(p)||(p.cambios||[]).length!==1||!/por levantar/i.test((p.cambios[0]||{}).desc||'')||!new RegExp('^'+tp+'-'+et+'-\\d+$').test(c))return false;return Object.entries(p).every(([k,v])=>!Array.isArray(v)||!v.length||LLENAS.includes(k))});
const codeFor=(et,tp)=>hueco(et,tp)||nextCode(et,tp);
/* código para un documento nuevo: si la persona eligió «Crear otro» frente al documento vacío de la etapa, ese queda libre */
const codigoNuevo=(et,tp,C)=>{const hc=hueco(et,tp);return hc&&!(C||[]).some(x=>x.codigo===hc)?hc:nextCode(et,tp)};
const nextCode=(et,tp,usados)=>{let m=0;for(const c of [...Object.keys(S.poev),...(usados||[])]){const r=new RegExp('^'+tp+'-'+et+'-(\\d+)$').exec(c);if(r)m=Math.max(m,+r[1])}return tp+'-'+et+'-'+String(m+1).padStart(3,'0')};
const fTomados=new Set();
const nextF=()=>{let m=0;for(const c of [...Object.keys(S.fuentes),...fTomados]){const r=/^F-(\d+)$/.exec(c);if(r)m=Math.max(m,+r[1])}return'F-'+String(m+1).padStart(3,'0')};
/* Alta de una fuente con el siguiente código F-nnn. Se guarda con base 0 (crear, nunca reemplazar): si otra persona
   tomó el mismo código en el mismo momento, se prueba el siguiente libre y no se pisa la fuente ajena.
   Devuelve el código asignado, o '' si no se pudo guardar. */
async function crearFuente(data){
  for(let i=0;i<8;i++){
    const c=nextF();fTomados.add(c);
    const r=await write('fuentes/'+c,data,false,{base:0,onConflict:()=>'ocupado'});
    if(r==='ocupado')continue;
    return r?c:'';
  }
  toast('No se encontró un código libre para la fuente. Actualiza la página y vuelve a intentar.');return'';
}
const symHTML=s=>SYMS.filter(x=>(s||'').includes(x[0])).map(x=>`<span class="sym ${x[1]}" title="${h(SYMX[x[0]][0]+': '+SYMX[x[0]][1])}">${x[0]}</span>`).join(' ');
const symLeg=()=>`<div class="symleg" role="note"><b>Qué significa cada señal</b>${SYMS.map(x=>`<div><span class="sym ${x[1]}" aria-hidden="true">${x[0]}</span><span><b>${h(SYMX[x[0]][0])}:</b> ${h(SYMX[x[0]][1])}</span></div>`).join('')}<p class="mut">Marca solo las que correspondan; un paso puede no llevar ninguna. Si un paso puede salir mal, completa «Si este paso no resulta»: el diagrama dibuja la pregunta «¿Resultó bien?» y una flecha roja hacia donde sigue el proceso.</p></div>`;
const pc=s=>h(s).split(h(PC)).join('<span class="pc">'+h(PC)+'</span>').split(h(CT)).join('<span class="pc">'+h(CT)+'</span>');

async function write(path,data,merge,opt){
  if(!db){toast('Sin conexión a la base de datos');return false}
  try{merge?await db.doc(path).update(data,opt):await db.doc(path).set(data,opt);return true}
  catch(e){if(e&&e.status===409&&opt&&opt.onConflict)return opt.onConflict(e);
    if(e?.status===409&&opt?.previos)db.comprobar();
    if(e&&e.code==='invalid_argument'&&!merge){canW=false;render()}
    const red=e&&(e.offline||e instanceof TypeError||/fetch|network|load failed/i.test(e.message||''));
    toast(red?'Sin conexión: no se pudo guardar. Lo escrito no se perdió; vuelve a intentar cuando vuelva la red.':'No se pudo guardar: '+(e&&e.message||e));return false}
}
/* Crear un documento nuevo (fase 2.2), desde cualquier pantalla: nunca reemplaza otro documento y no duplica por doble clic
   ni por reintento. Cada creación lleva un identificador (idc): si un intento anterior ya llegó al servidor, se abre ese en vez
   de crear otro. El código se guarda con «base 0» (crear solo si no existe): si otra persona acaba de usar ese código, se
   usa el siguiente libre. Devuelve el código creado o null. */
const CREANDO=new Set();
async function crearDoc(code,data){
  if(!data.idc)data.idc=rid()+rid();
  const ya=()=>Object.keys(S.poev).find(c=>S.poev[c]&&S.poev[c].idc===data.idc);
  if(ya())return ya();
  if(CREANDO.has(data.idc))return null;
  CREANDO.add(data.idc);
  try{let c=code;const usados=[];
    for(let i=0;i<4;i++){
      // el documento vacío de la carga inicial (hueco) se llena solo si nadie lo tocó desde que se leyó
      const base=S.poev[c]&&hueco(data.etapa,data.tipo||'POEV')===c&&db&&db.ver?db.ver('poev/'+c):0;
      const r=await write('poev/'+c,data,false,{base,onConflict:()=>'ocupado'});
      if(r===true)return c;
      if(r!=='ocupado')return ya()||null;
      if(db&&db.refrescar)await db.refrescar();
      if(ya())return ya();
      usados.push(c);c=nextCode(data.etapa,data.tipo||'POEV',usados);
    }
    toast('No se pudo crear: los códigos siguientes también están ocupados. Vuelve a intentarlo.');return null;
  }finally{CREANDO.delete(data.idc)}
}
/* documentos parecidos a lo que se va a crear (misma empresa): public/parecidos.js */
const parecidosA=n=>window.Parecidos?Parecidos.parecidos(n,activos(),{vacio,etName}):[];
/* aviso antes de crear: «Continuar existente», «Ver diferencias» o «Crear otro». Resuelve con 'otro', 'existente' o null */
function avisoParecidos(n,C,o={}){return new Promise(res=>{
  const fin=v=>{DUP=null;$('#modal2').innerHTML='';if(!$('#modal').innerHTML)document.body.style.overflow='';res(v)};
  DUP={fin,n,C,lote:!!o.lote,alElegir:o.alElegir};
  const fila=x=>`<li class="dupi"><div><b>${h(x.codigo)}</b> · ${h(x.titulo||'(sin título)')} <span class="chip">${h(x.estado)} v${x.version}</span><ul class="sm">${x.razones.map(r=>`<li>${h(r)}</li>`).join('')}</ul></div><div class="row"><button class="p sm" data-act="dup-abrir" data-c="${h(x.codigo)}">${o.lote?'Usar el existente y no crear este':'Continuar existente'}</button><button class="sm" data-act="dup-dif" data-c="${h(x.codigo)}" aria-expanded="false">Ver diferencias</button></div><div class="dupd" id="dupd-${h(x.codigo)}" hidden></div></li>`;
  modal('Ya existe algo parecido',`<p>Antes de crear «${h(n.titulo||'(sin título)')}»${n.etapa?` en ${h(n.etapa)} ${h(etName(n.etapa))}`:''}, revisa ${C.length===1?'este documento':'estos documentos'} de tu empresa. Así no quedan dos procedimientos para la misma operación.</p><ul class="dupl">${C.map(fila).join('')}</ul>${o.nota?`<p class="sm mut">${o.nota}</p>`:''}<p class="sm mut">Nada se fusiona solo: si son operaciones distintas aunque se llamen parecido, crea otro.</p>`,`<button data-act="dup-otro">Crear otro de todas formas</button><button data-act="dup-no">${o.lote?'Volver sin crear nada':'Volver sin crear'}</button>`,'#modal2');
  foco('#modal2 [data-act=dup-abrir]');
})}
let DUP=null;
function dupDif(code,btn){const p=S.poev[code],el=$('#dupd-'+code);if(!p||!el||!DUP)return;const ab=el.hidden;el.hidden=!ab;btn.setAttribute('aria-expanded',ab);if(!ab)return;
  const R=Parecidos.diferencias(DUP.n,p,{etName,qName});
  el.innerHTML=tbl(['','Lo que ibas a crear',h(code)],R.map(r=>[h(r.campo),h(r.nuevo),(r.igual?'<span class="ok">= </span>':'')+h(r.existente)]))}
/* edición simultánea: otra persona guardó el documento mientras se editaba */
let CF=null;
function conflicto(e,code,data){return new Promise(res=>{
  const c=e.conflict||{};CF=async si=>{CF=null;closeModal('#modal2');res(si?await write('poev/'+code,data,false,{force:true,base:Dbase}):false)};
  modal('Otra persona guardó este documento',`<p><b>${h(c.usr||'Otro usuario')}</b> guardó cambios en <b>${h(code)}</b>${c.at?' el '+new Date(c.at).toLocaleString(Region.idioma(),{timeZone:Region.zona(),dateStyle:'short',timeStyle:'short'}):''}, mientras tú lo editabas.</p><p>Si guardas igual, <b>tu versión reemplaza la suya</b> (queda registro en la auditoría). Si prefieres revisar primero, cierra el editor: tus cambios quedan guardados en este equipo y podrás recuperarlos al abrirlo de nuevo.</p>`,'<button class="p" data-act="cf" data-v="0">No guardar todavía</button><button class="x" data-act="cf" data-v="1">Guardar mi versión igual</button>','#modal2');
})}
async function del(path){try{await db.doc(path).delete();return true}catch(e){toast('No se pudo borrar: '+(e&&e.message||e));return false}}

/* ---------- routing & render ---------- */
const SVG=p=>'<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+p+'</svg>';
const NAV=[['inicio','Inicio',SVG('<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/>')],['procesos','Procesos',SVG('<rect x="3" y="3" width="7" height="6" rx="1.5"/><rect x="14" y="15" width="7" height="6" rx="1.5"/><path d="M6.5 9v4a2 2 0 0 0 2 2H14"/>')],['maquinas','Máquinas',SVG('<path d="M2 20V9l6 4V9l6 4V4h6v16z"/><path d="M6 17h2M11 17h2M16 17h2"/>')],['subir','Subir material',SVG('<path d="M12 16V4"/><path d="m7 9 5-5 5 5"/><path d="M4 20h16"/>')],['manuales','Documentos',SVG('<path d="M6 2h8l4 4v16H6z"/><path d="M14 2v4h4"/><path d="M9 12h6M9 16h6"/>')],['mas','Más',SVG('<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>')]];
const navTop=r=>(window.SUP&&SUP.top(r))||navTop0(r);
const navTop0=r=>r.startsWith('poev-')||r.startsWith('consulta-')||r.startsWith('entrenar-')?'manuales':r.startsWith('proceso-')||r.startsWith('analizar')||r.startsWith('puesta')||['productos','diagramas','sipoc','nuevo-proceso','mapa'].includes(r)?'procesos':['bandeja','notas'].includes(r)?'inicio':r==='indicadores'?'mas':['fuentes','guia','asistente','editar-guia','respaldo','ajustes','empresa','auditoria','borrar','sistema','multirubro','aprobaciones','api-claves','preferencias'].includes(r)?'mas':r==='maestra'?'manuales':r.startsWith('maquina-')?'maquinas':r==='pendientes'?'inicio':r;
const safe=(f,...a)=>{try{return f?f(...a)||'':''}catch(e){console.error(e);window.reportErr&&reportErr(e.message,'sección de '+cur(),e.stack);return''}};
const EVT=(name,data)=>{try{window.XEVT&&window.XEVT(name,data)}catch(e){console.error(e)}};
let pending=false,programado=false;
function schedule(){
  if(programado)return;
  programado=true;
  queueMicrotask(()=>{
    programado=false;
    const a=document.activeElement;if(a&&$('#main').contains(a)&&/INPUT|SELECT|TEXTAREA/.test(a.tagName)){pending=true;return}
    pending=false;render();
  });
}
document.addEventListener('focusout',()=>{if(pending)setTimeout(()=>{if(pending){pending=false;schedule()}},50)});
/* Rutas: «#pantalla» o «#pantalla?filtro=valor». cur() devuelve solo la pantalla; qp() los filtros.
   Una ruta desconocida ya no muestra Inicio en silencio: muestra «No encontramos esta página». */
function ruta(){const r=(location.hash||'').slice(1),i=r.indexOf('?');return{r:(i<0?r:r.slice(0,i))||'inicio',q:new URLSearchParams(i<0?'':r.slice(i+1))}}
function cur(){return ruta().r}
const qp=()=>ruta().q;
/* una sola forma de llegar a una etapa y a sus documentos (Inicio, Procesos, búsqueda, avisos) */
const rutaEtapa=id=>'#proceso-'+encodeURIComponent(id);
const rutaDocsEtapa=id=>'#manuales?etapa='+encodeURIComponent(id);
const rutaDocs=o=>{const q=new URLSearchParams();for(const [k,v] of Object.entries(o||{}))if(v)q.set(k,v);const t=q.toString();return'#manuales'+(t?'?'+t:'')};
function vNoEncontrada(r){return`<div class="card" role="alert" style="margin-top:18px"><h1 style="font-size:1.6rem">No encontramos esta página</h1><p>La dirección «#${h(r)}» no corresponde a ninguna pantalla. Puede venir de un enlace antiguo o mal copiado.</p><div class="row"><a class="btn p" href="#inicio">Ir a Inicio</a><a class="btn" href="#procesos">Ver Procesos</a><a class="btn" href="#manuales">Ver Documentos</a></div></div>`}
function render(){
  if(!ME.name||ME.role==="supervisor")return;
  Region.fijar(S.config.empresa);Vocab.fijar(S.config.rubro); // fechas y palabras de la organización y su rubro
  const {r,q}=ruta();try{decodeURIComponent(r)}catch{$('#main').innerHTML=vNoEncontrada(r);return}
  const top=navTop(r);const XV=window.XV||{};
  if(r==='main'){history.replaceState(null,'','#inicio');return render()}
  if(r==='quesos'){history.replaceState(null,'','#productos'+location.hash.slice(7));return render()} // dirección anterior a la Fase 3 (favoritos, enlaces)
  /* en Documentos la dirección manda: sin filtros en la dirección, lista sin filtros (al volver atrás o desde el menú) */
  if(r==='manuales'){F.etapa=q.get('etapa')||'';F.estado=q.get('estado')||'';F.tipo=q.get('tipo')||'';F.producto=q.get('producto')||'';F.q=q.get('q')||'';F.nl=q.get('nl')==='1'}
  document.body.classList.toggle('tm',r.startsWith('entrenar-'));
  /* barra lateral, panel del menú, barra inferior y ruta de la cabecera: public/navegacion.js */
  if(window.NAVEG)try{NAVEG.dibujar(r)}catch(e){console.error(e)}
  else{$('#bot').innerHTML=NAV.map(([k,t,i])=>`<a href="#${k}" class="${k===top?'on':''}" aria-label="${t}"><b aria-hidden="true">${i}</b><span aria-hidden="true">${t}</span></a>`).join('')}
  const m=$('#main');let html='';
  try{
    if(r.startsWith('poev-'))html=vPoev(r.slice(5).toUpperCase());
    else if(r.startsWith('consulta-')&&XV.consulta)html=XV.consulta(r.slice(9).toUpperCase(),q);
    else if(r.startsWith('entrenar-')&&XV.entrenar)html=XV.entrenar(r.slice(9).toUpperCase());
    else if(r.startsWith('maquina-')&&XV.maquina)html=XV.maquina(decodeURIComponent(r.slice(8)));
    else if(r.startsWith('persona-')&&window.SUP)html=SUP.vPersona(decodeURIComponent(r.slice(8)));
    else if(r.startsWith('analizar-')&&XV.analizar)html=XV.analizar(r.slice(9));
    else if(r.startsWith('proceso-')&&XV.proceso)html=XV.proceso(decodeURIComponent(r.slice(8)));
    else if(r.startsWith('puesta-')&&XV.puesta1)html=XV.puesta1(decodeURIComponent(r.slice(7)));
    else if(r.startsWith('registro-')&&XV.registro)html=XV.registro(decodeURIComponent(r.slice(9)).toUpperCase(),q);
    else{const V={inicio:vInicio,manuales:vManuales,productos:vProductos,mas:vMas,fuentes:vFuentes,guia:vGuia,respaldo:vRespaldo,...XV}[r];html=typeof V==='function'&&!Object.hasOwn(Object.prototype,r)?V(q):vNoEncontrada(r)}
  }catch(e){html='<p class="pc">Error al dibujar: '+h(e.message)+'</p>';console.error(e);window.reportErr&&reportErr(e.message,'pantalla '+r,e.stack)}
  m.innerHTML=html;
  if(r==='manuales')listManuales();
  if(r==='procesos'||r==='maquinas')filtrarLista();
  if(window.XAFTER)try{window.XAFTER(r,m)}catch(e){console.error(e);window.reportErr&&reportErr(e.message,'después de '+r,e.stack)}
  if(window.Jornada)safe(Jornada.despues,r,m);
  if(window.NAVEG)safe(NAVEG.cabecera,r,m);
  if(r==='bandeja'||r==='notas')window.TERRENO?.filtrar();
}
const POS={},PILA=[location.hash||'#inicio'];
addEventListener('scroll',()=>{POS[location.hash||'#inicio']=scrollY},{passive:true});
addEventListener('hashchange',()=>{const hs=location.hash||'#inicio',atras=PILA.length>1&&PILA[PILA.length-2]===hs;if(atras)PILA.pop();else PILA.push(hs);if(PILA.length>50)PILA.shift();
  render();scrollTo(0,atras?POS[hs]||0:0)});
/* cambiar la dirección sin dibujar de nuevo (búsqueda en curso) o dejar un punto de regreso antes de salir de un diálogo */
const rutaReemplazar=hs=>{history.replaceState(history.state,'',hs);PILA[PILA.length-1]=hs};
const rutaApilar=hs=>{if((location.hash||'#inicio')===hs)return;history.pushState(null,'',hs);PILA.push(hs)};
/* pantalla anterior en este recorrido, con sus filtros ('' si se entró directo) */
const previa=()=>PILA.at(-2)||'';
/* Las fichas vuelven a la lista que las abrió, incluidos búsqueda y filtros. */
function volverLista(base){
  const previa=PILA.at(-2);
  return previa&&previa.startsWith('#'+base+'?')?previa:'#'+base;
}

/* Búsqueda local en etapas y máquinas. Un cambio de filtro no reconstruye los
   controles ni agrega una entrada al historial por cada tecla. */
function buscadorLista(ejemplo,estados=[]){
  const q=qp(),estado=q.get('estado');
  return `<div class="explorar">
    <label class="buscar-local">${NAVEG.icono('buscar')}<input id="lista-q" type="search" value="${h(q.get('q')||'')}" aria-label="Buscar por ${h(ejemplo.toLowerCase())}" placeholder="${h(ejemplo)}"></label>
    ${estados.length?`<select id="lista-estado" aria-label="Filtrar por estado del levantamiento"><option value="">Todos los estados</option>${estados.map(e=>`<option ${e===estado?'selected':''}>${h(e)}</option>`).join('')}</select>`:''}
    <button type="button" id="lista-limpiar" class="sm" hidden>Limpiar filtros</button>
    <span class="sm mut" role="status" id="lista-cuenta"></span>
  </div>
  <div class="empty" id="lista-vacia" hidden>Sin resultados. Prueba con otro nombre o quita los filtros.</div>`;
}
function filtrarLista(){
  const campo=$('#lista-q');if(!campo)return;
  const normalizar=t=>t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  const palabras=normalizar(campo.value).split(/\s+/).filter(Boolean);
  const estado=$('#lista-estado')?.value||'',filtrado=!!(campo.value||estado);
  for(const b of document.querySelectorAll('[data-estado-etapa]'))b.setAttribute('aria-pressed',String(estado===b.dataset.estadoEtapa));
  const filas=document.querySelectorAll('#main [data-buscar]');let n=0;
  // El orden corresponde a la lista completa. Evita desplazar una fila oculta.
  for(const b of document.querySelectorAll('.grupo-etapas button[data-orden]')){
    b.disabled=filtrado||b.dataset.orden==='limite';
    b.title=filtrado?'Quita los filtros para cambiar el orden':'';
  }
  for(const fila of filas){
    const texto=normalizar(fila.dataset.buscar);
    fila.hidden=!!((estado&&fila.dataset.estado!==estado)||palabras.some(t=>!texto.includes(t)));
    if(!fila.hidden)n++;
  }
  for(const grupo of document.querySelectorAll('#main .grupo-etapas'))grupo.hidden=!grupo.querySelector('tr[data-buscar]:not([hidden])');
  $('#lista-cuenta').textContent=n+' de '+filas.length+' '+(cur()==='procesos'?plq(filas.length,'etapa','etapas'):plq(filas.length,'máquina','máquinas'));
  $('#lista-vacia').hidden=n>0;
  $('#lista-limpiar').hidden=!filtrado;
  const params=qp();
  for(const [key,value] of [['q',campo.value],['estado',estado]])value?params.set(key,value):params.delete(key);
  const destino='#'+cur()+(params.size?'?'+params:'');
  if(location.hash!==destino)rutaReemplazar(destino);
}
document.addEventListener('input',e=>{if(e.target.id==='lista-q')filtrarLista()});
document.addEventListener('change',e=>{if(e.target.id==='lista-estado')filtrarLista()});
document.addEventListener('click',e=>{
  const filtro=e.target.closest('[data-estado-etapa]');
  if(filtro){
    const s=$('#lista-estado');
    s.value=s.value===filtro.dataset.estadoEtapa?'':filtro.dataset.estadoEtapa;
    filtrarLista();return;
  }
  if(e.target.id!=='lista-limpiar')return;
  const q=$('#lista-q'),estado=$('#lista-estado');q.value='';if(estado)estado.value='';
  filtrarLista();q.focus();
});

/* «Saltar al contenido» lleva el foco al contenido sin cambiar de pantalla (antes cambiaba la dirección a #main) */
document.addEventListener('click',e=>{const s=e.target.closest&&e.target.closest('a.skip');if(!s)return;e.preventDefault();const m=$('#main');m.focus();m.scrollIntoView()});

/* ---------- INICIO ----------
   Inicio y Pendientes están en public/inicio.js (window.XV.inicio y XV.pendientes). */
const vInicio=()=>'<p class="mut">No se pudo cargar Inicio. Recarga la página.</p>';

/* ---------- MANUALES ---------- */
/* el tablero con los mismos filtros que tenga la lista */
const consultaDocs=f=>({etapa:f.etapa,estado:f.estado,tipo:f.tipo,producto:f.producto,q:f.q,nl:f.nl?'1':''});
const tabRuta=()=>rutaDocs(consultaDocs(F)).replace('#manuales','#tablero');
function filtroDocumentos(f){
  const normalizar=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const palabras=normalizar(f.q).trim().split(/\s+/).filter(Boolean);
  return p=>{
    if(f.etapa&&p.etapa!==f.etapa||f.tipo&&tipoDe(p)!==f.tipo)return false;
    if(f.producto&&!(p.productos||[]).some(id=>id===f.producto||id==='TOD'))return false;
    if(f.estado?p.estado!==f.estado:p.estado==='Obsoleto')return false;
    if(f.nl&&!p.nuevaLinea)return false;
    if(!palabras.length)return true;
    const texto=normalizar([p.codigo,p.titulo,p.etapa,etName(p.etapa),...(p.pasos||[]).map(s=>s.accion)].join(' '));
    return palabras.every(palabra=>texto.includes(palabra));
  };
}
/* filtros activos sin contar la búsqueda: el botón «Filtros» muestra cuántos hay (en pantallas angostas se pliegan) */
const nFiltros=()=>[F.etapa,F.estado,F.tipo,F.producto,F.nl].filter(Boolean).length;
function vManuales(){
  const nl=Object.values(S.poev).some(p=>p.nuevaLinea),vacia=!poevs().length&&!nFiltros()&&!F.q;
  const cab=`<div class="pgh biblioteca"><h1>Documentos</h1>
    ${canW?`<div class="row">${vacia?'':'<button class="p" data-act="nuevo">+ Nuevo documento</button>'}</div>`:''}</div>
    <nav class="vistas-doc vistas-corta" aria-label="Vistas de documentos">
      <a href="${h(location.hash)}" id="doc-lista" aria-current="page">${NAVEG.icono('manuales')}Lista</a>
      ${vacia||NAVEG.oculto('tablero')?'':`<a id="doc-tablero" href="${h(tabRuta())}">${NAVEG.icono('tablero')}Tablero</a>`}
      <button type="button" data-nav="vistas" aria-expanded="false" aria-label="Más vistas de documentos">Más</button>
      <a href="#maestra">${NAVEG.icono('maestra')}Lista maestra</a>
      <a href="#fuentes">${NAVEG.icono('fuentes')}Fuentes</a>
      ${dl&&poevs().length?`<button data-pa="lote" aria-describedby="lote-h" title="Una ficha con QR por cada documento de la lista">${NAVEG.icono('imprimir')}Imprimir fichas de estación</button><span class="sr" id="lote-h">Genera una ficha de estación imprimible por cada documento de la lista, según los filtros aplicados.</span>`:''}
    </nav>`;
  /* biblioteca vacía: no se muestran buscador ni filtros que no tienen sobre qué actuar */
  if(vacia)return cab+'<div id="list"></div>';
  return`${cab}
  <div class="fbar"><label class="buscar-local">${NAVEG.icono('buscar')}<input id="fq" type="search" placeholder="Código, título, etapa o paso" aria-label="Buscar documentos" value="${h(F.q)}"></label><span id="doc-cuenta" class="sm mut" role="status"></span></div>
  <details class="fbox" id="fbox" ${nFiltros()?'open':''}><summary>${NAVEG.icono('filtro')}<span>Filtros</span><span id="fcnt" class="fcnt"></span></summary>
  <div class="filters fsel k-filtros">
  <select id="fe" aria-label="Etapa"><option value="">Todas las etapas</option>${etapas().map(e=>`<option value="${h(e.id)}" ${F.etapa===e.id?'selected':''}>${h(e.id+' · '+e.nombre)}</option>`).join('')}${[...new Set(poevs().map(p=>p.etapa).filter(c=>c&&!S.etapas[c]))].map(c=>`<option value="${h(c)}" ${F.etapa===c?'selected':''}>${h(c)} · no está en Procesos</option>`).join('')}</select>
  <select id="fqs" aria-label="Producto"><option value="">Todos los productos</option>${productos().map(q=>`<option value="${h(q.id)}" ${F.producto===q.id?'selected':''}>${h(q.nombre)}</option>`).join('')}</select>
  <select id="fti" aria-label="Tipo"><option value="">Todos los tipos</option>${tiposL().map(([c,n])=>`<option value="${c}" ${F.tipo===c?'selected':''}>${h(n)}</option>`).join('')}</select>
  <select id="fst" aria-label="Estado"><option value="">Todos los estados</option>${ESTADOS.map(e=>`<option ${F.estado===e?'selected':''}>${e}</option>`).join('')}</select></div>
  ${nl||F.nl?`<label class="ck" style="margin:0"><input type="checkbox" id="fnl" ${F.nl?'checked':''}> Solo estaciones de la nueva línea</label>`:''}</details>
  <div id="fact" class="f-activos" role="group" aria-label="Filtros aplicados" hidden></div>
  <div id="list"></div>`;
}
/* los filtros quedan en la dirección: al volver desde un documento se conservan, y el enlace se puede compartir */
function fHash(){if(cur()!=='manuales')return;const t=rutaDocs(consultaDocs(F));if(location.hash!==t){history.replaceState(null,'',t);PILA[PILA.length-1]=t}}
const filtrosDoc={etapa:'#fe',producto:'#fqs',tipo:'#fti',estado:'#fst',nl:'#fnl',q:'#fq'};
function filtrosAplicados(conResultados){
  const fa=$('#fact');if(!fa)return;
  const nf=nFiltros();
  $('#fcnt').textContent=nf||'';
  fa.hidden=!nf&&!F.q;
  fa.innerHTML=Object.entries(filtrosDoc).filter(([k])=>F[k]).map(([k,sel])=>{
    const campo=$(sel);
    const nombre=k==='nl'?'Nueva línea':k==='q'?'«'+F.q+'»':campo.value?campo.selectedOptions[0].textContent:F[k];
    return `<button type="button" data-act="fquitar" data-filtro="${k}" aria-label="Quitar filtro ${h(nombre)}">${h(nombre)}${NAVEG.icono('cerrar')}</button>`;
  }).join('')+(conResultados&&nf+Number(!!F.q)>1?'<button data-act="fclear">Limpiar todo</button>':'');
}
function listManuales(){
  const L=poevs().filter(filtroDocumentos(F));
  const el=$('#list');if(!el)return;fHash();
  if($('#doc-lista'))$('#doc-lista').href=location.hash;
  if($('#doc-tablero'))$('#doc-tablero').href=tabRuta();
  if($('#doc-cuenta'))$('#doc-cuenta').textContent=L.length+' '+plq(L.length,'documento','documentos');
  const imprimir=$('#main [data-pa=lote]');if(imprimir)imprimir.disabled=!L.length;
  const nf=nFiltros();
  filtrosAplicados(L.length>0);
  /* tres casos distintos: biblioteca vacía, sin resultados por filtros y solo obsoletos */
  if(!L.length){
    if(!poevs().length)el.innerHTML=canW?NAVEG.inicioModulo('manuales','Crea tu primer documento',
      'Empieza con el tipo, la etapa y un título. También puedes partir de fotos o de un manual.',
      '<button class="p" data-act="nuevo">+ Nuevo documento</button><a class="btn" href="#subir">Subir material</a>',
      [['Prepara un borrador','Añade pasos y fotos desde el editor.'],['Envía a revisión','Completa los requisitos y resuelve las observaciones.'],['Consulta la versión vigente','Encuentra el documento aprobado desde Inicio.']]):
      '<div class="empty">Aún no hay documentos. Aquí aparecerán cuando el equipo los registre.</div>';
    else if(nf||F.q){el.innerHTML=`<div class="empty" style="margin-top:14px" role="status"><p style="margin-top:0"><b>Sin resultados</b> con ${F.q?`la búsqueda «${h(F.q)}»`:''}${F.q&&nf?' y ':''}${nf?`${nf} ${plq(nf,'filtro','filtros')}`:''}.</p><button data-act="fclear">Limpiar filtros</button></div>`;}
    else el.innerHTML=`<div class="empty" style="margin-top:14px" role="status">Todos los documentos están obsoletos. Para verlos, elige el estado «Obsoleto» en Filtros.</div>`;
    return}
  const cantidades=new Map();for(const p of L)cantidades.set(p.etapa,(cantidades.get(p.etapa)||0)+1);
  let last=null;el.innerHTML=L.map(p=>{let hd='';if(p.etapa!==last){if(last!==null)hd='</div>';last=p.etapa;const n=cantidades.get(p.etapa);hd+=`<h3 class="dgh">${etTitulo(p.etapa)}<span>${n}</span></h3>${!p.etapa||S.etapas[p.etapa]||!canW?'':`<p class="sm etv">La etapa <b>${h(p.etapa)}</b> no está entre las etapas de Procesos (puede venir de una etapa borrada o de la carga inicial). Nada se cambia solo. <button class="sm" data-act="etverif" data-et="${h(p.etapa)}">Revisar y reasignar</button></p>`}<div class="dlist">`}
    const n=(p.pasos||[]).length,f=(p.pasos||[]).filter(s=>s.foto).length,pd=pendCount(p),ms=window.Evaluacion.metricas(p,{secciones:secciones(tipoDe(p)),politica:POL()}).secciones;
    return hd+`<a class="drow" href="#poev-${h(p.codigo.toLowerCase())}"><span class="dc">${h(p.codigo)}</span><span class="dt"><b>${h(p.titulo||'(sin título)')}</b><small>${h(tipoNom(tipoDe(p)))}${(p.productos||[]).length?' · '+(p.productos||[]).map(qName).map(h).join(', '):''}${p.nuevaLinea?' · Nueva línea':''}</small></span><span class="dm">${vacio(p)?'Por levantar':`${n} ${n===1?'paso':'pasos'} · ${f} con foto`}${pd?`<br><span class="pc">${pd} por validar</span>`:''}</span><span class="dp" title="Secciones obligatorias con contenido (sin contar las automáticas)">${pgBar(ms.pct,'Secciones obligatorias con contenido')}<b>${ms.con}/${ms.total}<small> secc.</small></b></span><span class="ds">${vigenteDe(p)?`<span class="chip okc" title="Versión aprobada que rige en planta">rige v${h(p.vigente.v)}</span>`:''}<span class="${stCls(p.estado)}">${h(p.estado||'Borrador')} · v${h(p.version||0)}</span></span></a>`}).join('')+'</div>';
}
document.addEventListener('input',e=>{const t=e.target;if(t.id==='fq'){F.q=t.value;listManuales()}});
document.addEventListener('change',e=>{const t=e.target;
  if(t.id==='fe'){F.etapa=t.value;listManuales()}if(t.id==='fqs'){F.producto=t.value;listManuales()}if(t.id==='fst'){F.estado=t.value;listManuales()}if(t.id==='fti'){F.tipo=t.value;listManuales()}if(t.id==='fnl'){F.nl=t.checked;listManuales()}
  if((t.dataset.k==='tipo'||t.dataset.k==='etapa')&&D&&t.closest('#ed')){sync();if(!Dnew){const o=S.poev[D.codigo]||{};D.codigoNuevo=(D.tipo!==(o.tipo||'POEV')||D.etapa!==o.etapa)?nextCode(D.etapa,D.tipo||'POEV'):D.codigo}if(t.dataset.k==='tipo'||!Dnew)drawEditor()}
});

/* ---------- ETAPA POR VERIFICAR ----------
   Un documento puede mencionar una etapa que no está en Procesos (carga inicial, etapa borrada o renombrada).
   Solo quien puede editar lo ve marcado. Nada se reasigna, borra ni renombra solo: se muestra el efecto y se confirma.
   El código del documento se conserva (los registros históricos siguen apuntando a él). */
function etVerif(et){if(!canW)return;const ds=poevs().filter(p=>p.etapa===et&&p.estado!=='Obsoleto'),ob=poevs().filter(p=>p.etapa===et&&p.estado==='Obsoleto').length;
  modal('Etapa por verificar: '+et,`<p>La etapa <b>${h(et)}</b> aparece en ${ds.length} ${plq(ds.length,'documento vigente o en preparación','documentos vigentes o en preparación')} pero no está entre las etapas de Procesos. Puede venir de la carga inicial o de una etapa que se borró o renombró. <b>Nada se ha cambiado.</b></p>
  ${tbl(['Documento','Título','Estado'],ds.map(p=>[`<a href="#poev-${h(p.codigo.toLowerCase())}">${h(p.codigo)}</a>`,h(p.titulo||'(sin título)'),h((p.estado||'Borrador')+' · v'+(p.version||0))]))}${ob?`<p class="sm mut">${ob} ${plq(ob,'documento obsoleto conserva','documentos obsoletos conservan')} la etapa ${h(et)} como registro histórico.</p>`:''}
  <fieldset><legend>Qué quieres hacer</legend>
  <label class="ck"><input type="radio" name="etop" value="reasig" checked> Reasignar ${plq(ds.length,'este documento','estos documentos')} a una etapa de Procesos</label>
  <select id="etdest" aria-label="Etapa de destino"><option value="">Elegir la etapa de destino…</option>${etapas().map(e=>`<option value="${h(e.id)}">${h(e.id+' · '+e.nombre)}</option>`).join('')}</select>
  <label class="ck"><input type="radio" name="etop" value="crear"> Crear la etapa ${h(et)} en Procesos (los documentos no cambian)</label>
  <input id="etnom" aria-label="Nombre de la etapa nueva" placeholder="Nombre de la etapa ${h(et)}"></fieldset>
  <div id="etprev" class="card" style="margin-top:12px" aria-live="polite"></div>`,`<button class="p" data-act="etverif-ok" data-et="${h(et)}" disabled>Confirmar</button>`);etPrev(et)}
function etPrev(et){const box=$('#etprev'),ok=$('[data-act="etverif-ok"]');if(!box)return;const op=(document.querySelector('input[name=etop]:checked')||{}).value,ds=poevs().filter(p=>p.etapa===et&&p.estado!=='Obsoleto');
  if(op==='crear'){const n=val('etnom');box.innerHTML=n?`<b>Vista previa:</b> se agrega la etapa <b>${h(et)} · ${h(n)}</b> al final del proceso, como etapa principal y «Por levantar». Ningún documento cambia; ${ds.length} ${plq(ds.length,'documento queda ubicado','documentos quedan ubicados')} en ella. Queda registro en la auditoría.`:'Escribe el nombre de la etapa para ver el efecto.';ok.disabled=!n;ok.textContent='Crear la etapa';return}
  const d=val('etdest');if(!d){box.innerHTML='Elige la etapa de destino para ver el efecto.';ok.disabled=true;ok.textContent='Confirmar';return}
  box.innerHTML=`<b>Vista previa:</b> se cambia solo el campo «Etapa» de ${ds.length} ${plq(ds.length,'documento','documentos')}, de <b>${h(et)}</b> a <b>${h(d)} · ${h(etName(d))}</b>:<ul>${ds.map(p=>`<li>${h(p.codigo)} (${h(p.estado||'Borrador')}) → ${h(d)}. El código ${h(p.codigo)} se conserva.</li>`).join('')}</ul><p class="sm" style="margin:0">Los registros, versiones y capacitaciones anteriores siguen apuntando al mismo código. En los borradores queda una línea en el historial de cambios; en todos queda registro en la auditoría. El estado de cada documento no cambia.</p>`;
  ok.disabled=false;ok.textContent=`Reasignar ${ds.length} ${plq(ds.length,'documento','documentos')}`}
async function etVerifOk(et){const op=(document.querySelector('input[name=etop]:checked')||{}).value,ds=poevs().filter(p=>p.etapa===et&&p.estado!=='Obsoleto');
  if(op==='crear'){const n=val('etnom');if(!n)return;const ord=Math.max(0,...Object.values(S.etapas).map(x=>+x.orden||0))+1;
    if(await write('etapas/'+et,{nombre:n,descripcion:'Creada desde «Etapa por verificar» para ubicar documentos existentes.',orden:ord,tipo:'principal',lev:'Por levantar',actividades:[]})){closeModal();toast('Etapa '+et+' creada en Procesos')}return}
  const d=val('etdest');if(!d||!S.etapas[d])return;let n=0;
  for(const p of ds){const data={etapa:d,actualizado:today()};if(['Borrador','En revisión'].includes(p.estado||'Borrador'))data.cambios=[...(p.cambios||[]),{v:p.version||0,fecha:today(),desc:`Etapa reasignada de ${et} a ${d} (el código se conserva)`,resp:yo()||G().elab}];
    if(await write('poev/'+p.codigo,data,true,{base:db.ver('poev/'+p.codigo),onConflict:()=>{toast(`${p.codigo}: otra persona lo guardó mientras revisabas. No se reasignó; vuelve a intentarlo.`);return false}}))n++}
  closeModal();toast(`${n} de ${ds.length} ${plq(ds.length,'documento reasignado','documentos reasignados')} a ${d}`)}
document.addEventListener('change',e=>{if(e.target.closest&&e.target.closest('#modal')&&(e.target.id==='etdest'||e.target.name==='etop')){const b=$('[data-act="etverif-ok"]');if(b)etPrev(b.dataset.et)}});
document.addEventListener('input',e=>{if(e.target.id==='etnom'){const b=$('[data-act="etverif-ok"]');if(b){const r=document.querySelector('input[name=etop][value=crear]');if(r)r.checked=true;etPrev(b.dataset.et)}}});

/* ---------- DOCUMENTO ---------- */
/* Evaluación común (public/evaluacion.js): la misma regla en la ficha, el editor, el diagrama, la lista, Inicio y el servidor.
   conModelo agrega la revisión del modelo del diagrama como sugerencias (no bloquea). */
const POL=()=>(S.config.rubro||{}).politica;
const EVAL=(p,conModelo)=>window.Evaluacion.evaluar(p,{secciones:secciones(tipoDe(p)),tablas:tablas(),politica:POL(),revision:conModelo&&window.FLOW&&FLOW.revisar?FLOW.revisar(p,G()):[]});
/* compatibilidad con los módulos que leen calidad(): ok = nada impide aprobar */
function calidad(p){const e=EVAL(p),n=r=>e.obs.filter(o=>o.regla===r);
  return{pend:e.cuenta.pend,sinFuente:n('sin_fuente').map(o=>o.ubic),noAut:n('sin_autorizar').map(o=>o.ubic),vacias:n('seccion_vacia').map(o=>o.ubic),alertas:e.revisar.map(o=>o.motivo),ok:e.listo.aprobar,ev:e}}
/* «Secciones con contenido»: obligatorias con contenido o «No aplica» / obligatorias que se llenan a mano (sin las automáticas).
   Es la misma cifra en la lista, la ficha y el editor. Un documento aprobado cuenta 100. Completo no significa aprobado. */
function progreso(p){if(p.estado==='Aprobado')return 100;return window.Evaluacion.metricas(p,{secciones:secciones(tipoDe(p)),politica:POL()}).secciones.pct}
const pgBar=(n,lbl)=>`<div class="pg" role="progressbar" aria-valuenow="${n}" aria-valuemin="0" aria-valuemax="100" aria-label="${h(lbl||'Avance')}"><span style="width:${n}%"></span></div>`;
/* requisitos de un documento: qué impide enviar, qué impide aprobar y qué es sugerencia (evaluación común) */
const plq=(n,u,v)=>n===1?u:v;
function reqItem(o,code,extra){const ed=editable(S.poev[code]||{});const btn=o.donde.ancla||o.donde.campo?`<button class="sm" data-act="ircampo" data-c="${h(code)}" data-k="${h(o.donde.campo||'')}" data-a="${h(o.donde.ancla||'')}"${extra||''}>${h(ed?o.accion:'Ver dónde')}</button>`:'';
  return`<li class="rq-${o.grav}"><span class="rq-u">${h(o.ubic)}</span><span class="rq-m">${h(o.motivo)}</span>${btn}</li>`}
function reqLista(L,code,max=8){if(!L.length)return'';const a=L.slice(0,max),r=L.slice(max);
  return`<ul class="rq">${a.map(o=>reqItem(o,code)).join('')}</ul>${r.length?`<details class="rq-mas"><summary class="sm">Ver ${r.length} más</summary><ul class="rq">${r.map(o=>reqItem(o,code)).join('')}</ul></details>`:''}`}
/* el panel «Qué falta» queda como la persona lo dejó mientras siga en el mismo documento (guardar algo vuelve a dibujar la ficha) */
let REQ={h:'',open:false};
document.addEventListener('toggle',e=>{if(e.target.matches&&e.target.matches('details.req')&&e.target.isConnected)REQ={h:location.hash,open:e.target.open}},true);
addEventListener('hashchange',()=>{if(REQ.h!==location.hash)REQ={h:'',open:false}});
function panelReq(P){const e=EVAL(P,true),m=e.metricas,est=P.estado||'Borrador',rev=(P.firmas&&P.firmas.reviso&&P.firmas.reviso.n)||'';
  const sug=[...e.revisar,...e.sugerencias];
  const g=(t,id,L,vacio,open)=>`<details class="rqg ${!L.length?'rqg-ok':id==='s'?'rqg-s':'rqg-b'}" ${open?'open':''}><summary><b>${t}</b> <span class="rqn" aria-label="${L.length} ${plq(L.length,'pendiente','pendientes')}">${L.length}</span></summary>${L.length?reqLista(L,P.codigo):`<p class="sm mut">${vacio}</p>`}</details>`;
  const estadoEnvio=e.listo.enviar?'Listo para enviar a revisión':`${e.enviar.length} ${plq(e.enviar.length,'requisito pendiente','requisitos pendientes')} para enviar`;
  const falta=e.enviar.length||e.aprobar.length,tipo=tipoDe(P),mm=(window.DOCS?window.DOCS.resumen(e):'');
  return`<details class="card req" ${(REQ.h===location.hash?REQ.open:qp().get('ver')==='requisitos')?'open':''}>
  <summary>
    <span><b class="rq-h">${falta?'Qué falta para aprobarlo':'Nada impide aprobarlo'}</b>
    <span class="rq-met">${falta?h(mm.charAt(0).toUpperCase()+mm.slice(1))+'. ':''}${est==='Borrador'?estadoEnvio+'. ':''}${m.pasos.total?`${m.pasos.conFoto} de ${m.pasos.total} pasos con foto`:'Sin pasos'}</span></span>
    <span class="rq-toggle"><span>Ver qué falta</span><span>Ocultar</span></span>
  </summary>
  ${e.enviar.length?`<div class="rqgs">${g('Impide enviar a revisión','e',e.enviar,'',true)}</div>`:''}
  ${e.aprobar.length?`<div class="ds-tareas">${window.DOCS.panel(P,e)}</div>`:''}
  ${sug.length?`<div class="rqgs">${g('Sugerencias (no bloquean)','s',sug,'',false)}</div>`:''}
  <p class="sm mut rq-tot">${m.secciones.con} de ${m.secciones.total} secciones obligatorias con contenido. ${rev?`Revisa <b>${h(rev)}</b>. `:''}Aprobar requiere la firma electrónica de un aprobador o del supervisor.${isAdmin&&e.cuenta.vacias?` <button class="lnk" data-ds="exigencia" data-t="${h(tipo)}">Elegir qué secciones se exigen</button>`:''}</p></details>`}
/* compatibilidad: otros módulos llamaban panelCalidad */
/* «No aplica»: solo secciones vacías que la plantilla permite omitir (no el procedimiento paso a paso ni las marcadas «siempre»).
   Se muestra el efecto antes de confirmar, se marca una por una y queda registrado quién y cuándo (en la sección y en el
   control de modificaciones). */
const exigeSiempre=siempre; // regla compartida (public/secciones.js): el paso a paso y las marcadas «siempre»
const naLista=p=>secciones(tipoDe(p)).filter(s=>vacia(p,s)&&!exigeSiempre(s));
function marcarNA(code){
  const p=S.poev[code],path='poev/'+code;
  if(!canW||!p||!['Borrador','En revisión'].includes(p.estado||'Borrador'))return;
  const lista=naLista(p),fijas=secciones(tipoDe(p)).filter(s=>vacia(p,s)&&exigeSiempre(s));
  const base=db.ver(path),configBase=db.ver('config/estructura');
  const revision=p.estado==='En revisión';
  modal('Marcar secciones como «No aplica»',`<p>Marca solo las secciones que de verdad no corresponden a <b>${h(code)}</b>. Efecto de cada una: deja de impedir la aprobación y en el documento impreso dirá «No aplica». Se puede deshacer desmarcando «No aplica a este documento» en el editor.${revision?' <b>Al guardar, el documento vuelve a borrador.</b>':''}</p>
    <fieldset class="na-l"><legend class="sm">Secciones vacías que se pueden omitir</legend>${lista.map((s,i)=>`<label class="ck"><input type="checkbox" name="na" value="${i}"> ${h(s.t)}${s.opcional?' <span class="mut">(opcional: no impide aprobar)</span>':' <span class="mut">(hoy impide aprobar)</span>'}</label>`).join('')}</fieldset>
    ${fijas.length?`<p class="sm mut">No se ofrecen porque la plantilla las exige siempre: ${fijas.map(s=>h(s.t)).join(', ')}.</p>`:''}
    <p class="sm" id="naRes" aria-live="polite">Ninguna marcada.</p>
    <button class="p" id="naGuardar" disabled>Guardar</button>`);
  const guardar=$('#naGuardar'),res=$('#naRes'),checks=[...document.querySelectorAll('#modal input[name=na]')];
  guardar.closest('.mb').onchange=()=>{
    const sel=checks.filter(c=>c.checked).map(c=>lista[c.value]);
    guardar.disabled=!sel.length;guardar.textContent=sel.length?`Guardar ${sel.length} como «No aplica»`:'Guardar';
    res.textContent=sel.length?`Se marcarán: ${sel.map(s=>s.t).join(', ')}.`:'Ninguna marcada.';
  };
  guardar.onclick=async()=>{
    if(!S.poev[code]||db.ver(path)!==base||db.ver('config/estructura')!==configBase){
      closeModal();toast('El documento cambió. Revisa las secciones de nuevo.');return;
    }
    const sel=checks.filter(c=>c.checked).map(c=>lista[c.value]);if(!sel.length)return;
    const data={...p,actualizado:today(),sec:{...p.sec}},quien=yo()||G().elab;
    for(const s of sel){const id=sk(s.id);data.sec[id]={...data.sec[id],na:true,naPor:quien,naFecha:today()}}
    data.cambios=[...(data.cambios||[]),{v:data.version||0,fecha:today(),desc:'Marcadas «No aplica»: '+sel.map(s=>s.t).join(', '),resp:quien}];
    if(revision)volverABorrador(data);
    guardar.disabled=true;
    if(await write(path,data,false,{base})){closeModal();toast(sel.length===1?'Sección marcada «No aplica»':sel.length+' secciones marcadas «No aplica»')}
    else guardar.disabled=false;
  };
}
function vPoev(code){
  const p=S.poev[code];if(!p)return`<p>No existe el documento ${h(code)}. <a href="#manuales">Volver</a></p>`;
  const P={...p,codigo:code},tab=PEST.poevTab,est=p.estado||'Borrador';
  const tabs=[['pasos','Paso a paso'],['completo','Documento<span class="anc"> completo</span>'],['ficha','Ficha rápida'],['flujo','Diagrama de flujo'],['eval','Evaluación'],['hist','Versiones']],tabB=([k,t])=>`<button class="${k===tab?'on':''}" data-act="ptab" aria-pressed="${k===tab}" data-t="${k}">${t}</button>`;
  const acts=[],more=[];
  if(canW){
    if(est==='Borrador'||est==='En revisión')acts.push('<button class="d" data-act="editar">Editar</button>');
    more.push(`<a class="btn" href="#consulta-${h(code.toLowerCase())}">Vista de consulta y QR</a>`,`<button data-tn="anotar" data-doc="${h(code)}">Anotar en terreno</button>`,`<button data-tn="tarea" data-doc="${h(code)}">Crear una tarea</button>`);
    if(est==='Borrador')acts.push(`<button ${(p.pasos||[]).length?'class="p"':''} data-act="flujo" data-to="En revisión">Enviar a revisión</button>`);
    if(est==='En revisión'){if(canAprob)acts.push('<button class="p" data-act="flujo" data-to="Aprobado">Aprobar</button>',`<button data-sv="devolver" data-c="${h(code)}">Devolver con observaciones</button>`);
      else{acts.push('<span class="chip" title="Solo un aprobador o el supervisor puede aprobar">Espera aprobación</span>');more.push('<button data-act="flujo" data-to="Borrador">Retirar de revisión</button>')}}
    if(est==='Aprobado')acts.push('<button class="p" data-act="nuevaver">Nueva versión</button>');
    if(canAprob&&window.SUP){if(est==='Borrador'||est==='En revisión')more.push(`<button data-sv="comentar" data-c="${h(code)}">Dejar observaciones sin cambiar el estado</button>`);if(est==='Aprobado')more.push(`<button data-sv="nota-ap" data-c="${h(code)}">Nota de aprobación (sugerencias)</button>`);if(est!=='Obsoleto')more.push(`<button data-sv="asignar" data-c="${h(code)}">Responsable y plazo</button>`)}
    if(est!=='Obsoleto'&&canAprob)more.push('<button class="x" data-act="flujo" data-to="Obsoleto">Dejar obsoleto</button>');}
  const use=['<button class="p" data-act="entrenar">Modo capacitación</button>'];
  if(dl){use.push('<button data-act="fichapr">Ficha de estación</button>','<button data-act="descargar">Documento PDF</button>');if(window.JSZip)use.push('<button data-act="docx">Word</button>')}
  if(canW)more.push('<button data-act="duplicar">Duplicar como base</button>');
  if(window.BORRAR&&BORRAR.puedeDoc(p))more.push(`<button class="x" data-bx="doc" data-id="${h(code)}">Borrar documento</button>`);
  const PR=window.PRO||{},body=tab==='ficha'?(PR.ficha?PR.ficha(P):fichaHTML(P)):tab==='flujo'?flowTab(P):tab==='completo'?(PR.paper?PR.paper(P):blocksHTML(model(P))):tab==='eval'?evalHTML(P):tab==='hist'?histHTML(P):pasosHTML(P);
  const vg=vigenteDe(p);
  const ban=est==='Aprobado'?'':`<div class="card aviso-version ${est==='Obsoleto'?'retirado':''}"><b>${est==='Obsoleto'?'OBSOLETO':'BORRADOR v'+h(p.version||0)}</b> · ${est==='Obsoleto'?'no usar, solo referencia':est==='En revisión'?'en revisión: no vigente hasta su aprobación':'no vigente hasta su aprobación'}</div>${vg?`<div class="card vig" role="note"><b>En planta rige la v${h(vg.v)}</b>, aprobada${vg.fecha?' el '+fmtD(vg.fecha):''}${vg.n?' por '+h(vg.n):''}. ${canW?'Lo que ves aquí es la versión nueva en preparación.':'Para operar usa la versión vigente.'} <button class="p sm" data-act="vervig">Ver versión vigente (v${h(vg.v)})</button> <button class="sm" data-act="cmpvig">⇄ Qué cambia</button></div>`:''}`;
  return`<p class="sm"><a href="${h(volverLista('manuales'))}">← Documentos</a>${p.etapa?` · ${S.etapas[p.etapa]?`<a href="${rutaEtapa(p.etapa)}">${h(p.etapa)} · ${h(etName(p.etapa))}</a>`:h(p.etapa)}`:''}</p>
  <div class="doc-cab"><div class="row"><b>${h(code)}</b><span class="${stCls(est)}">${h(est)} · v${h(p.version||0)}</span><span class="chip">${h(tipoNom(tipoDe(p)))}</span>${p.nuevaLinea?'<span class="chip">Nueva línea</span>':''}</div><h1>${h(p.titulo)}</h1><p class="mut">${(p.productos||[]).map(qName).map(h).join(', ')||'Sin producto asignado'}${p.actualizado?' · actualizado '+fmtD(p.actualizado):''}</p></div>
  ${ban}
  ${window.APROB_UI?safe(window.APROB_UI.panel,P):''}
  <div class="row doc-actions">${acts.join('')}
    <details class="doc-more"><summary aria-label="Más acciones del documento" title="Más acciones"><span>Más acciones</span>⋯</summary>
      <div>${use.join('')}${more.length?'<hr>':''}${more.join('')}</div>
    </details>
  </div>
  ${window.SUP?safe(SUP.panelDoc,P):''}${est==='Aprobado'||est==='Obsoleto'?'':panelReq(P)}
  <div class="subtabs" role="group" aria-label="Contenido del documento">${tabs.slice(0,2).map(tabB).join('')}<details class="ds-vistas" ${tabs.slice(2).some(([k])=>k===tab)?'open':''}><summary>Más<span class="anc">&nbsp;vistas</span></summary>${tabs.slice(2).map(tabB).join('')}</details></div>${tab==='pasos'&&window.DOCS?window.DOCS.barra(P):''}${tab==='pasos'&&!(P.pasos||[]).length&&est==='Borrador'&&editable(P)?'':body}`;
}
function flowTab(p){if(!window.FLOW)return'<p class="mut">El generador de diagramas no se cargó.</p>';if(!(p.pasos||[]).length)return'<div class="empty">El diagrama de flujo se dibuja solo cuando el documento tiene pasos. Toca Editar para agregarlos.</div>';
  return`${p.diagrama?'<p class="sm mut">Este documento tiene además una imagen de diagrama subida a mano (se usa en el documento completo). Abajo, el diagrama automático.</p>':''}${revHTML(p,'doc')}
  <details class="fxhow"><summary class="sm">Cómo se lee este diagrama</summary><p class="sm mut">Se dibuja solo desde los pasos: cada ★ se convierte en la decisión «¿Cumple?» con su criterio, y cada paso con «Si este paso no resulta» en «¿Resultó bien?». La caja roja dice qué hacer y la flecha roja punteada, a dónde sigue (repetir, volver o saltar a otro paso, seguir o detener el proceso). Los ⚠ se marcan en rojo. En <b>Horizontal BPMN</b> se ve como en Bizagi: de izquierda a derecha, en una piscina, con eventos de inicio y fin y compuertas exclusivas.</p></details>
  ${FLOW.viewer(()=>FLOW.docModel(p),p.codigo+'_flujo',{doc:p.codigo,edit:editable(p),bpmnLabel:'Descargar BPMN (Bizagi)'})}<p class="sm mut" style="margin:6px 0 0">BPMN 2.0: para abrirlo y editarlo en Bizagi Modeler (Exportar/Importar → Importar → BPMN), Camunda o bpmn.io.</p>`}
const editable=p=>!!(canW&&p&&['Borrador','En revisión'].includes(p.estado||'Borrador'));
/* revisión del modelo (FLOW.revisar): qué le falta a cada paso, con un botón para ir directo a él */
const NIV={error:['Falta','rv-e'],aviso:['Revisar','rv-a'],sug:['Sugerencia','rv-s']};
function revHTML(p,ctx,open){if(!window.FLOW||!FLOW.revisar)return'';const R=FLOW.revisar(p,G()),n=k=>R.filter(x=>x.n===k).length;
  if(!R.length)return`<div class="rev rv-ok" role="status"><b>✔ Modelo completo</b> <span class="sm mut">Cada paso tiene su acción; los ★, su criterio y qué hacer si no cumplen.</span></div>`;
  const sec=k=>ctx==='ed'&&k&&(secciones(D.tipo||'POEV').find(x=>x.tabla===k)||null);
  const bl=new Set(EVAL(p).aprobar.filter(o=>o.donde.tipo==='paso').map(o=>o.donde.i+':'+o.donde.k)),blq=x=>x.paso!=null&&bl.has(x.paso+':'+x.k);
  /* mismas categorías que los requisitos del documento: lo que impide aprobar y lo que solo orienta */
  const nb=R.filter(blq).length,nr=R.length-nb,cnt=(nb?`<span class="rvc rv-e">${nb} ${plq(nb,'impide','impiden')} aprobar</span>`:'')+(nr?`<span class="rvc rv-s">${nr} ${plq(nr,'sugerencia','sugerencias')}</span>`:'');
  const btn=x=>x.paso!=null?`<button class="sm" data-act="revgo" data-i="${x.paso}" data-k="${h(x.k)}"${ctx==='doc'?` data-c="${h(p.codigo)}"`:''}>Ir al paso ${x.paso+1}</button>`:sec(x.k)?`<button class="sm" data-act="edgo" data-to="es-${h(sk(sec(x.k).id))}">Ir a la sección</button>`:'';
  return`<details class="rev" ${open??(nb>0||(ctx==='ed'&&n('aviso')>0))?'open':''}><summary><b>Revisión del modelo</b>${cnt}</summary><ul>${R.map(x=>`<li class="${blq(x)?'rv-e':x.n==='error'?'rv-a':NIV[x.n][1]}"><span class="rvt">${blq(x)?'Impide aprobar':'Sugerencia'}</span><span class="rvx">${h(x.t)}</span>${btn(x)}</li>`).join('')}</ul><p class="sm mut" style="margin:6px 0 0">${bl.size?'Lo marcado «Impide aprobar» es contenido incompleto y figura también en los requisitos del documento. El resto orienta: no impide guardar ni aprobar.':'La revisión orienta para que el diagrama y la ficha queden completos: no impide guardar ni aprobar.'}</p></details>`}
/* ir a un paso desde el diagrama o la revisión: al editor si se puede editar; si no, a «Paso a paso» */
const flash=el=>{el.classList.remove('flash');void el.offsetWidth;el.classList.add('flash')};
function whenEl(id,fn,n=25){const el=document.getElementById(id);if(el)fn(el);else if(n>0)setTimeout(()=>whenEl(id,fn,n-1),60)}
/* abre los grupos plegados que contienen un elemento del editor (y lo recuerda al redibujar) */
function abreEn(el){for(let d=el&&el.closest('details');d;d=d.parentElement&&d.parentElement.closest('details')){d.open=true;if(d.matches('.edg'))EDG.add(d.dataset.g)}}
function edStep(i,k){edAsegurar('pasos.'+i+'.accion');const el=document.getElementById('ep-'+i);if(!el){toast('Ese paso ya no existe');return}abreEn(el);
  if(innerWidth<1180){const l=$('#edl');if(l&&l.classList.contains('live'))edLiveSet(false)}
  el.scrollIntoView({behavior:'smooth',block:'center'});flash(el);
  const f=k==='foto'?el.querySelector('[data-act=foto]'):el.querySelector(`[data-k="pasos.${i}.${k&&k!=='foto'?k:'accion'}"]`);
  if(f){const w=f.closest('.sfld');if(w)w.hidden=false;setTimeout(()=>f.focus({preventScroll:true}),400)}}
function pasoGo(code,i,k){
  if(D&&$('#ed')&&(!code||D.codigo===code)){edStep(i,k);return}
  const p=S.poev[code];if(!p)return;
  if(editable(p)){openEditor(code);setTimeout(()=>whenEl('ep-'+i,()=>edStep(i,k)),90);return}
  PEST.poevTab='pasos';const hs='poev-'+code.toLowerCase();if(cur()!==hs)location.hash=hs;else render();
  setTimeout(()=>whenEl('ps-'+i,el=>{el.scrollIntoView({behavior:'smooth',block:'center'});flash(el)}),80)}
/* Ir al campo exacto de una observación (evaluación común). Si el documento se puede editar abre el editor con el
   campo enfocado y marcado; si no, abre la ficha y explica quién puede corregirlo. VOLVER recuerda desde dónde se vino
   (pantalla, posición y botón) para regresar ahí al guardar o al cerrar el editor. */
let VOLVER=null;
const NOMBRE_RUTA=r=>r==='inicio'?'Inicio':r.startsWith('pendientes')?'Pendientes':r.startsWith('manuales')?'Documentos':r.startsWith('proceso-')?'la etapa':r.startsWith('poev-')?'el documento':'la pantalla anterior';
function enfocar(k,a){
  edAsegurar(k,a);let el=null;
  if(k){const m=/^pasos\.(\d+)\.foto$/.exec(k);el=m?document.querySelector(`#ep-${m[1]} [data-act=foto]`):document.querySelector(`#ed [data-k="${CSS.escape(k)}"]`)}
  if(!el&&a){const c=document.getElementById(a);if(c)el=c.querySelector('textarea,input:not([type=checkbox]),select,button')||c}
  if(!el)return false;
  const w=el.closest('.sfld');if(w)w.hidden=false;abreEn(el);
  if(innerWidth<1180){const l=$('#edl');if(l&&l.classList.contains('live'))edLiveSet(false)}
  const box=el.closest('.se,fieldset')||el;box.classList.add('foco');el.classList.add('foco-c');
  el.addEventListener('blur',()=>{setTimeout(()=>{box.classList.remove('foco');el.classList.remove('foco-c')},2500)},{once:true});
  el.scrollIntoView({block:'center'});setTimeout(()=>{if(!el.matches('input,textarea,select,button'))el.tabIndex=-1;el.focus({preventScroll:true})},60);
  return true}
function irCampo(code,k,a,volver){
  const p=S.poev[code];if(!p){toast('Ese documento ya no existe');return}
  VOLVER=volver||null;
  if(!editable(p)){
    const est=p.estado||'Borrador';
    toast(!canW?'Tu usuario solo puede consultar. Lo completa quien edita (creador de documentos, aprobador o supervisor).':est==='Aprobado'?'Este documento está aprobado: para cambiarlo, crea una nueva versión.':'Este documento no se puede editar en estado '+est.toLowerCase()+'.');
    const m=/^pasos\.(\d+)\./.exec(k||'');if(m){pasoGo(code,+m[1]);return}
    PEST.poevTab='completo';const hs='poev-'+code.toLowerCase();if(cur()!==hs)location.hash=hs;else render();
    const s=secciones(tipoDe(p)).find(x=>'es-'+sk(x.id)===a),tit=a==='es-pend'?'Pendientes para validar':s?s.t:'',f=/^(?!sec\.|pq\.)[a-z]+\.(\d+)\./i.exec(k||'');
    if(tit)setTimeout(()=>marcarLectura(tit,f?+f[1]:null),120);return}
  if(!(D&&$('#ed')&&D.codigo===code))openEditor(code);
  let n=0;const go=()=>{if(enfocar(k,a))return;if(++n<25)setTimeout(go,60);else toast('No se encontró ese campo en el editor')};setTimeout(go,30)}
/* solo lectura: marcar en «Documento completo» el título de la sección (y la fila de su tabla, si corresponde) */
function marcarLectura(tit,i,n=0){const H=[...document.querySelectorAll('#main h2,#main h3,#main h4')].find(x=>x.textContent.trim()===tit);
  if(!H){if(n<25)setTimeout(()=>marcarLectura(tit,i,n+1),80);return}
  let el=H;if(i!=null)for(let x=H.nextElementSibling;x&&!x.matches('h2,h3,h4');x=x.nextElementSibling){const t=x.matches('table')?x:x.querySelector('table');if(t){const r=t.querySelectorAll('tbody tr')[i];if(r)el=r;break}}
  el.classList.add('foco');flash(el);if(!el.matches('a,button'))el.tabIndex=-1;el.scrollIntoView({block:'center'});el.focus({preventScroll:true})}
/* al cerrar o guardar el editor, volver a la pantalla, posición y botón de origen */
function volverOrigen(){const v=VOLVER;VOLVER=null;if(!v)return false;
  const fin=()=>{scrollTo(0,v.y||0);const b=(v.foco&&document.querySelector(v.foco))||document.querySelector('#main h1');if(b){if(b.tagName==='H1')b.tabIndex=-1;b.focus({preventScroll:true});b.classList.add('foco-c');setTimeout(()=>b.classList.remove('foco-c'),2500)}};
  if((location.hash||'#inicio')!==v.hash){location.hash=v.hash;setTimeout(fin,80)}else{render();fin()}return true}
document.addEventListener('click',e=>{const n=e.target.closest&&e.target.closest('.flowbox [data-paso]');if(!n)return;const i=+n.dataset.paso;
  if(n.closest('#edlive,#edflow')){e.preventDefault();edStep(i);return}
  const v=n.closest('.fxv[data-doc]');if(v){e.preventDefault();pasoGo(v.dataset.doc,i)}});
function pasosHTML(p){
  const ps=p.pasos||[];if(!ps.length)return'<div class="empty">Todavía no tiene pasos. Toca Editar para agregarlos con foto.</div>';
  const usa=SYMS.filter(x=>ps.some(s=>(s.sim||'').includes(x[0])));
  return`${ps.length>G().maxPasos?`<p class="warn">Tiene más de ${G().maxPasos} pasos: según el estándar conviene dividirlo en dos documentos.</p>`:''}${usa.length?`<p class="sm mut symline">${usa.map(x=>`${symHTML(x[0])} ${h(SYMX[x[0]][0])}`).join(' · ')}</p>`:''}<div class="steps">${ps.map((s,i)=>`<div class="step${s.foto?'':' sf'}" id="ps-${i}"><div class="ph">${s.foto?`<img src="${img(s.foto)}" alt="Paso ${i+1}" loading="lazy">`:'Falta foto'}<span class="n">${i+1}</span></div><div class="tx"><div class="ac">${pc(s.accion)}</div><div>${pc(s.punto)}</div>${(()=>{const q=partes(s);return`${s.sim?`<div class="row" style="margin-top:10px">${symHTML(s.sim)}</div>`:''}${q.crit?`<div class="pcrit sm"><b>★ Cómo se sabe que cumple:</b> ${pc(q.crit)}</div>`:''}${q.riesgo?`<div class="prisk sm"><b>⚠ Riesgo y cómo evitarlo:</b> ${pc(q.riesgo)}</div>`:''}`})()}${s.sino?`<div class="sino sm"><b>Si no resulta:</b> ${pc(s.sino)} <b>→ ${h(destino(s,i,ps.length))}</b></div>`:''}<div class="row sm" style="margin-top:8px">${origChip(s.origen)}${s.fuente?`<span class="mut">Fuente: ${h(s.fuente)}</span>`:''}</div></div></div>`).join('')}</div>`;
}
function fichaParts(p){
  const crit=[...(p.parametros||[]).filter(x=>x.critico).map(x=>`${x.param}: ${x.objetivo||''}${x.rango?' ('+x.rango+')':''}`),...(p.pasos||[]).filter(s=>(s.sim||'').includes('★')).map(s=>`${s.accion}: ${partes(s).crit||s.punto||''}${s.sino?' · Si no cumple: '+s.sino:''}`)];
  const seg=[...(p.pasos||[]).filter(s=>(s.sim||'').includes('⚠')).map(s=>`${s.accion}: ${partes(s).riesgo||s.punto||''}`)];const rt=riesgosText(p);if(rt)seg.push(rt);
  const epp=(p.epp||[]).filter(e=>e.obl).map(e=>e.item);
  const cla=[...(p.pasos||[]).filter(s=>(s.sim||'').includes('✋')).map(s=>`${s.accion}: ${s.punto||''}`),...(p.errores||[]).map(e=>`✗ ${e.error} → ✓ ${e.evitar||''}`)];
  const fuera=(p.parametros||[]).find(x=>x.critico&&x.accion);
  return{crit,seg,epp,cla,fuera};
}
function fichaHTML(p,forPrint){
  const NF=G().fichaPasos,ps=(p.pasos||[]).slice(0,NF),f=fichaParts(p),li=a=>a.length?'<ul>'+a.map(x=>'<li>'+pc(x)+'</li>').join('')+'</ul>':'<p class="mut sm">Sin datos todavía.</p>';
  return`<div class="fr"><div class="hd"><b>FICHA RÁPIDA DE ESTACIÓN · ${h(p.titulo)}</b><span>Producto(s): ${(p.productos||[]).map(qName).map(h).join(', ')||'–'} · Basada en ${h(p.codigo)} v${h(p.version||0)} · ${h(p.estado==='Aprobado'?'vigente':'BORRADOR')} · ${fmtD(p.actualizado||today())}</span></div>
  <div class="ps">${ps.map((s,i)=>`<div>${s.foto?`<img src="${forPrint&&forPrint[s.foto]?forPrint[s.foto]:img(s.foto)}" alt="">`:'<div class="np">Falta foto</div>'}<p>${i+1}. ${pc(s.accion)} ${symHTML(s.sim)}</p></div>`).join('')||'<p class="mut" style="padding:8px">Sin pasos.</p>'}</div>
  ${(p.pasos||[]).length>NF?`<p class="sm" style="margin:0 12px 8px">Tiene más de ${NF} pasos: la ficha muestra los ${NF} primeros. Revisar el documento completo o hacer dos fichas.</p>`:''}
  <div class="bx"><div class="b1"><b>★ PUNTOS CRÍTICOS</b>${li(f.crit)}${f.fuera?`<p class="sm"><b>Si está fuera de rango:</b> ${pc(f.fuera.accion)}</p>`:''}</div><div class="b2"><b>⚠ SEGURIDAD</b>${li(f.seg)}<p class="sm"><b>EPP:</b> ${f.epp.map(h).join(' · ')||'–'}</p></div><div class="b3"><b>✋ PUNTOS CLAVE / ERRORES</b>${li(f.cla)}</div></div></div>`;
}
function tbl(head,rows){return rows.length?`<div class="scroll"><table class="stack${head[0]==='Dato'&&head.length===2?' datos':''}"><thead><tr>${head.map(x=>'<th>'+h(x)+'</th>').join('')}</tr></thead><tbody>${rows.map(r=>'<tr>'+r.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')}</tbody></table></div>`:'<p class="mut sm">No aplica / sin datos.</p>'}
/* modelo del documento: una sola lista de bloques que alimenta la vista, el HTML para PDF y el Word */
function model(p){
  const tipo=tipoDe(p),sc=secciones(tipo),B=[],qs=(p.productos||[]).filter(q=>q!=='TOD'),F2=p.firmas||{};
  const tb=(head,rows,w)=>B.push({t:'tbl',head,rows,w});
  const portada=()=>tb(['Dato','Valor'],[['Código',p.codigo],['Tipo de documento',tipoNom(tipo)],['Versión','v'+(p.version||0)],['Estado',(p.estado||'Borrador')+(p.estado==='Aprobado'?'':' (no vigente hasta su aprobación)')],['Etapa',(p.etapa||'')+' · '+etName(p.etapa)],['Tipos de producto',(p.productos||[]).map(qName).join(', ')||'–'],['Última actualización',fmtD(p.actualizado)],['Elaboró',((F2.elaboro||{}).n||'')+((F2.elaboro||{}).c?' · '+F2.elaboro.c:'')]],[3,7]);
  if(!sc.some(s=>s.tabla==='portada'))portada();
  sc.forEach(s=>{
    const x=sx(p,s.id),T=s.tabla;B.push({t:'h',x:s.t});
    if(T==='portada'){portada();return}
    const m=[x.origen&&Origen.etiqueta(x.origen),x.fuente&&('Fuente: '+x.fuente)].filter(Boolean).join(' · ');if(m)B.push({t:'meta',x:m});
    if(x.na)B.push({t:'p',x:'No aplica'});if(x.t)B.push({t:'p',x:x.t});
    const TB=tablas();
    if(T==='parametros'||(TB[T]&&!SPECIAL_T.includes(T)&&T!=='cambios')){const cols=TB[T].cols;tb(cols.map(c=>c.k==='critico'?'★':c.l),(p[T]||[]).map(r=>cols.map(c=>c.t==='chk'?((r||{})[c.k]?(c.k==='critico'?'★':'✔'):''):c.t==='date'?fmtD((r||{})[c.k]):c.t==='sel'?((r||{})[c.k]?Origen.etiqueta(r[c.k]):''):(r||{})[c.k])),cols.map(c=>+c.w||2));
      if(T==='parametros'&&qs.length&&(p.pq||[]).length){B.push({t:'h2',x:'Parámetros según tipo de producto'});tb(['Parámetro',...qs.map(qName)],(p.pq||[]).map(r=>[r.param,...qs.map(q=>(r.v||{})[q])]))}}
    else if(T==='diagrama'){if(p.diagrama)B.push({t:'img',id:p.diagrama});else if(window.FLOW&&(p.pasos||[]).length)B.push({t:'svg',x:safe(FLOW.docSVG,p)});else B.push({t:'p',x:'Sin diagrama: se genera solo cuando el documento tenga pasos.'})}
    else if(T==='pasos'){tb(['N°','Imagen','Acción','Punto clave','★ ⚠ ✋ · Criterio · Riesgo · Si no resulta','Origen','Fuente'],(p.pasos||[]).map((st,i,a)=>[String(i+1),st.foto?{img:st.foto}:'Falta foto',st.accion,st.punto,[(st.sim||'').trim(),...pasoExtra(st,i,a.length)].filter(Boolean).join(' · '),st.origen?Origen.etiqueta(st.origen):'',st.fuente]),[1,3,3,3,3,2,2]);B[B.length-1].pasos=p.pasos||[]}
    else if(T==='anexos'){const auto=(p.pasos||[]).map((st,i)=>st.foto?null:['Foto sugerida · paso '+(i+1),'Mostrar: '+(st.accion||PC),'Sección 13, paso '+(i+1),'[Espacio para fotografía]']).filter(Boolean);const own=(p.anexos||[]).map(a=>[a.titulo,a.desc,a.ubic,a.foto?{img:a.foto}:'[Espacio para fotografía]']);tb(['Título','Descripción','Ubicación','Foto'],[...own,...auto],[3,4,3,3])}
    else if(T==='codigo')tb(['Dato','Valor'],[['Código del documento',p.codigo],['Tipo de documento',tipoNom(tipo)]],[3,7]);
    else if(T==='version')tb(['Dato','Valor'],[['Versión','v'+(p.version||0)],['Fecha de última actualización',fmtD(p.actualizado)],['Estado',p.estado||'Borrador']],[3,7]);
    else if(T==='cambios')tb(['Versión','Fecha','Descripción del cambio','Responsable'],(p.cambios||[]).map(c=>['v'+c.v,fmtD(c.fecha),c.desc,c.resp]),[1,2,5,3]);
    else if(T==='firmas'||T==='aprobacion')tb(['','Nombre','Cargo','Fecha'],[['Elaboró','elaboro'],['Validó (operador)','valido'],['Revisó','reviso'],['Aprobó','aprobo']].map(([l,k])=>[l,(F2[k]||{}).n,(F2[k]||{}).c,fmtD((F2[k]||{}).f)]),[3,3,3,2]);
    if(vacia(p,s))B.push({t:'p',x:s.opcional?'Opcional · sin completar':PC});
  });
  if(p.pendientes){B.push({t:'h',x:'Pendientes para validar'});B.push({t:'p',x:p.pendientes})}
  const fs=[...new Set((JSON.stringify([p.sec,p.parametros,p.equipos,p.pasos]).match(/F-\d{3}/g))||[])].sort();
  if(fs.length){B.push({t:'h',x:'Fuentes citadas'});tb(['Código','Título','Estado'],fs.map(f=>[f,(S.fuentes[f]||{}).titulo||'(no registrada)',(S.fuentes[f]||{}).estado]),[2,6,2])}
  return B;
}
const cellHTML=(c,pr)=>c&&c.img?`<img src="${pr&&pr[c.img]?pr[c.img]:img(c.img)}" alt="" style="width:150px;border-radius:6px">`:pc(c);
function blocksHTML(B,pr){return B.map(b=>b.t==='svg'?`<div class="flowbox">${b.x}</div>`:b.t==='h'?`<h3>${h(b.x)}</h3>`:b.t==='h2'?`<h4>${h(b.x)}</h4>`:b.t==='meta'?`<p class="sm mut">${h(b.x)}</p>`:b.t==='p'?`<p style="white-space:pre-line">${pc(b.x)}</p>`:b.t==='img'?`<img src="${pr&&pr[b.id]?pr[b.id]:img(b.id)}" alt="Diagrama" style="max-width:100%;border-radius:10px">`:tbl(b.head,b.rows.map(r=>r.map(c=>cellHTML(c,pr))))).join('')}
function evalQs(p){
  const q=[{q:'¿Qué EPP es obligatorio en esta operación?',a:(p.epp||[]).filter(e=>e.obl).map(e=>e.item).join(', ')||'Según la sección de seguridad'}];
  (p.parametros||[]).filter(x=>x.critico).forEach(x=>q.push({q:`¿Cuál es el rango de ${x.param} y qué haces si está fuera de rango?`,a:`${x.objetivo||''} ${x.rango?'('+x.rango+')':''} / ${x.accion||''}`}));
  (p.pasos||[]).forEach((s,i)=>{if((s.sim||'').includes('★'))q.push({q:`Paso ${i+1} ★ (${s.accion}): ¿cómo sabes que quedó bien?`,a:partes(s).crit||s.punto||''});if((s.sim||'').includes('⚠'))q.push({q:`Paso ${i+1} ⚠ (${s.accion}): ¿cuál es el riesgo y cómo lo evitas?`,a:partes(s).riesgo||s.punto||''});if(s.sino)q.push({q:`Paso ${i+1} (${s.accion}): ¿qué haces si no resulta?`,a:sinoTxt(s,i,p.pasos.length)})});
  if((p.registros||[]).length)q.push({q:'¿En qué registro anotas esta operación?',a:(p.registros||[]).map(r=>r.reg).join(', ')});
  return q;
}
function evalHTML(p){
  const q=evalQs(p);
  return`<p class="mut">Preguntas y observación práctica para verificar que la persona aprendió la operación. Se generan solas desde los parámetros críticos, los pasos ★/⚠, el EPP y los registros del documento; se imprimen junto con el documento.</p>${p.estado!=='Aprobado'?'<p class="warn">Este documento sigue en borrador: úsalo solo como práctica hasta que se apruebe.</p>':''}
  ${canAprob?`<p class="sm" role="note"><b>Pauta del evaluador.</b> Solo el supervisor y los aprobadores ven las respuestas esperadas. Quien rinde ve solo las preguntas. Para practicar con respuestas está el <a href="#entrenar-${h(String(p.codigo).toLowerCase())}">modo capacitación</a>. Los resultados y la autorización para operar se registran en <a href="#capacitacion">Capacitación</a>.</p>
  <h3>A. Preguntas (${q.length})</h3>${tbl(['N°','Pregunta','Respuesta esperada'],q.map((x,i)=>[String(i+1),pc(x.q),pc(x.a)]))}`
  :`<p class="sm" role="note"><b>Evaluación del participante.</b> Responde estas preguntas a quien te evalúa. Las respuestas esperadas las tiene el evaluador. Para practicar antes, usa el <a href="#entrenar-${h(String(p.codigo).toLowerCase())}">modo capacitación</a>: ahí puedes ver la respuesta después de intentarlo.</p>
  <h3>A. Preguntas (${q.length})</h3><ol>${q.map(x=>`<li>${pc(x.q)}</li>`).join('')}</ol>`}
  <h3>B. Observación práctica</h3>${tbl(['Paso','Acción','★/⚠'],(p.pasos||[]).map((s,i)=>[String(i+1),pc(s.accion),symHTML(s.sim)]))}`;
}
function histHTML(p){
  setTimeout(loadVersions,0,p.codigo);
  const fe=x=>x&&x.ts?new Date(x.ts).toLocaleString(Region.idioma(),{timeZone:Region.zona(),dateStyle:'medium',timeStyle:'short'}):'';
  const firmas=[['Enviado a revisión',p.envioRevision],['Aprobado (firma electrónica)',p.aprobacion],['Retirado de uso',p.retiro]].filter(x=>x[1]&&x[1].usr);
  if(audit)setTimeout(loadAudit,0,p.codigo);
  return`${firmas.length?`<h3>Firmas electrónicas</h3>${tbl(['Acción','Usuario','Fecha y hora (servidor)'],firmas.map(([a,x])=>[h(a),h(x.usr)+(x.rol?' <span class="mut">('+h(x.rol)+')</span>':''),h(fe(x))]))}`:''}<h3>Control de cambios</h3>${tbl(['Versión','Fecha','Descripción','Responsable'],(p.cambios||[]).map(c=>['v'+h(c.v),fmtD(c.fecha),pc(c.desc),pc(c.resp)]))}<h3>Versiones archivadas (aprobadas y obsoletas)</h3><div id="vers"><p class="mut">Cargando…</p></div>${audit?'<h3>Registro del sistema</h3><p class="sm mut">Cada vez que alguien guardó este documento (lo anota el servidor; no se puede editar).</p><div id="audd"><p class="mut">Cargando…</p></div>':''}`;
}
async function loadVersions(code){
  const el=$('#vers');if(!el||!db)return;
  try{const s=await db.collection('poev/'+code+'/versiones').get();
    if(!$('#vers'))return;
    if(s.empty){$('#vers').innerHTML='<p class="mut">No hay versiones archivadas todavía. Se archivan al aprobar y al crear una nueva versión.</p>';return}
    VERS={};s.docs.forEach(d=>VERS[d.id]=d.data());
    const L=s.docs.map(d=>[d.id,d.data()]).sort((x,y)=>(+y[1].version||0)-(+x[1].version||0));
    $('#vers').innerHTML='<ul class="verl">'+L.map(([id,v])=>`<li><button data-act="verv" data-v="${h(id)}">v${h(v.version)} · ${h(v.estado)} · ${fmtD(v.archivado)}</button>${(+v.version||0)!==(+S.poev[code].version||0)||(S.poev[code].estado||'Borrador')!==v.estado?`<button class="sm" data-act="cmpv" data-v="${h(id)}">⇄ Qué cambió hasta la v${h(S.poev[code].version||0)} actual</button>`:''}</li>`).join('')+'</ul>';
  }catch(e){$('#vers').innerHTML='<p class="pc">'+h(e.message)+'</p>'}
}
let VERS={};
async function archivo(code){const s=await db.collection('poev/'+code+'/versiones').get(),m={};s.docs.forEach(d=>m[d.id]=d.data());return m}
async function verVigente(code){const p=S.poev[code],vg=vigenteDe(p);if(!vg||!db)return;
  try{const v=(await archivo(code))['v'+vg.v];
    if(!v){toast('No se encontró la versión archivada v'+vg.v);return}
    modal(code+' · versión vigente v'+vg.v,`<p class="vig card"><b>Versión que rige en planta</b>${vg.fecha?' · aprobada el '+fmtD(vg.fecha):''}${vg.usr?' · firma electrónica de '+h(vg.usr):''}</p>`+blocksHTML(model({...v,codigo:code})))}
  catch(e){toast('No se pudo abrir la versión vigente: '+(e.message||e))}}
/* ---------- comparar versiones: qué cambió, sección por sección (sin versión, estado ni firmas) ---------- */
const CMP_SKIP=['portada','version','cambios','firmas','aprobacion','codigo'];
function cmpLines(p){
  const sc=secciones(tipoDe(p)),skip=new Set(sc.filter(x=>CMP_SKIP.includes(x.tabla)).map(x=>x.t)),tb=new Map(sc.map(x=>[x.t,x.tabla])),R=[];let c=null;
  const add=(k,d)=>{if(c&&!c.skip&&String(k).trim())c.L.push({k:String(k),d:String(d)})};
  for(const b of model(p)){
    if(b.t==='h'){c={t:b.x,skip:skip.has(b.x),tabla:tb.get(b.x),L:[]};R.push(c);continue}
    if(b.t==='h2')add('§'+b.x,'— '+b.x);
    else if(b.t==='p'||b.t==='meta')String(b.x||'').split('\n').forEach(l=>{l=l.trim();if(l)add(l,l)});
    else if(b.t==='img')add('img:'+b.id,'Diagrama (imagen subida)');
    else if(b.t==='tbl'){const n0=b.head[0]==='N°'?1:0;b.rows.forEach(r=>{
      if(c&&c.tabla==='anexos'&&/^Foto sugerida · paso /.test(String(r[0])))return; // sugerencias automáticas: cambian solas con los pasos
      const cs=r.slice(n0),k=cs.map(x=>x&&x.img?'img:'+x.img:String(x??'').trim()).join(' | '),d=(n0?r[0]+'. ':'')+cs.map(x=>x&&x.img?'[foto]':String(x??'').trim()).filter(Boolean).join(' · ');if(k.replace(/[\s|]/g,''))add(k,d)})}
  }
  return R.filter(x=>!x.skip);
}
/* diferencias y resumen: public/comparar.js */
const cmpHTML=(oldP,newP)=>Comparar.html(cmpLines(oldP),cmpLines(newP),{h,pc});
async function compararCon(code,vid,sel){
  const p=S.poev[code];if(!p)return;if(!db){toast('Sin conexión: no se pueden cargar las versiones archivadas');return}
  try{const o=(await archivo(code))[vid];if(!o){toast('No hay una versión '+vid+' archivada para comparar');return}
    modal(`Qué cambia de la v${o.version} a la v${p.version||0}`,`<p class="sm mut">Compara la <b>v${h(o.version)}</b> (${h(o.estado)}${o.archivado?', archivada el '+fmtD(o.archivado):''}) con la versión actual <b>v${h(p.version||0)}</b> (${h(p.estado||'Borrador')}), sección por sección.</p>`+cmpHTML({...o,codigo:code},{...p,codigo:code}),'',sel||'#modal','wide')}
  catch(e){toast('No se pudo comparar: '+(e.message||e))}}
const cmpBase=p=>{const vg=vigenteDe(p);return vg?'v'+vg.v:(+p.version||0)>=2&&p.estado!=='Aprobado'?'v'+(p.version-1):null};
async function loadAudit(code){
  if(!$('#audd'))return;
  try{const rows=await audit.doc('poev/'+code,60);const el=$('#audd');if(!el)return;
    const OPN={create:'Creó',update:'Modificó',delete:'Borró'};
    el.innerHTML=rows.length?tbl(['Fecha y hora','Usuario','Acción','Detalle'],rows.map(r=>[h(new Date(r.at).toLocaleString(Region.idioma(),{timeZone:Region.zona(),dateStyle:'short',timeStyle:'short'})),h(r.usr||''),h(OPN[r.op]||r.op),h([r.info&&r.info.de?r.info.de+' → '+(r.info.estado||''):'',r.info&&r.info.campos&&r.info.campos.length&&!(r.info.de)?'campos: '+r.info.campos.slice(0,8).join(', '):''].filter(Boolean).join(' · '))])):'<p class="mut">Sin registros todavía (el registro empezó con la versión actual del sistema).</p>';
  }catch(e){const el=$('#audd');if(el)el.innerHTML='<p class="mut">'+h(e.message)+'</p>'}
}

/* ---------- modal ---------- */
const focoPrevio=new Map();
function modal(title,body,foot,id='#modal',cls=''){
  if(!$(id).firstChild)focoPrevio.set(id,document.activeElement);
  $(id).innerHTML=`<div class="modal"><div class="box ${cls}" role="dialog" aria-modal="true" tabindex="-1" aria-label="${h(title)}"><div class="mh"><h2>${h(title)}</h2>${foot||''}<button data-act="cerrar" data-m="${id}" aria-label="Cerrar">✕</button></div><div class="mb">${body}</div></div></div>`;
  document.body.style.overflow='hidden';
  const caja=$(id+' .box');
  queueMicrotask(()=>{
    if(!caja?.isConnected||caja.contains(document.activeElement)||(id==='#modal'&&$('#modal2 .box')))return;
    caja.focus({preventScroll:true});
  });
}
/* Lleva el cursor a un campo de un cuadro recién dibujado. Si la persona ya empezó a escribir en otro se lo deja ahí:
   quitárselo juntaba dos respuestas en un mismo campo. */
function foco(destino,ms=40){setTimeout(()=>{
  const b=typeof destino==='string'?$(destino):destino,ya=document.activeElement;
  if(!b||(ya&&ya!==b&&ya.matches('input,textarea,select')&&b.closest('.box,main')?.contains(ya)))return;
  b.focus();
},ms)}
document.addEventListener('keydown',e=>{
  if(e.key!=='Tab'||e.defaultPrevented)return;
  const caja=$('#modal2 .box')||$('#modal .box');
  if(!caja)return;
  const elementos=[...caja.querySelectorAll('a[href],button,input,select,textarea,summary,[tabindex],[contenteditable="true"]')]
    .filter(x=>x.tabIndex>=0&&!x.matches(':disabled')&&!x.closest('[inert]')&&x.getClientRects().length&&getComputedStyle(x).visibility!=='hidden');
  const n=elementos.indexOf(document.activeElement);
  if(n<0||(e.shiftKey?n===0:n===elementos.length-1)){
    e.preventDefault();(elementos.at(e.shiftKey?-1:0)||caja).focus();
  }
});
function closeModal(id='#modal'){
  if(id==='#modal2'&&PH&&$('#cv')){
    if(PH.enviando){toast('Espera a que termine de subir la foto.');return}
    URL.revokeObjectURL(PH.u);PH=null;
  }
  if(id==='#modal2'&&CF&&$('#modal2 [data-act=cf]')){const f=CF;CF=null;f(false);return}
  if(id==='#modal'&&$('#ed')){clearTimeout(edT);setTimeout(()=>document.dispatchEvent(new CustomEvent('kairoth:local')),0)}
  if(id==='#modal2'&&DUP&&$('#modal2').innerHTML){const d=DUP;DUP=null;d.fin(null)}$(id).innerHTML='';
  if(!$('#modal').innerHTML&&!$('#modal2').innerHTML)document.body.style.overflow='';
  const salir=focoPrevio.get(id);focoPrevio.delete(id);
  if(salir?.isConnected&&(!$('#modal2 .box')||$('#modal2 .box').contains(salir)))salir.focus({preventScroll:true});
}
const val=id=>{const e=document.getElementById(id);return e?e.value.trim():''};

/* ---------- POEV editor ---------- */
let D=null,Dnew=false,lastF=null;
const DEF_PLANT={responsables:[{rol:'Operador',resp:'Ejecuta el procedimiento y registra'},{rol:'Supervisor / Jefe de turno',resp:'Verifica cumplimiento y aprueba desviaciones'},{rol:'Calidad',resp:'Controla parámetros críticos y libera'}],epp:[{item:'Cofia y mascarilla',obl:true},{item:'Botas de seguridad',obl:true},{item:'Guantes '+PC,obl:false},{item:'Protección auditiva',obl:false},{item:'Bloqueo de energía (LOTO)',obl:false}]};
const plant=()=>{const c=S.config.plantillas||{};return{responsables:Array.isArray(c.responsables)?c.responsables:DEF_PLANT.responsables,epp:Array.isArray(c.epp)?c.epp:DEF_PLANT.epp}};
function blankDoc(et,tipo){const g=G(),pl=plant(),d={tipo:tipo||'POEV',titulo:'',etapa:et||'',productos:[],version:0,estado:'Borrador',nuevaLinea:false,sec:{},responsables:structuredClone(pl.responsables),epp:structuredClone(pl.epp),pq:[],pasos:[],anexos:[],cambios:[{v:0,fecha:today(),desc:'Creación del documento',resp:yo()||g.elab}],firmas:(E=>({elaboro:{n:E.elabN||ME.name||g.elab,c:E.elabC||g.elabCargo,f:today()},valido:{},reviso:{n:E.revN,c:E.revC},aprobo:{n:E.aprobN||g.aprob,c:E.aprobC||g.aprobCargo}}))(EMP()),pendientes:''};Object.keys(tablas()).forEach(k=>{if(!d[k])d[k]=[]});return d}
/* Nuevo documento: nombre, etapa y, si se quiere, los pasos escritos de una vez. «Guardar» lo deja creado sin pasar por el
   editor; «Seguir en el editor» abre el editor con lo mismo. La etapa se puede crear ahí mismo (public/etapa-rapida.js). */
let ND={};
function nuevoDoc(o={}){
  const E=etapas(),et=window.__etapaNueva||F.etapa||(E.length===1?E[0].id:''),sinEt=!E.length,tp=F.tipo||'POEV';window.__etapaNueva='';
  ND={idc:rid()+rid(),inicio:new Date().toISOString()};
  modal('Nuevo documento',`<form id="nd-f" novalidate>
  <label for="nd-ti">¿Qué operación vas a documentar? <span aria-hidden="true">*</span></label><input id="nd-ti" required aria-required="true" autocomplete="off" placeholder="Ej.: Cambio de bobina en la envasadora" value="${h(o.titulo||'')}">
  ${sinEt?`<div class="er-aviso" id="nd-sinet" role="note"><p><b>Aún no hay etapas.</b> Crea una para ubicar el documento. Lo que ya escribiste se conserva.</p><button type="button" class="p" data-etapa-nueva data-para="#nd-e">+ Crear etapa</button></div>`:''}
  <label for="nd-e">¿En qué etapa ocurre? <span aria-hidden="true">*</span></label><select id="nd-e" required aria-required="true"${sinEt?' aria-describedby="nd-sinet"':''}><option value="">${sinEt?'Aún no hay etapas':'Elegir etapa…'}</option>${E.map(x=>`<option value="${h(x.id)}" ${et===x.id?'selected':''}>${h(x.id+' · '+x.nombre)}</option>`).join('')}${window.ETAPA?ETAPA.opcion():''}</select>
  <label for="nd-ps">Pasos <span class="mut">(opcional, uno por línea)</span></label><textarea id="nd-ps" rows="5" placeholder="Abrir la válvula de entrada&#10;Encender el agitador">${h(o.pasos||'')}</textarea>
  <details class="sm nd-tipo" ${tp!=='POEV'?'open':''}><summary>Cambiar el tipo de documento</summary><label for="nd-t">Tipo de documento</label><select id="nd-t">${tiposL().map(([c,n])=>`<option value="${h(c)}" ${c===tp?'selected':''}>${h(n)}</option>`).join('')}</select></details>
  <p class="sm mut" id="nd-cod" aria-live="polite"></p><p class="pc sm" id="nd-err" role="alert"></p>
  <div class="row"><button class="p" type="submit">Guardar</button><button type="button" id="nd-ed">Seguir en el editor</button><button type="button" data-act="cerrar" data-m="#modal">Cancelar</button></div>
  <p class="sm mut">¿Tienes fotos, un manual o una máquina que registrar? <button type="button" class="lnk" data-cr="abrir">Ver otras formas de empezar</button></p></form>`);
  ndCod();foco('#nd-ti')}
function ndCod(){const e=$('#nd-e'),t=$('#nd-t'),c=$('#nd-cod');if(!e||!c)return;const av=$('#nd-sinet');if(av&&e.value)av.remove();
  c.textContent=e.value?`Se guardará con el código ${codeFor(e.value,t.value||'POEV')}. Se asigna solo.`:''}
document.addEventListener('change',e=>{if(e.target.id==='nd-e'||e.target.id==='nd-t'){ndCod();const r=$('#nd-err');if(r)r.textContent='';e.target.removeAttribute('aria-invalid')}});
/* datos del formulario, o null (con el campo que falta marcado) */
function ndDatos(){
  const et=val('nd-e'),ti=val('nd-ti').trim(),r=$('#nd-err'),mal=(m,id)=>{r.textContent=m;const f=$('#'+id);f.setAttribute('aria-invalid','true');f.focus();return null};
  if(!ti)return mal('Escribe qué operación vas a documentar.','nd-ti');
  if(!et)return mal(etapas().length?'Elige la etapa del documento.':'Crea la primera etapa para ubicar el documento.','nd-e');
  return{tipo:val('nd-t')||'POEV',etapa:et,titulo:ti,pasos:window.DOCS.pasosDe(val('nd-ps'))}}
document.addEventListener('submit',async e=>{if(e.target.id!=='nd-f')return;e.preventDefault();
  const d=ndDatos(),b=e.target.querySelector('[type=submit]');if(!d||b.disabled)return;
  VOLVER=null;b.disabled=true;try{await window.DOCS.crear({...d,...ND})}catch(x){toast('No se pudo guardar: '+(x&&x.message||x))}finally{b.disabled=false}});
document.addEventListener('click',e=>{if(e.target.id!=='nd-ed')return;const d=ndDatos();if(!d)return;VOLVER=null;openEditor(null,d)});
function openEditor(code,pre,copia){
  if(!canW||(code&&!editable(S.poev[code]))){toast('Este documento no está disponible para editar.');return}
  clearTimeout(edT);
  edId=globalThis.crypto?.randomUUID?.()||rid()+rid();
  oferta=null;
  Dnew=!code;D=code?structuredClone({...S.poev[code],codigo:code}):{...blankDoc((pre&&pre.etapa)||window.__etapaNueva||F.etapa||'',(pre&&pre.tipo)||F.tipo||'POEV'),codigo:'',idc:rid()+rid(),...(window.__docNuevo||{})};window.__etapaNueva='';window.__docNuevo=null;
  if(!code&&pre&&pre.titulo)D.titulo=pre.titulo;
  if(!code&&pre&&pre.pasos&&pre.pasos.length)D.pasos=pre.pasos.map(t=>({id:rid(),accion:t,punto:'',origen:Origen.OBS}));
  [...Object.keys(tablas()),'pq','pasos','anexos'].forEach(k=>{if(!Array.isArray(D[k]))D[k]=[]});D.firmas=D.firmas||{};D.sec=D.sec||{};
  D.pasos.forEach(s=>{if(s&&s.riesgo==null){const q=partes(s);s.control=q.crit;s.riesgo=q.riesgo}if(s&&!s.id)s.id=rid()});
  Ddirty=false;Dbase=code&&db&&db.ver?db.ver('poev/'+code):null;
  if(Dnew&&D&&!D.medicion)D.medicion={inicio:new Date().toISOString()};
  {const pf=edModoPref(),f=window.__edModo;window.__edModo='';EDM=window.PasoAPaso?(f||pf||(Dnew?'guiado':'completo')):'completo';EDP=0;EDUNDO=null}
  EDG=new Set(['ident']);EDSEC='';try{const E=edEstado(),f=EGRUPOS.find(([g])=>E.G[g].some(s=>['no','pc'].includes(E.st.get(s))));if(f&&!Dnew)EDG.add(f[0])}catch(e){}
  modal(Dnew?'Nuevo documento':'Editar '+code,`<div class="edl${edLiveOn()?' live':''}" id="edl"><nav class="edx" id="edx" aria-label="Secciones del documento"></nav><div>${VOLVER&&!Dnew?`<p class="sm edvuelta" role="note">Vienes de <b>${h(VOLVER.nombre)}</b>. Al guardar o cerrar vuelves ahí, en el mismo lugar.</p>`:''}<div id="edobs"></div><div id="edrec"></div><div id="ed"></div></div><aside class="edlive" id="edlive" aria-label="Diagrama en vivo"></aside></div>`,`<span class="sm mut" id="edst" aria-live="polite"></span><button class="sm edsx" data-act="edsx" aria-haspopup="dialog">Secciones</button><button class="sm" data-act="edlive" aria-pressed="${edLiveOn()}" title="Ver el diagrama y la revisión del modelo mientras escribes">Diagrama<span> en vivo</span></button>
    <details class="fxexp ed-marcas"><summary class="btn sm" aria-label="Insertar una marca">Marcas</summary>
      <div class="fxmenu" role="group" aria-label="Insertar en el campo seleccionado">
        <button class="sm" data-act="ins" data-m="p">+ Pendiente de validación</button>
        <button class="sm" data-act="ins" data-m="c">+ Contradicción</button>
      </div>
    </details><button class="p" data-act="guardar">Guardar</button>`,'#modal','wide');drawEditor();
  if(code&&window.SUP)$('#edobs').innerHTML=safe(SUP.panelEditor,code);
  const k=copia||(code||!pre?edSaved(code):null);if(k){oferta=k.id;$('#edrec').innerHTML=recHTML(k,code)}
  edGuardado(k?'':'abierto');
}
/* diagrama en vivo y revisión del modelo mientras se edita */
/* sin preferencia guardada, el diagrama en vivo se abre en pantallas anchas solo cuando ya hay pasos que dibujar */
const edLivePref=()=>{try{return localStorage.getItem('poev.edlive')}catch(e){return null}};
const edLiveOn=()=>{const v=edLivePref();if(v!=null)return v==='1';return innerWidth>=1180&&!!(D&&D.pasos&&D.pasos.length)};
function edLiveSet(on){try{localStorage.setItem('poev.edlive',on?'1':'0')}catch(e){}const l=$('#edl');if(l)l.classList.toggle('live',on);document.querySelectorAll('[data-act=edlive][aria-pressed]').forEach(b=>b.setAttribute('aria-pressed',on));edLive(true)}
function edLive(full){
  if(!D||!window.FLOW)return;const l=$('#edl'),on=!!(l&&l.classList.contains('live')),ps=D.pasos.length,keep=c=>{const d=c&&c.querySelector('.rev');return d?d.open:undefined};
  const r=$('#edrev');if(r)r.innerHTML=on?'':revHTML(D,'ed',keep(r));
  const f=$('#edflow');if(f)f.innerHTML=ps?FLOW.viewSVG(FLOW.docModel(D)):'<p class="mut">Agrega pasos para ver el diagrama.</p>';
  const a=$('#edlive');if(!a||!on)return;
  const v=a.querySelector('.fxv'),rv=a.querySelector('.edrv');
  if(!full&&v&&rv&&ps){const o=keep(rv);rv.innerHTML=revHTML(D,'ed',!!o);v.querySelector('.flowbox').innerHTML=FLOW.viewSVG(FLOW.docModel(D));return}
  a.innerHTML=`<div class="edlh"><b>Diagrama en vivo</b><button class="x sm" data-act="edlive" aria-label="Cerrar el diagrama en vivo">✕</button></div><div class="edrv">${revHTML(D,'ed',false)}</div>${ps?FLOW.viewer(()=>FLOW.docModel(D),(D.codigo||'borrador')+'_flujo',{noDl:1,compact:1}):'<p class="mut">Agrega pasos para ver el diagrama.</p>'}<p class="sm mut">Toca un paso del diagrama para ir a editarlo.</p>`}
document.addEventListener('fx:vista',()=>{if(D&&$('#ed'))edLive(true)});
document.addEventListener('toggle',e=>{const d=e.target;if(d&&d.matches&&d.matches('#ed details.edg')){if(d.open)EDG.add(d.dataset.g);else EDG.delete(d.dataset.g)}},true);
/* autoguardado local del editor: si se cierra la pestaña o se corta la conexión, los cambios no se pierden */
let Ddirty=false,edT=null,edId='',oferta=null,guardando=false;
const edBoveda=()=>Continuidad.actual();
function edStore(){
  if(!D||!Ddirty)return false;
  if(window.KDEMO){edGuardado('demo');return false}
  const ok=edBoveda().guardar(edId,Dnew?'':D.codigo,Dbase,D);
  edGuardado(ok?'local':'sin-local');
  return ok;
}
const hora=t=>new Date(t||Date.now()).toLocaleTimeString(Region.idioma(),{timeZone:Region.zona(),hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
function edGuardado(k,det){
  const e=$('#edst');if(!e)return;e.dataset.estado=k||'';
  e.textContent=({
    local:`Guardado en este equipo · ${hora()} · todavía no se envía al servidor`,
    guardando:'Guardando…',
    error:`No se pudo guardar · ${hora()}. ${det||''} Lo escrito sigue guardado en este equipo.`,
    'sin-local':'Sin copia local. Mantén el editor abierto e intenta guardar de nuevo.',
    demo:'Práctica · Los cambios se borran al salir.',
    abierto:'Sin cambios'
  })[k]||'';
}
function edClear(id=edId){
  clearTimeout(edT);
  if(!window.KDEMO&&id&&!edBoveda().eliminar(id))toast('No se pudo quitar la copia de este equipo.');
}
function edSaved(code){
  if(window.KDEMO)return null;
  return edBoveda().lista().find(x=>x.code===(code||''))||null;
}
function revisarCopia(id){
  const k=edBoveda().leerCopia(id);
  if(!k||!canW||(k.code&&!editable(S.poev[k.code]))){toast('La copia ya no está disponible para editar.');return}
  VOLVER=null;openEditor(k.code,null,k);
}
function recuperarCopia(){
  const k=edBoveda().leerCopia(oferta);
  if(!k||k.code!==(Dnew?'':D.codigo)){toast('La copia ya no está disponible.');return}
  if(Ddirty&&!confirm('¿Retomar la copia en lugar de lo que estás editando?'))return;
  if(Ddirty&&!edStore()){toast('No se pudo respaldar la edición actual.');return}
  const cod=D.codigo;
  D=k.D;
  if(!Dnew)D.codigo=cod;
  (D.pasos||[]).forEach(x=>{if(x&&!x.id)x.id=rid()});
  if(!Dnew&&k.base!=null)Dbase=k.base;
  // Recuperar en una clave nueva evita sobrescribir una pestaña que siga editando.
  edId=globalThis.crypto?.randomUUID?.()||rid()+rid();Ddirty=true;
  const ok=edStore();
  if(ok&&edBoveda().leerCopia(k.id)?.t===k.t)edBoveda().eliminar(k.id);
  oferta=null;drawEditor();$('#edrec').innerHTML='';
  toast('Recuperaste tu copia. Usa Guardar para enviarla al servidor.');
}
/* estado de cada sección en el índice del editor. Se distingue lo automático (se genera solo, nadie lo valida), lo que tiene
   contenido, lo que tiene algo que impide aprobar (evaluación común: un paso sin acción ya no deja «lista» la sección) */
const secDeObs=(o,sc)=>{const d=o.donde;if(d.tipo==='seccion')return d.sec;const t=d.tipo==='paso'?'pasos':d.tabla==='pq'?'parametros':d.tabla;const s=t&&sc.find(x=>x.tabla===t);return s?sk(s.id):''};
function secState(s,blq){const x=D.sec[sk(s.id)]||{},T=s.tabla,has=conTexto(x.t)||tablaTiene(D,T);
  if(AUTO.includes(T))return'a';if(x.na)return'na';if(has&&blq&&blq.has(sk(s.id)))return'pc';
  if(has&&!conTexto(x.t)&&deplantilla(T))return'tpl';if(has)return'ok';return s.opcional?'opt':''}
/* una tabla que sigue igual a la plantilla de la empresa (responsables, EPP) cuenta como contenido, pero se muestra
   «De plantilla: revisar» para que el avance inicial se entienda. No cambia ninguna regla de aprobación. */
const deplantilla=T=>{const pl=plant()[T];return Array.isArray(pl)&&pl.length>0&&JSON.stringify(D[T]||[])===JSON.stringify(pl)};
/* Editor por grupos (auditoría de experiencia, tercera entrega). Solo cambia la navegación del editor: las secciones,
   su orden de salida, los obligatorios, la trazabilidad y las firmas siguen definidos por la plantilla del tipo. */
const EGRUPOS=[['ident','Identificación','Tipo, etapa, título, productos y alcance'],['prep','Preparación y seguridad','Equipo, componentes, condiciones previas y protección personal'],['pasos','Paso a paso','Acciones, fotos, decisiones, controles y diagrama'],['evid','Evidencia y validación','Parámetros, registros, referencias, anexos y datos pendientes'],['firmas','Revisión y firmas','Responsables, control de cambios y aprobación']];
const EG_ID={objetivo:'ident',alcance:'ident',definiciones:'ident',descripcion:'prep',componentes:'prep',epp:'prep',previas:'prep',advertencias:'prep',pasos:'pasos',controles:'pasos',detencion:'pasos',limpieza:'pasos',fallas:'pasos',diagramas:'pasos',parametros:'evid',registros:'evid',referencias:'evid',anexos:'evid',portada:'firmas',codigo:'firmas',version:'firmas',modificaciones:'firmas',responsabilidades:'firmas',aprobacion:'firmas'};
const EG_T={epp:'prep',componentes:'prep',pasos:'pasos',controles:'pasos',fallas:'pasos',diagrama:'pasos',parametros:'evid',registros:'evid',anexos:'evid',responsables:'firmas',cambios:'firmas',firmas:'firmas',aprobacion:'firmas',portada:'firmas',codigo:'firmas',version:'firmas'};
/* una sección agregada en Configuración va al grupo indicado («grupo») o al de la sección anterior */
function gruposDe(sc){const R={};let prev='ident';EGRUPOS.forEach(([g])=>R[g]=[]);sc.forEach(s=>{const g=R[s.grupo]?s.grupo:EG_ID[s.id]||EG_T[s.tabla]||prev;prev=g;R[g].push(s)});return R}
let EDG=new Set();
const EST={ok:['✔','Completado'],tpl:['P','De plantilla: revisar'],pc:['!','Impide aprobar'],no:['○','Por completar'],opt:['◇','Opcional'],na:['–','No aplica'],a:['⚙','Automática'],id:['✎','Datos del documento']};
function edEstado(){const sc=secciones(D.tipo||'POEV'),ev=EVAL(D),blq=new Set(ev.aprobar.map(o=>secDeObs(o,sc))),st=new Map(sc.map(s=>[s,secState(s,blq)||'no']));
  return{sc,ev,st,G:gruposDe(sc),pend:conTexto(D.pendientes)?'ok':'no'}}
const edItem=(to,t,v)=>`<a href="#" data-act="edgo" data-to="${h(to)}" class="e-${v}"><i aria-hidden="true">${EST[v][0]}</i><span>${h(t)}</span><span class="sr"> (${EST[v][1].toLowerCase()})</span></a>`;
function idxHTML(E=edEstado()){const{ev,st,G,pend}=E,m=ev.metricas.secciones,cu=v=>[...st.values()].filter(x=>x===v).length;
  return`<div class="edp"><b>Avance</b><span class="sm"><b>${cu('ok')}</b> ${cu('ok')===1?'completada':'completadas'} · <b>${cu('tpl')}</b> de plantilla por revisar · <b>${cu('no')+cu('pc')}</b> por completar${cu('pc')?` (${cu('pc')} impiden aprobar)`:''}</span>${pgBar(m.pct,'Secciones obligatorias con contenido')}<span class="sm mut">${m.con} de ${m.total} obligatorias con contenido, contando lo que viene de la plantilla. Las ${m.auto} automáticas se generan solas.</span><button class="sm" data-act="edsig">Ir al siguiente pendiente</button></div>
  ${EGRUPOS.map(([g,t],n)=>`<div class="edxg"><b class="edxh">${n+1}. ${h(t)}</b>${g==='ident'?edItem('es-ident','Tipo, etapa y título','id'):''}${G[g].map(s=>edItem('es-'+sk(s.id),s.t,st.get(s))).join('')}${g==='evid'?edItem('es-pend','Pendientes para validar',pend):''}</div>`).join('')}
  <details class="edley"><summary class="sm">Qué significa cada marca</summary><ul class="sm">${['ok','tpl','no','pc','opt','na','a'].map(v=>`<li><i aria-hidden="true" class="e-${v}">${EST[v][0]}</i> ${EST[v][1]}</li>`).join('')}</ul></details>`}
/* resumen de un grupo para su encabezado plegable */
function grupoRes(g,G,st){const L=G[g].map(s=>st.get(s)),c=v=>L.filter(x=>x===v).length,P=[];
  if(c('ok'))P.push(c('ok')+(c('ok')===1?' completada':' completadas'));if(c('tpl'))P.push(c('tpl')+' de plantilla');
  const f=c('no')+c('pc');if(f)P.push(f+' por completar');if(c('pc'))P.push(c('pc')+(c('pc')===1?' impide aprobar':' impiden aprobar'));
  if(!P.length)P.push(c('a')===L.length?'se completa solo':'sin pendientes');return P.join(' · ')}
/* siguiente sección por completar después de la que tiene el foco (en el orden de los grupos) */
let EDSEC='';document.addEventListener('focusin',e=>{const f=e.target.closest&&e.target.closest('#ed fieldset[id^="es-"]');if(f)EDSEC=f.id});
function edSiguiente(){const{st,G}=edEstado(),orden=EGRUPOS.flatMap(([g])=>G[g]),act=EDSEC&&document.getElementById(EDSEC);
  const i0=act?orden.findIndex(s=>'es-'+sk(s.id)===act.id):-1,L=[...orden.slice(i0+1),...orden.slice(0,i0+1)],s=L.find(x=>['no','pc'].includes(st.get(x)));
  if(!s){toast(D.pendientes&&conTexto(D.pendientes)?'No quedan secciones por completar. Revisa «Pendientes para validar».':'No quedan secciones por completar.');return}
  const t=document.getElementById('es-'+sk(s.id));if(!t)return;closeModal('#modal2');abreEn(t);t.scrollIntoView({block:'start'});const f=t.querySelector('textarea,input:not([type=checkbox]),select,button');if(f)f.focus({preventScroll:true})}
function drawIndex(){const e=$('#edx');if(!e||!D)return;
  if(EDM==='guiado'&&window.PasoAPaso){const P=window.PasoAPaso,g=P.agrupar(secciones(D.tipo||'POEV')),m=EVAL(D).metricas.secciones;
    e.innerHTML=`<div class="edp"><b>Paso ${EDP+1} de ${P.total}</b>${pgBar(Math.round((EDP+1)/P.total*100),'Pantalla del paso a paso')}<span class="sm mut">Contenido listo: ${m.con} de ${m.total} secciones obligatorias (${m.pct} %)</span></div>`+P.PANTALLAS.map((x,i)=>{const f=x.id==='revisar'?0:faltanEn(g[x.id]).length;return`<a href="#" data-act="edirp" data-p="${i}" class="e-${i===EDP?'ok':f?'no':'ok'}" ${i===EDP?'aria-current="step"':''}><i aria-hidden="true">${i+1}</i>${h(x.t)}${f?`<span class="sm mut"> · ${f} por completar</span>`:''}</a>`}).join("");return}
  const E=edEstado();e.innerHTML=idxHTML(E);
  document.querySelectorAll('#ed details.edg').forEach(d=>{const r=d.querySelector(':scope>summary .edgr');if(r)r.textContent=grupoRes(d.dataset.g,E.G,E.st)})}
function actualizarSugerencia(i){
  const c=$('#sug-'+i);if(!c)return;
  const x=sugHTML(i);if(c.innerHTML!==x)c.innerHTML=x;
}
document.addEventListener('input',e=>{
  if(!D||!e.target.closest?.('#ed'))return;
  Ddirty=true;
  const cambio=/^pasos\.(\d+)\.accion$/.exec(e.target.dataset.k||'');
  if(cambio&&D.pasos[+cambio[1]]){
    D.pasos[+cambio[1]].accion=e.target.value;
    if(!e.isComposing)actualizarSugerencia(+cambio[1]);
  }
  clearTimeout(edT);
  edT=setTimeout(()=>{
    if(!D||!$('#ed'))return;
    sync();edStore();
    document.querySelectorAll('#ed [id^="sug-"]').forEach(c=>actualizarSugerencia(+c.id.slice(4)));
    drawIndex();edLive();
  },400);
});
/* lo escrito se guarda en este equipo de inmediato si se sale del editor por otro camino (atrás, otra pantalla, cerrar la pestaña) */
const edFlush=()=>{if(D&&Ddirty&&$('#ed')){clearTimeout(edT);sync();edStore()}};
addEventListener('hashchange',edFlush);addEventListener('pagehide',edFlush);document.addEventListener('visibilitychange',()=>{if(document.hidden)edFlush()});
document.addEventListener('change',e=>{const t=e.target;if(!D||!t.matches||!t.matches('#ed [data-edfoto]')||!t.value)return;sync();const i=+t.dataset.edfoto;D.pasos[i].foto=t.value;Ddirty=true;drawEditor();toast('Foto reutilizada en el paso '+(i+1)+'. Recuerda Guardar.')});
let edDrag=null;
document.addEventListener('dragstart',e=>{const c=e.target.closest&&e.target.closest('#ed .se[data-pid]');if(!c||!D)return;if(/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)){e.preventDefault();return}edDrag=+c.id.slice(3);try{e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',c.dataset.pid)}catch(x){}c.classList.add('arr')});
document.addEventListener('dragover',e=>{if(edDrag==null)return;const c=e.target.closest&&e.target.closest('#ed .se[data-pid]');if(c)e.preventDefault()});
document.addEventListener('drop',e=>{if(edDrag==null)return;const c=e.target.closest&&e.target.closest('#ed .se[data-pid]');const i=edDrag;edDrag=null;if(!c)return;e.preventDefault();sync();const j=+c.id.slice(3);moverPaso(i,j);Ddirty=true;drawEditor();toast(`Paso ${i+1} movido a la posición ${j+1}`)});
document.addEventListener('dragend',()=>{edDrag=null;document.querySelectorAll('#ed .se.arr').forEach(x=>x.classList.remove('arr'))});
// el nombre de un paso se ve al tiro en las listas «Después: volver al paso N · …» de los demás
document.addEventListener('input',e=>{const t=e.target,m=D&&t.dataset&&/^pasos\.(\d+)\.accion$/.exec(t.dataset.k||'');if(!m||!t.closest('#ed'))return;const n=+m[1]+1,v=t.value.slice(0,40);
  document.querySelectorAll(`#ed select[data-k$=".vuelve"] option[value="${n}"]`).forEach(o=>{o.textContent=o.textContent.replace(/ · .*$/,'')+(v?' · '+v:'')})});
document.addEventListener('change',e=>{const t=e.target;if(!D||!t.matches||!t.matches('#ed [data-sim]'))return;const i=t.dataset.i,f={'★':'control','⚠':'riesgo'}[t.dataset.sim];if(!f)return;
  const c=document.querySelector(`#ed [data-k="pasos.${i}.${f}"]`);if(c){const w=c.closest('.sfld');if(w)w.hidden=!t.checked&&!c.value.trim();if(t.checked)c.focus()}});
function setPath(o,path,v){const k=path.split('.');let x=o;for(let i=0;i<k.length-1;i++){const n=/^\d+$/.test(k[i])?+k[i]:k[i];if(x[n]==null)x[n]=/^\d+$/.test(k[i+1])?[]:{};x=x[n]}x[/^\d+$/.test(k.at(-1))?+k.at(-1):k.at(-1)]=v}
function sync(){if(!D)return;document.querySelectorAll('#ed [data-k]').forEach(e=>{setPath(D,e.dataset.k,e.type==='checkbox'?e.checked:e.value)});
  const qs=[...document.querySelectorAll('#ed [data-q]')];if(qs.length)D.productos=qs.filter(e=>e.checked).map(e=>e.dataset.q);
  document.querySelectorAll('#ed [data-sim]').forEach(e=>{const i=+e.dataset.i,s=e.dataset.sim;let cur=D.pasos[i].sim||'';cur=cur.replace(s,'');if(e.checked)cur+=s;D.pasos[i].sim=SYMS.map(x=>x[0]).filter(x=>cur.includes(x)).join('')})}
function inp(k,v,ph,type){return type==='ta'?`<textarea data-k="${k}" placeholder="${h(ph||'')}" aria-label="${h(ph||'')}">${h(v)}</textarea>`:type==='chk'?`<label class="ck"><input type="checkbox" data-k="${k}" ${v?'checked':''}> ${h(ph)}</label>`:`<input data-k="${k}" value="${h(v)}" placeholder="${h(ph||'')}" aria-label="${h(ph||'')}" ${type==='date'?'type="date"':type==='num'?'type="number" step="any"':''} ${type==='src'?'list="fl"':''}>`}
function selO(k,v,l){return`<select data-k="${k}" aria-label="${h(l)}"><option value="">${h(l)} (sin clasificar)</option>${ORIG().map(([k,t])=>`<option value="${k}" ${Origen.clave(v)===k?'selected':''}>${h(t)}</option>`).join('')}</select>`}
function cellEd(key,i,c,v){const k=`${key}.${i}.${c.k}`;return c.t==='chk'?inp(k,v,c.l,'chk'):c.t==='sel'?selO(k,v,c.l):c.t==='opt'?`<select data-k="${k}" aria-label="${h(c.l)}"><option value="">${h(c.l)}…</option>${String(c.o||'').split('|').map(x=>x.trim()).filter(Boolean).map(o=>`<option ${v===o?'selected':''}>${h(o)}</option>`).join('')}</select>`:inp(k,v,c.l,c.t)}
function tblEd(key){const cols=tcols(key);return`<div class="et">${(D[key]||[]).map((r,i)=>`<div class="r">${cols.map(c=>cellEd(key,i,c,(r||{})[c.k])).join('')}<button class="x sm" data-act="rowdel" data-key="${key}" data-i="${i}" aria-label="Borrar fila">✕</button></div>`).join('')}</div><button class="sm" data-act="rowadd" data-key="${key}" style="margin-top:8px">+ Agregar fila</button>`}
// texto de ayuda del control según las señales marcadas
// campo de una señal: se ve si la señal está marcada o si ya tiene texto
const sfld=(s,i,k,sym,l,ph)=>`<label class="sfld" ${(s.sim||'').includes(sym)||String(s[k]||'').trim()?'':'hidden'}><span class="sm"><b>${sym} ${l}</b></span><input data-k="pasos.${i}.${k}" value="${h(s[k])}" placeholder="${h(ph)}"></label>`;
function vueltaOpts(i,v){const o=[['','Después: repetir este paso'],['sigue','Después: seguir con el paso siguiente'],...D.pasos.map((x,j)=>j===i?null:[String(j+1),`Después: ${j<i?'volver':'saltar'} al paso ${j+1}${x.accion?' · '+x.accion.slice(0,40):''}`]).filter(Boolean),['fin','Después: detener el proceso y avisar']];
  const sel=o.some(x=>x[0]===String(v||''))?String(v||''):'';return o.map(x=>`<option value="${h(x[0])}" ${x[0]===sel?'selected':''}>${h(x[1])}</option>`).join('')}
// al mover o borrar pasos, «volver al paso N» sigue apuntando al mismo paso
function remapVuelve(f){D.pasos.forEach(s=>{const v=String(s.vuelve||'');if(!/^\d+$/.test(v))return;const r=f(+v);s.vuelve=r?String(r):''})}
function pasosEd(){const ej=(guia().ejemplos||[])[0];return`<p class="sm mut">1 paso = 1 foto = 1 acción. Verbo primero, máximo ${G().maxPalabras} palabras. El detalle va en Punto clave (cómo + por qué). Marca si es práctica observada o procedimiento autorizado.</p>${ej?`<details class="ejg sm"><summary>Ver un ejemplo de la Guía</summary><p><b>Así no:</b> ${h(ej.no)}<br><b>Así sí:</b> ${h(ej.si)}</p><p class="mut" style="margin:0"><button type="button" class="lnk" data-act="edguia">Ver la guía completa sin salir del editor</button></p></details>`:''}${symLeg()}<div id="edrev"></div>
  ${EDUNDO?`<div class="undo" role="status">Borraste el paso ${EDUNDO.k+1}${EDUNDO.s.accion?' «'+h(EDUNDO.s.accion.slice(0,50))+'»':''}. <button type="button" class="sm" data-act="edundo">Deshacer</button></div>`:''}
  <div style="display:grid;gap:10px">${D.pasos.map((s,i)=>{const w=(s.accion||'').trim().split(/\s+/).filter(Boolean).length;return`<div class="se" id="ep-${i}" data-pid="${h(s.id||'')}" draggable="true"><div><div class="th">${s.foto?`<img src="${img(s.foto)}" alt="">`:'Sin foto'}</div><div class="row" style="margin-top:6px;gap:4px">${assets?`<button class="sm" data-act="foto" data-i="${i}">${s.foto?'Cambiar foto':'Agregar foto'}</button>`:''}${s.foto?`<button class="x sm" data-act="fotodel" data-i="${i}">Quitar</button>`:''}</div></div>
  <div><b>Paso ${i+1}</b><input data-k="pasos.${i}.accion" value="${h(s.accion)}" placeholder="Verbo + objeto (Abrir, Verificar, Agregar…)" aria-label="Acción del paso ${i+1}" style="margin:4px 0"><div id="sug-${i}" aria-live="polite">${window.Redaccion?sugHTML(i):w>G().maxPalabras?`<div class="warn">${w} palabras: máximo ${G().maxPalabras}</div>`:''}</div>
  <textarea data-k="pasos.${i}.punto" placeholder="Punto clave: cómo + por qué" aria-label="Punto clave del paso ${i+1}" style="min-height:60px">${h(s.punto)}</textarea><p class="sm mut pst">${estadoPaso(s)}</p>
  <div class="row symck" style="gap:2px 14px">${SYMS.map(x=>`<label class="ck" title="${h(SYMX[x[0]][0]+': '+SYMX[x[0]][1])}"><input type="checkbox" data-sim="${x[0]}" data-i="${i}" ${(s.sim||'').includes(x[0])?'checked':''}> <span class="sym ${x[1]}" aria-hidden="true">${x[0]}</span> ${h(SYMX[x[0]][0])}</label>`).join('')}</div>
  ${sfld(s,i,'control','★','Cómo se sabe que cumple','Criterio medible. Ej.: pH 6,5–6,7 · cubos de 1 cm')}${sfld(s,i,'riesgo','⚠','Riesgo y cómo evitarlo','Ej.: vapor en la camisa: usar guantes térmicos')}
  <div class="sinoed"><b class="sm">Si este paso no resulta <span class="mut">(opcional)</span></b><textarea data-k="pasos.${i}.sino" placeholder="Qué se hace. Ej.: esperar 5 min y volver a probar; si sigue mal, avisar al jefe de turno" aria-label="Si el paso ${i+1} no resulta: qué se hace" style="min-height:52px">${h(s.sino)}</textarea><select data-k="pasos.${i}.vuelve" aria-label="Si el paso ${i+1} no resulta, después">${vueltaOpts(i,s.vuelve)}</select></div>
  <div class="row" style="flex-wrap:nowrap;margin-top:6px">${selO(`pasos.${i}.origen`,s.origen,'Origen')}${inp(`pasos.${i}.fuente`,s.fuente,'Fuente (F-001…)','src')}</div>
  <div class="row" style="flex-wrap:nowrap;margin-top:6px">${inp(`pasos.${i}.min`,s.min,'Tiempo (min)','num')}${inp(`pasos.${i}.doc`,s.doc,'Doc. relacionado (POE, POES, LUP, Otro)')}</div>
  <div class="row" style="margin-top:6px;gap:4px"><button class="sm" data-act="mv" data-i="${i}" data-d="-1" ${i?'':'disabled'} aria-label="Subir">↑</button><button class="sm" data-act="mv" data-i="${i}" data-d="1" ${i<D.pasos.length-1?'':'disabled'} aria-label="Bajar">↓</button><button class="x sm" data-act="pdel" data-i="${i}">Borrar paso</button><span class="sm mut edgrip" aria-hidden="true">⠿ También puedes arrastrarlo</span></div></div></div>`}).join('')}</div>
  <button class="d" data-act="padd" style="margin-top:10px">+ Agregar paso</button>`}
function anexosEd(){return`<p class="sm mut">Los pasos sin foto aparecen solos como fotos sugeridas. Aquí agregas fotos adicionales: título y descripción de lo que debe mostrar.</p><div style="display:grid;gap:10px">${D.anexos.map((a,i)=>`<div class="se"><div><div class="th">${a.foto?`<img src="${img(a.foto)}" alt="">`:'Sin foto'}</div><div class="row" style="margin-top:6px;gap:4px">${assets?`<button class="sm" data-act="foto" data-i="ax${i}">${a.foto?'Cambiar foto':'Agregar foto'}</button>`:''}${a.foto?`<button class="x sm" data-act="fotodel" data-i="ax${i}">Quitar</button>`:''}</div></div><div>${inp(`anexos.${i}.titulo`,a.titulo,'Título de la foto')}<textarea data-k="anexos.${i}.desc" placeholder="Descripción: qué debe mostrar" aria-label="Descripción" style="min-height:60px;margin-top:4px">${h(a.desc)}</textarea>${inp(`anexos.${i}.ubic`,a.ubic,'Ubicación sugerida (sección / paso)')}<button class="x sm" data-act="rowdel" data-key="anexos" data-i="${i}">Borrar</button></div></div>`).join('')}</div><button class="d" data-act="rowadd" data-key="anexos" style="margin-top:10px">+ Agregar foto</button>`}
function secEd(s){
  const x=D.sec[sk(s.id)]||{},k='sec.'+sk(s.id),T=s.tabla,auto=['cambios','firmas','aprobacion','portada','codigo','version'].includes(T),TB=tablas();
  let b=s.ayuda?`<p class="sm mut">${h(s.ayuda)}</p>`:'';
  if(['advertencias','detencion'].includes(s.id))b+='<p class="warn">Nunca se propone anular, puentear ni retirar un dispositivo de seguridad.</p>';
  if(!auto){
    if(!s.sinTexto)b+=inp(k+'.t',x.t,'Texto de la sección','ta')+`<div class="row" style="flex-wrap:nowrap;margin-top:6px">${selO(k+'.origen',x.origen,'Origen')}${inp(k+'.fuente',x.fuente,'Fuente (F-001…)','src')}</div>`;
    if(!exigeSiempre(s))b+=inp(k+'.na',x.na,'No aplica a este documento','chk');else if(x.na)b+='<p class="sm warn">Esta sección se exige siempre: «No aplica» no se acepta aquí.</p>';
  }
  if(T==='cambios')b+='<p class="sm mut">Se agrega una fila sola cada vez que cambia el estado o se crea una versión. Aquí puedes corregirlas o agregar otras.</p>'+tblEd('cambios');
  else if(TB[T]&&!SPECIAL_T.includes(T)){b+=tblEd(T);
    if(T==='parametros'){const qsel=(D.productos||[]).filter(q=>q!=='TOD');if(qsel.length)b+=`<label>Parámetros que cambian según el tipo de producto</label><div class="et">${D.pq.map((r,i)=>`<div class="r">${inp(`pq.${i}.param`,r.param,'Parámetro')}${qsel.map(q=>inp(`pq.${i}.v.${q}`,(r.v||{})[q],qName(q))).join('')}<button class="x sm" data-act="pqdel" data-i="${i}" aria-label="Borrar fila">✕</button></div>`).join('')}</div><button class="sm" data-act="pqadd" style="margin-top:8px">+ Agregar parámetro por producto</button>`}}
  else if(T==='pasos')b+=pasosEd();
  else if(T==='anexos')b+=anexosEd();
  else if(T==='diagrama')b+=`<p class="sm mut">${D.diagrama?'Se usa la imagen que subiste. Quítala para volver al diagrama automático.':'Automático: se dibuja solo a partir de los pasos, los puntos críticos ★ y los registros. Si prefieres, sube tu propia imagen.'}</p><div class="se"><div class="th">${D.diagrama?`<img src="${img(D.diagrama)}" alt="">`:'Automático'}</div><div class="row">${assets?`<button class="sm" data-act="foto" data-i="diag">${D.diagrama?'Cambiar imagen':'Subir imagen propia'}</button>`:''}${D.diagrama?'<button class="x sm" data-act="fotodel" data-i="diag">Quitar</button>':`<button class="sm" data-act="redraw">Actualizar vista</button>`}</div></div>${!D.diagrama&&window.FLOW?`<p class="sm mut">Se actualiza mientras escribes. Toca un paso del diagrama para ir a editarlo.</p><div class="flowbox" id="edflow" style="max-height:420px"></div>`:''}`;
  else if(T==='firmas'||T==='aprobacion')b+=[['elaboro','Elaboró'],['valido','Validó (operador)'],['reviso','Revisó (especialista que revisa)'],['aprobo','Aprobó (responsable del área)'],['ssoma','Aprobación SSOMA (hoja POEV)'],['q','Aprobación Q (hoja POEV)']].map(([q,l])=>`<label>${l}</label><div class="row" style="flex-wrap:nowrap">${inp(`firmas.${q}.n`,(D.firmas[q]||{}).n,'Nombre')}${inp(`firmas.${q}.c`,(D.firmas[q]||{}).c,'Cargo')}${inp(`firmas.${q}.f`,(D.firmas[q]||{}).f,'Fecha','date')}</div>`).join('');
  else if(auto)b+='<p class="sm mut">Se completa automáticamente con los datos del documento.</p>';
  return`<fieldset id="es-${h(sk(s.id))}"><legend>${h(s.t)}${s.opcional?' · Opcional':''}</legend>${b}</fieldset>`;
}
/* unidad del documento (sedes y unidades: Configuración); quien tiene unidad asignada elige solo dentro de su rama */
function unidadEd(){const U=ME.unidades||[];if(!U.length)return'';const al=ME.alcance,L=al?U.filter(x=>al.includes(x.id)):U,v=D.unidad||(Dnew&&ME.unidad)||'';
  return`<label>Unidad</label><select data-k="unidad">${al?'':'<option value="">Toda la organización</option>'}${L.map(x=>`<option value="${h(x.id)}" ${v===x.id?'selected':''}>${h(x.nombre)}</option>`).join('')}${v&&!L.some(x=>x.id===v)?`<option value="${h(v)}" selected>${h(v)}</option>`:''}</select>`}
let ED_MAS=false;document.addEventListener('toggle',e=>{if(e.target.matches&&e.target.matches('#ed .ed-mas'))ED_MAS=e.target.open},true);
function identEd(leg='Identificación'){const tipo=D.tipo||'POEV';return`<fieldset id="es-ident"><legend>${h(leg)}</legend>
  <label>Tipo de documento</label><select data-k="tipo">${tiposL().map(([c,n])=>`<option value="${h(c)}" ${tipo===c?'selected':''}>${h(n)}</option>`).join('')}${tiposL().some(x=>x[0]===tipo)?'':`<option selected value="${h(tipo)}">${h(tipo)}</option>`}</select>
  <label>Etapa</label><select data-k="etapa"><option value="">Elegir etapa…</option>${etapas().map(x=>`<option value="${h(x.id)}" ${D.etapa===x.id?'selected':''}>${h(x.id+' · '+x.nombre)}</option>`).join('')}${Dnew&&window.ETAPA?ETAPA.opcion():''}</select>
  ${unidadEd()}
  ${Dnew?'<p class="sm mut">El código se asigna solo: TIPO-ETAPA-NNN. Todo documento nace como borrador.</p>':`<label>Código del documento</label><input data-k="codigoNuevo" value="${h(D.codigoNuevo||D.codigo)}" style="text-transform:uppercase"><p class="sm mut">v${h(D.version)} · ${h(D.estado)}. Si cambias el tipo, la etapa o el código, el documento se renombra y se trasladan las versiones archivadas. Los registros históricos conservan el código original.</p>`}
  <label>Título (una operación, un equipo o un tema)</label>${inp('titulo',D.titulo,'Ej.: Carga de materia prima en la mezcladora')}
  <details class="ed-mas" ${ED_MAS?'open':''}><summary>Más datos (opcional): productos, equipo y pilar TPM</summary>
  <label>Tipos de producto</label><div class="row">${[...productos(),{id:'TOD',nombre:'Todos'}].map(q=>`<label class="ck"><input type="checkbox" data-q="${h(q.id)}" ${(D.productos||[]).includes(q.id)?'checked':''}> ${h(q.nombre)}</label>`).join('')}</div>
  ${inp('nuevaLinea',D.nuevaLinea,'Estación de la nueva línea (prioridad)','chk')}
  <label>Miembros del equipo <span class="mut">(hoja POEV)</span></label>${inp('equipo',D.equipo,'Quienes levantaron el procedimiento. Si lo dejas vacío, se usan los nombres de las firmas')}
  <label>Pilar TPM asociado <span class="mut">(hoja POEV)</span></label><div class="row">${[['SSOMA','SSOMA (Seguridad, Salud Ocupacional, Medio Ambiente)'],['Q','Q (Aseguramiento de Calidad)'],['CO','CO (Continuidad Operacional)'],['GE','GE (Gestión del Desempeño)'],['DP','DP (Desarrollo de Personas)']].map(([k,l])=>inp('pilares.'+k,(D.pilares||{})[k],l,'chk')).join('')}</div></details></fieldset>`}
const flList=()=>`<datalist id="fl">${Object.keys(S.fuentes).sort().map(f=>`<option value="${h(f)}">${h((S.fuentes[f]||{}).titulo||'')}</option>`).join('')}</datalist>`;
const pendEd=()=>`<fieldset id="es-pend"><legend>Pendientes para validar</legend>${inp('pendientes',D.pendientes,'Qué falta y con quién confirmarlo','ta')}</fieldset>`;
function drawEditor(){
  const e=$('#ed');if(!e)return;
  if(EDM==='guiado'&&window.PasoAPaso){drawGuiado();return}
  const E=edEstado();
  const grp=(g,n,t,d,cuerpo)=>`<details class="edg" id="eg-${g}" data-g="${g}" ${EDG.has(g)?'open':''}><summary><span class="edgt">${n}. ${h(t)}</span><span class="sm mut edgd">${h(d)}</span><span class="sm edgr">${h(grupoRes(g,E.G,E.st))}</span></summary><div class="edgc">${cuerpo}</div></details>`;
  const cuerpo={};EGRUPOS.forEach(([g])=>cuerpo[g]=E.G[g].map(secEd).join(''));
  cuerpo.ident=identEd('Tipo, etapa y título')+cuerpo.ident;
  cuerpo.evid+=pendEd();
  e.innerHTML=`${modoBar()}
  <details class="sm ed-ayuda"><summary>Cómo registrar datos y fuentes</summary>
    <p>Usa solo datos comprobados. Indica la fuente de cada dato técnico y márcalo como <b>${h(T('origen.autorizado'))}</b> o <b>${h(T('origen.observado'))}</b>.</p>
    <p>Selecciona el campo y abre «Marcas». Si falta un dato, inserta ${h(PC)}. Si las fuentes no coinciden, inserta ${h(CT)}.</p>
    <p>Los cinco grupos facilitan la edición. Al imprimir o exportar se conserva la numeración original de las secciones.</p>
  </details>
  ${EGRUPOS.map(([g,t,d],n)=>grp(g,n+1,t,d,cuerpo[g])).join('')}
  ${flList()}
  <p><button class="p" data-act="guardar">Guardar</button></p>`;
  if(!edLivePref()){const l=$('#edl'),on=edLiveOn();if(l&&l.classList.contains('live')!==on){l.classList.toggle('live',on);document.querySelectorAll('[data-act=edlive][aria-pressed]').forEach(b=>b.setAttribute('aria-pressed',on))}}
  drawIndex();edLive(true);if(Ddirty)edStore();
}
/* ---------- fase 3.1: «Paso a paso» (7 pantallas) y «Editor completo» sobre el mismo documento ----------
   Mismo D, mismo guardado, mismas reglas: cada pantalla muestra solo sus secciones y sync() lee solo lo que está a la vista,
   así lo que está en otras pantallas no se toca. */
const modoBar=()=>window.PasoAPaso?`<div class="edm" role="group" aria-label="Forma de editar"><button type="button" class="sm" data-act="edmodo" data-v="guiado" aria-pressed="${EDM==='guiado'}">Paso a paso</button><button type="button" class="sm" data-act="edmodo" data-v="completo" aria-pressed="${EDM==='completo'}">Editor completo</button><span class="sm mut">Puedes cambiar de modo sin perder lo escrito.</span></div>`:'';
const faltanEn=(L)=>(L||[]).filter(s=>!s.opcional&&window.Secciones.vacia(D,s));
function tipoAyuda(){const gl=glosario();return`<details class="sm edg-tipos"><summary>¿Qué tipo de documento elegir?</summary><ul>${tiposL().map(([c,n])=>{const g=gl.find(x=>x[0]===n);return`<li><b>${h(n)}</b>${g?': '+h(g[1]):''}</li>`}).join('')}</ul><p class="mut">Ejemplos: «Carga de leche en la tina quesera» es un procedimiento con foto por paso; «Control de temperatura de cámaras» puede ser un procedimiento escrito.</p></details>`}
const fotoNombre=f=>{const i=D.pasos.findIndex(s=>s.foto===f);if(i>=0)return'Foto del paso '+(i+1)+(D.pasos[i].accion?' · '+D.pasos[i].accion.slice(0,40):'');const a=D.anexos.find(x=>x.foto===f);return a?'Anexo · '+(a.titulo||'sin título'):'Foto de este documento'};
function adjuntarEd(){if(!D.pasos.length)return`<p class="mut">Todavía no hay pasos. Agrégalos en «Describir» y vuelve aquí para la foto de cada uno.</p><button type="button" data-act="edirp" data-p="2">Ir a «Describir»</button>`;
  const fotos=[...new Set([...D.pasos.map(s=>s.foto),...D.anexos.map(a=>a.foto)].filter(Boolean))];
  return`<p class="sm mut">Una foto por paso. «Usar una foto ya cargada» reutiliza una foto de este documento sin subirla otra vez. Las fotos se reducen solas antes de subirse.</p><div style="display:grid;gap:10px">${D.pasos.map((s,i)=>{const otras=fotos.filter(f=>f!==s.foto);return`<div class="se" id="ea-${i}"><div><div class="th">${s.foto?`<img src="${img(s.foto)}" alt="Foto del paso ${i+1}">`:'Sin foto'}</div><div class="row" style="margin-top:6px;gap:4px">${assets?`<button class="sm" data-act="foto" data-i="${i}">${s.foto?'Cambiar foto':'Agregar foto'}</button>`:''}${s.foto?`<button class="x sm" data-act="fotodel" data-i="${i}">Quitar</button>`:''}</div></div>
  <div><b>Paso ${i+1}.</b> ${h(s.accion||'(todavía sin acción)')}${otras.length?`<label class="sm" for="eaf-${i}">Usar una foto ya cargada</label><select id="eaf-${i}" data-edfoto="${i}"><option value="">Elegir…</option>${otras.map(f=>`<option value="${h(f)}">${h(fotoNombre(f))}</option>`).join('')}</select>`:''}
  <div class="row" style="flex-wrap:nowrap;margin-top:6px">${selO(`pasos.${i}.origen`,s.origen,'Origen')}${inp(`pasos.${i}.fuente`,s.fuente,'Fuente (F-001…)','src')}</div>
  <div class="row" style="flex-wrap:nowrap;margin-top:6px">${inp(`pasos.${i}.min`,s.min,'Tiempo (min)','num')}${inp(`pasos.${i}.doc`,s.doc,'Doc. relacionado (POE, POES, LUP, Otro)')}</div></div></div>`}).join('')}</div>`}
function revisarEd(ev){const est=D.estado||'Borrador',ps=D.pasos,f=D.firmas||{};
  const li=o=>`<li class="rq-${o.grav}"><span class="rq-u">${h(o.ubic)}</span><span class="rq-m">${h(o.motivo)}</span>${o.donde&&(o.donde.campo||o.donde.ancla)?`<button type="button" class="sm" data-act="edircampo" data-k="${h(o.donde.campo||'')}" data-a="${h(o.donde.ancla||'')}">Ir al campo</button>`:''}</li>`;
  const sig=est==='Borrador'?(ev.enviar.length?`Todavía no se puede enviar a revisión: ${ev.enviar.length} ${plq(ev.enviar.length,'cosa lo impide','cosas lo impiden')}. Puedes guardarlo como borrador y seguir después.`:'Guárdalo y, en la ficha del documento, usa «Enviar a revisión». Enviar no lo aprueba: lo revisa otra persona.'):est==='En revisión'?'Está en revisión: al guardar cambios vuelve a borrador y hay que enviarlo otra vez.':'';
  return`<fieldset id="es-vista"><legend>Vista previa</legend><p><b>${h(D.titulo||'(sin título)')}</b> · ${h(D.tipo||'POEV')} · ${h(D.etapa?D.etapa+' '+etName(D.etapa):'sin etapa')} · ${Dnew?'el código se asigna al guardar':h(D.codigo)} · ${h(est)}</p>${ps.length?`<ol class="edg-pv">${ps.map(x=>`<li>${x.foto?`<img src="${img(x.foto)}" alt="">`:'<span class="edg-sf">Sin foto</span>'}<span><b>${h(x.accion||'(sin acción)')}</b>${x.punto?`<br><span class="sm mut">${h(x.punto)}</span>`:''}${x.origen?` <span class="chip">${h(Origen.etiqueta(x.origen))}</span>`:''}</span></li>`).join('')}</ol>`:'<p class="mut">Sin pasos todavía.</p>'}</fieldset>
  <fieldset><legend>Lo que falta</legend>${ev.enviar.length?`<p class="sm"><b>Impide enviar a revisión</b></p><ul class="rq">${ev.enviar.map(li).join('')}</ul>`:'<p class="sm">Nada impide enviarlo a revisión.</p>'}${ev.aprobar.length?`<p class="sm"><b>Impide aprobar</b> (lo revisa quien aprueba)</p><ul class="rq">${ev.aprobar.slice(0,12).map(li).join('')}</ul>${ev.aprobar.length>12?`<p class="sm mut">Y ${ev.aprobar.length-12} más: los ves todos en el editor completo.</p>`:''}`:'<p class="sm">Nada impide aprobarlo.</p>'}${D.pendientes?`<p class="sm"><b>Pendientes anotados</b></p><pre class="edg-pd">${h(D.pendientes)}</pre>`:''}</fieldset>
  <fieldset><legend>Quién interviene y qué sigue</legend><p class="sm">Elabora: <b>${h((f.elaboro||{}).n||'sin nombre')}</b> · Revisa: <b>${h((f.reviso||{}).n||'sin indicar')}</b> · Aprueba: <b>${h((f.aprobo||{}).n||'sin indicar')}</b></p><p class="sm" id="edg-sig">${sig}</p><p class="sm mut">«Guardar» deja el borrador guardado. «Enviar a revisión» y «Aprobar versión» son pasos distintos, en la ficha del documento, según tu permiso.</p></fieldset>`}
function drawGuiado(){
  const e=$('#ed'),P=window.PasoAPaso,g=P.agrupar(secciones(D.tipo||'POEV')),pt=P.PANTALLAS[EDP],ev=EVAL(D),m=ev.metricas.secciones,ult=EDP===P.total-1;
  const marca=x=>P.propia(x)?secEd(x).replace('</legend>',' <span class="chip">Propia de tu plantilla</span></legend>'):secEd(x);
  let b='';
  if(pt.id==='identificar')b=identEd()+tipoAyuda()+g.identificar.map(secEd).join('');
  else if(pt.id==='adjuntar')b=adjuntarEd();
  else if(pt.id==='verificar')b=g.verificar.map(marca).join('')+pendEd()+'<p class="sm mut">¿Una duda o dos fuentes que no coinciden? Toca el campo y usa «+ PENDIENTE» o «+ CONTRADICCIÓN» (abajo). No inventes el dato.</p>';
  else if(pt.id==='completar')b=g.completar.length?g.completar.map(marca).join(''):'<p class="mut">Tu plantilla no tiene más secciones por completar.</p>';
  else if(pt.id==='revisar')b=revisarEd(ev)+g.revisar.map(secEd).join('');
  else b=g[pt.id].map(marca).join('')||'<p class="mut">Tu plantilla no tiene secciones para esta pantalla. Puedes continuar.</p>';
  const fal=pt.id==='revisar'?[]:faltanEn(g[pt.id]);
  e.innerHTML=`${modoBar()}<div class="edg-h"><p class="edg-n">Paso ${EDP+1} de ${P.total} · ${h(pt.t)}</p><h3 id="edg-q" tabindex="-1">${h(pt.q)}</h3><p class="sm mut">${h(pt.ayuda)}</p><p class="sm edg-c">Contenido listo del documento: <b>${m.con} de ${m.total}</b> secciones obligatorias (${m.pct} %). Es distinto del paso en que vas.</p></div>
  ${b}${flList()}
  ${fal.length?`<div class="edg-f" role="note"><p class="sm"><b>En esta pantalla falta:</b> ${fal.map(x=>h(x.t)).join(' · ')}. Un borrador se puede guardar incompleto: puedes continuar y dejarlo anotado.</p><button type="button" class="sm" data-act="edpend">Continuar y anotarlo en Pendientes</button></div>`:''}
  <nav class="edg-nav" aria-label="Pantallas del paso a paso"><button type="button" data-act="edpa" data-d="-1" ${EDP?'':'disabled'}>Anterior</button><button type="button" class="${ult?'p':''}" data-act="guardar">Guardar y salir</button>${ult?'':'<button type="button" class="p" data-act="edpa" data-d="1">Continuar</button>'}</nav>`;
  drawIndex();edLive(true);if(Ddirty)edStore();
}
function edIr(i,foco=true){sync();EDP=Math.max(0,Math.min(window.PasoAPaso.total-1,i));drawEditor();const c=$('#ed');if(c&&c.closest('.box'))c.closest('.box').scrollTop=0;if(foco)setTimeout(()=>{const q=$('#edg-q');if(q)q.focus({preventScroll:false})},40)}
function edPantallaDe(k,a){const P=window.PasoAPaso;if(!P||!D)return null;const sc=secciones(D.tipo||'POEV'),porSec=id=>{const x=sc.find(y=>'es-'+sk(y.id)===id||sk(y.id)===id);return x?P.pantallaDe(x):null};k=k||'';a=a||'';
  if(/^pasos\./.test(k)||/^ep-/.test(a))return'describir';if(/^firmas\./.test(k))return'revisar';if(/^pq\./.test(k))return'verificar';
  const m=/^sec\.([^.]+)\./.exec(k);if(m)return porSec(m[1]);const t=/^([a-z]+)\.\d+/i.exec(k);if(t){const x=sc.find(y=>y.tabla===t[1]);if(x)return P.pantallaDe(x)}
  if(a==='es-ident'||['titulo','etapa','tipo','codigoNuevo'].includes(k))return'identificar';if(a==='es-pend'||k==='pendientes')return'verificar';return a?porSec(a):null}
function edAsegurar(k,a){if(EDM!=='guiado'||!D||!window.PasoAPaso)return;const p=edPantallaDe(k,a);if(!p)return;const i=window.PasoAPaso.indice(p);if(i!==EDP)edIr(i,false)}
/* ---------- fase 3.2: tarjetas de paso, sugerencias de redacción, mover con identificadores estables, deshacer ---------- */
let EDM='completo',EDP=0,EDUNDO=null;const EDSUGNO=new Set(),EDMK='poev.edmodo';
const edModoPref=()=>{try{return localStorage.getItem(EDMK)}catch(e){return null}};
function sugHTML(i){const s=D.pasos[i];if(!s||!window.Redaccion)return'';const L=Redaccion.sugerencias(s.accion,{maxPalabras:G().maxPalabras}).filter(x=>!EDSUGNO.has(s.id+':'+x.regla+':'+s.accion));
  return L.map(x=>`<div class="sug"><span class="sm"><b>Sugerencia:</b> ${h(x.razon)}${x.propuesta?` Propuesta: «${h(x.propuesta)}»${x.alPunto?` y pasar «${h(x.alPunto)}» a Punto clave`:''}.`:''}</span><span class="row" style="gap:4px">${x.propuesta?`<button type="button" class="sm" data-act="edsug" data-i="${i}" data-r="${x.regla}">Usar la propuesta</button>`:''}<button type="button" class="sm" data-act="edsugno" data-i="${i}" data-r="${x.regla}">Ignorar</button></span></div>`).join('')}
function estadoPaso(s){const o=s.origen?Origen.etiqueta(s.origen):'',pc=String(s.punto||'').trim();return`Acción: ${String(s.accion||'').trim()?'lista':'falta'} · Punto clave: ${pc?'listo':'falta'} · Foto: ${s.foto?'lista':'falta'} · Origen: ${o||'sin clasificar'}`}
/* mover un paso de i a j: el paso conserva su identificador, su foto y sus datos; «volver al paso N» sigue apuntando al mismo paso */
function moverPaso(i,j){if(i===j||i<0||j<0||i>=D.pasos.length||j>=D.pasos.length)return;const ids=D.pasos.map(s=>s.id);const [x]=D.pasos.splice(i,1);D.pasos.splice(j,0,x);
  const pos=new Map(D.pasos.map((s,k)=>[s.id,k+1]));remapVuelve(v=>pos.get(ids[v-1])||0);EDUNDO=null}
function borrarPaso(k){const s=D.pasos[k];if(!s)return;const n=k+1,vuelven=D.pasos.map((x,j)=>String(x.vuelve||'')===String(n)&&j!==k?j+1:0).filter(Boolean),dep=[s.foto?'su foto':'',vuelven.length?(vuelven.length===1?'el paso '+vuelven[0]+' vuelve a él':'los pasos '+vuelven.join(', ')+' vuelven a él'):''].filter(Boolean);
  if(dep.length&&!confirm(`El paso ${n} tiene ${dep.join(' y ')}. Si lo borras, ${vuelven.length?'esos pasos quedan con «repetir este paso» y ':''}la foto sale del documento. Podrás deshacerlo mientras no cierres el editor.\n\n¿Borrar el paso ${n}?`))return;
  EDUNDO={s:structuredClone(s),k,vu:D.pasos.map(x=>x.vuelve)};D.pasos.splice(k,1);remapVuelve(v=>v===n?0:v>n?v-1:v)}
function deshacerPaso(){if(!EDUNDO)return;const u=EDUNDO;EDUNDO=null;D.pasos.splice(u.k,0,u.s);D.pasos.forEach((x,j)=>{x.vuelve=u.vu[j]})}
/* la guía se consulta sin salir del editor (así no se descarta lo escrito) */
function edGuia(){const g=guia();modal('Guía de redacción',`<ul>${(g.reglas||[]).map(r=>`<li>${h(r)}</li>`).join('')}</ul>${(g.ejemplos||[]).slice(0,4).map(x=>`<p class="sm"><b>Así no:</b> ${h(x.no)}<br><b>Así sí:</b> ${h(x.si)}</p>`).join('')}<p class="sm mut">Lo que estás escribiendo sigue en el editor. Cierra este cuadro para volver.</p>`,'','#modal2')}
/* 3.3 · dos copias: la de este equipo y la del servidor. Se muestran las diferencias y nada se reemplaza en silencio */
function difCopias(a,b){const out=[],tx=v=>String(v??'').trim();if(!b)return['Documento nuevo que todavía no se guardaba en el servidor'];
  if(tx(a.titulo)!==tx(b.titulo))out.push(`Título: «${tx(a.titulo)||'vacío'}» en tu copia; «${tx(b.titulo)||'vacío'}» en el servidor`);
  if(tx(a.etapa)!==tx(b.etapa))out.push(`Etapa: ${tx(a.etapa)||'sin etapa'} en tu copia; ${tx(b.etapa)||'sin etapa'} en el servidor`);
  const pa=a.pasos||[],pb=b.pasos||[];if(pa.length!==pb.length)out.push(`Pasos: ${pa.length} en tu copia; ${pb.length} en el servidor`);
  pa.forEach((x,i)=>{const y=pb[i]||{};if(tx(x.accion)!==tx(y.accion)||tx(x.punto)!==tx(y.punto)||(x.foto||'')!==(y.foto||''))out.push(`Paso ${i+1}: «${tx(x.accion)||'sin acción'}» en tu copia${pb[i]?`; «${tx(y.accion)||'sin acción'}» en el servidor`:''}`)});
  const sa=a.sec||{},sb=b.sec||{};secciones(a.tipo||'POEV').forEach(x=>{const q=sk(x.id);if(tx((sa[q]||{}).t)!==tx((sb[q]||{}).t)||!!(sa[q]||{}).na!==!!(sb[q]||{}).na)out.push('Sección '+x.t)});
  if(tx(a.pendientes)!==tx(b.pendientes))out.push('Pendientes para validar');return out}
function recHTML(k,code){const srv=code?S.poev[code]:null,dif=difCopias(k.D,srv),cambio=code&&k.base!=null&&db&&db.ver&&db.ver('poev/'+code)!==k.base,quien=(k.u||'').split(':').slice(1).join(':')||'este equipo';
  return`<div class="rec" role="status"><b>Hay una copia de este documento guardada en este equipo</b> «${h(k.D.titulo||code||"Sin título")}» por ${h(quien)} el ${new Date(k.t).toLocaleString(Region.idioma(),{timeZone:Region.zona(),dateStyle:'short',timeStyle:'short'})}, que no llegó al servidor.${cambio?` <b>Ojo:</b> después de esa copia alguien guardó el documento en el servidor${srv&&srv.actualizado?' (el '+h(fmtD(srv.actualizado))+')':''}. Si recuperas tu copia, al guardar te preguntaremos antes de reemplazar lo suyo.`:''}
  ${dif.length?`<details class="sm" ${dif.length<=4?'open':''}><summary>Qué cambia respecto del servidor (${dif.length})</summary><ul>${dif.slice(0,12).map(x=>`<li>${h(x)}</li>`).join('')}</ul></details>`:'<p class="sm mut">No hay diferencias con lo guardado en el servidor.</p>'}
  <div class="row" style="margin-top:8px"><button class="p sm" data-act="edrec">Recuperar mi copia</button><button class="sm" data-act="edrec-no">Descartar mi copia</button></div></div>`}

document.addEventListener('focusin',e=>{const t=e.target;if(t.closest&&t.closest('#ed')&&/TEXTAREA|INPUT/.test(t.tagName)&&t.type!=='checkbox'&&t.type!=='date'&&t.dataset.k)lastF=t});
function insertMark(m){if(!lastF||!document.contains(lastF)){toast('Toca primero el campo donde va');return}const el=lastF,a=el.selectionStart??el.value.length,b=el.selectionEnd??a;el.value=el.value.slice(0,a)+m+el.value.slice(b);el.focus();try{el.setSelectionRange(a+m.length,a+m.length)}catch(e){}el.dispatchEvent(new Event('input',{bubbles:true}))}
function volverABorrador(data){data.estado='Borrador';data.cambios=[...(data.cambios||[]),{v:data.version||0,fecha:today(),desc:'Editado durante la revisión: vuelve a borrador',resp:yo()||G().elab}]}
async function saveEditor(){
  if(!D||guardando)return;
  guardando=true;
  const box=$('#edl');
  try{
    clearTimeout(edT);sync();
    if(Ddirty)edStore();
    if(box)box.inert=true;
    await guardarEnServidor();
  }catch(e){
    if(D){Ddirty=true;if(edStore())edGuardado('error')}
    toast('No se confirmó el guardado. Revisa el estado del editor antes de cerrar.');
  }finally{
    guardando=false;
    if(box)box.inert=false;
    document.querySelectorAll('#modal [data-act=guardar]').forEach(b=>b.disabled=false);
  }
}
async function guardarEnServidor(){
  sync();if(!D.etapa){toast('Elige la etapa');return}if(!D.titulo.trim()){toast('Escribe el título');return}
  const old=D.codigo;let code=Dnew?codeFor(D.etapa,D.tipo||'POEV'):String(D.codigoNuevo||old).trim().toUpperCase();
  if(!Dnew&&code!==old){if(!/^[A-Z0-9][A-Z0-9._-]*$/.test(code)){toast('Código inválido: usa letras, números y guiones');return}if(S.poev[code]){toast('Ya existe un documento '+code);return}}
  const data={...D};delete data.codigo;delete data.codigoNuevo;delete data.dupOk;data.actualizado=today();
  /* fase 6.2: tiempo al primer avance (solo fechas; nada del contenido) */
  if(data.medicion&&data.medicion.inicio&&!data.medicion.primerAvance&&(data.pasos||[]).some(x=>x&&String(x.accion||'').trim()))data.medicion={...data.medicion,primerAvance:new Date().toISOString()};
  if(!Dnew&&data.estado==='En revisión')volverABorrador(data);
  if(!Dnew&&code!==old)data.cambios=[...(data.cambios||[]),{v:data.version||0,fecha:today(),desc:'Código cambiado de '+old+' a '+code,resp:yo()||G().elab}];
  const b=document.querySelectorAll('[data-act=guardar]');b.forEach(x=>x.disabled=true);edGuardado('guardando');
  if(Dnew&&!D.dupOk){const C=parecidosA(data);if(C.length){const r=await avisoParecidos(data,C,{nota:'Lo que escribiste queda guardado en este equipo: si vuelves sin crear, lo recuperas al abrir «Nuevo documento».'});
    if(r!=='otro'){b.forEach(x=>x.disabled=false);if(Ddirty)edStore();else edGuardado('abierto');if(r==='existente'){edStore();closeModal();D=null}return}D.dupOk=true;code=codigoNuevo(D.etapa,D.tipo||'POEV',C)}}
  let creado=null;
  const ok=Dnew?!!(creado=await crearDoc(code,data)):!Dnew&&code!==old?await renameDoc(old,code,data):await write('poev/'+code,data,false,{base:Dbase,onConflict:e=>{if(e.conflict)return conflicto(e,code,data);toast(e.message);return false}});
  if(ok&&window.TERRENO)TERRENO.finalizarPasos(creado||code,data).catch(()=>toast('Se guardó el documento. Revisa las notas por clasificar.'));
  if(ok&&Dnew&&creado!==code){edClear();Ddirty=false;closeModal();D=null;toast('Guardado '+creado+' (el código '+code+' ya estaba ocupado)');location.hash='poev-'+creado.toLowerCase();return}
  if(ok){edClear();Ddirty=false;closeModal();D=null;if(Dnew)EVT('doc_nuevo',{codigo:code,...data});if(VOLVER&&!Dnew&&code===old){const n=VOLVER.nombre;volverOrigen();toast('Guardado '+code+' · sincronizado '+hora()+'. Volviste a '+n+'.')}else{VOLVER=null;toast('Guardado '+code+' · sincronizado '+hora());location.hash='poev-'+code.toLowerCase();render()}}
  else{b.forEach(x=>x.disabled=false);if(D){Ddirty=true;if(edStore())edGuardado('error','')}}
}
/* Renombrar el documento y sus versiones. El historial de otros módulos no se modifica. */
async function renameDoc(old,neu,data){
  const p0=S.poev[old]||{};
  if(!isAdmin&&((+p0.version||0)>0||p0.vigente)){toast('Solo el supervisor puede cambiar el código de un documento que ya tiene versiones aprobadas');return false}
  if(!isAdmin&&Array.isArray(p0.revisiones)&&p0.revisiones.length){toast('Solo el supervisor puede cambiar el código de un documento que ya tiene observaciones de revisión (para no perder su historial)');return false}
  if(!await write('poev/'+old,data,false,{base:Dbase,nuevoCodigo:neu}))return false;
  EVT('doc_renombrado',{old,neu});
  return true}

/* ---------- photo capture + annotate ---------- */
let PH=null;
function pickPhoto(target){
  const f=document.createElement('input');f.type='file';f.accept='image/*';
  const doc=D,paso=doc?.pasos[target];
  f.onchange=()=>{
    const file=f.files[0];if(!file)return;
    const u=URL.createObjectURL(file),im=new Image();
    im.onload=()=>{
      if(D!==doc||!doc||$('#modal2 .box')){URL.revokeObjectURL(u);return}
      PH={im,circles:[],target,u,paso};annotate();
    };
    im.onerror=()=>{URL.revokeObjectURL(u);toast('No se pudo leer la imagen')};im.src=u;
  };f.click();
}
function annotate(){
  modal('Marca lo importante','<p class="sm">Toca la foto para poner un círculo rojo donde hay que mirar (opcional).</p><canvas class="an" id="cv"></canvas><div class="row" style="margin-top:10px"><button data-act="ph-undo">Deshacer círculo</button><button class="p" data-act="ph-ok">Usar foto</button></div><p class="sm mut" id="phs"></p>','','#modal2');
  const c=$('#cv'),im=PH.im,sc=Math.min(1,1600/Math.max(im.width,im.height));c.width=Math.round(im.width*sc);c.height=Math.round(im.height*sc);drawPh();
  c.addEventListener('pointerdown',ev=>{if(!PH||PH.enviando)return;const r=c.getBoundingClientRect();PH.circles.push([(ev.clientX-r.left)/r.width*c.width,(ev.clientY-r.top)/r.height*c.height]);drawPh()});
}
function drawPh(){const c=$('#cv');if(!c)return;const x=c.getContext('2d');x.drawImage(PH.im,0,0,c.width,c.height);const R=Math.max(c.width,c.height)*.07;x.lineWidth=Math.max(5,R*.14);x.strokeStyle='#e10600';PH.circles.forEach(([a,b])=>{x.beginPath();x.arc(a,b,R,0,7);x.stroke()})}
async function savePhoto(){
  const c=$('#cv'),foto=PH,doc=D;
  if(!c||!foto||foto.enviando||!doc)return;
  const estado=$('#phs'),botones=$('#modal2').querySelectorAll('[data-act=ph-ok],[data-act=ph-undo]');
  foto.enviando=true;estado.textContent='Subiendo foto…';botones.forEach(b=>b.disabled=true);
  try{
    const blob=await new Promise(ok=>c.toBlob(ok,'image/jpeg',.85));
    if(!blob)throw new Error('No se pudo preparar la imagen.');
    const r=await assets.upload(blob);
    if(!r?.id||doc!==D||foto!==PH||!c.isConnected)throw new Error('Comprueba el documento antes de adjuntar.');
    sync();
    if(foto.target==='diag')D.diagrama=r.id;
    else if(/^ax/.test(foto.target))D.anexos[+foto.target.slice(2)].foto=r.id;
    else{
      const p=D.pasos.find(x=>x===foto.paso);
      if(!p)throw new Error('El paso original ya no está en este documento.');
      p.foto=r.id;
    }
    foto.enviando=false;closeModal('#modal2');Ddirty=true;drawEditor();
    toast('Foto lista. Recuerda Guardar.');
  }catch(e){
    estado.textContent='No se pudo adjuntar la foto. '+(e?.message||e);
  }finally{foto.enviando=false;botones.forEach(b=>b.disabled=false)}
}

/* ---------- workflow ---------- */
async function flujo(code,to){
  if(to!=='Borrador' && window.abrirSupervision){
    try{if(await window.abrirSupervision('poev/'+code))return}
    catch(e){toast(e.message);return}
  }
  const p=S.poev[code],f=p.firmas||{};
  if(to==='Aprobado'||to==='En revisión'){
    const t=to==='Aprobado'?'aprobar':'enviar',L=EVAL({...p,codigo:code})[t],verbo=to==='Aprobado'?'aprobar':'enviar a revisión';
    if(L.length){modal('Todavía no se puede '+verbo,`<p><b>${h(code)}</b> tiene ${L.length} ${plq(L.length,'pendiente que impide','pendientes que impiden')} ${verbo}. Es la misma lista del recuadro de requisitos del documento.</p>${reqLista(L,code,12)}<p><button data-act="cerrar" data-m="#modal">Entendido</button></p>`);return}
  }
  const extra=to==='En revisión'?`<label>Validó en terreno (operador)</label><input id="fv" value="${h((f.valido||{}).n)}" placeholder="Nombre del operador"><label>Revisor (supervisor / calidad)</label><input id="fs" value="${h((f.reviso||{}).n||EMP().revN)}" placeholder="Nombre del revisor"><label>Fecha de envío</label><input id="ff" type="date" value="${today()}">`:to==='Aprobado'?`<label>Revisó (supervisor / calidad)</label><input id="fs" value="${h((f.reviso||{}).n||EMP().revN)}"><label>Aprobó (nombre y cargo que se imprimen)</label><input id="fn" value="${h((f.aprobo||{}).n||EMP().aprobN)}"><label>Fecha de aprobación</label><input id="ff" type="date" value="${today()}"><p class="rec">Al confirmar se registra la <b>firma electrónica</b> de tu usuario (<b>${h(ME.name)}</b>) con la fecha y hora del servidor. La versión aprobada queda archivada y no se puede modificar; para cambiarla hay que crear una versión nueva.</p>`:to==='Obsoleto'?`<p class="rec">Se registrará que <b>${h(ME.name)}</b> retiró el documento, con fecha y hora. Deja de estar vigente para capacitación y fichas.</p>`:'';
  const cb=(to==='Aprobado'||to==='En revisión')&&cmpBase(p);
  modal(to==='Obsoleto'?'Dejar obsoleto':to==='Borrador'?'Retirar de revisión':to==='En revisión'?'Enviar a revisión':'Cambiar a '+to,`<p>${h(code)} · ${h(p.titulo)}</p>${to==='En revisión'&&window.SUP?SUP.avisoEnvio(p):''}${to==='Borrador'?'<p class="rec">Vuelve a borrador para seguir editándolo. Si es para corregir algo que observaste como supervisor, usa mejor «Devolver con observaciones».</p>':''}${cb?`<p><button type="button" class="sm" data-act="cmpbase" data-v="${h(cb)}">⇄ Revisar qué cambia respecto de la ${h(cb)}</button></p>`:''}${extra}<label>Comentario para el control de modificaciones</label><input id="fc" value="${h(to==='En revisión'?'Enviado a revisión':to==='Aprobado'?'Aprobado por personal autorizado':to==='Obsoleto'?'Retirado de uso':'Retirado de revisión')}"><label>Responsable</label><input id="fr" value="${h(yo())}"><p><button class="p" data-act="flujo-ok" data-to="${h(to)}" data-c="${h(code)}">Confirmar</button></p>`);
}
async function flujoOk(code,to){
  const p=structuredClone(S.poev[code]);p.firmas=p.firmas||{};p.cambios=p.cambios||[];
  if(to==='En revisión'){if(!val('fs')){toast('Indica quién revisa');return}p.firmas.valido={...(p.firmas.valido||{}),n:val('fv'),f:val('ff')};p.firmas.reviso={...(p.firmas.reviso||{}),n:val('fs'),f:val('ff')}}
  if(to==='Aprobado'){if(!val('fs')||!val('fn')){toast('Faltan revisor y aprobador');return}p.firmas.reviso={...(p.firmas.reviso||{}),n:val('fs'),f:p.firmas.reviso&&p.firmas.reviso.f||val('ff')};p.firmas.aprobo={...(p.firmas.aprobo||{}),n:val('fn'),f:val('ff')};p.fechaAprob=val('ff');if(!(p.version>0))p.version=1}
  p.cambios.push({v:p.version||0,fecha:today(),desc:(val('fc')||to)+' → '+to,resp:val('fr')});p.estado=to;p.actualizado=today();
  if(await write('poev/'+code,p)){closeModal();toast(code+': '+to);EVT('doc_estado',{codigo:code,estado:to,...p})}
}
function nuevaVer(code){modal('Nueva versión de '+code,`<p>Se abre un borrador v${(+S.poev[code].version||0)+1}. La versión actual (v${h(S.poev[code].version)}) queda archivada y <b>sigue rigiendo en planta</b> hasta que se apruebe la nueva; ahí pasa a obsoleta. Después hay que volver a capacitar a las personas en los cambios.</p><label>¿Qué cambia?</label><input id="fc"><label>Responsable</label><input id="fr" value="${h(yo())}"><p><button class="p" data-act="nuevaver-ok" data-c="${h(code)}">Crear versión</button></p>`)}
async function nuevaVerOk(code){
  const p=structuredClone(S.poev[code]);if(!val('fc')){toast('Describe el cambio');return}
  p.version=(+p.version||0)+1; /* el servidor archiva la versión aprobada y la mantiene vigente hasta aprobar la nueva */p.estado='Borrador';p.cambios=[...(p.cambios||[]),{v:p.version,fecha:today(),desc:val('fc'),resp:val('fr')}];p.firmas={...(p.firmas||{}),valido:{},reviso:{},aprobo:{n:((p.firmas||{}).aprobo||{}).n||'',f:''}};p.actualizado=today();delete p.fechaAprob;delete p.aprobacion;delete p.envioRevision;delete p.retiro;
  if(await write('poev/'+code,p)){closeModal();toast('Borrador v'+p.version+' creado');EVT('nueva_version',{codigo:code,...p})}
}

/* ---------- export ---------- */
async function inlineImgs(p){const ids=[p.diagrama,...(p.pasos||[]).map(s=>s.foto),...(p.anexos||[]).map(a=>a.foto)].filter(Boolean),m={};
  await Promise.all(ids.map(async id=>{try{const b=await (await fetch(img(id))).blob();m[id]=await new Promise(r=>{const fr=new FileReader();fr.onload=()=>r(fr.result);fr.readAsDataURL(b)})}catch(e){}}));return m}
function printDoc(title,inner){const css=window.CSSTXT||'';return`<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>${h(title)}</title><style>${css}\nbody{padding:20px;color:#111;background:#fff;max-width:1000px;margin:auto}:root{color-scheme:light}@page{margin:12mm}@media print{.pb{page-break-before:always}.noprint{display:none}}</style></head><body><p class="noprint"><button class="p" onclick="print()">Imprimir o guardar como PDF</button></p>${inner}</body></html>`}
async function descargar(code){
  const p={...S.poev[code],codigo:code};toast('Preparando archivo…');const m=await inlineImgs(p);
  const bor=p.estado==='Aprobado'?'':`<p style="border:3px solid #d62839;color:#d62839;padding:8px;font-weight:800;text-align:center">${p.estado==='Obsoleto'?'OBSOLETO · no usar':'BORRADOR · no vigente hasta su revisión y aprobación'}</p>`;
  const inner=`${bor}<h1>${h(code)} · ${h(p.titulo)}</h1>${blocksHTML(model(p),m)}<div class="pb"></div>${fichaHTML(p,m)}`;
  try{await dl.save({filename:code+'_v'+(p.version||0)+(p.estado==='Aprobado'?'':'_BORRADOR')+'.html',data:printDoc(code,inner)});toast('Descargado. Ábrelo y usa “Imprimir o guardar como PDF”.')}catch(e){if(e.code!=='declined')toast('No se pudo descargar: '+e.message)}
}
/* Word (.docx): public/word.js */
const descargarDocx=code=>window.WORD.descargar(code);
/* ---------- PRODUCTOS ---------- */
function vProductos(){
  const Q=productos(),QF=qf();
  return`<p class="sm"><a href="#procesos">← Procesos</a></p><div class="pgh"><h1>Tipos de producto</h1><div class="row"><a class="btn" href="#ajustes" data-cfg="campos-producto">Cambiar parámetros (filas)</a>${canW?'<button class="p" data-act="producto">+ Agregar producto</button>':''}</div></div>
  <p class="mut">Matriz de parámetros por variedad. Las filas se cambian en Configuración → Campos de fichas. Lo vacío está <span class="pc">${h(PC)}</span>. Cada producto puede tener su propio flujo de etapas (se usa en Diagramas).</p>
  ${Q.length?`<div class="scroll"><table><thead><tr><th>Parámetro</th>${Q.map(q=>`<th>${canW?`<a href="#productos" data-act="producto" data-id="${h(q.id)}">${h(q.nombre)} ✎</a>`:h(q.nombre)}<div class="sm">${h(q.id)}</div></th>`).join('')}</tr></thead>
  <tbody>${QF.map(f=>`<tr><th>${h(f.l)}${f.e?`<div class="sm mut">${h(f.e)}</div>`:''}</th>${Q.map(q=>`<td>${q[f.k]!==''&&q[f.k]!=null?pc(fieldShow(f,q[f.k])):'<span class="pc sm">'+h(PC)+'</span>'}</td>`).join('')}</tr>`).join('')}
  <tr><th>Etapas de su flujo</th>${Q.map(q=>`<td class="sm">${(q.etapas||[]).length?(q.etapas||[]).map(h).join(' → '):'<span class="mut">Todas las principales</span>'}</td>`).join('')}</tr>
  <tr><th>Documentos asociados</th>${Q.map(q=>`<td>${activos().filter(p=>(p.productos||[]).includes(q.id)).map(p=>`<a href="#poev-${h(p.codigo.toLowerCase())}">${h(p.codigo)}</a>`).join('<br>')||'–'}</td>`).join('')}</tr></tbody></table></div>`:'<div class="empty">Sin tipos de producto. Agrega el primero.</div>'}`;
}
function productoForm(id){const q=id?S.productos[id]:{},et=etapas(),sel=q.etapas||[];
  modal(id?'Editar '+(q.nombre||id):'Nuevo tipo de producto',`<label for="qn">Nombre</label><input id="qn" value="${h(q.nombre)}"><div class="row campos"><label>Código<input id="qc" aria-describedby="qc-h" value="${h(id||'')}" maxlength="6" autocapitalize="characters" style="text-transform:uppercase"></label><label>Orden<input id="qo" type="number" min="1" value="${h(q.orden||Object.keys(S.productos).length+1)}"></label></div><p class="sm mut" id="qc-h">El código lleva de 2 a 6 letras o números.</p>
  ${id?'<p class="sm mut">Si cambias el código, se actualizan los documentos y fuentes que lo usan.</p>':''}
  ${qf().map(f=>fieldInput(f,q[f.k],'q_')).join('')}
  <fieldset><legend>Etapas por las que pasa este producto (en orden)</legend><p class="sm mut">Deja todo sin marcar si pasa por todas las etapas principales. Se usa para dibujar su diagrama de flujo.</p><div class="row">${et.map(e=>`<label class="ck"><input type="checkbox" data-qe="${h(e.id)}" ${sel.includes(e.id)?'checked':''}> ${h(e.id+' · '+e.nombre)}</label>`).join('')}</div></fieldset>
  <p class="row"><button class="p" data-act="producto-ok" data-id="${h(id||'')}">Guardar</button>${id?`<button class="x" data-act="producto-del" data-id="${h(id)}">Borrar</button>`:''}</p>`)}
async function productoOk(id){const c=val('qc').toUpperCase();if(!/^[A-Z0-9]{2,6}$/.test(c)){toast('Código de 2 a 6 letras o números');return}if(!val('qn')){toast('Falta el nombre');return}
  if(c!==id&&S.productos[c]){toast('Ya existe el código '+c);return}
  const d={...(S.productos[id||c]||{}),nombre:val('qn'),orden:+val('qo')||Object.keys(S.productos).length+1};qf().forEach(f=>d[f.k]=fieldVal(f,'q_'));
  const ord=etapas().map(e=>e.id);d.etapas=[...document.querySelectorAll('[data-qe]')].filter(e=>e.checked).map(e=>e.dataset.qe).sort((a,b)=>ord.indexOf(a)-ord.indexOf(b));
  if(!await write('productos/'+c,d))return;
  if(id&&c!==id){for(const [pc2,p] of Object.entries(S.poev))if((p.productos||[]).includes(id)){const pq=(p.pq||[]).map(r=>{const v={...(r.v||{})};if(id in v){v[c]=v[id];delete v[id]}return{...r,v}});await write('poev/'+pc2,{productos:p.productos.map(x=>x===id?c:x),pq},true)}
    for(const [fid,f] of Object.entries(S.fuentes))if(f.productos===id)await write('fuentes/'+fid,{productos:c},true);
    await del('productos/'+id)}
  closeModal();toast('Guardado')}

/* ---------- Más ---------- */
function vMas(){const c=(href,t,d)=>`<a class="card" href="#${href}"><h3>${t}</h3><p class="mut">${d}</p></a>`;
  return`<h1>Más</h1>
  ${canAprob?`<h2>Equipo</h2><div class="grid">
    ${c('supervision','Supervisión','Bandeja de revisión, equipo en línea, avance y evaluación de cada persona.')}
    ${c('tablero','Tablero','Documentos y procesos por etapa del flujo, con responsables y plazos.')}
    ${c('auditoria','Auditoría','Quién cambió, aprobó, observó o borró cada registro y cuándo.')}
    ${c('bandeja','Bandeja de trabajo','Todo lo pendiente en un lugar: lo tuyo, sin asignar, vencido, por revisar y resuelto.')}${c('notas','Notas de terreno','Lo que anotaste en planta, por clasificar.')}${isAdmin?c('capacitacion','Capacitación','Matriz persona × operación con prueba, observación práctica y autorización para operar.'):''}
  </div>`:canW?`<h2>Mi trabajo</h2><div class="grid">
    ${c('mi-avance','Mi trabajo','Lo que te observaron, tus documentos, plazos y evaluaciones.')}
    ${c('bandeja','Bandeja de trabajo','Todo lo pendiente en un lugar: lo tuyo, sin asignar, vencido, por revisar y resuelto.')}${c('notas','Notas de terreno','Lo que anotaste en planta, por clasificar como paso, evidencia o pregunta.')}
    ${c('tablero','Tablero','En qué va cada documento del equipo.')}
  </div>`:''}
  <h2>Documentos</h2><div class="grid">
    ${canW?c('subir','Subir material','Fotos, manuales o notas para crear documentos.'):''}
    ${c('maestra','Lista maestra','Versiones vigentes, aprobaciones y revisiones periódicas.')}
    ${c('consulta','Consultar por código','Abre la versión vigente de un procedimiento con el código bajo su QR.')}
    ${canW||canAprob?c('indicadores','Indicadores de mejora','Tiempos, coberturas, aprobación al primer envío, capacitación y pendientes por antigüedad, con su definición.'):''}
    ${c('fuentes','Fuentes','Manuales, instructivos y notas de referencia de las etapas. Los manuales de cada máquina se ven en Máquinas.')}
    ${c('guia','Ayuda y guía','Guía de 1 minuto, demostración para practicar, glosario y cómo escribir un procedimiento.')}
  </div>
  <h2>${isAdmin?'Administración':'Configuración'}</h2>${isAdmin?'':'<p class="mut" style="margin-top:-6px">Los datos de la empresa, la configuración y los usuarios los cambia el supervisor. Aquí puedes consultarlos.</p>'}<div class="grid">
    ${c('ajustes','Configuración',isAdmin?'Empresa y formato, tipos de documento, secciones, tablas y plantillas.':'Ver empresa y formato, tipos de documento, secciones y plantillas (solo lectura).')}
    ${c('respaldo','Respaldo','Descargar y restaurar datos o configuración.')}
    ${isAdmin?c('sistema','Estado del sistema','Revisar espacio y liberar archivos sin uso.'):''}
  </div>
  ${canW?`<h2>Acciones que borran datos</h2><p class="sm mut">Aparte, para no tocarlas por error. Siempre piden confirmación y quedan en la auditoría.</p><div class="grid">${c('borrar','Borrar datos','Eliminar registros con confirmación.')}</div>`:''}`}
function vFuentes(){const L=Object.entries(S.fuentes).map(([id,f])=>({id,...f})).sort((a,b)=>a.id.localeCompare(b.id)),FF=ffields();
  return`<p class="sm"><a href="#mas">← Más</a></p><div class="pgh"><h1>Fuentes</h1>${canW?'<button class="p" data-act="fuente">+ Fuente</button>':''}</div><p class="mut">Cada manual, instructivo, foto de cartel o nota que llegue se registra aquí antes de extraerlo. Nunca se edita el original. Los campos se cambian en Configuración → Campos.</p>
  ${L.length?tbl(['Código',...FF.map(f=>f.l),'Estado',''],L.map(f=>[h(f.id),...FF.map(c=>c.k==='vacios'?pc(f[c.k]):h(fieldShow(c,f[c.k]))),h(f.estado),canW?`<button class="sm" data-act="fuente" data-id="${h(f.id)}">Editar</button>`:''])):'<div class="empty">Sin fuentes registradas todavía.</div>'}`}
function fuenteForm(id){const f=id?S.fuentes[id]:{};
  modal(id||'Nueva fuente '+nextF(),ffields().map(c=>fieldInput(c,f[c.k]!=null?f[c.k]:(c.t==='date'?today():''),'f_')).join('')+`<label for="f_estado">Estado</label><select id="f_estado">${['vigente','por revisar','obsoleto'].map(o=>`<option ${f.estado===o?'selected':''}>${o}</option>`).join('')}</select><p class="row"><button class="p" data-act="fuente-ok" data-id="${h(id||'')}">Guardar</button>${id?`<button class="x" data-act="fuente-del" data-id="${h(id)}">Borrar</button>`:''}</p>`)}
async function fuenteOk(id){const d={...(id?S.fuentes[id]:{})};ffields().forEach(f=>d[f.k]=fieldVal(f,'f_'));d.estado=val('f_estado');if(!d.titulo&&ffields().some(f=>f.k==='titulo')){toast('Falta el título');return}const c=id?(await write('fuentes/'+id,d)?id:''):await crearFuente(d);if(c){closeModal();toast('Guardado '+c)}}
const DEF_GUIA=()=>{const g=G();return{
  reglas:[`Un POEV, una operación: si tiene más de ${g.maxPasos} pasos, se divide en dos.`,'Un paso, una foto, una acción.','Empieza con el verbo en infinitivo: Abrir, Verificar, Agregar, Registrar.',`Máximo ${g.maxPalabras} palabras por acción: el detalle va en Punto clave.`,'Punto clave = cómo + por qué.','Números siempre con unidad y rango: 32 °C (31–33 °C). Nada de “aproximadamente”.','Marcar con símbolos: ★ PCC, ⚠ seguridad, ✋ habilidad. Máximo 3 por paso.','Lenguaje de planta: las palabras que usan los operadores.','Fotos marcadas con círculo rojo, horizontales, con buena luz, sin caras.','Qué hacer si algo sale mal: a quién avisar y qué registrar.','Mismo orden siempre; si una sección no aplica, “No aplica”.','Código y versión: POEV-ETAPA-NNN; v0 borrador, v1 primera aprobación, v2+ cambios.'],
  ejemplos:[{no:'Se procede a realizar la carga de la materia prima una vez que el equipo haya alcanzado la temperatura adecuada.',si:'Cargar la materia prima cuando el equipo esté a la T° indicada (valor y rango). ★'},{no:'Ajustar la máquina cuando esté lista.',si:'Ajustar la máquina cuando el indicador de listo esté en verde. ✋'},{no:'Tener cuidado con la prensa.',si:'Mantener las manos fuera de la zona de prensado mientras baje el pistón. ⚠'}],
  flujo:['Registrar la fuente (Más → Fuentes) y guardar el original sin tocarlo.','Extraer pasos, parámetros, ★, ⚠, insumos, registros y errores.','Asignar cada operación a un POEV (crear el código si falta).','Marcar vacíos y contradicciones como '+PC+'. Nunca inventar valores; lo validado en terreno manda.','Redactar el borrador v0 con fotos.','Validar en terreno con el operador y pasar a “En revisión”.','Aprobación por personal autorizado: “Aprobado”. La ficha rápida y la evaluación se generan solas.','Cambio posterior: “Nueva versión”; la anterior queda obsoleta y archivada.'],
  conflictos:[{s:'Dos manuales dan valores distintos',q:'Anotar el conflicto en Pendientes y confirmar con calidad o jefatura. No se aprueba hasta confirmar.'},{s:'El manual dice una cosa y en terreno se hace otra',q:'Documentar lo real, preguntar por qué; la jefatura decide el estándar.'},{s:'Falta un dato',q:'Dejar '+PC+'. Nunca un valor supuesto.'},{s:'Manual antiguo u obsoleto',q:'Marcar “obsoleto” en Fuentes; solo referencia.'},{s:'Información confidencial',q:'Preguntar a la jefatura; si no puede ir: “según ficha técnica vigente, código ___”.'}],
  vocab:[{t:'Materia prima',no:'material, cosa',d:'Insumo principal que entra al proceso para transformarse.'},{t:'Insumo',no:'ingrediente (si no lo es)',d:'Material que se consume en el proceso sin ser la materia prima principal.'},{t:'Lote',no:'tanda, partida',d:'Cantidad hecha en las mismas condiciones, identificada con un código.'},{t:'Parámetro',no:'dato, valor',d:'Variable del proceso que se mide y controla (T°, tiempo, presión…).'},{t:'Producto no conforme',no:'producto malo',d:'Producto que no cumple una especificación: se identifica y se separa.'},{t:'Registro',no:'papel, planilla suelta',d:'Documento donde queda la evidencia de lo realizado o medido.'}]}};
const guia=()=>{const d=DEF_GUIA(),c=S.config.guia||{};for(const k of Object.keys(d))if(Array.isArray(c[k])&&c[k].length)d[k]=c[k];return d};
/* glosario en palabras simples; los nombres de tipo de documento salen de la configuración de la empresa */
function glosario(){const T=tiposL(),nom=k=>{const t=T.find(x=>x[0]===k);return t?t[1]:''};
  return[[nom('POEV')||'POEV','Procedimiento paso a paso con una foto por paso: qué se hace, cómo y por qué. Es lo que mira la persona en su estación.'],
   [nom('POE')||'POE','Procedimiento escrito, sin foto en cada paso. Sirve para tareas que no se ven en una estación, como un control o una limpieza general.'],
   ['SIPOC','Resumen de una etapa en una tabla: quién entrega (proveedores), qué llega (entradas), qué se hace (proceso), qué sale (salidas) y quién lo recibe (clientes).'],
   ['BPMN','Forma estándar de dibujar un flujo con cajas y flechas. Kairoth la usa para que el diagrama se pueda abrir en otros programas, como Bizagi.'],
   ['EPP','Elementos de protección personal: guantes, lentes, botas, protector auditivo. Cada documento dice cuáles son obligatorios.'],
   ['Etapa','Tramo grande del proceso de la planta, como Recepción, Pasteurización o Salado. Dentro de cada etapa van sus operaciones y documentos.'],
   ['Levantamiento','Ir a terreno a observar y anotar cómo se hace hoy una operación: pasos, fotos, datos y errores comunes. Es el primer paso antes de redactar.'],
   ['Dato autorizado','Valor confirmado por quien corresponde o tomado de un manual oficial (por ejemplo, una temperatura con su rango). Lo observado en planta queda como «Observado» hasta que alguien lo autorice.'],
   ['Vigente','La versión aprobada que rige hoy en la planta. Mientras se prepara una versión nueva, sigue rigiendo la anterior.']].filter(x=>x[0])}
function vGuia(){const g=guia();
  return`<p class="sm"><a href="#mas">← Más</a></p><h1>Ayuda y guía</h1>
  <section aria-labelledby="ay-h"><h2 id="ay-h">Ayuda</h2><div class="grid">
   <a class="card cro" href="#asistente"><b>Preguntar al asistente</b><span>Escribe qué quieres hacer y te dice dónde está y qué pasos seguir.</span></a>
   <button class="card cro" data-in="guia"><b>Ver la guía de 1 minuto</b><span>Te muestra en Inicio dónde está cada cosa. Se cierra con Esc.</span></button>
   ${window.KDEMO?'<div class="card"><b>Estás en la demostración</b><p class="sm mut">Para volver a tu empresa usa el botón de la franja de arriba.</p></div>':'<button class="card cro" data-demo="entrar"><b>Practicar en la demostración</b><span>Una quesería de ejemplo con datos ficticios. Nada se guarda en tu empresa ni cuenta en sus indicadores.</span></button>'}
   <button class="card cro" data-in="glosario"><b>Glosario</b><span>POEV, SIPOC, EPP, etapa, levantamiento y otras palabras en simple.</span></button>
  </div></section>
  <section aria-labelledby="gl-h"><h2 id="gl-h" tabindex="-1">Glosario</h2><dl class="glo">${glosario().map(([t,d])=>`<div><dt>${h(t)}</dt><dd>${h(d)}</dd></div>`).join('')}</dl></section>
  <div class="pgh"><h2 style="margin:0">Cómo escribir un ${h(tipoNom('POEV').split(' · ')[0])}</h2>${isAdmin?'<a class="btn" href="#editar-guia">Editar la guía</a>':''}</div><section><h2>Las ${g.reglas.length} reglas</h2><ol>${g.reglas.map(r=>'<li>'+h(r)+'</li>').join('')}</ol></section>
  <section><h2>Así no / así sí</h2>${tbl(['✗ Así no','✓ Así sí'],g.ejemplos.map(r=>[h(r.no),h(r.si)]))}<p class="sm mut">Ejemplos de redacción; los valores reales de planta van en cada POEV.</p></section>
  <section><h2>Flujo: de manual existente a POEV aprobado</h2><ol>${g.flujo.map(r=>'<li>'+pc(r)+'</li>').join('')}</ol></section>
  <section><h2>Conflictos entre fuentes</h2>${tbl(['Situación','Qué se hace'],g.conflictos.map(r=>[h(r.s),pc(r.q)]))}</section>
  <section><h2>Vocabulario estándar</h2>${tbl(['Término','No usar','Definición'],g.vocab.map(r=>[h(r.t),h(r.no),h(r.d)]))}</section>`}
/* respaldo y restauración: public/respaldo.js */
const vRespaldo=()=>window.Respaldo.vista(),backup=full=>window.Respaldo.descargar(full);

/* ---------- clicks ---------- */
document.addEventListener('keydown',e=>{
  const menu=$('.doc-more[open]');
  if(menu&&e.key==='Escape'){menu.open=false;menu.querySelector('summary').focus()}
});
document.addEventListener('click',e=>{
  const menu=$('.doc-more[open]');
  if(menu&&!e.target.closest('.doc-more summary'))menu.open=false;
},true);
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-act]');if(!b)return;const a=b.dataset.act,code=cur().startsWith('poev-')?cur().slice(5).toUpperCase():'';
  if(b.tagName==='A')e.preventDefault();
  const M={
   'dup-abrir':()=>{const c=b.dataset.c,lote=DUP&&DUP.lote;if(DUP){if(DUP.alElegir)DUP.alElegir(c);DUP.fin('existente')}if(lote)return;VOLVER=null;const hs='poev-'+c.toLowerCase();if(cur()!==hs)location.hash=hs;else render();toast('Abriste '+c+': continúa ahí en vez de crear otro.')},
   'dup-dif':()=>dupDif(b.dataset.c,b),'dup-otro':()=>DUP&&DUP.fin('otro'),'dup-no':()=>DUP&&DUP.fin(null),
   na:()=>marcarNA(code),nuevo:()=>{VOLVER=null;nuevoDoc()},editar:()=>{VOLVER=null;openEditor(code)},guardar:saveEditor,cf:()=>CF&&CF(b.dataset.v==='1'),cerrar:()=>{if(b.dataset.m==='#modal'&&!leaveEditor())return;closeModal(b.dataset.m);if(b.dataset.m==='#modal'){const ed=!!D;D=null;if(ed)volverOrigen()}},
   edgo:()=>{if(b.closest('#modal2'))closeModal('#modal2');const t=document.getElementById(b.dataset.to);if(t){abreEn(t);t.scrollIntoView({behavior:'smooth',block:'start'});const f=t.querySelector('input,textarea,select');if(f)setTimeout(()=>f.focus({preventScroll:true}),350)}},
   edrec:recuperarCopia,
   edmodo:()=>{sync();EDM=b.dataset.v==='guiado'?'guiado':'completo';try{localStorage.setItem(EDMK,EDM)}catch(e){}drawEditor();setTimeout(()=>{const x=document.querySelector(`[data-act=edmodo][data-v="${EDM}"]`);if(x)x.focus()},30)},
   edpa:()=>edIr(EDP+(+b.dataset.d)),edirp:()=>edIr(+b.dataset.p),
   edpend:()=>{sync();const P=window.PasoAPaso,pt=P.PANTALLAS[EDP],f=faltanEn(P.agrupar(secciones(D.tipo||'POEV'))[pt.id]);const L=f.map(x=>`[PENDIENTE DE VALIDACIÓN] Completar «${x.t}» (pantalla «${pt.t}» del paso a paso)`).filter(l=>!String(D.pendientes||'').includes(l));if(L.length){D.pendientes=[String(D.pendientes||'').trim(),...L].filter(Boolean).join('\n');Ddirty=true}edIr(EDP+1)},
   edircampo:()=>enfocar(b.dataset.k,b.dataset.a),edguia:edGuia,
   edsug:()=>{sync();const i=+b.dataset.i,x=D.pasos[i],r=window.Redaccion&&Redaccion.sugerencias(x.accion,{maxPalabras:G().maxPalabras}).find(y=>y.regla===b.dataset.r);if(!r||!r.propuesta)return;x.accion=r.propuesta;if(r.alPunto){const t=r.alPunto.charAt(0).toUpperCase()+r.alPunto.slice(1);x.punto=[String(x.punto||'').trim(),t].filter(Boolean).join('. ')}Ddirty=true;drawEditor();setTimeout(()=>{const f=document.querySelector(`#ed [data-k="pasos.${i}.accion"]`);if(f)f.focus()},30)},
   edsugno:()=>{sync();const x=D.pasos[+b.dataset.i];EDSUGNO.add(x.id+':'+b.dataset.r+':'+x.accion);const c=$('#sug-'+b.dataset.i);if(c)c.innerHTML=sugHTML(+b.dataset.i);const f=document.querySelector(`#ed [data-k="pasos.${b.dataset.i}.accion"]`);if(f)f.focus()},
   edundo:()=>{sync();deshacerPaso();Ddirty=true;drawEditor()},'edrec-no':()=>{if(oferta&&confirm('¿Eliminar esta copia de este equipo? El documento del servidor no cambia.')){if(edBoveda().eliminar(oferta)){oferta=null;$('#edrec').innerHTML=''}else toast('No se pudo eliminar la copia.')}},
   entrenar:()=>{location.hash='entrenar-'+code.toLowerCase()},fichapr:()=>window.PRO&&PRO.fichas([code]),duplicar:()=>window.PRO&&PRO.duplicar(code),
   ptab:()=>{
    const abierto=$('details.req')?.open;
    PEST.poevTab=b.dataset.t;render();
    const panel=$('details.req');if(panel)panel.open=!!abierto;
    const actual=$('.subtabs [data-act=ptab].on');
    actual.focus({preventScroll:true});
    actual.parentElement.scrollIntoView({block:'nearest'});
   },
   rowadd:()=>{sync();D[b.dataset.key].push({});drawEditor()},rowdel:()=>{sync();D[b.dataset.key].splice(+b.dataset.i,1);drawEditor()},
   pqadd:()=>{sync();D.pq.push({param:'',v:{}});drawEditor()},pqdel:()=>{sync();D.pq.splice(+b.dataset.i,1);drawEditor()},
   padd:()=>{sync();D.pasos.push({id:rid(),accion:'',punto:'',sim:'',control:''});EDUNDO=null;drawEditor();const n=D.pasos.length-1;setTimeout(()=>{const f=document.querySelector(`#ed [data-k="pasos.${n}.accion"]`);const a=document.activeElement;if(f&&!(a&&a.closest('#ed [data-k]')))f.focus()/* si ya escribe en otro campo, no se le quita el foco */},30)},pdel:()=>{sync();borrarPaso(+b.dataset.i);drawEditor()},
   mv:()=>{sync();const i=+b.dataset.i,j=i+(+b.dataset.d);moverPaso(i,j);drawEditor();setTimeout(()=>{const x=document.querySelector(`#ep-${j} [data-act=mv][data-d="${b.dataset.d}"]:not([disabled])`)||document.querySelector(`#ep-${j} [data-k="pasos.${j}.accion"]`);if(x)x.focus()},30)},
   foto:()=>{sync();pickPhoto(b.dataset.i)},fotodel:()=>{sync();const t=b.dataset.i;if(t==='diag')D.diagrama='';else if(/^ax/.test(t))D.anexos[+t.slice(2)].foto='';else D.pasos[+t].foto='';drawEditor()},
   'ph-undo':()=>{PH.circles.pop();drawPh()},'ph-ok':savePhoto,
   flujo:()=>flujo(code,b.dataset.to),'flujo-ok':()=>flujoOk(b.dataset.c,b.dataset.to),nuevaver:()=>nuevaVer(code),'nuevaver-ok':()=>nuevaVerOk(b.dataset.c),
   descargar:()=>window.PRO?PRO.docPDF(code):descargar(code),docx:()=>descargarDocx(code),ins:()=>insertMark(b.dataset.m==='c'?CT:PC),verv:()=>{const v=VERS[b.dataset.v];modal(code+' v'+v.version+' ('+v.estado+')',blocksHTML(model({...v,codigo:code})))},vervig:()=>verVigente(code),cmpvig:()=>{const vg=vigenteDe(S.poev[code]);if(vg)compararCon(code,'v'+vg.v)},cmpv:()=>compararCon(code,b.dataset.v),cmpbase:()=>compararCon(code,b.dataset.v,'#modal2'),
   producto:()=>productoForm(b.dataset.id),'producto-ok':()=>productoOk(b.dataset.id),'producto-del':()=>window.BORRAR?BORRAR.prodForm(b.dataset.id):confirm('¿Borrar este producto?')&&del('productos/'+b.dataset.id).then(ok=>{if(ok){closeModal();toast('Borrado')}}),
   
   
   redraw:()=>{sync();drawEditor()},
   edsx:()=>{if(D)modal('Secciones del documento',`<nav class="edx edxm" aria-label="Secciones del documento">${idxHTML()}</nav>`,'','#modal2')},
   edsig:()=>{if(D)edSiguiente()},
   edlive:()=>{const l=$('#edl');edLiveSet(!(l&&l.classList.contains('live')))},
   revgo:()=>pasoGo(b.dataset.c||'',+b.dataset.i,b.dataset.k),
   etverif:()=>etVerif(b.dataset.et),'etverif-ok':()=>etVerifOk(b.dataset.et),
   fquitar:()=>{
    const k=b.dataset.filtro,campo=$(filtrosDoc[k]);
    if(k==='nl')campo.checked=F.nl=false;else campo.value=F[k]='';
    listManuales();
    ($('#fact button')||$('#fq')).focus();
   },
   fclear:()=>{Object.assign(F,{etapa:'',producto:'',estado:'',tipo:'',q:'',nl:false});rutaReemplazar('#manuales');render();const q=$('#fq');if(q)q.focus()},
   ircampo:()=>{const r=cur(),ret=b.dataset.ret||(b.id?'#'+CSS.escape(b.id):'');irCampo(b.dataset.c,b.dataset.k,b.dataset.a,b.dataset.volver!=null||!r.startsWith('poev-')?{hash:location.hash||'#inicio',y:scrollY,foco:ret,nombre:NOMBRE_RUTA(r)}:null)},
   backup:()=>backup(false),backupzip:()=>backup(true),
   fuente:()=>fuenteForm(b.dataset.id),'fuente-ok':()=>fuenteOk(b.dataset.id),'fuente-del':()=>window.BORRAR?BORRAR.fuenteForm(b.dataset.id):confirm('¿Borrar esta fuente?')&&del('fuentes/'+b.dataset.id).then(ok=>{if(ok){closeModal();toast('Borrado')}})
  };
  if(M[a]){
    if(a==='cerrar'&&b.dataset.m==='#modal2'&&window.TERRENO?.ocupado()){toast('Espera a que termine el envío.');return}
    if(guardando&&b.closest('#modal'))return;
    if(D&&['rowadd','rowdel','pqadd','pqdel','padd','pdel','mv','fotodel','edundo'].includes(a))Ddirty=true;if(a==='nuevo'&&cur()!=='manuales'){location.hash='manuales'}M[a]()}
});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(window.TERRENO?.ocupado())return;if($('#modal2').innerHTML){e.preventDefault();closeModal('#modal2')}else if($('#modal').innerHTML){e.preventDefault();if(!leaveEditor())return;const ed=!!D;closeModal();D=null;if(ed)volverOrigen()}}});
function leaveEditor(){if(guardando)return false;if(!D||!Ddirty)return true;sync();if(!edStore())return confirm('No hay copia local de los cambios. Si sales ahora se perderán. ¿Salir de todas formas?');return confirm('Tienes cambios sin guardar.\n\nSi sales, quedan respaldados en este equipo y podrás recuperarlos al volver a abrir el editor. ¿Salir sin guardar?')}
addEventListener('beforeunload',e=>{if(guardando||PH?.enviando||window.TERRENO?.ocupado()||(D&&Ddirty)){if(D){sync();edStore()}e.preventDefault();e.returnValue=''}});

document.addEventListener('keydown',e=>{
  if((e.ctrlKey||e.metaKey)&&!e.altKey&&!e.shiftKey&&e.key.toLowerCase()==='s'&&D&&$('#ed')&&!$('#modal2').innerHTML){
    e.preventDefault();if(!e.repeat)saveEditor()
  }
});
/* ---------- boot ---------- */
/* fase 4: una nota de terreno se convierte en paso: se abre el editor con el paso al final; queda al guardar */
function agregarPaso(code,paso){if(!(D&&$('#ed')&&D.codigo===code))openEditor(code);if(!D)return;sync();D.pasos.push({id:rid(),accion:'',punto:'',sim:'',control:'',...paso});Ddirty=true;
  if(EDM==='guiado'&&window.PasoAPaso)EDP=window.PasoAPaso.indice('describir');drawEditor();const n=D.pasos.length-1;edStore();
  setTimeout(()=>{const f=document.querySelector(`#ed [data-k="pasos.${n}.accion"]`);if(f){f.focus();f.scrollIntoView({block:'center'})}},120);toast(`Nota agregada como paso ${n+1}. Revísala y toca Guardar.`)}
window.APP={foco,previa,nuevoDoc,banner,RESPALDO,revisarCopia,buscadorLista,volverLista,flujo,agregarPaso,archivo,pasosHTML,flowTab,crearDoc,codigoNuevo,parecidosA,rutaReemplazar,rutaApilar,avisoParecidos,hueco,codeFor,EVAL,panelReq,reqLista,reqItem,irCampo,enfocar,editable,etTitulo,rutaEtapa,rutaDocsEtapa,rutaDocs,consultaDocs,filtroDocumentos,qp,plq,get VOLVER(){return VOLVER},get F(){return F},get loaded(){return loaded},setTab:t=>{PEST.poevTab=t},vigenteDe,me:()=>ME,yo,EMP,model,blocksHTML,fichaParts,fichaHTML,evalQs,symHTML,SYMX,destino,partes,canEdit:editable,revHTML,inlineImgs,progreso,pgBar,sx,tipoDe,stCls,openEditor,etOrd,S:()=>S,h,$,pc,toast,write,del,modal,closeModal,val,etapas,productos,qName,etName,nextF,crearFuente,nextCode,today,fmtD,parseD,addBiz,rid,img,blankDoc,calidad,pendCount,vacio,get TIPOS(){return tiposL()},tiposL,tipoNom,ORIG,PC,CT,ESTADOS,SYMS,render,G,qf,ffields,tablas,plant,guia,secciones,fieldInput,fieldVal,fieldShow,tbl,poevs,activos,EVT,safe,cur,DEF:{general:DEF_GENERAL,tipos:DEF_TIPOS,qf:DEF_QF,ff:DEF_FF,tablas:DEF_TABLAS,sec:DEFAULT_SEC,plant:DEF_PLANT,guia:DEF_GUIA},get isAdmin(){return isAdmin},get canAprob(){return canAprob},get audit(){return audit},conflicto,get db(){return db},get assets(){return assets},get canW(){return canW},get dl(){return dl},get ready(){return loaded}};
render();
(async()=>{
  if(!window.claude||!claude.use){banner('No se pudo cargar la app.');return}
  db=await claude.use('db');
  if(!db){banner('Inicia sesión para ver y editar los manuales.');render();return}
  [user,assets,dl]=await Promise.all([claude.use('user'),claude.use('assets'),claude.use('downloads')]);
  if(user){const c=await user.can('data.write');canW=c===null?true:c;isAdmin=await user.canEdit();canAprob=user.canApprove?!!user.canApprove():isAdmin;if(user.me)ME=user.me()||ME}
  if(!user.offline() && ['admin','editor','aprobador','supervisor'].includes(ME.role)) {
    window.supervision(ME);
    if(ME.role==='supervisor')return;
  }
  const inicial=cur();
  if(inicial.startsWith('proceso-'))render();
  else if(inicial!=='inicio')$('#main').innerHTML='<p class="mut" role="status">Cargando datos de la empresa…</p>';
  try{audit=await claude.use('audit')}catch(e){audit=null}
  const timer=setTimeout(()=>banner('La base de datos tarda en responder; lo que ves puede no estar al día.'),10000);
  COLS.forEach(c=>db.collection(c).onSnapshot(s=>{const o={};s.docs.forEach(d=>o[d.id]=d.data());S[c]=o;if(!s.metadata.fromCache){loaded[c]=1;if(Object.keys(loaded).length===COLS.length){clearTimeout(timer);banner('')}}schedule()},err=>{clearTimeout(timer);banner('No se pudo leer la base de datos: '+(err&&err.message||''))}));
})();
}
