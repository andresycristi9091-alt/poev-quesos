/* Capa que reemplaza el runtime de claude.ai: base de datos, fotos, descargas y sesión propias */
(function(){
const J=async(url,opt)=>{const r=await fetch(url,{credentials:'same-origin',...opt});let d=null;try{d=await r.json()}catch(e){}if(!r.ok){const e=new Error((d&&d.error)||('Error '+r.status));e.status=r.status;throw e}return d};
const post=(url,b)=>J(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)});
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
let ME=null;


function loginUI(info){return new Promise(res=>{
  const d=document.createElement('div');d.id='lg';
  const setup=info.setup;
  d.innerHTML=`<form aria-labelledby="lgt"><div class="logo2" aria-hidden="true">Q</div><h1 id="lgt">${setup?'Crear el administrador':'Manuales POEV'}</h1><p class="lead">${setup?'Es la primera vez que se abre la plataforma. Crea el usuario que administrará todo (después podrás agregar editores y personas de solo lectura).':'Inicia sesión para ver y editar los manuales de la planta de quesos.'}</p><label for="lgn">Usuario</label><input id="lgn" name="n" autocomplete="username" required><label for="lgp">Contraseña${setup?' (mínimo 8 caracteres)':''}</label><input id="lgp" name="p" type="password" autocomplete="${setup?'new-password':'current-password'}" required minlength="${setup?8:1}"><div class="er" role="alert" aria-live="assertive"></div><button class="p">${setup?'Crear y entrar':'Entrar'}</button></form>`;
  document.body.appendChild(d);
  d.querySelector('form').onsubmit=async e=>{e.preventDefault();const f=e.target;try{await post('/api/auth',{action:setup?'setup':'login',name:f.n.value,password:f.p.value});d.remove();res()}catch(x){f.querySelector('.er').textContent=x.message}};
})}

function userMenu(){
  const box=document.getElementById('usr');if(!box)return;
  box.innerHTML=`<button id="ub" class="sm" aria-haspopup="dialog" aria-label="Mi cuenta: ${esc(ME.name)}">👤 ${esc(ME.name)}</button>`;
  box.querySelector('#ub').onclick=()=>{
    if(document.querySelector('.um')){document.querySelector('.um').remove();return}
    const m=document.createElement('div');m.className='um';m.setAttribute('role','dialog');m.setAttribute('aria-label','Mi cuenta');
    m.innerHTML=`<b>${esc(ME.name)}</b><span style="font-size:13px;color:#6a6350">Rol: ${ME.role}</span><label for="np">Nueva contraseña (mínimo 8)</label><input id="np" type="password" autocomplete="new-password"><button id="cp" class="sm">Cambiar mi contraseña</button><div id="us"></div><button id="lo" class="sm">Cerrar sesión</button><button class="x sm" id="cl">Cerrar este panel</button><div class="er" id="me" role="status"></div>`;
    document.body.appendChild(m);
    const err=t=>m.querySelector('#me').textContent=t||'';
    m.querySelector('#cl').onclick=()=>m.remove();
    m.querySelector('#lo').onclick=async()=>{await post('/api/auth',{action:'logout'});location.reload()};
    m.querySelector('#cp').onclick=async()=>{try{await post('/api/auth',{action:'password',password:m.querySelector('#np').value});err('Contraseña cambiada');m.querySelector('#np').value=''}catch(e){err(e.message)}};
    if(ME.role==='admin'){
      const us=m.querySelector('#us');
      const draw=async()=>{const {users}=await post('/api/auth',{action:'list'});
        us.innerHTML='<hr><b>Usuarios</b>'+users.map(x=>`<div class="r"><span>${esc(x.name)} · ${x.role}</span>${x.name===ME.name?'':`<span><button class="sm" data-a="role" data-n="${esc(x.name)}" data-r="${x.role==='lector'?'editor':'lector'}">${x.role==='lector'?'Dar edición':'Solo lectura'}</button> <button class="sm" data-a="reset" data-n="${esc(x.name)}">Clave</button> <button class="sm x" data-a="delete" data-n="${esc(x.name)}">Borrar</button></span>`}</div>`).join('')+`<label for="nn">Nuevo usuario</label><input id="nn"><label for="npw">Contraseña (mínimo 8)</label><input id="npw" type="password" autocomplete="new-password"><label for="nr">Permiso</label><select id="nr"><option value="editor">Editor: crea y edita</option><option value="lector">Solo lectura</option><option value="admin">Administrador: además gestiona usuarios</option></select><button id="add" class="p sm">Agregar usuario</button>`;
        us.querySelector('#add').onclick=async()=>{try{await post('/api/auth',{action:'create',name:us.querySelector('#nn').value,password:us.querySelector('#npw').value,role:us.querySelector('#nr').value});err('');draw()}catch(e){err(e.message)}};
        us.querySelectorAll('[data-a]').forEach(b=>b.onclick=async()=>{const a=b.dataset.a;try{if(a==='delete'){if(!confirm('¿Borrar a '+b.dataset.n+'?'))return;await post('/api/auth',{action:'delete',name:b.dataset.n})}else if(a==='reset'){const p=prompt('Nueva contraseña para '+b.dataset.n+' (mín. 8)');if(!p)return;await post('/api/auth',{action:'reset',name:b.dataset.n,password:p})}else await post('/api/auth',{action:'role',name:b.dataset.n,role:b.dataset.r});err('');draw()}catch(e){err(e.message)}})};
      draw();
    }
  };
}

