/* Fase 4.5 · Pantalla del mapa de procesos (#mapa) y su organización (#mapa?organizar=1). La lógica está en mapa.js. */
(function(){
const MP=()=>window.Mapa,A=()=>window.APP,h=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const rid=()=>'m'+Date.now().toString(36)+Math.random().toString(36).slice(2,5);
const macros=()=>{const c=(A().S().config||{}).mapa||{},o={};for(const [k,v] of Object.entries(c))if(k[0]!=='_'&&v&&typeof v==='object')o[k]=v;return o};
const etapas=()=>{const o={};for(const [k,v] of Object.entries(A().S().etapas||{}))if(k[0]!=='_'&&v)o[k]=v;return o};
const docs=()=>Object.entries(A().S().poev||{}).map(([c,p])=>({...p,codigo:c}));
const esApoyo=e=>window.FLOW&&FLOW.esApoyo?FLOW.esApoyo(e):e.tipo==='apoyo';
const vig=d=>d.estado==='Aprobado'||!!A().vigenteDe(d);
const cuenta=d=>d.total?`<span class="sm mut">${d.vigentes}/${d.total} vigentes</span>`:'<span class="sm mut">sin documentos</span>';
function nodoHTML(n,nivel){return`<li class="mpn mpn${nivel}"><a href="#proceso-${encodeURIComponent(n.id)}"><b>${h(n.id)}</b> <span>${h(n.nombre)}</span></a> ${cuenta(n.docsTotal)}${n.resp?` <span class="sm mut">· ${h(n.resp)}</span>`:''}
  ${n.hijos.length?`<ul>${n.hijos.map(x=>nodoHTML(x,nivel+1)).join('')}</ul>`:''}</li>`}
function macroHTML(m,cadena,igual){const t=m.procesos.reduce((s,p)=>({total:s.total+p.docsTotal.total,vigentes:s.vigentes+p.docsTotal.vigentes}),{total:0,vigentes:0});
  return`<div class="mpm${cadena?' mpchev':''}"><div class="mph">${igual?'':`<b>${h(m.nombre)}</b> `}${cuenta(t)}${m.dueno?`<div class="sm mut">Dueño: ${h(m.dueno)}</div>`:''}</div>
  ${m.procesos.length?`<ul class="mpl">${m.procesos.map(p=>nodoHTML(p,1)).join('')}</ul>`:'<p class="sm mut">Sin procesos asignados.</p>'}</div>`}
function vMapa(q){const a=A();if(q&&q.get('organizar')&&a.canW)return vOrganizar();
  const T=MP().arbol({macros:macros(),etapas:etapas(),docs:docs(),esApoyo,vigente:vig});
  const banda=(c,cadena)=>{const B=T[c],otros=B.sueltos.length?[{id:'',nombre:B.macros.length?'Sin macroproceso':MP().CATEGORIAS[c],procesos:B.sueltos,dueno:''}]:[];const L=[...B.macros,...otros];
    return`<section class="mpb mp-${c}" aria-label="Procesos ${h(MP().CATEGORIAS[c].toLowerCase())}"><h2>${h(MP().CATEGORIAS[c])}</h2>${L.length?`<div class="mpr${cadena?' mpcad':''}">${L.map(m=>macroHTML(m,cadena,m.nombre===MP().CATEGORIAS[c])).join('')}</div>`:'<p class="sm mut">Ninguno todavía.</p>'}</section>`};
  const vacio=!Object.keys(etapas()).length;
  return`<div class="pgh"><h1>Mapa de procesos</h1>${a.canW?'<a class="btn p" href="#mapa?organizar=1">Organizar</a>':''}</div>
  <p class="mut">Macroproceso → proceso → subproceso → procedimiento. Los operativos se leen de izquierda a derecha como la cadena de valor. Cada caja indica cuántos documentos tienen versión vigente.</p>
  ${vacio?'<div class="empty">Todavía no hay procesos. Agrégalos en Procesos y luego organízalos aquí.</div>':`<div class="mpmap">${banda('estrategico')}${banda('operativo',true)}${banda('apoyo')}</div>`}`}

/* --- organizar: macroprocesos y a qué pertenece cada etapa --- */
function vOrganizar(){const M=macros(),E=etapas(),Ms=Object.entries(M).map(([id,m])=>({id,...MP().limpiarMacro(m)})).sort((x,y)=>x.categoria.localeCompare(y.categoria)||x.orden-y.orden);
  const Es=Object.entries(E).sort(([a,x],[b,y])=>(+x.orden||99)-(+y.orden||99)||a.localeCompare(b));
  const optCat=v=>Object.entries(MP().CATEGORIAS).map(([k,t])=>`<option value="${k}"${k===v?' selected':''}>${h(t)}</option>`).join('');
  return`<div class="pgh"><h1>Organizar el mapa de procesos</h1><a class="btn" href="#mapa">Ver el mapa</a></div>
  <section class="card"><h2 style="margin-top:0">Macroprocesos</h2>
   ${Ms.length?`<table class="tbl mpt"><thead><tr><th>Nombre</th><th>Categoría</th><th>Orden</th><th>Dueño</th><th></th></tr></thead><tbody>${Ms.map(m=>`<tr data-mm="${h(m.id)}"><td><input data-mf="nombre" value="${h(m.nombre)}" maxlength="120" aria-label="Nombre"></td><td><select data-mf="categoria" aria-label="Categoría">${optCat(m.categoria)}</select></td><td><input data-mf="orden" type="number" min="0" value="${h(m.orden)}" style="width:5em" aria-label="Orden"></td><td><input data-mf="dueno" value="${h(m.dueno)}" maxlength="80" aria-label="Dueño"></td><td><button class="sm" data-mp="guardar-macro" data-id="${h(m.id)}">Guardar</button><button class="sm x" data-mp="quitar-macro" data-id="${h(m.id)}">Quitar</button></td></tr>`).join('')}</tbody></table>`:'<p class="mut">Sin macroprocesos. Crea, por ejemplo, «Dirección» (estratégico), «Producción» (operativo) y «Mantención» (apoyo).</p>'}
   <form class="row" data-mp="nuevo-macro"><input id="mpn" placeholder="Nuevo macroproceso" maxlength="120" aria-label="Nombre del macroproceso"><select id="mpc" aria-label="Categoría">${optCat('operativo')}</select><button class="p">Agregar</button></form></section>
  <section class="card"><h2 style="margin-top:0">Procesos y subprocesos</h2><p class="sm mut">Un proceso puede tener subprocesos (hasta ${MP().MAX_NIVEL} niveles). Los subprocesos heredan el macroproceso de su proceso.</p>
   ${Es.length?`<table class="tbl mpt"><thead><tr><th>Etapa</th><th>Macroproceso</th><th>Dentro de</th></tr></thead><tbody>${Es.map(([id,e])=>{const anc=MP().ancestros(E,id);
     return`<tr><td><b>${h(id)}</b> · ${h(e.nombre||'')}</td><td>${anc.length?`<span class="sm mut">${h((M[MP().macroDe(E,id)]||{}).nombre||'— (hereda)')}</span>`:`<select data-mp="macro" data-id="${h(id)}" aria-label="Macroproceso de ${h(id)}"><option value="">— Sin macroproceso</option>${Ms.map(m=>`<option value="${h(m.id)}"${e.macro===m.id?' selected':''}>${h(m.nombre)}</option>`).join('')}</select>`}</td>
     <td><select data-mp="padre" data-id="${h(id)}" aria-label="Proceso padre de ${h(id)}"><option value="">— Es un proceso (primer nivel)</option>${Es.filter(([k])=>k!==id&&MP().puedePadre(E,id,k).ok).map(([k,x])=>`<option value="${h(k)}"${e.padre===k?' selected':''}>${'· '.repeat(MP().ancestros(E,k).length)}${h(k)} · ${h(x.nombre||'')}</option>`).join('')}</select></td></tr>`}).join('')}</tbody></table>`:'<p class="mut">No hay etapas. Agrégalas en Procesos.</p>'}</section>`}
async function guardarMacro(id,x){return A().write('config/mapa',{[id]:x},true)}
document.addEventListener('change',async e=>{const s=e.target.closest&&e.target.closest('select[data-mp]');if(!s)return;const a=A(),id=s.dataset.id,E=etapas();
  if(s.dataset.mp==='macro'){if(await a.write('etapas/'+id,{macro:s.value||null},true)){a.toast(id+': macroproceso actualizado');a.render()}}
  else if(s.dataset.mp==='padre'){const v=MP().puedePadre(E,id,s.value);if(!v.ok){a.toast(v.motivo);a.render();return}
    if(await a.write('etapas/'+id,{padre:s.value||null},true)){a.toast(s.value?id+' queda dentro de '+s.value:id+' queda como proceso');a.render()}}});
document.addEventListener('click',async e=>{const b=e.target.closest('button[data-mp]');if(!b)return;const a=A(),id=b.dataset.id;
  if(b.dataset.mp==='guardar-macro'){const tr=b.closest('tr'),g=k=>(tr.querySelector(`[data-mf=${k}]`)||{}).value;const x=MP().limpiarMacro({nombre:g('nombre'),categoria:g('categoria'),orden:g('orden'),dueno:g('dueno'),descripcion:(macros()[id]||{}).descripcion});
    if(!x.nombre){a.toast('El macroproceso necesita un nombre');return}if(await guardarMacro(id,x)){a.toast('Macroproceso guardado');a.render()}}
  else if(b.dataset.mp==='quitar-macro'){const usan=Object.entries(etapas()).filter(([,x])=>x.macro===id).map(([k])=>k);
    if(!confirm(usan.length?'Las etapas '+usan.join(', ')+' quedarán sin macroproceso. ¿Quitarlo?':'¿Quitar este macroproceso?'))return;
    for(const k of usan)await a.write('etapas/'+k,{macro:null},true);if(await guardarMacro(id,null)){a.toast('Macroproceso quitado');a.render()}}});
document.addEventListener('submit',async e=>{const f=e.target.closest&&e.target.closest('form[data-mp=nuevo-macro]');if(!f)return;e.preventDefault();const a=A();
  const x=MP().limpiarMacro({nombre:a.val('mpn'),categoria:a.val('mpc'),orden:Object.keys(macros()).length+1});if(!x.nombre){a.toast('Escribe el nombre');return}
  if(await guardarMacro(rid(),x)){a.toast('Macroproceso agregado');a.render()}});
window.XV=Object.assign(window.XV||{},{mapa:vMapa});
})();
