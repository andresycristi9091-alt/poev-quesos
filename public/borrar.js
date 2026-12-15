/* Borrar datos: documentos (con sus versiones), procesos nuevos, etapas, productos y fuentes.
   Todo pide confirmación; los documentos y procesos piden escribir el código o la palabra BORRAR.
   El servidor vuelve a revisar los permisos y deja cada borrado en la auditoría. */
(function(){
const A=()=>window.APP,esc=s=>A().h(s);
const procs=()=>((A().S().config.procesos||{}).items)||{};
// Lo mismo que exige el servidor: un editor solo borra borradores que nunca se aprobaron; el administrador, todo
function puedeDoc(p){const a=A();if(!p)return false;return a.isAdmin||(a.canW&&(p.estado||'Borrador')==='Borrador'&&!(+p.version>0))}
const respaldo=()=>A().dl?'<p class="sm mut">¿Algo importante? <button class="sm" data-act="backupzip">Descargar respaldo completo</button> antes de borrar.</p>':'';
const confirmIn=(word,id)=>`<label for="${id}">Para confirmar, escribe <b>${esc(word)}</b></label><input id="${id}" data-bxw="${esc(word)}" autocomplete="off" spellcheck="false">`;

/* ---------- documento ---------- */
async function docForm(code){
 const a=A(),S=a.S(),p=S.poev[code];if(!p)return;
 if(!puedeDoc(p)){a.toast('Solo el administrador puede borrar un documento que ya fue revisado o aprobado');return}
 const est=p.estado||'Borrador',per=Object.values(S.personas).filter(x=>(x.niveles||{})[code]!=null||[x.estacion,x.limpieza,x.estacion2].includes(code)).length,
  cap=Object.values(S.capac).filter(r=>r.poev===code).length,pr=p.proceso&&procs()[p.proceso];
 let nv='…';
 a.modal('¿Borrar el documento '+code+'?',`<p><b>${esc(code)}</b> · ${esc(p.titulo||'')}<br><span class="${a.stCls(est)}">${esc(est)}</span>${+p.version>0?' · v'+esc(p.version):''}${pr?' · proceso «'+esc(pr.nombre)+'»':''}</p>
 <div class="rec"><b>Se borra para siempre</b>: el documento y <span id="bxnv">${nv}</span> versión(es) archivada(s). Queda registrado en la auditoría quién lo borró. Sus fotos dejan de usarse; el administrador libera ese espacio en <b>Más → Estado del sistema</b> (pasados 30 días).</div>
 ${est==='Aprobado'||est==='En revisión'?`<p class="sm">Si solo ya no se usa, es mejor <b>dejarlo obsoleto</b>: sale de las listas pero se conserva su historia.${a.canAprob&&location.hash.toLowerCase()==='#poev-'+code.toLowerCase()&&est!=='Obsoleto'?` <button class="sm" data-act="flujo" data-to="Obsoleto">Dejar obsoleto en vez de borrar</button>`:''}</p>`:''}
 ${cap?`<label class="ck"><input type="checkbox" id="bxcap"> Borrar también sus ${cap} registro(s) de capacitación (si no, se conservan como evidencia)</label>`:''}
 ${confirmIn(code,'bxc')}${respaldo()}
 <p class="row"><button class="del" data-bx="doc-ok" data-id="${esc(code)}" disabled>Borrar documento</button><button data-act="cerrar" data-m="#modal">Cancelar</button></p>`);
 try{const v=await a.db.collection('poev/'+code+'/versiones').get();const e=document.getElementById('bxnv');if(e)e.textContent=v.docs.length}catch(e){const x=document.getElementById('bxnv');if(x)x.textContent='sus'}
}
async function borrarDoc(code,conCap){
 const a=A(),S=a.S();
 if(!await a.del('poev/'+code))return false;
 try{const v=await a.db.collection('poev/'+code+'/versiones').get();for(const d of v.docs)await a.del(`poev/${code}/versiones/${d.id}`)}catch(e){console.error(e)}
 for(const [pid,x] of Object.entries(S.personas)){const upd={};
  for(const k of ['niveles','nivV'])if(x[k]&&code in x[k]){const n={...x[k]};delete n[code];upd[k]=n}
  for(const k of ['estacion','limpieza','estacion2'])if(x[k]===code)upd[k]='';
  if(Object.keys(upd).length)await a.write('personas/'+pid,{...x,...upd})}
 if(conCap)for(const [id,r] of Object.entries(S.capac))if(r.poev===code)await a.del('capac/'+id);
 return true}
async function docOk(code){
 const b=document.querySelector('[data-bx=doc-ok]');if(b)b.disabled=true;
 const conCap=!!(document.getElementById('bxcap')||{}).checked;
 if(await borrarDoc(code,conCap)){const a=A();a.closeModal();a.toast('Documento '+code+' borrado');if(location.hash.toLowerCase()==='#poev-'+code.toLowerCase())location.hash='manuales';else a.render()}
 else if(b)b.disabled=false}

/* ---------- proceso nuevo (puesta en marcha) ---------- */
function procForm(id){
 const a=A(),pr=procs()[id];if(!pr)return;
 const L=a.poevs().filter(p=>p.proceso===id),ok=L.filter(puedeDoc),no=L.filter(p=>!puedeDoc(p));
 a.modal('¿Borrar el proceso «'+pr.nombre+'»?',`<p>Elige qué pasa con sus <b>${L.length}</b> documento(s):</p>
 <label class="ck"><input type="radio" name="bxm" value="solo" checked> <span><b>Borrar solo el proceso.</b> Sus documentos quedan en Documentos, sin proceso.</span></label>
 ${L.length?`<label class="ck"><input type="radio" name="bxm" value="todo"> <span><b>Borrar el proceso y sus documentos</b>${no.length?` (${ok.length} se borran; ${no.length} ya revisado(s) o aprobado(s) se conservan porque solo el administrador puede borrarlos)`:''}.</span></label>
 <div class="sm mut" style="margin:6px 0 0 26px">${L.map(p=>`${esc(p.codigo)} · ${esc(p.titulo||'')} <span class="${a.stCls(p.estado)}">${esc(p.estado||'Borrador')}</span>${puedeDoc(p)?'':' — se conserva'}`).join('<br>')}</div>`:''}
 <p class="sm mut">La etapa ${esc(pr.etapa)} no se borra; si ya no sirve, bórrala en Procesos.</p>
 ${confirmIn('BORRAR','bxc')}${respaldo()}
 <p class="row"><button class="del" data-bx="proc-ok" data-id="${esc(id)}" disabled>Borrar proceso</button><button data-act="cerrar" data-m="#modal">Cancelar</button></p>`);
}
async function procOk(id){
 const a=A(),b=document.querySelector('[data-bx=proc-ok]');if(b)b.disabled=true;
 const todo=(document.querySelector('input[name=bxm]:checked')||{}).value==='todo';let n=0;
 for(const p of a.poevs().filter(p=>p.proceso===id)){
  if(todo&&puedeDoc(p)){if(await borrarDoc(p.codigo,false))n++}
  else await a.write('poev/'+p.codigo,{proceso:''},true)}
 const items={...procs()};delete items[id];
 if(await a.write('config/procesos',{items},true)){a.closeModal();a.toast('Proceso borrado'+(n?` junto con ${n} documento(s)`:''));if(location.hash.startsWith('#puesta-'))location.hash='puesta';else a.render()}
 else if(b)b.disabled=false}

/* ---------- producto, persona, fuente ---------- */
function prodForm(id){const a=A(),q=a.S().quesos[id];if(!q)return;const n=a.poevs().filter(p=>(p.quesos||[]).includes(id)).length;
 a.modal('¿Borrar el producto '+(q.nombre||id)+'?',`<p>Se borra el tipo de producto <b>${esc(id)}</b> y sus parámetros.${n?` Aparece en <b>${n}</b> documento(s): esos documentos no se borran, pero dejarán de mostrar su nombre.`:''}</p>${respaldo()}<p class="row"><button class="del" data-bx="prod-ok" data-id="${esc(id)}">Sí, borrar</button><button data-act="cerrar" data-m="#modal">Cancelar</button></p>`)}
async function prodOk(id){const a=A();if(await a.del('quesos/'+id)){a.closeModal();a.toast('Producto borrado');a.render()}}
function fuenteForm(id){const a=A(),f=a.S().fuentes[id];if(!f)return;
 a.modal('¿Borrar la fuente '+id+'?',`<p>Se borra el registro <b>${esc(id)}</b>${f.titulo?' · '+esc(f.titulo):''} y su texto extraído. Los documentos que la citan no cambian, pero la cita quedará sin destino.</p><p class="row"><button class="del" data-bx="fuente-ok" data-id="${esc(id)}">Sí, borrar</button><button data-act="cerrar" data-m="#modal">Cancelar</button></p>`)}
async function fuenteOk(id){const a=A();if(await a.del('fuentes/'+id)){await a.del('textos/'+id);a.closeModal();a.toast('Fuente borrada');a.render()}}

/* ---------- pantalla «Borrar datos» ---------- */
function rows(list){return list.length?`<div class="scroll"><table class="stack bxt"><tbody>${list.map(([q,cells,btn])=>`<tr data-q="${esc(String(q).toLowerCase())}">${cells.map(c=>`<td>${c}</td>`).join('')}<td style="text-align:right;white-space:nowrap">${btn}</td></tr>`).join('')}</tbody></table></div>`:'<p class="mut sm">Nada por aquí.</p>'}
const bt=(k,id,t='Borrar')=>`<button class="x sm" data-bx="${k}" data-id="${esc(id)}">${t}</button>`;
function vBorrar(){
 const a=A(),S=a.S();
 if(!a.canW)return'<p class="sm"><a href="#mas">← Más</a></p><h1>Borrar datos</h1><div class="empty">Tu usuario es de solo lectura.</div>';
 const ad=a.isAdmin,P=procs(),D=a.poevs().slice().sort((x,y)=>x.codigo.localeCompare(y.codigo));
 const sec=(t,d,body,n)=>`<section class="card bxs" style="margin:14px 0"><h2 style="margin-top:0">${t} <span class="chip">${n}</span></h2>${d?`<p class="sm mut" style="margin-top:0">${d}</p>`:''}${body}</section>`;
 const docs=rows(D.map(p=>[p.codigo+' '+(p.titulo||'')+' '+(p.estado||''),[`<a href="#poev-${esc(p.codigo.toLowerCase())}"><b>${esc(p.codigo)}</b></a> · ${esc(p.titulo||'')}`,`<span class="${a.stCls(p.estado)}">${esc(p.estado||'Borrador')}</span>${+p.version>0?' v'+esc(p.version):''}`],puedeDoc(p)?bt('doc',p.codigo):'<span class="sm mut">Solo admin.</span>']));
 const pr=rows(Object.entries(P).map(([id,x])=>[x.nombre+' '+x.etapa,[`<a href="#puesta-${encodeURIComponent(id)}"><b>${esc(x.nombre)}</b></a>`,`${esc(x.etapa)} · ${a.poevs().filter(p=>p.proceso===id).length} doc.`],bt('proc',id)]));
 const et=rows(a.etapas().map(e=>[e.id+' '+e.nombre,[`<a href="#proceso-${encodeURIComponent(e.id)}"><b>${esc(e.id)}</b></a> · ${esc(e.nombre)}`,`${a.poevs().filter(p=>p.etapa===e.id).length} doc.`],`<button class="x sm" data-pa="borrar" data-id="${esc(e.id)}">Borrar</button>`]));
 const qs=rows(Object.entries(S.quesos).map(([id,q])=>[id+' '+(q.nombre||''),[`<b>${esc(id)}</b> · ${esc(q.nombre||'')}`,''],bt('prod',id)]));
 const fs=rows(Object.entries(S.fuentes).sort((x,y)=>x[0].localeCompare(y[0])).map(([id,f])=>[id+' '+(f.titulo||''),[`<b>${esc(id)}</b> · ${esc(f.titulo||'')}`,esc(f.estado||'')],bt('fuente',id)]));
 return`<p class="sm"><a href="#mas">← Más</a></p><h1>Borrar datos</h1>
 <p class="mut">Aquí borras lo que ya no sirve: procesos, documentos, etapas, productos y fuentes. Cada borrado pide confirmación y queda en la auditoría con tu usuario.${ad?'':' Como editor puedes borrar documentos en borrador que nunca se aprobaron; lo demás lo borra el administrador.'}</p>
 ${a.dl?'<p><button data-act="backupzip">Descargar respaldo completo antes de borrar</button></p>':''}
 <input type="search" id="bxq" placeholder="Buscar por código o nombre…" aria-label="Buscar qué borrar">
 ${sec('Procesos nuevos','Los ingresados con el asistente de puesta en marcha. Puedes borrar solo el proceso o también sus documentos.',pr,Object.keys(P).length)}
 ${sec('Documentos','Borrar es para siempre (incluye sus versiones archivadas). Si un documento aprobado ya no se usa, mejor déjalo obsoleto.',docs,D.length)}
 ${sec('Etapas','Al borrar una etapa eliges a qué etapa mover sus documentos.',et,a.etapas().length)}
 ${sec('Productos','',qs,Object.keys(S.quesos).length)}
 ${sec('Fuentes','',fs,Object.keys(S.fuentes).length)}`}

document.addEventListener('input',e=>{
 const t=e.target;
 if(t.dataset&&t.dataset.bxw!=null){const ok=t.value.trim().toUpperCase()===t.dataset.bxw.toUpperCase();const b=t.closest('.box').querySelector('button.del');if(b)b.disabled=!ok}
 if(t.id==='bxq'){const q=t.value.trim().toLowerCase();document.querySelectorAll('.bxt tr[data-q]').forEach(r=>{r.hidden=!!q&&!r.dataset.q.includes(q)})}
});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.dataset&&e.target.dataset.bxw!=null){const b=e.target.closest('.box').querySelector('button.del');if(b&&!b.disabled)b.click()}});
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-bx]');if(!b)return;const k=b.dataset.bx,id=b.dataset.id,a=A();
 const M={'st-act':()=>{ST.d=null;cargarEstado();a.render()},'st-lib':libForm,'st-lib-ok':libOk,doc:()=>docForm(id),'doc-ok':()=>docOk(id),proc:()=>procForm(id),'proc-ok':()=>procOk(id),prod:()=>prodForm(id),'prod-ok':()=>prodOk(id),
  fuente:()=>fuenteForm(id),'fuente-ok':()=>fuenteOk(id)};
 if(M[k]){e.preventDefault();M[k]()}
});
/* ---------- estado del sistema (administrador): espacio usado y archivos sin uso ---------- */
const ST={d:null,cargando:false,err:''};
const tam=b=>b>=1e9?(b/1e9).toFixed(2)+' GB':b>=1e6?(b/1e6).toFixed(1)+' MB':Math.max(b?1:0,Math.round(b/1e3))+' KB';
const fch=t=>t?new Date(t).toLocaleDateString('es-CL',{day:'2-digit',month:'short',year:'numeric'}):'—';
async function cargarEstado(){ST.cargando=true;ST.err='';
 try{const r=await fetch('/api/blob?estado=1',{credentials:'same-origin',cache:'no-store'});const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||'Error '+r.status);ST.d=d}
 catch(e){ST.err=e.message||String(e)}
 ST.cargando=false;if(location.hash==='#sistema')A().render()}
