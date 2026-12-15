{
const $=s=>document.querySelector(s);
const h=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const COLS=['etapas','quesos','poev','personas','capac','fuentes','config'];
const S={};COLS.forEach(c=>S[c]={});
let db=null,assets=null,user=null,dl=null,canW=true,isAdmin=false,loaded={},ready=false,ME={name:'',role:''};
/* datos de la empresa (Más → Empresa); los valores por defecto mantienen lo que había antes */
const EMP=()=>({nombre:'ALSUR SPA',planta:'Producción de quesos',aprobN:'Johanna Romero',aprobC:'Jefe de turno',revN:'',revC:'',elabN:'',elabC:'',pie:'Copia impresa no controlada: verificar que la versión sea la vigente.',logo:'',...(S.config.empresa||{})});
const yo=()=>ME.name||EMP().elabN||'';
const ESTADOS=['Borrador','En revisión','Aprobado','Obsoleto'];
const TIPOS=[['POEV','POEV · Procedimiento estándar operacional visual'],['POE','POE · Procedimiento operacional estándar'],['MAQ','Manual de operación de maquinaria'],['IT','Instrucción de trabajo'],['FT','Ficha técnica'],['CHK','Checklist / lista de verificación'],['LYM','Limpieza y mantención']];
const tipoNom=t=>(TIPOS.find(x=>x[0]===t)||[t,t])[1];
const tipoDe=p=>p.tipo||'POEV';
const ORIG=['Autorizado','Observado en planta'];
const AUTO=['cambios','firmas','aprobacion','portada','codigo','version','diagrama','anexos'];
const DEFAULT_SEC=[
{id:'portada',t:'1. Portada',tabla:'portada'},
{id:'codigo',t:'2. Código del documento',tabla:'codigo'},
{id:'version',t:'3. Versión y fecha',tabla:'version'},
{id:'modificaciones',t:'4. Control de modificaciones',tabla:'cambios'},
{id:'objetivo',t:'5. Objetivo',ayuda:'Una o dos líneas: qué se logra con esta operación.'},
{id:'alcance',t:'6. Alcance',ayuda:'Etapa, línea, equipo y tipos de queso a los que aplica. Desde qué paso hasta qué paso.'},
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
const secciones=t=>{const e=S.config.estructura||{};return e[t]||e.default||DEFAULT_SEC};
const sk=id=>String(id).replace(/^\d+$/,'s$&');
const sx=(p,id)=>((p.sec||{})[sk(id)])||{};
const TT={parametros:['param','Parámetro'],equipos:['item','Equipo/insumo'],componentes:['comp','Componente'],controles:['punto','Punto de control'],fallas:['falla','Falla']};
const rowFull=r=>Object.values(r||{}).some(v=>typeof v==='string'&&v.trim());
const tablaTiene=(p,t)=>t==='diagrama'?!!p.diagrama:Array.isArray(p[t])?p[t].length>0:false;
const vacio=p=>!(p.pasos||[]).length&&!(p.parametros||[]).length&&!Object.values(p.sec||{}).some(x=>x&&(x.t||x.na));
const riesgosText=p=>{const s=secciones(tipoDe(p)).find(s=>/seguridad|riesgo/i.test(s.id+' '+s.t));return s?sx(p,s.id).t||'':''};
const SYMS=[['★','s1','Punto crítico de calidad / inocuidad (PCC)'],['⚠','s2','Riesgo de seguridad'],['✋','s3','Punto clave de habilidad']];
const NIV=['No capacitado','Inducción / demostración','Práctica supervisada','Opera solo (evaluación aprobada)','Instructor'];
const IND=[['IND-SEG','Inducción seguridad'],['IND-BPM','Inducción BPM e higiene']];
const QF=[['formato','Formato / peso'],['seProduce','¿Se produce?'],['grasa','Leche: % grasa estandarizada'],['pasteurizacion','T° pasteurización / tiempo'],['fermento','Fermento (tipo, dosis)'],['cacl2','CaCl2 (dosis)'],['cuajo','Cuajo (dosis)'],['tCoag','T° coagulación (°C)'],['tiempoCoag','Tiempo coagulación (min)'],['grano','Tamaño grano de corte'],['lavado','Lavado de cuajada (sí/no, %)'],['coccion','T° / tiempo cocción'],['acidez','Acidez/pH al desuerar'],['molde','Molde'],['prensado','Presión / tiempo prensado'],['salmuera','°Bé salmuera / T° / horas'],['maduracion','Maduración: días / T° / HR'],['envase','Envase'],['vidaUtil','Vida útil'],['notas','Notas']];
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
const turnos=()=>[...new Set(personas().map(p=>p.turno||'Sin turno'))].sort();
const nextCode=(et,tp)=>{let m=0;for(const c of Object.keys(S.poev)){const r=new RegExp('^'+tp+'-'+et+'-(\\d+)$').exec(c);if(r)m=Math.max(m,+r[1])}return tp+'-'+et+'-'+String(m+1).padStart(3,'0')};
const nextF=()=>{let m=0;for(const c of Object.keys(S.fuentes)){const r=/^F-(\d+)$/.exec(c);if(r)m=Math.max(m,+r[1])}return'F-'+String(m+1).padStart(3,'0')};
const symHTML=s=>SYMS.filter(x=>(s||'').includes(x[0])).map(x=>`<span class="sym ${x[1]}" title="${h(x[2])}">${x[0]}</span>`).join(' ');
const pc=s=>h(s).split(h(PC)).join('<span class="pc">'+h(PC)+'</span>').split(h(CT)).join('<span class="pc">'+h(CT)+'</span>');

async function write(path,data,merge){
  if(!db){toast('Sin conexión a la base de datos');return false}
  try{merge?await db.doc(path).update(data):await db.doc(path).set(data);return true}
  catch(e){if(e&&e.code==='invalid_argument'&&!merge){canW=false;render()}toast('No se pudo guardar: '+(e&&e.message||e));return false}
}
async function del(path){try{await db.doc(path).delete();return true}catch(e){toast('No se pudo borrar: '+(e&&e.message||e));return false}}

/* ---------- routing & render ---------- */
const NAV=[['inicio','Inicio','⌂'],['subir','Subir y armar','⇪'],['manuales','Documentos','▤'],['procesos','Procesos','⧉'],['capacitacion','Capacitación','✓'],['mas','Más','⋯']];
let pending=false;
function schedule(){const a=document.activeElement;if(a&&$('#main').contains(a)&&/INPUT|SELECT|TEXTAREA/.test(a.tagName)){pending=true;return}render()}
document.addEventListener('focusout',()=>{if(pending)setTimeout(()=>{if(pending){pending=false;schedule()}},50)});
function cur(){return(location.hash||'#inicio').slice(1)}
function render(){
  const r=cur();const top=r.startsWith('poev-')||r.startsWith('entrenar-')?'manuales':r.startsWith('persona-')?'capacitacion':r.startsWith('proceso')||r==='nuevo-proceso'?'procesos':['fuentes','guia','respaldo','quesos','empresa'].includes(r)?'mas':r;const XV=window.XV||{};
  document.body.classList.toggle('tm',r.startsWith('entrenar-'));
  const nv=NAV.map(([k,t,i])=>`<a href="#${k}" class="${k===top?'on':''}">${k==='mas'?'':''}<b>${i}</b><span>${t}</span></a>`).join('');
  $('#bot').innerHTML=nv;$('#tabs').innerHTML=NAV.map(([k,t])=>`<a href="#${k}" class="${k===top?'on':''}">${t}</a>`).join('');
  const m=$('#main');let html='';
  try{
    if(r.startsWith('poev-'))html=vPoev(r.slice(5).toUpperCase());
    else if(r.startsWith('persona-'))html=vPersona(r.slice(8));
    else if(r.startsWith('entrenar-')&&XV.entrenar)html=XV.entrenar(r.slice(9).toUpperCase());
    else if(r.startsWith('proceso-')&&XV.proceso)html=XV.proceso(decodeURIComponent(r.slice(8)));
    else html=({inicio:vInicio,manuales:vManuales,quesos:vQuesos,capacitacion:vCap,mas:vMas,fuentes:vFuentes,guia:vGuia,respaldo:vRespaldo,...XV}[r]||vInicio)();
  }catch(e){html='<p class="pc">Error al dibujar: '+h(e.message)+'</p>';console.error(e)}
  m.innerHTML=html;
  if(r==='manuales')listManuales();
  if(window.XAFTER)try{window.XAFTER(r,m)}catch(e){console.error(e)}
}
addEventListener('hashchange',()=>{render();scrollTo(0,0)});

/* ---------- INICIO ---------- */
function vInicio(){
  const L=poevs(),A=activos(),cnt={};ESTADOS.forEach(e=>cnt[e]=0);L.forEach(p=>cnt[p.estado||'Borrador']++);
  const vac=A.filter(p=>p.estado==='Borrador'&&vacio(p)).length,bor=cnt['Borrador']-vac;
  const tot=A.length||1,pend=A.reduce((s,p)=>s+pendCount(p),0),pendP=A.filter(p=>pendCount(p)).length;
  const P=personas(),TU=turnos();
  const nl=A.filter(p=>p.nuevaLinea),base=nl.length?nl:A;
  let cub=0;base.forEach(p=>{if(TU.length&&TU.every(t=>P.filter(x=>(x.turno||'Sin turno')===t&&lv(x,p.codigo)>=3).length>=2))cub++});
  const hab=P.filter(habilitado).length;
  const segs=[['Aprobado',cnt['Aprobado'],'var(--ok)'],['En revisión',cnt['En revisión'],'var(--val)'],['Borrador',bor,'var(--y)'],['Por levantar',vac,'#9aa7b2']];
  const strip=etapas().map(e=>{const ps=A.filter(p=>p.etapa===e.id);const ap=ps.filter(p=>p.estado==='Aprobado').length;const cls=!ps.length?'none':ap===ps.length?'ok':'';return`<a class="stn" href="#manuales" data-et="${h(e.id)}"><div class="dot ${cls}">${h(e.id)}</div><div class="nm">${h(e.nombre)}</div><div class="ct">${ps.length} doc. · ${ap} aprob.</div></a>`}).join('');
  const todo=[];
  A.filter(p=>p.estado==='En revisión').forEach(p=>todo.push(`<li><a href="#poev-${h(p.codigo.toLowerCase())}">${h(p.codigo)}</a> espera aprobación de jefatura</li>`));
  A.filter(p=>p.estado==='Borrador'&&!vacio(p)).forEach(p=>{const q=calidad(p);if(q.pend)todo.push(`<li><a href="#poev-${h(p.codigo.toLowerCase())}">${h(p.codigo)}</a>: ${q.pend} datos <span class="pc">${h(PC)}</span></li>`);const nf=(p.pasos||[]).filter(s=>!s.foto).length;if(nf)todo.push(`<li><a href="#poev-${h(p.codigo.toLowerCase())}">${h(p.codigo)}</a>: faltan fotos en ${nf} pasos</li>`)});
  P.forEach(x=>{const ev=addBiz(x.fechaIngreso,3);if(ev&&x.estacion&&lv(x,x.estacion)<3&&ev<=addBiz(today(),2))todo.push(`<li><a href="#persona-${h(x.id)}">${h(x.nombre)}</a>: evaluación de ${h(x.estacion)} prevista el ${fmtD(ev)}</li>`)});
  return`<div class="metro"><div style="max-width:1240px;margin:auto"><div class="hero"><div><h1>Del estanque de leche al queso terminado, cada operación documentada</h1><p style="color:#cfd8df;margin:0">Toca una etapa para ver sus documentos. Planta de quesos · nueva línea de producción. Todo documento es borrador hasta que la jefatura lo aprueba.</p></div>
  <div><div class="row" style="justify-content:space-between;color:#cfd8df"><span>${A.length} documentos</span><span>${cnt['Aprobado']} aprobados</span></div><div class="bar" style="margin-top:8px">${segs.map(([n,v,c])=>`<span style="width:${v/tot*100}%;background:${c}" title="${n}: ${v}"></span>`).join('')}</div>
  <div class="row sm" style="margin-top:8px;color:#cfd8df;gap:14px">${segs.map(([n,v,c])=>`<span><span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${c}"></span> ${n} ${v}</span>`).join('')}</div></div></div>
  <div class="ln">${strip||'<p>Sin etapas cargadas.</p>'}</div></div></div>
  <div class="kpis">
   <div class="card"><b>${cnt['Aprobado']}<span class="mut" style="font-size:18px"> / ${A.length}</span></b>documentos aprobados</div>
   <div class="card"><b class="${pend?'pc':''}">${pend}</b>datos ${h(PC)} en ${pendP} documentos</div>
   <div class="card"><b>${hab}<span class="mut" style="font-size:18px"> / ${P.length}</span></b>personas habilitadas para operar solas</div>
   <div class="card"><b>${TU.length?cub:'–'}<span class="mut" style="font-size:18px"> / ${base.length}</span></b>documentos ${nl.length?'de la nueva línea ':''}con 2 personas nivel ≥3 en cada turno</div>
  </div>
  <section><h2>Qué falta hacer</h2>${todo.length?'<ul>'+todo.slice(0,14).join('')+'</ul>':'<p class="mut">Nada pendiente por ahora. Cuando haya borradores con datos por validar, fotos faltantes, documentos en revisión o evaluaciones próximas, aparecen aquí.</p>'}</section>
  <section class="row">${canW?'<a href="#manuales"><button class="p" data-act="nuevo">+ Nuevo documento</button></a>':''}<a href="#guia"><button>Cómo escribir un POEV</button></a></section>`;
}

/* ---------- MANUALES ---------- */
function vManuales(){
  return`<div class="row" style="justify-content:space-between"><h1>Documentos</h1>${canW?'<button class="p" data-act="nuevo">+ Nuevo documento</button>':''}</div>
  <div class="filters"><input id="fq" type="search" placeholder="Buscar por código, título o paso" value="${h(F.q)}">
  <select id="fe" aria-label="Etapa"><option value="">Todas las etapas</option>${etapas().map(e=>`<option value="${h(e.id)}" ${F.etapa===e.id?'selected':''}>${h(e.id+' · '+e.nombre)}</option>`).join('')}</select>
  <select id="fqs" aria-label="Queso"><option value="">Todos los quesos</option>${quesos().map(q=>`<option value="${h(q.id)}" ${F.queso===q.id?'selected':''}>${h(q.nombre)}</option>`).join('')}</select>
  <select id="fti" aria-label="Tipo"><option value="">Todos los tipos</option>${TIPOS.map(([c,n])=>`<option value="${c}" ${F.tipo===c?'selected':''}>${h(n)}</option>`).join('')}</select>
  <select id="fst" aria-label="Estado"><option value="">Todos los estados</option>${ESTADOS.map(e=>`<option ${F.estado===e?'selected':''}>${e}</option>`).join('')}</select></div>
  <label class="ck" style="margin:0"><input type="checkbox" id="fnl" ${F.nl?'checked':''}> Solo estaciones de la nueva línea</label>
  <div id="list"></div>`;
}
function listManuales(){
  const q=F.q.trim().toLowerCase();
  const L=poevs().filter(p=>(!F.etapa||p.etapa===F.etapa)&&(!F.tipo||tipoDe(p)===F.tipo)&&(!F.queso||(p.quesos||[]).includes(F.queso)||(p.quesos||[]).includes('TOD'))&&(F.estado?p.estado===F.estado:p.estado!=='Obsoleto')&&(!F.nl||p.nuevaLinea)&&(!q||[p.codigo,p.titulo,...(p.pasos||[]).map(s=>s.accion)].join(' ').toLowerCase().includes(q)));
  const el=$('#list');if(!el)return;
  if(!L.length){el.innerHTML='<div class="empty" style="margin-top:14px">No hay documentos con estos filtros.</div>';return}
  let last='';el.innerHTML=L.map(p=>{let hd='';if(p.etapa!==last){if(last)hd='</div>';last=p.etapa;hd+=`<h3 style="margin:22px 0 10px">${h(p.etapa)} · ${h(etName(p.etapa))}</h3><div class="grid">`}
    const n=(p.pasos||[]).length,f=(p.pasos||[]).filter(s=>s.foto).length,pd=pendCount(p);
    return hd+`<a class="card" href="#poev-${h(p.codigo.toLowerCase())}"><div class="row" style="justify-content:space-between"><b>${h(p.codigo)}</b><span class="${stCls(p.estado)}">${h(p.estado||'Borrador')} · v${h(p.version||0)}</span></div><div style="font-size:18px;font-weight:700;margin:6px 0">${h(p.titulo)}</div><div class="sm mut">${h(tipoNom(tipoDe(p)))} · ${(p.quesos||[]).map(qName).map(h).join(', ')||'Sin queso asignado'}</div><div class="sm" style="margin-top:6px">${vacio(p)?'Por levantar':`${n} pasos · ${f} con foto`}${pd?` · <span class="pc">${pd} por validar</span>`:''}${p.nuevaLinea?' · <b>Nueva línea</b>':''}</div>${(pr=>`<div class="row sm" style="gap:8px;margin-top:8px;flex-wrap:nowrap">${pgBar(pr)}<b style="white-space:nowrap">${pr} %</b></div>`)(progreso(p))}</a>`}).join('')+'</div>';
}
document.addEventListener('input',e=>{const t=e.target;if(t.id==='fq'){F.q=t.value;listManuales()}});
document.addEventListener('change',e=>{const t=e.target;
  if(t.id==='fe'){F.etapa=t.value;listManuales()}if(t.id==='fqs'){F.queso=t.value;listManuales()}if(t.id==='fst'){F.estado=t.value;listManuales()}if(t.id==='fti'){F.tipo=t.value;listManuales()}if(t.id==='fnl'){F.nl=t.checked;listManuales()}
  if(t.id==='mxe'){T.mxEtapa=t.value;render()}if(t.id==='mxnl'){T.mxNL=t.checked;render()}
  if(t.dataset.lv){setLevel(t.dataset.p,t.dataset.lv,+t.value)}
  if(t.dataset.ind){toggleInd(t.dataset.p,t.dataset.ind,t.checked)}
  if(t.dataset.k==='tipo'&&D&&Dnew){sync();drawEditor()}
});

/* ---------- DOCUMENTO ---------- */
const SEGBAD=/(puente|anula|desactiva|inhabilita|bypass|saltar|salt[ae]rse|retira[rn]?\s+la\s+guarda).{0,50}(seguridad|guarda|protecci|parada|enclavamiento|sensor|LOTO|bloqueo)/i;
function calidad(p){
  const sc=secciones(tipoDe(p)),tec=sc.filter(s=>s.tecnica&&sx(p,s.id).t&&!sx(p,s.id).na);
  const rows=Object.entries(TT).flatMap(([k,[f,l]])=>(p[k]||[]).filter(rowFull).map(r=>({n:l+': '+(r[f]||'sin nombre'),r})));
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
  const tabs=[['pasos','Paso a paso'],['ficha','Ficha rápida'],['completo','Documento completo'],['eval','Evaluación'],['hist','Versiones']];
  const acts=[];
  if(canW){
    if(est==='Borrador'||est==='En revisión')acts.push('<button class="p" data-act="editar">Editar</button>');
    if(est==='Borrador')acts.push('<button data-act="flujo" data-to="En revisión">Enviar a revisión</button>');
    if(est==='En revisión')acts.push('<button class="p" data-act="flujo" data-to="Aprobado">Aprobar</button><button data-act="flujo" data-to="Borrador">Devolver a borrador</button>');
    if(est==='Aprobado')acts.push('<button class="p" data-act="nuevaver">Nueva versión</button>');
    if(est!=='Obsoleto')acts.push('<button class="x" data-act="flujo" data-to="Obsoleto">Dejar obsoleto</button>');}
  const use=['<button class="p" data-act="entrenar">▶ Modo capacitación</button>'];
  if(dl){use.push('<button data-act="fichapr">🖨 Ficha de estación</button>','<button data-act="descargar">Documento PDF</button>');if(window.JSZip)use.push('<button data-act="docx">Word</button>')}
  if(canW)acts.push('<button data-act="duplicar">Duplicar como base</button>');
  const PR=window.PRO||{},body=tab==='ficha'?(PR.ficha?PR.ficha(P):fichaHTML(P)):tab==='completo'?(PR.paper?PR.paper(P):blocksHTML(model(P))):tab==='eval'?evalHTML(P):tab==='hist'?histHTML(P):pasosHTML(P);
  const ban=est==='Aprobado'?'':`<div class="card" style="background:${est==='Obsoleto'?'#777;color:#fff':'var(--y);color:var(--yi)'};margin:12px 0"><b>${est==='Obsoleto'?'OBSOLETO':'BORRADOR'}</b> · ${est==='Obsoleto'?'no usar, solo referencia':est==='En revisión'?'en revisión: no vigente hasta su aprobación':'no vigente hasta su aprobación'}</div>`;
  return`<p class="sm"><a href="#manuales">← Documentos</a> · ${h(p.etapa)} ${h(etName(p.etapa))}</p>
  <div class="row"><b>${h(code)}</b><span class="${stCls(est)}">${h(est)} · v${h(p.version||0)}</span><span class="chip">${h(tipoNom(tipoDe(p)))}</span>${p.nuevaLinea?'<span class="chip">Nueva línea</span>':''}</div><h1 style="margin-top:6px">${h(p.titulo)}</h1><p class="mut" style="margin:0">${(p.quesos||[]).map(qName).map(h).join(', ')||'Sin queso asignado'}${p.actualizado?' · actualizado '+fmtD(p.actualizado):''}</p>
  ${ban}${est==='Aprobado'?'':panelCalidad(P)}
  <div class="row acts" style="margin:12px 0">${use.join('')}</div>${acts.length?`<div class="row acts2"><span class="sm mut">Gestión:</span>${acts.join('')}</div>`:''}
  <div class="subtabs">${tabs.map(([k,t])=>`<button class="${k===tab?'on':''}" data-act="ptab" data-t="${k}">${t}</button>`).join('')}</div>${body}`;
}
function pasosHTML(p){
  const ps=p.pasos||[];if(!ps.length)return'<div class="empty">Todavía no tiene pasos. Toca Editar para agregarlos con foto.</div>';
  return`${ps.length>12?'<p class="warn">Tiene más de 12 pasos: según el estándar conviene dividirlo en dos documentos.</p>':''}<div class="steps">${ps.map((s,i)=>`<div class="step"><div class="ph">${s.foto?`<img src="${img(s.foto)}" alt="Paso ${i+1}" loading="lazy">`:'Falta foto'}<span class="n">${i+1}</span></div><div class="tx"><div class="ac">${pc(s.accion)}</div><div>${pc(s.punto)}</div>${s.sim||s.control?`<div class="row" style="margin-top:10px">${symHTML(s.sim)} <span class="sm">${pc(s.control)}</span></div>`:''}<div class="row sm" style="margin-top:8px">${origChip(s.origen)}${s.fuente?`<span class="mut">Fuente: ${h(s.fuente)}</span>`:''}</div></div></div>`).join('')}</div>`;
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
  const ps=(p.pasos||[]).slice(0,6),f=fichaParts(p),li=a=>a.length?'<ul>'+a.map(x=>'<li>'+pc(x)+'</li>').join('')+'</ul>':'<p class="mut sm">Sin datos todavía.</p>';
  return`<div class="fr"><div class="hd"><b>FICHA RÁPIDA DE ESTACIÓN · ${h(p.titulo)}</b><span>Queso(s): ${(p.quesos||[]).map(qName).map(h).join(', ')||'–'} · Basada en ${h(p.codigo)} v${h(p.version||0)} · ${h(p.estado==='Aprobado'?'vigente':'BORRADOR')} · ${fmtD(p.actualizado||today())}</span></div>
  <div class="ps">${ps.map((s,i)=>`<div>${s.foto?`<img src="${forPrint&&forPrint[s.foto]?forPrint[s.foto]:img(s.foto)}" alt="">`:'<div class="np">Falta foto</div>'}<p>${i+1}. ${pc(s.accion)} ${symHTML(s.sim)}</p></div>`).join('')||'<p class="mut" style="padding:8px">Sin pasos.</p>'}</div>
  ${(p.pasos||[]).length>6?'<p class="sm" style="margin:0 12px 8px">Tiene más de 6 pasos: la ficha muestra los 6 primeros. Revisar el documento completo o hacer dos fichas.</p>':''}
  <div class="bx"><div class="b1"><b>★ PUNTOS CRÍTICOS</b>${li(f.crit)}${f.fuera?`<p class="sm"><b>Si está fuera de rango:</b> ${pc(f.fuera.accion)}</p>`:''}</div><div class="b2"><b>⚠ SEGURIDAD</b>${li(f.seg)}<p class="sm"><b>EPP:</b> ${f.epp.map(h).join(' · ')||'–'}</p></div><div class="b3"><b>✋ PUNTOS CLAVE / ERRORES</b>${li(f.cla)}</div></div></div>`;
}
function tbl(head,rows){return rows.length?`<div class="scroll"><table class="stack"><thead><tr>${head.map(x=>'<th>'+h(x)+'</th>').join('')}</tr></thead><tbody>${rows.map(r=>'<tr>'+r.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')}</tbody></table></div>`:'<p class="mut sm">No aplica / sin datos.</p>'}
/* modelo del documento: una sola lista de bloques que alimenta la vista, el HTML para PDF y el Word */
function model(p){
  const tipo=tipoDe(p),sc=secciones(tipo),B=[],qs=(p.quesos||[]).filter(q=>q!=='TOD'),F2=p.firmas||{};
  const tb=(head,rows,w)=>B.push({t:'tbl',head,rows,w});
  const portada=()=>tb(['Dato','Valor'],[['Código',p.codigo],['Tipo de documento',tipoNom(tipo)],['Versión','v'+(p.version||0)],['Estado',(p.estado||'Borrador')+(p.estado==='Aprobado'?'':' (no vigente hasta su aprobación)')],['Etapa',(p.etapa||'')+' · '+etName(p.etapa)],['Tipos de queso',(p.quesos||[]).map(qName).join(', ')||'–'],['Última actualización',fmtD(p.actualizado)],['Elaboró',((F2.elaboro||{}).n||'')+((F2.elaboro||{}).c?' · '+F2.elaboro.c:'')]],[3,7]);
  if(!sc.some(s=>s.tabla==='portada'))portada();
  sc.forEach(s=>{
    const x=sx(p,s.id),T=s.tabla;B.push({t:'h',x:s.t});
    if(T==='portada'){portada();return}
    const m=[x.origen,x.fuente&&('Fuente: '+x.fuente)].filter(Boolean).join(' · ');if(m)B.push({t:'meta',x:m});
    if(x.na)B.push({t:'p',x:'No aplica'});if(x.t)B.push({t:'p',x:x.t});
    if(T==='responsables')tb(['Rol','Responsabilidad'],(p.responsables||[]).map(r=>[r.rol,r.resp]),[3,7]);
    else if(T==='epp')tb(['EPP / medida','Obligatorio'],(p.epp||[]).map(e=>[e.item,e.obl?'✔':'']),[8,2]);
    else if(T==='equipos')tb(['Ítem','Tipo','Especificación / código','Cantidad','Origen','Fuente'],(p.equipos||[]).map(e=>[e.item,e.tipo,e.espec,e.cant,e.origen,e.fuente]),[3,2,3,1,2,2]);
    else if(T==='parametros'){tb(['Parámetro','★','Valor objetivo','Rango aceptable','Frecuencia','Quién mide / registro','Acción si está fuera de rango','Origen','Fuente'],(p.parametros||[]).map(r=>[r.param,r.critico?'★':'',r.objetivo,r.rango,r.frec,r.quien,r.accion,r.origen,r.fuente]),[3,1,2,2,2,2,3,2,2]);
      if(qs.length&&(p.pq||[]).length){B.push({t:'h2',x:'Parámetros según tipo de queso'});tb(['Parámetro',...qs.map(qName)],(p.pq||[]).map(r=>[r.param,...qs.map(q=>(r.v||{})[q])]))}}
    else if(T==='diagrama'){if(p.diagrama)B.push({t:'img',id:p.diagrama});else B.push({t:'p',x:'Sin diagrama.'})}
    else if(T==='pasos')tb(['N°','Imagen','Acción','Punto clave','⚠ / Control','Origen','Fuente'],(p.pasos||[]).map((st,i)=>[String(i+1),st.foto?{img:st.foto}:'Falta foto',st.accion,st.punto,(st.sim||'')+' '+(st.control||''),st.origen,st.fuente]),[1,3,3,3,2,2,2]);
    else if(T==='componentes')tb(['Componente','Función','Origen','Fuente'],(p.componentes||[]).map(r=>[r.comp,r.func,r.origen,r.fuente]),[3,4,2,2]);
    else if(T==='controles')tb(['Punto de control','Qué se verifica','Criterio','Frecuencia','Registro','Si no cumple','Origen','Fuente'],(p.controles||[]).map(r=>[r.punto,r.verif,r.criterio,r.frec,r.reg,r.accion,r.origen,r.fuente]),[2,2,2,1,2,3,2,2]);
    else if(T==='fallas')tb(['Falla','Causa posible','Acción autorizada','A quién avisar','Origen','Fuente'],(p.fallas||[]).map(r=>[r.falla,r.causa,r.accion,r.aviso,r.origen,r.fuente]),[2,2,3,2,2,2]);
    else if(T==='anexos'){const auto=(p.pasos||[]).map((st,i)=>st.foto?null:['Foto sugerida · paso '+(i+1),'Mostrar: '+(st.accion||PC),'Sección 13, paso '+(i+1),'[Espacio para fotografía]']).filter(Boolean);const own=(p.anexos||[]).map(a=>[a.titulo,a.desc,a.ubic,a.foto?{img:a.foto}:'[Espacio para fotografía]']);tb(['Título','Descripción','Ubicación','Foto'],[...own,...auto],[3,4,3,3])}
    else if(T==='codigo')tb(['Dato','Valor'],[['Código del documento',p.codigo],['Tipo de documento',tipoNom(tipo)]],[3,7]);
    else if(T==='version')tb(['Dato','Valor'],[['Versión','v'+(p.version||0)],['Fecha de última actualización',fmtD(p.actualizado)],['Estado',p.estado||'Borrador']],[3,7]);
    else if(T==='errores')tb(['Error típico','Consecuencia','Cómo evitarlo'],(p.errores||[]).map(e=>[e.error,e.cons,e.evitar]));
    else if(T==='registros')tb(['Registro / documento','Código','Dónde se archiva'],(p.registros||[]).map(e=>[e.reg,e.cod,e.donde]));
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
function blocksHTML(B,pr){return B.map(b=>b.t==='h'?`<h3>${h(b.x)}</h3>`:b.t==='h2'?`<h4>${h(b.x)}</h4>`:b.t==='meta'?`<p class="sm mut">${h(b.x)}</p>`:b.t==='p'?`<p style="white-space:pre-line">${pc(b.x)}</p>`:b.t==='img'?`<img src="${pr&&pr[b.id]?pr[b.id]:img(b.id)}" alt="Diagrama" style="max-width:100%;border-radius:10px">`:tbl(b.head,b.rows.map(r=>r.map(c=>cellHTML(c,pr))))).join('')}
function evalQs(p){
  const q=[{q:'¿Qué EPP es obligatorio en esta operación?',a:(p.epp||[]).filter(e=>e.obl).map(e=>e.item).join(', ')||'Según la sección de seguridad'}];
  (p.parametros||[]).filter(x=>x.critico).forEach(x=>q.push({q:`¿Cuál es el rango de ${x.param} y qué haces si está fuera de rango?`,a:`${x.objetivo||''} ${x.rango?'('+x.rango+')':''} / ${x.accion||''}`}));
  (p.pasos||[]).forEach((s,i)=>{if((s.sim||'').includes('★'))q.push({q:`Paso ${i+1} ★ (${s.accion}): ¿cómo sabes que quedó bien?`,a:s.punto||''});if((s.sim||'').includes('⚠'))q.push({q:`Paso ${i+1} ⚠ (${s.accion}): ¿cuál es el riesgo y cómo lo evitas?`,a:s.control||s.punto||''})});
  if((p.registros||[]).length)q.push({q:'¿En qué registro anotas esta operación?',a:(p.registros||[]).map(r=>r.reg).join(', ')});
  return q;
}
function evalHTML(p){
  const q=evalQs(p);
  return`${p.estado!=='Aprobado'?'<p class="warn">Este documento sigue en borrador: la evaluación sirve de práctica y no habilita oficialmente hasta que se apruebe.</p>':''}<p>Aprueba con <b>80 % o más</b> en preguntas <b>y 100 %</b> de los pasos ★ y ⚠ bien hechos. Al aprobar, la persona pasa a <b>nivel 3</b> en la matriz.</p>
  ${canW?'<p><button class="p" data-act="evaluar">Evaluar a una persona</button> <button data-act="registrar">Registrar capacitación</button></p>':''}
  <h3>A. Preguntas (${q.length})</h3>${tbl(['N°','Pregunta','Respuesta esperada'],q.map((x,i)=>[String(i+1),pc(x.q),pc(x.a)]))}
  <h3>B. Observación práctica</h3>${tbl(['Paso','Acción','★/⚠'],(p.pasos||[]).map((s,i)=>[String(i+1),pc(s.accion),symHTML(s.sim)]))}
  <h3>Personas en este documento</h3>${tbl(['Persona','Turno','Nivel'],personas().map(x=>[`<a href="#persona-${h(x.id)}">${h(x.nombre)}</a>`,h(x.turno),`${lv(x,p.codigo)} · ${NIV[lv(x,p.codigo)]}`]))}`;
}
function histHTML(p){
  setTimeout(loadVersions,0,p.codigo);
  return`<h3>Control de cambios</h3>${tbl(['Versión','Fecha','Descripción','Responsable'],(p.cambios||[]).map(c=>['v'+h(c.v),fmtD(c.fecha),pc(c.desc),pc(c.resp)]))}<h3>Versiones archivadas (aprobadas y obsoletas)</h3><div id="vers"><p class="mut">Cargando…</p></div>`;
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

/* ---------- modal ---------- */
function modal(title,body,foot,id='#modal',cls=''){
  $(id).innerHTML=`<div class="modal"><div class="box ${cls}" role="dialog" aria-modal="true" aria-label="${h(title)}"><div class="mh"><h2>${h(title)}</h2>${foot||''}<button data-act="cerrar" data-m="${id}" aria-label="Cerrar">✕</button></div><div class="mb">${body}</div></div></div>`;
  document.body.style.overflow='hidden';
}
function closeModal(id='#modal'){$(id).innerHTML='';if(!$('#modal').innerHTML&&!$('#modal2').innerHTML)document.body.style.overflow=''}
const val=id=>{const e=document.getElementById(id);return e?e.value.trim():''};

/* ---------- POEV editor ---------- */
let D=null,Dnew=false,lastF=null;
const OPC={responsables:[['rol','Rol'],['resp','Responsabilidad']],epp:[['item','EPP / medida'],['obl','Obligatorio','chk']],errores:[['error','Error típico'],['cons','Consecuencia'],['evitar','Cómo evitarlo']],registros:[['reg','Registro / documento'],['cod','Código'],['donde','Dónde se archiva']]};
const TBLS={...OPC,
  equipos:[['item','Ítem'],['tipo','Tipo (equipo / herramienta / insumo / químico)'],['espec','Especificación / código'],['cant','Cantidad'],['origen','Origen','sel'],['fuente','Fuente','src']],
  componentes:[['comp','Componente'],['func','Función'],['origen','Origen','sel'],['fuente','Fuente','src']],
  parametros:[['param','Parámetro'],['critico','★ crítico','chk'],['objetivo','Valor objetivo'],['rango','Rango aceptable'],['frec','Frecuencia'],['quien','Quién mide / registro'],['accion','Acción si está fuera de rango'],['origen','Origen','sel'],['fuente','Fuente','src']],
  controles:[['punto','Punto de control'],['verif','Qué se verifica'],['criterio','Criterio / valor'],['frec','Frecuencia'],['reg','Registro'],['accion','Si no cumple'],['origen','Origen','sel'],['fuente','Fuente','src']],
  fallas:[['falla','Falla'],['causa','Causa posible'],['accion','Acción autorizada'],['aviso','A quién avisar'],['origen','Origen','sel'],['fuente','Fuente','src']]};
function blankDoc(et,tipo){return{tipo:tipo||'POEV',titulo:'',etapa:et||'',quesos:[],version:0,estado:'Borrador',nuevaLinea:false,sec:{},responsables:[{rol:'Operador',resp:'Ejecuta el procedimiento y registra'},{rol:'Supervisor / Jefe de turno',resp:'Verifica cumplimiento y aprueba desviaciones'},{rol:'Calidad',resp:'Controla parámetros críticos y libera'}],epp:[{item:'Cofia y mascarilla',obl:true},{item:'Botas de seguridad',obl:true},{item:'Guantes '+PC,obl:false},{item:'Protección auditiva',obl:false},{item:'Bloqueo de energía (LOTO)',obl:false}],equipos:[],componentes:[],parametros:[],pq:[],controles:[],fallas:[],pasos:[],errores:[],registros:[],anexos:[],cambios:[{v:0,fecha:today(),desc:'Creación del documento',resp:yo()}],firmas:(E=>({elaboro:{n:E.elabN||ME.name,c:E.elabC,f:today()},valido:{},reviso:{n:E.revN,c:E.revC},aprobo:{n:E.aprobN,c:E.aprobC}}))(EMP()),pendientes:''}}
function openEditor(code){
  Dnew=!code;D=code?structuredClone({...S.poev[code],codigo:code}):{...blankDoc(F.etapa||'',F.tipo||'POEV'),codigo:''};
  ['responsables','epp','equipos','componentes','parametros','pq','controles','fallas','pasos','errores','registros','anexos','cambios'].forEach(k=>D[k]=D[k]||[]);D.firmas=D.firmas||{};D.sec=D.sec||{};
  Ddirty=false;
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
function inp(k,v,ph,type){return type==='ta'?`<textarea data-k="${k}" placeholder="${h(ph||'')}" aria-label="${h(ph||'')}">${h(v)}</textarea>`:type==='chk'?`<label class="ck"><input type="checkbox" data-k="${k}" ${v?'checked':''}> ${h(ph)}</label>`:`<input data-k="${k}" value="${h(v)}" placeholder="${h(ph||'')}" aria-label="${h(ph||'')}" ${type==='date'?'type="date"':''} ${type==='src'?'list="fl"':''}>`}
function selO(k,v,l){return`<select data-k="${k}" aria-label="${h(l)}"><option value="">${h(l)} (sin clasificar)</option>${ORIG.map(o=>`<option ${v===o?'selected':''}>${o}</option>`).join('')}</select>`}
function tblEd(key){const cols=TBLS[key];return`<div class="et">${(D[key]||[]).map((r,i)=>`<div class="r">${cols.map(([c,l,t])=>t==='chk'?inp(`${key}.${i}.${c}`,r[c],l,'chk'):t==='sel'?selO(`${key}.${i}.${c}`,r[c],l):inp(`${key}.${i}.${c}`,r[c],l,t)).join('')}<button class="x sm" data-act="rowdel" data-key="${key}" data-i="${i}" aria-label="Borrar fila">✕</button></div>`).join('')}</div><button class="sm" data-act="rowadd" data-key="${key}" style="margin-top:8px">+ Agregar fila</button>`}
function pasosEd(){return`<p class="sm mut">1 paso = 1 foto = 1 acción. Verbo primero, máximo 15 palabras. El detalle va en Punto clave (cómo + por qué). Marca si es práctica observada o procedimiento autorizado.</p>${D.pasos.length>12?'<p class="warn">Más de 12 pasos: divide en dos documentos.</p>':''}
  <div style="display:grid;gap:10px">${D.pasos.map((s,i)=>{const w=(s.accion||'').trim().split(/\s+/).filter(Boolean).length;return`<div class="se"><div><div class="th">${s.foto?`<img src="${img(s.foto)}" alt="">`:'Sin foto'}</div><div class="row" style="margin-top:6px;gap:4px">${assets?`<button class="sm" data-act="foto" data-i="${i}">${s.foto?'Cambiar':'📷 Foto'}</button>`:''}${s.foto?`<button class="x sm" data-act="fotodel" data-i="${i}">Quitar</button>`:''}</div></div>
  <div><b>Paso ${i+1}</b><input data-k="pasos.${i}.accion" value="${h(s.accion)}" placeholder="Verbo + objeto (Abrir, Verificar, Agregar…)" aria-label="Acción" style="margin:4px 0">${w>15?`<div class="warn">${w} palabras: máximo 15</div>`:''}
  <textarea data-k="pasos.${i}.punto" placeholder="Punto clave: cómo + por qué" aria-label="Punto clave" style="min-height:60px">${h(s.punto)}</textarea>
  <div class="row" style="gap:2px 12px">${SYMS.map(x=>`<label class="ck"><input type="checkbox" data-sim="${x[0]}" data-i="${i}" ${(s.sim||'').includes(x[0])?'checked':''}> <span class="sym ${x[1]}">${x[0]}</span></label>`).join('')}</div>
  <input data-k="pasos.${i}.control" value="${h(s.control)}" placeholder="Riesgo o control (opcional)" aria-label="Riesgo o control">
  <div class="row" style="flex-wrap:nowrap;margin-top:6px">${selO(`pasos.${i}.origen`,s.origen,'Origen')}${inp(`pasos.${i}.fuente`,s.fuente,'Fuente (F-001…)','src')}</div>
  <div class="row" style="margin-top:6px;gap:4px"><button class="sm" data-act="mv" data-i="${i}" data-d="-1" ${i?'':'disabled'} aria-label="Subir">↑</button><button class="sm" data-act="mv" data-i="${i}" data-d="1" ${i<D.pasos.length-1?'':'disabled'} aria-label="Bajar">↓</button><button class="x sm" data-act="pdel" data-i="${i}">Borrar paso</button></div></div></div>`}).join('')}</div>
  <button class="d" data-act="padd" style="margin-top:10px">+ Agregar paso</button>`}
function anexosEd(){return`<p class="sm mut">Los pasos sin foto aparecen solos como fotos sugeridas. Aquí agregas fotos adicionales: título y descripción de lo que debe mostrar.</p><div style="display:grid;gap:10px">${D.anexos.map((a,i)=>`<div class="se"><div><div class="th">${a.foto?`<img src="${img(a.foto)}" alt="">`:'Sin foto'}</div><div class="row" style="margin-top:6px;gap:4px">${assets?`<button class="sm" data-act="foto" data-i="ax${i}">${a.foto?'Cambiar':'📷 Foto'}</button>`:''}${a.foto?`<button class="x sm" data-act="fotodel" data-i="ax${i}">Quitar</button>`:''}</div></div><div>${inp(`anexos.${i}.titulo`,a.titulo,'Título de la foto')}<textarea data-k="anexos.${i}.desc" placeholder="Descripción: qué debe mostrar" aria-label="Descripción" style="min-height:60px;margin-top:4px">${h(a.desc)}</textarea>${inp(`anexos.${i}.ubic`,a.ubic,'Ubicación sugerida (sección / paso)')}<button class="x sm" data-act="rowdel" data-key="anexos" data-i="${i}">Borrar</button></div></div>`).join('')}</div><button class="d" data-act="rowadd" data-key="anexos" style="margin-top:10px">+ Agregar foto</button>`}
function secEd(s){
  const x=D.sec[sk(s.id)]||{},k='sec.'+sk(s.id),T=s.tabla,auto=['cambios','firmas','aprobacion','portada','codigo','version'].includes(T);
  let b=s.ayuda?`<p class="sm mut">${h(s.ayuda)}</p>`:'';
  if(['advertencias','detencion'].includes(s.id))b+='<p class="warn">Nunca se propone anular, puentear ni retirar un dispositivo de seguridad.</p>';
  if(!auto){
    if(!s.sinTexto)b+=inp(k+'.t',x.t,'Texto de la sección','ta')+`<div class="row" style="flex-wrap:nowrap;margin-top:6px">${selO(k+'.origen',x.origen,'Origen')}${inp(k+'.fuente',x.fuente,'Fuente (F-001…)','src')}</div>`;
    b+=inp(k+'.na',x.na,'No aplica a este documento','chk');
  }
  if(TBLS[T]){b+=tblEd(T);
    if(T==='parametros'){const qsel=(D.quesos||[]).filter(q=>q!=='TOD');if(qsel.length)b+=`<label>Parámetros que cambian según el tipo de queso</label><div class="et">${D.pq.map((r,i)=>`<div class="r">${inp(`pq.${i}.param`,r.param,'Parámetro')}${qsel.map(q=>inp(`pq.${i}.v.${q}`,(r.v||{})[q],qName(q))).join('')}<button class="x sm" data-act="pqdel" data-i="${i}" aria-label="Borrar fila">✕</button></div>`).join('')}</div><button class="sm" data-act="pqadd" style="margin-top:8px">+ Agregar parámetro por queso</button>`}}
  else if(T==='pasos')b+=pasosEd();
  else if(T==='anexos')b+=anexosEd();
  else if(T==='diagrama')b+=`<div class="se"><div class="th">${D.diagrama?`<img src="${img(D.diagrama)}" alt="">`:'Sin diagrama'}</div><div class="row">${assets?`<button class="sm" data-act="foto" data-i="diag">${D.diagrama?'Cambiar imagen':'Subir imagen'}</button>`:''}${D.diagrama?'<button class="x sm" data-act="fotodel" data-i="diag">Quitar</button>':''}</div></div>`;
  else if(T==='firmas'||T==='aprobacion')b+=[['elaboro','Elaboró'],['valido','Validó (operador)'],['reviso','Revisó'],['aprobo','Aprobó']].map(([q,l])=>`<label>${l}</label><div class="row" style="flex-wrap:nowrap">${inp(`firmas.${q}.n`,(D.firmas[q]||{}).n,'Nombre')}${inp(`firmas.${q}.c`,(D.firmas[q]||{}).c,'Cargo')}${inp(`firmas.${q}.f`,(D.firmas[q]||{}).f,'Fecha','date')}</div>`).join('');
  else if(T==='cambios')b+='<p class="sm">Se registra solo cada vez que cambia el estado o se crea una versión.</p>';
  else if(auto)b+='<p class="sm mut">Se completa automáticamente con los datos del documento.</p>';
  return`<fieldset id="es-${h(sk(s.id))}"><legend>${h(s.t)}</legend>${b}</fieldset>`;
}
function drawEditor(){
  const e=$('#ed');if(!e)return;const tipo=D.tipo||'POEV';
  e.innerHTML=`<fieldset id="es-ident"><legend>Identificación</legend>
  <label>Tipo de documento</label><select data-k="tipo" ${Dnew?'':'disabled'}>${TIPOS.map(([c,n])=>`<option value="${c}" ${tipo===c?'selected':''}>${h(n)}</option>`).join('')}</select>
  <label>Etapa</label><select data-k="etapa" ${Dnew?'':'disabled'}><option value="">Elegir etapa…</option>${etapas().map(x=>`<option value="${h(x.id)}" ${D.etapa===x.id?'selected':''}>${h(x.id+' · '+x.nombre)}</option>`).join('')}</select>
  ${Dnew?'<p class="sm mut">El código se asigna solo: TIPO-ETAPA-NNN. Todo documento nace como borrador.</p>':`<p class="sm"><b>${h(D.codigo)}</b> · v${h(D.version)} · ${h(D.estado)}</p>`}
  <label>Título (una operación, un equipo o un tema)</label>${inp('titulo',D.titulo,'Ej.: Adición de fermento y cuajo en tina')}
  <label>Tipos de queso</label><div class="row">${[...quesos(),{id:'TOD',nombre:'Todos'}].map(q=>`<label class="ck"><input type="checkbox" data-q="${h(q.id)}" ${(D.quesos||[]).includes(q.id)?'checked':''}> ${h(q.nombre)}</label>`).join('')}</div>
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
  const code=Dnew?nextCode(D.etapa,D.tipo||'POEV'):D.codigo;const data={...D};delete data.codigo;data.actualizado=today();
  if(!Dnew&&data.estado==='En revisión'){data.estado='Borrador';data.cambios=[...(data.cambios||[]),{v:data.version||0,fecha:today(),desc:'Editado durante la revisión: vuelve a borrador',resp:yo()}]}
  const b=document.querySelectorAll('[data-act=guardar]');b.forEach(x=>x.disabled=true);
  if(await write('poev/'+code,data)){edClear();Ddirty=false;toast('Guardado '+code);closeModal();D=null;location.hash='poev-'+code.toLowerCase();render()}else b.forEach(x=>x.disabled=false);
}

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
  const extra=to==='En revisión'?`<label>Validó en terreno (operador)</label><input id="fv" value="${h((f.valido||{}).n)}" placeholder="Nombre del operador"><label>Revisor (supervisor / calidad)</label><input id="fs" value="${h((f.reviso||{}).n||EMP().revN)}" placeholder="Nombre del revisor"><label>Fecha de envío</label><input id="ff" type="date" value="${today()}">`:to==='Aprobado'?`<label>Revisó (supervisor / calidad)</label><input id="fs" value="${h((f.reviso||{}).n||EMP().revN)}"><label>Aprobó (personal autorizado)</label><input id="fn" value="${h((f.aprobo||{}).n||EMP().aprobN)}"><label>Fecha de aprobación</label><input id="ff" type="date" value="${today()}">`:'';
  modal(to==='Obsoleto'?'Dejar obsoleto':to==='Borrador'?'Devolver a borrador':'Cambiar a '+to,`<p>${h(code)} · ${h(p.titulo)}</p>${extra}<label>Comentario para el control de modificaciones</label><input id="fc" value="${h(to==='En revisión'?'Enviado a revisión':to==='Aprobado'?'Aprobado por personal autorizado':to==='Obsoleto'?'Retirado de uso':'')}"><label>Responsable</label><input id="fr" value="${h(yo())}"><p><button class="p" data-act="flujo-ok" data-to="${h(to)}" data-c="${h(code)}">Confirmar</button></p>`);
}
async function flujoOk(code,to){
  const p=structuredClone(S.poev[code]);p.firmas=p.firmas||{};p.cambios=p.cambios||[];
  if(to==='En revisión'){if(!val('fs')){toast('Indica quién revisa');return}p.firmas.valido={...(p.firmas.valido||{}),n:val('fv'),f:val('ff')};p.firmas.reviso={...(p.firmas.reviso||{}),n:val('fs'),f:val('ff')}}
  if(to==='Aprobado'){if(!val('fs')||!val('fn')){toast('Faltan revisor y aprobador');return}p.firmas.reviso={...(p.firmas.reviso||{}),n:val('fs'),f:p.firmas.reviso&&p.firmas.reviso.f||val('ff')};p.firmas.aprobo={...(p.firmas.aprobo||{}),n:val('fn'),f:val('ff')};p.fechaAprob=val('ff');if(!(p.version>0))p.version=1}
  p.cambios.push({v:p.version||0,fecha:today(),desc:(val('fc')||to)+' → '+to,resp:val('fr')});p.estado=to;p.actualizado=today();
  if(to==='Aprobado'&&!await write(`poev/${code}/versiones/v${p.version}`,{...p,archivado:today()}))return;
  if(await write('poev/'+code,p)){closeModal();toast(code+': '+to)}
}
function nuevaVer(code){modal('Nueva versión de '+code,`<p>La versión actual (v${h(S.poev[code].version)}) queda archivada como obsoleta y se abre un borrador v${(+S.poev[code].version||0)+1}. Hay que revisarla y aprobarla de nuevo, y volver a evaluar a las personas.</p><label>¿Qué cambia?</label><input id="fc"><label>Responsable</label><input id="fr" value="${h(yo())}"><p><button class="p" data-act="nuevaver-ok" data-c="${h(code)}">Crear versión</button></p>`)}
async function nuevaVerOk(code){
  const p=structuredClone(S.poev[code]);if(!val('fc')){toast('Describe el cambio');return}
  if(!await write(`poev/${code}/versiones/v${p.version||0}`,{...p,estado:'Obsoleto',archivado:today()}))return;
  p.version=(+p.version||0)+1;p.estado='Borrador';p.cambios=[...(p.cambios||[]),{v:p.version,fecha:today(),desc:val('fc'),resp:val('fr')}];p.firmas={...(p.firmas||{}),valido:{},reviso:{},aprobo:{...((p.firmas||{}).aprobo||{}),f:''}};p.actualizado=today();delete p.fechaAprob;
  if(await write('poev/'+code,p)){closeModal();toast('Borrador v'+p.version+' creado')}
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
  const B=model(p),zip=new JSZip(),ids=new Set(),info={},E=EMP();let n=0,did=0;if(E.logo)ids.add(E.logo);
  B.forEach(b=>{if(b.t==='img')ids.add(b.id);if(b.t==='tbl')b.rows.forEach(r=>r.forEach(c=>{if(c&&c.img)ids.add(c.img)}))});
  await Promise.all([...ids].map(async id=>{try{const r=await fetch(img(id));if(!r.ok)return;const bl=await r.blob(),url=URL.createObjectURL(bl);const dim=await new Promise(res=>{const im=new Image();im.onload=()=>res([im.naturalWidth,im.naturalHeight]);im.onerror=()=>res(null);im.src=url});URL.revokeObjectURL(url);if(!dim)return;const k=++n,ext=/png/.test(bl.type)?'png':'jpeg';zip.file('word/media/image'+k+'.'+ext,bl);info[id]={rid:'rIdImg'+k,name:'image'+k+'.'+ext,w:dim[0],h:dim[1]}}catch(e){}}));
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
  B.forEach(b=>{if(b.t==='h')body.push(wpar(b.x,{st:'Heading1'}));else if(b.t==='h2')body.push(wpar(b.x,{st:'Heading2'}));else if(b.t==='meta')body.push(wpar(b.x,{i:1,c:'5B6873',sz:18}));else if(b.t==='p')body.push(wpar(b.x));else if(b.t==='img')body.push(picP(b.id,15));else body.push(wtbl(b.head,b.rows,b.w))});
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

/* ---------- QUESOS ---------- */
function vQuesos(){
  const Q=quesos();
  return`<div class="row" style="justify-content:space-between"><h1>Tipos de queso</h1>${canW?'<button class="p" data-act="queso">+ Agregar queso</button>':''}</div>
  <p class="mut">Matriz de parámetros por variedad. Lista tentativa del kit: confirmar en la semana 1 qué variedades se elaboran realmente. Lo vacío está <span class="pc">${h(PC)}</span>.</p>
  <div class="scroll"><table><thead><tr><th>Parámetro</th>${Q.map(q=>`<th>${canW?`<a href="#quesos" data-act="queso" data-id="${h(q.id)}">${h(q.nombre)} ✎</a>`:h(q.nombre)}<div class="sm">${h(q.id)}</div></th>`).join('')}</tr></thead>
  <tbody>${QF.map(([k,l])=>`<tr><th>${h(l)}</th>${Q.map(q=>`<td>${q[k]?pc(q[k]):'<span class="pc sm">'+h(PC)+'</span>'}</td>`).join('')}</tr>`).join('')}
  <tr><th>POEV asociados</th>${Q.map(q=>`<td>${activos().filter(p=>(p.quesos||[]).includes(q.id)).map(p=>`<a href="#poev-${h(p.codigo.toLowerCase())}">${h(p.codigo)}</a>`).join('<br>')||'–'}</td>`).join('')}</tr></tbody></table></div>`;
}
function quesoForm(id){const q=id?S.quesos[id]:{};
  modal(id?'Editar '+(q.nombre||id):'Nuevo tipo de queso',`<div class="row" style="flex-wrap:nowrap"><div style="flex:1"><label>Código (3 letras)</label><input id="qc" value="${h(id||'')}" ${id?'disabled':''} maxlength="3" style="text-transform:uppercase"></div><div style="flex:3"><label>Nombre</label><input id="qn" value="${h(q.nombre)}"></div></div>
  ${QF.map(([k,l])=>k==='seProduce'?`<label>${l}</label><select id="q_${k}">${['Por confirmar','Sí','No'].map(o=>`<option ${q[k]===o?'selected':''}>${o}</option>`).join('')}</select>`:`<label>${h(l)}</label><input id="q_${k}" value="${h(q[k])}" placeholder="${h(PC)}">`).join('')}
  <p class="row"><button class="p" data-act="queso-ok" data-id="${h(id||'')}">Guardar</button>${id?`<button class="x" data-act="queso-del" data-id="${h(id)}">Borrar</button>`:''}</p>`)}
async function quesoOk(id){const c=(id||val('qc')).toUpperCase();if(!/^[A-Z]{2,4}$/.test(c)){toast('Código de 2 a 4 letras');return}if(!val('qn')){toast('Falta el nombre');return}
  const d={...(S.quesos[c]||{}),nombre:val('qn'),orden:(S.quesos[c]||{}).orden||Object.keys(S.quesos).length+1};QF.forEach(([k])=>d[k]=val('q_'+k));
  if(await write('quesos/'+c,d)){closeModal();toast('Guardado')}}

/* ---------- CAPACITACIÓN ---------- */
function habilitado(x){return x.estacion&&lv(x,x.estacion)>=3&&lv(x,'IND-SEG')>=3?(!x.limpieza||lv(x,x.limpieza)>=3):false}
function mxCols(){return[...IND.map(([c,n])=>({codigo:c,titulo:n,ind:1})),...activos().filter(p=>(!T.mxEtapa||p.etapa===T.mxEtapa)&&(!T.mxNL||p.nuevaLinea))]}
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
  <p class="sm mut">0 no capacitado · 1 inducción/demostración · 2 práctica supervisada · 3 opera solo · 4 instructor. ↻ = capacitado en una versión anterior del POEV. Meta: 2 personas con nivel ≥3 por POEV y por turno.</p>
  <div class="scroll"><table class="mx"><thead><tr><th>Nombre</th><th>Turno</th><th>Estación</th>${C.map(c=>`<th title="${h(c.titulo)}">${c.ind?h(c.codigo):`<a href="#poev-${h(c.codigo.toLowerCase())}">${h(c.codigo.replace('POEV-',''))}</a>`}</th>`).join('')}<th>≥3</th><th>%</th></tr></thead>
  <tbody>${P.map(x=>{const n=C.filter(c=>lv(x,c.codigo)>=3).length;return`<tr><td><a href="#persona-${h(x.id)}">${h(x.nombre)}</a>${habilitado(x)?' <span class="good" title="Habilitado para operar solo">✔</span>':''}</td><td>${h(x.turno)}</td><td>${h((x.estacion||'').replace('POEV-',''))}</td>${C.map(c=>{const l=lv(x,c.codigo),old=!c.ind&&l>=3&&S.poev[c.codigo]&&+((x.nivV||{})[c.codigo]??S.poev[c.codigo].version)<+S.poev[c.codigo].version;return`<td class="lv${l}">${canW?`<select data-lv="${h(c.codigo)}" data-p="${h(x.id)}" class="lv${l}" aria-label="Nivel ${h(x.nombre)} ${h(c.codigo)}">${[0,1,2,3,4].map(v=>`<option ${v===l?'selected':''}>${v}</option>`).join('')}</select>`:l}${old?'↻':''}</td>`}).join('')}<td><b>${n}</b></td><td>${Math.round(n/(C.length||1)*100)}%</td></tr>`}).join('')}</tbody>
  <tfoot>${TU.map(t=>`<tr><th colspan="3">Turno ${h(t)}: personas nivel ≥3</th>${C.map(c=>{const v=cov(c.codigo,t);return`<td class="${v<2?'bad':'good'}">${v}</td>`}).join('')}<td></td><td></td></tr>`).join('')}
  <tr><th colspan="3">Instructores (nivel 4)</th>${C.map(c=>`<td>${P.filter(x=>lv(x,c.codigo)>=4).length}</td>`).join('')}<td></td><td></td></tr></tfoot></table></div>`;
}
async function setLevel(pid,code,n){const x=S.personas[pid];if(!x)return;const nv={...(x.niveles||{}),[code]:n},vv={...(x.nivV||{})};if(S.poev[code])vv[code]=S.poev[code].version||0;
  if(await write('personas/'+pid,{niveles:nv,nivV:vv},true))toast(`${x.nombre}: nivel ${n} en ${code}`)}
function personasHTML(){const P=personas();if(!P.length)return'<div class="empty">Sin personas todavía.</div>';
  return tbl(['Nombre','Cargo','Turno','Estación','Ingreso','Estado'],P.map(x=>[`<a href="#persona-${h(x.id)}">${h(x.nombre)}</a>`,h(x.cargo),h(x.turno),h(x.estacion),fmtD(x.fechaIngreso),habilitado(x)?'<span class="good">Habilitado</span>':'En entrenamiento']))}
function registroHTML(){const R=Object.entries(S.capac).map(([id,r])=>({id,...r})).sort((a,b)=>(b.fecha||'').localeCompare(a.fecha||''));
  if(!R.length)return'<div class="empty">Sin registros. Se crean al evaluar o al registrar una capacitación desde un POEV o una persona.</div>';
  return tbl(['Fecha','Trabajador','POEV','Versión','Instructor','Tipo','Horas','Nota','★/⚠ OK','Resultado','Nivel'],R.map(r=>[fmtD(r.fecha),S.personas[r.persona]?`<a href="#persona-${h(r.persona)}">${h(S.personas[r.persona].nombre)}</a>`:'–',h(r.poev),h(r.version),h(r.instructor),h(r.tipo),h(r.horas),r.nota!=null&&r.nota!==''?h(r.nota)+'%':'',h(r.pasosOK),r.resultado==='Aprobado'?'<span class="good">Aprobado</span>':h(r.resultado),h(r.nivel)]))}
function indSecs(){return(S.config.induccion||{}).secciones||[]}
function inducHTML(){const sc=indSecs();return`<p>Checklist del día 1, antes de entrar a la estación. Se marca por persona en su ficha.</p>${sc.map(s=>`<h3>${h(s.t)}</h3><ul>${s.items.map(i=>'<li>'+h(i)+'</li>').join('')}</ul>`).join('')||'<p class="mut">Sin checklist cargado.</p>'}`}
function nivelesHTML(){return`<h3>Niveles de competencia</h3>${tbl(['Nivel','Significado','Puede operar solo'],NIV.map((n,i)=>[String(i),h(n),i>=3?'Sí':'No']))}
<h3>Método de enseñanza en la estación</h3><ol><li><b>Preparar:</b> explicar para qué sirve la operación, mostrar la ficha rápida y el EPP.</li><li><b>Mostrar:</b> el instructor hace la operación completa diciendo cada paso, el punto clave y por qué.</li><li><b>Practicar:</b> la persona nueva la hace explicando cada paso; se repite hasta que salga bien 3 veces seguidas.</li><li><b>Verificar:</b> opera con supervisión cercana y luego se aplica la evaluación del POEV.</li></ol>
<p><b>Criterio de aprobación:</b> 80 % o más en preguntas y 100 % de los pasos ★ y ⚠ bien hechos.</p><p><b>Regla de seguridad:</b> nadie opera solo una estación sin nivel 3 en el POEV de esa estación, en su POEV de limpieza y en la inducción de seguridad.</p>`}
function vPersona(id){
  const x=S.personas[id];if(!x)return'<p>Persona no encontrada. <a href="#capacitacion">Volver</a></p>';const X={id,...x};
  const est=x.estacion,lim=x.limpieza,e2=x.estacion2,d0=x.fechaIngreso;
  const rows=[['Día 1 (mañana)',fmtD(d0),'Inducción: empresa, seguridad, BPM, recorrido, flujo leche → queso','Nivel 1 en IND-SEG e IND-BPM',lv(X,'IND-SEG')>=1&&lv(X,'IND-BPM')>=1],
   ['Día 1 (tarde)',fmtD(d0),'Ficha rápida y demostración en '+(est||'la estación'),'Nivel 1 en estación',est&&lv(X,est)>=1],
   ['Días 2–3',d0?fmtD(addBiz(d0,1))+' a '+fmtD(addBiz(d0,2)):'','Práctica supervisada en la estación y en su limpieza'+(lim?' ('+lim+')':''),'Nivel 2',est&&lv(X,est)>=2&&(!lim||lv(X,lim)>=2)],
   ['Días 4–5',d0?fmtD(addBiz(d0,3))+' a '+fmtD(addBiz(d0,4)):'','Evaluación del POEV de la estación y de limpieza','Nivel 3: opera solo',est&&lv(X,est)>=3&&(!lim||lv(X,lim)>=3)],
   ['Semana 2',d0?fmtD(addBiz(d0,5))+' a '+fmtD(addBiz(d0,9)):'','Segunda estación (polivalencia)'+(e2?': '+e2:''),'Nivel 3 en 2 estaciones',e2&&lv(X,e2)>=3],
   ['Mes 1','','Revisión de la matriz con la jefatura; candidatos a instructor','Nivel 4',est&&lv(X,est)>=4]];
  const sc=indSecs(),ind=x.induccion||{};let tot=0,done=0;
  const indH=sc.map((s,si)=>`<h3>${h(s.t)}</h3>${s.items.map((it,ii)=>{const k='s'+si+'i'+ii;tot++;if(ind[k])done++;return`<label class="ck"><input type="checkbox" data-ind="${k}" data-p="${h(id)}" ${ind[k]?'checked':''} ${canW?'':'disabled'}> ${h(it)} ${ind[k]?'<span class="sm mut">'+fmtD(ind[k])+'</span>':''}</label>`}).join('')}`).join('');
  const R=Object.entries(S.capac).filter(([,r])=>r.persona===id).map(([,r])=>r).sort((a,b)=>(b.fecha||'').localeCompare(a.fecha||''));
  const lvls=Object.entries(x.niveles||{}).filter(([,v])=>v>0);
  return`<p class="sm"><a href="#capacitacion">← Capacitación</a></p><div class="row" style="justify-content:space-between"><div><h1>${h(x.nombre)}</h1><p class="mut" style="margin:0">${h(x.cargo)} · Turno ${h(x.turno)} · Ingreso ${fmtD(d0)}${x.instructor?' · Instructor: '+h(x.instructor):''}</p></div><div class="row">${habilitado(X)?'<span class="chip st-Aprobado">Habilitado para operar solo</span>':'<span class="chip st-Borrador">En entrenamiento</span>'}${canW?`<button data-act="persona" data-id="${h(id)}">Editar</button><button data-act="registrar" data-p="${h(id)}">Registrar capacitación</button>`:''}</div></div>
  <section><h2>Plan de entrenamiento</h2>${est?'':'<p class="warn">Asigna una estación principal para armar el plan.</p>'}${tbl(['Cuándo','Fecha','Qué','Meta','Estado'],rows.map(r=>[r[0],r[1],h(r[2]),r[3],r[4]?'<span class="good">✔ Cumplido</span>':'<span class="mut">Pendiente</span>']))}</section>
  <section><h2>Niveles actuales</h2>${lvls.length?tbl(['POEV','Nivel'],lvls.map(([c,v])=>[S.poev[c]?`<a href="#poev-${h(c.toLowerCase())}">${h(c)}</a> ${h(S.poev[c].titulo)}`:h(c),v+' · '+NIV[v]])):'<p class="mut">Sin niveles registrados.</p>'}</section>
  <section><h2>Checklist de inducción (${done}/${tot})</h2>${indH}</section>
  <section><h2>Historial</h2>${tbl(['Fecha','POEV','Tipo','Resultado','Nivel'],R.map(r=>[fmtD(r.fecha),h(r.poev),h(r.tipo),h(r.resultado),h(r.nivel)]))}</section>`;
}
async function toggleInd(pid,k,on){const x=S.personas[pid];const ind={...(x.induccion||{})};if(on)ind[k]=today();else delete ind[k];
  const upd={induccion:on?ind:{...ind}};
  const total=indSecs().reduce((s,a)=>s+a.items.length,0);
  if(on&&Object.keys(ind).length>=total){const nv={...(x.niveles||{})};IND.forEach(([c])=>{if(!(nv[c]>=1))nv[c]=1});upd.niveles=nv;toast('Inducción completa: nivel 1 en seguridad y BPM')}
  if(!on){await write('personas/'+pid,{...x,induccion:ind,...(upd.niveles?{niveles:upd.niveles}:{})});return}
  await write('personas/'+pid,upd,true)}
function poevOpts(sel,filter){return`<option value="">–</option>${activos().filter(filter||(()=>true)).map(p=>`<option value="${h(p.codigo)}" ${sel===p.codigo?'selected':''}>${h(p.codigo+' · '+p.titulo)}</option>`).join('')}`}
function personaForm(id){const x=id?S.personas[id]:{};
  modal(id?'Editar persona':'Nueva persona',`<label>Nombre</label><input id="pn" value="${h(x.nombre)}"><div class="row" style="flex-wrap:nowrap"><div style="flex:1"><label>Cargo</label><input id="pc" value="${h(x.cargo)}"></div><div style="flex:1"><label>Turno</label><input id="pt" value="${h(x.turno)}" list="tl"><datalist id="tl">${turnos().map(t=>`<option value="${h(t)}">`).join('')}</datalist></div></div>
  <label>Estación principal (POEV)</label><select id="pe">${poevOpts(x.estacion)}</select><label>POEV de limpieza de esa estación</label><select id="pl">${poevOpts(x.limpieza,p=>p.etapa==='LIM'||tipoDe(p)==='LYM')}</select><label>Segunda estación (semana 2)</label><select id="p2">${poevOpts(x.estacion2)}</select>
  <div class="row" style="flex-wrap:nowrap"><div style="flex:1"><label>Fecha de ingreso</label><input id="pf" type="date" value="${h(x.fechaIngreso||today())}"></div><div style="flex:1"><label>Instructor asignado</label><input id="pi" value="${h(x.instructor)}"></div></div>
  <p class="row"><button class="p" data-act="persona-ok" data-id="${h(id||'')}">Guardar</button>${id?`<button class="x" data-act="persona-del" data-id="${h(id)}">Dar de baja</button>`:''}</p>`)}
async function personaOk(id){if(!val('pn')){toast('Falta el nombre');return}const pid=id||'p'+rid();const x=S.personas[pid]||{niveles:{},nivV:{},induccion:{}};
  const d={...x,nombre:val('pn'),cargo:val('pc'),turno:val('pt'),estacion:val('pe'),limpieza:val('pl'),estacion2:val('p2'),fechaIngreso:val('pf'),instructor:val('pi'),activo:true};
  if(await write('personas/'+pid,d)){closeModal();location.hash='persona-'+pid;toast('Guardado')}}
function registrarForm(pid,code){
  modal('Registrar capacitación',`<label>Trabajador</label><select id="rp">${personas().map(x=>`<option value="${h(x.id)}" ${x.id===pid?'selected':''}>${h(x.nombre)}</option>`).join('')}</select>
  <label>POEV o inducción</label><select id="rc">${IND.map(([c,n])=>`<option value="${c}">${c} · ${n}</option>`).join('')}${poevOpts(code).replace('<option value="">–</option>','')}</select>
  <label>Tipo</label><select id="rt"><option>Inducción</option><option>Demostración</option><option>Práctica</option></select>
  <div class="row" style="flex-wrap:nowrap"><div style="flex:1"><label>Fecha</label><input id="rf" type="date" value="${today()}"></div><div style="flex:1"><label>Horas</label><input id="rh" type="number" step="0.5" min="0"></div></div>
  <label>Instructor</label><input id="ri"><label>Nivel alcanzado</label><select id="rn">${NIV.slice(0,3).map((n,i)=>`<option value="${i}" ${i===1?'selected':''}>${i} · ${n}</option>`).join('')}</select><p class="sm mut">El nivel 3 solo se obtiene aprobando la evaluación.</p>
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
function evalCalc(){const q=[...document.querySelectorAll('[data-eq]')],s=[...document.querySelectorAll('[data-es]')];const pct=q.length?Math.round(q.filter(e=>e.checked).length/q.length*100):0;const crit=s.filter(e=>e.dataset.crit==='1'),cOK=crit.every(e=>e.checked);const ap=pct>=80&&cOK;
  const el=$('#eres');if(el)el.innerHTML=`Preguntas: <b>${pct}%</b> · Pasos ★/⚠: <b>${crit.filter(e=>e.checked).length}/${crit.length}</b><br><b class="${ap?'good':'pc'}">${ap?'APROBADO: pasa a nivel 3':'NO APROBADO: repetir práctica supervisada y reevaluar'}</b>`;return{pct,cOK,ap}}
document.addEventListener('change',e=>{if(e.target.dataset.eq!=null||e.target.dataset.es!=null)evalCalc()});
async function evaluarOk(code){const r=evalCalc(),pid=val('ep');const rec={fecha:val('ef'),persona:pid,poev:code,version:S.poev[code].version||0,instructor:val('ee'),tipo:'Evaluación',horas:'',nota:r.pct,pasosOK:r.cOK?'sí':'no',resultado:r.ap?'Aprobado':'No aprobado',nivel:r.ap?3:Math.min(2,lv(S.personas[pid],code)||2),obs:val('eo')};
  if(!await write('capac/c'+rid(),rec))return;const x=S.personas[pid];
  if(r.ap&&lv(x,code)<3)await setLevel(pid,code,3);else if(r.ap)await write('personas/'+pid,{nivV:{...(x.nivV||{}),[code]:S.poev[code].version||0}},true);
  closeModal();toast(r.ap?'Aprobado: nivel 3':'No aprobado: queda registrado')}
async function csv(){const P=personas(),C=mxCols();const q=v=>'"'+String(v??'').replace(/"/g,'""')+'"';
  const lines=[['N°','Nombre','Cargo','Turno','Estación principal','Fecha ingreso',...C.map(c=>c.codigo),'POEV con nivel ≥3','% habilitado'].map(q).join(';'),...P.map((x,i)=>{const n=C.filter(c=>lv(x,c.codigo)>=3).length;return[i+1,x.nombre,x.cargo,x.turno,x.estacion,fmtD(x.fechaIngreso),...C.map(c=>lv(x,c.codigo)),n,Math.round(n/(C.length||1)*100)+'%'].map(q).join(';')})];
  try{await dl.save({filename:'Matriz_Capacitacion_'+today()+'.csv',data:'﻿'+lines.join('\r\n')})}catch(e){if(e.code!=='declined')toast(e.message)}}

/* ---------- MÁS ---------- */
function vMas(){return`<h1>Más</h1><div class="grid"><a class="card" href="#quesos"><h3>Tipos de queso</h3><p class="mut">Matriz de parámetros por variedad y documentos asociados.</p></a><a class="card" href="#empresa"><h3>Empresa y formato</h3><p class="mut">Logo, razón social y firmantes que aparecen en todos los documentos y fichas.</p></a><a class="card" href="#fuentes"><h3>Fuentes</h3><p class="mut">Manuales e instructivos existentes (F-001…), con sus vacíos y contradicciones.</p></a><a class="card" href="#guia"><h3>Guía para escribir POEV</h3><p class="mut">Las 12 reglas, símbolos, vocabulario y cómo resolver conflictos.</p></a><a class="card" href="#respaldo"><h3>Respaldo y exportar</h3><p class="mut">Descargar todo en un archivo o restaurar un respaldo.</p></a></div>`}
function vFuentes(){const L=Object.entries(S.fuentes).map(([id,f])=>({id,...f})).sort((a,b)=>a.id.localeCompare(b.id));
  return`<p class="sm"><a href="#mas">← Más</a></p><div class="row" style="justify-content:space-between"><h1>Fuentes</h1>${canW?'<button class="p" data-act="fuente">+ Fuente</button>':''}</div><p class="mut">Cada manual, instructivo, foto de cartel o nota que llegue se registra aquí antes de extraerlo. Nunca se edita el original.</p>
  ${L.length?tbl(['Código','Título','Tipo','Entregado por','Fecha','Etapa(s)','Queso(s)','POEV que alimenta','Estado','Vacíos / contradicciones',''],L.map(f=>[h(f.id),h(f.titulo),h(f.tipo),h(f.por),fmtD(f.fecha),h(f.etapas),h(f.quesos),h(f.poev),h(f.estado),pc(f.vacios),canW?`<button class="sm" data-act="fuente" data-id="${h(f.id)}">Editar</button>`:''])):'<div class="empty">Sin fuentes registradas todavía.</div>'}`}
function fuenteForm(id){const f=id?S.fuentes[id]:{};const ff=[['titulo','Título del manual / fuente'],['tipo','Tipo (PDF, Word, foto, nota, audio)'],['por','Entregado por'],['fecha','Fecha recepción','date'],['etapas','Etapa(s)'],['quesos','Queso(s)'],['poev','POEV a los que alimenta'],['vacios','Vacíos o contradicciones detectadas'],['archivo','Archivo original']];
  modal(id||'Nueva fuente '+nextF(),ff.map(([k,l,t])=>`<label>${l}</label><input id="f_${k}" ${t?'type="date"':''} value="${h(f[k]||(t?today():''))}">`).join('')+`<label>Estado</label><select id="f_estado">${['vigente','por revisar','obsoleto'].map(o=>`<option ${f.estado===o?'selected':''}>${o}</option>`).join('')}</select><p class="row"><button class="p" data-act="fuente-ok" data-id="${h(id||'')}">Guardar</button>${id?`<button class="x" data-act="fuente-del" data-id="${h(id)}">Borrar</button>`:''}</p>`)}
async function fuenteOk(id){const c=id||nextF();const d={};['titulo','tipo','por','fecha','etapas','quesos','poev','vacios','archivo','estado'].forEach(k=>d[k]=val('f_'+k));if(!d.titulo){toast('Falta el título');return}if(await write('fuentes/'+c,d)){closeModal();toast('Guardado '+c)}}
function vGuia(){const R=['Un POEV, una operación: si tiene más de 12 pasos, se divide en dos.','Un paso, una foto, una acción.','Empieza con el verbo en infinitivo: Abrir, Verificar, Agregar, Registrar.','Máximo 15 palabras por acción: el detalle va en Punto clave.','Punto clave = cómo + por qué.','Números siempre con unidad y rango: 32 °C (31–33 °C). Nada de “aproximadamente”.','Marcar con símbolos: ★ PCC, ⚠ seguridad, ✋ habilidad. Máximo 3 por paso.','Lenguaje de planta: las palabras que usan los operadores.','Fotos marcadas con círculo rojo, horizontales, con buena luz, sin caras.','Qué hacer si algo sale mal: a quién avisar y qué registrar.','Mismo orden siempre; si una sección no aplica, “No aplica”.','Código y versión: POEV-ETAPA-NNN; v0 borrador, v1 primera aprobación, v2+ cambios.'];
  return`<p class="sm"><a href="#mas">← Más</a></p><h1>Cómo escribir un POEV</h1><section><h2>Las 12 reglas</h2><ol>${R.map(r=>'<li>'+h(r)+'</li>').join('')}</ol></section>
  <section><h2>Así no / así sí</h2>${tbl(['✗ Así no','✓ Así sí'],[['Se procede a realizar la adición del cuajo una vez que la leche haya alcanzado la temperatura adecuada.','Agregar el cuajo cuando la leche esté a la T° indicada (valor y rango). ★'],['Cortar la cuajada cuando esté lista.','Cortar la cuajada cuando el corte con cuchillo salga limpio. ✋'],['Tener cuidado con la prensa.','Mantener las manos fuera de la zona de prensado mientras baje el pistón. ⚠']].map(r=>r.map(h)))}<p class="sm mut">Ejemplos de redacción del estándar del kit; los valores reales de planta van en cada POEV.</p></section>
  <section><h2>Flujo: de manual existente a POEV aprobado</h2><ol><li>Registrar la fuente (Más → Fuentes) y guardar el original sin tocarlo.</li><li>Extraer pasos, parámetros, ★, ⚠, insumos, registros y errores.</li><li>Asignar cada operación a un POEV (crear el código si falta).</li><li>Marcar vacíos y contradicciones como ${h(PC)}. Nunca inventar valores; lo validado en terreno manda.</li><li>Redactar el borrador v0 con fotos.</li><li>Validar en terreno con el operador y pasar a “En revisión”.</li><li>Aprobación por personal autorizado: “Aprobado”. La ficha rápida y la evaluación se generan solas.</li><li>Cambio posterior: “Nueva versión”; la anterior queda obsoleta y archivada.</li></ol></section>
  <section><h2>Conflictos entre fuentes</h2>${tbl(['Situación','Qué se hace'],[['Dos manuales dan valores distintos','Anotar el conflicto en Pendientes y confirmar con calidad o jefatura. No se aprueba hasta confirmar.'],['El manual dice una cosa y en terreno se hace otra','Documentar lo real, preguntar por qué; la jefatura decide el estándar.'],['Falta un dato','Dejar '+PC+'. Nunca un valor supuesto.'],['Manual antiguo u obsoleto','Marcar “obsoleto” en Fuentes; solo referencia.'],['Información confidencial','Preguntar a la jefatura; si no puede ir: “según ficha técnica vigente, código ___”.']].map(r=>r.map(h)))}</section>
  <section><h2>Vocabulario estándar</h2>${tbl(['Término','No usar','Definición'],[['Cuajada','masa, cuajo (para la masa)','Gel que se forma con la leche al coagular, antes de moldear.'],['Cuajo','coagulante','Enzima que se agrega para coagular la leche.'],['Suero','agua del queso','Líquido que se separa de la cuajada.'],['Grano','trozos, cubitos','Partículas de cuajada después del corte.'],['Tina quesera','olla, estanque','Equipo donde se coagula, se corta y se agita.'],['Salmuera','agua con sal','Solución de sal para salar los quesos, se mide en °Bé.']].map(r=>r.map(h)))}</section>`}
function vRespaldo(){return`<p class="sm"><a href="#mas">← Más</a></p><h1>Respaldo y exportar</h1><p>Descarga todo (POEV, quesos, personas, capacitaciones, fuentes) en un archivo JSON. Las fotos quedan guardadas en la app y el respaldo guarda su referencia.</p>
  ${dl?'<p class="row"><button class="p" data-act="backup">Descargar respaldo</button><button data-act="csv">Matriz de capacitación (CSV)</button></p>':'<p class="mut">Las descargas no están disponibles en esta vista.</p>'}
  ${isAdmin?'<h2>Restaurar respaldo</h2><p class="mut">Escribe cada registro del archivo sobre lo que haya. No borra lo que no esté en el archivo.</p><input type="file" id="rest" accept=".json,application/json">':''}`}
async function backup(){const o={exportado:today(),...S};try{await dl.save({filename:'Respaldo_POEV_'+today()+'.json',data:JSON.stringify(o,null,1)})}catch(e){if(e.code!=='declined')toast(e.message)}}
document.addEventListener('change',async e=>{if(e.target.id!=='rest')return;const f=e.target.files[0];if(!f)return;try{const o=JSON.parse(await f.text());let n=0;for(const c of COLS){for(const [id,d] of Object.entries(o[c]||{})){if(await write(c+'/'+id,d))n++}}toast(n+' registros restaurados')}catch(err){toast('Archivo inválido: '+err.message)}});

/* ---------- clicks ---------- */
document.addEventListener('click',e=>{
  const st=e.target.closest('.stn');if(st){F.etapa=st.dataset.et;F.estado='';F.q=''}
  const b=e.target.closest('[data-act]');if(!b)return;const a=b.dataset.act,code=cur().startsWith('poev-')?cur().slice(5).toUpperCase():'';
  if(b.tagName==='A')e.preventDefault();
  const M={
   nuevo:()=>openEditor(null),editar:()=>openEditor(code),guardar:saveEditor,cerrar:()=>{if(b.dataset.m==='#modal'&&!leaveEditor())return;closeModal(b.dataset.m);if(b.dataset.m==='#modal')D=null},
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
   descargar:()=>window.PRO?PRO.docPDF(code):descargar(code),docx:()=>descargarDocx(code),ins:()=>insertMark(b.dataset.m==='c'?CT:PC),verv:()=>{const v=VERS[b.dataset.v];modal(code+' v'+v.version+' ('+v.estado+')',blocksHTML(model({...v,codigo:code})))},
   queso:()=>quesoForm(b.dataset.id),'queso-ok':()=>quesoOk(b.dataset.id),'queso-del':async()=>{if(await del('quesos/'+b.dataset.id)){closeModal();toast('Borrado')}},
   persona:()=>personaForm(b.dataset.id),'persona-ok':()=>personaOk(b.dataset.id),'persona-del':async()=>{if(await write('personas/'+b.dataset.id,{activo:false},true)){closeModal();location.hash='capacitacion'}},
   registrar:()=>{if(!personas().length){toast('Primero agrega personas');return}registrarForm(b.dataset.p||'',code)},'registrar-ok':registrarOk,
   evaluar:()=>evaluarForm(code),'evaluar-ok':()=>evaluarOk(b.dataset.c),csv,backup,
   fuente:()=>fuenteForm(b.dataset.id),'fuente-ok':()=>fuenteOk(b.dataset.id),'fuente-del':async()=>{if(await del('fuentes/'+b.dataset.id)){closeModal();toast('Borrado')}}
  };
  if(M[a]){if(D&&['rowadd','rowdel','pqadd','pqdel','padd','pdel','mv','fotodel'].includes(a))Ddirty=true;if(a==='nuevo'&&cur()!=='manuales'){location.hash='manuales'}M[a]()}
});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){if($('#modal2').innerHTML)closeModal('#modal2');else if($('#modal').innerHTML){if(!leaveEditor())return;closeModal();D=null}}});
function leaveEditor(){if(!D||!Ddirty)return true;sync();edStore();return confirm('Tienes cambios sin guardar.\n\nSi sales, quedan respaldados en este equipo y podrás recuperarlos al volver a abrir el editor. ¿Salir sin guardar?')}
addEventListener('beforeunload',e=>{if(D&&Ddirty){sync();edStore();e.preventDefault();e.returnValue=''}});

/* ---------- boot ---------- */
window.APP={setTab:t=>{T.poevTab=t},me:()=>ME,yo,EMP,model,blocksHTML,fichaParts,fichaHTML,evalQs,symHTML,inlineImgs,tbl,progreso,pgBar,secciones,sx,tipoNom,tipoDe,stCls,personas,lv,activos,poevs,NIV,SYMS,openEditor,etOrd,addBiz,S:()=>S,h,$,pc,toast,write,del,modal,closeModal,val,etapas,quesos,qName,etName,nextF,nextCode,today,fmtD,rid,img,blankDoc,calidad,pendCount,vacio,TIPOS,ORIG,PC,CT,render,get db(){return db},get assets(){return assets},get canW(){return canW},get dl(){return dl},get ready(){return loaded}};
render();
(async()=>{
  if(!window.claude||!claude.use){banner('No se pudo cargar la app.');return}
  db=await claude.use('db');
  if(!db){banner('Inicia sesión para ver y editar los manuales.');render();return}
  [user,assets,dl]=await Promise.all([claude.use('user'),claude.use('assets'),claude.use('downloads')]);
  if(user){const c=await user.can('data.write');canW=c===null?true:c;isAdmin=await user.canEdit();if(user.me)ME=user.me()||ME}
  const timer=setTimeout(()=>banner('La base de datos tarda en responder; lo que ves puede no estar al día.'),10000);
  COLS.forEach(c=>db.collection(c).onSnapshot(s=>{const o={};s.docs.forEach(d=>o[d.id]=d.data());S[c]=o;if(!s.metadata.fromCache){loaded[c]=1;if(Object.keys(loaded).length===COLS.length){clearTimeout(timer);banner('')}}schedule()},err=>{clearTimeout(timer);banner('No se pudo leer la base de datos: '+(err&&err.message||''))}));
})();
}
