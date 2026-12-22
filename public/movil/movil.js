/* Kairoth Terreno: la app del celular.
   Sirve para anotar en planta (foto, nota, proceso paso a paso o archivo) con una mano y sin depender de la red.
   Ordenar, clasificar y redactar se hace después en el PC (Kairoth completo → Bandeja → «Por clasificar»).

   - Todo se guarda primero en el teléfono (IndexedDB), con sus fotos. Si hay red se envía al momento; si no, queda en
     cola y se envía solo cuando vuelve la conexión, al abrir la app o al tocar el indicador de arriba.
   - Al enviar, cada foto o archivo se sube a /api/blob y después la nota se escribe en config/notas con el mismo formato
     que «Anotar» de la app completa (estado «por-clasificar»), más los campos tipo, titulo, pasos, fotos y archivo.
     El servidor une las claves al guardar: dos personas que anotan a la vez no se pisan, y reenviar no duplica.
   - Lo anotado lleva la persona y la empresa de la sesión. Solo se envía con esa misma sesión: si en el teléfono entra
     otra persona, lo de la anterior espera a que ella vuelva a entrar.
   - Un registro a medio hacer (por ejemplo, un proceso de diez pasos) se guarda mientras se escribe: si el teléfono
     cierra la app, al volver se ofrece continuarlo.
   No usa librerías ni scripts en línea (la CSP solo admite 'self'). */
(()=>{
'use strict';
const $=s=>document.querySelector(s);
const h=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const rid=()=>Math.random().toString(36).slice(2,10);
const app=$('#app');
const LIM_NOTA=2000,LIM_PASO=1000,LIM_ARCH=4e6,MAX_FOTOS=12,MAX_PASOS=60;
const ESCRIBEN=['admin','aprobador','editor'];

/* ---------- almacenamiento en el teléfono ---------- */
const IDB=(()=>{
  let p=null;
  const abrir=()=>p||(p=new Promise((ok,no)=>{
    const r=indexedDB.open('kairoth-terreno',1);
    r.onupgradeneeded=()=>{const d=r.result;d.createObjectStore('items',{keyPath:'id'});d.createObjectStore('blobs');d.createObjectStore('meta')};
    r.onsuccess=()=>ok(r.result);r.onerror=()=>{p=null;no(r.error)};
  }));
  const pedir=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
  const st=async(n,m)=>(await abrir()).transaction(n,m).objectStore(n);
  return{
    get:async(n,k)=>pedir((await st(n,'readonly')).get(k)),
    put:async(n,v,k)=>pedir(k===undefined?(await st(n,'readwrite')).put(v):(await st(n,'readwrite')).put(v,k)),
    del:async(n,k)=>pedir((await st(n,'readwrite')).delete(k)),
    all:async n=>pedir((await st(n,'readonly')).getAll())
  };
})();
/* los archivos se guardan como ArrayBuffer con su tipo: Safari antiguo no guarda Blob en IndexedDB */
async function guardarBlob(blob){const k='b'+rid()+rid();await IDB.put('blobs',{t:blob.type||'application/octet-stream',d:await blob.arrayBuffer()},k);return k}
async function leerBlob(k){const x=await IDB.get('blobs',k);return x?new Blob([x.d],{type:x.t}):null}

/* ---------- red y sesión ---------- */
async function J(url,opt){
  let r;try{r=await fetch(url,{credentials:'same-origin',cache:'no-store',...opt})}
  catch(x){const e=new Error('Sin conexión');e.offline=true;throw e}
  let d=null;try{d=await r.json()}catch(e){}
  if(!r.ok){const e=new Error((d&&d.error)||('Error '+r.status));e.status=r.status;throw e}
  return d;
}
const post=(url,b)=>J(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)});

let ME=null,BRAND=null,VERIFICADA=false; // VERIFICADA: el servidor confirmó la sesión en esta apertura
const escribe=()=>!!ME&&!ME.cambiar&&ESCRIBEN.includes(ME.role);
const miEmp=()=>ME&&ME.empresa&&ME.empresa.id||'';
const mio=it=>!!ME&&it.usr===ME.name&&it.emp===miEmp();

async function cargarSesion(){
  try{
    const d=await J('/api/auth');
    ME=d.user;BRAND=d.brand;VERIFICADA=!!ME;
    await IDB.put('meta',ME?{user:ME,brand:BRAND}:null,'sesion').catch(()=>{});
  }catch(e){
    if(!e.offline&&!(e.status>=500))throw e;
    // sin red: se trabaja con la última sesión de este teléfono; se envía cuando el servidor la confirme
    const m=await IDB.get('meta','sesion').catch(()=>null);
    ME=m&&m.user||null;BRAND=m&&m.brand||null;VERIFICADA=false;
  }
}

/* ---------- etapas y máquinas (para decir de dónde es lo anotado) ---------- */
let CAT={etapas:[],maquinas:[]};
async function cargarCatalogo(){
  const k='catalogo:'+miEmp();
  const c=await IDB.get('meta',k).catch(()=>null);if(c)CAT=c;
  if(!navigator.onLine)return;
  try{
    const {d}=await J('/api/db?cols=etapas,maquinas');
    const E=Object.entries(d.etapas||{}).filter(([,e])=>e&&typeof e==='object').map(([id,e])=>({id,nombre:e.nombre||'',orden:Number(e.orden)||0}))
      .sort((x,y)=>x.orden-y.orden||x.id.localeCompare(y.id,'es'));
    const M=Object.entries(d.maquinas||{}).filter(([id,m])=>id[0]!=='_'&&m&&typeof m==='object').map(([id,m])=>({id,nombre:m.nombre||id,etapa:m.etapa||''}))
      .sort((x,y)=>x.nombre.localeCompare(y.nombre,'es'));
    CAT={etapas:E,maquinas:M};await IDB.put('meta',CAT,k);
  }catch(e){}
}
const ctxGuardado=()=>{try{return JSON.parse(localStorage.getItem('kt.ctx:'+miEmp()))||{}}catch(e){return{}}};
const ctxFijar=c=>{try{localStorage.setItem('kt.ctx:'+miEmp(),JSON.stringify(c))}catch(e){}};
function ctxTexto(c){
  if(!c)return'';const L=[];
  if(c.etapa){const e=CAT.etapas.find(x=>x.id===c.etapa);L.push('Etapa '+c.etapa+(e&&e.nombre?' · '+e.nombre:''))}
  if(c.maquina){const m=CAT.maquinas.find(x=>x.id===c.maquina);L.push(m?m.nombre:c.maquina)}
  return L.join(' · ');
}

