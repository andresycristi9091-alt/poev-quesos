/* Fase 5 · Consulta operativa, QR y capacitación.
   5.1 #consulta-<código>: enlace estable que siempre muestra la versión VIGENTE autorizada (nunca un borrador): equipo, etapa,
       documento, versión, vigencia y fecha de aprobación, con ficha rápida, paso a paso, diagrama y documento completo, y
       «Reportar observación». QR imprimible con ese enlace y el código legible para buscar sin cámara. El QR no lleva
       credenciales: pide iniciar sesión como cualquier otra pantalla. Si hay varios productos, se elige antes de ver la
       instrucción. Sin versión vigente: «No hay un procedimiento vigente disponible» y el canal de consulta configurado.
       Si no se puede verificar la vigencia, se dice así y no se muestra el borrador.
   5.2 #capacitacion (supervisor): matriz persona × operación. Cada registro guarda versión estudiada, fecha, prueba teórica
       (resultado, puntaje e intentos), observación práctica y, aparte, la autorización para operar. Nada habilita solo:
       ni leer un QR ni aprobar la prueba. Si se aprueba una versión nueva, la matriz lo señala para que el responsable
       decida si actualiza la capacitación; los resultados anteriores se conservan con su versión.
       Se guarda en la tabla de evaluaciones (api/equipo.js), que solo lee el supervisor y, si se le comparte, la persona. */
