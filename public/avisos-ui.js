/* Fase 4.7 · Avisos en la app (#avisos), preferencias de este equipo (#preferencias) y claves de la API pública (#api-claves).
   - Los avisos se calculan con avisos.js desde lo que la app ya tiene cargado; el menú muestra cuántos hay.
   - «Avisarme en este equipo» usa las notificaciones del navegador: solo si la persona las activa y el navegador lo permite.
     Se avisa una vez por aviso (se recuerda en este equipo). No hay correo: requiere un proveedor configurado en el servidor.
   - Las claves de la API las administra quien cambia la configuración; la clave se muestra una sola vez al crearla. */
(function(){
const A=()=>window.APP,AV=()=>window.Avisos,h=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const tr=s=>window.I18N?window.I18N.t(s):s;
const quien=()=>{const a=A(),m=(a.me&&a.me())||{};return(m.e||'')+':'+String(m.name||a.yo()||'').toLowerCase()};
const lee=k=>{try{return JSON.parse(localStorage.getItem(k)||'null')}catch(e){return null}};
const pon=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const KV=()=>'kairoth-avisos-vistos:'+quien(),KN=()=>'kairoth-avisos-notificados:'+quien(),KON='kairoth-avisos-notificar';

/* lo que alimenta los avisos, desde los módulos que ya están en la página */
function entrada(){const a=A(),S=a.S(),hoy=a.today(),me=(a.me&&a.me())||{},yo={n:me.name||a.yo(),r:me.role||'',perfil:(me.perfil&&me.perfil.clave)||me.perfil||null};
  const AP=window.Aprobaciones,cfgA=(S.config||{}).aprobacion||{},sep=((S.config||{}).general||{}).separarFunciones===true;
  let exigencias=[];try{exigencias=window.CONSULTA&&window.CONSULTA.misExigencias?window.CONSULTA.misExigencias():[]}catch(e){console.error(e)}
  const revision=[];
  for(const [cod,P0] of Object.entries(S.poev||{})){if(!P0||cod[0]==='_'||(P0.estado||'Borrador')!=='En revisión')continue;const P={...P0,codigo:P0.codigo||cod};
    let visto=false,aprobar=true;
    if(AP){try{const f=AP.flujoDe(cfgA,P);if(f){const r=AP.puedeFirmar({cfg:cfgA,doc:P,persona:yo,personas:{},hoy,separar:sep});visto=!r.error;aprobar=AP.listoParaAprobar(cfgA,P).ok}}catch(e){console.error(e)}}
    revision.push({codigo:P.codigo,titulo:P.titulo||'',visto,aprobar,ronda:(P.envioRevision||{}).ts||''})}
  const G=window.GESTION,seguro=f=>{try{return f()}catch(e){console.error(e);return[]}};
  return{yo:yo.n,hoy,puedeAprobar:!!a.canAprob,puedeEditar:!!a.canW,exigencias,revision,
    mantencion:window.Mantencion?seguro(()=>window.Mantencion.agenda(S.maquinas||{},hoy)):[],
    pedido:window.PEDIDO_UI?(()=>{try{return window.PEDIDO_UI.avisos()}catch(e){console.error(e);return null}})():null,
    riesgos:G?seguro(G.riesgos):[],kpis:G?seguro(G.kpis):[],
    registros:window.REGISTROS&&window.REGISTROS.lista?seguro(()=>window.REGISTROS.lista().filter(r=>!r.enCola)):[]}}
let CACHE=null,CACHEt=0;
function lista(){if(CACHE&&Date.now()-CACHEt<3000)return CACHE;try{CACHE=AV().calcular(entrada())}catch(e){console.error(e);CACHE=[]}CACHEt=Date.now();return CACHE}
const vistos=()=>lee(KV())||[];
/* para el menú: los que aún no ha visto */
function n(){try{if(!A()||!A().yo||!A().yo())return 0;return AV().nuevos(lista(),vistos()).length}catch(e){return 0}}
function marcar(){pon(KV(),lista().map(x=>x.id).slice(0,500))}

/* notificaciones del navegador */
const hayNotif=()=>typeof window.Notification==='function';
const activas=()=>hayNotif()&&Notification.permission==='granted'&&lee(KON)===true;
/* En Android los avisos solo los puede mostrar el service worker (new Notification() falla); en el computador sirve igual. */
async function mostrar(x){const o={body:x.d||'',tag:x.id,icon:'/icons/icon-192.png',badge:'/icons/aviso.png',data:{href:x.href}};
  try{const r=navigator.serviceWorker&&await navigator.serviceWorker.getRegistration();if(r&&r.active){await r.showNotification(x.t,o);return}}catch(e){}
  try{const m=new Notification(x.t,o);m.onclick=()=>{window.focus();location.hash=x.href}}catch(e){}}
if(navigator.serviceWorker)navigator.serviceWorker.addEventListener('message',e=>{const d=e.data||{};if(d.t==='ir'&&/^#[\w-]/.test(d.href))location.hash=d.href});
function chequear(){if(!activas()||!A()||!A().yo||!A().yo())return;
  const ya=lee(KN())||[],nuevos=AV().nuevos(lista(),ya);if(!nuevos.length)return;
  nuevos.slice(0,3).forEach(mostrar);
  pon(KN(),[...ya,...nuevos.map(x=>x.id)].slice(-500))}
async function activar(si){if(!si){pon(KON,false);A().toast('Avisos del navegador desactivados en este equipo');A().render();return}
  if(!hayNotif()){A().toast('Este navegador no permite notificaciones');return}
  const p=Notification.permission==='granted'?'granted':await Notification.requestPermission();
  if(p!=='granted'){A().toast('El navegador no dio permiso para avisar. Puedes cambiarlo en la configuración del sitio.');A().render();return}
  /* lo que ya existe no se avisa de golpe: solo lo que aparezca desde ahora */
  pon(KN(),lista().map(x=>x.id));pon(KON,true);A().toast('Te avisaremos en este equipo cuando aparezca algo nuevo');A().render()}

const CLS={bad:'bad',warn:'warn',info:''};
function vAvisos(){const L=lista(),V=new Set(vistos());
  if(window.REGISTROS&&window.REGISTROS.cargar)window.REGISTROS.cargar();
  const fila=x=>`<li class="${CLS[x.k]}">${V.has(x.id)?'':'<span class="chip warn">Nuevo</span> '}<a href="${h(x.href)}"><b>${h(x.t)}</b></a>${x.d?` <span class="sm mut">· ${h(x.d)}</span>`:''}</li>`;
  const nuevos=L.filter(x=>!V.has(x.id)).length;
  return`<div class="pgh"><h1>${h(tr('Avisos'))}</h1>${nuevos?'<button data-av="vistos">Marcar todo como visto</button>':''}</div>
  <p class="mut">Lo que te toca atender: pedido de insumos, capacitaciones y lecturas, vistos buenos y aprobaciones, mantención, riesgos, KPI y registros no conformes.</p>
  <section class="card">${L.length?`<ul class="tl avl">${L.map(fila).join('')}</ul>`:'<p class="mut">No tienes avisos. Todo al día.</p>'}</section>
  <section class="card"><h2 style="margin-top:0">Avisarme en este equipo</h2>${notifHtml()}
   <p class="sm mut">Los avisos por correo aún no están disponibles. <a href="#preferencias">Preferencias de este equipo</a></p></section>`}
function notifHtml(){if(!hayNotif())return'<p class="sm mut">Este navegador no permite notificaciones.</p>';
  if(activas())return'<p class="sm">Activado: el navegador te avisa cuando aparece algo nuevo mientras la app está abierta.</p><button data-av="notif-no">Desactivar</button>';
  if(Notification.permission==='denied')return'<p class="sm mut">El navegador bloqueó las notificaciones de este sitio. Habilítalas en la configuración del sitio para usarlas.</p>';
  return'<p class="sm">Recibe una notificación del navegador cuando aparezca un aviso nuevo.</p><button class="p" data-av="notif-si">Activar avisos del navegador</button>'}

/* preferencias de este equipo: idioma del menú y avisos */
function vPreferencias(){const I=window.I18N,act=I?I.idioma():'es';
  return`<div class="pgh"><h1>${h(tr('Preferencias'))}</h1></div>
  <section class="card"><h2 style="margin-top:0">Idioma del menú</h2>
   <p class="sm mut">Traduce el menú y las pantallas principales. El contenido de los documentos se mantiene en el idioma en que se escribió.</p>
   <label for="pf-idioma">Idioma</label> <select id="pf-idioma" data-av="idioma">${(I?I.IDIOMAS:[['es','Español']]).map(([k,t])=>`<option value="${k}"${k===act?' selected':''}>${h(t)}</option>`).join('')}</select></section>
  <section class="card"><h2 style="margin-top:0">Avisos</h2>${notifHtml()}</section>`}

/* claves de la API pública (#api-claves) */
let CL=null,CLerr='';
async function cargarClaves(){try{const r=await fetch('/api/v1?claves=1',{credentials:'same-origin'});const j=await r.json().catch(()=>({}));
  if(!r.ok)throw new Error(j.error||('Error '+r.status));CL=j.claves||[];CLerr=''}catch(e){CL=[];CLerr=e.message}if(A().cur()==='api-claves')A().render()}
const fecha=ts=>ts?String(ts).slice(0,16).replace('T',' '):'—';
function vClaves(){const a=A();if(!a.isAdmin)return'<div class="card" role="alert">Solo quien administra la configuración maneja las claves de la API.</div>';
  if(CL===null){cargarClaves();return'<div class="pgh"><h1>API pública</h1></div><p class="mut">Cargando…</p>'}
  const act=CL.filter(c=>!c.revocada),rev=CL.filter(c=>c.revocada);
  return`<div class="pgh"><h1>API pública</h1><button class="p" data-av="clave-nueva">Nueva clave</button></div>
  <p class="mut">Otros sistemas (ERP, BI, intranet) pueden leer lo vigente de tu organización con una clave: lista maestra, documentos aprobados, registros firmados, KPI y riesgos. Es solo de lectura y nunca entrega borradores.</p>
  ${CLerr?`<div class="card" role="alert">${h(CLerr)}</div>`:''}
  <section class="card"><h2 style="margin-top:0">Claves activas</h2>${act.length?`<ul class="tl">${act.map(c=>`<li><b>${h(c.nombre)}</b> <span class="sm mut">· creada ${h(fecha(c.creada))}${c.por?' por '+h(c.por):''} · último uso ${h(fecha(c.ultimo))}</span> <button class="sm" data-av="revocar" data-id="${h(c.id)}">Revocar</button></li>`).join('')}</ul>`:'<p class="mut">No hay claves activas.</p>'}</section>
  ${rev.length?`<section class="card"><h2 style="margin-top:0">Revocadas</h2><ul class="tl">${rev.map(c=>`<li class="mut">${h(c.nombre)} · revocada ${h(fecha(c.revocada))}</li>`).join('')}</ul></section>`:''}
  <section class="card"><h2 style="margin-top:0">Cómo se usa</h2><p class="sm">Envía la clave en la cabecera <code>Authorization: Bearer kai_…</code>.</p>
   <ul class="sm"><li><code>GET /api/v1?r=documentos</code> lista maestra</li><li><code>GET /api/v1?r=documento&amp;codigo=POEV-001</code> versión vigente</li><li><code>GET /api/v1?r=detenciones&amp;desde=2026-01-01</code> días listos para la macro del Excel</li>
   <li><code>GET /api/v1?r=registros&amp;desde=2026-01-01</code> registros firmados</li><li><code>GET /api/v1?r=kpi</code> y <code>GET /api/v1?r=riesgos</code></li></ul>
   <p class="sm mut">Límite: 600 consultas cada 10 minutos por clave.</p></section>`}
async function post(body){const r=await fetch('/api/v1',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.error||('Error '+r.status));return j}
function nuevaClave(){const a=A();a.modal('Nueva clave de la API',`<label for="ak-n">¿Para qué sistema es?</label><input id="ak-n" maxlength="80" placeholder="Ej.: ERP, Power BI">`,
  '<button data-av="clave-crear" class="p">Crear clave</button>','#modal2')}
async function crear(btn){const a=A(),nombre=a.val('ak-n');btn.disabled=true;
  try{const j=await post({action:'crear',nombre});a.closeModal('#modal2');CL=null;
    a.modal('Clave creada',`<p>Cópiala ahora: <b>no se volverá a mostrar</b>. Si la pierdes, revócala y crea otra.</p><input id="ak-t" readonly value="${h(j.token)}" style="width:100%;font-family:monospace" onfocus="this.select()">`,
      '<button data-av="copiar" class="p">Copiar</button>','#modal2');a.render()}
  catch(e){a.toast(e.message);btn.disabled=false}}
async function revocar(id){const a=A();if(!confirm('¿Revocar esta clave? Los sistemas que la usan dejarán de leer de inmediato.'))return;
  try{await post({action:'revocar',id});a.toast('Clave revocada');CL=null;a.render()}catch(e){a.toast(e.message)}}

document.addEventListener('click',e=>{const b=e.target.closest('[data-av]');if(!b||b.tagName==='SELECT')return;const k=b.dataset.av,a=A();
  if(k==='vistos'){marcar();a.render()}
  else if(k==='notif-si')activar(true);
  else if(k==='notif-no')activar(false);
  else if(k==='clave-nueva')nuevaClave();
  else if(k==='clave-crear')crear(b);
  else if(k==='revocar')revocar(b.dataset.id);
  else if(k==='copiar'){const t=document.getElementById('ak-t');if(t){t.select();(navigator.clipboard?navigator.clipboard.writeText(t.value):Promise.reject()).then(()=>a.toast('Clave copiada'),()=>{try{document.execCommand('copy');a.toast('Clave copiada')}catch(x){}})}}});
document.addEventListener('change',e=>{const s=e.target.closest('select[data-av="idioma"]');if(!s||!window.I18N)return;window.I18N.poner(s.value);A().render()});
setInterval(()=>{CACHE=null;chequear()},60e3);
window.addEventListener('hashchange',()=>setTimeout(chequear,500));

window.AVISOS_UI={lista,n,marcar,chequear};
window.XV=Object.assign(window.XV||{},{avisos:vAvisos,preferencias:vPreferencias,'api-claves':vClaves});
})();
