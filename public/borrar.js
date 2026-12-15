/* Borrar datos: documentos (con sus versiones), procesos nuevos, productos, personas y fuentes.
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
 <div class="rec"><b>Se borra para siempre</b>: el documento, sus fotos dentro del documento y <span id="bxnv">${nv}</span> versión(es) archivada(s).${per?` Se quita de ${per} persona(s) que lo tienen como estación o con nivel.`:''} Queda registrado en la auditoría quién lo borró.</div>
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
function persForm(id){const a=A(),x=a.S().personas[id];if(!x)return;const cap=Object.values(a.S().capac).filter(r=>r.persona===id).length;
 a.modal('¿Borrar a '+(x.nombre||id)+' para siempre?',`<p>Para que deje de aparecer basta con <b>darla de baja</b>: se conserva su historial.${x.activo===false?' (Ya está dada de baja.)':''} Borrar para siempre elimina su ficha y niveles.</p>
 ${cap?`<label class="ck"><input type="checkbox" id="bxcap"> Borrar también sus ${cap} registro(s) de capacitación (si no, se conservan como evidencia)</label>`:''}
 ${confirmIn('BORRAR','bxc')}<p class="row"><button class="del" data-bx="pers-ok" data-id="${esc(id)}" disabled>Borrar para siempre</button>${x.activo===false?'':`<button data-bx="pers-baja" data-id="${esc(id)}">Solo dar de baja</button>`}<button data-act="cerrar" data-m="#modal">Cancelar</button></p>`)}
async function persOk(id){const a=A();const conCap=!!(document.getElementById('bxcap')||{}).checked;
 if(!await a.del('personas/'+id))return;
 if(conCap)for(const [cid,r] of Object.entries(a.S().capac))if(r.persona===id)await a.del('capac/'+cid);
 a.closeModal();a.toast('Persona borrada');if(location.hash==='#persona-'+id)location.hash='capacitacion';else a.render()}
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
 const ps=rows(Object.entries(S.personas).sort((x,y)=>(x[1].nombre||'').localeCompare(y[1].nombre||'')).map(([id,x])=>[(x.nombre||'')+' '+(x.cargo||''),[`<a href="#persona-${esc(id)}"><b>${esc(x.nombre||id)}</b></a> · ${esc(x.cargo||'')}`,x.activo===false?'<span class="mut">Dada de baja</span>':'Activa'],(x.activo===false?`<button class="sm" data-bx="pers-alta" data-id="${esc(id)}">Reactivar</button> `:'')+bt('pers',id)]));
 const fs=rows(Object.entries(S.fuentes).sort((x,y)=>x[0].localeCompare(y[0])).map(([id,f])=>[id+' '+(f.titulo||''),[`<b>${esc(id)}</b> · ${esc(f.titulo||'')}`,esc(f.estado||'')],bt('fuente',id)]));
 return`<p class="sm"><a href="#mas">← Más</a></p><h1>Borrar datos</h1>
 <p class="mut">Aquí borras lo que ya no sirve: procesos, documentos, etapas, productos, personas y fuentes. Cada borrado pide confirmación y queda en la auditoría con tu usuario.${ad?'':' Como editor puedes borrar documentos en borrador que nunca se aprobaron; lo demás lo borra el administrador.'}</p>
 ${a.dl?'<p><button data-act="backupzip">Descargar respaldo completo antes de borrar</button></p>':''}
 <input type="search" id="bxq" placeholder="Buscar por código o nombre…" aria-label="Buscar qué borrar">
 ${sec('Procesos nuevos','Los ingresados con el asistente de puesta en marcha. Puedes borrar solo el proceso o también sus documentos.',pr,Object.keys(P).length)}
 ${sec('Documentos','Borrar es para siempre (incluye sus versiones archivadas). Si un documento aprobado ya no se usa, mejor déjalo obsoleto.',docs,D.length)}
 ${sec('Etapas','Al borrar una etapa eliges a qué etapa mover sus documentos.',et,a.etapas().length)}
 ${sec('Productos','',qs,Object.keys(S.quesos).length)}
 ${sec('Personas','Incluye las dadas de baja, que puedes reactivar o borrar para siempre.',ps,Object.keys(S.personas).length)}
 ${sec('Fuentes','',fs,Object.keys(S.fuentes).length)}
 <p class="sm mut">Las tareas y los registros de bitácora se borran desde su propia pantalla en <a href="#tareas">Tareas</a>.</p>`}

document.addEventListener('input',e=>{
 const t=e.target;
 if(t.dataset&&t.dataset.bxw!=null){const ok=t.value.trim().toUpperCase()===t.dataset.bxw.toUpperCase();const b=t.closest('.box').querySelector('button.del');if(b)b.disabled=!ok}
 if(t.id==='bxq'){const q=t.value.trim().toLowerCase();document.querySelectorAll('.bxt tr[data-q]').forEach(r=>{r.hidden=!!q&&!r.dataset.q.includes(q)})}
});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.dataset&&e.target.dataset.bxw!=null){const b=e.target.closest('.box').querySelector('button.del');if(b&&!b.disabled)b.click()}});
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-bx]');if(!b)return;const k=b.dataset.bx,id=b.dataset.id,a=A();
 const M={doc:()=>docForm(id),'doc-ok':()=>docOk(id),proc:()=>procForm(id),'proc-ok':()=>procOk(id),prod:()=>prodForm(id),'prod-ok':()=>prodOk(id),
  pers:()=>persForm(id),'pers-ok':()=>persOk(id),'pers-baja':async()=>{if(await a.write('personas/'+id,{activo:false},true)){a.closeModal();a.toast('Dada de baja');a.render()}},
  'pers-alta':async()=>{if(await a.write('personas/'+id,{activo:true},true)){a.toast('Persona reactivada');a.render()}},
  fuente:()=>fuenteForm(id),'fuente-ok':()=>fuenteOk(id)};
 if(M[k]){e.preventDefault();M[k]()}
});
window.XV=Object.assign(window.XV||{},{borrar:vBorrar});
window.BORRAR={puedeDoc,docForm,procForm,prodForm,persForm,fuenteForm};
})();
