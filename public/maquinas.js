/* Máquinas: una ficha por máquina con sus manuales y diagramas, lo que se observa en planta en tiempo real,
   el cruce entre ambos (qué coincide, qué es distinto, qué falta) y el manual final con su diagrama de flujo.
   La lógica del cruce está en cruce.js; aquí solo las pantallas. */
(function(){
const A=()=>window.APP,K=()=>window.CRUCE,esc=window.escapeHTML,$=s=>document.querySelector(s);
const M={tab:{},texts:null,loading:false,busy:'',lastF:0,form:null,ver:{}};
const SV=p=>'<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+p+'</svg>';
const ICF=SV('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/>'),ICN=SV('<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>');
const TABS=[['docs','1. Manuales y diagramas'],['planta','2. En planta'],['cruce','3. Cruce'],['final','4. Manual final']];
const S=()=>A().S();
const lista=()=>Object.entries(S().maquinas||{}).map(([id,m])=>({...m,id})).sort((a,b)=>String(a.nombre||'').localeCompare(String(b.nombre||''),'es'));
const getM=id=>{const m=(S().maquinas||{})[id];return m?{...m,id,obs:Array.isArray(m.obs)?m.obs:[],fuentes:Array.isArray(m.fuentes)?m.fuentes:[]}:null};
const fuentesDe=m=>m.fuentes.filter(f=>S().fuentes[f]).map(f=>({id:f,...S().fuentes[f]}));
const hora=ts=>{try{return new Date(ts).toLocaleString('es-CL',{dateStyle:'short',timeStyle:'short'})}catch(e){return ''}};
const opt=(list,sel,first)=>(first!=null?`<option value="">${esc(first)}</option>`:'')+list.map(([v,t])=>`<option value="${esc(v)}" ${sel===v?'selected':''}>${esc(t)}</option>`).join('');
const etOpts=()=>A().etapas().map(e=>[e.id,e.id+' · '+e.nombre]);
const slug=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toUpperCase().replace(/[^A-Z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,24)||'MAQ';
const tipoManual=()=>{const t=A().tiposL();return (t.find(x=>x[0]==='MAQ')||t.find(x=>/maquin|equipo/i.test(x[1]))||t[0]||['POEV'])[0]};

/* ---------- textos leídos de los manuales (se cargan una vez) ---------- */
async function cargarTextos(){
 if(M.texts||M.loading)return;M.loading=true;
 try{const s=await A().db.collection('textos').get(),o={};s.docs.forEach(d=>o[d.id]=d.data());M.texts=o}catch(e){M.texts={}}
 M.loading=false;A().render();
}
function analisis(m){
 const fs=fuentesDe(m),T=M.texts||{};
 const key=fs.map(f=>f.id+':'+((T[f.id]||{}).texto||'').length).join('|');
 if(M.ver[m.id]&&M.ver[m.id].key===key)return M.ver[m.id].an;
 const an=K().analizar(fs.map(f=>({id:f.id,titulo:f.titulo,texto:(T[f.id]||{}).texto||'',orig:f.orig})));
 M.ver[m.id]={key,an};return an;
}
const pct=cov=>{const v=cov.filter(c=>c.estado!=='na');return v.length?Math.round(v.filter(c=>c.estado==='cubierto').length/v.length*100):0};

/* ---------- lista de máquinas ---------- */
function vMaquinas(){
 const a=A(),L=lista();if(!M.texts)cargarTextos();
 const card=m=>{const x=getM(m.id),cov=K().cobertura(x,analisis(x)),p=pct(cov),fal=cov.filter(c=>c.estado==='vacio'||c.estado==='soloPlanta').length;
  return`<a class="card mqc" href="#maquina-${encodeURIComponent(m.id)}"><div class="row" style="justify-content:space-between;align-items:flex-start"><h3 style="margin:0">${esc(m.nombre||m.id)}</h3><span class="chip">${p}% cubierto</span></div>
  <p class="sm mut" style="margin:6px 0">${esc([m.marca,m.modelo].filter(Boolean).join(' · ')||'Sin marca ni modelo')}${m.etapa?' · '+esc(m.etapa+' '+a.etName(m.etapa)):''}</p>
  <div class="bar lt"><span style="width:${p}%;background:var(--ok)"></span></div>
  <p class="sm" style="margin:8px 0 0">${x.fuentes.length} manual(es)/diagrama(s) · ${x.obs.length} observación(es)${fal?` · <b class="pc">${fal} tema(s) sin cubrir</b>`:''}</p></a>`};
 return`<div class="pgh"><h1>Máquinas</h1>${a.canW?`<button class="p" data-mq="nueva">+ Agregar una máquina</button>`:''}</div>
 ${L.length?`<div class="grid">${L.map(card).join('')}</div>`:`<div class="empty">Todavía no hay máquinas. ${a.canW?'Toca «Agregar una máquina» para empezar: solo pide el nombre.':'Pide a quien edita que agregue la primera.'}</div>`}`;
}

function formMaquina(m){
 m=m||{};
 return`<label for="mqn">Nombre de la máquina *</label><input id="mqn" value="${esc(m.nombre||'')}" placeholder="Ej.: Envasadora de bolsas 1" autocomplete="off">
 <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr))">
 <label>Marca<input id="mqm" value="${esc(m.marca||'')}" placeholder="Ej.: Tetra Pak"></label>
 <label>Modelo<input id="mqo" value="${esc(m.modelo||'')}" placeholder="Ej.: A3/Flex"></label>
 <label>N.º de serie<input id="mqs" value="${esc(m.serie||'')}"></label>
 <label>Ubicación / línea<input id="mqu" value="${esc(m.ubicacion||'')}" placeholder="Ej.: Sala de envasado, línea 2"></label></div>
 <label for="mqe">Etapa del proceso</label><select id="mqe">${opt(etOpts(),m.etapa||'','Elegir después…')}</select>
 <label for="mqf">Para qué sirve (opcional)</label><textarea id="mqf" placeholder="Ej.: Llena y sella bolsas de 1 L de leche">${esc(m.funcion||'')}</textarea>`;
}
const leerForm=()=>{const a=A();return{nombre:a.val('mqn'),marca:a.val('mqm'),modelo:a.val('mqo'),serie:a.val('mqs'),ubicacion:a.val('mqu'),etapa:a.val('mqe'),funcion:a.val('mqf')}};

/* ---------- ficha de una máquina ---------- */
function vMaquina(id){
 const a=A(),m=getM(id);
 if(!m)return`<p><a href="#maquinas">← Máquinas</a></p><div class="empty">Esta máquina no existe o fue borrada.</div>`;
 if(!M.texts)cargarTextos();
 const an=analisis(m),cov=K().cobertura(m,an),p=pct(cov);
 const tab=M.tab[id]||(m.fuentes.length||m.obs.length?'planta':'docs');
 const body={docs:tDocs,planta:tPlanta,cruce:tCruce,final:tFinal}[tab](m,an,cov);
 return`<p class="sm"><a href="#maquinas">← Máquinas</a></p>
 <div class="pgh"><div><h1 style="margin:0">${esc(m.nombre||id)}</h1>
 <p class="mut" style="margin:4px 0">${esc([m.marca,m.modelo,m.serie&&'serie '+m.serie,m.ubicacion].filter(Boolean).join(' · ')||'Sin datos de marca y modelo')}${m.etapa?' · Etapa '+esc(m.etapa+' '+a.etName(m.etapa)):''}</p></div>
 ${a.canW?`<div class="row"><button class="sm" data-mq="editar" data-id="${esc(id)}">Editar datos</button><button class="sm x" data-mq="borrar" data-id="${esc(id)}">Borrar</button></div>`:''}</div>
 <div class="mqcov"><div class="row" style="justify-content:space-between"><b>Manual cubierto: ${p}%</b><span class="sm mut">${m.fuentes.length} documento(s) · ${m.obs.length} observación(es) · ${K().vacios(m,an).filter(v=>v.n==='falta').length} vacío(s)</span></div><div class="bar lt"><span style="width:${p}%;background:var(--ok)"></span></div></div>
 ${a.canW?`<div class="mqquick"><button class="p" data-mq="pick" data-id="${esc(id)}">Subir manual o diagrama</button><button class="p" data-mq="obs" data-id="${esc(id)}" data-tipo="">Anotar lo que veo</button></div>`:''}
 <input id="mqfile" type="file" multiple accept="image/*,.pdf,.doc,.docx,.txt,.md,.csv" hidden><input id="mqcam" type="file" accept="image/*" capture="environment" hidden>
 ${M.busy?`<p class="banner" role="status">${esc(M.busy)}</p>`:''}
 <nav class="mqtabs" role="tablist" aria-label="Partes de la ficha">${TABS.map(([k,t])=>`<button role="tab" aria-selected="${k===tab}" class="${k===tab?'on':''}" data-mq="tab" data-id="${esc(id)}" data-v="${k}">${t}</button>`).join('')}</nav>
 <div class="mqbody">${body}</div>`;
}

/* 1. manuales y diagramas */
function tDocs(m,an){
 const a=A(),fs=fuentesDe(m),T=M.texts||{};
 const q=encodeURIComponent(['manual',m.marca,m.modelo||m.nombre,'pdf'].filter(Boolean).join(' '));
 const libres=Object.entries(S().fuentes).filter(([fid,f])=>!m.fuentes.includes(fid)&&(f.blob||f.rol)).sort((x,y)=>y[0].localeCompare(x[0]));
 const fila=f=>{const img=f.mime&&f.mime.startsWith('image/')&&f.blob;
  return`<div class="src"><div class="th">${img?`<img src="${esc(a.img(f.blob))}" alt="${esc(f.titulo||f.id)}" loading="lazy">`:(f.rol==='nota'?ICN:ICF)}</div><div><b>${esc(f.id)}</b> · ${esc(f.titulo||f.archivo||'')}<br>
  ${a.canW?`<select class="sm" data-mqf="rol" data-id="${esc(m.id)}" data-f="${esc(f.id)}" aria-label="Qué es ${esc(f.id)}">${opt([['manual','Manual o instructivo'],['diagrama','Diagrama de flujo antiguo'],['equipo','Foto de la máquina o placa'],['nota','Nota o entrevista']],f.rol)}</select>
  <select class="sm" data-mqf="orig" data-id="${esc(m.id)}" data-f="${esc(f.id)}" aria-label="Origen de ${esc(f.id)}">${opt([['Autorizado','Oficial (fabricante o empresa)'],['Observado en planta','Hecho en planta, por validar']],f.orig||'Observado en planta')}</select>`:`<span class="chip">${esc(f.tipo||f.rol||'')}</span>`}
  ${(T[f.id]||{}).texto?`<span class="chip">Texto leído: ${((T[f.id]||{}).texto||'').length} caracteres</span>`:f.sinTexto?'<span class="chip pc">No se pudo leer el texto (¿escaneado?)</span>':''}</div>
  <div class="ac2 row">${f.blob?`<a class="sm" href="${esc(a.img(f.blob))}" target="_blank" rel="noopener">Abrir</a>`:''}${(T[f.id]||{}).texto?`<button class="sm" data-mq="vtxt" data-f="${esc(f.id)}">Ver texto</button>`:''}${a.canW?`<button class="sm x" data-mq="desv" data-id="${esc(m.id)}" data-f="${esc(f.id)}" aria-label="Quitar ${esc(f.id)} de esta máquina">Quitar</button>`:''}</div></div>`};
 return`${a.canW?`<div class="dz" data-mqdz="${esc(m.id)}"><div style="font-size:2rem" aria-hidden="true">⇪</div><div class="big2">Suelta aquí el manual, el diagrama o la foto de la placa</div>
 <p class="mut">PDF, Word, fotos o texto; varios a la vez (hasta 4 MB cada uno). Se guardan al tiro y la app lee su texto para el cruce.</p>
 <div class="row" style="justify-content:center"><button class="p" data-mq="pick" data-id="${esc(m.id)}">Elegir archivos</button><button data-mq="cam" data-id="${esc(m.id)}">Foto de un diagrama o de la placa</button><button data-mq="pegar" data-id="${esc(m.id)}">Pegar texto de un manual</button></div></div>`:''}
 <div class="card" style="margin:12px 0"><b>¿No tienes el manual?</b><p class="sm mut" style="margin:4px 0 8px">Busca el del fabricante con la marca y el modelo${m.marca||m.modelo?'':' (agrégalos en «Editar datos» para una mejor búsqueda)'}, descárgalo y súbelo aquí. También pídelo a mantención o a bodega técnica.</p>
 <a class="btn" href="https://www.google.com/search?q=${q}" target="_blank" rel="noopener noreferrer">Buscar el manual en internet</a></div>
 <h2>Documentos de esta máquina (${fs.length})</h2>
 ${fs.length?fs.map(fila).join(''):'<div class="empty">Todavía no hay documentos. Sube el manual del fabricante, instructivos internos y los diagramas de flujo antiguos.</div>'}
 ${a.canW&&libres.length?`<details class="more" style="margin-top:12px"><summary>Usar algo que ya subiste en «Subir» (${libres.length})</summary><div style="margin-top:8px">${libres.slice(0,60).map(([fid,f])=>`<label class="ck"><input type="checkbox" data-mqlink="${esc(fid)}"> <b>${esc(fid)}</b> · ${esc(f.titulo||f.archivo||'')} <span class="sm mut">${esc(f.tipo||'')}</span></label>`).join('')}<p><button class="sm p" data-mq="vincular" data-id="${esc(m.id)}">Agregar los marcados</button></p></div></details>`:''}`;
}

/* 2. en planta: anotar rápido, en tiempo real */
function tPlanta(m,an){
 const a=A(),obs=[...m.obs].sort((x,y)=>String(y.ts).localeCompare(String(x.ts)));
 const pasos=m.obs.filter(o=>o.tipo==='paso').sort((x,y)=>(x.orden||1e9)-(y.orden||1e9)||String(x.ts).localeCompare(String(y.ts)));
 const nPaso=o=>pasos.indexOf(o)+1;
 const fila=o=>{const t=K().tipoObs(o.tipo),cz=K().cruzar(an,o);
  const extra=[o.tipo==='paso'?`Paso ${nPaso(o)}`:'',o.codigo?'Código '+o.codigo:'',o.paso&&o.tipo==='error'?'En el paso '+o.paso:'',o.valor?'Valor: '+o.valor:'',o.resultado?'Qué pasa: '+o.resultado:'',o.accion?(o.tipo==='malUso'?'Cómo se volvió: ':o.tipo==='riesgo'?'Cómo evitarlo: ':o.tipo==='control'?'Qué hace: ':'Qué hizo el operador: ')+o.accion:''].filter(Boolean);
  return`<li class="mqo"><div class="ic" aria-hidden="true">${t.ic}</div><div class="tx"><div class="sm mut">${esc(t.t)} · ${esc(hora(o.ts))}${o.usr?' · '+esc(o.usr):''} · N.º ${esc(o.n||'')}</div><div>${esc(o.texto)}</div>${extra.length?`<div class="sm">${extra.map(esc).join(' · ')}</div>`:''}
  <div class="row sm" style="margin-top:4px">${chipCruce(cz)}${a.canW?`${o.tipo==='paso'?`<button class="sm" data-mq="sube" data-id="${esc(m.id)}" data-o="${esc(o.id)}" aria-label="Subir el paso">↑</button><button class="sm" data-mq="baja" data-id="${esc(m.id)}" data-o="${esc(o.id)}" aria-label="Bajar el paso">↓</button>`:''}<button class="sm" data-mq="obsed" data-id="${esc(m.id)}" data-o="${esc(o.id)}">Editar</button><button class="sm x" data-mq="obsdel" data-id="${esc(m.id)}" data-o="${esc(o.id)}">Borrar</button>`:''}</div></div>
  ${o.foto?`<a href="${esc(a.img(o.foto))}" target="_blank" rel="noopener" class="ph"><img src="${esc(a.img(o.foto))}" alt="Foto de la observación ${esc(o.n||'')}" loading="lazy"></a>`:''}</li>`};
 return`${a.canW?`<h2 style="margin-top:8px">¿Qué estás viendo?</h2><p class="sm mut">Toca lo que corresponda, escribe una línea y, si puedes, saca una foto. Queda con la hora y tu usuario. Los pasos se ordenan solos en el orden en que los anotas (puedes moverlos con ↑ ↓).</p>
 <div class="mqtipos">${K().TIPOS_OBS.map(t=>`<button data-mq="obs" data-id="${esc(m.id)}" data-tipo="${t.id}"><span aria-hidden="true">${t.ic}</span>${esc(t.t)}</button>`).join('')}</div>`:''}
 <h2>Lo anotado (${obs.length})</h2>
 ${obs.length?`<ul class="mqol">${obs.map(fila).join('')}</ul>`:'<div class="empty">Nada anotado todavía. En planta, toca «Paso que hace el operador» cada vez que el operador haga algo, y «Error, alarma o falla» cada vez que la máquina se queje.</div>'}`;
}
function chipCruce(cz){
 const L={coincide:['st-Aprobado','✓ Coincide con el manual'],distinto:['warnc','≠ Distinto al manual'],falta:['pc','✗ No está en el manual'],revisar:['','? Por revisar']}[cz.estado]||['',''];
 return`<span class="chip ${L[0]}" title="${cz.sugerido?'Sugerencia de la app: confírmala en «3. Cruce»':'Confirmado'}">${esc(L[1])}${cz.sugerido&&cz.estado!=='revisar'?' (sugerido)':''}</span>`;
}

/* formulario de una observación, distinto según lo que se vio */
const CAMPOS={
 paso:[['texto','¿Qué hace el operador? (un verbo primero)','Ej.: Presionar el botón verde de partida','ta'],['critico','★ Si se hace mal se pierde la calidad','','chk'],['criterio','Cómo se sabe que quedó bien','Ej.: la luz verde queda fija'],['peligro','⚠ Tiene riesgo para la persona','','chk'],['riesgoTxt','Qué riesgo y cómo evitarlo','Ej.: atrapamiento: no meter la mano con la cinta en marcha'],['punto','✋ Truco del operador','Ej.: esperar 3 s antes de soltar']],
 error:[['codigo','Código o mensaje que muestra la máquina','Ej.: E12, ALARMA 5, «Falta presión de aire»'],['texto','¿Qué pasó?','Ej.: Se detuvo la cinta y sonó la alarma','ta'],['causa','¿Por qué pasó? (si se sabe)','Ej.: bobina de film vacía'],['accion','¿Qué hizo el operador para resolverlo?','Ej.: Cambió la bobina y presionó RESET','ta'],['aviso','¿A quién avisó?','Ej.: Mantención / supervisor'],['paso','¿En qué paso ocurrió? (N.º, opcional)','Ej.: 4']],
 malUso:[['texto','¿Qué botón o acción equivocada?','Ej.: Se apretó STOP en vez de PAUSA','ta'],['resultado','¿Qué pasó en la máquina?','Ej.: Se perdió la bolsa en proceso y pidió reinicio'],['accion','¿Cómo se volvió a la normalidad?','Ej.: Retirar la bolsa, presionar RESET y luego START','ta']],
 control:[['texto','Botón, perilla, pantalla o luz','Ej.: Botón azul RESET','ta'],['accion','¿Qué hace?','Ej.: Borra la alarma después de corregir la falla']],
 dato:[['texto','¿Qué valor o parámetro?','Ej.: Temperatura de sellado','ta'],['valor','Valor que marca','Ej.: 165 °C'],['rango','Rango que se considera normal','Ej.: 160–170 °C'],['critico','★ Es crítico para la calidad','','chk'],['accion','Qué se hace si está fuera de rango','Ej.: Detener y avisar a mantención']],
 riesgo:[['texto','¿Qué riesgo o peligro?','Ej.: Mordazas calientes sin protección','ta'],['accion','¿Cómo se evita?','Ej.: Usar guantes y esperar que enfríe']],
 diferencia:[['texto','¿Qué se hace en planta?','Ej.: El operador no purga el aire antes de partir','ta'],['manualDice','¿Qué dice el manual o el diagrama antiguo?','Ej.: Purgar 30 s antes de partir']],
 nota:[['texto','Nota','','ta']]
};
function obsForm(id,o,tipo){
 const a=A(),t=K().tipoObs(tipo),f=CAMPOS[tipo]||CAMPOS.nota;
 const temas=[['','(según el tipo)'],...K().TEMAS.map(x=>[x.id,x.t])];
 M.form={id,oid:o?o.id:'',tipo,foto:o?o.foto||'':''};
 const campo=([k,l,ph,ty])=>ty==='chk'?`<label class="ck"><input type="checkbox" id="mo_${k}" ${o&&o[k]?'checked':''}> ${esc(l)}</label>`
  :ty==='ta'?`<label for="mo_${k}">${esc(l)}</label><textarea id="mo_${k}" rows="2" placeholder="${esc(ph)}">${esc(o?o[k]||'':'')}</textarea>`
  :`<label for="mo_${k}">${esc(l)}</label><input id="mo_${k}" value="${esc(o?o[k]||'':'')}" placeholder="${esc(ph)}" ${k==='paso'?'inputmode="numeric"':''}>`;
 const vuelve=tipo==='error'?`<label for="mo_vuelve">Después de resolverlo, el proceso…</label><select id="mo_vuelve">${opt([['','repite el paso'],['sigue','sigue con el paso siguiente'],['fin','se detiene']],o?o.vuelve||'':'')}</select>`:'';
 a.modal((o?'Editar: ':'')+t.t,`<div class="mqform">${f.map(campo).join('')}${vuelve}
 <div class="row" style="margin-top:10px"><button type="button" data-mq="ofoto">${M.form.foto?'Cambiar foto':'Agregar foto'}</button><span id="mofs" class="sm mut">${M.form.foto?'Foto lista ✓':''}</span></div>
 <details class="more"><summary>Más opciones</summary><label for="mo_tema">Tema del manual</label><select id="mo_tema">${opt(temas,o?o.tema||'':'')}</select></details></div>`,
 `<button class="p" data-mq="osave" data-v="1">Guardar</button>${o?'':'<button data-mq="osave" data-v="2">Guardar y anotar otra</button>'}`);
 setTimeout(()=>{const e=document.getElementById(f[0][3]==='ta'||!f[0][3]?'mo_'+f[0][0]:'mo_texto');if(e)e.focus()},50);
}
async function obsSave(otra){
 const a=A(),F=M.form;if(!F)return;const m=getM(F.id);if(!m)return;
 const f=CAMPOS[F.tipo]||CAMPOS.nota,o={};
 for(const [k,,,ty] of f){const e=document.getElementById('mo_'+k);if(e)o[k]=ty==='chk'?e.checked:e.value.trim()}
 const ev=document.getElementById('mo_vuelve');if(ev)o.vuelve=ev.value;
 o.tema=a.val('mo_tema');
 if(!o.texto&&!o.codigo){a.toast('Escribe qué viste');return}
 if(!o.texto)o.texto=o.codigo;
 let obs=m.obs.slice();
 if(F.oid){obs=obs.map(x=>x.id===F.oid?{...x,...o,foto:F.foto}:x)}
 else{const n=obs.reduce((x,y)=>Math.max(x,+y.n||0),0)+1;obs.push({id:a.rid(),n,tipo:F.tipo,ts:new Date().toISOString(),usr:a.me().name||'',foto:F.foto,...o})}
 if(!await a.write('maquinas/'+F.id,{obs,actualizado:a.today()},true))return;
 a.toast(F.oid?'Observación actualizada':'Anotado ✓');
 if(otra==='2')obsForm(F.id,null,F.tipo);else{M.form=null;a.closeModal();a.render()}
}

/* 3. cruce */
function tCruce(m,an,cov){
 const a=A(),E=K().ESTADO_TEMA,errs=K().errores(m,an),vac=K().vacios(m,an);
 const sinTexto=fuentesDe(m).filter(f=>f.rol!=='equipo'&&f.rol!=='diagrama'&&!((M.texts||{})[f.id]||{}).texto);
 const cls={cubierto:'st-Aprobado',soloManual:'',soloPlanta:'warnc',vacio:'pc',na:''};
 const fila=c=>`<tr><td><b>${esc(c.t)}</b><div class="sm mut">${esc(c.q)}</div>${c.extractos.length?`<details class="sm"><summary>Lo que dice el manual (${c.manual})</summary>${c.extractos.map(x=>`<blockquote>${esc(x.t)} <span class="chip">${esc(x.f)}</span></blockquote>`).join('')}</details>`:''}</td>
  <td style="text-align:center">${c.manual?c.manual+' párr.':'—'}</td><td style="text-align:center">${c.obs||'—'}</td><td><span class="chip ${cls[c.estado]}" title="${esc(E[c.estado][1])}">${esc(E[c.estado][0])}</span></td>
  <td>${a.canW?`<div class="row"><button class="sm" data-mq="obs" data-id="${esc(m.id)}" data-tipo="${c.id==='errores'?'error':c.id==='malUso'?'malUso':c.id==='controles'?'control':c.id==='parametros'?'dato':c.id==='seguridad'?'riesgo':c.id==='operacion'||c.id==='arranque'?'paso':'nota'}" data-tema="${esc(c.id)}">Anotar</button><button class="sm" data-mq="na" data-id="${esc(m.id)}" data-t="${esc(c.id)}">${c.estado==='na'?'Sí aplica':'No aplica'}</button></div>`:''}</td></tr>`;
 const efila=e=>`<tr><td><b>${esc(e.codigo)}</b></td><td class="sm">${e.manual?esc(e.manual)+` <span class="chip">${esc(e.f)}</span>`:'<span class="pc">No está en el manual</span>'}</td><td style="text-align:center">${e.obs.length||'—'}</td><td class="sm">${e.accion?esc(e.accion):'<span class="pc">Falta</span>'}</td></tr>`;
 const ofila=o=>{const cz=K().cruzar(an,o),t=K().tipoObs(o.tipo);
  return`<li class="mqx"><div><span aria-hidden="true">${t.ic}</span> <b>N.º ${esc(o.n||'')}</b> · ${esc(o.texto)}${o.codigo?' <span class="chip">'+esc(o.codigo)+'</span>':''}</div>
  <div class="sm mqcmp"><div><b>En planta</b><br>${esc([o.texto,o.accion].filter(Boolean).join(' → '))}</div><div><b>Lo más parecido en el manual</b><br>${cz.match?esc(cz.match.t)+` <span class="chip">${esc(cz.match.f)}</span> <span class="sm mut">${Math.round(cz.match.s*100)}% de palabras en común</span>`:'<span class="mut">Nada parecido en los manuales subidos.</span>'}</div></div>
  <div class="row">${chipCruce(cz)}${a.canW?Object.entries(K().CRUCE).map(([k,l])=>`<button class="sm${o.cruce===k?' on':''}" aria-pressed="${o.cruce===k}" data-mq="cz" data-id="${esc(m.id)}" data-o="${esc(o.id)}" data-v="${k}">${esc(l)}</button>`).join(''):''}</div></li>`};
 const obs=[...m.obs].sort((x,y)=>(+x.n||0)-(+y.n||0));
 return`${!M.texts?'<p class="mut">Leyendo los manuales…</p>':''}${sinTexto.length?`<p class="warn sm">No se pudo leer el texto de ${sinTexto.map(f=>esc(f.id)).join(', ')} (¿PDF escaneado?). Para cruzarlo, copia sus partes importantes con «Pegar texto de un manual» en «1. Manuales y diagramas».</p>`:''}
 <h2>¿Está todo cubierto?</h2><p class="sm mut">Cada fila es una pregunta que el manual final debe responder. «Falta en el manual» y «Sin información» son los huecos donde un operador quedaría sin respuesta.</p>
 <div class="tw"><table class="mqt"><thead><tr><th>Tema</th><th>Manual</th><th>En planta</th><th>Estado</th><th></th></tr></thead><tbody>${cov.map(fila).join('')}</tbody></table></div>
 <h2>Errores y alarmas (${errs.length})</h2>
 ${errs.length?`<p class="sm mut">Los códigos que trae el manual y los que viste en planta. Un código que aparece en planta y no está en el manual, o un error sin «qué hacer», es un hueco.</p><div class="tw"><table class="mqt"><thead><tr><th>Código</th><th>Qué dice el manual</th><th>Visto en planta</th><th>Qué hace el operador</th></tr></thead><tbody>${errs.map(efila).join('')}</tbody></table></div>`:'<div class="empty">Ningún código de error todavía: ni en los manuales subidos ni en lo anotado.</div>'}
 <h2>Lo observado contra el manual (${obs.length})</h2>
 ${obs.length?`<p class="sm mut">La app sugiere el resultado comparando las palabras; tú decides. Lo «Distinto al manual» queda marcado [CONTRADICCIÓN] en el manual final hasta que jefatura defina cuál rige.</p><ul class="mqxl">${obs.map(ofila).join('')}</ul>`:'<div class="empty">Anota lo que ves en «2. En planta» para cruzarlo.</div>'}
 <h2>Huecos por cerrar (${vac.length})</h2>
 ${vac.length?`<ul class="mqv">${vac.map(v=>`<li class="${v.n==='falta'?'pc':''}">${esc(v.t)}</li>`).join('')}</ul>`:'<div class="empty">Sin huecos: el manual cubre todo lo que se vio.</div>'}`;
}

/* 4. manual final */
function borrador(m,an){
 const a=A(),diag=fuentesDe(m).find(f=>f.rol==='diagrama'&&f.blob&&/^image\//.test(f.mime||''));
 const base=a.blankDoc(m.etapa||'',tipoManual());
 return K().armar(m,an,base,{PC:a.PC,CT:a.CT,hoy:a.today(),resp:a.yo(),diagrama:diag?diag.blob:''});
}
function tFinal(m,an,cov){
 const a=A(),d=borrador(m,an),doc=m.poev&&S().poev[m.poev]?m.poev:'',vac=K().vacios(m,an).filter(v=>v.n==='falta').length;
 let svg='';try{svg=(d.pasos||[]).length&&window.FLOW?FLOW.docSVG({...d,codigo:doc||'BORRADOR'}):''}catch(e){svg=''}
 const n=x=>(d[x]||[]).length;
 return`<p class="mut">Con lo anotado en planta y lo que dicen los manuales, la app arma el <b>manual de operación de la máquina</b> en el formato de la empresa: pasos con fotos, botones y mandos, valores normales, tabla de errores y qué hacer, acciones equivocadas y cómo volver, seguridad, apagado y limpieza. Nace como borrador: lo revisas, lo validas con el operador y la jefatura lo aprueba.</p>
 <div class="kp">${[['Pasos',n('pasos')],['Errores en la tabla',n('fallas')],['Botones y mandos',n('componentes')],['Valores',n('parametros')],['Huecos',vac]].map(([t,v])=>`<div class="card"><div class="big2">${v}</div><div class="sm mut">${t}</div></div>`).join('')}</div>
 ${vac?`<p class="warn sm">Quedan ${vac} hueco(s). Puedes generar igual: cada uno queda escrito en «Pendientes» del borrador y lo que falta se marca ${esc(a.PC)}. Revísalos en «3. Cruce».</p>`:''}
 ${!m.etapa?`<label for="mqfe">Etapa del proceso a la que pertenece *</label><select id="mqfe">${opt(etOpts(),'','Elegir etapa…')}</select>`:''}
 <div class="row" style="margin:12px 0">${a.canW?`<button class="p big" data-mq="generar" data-id="${esc(m.id)}">${doc?'Generar de nuevo el manual':'Generar el manual de la máquina'}</button>`:''}${doc?`<a class="btn" href="#poev-${esc(doc.toLowerCase())}">Abrir ${esc(doc)}</a>`:''}<button data-mq="informe" data-id="${esc(m.id)}">Informe del cruce (PDF)</button></div>
 ${doc?`<p class="sm mut">En el documento ${esc(doc)} están el PDF y Word controlados, la ficha de estación, el modo capacitación y el diagrama en BPMN para Bizagi.</p>`:''}
 <h2>Diagrama de flujo de la operación</h2>
 ${svg?`<div class="mqsvg">${svg}</div><p class="sm mut">Se dibuja solo con los pasos observados; cada error anotado con «¿En qué paso ocurrió?» aparece como una flecha roja con qué hacer.</p>`:'<div class="empty">Anota los pasos que hace el operador en «2. En planta» y aquí aparece el diagrama.</div>'}
 ${fuentesDe(m).filter(f=>f.rol==='diagrama'&&f.blob&&/^image\//.test(f.mime||'')).map(f=>`<figure class="mqold"><img src="${esc(a.img(f.blob))}" alt="Diagrama antiguo ${esc(f.id)}" loading="lazy"><figcaption class="sm mut">Diagrama antiguo ${esc(f.id)} · ${esc(f.titulo||'')}: compáralo con el nuevo</figcaption></figure>`).join('')}`;
}
async function generar(id){
 const a=A(),m=getM(id);if(!m)return;
 let et=m.etapa;if(!et){et=a.val('mqfe');if(!et){a.toast('Elige la etapa del proceso');return}await a.write('maquinas/'+id,{etapa:et},true)}
 const mm=getM(id),an=analisis(mm),d=borrador(mm,an),prev=mm.poev&&S().poev[mm.poev];
 if(prev&&(prev.estado||'Borrador')==='Borrador'&&!M.reemplazar){
  a.modal('¿Reemplazar el borrador '+mm.poev+'?',`<p>El borrador <b>${esc(mm.poev)}</b> se vuelve a armar con lo que hay hoy en la ficha de la máquina. <b>Lo que hayas escrito a mano en ese borrador se reemplaza.</b> Si prefieres conservarlo, crea uno nuevo.</p>`,`<button class="d" data-mq="gen2" data-id="${esc(id)}" data-v="r">Reemplazar</button><button class="p" data-mq="gen2" data-id="${esc(id)}" data-v="n">Crear uno nuevo</button>`);return}
 const reusar=prev&&(prev.estado||'Borrador')==='Borrador'&&M.reemplazar==='r';M.reemplazar=null;
 const code=reusar?mm.poev:(a.codeFor||a.nextCode)(et,d.tipo);
 d.actualizado=a.today();d.etapa=et;
 if(!await a.write('poev/'+code,d))return;
 await a.write('maquinas/'+id,{poev:code},true);
 a.closeModal();a.EVT('doc_nuevo',{codigo:code,...d});
 a.toast(`Manual ${code} listo: ${d.pasos.length} pasos, ${d.fallas.length} errores`);
 location.hash='poev-'+code.toLowerCase();
}

/* informe imprimible del cruce */
function informe(id){
 const a=A(),m=getM(id);if(!m)return;const an=analisis(m),cov=K().cobertura(m,an),E=K().ESTADO_TEMA,errs=K().errores(m,an),vac=K().vacios(m,an),d=borrador(m,an),G=a.G();
 let svg='';try{svg=(d.pasos||[]).length&&window.FLOW?FLOW.docSVG({...d,codigo:m.poev||'BORRADOR'}):''}catch(e){}
 const tr=(cs,th)=>'<tr>'+cs.map(c=>th?`<th>${c}</th>`:`<td>${c}</td>`).join('')+'</tr>';
 const html=`<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Cruce ${esc(m.nombre)}</title><style>body{font:13px/1.45 Arial,sans-serif;color:#111;max-width:1000px;margin:auto;padding:20px}h1{font-size:20px;margin:0}h2{font-size:15px;border-bottom:2px solid #0e1a3a;padding-bottom:3px;margin-top:22px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #bbb;padding:5px;vertical-align:top;text-align:left}th{background:#eef1f4}.f{color:#b00020;font-weight:700}.bar{margin-bottom:14px}svg{max-width:100%;height:auto}@media print{.bar{display:none}h2{break-after:avoid}tr{break-inside:avoid}}</style></head><body>
 <div class="bar"><button id="pr">Imprimir o guardar como PDF</button></div>
 <h1>Cruce de documentación y observación en planta · ${esc(m.nombre)}</h1><p>${esc(G.empresa||'')} · ${esc([m.marca,m.modelo,m.ubicacion].filter(Boolean).join(' · '))} · ${esc(a.fmtD(a.today()))} · Elaboró: ${esc(a.yo())}</p>
 <p>Documentos cruzados: ${fuentesDe(m).map(f=>esc(f.id+' '+(f.titulo||''))).join('; ')||'ninguno'}. Observaciones en planta: ${m.obs.length}. Manual cubierto: ${pct(cov)}%.</p>
 <h2>Cobertura por tema</h2><table>${tr(['Tema','Manual','Planta','Estado'],1)}${cov.map(c=>tr([esc(c.t),c.manual||'—',c.obs||'—',`<span class="${c.estado==='vacio'||c.estado==='soloPlanta'?'f':''}">${esc(E[c.estado][0])}</span>`])).join('')}</table>
 <h2>Errores y alarmas</h2>${errs.length?`<table>${tr(['Código','Manual','Visto en planta','Qué hace el operador'],1)}${errs.map(e=>tr([esc(e.codigo),e.manual?esc(e.manual)+' ('+esc(e.f)+')':'<span class="f">No está en el manual</span>',e.obs.length||'—',e.accion?esc(e.accion):'<span class="f">Falta</span>'])).join('')}</table>`:'<p>Sin códigos registrados.</p>'}
 <h2>Observaciones contra el manual</h2><table>${tr(['N.º','Tipo','Observado','Resultado','Manual más parecido'],1)}${[...m.obs].sort((x,y)=>(+x.n||0)-(+y.n||0)).map(o=>{const cz=K().cruzar(an,o);return tr([esc(o.n||''),esc(K().tipoObs(o.tipo).t),esc([o.codigo,o.texto,o.accion].filter(Boolean).join(' · ')),esc((K().CRUCE[cz.estado]||'Por revisar')+(cz.sugerido?' (sugerido)':'')),cz.match?esc(cz.match.t)+' ('+esc(cz.match.f)+')':'—'])}).join('')}</table>
 <h2>Huecos por cerrar</h2>${vac.length?'<ol>'+vac.map(v=>`<li class="${v.n==='falta'?'f':''}">${esc(v.t)}</li>`).join('')+'</ol>':'<p>Sin huecos.</p>'}
 ${svg?`<h2>Diagrama de flujo de la operación (observado)</h2>${svg}`:''}</body></html>`;
 const w=window.open('','_blank');
 if(w){w.document.open();w.document.write(html);w.document.close();const b=w.document.getElementById('pr');if(b)b.addEventListener('click',()=>w.print());w.focus()}
 else if(a.dl)a.dl.save({filename:'Cruce_'+slug(m.nombre)+'.html',data:html});
}

/* ---------- subir archivos a la máquina ---------- */
function nextF(){let n=M.lastF;for(const c of Object.keys(S().fuentes)){const r=/^F-(\d+)$/.exec(c);if(r)n=Math.max(n,+r[1])}M.lastF=n+1;return'F-'+String(n+1).padStart(3,'0')}
async function subir(id,files,camara){
 const a=A(),X=window.XTRA,m=getM(id);if(!m||!files.length||!X)return;
 const nuevos=[],errs=[];let i=0;
 for(const f of files){
  i++;M.busy=`Subiendo ${i} de ${files.length}: ${f.name}…`;a.render();
  try{
   let blob=f,mime=f.type||'application/octet-stream',texto='';const img=mime.startsWith('image/');
   if(img){blob=await X.shrink(f);mime='image/jpeg'}else{if(f.size>4e6)throw new Error('pesa más de 4 MB');texto=(await X.readText(f)||'').slice(0,60000)}
   if(blob.size>4e6)throw new Error('pesa más de 4 MB');
   const r=await fetch('/api/blob',{method:'POST',credentials:'same-origin',headers:{'Content-Type':mime},body:blob}),j=await r.json().catch(()=>({}));
   if(!r.ok)throw new Error(j.error||'error '+r.status);
   const rol=img?(camara&&!/diagrama|flujo/i.test(f.name)?'equipo':'diagrama'):(/diagrama|flujo/i.test(f.name)?'diagrama':'manual');
   const orig=camara?'Observado en planta':'Autorizado',code=nextF();
   if(!await a.write('fuentes/'+code,{titulo:(f.name||'Foto').replace(/\.[^.]+$/,''),tipo:X.rolName(rol),por:'',fecha:a.today(),etapas:m.etapa||'',quesos:'',poev:'',estado:orig==='Autorizado'?'vigente':'por revisar',vacios:'',archivo:f.name||'',rol,orig,blob:j.id,mime,desc:'',paso:'',nchars:texto.length,sinTexto:!texto&&!img,maquina:id}))throw new Error('no se pudo guardar');
   if(texto){await a.write('textos/'+code,{texto});if(M.texts)M.texts[code]={texto}}
   nuevos.push(code);
  }catch(e){errs.push((f.name||'archivo')+': '+(e.message||e))}
 }
 if(nuevos.length)await a.write('maquinas/'+id,{fuentes:[...new Set([...getM(id).fuentes,...nuevos])]},true);
 M.busy='';M.tab[id]=M.tab[id]||'docs';a.render();
 a.toast(errs.length?'No se subió: '+errs.join(' · '):`${nuevos.length} archivo(s) guardado(s) ✓`);
}
async function fotoObs(file){
 const a=A(),X=window.XTRA;if(!file||!M.form||!X)return;const s=document.getElementById('mofs');if(s)s.textContent='Subiendo foto…';
 try{const b=await X.shrink(file),r=await fetch('/api/blob',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'image/jpeg'},body:b}),j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.error||'error');M.form.foto=j.id;if(s)s.textContent='Foto lista ✓'}
 catch(e){if(s)s.textContent='';a.toast('No se pudo subir la foto: '+(e.message||e))}
}

/* ---------- eventos ---------- */
let camObs=false;
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-mq]');if(!b)return;
 const a=A(),k=b.dataset.mq,id=b.dataset.id,m=id?getM(id):null;
 if(k==='tab'){M.tab[id]=b.dataset.v;a.render();return}
 if(k==='nueva'){a.modal('Agregar una máquina',formMaquina(),'<button class="p" data-mq="crear">Guardar</button>');setTimeout(()=>{const x=$('#mqn');if(x)x.focus()},50);return}
 if(k==='crear'){const d=leerForm();if(!d.nombre){a.toast('Escribe el nombre');return}let nid=slug(d.nombre),i=1;while(S().maquinas&&S().maquinas[nid])nid=slug(d.nombre)+'-'+(++i);
  if(await a.write('maquinas/'+nid,{...d,fuentes:[],obs:[],creada:a.today(),por:a.me().name||''})){a.closeModal();M.tab[nid]='docs';location.hash='maquina-'+encodeURIComponent(nid)}return}
 if(k==='editar'&&m){a.modal('Datos de '+m.nombre,formMaquina(m),`<button class="p" data-mq="guardar" data-id="${esc(id)}">Guardar</button>`);return}
 if(k==='guardar'&&m){const d=leerForm();if(!d.nombre){a.toast('Escribe el nombre');return}if(await a.write('maquinas/'+id,d,true)){a.closeModal();a.render()}return}
 if(k==='borrar'&&m){a.modal('¿Borrar '+m.nombre+'?',`<p>Se borra la ficha y sus ${m.obs.length} observaciones. Los archivos subidos siguen en Más → Fuentes y el manual generado no se toca.</p>`,`<button class="d" data-mq="borrar2" data-id="${esc(id)}">Sí, borrar</button>`);return}
 if(k==='borrar2'){if(await a.del('maquinas/'+id)){a.closeModal();location.hash='maquinas'}return}
 if(k==='pick'){camObs=false;M.up=id;$('#mqfile')&&$('#mqfile').click();return}
 if(k==='cam'){camObs=false;M.up=id;$('#mqcam')&&$('#mqcam').click();return}
 if(k==='ofoto'){camObs=true;$('#mqcam')&&$('#mqcam').click();return}
 if(k==='pegar'&&m){a.modal('Pegar texto de un manual',`<p class="sm mut">Para manuales escaneados o páginas web: copia aquí la parte que importa (alarmas, operación, seguridad). Se cruza igual que un PDF.</p><label for="mpt">Título</label><input id="mpt" placeholder="Ej.: Tabla de alarmas del manual, pág. 40"><label for="mpx">Texto</label><textarea id="mpx" style="min-height:200px"></textarea><label for="mpo">Origen</label><select id="mpo">${opt([['Autorizado','Oficial (fabricante o empresa)'],['Observado en planta','Hecho en planta, por validar']],'Autorizado')}</select>`,`<button class="p" data-mq="pegar2" data-id="${esc(id)}">Guardar</button>`);return}
 if(k==='pegar2'&&m){const t=a.val('mpx');if(!t){a.toast('Pega el texto');return}const code=nextF(),orig=a.val('mpo');
  if(await a.write('fuentes/'+code,{titulo:a.val('mpt')||'Texto de manual '+code,tipo:'Nota o entrevista',por:'',fecha:a.today(),etapas:m.etapa||'',quesos:'',poev:'',estado:orig==='Autorizado'?'vigente':'por revisar',vacios:'',archivo:'',rol:'manual',orig,blob:'',mime:'text/plain',desc:'',paso:'',nchars:Math.min(t.length,60000),maquina:id})&&await a.write('textos/'+code,{texto:t.slice(0,60000)})){
   if(M.texts)M.texts[code]={texto:t.slice(0,60000)};await a.write('maquinas/'+id,{fuentes:[...new Set([...m.fuentes,code])]},true);a.closeModal();a.toast('Guardado como '+code);a.render()}return}
 if(k==='vtxt'){a.modal('Texto leído de '+b.dataset.f,`<pre class="txt">${esc(((M.texts||{})[b.dataset.f]||{}).texto||'(vacío)')}</pre>`);return}
 if(k==='desv'&&m){if(await a.write('maquinas/'+id,{fuentes:m.fuentes.filter(f=>f!==b.dataset.f)},true)){a.toast(b.dataset.f+' ya no se usa en esta máquina (sigue en Fuentes)');a.render()}return}
 if(k==='vincular'&&m){const ids=[...document.querySelectorAll('[data-mqlink]:checked')].map(x=>x.dataset.mqlink);if(!ids.length){a.toast('Marca al menos uno');return}if(await a.write('maquinas/'+id,{fuentes:[...new Set([...m.fuentes,...ids])]},true)){a.toast('Agregado(s) ✓');a.render()}return}
 if(k==='obs'&&m){let t=b.dataset.tipo;if(!t){a.modal('¿Qué estás viendo?',`<div class="mqtipos">${K().TIPOS_OBS.map(x=>`<button data-mq="obs" data-id="${esc(id)}" data-tipo="${x.id}"><span aria-hidden="true">${x.icon||x.ic}</span>${esc(x.t)}</button>`).join('')}</div>`);return}
  obsForm(id,null,t);if(b.dataset.tema){const s=document.getElementById('mo_tema');if(s)s.value=b.dataset.tema}return}
 if(k==='obsed'&&m){const o=m.obs.find(x=>x.id===b.dataset.o);if(o)obsForm(id,o,o.tipo);return}
 if(k==='osave'){obsSave(b.dataset.v);return}
 if(k==='obsdel'&&m){const o=m.obs.find(x=>x.id===b.dataset.o);if(!o||!confirm('¿Borrar la observación N.º '+(o.n||'')+'?'))return;if(await a.write('maquinas/'+id,{obs:m.obs.filter(x=>x.id!==o.id)},true))a.render();return}
 if((k==='sube'||k==='baja')&&m){
  const ps=m.obs.filter(o=>o.tipo==='paso').sort((x,y)=>(x.orden||1e9)-(y.orden||1e9)||String(x.ts).localeCompare(String(y.ts)));
  const i=ps.findIndex(o=>o.id===b.dataset.o),j=k==='sube'?i-1:i+1;if(i<0||j<0||j>=ps.length)return;
  [ps[i],ps[j]]=[ps[j],ps[i]];const ord={};ps.forEach((o,n)=>ord[o.id]=n+1);
  if(await a.write('maquinas/'+id,{obs:m.obs.map(o=>ord[o.id]?{...o,orden:ord[o.id]}:o)},true))a.render();return}
 if(k==='cz'&&m){const an=analisis(m),v=b.dataset.v;
  const obs=m.obs.map(o=>{if(o.id!==b.dataset.o)return o;const n={...o,cruce:o.cruce===v?'':v};if(v==='distinto'&&!n.manualDice){const cz=K().cruzar(an,o);if(cz.match)n.manualDice=cz.match.t}return n});
  if(await a.write('maquinas/'+id,{obs},true))a.render();return}
 if(k==='na'&&m){const t=b.dataset.t,tm={...(m.temas||{})};tm[t]={...(tm[t]||{}),na:!(tm[t]||{}).na};if(await a.write('maquinas/'+id,{temas:tm},true))a.render();return}
 if(k==='generar'){generar(id);return}
 if(k==='gen2'){M.reemplazar=b.dataset.v;if(b.dataset.v==='n'){const mm=getM(id);await a.write('maquinas/'+id,{poev:''},true);M.reemplazar=null;a.closeModal();if(mm)generar(id)}else{a.closeModal();generar(id)}return}
 if(k==='informe'){informe(id);return}
});
document.addEventListener('change',async e=>{
 const t=e.target,a=A&&A();if(!a)return;
 if(t.id==='mqfile'||t.id==='mqcam'){const fs=[...t.files];t.value='';if(!fs.length)return;
  if(t.id==='mqcam'&&camObs){camObs=false;fotoObs(fs[0]);return}
  if(M.up)subir(M.up,fs,t.id==='mqcam');return}
 if(t.dataset.mqf){const f=t.dataset.f,k=t.dataset.mqf,X=window.XTRA,patch=k==='rol'?{rol:t.value,tipo:X?X.rolName(t.value):t.value}:{orig:t.value,estado:t.value==='Autorizado'?'vigente':'por revisar'};
  if(await a.write('fuentes/'+f,patch,true))a.toast('Guardado')}
});
['dragenter','dragover'].forEach(n=>document.addEventListener(n,e=>{const z=e.target.closest&&e.target.closest('[data-mqdz]');if(z){e.preventDefault();e.stopPropagation();z.classList.add('over')}},true));
document.addEventListener('dragleave',e=>{const z=e.target.closest&&e.target.closest('[data-mqdz]');if(z&&!z.contains(e.relatedTarget))z.classList.remove('over')});
document.addEventListener('drop',e=>{const z=e.target.closest&&e.target.closest('[data-mqdz]');if(!z)return;e.preventDefault();e.stopImmediatePropagation();z.classList.remove('over');const fs=[...((e.dataTransfer||{}).files||[])];if(fs.length)subir(z.dataset.mqdz,fs,false)},true);

window.XV=Object.assign(window.XV||{},{maquinas:vMaquinas,maquina:vMaquina});
})();
