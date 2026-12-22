/* Inicio y Pendientes.
   Inicio: próxima acción, cuatro indicadores que llevan a su tarea y dos columnas: el trabajo (pendientes y etapas, con
   el estado documental separado del avance de captura) y los accesos (acciones, supervisión, primeros pasos). En el
   teléfono es una sola columna en el orden en que se usa. Todo se calcula con la evaluación común (public/evaluacion.js), la misma de la
   ficha, el editor, el diagrama, la lista y el servidor.
   Pendientes (#pendientes?tipo=datos|fotos): cada fila lleva al campo o paso exacto y, al guardar, vuelve aquí. */
(function(){
const A=()=>window.APP;
const esc=window.escapeHTML;
const enc=encodeURIComponent;
const icono=k=>NAVEG.icono(k);
const plq=(n,u,v)=>n===1?u:v;
const sk=id=>String(id).replace(/^\d+$/,'s$&');
const LEVN={'Por levantar':0,'En levantamiento':1,'Levantado':2,'Validado':3};
const levE=e=>e.lev||'Por levantar';
const esApoyo=e=>window.FLOW&&FLOW.esApoyo?FLOW.esApoyo(e):e.tipo==='apoyo';
const docH=c=>'#poev-'+String(c).toLowerCase();

/* evaluación de cada documento, una vez por dibujo */
let CACHE=null;
function evs(){const a=A();if(CACHE&&CACHE.t===a.S().poev)return CACHE.m;const m=new Map();a.activos().forEach(p=>m.set(p.codigo,a.EVAL(p)));CACHE={t:a.S().poev,m};return m}
const ev=p=>evs().get(p.codigo)||A().EVAL(p);
const ctxDe=p=>{const a=A();return{secciones:a.secciones(a.tipoDe(p)),tablas:a.tablas()}};

/* devuelto con observaciones: la devolución registrada por el supervisor (public/revisiones.js); en documentos antiguos,
   la última línea del historial «… → Borrador» */
function devuelto(p){if((p.estado||'Borrador')!=='Borrador')return null;
  const RV=window.Revisiones,r=RV&&RV.devolucion(p);
  if(r){const ab=RV.pendientes(p),o=(ab[0]||{}).o||(r.obs||[])[0];return{motivo:r.comentario||(o&&o.texto)||'',resp:r.usr||'',fecha:String(r.ts||'').slice(0,10),n:ab.length}}
  if(RV&&RV.rondas(p).length)return null;const c=(p.cambios||[]).at(-1);if(!c||!/→ Borrador$/.test(String(c.desc||'')))return null;
  const m=String(c.desc).replace(/\s*→ Borrador$/,'').trim();return{motivo:m&&m!=='Borrador'?m:'',resp:c.resp||'',fecha:c.fecha||''}}
/* La asignación explícita prevalece sobre la participación en versiones pasadas. */
function mio(p){const n=(A().me()||{}).name||'';if(!n)return false;if(typeof p.asignado==='string')return !!n&&p.asignado.toLowerCase()===n.toLowerCase();return(p.envioRevision&&p.envioRevision.usr===n)||(p.cambios||[]).some(c=>c&&c.resp===n)||((p.firmas||{}).elaboro||{}).n===n}
/* estado de captura (contenido), separado del estado documental (aprobación) */
function captura(p){const a=A();if(a.vacio(p))return'sin';return ev(p).listo.aprobar?'completo':'captura'}

/* ---------- bienvenida ---------- */
const KB=()=>{const a=A(),m=a.me()||{};return'kairoth.bienvenida.'+((m.empresa&&m.empresa.id)||'')+':'+(m.name||'')};
const pref=()=>{try{return JSON.parse(localStorage.getItem(KB())||'{}')||{}}catch(e){return{}}};
const setPref=o=>{try{localStorage.setItem(KB(),JSON.stringify({...pref(),...o}))}catch(e){}};
const CRIT=['en revisión','devuelto con observaciones','listo para enviar a revisión','borrador con contenido','por levantar (sin iniciar)'];
function rango(p){const st=p.estado||'Borrador';if(st==='En revisión')return 0;if(devuelto(p))return 1;const c=captura(p);return c==='completo'?2:c==='captura'?3:4}
/* candidatos para el último paso: primero los más avanzados; a igualdad, los míos y luego el actualizado más reciente */
function candidatos(){const a=A();return a.activos().filter(p=>(p.estado||'Borrador')!=='Aprobado').map(p=>({p,r:rango(p),mio:mio(p)}))
  .sort((x,y)=>x.r-y.r||(y.mio-x.mio)||String(y.p.actualizado||'').localeCompare(String(x.p.actualizado||''))||a.etOrd(x.p.etapa)-a.etOrd(y.p.etapa)||x.p.codigo.localeCompare(y.p.codigo))}
function ultimoPaso(){const a=A(),L=a.activos(),apr=L.filter(p=>p.estado==='Aprobado'),C=candidatos(),pr=pref();
  if(apr.length){const p=apr[0];return{ok:true,t:'Primera aprobación lista',d:`${esc(p.codigo)} · ${esc(p.titulo||'')} ya rige en planta.`,btn:`<a class="btn sm" href="${docH(p.codigo)}">Ver documento vigente</a><button class="sm" data-in="contraer">Contraer la bienvenida</button>`}}
  if(!a.canW){const r=L.find(p=>p.estado==='En revisión');
    return{t:r?'Consultar estado y responsable':'Esperar la primera aprobación',d:r?`${esc(r.codigo)} está en revisión. Tu usuario es de consulta: no puede editar ni aprobar.`:'Aún no hay documentos aprobados. Tu usuario es de consulta: cuando se apruebe uno, lo verás aquí.',btn:r?`<a class="btn sm" href="${docH(r.codigo)}">Consultar estado y responsable</a>`:''}}
  if(!C.length)return{t:'Crear mi primer borrador',d:'Todavía no hay documentos.',btn:'<button class="p sm" data-act="nuevo">Crear mi primer borrador</button>'};
  const elegido=C.find(c=>c.p.codigo===pr.cand)||C[0],p=elegido.p,man=!!(pr.cand&&elegido.p.codigo===pr.cand);
  const st=p.estado||'Borrador',dv=devuelto(p),rev=((p.firmas||{}).reviso||{}).n||'';let t,b;
  if(st==='En revisión'){if(a.canAprob){t='Abrir la revisión de esta versión';b=`<a class="btn p sm" href="${docH(p.codigo)}">Abrir la revisión de esta versión</a>`}
    else{t='Consultar estado y responsable';b=`<a class="btn sm" href="${docH(p.codigo)}">Consultar estado y responsable</a>`}}
  else if(dv){t='Corregir lo observado y volver a enviar';b=`<a class="btn p sm" href="${docH(p.codigo)}">Ver lo observado</a>`}
  else if(elegido.r===2){t='Revisar requisitos y enviar a revisión';b=`<a class="btn p sm" href="${docH(p.codigo)}">Revisar requisitos y enviar a revisión</a>`}
  else if(elegido.r===3){t='Continuar el borrador y ver qué falta';b=`<a class="btn p sm" href="${docH(p.codigo)}">Continuar el borrador y ver qué falta</a>`}
  else{const ps=a.secciones(a.tipoDe(p)).find(s=>s.tabla==='pasos');t='Crear mi primer borrador';b=`<button class="p sm" data-act="ircampo" data-c="${esc(p.codigo)}" data-a="es-${esc(sk(ps?ps.id:'pasos'))}" data-volver id="bv-go">Crear mi primer borrador</button>`}
  const quien=st==='En revisión'?` ${rev?`Revisa <b>${esc(rev)}</b>; `:''}aprueba un aprobador o el supervisor${a.canAprob?' (tú puedes)':''}.`:'';
  const d=`<b>${esc(p.codigo)}</b> · ${esc(p.titulo||'(sin título)')}${dv&&dv.motivo?`<br>Observación: «${esc(dv.motivo)}»${dv.resp?` (${esc(dv.resp)})`:''}`:''}.${quien}<br><span class="mut">Elegido ${man?'por ti':`porque es ${elegido.mio?'tuyo':'del equipo'} y está ${CRIT[elegido.r]}`}. Criterio: primero lo que está en revisión, luego lo devuelto, lo listo para enviar, los borradores con contenido y al final los sin iniciar; a igualdad, los tuyos y el actualizado más reciente.</span>`;
  const mios=C.filter(c=>c.mio),eq=C.filter(c=>!c.mio),opt=c=>`<option value="${esc(c.p.codigo)}" ${c.p===p?'selected':''}>${esc(c.p.codigo)} · ${esc((c.p.titulo||'').slice(0,40))} · ${CRIT[c.r]}</option>`;
  const sel=C.length>1?`<label for="bv-c" class="sm" style="margin:8px 0 2px">Elegir otro documento</label><select id="bv-c" data-in="cand">${mios.length?`<optgroup label="Míos">${mios.map(opt).join('')}</optgroup>`:''}${eq.length?`<optgroup label="Del equipo">${eq.map(opt).join('')}</optgroup>`:''}</select>`:'';
  return{t,d,btn:b,sel}}
function bienvenida(){const a=A(),E=a.etapas(),L=a.poevs(),pr=pref();if(pr.contraida)return'';
  const u=ultimoPaso();
  const pasos=a.canW?[...(a.isAdmin?[['#empresa','Datos de la empresa','Logo y firmantes de los documentos',!!a.S().config.empresa]]:[]),['#procesos','Etapas del proceso','Las etapas que vas a levantar',E.length>0],['#subir','Primer documento','Sube material o crea un documento',L.length>0]]:[];
  /* lo hecho se resume en una línea; lo que falta se muestra completo */
  const li=pasos.map(([href,t,d,ok])=>`<li class="${ok?'ok':''}"><a href="${href}"><i aria-hidden="true">${ok?'✓':''}</i><span><b>${t}</b>${ok?'<span class="sr"> (listo)</span>':`<small>${d}</small>`}</span></a></li>`).join('');
  const ult=`<li class="ult ${u.ok?'ok':''}"><div class="bv-u"><i aria-hidden="true">${u.ok?'✓':''}</i><div><b>${u.ok?'Primera aprobación':'Último paso'}: ${esc(u.t)}</b>${u.ok?'<span class="sr"> (listo)</span>':''}<small>${u.d}</small>${u.sel||''}<div class="row">${u.btn}</div></div></div></li>`;
  return`<section class="card start" aria-labelledby="st-h"><div class="tareas-h"><h2 id="st-h">Primeros pasos</h2>${u.ok?'':'<button class="sm lnk" data-in="contraer" title="Puedes volver a mostrarla al final de Inicio">Contraer</button>'}</div><ol>${li}${ult}</ol><p class="sm mut">Ningún atajo aprueba un documento: la aprobación se hace dentro del documento, con firma electrónica, por un aprobador o el supervisor.</p></section>`}

/* ---------- próxima acción ---------- */
/* primera tarea de un documento: primero lo que falta escribir (pasos, criterios, datos, fuentes, secciones) y al final
   lo que solo requiere que un responsable confirme («Autorizado»); dentro de cada regla, en el orden del documento */
const PRIO=['identificacion','paso_sin_accion','pcc_sin_criterio','pcc_sin_respuesta','dato_pendiente','sin_fuente','seccion_vacia','sin_autorizar'];
const pr_=o=>{const i=PRIO.indexOf(o.regla);return i<0?PRIO.length:i};
function primeraFalta(p){const e=ev(p),L=[...e.enviar,...e.aprobar.filter(o=>!e.enviar.includes(o))];
  return L.sort((x,y)=>pr_(x)-pr_(y)||(x.donde.tipo==='paso'?x.donde.i:99)-(y.donde.tipo==='paso'?y.donde.i:99))[0]||null}
function avanceBorrador(m){
  if(!m?.total)return '';
  return `<div class="nx-avance" style="--avance:${m.pct}%">
    <div class="nx-aro" aria-hidden="true"><strong>${m.pct}<small>%</small></strong></div>
    <span><b>${m.con} de ${m.total}</b> secciones con contenido</span>
  </div>`;
}
function proxima(){const a=A(),L=a.activos(),rev=L.filter(p=>p.estado==='En revisión');
  const card=(t,d,btn,extra,eb,metrica)=>`<section class="card nxt retomar" aria-labelledby="nx-h">
    <p class="eyebrow" style="margin:0">${icono('editar')}${eb||'Próxima acción'}</p><h2 id="nx-h">${t}</h2>
    <p style="margin:.2em 0 .6em">${d}</p>${avanceBorrador(metrica)}
    <div class="row">${btn}</div>${extra?`<p class="sm mut" style="margin:10px 0 0">${extra}</p>`:''}</section>`;
  if(!a.canW){const ap=L.filter(p=>p.estado==='Aprobado').length;
    return card(ap?'Consultar los documentos vigentes':'Aún no hay documentos vigentes',ap?`Hay ${ap} ${plq(ap,'documento aprobado','documentos aprobados')} para usar en planta.`:'Cuando se apruebe un documento lo verás aquí.',ap?`<a class="btn p" href="#buscar?vig=1">Ver documentos vigentes</a>`:'',rev.length?`${rev.length} en revisión. Tu usuario es de consulta: lo completa quien edita y lo aprueba un aprobador o el supervisor.`:'')}
  if(a.canAprob&&rev.length){const p=rev[0];return card(`Revisar ${esc(p.codigo)} · ${esc(p.titulo||'')}`,`Está en revisión${p.envioRevision&&p.envioRevision.usr?`, enviado por ${esc(p.envioRevision.usr)}`:''}. Ábrelo para ver lo que falta y, si corresponde, aprobarlo con tu firma.`,`<a class="btn p" href="${docH(p.codigo)}" id="nx-go">Abrir la revisión</a>`,rev.length>1?`Y ${rev.length-1} más en revisión: <a href="${a.rutaDocs({estado:'En revisión'})}">ver todos</a>.`:'')}
  const dv=L.filter(p=>devuelto(p)).sort((x,y)=>mio(y)-mio(x));
  if(dv.length){const p=dv[0],d=devuelto(p);return card(`Corregir lo observado en ${esc(p.codigo)}`,`${esc(p.titulo||'')} volvió a borrador${d.motivo?` con la observación «${esc(d.motivo)}»`:''}${d.resp?` (${esc(d.resp)})`:''}.`,`<a class="btn p" href="${docH(p.codigo)}" id="nx-go">Ver lo observado</a>`,'')}
  const ls=L.filter(p=>(p.estado||'Borrador')==='Borrador'&&captura(p)==='completo');
  if(ls.length){const p=ls[0];return card(`Enviar a revisión ${esc(p.codigo)}`,`${esc(p.titulo||'')}: nada impide aprobarlo. Revisa los requisitos y envíalo a revisión.`,`<a class="btn p" href="${docH(p.codigo)}" id="nx-go">Revisar requisitos y enviar</a>`,ls.length>1?`Hay ${ls.length} documentos listos para enviar.`:'')}
  // continuar donde quedé: primero lo mío y lo último que se tocó; a igualdad, el orden del proceso
  const enc_=L.filter(p=>(p.estado||'Borrador')==='Borrador'&&captura(p)==='captura').sort((x,y)=>(mio(y)-mio(x))||String(y.actualizado||'').localeCompare(String(x.actualizado||''))||a.etOrd(x.etapa)-a.etOrd(y.etapa)||x.codigo.localeCompare(y.codigo));
  if(enc_.length){const p=enc_[0],o=primeraFalta(p),e=ev(p),nf=(p.pasos||[]).filter(s=>!s.foto).length,et=p.titulo||a.etName(p.etapa)||p.etapa||'el documento';
    return card(`Continuar ${esc(et)}`,`<b>${esc(p.codigo)}</b> · ${o?esc(o.motivo):'Faltan datos'}.`,o?`<button class="p" data-act="ircampo" data-c="${esc(p.codigo)}" data-k="${esc(o.donde.campo||'')}" data-a="${esc(o.donde.ancla||'')}" data-volver id="nx-go">${esc(o.accion)} ${icono('flecha')}</button><a class="btn" href="${docH(p.codigo)}?ver=requisitos">Ver requisitos</a>`:`<a class="btn p" href="${docH(p.codigo)}" id="nx-go">Ver qué falta</a>`,
      [nf?`<a href="#pendientes?tipo=fotos">${nf} ${plq(nf,'paso sin foto','pasos sin foto')} · Ver todos</a>`:'',rev.length?`${rev.length} en revisión, a la espera de un aprobador.`:''].filter(Boolean).join(' · '),mio(p)?'Continuar donde quedé':'Borrador del equipo',e.metricas.secciones)}
  const vac=L.filter(p=>(p.estado||'Borrador')==='Borrador'&&captura(p)==='sin');
  if(vac.length){const p=vac[0],ps=a.secciones(a.tipoDe(p)).find(s=>s.tabla==='pasos');
    return card(`Levantar ${esc(a.etName(p.etapa)||p.codigo)}`,`<b>${esc(p.codigo)}</b> todavía no tiene contenido. Sube el material que exista o empieza a escribir los pasos.`,`<button class="p" data-act="ircampo" data-c="${esc(p.codigo)}" data-a="es-${esc(sk(ps?ps.id:'pasos'))}" data-volver id="nx-go">Empezar el borrador</button><a class="btn" href="#subir">Subir material</a>`,vac.length>1?`Quedan ${vac.length} documentos sin iniciar.`:'')}
  if(!a.etapas().length)return card('Crear la primera etapa','Las etapas ordenan el proceso y sus documentos.','<a class="btn p" href="#procesos" id="nx-go">Ir a Procesos</a>','');
  if(!L.length)return card('Crear el primer documento','Todavía no hay documentos.','<button class="p" data-act="nuevo" id="nx-go">Crear el primer documento</button>','');
  return card('Todo al día','No hay documentos pendientes de completar, enviar ni aprobar.',`<a class="btn" href="#buscar?vig=1">Ver documentos vigentes</a>`,rev.length?`${rev.length} en revisión, a la espera de un aprobador.`:'')}

/* ---------- mapa de etapas ---------- */
/* La fila completa abre la etapa; el enlace a sus documentos queda aparte. El nombre accesible dice qué hace cada uno. */
function filaEtapa(e,ds,i){const a=A(),ap=ds.filter(p=>p.estado==='Aprobado').length,lev=levE(e),sigue=['Por levantar','En levantamiento'].includes(lev);
  const lbl=a.canW&&sigue?'Continuar levantamiento':'Ver levantamiento',n=`${ds.length} ${plq(ds.length,'documento','documentos')}`;
  return`<li class="etr et${LEVN[lev]||0}"><span class="etn" aria-hidden="true">${i}</span><div class="etb"><a class="eta" href="${a.rutaEtapa(e.id)}" aria-label="${lbl}: ${esc(e.nombre||e.id)}"><b class="etnm">${esc(e.nombre||e.id)}</b></a><span class="etmeta"><span class="chip lv${LEVN[lev]||0}">${esc(lev)}</span> <span>${esc(e.id)}${ds.length?ap?` · ${ap} ${plq(ap,'aprobado','aprobados')}`:'':' · sin documentos'}</span></span></div>
  ${ds.length?`<a class="etd" href="${a.rutaDocsEtapa(e.id)}" aria-label="Ver documentos de la etapa ${esc(e.nombre||e.id)}: ${n}">${icono('manuales')}<span>${ds.length}<span class="etdt"> ${plq(ds.length,'documento','documentos')}</span></span></a>`:''}<span class="etf" aria-hidden="true">${icono('flecha')}</span></li>`}
function mapa(){const a=A(),E=a.etapas(),L=a.activos();if(!E.length&&!L.length)return`<p>Aún no hay etapas.${a.canW?' <a href="#procesos">Ir a Procesos para crear la primera</a>':''}</p>`;
  const pri=E.filter(e=>!esApoyo(e)),apo=E.filter(esApoyo),fila=(e,i)=>filaEtapa(e,L.filter(p=>p.etapa===e.id),i);
  const hu={};L.forEach(p=>{if(p.etapa&&!a.S().etapas[p.etapa])(hu[p.etapa]=hu[p.etapa]||[]).push(p)});const sinE=L.filter(p=>!p.etapa);
  const hl=Object.entries(hu).map(([c,ds])=>`<li class="etr etv"><span class="etn" aria-hidden="true">?</span><div class="etb"><b class="etnm">${esc(c)}</b><span class="etmeta">${a.canW?'<span class="chip etvc">Etapa por verificar</span> ':''}<span>${ds.length} ${plq(ds.length,'documento','documentos')}: ${ds.map(p=>esc(p.codigo)).join(', ')}</span></span><span class="etl"><a href="${a.rutaDocsEtapa(c)}">Ver documentos</a>${a.canW?`<button class="sm" data-act="etverif" data-et="${esc(c)}">Revisar y reasignar</button>`:''}</span></div></li>`).join('');
  return`${pri.length?`<h3 class="etg">Etapas principales <small>(flujo del producto, en orden)</small></h3><ol class="ets">${pri.map((e,i)=>fila(e,i+1)).join('')}</ol>`:''}
  ${apo.length?`<h3 class="etg">Procesos de apoyo <small>(transversales)</small></h3><ol class="ets">${apo.map((e,i)=>fila(e,i+1)).join('')}</ol>`:''}
  ${hl?`<h3 class="etg">${a.canW?'Etapas por verificar':'Otros documentos'} <small>(${a.canW?'mencionadas por documentos pero no están en Procesos; nada se cambió solo':'su etapa no está en Procesos'})</small></h3><ul class="ets">${hl}</ul>`:''}
  ${sinE.length?`<p class="sm">${sinE.length} ${plq(sinE.length,'documento sin etapa','documentos sin etapa')}: <a href="#manuales">ver en Documentos</a>.</p>`:''}`}

/* ---------- Inicio ---------- */
/* tres situaciones: documentar en terreno, revisar y autorizar, consultar lo vigente. La vista solo ordena lo que se ve
   primero: no crea roles ni da permisos (cada acción sigue validándose en el servidor) */
const VICON={documentar:'editar',revisar:'aprobado',consultar:'buscar'};
const VIS={documentar:'Documentar',revisar:'Revisar',consultar:'Consultar'};
const vistas=()=>{const a=A();return[a.canW&&'documentar',a.canAprob&&'revisar','consultar'].filter(Boolean)};
function vistaActual(){const a=A(),V=vistas(),pr=pref();if(pr.vista&&V.includes(pr.vista))return pr.vista;
  if(!a.canW)return'consultar';if(a.canAprob&&!a.isAdmin&&a.activos().some(p=>p.estado==='En revisión'))return'revisar';return'documentar'}
function selector(v){const V=vistas();if(V.length<2)return'';
  return`<div class="vsel" role="group" aria-label="Vista de Inicio" title="La vista solo cambia lo que ves primero. Conservas tus permisos.">${V.map(k=>`<button class="sm ${k===v?'on':''}" data-in="vista" data-v="${k}" aria-pressed="${k===v}">${icono(VICON[k])}${VIS[k]}</button>`).join('')}</div>`}

/* empresa sin documentos: una pregunta y tres caminos; los datos administrativos quedan para después */
function vacia(){const a=A(),E=a.etapas();
  return`<section class="card nxt hero retomar" aria-labelledby="nx-h"><p class="eyebrow" style="margin:0">Primer borrador</p><h2 id="nx-h">¿Qué operación vas a documentar?</h2>
  <p style="margin:.2em 0 .8em">Escribe el nombre y la etapa para guardar el borrador. Si tienes fotos o un manual, puedes usarlos como punto de partida.</p>
  <div class="row hro"><button class="p" data-cr="rapido" id="nx-go">Registrar mi primera operación</button><button data-cr="${E.length?'mat-nuevo':'etapa-rapida'}" data-sig="subir">Subir fotos o un manual</button></div>
  ${window.KDEMO?'<p class="sm mut">Estás practicando con datos ficticios.</p>':''}</section>`}
function despues(){const a=A();if(!a.isAdmin)return'';
  return`<p class="sm mut">Más adelante, cuando quieras imprimir o aprobar: <a href="#empresa">datos de la empresa</a> (logo y firmantes) y <a href="#ajustes">configuración</a>. No hacen falta para empezar.</p>`}

/* Los accesos conservan los formularios y las acciones de cada módulo. */
function acciones(){
  const n=window.TERRENO?TERRENO.items().filter(x=>TERRENO.enPest(x,'mios')).length:0;
  return`<section class="card acc" aria-labelledby="ac-h"><div class="tareas-h"><h2 id="ac-h">Acciones rápidas</h2>
    <button class="acc-todas" data-cr="abrir" aria-haspopup="dialog">${icono('crear')}Crear o registrar</button></div><div class="accg">
    <button data-act="nuevo">${icono('nuevo')}Nuevo documento</button>
    <button data-tn="anotar">${icono('editar')}Anotar en terreno</button>
    <a class="btn" href="#subir">${icono('subir')}Subir material</a>
    <a class="btn" href="#nuevo-proceso">${icono('procesos')}Ingresar proceso</a>
  </div><a class="acc-bandeja" href="#bandeja">${icono('bandeja')}Bandeja de trabajo${n?' ('+n+')':''}${icono('flecha')}</a></section>`}

/* El equipo queda desplegado si todavía no hay trabajo propio. */
function misPendientes(){
  const R=filas(),M=R.filter(([p])=>mio(p)),O=R.filter(([p])=>!mio(p));
  return`<section class="card tareas" aria-labelledby="mp-h">
    <div class="tareas-h"><h2 id="mp-h">${M.length||!O.length?'Mis pendientes':'Pendientes del equipo'}</h2><a href="#pendientes">Datos y fotos ${icono('flecha')}</a></div>
    ${lista(M.length?M:O)}
    ${M.length&&O.length?`<details class="pde"><summary>Pendientes del equipo (${O.length})</summary>${lista(O)}</details>`:''}</section>`}

/* consulta: lo vigente primero */
const esVigente=p=>p.estado==='Aprobado'||!!(p.vigente&&+p.vigente.v&&p.estado!=='Obsoleto'); // con un borrador nuevo en preparación sigue rigiendo la versión aprobada
function consulta(){const a=A(),L=a.activos(),V=L.filter(esVigente).sort((x,y)=>a.etOrd(x.etapa)-a.etOrd(y.etapa)||x.codigo.localeCompare(y.codigo)),rev=L.filter(p=>p.estado==='En revisión'),n=V.length;
  return`<section class="card nxt retomar" aria-labelledby="nx-h"><p class="eyebrow" style="margin:0">Consulta</p><h2 id="nx-h">${n?'Buscar procedimiento vigente':'Documentos vigentes'}</h2>
  <p style="margin:.2em 0 .6em">${n?`Hay ${n} ${plq(n,'documento vigente','documentos vigentes')}: son los aprobados que rigen hoy en la planta.`:'Aún no hay documentos vigentes. Cuando se apruebe uno, lo encontrarás aquí.'}</p>
  ${n?`<form class="row" role="search" data-in="buscarv"><label for="in-q" class="sr">Buscar por nombre, código, máquina, etapa o producto</label><input id="in-q" type="search" autocomplete="off" placeholder="Nombre, código, máquina, etapa o producto" style="flex:1 1 220px;width:auto"><button class="p" id="nx-go">Buscar</button></form>`:
    rev.length&&a.canAprob?'<button class="p" data-in="vista" data-v="revisar" id="nx-go">Revisar pendientes</button>':
    a.canW?'<button class="p" data-in="vista" data-v="documentar" id="nx-go">Ir a Documentar</button>':''}
  ${n?`<p class="sm" style="margin:8px 0 0"><a href="#buscar?vig=1">Ver documentos vigentes en la lista completa</a></p>`:''}
  ${rev.length&&!a.canAprob?`<p class="sm mut" style="margin:10px 0 0">${rev.length} en revisión. ${a.canW?'Un aprobador o el supervisor debe completar la revisión.':'Tu usuario es de consulta: lo completa quien edita y lo aprueba un aprobador o el administrador.'}</p>`:''}
  ${(a.me()||{}).role==='validador'?`<p class="sm" style="margin:10px 0 0">Para revisar y validar procedimientos importados: <a href="#analizar">Procedimientos importados</a> (también en Procesos).</p>`:''}</section>
  ${n?`<section class="card" aria-labelledby="vg-h"><h2 id="vg-h">Documentos vigentes</h2><ul class="tl">${V.slice(0,12).map(p=>`<li><a href="#consulta-${esc(p.codigo.toLowerCase())}"><b>${esc(p.codigo)}</b> ${esc(p.titulo||'')}</a><span>${esc(a.tipoNom(a.tipoDe(p)))} · ${esc(a.etName(p.etapa)||p.etapa||'Sin etapa')} · versión ${p.estado==='Aprobado'?+p.version||1:+p.vigente.v}${p.estado!=='Aprobado'?' (hay otra en preparación)':''}${p.fechaAprob?' · aprobada el '+esc(a.fmtD(p.fechaAprob)):''}</span></li>`).join('')}</ul>${n>12?`<p class="sm"><a href="#buscar?vig=1">Ver los ${n}</a></p>`:''}</section>`:''}`}

/* revisión: lo que espera mi firma */
function revision(){const a=A(),rev=a.activos().filter(p=>p.estado==='En revisión');
  return`<section class="card nxt" aria-labelledby="nx-h"><p class="eyebrow" style="margin:0">Revisión</p><h2 id="nx-h">Documentos que debo revisar</h2>
  ${rev.length?`<p style="margin:.2em 0 .6em">${rev.length} ${plq(rev.length,'documento espera','documentos esperan')} revisión. Ábrelo para ver lo que falta y, si corresponde, aprobarlo con tu firma.</p><ul class="tl">${rev.map((p,i)=>`<li><a href="${docH(p.codigo)}"><b>${esc(p.codigo)}</b> ${esc(p.titulo||'')}</a><span>${p.envioRevision&&p.envioRevision.usr?'Enviado por '+esc(p.envioRevision.usr):'En revisión'} · ${+p.version?'versión '+(+p.version):'primera versión'}</span><span class="tlb"><a class="btn sm ${i?'':'p'}" href="${docH(p.codigo)}" ${i?'':'id="nx-go"'}>Abrir la revisión</a></span></li>`).join('')}</ul>`
  :`<p style="margin:.2em 0 .6em">No hay documentos esperando revisión.</p><div class="row"><a class="btn" href="#buscar?vig=1" id="nx-go">Ver documentos vigentes</a></div>`}</section>`}

/* demostración: tareas reales para practicar */
function practica(){const a=A(),rec=a.S().poev['POEV-REC-001'];
  return`<section class="card prc" aria-labelledby="pr-h"><h2 id="pr-h">Practica estas tareas</h2><ol>
  ${rec?`<li>Completa el paso que falta en <a href="#poev-poev-rec-001">Recepción de leche</a>.</li>`:''}
  <li>Agrega una foto a un borrador sin crear otro documento: <button class="lnk" data-cr="mat-doc">Agregar una foto</button></li>
  <li>Mira cómo se avisa un duplicado: registra «Pasteurización de la leche» en la etapa Pasteurización. <button class="lnk" data-cr="rapido">Probar</button></li>
  <li>Consulta la ficha vigente: <a href="#buscar?vig=1&q=pasteurizacion">buscar «pasteurización»</a>.</li></ol>
  <p class="sm mut" style="margin:0">Nada de esto se guarda ni cuenta en tu empresa. Cuando termines, usa «Volver a mi empresa».</p></section>`}

/* guía de 1 minuto: no bloquea; se omite y se vuelve a abrir desde Menú → Ayuda y guía */
function guiaCard(){if(pref().guia)return'';
  return`<section class="card gq" aria-labelledby="gq-h"><div><h2 id="gq-h">¿Primera vez en Kairoth?</h2><p class="sm" style="margin:2px 0 0">Recorre la aplicación en un minuto. Puedes volver a la guía desde el menú de ayuda.</p></div><div class="row"><button class="sm" data-in="guia">Ver la guía</button><button class="sm" data-in="guia-no">Omitir</button></div></section>`}

function indicadores(){const a=A(),L=a.poevs(),Act=a.activos(),cnt={};a.ESTADOS.forEach(e=>cnt[e]=0);L.forEach(p=>cnt[p.estado||'Borrador']++);
  const conDatos=Act.map(p=>[p,ev(p).cuenta.pend]).filter(x=>x[1]),datos=conDatos.reduce((s,x)=>s+x[1],0);
  const ps=Act.flatMap(p=>p.pasos||[]),conFoto=ps.filter(x=>x.foto).length;
  const kpi=(ic,href,lbl,val,sub,aria)=>`<a class="card kpi-a" href="${href}" aria-label="${aria}"><i class="ki ki-${ic}">${icono(ic)}</i><span>${lbl}</span><b>${val}</b>${sub?`<small>${sub} ${icono('flecha')}</small>`:''}</a>`;
  return`<div class="kpis resumen">
   ${kpi('aprobado',a.rutaDocs({estado:'Aprobado'}),'Documentos aprobados',`${cnt['Aprobado']}<small> de ${Act.length}</small>`,'Ver la lista',`Documentos aprobados: ${cnt['Aprobado']} de ${Act.length}. Ver la lista`)}
   ${kpi('revisar',a.rutaDocs({estado:'En revisión'}),'En revisión',String(cnt['En revisión']),'Ver la lista',`En revisión: ${cnt['En revisión']}. Ver la lista`)}
   ${kpi('datos','#pendientes?tipo=datos','Datos por validar',`<span class="${datos?'pc':''}">${datos}</span>`,datos?`en ${conDatos.length} ${plq(conDatos.length,'documento','documentos')} · Ver cuáles`:'Nada por validar',`Datos por validar: ${datos} en ${conDatos.length} ${plq(conDatos.length,'documento','documentos')}. Ver cuáles`)}
   ${kpi('capturar','#pendientes?tipo=fotos','Pasos con foto',ps.length?`${conFoto}<small> de ${ps.length}</small>`:'–',ps.length?(ps.length-conFoto?'Ver pasos sin foto':'Todos tienen foto'):'Aún no hay pasos registrados',ps.length?`Pasos con foto: ${conFoto} de ${ps.length}. Ver pasos sin foto`:'Aún no hay pasos registrados')}
  </div>`}
/* Dos medidas distintas de los mismos documentos: qué está aprobado y cuánto contenido tiene lo que falta.
   Cada estado conserva su color en toda la app (--e-*); los números y nombres van en la leyenda, no en la barra. */
function barra(partes,total){return`<div class="sbar" aria-hidden="true">${partes.filter(([,v])=>v).map(([n,v,c])=>`<span class="${c}" style="flex:${v}" title="${n}: ${v} de ${total}"></span>`).join('')}</div>
  <ul class="lgd">${partes.map(([n,v,c])=>`<li><i class="${c}" aria-hidden="true"></i>${n} <b>${v}</b></li>`).join('')}</ul>`}
function avance(){const a=A(),L=a.poevs(),Act=a.activos(),E=a.etapas(),cnt={};a.ESTADOS.forEach(e=>cnt[e]=0);L.forEach(p=>cnt[p.estado||'Borrador']++);
  const cap={sin:0,captura:0,completo:0};Act.filter(p=>p.estado!=='Aprobado').forEach(p=>cap[captura(p)]++);
  const enCurso=Act.length-cnt['Aprobado'],bor=Act.filter(p=>(p.estado||'Borrador')==='Borrador'),borSin=bor.filter(p=>captura(p)==='sin').length;
  const st=window.FLOW&&E.length?FLOW.stats():null;
  return`<section class="card metro" aria-labelledby="et-h"><div class="tareas-h"><h2 id="et-h">Etapas del proceso</h2><a href="#procesos">Ver procesos ${icono('flecha')}</a></div>
   ${st?`<p class="sm mut met-r">${st.done} de ${st.total} etapas levantadas o validadas.${st.final?' <a href="#diagramas">Descarga los diagramas finales</a>.':''}</p>`:''}
   ${Act.length?`<div class="mbar"><div class="estd"><h3>Estado documental</h3>${barra([['Aprobados',cnt['Aprobado'],'e-ok'],['En revisión',cnt['En revisión'],'e-rev'],['Borradores',bor.length,'e-bor']],Act.length)}
   ${borSin?`<p class="sm mut">Los ${bor.length} borradores incluyen ${borSin} sin iniciar.</p>`:''}</div>
   ${enCurso?`<div class="estd"><h3>Avance de captura</h3>${barra([['Completos',cap.completo,'e-com'],['En captura',cap.captura,'e-bor'],['Sin iniciar',cap.sin,'e-sin']],enCurso)}
   <p class="sm mut">Mide el contenido, no la aprobación: un documento completo puede seguir en borrador.</p></div>`:''}</div>`:''}
  ${mapa()}</section>`}

function vInicio(){CACHE=null;
  const a=A(),emp=a.EMP(),v=vistaActual(),L=a.activos(),E=a.etapas(),pr=pref();
  const head=`<div class="pgh portada"><div><h1>Inicio</h1><p class="mut">${esc(emp.nombre||'Kairoth')}</p></div>${selector(v)}</div>${window.PEDIDO_UI?a.safe(window.PEDIDO_UI.tarjeta):''}`;
  const demo=window.KDEMO?practica():'',app=window.INSTALAR?a.safe(INSTALAR.tarjeta):'',extra=(window.XHOMES||[]).map(f=>a.safe(f)).join(''),otra=pr.contraida&&v==='documentar'&&L.length?'<p class="sm"><button class="sm" data-in="mostrar">Mostrar otra vez la bienvenida</button></p>':'';
  if(v==='consultar')return`${head}${consulta()}${demo}${app}<div class="home"><div class="home-a">${E.length?avance():''}</div><div class="home-b">${extra}${guiaCard()}</div></div>`;
  if(v==='revisar')return`${head}${revision()}${demo}${L.length?indicadores():''}${app}<div class="home"><div class="home-a">${L.length?avance():''}</div><div class="home-b">${extra}${guiaCard()}</div></div>`;
  if(!L.length)return`${head}${vacia()}${window.KDEMO?'':`<section class="k-inicio" aria-label="Otros puntos de partida">
  <a href="#procesos">${icono('procesos')}<span><b>Procesos</b><small>Ordenar las etapas</small></span></a>
  ${NAVEG.oculto('maquinas')?'':`<a href="#maquinas">${icono('maquinas')}<span><b>${esc(T('Equipos'))}</b><small>Crear una ficha de equipo</small></span></a>`}
  ${NAVEG.oculto('capturar')?'':`<a href="#capturar">${icono('capturar')}<span><b>Capturar</b><small>Guardar una nota o foto</small></span></a>`}</section>`}
  <div class="inicio-ayuda">${guiaCard()}${window.KDEMO?'':`<aside class="card" aria-label="Práctica"><h2>Practica con un ejemplo</h2><p class="sm mut" id="demo-note">Explora una quesería ficticia sin modificar los datos de tu empresa.</p><button class="sm" data-demo="entrar" aria-describedby="demo-note">Ver un ejemplo</button></aside>`}</div>${demo}${E.length?avance():''}${app}${despues()}`;
  return`${head}${proxima()}${demo}${indicadores()}${app}
  <div class="home"><div class="home-a">${misPendientes()}${avance()}</div>
  <div class="home-b">${acciones()}${extra}${bienvenida()}${guiaCard()}</div></div>${otra}`}

/* filas pendientes: una por documento, con el botón que lleva a la primera tarea */
function filas(){const a=A(),L=a.activos(),rows=[];
  L.filter(p=>p.estado==='En revisión').forEach(p=>rows.push([p,a.canAprob?'Por aprobar':'Espera aprobación de un aprobador',`<a class="btn sm" href="${docH(p.codigo)}">${a.canAprob?'Abrir la revisión':'Ver estado'}</a>`]));
  L.filter(p=>(p.estado||'Borrador')==='Borrador'&&captura(p)!=='sin').forEach(p=>{const e=ev(p),o=primeraFalta(p),nf=(p.pasos||[]).filter(s=>!s.foto).length,dv=devuelto(p);
    const t=[dv?'Devuelto con observaciones':'',e.aprobar.length?`${e.aprobar.length} ${plq(e.aprobar.length,'impide','impiden')} aprobar`:'Listo para enviar',e.cuenta.pend?`<span class="pc">${e.cuenta.pend} ${plq(e.cuenta.pend,'dato','datos')} por validar</span>`:'',nf?`${nf} ${plq(nf,'paso','pasos')} sin foto`:''].filter(Boolean).join(' · ');
    const b=a.canW&&o&&!dv?`<button class="sm" data-act="ircampo" data-c="${esc(p.codigo)}" data-k="${esc(o.donde.campo||'')}" data-a="${esc(o.donde.ancla||'')}" data-volver id="tf-${esc(p.codigo)}">${esc(o.accion)}</button>`:`<a class="btn sm" href="${docH(p.codigo)}">${e.aprobar.length?'Ver qué falta':'Revisar y enviar'}</a>`;
    rows.push([p,t,b])});
  const vac=L.filter(p=>(p.estado||'Borrador')==='Borrador'&&captura(p)==='sin');
  if(vac.length){const p=vac.find(mio)||vac[0];rows.push([p,`Sin iniciar${vac.length>1?` · <a href="${a.rutaDocs({estado:'Borrador'})}">Ver borradores</a>`:''}`,a.canW?`<a class="btn sm" href="#subir${p.etapa?'?etapa='+enc(p.etapa):''}">Subir material</a>`:''])}
  return rows}
const EN_INICIO=4; // filas a la vista en Inicio; el resto se despliega ahí mismo
function lista(rows){if(!rows.length)return'<p class="mut">Nada pendiente.</p>';
  const fila=([p,t,b])=>`<li><a href="${docH(p.codigo)}"><b>${esc(p.codigo)}</b> ${esc(p.titulo||'')}</a><span>${t}</span>${b?`<span class="tlb">${b}</span>`:''}</li>`;
  const mas=rows.slice(EN_INICIO,30);
  return`<ul class="tl">${rows.slice(0,EN_INICIO).map(fila).join('')}</ul>${mas.length?`<details class="pde"><summary>Ver ${mas.length} más</summary><ul class="tl">${mas.map(fila).join('')}</ul></details>`:''}${rows.length>30?`<p class="sm mut">y ${rows.length-30} más en <a href="#manuales">Documentos</a>.</p>`:''}`}

/* ---------- Pendientes: datos por validar y pasos sin foto ---------- */
function vPendientes(){CACHE=null;
  const a=A(),q=a.qp(),tipo=q.get('tipo')==='fotos'?'fotos':'datos',L=a.activos();
  const D=L.map(p=>({p,m:window.Evaluacion.marcas(p,ctxDe(p))})).filter(x=>x.m.length),nd=D.reduce((s,x)=>s+x.m.length,0);
  const ps=L.flatMap(p=>(p.pasos||[]).map((s,i)=>({p,s,i}))),sf=ps.filter(x=>!x.s.foto);
  const tab=(t,lbl,n)=>`<a class="btn ${t===tipo?'on':''}" href="#pendientes?tipo=${t}" ${t===tipo?'aria-current="page"':''}>${lbl} (${n})</a>`;
  const boton=(p,k,an,lbl,id)=>{const ed=a.editable(p);return`<button class="sm" data-act="ircampo" data-c="${esc(p.codigo)}" data-k="${esc(k)}" data-a="${esc(an)}" data-volver id="${id}">${ed?lbl:'Ver dónde'}</button>`};
  let body;
  if(tipo==='datos'){
    body=nd?`<p><b>${nd} ${plq(nd,'dato','datos')} por validar en ${D.length} ${plq(D.length,'documento','documentos')}.</b> Cada uno está marcado ${esc(a.PC)} o ${esc(a.CT)} y se completa con su fuente.</p>${D.map(({p,m})=>`<section class="card pdg"><h2 class="pdh"><a href="${docH(p.codigo)}">${esc(p.codigo)}</a> · ${esc(p.titulo||'')} <span class="chip">${m.length} ${plq(m.length,'dato','datos')}</span></h2><ul class="rq">${m.map((x,j)=>`<li><span class="rq-u">${esc(x.ubic)}</span><span class="rq-m">${a.pc(x.extracto)}</span>${boton(p,x.campo,x.ancla,'Ir al dato',`pd-${esc(p.codigo)}-${j}`)}</li>`).join('')}</ul></section>`).join('')}`:'<div class="empty">No hay datos por validar.</div>';
  }else{
    body=!ps.length?'<div class="empty">Aún no hay pasos registrados.</div>':!sf.length?`<div class="empty">Los ${ps.length} pasos tienen foto.</div>`:
    `<p><b>Pasos con foto: ${ps.length-sf.length} de ${ps.length}.</b> ${plq(sf.length,'Falta','Faltan')} ${sf.length}.</p>${[...new Set(sf.map(x=>x.p))].map(p=>{const r=sf.filter(x=>x.p===p);return`<section class="card pdg"><h2 class="pdh"><a href="${docH(p.codigo)}">${esc(p.codigo)}</a> · ${esc(p.titulo||'')} <span class="chip">${r.length} sin foto</span></h2><ul class="rq">${r.map(x=>`<li><span class="rq-u">Paso ${x.i+1}</span><span class="rq-m">${esc(x.s.accion||'(sin acción escrita)')}</span>${boton(p,`pasos.${x.i}.foto`,`ep-${x.i}`,'Agregar foto',`pf-${esc(p.codigo)}-${x.i}`)}</li>`).join('')}</ul></section>`}).join('')}`;
  }
  return`<p class="sm"><a href="#inicio">← Inicio</a></p><div class="pgh"><h1 id="pend-h" tabindex="-1">${tipo==='datos'?'Datos por validar':'Pasos sin foto'}</h1></div>
  <div class="seg tipos-pendientes" role="navigation" aria-label="Tipo de pendiente">${tab('datos','Datos por validar',nd)}${tab('fotos','Pasos sin foto',sf.length)}</div>
  <p class="sm mut">${a.canW?'Al guardar, volverás a esta lista en el mismo lugar.':'Tu usuario es de consulta: «Ver dónde» muestra el lugar; lo completa quien edita.'}</p>${body}`}

/* ---------- guía de 1 minuto ---------- */
/* no es modal: señala cada lugar, se recorre con el teclado, Esc la cierra y el foco vuelve a donde estaba */
const visible=el=>!!(el&&el.getClientRects().length&&getComputedStyle(el).visibility!=='hidden');
const nav=()=>['lat','bot','mnu'].map(id=>document.getElementById(id)).find(visible);
function pasosGuia(){const a=A();return[
  ['.nxt','Lo primero que tienes que hacer','Inicio muestra arriba lo que sigue: qué documento, qué le falta y el botón para hacerlo.'],
  a.canW&&(document.querySelector('[data-cr=abrir]')?
    ['[data-cr=abrir]','Crear o registrar','Documenta una operación, registra una máquina o incorpora una línea nueva. Antes de crear, Kairoth te avisa si ya existe algo parecido.']:
    document.querySelector('[data-cr=rapido]')?
      ['[data-cr=rapido]','Registrar mi primera operación','Indica la operación y su etapa. El primer paso es opcional.']:
      ['.vsel','Cambiar de vista','Elige Documentar para crear un documento o registrar una máquina. Tus permisos se mantienen al cambiar de vista.']),
  ['#gsb','Buscar','Busca por nombre, código, máquina, etapa o producto, con o sin tildes. También con la tecla / o Ctrl+K.'],
  [nav,'Menú principal','Procesos ordena las etapas de la planta; Máquinas guarda la ficha y los manuales de cada equipo; Documentos reúne los procedimientos y su estado.'],
  [()=>blanco('#ayuda-pagina, #lat a[href="#guia"]')||nav(),'Ayuda','En Ayuda y guía puedes repetir el recorrido, practicar en la demostración y consultar el glosario.']].filter(Boolean)}
const G={i:0,vuelta:null};
function blanco(sel){if(typeof sel==='function')return sel();return[...document.querySelectorAll(sel)].find(visible)||null}
function guiaPintar(){const P=pasosGuia(),[sel,t,d]=P[G.i];document.querySelectorAll('.tour-on').forEach(x=>x.classList.remove('tour-on'));
  const el=blanco(sel);if(el){el.classList.add('tour-on');el.scrollIntoView({block:'center',behavior:'smooth'})}
  let w=document.getElementById('tour');if(!w){w=document.createElement('section');w.id='tour';w.setAttribute('role','region');w.setAttribute('aria-labelledby','tour-h');document.body.appendChild(w)}
  w.innerHTML=`<p class="eyebrow" style="margin:0">Guía · ${G.i+1} de ${P.length}</p><h2 id="tour-h" tabindex="-1">${esc(t)}</h2><p>${esc(d)}</p><div class="row">${G.i?'<button class="sm" data-in="tour-ant">Anterior</button>':''}${G.i<P.length-1?'<button class="p sm" data-in="tour-sig">Siguiente</button>':'<button class="p sm" data-in="tour-fin">Terminar</button>'}<button class="sm" data-in="tour-fin" aria-label="Cerrar la guía">Cerrar</button></div>`;
  w.querySelector('h2').focus()}
function guia(){G.vuelta=document.activeElement;G.i=0;
  if((location.hash||'#inicio')!=='#inicio'){location.hash='inicio';setTimeout(guiaPintar,120)}else guiaPintar()}
function guiaFin(){document.querySelectorAll('.tour-on').forEach(x=>x.classList.remove('tour-on'));const w=document.getElementById('tour');if(w)w.remove();
  setPref({guia:'vista'});if(document.querySelector('.gq'))A().render();
  const v=G.vuelta;G.vuelta=null;if(v&&document.contains(v)&&v!==document.body)v.focus();else{const h=document.querySelector('#main h1');if(h){h.tabIndex=-1;h.focus()}}}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.getElementById('tour')&&!document.querySelector('#modal .modal,#modal2 .modal'))guiaFin()});