function vSistema(){const a=A();
 const top='<p class="sm"><a href="#mas">← Más</a></p><div class="row" style="justify-content:space-between"><h1>Estado del sistema</h1>'+(a.isAdmin?'<button data-bx="st-act"'+(ST.cargando?' disabled':'')+'>↻ Actualizar</button>':'')+'</div>';
 if(!a.isAdmin)return top+'<div class="empty">Solo el administrador ve el estado del sistema.</div>';
 if(!ST.d&&!ST.cargando&&!ST.err)cargarEstado();
 if(ST.err&&!ST.d)return top+`<div class="card trw bad" role="alert">No se pudo leer el estado: ${esc(ST.err)}</div>`;
 if(!ST.d)return top+'<p class="mut" role="status">Calculando el espacio usado…</p>';
 const d=ST.d,su=d.sinUso,k=(t,v,x)=>`<div class="card"><div class="sm mut">${t}</div><div class="big2">${v}</div>${x?`<div class="sm mut">${x}</div>`:''}</div>`;
 const fila=x=>[/^image\//.test(x.mime)?`<img src="${a.img(x.id)}" alt="" loading="lazy" style="width:72px;height:54px;object-fit:cover;border-radius:6px">`:'📄',esc(x.mime),tam(x.bytes),fch(x.creado),x.borrable?'<span class="chip">sin uso</span>':`<span class="chip warnc">reciente: se conserva</span>`];
 return top+`${ST.err?`<p class="pc" role="alert">${esc(ST.err)}</p>`:''}
 <p class="mut">Espacio que ocupa Kairoth en la base de datos. Revisa el límite de almacenamiento de tu plan en Neon; si te acercas, libera los archivos sin uso o borra lo que ya no sirva.</p>
 <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,190px),1fr));gap:12px">
  ${k('Base de datos (total)',tam(d.db))}${k('Fotos y archivos',tam(d.archivos.bytes),d.archivos.n+' archivo(s)')}${k('Documentos',d.docs.poev,'+ '+d.docs.versiones+' versión(es) archivada(s) · '+tam(d.tablas.docs))}${k('Registro de auditoría',d.audit.n+' evento(s)','desde '+fch(d.audit.desde)+' · '+tam(d.tablas.audit))}
 </div>
 <section class="card" style="margin:16px 0"><h2 style="margin-top:0">Archivos sin uso <span class="chip">${su.n}</span></h2>
  <p class="sm">Fotos y archivos que ya no aparecen en ningún documento, versión archivada, fuente ni configuración: por ejemplo, fotos reemplazadas o de documentos borrados. Solo se liberan los que llevan <b>más de ${d.gracia} días</b> subidos; uno más nuevo puede estar en un cambio que aún no se sincroniza o en un borrador sin guardar.</p>
  ${su.n?a.tbl(['Vista','Tipo','Tamaño','Subido','Estado'],su.lista.map(fila))+(su.n>su.lista.length?`<p class="sm mut">Se muestran ${su.lista.length} de ${su.n}.</p>`:''):'<div class="empty">No hay archivos sin uso. 👍</div>'}
  ${su.borrables?`<p class="row"><button class="del" data-bx="st-lib">Liberar ${tam(su.bytesBorrables)} (${su.borrables} archivo${su.borrables===1?'':'s'})</button></p>`:''}
 </section>`}
function libForm(){const a=A(),su=ST.d&&ST.d.sinUso;if(!su||!su.borrables)return;
 a.modal('¿Liberar espacio?',`<p>Se borrarán para siempre <b>${su.borrables} archivo${su.borrables===1?'':'s'}</b> sin uso (${tam(su.bytesBorrables)}).</p>
 <div class="rec">Ningún documento, versión, fuente ni configuración los usa, por eso <b>un respaldo completo tampoco los incluye</b>: revisa las vistas antes de confirmar. Antes de borrar, el servidor vuelve a comprobar cada uno y conserva cualquiera que haya vuelto a usarse. Queda registrado en la auditoría.</div>
 ${confirmIn('LIBERAR','bxlib')}
 <p class="row"><button class="del" data-bx="st-lib-ok" disabled>Liberar espacio</button><button data-act="cerrar" data-m="#modal">Cancelar</button></p>`)}
async function libOk(){const a=A(),su=ST.d&&ST.d.sinUso;if(!su)return;const ids=su.lista.filter(x=>x.borrable).map(x=>x.id);
 const b=document.querySelector('[data-bx="st-lib-ok"]');if(b)b.disabled=true;
 try{const r=await fetch('/api/blob',{method:'DELETE',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({ids})});const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||'Error '+r.status);
  a.closeModal();a.toast(d.n?`Se liberaron ${tam(d.bytes)} (${d.n} archivo${d.n===1?'':'s'})${d.omitidos?` · ${d.omitidos} se conservaron porque volvieron a usarse`:''}`:'No se liberó nada: los archivos volvieron a usarse');ST.d=null;cargarEstado();a.render()}
 catch(e){a.toast('No se pudo liberar: '+(e.message||e));if(b)b.disabled=false}}
window.XV=Object.assign(window.XV||{},{borrar:vBorrar,sistema:vSistema});
window.BORRAR={puedeDoc,docForm,procForm,prodForm,fuenteForm};
})();
