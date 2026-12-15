/* Capa de conexión: sesión, base de datos (sincronización incremental), copia local sin conexión, fotos y descargas */
(function(){
/* Ajustes de lectura guardados y etiquetas de tablas apiladas en celular (antes era un script en línea; la CSP no lo permite) */
new MutationObserver(()=>{for(const c of document.querySelectorAll('.stack td:not([data-l])')){let i=0,p=c;while(p=p.previousElementSibling)i+=p.colSpan;const t=c.closest('table');c.dataset.l=(t&&t.rows[0]&&t.rows[0].cells[i]&&t.rows[0].cells[i].textContent)||''}}).observe(document,{childList:true,subtree:true});
try{const f=localStorage.getItem('poev.fs'),t=localStorage.getItem('poev.th');if(f)document.documentElement.style.setProperty('--fs',f);if(t)document.documentElement.dataset.theme=t}catch(e){}

const ROLES={admin:'Administrador',aprobador:'Aprobador',editor:'Editor',lector:'Solo lectura'};
const ROLDESC={admin:'Todo, incluida la configuración y los usuarios',aprobador:'Edita y además aprueba o retira documentos',editor:'Crea y edita borradores, tareas y registros',lector:'Solo consulta (operadores en planta)'};
const J=async(url,opt)=>{let r;try{r=await fetch(url,{credentials:'same-origin',...opt})}catch(x){const e=new Error('Sin conexión con el servidor');e.offline=true;throw e}let d=null;try{d=await r.json()}catch(e){}if(!r.ok){const e=new Error((d&&d.error)||('Error '+r.status));e.status=r.status;if(d&&d.conflict)e.conflict=d.conflict;throw e}return d};
const post=(url,b)=>J(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)});
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let ME=null,OFF=false,BRAND=null;