/* ---------- fotos ---------- */
async function bitmap(file){
  try{return await createImageBitmap(file,{imageOrientation:'from-image'})}
  catch(e){return await new Promise((ok,no)=>{const im=new Image(),u=URL.createObjectURL(file);im.onload=()=>{ok(im);setTimeout(()=>URL.revokeObjectURL(u),1000)};im.onerror=()=>no(new Error('No se pudo leer la imagen'));im.src=u})}
}
function lienzo(bmp,max){
  const w=bmp.width||bmp.naturalWidth,hh=bmp.height||bmp.naturalHeight,k=Math.min(1,max/Math.max(w,hh)),c=document.createElement('canvas');
  c.width=Math.max(1,Math.round(w*k));c.height=Math.max(1,Math.round(hh*k));c.getContext('2d').drawImage(bmp,0,0,c.width,c.height);return c;
}
const aBlob=(c,q)=>new Promise((ok,no)=>c.toBlob(b=>b?ok(b):no(new Error('No se pudo preparar la foto')),'image/jpeg',q));
/* una foto: se reduce a 1600 px (cabe de sobra en el límite de 4 MB) y se guarda con una miniatura para la lista */
async function prepararFoto(file){
  const bmp=await bitmap(file);
  let blob=await aBlob(lienzo(bmp,1600),.82);
  if(blob.size>LIM_ARCH)blob=await aBlob(lienzo(bmp,1200),.7);
  const mini=lienzo(bmp,240).toDataURL('image/jpeg',.6);
  if(bmp.close)bmp.close();
  return{key:await guardarBlob(blob),mini};
}

/* ---------- registro en curso (borrador) ---------- */
let B=null,tB=null;
const guardarB=()=>{clearTimeout(tB);tB=setTimeout(()=>{IDB.put('meta',B?{...B,usr:ME&&ME.name,emp:miEmp()}:null,'borrador').catch(()=>{})},250)};
async function leerB(){const b=await IDB.get('meta','borrador').catch(()=>null);return b&&b.usr===(ME&&ME.name)&&b.emp===miEmp()?b:null}
function nuevoB(tipo){B={id:'n'+rid()+rid(),tipo,texto:'',titulo:'',fotos:[],pasos:tipo==='proceso'?[{id:rid(),texto:'',fotos:[]}]:[],archivo:null,mini:{},ctx:ctxGuardado(),creado:new Date().toISOString()};guardarB();return B}
async function descartarB(){
  if(!B)return;const keys=[...B.fotos,...B.pasos.flatMap(p=>p.fotos),...(B.archivo?[B.archivo.key]:[])];
  for(const k of keys)await IDB.del('blobs',k).catch(()=>{});
  B=null;clearTimeout(tB);await IDB.put('meta',null,'borrador').catch(()=>{});
}
const tieneAlgo=b=>!!b&&(b.texto.trim()||b.titulo.trim()||b.fotos.length||b.archivo||b.pasos.some(p=>p.texto.trim()||p.fotos.length));

/* ---------- registros guardados y envío ---------- */
let ITEMS=[];
async function cargarItems(){ITEMS=(await IDB.all('items').catch(()=>[])).sort((x,y)=>String(y.ts).localeCompare(String(x.ts)))}
const mios=()=>ITEMS.filter(mio);
const pendientes=()=>mios().filter(it=>it.estado!=='enviado');
const ajenos=()=>ITEMS.filter(it=>it.estado!=='enviado'&&!mio(it));

function resumenProceso(it,pasos){
  return['Proceso: '+(it.titulo||'(sin nombre)'),...pasos.map((p,i)=>`${i+1}. ${p.texto||'(solo foto)'}`),it.texto?'Notas: '+it.texto:''].filter(Boolean).join('\n');
}
/* la nota tal como la lee la bandeja «Por clasificar» del PC (public/terreno.js) */
function notaServidor(it){
  const id=k=>it.subidas[k]||'';
  const pasos=(it.pasos||[]).map(p=>({texto:p.texto||'',fotos:(p.fotos||[]).map(id).filter(Boolean)}));
  const fotos=[...(it.fotos||[]).map(id),...pasos.flatMap(p=>p.fotos)].filter(Boolean);
  const n={id:it.id,usr:it.usr,ts:it.ts,texto:it.tipo==='proceso'?resumenProceso(it,pasos).slice(0,6000):it.texto||'',foto:fotos[0]||'',
    ctx:{...(it.ctx&&it.ctx.etapa?{etapa:it.ctx.etapa}:{}),...(it.ctx&&it.ctx.maquina?{maquina:it.ctx.maquina}:{}),desde:'movil'},
    estado:'por-clasificar',origen:'movil',tipo:it.tipo};
  if(fotos.length>1)n.fotos=fotos;
  if(it.tipo==='proceso'){n.titulo=it.titulo||'';n.pasos=pasos}
  if(it.archivo)n.archivo={id:id(it.archivo.key),nombre:it.archivo.nombre,mime:it.archivo.mime,tam:it.archivo.tam};
  return n;
}
const llaves=it=>[...(it.fotos||[]),...(it.pasos||[]).flatMap(p=>p.fotos||[]),...(it.archivo?[it.archivo.key]:[])];

