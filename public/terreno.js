/* Fase 4 · Trabajo en terreno y bandeja única.
   - «Anotar» desde Inicio, Procesos (etapa) y el documento: texto y, con conexión, una foto. La nota queda en «Por clasificar»
     de quien la anotó, con la hora, la persona y desde dónde se anotó.
   - Sin red, la nota queda en una cola en este equipo y se envía sola cuando vuelve la conexión (la foto necesita red).
   - Cada nota se convierte en: paso del documento (se abre el editor con el paso agregado; queda al guardar), evidencia
     (fuente vinculada al documento, «por revisar») o pregunta (línea en «Pendientes para validar» del documento).
     Nada se aprueba ni se publica desde aquí.
   - #bandeja: una bandeja para todo el trabajo: Míos, Sin asignar, Vencidos, Por revisar y Resueltos. Junta lo que generan
     las reglas (observaciones por corregir, plazos, documentos en revisión, sin responsable, notas por clasificar) y las
     tareas que crea una persona.
   Datos: config/notas y config/tareas, una clave por nota o tarea. El servidor une las claves al guardar («update»), así
   que dos personas que anotan a la vez no se pisan. No cambia el esquema. */
(function(){
const A=()=>window.APP,h=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const $=s=>document.querySelector(s);
const yo=()=>((A().me()||{}).name)||'';
const mismo=(x,y)=>String(x||'').toLowerCase()===String(y||'').toLowerCase();
const hoyCL=()=>Region.hoyAqui(); // «hoy» en la zona horaria de la organización
const fdt=ts=>{const t=Date.parse(ts);return isFinite(t)?new Date(t).toLocaleString(Region.idioma(),{timeZone:Region.zona(),dateStyle:'short',timeStyle:'short',hourCycle:'h23'}):''};
const docH=c=>'#poev-'+String(c).toLowerCase();
const plq=(n,u,v)=>n===1?u:v;

/* ---------- notas ---------- */
const todas=()=>Object.values((A().S().config||{}).notas||{}).filter(n=>n&&typeof n==='object'&&n.id);
const cola=()=>Continuidad.actual().notas();
const cambio=()=>document.dispatchEvent(new CustomEvent('kairoth:local'));
const avisar=(texto)=>{const estado=$('#tr-error');if(estado)estado.textContent=texto;else A().toast(texto)};
const mias=()=>{const c=cola().map(n=>({...n,enCola:true})),ids=new Set(c.map(n=>n.id));return[...c,...todas().filter(n=>mismo(n.usr,yo())&&!ids.has(n.id))].sort((x,y)=>String(y.ts).localeCompare(String(x.ts)))};
const porClasificar=()=>mias().filter(n=>(n.estado||'por-clasificar')==='por-clasificar');
const enviar=async n=>{const a=A();if(!a.db)throw new Error('sin base');const {enCola,...x}=n;await a.db.doc('config/notas').update({[n.id]:x},{previos:{[n.id]:null}});return true};
let vaciando=false;
const enEnvio=new Set();
async function vaciarCola(){
  const a=A();
  if(vaciando||!a?.canW||!a.db||a.db.offline||a.db.demo||!navigator.onLine)return;
  const almacen=Continuidad.actual(),L=almacen.notas();
  if(!L.length)return;
  vaciando=true;
  let ok=0;
  try{
    for(const n of L){
      if(!almacen.pendiente(n.id))continue;
      enEnvio.add(n.id);
      try{
        // Una respuesta perdida no debe reabrir una nota que ya se clasificó.
        const anterior=a.S().config.notas?.[n.id];
        if(anterior&&(anterior.usr!==n.usr||anterior.ts!==n.ts))continue;
        if(!anterior)await enviar(n);
        if(almacen.confirmar(n.id))ok++;
      }catch(e){
        if(e.status===409){
          await a.db.comprobar();
          const previo=a.S().config.notas?.[n.id];
          if(previo?.usr===n.usr&&previo.ts===n.ts&&almacen.confirmar(n.id))ok++;
        }
        if(e.offline||e.status===401||e.status===403)break;
      }
      finally{enEnvio.delete(n.id)}
    }
  }finally{vaciando=false}
  if(ok){
    a.toast(`${ok} ${plq(ok,'nota guardada en este equipo se envió','notas guardadas en este equipo se enviaron')} al servidor`);
    cambio();
    if(['notas','bandeja','inicio','espacio'].includes(a.cur()))a.render();
  }
}
addEventListener('online',()=>setTimeout(vaciarCola,500));
document.addEventListener('kairoth:conexion',e=>{if(e.detail.fase==='conectado')setTimeout(vaciarCola,200)});
const ctxTxt=c=>{const a=A();if(!c)return'';if(c.doc){const p=a.S().poev[c.doc];return'Documento '+c.doc+(p&&p.titulo?' · '+p.titulo:'')}const L=[];if(c.etapa)L.push('Etapa '+c.etapa+' · '+(a.etName?a.etName(c.etapa):''));if(c.maquina){const m=(a.S().maquinas||{})[c.maquina];L.push('Máquina '+((m&&m.nombre)||c.maquina))}if(c.desde==='movil')L.push('el celular');if(L.length)return L.join(' · ');return c.desde==='inicio'?'Inicio':''};
/* Notas de la app del celular (public/movil): pueden traer varias fotos (fotos), un proceso con pasos (tipo 'proceso',
   titulo, pasos: [{texto, fotos}]) o un archivo (archivo: {id, nombre, mime, tam}). Las anteriores solo traen foto. */
const fotosDe=n=>Array.isArray(n.fotos)&&n.fotos.length?n.fotos:n.foto?[n.foto]:[];
const esProceso=n=>n.tipo==='proceso'&&Array.isArray(n.pasos)&&n.pasos.length>0;
const tamTxt=b=>b>1e6?(b/1e6).toFixed(1)+' MB':Math.max(1,Math.round((b||0)/1e3))+' KB';
const archivoHTML=n=>n.archivo&&n.archivo.id?`<p style="margin:6px 0 0"><a href="${h(A().img(n.archivo.id))}" target="_blank" rel="noopener">📎 ${h(n.archivo.nombre||'Archivo')}</a> <span class="sm mut">${h(tamTxt(n.archivo.tam))}</span></p>`:'';
function contenidoNota(n,grande){const a=A(),px=grande?120:72,img=f=>`<img src="${h(a.img(f))}" alt="Foto de la nota" loading="lazy" style="width:${px}px;height:${px}px;object-fit:cover;border-radius:8px">`;
  if(esProceso(n))return`<p style="margin:0"><b>Proceso: ${h(n.titulo||'(sin nombre)')}</b> <span class="sm mut">· ${n.pasos.length} ${plq(n.pasos.length,'paso','pasos')}</span></p>
   <ol style="margin:6px 0 0;padding-left:22px">${n.pasos.map(p=>`<li style="margin-bottom:6px"><span style="white-space:pre-wrap">${h(p.texto)||'<i>Solo foto</i>'}</span>${(p.fotos||[]).length?`<div class="row" style="gap:6px;margin-top:4px">${p.fotos.map(img).join('')}</div>`:''}</li>`).join('')}</ol>`;
  const F=fotosDe(n);
  return`<p style="margin:0;white-space:pre-wrap">${h(n.texto)||(n.archivo?'':'<i>Solo foto</i>')}</p>${archivoHTML(n)}${F.length>1||grande?`<div class="row" style="gap:6px;margin-top:6px">${F.map(img).join('')}</div>`:''}`}

let N=null;
function anotar(ctx){const a=A();if(!a.canW){a.toast('Tu usuario es de solo lectura');return}
  N={ctx:ctx||{},foto:'',subiendo:false,id:'n'+a.rid()+a.rid()};const red=navigator.onLine&&a.assets&&!(a.db&&a.db.offline);
  a.modal('Anotar en terreno',`<div class="cap">
   ${N.ctx.doc||N.ctx.etapa?`<p class="sm">Se anota para: <b>${h(ctxTxt(N.ctx))}</b></p>`:'<p class="sm mut">Queda en tu bandeja «Por clasificar». Después decides si es un paso, una evidencia o una pregunta.</p>'}
   <label for="trt">¿Qué viste o qué hay que revisar?</label>
   <textarea id="trt" rows="4" aria-describedby="tr-lim" placeholder="Ej.: el operador abre primero la válvula de vapor y después la de agua"></textarea><p class="sm mut" id="tr-lim">Máximo 2.000 caracteres</p><div id="tr-error" role="alert" class="pc"></div>
   <div class="row" style="margin-top:8px">${red?'<button type="button" data-tn="foto">Agregar una foto</button><input id="trf" type="file" accept="image/*" capture="environment" hidden>':'<p class="sm warn" role="note">Sin conexión: la nota se guarda en este equipo y se envía sola cuando vuelva la red. La foto necesita conexión; agrégala después.</p>'}</div>
   <div id="trfp" aria-live="polite"></div></div>`,`<button class="p" data-tn="guardar">Guardar nota</button>`,'#modal2');
  setTimeout(()=>{const t=$('#trt');if(t)t.focus()},60)}
async function subirFoto(file){const a=A(),X=window.XTRA;if(!file||!N)return;const p=$('#trfp'),actual=N;if(N.subiendo||N.guardando)return;N.subiendo=true;if(p)p.textContent='Subiendo foto…';
  try{const b=X&&X.shrink?await X.shrink(file):file,r=await a.assets.upload(b);if(actual!==N)return;actual.foto=r.id;if(p)p.innerHTML=`<img src="${h(a.img(r.id))}" alt="Foto de la nota" style="max-width:160px;border-radius:10px">`}
  catch(e){if(p)p.textContent='No se pudo subir la foto: '+(e&&e.message||e)+'. La nota se puede guardar sin foto.'}finally{actual.subiendo=false}}
async function guardar(){const a=A();if(!N)return;const t=($('#trt')||{}).value||'';
  if(!t.trim()&&!N.foto){a.toast('Escribe la nota o agrega una foto');return}
  if(N.subiendo){a.toast('Espera: la foto se está subiendo');return}
  if(N.guardando)return;
  if(t.trim().length>2000){avisar('La nota supera los 2.000 caracteres. Acórtala o divídela antes de guardar.');$('#trt').focus();return}
  const actual=N,area=$('#trt'),b=$('[data-tn=guardar]'),n={id:N.id,usr:yo(),ts:new Date().toISOString(),texto:t.trim(),foto:N.foto||'',ctx:N.ctx,estado:'por-clasificar'};
  actual.guardando=true;
  if(b)b.disabled=true;
  if(area)area.readOnly=true;
  let msg='';
  try{
    await enviar(n);
    msg='Nota guardada en «Por clasificar»';
  }catch(e){
    if(e.status&&e.status<500&&e.status!==429&&e.status!==409){
      avisar('No se guardó la nota. '+e.message+' Revisa el texto y tus permisos.');return;
    }
    if(!Continuidad.actual().encolar(n)){
      avisar('No se pudo guardar en este equipo. Copia la nota antes de cerrar o vuelve a intentar con conexión.');
      return;
    }
    msg=e.status===409?'Esa nota ya se había enviado. Verificando el registro.':'Sin conexión: la nota quedó guardada en este equipo y se enviará sola cuando vuelva la red';
    if(e.status===409)setTimeout(vaciarCola,100);
    cambio();
  }finally{
    actual.guardando=false;
    if(b)b.disabled=false;
    if(area)area.readOnly=false;
  }
  if(actual===N&&area===$('#trt')){a.closeModal('#modal2');N=null}
  a.toast(msg);
  if(['notas','bandeja','inicio','espacio'].includes(a.cur()))a.render();
}
document.addEventListener('input',e=>{
  if(e.target.id!=='trt')return;
  const n=e.target.value.trim().length;
  const l=$('#tr-lim');
  if(l){l.textContent=`${n} de 2.000 caracteres`;l.classList.toggle('pc',n>2000)}
  if($('#tr-error'))$('#tr-error').textContent='';
});

/* convertir */
const editables=()=>A().activos().filter(p=>p.estado!=='Aprobado'&&p.estado!=='Obsoleto').sort((x,y)=>String(x.codigo).localeCompare(String(y.codigo)));
function convertir(id){const a=A(),n=mias().find(x=>x.id===id);if(!n)return;
  if(n.enCola){a.toast('Esta nota todavía está solo en este equipo: se podrá clasificar cuando llegue al servidor');return}
  const def=(n.ctx&&n.ctx.doc)||'',L=editables();
  const pr=esProceso(n),ar=!!(n.archivo&&n.archivo.id);
  a.modal(pr?'Clasificar el proceso':'Clasificar la nota',`<div style="max-height:40vh;overflow:auto;margin-bottom:8px">${contenidoNota(n,true)}</div>
   <fieldset><legend>¿Qué es?</legend>
   <label class="ck"><input type="radio" name="trk" value="paso"${ar?'':' checked'}> <span><b>${pr?`Los ${n.pasos.length} pasos del procedimiento`:'Un paso del procedimiento'}</b><br><span class="sm mut">Se abre el editor con ${pr?'los pasos agregados':'el paso agregado'} al final${pr?', en el mismo orden y con la primera foto de cada uno':''}. Queda en el documento cuando tocas Guardar.</span></span></label>
   <label class="ck"><input type="radio" name="trk" value="evidencia"${ar?' checked':''}> <span><b>Una evidencia</b><br><span class="sm mut">Queda como fuente «${h(T('origen.observado'))}»${ar?' con el archivo adjunto':''}, vinculada al documento y por revisar.</span></span></label>
   <label class="ck"><input type="radio" name="trk" value="pregunta"> <span><b>Una pregunta por resolver</b><br><span class="sm mut">Se agrega a «Pendientes para validar» del documento. No se inventa la respuesta.</span></span></label></fieldset>
   <label for="trd">Documento</label><select id="trd"><option value="">Elegir documento…</option>${L.map(p=>`<option value="${h(p.codigo)}" ${p.codigo===def?'selected':''}>${h(p.codigo+' · '+(p.titulo||'(sin título)'))}</option>`).join('')}</select>
   ${L.length?'':'<p class="sm warn">No hay documentos en borrador o en revisión. Crea uno primero.</p>'}`,`<button class="p" data-tn="conv-ok" data-id="${h(id)}">Clasificar</button>`,'#modal2');
}
async function marcar(n,patch){const a=A();const {enCola,...x}=n;return a.write('config/notas',{[n.id]:{...x,...patch}},true,{previos:{[n.id]:x}})}
// Una nota solo se resuelve tras confirmar la escritura del paso.
async function finalizarPasos(code,data){
  const ids=new Set((data.pasos||[]).map(p=>p?.notaTerreno).filter(Boolean));
  if(!ids.size)return;
  const cambios={},previos={};
  for(const n of porClasificar()){
    if(!n.enCola&&ids.has(n.id)){previos[n.id]=n;cambios[n.id]={...n,estado:'convertida',uso:{tipo:'paso',codigo:code,ts:new Date().toISOString()}};}
  }
  if(Object.keys(cambios).length&&!await A().write('config/notas',cambios,true,{previos}))
    A().toast('Se guardó el paso. La nota sigue por clasificar. Vuelve a vincularla para confirmar.');
}
async function convertirOk(id){const a=A(),n=mias().find(x=>x.id===id);if(!n)return;
  const k=(document.querySelector('input[name=trk]:checked')||{}).value||'paso',code=($('#trd')||{}).value;
  if(!code){a.toast('Elige el documento');return}
  const p=a.S().poev[code];if(!p){a.toast('No se encontró '+code);return}
  const quien=n.usr+' el '+fdt(n.ts),b=$('[data-tn=conv-ok]');if(b)b.disabled=true;
  if(k==='pregunta'){
    const l=`[PREGUNTA] ${n.texto||'Revisar la foto adjunta'} (anotado en terreno por ${quien})`;
    const ok=String(p.pendientes||'').split('\n').includes(l)||await a.write('poev/'+code,{pendientes:[String(p.pendientes||'').trim(),l].filter(Boolean).join('\n')},true,{base:a.db&&a.db.ver?a.db.ver('poev/'+code):undefined});
    if(!ok){if(b)b.disabled=false;return}
    if(!await marcar(n,{estado:'convertida',uso:{tipo:'pregunta',codigo:code,ts:new Date().toISOString()}})){if(b)b.disabled=false;a.toast('Falta confirmar la clasificación. Inténtalo de nuevo.');return}a.closeModal('#modal2');a.toast('Pregunta agregada a los pendientes de '+code);a.render();return}
  if(k==='evidencia'){
    const anterior=Object.keys(a.S().fuentes||{}).find(c=>a.S().fuentes[c]?.notaTerreno===n.id&&a.S().fuentes[c].poev===code);
    const fc=anterior||a.nextF(),ok=!!anterior||await a.write('fuentes/'+fc,{notaTerreno:n.id,titulo:(esProceso(n)?'Proceso registrado en terreno: '+(n.titulo||''):n.archivo&&n.archivo.nombre?'Archivo de terreno: '+n.archivo.nombre:'Nota de terreno: '+(n.texto||'foto')).slice(0,80),tipo:'Observación en '+T('lugar'),por:n.usr,fecha:String(n.ts).slice(0,10),etapas:p.etapa||'',productos:'',poev:code,estado:'por revisar',vacios:'',archivo:'',rol:'obs',orig:Origen.OBS,blob:(n.archivo&&n.archivo.id)||n.foto||'',mime:n.archivo&&n.archivo.id?n.archivo.mime||'application/octet-stream':n.foto?'image/jpeg':'',desc:n.texto||'',paso:'',nchars:0,maquina:''},false,{base:0});
    if(!ok){if(b)b.disabled=false;return}
    if(!await marcar(n,{estado:'convertida',uso:{tipo:'evidencia',codigo:code,fuente:fc,ts:new Date().toISOString()}})){if(b)b.disabled=false;a.toast('Falta confirmar la clasificación. Inténtalo de nuevo.');return}a.closeModal('#modal2');a.toast(`Evidencia ${fc} vinculada a ${code}, por revisar`);a.render();return}
  // paso: se agrega en el editor y queda al guardar
  if(!a.editable(p)){a.toast('No puedes editar '+code);if(b)b.disabled=false;return}
  if((p.pasos||[]).some(x=>x?.notaTerreno===id)){
    await finalizarPasos(code,p);a.closeModal('#modal2');a.render();return;
  }
  a.closeModal('#modal2');location.hash='poev-'+code.toLowerCase();
  const pasos=esProceso(n)?n.pasos.map(x=>({accion:x.texto||'',foto:(x.fotos||[])[0]||''})):[{accion:n.texto,foto:n.foto||''}];
  setTimeout(()=>{for(const x of pasos)a.agregarPaso(code,{notaTerreno:id,...x,origen:Origen.OBS})},80)}
async function descartar(id){const a=A(),n=mias().find(x=>x.id===id);if(!n)return;
  if(n.enCola){if(enEnvio.has(id)){a.toast('La nota se está enviando. Espera a que termine.');return}if(!confirm('¿Borrar esta nota que todavía está solo en este equipo?'))return;if(!Continuidad.actual().confirmar(id)){a.toast('No se pudo quitar la nota de este equipo.');return}cambio();a.render();return}
  if(await marcar(n,{estado:'descartada',uso:{tipo:'descartada',ts:new Date().toISOString()}})){a.toast('Nota descartada. Puedes recuperarla en «Resueltos»');a.render()}}
async function reabrir(id){const a=A(),n=todas().find(x=>x.id===id);if(!n)return;if(await marcar(n,{estado:'por-clasificar',uso:null})){a.toast('La nota volvió a «Por clasificar»');a.render()}}

const notaLi=n=>{const a=A(),F=fotosDe(n);return`<li class="trn" id="tn-${h(n.id)}"><div>${contenidoNota(n,false)}
  <p class="sm mut" style="margin:2px 0 0">${h(fdt(n.ts))} · ${h(n.usr)}${n.ctx&&ctxTxt(n.ctx)?' · desde '+h(ctxTxt(n.ctx)):''}${n.enCola?' · <b class="pc">En este equipo, sin enviar</b>':''}</p></div>
  ${F.length===1&&!esProceso(n)?`<img src="${h(a.img(F[0]))}" alt="Foto de la nota" loading="lazy">`:''}
  <div class="row">${n.enCola?'':`<button class="sm p" data-tn="conv" data-id="${h(n.id)}">Clasificar…</button>`}<button class="sm x" data-tn="desc" data-id="${h(n.id)}">${n.enCola?'Borrar':'Descartar'}</button></div></li>`};
function vNotas(){const a=A();if(!a.canW)return`<div class="card" role="note" style="margin-top:18px"><h1 style="font-size:1.6rem">Notas de terreno</h1><p>Tu usuario es de solo lectura.</p></div>`;
  const L=porClasificar(),c=cola().length;
  return`<p class="sm"><a href="#bandeja">← Bandeja de trabajo</a></p><div class="pgh"><h1>Por clasificar</h1><div class="row"><button class="p" data-tn="anotar">+ Anotar</button></div></div>
  <p class="mut">Lo que anotaste en terreno o desde <a href="/movil/" target="_blank" rel="noopener">Kairoth Terreno</a>, la app del celular. Clasifica cada nota como paso, evidencia o pregunta de un documento. ${c?`<b>${c} ${plq(c,'nota sigue','notas siguen')} solo en este equipo</b>: se ${plq(c,'enviará','enviarán')} cuando vuelva la red. <button class="sm" data-tn="reintentar">Reintentar envío</button>`:''}</p>
  ${filtroLocal('notas',L.length)}
  ${L.length?`<ul class="trl">${L.map(notaLi).join('')}</ul>`:'<div class="empty">No tienes notas por clasificar.</div>'}`}

/* ---------- tareas manuales ---------- */
const tareas=()=>Object.values((A().S().config||{}).tareas||{}).filter(t=>t&&typeof t==='object'&&t.id);
function nuevaTarea(doc){const a=A();
  a.modal('Nueva tarea',`<label for="tkt">¿Qué hay que hacer?</label><input id="tkt" maxlength="200" placeholder="Ej.: confirmar con calidad el rango de pH de la salmuera">
   <label for="tka">Responsable</label><input id="tka" value="${h(yo())}" placeholder="Nombre de usuario; vacío = sin asignar">
   <label for="tkp">Plazo (opcional)</label><input id="tkp" type="date">
   <label for="tkd">Documento relacionado (opcional)</label><select id="tkd"><option value="">Ninguno</option>${a.activos().map(p=>`<option value="${h(p.codigo)}" ${p.codigo===doc?'selected':''}>${h(p.codigo+' · '+(p.titulo||''))}</option>`).join('')}</select>
   <p class="sm mut">Una tarea no cambia el estado de ningún documento ni concede permisos.</p>`,`<button class="p" data-tn="tarea-ok">Crear tarea</button>`,'#modal2');
  setTimeout(()=>{const t=$('#tkt');if(t)t.focus()},60)}
async function tareaOk(){const a=A(),t=($('#tkt').value||'').trim();if(!t){a.toast('Escribe qué hay que hacer');return}
  const x={id:'t'+a.rid(),titulo:t.slice(0,200),asignado:($('#tka').value||'').trim(),plazo:$('#tkp').value||'',doc:$('#tkd').value||'',estado:'abierta',por:yo(),creada:new Date().toISOString()};
  const b=$('[data-tn=tarea-ok]');if(!b||b.disabled)return;b.disabled=true;
  try{if(await a.write('config/tareas',{[x.id]:x},true,{previos:{[x.id]:null}})){
    if(b.isConnected)a.closeModal('#modal2');a.toast('Tarea creada');a.render();
  }}finally{b.disabled=false}}
async function tareaEstado(id,estado){const a=A(),t=tareas().find(x=>x.id===id);if(!t)return;
  if(await a.write('config/tareas',{[id]:{...t,estado,resuelta:estado==='resuelta'?{por:yo(),ts:new Date().toISOString()}:null}},true,{previos:{[id]:t}})){a.toast(estado==='resuelta'?'Tarea resuelta':'Tarea reabierta');a.render()}}
async function tomar(id){const a=A(),t=tareas().find(x=>x.id===id);if(!t||t.asignado)return;if(await a.write('config/tareas',{[id]:{...t,asignado:yo()}},true,{previos:{[id]:t}})){a.toast('La tarea quedó a tu cargo');a.render()}}

/* ---------- bandeja única ---------- */
const PEST=[['mios','Míos'],['sin','Sin asignar'],['vencidos','Vencidos'],['revisar','Por revisar'],['resueltos','Resueltos']];
function items(){const a=A(),RV=window.Revisiones,me=yo(),hoy=hoyCL(),L=[];if(!RV)return L;
  const docs=a.activos();
  for(const p of docs){const r=RV.responsable(p,null),mio=mismo(r.usr,me),st=p.estado||'Borrador';
    const pend=RV.pendientes(p);
    if(pend.length&&mio)L.push({k:'obs:'+p.codigo,mio:true,t:`Corregir ${pend.length} ${plq(pend.length,'observación','observaciones')} en ${p.codigo}`,sub:p.titulo,href:docH(p.codigo),origen:'Regla: observaciones del supervisor',plazo:p.plazo||''});
    if(RV.vencido(p,hoy))L.push({k:'venc:'+p.codigo,mio,venc:true,t:`Plazo vencido: ${p.codigo}`,sub:`${p.titulo||''} · venció el ${p.plazo}${r.usr?' · a cargo de '+r.usr:' · sin responsable'}`,href:docH(p.codigo),origen:'Regla: plazo del documento',plazo:p.plazo,sin:!r.usr});
    if(st==='En revisión'&&a.canAprob)L.push({k:'rev:'+p.codigo,rev:true,t:`Revisar ${p.codigo}`,sub:p.titulo,href:docH(p.codigo),origen:'Regla: documento enviado a revisión'});
    if(RV.porVerificar(p).length&&a.canAprob)L.push({k:'ver:'+p.codigo,rev:true,t:`Verificar ${RV.porVerificar(p).length} ${plq(RV.porVerificar(p).length,'corrección','correcciones')} en ${p.codigo}`,sub:p.titulo,href:docH(p.codigo),origen:'Regla: corrección por verificar'});
    if(!r.usr&&st!=='Aprobado'&&!RV.vencido(p,hoy))L.push({k:'sin:'+p.codigo,sin:true,t:`Sin responsable: ${p.codigo}`,sub:p.titulo,href:docH(p.codigo),origen:'Regla: documento sin responsable'});
  }
  const pc=porClasificar();if(pc.length)L.push({k:'notas',mio:true,t:`Clasificar ${pc.length} ${plq(pc.length,'nota de terreno','notas de terreno')}`,sub:'Paso, evidencia o pregunta',href:'#notas',origen:'Regla: notas por clasificar'});
  for(const t of tareas()){const res=t.estado==='resuelta',venc=!res&&t.plazo&&t.plazo<hoy;
    L.push({k:'tk:'+t.id,tarea:t,res,mio:!res&&mismo(t.asignado,me),sin:!res&&!t.asignado,venc,t:t.titulo,sub:[t.doc&&'Documento '+t.doc,t.asignado?'A cargo de '+t.asignado:'Sin asignar',t.plazo&&'Plazo '+t.plazo].filter(Boolean).join(' · '),href:t.doc?docH(t.doc):'',origen:'Tarea creada por '+(t.por||'alguien'),plazo:t.plazo||''})}
  for(const n of mias().filter(n=>n.estado==='convertida'||n.estado==='descartada'))
    L.push({k:'nr:'+n.id,res:true,nota:n,t:n.estado==='descartada'?'Nota descartada':`Nota convertida en ${({paso:'paso',evidencia:'evidencia',pregunta:'pregunta'})[n.uso&&n.uso.tipo]||'otra cosa'} de ${n.uso&&n.uso.codigo||''}`,sub:(n.texto||'').slice(0,90),href:n.uso&&n.uso.codigo?docH(n.uso.codigo):'',origen:'Nota de terreno'});
  return L}
const enPest=(x,k)=>k==='mios'?x.mio&&!x.res:k==='sin'?x.sin&&!x.res:k==='vencidos'?x.venc&&!x.res:k==='revisar'?x.rev&&!x.res:k==='resueltos'?x.res:false;
// Las palabras de búsqueda quedan en esta pantalla. No se envían al servidor.
const normalizar=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const filtros=new Map();
function filtroLocal(v,cuantos){
  if(!cuantos)return '';
  const texto=filtros.get(v)||'';
  const ayuda=v==='notas'?'Buscar texto, etapa o documento':'Buscar tarea, responsable o documento';
  return `<div class="bd-busca"><label class="buscar-local">${NAVEG.icono('buscar')}
    <input type="search" id="bdq" data-v="${v}" autocomplete="off" value="${h(texto)}" aria-label="${ayuda}" placeholder="${ayuda}"></label>
    <span id="bd-cuenta" class="sm mut" role="status"></span><button id="bd-clear" class="sm" hidden>Limpiar</button></div>
    <p id="bd-vacio" role="status" class="empty" hidden>No hay coincidencias. Prueba con otra palabra o limpia la búsqueda.</p>`;
}
function filtrar(){
  const input=$('#bdq');if(!input)return;
  const k=input.dataset.v,txt=input.value;
  if(txt)filtros.set(k,txt);else filtros.delete(k);
  const palabras=normalizar(txt).trim().split(/\s+/).filter(Boolean);
  const items=document.querySelectorAll('#main .bdl>.bdi,#main .trl>.trn');
  let n=0;
  for(const li of items){
    const contenido=normalizar(li.firstElementChild?.textContent);
    li.hidden=!palabras.every(w=>contenido.includes(w));if(!li.hidden)n++;
  }
  $('#bd-cuenta').textContent=palabras.length?n+' de '+items.length:'';
  $('#bd-clear').hidden=!txt;$('#bd-vacio').hidden=n>0;
}
document.addEventListener('input',e=>{if(e.target.id==='bdq')filtrar()});
document.addEventListener('click',e=>{
  if(e.target.closest('#bd-clear')){const el=$('#bdq');el.value='';filtrar();el.focus()}
});
addEventListener('hashchange',()=>{if(!['bandeja','notas'].includes(A()?.cur()))filtros.clear()});
function vBandeja(q){const a=A();if(!a.canW&&!a.canAprob)return`<div class="card" role="note" style="margin-top:18px"><h1 style="font-size:1.6rem">Bandeja de trabajo</h1><p>Tu usuario es de solo lectura. Para consultar procedimientos usa <a href="#buscar?vig=1">Buscar procedimiento vigente</a>.</p></div>`;
  setTimeout(vaciarCola,50);
  const L=items(),pe=PEST.some(p=>p[0]===(q&&q.get('ver')))?q.get('ver'):'mios',n=k=>L.filter(x=>enPest(x,k)).length,V=L.filter(x=>enPest(x,pe)).sort((x,y)=>String(x.plazo||'9').localeCompare(String(y.plazo||'9')));
  const li=x=>`<li class="bdi${x.venc?' bdv':''}"><div><p style="margin:0">${x.href?`<a href="${h(x.href)}"><b>${h(x.t)}</b></a>`:`<b>${h(x.t)}</b>`}</p>${x.sub?`<p class="sm" style="margin:2px 0 0">${h(x.sub)}</p>`:''}<p class="sm mut" style="margin:2px 0 0">${h(x.origen)}</p></div>
   ${x.tarea?`<div class="row">${x.res?`<button class="sm" data-tn="tk-abrir" data-id="${h(x.tarea.id)}">Reabrir</button>`:`${x.sin?`<button class="sm" data-tn="tk-tomar" data-id="${h(x.tarea.id)}">Tomar</button>`:''}<button class="sm p" data-tn="tk-ok" data-id="${h(x.tarea.id)}">Marcar resuelta</button>`}</div>`:x.nota?`<div class="row"><button class="sm" data-tn="reabrir" data-id="${h(x.nota.id)}">Volver a «Por clasificar»</button></div>`:''}</li>`;
  return`<div class="pgh"><h1>Bandeja de trabajo</h1><div class="row"><button data-tn="anotar">+ Anotar</button>${a.canW?'<button class="p" data-tn="tarea">+ Tarea</button>':''}</div></div>
  <nav class="seg bdt" aria-label="Filtrar la bandeja">${PEST.map(([k,t])=>`<a class="btn sm${k===pe?' on':''}" ${k===pe?'aria-current="page"':''} href="#bandeja?ver=${k}">${t} <span class="chip">${n(k)}</span></a>`).join('')}</nav>
  ${filtroLocal(pe,V.length)}
  ${V.length?`<ul class="bdl">${V.map(li).join('')}</ul>`:`<div class="empty">${({mios:'No tienes nada pendiente.',sin:'No hay trabajo sin asignar.',vencidos:'No hay nada vencido.',revisar:a.canAprob?'No hay documentos por revisar.':'La revisión la hacen el supervisor y los aprobadores.',resueltos:'Todavía no hay nada resuelto.'})[pe]}${pe==='mios'&&n('sin')?'<p><a href="#bandeja?ver=sin">Ver trabajo sin asignar</a></p>':''}</div>`}`}

/* ---------- eventos ---------- */
document.addEventListener('click',e=>{const b=e.target.closest('[data-tn]');if(!b)return;const a=A();if(!a)return;e.preventDefault();const id=b.dataset.id;
  ({reintentar:async()=>{await vaciarCola();if(cola().length)a.toast('Hay notas pendientes. Verifica la conexión y vuelve a intentarlo.')},anotar:()=>anotar(b.dataset.doc?{doc:b.dataset.doc}:b.dataset.etapa?{etapa:b.dataset.etapa}:{desde:a.cur()}),guardar,foto:()=>{const f=$('#trf');if(f)f.click()},
    conv:()=>convertir(id),'conv-ok':()=>convertirOk(id),desc:()=>descartar(id),reabrir:()=>reabrir(id),
    tarea:()=>nuevaTarea(b.dataset.doc||''),'tarea-ok':tareaOk,'tk-ok':()=>tareaEstado(id,'resuelta'),'tk-abrir':()=>tareaEstado(id,'abierta'),'tk-tomar':()=>tomar(id)}[b.dataset.tn]||(()=>{}))()});
document.addEventListener('change',e=>{if(e.target.id==='trf'){subirFoto(e.target.files&&e.target.files[0]);e.target.value=''}});
window.XV=Object.assign(window.XV||{},{notas:vNotas,bandeja:vBandeja});
window.TERRENO={filtrar,finalizarPasos,ocupado:()=>!!(N?.guardando||N?.subiendo)&&!!$("#trt"),anotar,vaciarCola,porClasificar,items,cola,enPest};
})();