/* ---------- copia local (IndexedDB) para consultar sin conexión ---------- */
const IDB={
  open(){return new Promise((ok,no)=>{if(!window.indexedDB)return no(new Error('sin idb'));const r=indexedDB.open('poev',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})},
  async get(k){try{const d=await this.open();return await new Promise(ok=>{const q=d.transaction('kv').objectStore('kv').get(k);q.onsuccess=()=>ok(q.result);q.onerror=()=>ok(null)})}catch(e){return null}},
  async put(k,v){try{const d=await this.open();await new Promise(ok=>{const t=d.transaction('kv','readwrite');t.objectStore('kv').put(v,k);t.oncomplete=ok;t.onerror=ok})}catch(e){}},
  async clear(){try{const d=await this.open();await new Promise(ok=>{const t=d.transaction('kv','readwrite');t.objectStore('kv').clear();t.oncomplete=ok;t.onerror=ok})}catch(e){}}
};
function net(msg,kind){let n=document.getElementById('netst');if(!msg){if(n)n.remove();return}if(!n){n=document.createElement('div');n.id='netst';n.setAttribute('role','status');document.body.appendChild(n)}n.className=kind||'';n.textContent=msg}

/* ---------- inicio de sesión ---------- */
function loginUI(info){return new Promise(res=>{
  const d=document.createElement('div');d.id='lg';
  const setup=info.setup,B=info.brand||{};
  const marca=B.nombre?`<p class="brand">${esc(B.nombre)}${B.planta?' · '+esc(B.planta):''}</p>`:'';
  d.innerHTML=`<form aria-labelledby="lgt"><div class="logo2" aria-hidden="true">${esc(String(B.nombre||'P').trim().charAt(0).toUpperCase()||'P')}</div>${marca}<h1 id="lgt">${setup?'Crear el administrador':'Manuales POEV'}</h1><p class="lead">${setup?'Es la primera vez que se abre la plataforma. Crea el usuario que administrará todo (después podrás agregar aprobadores, editores y personas de solo lectura).':'Procedimientos, capacitación y control de documentos de la planta. Inicia sesión para continuar.'}</p><label for="lgn">Usuario</label><input id="lgn" name="n" autocomplete="username" required><label for="lgp">Contraseña${setup?' (mínimo 8 caracteres)':''}</label><input id="lgp" name="p" type="password" autocomplete="${setup?'new-password':'current-password'}" required minlength="${setup?8:1}"><div class="er" role="alert" aria-live="assertive"></div><button class="p">${setup?'Crear y entrar':'Entrar'}</button><p class="fine">Acceso solo para personal autorizado. Cada cambio queda registrado con el usuario, la fecha y la hora.</p></form>`;
  document.body.appendChild(d);
  d.querySelector('form').onsubmit=async e=>{e.preventDefault();const f=e.target,bt=f.querySelector('button');bt.disabled=true;try{await post('/api/auth',{action:setup?'setup':'login',name:f.n.value,password:f.p.value});d.remove();res()}catch(x){f.querySelector('.er').textContent=x.message;bt.disabled=false}};
})}

/* cuenta nueva o clave restablecida por el administrador: hay que cambiarla antes de usar la plataforma */
function cambioObligatorio(){return new Promise(res=>{
  const d=document.createElement('div');d.id='lg';
  d.innerHTML=`<form aria-labelledby="cot"><div class="logo2" aria-hidden="true">🔑</div><h1 id="cot">Crea tu contraseña personal</h1><p class="lead">Hola, <b>${esc(ME.name)}</b>. Tu contraseña la puso el administrador: cámbiala por una que solo tú conozcas para poder seguir.</p>
  <label for="ca">Contraseña que te entregaron</label><input id="ca" name="a" type="password" autocomplete="current-password" required>
  <label for="cn">Nueva contraseña</label><input id="cn" name="n" type="password" autocomplete="new-password" minlength="8" required>
  <label for="cr">Repite la nueva contraseña</label><input id="cr" name="r" type="password" autocomplete="new-password" minlength="8" required>
  <p class="fine">Mínimo 8 caracteres. Mejor una frase corta fácil de recordar (por ejemplo, tres palabras y un número). No uses tu nombre de usuario ni claves como 12345678.</p>
  <p class="er" role="alert"></p><button class="p">Guardar y entrar</button> <button type="button" class="x" id="cs">Cerrar sesión</button></form>`;
  document.body.appendChild(d);setTimeout(()=>d.querySelector('#ca').focus(),30);
  d.querySelector('#cs').onclick=salir;
  d.querySelector('form').onsubmit=async e=>{e.preventDefault();const f=e.target,er=f.querySelector('.er'),bt=f.querySelector('button.p');
    if(f.n.value!==f.r.value){er.textContent='Las dos contraseñas nuevas no coinciden';return}
    bt.disabled=true;try{await post('/api/auth',{action:'password',actual:f.a.value,password:f.n.value});d.remove();res()}catch(x){er.textContent=x.message;bt.disabled=false}};
})}

async function salir(){try{await post('/api/auth',{action:'logout'})}catch(e){}await IDB.clear();try{localStorage.removeItem('poev.me')}catch(e){}location.reload()}

function userMenu(){
  const box=document.getElementById('usr');if(!box)return;
  box.innerHTML=`<button id="ub" class="sm" aria-haspopup="dialog" aria-label="Mi cuenta: ${esc(ME.name)}, ${esc(ROLES[ME.role]||ME.role)}">👤 <span class="un">${esc(ME.name)}</span></button>`;
  box.querySelector('#ub').onclick=()=>{
    if(document.querySelector('.um')){document.querySelector('.um').remove();return}
    const m=document.createElement('div');m.className='um';m.setAttribute('role','dialog');m.setAttribute('aria-label','Mi cuenta');
    m.innerHTML=`<b>${esc(ME.name)}</b><span class="mut2">Permiso: ${esc(ROLES[ME.role]||ME.role)}${OFF?' · sin conexión':''}</span>${OFF?'':`<details><summary>Cambiar mi contraseña</summary><label for="op">Contraseña actual</label><input id="op" type="password" autocomplete="current-password"><label for="np">Nueva contraseña (mínimo 8; mejor una frase corta)</label><input id="np" type="password" autocomplete="new-password"><button id="cp" class="sm">Cambiar</button><p class="mut2">Al cambiarla se cierra la sesión en los demás equipos.</p></details>`}<div id="us"></div><button id="lo" class="sm">Cerrar sesión</button>${OFF?'':'<button id="loa" class="sm" title="Si perdiste un equipo o entraste en uno ajeno">Cerrar sesión en mis otros equipos</button>'}<button class="x sm" id="cl">Cerrar este panel</button><div class="er" id="me" role="status"></div>`;
    document.body.appendChild(m);
    const err=t=>m.querySelector('#me').textContent=t||'';
    m.querySelector('#cl').onclick=()=>m.remove();
    m.querySelector('#lo').onclick=salir;
    const la=m.querySelector('#loa');if(la)la.onclick=async()=>{if(!confirm('Se cerrará tu sesión en todos los demás equipos (este queda abierto). ¿Continuar?'))return;try{await post('/api/auth',{action:'logoutAll'});err('Listo: tu sesión quedó abierta solo en este equipo')}catch(e){err(e.message)}};
    const cp=m.querySelector('#cp');if(cp)cp.onclick=async()=>{try{await post('/api/auth',{action:'password',actual:m.querySelector('#op').value,password:m.querySelector('#np').value});err('Contraseña cambiada');m.querySelector('#np').value='';m.querySelector('#op').value=''}catch(e){err(e.message)}};
    if(ME.role==='admin'&&!OFF){
      const us=m.querySelector('#us');
      const opts=sel=>Object.keys(ROLES).map(r=>`<option value="${r}"${r===sel?' selected':''}>${ROLES[r]}</option>`).join('');
      const fd=s=>s?new Date(s).toLocaleDateString('es-CL',{day:'2-digit',month:'short',year:'numeric'}):'nunca';
      const draw=async()=>{const {users}=await post('/api/auth',{action:'list'});
        us.innerHTML='<hr><b>Usuarios</b><p class="mut2">'+Object.keys(ROLES).map(r=>`<b>${ROLES[r]}:</b> ${ROLDESC[r]}`).join('<br>')+'</p>'+users.map(x=>`<div class="r"><span>${esc(x.name)}<br><small class="mut2">último ingreso: ${fd(x.last_login)}${x.cambiar?' · debe cambiar su clave':''}</small></span>${x.name===ME.name?'<small>(tú)</small>':`<span><select data-a="role" data-n="${esc(x.name)}" aria-label="Permiso de ${esc(x.name)}">${opts(x.role)}</select> <button class="sm" data-a="reset" data-n="${esc(x.name)}">Clave</button> <button class="sm x" data-a="delete" data-n="${esc(x.name)}">Borrar</button></span>`}</div>`).join('')+`<label for="nn">Nuevo usuario</label><input id="nn" autocomplete="off"><label for="npw">Contraseña inicial (mínimo 8)</label><input id="npw" type="password" autocomplete="new-password"><label for="nr">Permiso</label><select id="nr">${opts('editor')}</select><label class="ck"><input type="checkbox" id="ncb" checked> Que la cambie al entrar por primera vez <small class="mut2">(desmarcar solo para cuentas compartidas de planta)</small></label><button id="add" class="p sm">Agregar usuario</button><p><a href="#auditoria" id="aud">Ver registro de auditoría →</a></p>`;
        us.querySelector('#add').onclick=async()=>{try{await post('/api/auth',{action:'create',name:us.querySelector('#nn').value,password:us.querySelector('#npw').value,role:us.querySelector('#nr').value,cambiar:us.querySelector('#ncb').checked});err('Usuario creado');draw()}catch(e){err(e.message)}};
        us.querySelector('#aud').onclick=()=>m.remove();
        us.querySelectorAll('select[data-a=role]').forEach(s=>s.onchange=async()=>{try{await post('/api/auth',{action:'role',name:s.dataset.n,role:s.value});err('Permiso de '+s.dataset.n+': '+ROLES[s.value])}catch(e){err(e.message);draw()}});
        us.querySelectorAll('button[data-a]').forEach(b=>b.onclick=async()=>{const a=b.dataset.a;try{if(a==='delete'){if(!confirm('¿Borrar a '+b.dataset.n+'? Su historial queda en la auditoría.'))return;await post('/api/auth',{action:'delete',name:b.dataset.n})}else if(a==='reset'){const p=prompt('Nueva contraseña para '+b.dataset.n+' (mín. 8). Se cerrará su sesión en todos los equipos.');if(!p)return;const cb=confirm('¿Pedirle a '+b.dataset.n+' que la cambie al entrar?\n\nAceptar = sí (recomendado).\nCancelar = no (solo cuentas compartidas de planta).');await post('/api/auth',{action:'reset',name:b.dataset.n,password:p,cambiar:cb})}err('');draw()}catch(e){err(e.message)}})};
      draw().catch(e=>err(e.message));
    }
  };
}

/* ---------- base de datos con sincronización incremental ---------- */
const TOP=['etapas','quesos','poev','personas','capac','fuentes','config','tareas','bitacora'];
const subs=new Map(),CACHE={},VER={};let timer=null,kick=null,T=0,lastFull=0,busy=null,saveT=null,sig={};
TOP.forEach(c=>{CACHE[c]={};VER[c]={}});
const emit=(c,force)=>{const j=JSON.stringify(CACHE[c]);if(force||sig[c]!==j){sig[c]=j;(subs.get(c)||[]).forEach(f=>f.ok(CACHE[c]))}};
const persist=()=>{clearTimeout(saveT);saveT=setTimeout(()=>IDB.put('cache',{t:T,at:Date.now(),user:ME&&ME.name,d:CACHE,v:VER}),800)};
async function sync(force){
  if(busy)return busy;
  busy=(async()=>{
    const full=force==='full'||!T||Date.now()-lastFull>30*60e3;
    const d=await J('/api/db?fmt=2&cols='+TOP.join(',')+(full?'':'&since='+T));
    const touched=new Set();
    for(const c of TOP){
      const ch=(d.d||{})[c]||{},vs=(d.v||{})[c]||{},dl=(d.del||{})[c]||[];
      if(full){CACHE[c]=ch;VER[c]=vs;touched.add(c);continue}
      for(const id in ch){CACHE[c][id]=ch[id];VER[c][id]=vs[id];touched.add(c)}
      for(const id of dl){if(id in CACHE[c]){delete CACHE[c][id];delete VER[c][id];touched.add(c)}}
    }
    T=d.t;if(full)lastFull=Date.now();
    return touched;
  })();
  try{return await busy}finally{busy=null}
}
async function poll(force){
  if(document.hidden&&!force)return;
  try{const touched=await sync(force);
    if(OFF){location.reload();return} // volvió la conexión después de abrir sin red
    net('');
    for(const c of TOP)if(force||touched.has(c))emit(c,force===true);
    if(touched.size)persist();
  }catch(e){
    if(e.status===401){location.reload();return}
    if(e.offline||e.status>=500){net(e.offline?'Sin conexión: mostrando lo último guardado. Los cambios no se pueden guardar hasta que vuelva la red.':'El servidor no responde; reintentando…','off');return}
    subs.forEach(a=>a.forEach(f=>f.err&&f.err(e)));
  }
}
const snap=(o,fc)=>({docs:Object.entries(o).map(([id,v])=>({id,data:()=>v})),empty:!Object.keys(o).length,metadata:{fromCache:!!fc}});
function local(path,op,data){
  const s=String(path).split('/');if(s.length!==2||!CACHE[s[0]])return;const [c,id]=s;
  if(op==='delete')delete CACHE[c][id];else if(op==='update')CACHE[c][id]={...(CACHE[c][id]||{}),...structuredClone(data)};else CACHE[c][id]=structuredClone(data);
  emit(c);
}
const db={
  collection(p){return{
    async get(){const d=await J('/api/db?col='+encodeURIComponent(p));return snap(d[p]||{})},
    onSnapshot(ok,err){const a=subs.get(p)||[];const f={ok:(o,fc)=>ok(snap(o,fc)),err};a.push(f);subs.set(p,a);
      if(OFF)f.ok(CACHE[p]||{});else{if(T&&CACHE[p])f.ok(CACHE[p],true);clearTimeout(kick);kick=setTimeout(()=>poll(true),0)}
      if(!timer){timer=setInterval(()=>poll(false),6000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)poll(false)});addEventListener('online',()=>poll(false))}
      return()=>{a.splice(a.indexOf(f),1)}}
  }},
  /* set(data,{base,force}): base = versión que se abrió para editar; si otro guardó después, el servidor responde 409 */
  doc(path){const w=async(op,data,o)=>{
      if(OFF){const e=new Error('Sin conexión: no se puede guardar ahora');e.offline=true;throw e}
      const b={op,path,data};if(o&&o.base!=null)b.base=o.base;if(o&&o.force)b.force=true;if(o&&o.restore)b.restore=true;
      const r=await post('/api/db',b);
      const s=String(path).split('/');if(s.length===2&&VER[s[0]]){if(op==='delete')delete VER[s[0]][s[1]];else if(r&&r.v)VER[s[0]][s[1]]=r.v}
      local(path,op,data);poll('w');return r};
    return{set:(d,o)=>w('set',d,o),update:d=>w('update',d),delete:()=>w('delete')}},
  ver(path){const s=String(path).split('/');return s.length===2&&VER[s[0]]?VER[s[0]][s[1]]||0:0},
  get offline(){return OFF}
};
const assets={async upload(blob){if(OFF)throw new Error('Sin conexión: no se pueden subir fotos ahora');const r=await fetch('/api/blob',{method:'POST',credentials:'same-origin',headers:{'Content-Type':blob.type||'image/jpeg'},body:blob});let d={};try{d=await r.json()}catch(e){}if(!r.ok)throw new Error(d.error||'Error al subir');return{id:d.id}},
  async restore(id,blob){const r=await fetch('/api/blob?id='+encodeURIComponent(id),{method:'POST',credentials:'same-origin',headers:{'Content-Type':blob.type||'application/octet-stream'},body:blob});let d={};try{d=await r.json()}catch(e){}if(!r.ok)throw new Error(d.error||'Error al restaurar '+id);return d}};