let enviando=false,espera=0,fallos=0;
async function subir(blob){
  let r;try{r=await fetch('/api/blob',{method:'POST',credentials:'same-origin',headers:{'Content-Type':blob.type||'application/octet-stream'},body:blob})}
  catch(x){const e=new Error('Sin conexión');e.offline=true;throw e}
  let d={};try{d=await r.json()}catch(e){}
  if(!r.ok){const e=new Error(d.error||('Error '+r.status));e.status=r.status;throw e}
  return d.id;
}
async function yaEsta(it){
  const {d}=await J('/api/db?cols=config');const n=((d.config||{}).notas||{})[it.id];
  return !!n&&n.usr===it.usr&&n.ts===it.ts;
}
async function enviarUno(it){
  it.subidas=it.subidas||{};
  for(const k of llaves(it)){
    if(it.subidas[k])continue;
    const b=await leerBlob(k);
    if(!b)throw Object.assign(new Error('Falta una foto o archivo en este teléfono'),{status:410});
    it.subidas[k]=await subir(b);
    await IDB.put('items',it); // si se corta aquí, al reintentar no se vuelve a subir
  }
  const n=notaServidor(it);
  try{await post('/api/db',{op:'update',path:'config/notas',data:{[n.id]:n},previos:{[n.id]:null}})}
  catch(e){if(e.status!==409||!await yaEsta(it))throw e}
  it.estado='enviado';it.enviado=new Date().toISOString();delete it.error;
  await IDB.put('items',it);
  for(const k of llaves(it))await IDB.del('blobs',k).catch(()=>{});
}
/* un solo envío a la vez: dos llamadas seguidas (volvió la red y se abrió la app) esperan a la misma */
let enCurso=null;
function sincronizar(manual){
  if(enCurso)return enCurso;
  enCurso=sincronizar1(manual).finally(()=>{enCurso=null});
  return enCurso;
}
async function sincronizar1(manual){
  if(!manual&&Date.now()<espera)return;
  if(!navigator.onLine){pintarRed();if(manual)toast('Sin conexión: se enviará cuando vuelva la red');return}
  if(!VERIFICADA){try{await cargarSesion()}catch(e){}if(!VERIFICADA){pintarRed();if(manual)toast(ME?'No se pudo confirmar tu sesión con el servidor':'Inicia sesión para enviar');return}}
  if(!escribe())return;
  const L=pendientes().filter(it=>it.estado!=='bloqueado'||manual).reverse(); // el más antiguo primero
  if(!L.length){pintarRed();return}
  enviando=true;pintarRed();
  let ok=0,error=null;
  try{
    for(const it of L){
      try{await enviarUno(it);ok++;pintarLista()}
      catch(e){
        if(e.offline||e.status>=500||e.status===429){error=e;break}
        if(e.status===401){VERIFICADA=false;error=e;break}
        // problema de este registro (permiso, tamaño, archivo perdido): queda marcado y se sigue con el resto
        it.estado='bloqueado';it.error=e.message;await IDB.put('items',it);
      }
    }
  }finally{enviando=false}
  await cargarItems();
  if(error){fallos++;espera=Date.now()+Math.min(120e3,10e3*2**Math.min(fallos-1,4))}else{fallos=0;espera=0}
  if(ok)toast(ok===1?'Se envió 1 registro: ya está en el PC para ordenar':`Se enviaron ${ok} registros: ya están en el PC para ordenar`);
  else if(manual&&error)toast(error.status===401?'Tu sesión venció: vuelve a entrar para enviar':'No se pudo enviar ahora. Se reintentará solo.');
  limpiarHistorial();pintarRed();pintarLista();
}
async function limpiarHistorial(){
  const env=ITEMS.filter(it=>it.estado==='enviado');
  for(const it of env.slice(80))await IDB.del('items',it.id).catch(()=>{});
}
/* lo que pasó en el PC con lo enviado (clasificado o descartado), para cerrar el ciclo */
let SRV={},tSrv=0;
async function estadoEnPC(){
  if(!VERIFICADA||!navigator.onLine||Date.now()-tSrv<60e3||!mios().some(it=>it.estado==='enviado'))return;
  tSrv=Date.now();
  try{const {d}=await J('/api/db?cols=config');SRV=(d.config||{}).notas||{};pintarLista()}catch(e){}
}

/* ---------- interfaz ---------- */
let tT=null;
function toast(t){const el=$('#mv-toast');el.textContent=t;el.classList.add('on');clearTimeout(tT);tT=setTimeout(()=>el.classList.remove('on'),4200)}
function pintarRed(){
  const b=$('#mv-red');if(!b)return;
  const n=ME?pendientes().length:0;
  let t,c;
  if(enviando){t='Enviando…';c='env'}
  else if(!navigator.onLine){t=n?`Sin red · ${n} por enviar`:'Sin red';c='off'}
  else if(ME&&!VERIFICADA&&n){t=`${n} por enviar · entrar`;c='off'}
  else if(n){t=`${n} por enviar`;c='pen'}
  else{t=ME?'Todo enviado':'';c='ok'}
  b.textContent=t;b.className='mv-red '+c;
  b.setAttribute('aria-label',t+(n?'. Toca para enviar ahora':''));
}
const ICONO={
  foto:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>',
  nota:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h10l4 4v12H5z"/><path d="M8 11h8M8 15h8M8 7h5"/></svg>',
  proceso:'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="6" cy="6" r="2.2"/><circle cx="6" cy="18" r="2.2"/><path d="M6 8.2v7.6M10 6h10M10 18h10M10 12h7"/></svg>',
  archivo:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 12.5 14 6.5a3 3 0 0 1 4.2 4.2l-7.8 7.8a5 5 0 0 1-7-7L11 4"/></svg>'
};
const NOMBRE={foto:'Foto',nota:'Nota',proceso:'Proceso',archivo:'Archivo'};
const fdt=ts=>{const t=Date.parse(ts);return isFinite(t)?new Date(t).toLocaleString('es-CL',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}):''};
const tam=b=>b>1e6?(b/1e6).toFixed(1)+' MB':Math.max(1,Math.round(b/1e3))+' KB';

