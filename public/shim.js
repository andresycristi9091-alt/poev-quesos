/* Kairoth · capa de conexión: sesión, base de datos (sincronización incremental), copia local sin conexión, fotos y descargas */
(function(){
/* Ajustes de lectura guardados y etiquetas de tablas apiladas en celular (antes era un script en línea; la CSP no lo permite) */
new MutationObserver(()=>{for(const c of document.querySelectorAll('.stack td:not([data-l])')){let i=0,p=c;while(p=p.previousElementSibling)i+=p.colSpan;const t=c.closest('table');c.dataset.l=(t&&t.rows[0]&&t.rows[0].cells[i]&&t.rows[0].cells[i].textContent)||''}}).observe(document,{childList:true,subtree:true});
try{const f=localStorage.getItem('poev.fs'),t=localStorage.getItem('poev.th');if(f)document.documentElement.style.setProperty('--fs',f);if(t)document.documentElement.dataset.theme=t}catch(e){}

const ROLES={supervisor:'Supervisión de práctica',admin:'Supervisor',aprobador:'Aprobador',editor:'Creador de documentos',validador:'Validador / Operador',lector:'Solo lectura'};
const ROLDESC={supervisor:'Solo revisa al autor asignado. Creación propia opcional.',admin:'Supervisa al equipo: ve los tableros y el avance de cada persona, aprueba o devuelve documentos con observaciones, asigna responsables y plazos, evalúa el desempeño y es el único que cambia los datos de la empresa, la configuración y los usuarios',aprobador:'Revisa, aprueba o devuelve documentos con observaciones y sigue el avance del equipo; no cambia la configuración',editor:'Crea y edita sus documentos, procesos y fuentes, corrige lo que observa el supervisor y envía a revisión',validador:'Revisa hallazgos y valida procedimientos',lector:'Solo consulta (operadores en planta)'};
const J=async(url,opt)=>{let r;try{r=await fetch(url,{credentials:'same-origin',...opt})}catch(x){const e=new Error('Sin conexión con el servidor');e.offline=true;throw e}let d=null;try{d=await r.json()}catch(e){}if(!r.ok){const e=new Error((d&&d.error)||('Error '+r.status));e.status=r.status;if(d&&d.conflict)e.conflict=d.conflict;throw e}return d};
const post=(url,b)=>J(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)});
const esc=window.escapeHTML=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let ME=null,OFF=false,BRAND=null;
/* Sesión con que se abrió esta pestaña (empresa:usuario). La cookie es una sola por navegador: si en otra pestaña se entra con otra
   cuenta u otra empresa, el servidor rechaza los pedidos de esta (401) y se recarga con la cuenta actual, en vez de leer o
   guardar datos de una empresa en la otra. Va en TODO pedido a /api de esta app, también en los fetch directos de otros archivos. */
const sesionId=()=>ME&&ME.empresa&&ME.empresa.id&&ME.name?ME.empresa.id+':'+encodeURIComponent(ME.name):null;
/* ---------- Demostración (fase 2.3) ----------
   Espacio de práctica aislado, solo en esta pestaña: los datos de ejemplo (public/demo.js) viven en la memoria del navegador y
   nada se lee ni se guarda en el servidor. Doble resguardo: (1) los pedidos a /api que escriben o leen datos se responden aquí
   mismo, sin salir del navegador; (2) la sesión de la pestaña pasa a ser «~demostracion:<usuario>», que no corresponde a
   ninguna empresa: si algún pedido saliera, el servidor lo rechazaría (401) en vez de tocar la empresa real.
   No suma registros, aprobaciones, auditoría ni indicadores de la empresa. Se sale con «Volver a mi empresa». */
const DEMO=(()=>{try{return sessionStorage.getItem('kairoth.demo')==='1'}catch(e){return false}})();
window.KDEMO=DEMO;
const DEMO_EMP='~demostracion',DBLOB=new Map();let dseq=0;
const jsonR=(o,st)=>new Response(JSON.stringify(o),{status:st||200,headers:{'Content-Type':'application/json'}});
async function demoApi(u,init){const m=((init&&init.method)||'GET').toUpperCase(),p=u.pathname;
  if(p==='/api/blob'&&m==='POST'){const b=init&&init.body instanceof Blob?init.body:new Blob([init&&init.body||''],{type:'application/octet-stream'});const id='demo-'+(++dseq)+'-'+Math.random().toString(36).slice(2,8);DBLOB.set(id,{b,url:URL.createObjectURL(b)});return jsonR({id})}
  if(p==='/api/blob'&&m==='GET')return jsonR({total:0,usados:0,sinUso:[],archivos:0});
  if(p==='/api/blob'&&m==='DELETE')return jsonR({ok:true,borrados:0});
  if(p==='/api/audit'&&m==='POST')return jsonR({ok:true});
  return jsonR({error:'En la demostración no se lee ni se guarda nada en el servidor'},403)}
{const f0=window.fetch.bind(window);window.fetch=(input,init)=>{try{const sid=sesionId(),u=new URL(typeof input==='string'||input instanceof URL?String(input):input.url,location.href);
  if(DEMO&&u.origin===location.origin){
    if(u.pathname.startsWith('/api/')&&u.pathname!=='/api/auth')return demoApi(u,init);
    if(u.pathname.startsWith('/_blob/')){const id=decodeURIComponent(u.pathname.split('/').pop()),x=DBLOB.get(id);return Promise.resolve(x?new Response(x.b):new Response('',{status:404}))}}
  if(sid&&u.origin===location.origin&&u.pathname.startsWith('/api/')){const h=new Headers((init&&init.headers)||(typeof input!=='string'&&input.headers)||undefined);h.set('X-Kairoth-Sesion',sid);init={...(init||{}),headers:h}}}catch(e){}
  return f0(input,init)}}
/* URL de un archivo: lleva la empresa, así la caché del navegador nunca mezcla archivos de dos empresas */
window.blobUrl=id=>!id?'':DEMO?(DBLOB.has(id)?DBLOB.get(id).url:(window.KDEMO_FOTOS&&KDEMO_FOTOS[id])||''):'/_blob/'+(ME&&ME.empresa&&ME.empresa.id?encodeURIComponent(ME.empresa.id)+'/':'')+encodeURIComponent(id);