(function(){
const A=()=>window.APP,h=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const $=s=>document.querySelector(s);
const enlace=code=>location.origin+'/#consulta-'+String(code).toLowerCase();
const canal=()=>{const a=A(),g=(a.S().config||{}).general||{},e=(a.S().config||{}).empresa||{};return String(g.canalConsulta||'').trim()||(e.telefono?'Llamar a la empresa: '+e.telefono:'Consulta a tu jefatura de turno o al supervisor antes de operar.')};
const CQ={};
function resolver(code){const a=A(),p=a.S().poev[code];if(!p)return{estado:'no-existe'};
  const est=p.estado||'Borrador';
  if(est==='Obsoleto')return{estado:'sin-vigente',motivo:'El documento fue retirado de uso (obsoleto).'};
  if(est==='Aprobado'){const vg=p.vigente||{};return{estado:'ok',d:{...p,codigo:code},v:+p.version||1,fecha:vg.fecha||p.fechaAprob||'',usr:vg.usr||(p.aprobacion||{}).usr||'',borrador:null}}
  const vg=a.vigenteDe(p);
  if(!vg)return{estado:'sin-vigente',motivo:'Este documento todavía no tiene una versión aprobada.'};
  const c=CQ[code];
  if(!c||c.v!==vg.v){CQ[code]={v:vg.v,cargando:true};a.archivo(code).then(m=>{const x=m['v'+vg.v];CQ[code]=x?{v:vg.v,d:{...x,codigo:code}}:{v:vg.v,err:'no se encontró la versión archivada v'+vg.v}}).catch(e=>{CQ[code]={v:vg.v,err:e.message||String(e)}}).finally(()=>{if(a.cur()==='consulta-'+code.toLowerCase())a.render()});return{estado:'cargando',v:vg.v}}
  if(c.cargando)return{estado:'cargando',v:vg.v};
  if(c.err)return{estado:'sin-verificar',v:vg.v,err:c.err};
  return{estado:'ok',d:c.d,v:vg.v,fecha:vg.fecha||'',usr:vg.usr||'',borrador:+p.version||null}}
function buscar(){return`<div class="pgh"><h1>Consultar un procedimiento</h1></div><p class="mut">Escribe el código que aparece bajo el QR (por ejemplo POEV-REC-001). Siempre se abre la versión vigente.</p>
  <form class="row" data-cq="buscar"><label for="cqc" class="sr">Código del documento</label><input id="cqc" placeholder="POEV-REC-001" style="max-width:260px;text-transform:uppercase" autocomplete="off"><button class="p">Abrir</button></form>`}
function vConsulta(code,q){const a=A();if(typeof code!=='string')return buscar();
  q=q||new URLSearchParams();const R=resolver(code),p=a.S().poev[code],lista=a.volverLista('buscar');
  const volver=`<p class="sm">${lista!=='#buscar'?`<a href="${h(lista)}">← Resultados</a> · <a href="#consulta">Buscar otro código</a>`:'<a href="#consulta">← Buscar otro código</a>'}${p&&a.canW?` · <a href="#poev-${h(code.toLowerCase())}">Vista de autor</a>`:''}</p>`;
  if(R.estado==='no-existe')return volver+`<div class="card" role="alert"><h1 style="font-size:1.5rem">No existe el documento ${h(code)}</h1><p>Revisa el código bajo el QR. ${h(canal())}</p></div>`;
  // Si se está editando otra versión, tampoco se debe usar su título para operar o imprimir.
  const titulo=R.d?R.d.titulo:R.estado==='sin-vigente'?p.titulo:'';
  const cab=titulo?`<p class="eyebrow">${h(code)}</p><h1 style="margin-top:0">${h(titulo)}</h1>`:`<h1>${h(code)}</h1>`;
  if(R.estado==='cargando')return volver+cab+`<p role="status" class="card">Verificando qué versión está vigente (v${h(R.v)})…</p>`;
  if(R.estado==='sin-verificar')return volver+cab+`<div class="card trw bad" role="alert"><b>No se pudo verificar la versión vigente.</b> ${h(R.err)}. Lo que hay en preparación es un borrador y no se muestra aquí: no lo uses para operar. ${h(canal())} <button class="sm" data-cq="reintentar" data-c="${h(code)}">Reintentar</button></div>`;
  if(R.estado==='sin-vigente')return volver+cab+`<div class="card trw bad" role="alert"><h2 style="margin-top:0">No hay un procedimiento vigente disponible</h2><p>${h(R.motivo)}</p><p><b>Qué hacer:</b> ${h(canal())}</p></div>`;
  const d=R.d,prods=(d.productos||[]).filter(Boolean),prod=q.get('producto')||'';
  const maqs=Object.entries(a.S().maquinas||{}).filter(([id,m])=>id[0]!=='_'&&m&&(m.etapa===d.etapa||(m.poev||[]).includes?.(code))).map(([,m])=>m.nombre).filter(Boolean);
  const meta=`<dl class="cqm"><div><dt>Equipo</dt><dd>${maqs.length?h(maqs.join(', ')):'Sin equipo asociado'}</dd></div><div><dt>Etapa</dt><dd>${h(d.etapa||'')}${d.etapa?' · '+h(a.etName(d.etapa)):''}</dd></div>
   <div><dt>Versión</dt><dd><b>v${h(R.v)}</b></dd></div><div><dt>Vigencia</dt><dd><span class="chip ok">✔ Vigente</span></dd></div><div><dt>Aprobada</dt><dd>${R.fecha?h(a.fmtD(R.fecha)):'Sin fecha registrada'}${R.usr?' · firma electrónica de '+h(R.usr):''}</dd></div>
   ${prods.length?`<div><dt>Producto</dt><dd>${prod?h(a.qName(prod)):prods.length===1?h(a.qName(prods[0])):'Por elegir'}</dd></div>`:''}</dl>`;
  const aviso=R.borrador&&a.canW?`<p class="sm mut" role="note">Hay un borrador v${h(R.borrador)} en preparación. Esta vista muestra solo la versión que rige en planta.</p>`:'';
  if(prods.length>1&&!prods.includes(prod))return volver+cab+meta+`<section class="card"><h2 style="margin-top:0">¿Para qué producto vas a operar?</h2><p class="sm mut">Este procedimiento aplica a varios productos. Elige el tuyo antes de ver la instrucción.</p><div class="row">${prods.map(x=>`<a class="btn" href="#consulta-${h(code.toLowerCase())}?producto=${encodeURIComponent(x)}">${h(a.qName(x))}</a>`).join('')}</div></section>`;
  const T=[['ficha','Ficha rápida'],['pasos','Paso a paso'],['flujo','Diagrama'],['completo','Documento completo']],ver=T.some(t=>t[0]===q.get('ver'))?q.get('ver'):'ficha';
  const qs=k=>{const x=new URLSearchParams(q);x.set('ver',k);return'#consulta-'+code.toLowerCase()+'?'+x.toString()};
  let body='';try{body=ver==='ficha'?a.fichaHTML(d):ver==='pasos'?a.pasosHTML(d):ver==='flujo'?a.flowTab(d):a.blocksHTML(a.model(d))}catch(e){body='<p class="pc">No se pudo mostrar: '+h(e.message)+'</p>'}
  return volver+`<div class="cqh"><div>${cab}</div><div class="row">${a.canW?`<button data-tn="anotar" data-doc="${h(code)}">Reportar observación</button>`:''}<a class="btn" href="#registro-${h(code.toLowerCase())}">Ejecutar como lista de verificación</a><button data-cq="qr" data-c="${h(code)}">QR para imprimir</button></div></div>${meta}${aviso}
   ${lecturaHTML(code,R.v)}
   ${a.canW?'':`<p class="sm mut">¿Ves algo distinto en planta? ${h(canal())}</p>`}
   <div class="seg" role="tablist" aria-label="Formato">${T.map(([k,t])=>`<a class="btn sm${k===ver?' on':''}" role="tab" aria-selected="${k===ver}" href="${qs(k)}">${t}</a>`).join('')}</div>
   <div class="cqb">${body}</div>
   <p class="sm mut">Consultar este procedimiento no registra capacitación ni autoriza a operar.</p>`}
function qrSVG(txt){const q=window.qrcode(0,'M');q.addData(txt);q.make();return q.createSvgTag({cellSize:6,margin:16})}
function qr(code){const a=A(),p=resolver(code).d||{},u=enlace(code),svg=qrSVG(u);
  const hoja=`<!doctype html><html lang="es"><meta charset="utf-8"><title>QR ${h(code)}</title><body style="font-family:system-ui,sans-serif;text-align:center;padding:24px"><h1 style="margin:0">${h(p.titulo||code)}</h1>${svg}<p style="font-size:28px;font-weight:800;letter-spacing:2px;margin:8px 0">${h(code)}</p><p>Escanea con la cámara e inicia sesión. Siempre abre la versión vigente.<br>Sin cámara: Kairoth → Buscar → ${h(code)}</p></body></html>`;
  a.modal('QR de '+code,`<div style="text-align:center"><div class="sv-qr">${svg}</div><p style="font-size:1.6rem;font-weight:800;letter-spacing:2px;margin:6px 0">${h(code)}</p>
   <p class="sm">El enlace es estable: siempre abre la versión vigente autorizada. No incluye contraseñas: quien lo escanea debe iniciar sesión.</p><p class="sm mut" style="word-break:break-all">${h(u)}</p>
   <a class="btn p" download="QR_${h(code)}.html" href="data:text/html;charset=utf-8,${encodeURIComponent(hoja)}">Descargar para imprimir</a></div>`,'','#modal2')}

/* ---------- 5.2 capacitación y 4.1 competencias ---------- */
let CAP=null,CAPt=0,EQUIPO=null,CAPX={};
const J=r=>r.ok?r.json():r.json().catch(()=>({})).then(d=>{throw new Error(d.error||'Error '+r.status)});
const CP=()=>window.Competencias;
function cargar(force){const a=A();if(!a.isAdmin)return;if(!force&&CAP&&Date.now()-CAPt<4e3)return;CAPt=Date.now();
  Promise.all([fetch('/api/equipo?capacitacion=1',{credentials:'same-origin'}).then(J),fetch('/api/equipo',{credentials:'same-origin'}).then(J)])
   .then(([c,e])=>{CAP=c.rows||[];CAPX={personas:c.personas||[],unidades:c.unidades||[],perfiles:c.perfiles||[],hoy:c.hoy||a.today()};EQUIPO=(e.equipo||[]).filter(x=>x.role!=='supervisor').map(x=>x.name)}).catch(e=>{CAP={err:e.message}}).finally(()=>{if(a.cur()==='capacitacion')a.render()})}
addEventListener('hashchange',e=>{const de=String(e.oldURL||'').split('#')[1]||'';if(/^capacitacion/.test(location.hash.slice(1))&&!/^capacitacion/.test(de))CAPt=0}); // al entrar, datos frescos
const ops=()=>A().activos().filter(p=>(p.estado==='Aprobado'||A().vigenteDe(p))).map(p=>({code:p.codigo,titulo:p.titulo,v:p.estado==='Aprobado'?+p.version||1:A().vigenteDe(p).v})).sort((x,y)=>x.code.localeCompare(y.code));
const vigentes=()=>Object.fromEntries(ops().map(o=>[o.code,o.v]));
const reglasCfg=()=>((A().S().config||{}).competencias)||{reglas:[]};
const ultimo=(usr,code)=>(Array.isArray(CAP)?CAP:[]).filter(r=>r.usr===usr&&(r.data||{}).codigo===code&&(r.data||{}).tipo!=='lectura').sort((x,y)=>String(y.creada).localeCompare(String(x.creada)))[0]||null;
function celda(usr,o){const r=ultimo(usr,o.code);if(!r)return{t:'Sin registro',c:'',k:'sin'};const d=r.data||{},nueva=+d.version<o.v;
  const base=d.habilitado?`Autorizado · v${d.version}`:d.practica&&d.practica.resultado==='cumple'?`Práctica cumple · v${d.version}`:d.teorica&&d.teorica.resultado==='aprobada'?`Teórica aprobada · v${d.version}`:d.teorica&&d.teorica.resultado==='reprobada'||d.practica&&d.practica.resultado==='no cumple'?`Por reforzar · v${d.version}`:`Registrado · v${d.version}`;
  return{t:base+(nueva?` · hay v${o.v}: evaluar si se actualiza`:''),c:nueva?'cqv':d.habilitado?'cqok':'',k:nueva?'revisar':d.habilitado?'ok':'parcial'}}
const CLS={ok:'cqok',porVencer:'cqv',vencida:'cqbad',version:'cqv',parcial:'cqbad',falta:'cqbad',sinVigente:''};
const ORDEN=['vencida','falta','parcial','version','porVencer','ok','sinVigente'];
/* resumen de lo exigido a cada persona (Competencias.resumen) con los datos de la matriz */
function exigencias(){const P=(CAPX.personas||[]).filter(p=>(EQUIPO||[]).includes(p.name));
  return CP().resumen({cfg:reglasCfg(),personas:P,unidades:CAPX.unidades,registros:Array.isArray(CAP)?CAP:[],vigentes:vigentes(),hoy:CAPX.hoy||A().today()})}
function tabs(ver){const T=[['matriz','Matriz'],['vencimientos','Vencimientos'],['reglas','Qué se exige']];
  return`<div class="seg" role="tablist" aria-label="Capacitación">${T.map(([k,t])=>`<a class="btn sm${k===ver?' on':''}" role="tab" aria-selected="${k===ver}" href="#capacitacion?ver=${k}">${t}</a>`).join('')}</div>`}
function vCapacitacion(q){const a=A();q=q||new URLSearchParams();
  if(!a.isAdmin)return`<div class="card" role="note" style="margin-top:18px"><h1 style="font-size:1.6rem">Capacitación</h1><p>La matriz de capacitación la ve el supervisor. Lo que se te exige y tus registros compartidos están en <a href="#mi-avance">Mi trabajo</a>. Para estudiar, abre un documento vigente y usa el modo capacitación.</p></div>`;
  cargar();if(!CAP)return'<h1>Capacitación</h1><p role="status">Cargando…</p>';if(CAP.err)return`<h1>Capacitación</h1><p class="pc" role="alert">No se pudo cargar: ${h(CAP.err)}</p>`;
  const ver=['matriz','vencimientos','reglas'].includes(q.get('ver'))?q.get('ver'):'matriz';
  const R=exigencias(),hay=CP().limpiar(reglasCfg()).reglas.length;
  const kpi=hay?`<p class="sm">${R.exigibles} ${R.exigibles===1?'exigencia':'exigencias'} · <b>${R.pct==null?'—':Math.round(R.pct*100)+' %'} al día</b>${R.cuenta.vencida?` · <span class="pc">${R.cuenta.vencida} ${R.cuenta.vencida===1?'vencida':'vencidas'}</span>`:''}${R.cuenta.porVencer?` · ${R.cuenta.porVencer} por vencer`:''}${R.cuenta.falta+R.cuenta.parcial?` · ${R.cuenta.falta+R.cuenta.parcial} sin completar`:''}</p>`:'';
  const cab=`<div class="pgh"><h1>Capacitación</h1></div>${tabs(ver)}${kpi}`;
  if(ver==='reglas')return cab+vReglas();
  if(ver==='vencimientos')return cab+vVencimientos(R,hay);
  return cab+vMatriz(R,hay,q)}
function vMatriz(R,hay,q){
  const solo=hay&&q.get('todo')!=='1',ex=new Map(R.filas.map(f=>[f.persona+'|'+f.codigo,f]));
  let O=ops();if(solo){const C=new Set(R.filas.map(f=>f.codigo));O=O.filter(o=>C.has(o.code))}
  const P=(EQUIPO||[]).slice().sort(),rev=[];for(const u of P)for(const o of O)if(!ex.has(u+'|'+o.code)&&celda(u,o).k==='revisar')rev.push([u,o]);
  return`<p class="mut">Persona × operación. Cada registro guarda la versión estudiada, la fecha, la prueba teórica, la observación práctica y, aparte, la autorización para operar. Aprobar la prueba no autoriza a operar, ni tampoco leer el QR, la ficha o confirmar la lectura. Solo tú ves esta matriz.</p>
  ${hay?`<p class="sm">${solo?`Se muestran solo las operaciones exigidas. <a href="#capacitacion?ver=matriz&todo=1">Ver todas</a>`:`<a href="#capacitacion?ver=matriz">Ver solo las exigidas</a>`} · Las celdas exigidas llevan su estado («Al día», «Por vencer», «Vencida»…); las demás, el último registro.</p>`:`<p class="sm">Aún no defines <a href="#capacitacion?ver=reglas">qué se exige a quién</a>: la matriz muestra el último registro de cada par.</p>`}
  ${rev.length?`<div class="card warn" role="note"><b>${rev.length} ${rev.length===1?'registro corresponde':'registros corresponden'} a una versión anterior.</b> Evalúa si corresponde actualizar la capacitación. Los resultados anteriores se conservan con su versión.</div>`:''}
  ${O.length&&P.length?`<div class="tw"><table class="cqt"><caption class="sr">Matriz de capacitación</caption><thead><tr><th scope="col">Persona</th>${O.map(o=>`<th scope="col" title="${h(o.titulo)}">${h(o.code)}<br><span class="sm mut">v${o.v} vigente</span></th>`).join('')}</tr></thead>
   <tbody>${P.map(u=>`<tr><th scope="row">${h(u)}</th>${O.map(o=>{const f=ex.get(u+'|'+o.code),c=f?{t:CP().ETIQ[f.k]+' · '+f.t,c:CLS[f.k]}:celda(u,o);
     return`<td class="${c.c}${f?'':' cqn'}"><button class="sm lnk" data-cq="reg" data-u="${h(u)}" data-c="${h(o.code)}" data-v="${o.v}" aria-label="Registrar capacitación de ${h(u)} en ${h(o.code)}: ${h(c.t)}">${h(c.t)}</button></td>`}).join('')}</tr>`).join('')}</tbody></table></div>`:'<div class="empty">Se necesita al menos un documento vigente y una persona en el equipo.</div>'}`}
function vVencimientos(R,hay){
  if(!hay)return`<div class="empty">Define primero <a href="#capacitacion?ver=reglas">qué se exige a quién</a>. Con eso Kairoth calcula quién está al día, qué vence pronto y qué falta.</div>`;
  const L=R.filas.filter(f=>f.k!=='ok'&&f.k!=='sinVigente').sort((x,y)=>ORDEN.indexOf(x.k)-ORDEN.indexOf(y.k)||String(x.vence||'').localeCompare(String(y.vence||''))||x.persona.localeCompare(y.persona));
  const sv=R.filas.filter(f=>f.k==='sinVigente');
  return`${L.length?`<div class="tw"><table class="cqt"><caption class="sr">Exigencias que requieren acción</caption><thead><tr><th scope="col">Estado</th><th scope="col">Persona</th><th scope="col">Operación</th><th scope="col">Qué se exige</th><th scope="col">Detalle</th></tr></thead>
   <tbody>${L.map(f=>{const o=ops().find(x=>x.code===f.codigo)||{v:1};return`<tr><td class="${CLS[f.k]}">${h(CP().ETIQ[f.k])}</td><th scope="row">${h(f.persona)}</th><td>${h(f.codigo)}</td><td>${f.modo==='lectura'?'Lectura confirmada':'Autorización para operar'}${f.vigencia?' · cada '+f.vigencia+' '+(f.vigencia===1?'mes':'meses'):''}</td>
    <td>${h(f.t)} <button class="sm lnk" data-cq="reg" data-u="${h(f.persona)}" data-c="${h(f.codigo)}" data-v="${o.v}">Registrar</button></td></tr>`}).join('')}</tbody></table></div>`:'<div class="card ok" role="status"><b>Todo al día.</b> Nadie tiene exigencias vencidas, por vencer ni pendientes.</div>'}
  ${sv.length?`<p class="sm mut">${sv.length} ${sv.length===1?'exigencia apunta':'exigencias apuntan'} a documentos sin versión vigente (${h([...new Set(sv.map(f=>f.codigo))].join(', '))}): no se cuentan hasta que se aprueben.</p>`:''}`}
/* ---- reglas: qué se exige a quién (config/competencias) ---- */
let RG=null;
const QUIEN={todos:'Toda la organización',rol:'Un rol',perfil:'Un perfil',unidad:'Una sede o unidad',persona:'Una persona'};
const ROLES=[['editor','Editor'],['aprobador','Aprobador'],['validador','Validador'],['lector','Lector'],['admin','Supervisor']];
function opcionesQuien(t,v){const L=t==='rol'?ROLES:t==='perfil'?(CAPX.perfiles||[]).map(x=>[x.clave,x.nombre]):t==='unidad'?(CAPX.unidades||[]).map(x=>[x.id,x.nombre]):t==='persona'?(EQUIPO||[]).map(n=>[n,n]):[];
  return L.length?`<select data-rg="valor" aria-label="A quién">${L.map(([k,n])=>`<option value="${h(k)}" ${k===v?'selected':''}>${h(n)}</option>`).join('')}</select>`:t==='todos'?'':`<span class="sm mut">No hay ${t==='perfil'?'perfiles propios':t==='unidad'?'unidades':'personas'} todavía.</span>`}
function vReglas(){const a=A();if(!RG)RG=JSON.parse(JSON.stringify(CP().limpiar(reglasCfg()).reglas));const O=ops();
  const nom=r=>r.quien.tipo==='todos'?QUIEN.todos:r.quien.tipo==='rol'?'Rol '+((ROLES.find(x=>x[0]===r.quien.valor)||[])[1]||r.quien.valor):r.quien.tipo==='perfil'?'Perfil '+(((CAPX.perfiles||[]).find(x=>x.clave===r.quien.valor)||{}).nombre||r.quien.valor):r.quien.tipo==='unidad'?(((CAPX.unidades||[]).find(x=>x.id===r.quien.valor)||{}).nombre||r.quien.valor)+' (y lo que cuelga de ella)':r.quien.valor;
  return`<p class="mut">Define qué operaciones debe dominar cada grupo y cada cuánto se renueva. Con esto la matriz marca lo exigido, y «Vencimientos» y «Mi trabajo» muestran lo que vence o falta. <b>Autorización para operar</b>: la da el supervisor en la matriz. <b>Lectura confirmada</b>: basta que la persona confirme que leyó la versión vigente.</p>
  ${RG.length?'':'<div class="empty">Aún no hay reglas.</div>'}
  ${RG.map((r,i)=>`<fieldset class="card" data-rgi="${i}"><legend>Regla ${i+1} · ${h(nom(r))}</legend>
   <div class="row"><label>A quién <select data-rg="tipo">${Object.entries(QUIEN).map(([k,t])=>`<option value="${k}" ${k===r.quien.tipo?'selected':''}>${t}</option>`).join('')}</select></label>${opcionesQuien(r.quien.tipo,r.quien.valor)}</div>
   <div class="row"><label>Qué se exige <select data-rg="modo"><option value="capacitacion" ${r.modo==='capacitacion'?'selected':''}>Autorización para operar</option><option value="lectura" ${r.modo==='lectura'?'selected':''}>Lectura confirmada</option></select></label>
    <label>Se renueva cada <input data-rg="vigencia" type="number" min="0" max="120" value="${h(r.vigencia)}" style="width:5em"> meses</label><span class="sm mut">0 = no vence (solo cuando cambia la versión)</span></div>
   <p class="sm"><b>Operaciones</b> (${r.codigos.length})</p><div class="rgops">${O.map(o=>`<label class="ck"><input type="checkbox" data-rg="cod" value="${h(o.code)}" ${r.codigos.includes(o.code)?'checked':''}> ${h(o.code)} <span class="sm mut">${h(o.titulo||'')}</span></label>`).join('')||'<span class="sm mut">No hay documentos vigentes todavía.</span>'}
    ${r.codigos.filter(c=>!O.some(o=>o.code===c)).map(c=>`<label class="ck"><input type="checkbox" data-rg="cod" value="${h(c)}" checked> ${h(c)} <span class="sm mut">sin versión vigente</span></label>`).join('')}</div>
   <div class="row"><button type="button" class="sm x" data-cq="rg-del" data-i="${i}">Quitar regla</button></div></fieldset>`).join('')}
  <div class="row"><button type="button" data-cq="rg-add">+ Agregar regla</button><button type="button" class="p" data-cq="rg-ok">Guardar</button>${a.isAdmin?'':''}</div>`}
function leerReglas(){document.querySelectorAll('[data-rgi]').forEach(f=>{const r=RG[+f.dataset.rgi];if(!r)return;const g=k=>f.querySelector(`[data-rg=${k}]`);
  const t=g('tipo').value;if(t!==r.quien.tipo){r.quien={tipo:t,valor:''}}else r.quien.valor=g('valor')?g('valor').value:'';
  r.modo=g('modo').value;r.vigencia=Math.max(0,parseInt(g('vigencia').value)||0);r.codigos=[...f.querySelectorAll('[data-rg=cod]:checked')].map(x=>x.value)})}
async function guardarReglas(){const a=A();leerReglas();
  RG.forEach(r=>{if(r.quien.tipo!=='todos'&&!r.quien.valor){const L=r.quien.tipo==='rol'?ROLES.map(x=>x[0]):r.quien.tipo==='perfil'?(CAPX.perfiles||[]).map(x=>x.clave):r.quien.tipo==='unidad'?(CAPX.unidades||[]).map(x=>x.id):EQUIPO||[];r.quien.valor=L[0]||''}});
  const vacias=RG.filter(r=>!r.codigos.length).length;
  const cfg=CP().limpiar({reglas:RG});
  if(await a.write('config/competencias',cfg)){a.S().config.competencias=cfg;RG=null;a.toast(vacias?'Guardado. Se quitaron las reglas sin operaciones.':'Reglas guardadas');a.render()}}
/* confirmación de lectura (cualquiera, para sí) y lo que se le exige a la persona que mira («Mi trabajo») */
let MIS=null,MISt=0;
function misRegistros(force){const a=A(),me=a.yo&&a.yo();if(!me)return[];if(!force&&MIS&&Date.now()-MISt<30e3)return MIS;MISt=Date.now();MIS=MIS||[];
  fetch('/api/equipo?evaluaciones='+encodeURIComponent(me),{credentials:'same-origin'}).then(J).then(d=>{MIS=(d.rows||[]).filter(r=>['capacitacion','lectura'].includes((r.data||{}).tipo));const c=a.cur();if(c==='mi-avance'||c.startsWith('consulta-'))a.render()}).catch(()=>{});return MIS}
function yoPersona(){const a=A(),m=a.me()||{};return{name:a.yo(),role:m.role,perfil:m.perfil&&m.perfil.clave,unidad:m.unidad,unidades:CP().cadena(m.unidad,m.unidades||[])}}
function misExigencias(){const a=A(),ex=CP().exigidas(reglasCfg(),yoPersona()),V=vigentes(),R=misRegistros(),hoy=a.today();
  return[...ex].map(([c,e])=>({codigo:c,modo:e.modo,vigencia:e.vigencia,titulo:(a.S().poev[c]||{}).titulo||'',...CP().estado({registros:R,codigo:c,vigente:V[c]||null,exig:e,hoy})})).sort((x,y)=>ORDEN.indexOf(x.k)-ORDEN.indexOf(y.k)||x.codigo.localeCompare(y.codigo))}
function misCompetencias(){const L=misExigencias();if(!L.length)return'';
  return`<section class="card"><h2 style="margin-top:0">Lo que se me exige</h2><p class="sm mut">Operaciones que debes dominar según tu rol, perfil o unidad. La autorización para operar la registra el supervisor; la lectura la confirmas tú en el documento.</p>
   <ul class="tl">${L.map(f=>`<li class="${CLS[f.k]}"><b>${h(CP().ETIQ[f.k])}</b> · <a href="#consulta-${h(f.codigo.toLowerCase())}">${h(f.codigo)}</a> ${h(f.titulo)} · ${f.modo==='lectura'?'lectura confirmada':'autorización para operar'} · ${h(f.t)}</li>`).join('')}</ul></section>`}
function lecturaHTML(code,v){const a=A();if(!a.yo||!a.yo())return'';const R=misRegistros(),hecha=R.find(r=>(r.data||{}).tipo==='lectura'&&r.data.codigo===code&&+r.data.version===+v);
  return hecha?`<p class="sm" role="status">✔ Confirmaste que leíste la v${h(v)} el ${h(a.fmtD(hecha.data.fecha))}.</p>`:`<p class="row"><button class="sm" data-cq="leer" data-c="${h(code)}" data-v="${h(v)}">Confirmar que leí la v${h(v)}</button><span class="sm mut">Deja constancia de la lectura; no autoriza a operar.</span></p>`}
async function confirmarLectura(code,v,b){const a=A();if(b)b.disabled=true;
  try{const d=await fetch('/api/equipo',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'lectura',codigo:code,version:+v})}).then(J);
    a.toast(d.repetida?'Ya lo habías confirmado hoy':'Lectura confirmada');misRegistros(true);window.SUP&&SUP.olvidarPersona&&SUP.olvidarPersona(a.yo());if(a.isAdmin)cargar(true)}
  catch(e){a.toast('No se registró: '+(e.message||e));if(b)b.disabled=false}}