function titulo(it){
  if(it.tipo==='proceso')return it.titulo||'Proceso sin nombre';
  if(it.tipo==='archivo')return it.archivo?it.archivo.nombre:'Archivo';
  return(it.texto||'').split('\n')[0]||(it.fotos&&it.fotos.length>1?it.fotos.length+' fotos':'Foto');
}
function chip(it){
  if(it.estado==='bloqueado')return`<span class="mv-chip err">No se pudo enviar</span>`;
  if(it.estado!=='enviado')return`<span class="mv-chip pen">En el teléfono</span>`;
  const s=SRV[it.id];
  if(s&&s.estado==='convertida')return`<span class="mv-chip ok">Ordenado en el PC</span>`;
  if(s&&s.estado==='descartada')return`<span class="mv-chip">Descartado en el PC</span>`;
  return`<span class="mv-chip env">Enviado · por ordenar</span>`;
}
function miniDe(it){const k=llaves(it).find(k=>it.mini&&it.mini[k]);return k?`<img src="${h(it.mini[k])}" alt="">`:`<span class="mv-ic">${ICONO[it.tipo]||ICONO.nota}</span>`}
function itemLi(it){
  const sub=it.tipo==='proceso'?`${it.pasos.length} ${it.pasos.length===1?'paso':'pasos'}`:it.tipo==='archivo'&&it.archivo?tam(it.archivo.tam):'';
  return`<li><a href="#/ver/${h(it.id)}" class="mv-it">${miniDe(it)}<span class="mv-it-t"><b>${h(titulo(it))}</b><span>${NOMBRE[it.tipo]||''}${sub?' · '+h(sub):''} · ${h(fdt(it.ts))}</span>${chip(it)}</span></a></li>`;
}
function pintarLista(){const el=$('#mv-lista');if(el)el.innerHTML=listaHTML();pintarRed()}
function listaHTML(){
  const L=mios().slice(0,30);
  if(!L.length)return'<p class="mv-vacio">Todavía no anotas nada desde este teléfono. Lo que guardes aparecerá aquí y en el PC, en «Por clasificar».</p>';
  return`<ul class="mv-items">${L.map(itemLi).join('')}</ul>`;
}

/* ---------- pantallas ---------- */
function vLogin(msg){
  app.innerHTML=`<section class="mv-card mv-login"><img src="/icons/icon-192.png" alt="" width="72" height="72">
  <h1>Entrar a Terreno</h1><p class="mv-mut">Usa el mismo usuario y contraseña que en el PC.</p>
  <form id="mv-lf" autocomplete="on">
    <label for="mv-u">Usuario</label><input id="mv-u" name="username" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" required>
    <label for="mv-p">Contraseña</label><input id="mv-p" name="password" type="password" autocomplete="current-password" required>
    <p id="mv-lerr" class="mv-err" role="alert">${h(msg||'')}</p>
    <button class="mv-btn p" type="submit">Entrar</button>
  </form>
  ${navigator.onLine?'':'<p class="mv-aviso">Sin conexión: para entrar la primera vez necesitas red.</p>'}</section>`;
  $('#mv-lf').onsubmit=async e=>{
    e.preventDefault();const b=e.target.querySelector('button');b.disabled=true;$('#mv-lerr').textContent='';
    try{await post('/api/auth',{action:'login',name:$('#mv-u').value.trim(),password:$('#mv-p').value,remember:true});await iniciar()}
    catch(x){$('#mv-lerr').textContent=x.offline?'Sin conexión. Inténtalo cuando tengas red.':x.message;b.disabled=false}
  };
}
function vInicio(){
  const c=ctxGuardado(),aj=ajenos().length;
  const emp=(BRAND&&BRAND.nombre)||(ME.empresa&&ME.empresa.nombre)||'';
  app.innerHTML=`
  <p class="mv-hola">Hola, <b>${h(ME.name)}</b>${emp?` · ${h(emp)}`:''}</p>
  ${B&&tieneAlgo(B)?`<div class="mv-card mv-sigue" role="note"><p><b>Tienes ${B.tipo==='proceso'?'un proceso':'un registro'} sin terminar</b>${B.tipo==='proceso'&&B.titulo?': '+h(B.titulo):''}</p><div class="mv-fila"><a class="mv-btn p" href="#/${B.tipo}">Continuar</a><button class="mv-btn" data-a="descartarB">Descartar</button></div></div>`:''}
  <button class="mv-ctx" data-a="ctx"><span>Etapa o máquina</span><b>${h(ctxTexto(c)||'Por clasificar')}</b><em>${ctxTexto(c)?'Cambiar':'Elegir'}</em></button>
  <h1 class="mv-pregunta">¿Qué quieres registrar?</h1>
  <div class="mv-acciones">
    <button class="mv-acc foto" data-a="foto">${ICONO.foto}<b>Foto</b><span>Sacar con la cámara</span></button>
    <a class="mv-acc nota" href="#/nota" data-a="nueva" data-t="nota">${ICONO.nota}<b>Nota</b><span>Escribir o dictar</span></a>
    <a class="mv-acc proceso" href="#/proceso" data-a="nueva" data-t="proceso">${ICONO.proceso}<b>Proceso</b><span>Paso a paso, con fotos</span></a>
    <button class="mv-acc archivo" data-a="archivo">${ICONO.archivo}<b>Archivo</b><span>PDF, Word, Excel</span></button>
  </div>
  <button class="mv-galeria" data-a="galeria"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="m3 17 5-5 4 4 4-5 5 6"/><circle cx="10" cy="8" r="1.5"/></svg>Elegir fotos de la galería</button>
  <h2 class="mv-h2">Lo último que anotaste</h2>
  <div id="mv-lista">${listaHTML()}</div>
  ${aj?`<p class="mv-aviso">${aj} ${aj===1?'registro es':'registros son'} de otra persona que usó este teléfono. Se enviarán cuando esa persona vuelva a entrar.</p>`:''}
  <div class="mv-pie">
    <a href="/" class="mv-link">Abrir Kairoth completo</a>
    ${INSTALAR?'<button class="mv-link" data-a="instalar">Instalar en el teléfono</button>':esIOS()&&!standalone()?'<p class="mv-mut mv-sm">Para instalarla en el iPhone: botón Compartir → «Agregar a inicio».</p>':''}
    <button class="mv-link" data-a="salir">Cerrar sesión</button>
  </div>`;
  estadoEnPC();
}
function vSinPermiso(){
  app.innerHTML=`<section class="mv-card"><h1>Hola, ${h(ME.name)}</h1>
  ${ME.cambiar?'<p>Antes de anotar debes crear tu propia contraseña. Hazlo en Kairoth completo (menú de tu usuario) y vuelve aquí.</p>':'<p>Tu usuario es de <b>solo consulta</b>: no puede agregar fotos, notas ni archivos. Pide al supervisor el permiso de creador de documentos.</p>'}
  <div class="mv-fila"><a class="mv-btn p" href="/">Abrir Kairoth completo</a><button class="mv-btn" data-a="salir">Cerrar sesión</button></div></section>`;
}

