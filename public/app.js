{
const $=s=>document.querySelector(s);
const h=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const COLS=['etapas','quesos','poev','personas','capac','fuentes','config','tareas','bitacora'];
const S={};COLS.forEach(c=>S[c]={});
let db=null,assets=null,user=null,dl=null,audit=null,canW=true,isAdmin=false,canAprob=false,loaded={},ready=false,ME={name:'',role:''},Dbase=null;
/* datos de la empresa (Más → Empresa); los valores por defecto mantienen lo que había antes */
const EMP=()=>({nombre:'ALSUR SPA',planta:'Producción',aprobN:'Johanna Romero',aprobC:'Jefe de turno',revN:'',revC:'',elabN:'',elabC:'',pie:'Copia impresa no controlada: verificar que la versión sea la vigente.',logo:'',...(S.config.empresa||{})});
const yo=()=>ME.name||EMP().elabN||'';
const ESTADOS=['Borrador','En revisión','Aprobado','Obsoleto'];
const N3=3; /* nivel 3 = opera solo (los nombres de los niveles se configuran) */
/* ---------- valores por defecto: todo se puede cambiar en Más → Configuración ---------- */
const DEF_GENERAL={empresa:'ALSUR SPA',area:'Producción',elab:'',elabCargo:'Practicante de Procesos',aprob:'Johanna Romero',aprobCargo:'Jefe de turno',lema:'Del estanque de leche al producto terminado, cada operación documentada',sub:'Planta de producción · procesos levantados, documentados y estandarizados.',meta:2,maxPasos:12,maxPalabras:15,notaMin:80,fichaPasos:6,revisionMeses:12,avisoRevision:60,inicioFlujo:'Leche cruda e insumos',finFlujo:'Producto terminado despachado'};
/* nombres de empresa y firmantes: vienen de Más → Empresa y formato (config.empresa); quien elabora es el usuario que inició sesión */
const G=()=>{const g={...DEF_GENERAL};for(const [k,v] of Object.entries(S.config.general||{}))if(v!==''&&v!=null)g[k]=v;const E=EMP();g.empresa=E.nombre||g.empresa;g.area=E.planta||g.area;g.aprob=E.aprobN||g.aprob;g.aprobCargo=E.aprobC||g.aprobCargo;g.elab=E.elabN||ME.name||g.elab;g.elabCargo=E.elabC||g.elabCargo;['meta','maxPasos','maxPalabras','notaMin','fichaPasos','revisionMeses','avisoRevision'].forEach(k=>g[k]=+g[k]||DEF_GENERAL[k]);return g};
const DEF_TIPOS=[['POEV','POEV · Procedimiento estándar operacional visual'],['POE','POE · Procedimiento operacional estándar'],['MAQ','Manual de operación de maquinaria'],['IT','Instrucción de trabajo'],['FT','Ficha técnica'],['CHK','Checklist / lista de verificación'],['LYM','Limpieza y mantención']];
const LST=()=>S.config.listas||{};
const tiposL=()=>{const t=LST().tipos;return Array.isArray(t)&&t.length?t.map(x=>[x.id,x.nombre||x.id]):DEF_TIPOS};
const tipoNom=t=>(tiposL().find(x=>x[0]===t)||[t,t])[1];
const tipoDe=p=>p.tipo||'POEV';
const ORIG=['Autorizado','Observado en planta'];
const AUTO=['cambios','firmas','aprobacion','portada','codigo','version','diagrama','anexos'];
const DEFAULT_SEC=[
{id:'portada',t:'1. Portada',tabla:'portada'},
{id:'codigo',t:'2. Código del documento',tabla:'codigo'},
{id:'version',t:'3. Versión y fecha',tabla:'version'},
{id:'modificaciones',t:'4. Control de modificaciones',tabla:'cambios'},
{id:'objetivo',t:'5. Objetivo',ayuda:'Una o dos líneas: qué se logra con esta operación.'},
{id:'alcance',t:'6. Alcance',ayuda:'Etapa, línea, equipo y tipos de producto a los que aplica. Desde qué paso hasta qué paso.'},
{id:'responsabilidades',t:'7. Responsabilidades',tabla:'responsables'},
{id:'definiciones',t:'8. Definiciones y abreviaturas',ayuda:'Las palabras de planta y su definición.'},
{id:'descripcion',t:'9. Descripción general del equipo o proceso',ayuda:'Qué es y para qué sirve. Solo lo que consta en fuentes autorizadas.'},
{id:'componentes',t:'10. Componentes y funciones',tabla:'componentes'},
{id:'epp',t:'11. Elementos de protección personal',tabla:'epp'},
{id:'previas',t:'12. Condiciones previas a la operación',tecnica:1,ayuda:'Qué debe estar listo y verificado antes de partir: equipo limpio, insumos, EPP, bloqueos.'},
{id:'pasos',t:'13. Procedimiento paso a paso',tabla:'pasos',sinTexto:1},
{id:'parametros',t:'14. Parámetros operacionales',tabla:'parametros'},
{id:'controles',t:'15. Puntos de control',tabla:'controles'},
{id:'advertencias',t:'16. Advertencias y medidas de seguridad',tecnica:1,ayuda:'Riesgos y cómo evitarlos.'},
{id:'detencion',t:'17. Procedimiento de detención',tecnica:1,ayuda:'Cómo detener la operación en forma normal y de emergencia, según el fabricante o la planta.'},
{id:'limpieza',t:'18. Limpieza y sanitización',tecnica:1,ayuda:'Cuando corresponda; si no aplica, marca “No aplica”.'},
{id:'fallas',t:'19. Fallas y acciones autorizadas',tabla:'fallas'},
{id:'registros',t:'20. Registros asociados',tabla:'registros'},
{id:'diagramas',t:'21. Diagramas de flujo',tabla:'diagrama'},
{id:'referencias',t:'22. Referencias técnicas',ayuda:'Manuales del fabricante, fichas técnicas, normas y códigos de fuente (F-001…).'},
{id:'anexos',t:'23. Anexos fotográficos',tabla:'anexos',sinTexto:1},
{id:'aprobacion',t:'24. Elaboración, revisión y aprobación',tabla:'aprobacion'}];
const secciones=t=>{const e=S.config.estructura||{};const s=e[t]||e.default;return Array.isArray(s)&&s.length?s:DEFAULT_SEC};
const sk=id=>String(id).replace(/^\d+$/,'s$&');
const sx=(p,id)=>((p.sec||{})[sk(id)])||{};
/* campos: {k: clave, l: etiqueta, t: tipo ('' texto, ta, chk, date, num, sel=origen, src=fuente, opt=lista), w: ancho, o: opciones "A|B", e: etapa} */
const fl=a=>a.map(([k,l,t,w,o,e])=>({k,l,t:t||'',w:w||2,o:o||'',e:e||''}));
const DEF_TABLAS={
  responsables:{n:'Responsabilidades',cols:fl([['rol','Rol','',3],['resp','Responsabilidad','',7]])},
  epp:{n:'Elementos de protección personal',cols:fl([['item','EPP / medida','',8],['obl','Obligatorio','chk',2]])},
  errores:{n:'Errores típicos',cols:fl([['error','Error típico'],['cons','Consecuencia'],['evitar','Cómo evitarlo']])},
  registros:{n:'Registros asociados',cols:fl([['reg','Registro / documento'],['cod','Código'],['donde','Dónde se archiva']])},
  equipos:{n:'Equipos, herramientas e insumos',cols:fl([['item','Ítem','',3],['tipo','Tipo (equipo / herramienta / insumo / químico)','',2],['espec','Especificación / código','',3],['cant','Cantidad','',1],['origen','Origen','sel',2],['fuente','Fuente','src',2]])},
  componentes:{n:'Componentes y funciones',cols:fl([['comp','Componente','',3],['func','Función','',4],['origen','Origen','sel',2],['fuente','Fuente','src',2]])},
  parametros:{n:'Parámetros operacionales',cols:fl([['param','Parámetro','',3],['critico','★ crítico','chk',1],['objetivo','Valor objetivo','',2],['rango','Rango aceptable','',2],['frec','Frecuencia','',2],['quien','Quién mide / registro','',2],['accion','Acción si está fuera de rango','',3],['origen','Origen','sel',2],['fuente','Fuente','src',2]])},
  controles:{n:'Puntos de control',cols:fl([['punto','Punto de control','',2],['verif','Qué se verifica','',2],['criterio','Criterio / valor','',2],['frec','Frecuencia','',1],['reg','Registro','',2],['accion','Si no cumple','',3],['origen','Origen','sel',2],['fuente','Fuente','src',2]])},
  fallas:{n:'Fallas y acciones autorizadas',cols:fl([['falla','Falla','',2],['causa','Causa posible','',2],['accion','Acción autorizada','',3],['aviso','A quién avisar','',2],['origen','Origen','sel',2],['fuente','Fuente','src',2]])},
  cambios:{n:'Control de modificaciones',cols:fl([['v','Versión','num',1],['fecha','Fecha','date',2],['desc','Descripción del cambio','',5],['resp','Responsable','',3]])}};
const CAMPOS=()=>S.config.campos||{};
const tablas=()=>{const o={};for(const [k,v] of Object.entries(DEF_TABLAS))o[k]=v;for(const [k,v] of Object.entries(CAMPOS().tablas||{}))if(v&&Array.isArray(v.cols)&&v.cols.length)o[k]={n:v.n||(o[k]||{}).n||k,cols:v.cols};return o};
const tcols=k=>(tablas()[k]||{}).cols||[];
const SPECIAL_T=['portada','codigo','version','pasos','anexos','diagrama','firmas','aprobacion'];
const rowFull=r=>Object.values(r||{}).some(v=>typeof v==='string'&&v.trim());
const tablaTiene=(p,t)=>t==='diagrama'?!!(p.diagrama||(p.pasos||[]).length):Array.isArray(p[t])?p[t].length>0:false;
const vacio=p=>!(p.pasos||[]).length&&!(p.parametros||[]).length&&!Object.values(p.sec||{}).some(x=>x&&(x.t||x.na));
const riesgosText=p=>{const s=secciones(tipoDe(p)).find(s=>/seguridad|riesgo/i.test(s.id+' '+s.t));return s?sx(p,s.id).t||'':''};
const SYMS=[['★','s1','Punto crítico de calidad / inocuidad (PCC)'],['⚠','s2','Riesgo de seguridad'],['✋','s3','Punto clave de habilidad']];
const DEF_NIV=['No capacitado','Inducción / demostración','Práctica supervisada','Opera solo (evaluación aprobada)','Instructor'];
const niv=()=>{const n=LST().niveles;return DEF_NIV.map((d,i)=>(Array.isArray(n)&&n[i])||d)};
const DEF_IND=[['IND-SEG','Inducción seguridad'],['IND-BPM','Inducción BPM e higiene']];
const ind=()=>{const t=LST().inducciones;return Array.isArray(t)&&t.length?t.map(x=>[x.id,x.nombre||x.id]):DEF_IND};
const DEF_QF=fl([['formato','Formato / peso','',2,'','ENV'],['seProduce','¿Se produce?','opt',2,'Por confirmar|Sí|No'],['grasa','Leche: % grasa estandarizada','',2,'','EST'],['pasteurizacion','T° pasteurización / tiempo','',2,'','EST'],['fermento','Fermento (tipo, dosis)','',2,'','COA'],['cacl2','CaCl2 (dosis)','',2,'','COA'],['cuajo','Cuajo (dosis)','',2,'','COA'],['tCoag','T° coagulación (°C)','',2,'','COA'],['tiempoCoag','Tiempo coagulación (min)','',2,'','COA'],['grano','Tamaño grano de corte','',2,'','COR'],['lavado','Lavado de cuajada (sí/no, %)','',2,'','COR'],['coccion','T° / tiempo cocción','',2,'','COR'],['acidez','Acidez/pH al desuerar','',2,'','COR'],['molde','Molde','',2,'','MOL'],['prensado','Presión / tiempo prensado','',2,'','PRE'],['salmuera','°Bé salmuera / T° / horas','',2,'','SAL'],['maduracion','Maduración: días / T° / HR','',2,'','MAD'],['envase','Envase','',2,'','ENV'],['vidaUtil','Vida útil','',2,'','BOD'],['notas','Notas','ta']]);
const qf=()=>{const c=CAMPOS().queso;return Array.isArray(c)&&c.length?c:DEF_QF};
const DEF_FF=fl([['titulo','Título del manual / fuente'],['tipo','Tipo (PDF, Word, foto, nota, audio)'],['por','Entregado por'],['fecha','Fecha recepción','date'],['etapas','Etapa(s)'],['quesos','Producto(s)'],['poev','POEV a los que alimenta'],['vacios','Vacíos o contradicciones detectadas','ta'],['archivo','Archivo original']]);
const ffields=()=>{const c=CAMPOS().fuente;return Array.isArray(c)&&c.length?c:DEF_FF};
const pfields=()=>{const c=CAMPOS().persona;return Array.isArray(c)?c:[]};
/* entrada genérica para un campo configurable: id del input = pre+k */
function fieldInput(f,v,pre){const id=pre+f.k,lab=`<label for="${id}">${h(f.l)}</label>`;
  if(f.t==='chk')return`<label class="ck"><input type="checkbox" id="${id}" ${v===true||v==='Sí'?'checked':''}> ${h(f.l)}</label>`;
  if(f.t==='ta')return lab+`<textarea id="${id}">${h(v)}</textarea>`;
  if(f.t==='opt'){const o=String(f.o||'').split('|').map(x=>x.trim()).filter(Boolean);return lab+`<select id="${id}"><option value=""></option>${o.map(x=>`<option ${v===x?'selected':''}>${h(x)}</option>`).join('')}</select>`}
  if(f.t==='sel')return lab+`<select id="${id}"><option value="">(sin clasificar)</option>${ORIG.map(x=>`<option ${v===x?'selected':''}>${x}</option>`).join('')}</select>`;
  return lab+`<input id="${id}" value="${h(v)}" ${f.t==='date'?'type="date"':f.t==='num'?'type="number" step="any"':''} ${f.t==='src'?'list="fl"':''}>`}
const fieldVal=(f,pre)=>{const e=document.getElementById(pre+f.k);if(!e)return'';return f.t==='chk'?e.checked:e.value.trim()};
const fieldShow=(f,v)=>f.t==='chk'?(v?'Sí':'No'):f.t==='date'?fmtD(v):v;
const PC='[PENDIENTE DE VALIDACIÓN]',CT='[CONTRADICCIÓN]';
const F={etapa:'',queso:'',estado:'',tipo:'',q:'',nl:false};
const T={poevTab:'pasos',capTab:'matriz',mxEtapa:'',mxNL:false};
const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const fmtD=s=>{if(!s)return'';const m=/^(\d{4})-(\d\d)-(\d\d)/.exec(s);return m?m[3]+'-'+m[2]+'-'+m[1]:s};
const parseD=s=>{const m=/^(\d{4})-(\d\d)-(\d\d)/.exec(s||'');return m?new Date(+m[1],+m[2]-1,+m[3]):null};
const isoD=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const addBiz=(s,n)=>{const d=parseD(s);if(!d)return'';let k=0;while(k<n){d.setDate(d.getDate()+1);if(d.getDay()%6)k++}return isoD(d)};
const rid=()=>Math.random().toString(36).slice(2,10);
const img=id=>id?'/_blob/'+encodeURIComponent(id):'';
const toast=m=>{const t=document.createElement('div');t.className='toast';t.setAttribute('role','status');t.textContent=m;document.body.append(t);setTimeout(()=>t.remove(),2600)};
const banner=m=>{$('#banner').innerHTML=m?'<div class="banner">'+h(m)+'</div>':''};

/* ---------- data helpers ---------- */
const etapas=()=>Object.entries(S.etapas).map(([id,e])=>({id,...e})).sort((a,b)=>(a.orden||99)-(b.orden||99));
const etOrd=c=>S.etapas[c]?.orden||99;
const etName=c=>S.etapas[c]?.nombre||c||'';
const quesos=()=>Object.entries(S.quesos).map(([id,q])=>({id,...q})).sort((a,b)=>(a.orden||99)-(b.orden||99));
const qName=c=>S.quesos[c]?.nombre||c;
const poevs=()=>Object.entries(S.poev).map(([id,p])=>({...p,codigo:id})).sort((a,b)=>etOrd(a.etapa)-etOrd(b.etapa)||a.codigo.localeCompare(b.codigo));
const activos=()=>poevs().filter(p=>p.estado!=='Obsoleto');
const personas=()=>Object.entries(S.personas).map(([id,p])=>({id,...p})).filter(p=>p.activo!==false).sort((a,b)=>(a.nombre||'').localeCompare(b.nombre||''));
const pendCount=p=>(JSON.stringify(p).match(/PENDIENTE DE VALIDACIÓN|CONTRADICCIÓN/g)||[]).length;
const stCls=e=>'chip st-'+String(e||'Borrador').split(' ')[0];
const origChip=o=>o==='Autorizado'?'<span class="chip st-Aprobado">Autorizado</span>':o?'<span class="chip st-Borrador">Observado en planta</span>':'<span class="chip">Sin clasificar</span>';
const lv=(per,c)=>+((per.niveles||{})[c]||0);
/* versión que rige en planta mientras se prepara una nueva (el servidor la anota al abrir la versión nueva) */
const vigenteDe=p=>p&&p.vigente&&p.vigente.v&&(p.estado||'Borrador')!=='Aprobado'&&p.estado!=='Obsoleto'?p.vigente:null;
/* capacitado (nivel ≥1) en una versión anterior a la vigente del documento */
/* versión contra la que se capacita: la que rige en planta (si hay un borrador nuevo en preparación, la vigente) */
const verCap=p=>{const vg=vigenteDe(p);return vg?+vg.v:+(p&&p.version||0)};
const desact=(per,c)=>{const p=S.poev[c];return!!p&&lv(per,c)>=1&&+((per.nivV||{})[c]??verCap(p))<verCap(p)};
const turnos=()=>[...new Set(personas().map(p=>p.turno||'Sin turno'))].sort();
const nextCode=(et,tp)=>{let m=0;for(const c of Object.keys(S.poev)){const r=new RegExp('^'+tp+'-'+et+'-(\\d+)$').exec(c);if(r)m=Math.max(m,+r[1])}return tp+'-'+et+'-'+String(m+1).padStart(3,'0')};
const nextF=()=>{let m=0;for(const c of Object.keys(S.fuentes)){const r=/^F-(\d+)$/.exec(c);if(r)m=Math.max(m,+r[1])}return'F-'+String(m+1).padStart(3,'0')};
const symHTML=s=>SYMS.filter(x=>(s||'').includes(x[0])).map(x=>`<span class="sym ${x[1]}" title="${h(x[2])}">${x[0]}</span>`).join(' ');
const pc=s=>h(s).split(h(PC)).join('<span class="pc">'+h(PC)+'</span>').split(h(CT)).join('<span class="pc">'+h(CT)+'</span>');

async function write(path,data,merge,opt){
  if(!db){toast('Sin conexión a la base de datos');return false}
  try{merge?await db.doc(path).update(data):await db.doc(path).set(data,opt);return true}
  catch(e){if(e&&e.status===409&&opt&&opt.onConflict)return opt.onConflict(e);
    if(e&&e.code==='invalid_argument'&&!merge){canW=false;render()}toast('No se pudo guardar: '+(e&&e.message||e));return false}
}
/* edición simultánea: otra persona guardó el documento mientras se editaba */
let CF=null;
function conflicto(e,code,data){return new Promise(res=>{
  const c=e.conflict||{};CF=async si=>{closeModal('#modal2');CF=null;res(si?await write('poev/'+code,data,false,{force:true}):false)};
  modal('Otra persona guardó este documento',`<p><b>${h(c.usr||'Otro usuario')}</b> guardó cambios en <b>${h(code)}</b>${c.at?' el '+new Date(c.at).toLocaleString('es-CL',{dateStyle:'short',timeStyle:'short'}):''}, mientras tú lo editabas.</p><p>Si guardas igual, <b>tu versión reemplaza la suya</b> (queda registro en la auditoría). Si prefieres revisar primero, cierra el editor: tus cambios quedan guardados en este equipo y podrás recuperarlos al abrirlo de nuevo.</p>`,'<button class="p" data-act="cf" data-v="0">No guardar todavía</button><button class="x" data-act="cf" data-v="1">Guardar mi versión igual</button>','#modal2');
})}
async function del(path){try{await db.doc(path).delete();return true}catch(e){toast('No se pudo borrar: '+(e&&e.message||e));return false}}

/* ---------- routing & render ---------- */
const NAV=[['inicio','Inicio','⌂'],['tareas','Tareas','☑'],['procesos','Procesos','⇄'],['subir','Subir','⇪'],['manuales','Documentos','▤'],['capacitacion','Capacitación','✓'],['mas','Más','⋯']];
const navTop=r=>r.startsWith('poev-')||r.startsWith('entrenar-')?'manuales':r.startsWith('persona-')?'capacitacion':r.startsWith('proceso-')||r.startsWith('puesta')||['quesos','diagramas','sipoc','nuevo-proceso'].includes(r)?'procesos':r.startsWith('tarea')?'tareas':['fuentes','guia','respaldo','ajustes','empresa','auditoria'].includes(r)?'mas':r==='maestra'?'manuales':r;
const safe=(f,...a)=>{try{return f?f(...a)||'':''}catch(e){console.error(e);window.reportErr&&reportErr(e.message,'sección de '+cur(),e.stack);return''}};
const EVT=(name,data)=>{try{window.XEVT&&window.XEVT(name,data)}catch(e){console.error(e)}};
let pending=false;
function schedule(){const a=document.activeElement;if(a&&$('#main').contains(a)&&/INPUT|SELECT|TEXTAREA/.test(a.tagName)){pending=true;return}render()}
document.addEventListener('focusout',()=>{if(pending)setTimeout(()=>{if(pending){pending=false;schedule()}},50)});
function cur(){return(location.hash||'#inicio').slice(1)}
function render(){
  const r=cur();const top=navTop(r);const XV=window.XV||{};
  document.body.classList.toggle('tm',r.startsWith('entrenar-'));
  const nv=NAV.map(([k,t,i])=>`<a href="#${k}" class="${k===top?'on':''}" aria-label="${t}"><b aria-hidden="true">${i}</b><span aria-hidden="true">${k==='capacitacion'?'Capacitar':t}</span></a>`).join('');
  $('#bot').innerHTML=nv;$('#tabs').innerHTML=NAV.map(([k,t])=>`<a href="#${k}" class="${k===top?'on':''}">${t}</a>`).join('');
  const m=$('#main');let html='';
  try{
    if(r.startsWith('poev-'))html=vPoev(r.slice(5).toUpperCase());
    else if(r.startsWith('persona-'))html=vPersona(r.slice(8));
    else if(r.startsWith('entrenar-')&&XV.entrenar)html=XV.entrenar(r.slice(9).toUpperCase());
    else if(r.startsWith('proceso-')&&XV.proceso)html=XV.proceso(decodeURIComponent(r.slice(8)));
    else if(r.startsWith('puesta-')&&XV.puesta1)html=XV.puesta1(decodeURIComponent(r.slice(7)));
    else if(r.startsWith('tarea-')&&XV.tarea)html=XV.tarea(decodeURIComponent(r.slice(6)));
    else html=({inicio:vInicio,manuales:vManuales,quesos:vQuesos,capacitacion:vCap,mas:vMas,fuentes:vFuentes,guia:vGuia,respaldo:vRespaldo,...XV}[r]||vInicio)();
  }catch(e){html='<p class="pc">Error al dibujar: '+h(e.message)+'</p>';console.error(e);window.reportErr&&reportErr(e.message,'pantalla '+r,e.stack)}
  m.innerHTML=html;
  if(r==='manuales')listManuales();
  if(window.XAFTER)try{window.XAFTER(r,m)}catch(e){console.error(e);window.reportErr&&reportErr(e.message,'después de '+r,e.stack)}
}
addEventListener('hashchange',()=>{render();scrollTo(0,0)});

/* ---------- INICIO ---------- */
function vInicio(){
  const L=poevs(),A=activos(),cnt={};ESTADOS.forEach(e=>cnt[e]=0);L.forEach(p=>cnt[p.estado||'Borrador']++);
  const vac=A.filter(p=>p.estado==='Borrador'&&vacio(p)).length,bor=cnt['Borrador']-vac;
  const tot=A.length||1,pend=A.reduce((s,p)=>s+pendCount(p),0),pendP=A.filter(p=>pendCount(p)).length;
  const P=personas(),TU=turnos(),g=G();
  const nl=A.filter(p=>p.nuevaLinea),base=nl.length?nl:A;
  let cub=0;base.forEach(p=>{if(TU.length&&TU.every(t=>P.filter(x=>(x.turno||'Sin turno')===t&&lv(x,p.codigo)>=N3).length>=g.meta))cub++});
  const hab=P.filter(habilitado).length;
  const segs=[['Aprobado',cnt['Aprobado'],'var(--ok)'],['En revisión',cnt['En revisión'],'var(--val)'],['Borrador',bor,'var(--y)'],['Por levantar',vac,'#9aa7b2']];
  const strip=etapas().map(e=>{const ps=A.filter(p=>p.etapa===e.id);const ap=ps.filter(p=>p.estado==='Aprobado').length;const cls=!ps.length?'none':ap===ps.length?'ok':'';return`<a class="stn" href="#manuales" data-et="${h(e.id)}"><div class="dot ${cls}">${h(e.id)}</div><div class="nm">${h(e.nombre)}</div><div class="ct">${ps.length} doc. · ${ap} aprob.</div></a>`}).join('');
  const todo=[];
  A.filter(p=>p.estado==='En revisión').forEach(p=>todo.push(`<li><a href="#poev-${h(p.codigo.toLowerCase())}">${h(p.codigo)}</a> espera aprobación de jefatura</li>`));
  A.filter(p=>p.estado==='Borrador'&&!vacio(p)).forEach(p=>{const q=calidad(p);if(q.pend)todo.push(`<li><a href="#poev-${h(p.codigo.toLowerCase())}">${h(p.codigo)}</a>: ${q.pend} datos <span class="pc">${h(PC)}</span></li>`);const nf=(p.pasos||[]).filter(s=>!s.foto).length;if(nf)todo.push(`<li><a href="#poev-${h(p.codigo.toLowerCase())}">${h(p.codigo)}</a>: faltan fotos en ${nf} pasos</li>`)});
  A.filter(p=>p.estado==='Aprobado'&&+(p.version||0)>0).forEach(p=>{const n=P.filter(x=>desact(x,p.codigo)).length;if(n)todo.push(`<li><a href="#poev-${h(p.codigo.toLowerCase())}">${h(p.codigo)}</a> v${h(p.version)}: ${n} persona${n>1?'s':''} capacitada${n>1?'s':''} en una versión anterior; explicarles los cambios y registrar la capacitación</li>`)});
  P.forEach(x=>{const ev=addBiz(x.fechaIngreso,3);if(ev&&x.estacion&&lv(x,x.estacion)<N3&&ev<=addBiz(today(),2))todo.push(`<li><a href="#persona-${h(x.id)}">${h(x.nombre)}</a>: evaluación de ${h(x.estacion)} prevista el ${fmtD(ev)}</li>`)});
  return`<div class="metro"><div style="max-width:1240px;margin:auto"><div class="hero"><div><h1>${h(g.lema)}</h1><p style="color:#cfd8df;margin:0">Toca una etapa para ver sus documentos. ${h(g.sub)} Todo documento es borrador hasta que la jefatura lo aprueba.</p></div>
  <div><div class="row" style="justify-content:space-between;color:#cfd8df"><span>${A.length} documentos</span><span>${cnt['Aprobado']} aprobados</span></div><div class="bar" style="margin-top:8px">${segs.map(([n,v,c])=>`<span style="width:${v/tot*100}%;background:${c}" title="${n}: ${v}"></span>`).join('')}</div>
  <div class="row sm" style="margin-top:8px;color:#cfd8df;gap:14px">${segs.map(([n,v,c])=>`<span><span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${c}"></span> ${n} ${v}</span>`).join('')}</div></div></div>
  <div class="ln">${strip||'<p>Sin etapas cargadas.</p>'}</div></div></div>
  <div class="kpis">
   <div class="card"><b>${cnt['Aprobado']}<span class="mut" style="font-size:18px"> / ${A.length}</span></b>documentos aprobados</div>
   <div class="card"><b class="${pend?'pc':''}">${pend}</b>datos ${h(PC)} en ${pendP} documentos</div>
   <div class="card"><b>${hab}<span class="mut" style="font-size:18px"> / ${P.length}</span></b>personas habilitadas para operar solas</div>
   <div class="card"><b>${TU.length?cub:'–'}<span class="mut" style="font-size:18px"> / ${base.length}</span></b>documentos ${nl.length?'de la nueva línea ':''}con ${g.meta} personas nivel ≥${N3} en cada turno</div>
  </div>${(window.XHOMES||[]).map(f=>safe(f)).join('')}
  <section><h2>Qué falta hacer</h2>${todo.length?'<ul>'+todo.slice(0,14).join('')+'</ul>':'<p class="mut">Nada pendiente por ahora. Cuando haya borradores con datos por validar, fotos faltantes, documentos en revisión o evaluaciones próximas, aparecen aquí.</p>'}</section>
  <section class="row">${canW?'<a href="#manuales"><button class="p" data-act="nuevo">+ Nuevo documento</button></a>':''}<a href="#guia"><button>Cómo escribir un POEV</button></a></section>`;
}

/* ---------- MANUALES ---------- */
function vManuales(){
  return`<div class="row" style="justify-content:space-between"><h1>Documentos</h1>${canW?'<button class="p" data-act="nuevo">+ Nuevo documento</button>':''}</div>
  <div class="filters"><input id="fq" type="search" placeholder="Buscar por código, título o paso" value="${h(F.q)}">
  <select id="fe" aria-label="Etapa"><option value="">Todas las etapas</option>${etapas().map(e=>`<option value="${h(e.id)}" ${F.etapa===e.id?'selected':''}>${h(e.id+' · '+e.nombre)}</option>`).join('')}</select>
  <select id="fqs" aria-label="Producto"><option value="">Todos los productos</option>${quesos().map(q=>`<option value="${h(q.id)}" ${F.queso===q.id?'selected':''}>${h(q.nombre)}</option>`).join('')}</select>
  <select id="fti" aria-label="Tipo"><option value="">Todos los tipos</option>${tiposL().map(([c,n])=>`<option value="${c}" ${F.tipo===c?'selected':''}>${h(n)}</option>`).join('')}</select>
  <select id="fst" aria-label="Estado"><option value="">Todos los estados</option>${ESTADOS.map(e=>`<option ${F.estado===e?'selected':''}>${e}</option>`).join('')}</select></div>
  <label class="ck" style="margin:0"><input type="checkbox" id="fnl" ${F.nl?'checked':''}> Solo estaciones de la nueva línea</label>
  <div id="list"></div>`;
}
function listManuales(){
  const nz=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase(),q=nz(F.q.trim()).split(/\s+/).filter(Boolean);
  const L=poevs().filter(p=>(!F.etapa||p.etapa===F.etapa)&&(!F.tipo||tipoDe(p)===F.tipo)&&(!F.queso||(p.quesos||[]).includes(F.queso)||(p.quesos||[]).includes('TOD'))&&(F.estado?p.estado===F.estado:p.estado!=='Obsoleto')&&(!F.nl||p.nuevaLinea)&&(!q.length||(t=>q.every(w=>t.includes(w)))(nz([p.codigo,p.titulo,...(p.pasos||[]).map(s=>s.accion)].join(' ')))));
  const el=$('#list');if(!el)return;
  if(!L.length){el.innerHTML='<div class="empty" style="margin-top:14px">No hay documentos con estos filtros.</div>';return}
  let last='';el.innerHTML=L.map(p=>{let hd='';if(p.etapa!==last){if(last)hd='</div>';last=p.etapa;hd+=`<h3 style="margin:22px 0 10px">${h(p.etapa)} · ${h(etName(p.etapa))}</h3><div class="grid">`}
    const n=(p.pasos||[]).length,f=(p.pasos||[]).filter(s=>s.foto).length,pd=pendCount(p);
    return hd+`<a class="card" href="#poev-${h(p.codigo.toLowerCase())}"><div class="row" style="justify-content:space-between"><b>${h(p.codigo)}</b><span>${vigenteDe(p)?`<span class="chip okc" title="Versión aprobada que rige en planta">rige v${h(p.vigente.v)}</span> `:''}<span class="${stCls(p.estado)}">${h(p.estado||'Borrador')} · v${h(p.version||0)}</span></span></div><div style="font-size:18px;font-weight:700;margin:6px 0">${h(p.titulo)}</div><div class="sm mut">${h(tipoNom(tipoDe(p)))} · ${(p.quesos||[]).map(qName).map(h).join(', ')||'Sin producto asignado'}</div><div class="sm" style="margin-top:6px">${vacio(p)?'Por levantar':`${n} pasos · ${f} con foto`}${pd?` · <span class="pc">${pd} por validar</span>`:''}${p.nuevaLinea?' · <b>Nueva línea</b>':''}</div>${(pr=>`<div class="row sm" style="gap:8px;margin-top:8px;flex-wrap:nowrap">${pgBar(pr)}<b style="white-space:nowrap">${pr} %</b></div>`)(progreso(p))}</a>`}).join('')+'</div>';
}
document.addEventListener('input',e=>{const t=e.target;if(t.id==='fq'){F.q=t.value;listManuales()}});
document.addEventListener('change',e=>{const t=e.target;
  if(t.id==='fe'){F.etapa=t.value;listManuales()}if(t.id==='fqs'){F.queso=t.value;listManuales()}if(t.id==='fst'){F.estado=t.value;listManuales()}if(t.id==='fti'){F.tipo=t.value;listManuales()}if(t.id==='fnl'){F.nl=t.checked;listManuales()}
  if(t.id==='mxe'){T.mxEtapa=t.value;render()}if(t.id==='mxnl'){T.mxNL=t.checked;render()}
  if(t.dataset.lv){setLevel(t.dataset.p,t.dataset.lv,+t.value)}
  if(t.dataset.ind){toggleInd(t.dataset.p,t.dataset.ind,t.checked)}
  if((t.dataset.k==='tipo'||t.dataset.k==='etapa')&&D&&t.closest('#ed')){sync();if(!Dnew){const o=S.poev[D.codigo]||{};D.codigoNuevo=(D.tipo!==(o.tipo||'POEV')||D.etapa!==o.etapa)?nextCode(D.etapa,D.tipo||'POEV'):D.codigo}if(t.dataset.k==='tipo'||!Dnew)drawEditor()}
});

/* ---------- DOCUMENTO ---------- */
const SEGBAD=/(puente|anula|desactiva|inhabilita|bypass|saltar|salt[ae]rse|retira[rn]?\s+la\s+guarda).{0,50}(seguridad|guarda|protecci|parada|enclavamiento|sensor|LOTO|bloqueo)/i;
function calidad(p){
  const sc=secciones(tipoDe(p)),tec=sc.filter(s=>s.tecnica&&sx(p,s.id).t&&!sx(p,s.id).na);
  const rows=Object.entries(tablas()).filter(([,t])=>t.cols.some(c=>c.k==='origen')).flatMap(([k,t])=>(p[k]||[]).filter(rowFull).map(r=>({n:(t.cols[0]||{}).l+': '+(r[(t.cols[0]||{}).k]||'sin nombre'),r})));
  const pend=pendCount(p);
  const sinFuente=[...rows.filter(x=>!(x.r.fuente||'').trim()).map(x=>x.n),...tec.filter(s=>!(sx(p,s.id).fuente||'').trim()).map(s=>s.t)];
  const noAut=[...rows.filter(x=>x.r.origen!=='Autorizado').map(x=>x.n),...(p.pasos||[]).map((s,i)=>[s,i]).filter(([s])=>rowFull(s)&&s.origen!=='Autorizado').map(([,i])=>'Paso '+(i+1)),...tec.filter(s=>sx(p,s.id).origen!=='Autorizado').map(s=>s.t)];
  const vacias=sc.filter(s=>{const x=sx(p,s.id);return!AUTO.includes(s.tabla)&&!x.na&&!x.t&&!tablaTiene(p,s.tabla)}).map(s=>s.t);
  const alertas=SEGBAD.test(JSON.stringify([p.sec,p.pasos,p.parametros,p.fallas,p.controles]))?['Hay texto que parece hablar de anular o puentear un dispositivo de seguridad: revisarlo; eso nunca se propone.']:[];
  return{pend,sinFuente,noAut,vacias,alertas,ok:!pend&&!sinFuente.length&&!noAut.length&&!vacias.length};
}
/* avance de 0 a 100: secciones completas (70 %), pasos con foto (15 %) y sin pendientes ni datos sin autorizar (15 %) */
function progreso(p){if(p.estado==='Aprobado')return 100;const sc=secciones(tipoDe(p)).filter(s=>!AUTO.includes(s.tabla));
  const ok=sc.filter(s=>{const x=sx(p,s.id);return x.na||x.t||tablaTiene(p,s.tabla)}).length,ps=p.pasos||[],q=calidad(p);
  return Math.min(99,Math.round(ok/(sc.length||1)*70+(ps.length?ps.filter(s=>s.foto).length/ps.length*15:0)+(ps.length&&!q.pend&&!q.noAut.length&&!q.sinFuente.length?15:0)))}
const pgBar=(n,lbl)=>`<div class="pg" role="progressbar" aria-valuenow="${n}" aria-valuemin="0" aria-valuemax="100" aria-label="${h(lbl||'Avance')}"><span style="width:${n}%"></span></div>`;
function panelCalidad(P){const q=calidad(P);
  const li=(a,l)=>`<li style="margin:6px 0"><b class="${a.length?'pc':'good'}">${a.length}</b> ${l}${a.length?`<details><summary class="sm">ver cuáles</summary><div class="sm">${a.map(h).join('<br>')}</div></details>`:''}</li>`;
  return`<details class="card" ${q.ok?'':'open'} style="margin:12px 0"><summary><b>${q.ok?'✔ Listo para revisión y aprobación':'Qué falta para poder aprobarlo'}</b></summary><ul style="list-style:none;padding:0;margin:8px 0 0"><li style="margin:6px 0"><b class="${q.pend?'pc':'good'}">${q.pend}</b> datos ${h(PC)}</li>${li(q.sinFuente,'datos técnicos sin fuente')}${li(q.noAut,'datos observados en planta o sin clasificar (deben quedar “Autorizado”)')}${li(q.vacias,'secciones vacías (llenar o marcar “No aplica”)')}${li(q.alertas,'alertas de seguridad por revisar a mano')}</ul></details>`}
function vPoev(code){
  const p=S.poev[code];if(!p)return`<p>No existe el documento ${h(code)}. <a href="#manuales">Volver</a></p>`;
  const P={...p,codigo:code},pd=pendCount(P),tab=T.poevTab,est=p.estado||'Borrador';
  const tabs=[['pasos','Paso a paso'],['ficha','Ficha rápida'],['flujo','Diagrama de flujo'],['completo','Documento completo'],['eval','Evaluación'],['hist','Versiones']];
  const acts=[];
  if(canW){
    if(est==='Borrador'||est==='En revisión')acts.push('<button class="p" data-act="editar">Editar</button>');
    if(est==='Borrador')acts.push('<button data-act="flujo" data-to="En revisión">Enviar a revisión</button>');
    if(est==='En revisión')acts.push((canAprob?'<button class="p" data-act="flujo" data-to="Aprobado">Aprobar</button>':'<span class="chip" title="Solo un aprobador o el administrador puede aprobar">Espera aprobación</span>')+'<button data-act="flujo" data-to="Borrador">Devolver a borrador</button>');
    if(est==='Aprobado')acts.push('<button class="p" data-act="nuevaver">Nueva versión</button>');
    if(est!=='Obsoleto'&&canAprob)acts.push('<button class="x" data-act="flujo" data-to="Obsoleto">Dejar obsoleto</button>');}
  const use=['<button class="p" data-act="entrenar">▶ Modo capacitación</button>'];
  if(dl){use.push('<button data-act="fichapr">🖨 Ficha de estación</button>','<button data-act="descargar">Documento PDF</button>');if(window.JSZip)use.push('<button data-act="docx">Word</button>')}
  if(canW)acts.push('<button data-act="duplicar">Duplicar como base</button>');
  const PR=window.PRO||{},body=tab==='ficha'?(PR.ficha?PR.ficha(P):fichaHTML(P)):tab==='flujo'?flowTab(P):tab==='completo'?(PR.paper?PR.paper(P):blocksHTML(model(P))):tab==='eval'?evalHTML(P):tab==='hist'?histHTML(P):pasosHTML(P);
  const vg=vigenteDe(p);
  const ban=est==='Aprobado'?'':`<div class="card" style="background:${est==='Obsoleto'?'#777;color:#fff':'var(--y);color:var(--yi)'};margin:12px 0"><b>${est==='Obsoleto'?'OBSOLETO':'BORRADOR v'+h(p.version||0)}</b> · ${est==='Obsoleto'?'no usar, solo referencia':est==='En revisión'?'en revisión: no vigente hasta su aprobación':'no vigente hasta su aprobación'}</div>${vg?`<div class="card vig" role="note"><b>📌 En planta rige la v${h(vg.v)}</b>, aprobada${vg.fecha?' el '+fmtD(vg.fecha):''}${vg.n?' por '+h(vg.n):''}. ${canW?'Lo que ves aquí es la versión nueva en preparación.':'Para operar usa la versión vigente.'} <button class="p sm" data-act="vervig">Ver versión vigente (v${h(vg.v)})</button></div>`:''}`;
  return`<p class="sm"><a href="#manuales">← Documentos</a> · ${h(p.etapa)} ${h(etName(p.etapa))}</p>
  <div class="row"><b>${h(code)}</b><span class="${stCls(est)}">${h(est)} · v${h(p.version||0)}</span><span class="chip">${h(tipoNom(tipoDe(p)))}</span>${p.nuevaLinea?'<span class="chip">Nueva línea</span>':''}</div><h1 style="margin-top:6px">${h(p.titulo)}</h1><p class="mut" style="margin:0">${(p.quesos||[]).map(qName).map(h).join(', ')||'Sin producto asignado'}${p.actualizado?' · actualizado '+fmtD(p.actualizado):''}</p>
  ${ban}${est==='Aprobado'?'':panelCalidad(P)}
  <div class="row acts" style="margin:12px 0">${use.join('')}</div>${acts.length?`<div class="row acts2"><span class="sm mut">Gestión:</span>${acts.join('')}</div>`:''}
  <div class="subtabs">${tabs.map(([k,t])=>`<button class="${k===tab?'on':''}" data-act="ptab" data-t="${k}">${t}</button>`).join('')}</div>${body}`;
}
function flowTab(p){if(!window.FLOW)return'<p class="mut">El generador de diagramas no se cargó.</p>';if(!(p.pasos||[]).length)return'<div class="empty">El diagrama de flujo se dibuja solo cuando el documento tiene pasos. Toca Editar para agregarlos.</div>';
  return`${p.diagrama?'<p class="sm mut">Este documento tiene además una imagen de diagrama subida a mano (se usa en el documento completo). Abajo, el diagrama automático.</p>':''}<p class="sm mut">Generado automáticamente desde los pasos: los ★ se convierten en un punto de decisión («¿Cumple?») con la acción si no cumple; los ⚠ se marcan en rojo.</p><div class="flowbox" id="flowdoc">${safe(FLOW.docSVG,p)}</div><div class="row" style="margin-top:10px"><button class="sm" data-fx="svg" data-src="#flowdoc" data-name="${h(p.codigo)}_flujo">Descargar SVG</button><button class="sm" data-fx="png" data-src="#flowdoc" data-name="${h(p.codigo)}_flujo">Descargar PNG</button></div>`}
function pasosHTML(p){
  const ps=p.pasos||[];if(!ps.length)return'<div class="empty">Todavía no tiene pasos. Toca Editar para agregarlos con foto.</div>';
  return`${ps.length>G().maxPasos?`<p class="warn">Tiene más de ${G().maxPasos} pasos: según el estándar conviene dividirlo en dos documentos.</p>`:''}<div class="steps">${ps.map((s,i)=>`<div class="step"><div class="ph">${s.foto?`<img src="${img(s.foto)}" alt="Paso ${i+1}" loading="lazy">`:'Falta foto'}<span class="n">${i+1}</span></div><div class="tx"><div class="ac">${pc(s.accion)}</div><div>${pc(s.punto)}</div>${s.sim||s.control?`<div class="row" style="margin-top:10px">${symHTML(s.sim)} <span class="sm">${pc(s.control)}</span></div>`:''}<div class="row sm" style="margin-top:8px">${origChip(s.origen)}${s.fuente?`<span class="mut">Fuente: ${h(s.fuente)}</span>`:''}</div></div></div>`).join('')}</div>`;
}
function fichaParts(p){
  const crit=[...(p.parametros||[]).filter(x=>x.critico).map(x=>`${x.param}: ${x.objetivo||''}${x.rango?' ('+x.rango+')':''}`),...(p.pasos||[]).filter(s=>(s.sim||'').includes('★')).map(s=>`${s.accion}: ${s.punto||''}`)];
  const seg=[...(p.pasos||[]).filter(s=>(s.sim||'').includes('⚠')).map(s=>`${s.accion}: ${s.punto||s.control||''}`)];const rt=riesgosText(p);if(rt)seg.push(rt);
  const epp=(p.epp||[]).filter(e=>e.obl).map(e=>e.item);
  const cla=[...(p.pasos||[]).filter(s=>(s.sim||'').includes('✋')).map(s=>`${s.accion}: ${s.punto||''}`),...(p.errores||[]).map(e=>`✗ ${e.error} → ✓ ${e.evitar||''}`)];
  const fuera=(p.parametros||[]).find(x=>x.critico&&x.accion);
  return{crit,seg,epp,cla,fuera};
}
function fichaHTML(p,forPrint){
  const NF=G().fichaPasos,ps=(p.pasos||[]).slice(0,NF),f=fichaParts(p),li=a=>a.length?'<ul>'+a.map(x=>'<li>'+pc(x)+'</li>').join('')+'</ul>':'<p class="mut sm">Sin datos todavía.</p>';
  return`<div class="fr"><div class="hd"><b>FICHA RÁPIDA DE ESTACIÓN · ${h(p.titulo)}</b><span>Producto(s): ${(p.quesos||[]).map(qName).map(h).join(', ')||'–'} · Basada en ${h(p.codigo)} v${h(p.version||0)} · ${h(p.estado==='Aprobado'?'vigente':'BORRADOR')} · ${fmtD(p.actualizado||today())}</span></div>
  <div class="ps">${ps.map((s,i)=>`<div>${s.foto?`<img src="${forPrint&&forPrint[s.foto]?forPrint[s.foto]:img(s.foto)}" alt="">`:'<div class="np">Falta foto</div>'}<p>${i+1}. ${pc(s.accion)} ${symHTML(s.sim)}</p></div>`).join('')||'<p class="mut" style="padding:8px">Sin pasos.</p>'}</div>
  ${(p.pasos||[]).length>NF?`<p class="sm" style="margin:0 12px 8px">Tiene más de ${NF} pasos: la ficha muestra los ${NF} primeros. Revisar el documento completo o hacer dos fichas.</p>`:''}
  <div class="bx"><div class="b1"><b>★ PUNTOS CRÍTICOS</b>${li(f.crit)}${f.fuera?`<p class="sm"><b>Si está fuera de rango:</b> ${pc(f.fuera.accion)}</p>`:''}</div><div class="b2"><b>⚠ SEGURIDAD</b>${li(f.seg)}<p class="sm"><b>EPP:</b> ${f.epp.map(h).join(' · ')||'–'}</p></div><div class="b3"><b>✋ PUNTOS CLAVE / ERRORES</b>${li(f.cla)}</div></div></div>`;
}
function tbl(head,rows){return rows.length?`<div class="scroll"><table class="stack"><thead><tr>${head.map(x=>'<th>'+h(x)+'</th>').join('')}</tr></thead><tbody>${rows.map(r=>'<tr>'+r.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')}</tbody></table></div>`:'<p class="mut sm">No aplica / sin datos.</p>'}
/* modelo del documento: una sola lista de bloques que alimenta la vista, el HTML para PDF y el Word */
function model(p){
  const tipo=tipoDe(p),sc=secciones(tipo),B=[],qs=(p.quesos||[]).filter(q=>q!=='TOD'),F2=p.firmas||{};
  const tb=(head,rows,w)=>B.push({t:'tbl',head,rows,w});
  const portada=()=>tb(['Dato','Valor'],[['Código',p.codigo],['Tipo de documento',tipoNom(tipo)],['Versión','v'+(p.version||0)],['Estado',(p.estado||'Borrador')+(p.estado==='Aprobado'?'':' (no vigente hasta su aprobación)')],['Etapa',(p.etapa||'')+' · '+etName(p.etapa)],['Tipos de producto',(p.quesos||[]).map(qName).join(', ')||'–'],['Última actualización',fmtD(p.actualizado)],['Elaboró',((F2.elaboro||{}).n||'')+((F2.elaboro||{}).c?' · '+F2.elaboro.c:'')]],[3,7]);
  if(!sc.some(s=>s.tabla==='portada'))portada();
  sc.forEach(s=>{
    const x=sx(p,s.id),T=s.tabla;B.push({t:'h',x:s.t});
    if(T==='portada'){portada();return}
    const m=[x.origen,x.fuente&&('Fuente: '+x.fuente)].filter(Boolean).join(' · ');if(m)B.push({t:'meta',x:m});
    if(x.na)B.push({t:'p',x:'No aplica'});if(x.t)B.push({t:'p',x:x.t});
    const TB=tablas();
    if(T==='parametros'||(TB[T]&&!SPECIAL_T.includes(T)&&T!=='cambios')){const cols=TB[T].cols;tb(cols.map(c=>c.k==='critico'?'★':c.l),(p[T]||[]).map(r=>cols.map(c=>c.t==='chk'?((r||{})[c.k]?(c.k==='critico'?'★':'✔'):''):c.t==='date'?fmtD((r||{})[c.k]):(r||{})[c.k])),cols.map(c=>+c.w||2));
      if(T==='parametros'&&qs.length&&(p.pq||[]).length){B.push({t:'h2',x:'Parámetros según tipo de producto'});tb(['Parámetro',...qs.map(qName)],(p.pq||[]).map(r=>[r.param,...qs.map(q=>(r.v||{})[q])]))}}
    else if(T==='diagrama'){if(p.diagrama)B.push({t:'img',id:p.diagrama});else if(window.FLOW&&(p.pasos||[]).length)B.push({t:'svg',x:safe(FLOW.docSVG,p)});else B.push({t:'p',x:'Sin diagrama: se genera solo cuando el documento tenga pasos.'})}
    else if(T==='pasos')tb(['N°','Imagen','Acción','Punto clave','⚠ / Control','Origen','Fuente'],(p.pasos||[]).map((st,i)=>[String(i+1),st.foto?{img:st.foto}:'Falta foto',st.accion,st.punto,(st.sim||'')+' '+(st.control||''),st.origen,st.fuente]),[1,3,3,3,2,2,2]);
    else if(T==='anexos'){const auto=(p.pasos||[]).map((st,i)=>st.foto?null:['Foto sugerida · paso '+(i+1),'Mostrar: '+(st.accion||PC),'Sección 13, paso '+(i+1),'[Espacio para fotografía]']).filter(Boolean);const own=(p.anexos||[]).map(a=>[a.titulo,a.desc,a.ubic,a.foto?{img:a.foto}:'[Espacio para fotografía]']);tb(['Título','Descripción','Ubicación','Foto'],[...own,...auto],[3,4,3,3])}
    else if(T==='codigo')tb(['Dato','Valor'],[['Código del documento',p.codigo],['Tipo de documento',tipoNom(tipo)]],[3,7]);
    else if(T==='version')tb(['Dato','Valor'],[['Versión','v'+(p.version||0)],['Fecha de última actualización',fmtD(p.actualizado)],['Estado',p.estado||'Borrador']],[3,7]);
    else if(T==='cambios')tb(['Versión','Fecha','Descripción del cambio','Responsable'],(p.cambios||[]).map(c=>['v'+c.v,fmtD(c.fecha),c.desc,c.resp]),[1,2,5,3]);
    else if(T==='firmas'||T==='aprobacion')tb(['','Nombre','Cargo','Fecha'],[['Elaboró','elaboro'],['Validó (operador)','valido'],['Revisó','reviso'],['Aprobó','aprobo']].map(([l,k])=>[l,(F2[k]||{}).n,(F2[k]||{}).c,fmtD((F2[k]||{}).f)]),[3,3,3,2]);
    if(!AUTO.includes(T)&&!x.na&&!x.t&&!tablaTiene(p,T))B.push({t:'p',x:PC});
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
  (p.pasos||[]).forEach((s,i)=>{if((s.sim||'').includes('★'))q.push({q:`Paso ${i+1} ★ (${s.accion}): ¿cómo sabes que quedó bien?`,a:s.punto||''});if((s.sim||'').includes('⚠'))q.push({q:`Paso ${i+1} ⚠ (${s.accion}): ¿cuál es el riesgo y cómo lo evitas?`,a:s.control||s.punto||''})});
  if((p.registros||[]).length)q.push({q:'¿En qué registro anotas esta operación?',a:(p.registros||[]).map(r=>r.reg).join(', ')});
  return q;
}
function evalHTML(p){
  const q=evalQs(p);
  return`${p.estado!=='Aprobado'?'<p class="warn">Este documento sigue en borrador: la evaluación sirve de práctica y no habilita oficialmente hasta que se apruebe.</p>':''}<p>Aprueba con <b>${G().notaMin} % o más</b> en preguntas <b>y 100 %</b> de los pasos ★ y ⚠ bien hechos. Al aprobar, la persona pasa a <b>nivel 3</b> en la matriz.</p>
  ${canW?'<p><button class="p" data-act="evaluar">Evaluar a una persona</button> <button data-act="registrar">Registrar capacitación</button></p>':''}
  <h3>A. Preguntas (${q.length})</h3>${tbl(['N°','Pregunta','Respuesta esperada'],q.map((x,i)=>[String(i+1),pc(x.q),pc(x.a)]))}
  <h3>B. Observación práctica</h3>${tbl(['Paso','Acción','★/⚠'],(p.pasos||[]).map((s,i)=>[String(i+1),pc(s.accion),symHTML(s.sim)]))}
  <h3>Personas en este documento</h3>${tbl(['Persona','Turno','Nivel'],personas().map(x=>[`<a href="#persona-${h(x.id)}">${h(x.nombre)}</a>`,h(x.turno),`${lv(x,p.codigo)} · ${niv()[lv(x,p.codigo)]}`]))}`;
}
function histHTML(p){
  setTimeout(loadVersions,0,p.codigo);
  const fe=x=>x&&x.ts?new Date(x.ts).toLocaleString('es-CL',{dateStyle:'medium',timeStyle:'short'}):'';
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
    $('#vers').innerHTML='<div class="row">'+s.docs.map(d=>`<button data-act="verv" data-v="${h(d.id)}">v${h(d.data().version)} · ${h(d.data().estado)} · ${fmtD(d.data().archivado)}</button>`).join('')+'</div>';
  }catch(e){$('#vers').innerHTML='<p class="pc">'+h(e.message)+'</p>'}
}
let VERS={};
async function verVigente(code){const p=S.poev[code],vg=vigenteDe(p);if(!vg||!db)return;
  try{const s=await db.collection('poev/'+code+'/versiones').get();s.docs.forEach(d=>VERS[d.id]=d.data());const v=VERS['v'+vg.v];
    if(!v){toast('No se encontró la versión archivada v'+vg.v);return}
    modal(code+' · versión vigente v'+vg.v,`<p class="vig card"><b>Versión que rige en planta</b>${vg.fecha?' · aprobada el '+fmtD(vg.fecha):''}${vg.usr?' · firma electrónica de '+h(vg.usr):''}</p>`+blocksHTML(model({...v,codigo:code})))}
  catch(e){toast('No se pudo abrir la versión vigente: '+(e.message||e))}}
async function loadAudit(code){
  if(!$('#audd'))return;
  try{const rows=await audit.doc('poev/'+code,60);const el=$('#audd');if(!el)return;
    const OPN={create:'Creó',update:'Modificó',delete:'Borró'};
    el.innerHTML=rows.length?tbl(['Fecha y hora','Usuario','Acción','Detalle'],rows.map(r=>[h(new Date(r.at).toLocaleString('es-CL',{dateStyle:'short',timeStyle:'short'})),h(r.usr||''),h(OPN[r.op]||r.op),h([r.info&&r.info.de?r.info.de+' → '+(r.info.estado||''):'',r.info&&r.info.campos&&r.info.campos.length&&!(r.info.de)?'campos: '+r.info.campos.slice(0,8).join(', '):''].filter(Boolean).join(' · '))])):'<p class="mut">Sin registros todavía (el registro empezó con la versión actual del sistema).</p>';
  }catch(e){const el=$('#audd');if(el)el.innerHTML='<p class="mut">'+h(e.message)+'</p>'}
}

/* ---------- modal ---------- */
function modal(title,body,foot,id='#modal',cls=''){
  $(id).innerHTML=`<div class="modal"><div class="box ${cls}" role="dialog" aria-modal="true" aria-label="${h(title)}"><div class="mh"><h2>${h(title)}</h2>${foot||''}<button data-act="cerrar" data-m="${id}" aria-label="Cerrar">✕</button></div><div class="mb">${body}</div></div></div>`;
  document.body.style.overflow='hidden';
}
function closeModal(id='#modal'){$(id).innerHTML='';if(!$('#modal').innerHTML&&!$('#modal2').innerHTML)document.body.style.overflow=''}
const val=id=>{const e=document.getElementById(id);return e?e.value.trim():''};

/* ---------- POEV editor ---------- */
let D=null,Dnew=false,lastF=null;
const DEF_PLANT={responsables:[{rol:'Operador',resp:'Ejecuta el procedimiento y registra'},{rol:'Supervisor / Jefe de turno',resp:'Verifica cumplimiento y aprueba desviaciones'},{rol:'Calidad',resp:'Controla parámetros críticos y libera'}],epp:[{item:'Cofia y mascarilla',obl:true},{item:'Botas de seguridad',obl:true},{item:'Guantes '+PC,obl:false},{item:'Protección auditiva',obl:false},{item:'Bloqueo de energía (LOTO)',obl:false}]};
const plant=()=>{const c=S.config.plantillas||{};return{responsables:Array.isArray(c.responsables)?c.responsables:DEF_PLANT.responsables,epp:Array.isArray(c.epp)?c.epp:DEF_PLANT.epp}};
function blankDoc(et,tipo){const g=G(),pl=plant(),d={tipo:tipo||'POEV',titulo:'',etapa:et||'',quesos:[],version:0,estado:'Borrador',nuevaLinea:false,sec:{},responsables:structuredClone(pl.responsables),epp:structuredClone(pl.epp),pq:[],pasos:[],anexos:[],cambios:[{v:0,fecha:today(),desc:'Creación del documento',resp:yo()||g.elab}],firmas:(E=>({elaboro:{n:E.elabN||ME.name||g.elab,c:E.elabC||g.elabCargo,f:today()},valido:{},reviso:{n:E.revN,c:E.revC},aprobo:{n:E.aprobN||g.aprob,c:E.aprobC||g.aprobCargo}}))(EMP()),pendientes:''};Object.keys(tablas()).forEach(k=>{if(!d[k])d[k]=[]});return d}
function openEditor(code){
  Dnew=!code;D=code?structuredClone({...S.poev[code],codigo:code}):{...blankDoc(window.__etapaNueva||F.etapa||'',F.tipo||'POEV'),codigo:''};window.__etapaNueva='';
  [...Object.keys(tablas()),'pq','pasos','anexos'].forEach(k=>{if(!Array.isArray(D[k]))D[k]=[]});D.firmas=D.firmas||{};D.sec=D.sec||{};
  Ddirty=false;Dbase=code&&db&&db.ver?db.ver('poev/'+code):null;
  modal(Dnew?'Nuevo documento':'Editar '+code,'<div class="edl"><nav class="edx" id="edx" aria-label="Secciones del documento"></nav><div><div id="edrec"></div><div id="ed"></div></div></div>','<span class="sm mut" id="edst" aria-live="polite"></span><button class="sm" data-act="ins" data-m="p">+ PENDIENTE</button><button class="sm" data-act="ins" data-m="c">+ CONTRADICCIÓN</button><button class="p" data-act="guardar">Guardar</button>','#modal','wide');drawEditor();
  const k=edSaved(code);if(k)$('#edrec').innerHTML=`<div class="rec" role="status"><b>Hay cambios sin guardar de este documento</b> (del ${new Date(k.t).toLocaleString('es-CL',{dateStyle:'short',timeStyle:'short'})}), guardados en este equipo.<div class="row" style="margin-top:8px"><button class="p sm" data-act="edrec">Recuperarlos</button><button class="sm" data-act="edrec-no">Descartarlos</button></div></div>`;
}
/* autoguardado local del editor: si se cierra la pestaña o se corta la conexión, los cambios no se pierden */
const EDK='poev.ed';let Ddirty=false,edT=null;
function edStore(){try{if(D&&Ddirty)localStorage.setItem(EDK,JSON.stringify({code:Dnew?'':D.codigo,t:Date.now(),D}));const e=$('#edst');if(e&&Ddirty)e.textContent='Cambios sin guardar · respaldo local '+new Date().toLocaleTimeString('es-CL',{hour:'2-digit',minute:'2-digit'})}catch(e){}}
function edClear(){try{localStorage.removeItem(EDK)}catch(e){}}
function edSaved(code){try{const k=JSON.parse(localStorage.getItem(EDK)||'null');if(k&&k.code===(code||'')&&Date.now()-k.t<14*864e5)return k}catch(e){}return null}
function secState(s){const x=D.sec[sk(s.id)]||{},T=s.tabla,has=x.t||tablaTiene(D,T),pend=/PENDIENTE DE VALIDACIÓN|CONTRADICCIÓN/.test(JSON.stringify([x,T?D[T]:''])||'');
  if(['cambios','firmas','aprobacion','portada','codigo','version'].includes(T))return'a';if(pend)return'pc';if(x.na)return'na';if(has)return'ok';return AUTO.includes(T)?'a':''}
function drawIndex(){const e=$('#edx');if(!e||!D)return;const sc=secciones(D.tipo||'POEV'),st=sc.map(s=>[s,secState(s)]),done=st.filter(([,v])=>v&&v!=='pc').length,ic={ok:'✔',na:'–',a:'·',pc:'!'};
  e.innerHTML=`<div class="edp"><b>${done} de ${sc.length}</b> secciones listas${pgBar(Math.round(done/sc.length*100),'Secciones listas')}<span class="sm mut">✔ lista · ! con pendiente · ○ vacía · – no aplica</span></div><a href="#" data-act="edgo" data-to="es-ident" class="e-ok"><i aria-hidden="true">✎</i>Identificación</a>${st.map(([s,v])=>`<a href="#" data-act="edgo" data-to="es-${h(sk(s.id))}" class="e-${v||'no'}"><i aria-hidden="true">${ic[v]||'○'}</i>${h(s.t)}</a>`).join('')}<a href="#" data-act="edgo" data-to="es-pend" class="e-${D.pendientes?'pc':'no'}"><i aria-hidden="true">${D.pendientes?'!':'○'}</i>Pendientes para validar</a>`}
document.addEventListener('input',e=>{if(!D||!e.target.closest||!e.target.closest('#ed'))return;Ddirty=true;clearTimeout(edT);edT=setTimeout(()=>{if(!D)return;sync();drawIndex();edStore()},500)});
function setPath(o,path,v){const k=path.split('.');let x=o;for(let i=0;i<k.length-1;i++){const n=/^\d+$/.test(k[i])?+k[i]:k[i];if(x[n]==null)x[n]=/^\d+$/.test(k[i+1])?[]:{};x=x[n]}x[/^\d+$/.test(k.at(-1))?+k.at(-1):k.at(-1)]=v}
function sync(){if(!D)return;document.querySelectorAll('#ed [data-k]').forEach(e=>{setPath(D,e.dataset.k,e.type==='checkbox'?e.checked:e.value)});
  const qs=[...document.querySelectorAll('#ed [data-q]')];if(qs.length)D.quesos=qs.filter(e=>e.checked).map(e=>e.dataset.q);
  document.querySelectorAll('#ed [data-sim]').forEach(e=>{const i=+e.dataset.i,s=e.dataset.sim;let cur=D.pasos[i].sim||'';cur=cur.replace(s,'');if(e.checked)cur+=s;D.pasos[i].sim=SYMS.map(x=>x[0]).filter(x=>cur.includes(x)).join('')})}
function inp(k,v,ph,type){return type==='ta'?`<textarea data-k="${k}" placeholder="${h(ph||'')}" aria-label="${h(ph||'')}">${h(v)}</textarea>`:type==='chk'?`<label class="ck"><input type="checkbox" data-k="${k}" ${v?'checked':''}> ${h(ph)}</label>`:`<input data-k="${k}" value="${h(v)}" placeholder="${h(ph||'')}" aria-label="${h(ph||'')}" ${type==='date'?'type="date"':type==='num'?'type="number" step="any"':''} ${type==='src'?'list="fl"':''}>`}
function selO(k,v,l){return`<select data-k="${k}" aria-label="${h(l)}"><option value="">${h(l)} (sin clasificar)</option>${ORIG.map(o=>`<option ${v===o?'selected':''}>${o}</option>`).join('')}</select>`}
function cellEd(key,i,c,v){const k=`${key}.${i}.${c.k}`;return c.t==='chk'?inp(k,v,c.l,'chk'):c.t==='sel'?selO(k,v,c.l):c.t==='opt'?`<select data-k="${k}" aria-label="${h(c.l)}"><option value="">${h(c.l)}…</option>${String(c.o||'').split('|').map(x=>x.trim()).filter(Boolean).map(o=>`<option ${v===o?'selected':''}>${h(o)}</option>`).join('')}</select>`:inp(k,v,c.l,c.t)}
function tblEd(key){const cols=tcols(key);return`<div class="et">${(D[key]||[]).map((r,i)=>`<div class="r">${cols.map(c=>cellEd(key,i,c,(r||{})[c.k])).join('')}<button class="x sm" data-act="rowdel" data-key="${key}" data-i="${i}" aria-label="Borrar fila">✕</button></div>`).join('')}</div><button class="sm" data-act="rowadd" data-key="${key}" style="margin-top:8px">+ Agregar fila</button>`}
function pasosEd(){return`<p class="sm mut">1 paso = 1 foto = 1 acción. Verbo primero, máximo ${G().maxPalabras} palabras. El detalle va en Punto clave (cómo + por qué). Marca si es práctica observada o procedimiento autorizado.</p>${D.pasos.length>G().maxPasos?`<p class="warn">Más de ${G().maxPasos} pasos: divide en dos documentos.</p>`:''}
  <div style="display:grid;gap:10px">${D.pasos.map((s,i)=>{const w=(s.accion||'').trim().split(/\s+/).filter(Boolean).length;return`<div class="se"><div><div class="th">${s.foto?`<img src="${img(s.foto)}" alt="">`:'Sin foto'}</div><div class="row" style="margin-top:6px;gap:4px">${assets?`<button class="sm" data-act="foto" data-i="${i}">${s.foto?'Cambiar':'📷 Foto'}</button>`:''}${s.foto?`<button class="x sm" data-act="fotodel" data-i="${i}">Quitar</button>`:''}</div></div>
  <div><b>Paso ${i+1}</b><input data-k="pasos.${i}.accion" value="${h(s.accion)}" placeholder="Verbo + objeto (Abrir, Verificar, Agregar…)" aria-label="Acción" style="margin:4px 0">${w>G().maxPalabras?`<div class="warn">${w} palabras: máximo ${G().maxPalabras}</div>`:''}
  <textarea data-k="pasos.${i}.punto" placeholder="Punto clave: cómo + por qué" aria-label="Punto clave" style="min-height:60px">${h(s.punto)}</textarea>
  <div class="row" style="gap:2px 12px">${SYMS.map(x=>`<label class="ck"><input type="checkbox" data-sim="${x[0]}" data-i="${i}" ${(s.sim||'').includes(x[0])?'checked':''}> <span class="sym ${x[1]}">${x[0]}</span></label>`).join('')}</div>
  <input data-k="pasos.${i}.control" value="${h(s.control)}" placeholder="Riesgo o control (opcional)" aria-label="Riesgo o control">
  <div class="row" style="flex-wrap:nowrap;margin-top:6px">${selO(`pasos.${i}.origen`,s.origen,'Origen')}${inp(`pasos.${i}.fuente`,s.fuente,'Fuente (F-001…)','src')}</div>
  <div class="row" style="margin-top:6px;gap:4px"><button class="sm" data-act="mv" data-i="${i}" data-d="-1" ${i?'':'disabled'} aria-label="Subir">↑</button><button class="sm" data-act="mv" data-i="${i}" data-d="1" ${i<D.pasos.length-1?'':'disabled'} aria-label="Bajar">↓</button><button class="x sm" data-act="pdel" data-i="${i}">Borrar paso</button></div></div></div>`}).join('')}</div>
  <button class="d" data-act="padd" style="margin-top:10px">+ Agregar paso</button>`}
function anexosEd(){return`<p class="sm mut">Los pasos sin foto aparecen solos como fotos sugeridas. Aquí agregas fotos adicionales: título y descripción de lo que debe mostrar.</p><div style="display:grid;gap:10px">${D.anexos.map((a,i)=>`<div class="se"><div><div class="th">${a.foto?`<img src="${img(a.foto)}" alt="">`:'Sin foto'}</div><div class="row" style="margin-top:6px;gap:4px">${assets?`<button class="sm" data-act="foto" data-i="ax${i}">${a.foto?'Cambiar':'📷 Foto'}</button>`:''}${a.foto?`<button class="x sm" data-act="fotodel" data-i="ax${i}">Quitar</button>`:''}</div></div><div>${inp(`anexos.${i}.titulo`,a.titulo,'Título de la foto')}<textarea data-k="anexos.${i}.desc" placeholder="Descripción: qué debe mostrar" aria-label="Descripción" style="min-height:60px;margin-top:4px">${h(a.desc)}</textarea>${inp(`anexos.${i}.ubic`,a.ubic,'Ubicación sugerida (sección / paso)')}<button class="x sm" data-act="rowdel" data-key="anexos" data-i="${i}">Borrar</button></div></div>`).join('')}</div><button class="d" data-act="rowadd" data-key="anexos" style="margin-top:10px">+ Agregar foto</button>`}
function secEd(s){
  const x=D.sec[sk(s.id)]||{},k='sec.'+sk(s.id),T=s.tabla,auto=['cambios','firmas','aprobacion','portada','codigo','version'].includes(T),TB=tablas();
  let b=s.ayuda?`<p class="sm mut">${h(s.ayuda)}</p>`:'';
  if(['advertencias','detencion'].includes(s.id))b+='<p class="warn">Nunca se propone anular, puentear ni retirar un dispositivo de seguridad.</p>';
  if(!auto){
    if(!s.sinTexto)b+=inp(k+'.t',x.t,'Texto de la sección','ta')+`<div class="row" style="flex-wrap:nowrap;margin-top:6px">${selO(k+'.origen',x.origen,'Origen')}${inp(k+'.fuente',x.fuente,'Fuente (F-001…)','src')}</div>`;
    b+=inp(k+'.na',x.na,'No aplica a este documento','chk');
  }
  if(T==='cambios')b+='<p class="sm mut">Se agrega una fila sola cada vez que cambia el estado o se crea una versión. Aquí puedes corregirlas o agregar otras.</p>'+tblEd('cambios');
  else if(TB[T]&&!SPECIAL_T.includes(T)){b+=tblEd(T);
    if(T==='parametros'){const qsel=(D.quesos||[]).filter(q=>q!=='TOD');if(qsel.length)b+=`<label>Parámetros que cambian según el tipo de producto</label><div class="et">${D.pq.map((r,i)=>`<div class="r">${inp(`pq.${i}.param`,r.param,'Parámetro')}${qsel.map(q=>inp(`pq.${i}.v.${q}`,(r.v||{})[q],qName(q))).join('')}<button class="x sm" data-act="pqdel" data-i="${i}" aria-label="Borrar fila">✕</button></div>`).join('')}</div><button class="sm" data-act="pqadd" style="margin-top:8px">+ Agregar parámetro por producto</button>`}}
  else if(T==='pasos')b+=pasosEd();
  else if(T==='anexos')b+=anexosEd();
  else if(T==='diagrama')b+=`<p class="sm mut">${D.diagrama?'Se usa la imagen que subiste. Quítala para volver al diagrama automático.':'Automático: se dibuja solo a partir de los pasos, los puntos críticos ★ y los registros. Si prefieres, sube tu propia imagen.'}</p><div class="se"><div class="th">${D.diagrama?`<img src="${img(D.diagrama)}" alt="">`:'Automático'}</div><div class="row">${assets?`<button class="sm" data-act="foto" data-i="diag">${D.diagrama?'Cambiar imagen':'Subir imagen propia'}</button>`:''}${D.diagrama?'<button class="x sm" data-act="fotodel" data-i="diag">Quitar</button>':`<button class="sm" data-act="redraw">Actualizar vista</button>`}</div></div>${!D.diagrama&&window.FLOW?`<div class="flowbox" style="max-height:420px">${safe(FLOW.docSVG,D)}</div>`:''}`;
  else if(T==='firmas'||T==='aprobacion')b+=[['elaboro','Elaboró'],['valido','Validó (operador)'],['reviso','Revisó'],['aprobo','Aprobó']].map(([q,l])=>`<label>${l}</label><div class="row" style="flex-wrap:nowrap">${inp(`firmas.${q}.n`,(D.firmas[q]||{}).n,'Nombre')}${inp(`firmas.${q}.c`,(D.firmas[q]||{}).c,'Cargo')}${inp(`firmas.${q}.f`,(D.firmas[q]||{}).f,'Fecha','date')}</div>`).join('');
  else if(auto)b+='<p class="sm mut">Se completa automáticamente con los datos del documento.</p>';
  return`<fieldset id="es-${h(sk(s.id))}"><legend>${h(s.t)}</legend>${b}</fieldset>`;
}
function drawEditor(){
  const e=$('#ed');if(!e)return;const tipo=D.tipo||'POEV';
  e.innerHTML=`<fieldset id="es-ident"><legend>Identificación</legend>
  <label>Tipo de documento</label><select data-k="tipo">${tiposL().map(([c,n])=>`<option value="${h(c)}" ${tipo===c?'selected':''}>${h(n)}</option>`).join('')}${tiposL().some(x=>x[0]===tipo)?'':`<option selected value="${h(tipo)}">${h(tipo)}</option>`}</select>
  <label>Etapa</label><select data-k="etapa"><option value="">Elegir etapa…</option>${etapas().map(x=>`<option value="${h(x.id)}" ${D.etapa===x.id?'selected':''}>${h(x.id+' · '+x.nombre)}</option>`).join('')}</select>
  ${Dnew?'<p class="sm mut">El código se asigna solo: TIPO-ETAPA-NNN. Todo documento nace como borrador.</p>':`<label>Código del documento</label><input data-k="codigoNuevo" value="${h(D.codigoNuevo||D.codigo)}" style="text-transform:uppercase"><p class="sm mut">v${h(D.version)} · ${h(D.estado)}. Si cambias el tipo, la etapa o el código, el documento se renombra y se actualizan sus referencias (personas, capacitaciones, tareas y versiones archivadas).</p>`}
  <label>Título (una operación, un equipo o un tema)</label>${inp('titulo',D.titulo,'Ej.: Adición de fermento y cuajo en tina')}
  <label>Tipos de producto</label><div class="row">${[...quesos(),{id:'TOD',nombre:'Todos'}].map(q=>`<label class="ck"><input type="checkbox" data-q="${h(q.id)}" ${(D.quesos||[]).includes(q.id)?'checked':''}> ${h(q.nombre)}</label>`).join('')}</div>
  ${inp('nuevaLinea',D.nuevaLinea,'Estación de la nueva línea (prioridad)','chk')}</fieldset>
  <p class="sm mut">Reglas: no inventes ni supongas parámetros; cada dato técnico lleva su fuente y se marca como <b>Autorizado</b> o <b>Observado en planta</b>. Lo que falta se escribe ${h(PC)}; si dos fuentes se contradicen, ${h(CT)}.</p>
  ${secciones(tipo).map(secEd).join('')}
  <fieldset id="es-pend"><legend>Pendientes para validar</legend>${inp('pendientes',D.pendientes,'Qué falta y con quién confirmarlo','ta')}</fieldset>
  <datalist id="fl">${Object.keys(S.fuentes).sort().map(f=>`<option value="${h(f)}">${h((S.fuentes[f]||{}).titulo||'')}</option>`).join('')}</datalist>
  <p><button class="p" data-act="guardar">Guardar</button></p>`;
  drawIndex();if(Ddirty)edStore();
}
document.addEventListener('focusin',e=>{const t=e.target;if(t.closest&&t.closest('#ed')&&/TEXTAREA|INPUT/.test(t.tagName)&&t.type!=='checkbox'&&t.type!=='date'&&t.dataset.k)lastF=t});
function insertMark(m){if(!lastF||!document.contains(lastF)){toast('Toca primero el campo donde va');return}const el=lastF,a=el.selectionStart??el.value.length,b=el.selectionEnd??a;el.value=el.value.slice(0,a)+m+el.value.slice(b);el.focus();try{el.setSelectionRange(a+m.length,a+m.length)}catch(e){}}
async function saveEditor(){
  sync();if(!D.etapa){toast('Elige la etapa');return}if(!D.titulo.trim()){toast('Escribe el título');return}
  const old=D.codigo,code=Dnew?nextCode(D.etapa,D.tipo||'POEV'):String(D.codigoNuevo||old).trim().toUpperCase();
  if(!Dnew&&code!==old){if(!/^[A-Z0-9][A-Z0-9._-]*$/.test(code)){toast('Código inválido: usa letras, números y guiones');return}if(S.poev[code]){toast('Ya existe un documento '+code);return}}
  const data={...D};delete data.codigo;delete data.codigoNuevo;data.actualizado=today();
  if(!Dnew&&data.estado==='En revisión'){data.estado='Borrador';data.cambios=[...(data.cambios||[]),{v:data.version||0,fecha:today(),desc:'Editado durante la revisión: vuelve a borrador',resp:yo()||G().elab}]}
  if(!Dnew&&code!==old)data.cambios=[...(data.cambios||[]),{v:data.version||0,fecha:today(),desc:'Código cambiado de '+old+' a '+code,resp:yo()||G().elab}];
  const b=document.querySelectorAll('[data-act=guardar]');b.forEach(x=>x.disabled=true);
  const ok=!Dnew&&code!==old?await renameDoc(old,code,data):await write('poev/'+code,data,false,Dnew?{}:{base:Dbase,onConflict:e=>conflicto(e,code,data)});
  if(ok){edClear();Ddirty=false;toast('Guardado '+code);closeModal();D=null;if(Dnew)EVT('doc_nuevo',{codigo:code,...data});location.hash='poev-'+code.toLowerCase();render()}else b.forEach(x=>x.disabled=false);
}
/* renombrar un documento y llevar sus referencias al código nuevo */
async function renameDoc(old,neu,data){
  const p0=S.poev[old]||{};
  if(!isAdmin&&((+p0.version||0)>0||p0.vigente)){toast('Solo el administrador puede cambiar el código de un documento que ya tiene versiones aprobadas');return false}
  if(!await write('poev/'+neu,data,false,isAdmin?{restore:true}:undefined))return false;
  if(isAdmin)try{const v=await db.collection('poev/'+old+'/versiones').get();for(const d of v.docs){await write(`poev/${neu}/versiones/${d.id}`,d.data(),false,{restore:true});await del(`poev/${old}/versiones/${d.id}`)}}catch(e){console.error(e)}
  const mv=o=>{if(o&&Object.prototype.hasOwnProperty.call(o,old)){const n={...o};n[neu]=n[old];delete n[old];return n}};
  for(const [pid,x] of Object.entries(S.personas)){const upd={},nv=mv(x.niveles),vv=mv(x.nivV);if(nv)upd.niveles=nv;if(vv)upd.nivV=vv;['estacion','limpieza','estacion2'].forEach(k=>{if(x[k]===old)upd[k]=neu});if(Object.keys(upd).length)await write('personas/'+pid,{...x,...upd})}
  for(const [id,r] of Object.entries(S.capac))if(r.poev===old)await write('capac/'+id,{...r,poev:neu});
  EVT('doc_renombrado',{old,neu});
  await del('poev/'+old);return true}

/* ---------- photo capture + annotate ---------- */
let PH=null;
function pickPhoto(target){
  const f=document.createElement('input');f.type='file';f.accept='image/*';
  f.onchange=()=>{const file=f.files[0];if(!file)return;const u=URL.createObjectURL(file),im=new Image();im.onload=()=>{PH={im,circles:[],target,u};annotate()};im.onerror=()=>toast('No se pudo leer la imagen');im.src=u};f.click();
}
function annotate(){
  modal('Marca lo importante','<p class="sm">Toca la foto para poner un círculo rojo donde hay que mirar (opcional).</p><canvas class="an" id="cv"></canvas><div class="row" style="margin-top:10px"><button data-act="ph-undo">Deshacer círculo</button><button class="p" data-act="ph-ok">Usar foto</button></div><p class="sm mut" id="phs"></p>','','#modal2');
  const c=$('#cv'),im=PH.im,sc=Math.min(1,1600/Math.max(im.width,im.height));c.width=Math.round(im.width*sc);c.height=Math.round(im.height*sc);drawPh();
  c.addEventListener('pointerdown',ev=>{const r=c.getBoundingClientRect();PH.circles.push([(ev.clientX-r.left)/r.width*c.width,(ev.clientY-r.top)/r.height*c.height]);drawPh()});
}
function drawPh(){const c=$('#cv');if(!c)return;const x=c.getContext('2d');x.drawImage(PH.im,0,0,c.width,c.height);const R=Math.max(c.width,c.height)*.07;x.lineWidth=Math.max(5,R*.14);x.strokeStyle='#e10600';PH.circles.forEach(([a,b])=>{x.beginPath();x.arc(a,b,R,0,7);x.stroke()})}
async function savePhoto(){
  const c=$('#cv');$('#phs').textContent='Subiendo foto…';document.querySelectorAll('[data-act=ph-ok]').forEach(b=>b.disabled=true);
  c.toBlob(async blob=>{try{const r=await assets.upload(blob);sync();if(PH.target==='diag')D.diagrama=r.id;else if(/^ax/.test(PH.target))D.anexos[+PH.target.slice(2)].foto=r.id;else D.pasos[+PH.target].foto=r.id;URL.revokeObjectURL(PH.u);PH=null;closeModal('#modal2');Ddirty=true;drawEditor();toast('Foto lista. Recuerda Guardar.')}catch(e){$('#phs').textContent='No se pudo subir: '+(e&&e.message||e);document.querySelectorAll('[data-act=ph-ok]').forEach(b=>b.disabled=false)}},'image/jpeg',.82);
}

/* ---------- workflow ---------- */
function flujo(code,to){
  const p=S.poev[code],f=p.firmas||{};
  if(to==='Aprobado'){
    const q=calidad({...p,codigo:code});
    if(!q.ok){modal('Todavía no se puede aprobar',`<p>${h(code)} sigue como borrador. Según el estándar, no se aprueba con información crítica pendiente.</p><ul><li><b class="pc">${q.pend}</b> datos ${h(PC)} o ${h(CT)}</li><li><b class="pc">${q.sinFuente.length}</b> datos técnicos sin fuente</li><li><b class="pc">${q.noAut.length}</b> datos observados en planta o sin clasificar</li><li><b class="pc">${q.vacias.length}</b> secciones vacías</li>${q.alertas.length?`<li><b class="pc">Revisar:</b> ${q.alertas.map(h).join(' ')}</li>`:''}</ul><p class="sm">El detalle está en el panel “Qué falta para poder aprobarlo”.</p><p><button data-act="cerrar" data-m="#modal">Entendido</button></p>`);return}
  }
  const extra=to==='En revisión'?`<label>Validó en terreno (operador)</label><input id="fv" value="${h((f.valido||{}).n)}" placeholder="Nombre del operador"><label>Revisor (supervisor / calidad)</label><input id="fs" value="${h((f.reviso||{}).n||EMP().revN)}" placeholder="Nombre del revisor"><label>Fecha de envío</label><input id="ff" type="date" value="${today()}">`:to==='Aprobado'?`<label>Revisó (supervisor / calidad)</label><input id="fs" value="${h((f.reviso||{}).n||EMP().revN)}"><label>Aprobó (nombre y cargo que se imprimen)</label><input id="fn" value="${h((f.aprobo||{}).n||EMP().aprobN)}"><label>Fecha de aprobación</label><input id="ff" type="date" value="${today()}"><p class="rec">🔏 Al confirmar se registra la <b>firma electrónica</b> de tu usuario (<b>${h(ME.name)}</b>) con la fecha y hora del servidor. La versión aprobada queda archivada y no se puede modificar; para cambiarla hay que crear una versión nueva.</p>`:to==='Obsoleto'?`<p class="rec">Se registrará que <b>${h(ME.name)}</b> retiró el documento, con fecha y hora. Deja de estar vigente para capacitación y fichas.</p>`:'';
  modal(to==='Obsoleto'?'Dejar obsoleto':to==='Borrador'?'Devolver a borrador':'Cambiar a '+to,`<p>${h(code)} · ${h(p.titulo)}</p>${extra}<label>Comentario para el control de modificaciones</label><input id="fc" value="${h(to==='En revisión'?'Enviado a revisión':to==='Aprobado'?'Aprobado por personal autorizado':to==='Obsoleto'?'Retirado de uso':'')}"><label>Responsable</label><input id="fr" value="${h(yo())}"><p><button class="p" data-act="flujo-ok" data-to="${h(to)}" data-c="${h(code)}">Confirmar</button></p>`);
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
/* Word (.docx) armado a mano con JSZip */
const NS='xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"';
const XM=s=>String(s??'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const wrun=(t,o={})=>`<w:r><w:rPr>${o.b?'<w:b/>':''}${o.i?'<w:i/>':''}${o.c?`<w:color w:val="${o.c}"/>`:''}${o.sz?`<w:sz w:val="${o.sz}"/>`:''}</w:rPr><w:t xml:space="preserve">${XM(t)}</w:t></w:r>`;
const wruns=(t,o={})=>String(t??'').split(/(\[PENDIENTE DE VALIDACIÓN\]|\[CONTRADICCIÓN\])/).map(seg=>!seg?'':/^\[(PENDIENTE|CONTRADICCI)/.test(seg)?wrun(seg,{...o,b:1,c:'D62839'}):wrun(seg,o)).join('');
const wpar=(t,o={})=>`<w:p><w:pPr>${o.st?`<w:pStyle w:val="${o.st}"/>`:''}${o.jc?`<w:jc w:val="${o.jc}"/>`:''}</w:pPr>${String(t??'').split('\n').map((l,i)=>(i?'<w:r><w:br/></w:r>':'')+wruns(l,o)).join('')}</w:p>`;
async function docxBlob(p){
  const B=model(p),zip=new JSZip(),ids=new Set(),info={},xb={},E=EMP();let n=0,did=0;if(E.logo)ids.add(E.logo);
  for(const [k,b] of B.entries())if(b.t==='svg'&&window.FLOW){try{const bl=await FLOW.png(b.x);if(bl){b.t='img';b.id='svg'+k;xb[b.id]=bl}}catch(e){}}
  B.forEach(b=>{if(b.t==='img')ids.add(b.id);if(b.t==='tbl')b.rows.forEach(r=>r.forEach(c=>{if(c&&c.img)ids.add(c.img)}))});
  await Promise.all([...ids].map(async id=>{try{let bl=xb[id];if(!bl){const r=await fetch(img(id));if(!r.ok)return;bl=await r.blob()}const url=URL.createObjectURL(bl);const dim=await new Promise(res=>{const im=new Image();im.onload=()=>res([im.naturalWidth,im.naturalHeight]);im.onerror=()=>res(null);im.src=url});URL.revokeObjectURL(url);if(!dim)return;const k=++n,ext=/png/.test(bl.type)?'png':'jpeg';zip.file('word/media/image'+k+'.'+ext,bl);info[id]={rid:'rIdImg'+k,name:'image'+k+'.'+ext,w:dim[0],h:dim[1]}}catch(e){}}));
  const pic=(id,wcm)=>{const i=info[id];if(!i)return null;const cx=Math.round(wcm*360000),cy=Math.round(cx*i.h/i.w);did++;return`<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${did}" name="Foto ${did}"/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${did}" name="${i.name}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${i.rid}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`};
  const picP=(id,wcm)=>{const r=pic(id,wcm);return r?`<w:p>${r}</w:p>`:wpar('[Espacio para fotografía]',{sz:18,c:'888888'})};
  const cell=(c,w,head)=>c&&c.img?picP(c.img,Math.min(w/567-0.5,6)):wpar(String(c??'')||(head?'':'')||'',{sz:18,b:head,c:head?'FFFFFF':''});
  const W=9900,wtbl=(head,rows,wt,hdrFill)=>{if(!rows.length)return'';const ww=wt||head.map(()=>1),sum=ww.reduce((a,c)=>a+c,0),ws=ww.map(x=>Math.round(x/sum*W));
    const tr=(cs,hd)=>`<w:tr>${hd?'<w:trPr><w:tblHeader/></w:trPr>':''}${cs.map((c,i)=>`<w:tc><w:tcPr><w:tcW w:w="${ws[i]}" w:type="dxa"/>${hd?`<w:shd w:val="clear" w:color="auto" w:fill="${hdrFill||'1D2A33'}"/>`:''}</w:tcPr>${cell(c,ws[i],hd)}</w:tc>`).join('')}</w:tr>`;
    return`<w:tbl><w:tblPr><w:tblW w:w="${W}" w:type="dxa"/><w:tblBorders>${['top','left','bottom','right','insideH','insideV'].map(s=>`<w:${s} w:val="single" w:sz="4" w:space="0" w:color="BBBBBB"/>`).join('')}</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:top w:w="40" w:type="dxa"/><w:left w:w="80" w:type="dxa"/><w:bottom w:w="40" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${ws.map(w=>`<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>${tr(head,1)}${rows.map(r=>tr(r,0)).join('')}</w:tbl><w:p/>`};
  const pb='<w:p><w:r><w:br w:type="page"/></w:r></w:p>',est=p.estado||'Borrador',bor=est!=='Aprobado';
  const secTitles=B.filter(b=>b.t==='h').map(b=>b.x);
  const body=[];
  /* portada con espacio para logo */
  const logoR=E.logo?pic(E.logo,4.5):null;
  if(logoR)body.push(`<w:p>${logoR}</w:p>`);else body.push(`<w:tbl><w:tblPr><w:tblW w:w="4200" w:type="dxa"/><w:tblBorders>${['top','left','bottom','right'].map(s=>`<w:${s} w:val="dashed" w:sz="6" w:space="0" w:color="999999"/>`).join('')}</w:tblBorders></w:tblPr><w:tblGrid><w:gridCol w:w="4200"/></w:tblGrid><w:tr><w:trPr><w:trHeight w:val="1300" w:hRule="atLeast"/></w:trPr><w:tc><w:tcPr><w:tcW w:w="4200" w:type="dxa"/><w:vAlign w:val="center"/></w:tcPr>${wpar('[Espacio para el logo de la empresa]',{jc:'center',sz:18,c:'888888'})}</w:tc></w:tr></w:tbl>`);
  body.push(wpar(E.nombre+(E.planta?' · '+E.planta:''),{sz:26,c:'5B6873'}));body.push(wpar(tipoNom(tipoDe(p)),{sz:28,b:1}));body.push(wpar(p.titulo,{st:'Title'}));
  body.push(wpar(`Código ${p.codigo} · Versión v${p.version||0} · ${est}`,{sz:26}));body.push(wpar(`Última actualización: ${fmtD(p.actualizado)}`,{sz:22}));
  {const F2=p.firmas||{};body.push(wpar('',{}));body.push(wtbl(['','Nombre','Cargo','Fecha','Firma'],[['Elaboró','elaboro'],['Revisó','reviso'],['Aprobó','aprobo']].map(([l,k])=>[l,(F2[k]||{}).n||'',(F2[k]||{}).c||'',fmtD((F2[k]||{}).f),'']),[2,3,3,2,2]))}
  if(bor)body.push(wpar(est==='Obsoleto'?'OBSOLETO · no usar, solo referencia':'BORRADOR · no vigente hasta su revisión y aprobación por personal autorizado',{b:1,c:'D62839',sz:26}));
  body.push(pb);
  body.push(wpar('Índice',{b:1,sz:32}));
  body.push(`<w:p><w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> TOC \\o "1-1" \\h \\z \\u </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r>${secTitles.map((t,i)=>(i?'<w:r><w:br/></w:r>':'')+wrun(t)).join('')}<w:r><w:fldChar w:fldCharType="end"/></w:r></w:p>`);
  body.push(wpar('Si el índice no muestra números de página, haz clic derecho sobre él y elige “Actualizar campo”.',{i:1,sz:18,c:'888888'}));body.push(pb);
  B.forEach(b=>{if(b.t==='h')body.push(wpar(b.x,{st:'Heading1'}));else if(b.t==='h2')body.push(wpar(b.x,{st:'Heading2'}));else if(b.t==='meta')body.push(wpar(b.x,{i:1,c:'5B6873',sz:18}));else if(b.t==='p')body.push(wpar(b.x));else if(b.t==='img')body.push(picP(b.id,15));else if(b.t==='svg')body.push(wpar('[Diagrama de flujo: ver versión web]'));else body.push(wtbl(b.head,b.rows,b.w))});
  const sect=`<w:sectPr><w:headerReference w:type="default" r:id="rIdH"/><w:footerReference w:type="default" r:id="rIdF"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1500" w:right="1000" w:bottom="1100" w:left="1000" w:header="500" w:footer="500" w:gutter="0"/></w:sectPr>`;
  zip.file('word/document.xml',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ${NS}><w:body>${body.join('')}${sect}</w:body></w:document>`);
  const hc=(t,w,o)=>`<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/><w:vAlign w:val="center"/></w:tcPr>${wpar(t,o)}</w:tc>`;
  zip.file('word/header1.xml',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:hdr ${NS}><w:tbl><w:tblPr><w:tblW w:w="9900" w:type="dxa"/><w:tblBorders>${['top','left','bottom','right','insideH','insideV'].map(s=>`<w:${s} w:val="single" w:sz="4" w:space="0" w:color="999999"/>`).join('')}</w:tblBorders><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid><w:gridCol w:w="1900"/><w:gridCol w:w="5900"/><w:gridCol w:w="2100"/></w:tblGrid><w:tr><w:trPr><w:trHeight w:val="700" w:hRule="atLeast"/></w:trPr>${E.logo&&info[E.logo]?`<w:tc><w:tcPr><w:tcW w:w="1900" w:type="dxa"/><w:vAlign w:val="center"/></w:tcPr><w:p><w:pPr><w:jc w:val="center"/></w:pPr>${pic(E.logo,2.6)}</w:p></w:tc>`:hc('[Logo]',1900,{jc:'center',sz:16,c:'888888'})}${hc(E.nombre+' · '+tipoNom(tipoDe(p))+'\n'+p.titulo,5900,{sz:18,b:1})}${hc(p.codigo+'\nv'+(p.version||0)+' · '+est,2100,{sz:16})}</w:tr></w:tbl>${bor?wpar(est==='Obsoleto'?'OBSOLETO':'BORRADOR · no vigente hasta su revisión y aprobación',{b:1,c:'D62839',sz:16,jc:'center'}):'<w:p/>'}</w:hdr>`);
  zip.file('word/footer1.xml',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:ftr ${NS}><w:p><w:pPr><w:jc w:val="center"/></w:pPr>${wrun('Página ',{sz:18})}<w:fldSimple w:instr=" PAGE "><w:r><w:rPr><w:sz w:val="18"/></w:rPr><w:t>1</w:t></w:r></w:fldSimple>${wrun(' de ',{sz:18})}<w:fldSimple w:instr=" NUMPAGES "><w:r><w:rPr><w:sz w:val="18"/></w:rPr><w:t>1</w:t></w:r></w:fldSimple></w:p>${wpar(E.pie,{jc:'center',sz:14,c:'888888'})}</w:ftr>`);
  if(E.logo&&info[E.logo])zip.file('word/_rels/header1.xml.rels',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="${info[E.logo].rid}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${info[E.logo].name}"/></Relationships>`);
  zip.file('word/styles.xml',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/><w:sz w:val="21"/><w:lang w:val="es-CL"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="80" w:line="259" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style><w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:before="240" w:after="240"/></w:pPr><w:rPr><w:b/><w:sz w:val="48"/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:before="320" w:after="100"/><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:b/><w:color w:val="1D2A33"/><w:sz w:val="28"/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:before="200" w:after="80"/><w:outlineLvl w:val="1"/></w:pPr><w:rPr><w:b/><w:color w:val="1D2A33"/><w:sz w:val="24"/></w:rPr></w:style></w:styles>`);
  zip.file('word/settings.xml',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:settings xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:updateFields w:val="true"/></w:settings>`);
  const R='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  zip.file('word/_rels/document.xml.rels',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdSt" Type="${R}/styles" Target="styles.xml"/><Relationship Id="rIdSe" Type="${R}/settings" Target="settings.xml"/><Relationship Id="rIdH" Type="${R}/header" Target="header1.xml"/><Relationship Id="rIdF" Type="${R}/footer" Target="footer1.xml"/>${Object.values(info).map(i=>`<Relationship Id="${i.rid}" Type="${R}/image" Target="media/${i.name}"/>`).join('')}</Relationships>`);
  zip.file('_rels/.rels',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="word/document.xml"/></Relationships>`);
  const WM='application/vnd.openxmlformats-officedocument.wordprocessingml.';
  zip.file('[Content_Types].xml',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpeg" ContentType="image/jpeg"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="${WM}document.main+xml"/><Override PartName="/word/styles.xml" ContentType="${WM}styles+xml"/><Override PartName="/word/settings.xml" ContentType="${WM}settings+xml"/><Override PartName="/word/header1.xml" ContentType="${WM}header+xml"/><Override PartName="/word/footer1.xml" ContentType="${WM}footer+xml"/></Types>`);
  return zip.generateAsync({type:'blob',mimeType:WM+'document'});
}
async function descargarDocx(code){
  const p={...S.poev[code],codigo:code};toast('Armando el Word…');
  try{const blob=await docxBlob(p);await dl.save({filename:code+'_v'+(p.version||0)+(p.estado==='Aprobado'?'':'_BORRADOR')+'.docx',data:blob});toast('Word descargado')}catch(e){if(!e||e.code!=='declined')toast('No se pudo armar el Word: '+(e&&e.message||e))}
}

/* ---------- PRODUCTOS ---------- */
function vQuesos(){
  const Q=quesos(),QF=qf();
  return`<p class="sm"><a href="#procesos">← Procesos</a></p><div class="row" style="justify-content:space-between"><h1>Tipos de producto</h1><div class="row">${canW?'<button class="p" data-act="queso">+ Agregar producto</button>':''}<a href="#ajustes" data-cfg="campos-queso"><button>Cambiar parámetros (filas)</button></a></div></div>
  <p class="mut">Matriz de parámetros por variedad. Las filas se cambian en Configuración → Campos. Lo vacío está <span class="pc">${h(PC)}</span>. Cada producto puede tener su propio flujo de etapas (se usa en Diagramas).</p>
  ${Q.length?`<div class="scroll"><table><thead><tr><th>Parámetro</th>${Q.map(q=>`<th>${canW?`<a href="#quesos" data-act="queso" data-id="${h(q.id)}">${h(q.nombre)} ✎</a>`:h(q.nombre)}<div class="sm">${h(q.id)}</div></th>`).join('')}</tr></thead>
  <tbody>${QF.map(f=>`<tr><th>${h(f.l)}${f.e?`<div class="sm mut">${h(f.e)}</div>`:''}</th>${Q.map(q=>`<td>${q[f.k]!==''&&q[f.k]!=null?pc(fieldShow(f,q[f.k])):'<span class="pc sm">'+h(PC)+'</span>'}</td>`).join('')}</tr>`).join('')}
  <tr><th>Etapas de su flujo</th>${Q.map(q=>`<td class="sm">${(q.etapas||[]).length?(q.etapas||[]).map(h).join(' → '):'<span class="mut">Todas las principales</span>'}</td>`).join('')}</tr>
  <tr><th>Documentos asociados</th>${Q.map(q=>`<td>${activos().filter(p=>(p.quesos||[]).includes(q.id)).map(p=>`<a href="#poev-${h(p.codigo.toLowerCase())}">${h(p.codigo)}</a>`).join('<br>')||'–'}</td>`).join('')}</tr></tbody></table></div>`:'<div class="empty">Sin tipos de producto. Agrega el primero.</div>'}`;
}
function quesoForm(id){const q=id?S.quesos[id]:{},et=etapas(),sel=q.etapas||[];
  modal(id?'Editar '+(q.nombre||id):'Nuevo tipo de producto',`<div class="row" style="flex-wrap:nowrap"><div style="flex:1"><label for="qc">Código (2 a 6 letras/números)</label><input id="qc" value="${h(id||'')}" maxlength="6" style="text-transform:uppercase"></div><div style="flex:3"><label for="qn">Nombre</label><input id="qn" value="${h(q.nombre)}"></div><div style="flex:1"><label for="qo">Orden</label><input id="qo" type="number" value="${h(q.orden||Object.keys(S.quesos).length+1)}"></div></div>
  ${id?'<p class="sm mut">Si cambias el código, se actualizan los documentos y fuentes que lo usan.</p>':''}
  ${qf().map(f=>fieldInput(f,q[f.k],'q_')).join('')}
  <fieldset><legend>Etapas por las que pasa este producto (en orden)</legend><p class="sm mut">Deja todo sin marcar si pasa por todas las etapas principales. Se usa para dibujar su diagrama de flujo.</p><div class="row">${et.map(e=>`<label class="ck"><input type="checkbox" data-qe="${h(e.id)}" ${sel.includes(e.id)?'checked':''}> ${h(e.id+' · '+e.nombre)}</label>`).join('')}</div></fieldset>
  <p class="row"><button class="p" data-act="queso-ok" data-id="${h(id||'')}">Guardar</button>${id?`<button class="x" data-act="queso-del" data-id="${h(id)}">Borrar</button>`:''}</p>`)}
async function quesoOk(id){const c=val('qc').toUpperCase();if(!/^[A-Z0-9]{2,6}$/.test(c)){toast('Código de 2 a 6 letras o números');return}if(!val('qn')){toast('Falta el nombre');return}
  if(c!==id&&S.quesos[c]){toast('Ya existe el código '+c);return}
  const d={...(S.quesos[id||c]||{}),nombre:val('qn'),orden:+val('qo')||Object.keys(S.quesos).length+1};qf().forEach(f=>d[f.k]=fieldVal(f,'q_'));
  const ord=etapas().map(e=>e.id);d.etapas=[...document.querySelectorAll('[data-qe]')].filter(e=>e.checked).map(e=>e.dataset.qe).sort((a,b)=>ord.indexOf(a)-ord.indexOf(b));
  if(!await write('quesos/'+c,d))return;
  if(id&&c!==id){for(const [pc2,p] of Object.entries(S.poev))if((p.quesos||[]).includes(id)){const pq=(p.pq||[]).map(r=>{const v={...(r.v||{})};if(id in v){v[c]=v[id];delete v[id]}return{...r,v}});await write('poev/'+pc2,{quesos:p.quesos.map(x=>x===id?c:x),pq},true)}
    for(const [fid,f] of Object.entries(S.fuentes))if(f.quesos===id)await write('fuentes/'+fid,{quesos:c},true);
    await del('quesos/'+id)}
  closeModal();toast('Guardado')}

/* ---------- CAPACITACIÓN ---------- */
function habilitado(x){const n=N3,i0=(ind()[0]||[])[0];return x.estacion&&lv(x,x.estacion)>=n&&(!i0||lv(x,i0)>=n)?(!x.limpieza||lv(x,x.limpieza)>=n):false}
function mxCols(){return[...ind().map(([c,n])=>({codigo:c,titulo:n,ind:1})),...activos().filter(p=>(!T.mxEtapa||p.etapa===T.mxEtapa)&&(!T.mxNL||p.nuevaLinea))]}
function vCap(){
  const tabs=[['matriz','Matriz'],['personas','Personas'],['registro','Registro'],['induccion','Inducción'],['niveles','Niveles y método']];
  const t=T.capTab;let b='';
  if(t==='matriz')b=matrizHTML();else if(t==='personas')b=personasHTML();else if(t==='registro')b=registroHTML();else if(t==='induccion')b=inducHTML();else b=nivelesHTML();
  return`<div class="row" style="justify-content:space-between"><h1>Capacitación</h1>${canW?'<button class="p" data-act="persona">+ Persona</button>':''}</div>
  <div class="subtabs">${tabs.map(([k,l])=>`<button class="${k===t?'on':''}" data-act="ctab" data-t="${k}">${l}</button>`).join('')}</div>${b}`;
}
function matrizHTML(){
  const P=personas(),C=mxCols(),TU=turnos();
  if(!P.length)return'<div class="empty">Aún no hay personas. Agrega al personal de la nueva línea con “+ Persona”.</div>';
  const cov=(c,t)=>P.filter(x=>(x.turno||'Sin turno')===t&&lv(x,c)>=3).length;
  return`<div class="row"><select id="mxe" style="width:auto"><option value="">Todas las etapas</option>${etapas().map(e=>`<option value="${h(e.id)}" ${T.mxEtapa===e.id?'selected':''}>${h(e.id+' · '+e.nombre)}</option>`).join('')}</select><label class="ck" style="margin:0"><input type="checkbox" id="mxnl" ${T.mxNL?'checked':''}> Solo nueva línea</label>${dl?'<button class="sm" data-act="csv">Descargar CSV</button>':''}</div>
  <p class="sm mut">0 no capacitado · 1 inducción/demostración · 2 práctica supervisada · 3 opera solo · 4 instructor. ↻ = capacitado en una versión anterior del documento: explicar los cambios y volver a registrar el nivel. Meta: ${G().meta} personas con nivel ≥3 por POEV y por turno.</p>
  <div class="scroll"><table class="mx"><thead><tr><th>Nombre</th><th>Turno</th><th>Estación</th>${C.map(c=>`<th title="${h(c.titulo)}">${c.ind?h(c.codigo):`<a href="#poev-${h(c.codigo.toLowerCase())}">${h(c.codigo.replace('POEV-',''))}</a>`}</th>`).join('')}<th>≥3</th><th>%</th></tr></thead>
  <tbody>${P.map(x=>{const n=C.filter(c=>lv(x,c.codigo)>=3).length;return`<tr><td><a href="#persona-${h(x.id)}">${h(x.nombre)}</a>${habilitado(x)?' <span class="good" title="Habilitado para operar solo">✔</span>':''}</td><td>${h(x.turno)}</td><td>${h((x.estacion||'').replace('POEV-',''))}</td>${C.map(c=>{const l=lv(x,c.codigo),old=!c.ind&&desact(x,c.codigo);return`<td class="lv${l}">${canW?`<select data-lv="${h(c.codigo)}" data-p="${h(x.id)}" class="lv${l}" aria-label="Nivel ${h(x.nombre)} ${h(c.codigo)}">${[0,1,2,3,4].map(v=>`<option ${v===l?'selected':''}>${v}</option>`).join('')}</select>`:l}${old?'↻':''}</td>`}).join('')}<td><b>${n}</b></td><td>${Math.round(n/(C.length||1)*100)}%</td></tr>`}).join('')}</tbody>
  <tfoot>${TU.map(t=>`<tr><th colspan="3">Turno ${h(t)}: personas nivel ≥3</th>${C.map(c=>{const v=cov(c.codigo,t);return`<td class="${v<G().meta?'bad':'good'}">${v}</td>`}).join('')}<td></td><td></td></tr>`).join('')}
  <tr><th colspan="3">Instructores (nivel 4)</th>${C.map(c=>`<td>${P.filter(x=>lv(x,c.codigo)>=4).length}</td>`).join('')}<td></td><td></td></tr></tfoot></table></div>`;
}
async function setLevel(pid,code,n){const x=S.personas[pid];if(!x)return;const nv={...(x.niveles||{}),[code]:n},vv={...(x.nivV||{})};if(S.poev[code])vv[code]=verCap(S.poev[code]);
  if(await write('personas/'+pid,{niveles:nv,nivV:vv},true))toast(`${x.nombre}: nivel ${n} en ${code}`)}
function personasHTML(){const P=personas();if(!P.length)return'<div class="empty">Sin personas todavía.</div>';
  const PF=pfields();return tbl(['Nombre','Cargo','Turno','Estación','Ingreso',...PF.map(f=>f.l),'Estado'],P.map(x=>[`<a href="#persona-${h(x.id)}">${h(x.nombre)}</a>`,h(x.cargo),h(x.turno),h(x.estacion),fmtD(x.fechaIngreso),...PF.map(f=>h(fieldShow(f,(x.extra||{})[f.k]))),habilitado(x)?'<span class="good">Habilitado</span>':'En entrenamiento']))}
function registroHTML(){const R=Object.entries(S.capac).map(([id,r])=>({id,...r})).sort((a,b)=>(b.fecha||'').localeCompare(a.fecha||''));
  if(!R.length)return'<div class="empty">Sin registros. Se crean al evaluar o al registrar una capacitación desde un POEV o una persona.</div>';
  return tbl(['Fecha','Trabajador','POEV','Versión','Instructor','Tipo','Horas','Nota','★/⚠ OK','Resultado','Nivel',''],R.map(r=>[fmtD(r.fecha),S.personas[r.persona]?`<a href="#persona-${h(r.persona)}">${h(S.personas[r.persona].nombre)}</a>`:'–',h(r.poev),h(r.version),h(r.instructor),h(r.tipo),h(r.horas),r.nota!=null&&r.nota!==''?h(r.nota)+'%':'',h(r.pasosOK),r.resultado==='Aprobado'?'<span class="good">Aprobado</span>':h(r.resultado),h(r.nivel),canW?`<button class="sm" data-act="capac-ed" data-id="${h(r.id)}">Editar</button>`:'']))}
function capacForm(id){const r=S.capac[id];if(!r)return;const FF=[['fecha','Fecha','date'],['poev','POEV o inducción'],['version','Versión'],['instructor','Instructor / evaluador'],['tipo','Tipo'],['horas','Horas','num'],['nota','Nota (%)','num'],['pasosOK','Pasos ★/⚠ OK (sí/no)'],['resultado','Resultado'],['nivel','Nivel alcanzado','num'],['obs','Observaciones','ta']];
  modal('Editar registro de capacitación',`<label for="cr_p">Trabajador</label><select id="cr_p">${Object.entries(S.personas).map(([pid,x])=>`<option value="${h(pid)}" ${pid===r.persona?'selected':''}>${h(x.nombre)}</option>`).join('')}</select>${FF.map(([k,l,t])=>fieldInput({k,l,t},r[k],'cr_')).join('')}<p class="sm mut">Corregir el registro no cambia el nivel de la matriz: si hace falta, cámbialo en la matriz.</p><p class="row"><button class="p" data-act="capac-ok" data-id="${h(id)}">Guardar</button><button class="x" data-act="capac-del" data-id="${h(id)}">Borrar registro</button></p>`)}
async function capacOk(id){const r={...S.capac[id],persona:val('cr_p')};['fecha','poev','version','instructor','tipo','horas','nota','pasosOK','resultado','nivel','obs'].forEach(k=>r[k]=val('cr_'+k));if(await write('capac/'+id,r)){closeModal();toast('Registro corregido')}}
function indSecs(){return(S.config.induccion||{}).secciones||[]}
function inducHTML(){const sc=indSecs();return`<p>Checklist del día 1, antes de entrar a la estación. Se marca por persona en su ficha.</p>${sc.map(s=>`<h3>${h(s.t)}</h3><ul>${s.items.map(i=>'<li>'+h(i)+'</li>').join('')}</ul>`).join('')||'<p class="mut">Sin checklist cargado.</p>'}`}
function nivelesHTML(){return`<h3>Niveles de competencia</h3>${tbl(['Nivel','Significado','Puede operar solo'],niv().map((n,i)=>[String(i),h(n),i>=N3?'Sí':'No']))}
<h3>Método de enseñanza en la estación</h3><ol><li><b>Preparar:</b> explicar para qué sirve la operación, mostrar la ficha rápida y el EPP.</li><li><b>Mostrar:</b> el instructor hace la operación completa diciendo cada paso, el punto clave y por qué.</li><li><b>Practicar:</b> la persona nueva la hace explicando cada paso; se repite hasta que salga bien 3 veces seguidas.</li><li><b>Verificar:</b> opera con supervisión cercana y luego se aplica la evaluación del POEV.</li></ol>
<p><b>Criterio de aprobación:</b> ${G().notaMin} % o más en preguntas y 100 % de los pasos ★ y ⚠ bien hechos.</p><p><b>Regla de seguridad:</b> nadie opera solo una estación sin nivel 3 en el POEV de esa estación, en su POEV de limpieza y en la inducción de seguridad.</p>`}
function vPersona(id){
  const x=S.personas[id];if(!x)return'<p>Persona no encontrada. <a href="#capacitacion">Volver</a></p>';const X={id,...x};
  const est=x.estacion,lim=x.limpieza,e2=x.estacion2,d0=x.fechaIngreso;
  const rows=[['Día 1 (mañana)',fmtD(d0),'Inducción: empresa, seguridad, BPM, recorrido, flujo leche → producto','Nivel 1 en IND-SEG e IND-BPM',lv(X,'IND-SEG')>=1&&lv(X,'IND-BPM')>=1],
   ['Día 1 (tarde)',fmtD(d0),'Ficha rápida y demostración en '+(est||'la estación'),'Nivel 1 en estación',est&&lv(X,est)>=1],
   ['Días 2–3',d0?fmtD(addBiz(d0,1))+' a '+fmtD(addBiz(d0,2)):'','Práctica supervisada en la estación y en su limpieza'+(lim?' ('+lim+')':''),'Nivel 2',est&&lv(X,est)>=2&&(!lim||lv(X,lim)>=2)],
   ['Días 4–5',d0?fmtD(addBiz(d0,3))+' a '+fmtD(addBiz(d0,4)):'','Evaluación del POEV de la estación y de limpieza','Nivel 3: opera solo',est&&lv(X,est)>=3&&(!lim||lv(X,lim)>=3)],
   ['Semana 2',d0?fmtD(addBiz(d0,5))+' a '+fmtD(addBiz(d0,9)):'','Segunda estación (polivalencia)'+(e2?': '+e2:''),'Nivel 3 en 2 estaciones',e2&&lv(X,e2)>=3],
   ['Mes 1','','Revisión de la matriz con la jefatura; candidatos a instructor','Nivel 4',est&&lv(X,est)>=4]];
  const sc=indSecs(),ind=x.induccion||{};let tot=0,done=0;
  const indH=sc.map((s,si)=>`<h3>${h(s.t)}</h3>${s.items.map((it,ii)=>{const k='s'+si+'i'+ii;tot++;if(ind[k])done++;return`<label class="ck"><input type="checkbox" data-ind="${k}" data-p="${h(id)}" ${ind[k]?'checked':''} ${canW?'':'disabled'}> ${h(it)} ${ind[k]?'<span class="sm mut">'+fmtD(ind[k])+'</span>':''}</label>`}).join('')}`).join('');
  const R=Object.entries(S.capac).filter(([,r])=>r.persona===id).map(([,r])=>r).sort((a,b)=>(b.fecha||'').localeCompare(a.fecha||''));
  const lvls=Object.entries(x.niveles||{}).filter(([,v])=>v>0);
  return`<p class="sm"><a href="#capacitacion">← Capacitación</a></p><div class="row" style="justify-content:space-between"><div><h1>${h(x.nombre)}</h1><p class="mut" style="margin:0">${h(x.cargo)} · Turno ${h(x.turno)} · Ingreso ${fmtD(d0)}${x.instructor?' · Instructor: '+h(x.instructor):''}${pfields().map(f=>(x.extra||{})[f.k]!=null&&(x.extra||{})[f.k]!==''?' · '+h(f.l)+': '+h(fieldShow(f,x.extra[f.k])):'').join('')}</p></div><div class="row">${habilitado(X)?'<span class="chip st-Aprobado">Habilitado para operar solo</span>':'<span class="chip st-Borrador">En entrenamiento</span>'}${canW?`<button data-act="persona" data-id="${h(id)}">Editar</button><button data-act="registrar" data-p="${h(id)}">Registrar capacitación</button>`:''}</div></div>
  <section><h2>Plan de entrenamiento</h2>${est?'':'<p class="warn">Asigna una estación principal para armar el plan.</p>'}${tbl(['Cuándo','Fecha','Qué','Meta','Estado'],rows.map(r=>[r[0],r[1],h(r[2]),r[3],r[4]?'<span class="good">✔ Cumplido</span>':'<span class="mut">Pendiente</span>']))}</section>
  <section><h2>Niveles actuales</h2>${lvls.length?tbl(['POEV','Nivel'],lvls.map(([c,v])=>[S.poev[c]?`<a href="#poev-${h(c.toLowerCase())}">${h(c)}</a> ${h(S.poev[c].titulo)}`:h(c),v+' · '+niv()[v]])):'<p class="mut">Sin niveles registrados.</p>'}</section>
  <section><h2>Checklist de inducción (${done}/${tot})</h2>${indH}</section>
  <section><h2>Historial</h2>${tbl(['Fecha','POEV','Tipo','Resultado','Nivel'],R.map(r=>[fmtD(r.fecha),h(r.poev),h(r.tipo),h(r.resultado),h(r.nivel)]))}</section>`;
}
async function toggleInd(pid,k,on){const x=S.personas[pid];const ind={...(x.induccion||{})};if(on)ind[k]=today();else delete ind[k];
  const upd={induccion:on?ind:{...ind}};
  const total=indSecs().reduce((s,a)=>s+a.items.length,0);
  if(on&&Object.keys(ind).length>=total){const nv={...(x.niveles||{})};ind().forEach(([c])=>{if(!(nv[c]>=1))nv[c]=1});upd.niveles=nv;toast('Inducción completa: nivel 1 en '+ind().map(x=>x[0]).join(', '))}
  if(!on){await write('personas/'+pid,{...x,induccion:ind,...(upd.niveles?{niveles:upd.niveles}:{})});return}
  await write('personas/'+pid,upd,true)}
function poevOpts(sel,filter){return`<option value="">–</option>${activos().filter(filter||(()=>true)).map(p=>`<option value="${h(p.codigo)}" ${sel===p.codigo?'selected':''}>${h(p.codigo+' · '+p.titulo)}</option>`).join('')}`}
function personaForm(id){const x=id?S.personas[id]:{};
  modal(id?'Editar persona':'Nueva persona',`<label>Nombre</label><input id="pn" value="${h(x.nombre)}"><div class="row" style="flex-wrap:nowrap"><div style="flex:1"><label>Cargo</label><input id="pc" value="${h(x.cargo)}"></div><div style="flex:1"><label>Turno</label><input id="pt" value="${h(x.turno)}" list="tl"><datalist id="tl">${turnos().map(t=>`<option value="${h(t)}">`).join('')}</datalist></div></div>
  <label>Estación principal (POEV)</label><select id="pe">${poevOpts(x.estacion)}</select><label>POEV de limpieza de esa estación</label><select id="pl">${poevOpts(x.limpieza,p=>p.etapa==='LIM'||tipoDe(p)==='LYM')}</select><label>Segunda estación (semana 2)</label><select id="p2">${poevOpts(x.estacion2)}</select>
  <div class="row" style="flex-wrap:nowrap"><div style="flex:1"><label>Fecha de ingreso</label><input id="pf" type="date" value="${h(x.fechaIngreso||today())}"></div><div style="flex:1"><label>Instructor asignado</label><input id="pi" value="${h(x.instructor)}"></div></div>
  ${pfields().map(f=>fieldInput(f,(x.extra||{})[f.k],'px_')).join('')}<p class="sm mut">¿Necesitas otro dato de la persona (RUT, contrato, teléfono…)? Agrégalo en Más → Configuración → Campos.</p>
  <p class="row"><button class="p" data-act="persona-ok" data-id="${h(id||'')}">Guardar</button>${id?`<button class="x" data-act="persona-del" data-id="${h(id)}">Dar de baja</button>`:''}</p>`)}
async function personaOk(id){if(!val('pn')){toast('Falta el nombre');return}const pid=id||'p'+rid();const x=S.personas[pid]||{niveles:{},nivV:{},induccion:{}};
  const d={...x,nombre:val('pn'),cargo:val('pc'),turno:val('pt'),estacion:val('pe'),limpieza:val('pl'),estacion2:val('p2'),fechaIngreso:val('pf'),instructor:val('pi'),activo:true,extra:{...(x.extra||{}),...Object.fromEntries(pfields().map(f=>[f.k,fieldVal(f,'px_')]))}};
  if(await write('personas/'+pid,d)){closeModal();if(!id)EVT('persona_nueva',{id:pid,...d});location.hash='persona-'+pid;toast('Guardado')}}
function registrarForm(pid,code){
  modal('Registrar capacitación',`<label>Trabajador</label><select id="rp">${personas().map(x=>`<option value="${h(x.id)}" ${x.id===pid?'selected':''}>${h(x.nombre)}</option>`).join('')}</select>
  <label>POEV o inducción</label><select id="rc">${ind().map(([c,n])=>`<option value="${h(c)}">${h(c)} · ${h(n)}</option>`).join('')}${poevOpts(code).replace('<option value="">–</option>','')}</select>
  <label>Tipo</label><select id="rt"><option>Inducción</option><option>Demostración</option><option>Práctica</option></select>
  <div class="row" style="flex-wrap:nowrap"><div style="flex:1"><label>Fecha</label><input id="rf" type="date" value="${today()}"></div><div style="flex:1"><label>Horas</label><input id="rh" type="number" step="0.5" min="0"></div></div>
  <label>Instructor</label><input id="ri"><label>Nivel alcanzado</label><select id="rn">${niv().slice(0,N3).map((n,i)=>`<option value="${i}" ${i===1?'selected':''}>${i} · ${n}</option>`).join('')}</select><p class="sm mut">El nivel ${N3} solo se obtiene aprobando la evaluación.</p>
  <label>Observaciones</label><input id="ro"><p><button class="p" data-act="registrar-ok">Guardar</button></p>`);
  if(code)$('#rc').value=code;
}
async function registrarOk(){const pid=val('rp'),c=val('rc'),n=+val('rn');if(!pid){toast('No hay personas');return}
  const r={fecha:val('rf'),persona:pid,poev:c,version:S.poev[c]?S.poev[c].version||0:'',instructor:val('ri'),tipo:val('rt'),horas:val('rh'),nota:'',pasosOK:'',resultado:'Registrado',nivel:n,obs:val('ro')};
  if(!await write('capac/c'+rid(),r))return;const x=S.personas[pid];if(lv(x,c)<n)await setLevel(pid,c,n);closeModal();toast('Capacitación registrada')}
function evaluarForm(code){const p=S.poev[code],q=evalQs(p),ps=p.pasos||[];if(!personas().length){toast('Primero agrega personas en Capacitación');return}
  modal('Evaluar · '+code,`<div class="row" style="flex-wrap:nowrap"><div style="flex:2"><label>Trabajador</label><select id="ep">${personas().map(x=>`<option value="${h(x.id)}">${h(x.nombre)}</option>`).join('')}</select></div><div style="flex:1"><label>Fecha</label><input id="ef" type="date" value="${today()}"></div></div><label>Evaluador</label><input id="ee">
  <h3 style="margin-top:16px">A. Preguntas</h3>${q.map((x,i)=>`<div class="card" style="margin:8px 0;padding:10px"><b>${i+1}. ${pc(x.q)}</b><div class="sm mut">Esperado: ${pc(x.a)}</div><label class="ck"><input type="checkbox" data-eq="${i}"> Respondió bien</label></div>`).join('')}
  <h3>B. Observación práctica</h3>${ps.map((s,i)=>`<label class="ck"><input type="checkbox" data-es="${i}" data-crit="${/[★⚠]/.test(s.sim||'')?1:0}"> ${i+1}. ${h(s.accion)} ${symHTML(s.sim)}</label>`).join('')}
  <div id="eres" class="card" style="margin-top:12px"></div><label>Observaciones</label><input id="eo"><p><button class="p" data-act="evaluar-ok" data-c="${h(code)}">Guardar resultado</button></p>`);
  evalCalc();
}
function evalCalc(){const q=[...document.querySelectorAll('[data-eq]')],s=[...document.querySelectorAll('[data-es]')];const pct=q.length?Math.round(q.filter(e=>e.checked).length/q.length*100):0;const crit=s.filter(e=>e.dataset.crit==='1'),cOK=crit.every(e=>e.checked);const ap=pct>=G().notaMin&&cOK;
  const el=$('#eres');if(el)el.innerHTML=`Preguntas: <b>${pct}%</b> · Pasos ★/⚠: <b>${crit.filter(e=>e.checked).length}/${crit.length}</b><br><b class="${ap?'good':'pc'}">${ap?'APROBADO: pasa a nivel 3':'NO APROBADO: repetir práctica supervisada y reevaluar'}</b>`;return{pct,cOK,ap}}
document.addEventListener('change',e=>{if(e.target.dataset.eq!=null||e.target.dataset.es!=null)evalCalc()});
async function evaluarOk(code){const r=evalCalc(),pid=val('ep');const rec={fecha:val('ef'),persona:pid,poev:code,version:S.poev[code].version||0,instructor:val('ee'),tipo:'Evaluación',horas:'',nota:r.pct,pasosOK:r.cOK?'sí':'no',resultado:r.ap?'Aprobado':'No aprobado',nivel:r.ap?3:Math.min(2,lv(S.personas[pid],code)||2),obs:val('eo')};
  if(!await write('capac/c'+rid(),rec))return;const x=S.personas[pid];
  if(r.ap&&lv(x,code)<3)await setLevel(pid,code,3);else if(r.ap)await write('personas/'+pid,{nivV:{...(x.nivV||{}),[code]:verCap(S.poev[code])}},true);
  closeModal();toast(r.ap?'Aprobado: nivel 3':'No aprobado: queda registrado')}
async function csv(){const P=personas(),C=mxCols();const q=v=>'"'+String(v??'').replace(/"/g,'""')+'"';
  const lines=[['N°','Nombre','Cargo','Turno','Estación principal','Fecha ingreso',...C.map(c=>c.codigo),'POEV con nivel ≥3','% habilitado'].map(q).join(';'),...P.map((x,i)=>{const n=C.filter(c=>lv(x,c.codigo)>=3).length;return[i+1,x.nombre,x.cargo,x.turno,x.estacion,fmtD(x.fechaIngreso),...C.map(c=>lv(x,c.codigo)),n,Math.round(n/(C.length||1)*100)+'%'].map(q).join(';')})];
  try{await dl.save({filename:'Matriz_Capacitacion_'+today()+'.csv',data:'﻿'+lines.join('\r\n')})}catch(e){if(e.code!=='declined')toast(e.message)}}

/* ---------- MÁS ---------- */
function vMas(){const c=(href,t,d)=>`<a class="card" href="#${href}"><h3>${t}</h3><p class="mut">${d}</p></a>`;
  return`<h1>Más</h1><div class="grid">${c('ajustes','⚙ Configuración','Cambia todo: etapas, tipos de documento, secciones, columnas de tablas, campos, nombres, metas, plantillas y automatizaciones.')}${c('empresa','Empresa y formato','Logo, razón social y firmantes que aparecen en todos los documentos y fichas de estación.')}${c('diagramas','Diagramas de flujo','Se generan solos: mapa general, por producto, por etapa, por documento y de la gestión. Descarga el paquete completo.')}${c('quesos','Tipos de producto','Parámetros por variedad y etapas de su flujo.')}${c('fuentes','Fuentes','Manuales e instructivos existentes (F-001…), con sus vacíos y contradicciones.')}${c('guia','Guía para escribir POEV','Las reglas, símbolos, vocabulario y cómo resolver conflictos (editable).')}${c('maestra','📋 Lista maestra de documentos','Versión vigente, aprobaciones y revisiones periódicas de todos los documentos. Exporta a Excel o PDF.')}${canAprob?c('auditoria','🔎 Registro de auditoría','Quién creó, cambió, aprobó o borró cada cosa, con fecha y hora. Filtra y exporta.'):''}${c('respaldo','Respaldo y exportar','Descargar todo en un archivo o restaurar un respaldo.')}</div>`}
function vFuentes(){const L=Object.entries(S.fuentes).map(([id,f])=>({id,...f})).sort((a,b)=>a.id.localeCompare(b.id)),FF=ffields();
  return`<p class="sm"><a href="#mas">← Más</a></p><div class="row" style="justify-content:space-between"><h1>Fuentes</h1>${canW?'<button class="p" data-act="fuente">+ Fuente</button>':''}</div><p class="mut">Cada manual, instructivo, foto de cartel o nota que llegue se registra aquí antes de extraerlo. Nunca se edita el original. Los campos se cambian en Configuración → Campos.</p>
  ${L.length?tbl(['Código',...FF.map(f=>f.l),'Estado',''],L.map(f=>[h(f.id),...FF.map(c=>c.k==='vacios'?pc(f[c.k]):h(fieldShow(c,f[c.k]))),h(f.estado),canW?`<button class="sm" data-act="fuente" data-id="${h(f.id)}">Editar</button>`:''])):'<div class="empty">Sin fuentes registradas todavía.</div>'}`}
function fuenteForm(id){const f=id?S.fuentes[id]:{};
  modal(id||'Nueva fuente '+nextF(),ffields().map(c=>fieldInput(c,f[c.k]!=null?f[c.k]:(c.t==='date'?today():''),'f_')).join('')+`<label for="f_estado">Estado</label><select id="f_estado">${['vigente','por revisar','obsoleto'].map(o=>`<option ${f.estado===o?'selected':''}>${o}</option>`).join('')}</select><p class="row"><button class="p" data-act="fuente-ok" data-id="${h(id||'')}">Guardar</button>${id?`<button class="x" data-act="fuente-del" data-id="${h(id)}">Borrar</button>`:''}</p>`)}
async function fuenteOk(id){const c=id||nextF();const d={...(id?S.fuentes[id]:{})};ffields().forEach(f=>d[f.k]=fieldVal(f,'f_'));d.estado=val('f_estado');if(!d.titulo&&ffields().some(f=>f.k==='titulo')){toast('Falta el título');return}if(await write('fuentes/'+c,d)){closeModal();toast('Guardado '+c)}}
const DEF_GUIA=()=>{const g=G();return{
  reglas:[`Un POEV, una operación: si tiene más de ${g.maxPasos} pasos, se divide en dos.`,'Un paso, una foto, una acción.','Empieza con el verbo en infinitivo: Abrir, Verificar, Agregar, Registrar.',`Máximo ${g.maxPalabras} palabras por acción: el detalle va en Punto clave.`,'Punto clave = cómo + por qué.','Números siempre con unidad y rango: 32 °C (31–33 °C). Nada de “aproximadamente”.','Marcar con símbolos: ★ PCC, ⚠ seguridad, ✋ habilidad. Máximo 3 por paso.','Lenguaje de planta: las palabras que usan los operadores.','Fotos marcadas con círculo rojo, horizontales, con buena luz, sin caras.','Qué hacer si algo sale mal: a quién avisar y qué registrar.','Mismo orden siempre; si una sección no aplica, “No aplica”.','Código y versión: POEV-ETAPA-NNN; v0 borrador, v1 primera aprobación, v2+ cambios.'],
  ejemplos:[{no:'Se procede a realizar la adición del cuajo una vez que la leche haya alcanzado la temperatura adecuada.',si:'Agregar el cuajo cuando la leche esté a la T° indicada (valor y rango). ★'},{no:'Cortar la cuajada cuando esté lista.',si:'Cortar la cuajada cuando el corte con cuchillo salga limpio. ✋'},{no:'Tener cuidado con la prensa.',si:'Mantener las manos fuera de la zona de prensado mientras baje el pistón. ⚠'}],
  flujo:['Registrar la fuente (Más → Fuentes) y guardar el original sin tocarlo.','Extraer pasos, parámetros, ★, ⚠, insumos, registros y errores.','Asignar cada operación a un POEV (crear el código si falta).','Marcar vacíos y contradicciones como '+PC+'. Nunca inventar valores; lo validado en terreno manda.','Redactar el borrador v0 con fotos.','Validar en terreno con el operador y pasar a “En revisión”.','Aprobación por personal autorizado: “Aprobado”. La ficha rápida y la evaluación se generan solas.','Cambio posterior: “Nueva versión”; la anterior queda obsoleta y archivada.'],
  conflictos:[{s:'Dos manuales dan valores distintos',q:'Anotar el conflicto en Pendientes y confirmar con calidad o jefatura. No se aprueba hasta confirmar.'},{s:'El manual dice una cosa y en terreno se hace otra',q:'Documentar lo real, preguntar por qué; la jefatura decide el estándar.'},{s:'Falta un dato',q:'Dejar '+PC+'. Nunca un valor supuesto.'},{s:'Manual antiguo u obsoleto',q:'Marcar “obsoleto” en Fuentes; solo referencia.'},{s:'Información confidencial',q:'Preguntar a la jefatura; si no puede ir: “según ficha técnica vigente, código ___”.'}],
  vocab:[{t:'Cuajada',no:'masa, cuajo (para la masa)',d:'Gel que se forma con la leche al coagular, antes de moldear.'},{t:'Cuajo',no:'coagulante',d:'Enzima que se agrega para coagular la leche.'},{t:'Suero',no:'agua del queso',d:'Líquido que se separa de la cuajada.'},{t:'Grano',no:'trozos, cubitos',d:'Partículas de cuajada después del corte.'},{t:'Tina quesera',no:'olla, estanque',d:'Equipo donde se coagula, se corta y se agita.'},{t:'Salmuera',no:'agua con sal',d:'Solución de sal para salar los quesos, se mide en °Bé.'}]}};
const guia=()=>{const d=DEF_GUIA(),c=S.config.guia||{};for(const k of Object.keys(d))if(Array.isArray(c[k])&&c[k].length)d[k]=c[k];return d};
function vGuia(){const g=guia();
  return`<p class="sm"><a href="#mas">← Más</a></p><div class="row" style="justify-content:space-between"><h1>Cómo escribir un POEV</h1>${canW?'<a href="#ajustes" data-cfg="guia"><button>Editar la guía</button></a>':''}</div><section><h2>Las ${g.reglas.length} reglas</h2><ol>${g.reglas.map(r=>'<li>'+h(r)+'</li>').join('')}</ol></section>
  <section><h2>Así no / así sí</h2>${tbl(['✗ Así no','✓ Así sí'],g.ejemplos.map(r=>[h(r.no),h(r.si)]))}<p class="sm mut">Ejemplos de redacción; los valores reales de planta van en cada POEV.</p></section>
  <section><h2>Flujo: de manual existente a POEV aprobado</h2><ol>${g.flujo.map(r=>'<li>'+pc(r)+'</li>').join('')}</ol></section>
  <section><h2>Conflictos entre fuentes</h2>${tbl(['Situación','Qué se hace'],g.conflictos.map(r=>[h(r.s),pc(r.q)]))}</section>
  <section><h2>Vocabulario estándar</h2>${tbl(['Término','No usar','Definición'],g.vocab.map(r=>[h(r.t),h(r.no),h(r.d)]))}</section>`}
function vRespaldo(){const R=(S.config||{}).respaldo||{},dias=R.ultimo?Math.floor((Date.now()-R.ultimo)/864e5):null;
  return`<p class="sm"><a href="#mas">← Más</a></p><h1>Respaldo y exportar</h1>
  <p class="${dias===null||dias>30?'pc':'mut'}">${R.ultimo?`Último respaldo: ${fmtD(R.fecha)} (hace ${dias} día${dias===1?'':'s'}) · ${R.tipo==='completo'?'completo con archivos':'solo datos'}${R.usr?' · por '+h(R.usr):''}.`:'Todavía no se registra ningún respaldo.'}${dias===null||dias>30?' Se recomienda un respaldo completo al menos una vez al mes, guardado fuera del computador (pendrive o carpeta compartida de la empresa).':''}</p>
  <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:14px">
   <div class="card"><h2 style="margin-top:0">Respaldo completo (ZIP)</h2><p>Todos los datos <b>más las fotos, diagramas, logo y archivos de fuentes</b>. Es el que sirve para recuperar la planta completa o trasladarla a otro servidor.</p>${dl?'<button class="p" data-act="backupzip">Descargar respaldo completo</button>':''}</div>
   <div class="card"><h2 style="margin-top:0">Solo datos (JSON)</h2><p>Documentos con sus versiones archivadas, productos, etapas y levantamiento, personas, capacitaciones, fuentes con su texto, tareas y configuración. Liviano; las fotos quedan como referencia.</p>${dl?'<button data-act="backup">Descargar solo datos</button>':''}</div>
  </div>
  ${dl?'<p class="row" style="margin-top:14px"><button data-act="csv">Matriz de capacitación (CSV)</button></p>':'<p class="mut">Las descargas no están disponibles en esta vista.</p>'}
  ${isAdmin?'<h2>Restaurar respaldo</h2><p class="mut">Acepta el ZIP completo o el JSON. Escribe cada registro del archivo sobre lo que haya (y sube los archivos que falten); no borra lo que no esté en el respaldo. Las firmas y fechas de aprobación se conservan tal como estaban.</p><input type="file" id="rest" accept=".json,.zip,application/json,application/zip">':''}`}
/* respaldo: ids de archivos subidos (fotos de pasos y anexos, diagramas, logo, archivos de fuentes) */
const BKEYS=new Set(['foto','diagrama','logo','blob']);
function blobIds(o,acc=new Set()){if(Array.isArray(o))o.forEach(x=>blobIds(x,acc));else if(o&&typeof o==='object')for(const [k,v] of Object.entries(o)){if(BKEYS.has(k)&&typeof v==='string'&&/^[A-Za-z0-9_.~-]{1,100}$/.test(v))acc.add(v);else if(v&&typeof v==='object')blobIds(v,acc)}return acc}
async function snapshotAll(){const o={exportado:today(),exportadoEn:new Date().toISOString(),versiones:{},textos:{}};
  /* se lee todo directo del servidor (no de la copia en pantalla), para que el respaldo incluya lo último guardado por cualquiera */
  const cs=await Promise.all(COLS.map(c=>db.collection(c).get()));
  COLS.forEach((c,i)=>{o[c]={};cs[i].docs.forEach(d=>o[c][d.id]=d.data())});
  for(const c of Object.keys(o.poev)){const v=await db.collection('poev/'+c+'/versiones').get();if(!v.empty){o.versiones[c]={};v.docs.forEach(d=>o.versiones[c][d.id]=d.data())}}
  const t=await db.collection('textos').get();t.docs.forEach(d=>o.textos[d.id]=d.data());return o}
async function backup(full){
  toast('Preparando respaldo…');let o,falt=0,nf=0;
  try{o=await snapshotAll()}catch(e){console.error(e);toast('No se pudo leer todo desde el servidor; revisa la conexión e intenta de nuevo.');return}
  try{
    if(!full)await dl.save({filename:'Respaldo_POEV_'+today()+'.json',data:JSON.stringify(o,null,1)});
    else{
      if(!window.JSZip)throw new Error('No se pudo cargar el compresor ZIP');
      const z=new JSZip(),ids=[...blobIds(o)],meta={};
      for(let i=0;i<ids.length;i++){banner(`Respaldo: descargando archivo ${i+1} de ${ids.length}…`);
        try{const r=await fetch(img(ids[i]),{credentials:'same-origin'});if(!r.ok)throw new Error(r.status);const b=await r.blob();meta[ids[i]]=(b.type||'application/octet-stream').split(';')[0];z.file('archivos/'+ids[i],b);nf++}catch(e){falt++}}
      banner('Respaldo: comprimiendo…');
      z.file('respaldo.json',JSON.stringify(o,null,1),{compression:'DEFLATE'});
      z.file('archivos.json',JSON.stringify(meta,null,1));
      z.file('LEAME.txt',`Respaldo completo de Manuales POEV\r\nEmpresa: ${EMP().nombre||''}\r\nFecha: ${new Date().toLocaleString('es-CL')}\r\nRegistros: respaldo.json · Archivos: ${nf} en la carpeta archivos/ (tipos en archivos.json)\r\n\r\nPara restaurar: Más > Respaldo y exportar > Restaurar respaldo (solo administrador), y elegir este ZIP.\r\n`);
      const blob=await z.generateAsync({type:'blob',mimeType:'application/zip'});
      await dl.save({filename:'Respaldo_POEV_completo_'+today()+'.zip',data:blob});
    }
    if(canW)await db.doc('config/respaldo').set({ultimo:Date.now(),fecha:today(),tipo:full?'completo':'datos',usr:ME.name||'',archivos:nf}).catch(()=>{});
    toast(full?`Respaldo completo descargado (${nf} archivos${falt?`; ${falt} no se encontraron`:''})`:'Respaldo de datos descargado');
  }catch(e){if(e.code!=='declined')toast(e.message||String(e))}finally{banner('')}}
document.addEventListener('change',async e=>{if(e.target.id!=='rest')return;const f=e.target.files[0];e.target.value='';if(!f)return;
  try{let o,files=null;
    if(/\.zip$/i.test(f.name)||/zip/.test(f.type)){
      if(!window.JSZip)throw new Error('no se pudo cargar el lector ZIP');
      const z=await JSZip.loadAsync(f),j=z.file('respaldo.json');if(!j)throw new Error('el ZIP no trae respaldo.json');
      o=JSON.parse(await j.async('string'));const mf=z.file('archivos.json'),meta=mf?JSON.parse(await mf.async('string')):{};
      files=Object.entries(meta).map(([id,mime])=>({id,mime,f:z.file('archivos/'+id)})).filter(x=>x.f&&/^[A-Za-z0-9_.~-]{1,100}$/.test(x.id));
    }else o=JSON.parse(await f.text());
    if(!o||typeof o!=='object'||!COLS.some(c=>o[c]))throw new Error('no parece un respaldo de esta app');
    const regs=[];for(const c of [...COLS,'textos'])for(const [id,d] of Object.entries(o[c]||{}))regs.push([c+'/'+id,d]);
    for(const [c,vs] of Object.entries(o.versiones||{}))for(const [id,d] of Object.entries(vs||{}))regs.push([`poev/${c}/versiones/${id}`,d]);
    if(!confirm(`Restaurar el respaldo del ${o.exportado?fmtD(o.exportado):'(sin fecha)'}:\n\n• ${regs.length} registros${files?`\n• ${files.length} archivos (fotos, diagramas, logo, fuentes)`:''}\n\nSe escriben sobre lo que haya hoy; lo que no esté en el respaldo no se borra. ¿Continuar?`))return;
    let n=0,nf=0,bad=0;
    if(files)for(let i=0;i<files.length;i++){banner(`Restaurando archivo ${i+1} de ${files.length}…`);const x=files[i];try{await assets.restore(x.id,new Blob([await x.f.async('arraybuffer')],{type:x.mime}));nf++}catch(err){bad++;console.error(err)}}
    for(let i=0;i<regs.length;i++){if(i%10===0)banner(`Restaurando registro ${i+1} de ${regs.length}…`);if(await write(regs[i][0],regs[i][1],false,{restore:true}))n++}
    toast(`${n} registros${files?` y ${nf} archivos`:''} restaurados${bad?` (${bad} archivos con error)`:''}`);
  }catch(err){toast('No se pudo restaurar: '+err.message)}finally{banner('')}});

/* ---------- clicks ---------- */
document.addEventListener('click',e=>{
  const st=e.target.closest('.stn');if(st){F.etapa=st.dataset.et;F.estado='';F.q=''}
  const b=e.target.closest('[data-act]');if(!b)return;const a=b.dataset.act,code=cur().startsWith('poev-')?cur().slice(5).toUpperCase():'';
  if(b.tagName==='A')e.preventDefault();
  const M={
   nuevo:()=>openEditor(null),editar:()=>openEditor(code),guardar:saveEditor,cf:()=>CF&&CF(b.dataset.v==='1'),cerrar:()=>{if(b.dataset.m==='#modal'&&!leaveEditor())return;closeModal(b.dataset.m);if(b.dataset.m==='#modal')D=null},
   edgo:()=>{const t=document.getElementById(b.dataset.to);if(t){t.scrollIntoView({behavior:'smooth',block:'start'});const f=t.querySelector('input,textarea,select');if(f)setTimeout(()=>f.focus({preventScroll:true}),350)}},
   edrec:()=>{const k=edSaved(Dnew?'':D.codigo);if(k){D=k.D;Ddirty=true;drawEditor();$('#edrec').innerHTML='';toast('Cambios recuperados. Recuerda Guardar.')}},'edrec-no':()=>{edClear();$('#edrec').innerHTML=''},
   entrenar:()=>{location.hash='entrenar-'+code.toLowerCase()},fichapr:()=>window.PRO&&PRO.fichas([code]),duplicar:()=>window.PRO&&PRO.duplicar(code),
   ptab:()=>{T.poevTab=b.dataset.t;render()},ctab:()=>{T.capTab=b.dataset.t;render()},
   rowadd:()=>{sync();D[b.dataset.key].push({});drawEditor()},rowdel:()=>{sync();D[b.dataset.key].splice(+b.dataset.i,1);drawEditor()},
   pqadd:()=>{sync();D.pq.push({param:'',v:{}});drawEditor()},pqdel:()=>{sync();D.pq.splice(+b.dataset.i,1);drawEditor()},
   padd:()=>{sync();D.pasos.push({accion:'',punto:'',sim:'',control:''});drawEditor()},pdel:()=>{sync();D.pasos.splice(+b.dataset.i,1);drawEditor()},
   mv:()=>{sync();const i=+b.dataset.i,j=i+(+b.dataset.d);[D.pasos[i],D.pasos[j]]=[D.pasos[j],D.pasos[i]];drawEditor()},
   foto:()=>{sync();pickPhoto(b.dataset.i)},fotodel:()=>{sync();const t=b.dataset.i;if(t==='diag')D.diagrama='';else if(/^ax/.test(t))D.anexos[+t.slice(2)].foto='';else D.pasos[+t].foto='';drawEditor()},
   'ph-undo':()=>{PH.circles.pop();drawPh()},'ph-ok':savePhoto,
   flujo:()=>flujo(code,b.dataset.to),'flujo-ok':()=>flujoOk(b.dataset.c,b.dataset.to),nuevaver:()=>nuevaVer(code),'nuevaver-ok':()=>nuevaVerOk(b.dataset.c),
   descargar:()=>window.PRO?PRO.docPDF(code):descargar(code),docx:()=>descargarDocx(code),ins:()=>insertMark(b.dataset.m==='c'?CT:PC),verv:()=>{const v=VERS[b.dataset.v];modal(code+' v'+v.version+' ('+v.estado+')',blocksHTML(model({...v,codigo:code})))},vervig:()=>verVigente(code),
   queso:()=>quesoForm(b.dataset.id),'queso-ok':()=>quesoOk(b.dataset.id),'queso-del':async()=>{if(await del('quesos/'+b.dataset.id)){closeModal();toast('Borrado')}},
   persona:()=>personaForm(b.dataset.id),'persona-ok':()=>personaOk(b.dataset.id),'persona-del':async()=>{if(await write('personas/'+b.dataset.id,{activo:false},true)){closeModal();location.hash='capacitacion'}},
   registrar:()=>{if(!personas().length){toast('Primero agrega personas');return}registrarForm(b.dataset.p||'',code)},'registrar-ok':registrarOk,
   'capac-ed':()=>capacForm(b.dataset.id),'capac-ok':()=>capacOk(b.dataset.id),'capac-del':async()=>{if(confirm('¿Borrar este registro de capacitación?')&&await del('capac/'+b.dataset.id)){closeModal();toast('Registro borrado')}},redraw:()=>{sync();drawEditor()},
   evaluar:()=>evaluarForm(code),'evaluar-ok':()=>evaluarOk(b.dataset.c),csv,backup:()=>backup(false),backupzip:()=>backup(true),
   fuente:()=>fuenteForm(b.dataset.id),'fuente-ok':()=>fuenteOk(b.dataset.id),'fuente-del':async()=>{if(await del('fuentes/'+b.dataset.id)){closeModal();toast('Borrado')}}
  };
  if(M[a]){if(D&&['rowadd','rowdel','pqadd','pqdel','padd','pdel','mv','fotodel'].includes(a))Ddirty=true;if(a==='nuevo'&&cur()!=='manuales'){location.hash='manuales'}M[a]()}
});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){if($('#modal2').innerHTML)closeModal('#modal2');else if($('#modal').innerHTML){if(!leaveEditor())return;closeModal();D=null}}});
function leaveEditor(){if(!D||!Ddirty)return true;sync();edStore();return confirm('Tienes cambios sin guardar.\n\nSi sales, quedan respaldados en este equipo y podrás recuperarlos al volver a abrir el editor. ¿Salir sin guardar?')}
addEventListener('beforeunload',e=>{if(D&&Ddirty){sync();edStore();e.preventDefault();e.returnValue=''}});

/* ---------- boot ---------- */
window.APP={setTab:t=>{T.poevTab=t},vigenteDe,me:()=>ME,yo,EMP,model,blocksHTML,fichaParts,fichaHTML,evalQs,symHTML,inlineImgs,progreso,pgBar,sx,tipoDe,stCls,openEditor,etOrd,get NIV(){return niv()},S:()=>S,h,$,pc,toast,write,del,modal,closeModal,val,etapas,quesos,qName,etName,nextF,nextCode,today,fmtD,parseD,addBiz,rid,img,blankDoc,calidad,pendCount,vacio,get TIPOS(){return tiposL()},tiposL,tipoNom,ORIG,PC,CT,ESTADOS,SYMS,N3,render,G,niv,ind,qf,ffields,pfields,tablas,plant,guia,secciones,fieldInput,fieldVal,fieldShow,tbl,poevs,activos,personas,habilitado,lv,turnos,EVT,safe,cur,DEF:{general:DEF_GENERAL,tipos:DEF_TIPOS,niveles:DEF_NIV,ind:DEF_IND,qf:DEF_QF,ff:DEF_FF,tablas:DEF_TABLAS,sec:DEFAULT_SEC,plant:DEF_PLANT,guia:DEF_GUIA},get isAdmin(){return isAdmin},get canAprob(){return canAprob},get audit(){return audit},conflicto,get db(){return db},get assets(){return assets},get canW(){return canW},get dl(){return dl},get ready(){return loaded}};
render();
(async()=>{
  if(!window.claude||!claude.use){banner('No se pudo cargar la app.');return}
  db=await claude.use('db');
  if(!db){banner('Inicia sesión para ver y editar los manuales.');render();return}
  [user,assets,dl]=await Promise.all([claude.use('user'),claude.use('assets'),claude.use('downloads')]);
  if(user){const c=await user.can('data.write');canW=c===null?true:c;isAdmin=await user.canEdit();canAprob=user.canApprove?!!user.canApprove():isAdmin;if(user.me)ME=user.me()||ME}
  try{audit=await claude.use('audit')}catch(e){audit=null}
  const timer=setTimeout(()=>banner('La base de datos tarda en responder; lo que ves puede no estar al día.'),10000);
  COLS.forEach(c=>db.collection(c).onSnapshot(s=>{const o={};s.docs.forEach(d=>o[d.id]=d.data());S[c]=o;if(!s.metadata.fromCache){loaded[c]=1;if(Object.keys(loaded).length===COLS.length){clearTimeout(timer);banner('')}}schedule()},err=>{clearTimeout(timer);banner('No se pudo leer la base de datos: '+(err&&err.message||''))}));
})();
}