const TOP=['etapas','quesos','poev','personas','capac','fuentes','config','tareas','bitacora'];
const subs=new Map();let timer=null,last={};
async function poll(force){
  if(document.hidden&&!force)return;
  try{const d=await J('/api/db?cols='+TOP.join(','));
    for(const c of TOP){const j=JSON.stringify(d[c]||{});if(force||last[c]!==j){last[c]=j;(subs.get(c)||[]).forEach(f=>f.ok(d[c]||{}))}}
  }catch(e){if(e.status===401){location.reload();return}subs.forEach(a=>a.forEach(f=>f.err&&f.err(e)))}
}
const snap=o=>({docs:Object.entries(o).map(([id,v])=>({id,data:()=>v})),empty:!Object.keys(o).length,metadata:{fromCache:false}});
const db={
  collection(p){return{
    async get(){const d=await J('/api/db?col='+encodeURIComponent(p));return snap(d[p]||{})},
    onSnapshot(ok,err){const a=subs.get(p)||[];const f={ok:o=>ok(snap(o)),err};a.push(f);subs.set(p,a);last[p]=undefined;poll(true);if(!timer){timer=setInterval(()=>poll(false),6000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)poll(false)})}return()=>{a.splice(a.indexOf(f),1)}}
  }},
  doc(path){const w=(op,data)=>post('/api/db',{op,path,data}).then(()=>{poll(true)});return{set:d=>w('set',d),update:d=>w('update',d),delete:()=>w('delete')}}
};
const assets={async upload(blob){const r=await fetch('/api/blob',{method:'POST',credentials:'same-origin',headers:{'Content-Type':blob.type||'image/jpeg'},body:blob});const d=await r.json();if(!r.ok)throw new Error(d.error||'Error al subir');return{id:d.id}}};
const dl={async save({filename,data}){const b=data instanceof Blob?data:new Blob([data],{type:/\.html$/.test(filename)?'text/html':/\.json$/.test(filename)?'application/json':'text/plain'});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=filename;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},2000)}};

let ready=null;
window.claude={async use(n){
  if(!ready)ready=(async()=>{
    let info=await J('/api/auth');
    if(!info.user){await loginUI(info);info=await J('/api/auth')}
    ME=info.user;userMenu();
  })();
  await ready;
  if(n==='db')return db;
  if(n==='assets')return ME.role==='lector'?null:assets;
  if(n==='downloads')return dl;
  if(n==='user')return{can:async()=>ME.role!=='lector',canEdit:async()=>ME.role==='admin',me:()=>({...ME})};
  return null;
}};
fetch('/styles.css').then(r=>r.text()).then(t=>{window.CSSTXT=t}).catch(()=>{});
if('serviceWorker'in navigator)addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').catch(()=>{}));
})();