addEventListener('hashchange',()=>{if(document.getElementById('tour')&&(location.hash||'#inicio')!=='#inicio')guiaFin()});

document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-in]');if(!b||b.tagName==='SELECT'||b.tagName==='FORM')return;const k=b.dataset.in;
  if(k==='contraer'){setPref({contraida:true});A().render();A().toast('Bienvenida contraída. Puedes mostrarla otra vez al final de Inicio.')}
  if(k==='mostrar'){setPref({contraida:false});A().render()}
  if(k==='vista'){setPref({vista:b.dataset.v});A().render();const n=document.querySelector(`[data-in=vista][data-v="${b.dataset.v}"]`);if(n)n.focus()}
  if(k==='guia')guia();
  if(k==='glosario'){const g=document.getElementById('gl-h');if(g){g.scrollIntoView({block:'start'});g.focus()}}
  if(k==='guia-no'){setPref({guia:'omitida'});A().render();A().toast('Guía omitida. Puedes verla en Ayuda y guía (Más → Ayuda).');const m=document.getElementById('main');if(m)m.focus()}
  if(k==='tour-sig'){G.i++;guiaPintar()}if(k==='tour-ant'){G.i--;guiaPintar()}if(k==='tour-fin')guiaFin()});
document.addEventListener('submit',e=>{const f=e.target;if(!f.dataset||f.dataset.in!=='buscarv')return;e.preventDefault();
  const q=(f.querySelector('input')||{}).value||'';location.hash='buscar?vig=1'+(q.trim()?'&q='+enc(q.trim()):'')});
document.addEventListener('change',e=>{const t=e.target;if(t.dataset&&t.dataset.in==='cand'){setPref({cand:t.value});A().render();const s=document.getElementById('bv-c');if(s)s.focus()}});

/* cuántos pendientes hay en total (los mismos de la pantalla Pendientes), para el contador de la navegación */
let CP=null;
function cuentaPendientes(){const a=A(),t=a.S().poev;if(CP&&CP.t===t)return CP.c;const L=a.activos();
  const c={datos:L.reduce((n,p)=>n+window.Evaluacion.marcas(p,ctxDe(p)).length,0),fotos:L.flatMap(p=>p.pasos||[]).filter(x=>!x.foto).length};CP={t,c};return c}

window.XV=Object.assign(window.XV||{},{inicio:vInicio,pendientes:vPendientes});
window.INICIO={candidatos,devuelto,mio,captura,proxima,ultimoPaso,guia,vistaActual,cuentaPendientes};
})();
