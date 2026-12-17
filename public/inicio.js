/* Inicio y Pendientes.
   Inicio: próxima acción (arriba del mapa), bienvenida según el estado real y los permisos, cuatro indicadores que
   llevan a su tarea, estado documental separado del avance de captura, mapa de etapas en filas (sin desplazamiento
   horizontal) y lo que falta hacer. Todo se calcula con la evaluación común (public/evaluacion.js), la misma de la
   ficha, el editor, el diagrama, la lista y el servidor.
   Pendientes (#pendientes?tipo=datos|fotos): cada fila lleva al campo o paso exacto y, al guardar, vuelve aquí. */
(function(){
const A=()=>window.APP;
const esc=window.escapeHTML;
const enc=encodeURIComponent;
const plq=(n,u,v)=>n===1?u:v;
const sk=id=>String(id).replace(/^\d+$/,'s$&');
const LEVC={'Por levantar':'lv0','En levantamiento':'lv1','Levantado':'lv2','Validado':'lv3'};
const levE=e=>e.lev||'Por levantar';
const esApoyo=e=>window.FLOW&&FLOW.esApoyo?FLOW.esApoyo(e):e.tipo==='apoyo';
const docH=c=>'#poev-'+String(c).toLowerCase();

/* evaluación de cada documento, una vez por dibujo */
let CACHE=null;
function evs(){const a=A();if(CACHE&&CACHE.t===a.S().poev)return CACHE.m;const m=new Map();a.activos().forEach(p=>m.set(p.codigo,a.EVAL(p)));CACHE={t:a.S().poev,m};return m}
const ev=p=>evs().get(p.codigo)||A().EVAL(p);
const ctxDe=p=>{const a=A();return{secciones:a.secciones(a.tipoDe(p)),tablas:a.tablas()}};

/* devuelto con observaciones: la última línea del historial es «… → Borrador» (solo pasa al devolver desde revisión) */
function devuelto(p){if((p.estado||'Borrador')!=='Borrador')return null;const c=(p.cambios||[]).at(-1);if(!c||!/→ Borrador$/.test(String(c.desc||'')))return null;
  const m=String(c.desc).replace(/\s*→ Borrador$/,'').trim();return{motivo:m&&m!=='Borrador'?m:'',resp:c.resp||'',fecha:c.fecha||''}}
/* mío: lo envié a revisión, aparezco en su historial o lo elaboré */
function mio(p){const n=(A().me()||{}).name||'';if(!n)return false;return(p.envioRevision&&p.envioRevision.usr===n)||(p.cambios||[]).some(c=>c&&c.resp===n)||((p.firmas||{}).elaboro||{}).n===n}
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
  const quien=st==='En revisión'?` ${rev?`Revisa <b>${esc(rev)}</b>; `:''}aprueba un aprobador o el administrador${a.canAprob?' (tú puedes)':''}.`:'';
  const d=`<b>${esc(p.codigo)}</b> · ${esc(p.titulo||'(sin título)')}${dv&&dv.motivo?`<br>Observación: «${esc(dv.motivo)}»${dv.resp?` (${esc(dv.resp)})`:''}`:''}.${quien}<br><span class="mut">Elegido ${man?'por ti':`porque es ${elegido.mio?'tuyo':'del equipo'} y está ${CRIT[elegido.r]}`}. Criterio: primero lo que está en revisión, luego lo devuelto, lo listo para enviar, los borradores con contenido y al final los sin iniciar; a igualdad, los tuyos y el actualizado más reciente.</span>`;
  const mios=C.filter(c=>c.mio),eq=C.filter(c=>!c.mio),opt=c=>`<option value="${esc(c.p.codigo)}" ${c.p===p?'selected':''}>${esc(c.p.codigo)} · ${esc((c.p.titulo||'').slice(0,40))} · ${CRIT[c.r]}</option>`;
  const sel=C.length>1?`<label for="bv-c" class="sm" style="margin:8px 0 2px">Elegir otro documento</label><select id="bv-c" data-in="cand">${mios.length?`<optgroup label="Míos">${mios.map(opt).join('')}</optgroup>`:''}${eq.length?`<optgroup label="Del equipo">${eq.map(opt).join('')}</optgroup>`:''}</select>`:'';
  return{t,d,btn:b,sel}}
function bienvenida(){const a=A(),E=a.etapas(),L=a.poevs(),pr=pref();if(pr.contraida)return'';
  const u=ultimoPaso();
  const pasos=a.canW?[...(a.isAdmin?[['#empresa','Datos de la empresa','Logo y firmantes de los documentos',!!a.S().config.empresa]]:[]),['#procesos','Etapas del proceso','Las etapas que vas a levantar',E.length>0],['#subir','Primer documento','Sube material o crea un documento',L.length>0]]:[];
  const li=pasos.map(([href,t,d,ok])=>`<li class="${ok?'ok':''}"><a href="${href}"><i aria-hidden="true">${ok?'✓':''}</i><span><b>${t}</b>${ok?'<span class="sr"> (listo)</span>':''}<small>${d}</small></span></a></li>`).join('');
  const ult=`<li class="ult ${u.ok?'ok':''}"><div class="bv-u"><i aria-hidden="true">${u.ok?'✓':''}</i><span><b>${u.ok?'Primera aprobación':'Último paso'}: ${esc(u.t)}</b>${u.ok?'<span class="sr"> (listo)</span>':''}<small>${u.d}</small>${u.sel||''}<span class="row" style="margin-top:8px">${u.btn}</span></span></div></li>`;
  return`<section class="card start" aria-labelledby="st-h"><div class="row" style="justify-content:space-between"><h2 id="st-h" style="margin:0">Primeros pasos</h2>${u.ok?'':'<button class="sm" data-in="contraer" title="Puedes volver a mostrarla al final de Inicio">Contraer</button>'}</div><ol style="margin-top:12px">${li}${ult}</ol><p class="sm mut" style="margin:10px 0 0">Ningún atajo aprueba un documento: la aprobación se hace dentro del documento, con firma electrónica, por un aprobador o el administrador.</p></section>`}

/* ---------- empezar: Inicio sin documentos (auditoría de experiencia, primera entrega) ----------
   «Primeros pasos» y «Próxima acción» se unen en una sola tarjeta con un único botón principal: sin etapas, «Crear
   primera etapa» abre el formulario corto (public/etapa-rapida.js) sin salir de Inicio; con etapas, «Crear el primer
   documento» pide tipo, etapa y título. «Registrar una nota» queda como alternativa: se anota sin clasificar. */
function empezar(){const a=A(),E=a.etapas(),emp=!!a.S().config.empresa,sinEt=!E.length;
  const paso=(ok,t,d,on)=>`<li class="${ok?'ok':on?'on':''}"${on?' aria-current="step"':''}><i aria-hidden="true">${ok?'✓':''}</i><span><b>${t}</b>${ok?'<span class="sr"> (listo)</span>':''}<small>${d}</small></span></li>`;
  const pasos=`<ol class="emp-p" aria-label="Pasos para empezar">${paso(!sinEt,'Crear la primera etapa','Una parte del flujo, por ejemplo «Envasado».',sinEt)}${paso(false,'Armar el primer borrador','Tipo, etapa y título. El resto se completa en el editor.',!sinEt)}${paso(false,'Revisar y aprobar','Lo aprueba un aprobador o el administrador, con firma electrónica.',false)}</ol>`;
  const t=sinEt?'Crea la primera etapa':'Crea el primer documento',d=sinEt?'Las etapas ordenan el proceso y sus documentos. Con la primera ya puedes armar tu primer borrador.':`Ya tienes ${E.length} ${plq(E.length,'etapa','etapas')}. Ahora arma el primer borrador: solo se pide el tipo, la etapa y el título.`;
  const btn=sinEt?'<button class="p" data-etapa-nueva id="nx-go">Crear primera etapa</button>':'<button class="p" data-act="nuevo" id="nx-go">Crear el primer documento</button>';
  return`<section class="card nxt arranque" aria-labelledby="nx-h"><p class="eyebrow" style="margin:0">Para empezar</p><h2 id="nx-h">${t}</h2><p style="margin:.2em 0 .8em">${d}</p>
  <div class="row">${btn}<button data-mq="anotar" data-id="" title="Escribe o fotografía lo que ves. Queda por ordenar y decides después a qué etapa o máquina va.">Registrar una nota</button></div>
  ${pasos}${a.isAdmin&&!emp?'<p class="sm" style="margin:10px 0 0">También puedes <a href="#empresa">completar los datos de la empresa</a> (logo y firmantes de los documentos).</p>':''}</section>`}

/* ---------- próxima acción ---------- */
/* primera tarea de un documento: primero lo que falta escribir (pasos, criterios, datos, fuentes, secciones) y al final
   lo que solo requiere que un responsable confirme («Autorizado»); dentro de cada regla, en el orden del documento */
const PRIO=['identificacion','paso_sin_accion','pcc_sin_criterio','pcc_sin_respuesta','dato_pendiente','sin_fuente','seccion_vacia','sin_autorizar'];
const pr_=o=>{const i=PRIO.indexOf(o.regla);return i<0?PRIO.length:i};
function primeraFalta(p){const e=ev(p),L=[...e.enviar,...e.aprobar.filter(o=>!e.enviar.includes(o))];
  return L.sort((x,y)=>pr_(x)-pr_(y)||(x.donde.tipo==='paso'?x.donde.i:99)-(y.donde.tipo==='paso'?y.donde.i:99))[0]||null}
function proxima(){const a=A(),L=a.activos(),rev=L.filter(p=>p.estado==='En revisión');
  const card=(t,d,btn,extra)=>`<section class="card nxt" aria-labelledby="nx-h"><p class="eyebrow" style="margin:0">Próxima acción</p><h2 id="nx-h">${t}</h2><p style="margin:.2em 0 .6em">${d}</p><div class="row">${btn}</div>${extra?`<p class="sm mut" style="margin:10px 0 0">${extra}</p>`:''}</section>`;
  if(!a.canW){const ap=L.filter(p=>p.estado==='Aprobado').length;
    return card(ap?'Consultar los documentos vigentes':'Aún no hay documentos vigentes',ap?`Hay ${ap} ${plq(ap,'documento aprobado','documentos aprobados')} para usar en planta.`:'Cuando se apruebe un documento lo verás aquí.',ap?`<a class="btn p" href="${a.rutaDocs({estado:'Aprobado'})}">Ver documentos vigentes</a>`:'',rev.length?`${rev.length} en revisión. Tu usuario es de consulta: lo completa quien edita y lo aprueba un aprobador o el administrador.`:'')}
  if(a.canAprob&&rev.length){const p=rev[0];return card(`Revisar ${esc(p.codigo)} · ${esc(p.titulo||'')}`,`Está en revisión${p.envioRevision&&p.envioRevision.usr?`, enviado por ${esc(p.envioRevision.usr)}`:''}. Ábrelo para ver lo que falta y, si corresponde, aprobarlo con tu firma.`,`<a class="btn p" href="${docH(p.codigo)}" id="nx-go">Abrir la revisión</a>`,rev.length>1?`Y ${rev.length-1} más en revisión: <a href="${a.rutaDocs({estado:'En revisión'})}">ver todos</a>.`:'')}
  const dv=L.filter(p=>devuelto(p)).sort((x,y)=>mio(y)-mio(x));
  if(dv.length){const p=dv[0],d=devuelto(p);return card(`Corregir lo observado en ${esc(p.codigo)}`,`${esc(p.titulo||'')} volvió a borrador${d.motivo?` con la observación «${esc(d.motivo)}»`:''}${d.resp?` (${esc(d.resp)})`:''}.`,`<a class="btn p" href="${docH(p.codigo)}" id="nx-go">Ver lo observado</a>`,'')}
  const ls=L.filter(p=>(p.estado||'Borrador')==='Borrador'&&captura(p)==='completo');
  if(ls.length){const p=ls[0];return card(`Enviar a revisión ${esc(p.codigo)}`,`${esc(p.titulo||'')}: nada impide aprobarlo. Revisa los requisitos y envíalo a revisión.`,`<a class="btn p" href="${docH(p.codigo)}" id="nx-go">Revisar requisitos y enviar</a>`,ls.length>1?`Hay ${ls.length} documentos listos para enviar.`:'')}
  const enc_=L.filter(p=>(p.estado||'Borrador')==='Borrador'&&captura(p)==='captura');
  if(enc_.length){const p=enc_[0],o=primeraFalta(p),e=ev(p),nf=(p.pasos||[]).filter(s=>!s.foto).length,et=a.etName(p.etapa)||p.etapa||'el documento';
    return card(`Continuar ${esc(et)}`,`<b>${esc(p.codigo)}</b> · ${o?esc(o.motivo):'Faltan datos'}.`,o?`<button class="p" data-act="ircampo" data-c="${esc(p.codigo)}" data-k="${esc(o.donde.campo||'')}" data-a="${esc(o.donde.ancla||'')}" data-volver id="nx-go">${esc(o.accion)}</button><a class="btn" href="${docH(p.codigo)}">Ver todo lo que falta (${e.aprobar.length})</a>`:`<a class="btn p" href="${docH(p.codigo)}" id="nx-go">Ver qué falta</a>`,
      [nf?`También ${plq(nf,'falta','faltan')} ${nf} ${plq(nf,'foto','fotos')} en este documento: <a href="#pendientes?tipo=fotos">ver pasos sin foto</a>.`:'',rev.length?`${rev.length} en revisión, a la espera de un aprobador.`:''].filter(Boolean).join(' '))}
  const vac=L.filter(p=>(p.estado||'Borrador')==='Borrador'&&captura(p)==='sin');
  if(vac.length){const p=vac[0],ps=a.secciones(a.tipoDe(p)).find(s=>s.tabla==='pasos');
    return card(`Levantar ${esc(a.etName(p.etapa)||p.codigo)}`,`<b>${esc(p.codigo)}</b> todavía no tiene contenido. Sube el material que exista o empieza a escribir los pasos.`,`<button class="p" data-act="ircampo" data-c="${esc(p.codigo)}" data-a="es-${esc(sk(ps?ps.id:'pasos'))}" data-volver id="nx-go">Empezar el borrador</button><a class="btn" href="#subir">Subir material</a>`,vac.length>1?`Quedan ${vac.length} documentos sin iniciar.`:'')}
  if(!a.etapas().length)return card('Crear la primera etapa','Las etapas ordenan el proceso y sus documentos.','<a class="btn p" href="#procesos" id="nx-go">Ir a Procesos</a>','');
  if(!L.length)return card('Crear el primer documento','Todavía no hay documentos.','<button class="p" data-act="nuevo" id="nx-go">Crear el primer documento</button>','');
  return card('Todo al día','No hay documentos pendientes de completar, enviar ni aprobar.',`<a class="btn" href="${a.rutaDocs({estado:'Aprobado'})}">Ver documentos vigentes</a>`,rev.length?`${rev.length} en revisión, a la espera de un aprobador.`:'')}

/* ---------- mapa de etapas ---------- */
function filaEtapa(e,ds,i){const a=A(),ap=ds.filter(p=>p.estado==='Aprobado').length,lev=levE(e),sigue=['Por levantar','En levantamiento'].includes(lev);
  const lbl=a.canW&&sigue?'Continuar levantamiento':'Ver levantamiento';
  return`<li class="etr"><span class="etn" aria-hidden="true">${i}</span><div class="etb"><b class="etnm">${esc(e.nombre||e.id)}</b><span class="etmeta"><span class="chip ${LEVC[lev]||'lv0'}">${esc(lev)}</span> <span>${esc(e.id)} · ${ds.length?`${ds.length} ${plq(ds.length,'documento','documentos')} · ${ap} ${plq(ap,'aprobado','aprobados')}`:'sin documentos'}</span></span>
  <span class="etl"><a href="${a.rutaEtapa(e.id)}" aria-label="${lbl}: ${esc(e.nombre||e.id)}">${lbl}</a>${ds.length?`<a href="${a.rutaDocsEtapa(e.id)}" aria-label="Ver documentos de la etapa ${esc(e.nombre||e.id)}">Ver documentos de la etapa</a>`:''}</span></div></li>`}
function mapa(){const a=A(),E=a.etapas(),L=a.activos();if(!E.length&&!L.length)return`<p>Aún no hay etapas.${a.canW?' <a href="#procesos">Ir a Procesos para crear la primera</a>':''}</p>`;
  const pri=E.filter(e=>!esApoyo(e)),apo=E.filter(esApoyo),fila=(e,i)=>filaEtapa(e,L.filter(p=>p.etapa===e.id),i);
  const hu={};L.forEach(p=>{if(p.etapa&&!a.S().etapas[p.etapa])(hu[p.etapa]=hu[p.etapa]||[]).push(p)});const sinE=L.filter(p=>!p.etapa);
  const hl=Object.entries(hu).map(([c,ds])=>`<li class="etr etv"><span class="etn" aria-hidden="true">?</span><div class="etb"><b class="etnm">${esc(c)}</b><span class="etmeta">${a.canW?'<span class="chip etvc">Etapa por verificar</span> ':''}<span>${ds.length} ${plq(ds.length,'documento','documentos')}: ${ds.map(p=>esc(p.codigo)).join(', ')}</span></span><span class="etl"><a href="${a.rutaDocsEtapa(c)}">Ver documentos</a>${a.canW?`<button class="sm" data-act="etverif" data-et="${esc(c)}">Revisar y reasignar</button>`:''}</span></div></li>`).join('');
  return`${pri.length?`<h3 class="etg">Etapas principales <small>(flujo del producto, en orden)</small></h3><ol class="ets">${pri.map((e,i)=>fila(e,i+1)).join('')}</ol>`:''}
  ${apo.length?`<h3 class="etg">Procesos de apoyo <small>(transversales)</small></h3><ol class="ets">${apo.map((e,i)=>fila(e,i+1)).join('')}</ol>`:''}
  ${hl?`<h3 class="etg">${a.canW?'Etapas por verificar':'Otros documentos'} <small>(${a.canW?'mencionadas por documentos pero no están en Procesos; nada se cambió solo':'su etapa no está en Procesos'})</small></h3><ul class="ets">${hl}</ul>`:''}
  ${sinE.length?`<p class="sm">${sinE.length} ${plq(sinE.length,'documento sin etapa','documentos sin etapa')}: <a href="#manuales">ver en Documentos</a>.</p>`:''}`}

/* ---------- Inicio ---------- */
function vInicio(){CACHE=null;
  const a=A(),L=a.poevs(),Act=a.activos(),emp=a.EMP(),cnt={},vacia=!Act.length,inicial=vacia&&a.canW;a.ESTADOS.forEach(e=>cnt[e]=0);L.forEach(p=>cnt[p.estado||'Borrador']++);
  const cap={sin:0,captura:0,completo:0};Act.filter(p=>p.estado!=='Aprobado').forEach(p=>cap[captura(p)]++);
  const bor=Act.filter(p=>(p.estado||'Borrador')==='Borrador'),borSin=bor.filter(p=>captura(p)==='sin').length;
  const conDatos=Act.map(p=>[p,ev(p).cuenta.pend]).filter(x=>x[1]),datos=conDatos.reduce((s,x)=>s+x[1],0);
  const ps=Act.flatMap(p=>p.pasos||[]),conFoto=ps.filter(x=>x.foto).length;
  const tot=Act.length||1,seg=(n,v,c)=>`<span style="width:${v/tot*100}%;background:${c}" title="${n}: ${v}"></span>`,lg=(n,v,c)=>`<span><i style="background:${c}"></i>${n} ${v}</span>`;
  const kpi=(href,lbl,val,sub,aria)=>`<a class="card kpi-a" href="${href}" aria-label="${aria}"><span>${lbl}</span><b>${val}</b>${sub?`<small>${sub}</small>`:''}</a>`;
  const kp=`<div class="kpis">
   ${kpi(a.rutaDocs({estado:'Aprobado'}),'Documentos aprobados',`${cnt['Aprobado']}<small> de ${Act.length}</small>`,'Ver la lista',`Documentos aprobados: ${cnt['Aprobado']} de ${Act.length}. Ver la lista`)}
   ${kpi(a.rutaDocs({estado:'En revisión'}),'En revisión',String(cnt['En revisión']),'Ver la lista',`En revisión: ${cnt['En revisión']}. Ver la lista`)}
   ${kpi('#pendientes?tipo=datos','Datos por validar',`<span class="${datos?'pc':''}">${datos}</span>`,datos?`en ${conDatos.length} ${plq(conDatos.length,'documento','documentos')} · Ver cuáles`:'Nada por validar',`Datos por validar: ${datos} en ${conDatos.length} ${plq(conDatos.length,'documento','documentos')}. Ver cuáles`)}
   ${kpi('#pendientes?tipo=fotos','Pasos con foto',ps.length?`${conFoto}<small> de ${ps.length}</small>`:'–',ps.length?(ps.length-conFoto?'Ver pasos sin foto':'Todos tienen foto'):'Aún no hay pasos registrados',ps.length?`Pasos con foto: ${conFoto} de ${ps.length}. Ver pasos sin foto`:'Aún no hay pasos registrados')}
  </div>`;
  const pr=pref();
  return`<div class="pgh"><div><p class="eyebrow">${esc(emp.nombre||'Kairoth')}</p><h1>Inicio</h1></div>${a.canW&&!inicial?'<div class="row"><a class="btn" href="#nuevo-proceso">Ingresar proceso</a><button class="p" data-act="nuevo">+ Nuevo documento</button></div>':''}</div>
  ${inicial?empezar():bienvenida()+proxima()}
  ${vacia?'':kp}
  ${inicial&&!a.etapas().length?'':`<div class="metro"><div class="mh"><div><h2>Etapas del proceso</h2><p>Cada fila lleva a la etapa o a sus documentos.</p></div>
   ${vacia?'':`<div class="mbar"><div class="estd"><b>Estado documental</b> <span class="sm">(aprobación)</span><div class="bar">${seg('Aprobados',cnt['Aprobado'],'var(--ok)')}${seg('En revisión',cnt['En revisión'],'var(--val)')}${seg('Borradores',bor.length,'var(--y)')}</div>
   <div class="lgd">${lg('Aprobados',cnt['Aprobado'],'var(--ok)')}${lg('En revisión',cnt['En revisión'],'var(--val)')}${lg('Borradores',bor.length,'var(--y)')}</div>
   ${borSin?`<p class="sm" style="margin:4px 0 0">Los ${bor.length} borradores incluyen ${borSin} sin iniciar (creados en la carga inicial, todavía sin contenido).</p>`:''}</div>
   <div class="estd"><b>Avance de captura</b> <span class="sm">(contenido de los ${Act.length-cnt['Aprobado']} no aprobados)</span><div class="bar">${seg('Completos',cap.completo,'#4cc38a')}${seg('En captura',cap.captura,'var(--y)')}${seg('Sin iniciar',cap.sin,'#9aa7b2')}</div>
   <div class="lgd">${lg('Completos: nada impide aprobar',cap.completo,'#4cc38a')}${lg('En captura',cap.captura,'var(--y)')}${lg('Sin iniciar',cap.sin,'#9aa7b2')}</div>
   <p class="sm" style="margin:4px 0 0">Mide el contenido, no la aprobación: un documento completo puede seguir en borrador.</p></div></div>`}</div>
  ${mapa()}</div>`}
  ${(()=>{const xh=(window.XHOMES||[]).map(f=>a.safe(f)).join('');return vacia?(xh?`<div class="dash">${xh}</div>`:''):`<div class="dash"><section class="card"><h2>Qué falta hacer</h2>${falta()}</section>${xh}</div>`})()}
  ${pr.contraida?'<p class="sm"><button class="sm" data-in="mostrar">Mostrar otra vez la bienvenida</button></p>':''}`}

/* lo que falta: una fila por documento, con el botón que lleva a la primera tarea */
function falta(){const a=A(),L=a.activos(),rows=[];
  L.filter(p=>p.estado==='En revisión').forEach(p=>rows.push([p,a.canAprob?'Por aprobar':'Espera aprobación de un aprobador',`<a class="btn sm" href="${docH(p.codigo)}">${a.canAprob?'Abrir la revisión':'Ver estado'}</a>`]));
  L.filter(p=>(p.estado||'Borrador')==='Borrador'&&captura(p)!=='sin').forEach(p=>{const e=ev(p),o=primeraFalta(p),nf=(p.pasos||[]).filter(s=>!s.foto).length,dv=devuelto(p);
    const t=[dv?'Devuelto con observaciones':'',e.aprobar.length?`${e.aprobar.length} ${plq(e.aprobar.length,'impide','impiden')} aprobar`:'Listo para enviar',e.cuenta.pend?`<span class="pc">${e.cuenta.pend} ${plq(e.cuenta.pend,'dato','datos')} por validar</span>`:'',nf?`${nf} ${plq(nf,'paso','pasos')} sin foto`:''].filter(Boolean).join(' · ');
    const b=a.canW&&o&&!dv?`<button class="sm" data-act="ircampo" data-c="${esc(p.codigo)}" data-k="${esc(o.donde.campo||'')}" data-a="${esc(o.donde.ancla||'')}" data-volver id="tf-${esc(p.codigo)}">${esc(o.accion)}</button>`:`<a class="btn sm" href="${docH(p.codigo)}">${e.aprobar.length?'Ver qué falta':'Revisar y enviar'}</a>`;
    rows.push([p,t,b])});
  const vac=L.filter(p=>(p.estado||'Borrador')==='Borrador'&&captura(p)==='sin');
  if(vac.length){const p=vac[0];rows.push([p,`Sin iniciar${vac.length>1?` (y ${vac.length-1} más sin iniciar)`:''}`,a.canW?`<a class="btn sm" href="#subir">Subir material</a>`:''])}
  if(!rows.length)return'<p class="mut">Nada pendiente.</p>';
  return`<ul class="tl">${rows.slice(0,10).map(([p,t,b])=>`<li><a href="${docH(p.codigo)}"><b>${esc(p.codigo)}</b> ${esc(p.titulo||'')}</a><span>${t}</span>${b?`<span class="tlb">${b}</span>`:''}</li>`).join('')}</ul>${rows.length>10?`<p class="sm mut">y ${rows.length-10} más en <a href="#manuales">Documentos</a>.</p>`:''}`}

/* ---------- Pendientes: datos por validar y pasos sin foto ---------- */
function vPendientes(){CACHE=null;
  const a=A(),q=a.qp(),tipo=q.get('tipo')==='fotos'?'fotos':'datos',L=a.activos();
  const D=L.map(p=>({p,m:window.Evaluacion.marcas(p,ctxDe(p))})).filter(x=>x.m.length),nd=D.reduce((s,x)=>s+x.m.length,0);
  const ps=L.flatMap(p=>(p.pasos||[]).map((s,i)=>({p,s,i}))),sf=ps.filter(x=>!x.s.foto);
  const tab=(t,lbl,n)=>`<a class="btn sm ${t===tipo?'on':''}" href="#pendientes?tipo=${t}" ${t===tipo?'aria-current="page"':''}>${lbl} (${n})</a>`;
  const boton=(p,k,an,lbl,id)=>{const ed=a.editable(p);return`<button class="sm" data-act="ircampo" data-c="${esc(p.codigo)}" data-k="${esc(k)}" data-a="${esc(an)}" data-volver id="${id}">${ed?lbl:'Ver dónde'}</button>`};
  let body;
  if(tipo==='datos'){
    body=nd?`<p><b>${nd} ${plq(nd,'dato','datos')} por validar en ${D.length} ${plq(D.length,'documento','documentos')}.</b> Cada uno está marcado ${esc(a.PC)} o ${esc(a.CT)} y se completa con su fuente.</p>${D.map(({p,m})=>`<section class="card pdg"><h2 class="pdh"><a href="${docH(p.codigo)}">${esc(p.codigo)}</a> · ${esc(p.titulo||'')} <span class="chip">${m.length} ${plq(m.length,'dato','datos')}</span></h2><ul class="rq">${m.map((x,j)=>`<li><span class="rq-u">${esc(x.ubic)}</span><span class="rq-m">${a.pc(x.extracto)}</span>${boton(p,x.campo,x.ancla,'Ir al dato',`pd-${esc(p.codigo)}-${j}`)}</li>`).join('')}</ul></section>`).join('')}`:'<div class="empty">No hay datos por validar.</div>';
  }else{
    body=!ps.length?'<div class="empty">Aún no hay pasos registrados.</div>':!sf.length?`<div class="empty">Los ${ps.length} pasos tienen foto.</div>`:
    `<p><b>Pasos con foto: ${ps.length-sf.length} de ${ps.length}.</b> ${plq(sf.length,'Falta','Faltan')} ${sf.length}.</p>${[...new Set(sf.map(x=>x.p))].map(p=>{const r=sf.filter(x=>x.p===p);return`<section class="card pdg"><h2 class="pdh"><a href="${docH(p.codigo)}">${esc(p.codigo)}</a> · ${esc(p.titulo||'')} <span class="chip">${r.length} sin foto</span></h2><ul class="rq">${r.map(x=>`<li><span class="rq-u">Paso ${x.i+1}</span><span class="rq-m">${esc(x.s.accion||'(sin acción escrita)')}</span>${boton(p,`pasos.${x.i}.foto`,`ep-${x.i}`,'Agregar foto',`pf-${esc(p.codigo)}-${x.i}`)}</li>`).join('')}</ul></section>`}).join('')}`;
  }
  return`<p class="sm"><a href="#inicio">← Inicio</a></p><div class="pgh"><h1 id="pend-h" tabindex="-1">${tipo==='datos'?'Datos por validar':'Pasos sin foto'}</h1></div>
  <div class="row" role="navigation" aria-label="Tipo de pendiente">${tab('datos','Datos por validar',nd)}${tab('fotos','Pasos sin foto',sf.length)}</div>
  <p class="sm mut">${a.canW?'Cada botón abre el campo exacto. Al guardar vuelves a esta lista, en el mismo lugar.':'Tu usuario es de consulta: «Ver dónde» muestra el lugar; lo completa quien edita.'}</p>${body}`}

document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-in]');if(!b||b.tagName==='SELECT')return;
  if(b.dataset.in==='contraer'){setPref({contraida:true});A().render();A().toast('Bienvenida contraída. Puedes mostrarla otra vez al final de Inicio.')}
  if(b.dataset.in==='mostrar'){setPref({contraida:false});A().render()}});
document.addEventListener('change',e=>{const t=e.target;if(t.dataset&&t.dataset.in==='cand'){setPref({cand:t.value});A().render();const s=document.getElementById('bv-c');if(s)s.focus()}});

/* cuántos pendientes hay en total (los mismos de la pantalla Pendientes), para el contador de la navegación */
let CP=null;
function cuentaPendientes(){const a=A(),t=a.S().poev;if(CP&&CP.t===t)return CP.c;const L=a.activos();
  const c={datos:L.reduce((n,p)=>n+window.Evaluacion.marcas(p,ctxDe(p)).length,0),fotos:L.flatMap(p=>p.pasos||[]).filter(x=>!x.foto).length};CP={t,c};return c}

window.XV=Object.assign(window.XV||{},{inicio:vInicio,pendientes:vPendientes});
window.INICIO={candidatos,devuelto,mio,captura,proxima,ultimoPaso,cuentaPendientes};
})();