/* ---------- copia local (IndexedDB) para consultar sin conexión ---------- */
const IDB={
  open(){return new Promise((ok,no)=>{if(!window.indexedDB)return no(new Error('sin idb'));const r=indexedDB.open('poev',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})},
  async get(k){
    let d;
    try{
      d=await this.open();
      return await new Promise(ok=>{
        const q=d.transaction('kv').objectStore('kv').get(k);
        q.onsuccess=()=>ok(q.result);q.onerror=()=>ok(null);
      });
    }catch{return null}finally{d?.close()}
  },
  async modificar(f){
    let d;
    try{
      d=await this.open();
      return await new Promise(ok=>{
        const t=d.transaction('kv','readwrite');
        t.oncomplete=()=>ok(true);t.onabort=t.onerror=()=>ok(false);
        f(t.objectStore('kv'));
      });
    }catch{return false}finally{d?.close()}
  },
  put(k,v){return this.modificar(store=>store.put(v,k))},
  clear(){return this.modificar(store=>store.clear())}
};
function net(msg,kind){let n=document.getElementById('netst');if(!msg){if(n)n.remove();return}if(!n){n=document.createElement('div');n.id='netst';n.setAttribute('role','status');document.body.appendChild(n)}n.className=kind||'';n.textContent=msg}

/* ---------- contraseñas: ver/ocultar, Bloq Mayús, seguridad y confirmación ---------- */
const EYE_ON='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
const EYE_OFF='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3l18 18"/><path d="M10.6 5.1A10.6 10.6 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4.2M6.6 6.6C3.9 8.3 2 12 2 12s3.6 7 10 7c1.9 0 3.6-.6 5-1.5"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>';
/* f = {id, label, ac (autocomplete), meter, match (id del campo a repetir), gen (botón generar), req, user (id del campo usuario)} */
function pwField(f){
  return `<div class="pwf"><label for="${f.id}">${f.label}</label><div class="pwi"><span class="pwbox"><input id="${f.id}" name="${f.name||f.id}" type="password" ${f.id==='lgp'?'placeholder="Tu contraseña"':''} autocomplete="${f.ac||'current-password'}" autocapitalize="none" autocorrect="off" spellcheck="false"${f.req===false?'':' required'}${f.min?` minlength="${f.min}"`:''}${f.meter?` aria-describedby="${f.id}-m"`:''}${f.match?` data-match="${f.match}" aria-describedby="${f.id}-c"`:''}${f.user?` data-user="${f.user}"`:''}><button type="button" class="eye" data-eye="${f.id}" aria-controls="${f.id}" aria-pressed="false" aria-label="Mostrar contraseña" title="Mostrar contraseña">${EYE_ON}</button></span>${f.gen?`<button type="button" class="gen sm" data-gen="${f.id}" title="Crear una contraseña segura al azar">Generar</button>`:''}</div>${f.meter?`<div class="pwm" id="${f.id}-m" data-meter="${f.id}" aria-live="polite"><span><i></i></span><small></small></div>`:''}${f.match?`<small class="match" id="${f.id}-c" aria-live="polite"></small>`:''}<small class="caps" data-caps="${f.id}" hidden>⇪ Bloq Mayús está activado</small></div>`;
}
const COMUNES=new Set(['12345678','123456789','1234567890','87654321','11111111','00000000','password','password1','contraseña','contrasena','qwertyui','qwerty123','asdfghjk','abcd1234','abc12345','iloveyou','admin123','administrador','12341234','11223344','queso123','kairoth','aether123']);
function fuerza(p,u){
  if(!p)return{l:0,t:''};
  if(p.length<8)return{l:1,t:'Muy corta (mín. 8)'};
  const lo=p.toLowerCase();
  if(COMUNES.has(lo)||/^(.)\1+$/.test(p)||(u&&u.length>2&&lo.includes(u.toLowerCase())))return{l:1,t:'Fácil de adivinar'};
  let s=0;if(p.length>=12)s++;if(p.length>=16)s++;if(/[a-z]/.test(p)&&/[A-Z]/.test(p))s++;if(/\d/.test(p))s++;if(/[^A-Za-z0-9]/.test(p))s++;
  const l=s<=1?1:s===2?2:s===3?3:4;
  return{l,t:['','Débil','Aceptable','Buena','Muy buena'][l]};
}
function genPw(){
  const A='abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789',r=new Uint32Array(12);
  for(;;){crypto.getRandomValues(r);const p=[...r].map(x=>A[x%A.length]).join('').replace(/(.{4})(?=.)/g,'$1-');if(/[a-z]/.test(p)&&/[A-Z]/.test(p)&&/\d/.test(p))return p}
}
function showPw(inp,on){const b=inp.parentElement.querySelector('.eye');inp.type=on?'text':'password';if(b){b.setAttribute('aria-pressed',on?'true':'false');const t=on?'Ocultar contraseña':'Mostrar contraseña';b.setAttribute('aria-label',t);b.title=t;b.innerHTML=on?EYE_OFF:EYE_ON}}
function pwRefresh(root,inp){
  const v=inp.value,m=root.querySelector(`[data-meter="${inp.id}"]`);
  if(m){const un=inp.dataset.user?(root.querySelector('#'+inp.dataset.user)||{}).value:(ME&&ME.name);const f=fuerza(v,un);m.dataset.l=f.l;m.querySelector('small').textContent=f.t}
  root.querySelectorAll('[data-match]').forEach(c=>{const o=root.querySelector('#'+c.dataset.match),out=root.querySelector('#'+c.id+'-c');if(!o||!out)return;
    if(!c.value){out.textContent='';out.className='match';return}const ok=c.value===o.value;out.textContent=ok?'✓ Coinciden':'Las contraseñas no coinciden';out.className='match '+(ok?'si':'no')});
}
function wirePw(root){
  root.addEventListener('click',e=>{
    const b=e.target.closest('[data-eye]');if(b){const i=root.querySelector('#'+b.dataset.eye);if(i){const pos=i.selectionStart;showPw(i,i.type==='password');i.focus();try{i.setSelectionRange(pos,pos)}catch(x){}}return}
    const g=e.target.closest('[data-gen]');if(g){const i=root.querySelector('#'+g.dataset.gen);if(!i)return;i.value=genPw();showPw(i,true);
      root.querySelectorAll(`[data-match="${i.id}"]`).forEach(c=>{c.value=i.value;showPw(c,true)});pwRefresh(root,i);i.focus();i.select()}
  });
  root.addEventListener('input',e=>{const t=e.target;if(t.matches&&t.matches('.pwi input'))pwRefresh(root,root.querySelector('#'+(t.dataset.match||t.id))||t)});
  const caps=e=>{const t=e.target;if(!t.matches||!t.matches('.pwi input')||!e.getModifierState)return;const c=root.querySelector(`[data-caps="${t.id}"]`);if(c)c.hidden=!e.getModifierState('CapsLock')};
  root.addEventListener('keydown',caps);root.addEventListener('keyup',caps);
  root.addEventListener('focusout',e=>{const t=e.target;if(t.matches&&t.matches('.pwi input')){const c=root.querySelector(`[data-caps="${t.id}"]`);if(c)c.hidden=true}});
}
/* el navegador guarda la contraseña en su propio gestor (Chrome, Edge, Safari, Firefox); la app nunca la guarda en el equipo */
async function guardarEnNavegador(id,password){
  try{if(window.PasswordCredential&&navigator.credentials&&navigator.credentials.store)await navigator.credentials.store(new PasswordCredential({id,password,name:id}))}catch(e){}
}

/* ---------- datos de inicio de sesión guardados en este equipo (solo nombres de usuario, nunca contraseñas) ---------- */
const KC='kairoth.cuentas';
const cuentas={
  list(){try{const l=JSON.parse(localStorage.getItem(KC)||'[]');return Array.isArray(l)?l.filter(x=>x&&typeof x.n==='string'):[]}catch(e){return[]}},
  w(l){try{localStorage.setItem(KC,JSON.stringify(l.slice(0,6)))}catch(e){}},
  has(n){return this.list().some(x=>x.n.toLowerCase()===String(n).toLowerCase())},
  save(n,rol){const l=this.list().filter(x=>x.n.toLowerCase()!==n.toLowerCase());l.unshift({n,r:rol||'',t:Date.now()});this.w(l)},
  drop(n){this.w(this.list().filter(x=>x.n.toLowerCase()!==String(n).toLowerCase()))},
  clear(){try{localStorage.removeItem(KC)}catch(e){}}
};
const pref={get(k,d){try{const v=localStorage.getItem('kairoth.'+k);return v==null?d:v==='1'}catch(e){return d}},set(k,v){try{localStorage.setItem('kairoth.'+k,v?'1':'0')}catch(e){}}};
const ini=n=>String(n||'?').trim().split(/[\s._-]+/).filter(Boolean).slice(0,2).map(w=>w[0]).join('').toUpperCase()||'?';
const hace=t=>{if(!t)return'';const d=Math.round((Date.now()-t)/864e5);return d<=0?'hoy':d===1?'ayer':d<30?'hace '+d+' días':new Date(t).toLocaleDateString(Region.idioma(),{timeZone:Region.zona(),day:'numeric',month:'short'})};
const fdt=s=>s?new Date(s).toLocaleString(Region.idioma(),{timeZone:Region.zona(),day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'}):'';

/* ---------- inicio de sesión ---------- */
function marcaAcceso(clave=false){
  return `<div class="lgb">
    <img class="lgv" src="/marca/kairoth-compacto.svg" alt="Kairoth" width="170" height="48">
    <div class="lg-copy">
      <p class="tag2">Procesos claros.<br><em>Equipos preparados.</em></p>
      <p>${clave?'Tu contraseña es tu firma electrónica. Solo tú debes conocerla.':'Documenta cada operación, revisa procedimientos y capacita a tu equipo desde un solo lugar.'}</p>
    </div>
    <img class="lg-art" src="/marca/planta.svg" alt="" width="800" height="462">
  </div>`
}
const LGF=()=>`<div class="foot"><span>© ${new Date().getFullYear()} Kairoth · Un proyecto de <a href="https://aetherp.online" target="_blank" rel="noopener noreferrer">Aether</a></span></div>`;
function loginUI(info){return new Promise(res=>{
  const d=document.createElement('div');d.id='lg';
  const B=info.brand||{};
  const emp=B.nombre?`<p class="eb">${esc(B.nombre)}${B.planta?' · '+esc(B.planta):''}</p>`:'';
  const rec=pref.get('recordar',true),keep=pref.get('mantener',true);
  d.innerHTML=`<div class="lgw">
   ${marcaAcceso()}
   <form aria-labelledby="lgt" novalidate>${emp}<h1 id="lgt">Iniciar sesión</h1><p class="lead">Usa tu cuenta de Kairoth para continuar.</p>
   <div class="saved" id="lgs"></div>
   <label for="lgn">Usuario o correo</label><div class="login-user"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1"/></svg><input id="lgn" placeholder="Tu usuario o correo" name="username" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" required></div>
   ${pwField({id:'lgp',name:'password',label:'Contraseña',ac:'current-password',user:'lgn',min:1})}
   <label class="ckl"><input type="checkbox" id="lgr"${rec?' checked':''}><span>Recordar mi usuario en este equipo</span></label>
   <label class="ckl"><input type="checkbox" id="lgk"${keep?' checked':''}><span>Mantener la sesión iniciada<small>Hasta 30 días. Desmarca ambas opciones si compartes el equipo.</small></span></label>
   <div class="er" role="alert" aria-live="assertive"></div>
   <button class="p" type="submit">Entrar</button>
   <details class="lg-help"><summary>¿Es tu primer ingreso?</summary>
     <p class="fine">Abre el enlace de activación que te entregaron para crear tu contraseña. Si ya tienes una contraseña temporal, ingrésala aquí para cambiarla.</p>
   </details>
   <p class="fine lg-info"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 3 6v6q0 6 9 10 9-4 9-10V6Z"/><path d="m8 12 3 3 5-6"/></svg>Solo para personal autorizado. Cada cambio se registra con tu usuario, la fecha y la hora.</p></form>
   ${LGF()}</div>`;
  document.body.appendChild(d);
  const f=d.querySelector('form'),n=f.querySelector('#lgn'),p=f.querySelector('#lgp'),er=f.querySelector('.er');
  wirePw(f);
  const drawSaved=()=>{const box=f.querySelector('#lgs'),l=cuentas.list();
    box.innerHTML=l.length?`<span class="sh">Cuentas guardadas en este equipo</span>`+l.map(x=>`<div class="sacc${n.value&&n.value.toLowerCase()===x.n.toLowerCase()?' on':''}"><button type="button" class="pick" data-pick="${esc(x.n)}"><span class="av">${esc(ini(x.n))}</span><span>${esc(x.n)}<small>${esc(ROLES[x.r]||'')}${x.r&&x.t?' · ':''}${x.t?'último ingreso '+hace(x.t):''}</small></span></button><button type="button" class="forget" data-forget="${esc(x.n)}" aria-label="Olvidar ${esc(x.n)} en este equipo" title="Olvidar en este equipo">✕</button></div>`).join(''):'';};
  drawSaved();
  const foco=el=>setTimeout(()=>{if(!f.contains(document.activeElement))el.focus()},50); // no quita el foco si la persona (o el gestor de contraseñas) ya está escribiendo
  const l0=cuentas.list();if(l0.length&&pref.get('recordar',true)){n.value=l0[0].n;drawSaved();foco(p)}else foco(n);
  f.addEventListener('click',e=>{const pk=e.target.closest('[data-pick]');if(pk){n.value=pk.dataset.pick;p.value='';drawSaved();p.focus();return}
    const fg=e.target.closest('[data-forget]');if(fg){cuentas.drop(fg.dataset.forget);if(n.value===fg.dataset.forget)n.value='';drawSaved();n.focus()}});
  n.addEventListener('input',()=>{f.querySelectorAll('.sacc').forEach(s=>s.classList.toggle('on',s.querySelector('[data-pick]').dataset.pick.toLowerCase()===n.value.trim().toLowerCase()))});
  f.onsubmit=async e=>{e.preventDefault();er.textContent='';const bt=f.querySelector('button[type=submit]'),name=n.value.trim(),pw=p.value;
    if(!name){er.textContent='Escribe tu usuario o tu correo';n.focus();return}
    if(!pw){er.textContent='Escribe tu contraseña';p.focus();return}
    const rec=f.querySelector('#lgr').checked,keep=f.querySelector('#lgk').checked;
    bt.disabled=true;bt.textContent='Entrando…';
    try{const r=await post('/api/auth',{action:'login',name,password:pw,remember:keep});
      pref.set('recordar',rec);pref.set('mantener',keep);
      const real=(r&&r.name)||name;
      if(rec){cuentas.save(real);await guardarEnNavegador(real,pw)}else cuentas.drop(real);
      d.remove();res()}
    catch(x){er.textContent=x.message;bt.disabled=false;bt.textContent='Entrar';if(x.status===401){p.select();p.focus()}}};
})}

/* ---------- enlace de activación (#activar=CÓDIGO): lo entrega la Supersuite al habilitar una empresa o restablecer un acceso.
   La persona crea su propia contraseña; el código se usa una sola vez y se quita de la barra de direcciones al abrirlo. ---------- */
function tomarEnlace(){const m=/^#activar=([A-Za-z0-9_-]{20,100})$/.exec(location.hash||'');if(!m)return null;try{history.replaceState(null,'',location.pathname+location.search+'#inicio')}catch(e){}return m[1]}
function activarUI(token){return new Promise(async res=>{
  const d=document.createElement('div');d.id='lg';
  d.innerHTML=`<div class="lgw">${marcaAcceso(true)}<form aria-labelledby="act" novalidate><p class="eb">Activar acceso</p><h1 id="act">Comprobando el enlace…</h1></form>${LGF()}</div>`;
  document.body.appendChild(d);
  const f=d.querySelector('form');
  let info;
  try{info=await post('/api/auth',{action:'activar_info',token})}
  catch(x){f.innerHTML=`<p class="eb">Activar acceso</p><h1 id="act">No se pudo usar el enlace</h1><p class="lead">${esc(x.offline?'Sin conexión: conéctate a internet y vuelve a abrir el enlace.':x.message)}</p><button class="p" type="button" id="ir">Ir a iniciar sesión</button>`;
    f.querySelector('#ir').onclick=()=>{d.remove();res(false)};f.querySelector('#ir').focus();return}
  const rec=pref.get('recordar',true),keep=pref.get('mantener',true);
  f.innerHTML=`<p class="eb">${esc(info.empresa)}</p><h1 id="act">Crea tu contraseña</h1><p class="lead">Hola, <b>${esc(info.usuario)}</b>. Con este enlace activas tu acceso a Kairoth. Tu usuario para entrar es <b>${esc(info.usuario)}</b>.</p>
   <input type="text" id="acu" name="username" autocomplete="username" value="${esc(info.usuario)}" hidden>
   ${pwField({id:'acn',label:'Contraseña (mínimo 8)',ac:'new-password',meter:true,gen:true,min:8,user:'acu'})}
   ${pwField({id:'acr',label:'Repite la contraseña',ac:'new-password',match:'acn'})}
   <label class="ckl"><input type="checkbox" id="acg"${rec?' checked':''}><span>Recordar mi usuario en este equipo</span></label>
   <label class="ckl"><input type="checkbox" id="ack"${keep?' checked':''}><span>Mantener la sesión iniciada<small>Hasta 30 días. Desmárcalo en equipos compartidos.</small></span></label>
   <p class="fine">Mejor una frase corta fácil de recordar (por ejemplo, tres palabras y un número). No uses tu nombre de usuario ni claves como 12345678. El enlace sirve una sola vez.</p>
   <div class="er" role="alert" aria-live="assertive"></div>
   <button class="p" type="submit">Activar y entrar</button>`;
  wirePw(f);setTimeout(()=>f.querySelector('#acn').focus(),50);
  const er=f.querySelector('.er');
  f.onsubmit=async e=>{e.preventDefault();er.textContent='';const n=f.querySelector('#acn'),r=f.querySelector('#acr'),bt=f.querySelector('button[type=submit]');
    if(n.value.length<8){er.textContent='La contraseña debe tener al menos 8 caracteres';n.focus();return}
    if(n.value!==r.value){er.textContent='Las contraseñas no coinciden';r.focus();return}
    const g=f.querySelector('#acg').checked,k=f.querySelector('#ack').checked;
    bt.disabled=true;bt.textContent='Activando…';
    try{const x=await post('/api/auth',{action:'activar',token,password:n.value,remember:k});
      pref.set('recordar',g);pref.set('mantener',k);
      const real=(x&&x.name)||info.usuario;if(g){cuentas.save(real);await guardarEnNavegador(real,n.value)}
      d.remove();res(true)}
    catch(x){er.textContent=x.message;bt.disabled=false;bt.textContent='Activar y entrar'}};
})}

/* ---------- invitación a otra empresa (#unirse=CÓDIGO): la entrega el supervisor de esa empresa. Se abre después de iniciar
   sesión con la cuenta de siempre; al aceptar, la persona queda como miembro con el rol de la invitación. ---------- */
function tomarUnirse(){const m=/^#unirse=([A-Za-z0-9_-]{20,100})$/.exec(location.hash||'');if(!m)return null;try{history.replaceState(null,'',location.pathname+location.search+'#inicio')}catch(e){}return m[1]}
function unirseUI(token){return new Promise(async res=>{
  const d=document.createElement('div');d.id='lg';
  d.innerHTML=`<div class="lgw">${marcaAcceso(true)}<form aria-labelledby="unt" novalidate><p class="eb">Invitación</p><h1 id="unt">Comprobando la invitación…</h1></form>${LGF()}</div>`;
  document.body.appendChild(d);
  const f=d.querySelector('form'),fin=v=>{d.remove();res(v)};
  let info;
  try{info=await post('/api/auth',{action:'unirse_info',token})}
  catch(x){f.innerHTML=`<p class="eb">Invitación</p><h1 id="unt">No se pudo usar la invitación</h1><p class="lead">${esc(x.offline?'Sin conexión: conéctate a internet y vuelve a abrir el enlace.':x.message)}</p><button class="p" type="button" id="ir">Seguir a Kairoth</button>`;
    f.querySelector('#ir').onclick=()=>fin(null);f.querySelector('#ir').focus();return}
  f.innerHTML=`<p class="eb">Invitación</p><h1 id="unt">Unirte a ${esc(info.empresa)}</h1><p class="lead">Te invitaron a trabajar en <b>${esc(info.empresa)}</b> como <b>${esc(ROLES[info.rol]||info.rol)}</b>. Entrarás con tu misma cuenta (<b>${esc(info.cuenta)}</b>) y podrás cambiar de empresa desde «Mi cuenta». Tus datos de cada empresa quedan separados.</p>
   <div class="er" role="alert" aria-live="assertive"></div>
   <button class="p" type="submit">Unirme y entrar a ${esc(info.empresa)}</button><button type="button" class="x" id="no">Ahora no</button>`;
  const er=f.querySelector('.er');f.querySelector('#no').onclick=()=>fin(null);setTimeout(()=>f.querySelector('button[type=submit]').focus(),50);
  f.onsubmit=async e=>{e.preventDefault();er.textContent='';const bt=f.querySelector('button[type=submit]');bt.disabled=true;
    try{const r=await post('/api/auth',{action:'unirse',token});await post('/api/auth',{action:'entrar_empresa',emp:r.empresa.id});fin(r.empresa)}
    catch(x){er.textContent=x.message;bt.disabled=false}};
})}

/* cuenta nueva o clave restablecida por el administrador: hay que cambiarla antes de usar la plataforma */
function cambioObligatorio(){return new Promise(res=>{
  const d=document.createElement('div');d.id='lg';
  d.innerHTML=`<div class="lgw">
   ${marcaAcceso(true)}
   <form aria-labelledby="cot" novalidate><p class="eb">Primer ingreso</p><h1 id="cot">Crea tu contraseña personal</h1><p class="lead">Hola, <b>${esc(ME.name)}</b>. La contraseña con que entraste la puso el supervisor: cámbiala por una que solo tú conozcas para poder seguir.</p>
   <input type="text" name="username" autocomplete="username" value="${esc(ME.name)}" hidden>
   ${pwField({id:'ca',label:'Contraseña que te entregaron',ac:'current-password'})}
   ${pwField({id:'cn',label:'Nueva contraseña (mínimo 8)',ac:'new-password',meter:true,gen:true,min:8})}
   ${pwField({id:'cr',label:'Repite la nueva contraseña',ac:'new-password',match:'cn'})}
   <p class="fine">Mejor una frase corta fácil de recordar (por ejemplo, tres palabras y un número). No uses tu nombre de usuario ni claves como 12345678.</p>
   <div class="er" role="alert" aria-live="assertive"></div>
   <button class="p" type="submit">Guardar y entrar</button>
   <button type="button" class="x" id="cs">Cerrar sesión</button></form>
   ${LGF()}</div>`;
  document.body.appendChild(d);
  const f=d.querySelector('form'),er=f.querySelector('.er'),a=f.querySelector('#ca'),n=f.querySelector('#cn'),r=f.querySelector('#cr');
  wirePw(f);setTimeout(()=>{if(!f.contains(document.activeElement))a.focus()},50);
  f.querySelector('#cs').onclick=salir;
  f.onsubmit=async e=>{e.preventDefault();er.textContent='';const bt=f.querySelector('button[type=submit]');
    if(!a.value){er.textContent='Escribe la contraseña que te entregaron';a.focus();return}
    if(n.value.length<8){er.textContent='La nueva contraseña debe tener al menos 8 caracteres';n.focus();return}
    if(n.value!==r.value){er.textContent='Las dos contraseñas nuevas no coinciden';r.focus();return}
    bt.disabled=true;try{await post('/api/auth',{action:'password',actual:a.value,password:n.value});if(cuentas.has(ME.name))await guardarEnNavegador(ME.name,n.value);d.remove();res()}
    catch(x){er.textContent=x.message;bt.disabled=false}};
})}

async function salir(){saliendo=true;clearTimeout(saveT);try{sessionStorage.removeItem('kairoth.demo')}catch(e){}try{await post('/api/auth',{action:'logout'})}catch(e){}try{if(navigator.credentials&&navigator.credentials.preventSilentAccess)await navigator.credentials.preventSilentAccess()}catch(e){}await IDB.clear();try{localStorage.removeItem('poev.me');sessionStorage.removeItem('poev.me')}catch(e){}location.reload()}

/* ---------- Mi cuenta ---------- */
function userMenu(){
  const box=document.getElementById('usr');if(!box)return;
  box.innerHTML=`<button id="ub" class="sm" aria-haspopup="dialog" aria-label="Mi cuenta: ${esc(ME.name)}, ${esc(ROLES[ME.role]||ME.role)}"><span class="av" aria-hidden="true">${esc(ini(ME.name))}</span><span class="un">${esc(ME.name)}<small>${esc(ROLES[ME.role]||ME.role)}</small></span></button>`;
  box.querySelector('#ub').onclick=abrirCuenta;
}
function cerrarCuenta(){const m=document.querySelector('.um'),bg=document.querySelector('.umbg');if(m)m.remove();if(bg)bg.remove();const b=document.getElementById('ub');if(b)b.focus()}
function abrirCuenta(){
  if(document.querySelector('.um')){cerrarCuenta();return}
  if(DEMO){const bg=document.createElement('div');bg.className='umbg';bg.onclick=cerrarCuenta;const m=document.createElement('div');m.className='um';m.setAttribute('role','dialog');m.setAttribute('aria-modal','true');m.setAttribute('aria-labelledby','umt');m.tabIndex=-1;
    m.innerHTML=`<div class="umh"><span class="av lg" aria-hidden="true">${esc(ini(ME.name))}</span><div><p class="eb">Demostración</p><b id="umt">${esc(ME.name)}</b><span class="rl">Practicas como editor · nada se guarda</span></div><button type="button" id="cl" aria-label="Cerrar el panel">✕</button></div><section><p>Estás en <b>${esc(ME.empresa.nombre)}</b>, un ejemplo ficticio. Lo que hagas aquí no se guarda en ${esc((ME.real&&ME.real.nombre)||'tu empresa')} ni cuenta en sus indicadores, y se borra al salir.</p><div class="acts"><button type="button" class="p" data-demo="salir">Volver a mi empresa</button></div></section>`;
    document.body.append(bg,m);m.querySelector('#cl').onclick=cerrarCuenta;m.focus();return}
  const bg=document.createElement('div');bg.className='umbg';bg.onclick=cerrarCuenta;
  const m=document.createElement('div');m.className='um';m.setAttribute('role','dialog');m.setAttribute('aria-modal','true');m.setAttribute('aria-labelledby','umt');m.tabIndex=-1;
  const recordado=cuentas.has(ME.name),admin=tiene('usuarios.admin')&&!OFF;
  m.innerHTML=`<div class="umh"><span class="av lg" aria-hidden="true">${esc(ini(ME.name))}</span><div><p class="eb">Mi cuenta</p><b id="umt">${esc(ME.name)}</b><span class="rl">${esc(ROLES[ME.role]||ME.role)}${OFF?' · sin conexión':''}</span></div><button type="button" id="cl" aria-label="Cerrar el panel">✕</button></div>
  <div class="umb">
   <section><h3>Sesión</h3><dl class="kv">${ME.empresa&&ME.empresa.nombre?`<dt>Empresa</dt><dd>${esc(ME.empresa.nombre)}</dd>`:''}<dt>Permiso</dt><dd>${esc(ROLES[ME.role]||ME.role)} <span class="mut2">· ${esc(ROLDESC[ME.role]||'')}</span></dd>${ME.perfil?`<dt>Perfil</dt><dd>${esc(ME.perfil.nombre)}</dd>`:''}${ME.unidad?`<dt>Unidad</dt><dd>${esc(((ME.unidades||[]).find(x=>x.id===ME.unidad)||{}).nombre||ME.unidad)} <span class="mut2">· ves los documentos de tu unidad y de toda la organización</span></dd>`:''}
    <dt>En este equipo</dt><dd>${ME.rm===false?'Se cierra al cerrar el navegador':'Iniciada hasta 30 días sin uso'}</dd>
    ${ME.prev?`<dt>Ingreso anterior</dt><dd>${esc(fdt(ME.prev))}</dd>`:''}</dl>
    ${OFF?'':`<div class="acts"><button type="button" class="sm" id="lo2">Cerrar sesión en los demás equipos</button></div><p class="mut2">Útil si entraste en un equipo ajeno o perdiste una tablet: este equipo sigue conectado.</p>`}</section>
   ${!OFF&&(ME.empresas||[]).length>1?`<section id="emps"><h3>Mis empresas</h3><p class="mut2">Trabajas en ${ME.empresas.length} empresas con la misma cuenta. Los datos de cada una están separados.</p>${ME.empresas.map(e=>`<div class="r"><span class="who">${esc(e.nombre)}<small>${esc(ROLES[e.rol]||e.rol)}${e.propia?' · empresa de tu cuenta':''}</small></span><div class="ctl">${e.actual?'<span class="chip">Aquí estás</span>':`<button type="button" class="sm p" data-emp="${esc(e.id)}">Entrar</button>`}${e.propia?'':`<button type="button" class="sm x" data-dejar="${esc(e.id)}" data-nom="${esc(e.nombre)}">Dejar</button>`}</div></div>`).join('')}</section>`:''}
   ${OFF?'':`<section><h3>Correo para entrar</h3><form id="cof" novalidate><p class="mut2">${ME.correo?`Puedes entrar con <b>${esc(ME.correo)}</b> o con tu usuario.`:'Anota un correo para poder entrar con él además de tu usuario.'}</p><label for="coe">Correo</label><input id="coe" type="email" autocomplete="email" autocapitalize="none" spellcheck="false" value="${esc(ME.correo||'')}">${pwField({id:'cop',label:'Tu contraseña, para confirmar',ac:'current-password'})}<div class="acts"><button class="sm" type="submit">Guardar correo</button></div></form></section>`}
   ${OFF?'':`<section><h3>Contraseña</h3><form id="cpf" novalidate><input type="text" name="username" autocomplete="username" value="${esc(ME.name)}" hidden>
    ${pwField({id:'op',label:'Contraseña actual',ac:'current-password'})}
    ${pwField({id:'np',label:'Nueva contraseña (mínimo 8)',ac:'new-password',meter:true,gen:true,min:8})}
    ${pwField({id:'np2',label:'Repite la nueva contraseña',ac:'new-password',match:'np'})}
    <div class="acts"><button class="p sm" type="submit" id="cp">Cambiar contraseña</button></div><p class="mut2">Al cambiarla se cierra la sesión en los demás equipos. Usa al menos 12 caracteres combinando mayúsculas, minúsculas y números, o una frase.</p></form></section>`}
   <section><h3>Datos de inicio de sesión</h3>
    <label class="ckl"><input type="checkbox" id="rcu"${recordado?' checked':''}><span>Recordar mi usuario en este equipo<small>Tu nombre aparece listo en la pantalla de ingreso. La contraseña la guarda el navegador, nunca Kairoth.</small></span></label>
    <div class="acts">${window.PasswordCredential?`<button type="button" class="sm" id="spw">Guardar mi contraseña en el navegador</button>`:''}<button type="button" class="sm" id="fgt">Olvidar las cuentas guardadas (${cuentas.list().length})</button></div>
    <div id="spf" hidden>${pwField({id:'spp',label:'Confirma tu contraseña para guardarla',ac:'current-password'})}<div class="acts"><button type="button" class="p sm" id="spok">Guardar en el navegador</button></div></div></section>
   ${window.PREFS?`<section id="pfu"><h3>Preferencias</h3>${PREFS.html()}</section>`:''}
   ${admin?'<section id="us"><h3>Usuarios</h3><p class="mut2">Cargando…</p></section>':''}
   <div class="er" id="me" role="status" aria-live="polite"></div>
  </div>
  <div class="foot2"><button type="button" class="d" id="lo">Cerrar sesión</button></div>
  <p class="brandl"><img src="/marca/kairoth-simbolo-azul.svg" alt="" width="22" height="22" style="vertical-align:middle;margin-right:6px"><b>KAIROTH</b> · un proyecto de Aether</p>`;
  document.body.append(bg,m);m.focus();
  wirePw(m);if(window.PREFS)PREFS.wire(m.querySelector('#pfu'));
  const msg=(t,ok)=>{const e=m.querySelector('#me');e.textContent=t||'';e.classList.toggle('ok2',!!ok)};
  m.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();cerrarCuenta()}});
  m.querySelector('#cl').onclick=cerrarCuenta;
  m.querySelector('#lo').onclick=salir;
  const lo2=m.querySelector('#lo2');if(lo2)lo2.onclick=async()=>{if(!confirm('¿Cerrar tu sesión en todos los demás equipos? Este equipo seguirá conectado.'))return;try{await post('/api/auth',{action:'logout_others'});msg('Listo: se cerró tu sesión en los demás equipos.',true)}catch(e){msg(e.message)}};
  const cpf=m.querySelector('#cpf');if(cpf)cpf.onsubmit=async e=>{e.preventDefault();const op=m.querySelector('#op'),np=m.querySelector('#np'),np2=m.querySelector('#np2');
    if(!op.value){msg('Escribe tu contraseña actual');op.focus();return}
    if(np.value.length<8){msg('La nueva contraseña debe tener al menos 8 caracteres');np.focus();return}
    if(np.value!==np2.value){msg('Las nuevas contraseñas no coinciden');np2.focus();return}
    const bt=m.querySelector('#cp');bt.disabled=true;
    try{await post('/api/auth',{action:'password',actual:op.value,password:np.value});
      if(cuentas.has(ME.name))await guardarEnNavegador(ME.name,np.value);
      [op,np,np2].forEach(i=>{i.value='';showPw(i,false)});pwRefresh(m,np);msg('Contraseña cambiada. Se cerró la sesión en tus otros equipos.',true)}
    catch(x){msg(x.message)}finally{bt.disabled=false}};
  m.querySelector('#rcu').onchange=e=>{if(e.target.checked){cuentas.save(ME.name,ME.role);pref.set('recordar',true);msg('Tu usuario quedará listo en este equipo.',true)}else{cuentas.drop(ME.name);msg('Este equipo ya no recordará tu usuario.',true)}m.querySelector('#fgt').textContent=`Olvidar las cuentas guardadas (${cuentas.list().length})`};
  m.querySelector('#fgt').onclick=()=>{cuentas.clear();m.querySelector('#rcu').checked=false;m.querySelector('#fgt').textContent='Olvidar las cuentas guardadas (0)';msg('Se borraron los usuarios recordados en este equipo. Las contraseñas guardadas en el navegador se borran desde su configuración.',true)};
  const spw=m.querySelector('#spw');if(spw)spw.onclick=()=>{const f=m.querySelector('#spf');f.hidden=!f.hidden;if(!f.hidden)m.querySelector('#spp').focus()};
  const spok=m.querySelector('#spok');if(spok)spok.onclick=async()=>{const v=m.querySelector('#spp').value;if(!v){msg('Escribe tu contraseña');return}
    if(OFF){msg('Sin conexión: no se puede comprobar la contraseña ahora');return}
    try{await post('/api/auth',{action:'verify',password:v});await guardarEnNavegador(ME.name,v);cuentas.save(ME.name,ME.role);m.querySelector('#rcu').checked=true;m.querySelector('#spp').value='';m.querySelector('#spf').hidden=true;msg('Listo. Si el navegador lo pregunta, acepta guardar la contraseña.',true)}
    catch(x){msg(x.message)}};
  m.querySelectorAll('[data-emp]').forEach(b=>b.onclick=async()=>{b.disabled=true;try{await post('/api/auth',{action:'entrar_empresa',emp:b.dataset.emp});await IDB.clear();location.hash='#inicio';location.reload()}catch(e){msg(e.message);b.disabled=false}});
  m.querySelectorAll('[data-dejar]').forEach(b=>b.onclick=async()=>{if(!confirm('¿Dejar '+b.dataset.nom+'? Para volver necesitarás otra invitación de su supervisor.'))return;try{const r=await post('/api/auth',{action:'dejar_empresa',emp:b.dataset.dejar});if(ME.empresa&&ME.empresa.id===b.dataset.dejar||r.empresa){await IDB.clear();location.reload();return}b.closest('.r').remove();msg('Dejaste '+b.dataset.nom+'.',true)}catch(e){msg(e.message)}});
  const cof=m.querySelector('#cof');if(cof)cof.onsubmit=async e=>{e.preventDefault();const c=m.querySelector('#coe').value.trim(),p=m.querySelector('#cop');
    if(!p.value){msg('Escribe tu contraseña para confirmar');p.focus();return}
    try{const r=await post('/api/auth',{action:'mi_correo',correo:c,actual:p.value});ME.correo=r.correo;p.value='';msg(r.correo?'Listo: ya puedes entrar con '+r.correo+'.':'Se quitó el correo: entrarás solo con tu usuario.',true)}catch(x){msg(x.message)}};
  if(admin)usuariosAdmin(m,msg);
}
function usuariosAdmin(m,msg){
  const us=m.querySelector('#us');
  const opts=sel=>Object.keys(ROLES).map(r=>`<option value="${r}"${r===sel?' selected':''}>${ROLES[r]}</option>`).join('');
  const fd=s=>s?new Date(s).toLocaleDateString(Region.idioma(),{timeZone:Region.zona(),day:'2-digit',month:'short',year:'numeric'}):'nunca';
  const draw=async()=>{const {users,accesos,invitaciones,unidades,perfiles}=await post('/api/auth',{action:'list'});
    const U=unidades||[],Pf=perfiles||[],nomU=id=>(U.find(x=>x.id===id)||{}).nombre||id;
    const asig=(x,i)=>x.name===ME.name||(!U.length&&!Pf.length)?'':`<div class="ctl asig" data-asig="${esc(x.name)}">${U.length?`<select data-k="unidad" aria-label="Unidad de ${esc(x.name)}"><option value="">Toda la organización</option>${U.map(u=>`<option value="${esc(u.id)}"${u.id===x.unidad?' selected':''}>${esc(u.nombre)}</option>`).join('')}</select>`:''}${Pf.some(p=>p.base===x.role)||x.perfil?`<select data-k="perfil" aria-label="Perfil de ${esc(x.name)}"><option value="">Solo su permiso</option>${Pf.filter(p=>p.base===x.role).map(p=>`<option value="${esc(p.clave)}"${p.clave===x.perfil?' selected':''}>${esc(p.nombre)}</option>`).join('')}</select>`:''}</div>`;
    const ac=accesos||{usados:users.length,max:3},lleno=ac.usados>=ac.max;
    us.innerHTML=`<h3>Usuarios <span class="chip${lleno?' warnc':''}" title="Accesos usados de los disponibles para tu empresa">${ac.usados} de ${ac.max} accesos</span></h3>`+'<details class="more"><summary>Qué puede hacer cada permiso</summary><p class="mut2">'+Object.keys(ROLES).map(r=>`<b>${ROLES[r]}:</b> ${ROLDESC[r]}`).join('<br>')+'</p></details>'+users.map((x,i)=>`<div class="r"><span class="av" aria-hidden="true">${esc(ini(x.name))}</span><span class="who">${esc(x.name)}<small>${esc(ROLES[x.role]||x.role)}${x.externo?' · <b>de otra empresa</b>':''}${x.correo?' · '+esc(x.correo):''}${x.unidad?' · '+esc(nomU(x.unidad)):''} · último ingreso: ${fd(x.last_login)}${x.cambiar&&!x.externo?' · <b>debe cambiar su clave</b>':''}</small></span>${x.name===ME.name?'':`<div class="ctl"><select data-a="role" data-n="${esc(x.name)}" aria-label="Permiso de ${esc(x.name)}">${opts(x.role)}</select>${x.externo?'':`<button type="button" class="sm" data-a="reset" data-i="${i}" data-n="${esc(x.name)}">Nueva clave</button>`}<button type="button" class="sm x" data-a="${x.externo?'quitar':'delete'}" data-n="${esc(x.name)}">${x.externo?'Quitar':'Borrar'}</button></div>${asig(x,i)}<div class="rp" data-rp="${i}" hidden>${pwField({id:'rp'+i,label:'Nueva contraseña para '+esc(x.name)+' (mín. 8)',ac:'new-password',meter:true,gen:true,req:false})}<label class="ckl"><input type="checkbox" data-cb="${i}" checked><span>Que la cambie al entrar</span></label><div class="acts"><button type="button" class="p sm" data-a="resetok" data-i="${i}" data-n="${esc(x.name)}">Guardar clave</button><button type="button" class="sm" data-a="resetno" data-i="${i}">Cancelar</button></div><p class="mut2">Se cerrará su sesión en todos sus equipos. Entrégale la clave en persona.</p></div>`}</div>`).join('')
      +(lleno?`<div class="newu"><h3 style="margin-top:12px">Agregar usuario</h3><p class="mut2">Tu empresa ya usa sus ${ac.max} accesos${ac.usados>ac.max?` (tiene ${ac.usados}; el máximo actual es ${ac.max})`:''}. Para agregar a alguien solicita una ampliación de tu plan.</p></div><p><a href="#auditoria" id="aud">Ver registro de auditoría →</a></p>`:
      `<div class="newu"><h3 style="margin-top:12px">Agregar usuario</h3><p class="mut2">Quedan ${ac.max-ac.usados} de ${ac.max} accesos. Los nombres de usuario son únicos en todo Kairoth: usa algo como nombre.apellido.</p><label for="nn">Nombre de usuario</label><input id="nn" autocomplete="off" autocapitalize="none" spellcheck="false">${pwField({id:'npw',label:'Contraseña inicial (mínimo 8)',ac:'new-password',meter:true,gen:true,req:false,user:'nn'})}<label for="nce">Correo (opcional, para entrar con él)</label><input id="nce" type="email" autocomplete="off" autocapitalize="none" spellcheck="false"><label for="nr">Permiso</label><select id="nr">${opts('editor')}</select><label class="ckl"><input type="checkbox" id="ncb" checked><span>Que la cambie al entrar por primera vez<small>Así solo esa persona conoce su clave (su firma electrónica). Desmárcalo solo para cuentas compartidas de planta.</small></span></label><div class="acts"><button type="button" id="add" class="p sm">Agregar usuario</button></div></div>
      <div class="newu"><h3 style="margin-top:12px">Invitar a alguien con cuenta en otra empresa</h3><p class="mut2">Genera un enlace de un solo uso (vale 7 días). La persona lo abre, entra con su cuenta de siempre y queda en tu empresa con el permiso que elijas. Usa uno de tus accesos.</p><label for="ivr">Permiso</label><select id="ivr">${opts('editor')}</select><label for="ivn">Nota (para reconocerla)</label><input id="ivn" maxlength="80" autocomplete="off"><div class="acts"><button type="button" id="inv" class="sm">Crear enlace de invitación</button></div><div id="ivl"></div></div>
      <p><a href="#auditoria" id="aud">Ver registro de auditoría →</a></p>`)
      +((invitaciones||[]).length?`<div class="newu"><h3 style="margin-top:12px">Invitaciones pendientes</h3>${invitaciones.map(v=>`<div class="r"><span class="who">${esc(v.nota||'Sin nota')}<small>${esc(ROLES[v.role]||v.role)} · por ${esc(v.por||'')} · vence ${fd(v.exp)}</small></span><div class="ctl"><button type="button" class="sm x" data-a="cancelinv" data-n="${esc(v.id)}">Cancelar</button></div></div>`).join('')}</div>`:'');
    const add=us.querySelector('#add');if(add)add.onclick=async()=>{const nn=us.querySelector('#nn').value.trim(),pw=us.querySelector('#npw').value;if(!nn){msg('Escribe el nombre del usuario');return}if(pw.length<8){msg('La contraseña inicial debe tener al menos 8 caracteres');return}
      const cb=us.querySelector('#ncb').checked;try{await post('/api/auth',{action:'create',name:nn,password:pw,role:us.querySelector('#nr').value,cambiar:cb,correo:us.querySelector('#nce').value.trim()});msg('Usuario '+nn+' creado. Entrégale su contraseña inicial en persona'+(cb?': al entrar por primera vez deberá crear la suya.':'.'),true);draw()}catch(e){msg(e.message)}};
    us.querySelector('#aud').onclick=cerrarCuenta;
    const inv=us.querySelector('#inv');if(inv)inv.onclick=async()=>{inv.disabled=true;try{const r=await post('/api/auth',{action:'invitar',role:us.querySelector('#ivr').value,nota:us.querySelector('#ivn').value});
      await draw();const l=us.querySelector('#ivl')||us;l.insertAdjacentHTML('beforeend',`<label for="ivu">Enlace para entregar (se muestra una sola vez)</label><input id="ivu" readonly value="${esc(r.enlace)}"><div class="acts"><button type="button" class="sm" id="ivc">Copiar enlace</button></div>`);
      const u=us.querySelector('#ivu');u.select();us.querySelector('#ivc').onclick=async()=>{try{await navigator.clipboard.writeText(r.enlace);msg('Enlace copiado. Entrégalo solo a esa persona.',true)}catch(e){u.select();msg('Cópialo manualmente (Ctrl+C).')}};msg('Invitación creada.',true)}catch(e){msg(e.message)}finally{inv.disabled=false}};
    us.querySelectorAll('[data-asig] select').forEach(s=>s.onchange=async()=>{const row=s.closest('[data-asig]'),val=k=>{const e=row.querySelector(`select[data-k="${k}"]`);return e?e.value:''};
      try{await post('/api/auth',{action:'asignar',name:row.dataset.asig,unidad:val('unidad'),perfil:val('perfil')});msg('Acceso de '+row.dataset.asig+' actualizado. Rige desde su próximo pedido.',true)}catch(e){msg(e.message);draw()}});
    us.querySelectorAll('select[data-a=role]').forEach(s=>s.onchange=async()=>{try{await post('/api/auth',{action:'role',name:s.dataset.n,role:s.value});msg('Permiso de '+s.dataset.n+': '+ROLES[s.value],true);draw()}catch(e){msg(e.message);draw()}});
    us.querySelectorAll('button[data-a]').forEach(b=>b.onclick=async()=>{const a=b.dataset.a,rp=b.dataset.i!=null?us.querySelector(`[data-rp="${b.dataset.i}"]`):null;try{
      if(a==='delete'){if(!confirm('¿Borrar a '+b.dataset.n+'? Su historial queda en la auditoría.'))return;await post('/api/auth',{action:'delete',name:b.dataset.n});msg('');draw()}
      else if(a==='quitar'){if(!confirm('¿Quitar a '+b.dataset.n+' de tu empresa? Su cuenta sigue en su empresa de origen.'))return;await post('/api/auth',{action:'delete',name:b.dataset.n});msg('');draw()}
      else if(a==='cancelinv'){await post('/api/auth',{action:'cancelar_invitacion',id:b.dataset.n});msg('Invitación cancelada.',true);draw()}
      else if(a==='reset'){rp.hidden=!rp.hidden;if(!rp.hidden)rp.querySelector('input').focus()}
      else if(a==='resetno'){rp.hidden=true}
      else if(a==='resetok'){const v=rp.querySelector('input').value;if(v.length<8){msg('Mínimo 8 caracteres');return}const cb=rp.querySelector('[data-cb]').checked;await post('/api/auth',{action:'reset',name:b.dataset.n,password:v,cambiar:cb});msg('Clave de '+b.dataset.n+' cambiada. Su sesión se cerró en todos sus equipos'+(cb?' y deberá crear una nueva al entrar.':'.'),true);draw()}
    }catch(e){msg(e.message)}})};
  draw().catch(e=>msg(e.message));
}

/* ---------- base de datos con sincronización incremental ---------- */
const TOP=window.coleccionesActivas=Object.freeze(['etapas','productos','poev','fuentes','config','maquinas']);
/* copia guardada en este equipo antes de la Fase 3: la colección se llamaba quesos y los documentos traían el campo quesos */
const deCopia=(c,k)=>{const A=Compat.ANTIGUAS[k],d=(c.d||{})[k]||(A&&(c.d||{})[A])||{},v=(c.v||{})[k]||(A&&(c.v||{})[A])||{},o={};
  for(const id in d)o[id]=Compat.doc(k,id,d[id]);return[o,v]};
const subs=new Map(),CACHE={},VER={},DVERS={};let timer=null,kick=null,T=0,lastFull=0,busy=null,saveT=null,sig={};
TOP.forEach(c=>{CACHE[c]={};VER[c]={}});
const emit=(c,force)=>{const j=JSON.stringify(CACHE[c]);if(force||sig[c]!==j){sig[c]=j;(subs.get(c)||[]).forEach(f=>f.ok(CACHE[c]))}};
let saliendo=false;
const estadoRed={fase:'inicio',ultima:0,fallos:0,copia:'pendiente'};
function estado(fase,fecha){
  const cambio=estadoRed.fase!==fase;
  Object.assign(estadoRed,{fase,fallos});
  if(fecha)estadoRed.ultima=fecha;
  if(!cambio&&fecha)window.Jornada?.conexion();
  if(cambio)document.dispatchEvent(new CustomEvent('kairoth:conexion',{detail:{...estadoRed}}));
}
const persist=()=>{
  if(DEMO||OFF||saliendo||!Continuidad.usuario(ME))return;
  clearTimeout(saveT);
  saveT=setTimeout(async()=>{
    if(saliendo)return;
    const version=T;
    const ok=await IDB.put('cache',{t:version,at:estadoRed.ultima,owner:Continuidad.usuario(ME),role:ME.role,d:CACHE,v:VER});
    if(saliendo)return;
    estadoRed.copia=ok?'lista':'error';
    window.Jornada?.conexion();
  },500);
};
async function sync(force){
  if(DEMO)return new Set();
  /* después de guardar ('w') no sirve la consulta que ya iba en camino (pudo leer antes del cambio): se espera y se consulta otra vez */
  if(busy){if(force!=='w')return busy;const prev=busy;try{await prev}catch(e){}if(busy&&busy!==prev)return busy}
  busy=(async()=>{
    let full=force==='full'||!T||Date.now()-lastFull>30*60e3;
    const pedir=q=>J('/api/db?cols='+TOP.join(',')+q,{headers:{'X-Kairoth-Donde':donde()}});
    let d=await pedir(full?'&n=2000':'&since='+T);
    // el servidor ya no guarda los borrados de hace tanto: se recarga todo
    if(!full&&d&&d.reset){full=true;d=await pedir('&n=2000')}
    /* carga completa por páginas: se juntan todas y se aplican de una vez; la «t» es la de la primera página */
    for(let n=0;full&&d&&d.sig&&n<500;n++){
      const s=await pedir('&n=2000&pag='+encodeURIComponent(d.sig));
      if(!s||!s.full||!s.d||!s.v){d=null;break}
      for(const c of TOP){Object.assign(d.d[c]||(d.d[c]={}),s.d[c]||{});Object.assign(d.v[c]||(d.v[c]={}),s.v[c]||{})}
      d.sig=s.sig;
    }
    const dic=x=>x&&typeof x==='object'&&!Array.isArray(x);
    if(!d||!Number.isFinite(d.t)||d.t<=0||!dic(d.d)||!dic(d.v)||d.full!==full||
      TOP.some(k=>!dic(d.d[k])||!dic(d.v[k])||(d.del?.[k]&&!Array.isArray(d.del[k]))||
        Object.keys(d.d[k]).some(id=>!dic(d.d[k][id])||!Number.isFinite(d.v[k][id])))){
      const err=new Error('Respuesta incompleta. Se conserva la copia anterior.');err.status=502;throw err;
    }
    const touched=new Set();
    /* nunca se vuelve a una versión anterior a la que ya se tiene (p. ej. lo recién guardado, si la respuesta salió antes) */
    for(const c of TOP){
      const ch=(d.d||{})[c]||{},vs=(d.v||{})[c]||{},dl=(d.del||{})[c]||[];
      if(full){for(const id in CACHE[c]){const mia=VER[c][id]||0;if(mia>(vs[id]||0)&&(id in ch||mia>d.t)){ch[id]=CACHE[c][id];vs[id]=mia}}CACHE[c]=ch;VER[c]=vs;touched.add(c);continue}
      for(const id in ch){if(VER[c][id]>(vs[id]||0))continue;CACHE[c][id]=ch[id];VER[c][id]=vs[id];touched.add(c)}
      for(const id of dl){if(id in CACHE[c]&&!(VER[c][id]>d.t)){delete CACHE[c][id];delete VER[c][id];touched.add(c)}}
    }
    T=d.t;if(full)lastFull=Date.now();
    return touched;
  })();
  try{return await busy}finally{busy=null}
}
/* presencia: en qué pantalla está esta persona (o qué documento edita). Lo ve solo quien supervisa; nunca datos del documento */
const donde=()=>{let d='';try{d=window.kDonde?window.kDonde():''}catch(e){}if(!d)d=(location.hash||'#inicio').slice(1).split('?')[0]||'inicio';return String(d).replace(/[^A-Za-z0-9._:%-]/g,'').slice(0,80)};
/* si el servidor no responde o no hay red, las consultas automáticas se espacian (6, 12, 24, 48 y hasta 60 s) para no
   insistir en vano; al volver la red o la pestaña, o al guardar, se consulta de inmediato */
let fallos=0,espera=0;
async function poll(force){
  if((document.hidden&&!force)||(OFF&&!navigator.onLine))return;
  if(!force&&Date.now()<espera)return;
  try{const touched=await sync(force);
    fallos=0;espera=0;
    if(OFF){location.reload();return} // volvió la conexión después de abrir sin red
    estado('conectado',Date.now());net('');
    for(const c of TOP)if(force||touched.has(c))emit(c,force===true);
    if(touched.size||(force&&estadoRed.copia==='error'))persist();return true;
  }catch(e){
    if(e.status===401){location.reload();return}
    if(!T&&window.APP?.me().name){
      const m=document.getElementById('main');
      if(m&&!m.querySelector('.j-reintento')){
        m.innerHTML='<section class="card j-reintento" role="alert"><h1>Falta cargar los datos</h1><p>Seguimos intentando conectar con el servidor. Tus documentos aparecerán cuando recibamos la primera actualización.</p><button class="p" data-j="actualizar">Reintentar ahora</button></section>';
      }
    }
    if(e.offline||e.status>=500){fallos++;estado(e.offline?'sin-red':'error');espera=Date.now()+Math.min(60e3,6e3*2**Math.min(fallos-1,4));net(e.offline?'Sin conexión: mostrando lo último guardado. Los cambios no se pueden guardar hasta que vuelva la red.':'El servidor no responde; reintentando…','off');return}
    if(!e.offline&&!(e.status>=500))estado('error');
    subs.forEach(a=>a.forEach(f=>f.err&&f.err(e)));return false;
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
    async get(){if(DEMO)return snap(structuredClone(CACHE[p]||DVERS[p]||{}));const {d}=await J('/api/db?cols='+encodeURIComponent(p));return snap(d[p])},
    onSnapshot(ok,err){const a=subs.get(p)||[];const f={ok:(o,fc)=>ok(snap(o,fc)),err};a.push(f);subs.set(p,a);
      if(DEMO){f.ok(CACHE[p]||{});return()=>{a.splice(a.indexOf(f),1)}}
      if(OFF)f.ok(CACHE[p]||{});else{if(T&&CACHE[p])f.ok(CACHE[p],true);clearTimeout(kick);kick=setTimeout(()=>poll(true),0)}
      if(!timer){addEventListener('offline',()=>{if(!OFF){estado('sin-red');net('Sin conexión. Las notas de terreno y las copias del editor pueden guardarse en este equipo.')}});timer=setInterval(()=>poll(false),6000);document.addEventListener('visibilitychange',()=>{if(!document.hidden){espera=0;poll(false)}});addEventListener('online',()=>{espera=0;poll(false)})}
      return()=>{a.splice(a.indexOf(f),1)}}
  }},
  /* set(data,{base,force}) y update(data,{base}): base = versión que se abrió para editar; si otro guardó después, el servidor responde 409 */
  doc(path){const w=async(op,data,o)=>{
      if(op==='set'&&o?.nuevoCodigo){
        const nuevo=o.nuevoCodigo,ant=path.slice(5);
        if(OFF)throw new Error('Para cambiar el código debes estar en línea.');
        if(DEMO&&CACHE.poev[nuevo])throw new Error('Ese código ya existe.');
        const r=DEMO?{ok:true,v:(VER.poev[ant]||0)+1}:await post('/api/db',{path,op:'rename',nuevoCodigo:nuevo,base:o.base,data});
        if(!r?.ok||!r.v)throw new Error('El servidor no confirmó el cambio de código.');
        VER.poev[nuevo]=r.v;delete VER.poev[ant];
        delete CACHE.poev[ant];
        if(DEMO&&DVERS[path+'/versiones']){
          DVERS['poev/'+nuevo+'/versiones']=DVERS[path+'/versiones'];
          delete DVERS[path+'/versiones'];
        }
        local('poev/'+nuevo,'set',data);
        if(!DEMO)poll('w');
        return r;
      }
      if(DEMO){const s=String(path).split('/');if(s.length===2&&VER[s[0]]){const cur=VER[s[0]][s[1]]||0;
          if(o&&o.base!=null&&cur>o.base&&!o.force){const e=new Error('Otra persona guardó cambios en este documento mientras lo editabas');e.status=409;e.conflict={usr:'',at:null};throw e}
          if(op==='delete')delete VER[s[0]][s[1]];else VER[s[0]][s[1]]=cur+1}
        local(path,op,data);return{ok:true,v:s.length===2&&VER[s[0]]?VER[s[0]][s[1]]:1}}
      if(OFF){const e=new Error('Sin conexión: no se puede guardar ahora');e.offline=true;throw e}
      const b={op,path,data};if(o&&o.base!=null)b.base=o.base;if(o&&o.force)b.force=true;if(o&&o.restore)b.restore=true;
      if(o?.previos)b.previos=o.previos;
      const r=await post('/api/db',b);
      if(!r||r.ok!==true){const e=new Error('El servidor no confirmó el guardado.');e.status=502;throw e}
      const s=String(path).split('/');if(s.length===2&&VER[s[0]]){if(op==='delete')delete VER[s[0]][s[1]];else if(r&&r.v)VER[s[0]][s[1]]=r.v}
      local(path,op,data);poll('w');return r};
    return{set:(d,o)=>w('set',d,o),update:(d,o)=>w('update',d,o),delete:()=>w('delete')}},
  ver(path){const s=String(path).split('/');return s.length===2&&VER[s[0]]?VER[s[0]][s[1]]||0:0},
  /* trae lo último del servidor ahora (p. ej. tras un conflicto al crear, o tras observar o asignar por /api/revision).
     Con 'w' no se conforma con una consulta que ya iba en camino: espera y consulta otra vez */
  async refrescar(){if(DEMO||OFF)return;try{await poll('w')}catch(e){}},
  estado(){return {...estadoRed}},
  async comprobar(){if(DEMO)return false;return !!(await poll('w'))},
  get offline(){return OFF},
  get demo(){return DEMO}
};
const assets={async upload(blob){if(DEMO){const id='demo-'+(++dseq)+'-'+Math.random().toString(36).slice(2,8);DBLOB.set(id,{b:blob,url:URL.createObjectURL(blob)});return{id}}if(OFF)throw new Error('Sin conexión: no se pueden subir fotos ahora');const r=await fetch('/api/blob',{method:'POST',credentials:'same-origin',headers:{'Content-Type':blob.type||'image/jpeg'},body:blob});let d={};try{d=await r.json()}catch(e){}if(!r.ok)throw new Error(d.error||'Error al subir');return{id:d.id}},
  async restore(id,blob){const r=await fetch('/api/blob?id='+encodeURIComponent(id),{method:'POST',credentials:'same-origin',headers:{'Content-Type':blob.type||'application/octet-stream'},body:blob});let d={};try{d=await r.json()}catch(e){}if(!r.ok)throw new Error(d.error||'Error al restaurar '+id);return d}};
const dl={async save({filename,data}){const b=data instanceof Blob?data:new Blob([data],{type:/\.html$/.test(filename)?'text/html':/\.json$/.test(filename)?'application/json':/\.csv$/.test(filename)?'text/csv':'text/plain'});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=filename;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},2000)}};
const audit={async doc(path,limit){if(DEMO)return[];return (await J('/api/audit?doc='+encodeURIComponent(path)+'&limit='+(limit||50))).rows},
  async list(q){if(DEMO)return{rows:[]};const p=new URLSearchParams();for(const k in q||{})if(q[k]!=null&&q[k]!=='')p.set(k,q[k]);return J('/api/audit?'+p)}};

