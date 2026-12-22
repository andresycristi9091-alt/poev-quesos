/* Levantamiento de procesos: etapas editables (crear, ordenar, renombrar, borrar), SIPOC, actividades y diagrama */
(function(){
const A=()=>window.APP;
const esc=window.escapeHTML;
const $=s=>document.querySelector(s);
const LEVS=['Por levantar','En levantamiento','Levantado','Validado'];
const LEVC={'Por levantar':'#6b747c','En levantamiento':'#8a6a00','Levantado':'#1f5fbf','Validado':'#157347'};
const levE=e=>e.lev||'Por levantar';
const levChip=l=>`<span class="chip" style="background:${LEVC[l]||'#6b747c'};color:#fff">${esc(l)}</span>`;
const isApoyo=e=>window.FLOW?FLOW.esApoyo(e):e.tipo==='apoyo';
const lines=t=>String(t||'').split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
const efields=()=>{const c=(A().S().config.campos||{}).etapa;return Array.isArray(c)?c:[]};
const enc=encodeURIComponent;

/* ---------- lista de procesos ---------- */
let ORDENAR=false; // «Ordenar»: muestra las flechas y el estado de cada etapa para cambiarlos en la lista
function vProcesos(){
 const a=A(),ORD=ORDENAR&&a.canW,E=a.etapas(),st=window.FLOW?FLOW.stats():{done:0,total:E.length,final:false},pct=st.total?Math.round(st.done/st.total*100):0,act=a.activos();
 const cnt={};LEVS.forEach(l=>cnt[l]=E.filter(e=>levE(e)===l).length);
 const row=(e,i,arr)=>{const ds=act.filter(p=>p.etapa===e.id),ap=ds.filter(p=>p.estado==='Aprobado').length,na=(e.actividades||[]).filter(x=>x.desc).length;
  return`<tr data-buscar="${esc([e.id,e.nombre,e.resp,e.descripcion].join(' '))}" data-estado="${esc(levE(e))}"><td class="ord" style="white-space:nowrap">${ORD?`<button class="sm" data-pa="up" data-orden="${i?'':'limite'}" data-id="${esc(e.id)}" ${i?'':'disabled'} aria-label="Subir ${esc(e.id)}">↑</button><button class="sm" data-pa="down" data-orden="${i<arr.length-1?'':'limite'}" data-id="${esc(e.id)}" ${i<arr.length-1?'':'disabled'} aria-label="Bajar ${esc(e.id)}">↓</button>`:''}</td><td><a href="#proceso-${enc(e.id)}"><b>${esc(e.id)}</b> · ${esc(e.nombre||'')}</a>${e.descripcion||e.resp?`<div class="sm mut">${esc([e.descripcion,e.resp?'Responsable: '+e.resp:''].filter(Boolean).join(' · '))}</div>`:''}</td><td>${ORD?`<select data-pl="${esc(e.id)}" aria-label="Estado del levantamiento de ${esc(e.id)}" style="min-width:170px">${LEVS.map(l=>`<option ${levE(e)===l?'selected':''}>${l}</option>`).join('')}</select>`:levChip(levE(e))}</td><td>${na||'<span class="mut">–</span>'}</td><td>${ds.length?`<a href="${A().rutaDocsEtapa(e.id)}" aria-label="Ver los ${ds.length} documentos de ${esc(e.nombre||e.id)}">${ds.length} · ${ap} aprob.</a>`:'<span class="mut">–</span>'}</td><td>${window.PROCS.celda(e,ds.length)}</td></tr>`};
 const tb=(list,t)=>list.length?`<section class="grupo-etapas${ORD?' ordenando':''}"><h2>${t}</h2><div class="scroll"><table class="stack"><thead><tr><th class="ord">Orden</th><th>Etapa</th><th>Levantamiento</th><th>Actividades</th><th>Documentos</th><th>Qué sigue</th></tr></thead><tbody>${list.map(row).join('')}</tbody></table></div></section>`:'';
 const puesta=window.XV&&XV.puesta;
 const n=Object.keys((a.S().config.procesos||{}).items||{}).length;
 const enlace=(id,ic,nom)=>`<a href="#${id}">${NAVEG.icono(ic)}${nom}</a>`;
 return`<div class="pgh procesos-h"><h1>Procesos</h1>
 ${a.canW&&E.length?`<div class="row">${E.length>1?`<button data-pa="ordenar" aria-pressed="${ORD}">${ORD?'Listo':'Ordenar'}</button>`:''}<button class="p" data-px="nuevas">+ Agregar etapas</button></div>`:''}</div>
 <nav class="vistas-doc vistas-corta" aria-label="Vistas de procesos" data-vista="procesos">
   <a href="#procesos" aria-current="page">${NAVEG.icono('procesos')}Etapas</a>
   ${enlace('diagramas','tablero','Diagramas de flujo')}${puesta&&n?enlace('puesta','pendientes','Hojas de ruta ('+n+')'):''}
   <button type="button" data-nav="vistas" aria-expanded="false" aria-label="Más vistas de procesos">Más</button>
   ${a.canW&&puesta&&E.length?enlace('nuevo-proceso','subir','Ingresar nuevo proceso'):''}${puesta&&!n?enlace('puesta','pendientes','Hojas de ruta'):''}
   ${enlace('sipoc','maestra','SIPOC')}${enlace('productos','maquinas',esc(T('Productos')))}
   ${enlace('analizar','analizar','Procedimientos importados')}
 </nav>
 ${E.length?`
 <div class="card etapas-avance ${st.final?'okc':''}"><div class="row" style="justify-content:space-between"><b>${st.final?'✔ Levantamiento terminado: todas las etapas están levantadas o validadas':`Levantamiento · ${st.done} de ${st.total} etapas listas (${pct} %)`}</b>${st.final?'<button class="p sm" data-fx="pack">Descargar paquete final de diagramas</button>':''}</div>
 <div class="bar lt" style="margin-top:10px">${LEVS.map(l=>`<span style="width:${st.total?cnt[l]/st.total*100:0}%;background:${LEVC[l]}" title="${l}: ${cnt[l]}"></span>`).join('')}</div>
 <div class="etapas-estados" role="group" aria-label="Filtrar etapas por estado">${LEVS.map(l=>`<button type="button" data-estado-etapa="${l}" aria-pressed="false"><i style="background:${LEVC[l]}"></i>${l}<b>${cnt[l]}</b></button>`).join('')}</div>
</div>
 ${a.buscadorLista('Etapa, código o responsable',LEVS)}
 ${tb(E.filter(e=>!isApoyo(e)),'Etapas principales')}${tb(E.filter(isApoyo),'Procesos de apoyo')}`:
 a.canW?NAVEG.inicioModulo('procesos','Escribe las etapas de tu proceso',
 'Una por línea, en el orden en que ocurren. El código y el orden se ponen solos.',
 `<button class="p" data-px="nuevas">+ Agregar etapas</button>${puesta?'<a class="btn" href="#nuevo-proceso">Ingresar nuevo proceso</a>':''}`,
 [['Agrega las etapas','Los tramos grandes del proceso, como recepción o envasado.'],['Escribe las actividades','Qué se hace en cada etapa, una por línea.'],['Revisa el flujo','Los diagramas se dibujan solos.']]):
 '<div class="empty">Aún no hay etapas. El equipo de edición puede añadir la primera.</div>'}`;
}

/* ---------- ficha de un proceso ---------- */
/* Etapa que no está en Procesos: mientras se leen los datos se dice que está cargando (antes decía «No existe» por
   unos segundos); si ya cargó, se explica, se listan los documentos que la mencionan y se ofrece revisar o volver. */
function sinEtapa(id){const a=A(),r=a.ready||{};
 if(!r.etapas)return`<p class="sm"><a href="${esc(a.volverLista('procesos'))}">← Procesos</a></p><div class="card" role="status" aria-live="polite"><b>Cargando la etapa ${esc(id)}…</b><p class="sm mut" style="margin:4px 0 0">Se están leyendo los datos de la empresa. Si tarda, revisa la conexión.</p></div>`;
 const ds=a.poevs().filter(p=>p.etapa===id);
 return`<p class="sm"><a href="${esc(a.volverLista('procesos'))}">← Procesos</a></p><div class="card" role="alert"><h1 style="font-size:1.5rem">La etapa «${esc(id)}» no está en Procesos</h1>
 <p>Puede haberse borrado o renombrado, o el enlace está mal copiado. ${ds.length?`Hay <b>${ds.length} ${ds.length===1?'documento que la menciona':'documentos que la mencionan'}</b>; no se cambia nada sin que alguien lo confirme.`:'Ningún documento la menciona.'}</p>
 ${ds.length?`<ul>${ds.map(p=>`<li><a href="#poev-${esc(p.codigo.toLowerCase())}">${esc(p.codigo)}</a> · ${esc(p.titulo||'(sin título)')} · ${esc(p.estado||'Borrador')}</li>`).join('')}</ul>`:''}
 <div class="row"><a class="btn" href="#procesos">Volver a Procesos</a>${ds.length?`<a class="btn" href="${a.rutaDocsEtapa(id)}">Ver documentos de la etapa</a>`:''}${a.canW&&ds.length?`<button class="p" data-act="etverif" data-et="${esc(id)}">Revisar y reasignar</button>`:''}</div></div>`}
function vProceso(id){
 const a=A(),e=(a.S().etapas||{})[id];if(!e)return sinEtapa(id);
 const E={id,...e},ds=a.activos().filter(p=>p.etapa===id),acts=(e.actividades||[]).filter(x=>x.desc),Q=a.productos().filter(q=>(q.etapas||[]).includes(id));
 const box=(t,v)=>`<div class="card sp"><b>${t}</b>${lines(v).length?'<ul>'+lines(v).map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>':'<p class="mut sm">Sin datos</p>'}</div>`;
 const all=a.etapas(),sig=Array.isArray(e.sig)?e.sig.map(x=>x+' · '+a.etName(x)).join(', ')||'Fin del flujo':(()=>{const P=all.filter(x=>!isApoyo(x)),i=P.findIndex(x=>x.id===id);return isApoyo(E)?'No aplica (proceso de apoyo)':P[i+1]?P[i+1].id+' · '+P[i+1].nombre+' (automático, por orden)':'Fin del flujo (automático)'})();
 const TT=window.FLOW?FLOW.TACT:[],hayS=['proveedores','entradas','salidas','clientes'].some(k=>lines(e[k]).length);
 const migas=window.Mapa?window.Mapa.ruta((a.S().config||{}).mapa||{},a.S().etapas||{},id):[],subs=Object.entries(a.S().etapas||{}).filter(([k,x])=>k!==id&&x&&x.padre===id);
 return`<p class="sm"><a href="${esc(a.volverLista('procesos'))}">← Procesos</a>${migas.length>1?` · <a href="#mapa">Mapa</a> › ${migas.slice(0,-1).map(m=>m.k==='macro'?esc(m.nombre):`<a href="#proceso-${enc(m.id)}">${esc(m.id)}</a>`).join(' › ')}`:''}</p>${subs.length?`<p class="sm">Subprocesos: ${subs.map(([k,x])=>`<a href="#proceso-${enc(k)}">${esc(k)} · ${esc(x.nombre||'')}</a>`).join(', ')}</p>`:''}
 <div class="row" style="justify-content:space-between"><div><div class="row"><b>${esc(id)}</b>${levChip(levE(E))}<span class="chip">${isApoyo(E)?'Proceso de apoyo':'Etapa principal'} · orden ${esc(e.orden)}</span></div><h1 style="margin-top:6px">${esc(e.nombre||id)}</h1><p class="mut" style="margin:0">${esc(e.descripcion||'')}</p></div>
 <div class="row">${a.canW?`<button data-px="doc" data-id="${esc(id)}">+ Documento de esta etapa</button>
 <details class="ds-vistas px-mas"><summary>Más acciones</summary><div class="px-mm"><button data-pa="editar" data-id="${esc(id)}">Editar ficha completa</button><button data-tn="anotar" data-etapa="${esc(id)}">Anotar en terreno</button><label for="plv">Estado del levantamiento</label><select id="plv" data-pl="${esc(id)}">${LEVS.map(l=>`<option ${levE(E)===l?'selected':''}>${l}</option>`).join('')}</select><button class="x" data-pa="borrar" data-id="${esc(id)}">Borrar etapa</button></div></details>`:''}</div></div>
 ${window.PROCS.panel(E,ds.length)}
 <section><div class="row px-h"><h2>Actividades (${acts.length})</h2>${a.canW&&acts.length?`<button class="sm" data-px="act" data-id="${esc(id)}">Editar lista</button><button class="sm" data-pa="editar" data-id="${esc(id)}">Quién, tiempo y ★</button>`:''}</div>${acts.length?a.tbl(['N°','Tipo','Actividad','Responsable','Tiempo','★ / ⚠','Si «No»'],acts.map((x,i)=>[String(i+1),esc((TT.find(t=>t[0]===x.tipo)||TT[0]||[])[1]||''),esc(x.desc),esc(x.resp),x.tiempo?esc(x.tiempo)+' min':'',(x.pcc?'★':'')+(x.riesgo?' ⚠':''),x.tipo==='dec'?esc([x.no,x.vuelve?'vuelve a la actividad '+x.vuelve:''].filter(Boolean).join(' · ')):''])):`<div class="empty">Sin actividades todavía. ${a.canW?'Escríbelas en orden, una por línea: el diagrama se dibuja solo.':''}</div>`}</section>
 ${acts.length&&window.FLOW?`<section><h2 style="margin:0">Diagrama de flujo de la etapa</h2>${FLOW.viewer?FLOW.viewer(()=>FLOW.etapaModel(E),'Etapa_'+id):`<div class="flowbox">${a.safe(FLOW.etapaSVG,E)}</div>`}</section>`:''}
 <section><h2>Documentos de la etapa (${ds.length})</h2>${ds.length?`<p class="sm"><a href="${a.rutaDocsEtapa(id)}">Ver documentos de la etapa en la lista, con filtros</a></p>`:''}${ds.length?'<div class="grid">'+ds.map(p=>`<a class="card" href="#poev-${esc(p.codigo.toLowerCase())}"><b>${esc(p.codigo)}</b> <span class="chip st-${esc((p.estado||'Borrador').split(' ')[0])}">${esc(p.estado||'Borrador')}</span><div style="font-weight:700;margin-top:4px">${esc(p.titulo)}</div></a>`).join('')+'</div>':'<p class="mut">Sin documentos todavía.</p>'}</section>
 <section><div class="row px-h"><h2>Datos de la etapa</h2>${a.canW?`<button class="sm" data-px="datos" data-id="${esc(id)}">Editar datos</button>`:''}</div>${a.tbl(['Dato','Valor'],[['Responsable del proceso',esc(e.resp)],['Entrevistados / participantes',esc(e.participantes)],['Fecha de levantamiento',a.fmtD(e.fechaLev)],['Siguiente etapa',esc(sig)],['Equipos',esc(lines(e.equipos).join(', '))],['Riesgos y observaciones',esc(e.obs)],['Productos que pasan por aquí',Q.map(q=>esc(q.nombre)).join(', ')||'<span class="mut">Todos (sin flujo propio definido)</span>'],...efields().map(f=>[esc(f.l),esc(a.fieldShow(f,(e.extra||{})[f.k]))])].filter(r=>r[1]!==undefined&&r[1]!==''))}
 ${hayS?`<h3>Entradas y salidas (SIPOC)</h3><div class="sipocg">${box('Proveedores',e.proveedores)}${box('Entradas',e.entradas)}<div class="card sp" style="background:var(--steel);color:#fff"><b>Proceso</b><p style="margin:6px 0 0">${esc(e.nombre||id)}</p><p class="sm" style="color:#cfd8df">${acts.length} actividades</p></div>${box('Salidas',e.salidas)}${box('Clientes',e.clientes)}</div>`:''}</section>
`;
}

/* ---------- formulario completo de la etapa ---------- */
let ED=null,EDid=null,EDbase,EDlev;
const setp=(o,p,v)=>{const k=p.split('.');let x=o;for(let i=0;i<k.length-1;i++){const n=/^\d+$/.test(k[i])?+k[i]:k[i];if(x[n]==null)x[n]=/^\d+$/.test(k[i+1])?[]:{};x=x[n]}x[/^\d+$/.test(k.at(-1))?+k.at(-1):k.at(-1)]=v};
function sync(){if(!ED)return;document.querySelectorAll('#ped [data-pk]').forEach(el=>setp(ED,el.dataset.pk,el.type==='checkbox'?el.checked:el.value));
 const auto=$('#ped [data-psauto]');if(auto){if(auto.checked)delete ED.sig;else ED.sig=[...document.querySelectorAll('#ped [data-psig]')].filter(x=>x.checked).map(x=>x.dataset.psig)}}
function openForm(id){
 const a=A(),E=a.S().etapas||{};EDid=id||null;
 ED=id?structuredClone({...E[id],id}):{id:'',nombre:'',descripcion:'',orden:Math.max(0,...Object.values(E).map(x=>+x.orden||0))+1,tipo:'principal',lev:'Por levantar',actividades:[]};
 EDbase=id&&a.db&&a.db.ver?a.db.ver('etapas/'+id):0;EDlev=levE(ED);
 ED.newId=ED.id;CODED=!!id;ABIERTOS=new Set(id&&(ED.actividades||[]).length?['act']:[]);if(!Array.isArray(ED.actividades))ED.actividades=[];if(!ED.tipo)ED.tipo=isApoyo({...ED,id:ED.id})?'apoyo':'principal';
 a.modal(id?'Editar etapa '+id:'Nueva etapa','<div id="ped"></div>','<button class="p" data-pa="guardar">'+(id?'Guardar':'Crear etapa')+'</button>');draw();
 if(!id)setTimeout(()=>{const n=document.getElementById(pid('nombre'));if(n)n.focus()},40);
}
const pid=k=>'pe-'+String(k).replace(/[^a-z0-9]/gi,'-');
const pin=(k,v,l,t,req,ex)=>{const lb=`<label for="${pid(k)}">${esc(l)}${req?' <span class="req" aria-hidden="true">*</span>':''}</label>`,rq=req?' required aria-required="true"':'',dx=ex||'';
 return t==='ta'?`${lb}<textarea id="${pid(k)}" data-pk="${k}"${rq}${dx}>${esc(v)}</textarea>`:`${lb}<input id="${pid(k)}" data-pk="${k}" value="${esc(v)}" ${t==='date'?'type="date"':t==='num'?'type="number" step="any"':''}${rq}${dx}>`};
// Grupos plegables de la ficha: se recuerdan abiertos mientras se edita (draw() redibuja todo)
let ABIERTOS=new Set(),CODED=false;
const grupo=(k,titulo,resumen,cuerpo)=>`<details class="pgr" data-pg="${k}" ${ABIERTOS.has(k)?'open':''}><summary><b>${titulo}</b>${resumen?` <span class="sm mut">${resumen}</span>`:''}</summary><div class="pgr-c">${cuerpo}</div></details>`;
const lleno=v=>v!=null&&String(v).trim()!=='';
function draw(){
 const a=A(),el=$('#ped');if(!el)return;const all=a.etapas().filter(x=>x.id!==EDid),auto=!Array.isArray(ED.sig),TT=window.FLOW?FLOW.TACT:[['act','Actividad']];
 const nuevo=!EDid,levK=['resp','fechaLev','participantes','equipos','obs'],nLev=levK.filter(k=>lleno(ED[k])).length,nSip=['proveedores','entradas','salidas','clientes'].filter(k=>lleno(ED[k])).length,nAct=ED.actividades.filter(x=>lleno(x.desc)).length;
 el.innerHTML=`<p class="sm mut">${nuevo?'Solo el nombre es obligatorio. El código y el orden se proponen solos y puedes cambiarlos.':'Los campos con <span aria-hidden="true">*</span><span class="sr">asterisco</span> son obligatorios.'} El resto de la ficha se puede completar después.</p>
 <fieldset class="pid"><legend>Identificación</legend>${pin('nombre',ED.nombre,'Nombre de la etapa',null,true,' autocomplete="off" placeholder="Ej.: Envasado"')}
 <div class="row pid-r"><div>${pin('newId',ED.newId,'Código',null,true,' maxlength="6" autocomplete="off" aria-describedby="pe-cod-h" style="text-transform:uppercase"')}</div><div>${pin('orden',ED.orden,'Orden en el flujo','num')}</div></div>
 <p class="sm mut" id="pe-cod-h">De 2 a 6 letras o números. Se usa en los códigos de documento, por ejemplo POEV-<span id="pe-cx">${esc(String(ED.newId||'').toUpperCase()||'…')}</span>-001.</p>
 ${EDid?'<p class="sm mut">Si cambias el código, se actualizan los documentos, fuentes, productos y otras etapas que lo usan (los códigos de documento no cambian).</p>':''}
 <div class="row pid-r"><div><label for="pe-tipo">Tipo</label><select id="pe-tipo" data-pk="tipo"><option value="principal" ${ED.tipo!=='apoyo'?'selected':''}>Etapa principal (flujo del producto)</option><option value="apoyo" ${ED.tipo==='apoyo'?'selected':''}>Proceso de apoyo (transversal)</option></select></div><div><label for="pe-lev">Estado del levantamiento</label><select id="pe-lev" data-pk="lev">${LEVS.map(l=>`<option ${levE(ED)===l?'selected':''}>${l}</option>`).join('')}</select></div></div>
 ${pin('descripcion',ED.descripcion,'Descripción','ta')}</fieldset>
 ${grupo('lev','Levantamiento',`${nLev} de 5 datos`,`<div class="row" style="flex-wrap:nowrap"><div style="flex:1">${pin('resp',ED.resp,'Responsable del proceso')}</div><div style="flex:1">${pin('fechaLev',ED.fechaLev,'Fecha de levantamiento','date')}</div></div>${pin('participantes',ED.participantes,'Entrevistados / participantes')}${pin('equipos',ED.equipos,'Equipos (uno por línea)','ta')}${pin('obs',ED.obs,'Riesgos y observaciones','ta')}
 ${efields().map(f=>{const v=(ED.extra||{})[f.k];return f.t==='chk'?`<label class="ck"><input type="checkbox" data-pk="extra.${f.k}" ${v?'checked':''}> ${esc(f.l)}</label>`:f.t==='opt'?`<label>${esc(f.l)}</label><select data-pk="extra.${f.k}"><option value=""></option>${String(f.o||'').split('|').map(x=>x.trim()).filter(Boolean).map(o=>`<option ${v===o?'selected':''}>${esc(o)}</option>`).join('')}</select>`:pin('extra.'+f.k,v,f.l,f.t)}).join('')}
 <p class="sm mut">¿Te falta un dato? Agrega campos a las etapas en Configuración → Campos de fichas.</p>`)}
 ${grupo('sipoc','SIPOC',`${nSip} de 4 · uno por línea`,`<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr));gap:10px">${pin('proveedores',ED.proveedores,'Proveedores (quién entrega)','ta')}${pin('entradas',ED.entradas,'Entradas (qué llega)','ta')}${pin('salidas',ED.salidas,'Salidas (qué sale)','ta')}${pin('clientes',ED.clientes,'Clientes (quién recibe)','ta')}</div>`)}
 ${grupo('act','Actividades en orden',nAct?(nAct===1?'1 actividad':nAct+' actividades'):'sin actividades',`<p class="sm mut">Una fila por actividad. Las decisiones se escriben como pregunta (¿La acidez está en rango?) y se dibujan como rombo: «Sí» sigue a la próxima actividad; en «Si no» escribe qué se hace y a qué actividad vuelve.</p>
 <div class="et">${ED.actividades.map((x,i)=>`<div class="r"><div><b>${i+1}.</b> <select data-pk="actividades.${i}.tipo" aria-label="Tipo de actividad ${i+1}">${TT.map(t=>`<option value="${t[0]}" ${(x.tipo||'act')===t[0]?'selected':''}>${esc(t[1])}</option>`).join('')}</select></div>
  <input data-pk="actividades.${i}.desc" value="${esc(x.desc)}" placeholder="Qué se hace" aria-label="Actividad ${i+1}"><input data-pk="actividades.${i}.resp" value="${esc(x.resp)}" placeholder="Quién" aria-label="Responsable ${i+1}"><input data-pk="actividades.${i}.tiempo" value="${esc(x.tiempo)}" placeholder="Tiempo (min)" inputmode="decimal" aria-label="Tiempo ${i+1}">
  <label class="ck"><input type="checkbox" data-pk="actividades.${i}.pcc" ${x.pcc?'checked':''}> ★ Punto crítico</label><label class="ck"><input type="checkbox" data-pk="actividades.${i}.riesgo" ${x.riesgo?'checked':''}> ⚠ Riesgo</label>
  ${(x.tipo==='dec')?`<input data-pk="actividades.${i}.no" value="${esc(x.no)}" placeholder="Si no: qué se hace" aria-label="Si no ${i+1}"><input data-pk="actividades.${i}.vuelve" value="${esc(x.vuelve)}" placeholder="Vuelve a la actividad N°" inputmode="numeric" aria-label="Vuelve a ${i+1}">`:''}
  <div class="row" style="gap:4px"><button class="sm" data-pa="amv" data-i="${i}" data-d="-1" ${i?'':'disabled'} aria-label="Subir">↑</button><button class="sm" data-pa="amv" data-i="${i}" data-d="1" ${i<ED.actividades.length-1?'':'disabled'} aria-label="Bajar">↓</button><button class="x sm" data-pa="adel" data-i="${i}" aria-label="Borrar actividad ${i+1}">✕</button></div></div>`).join('')}</div>
 <div class="row" style="margin-top:8px"><button class="sm" data-pa="aadd">+ Actividad</button><button class="sm" data-pa="aadd" data-t="dec">+ Decisión (¿…?)</button><button class="sm" data-pa="aadd" data-t="insp">+ Control</button><button class="sm" data-pa="aadd" data-t="doc">+ Registro</button></div>
 ${window.FLOW&&ED.actividades.some(x=>x.desc)?`<details class="pv" style="margin-top:10px"><summary class="sm"><b>Vista previa del diagrama</b></summary><div class="flowbox" style="max-height:400px">${a.safe(FLOW.etapaSVG,ED)}</div><button class="sm" data-pa="prev">Actualizar vista</button></details>`:''}`)}
 ${grupo('sig','Siguiente etapa en el flujo',auto?'automática':((ED.sig||[]).length?(ED.sig||[]).join(', '):'fin del flujo'),`<label class="ck"><input type="checkbox" data-psauto ${auto?'checked':''}> Automático: la siguiente etapa principal por orden</label>
 <div class="row" ${auto?'hidden':''} id="psig">${all.map(x=>`<label class="ck"><input type="checkbox" data-psig="${esc(x.id)}" ${(ED.sig||[]).includes(x.id)?'checked':''}> ${esc(x.id+' · '+x.nombre)}</label>`).join('')}</div><p class="sm mut">Desmarca «Automático» para indicar a mano a qué etapa(s) sigue (por ejemplo, si el flujo se divide según el producto). Sin ninguna marcada, es el fin del flujo.</p>`)}
 <p><button class="p" data-pa="guardar">${EDid?'Guardar':'Crear etapa'}</button></p>`;
}
async function save(){
 sync();const a=A(),E=a.S().etapas||{},nid=String(ED.newId||'').trim().toUpperCase(),old=EDid;
 const mal=(m,k)=>{a.toast(m);const f=document.getElementById(pid(k));if(f){f.setAttribute('aria-invalid','true');f.focus()}};
 if(!String(ED.nombre||'').trim())return mal('Escribe el nombre de la etapa','nombre');
 if(!/^[A-Z0-9]{2,6}$/.test(nid))return mal('El código debe tener de 2 a 6 letras o números, sin espacios','newId');
 if(nid!==old&&E[nid])return mal('Ya existe la etapa '+nid+' · '+(E[nid].nombre||'')+'. Elige otro código','newId');
 const d={...ED};delete d.id;delete d.newId;d.orden=+d.orden||0;d.actividades=(d.actividades||[]).filter(x=>Object.entries(x).some(([k,v])=>k!=='tipo'&&typeof v==='string'&&v.trim()));
 // el primer dato escrito pasa la etapa a «En levantamiento», salvo que la persona haya elegido otro estado
 if(levE(d)===EDlev)d.lev=window.PROCS.levAuto(d);
 const wasLev=old?levE(E[old]):'',becomes=['Levantado','Validado'].includes(levE(d))&&!['Levantado','Validado'].includes(wasLev);
 document.querySelectorAll('[data-pa=guardar]').forEach(b=>b.disabled=true);
 // si otra persona la guardó o usó ese código mientras tanto, no se pisa: lo escrito sigue en el formulario
 const r=await a.write('etapas/'+nid,d,false,{base:old===nid?EDbase:0,onConflict:()=>'otro'});
 if(r!==true){document.querySelectorAll('[data-pa=guardar]').forEach(b=>b.disabled=false);
  if(r==='otro')old===nid?a.toast('Otra persona guardó esta etapa mientras la editabas. No se guardó; copia lo que escribiste y vuelve a abrirla.'):mal('Ese código ya está en uso. Elige otro','newId');return}
 if(old&&nid!==old)await renameRefs(old,nid);
 a.closeModal();ED=null;a.toast('Etapa '+nid+' guardada');
 if(!old)a.EVT('etapa_nueva',{id:nid,...d});
 if(old&&levE(d)!==wasLev)a.EVT('etapa_estado',{id:nid,lev:levE(d),was:wasLev});
 if(becomes)checkFinal(nid,levE(d));
 location.hash='proceso-'+enc(nid);
}
async function renameRefs(old,nid){
 const a=A(),S=a.S();
 for(const [c,p] of Object.entries(S.poev))if(p.etapa===old)await a.write('poev/'+c,{etapa:nid},true);
 for(const [c,f] of Object.entries(S.fuentes))if(f.etapas===old)await a.write('fuentes/'+c,{etapas:nid},true);
 for(const [c,q] of Object.entries(S.productos))if((q.etapas||[]).includes(old))await a.write('productos/'+c,{etapas:q.etapas.map(x=>x===old?nid:x)},true);
 for(const [c,e] of Object.entries(S.etapas))if(c!==old&&Array.isArray(e.sig)&&e.sig.includes(old))await a.write('etapas/'+c,{sig:e.sig.map(x=>x===old?nid:x)},true);
 for(const [c,e] of Object.entries(S.etapas))if(c!==old&&e&&e.padre===old)await a.write('etapas/'+c,{padre:nid},true); // jerarquía (Fase 4.5)
 a.EVT('etapa_renombrada',{old,neu:nid});
 await a.del('etapas/'+old);
}
/* al quedar todas las etapas levantadas: se avisa y se generan los diagramas finales */
function checkFinal(id,nuevo){
 const a=A(),E=a.etapas(),ok=E.every(e=>e.id===id?['Levantado','Validado'].includes(nuevo):['Levantado','Validado'].includes(levE(e)));
 if(!ok||!E.length)return;
 a.EVT('procesos_completos',{total:E.length});
 a.write('config/diagramas',{final:a.today(),etapas:E.length,por:a.G().elab},true);
 setTimeout(()=>a.modal('¡Levantamiento terminado!',`<p>Las ${E.length} etapas están «Levantado» o «Validado». Ya están listos los diagramas de flujo finales de cómo funciona todo: el mapa general del proceso, el flujo de cada producto, el diagrama de cada etapa y de cada documento, los flujos de gestión y la tabla SIPOC.</p><div class="row"><button class="p" data-fx="pack">Descargar paquete final</button><a href="#diagramas"><button data-act="cerrar" data-m="#modal">Ver los diagramas</button></a></div>`),400);
}
async function setLev(id,l){
 const a=A(),e=(a.S().etapas||{})[id];if(!e)return;const was=levE(e);
 const upd={lev:l};if(['Levantado','Validado'].includes(l)&&!e.fechaLev)upd.fechaLev=a.today();
 if(await a.write('etapas/'+id,upd,true)){a.toast(id+': '+l);a.EVT('etapa_estado',{id,lev:l,was});if(['Levantado','Validado'].includes(l)&&!['Levantado','Validado'].includes(was))checkFinal(id,l)}
}
async function move(id,d){
 const a=A(),E=a.etapas(),grp=E.filter(x=>isApoyo(x)===isApoyo(E.find(y=>y.id===id))),i=grp.findIndex(x=>x.id===id),j=i+d;if(j<0||j>=grp.length)return;
 // renumera todo para que el orden quede limpio
 const all=[...E];const ia=all.findIndex(x=>x.id===grp[i].id),ja=all.findIndex(x=>x.id===grp[j].id);[all[ia],all[ja]]=[all[ja],all[ia]];
 for(const [k,x] of all.entries())if(+x.orden!==k+1)await a.write('etapas/'+x.id,{orden:k+1},true);
}
function delForm(id){
 const a=A(),ds=a.activos().concat(a.poevs().filter(p=>p.estado==='Obsoleto')).filter(p=>p.etapa===id),others=a.etapas().filter(x=>x.id!==id);
 a.modal('¿Borrar la etapa '+id+'?',`<p>Se borra la etapa y su levantamiento (SIPOC, actividades). Si conserva documentos asociados, archívala desde Catálogos y rubros. ${ds.length?`Tiene <b>${ds.length}</b> documento(s): elige a qué etapa moverlos.`:'No tiene documentos.'}</p>${ds.length?`<label for="pmv">Mover sus documentos a</label><select id="pmv"><option value="">Dejarlos con el código ${esc(id)} (sin etapa)</option>${others.map(x=>`<option value="${esc(x.id)}">${esc(x.id+' · '+x.nombre)}</option>`).join('')}</select>`:''}<p class="row"><button class="d" data-pa="borrar-ok" data-id="${esc(id)}">Sí, borrar</button><button data-act="cerrar" data-m="#modal">No</button></p>`);
}
async function delOk(id){
 const a=A(),to=a.val('pmv');
 if(to)for(const p of a.poevs().filter(p=>p.etapa===id))await a.write('poev/'+p.codigo,{etapa:to},true);
 for(const [c,e] of Object.entries(a.S().etapas))if(Array.isArray(e.sig)&&e.sig.includes(id))await a.write('etapas/'+c,{sig:e.sig.filter(x=>x!==id)},true);
 if(await a.del('etapas/'+id)){a.closeModal();a.toast('Etapa '+id+' borrada');location.hash='procesos'}
}
function vSipoc(){const a=A(),hay=a.etapas().length,conD=e=>['proveedores','entradas','salidas','clientes'].some(k=>lines(e[k]).length)||(e.actividades||[]).some(x=>x.desc),con=a.etapas().filter(conD),sin=a.etapas().filter(e=>!conD(e));
 /* sin etapas, la tabla vacía (solo encabezados) se reemplaza por el paso que falta */
 if(!hay)return`<p class="sm"><a href="${esc(a.volverLista('procesos'))}">← Procesos</a></p><div class="pgh"><h1>Tabla SIPOC</h1></div>${window.FLOW?FLOW.sipocQue():''}<div class="card lib0"><h2>Aún no hay etapas</h2><p>La tabla se arma sola con lo que completas en la ficha de cada etapa.</p>${a.canW?'<button class="p" data-etapa-nueva>+ Crear etapa</button>':'<p class="sm mut">Pide a quien edita en tu empresa que cree las etapas del proceso.</p>'}</div>`;
 return`<p class="sm"><a href="${esc(a.volverLista('procesos'))}">← Procesos</a></p><div class="pgh"><h1>Tabla SIPOC</h1><button data-pa="sipoc-csv">Descargar CSV</button></div><p class="mut">Se arma sola con lo que completas en la ficha de cada etapa. </p>${window.FLOW?FLOW.sipocQue()+(con.length?FLOW.sipocHTML(con):''):''}${sin.length?`<section class="card"><b>Etapas sin datos todavía</b><div class="row" style="margin-top:8px">${sin.map(e=>a.canW?`<button class="sm" data-px="datos" data-id="${esc(e.id)}">${esc(e.id+' · '+(e.nombre||''))}</button>`:`<span class="chip">${esc(e.id+' · '+(e.nombre||''))}</span>`).join('')}</div></section>`:''}`}
async function sipocCSV(){const a=A(),q=v=>'"'+String(v??'').replace(/"/g,'""')+'"',L=[['Código','Etapa','Tipo','Levantamiento','Proveedores','Entradas','Actividades','Salidas','Clientes','Responsable'].map(q).join(';'),...a.etapas().map(e=>[e.id,e.nombre,isApoyo(e)?'Apoyo':'Principal',levE(e),lines(e.proveedores).join(' | '),lines(e.entradas).join(' | '),(e.actividades||[]).filter(x=>x.desc).map((x,i)=>(i+1)+'. '+x.desc).join(' | '),lines(e.salidas).join(' | '),lines(e.clientes).join(' | '),e.resp].map(q).join(';'))];
 try{await a.dl.save({filename:'SIPOC_'+a.today()+'.csv',data:'﻿'+L.join('\r\n')})}catch(e){if(!e||e.code!=='declined')a.toast(e.message)}}

/* inicio: avance del levantamiento */
function home(){const a=A(),E=a.etapas();if(!E.length)return'';const st=window.FLOW?FLOW.stats():{done:0,total:E.length},pct=st.total?Math.round(st.done/st.total*100):0,next=E.find(e=>levE(e)==='En levantamiento')||E.find(e=>levE(e)==='Por levantar');
 return`<section class="card"><div class="row" style="justify-content:space-between"><h2 style="margin:0">Levantamiento de procesos</h2><a href="#procesos">Ver todos</a></div><div class="bar lt" style="margin:10px 0"><span style="width:${pct}%;background:var(--ok)"></span></div><p style="margin:0">${st.done} de ${st.total} etapas levantadas o validadas (${pct} %).${st.final?' <b class="good">¡Listo! <a href="#diagramas">Descarga los diagramas finales</a>.</b>':next?` Siguiente: <a href="${a.rutaEtapa(next.id)}">Continuar levantamiento de ${esc(next.nombre||next.id)}</a> (${esc(levE(next))}).`:''}</p></section>`}

/* ---------- eventos ---------- */
document.addEventListener('click',async ev=>{
 const b=ev.target.closest('[data-pa]');if(!b)return;const k=b.dataset.pa,id=b.dataset.id;
 if(k==='nueva')return openForm(null);
 if(k==='ordenar'){ORDENAR=!ORDENAR;A().render();const o=document.querySelector('[data-pa=ordenar]');if(o)o.focus();return}
 if(k==='editar')return openForm(id);
 if(k==='guardar')return save();
 if(k==='up'||k==='down')return move(id,k==='up'?-1:1);
 if(k==='borrar')return delForm(id);
 if(k==='borrar-ok')return delOk(id);
 if(k==='sipoc-csv')return sipocCSV();
 if(k==='aadd'){sync();ED.actividades.push({tipo:b.dataset.t||'act',desc:''});draw();const r=document.querySelectorAll('#ped [data-pk$=".desc"]');if(r.length)r[r.length-1].focus();return}
 if(k==='adel'){sync();ED.actividades.splice(+b.dataset.i,1);draw();return}
 if(k==='amv'){sync();const i=+b.dataset.i,j=i+(+b.dataset.d);[ED.actividades[i],ED.actividades[j]]=[ED.actividades[j],ED.actividades[i]];draw();return}
 if(k==='prev'){sync();draw();const d=document.querySelector('#ped details.pv');if(d)d.open=true;return}
});
document.addEventListener('input',ev=>{const t=ev.target;if(!t.closest||!t.closest('#ped'))return;
 if(t.dataset.pk==='newId'){CODED=true;t.removeAttribute('aria-invalid')}
 if(t.dataset.pk==='nombre'){t.removeAttribute('aria-invalid');if(!EDid&&!CODED&&window.ETAPA){const c=document.getElementById(pid('newId'));if(c){c.value=ETAPA.sugerir(t.value);if(ED)ED.newId=c.value}}}
 if(t.dataset.pk==='newId'||t.dataset.pk==='nombre'){const c=document.getElementById(pid('newId')),x=document.getElementById('pe-cx');if(c&&x)x.textContent=c.value.trim().toUpperCase()||'…'}
});
document.addEventListener('toggle',ev=>{const d=ev.target;if(d&&d.matches&&d.matches('#ped details.pgr')){if(d.open)ABIERTOS.add(d.dataset.pg);else ABIERTOS.delete(d.dataset.pg)}},true);
document.addEventListener('change',ev=>{const t=ev.target;
 if(t.dataset.pl!=null&&!t.closest('#ped')){setLev(t.dataset.pl,t.value);return}
 if(t.matches&&t.matches('#ped [data-psauto]')){const s=$('#psig');if(s)s.hidden=t.checked;return}
 if(t.matches&&t.matches('#ped [data-pk$=".tipo"]')){sync();draw();return}
});
window.XV=Object.assign(window.XV||{},{procesos:vProcesos,proceso:vProceso,sipoc:vSipoc});
(window.XHOMES=window.XHOMES||[]).push(home);
window.PROC={LEVS,levE,openForm,setLev};
})();