function registrar(u,code,v){const a=A(),p=a.S().poev[code]||{},r=ultimo(u,code);
  a.modal('Capacitación de '+u,`<p><b>${h(code)}</b> · ${h(p.titulo||'')}</p>${r?`<p class="sm mut">Último registro: v${h(r.data.version)} del ${h(a.fmtD(r.data.fecha))}. Uno nuevo no borra el anterior.</p>`:''}
   <label for="cqv">Versión estudiada</label><input id="cqv" type="number" min="1" value="${h(v)}">
   <label for="cqf">Fecha</label><input id="cqf" type="date" value="${h(a.today())}">
   <fieldset><legend>Prueba teórica</legend><select id="cqtr" aria-label="Resultado de la prueba teórica"><option value="">Sin rendir</option><option value="aprobada">Aprobada</option><option value="reprobada">Reprobada</option></select>
    <label for="cqtp">Puntaje (opcional)</label><input id="cqtp" placeholder="Ej.: 8/10"><label for="cqti">Intentos</label><input id="cqti" type="number" min="0" value="1"></fieldset>
   <fieldset><legend>Observación práctica</legend><select id="cqpr" aria-label="Resultado de la observación práctica"><option value="">Sin observar</option><option value="cumple">Cumple</option><option value="no cumple">No cumple</option></select>
    <label for="cqpo">Qué se observó</label><textarea id="cqpo" rows="2"></textarea></fieldset>
   <label class="ck"><input type="checkbox" id="cqh"> <span><b>Autorizar para operar</b> · decisión del supervisor, aparte de la prueba. Requiere una observación práctica que cumple.</span></label>
   <label class="ck"><input type="checkbox" id="cqs" checked> Compartir con ${h(u)} (lo verá en «Mi trabajo»)</label>`,`<button class="p" data-cq="reg-ok" data-u="${h(u)}" data-c="${h(code)}">Guardar registro</button>`,'#modal2')}