/* Arranque: con red valida la sesión; sin red abre la última copia guardada en este equipo (solo consulta) */
async function arranque(){
  const tk=tomarEnlace();if(tk)await activarUI(tk);
  const inv=tomarUnirse();
  let info;
  try{info=await J('/api/auth')}
  catch(e){
    if(DEMO){try{sessionStorage.removeItem('kairoth.demo')}catch(x){}location.reload();return new Promise(()=>{})} // sin red no se entra a la demostración: se abre lo normal
    if(!e.offline)throw e;
    let me=null;try{me=JSON.parse(sessionStorage.getItem('poev.me')||localStorage.getItem('poev.me')||'null')}catch(x){}
    const c=await IDB.get('cache');
    if(!Continuidad.mismaCopia(c,me))throw new Error('Sin conexión y sin copia guardada en este equipo. Conéctate a internet para entrar.');
    ME=me;OFF=true;T=c.t;estadoRed.copia='lista';estado('consulta',c.at);for(const k of TOP)[CACHE[k],VER[k]]=deCopia(c,k)
    net('Sin conexión: estás viendo la copia guardada el '+new Date(c.at).toLocaleString(Region.idioma(),{timeZone:Region.zona()})+'. Solo consulta.','off');
    addEventListener('online',()=>location.reload());userMenu();return;
  }
  BRAND=info.brand;
  if(DEMO){
    if(!info.user||info.user.cambiar){try{sessionStorage.removeItem('kairoth.demo')}catch(e){}location.reload();return new Promise(()=>{})}
    ME={...info.user,role:'editor',real:info.user.empresa,empresa:{id:DEMO_EMP,nombre:'Quesería de Ejemplo (demostración)'},demo:true};
    if(!window.KDEMO_DATOS)await new Promise(r=>{const x=document.createElement('script');x.src='/demo.js';x.onload=x.onerror=r;document.head.appendChild(x)}); // los datos de ejemplo se cargan solo al practicar
    const D=window.KDEMO_DATOS?window.KDEMO_DATOS():{};
    for(const k of TOP){CACHE[k]=D[k]||{};VER[k]={};for(const id of Object.keys(CACHE[k]))VER[k][id]=1}
    Object.assign(DVERS,D.versiones||{});T=1;estado('demo');userMenu();demoBanner();return;
  }
  if(!info.user){await IDB.clear();await loginUI(info);info=await J('/api/auth')}
  ME=info.user;
  if(ME.cambiar){await cambioObligatorio();info=await J('/api/auth');ME=info.user}
  if(inv&&await unirseUI(inv)){await IDB.clear();location.reload();return new Promise(()=>{})}
  if(DEMO)return;try{const j=JSON.stringify(ME);if(ME.rm===false){localStorage.removeItem('poev.me');sessionStorage.setItem('poev.me',j)}else{localStorage.setItem('poev.me',j);sessionStorage.removeItem('poev.me')}}catch(e){}
  if(cuentas.has(ME.name))cuentas.save(ME.name,ME.role); // actualiza permiso y fecha del usuario recordado
  if(ME.role==='supervisor'){await IDB.clear();userMenu();return}
  const c=await IDB.get('cache');
  if(Continuidad.mismaCopia(c,ME)){T=c.t;estadoRed.copia='lista';estado('copia',c.at);lastFull=Date.now()-25*60e3;for(const k of TOP)[CACHE[k],VER[k]]=deCopia(c,k)}else if(c)await IDB.clear();
  userMenu();
}
/* aviso permanente mientras se practica, con el camino de vuelta */
function demoBanner(){if(document.getElementById('demob'))return;const b=document.createElement('div');b.id='demob';b.setAttribute('role','region');b.setAttribute('aria-label','Demostración');
  b.innerHTML=`<span><b>Demostración · Quesería de Ejemplo.</b> Practica tranquilo: nada de lo que hagas aquí se guarda en ${esc((ME.real&&ME.real.nombre)||'tu empresa')} ni cuenta en sus indicadores, y se borra al salir.</span><button type="button" class="sm" data-demo="salir">Volver a mi empresa</button>`;
  document.body.prepend(b);document.body.classList.add('demo')}
