/* Campos de contraseña: ver/ocultar, aviso de Bloq Mayús, medidor de seguridad, generar una contraseña y confirmar que
   coincidan. fuerza() no usa el DOM y se prueba en Node; el servidor tiene su propia regla (api/_lib.js claveDebil), que es
   la que decide. Antes vivía en shim.js. */
(function(root,factory){
  const C=factory();
  if(typeof module==='object'&&module.exports)module.exports=C;else root.Claves=C;
})(typeof window==='object'?window:globalThis,()=>{
let yo=()=>'';
const usuario=f=>{yo=typeof f==='function'?f:()=>''};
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
  if(m){const un=inp.dataset.user?(root.querySelector('#'+inp.dataset.user)||{}).value:yo();const f=fuerza(v,un);m.dataset.l=f.l;m.querySelector('small').textContent=f.t}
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
return{pwField,fuerza,genPw,showPw,pwRefresh,wirePw,usuario};
});