async function registrarOk(u,code){const a=A(),b=$('[data-cq=reg-ok]');if(b)b.disabled=true;
  const body={action:'capacitacion',usr:u,codigo:code,version:+$('#cqv').value,fecha:$('#cqf').value,teorica:{resultado:$('#cqtr').value,puntaje:$('#cqtp').value,intentos:+$('#cqti').value},practica:{resultado:$('#cqpr').value,obs:$('#cqpo').value},habilitado:$('#cqh').checked,visible:$('#cqs').checked};
  try{await fetch('/api/equipo',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}).then(J);a.closeModal('#modal2');a.toast('Registro de capacitación guardado');cargar(true)}
  catch(e){a.toast('No se guardó: '+(e.message||e));if(b)b.disabled=false}}
const capLista=L=>`<h3>Capacitación</h3><ul class="tl">${L.map(e=>{const d=e.data||{};if(d.tipo==='lectura')return`<li><b>${h(d.codigo)} v${h(d.version)}</b> · ${h(A().fmtD(d.fecha))} · lectura confirmada</li>`;return`<li><b>${h(d.codigo)} v${h(d.version)}</b> · ${h(A().fmtD(d.fecha))} · ${d.teorica&&d.teorica.resultado?'teórica '+h(d.teorica.resultado):'sin prueba teórica'} · ${d.practica&&d.practica.resultado?'práctica '+h(d.practica.resultado):'sin observación práctica'} · <b>${d.habilitado?'autorizado para operar':'no autorizado para operar'}</b></li>`}).join('')}</ul>`;