window.DEMO={get activa(){return DEMO},
  entrar(){try{sessionStorage.setItem('kairoth.demo','1')}catch(e){return}location.hash='#inicio';location.reload()},
  salir(){try{sessionStorage.removeItem('kairoth.demo')}catch(e){}location.hash='#inicio';location.reload()}};
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-demo]');if(!b)return;e.preventDefault();if(b.dataset.demo==='salir')window.DEMO.salir();else if(b.dataset.demo==='entrar')window.DEMO.entrar()});
let ready=null;
/* permisos atómicos de la persona (public/permisos.js, los entrega /api/auth); una copia antigua sin ellos usa su rol */
const PERM_ROL=Permisos.BASE; // public/permisos.js: lo mismo que decide el servidor
const tiene=k=>!!ME&&(Array.isArray(ME.permisos)?ME.permisos:(PERM_ROL[ME.role]||[])).includes(k);
window.claude={async use(n){
  if(!ready)ready=arranque();
  try{await ready}catch(e){const m=document.getElementById('main');if(m)m.innerHTML='<div class="card"><h2>No se pudo abrir la plataforma</h2><p>'+esc(e.message)+'</p><p><button class="p">Reintentar</button></p></div>';const b=m&&m.querySelector('button');if(b)b.addEventListener('click',()=>location.reload());throw e}
  if(n==='db')return db;
  if(n==='assets')return !tiene('archivos.subir')||OFF?null:assets;
  if(n==='downloads')return dl;
  if(n==='audit')return OFF?null:audit;
  if(n==='user')return{can:async()=>tiene('doc.editar')&&!OFF,canEdit:async()=>tiene('config.editar')&&!OFF,canApprove:()=>tiene('doc.aprobar')&&!OFF,tiene,me:()=>({...ME}),roles:ROLES,offline:()=>OFF,brand:()=>BRAND};
  return null;
}};
fetch('/styles.css').then(r=>r.text()).then(t=>{window.CSSTXT=t}).catch(()=>{});
/* versión nueva: el service worker se actualiza solo; se avisa para recargar (útil en tablets que quedan abiertas todo el turno) */
const APPV='2026.12.18';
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