function cabecera(t,extra){return`<div class="mv-cab"><a href="#/" class="mv-volver" aria-label="Volver al inicio">‹</a><h1>${t}</h1>${extra||''}</div>`}
function fotosHTML(lista,donde){
  return`<div class="mv-fotos">${lista.map((k,i)=>`<figure><img src="${h(B.mini[k]||'')}" alt="Foto ${i+1}"><button class="mv-qf" data-a="quitarFoto" data-k="${h(k)}" data-d="${h(donde)}" aria-label="Quitar la foto ${i+1}">×</button></figure>`).join('')}
  ${lista.length<MAX_FOTOS?`<button class="mv-mas" data-a="foto" data-d="${h(donde)}" aria-label="Agregar foto">${ICONO.foto}<span>${lista.length?'Otra':'Foto'}</span></button>`:''}</div>`;
}
function ctxSelect(){
  const c=B.ctx||{};
  return`<details class="mv-det"${c.etapa||c.maquina?' open':''}><summary>¿De qué etapa o máquina es? <span class="mv-mut">${h(ctxTexto(c)||'Opcional')}</span></summary>
  <label for="mv-et">Etapa</label><select id="mv-et" data-f="etapa"><option value="">Sin etapa</option>${CAT.etapas.map(e=>`<option value="${h(e.id)}"${e.id===c.etapa?' selected':''}>${h(e.id+(e.nombre?' · '+e.nombre:''))}</option>`).join('')}</select>
  ${CAT.maquinas.length?`<label for="mv-mq">Máquina</label><select id="mv-mq" data-f="maquina"><option value="">Sin máquina</option>${CAT.maquinas.map(m=>`<option value="${h(m.id)}"${m.id===c.maquina?' selected':''}>${h(m.nombre)}</option>`).join('')}</select>`:''}
  </details>`;
}
const pistaDictar='<p class="mv-mut mv-sm">Puedes dictar con el micrófono del teclado.</p>';