document.addEventListener('click',e=>{const b=e.target.closest('[data-cq]');if(!b||b.tagName==='FORM')return;const k=b.dataset.cq;
  if(k==='qr'){e.preventDefault();qr(b.dataset.c)}else if(k==='reintentar'){e.preventDefault();delete CQ[b.dataset.c];A().render()}
  else if(k==='reg'){e.preventDefault();registrar(b.dataset.u,b.dataset.c,b.dataset.v)}else if(k==='reg-ok'){e.preventDefault();registrarOk(b.dataset.u,b.dataset.c)}
  else if(k==='leer'){e.preventDefault();confirmarLectura(b.dataset.c,b.dataset.v,b)}
  else if(k==='rg-add'){e.preventDefault();leerReglas();RG.push({id:'r'+Date.now().toString(36),quien:{tipo:'todos',valor:''},codigos:[],vigencia:12,modo:'capacitacion'});A().render()}
  else if(k==='rg-del'){e.preventDefault();leerReglas();RG.splice(+b.dataset.i,1);A().render()}
  else if(k==='rg-ok'){e.preventDefault();guardarReglas()}});
document.addEventListener('change',e=>{const s=e.target.closest('[data-rg=tipo]');if(!s||!RG)return;leerReglas();A().render()});
document.addEventListener('submit',e=>{const f=e.target.closest('[data-cq=buscar]');if(!f)return;e.preventDefault();const c=($('#cqc').value||'').trim();if(c)location.hash='consulta-'+c.toLowerCase()});
window.XV=Object.assign(window.XV||{},{consulta:vConsulta,capacitacion:vCapacitacion});
window.CONSULTA={resolver,enlace,capLista,cargar,misCompetencias,misExigencias};
})();