const dl={async save({filename,data}){const b=data instanceof Blob?data:new Blob([data],{type:/\.html$/.test(filename)?'text/html':/\.json$/.test(filename)?'application/json':/\.csv$/.test(filename)?'text/csv':'text/plain'});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=filename;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},2000)}};
const audit={async doc(path,limit){return (await J('/api/audit?doc='+encodeURIComponent(path)+'&limit='+(limit||50))).rows},
  async list(q){const p=new URLSearchParams();for(const k in q||{})if(q[k]!=null&&q[k]!=='')p.set(k,q[k]);return J('/api/audit?'+p)}};

/* Arranque: con red valida la sesión; sin red abre la última copia guardada en este equipo (solo consulta) */
async function arranque(){
  let info;
  try{info=await J('/api/auth')}
  catch(e){
    if(!e.offline)throw e;
    let me=null;try{me=JSON.parse(localStorage.getItem('poev.me')||'null')}catch(x){}
    const c=await IDB.get('cache');
    if(!me||!c||c.user!==me.name)throw new Error('Sin conexión y sin copia guardada en este equipo. Conéctate a internet para entrar.');
    ME=me;OFF=true;T=c.t;for(const k of TOP){CACHE[k]=(c.d||{})[k]||{};VER[k]=(c.v||{})[k]||{}}
    net('Sin conexión: estás viendo la copia guardada el '+new Date(c.at).toLocaleString('es-CL')+'. Solo consulta.','off');
    addEventListener('online',()=>location.reload());userMenu();return;
  }
  BRAND=info.brand;
  if(!info.user){await IDB.clear();await loginUI(info);info=await J('/api/auth')}
  ME=info.user;
  if(ME.cambiar){await cambioObligatorio();info=await J('/api/auth');ME=info.user}
  try{localStorage.setItem('poev.me',JSON.stringify(ME))}catch(e){}
  const c=await IDB.get('cache');
  if(c&&c.user===ME.name&&c.t){T=c.t;lastFull=Date.now()-25*60e3;for(const k of TOP){CACHE[k]=(c.d||{})[k]||{};VER[k]=(c.v||{})[k]||{}}}else if(c)await IDB.clear();
  userMenu();
}
let ready=null;
window.claude={async use(n){
  if(!ready)ready=arranque();
  try{await ready}catch(e){const m=document.getElementById('main');if(m)m.innerHTML='<div class="card"><h2>No se pudo abrir la plataforma</h2><p>'+esc(e.message)+'</p><p><button class="p">Reintentar</button></p></div>';const b=m&&m.querySelector('button');if(b)b.addEventListener('click',()=>location.reload());throw e}
  if(n==='db')return db;
  if(n==='assets')return ME.role==='lector'||OFF?null:assets;
  if(n==='downloads')return dl;
  if(n==='audit')return OFF?null:audit;
  if(n==='user')return{can:async()=>ME.role!=='lector'&&!OFF,canEdit:async()=>ME.role==='admin'&&!OFF,canApprove:()=>(ME.role==='admin'||ME.role==='aprobador')&&!OFF,me:()=>({...ME}),roles:ROLES,offline:()=>OFF,brand:()=>BRAND};
  return null;
}};
fetch('/styles.css').then(r=>r.text()).then(t=>{window.CSSTXT=t}).catch(()=>{});
/* versión nueva: el service worker se actualiza solo; se avisa para recargar (útil en tablets que quedan abiertas todo el turno) */
const APPV='2026.12';
if('serviceWorker'in navigator)addEventListener('load',()=>{
  const had=!!navigator.serviceWorker.controller;let last=Date.now(),shown=false;
  navigator.serviceWorker.register('/sw.js').then(r=>{const up=()=>{if(Date.now()-last<6e5)return;last=Date.now();r.update().catch(()=>{})};setInterval(up,36e5);document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')up()})}).catch(()=>{});
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(!had||shown)return;shown=true;
    const d=document.createElement('div');d.id='upd';d.setAttribute('role','status');d.innerHTML='<span>Hay una versión nueva de la app.</span><button type="button" class="p">Actualizar</button><button type="button" aria-label="Cerrar aviso">✕</button>';
    d.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.classList.contains('p'))location.reload();else d.remove()});document.body.append(d)});
});
/* errores de la app: se informan al servidor (máx. 5 distintos por carga) para que el administrador los vea en Auditoría */
const ERRS=new Set();
function reportErr(msg,src,stack){try{
  if(!ME||!ME.name||OFF||ERRS.size>=5)return;msg=String(msg||'Error').slice(0,300);if(ERRS.has(msg)||/ResizeObserver|Script error\.?$|AbortError|Failed to fetch|NetworkError|Load failed/i.test(msg))return;ERRS.add(msg);
  fetch('/api/audit',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({error:{msg,src:String(src||'').slice(0,200),stack:String(stack||'').slice(0,1200),ruta:(location.hash||'#inicio').slice(1,80),ver:APPV}})}).catch(()=>{});
}catch(e){}}
addEventListener('error',e=>{if(e&&e.message)reportErr(e.message,(e.filename||'')+':'+(e.lineno||0)+':'+(e.colno||0),e.error&&e.error.stack)});
addEventListener('unhandledrejection',e=>{const r=e&&e.reason;if(r&&(r.status||r.code==='declined'))return;reportErr(r&&r.message||String(r),'promesa',r&&r.stack)});
window.reportErr=reportErr;
})();