function vNota(){
  if(!B||B.tipo!=='nota')nuevoB('nota');
  app.innerHTML=`${cabecera('Nota')}
  <label for="mv-tx" class="mv-lbl">¿Qué viste o qué hay que revisar?</label>
  <textarea id="mv-tx" data-f="texto" rows="7" maxlength="${LIM_NOTA}" placeholder="Ej.: el operador abre primero la válvula de vapor y después la de agua">${h(B.texto)}</textarea>
  <div class="mv-cuenta"><span id="mv-cn">${B.texto.length}</span> de ${LIM_NOTA}</div>${pistaDictar}
  <h2 class="mv-h3">Fotos (opcional)</h2>${fotosHTML(B.fotos,'b')}
  ${ctxSelect()}
  <div class="mv-barra"><button class="mv-btn" data-a="cancelar">Descartar</button><button class="mv-btn p" data-a="guardar">Guardar</button></div>`;
  if(!B.texto)setTimeout(()=>{const t=$('#mv-tx');if(t)t.focus()},80);
}
function vFoto(){
  if(!B||B.tipo!=='foto'){
    app.innerHTML=`${cabecera('Foto')}<div class="mv-grande"><button class="mv-acc foto solo" data-a="foto">${ICONO.foto}<b>Sacar foto</b><span>Se abre la cámara</span></button>
    <button class="mv-link" data-a="galeria">Elegir de la galería</button></div>`;return;
  }
  app.innerHTML=`${cabecera(B.fotos.length>1?B.fotos.length+' fotos':'Foto')}
  ${fotosHTML(B.fotos,'b')}
  <label for="mv-tx" class="mv-lbl">¿Qué muestra? (opcional)</label>
  <textarea id="mv-tx" data-f="texto" rows="3" maxlength="${LIM_NOTA}" placeholder="Ej.: placa del pasteurizador, alarma de temperatura">${h(B.texto)}</textarea>${pistaDictar}
  ${ctxSelect()}
  <div class="mv-barra"><button class="mv-btn" data-a="cancelar">Descartar</button><button class="mv-btn p" data-a="guardar">Guardar</button></div>`;
}
function vArchivo(){
  if(!B||B.tipo!=='archivo')nuevoB('archivo');
  const a=B.archivo;
  app.innerHTML=`${cabecera('Archivo')}
  ${a?`<div class="mv-card mv-arch">${ICONO.archivo}<div><b>${h(a.nombre)}</b><span class="mv-mut">${h(tam(a.tam))}</span></div><button class="mv-btn" data-a="archivo">Cambiar</button></div>`
    :`<div class="mv-grande"><button class="mv-acc archivo solo" data-a="archivo">${ICONO.archivo}<b>Elegir archivo</b><span>PDF, Word, Excel, CSV o texto · hasta 4 MB</span></button></div>`}
  <label for="mv-tx" class="mv-lbl">¿Qué es? (opcional)</label>
  <textarea id="mv-tx" data-f="texto" rows="3" maxlength="${LIM_NOTA}" placeholder="Ej.: manual del fabricante de la envasadora">${h(B.texto)}</textarea>
  ${ctxSelect()}
  <div class="mv-barra"><button class="mv-btn" data-a="cancelar">Descartar</button><button class="mv-btn p" data-a="guardar"${a?'':' disabled'}>Guardar</button></div>`;
}
function pasoHTML(p,i,n){
  return`<li class="mv-paso" data-p="${h(p.id)}"><div class="mv-paso-c"><span class="mv-num">${i+1}</span><b>Paso ${i+1}</b>
    <span class="mv-paso-b"><button data-a="subir" data-p="${h(p.id)}" aria-label="Subir el paso ${i+1}"${i===0?' disabled':''}>↑</button><button data-a="bajar" data-p="${h(p.id)}" aria-label="Bajar el paso ${i+1}"${i===n-1?' disabled':''}>↓</button><button data-a="quitarPaso" data-p="${h(p.id)}" aria-label="Quitar el paso ${i+1}">✕</button></span></div>
    <textarea data-f="paso" data-p="${h(p.id)}" rows="2" maxlength="${LIM_PASO}" aria-label="Qué se hace en el paso ${i+1}" placeholder="¿Qué se hace?">${h(p.texto)}</textarea>
    ${fotosHTML(p.fotos,p.id)}</li>`;
}
function vProceso(){
  if(!B||B.tipo!=='proceso')nuevoB('proceso');
  app.innerHTML=`${cabecera('Proceso')}
  <label for="mv-ti" class="mv-lbl">¿Qué proceso estás registrando?</label>
  <input id="mv-ti" data-f="titulo" maxlength="140" value="${h(B.titulo)}" placeholder="Ej.: Recepción de leche" enterkeyhint="next">
  ${ctxSelect()}
  <p class="mv-mut mv-sm">Anota cada paso en el orden en que se hace. Una foto por paso basta; la primera es la que irá al procedimiento. Se guarda solo mientras escribes.</p>
  <ol class="mv-pasos" id="mv-pasos">${B.pasos.map((p,i)=>pasoHTML(p,i,B.pasos.length)).join('')}</ol>
  <button class="mv-btn mv-ancho" data-a="paso">+ Agregar paso</button>
  <details class="mv-det"${B.texto?' open':''}><summary>Notas generales <span class="mv-mut">Opcional</span></summary>
  <textarea data-f="texto" rows="3" maxlength="${LIM_NOTA}" aria-label="Notas generales del proceso" placeholder="Ej.: se hace dos veces por turno; falta confirmar la temperatura">${h(B.texto)}</textarea></details>
  <div class="mv-barra"><button class="mv-btn" data-a="cancelar">Descartar</button><button class="mv-btn p" data-a="guardar">Guardar proceso</button></div>`;
  if(!B.titulo)setTimeout(()=>{const t=$('#mv-ti');if(t)t.focus()},80);
}
async function vVer(id){
  const it=ITEMS.find(x=>x.id===id&&mio(x));
  if(!it){app.innerHTML=`${cabecera('Registro')}<p class="mv-vacio">No se encontró este registro en el teléfono.</p>`;return}
  const s=SRV[it.id],donde=s&&s.uso&&s.uso.codigo?` (${s.uso.tipo==='paso'?'pasos de':s.uso.tipo==='evidencia'?'evidencia de':'pregunta en'} ${h(s.uso.codigo)})`:'';
  const fotos=k=>it.mini&&it.mini[k]?`<img src="${h(it.mini[k])}" alt="">`:'';
  app.innerHTML=`${cabecera(NOMBRE[it.tipo]||'Registro')}
  <div class="mv-card"><p class="mv-mut mv-sm">${h(fdt(it.ts))}${ctxTexto(it.ctx)?' · '+h(ctxTexto(it.ctx)):''}</p>${chip(it)}${s&&s.estado==='convertida'?`<span class="mv-mut mv-sm">${donde}</span>`:''}
  ${it.estado==='bloqueado'?`<p class="mv-err">${h(it.error||'')}</p>`:''}
  ${it.tipo==='proceso'?`<h2 class="mv-h3">${h(it.titulo)}</h2><ol class="mv-ver-pasos">${it.pasos.map(p=>`<li><p>${h(p.texto)||'<i>Solo foto</i>'}</p><div class="mv-fotos ver">${(p.fotos||[]).map(fotos).join('')}</div></li>`).join('')}</ol>`:''}
  ${it.tipo==='archivo'&&it.archivo?`<p><b>${h(it.archivo.nombre)}</b> · ${h(tam(it.archivo.tam))}</p>`:''}
  ${it.texto?`<p class="mv-pre">${h(it.texto)}</p>`:''}
  ${(it.fotos||[]).length?`<div class="mv-fotos ver">${it.fotos.map(fotos).join('')}</div>`:''}</div>
  <div class="mv-fila">${it.estado==='enviado'?'':`<button class="mv-btn p" data-a="reenviar">Enviar ahora</button><button class="mv-btn x" data-a="borrarItem" data-id="${h(it.id)}">Borrar del teléfono</button>`}</div>
  ${it.estado==='enviado'?'<p class="mv-mut mv-sm">Ya está en el servidor. Ordénalo en el PC: Kairoth → Bandeja → «Por clasificar».</p>':''}`;
}
function vContexto(){
  const c=ctxGuardado();
  app.innerHTML=`${cabecera('Anotando para')}
  <p class="mv-mut">Lo que anotes desde ahora quedará marcado con esta etapa o máquina. Puedes cambiarlo en cada registro.</p>
  <label for="mv-cet" class="mv-lbl">Etapa</label><select id="mv-cet"><option value="">Sin etapa</option>${CAT.etapas.map(e=>`<option value="${h(e.id)}"${e.id===c.etapa?' selected':''}>${h(e.id+(e.nombre?' · '+e.nombre:''))}</option>`).join('')}</select>
  <label for="mv-cmq" class="mv-lbl">Máquina</label><select id="mv-cmq"><option value="">Sin máquina</option>${CAT.maquinas.map(m=>`<option value="${h(m.id)}"${m.id===c.maquina?' selected':''}>${h(m.nombre)}</option>`).join('')}</select>
  ${CAT.etapas.length||CAT.maquinas.length?'':'<p class="mv-aviso">Todavía no hay etapas ni máquinas descargadas. Con conexión se cargan solas.</p>'}
  <div class="mv-barra"><a class="mv-btn" href="#/">Cancelar</a><button class="mv-btn p" data-a="ctxOk">Listo</button></div>`;
}

function ruta(){
  const r=location.hash.replace(/^#\/?/,'');
  if(!ME)return vLogin();
  if(!escribe())return vSinPermiso();
  if(r==='nota')return vNota();
  if(r==='foto')return vFoto();
  if(r==='proceso')return vProceso();
  if(r==='archivo')return vArchivo();
  if(r==='contexto')return vContexto();
  if(r.startsWith('ver/'))return vVer(decodeURIComponent(r.slice(4)));
  return vInicio();
}
function pintar(){ruta();pintarRed();app.focus({preventScroll:true});scrollTo(0,0)}

/* ---------- acciones ---------- */
let destinoFoto='b';
function pedirFoto(donde,galeria){destinoFoto=donde||'b';const i=$(galeria?'#mv-gal':'#mv-cam');i.value='';i.click()}
async function fotosElegidas(files){
  if(!files||!files.length)return;
  const L=[...files];
  if(!B){nuevoB('foto')}
  const lista=destinoFoto==='b'?B.fotos:(B.pasos.find(p=>p.id===destinoFoto)||{}).fotos;
  if(!lista)return;
  const libres=MAX_FOTOS-lista.length;
  if(libres<=0){toast(`Máximo ${MAX_FOTOS} fotos por registro`);return}
  toast(L.length>1?'Preparando fotos…':'Preparando foto…');
  let n=0;
  for(const f of L.slice(0,libres)){
    try{const r=await prepararFoto(f);lista.push(r.key);B.mini[r.key]=r.mini;n++}
    catch(e){toast('No se pudo leer una de las fotos. Prueba de nuevo.')}
  }
  if(L.length>libres)toast(`Se agregaron ${n}: el máximo es ${MAX_FOTOS} fotos por registro`);
  else $('#mv-toast').classList.remove('on');
  guardarB();
  const destino='#/'+B.tipo;
  if(location.hash!==destino)location.hash=destino;else conservarScroll(pintar);
}
function conservarScroll(f){const y=scrollY;f();scrollTo(0,y)}
async function archivoElegido(f){
  if(!f)return;
  if(/^image\//.test(f.type)){ // una imagen es una foto: se reduce y se guarda como tal
    if(!B||B.tipo==='archivo'){if(B&&!tieneAlgo(B))await descartarB();if(!B)nuevoB('foto')}
    destinoFoto='b';return fotosElegidas([f]);
  }
  if(f.size>LIM_ARCH){toast(`«${f.name}» pesa ${tam(f.size)}. El máximo es 4 MB: súbelo desde el PC o divídelo.`);return}
  if(!B||B.tipo!=='archivo')nuevoB('archivo');
  if(B.archivo)await IDB.del('blobs',B.archivo.key).catch(()=>{});
  const mime=f.type||({pdf:'application/pdf',doc:'application/msword',docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',csv:'text/csv',txt:'text/plain',md:'text/markdown'}[(f.name.split('.').pop()||'').toLowerCase()])||'application/octet-stream';
  const key=await guardarBlob(new Blob([f],{type:mime}));
  B.archivo={key,nombre:f.name.slice(0,140),mime,tam:f.size};guardarB();
  if(location.hash!=='#/archivo')location.hash='#/archivo';else pintar();
}
async function quitarFoto(k,donde){
  const lista=donde==='b'?B.fotos:(B.pasos.find(p=>p.id===donde)||{}).fotos;if(!lista)return;
  const i=lista.indexOf(k);if(i<0)return;lista.splice(i,1);delete B.mini[k];await IDB.del('blobs',k).catch(()=>{});
  guardarB();conservarScroll(pintar);
}
function validar(){
  if(B.tipo==='nota'&&!B.texto.trim()&&!B.fotos.length)return'Escribe la nota o agrega una foto';
  if(B.tipo==='foto'&&!B.fotos.length)return'Saca o elige al menos una foto';
  if(B.tipo==='archivo'&&!B.archivo)return'Elige el archivo';
  if(B.tipo==='proceso'){
    if(!B.titulo.trim())return'Escribe el nombre del proceso';
    if(!B.pasos.some(p=>p.texto.trim()||p.fotos.length))return'Anota al menos un paso';
  }
  return'';
}
async function guardar(){
  if(!B)return;const err=validar();
  if(err){toast(err);const f=B.tipo==='proceso'&&!B.titulo.trim()?$('#mv-ti'):$('#mv-tx');if(f)f.focus();return}
  const it={id:B.id,tipo:B.tipo,usr:ME.name,emp:miEmp(),ts:new Date().toISOString(),texto:B.texto.trim(),titulo:B.titulo.trim(),ctx:B.ctx||{},
    fotos:B.fotos.slice(),pasos:B.pasos.filter(p=>p.texto.trim()||p.fotos.length).map(p=>({texto:p.texto.trim(),fotos:p.fotos.slice()})),
    archivo:B.archivo,mini:B.mini,estado:'pendiente',subidas:{}};
  try{await IDB.put('items',it)}
  catch(e){toast('No se pudo guardar en el teléfono. Libera espacio y vuelve a intentar.');return}
  if(B.ctx&&(B.ctx.etapa||B.ctx.maquina))ctxFijar(B.ctx);
  B=null;clearTimeout(tB);await IDB.put('meta',null,'borrador').catch(()=>{});
  await cargarItems();
  toast(navigator.onLine?'Guardado. Enviando al servidor…':'Guardado en el teléfono. Se enviará cuando haya red.');
  location.hash='#/';
  sincronizar();
}
async function cancelar(){
  if(B&&tieneAlgo(B)&&!confirm('¿Descartar lo que anotaste? No se puede recuperar.'))return;
  await descartarB();location.hash='#/';
}
function moverPaso(id,d){const i=B.pasos.findIndex(p=>p.id===id),j=i+d;if(i<0||j<0||j>=B.pasos.length)return;[B.pasos[i],B.pasos[j]]=[B.pasos[j],B.pasos[i]];guardarB();conservarScroll(pintar)}
async function quitarPaso(id){
  const p=B.pasos.find(x=>x.id===id);if(!p)return;
  if((p.texto.trim()||p.fotos.length)&&!confirm('¿Quitar este paso?'))return;
  for(const k of p.fotos){delete B.mini[k];await IDB.del('blobs',k).catch(()=>{})}
  B.pasos=B.pasos.filter(x=>x.id!==id);if(!B.pasos.length)B.pasos.push({id:rid(),texto:'',fotos:[]});guardarB();conservarScroll(pintar);
}
function agregarPaso(){
  if(B.pasos.length>=MAX_PASOS){toast(`Máximo ${MAX_PASOS} pasos: guarda este proceso y sigue en otro`);return}
  const p={id:rid(),texto:'',fotos:[]};B.pasos.push(p);guardarB();
  const ol=$('#mv-pasos');
  ol.innerHTML=B.pasos.map((x,i)=>pasoHTML(x,i,B.pasos.length)).join('');
  const t=ol.querySelector(`textarea[data-p="${p.id}"]`);if(t){t.focus();t.scrollIntoView({block:'center'})}
}
async function salir(){
  const n=pendientes().length;
  if(n&&!confirm(`Tienes ${n} ${n===1?'registro':'registros'} sin enviar. Quedarán en este teléfono y se enviarán cuando vuelvas a entrar. ¿Cerrar sesión?`))return;
  try{await post('/api/auth',{action:'logout'})}catch(e){}
  await IDB.put('meta',null,'sesion').catch(()=>{});ME=null;VERIFICADA=false;location.hash='#/';pintar();
}

document.addEventListener('click',async e=>{
  const b=e.target.closest('[data-a]');if(!b)return;
  const a=b.dataset.a;
  if(a==='nueva'){if(B&&B.tipo!==b.dataset.t&&tieneAlgo(B)){e.preventDefault();toast('Termina o descarta primero el registro sin terminar')}else if(B&&B.tipo!==b.dataset.t)await descartarB();return}
  e.preventDefault();
  if(a==='foto'){
    if(!B||!b.dataset.d){if(B&&tieneAlgo(B)&&B.tipo!=='foto'&&!b.dataset.d){toast('Termina o descarta primero el registro sin terminar');return}if(B&&!tieneAlgo(B))await descartarB();if(!B)nuevoB('foto')}
    return pedirFoto(b.dataset.d||'b');
  }
  if(a==='galeria'){if(B&&tieneAlgo(B)&&B.tipo!=='foto'){toast('Termina o descarta primero el registro sin terminar');return}if(B&&!tieneAlgo(B))await descartarB();if(!B)nuevoB('foto');return pedirFoto('b',true)}
  if(a==='archivo'){if(B&&tieneAlgo(B)&&B.tipo!=='archivo'){toast('Termina o descarta primero el registro sin terminar');return}const i=$('#mv-arch');i.value='';return i.click()}
  if(a==='guardar')return guardar();
  if(a==='cancelar')return cancelar();
  if(a==='descartarB'){if(confirm('¿Descartar el registro sin terminar?')){await descartarB();pintar()}return}
  if(a==='quitarFoto')return quitarFoto(b.dataset.k,b.dataset.d);
  if(a==='paso')return agregarPaso();
  if(a==='subir')return moverPaso(b.dataset.p,-1);
  if(a==='bajar')return moverPaso(b.dataset.p,1);
  if(a==='quitarPaso')return quitarPaso(b.dataset.p);
  if(a==='sync'){if(ME&&!VERIFICADA&&navigator.onLine){await cargarSesion().catch(()=>{});if(!ME){pintar();return}}return sincronizar(true)}
  if(a==='reenviar'){const it=ITEMS.find(x=>x.id===location.hash.slice(6));if(it&&it.estado==='bloqueado'){it.estado='pendiente';await IDB.put('items',it)}await sincronizar(true);return pintar()}
  if(a==='borrarItem'){
    const it=ITEMS.find(x=>x.id===b.dataset.id);if(!it||it.estado==='enviado')return;
    if(!confirm('¿Borrar este registro del teléfono? Todavía no se envía, así que se pierde.'))return;
    for(const k of llaves(it))await IDB.del('blobs',k).catch(()=>{});
    await IDB.del('items',it.id);await cargarItems();location.hash='#/';return;
  }
  if(a==='ctx'){location.hash='#/contexto';return}
  if(a==='ctxOk'){ctxFijar({etapa:$('#mv-cet').value,maquina:$('#mv-cmq').value});location.hash='#/';return}
  if(a==='instalar'&&INSTALAR){INSTALAR.prompt();INSTALAR=null;return}
  if(a==='salir')return salir();
  if(a==='recargar')return location.reload();
});
document.addEventListener('input',e=>{
  const t=e.target,f=t.dataset&&t.dataset.f;if(!f||!B)return;
  if(f==='texto'){B.texto=t.value;const c=$('#mv-cn');if(c)c.textContent=t.value.length}
  else if(f==='titulo')B.titulo=t.value;
  else if(f==='paso'){const p=B.pasos.find(x=>x.id===t.dataset.p);if(p)p.texto=t.value}
  guardarB();
});
document.addEventListener('change',e=>{
  const t=e.target;
  if(t.id==='mv-cam'||t.id==='mv-gal')return fotosElegidas(t.files);
  if(t.id==='mv-arch')return archivoElegido(t.files&&t.files[0]);
  const f=t.dataset&&t.dataset.f;
  if(B&&(f==='etapa'||f==='maquina')){
    B.ctx={...(B.ctx||{}),[f]:t.value};
    if(f==='maquina'&&t.value&&!B.ctx.etapa){const m=CAT.maquinas.find(x=>x.id===t.value);if(m&&m.etapa){B.ctx.etapa=m.etapa;const s=$('#mv-et');if(s)s.value=m.etapa}}
    guardarB();
  }
  if(t.id==='mv-cmq'&&t.value&&!$('#mv-cet').value){const m=CAT.maquinas.find(x=>x.id===t.value);if(m&&m.etapa)$('#mv-cet').value=m.etapa}
});
addEventListener('hashchange',pintar);
addEventListener('online',()=>{espera=0;pintarRed();setTimeout(()=>sincronizar(),400)});
addEventListener('offline',pintarRed);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&ME){espera=0;sincronizar()}else if(B)IDB.put('meta',{...B,usr:ME&&ME.name,emp:miEmp()},'borrador').catch(()=>{})});
setInterval(()=>{if(ME&&pendientes().length)sincronizar()},30e3);

let INSTALAR=null;
const esIOS=()=>/iphone|ipad|ipod/i.test(navigator.userAgent);
const standalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();INSTALAR=e;if(location.hash.replace(/^#\/?/,'')==='')pintar()});

async function iniciar(){
  try{await cargarSesion()}
  catch(e){app.innerHTML=`<section class="mv-card"><h1>No se pudo abrir</h1><p>${h(e.message)}</p><button class="mv-btn p" data-a="recargar">Reintentar</button></section>`;return}
  if(ME){await cargarItems();B=await leerB();cargarCatalogo().then(()=>{if(/^#\/(nota|foto|proceso|archivo|contexto)?$/.test(location.hash||'#/')&&!document.activeElement.matches('input,textarea,select'))conservarScroll(pintar)})}
  pintar();
  if(ME)sincronizar();
}
if('serviceWorker'in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});
if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});
if(!('indexedDB'in window)){app.innerHTML='<section class="mv-card"><h1>Navegador sin almacenamiento</h1><p>Este navegador no permite guardar en el teléfono. Abre la app en Chrome o Safari sin modo incógnito.</p></section>'}
else iniciar();
window.KTERRENO={sincronizar,items:()=>ITEMS,borrador:()=>B};
})();
