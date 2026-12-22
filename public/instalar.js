/* Kairoth en el teléfono (#instalar): la app completa, con su propio ícono y a pantalla completa.
   - Android (Chrome, Edge, Samsung Internet): el navegador avisa que se puede instalar y el botón lo hace de una vez.
     Si no avisa, se muestran los pasos del menú. También está el archivo APK, que abre la misma app.
   - iPhone y iPad: Safari no ofrece un botón, así que se muestran los pasos de «Agregar a inicio».
   - Computador: código QR para abrirla en el teléfono y, si el navegador lo permite, el botón para instalarla ahí mismo.
   Además pone una tarjeta en Inicio (solo en el teléfono, mientras no esté instalada ni se oculte), los pasos en el
   inicio de sesión y el número de pendientes sobre el ícono instalado. */
(function(){
const A=()=>window.APP;
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const svg=p=>`<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const I={compartir:svg('<path d="M12 15V3.5M8 7l4-4 4 4"/><path d="M8 10.5H5.5v10h13v-10H16"/>'),agregar:svg('<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8.5v7M8.5 12h7"/>'),
 menu:svg('<circle cx="12" cy="5" r=".9"/><circle cx="12" cy="12" r=".9"/><circle cx="12" cy="19" r=".9"/>'),listo:svg('<path d="m5 12.5 4.5 4.5L19 7.5"/>'),
 todo:svg('<rect x="4" y="4" width="6.5" height="6.5" rx="1.6"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.6"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.6"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.6"/>'),
 pantalla:svg('<rect x="6.5" y="2.5" width="11" height="19" rx="2.6"/><path d="M11 18.5h2"/>'),nueva:svg('<path d="M20 11a8 8 0 0 0-14.3-4L4 9M4 4.5V9h4.5"/><path d="M4 13a8 8 0 0 0 14.3 4l1.7-2m0 4.5V15h-4.5"/>'),
 red:svg('<path d="M3 3l18 18"/><path d="M8.5 16.2a5 5 0 0 1 7 0M5.5 12.9A9.5 9.5 0 0 1 10 10.4m4.5.2a9.5 9.5 0 0 1 4 2.3M2.5 9.3a14 14 0 0 1 4-2.5m4-1.1a14 14 0 0 1 11 3.6"/><path d="M12 19.6h.01"/>')};
const APK='/descargas/kairoth.apk',K='kairoth.instalar';
let aviso=null; // el navegador permite instalar (beforeinstallprompt)

const guardado=v=>{try{if(v===undefined)return localStorage.getItem(K);localStorage.setItem(K,v)}catch(e){}return null};
const instalada=()=>['standalone','fullscreen','minimal-ui'].some(m=>matchMedia('(display-mode: '+m+')').matches)||navigator.standalone===true||document.referrer.startsWith('android-app://');
/* un iPad se presenta como Mac: lo distingue la pantalla táctil */
const plataforma=()=>{const u=navigator.userAgent||'';if(/iphone|ipad|ipod/i.test(u)||(/macintosh/i.test(u)&&navigator.maxTouchPoints>1))return'ios';return/android/i.test(u)||matchMedia('(max-width:767px) and (pointer:coarse)').matches?'android':'pc'};
const telefono=()=>plataforma()!=='pc'||matchMedia('(max-width:767px)').matches;

const PASOS={
 ios:[[I.compartir,'Toca <b>Compartir</b>','en la barra de Safari (el cuadro con una flecha hacia arriba).'],[I.agregar,'Elige <b>Agregar a inicio</b>','Si no aparece, baja un poco en la lista.'],[I.listo,'Confirma con <b>Agregar</b>','El ícono de Kairoth queda en tu pantalla de inicio.']],
 android:[[I.menu,'Abre el <b>menú ⋮</b> del navegador','en Chrome, arriba a la derecha.'],[I.agregar,'Toca <b>Instalar app</b>','o «Agregar a la pantalla principal».'],[I.listo,'Confirma con <b>Instalar</b>','El ícono de Kairoth queda junto a tus otras apps.']]};
const pasos=p=>`<ol class="ins-pasos">${PASOS[p].map(([i,t,d])=>`<li><i>${i}</i><span>${t}<small>${d}</small></span></li>`).join('')}</ol>`;
const NOTA_IOS='<p class="sm mut">¿Abriste el enlace desde WhatsApp u otra app? Ábrelo primero en Safari: ahí está el botón Compartir.</p>';

/* capturas de la app con datos ficticios; son las mismas del manifiesto */
const CAPTURAS=[['inicio','Inicio con tu siguiente tarea'],['menu','Todas las secciones en el menú'],['documento','Procedimientos paso a paso'],['procesos','Procesos y su avance'],['capturar','Fotos y notas en terreno']];

function accion(){
 const p=plataforma(),boton=`<button class="p" data-ins="ya">${NAVEG.icono('instalar')}Instalar la app</button>`;
 if(instalada())return`<p class="ins-ok">${I.listo}<span><b>Ya estás usando la app instalada.</b> Se actualiza sola; no tienes que descargar versiones nuevas.</span></p>`;
 if(p==='ios')return pasos('ios')+NOTA_IOS;
 if(p==='android')return aviso?`<div class="row">${boton}</div><p class="sm mut">Tu teléfono pedirá confirmar. Queda con su ícono, como cualquier otra app.</p>`:pasos('android');
 const enlace=location.origin+'/#instalar';
 return`<div class="ins-qr"><div id="ins-qr" class="cpcel-qr" aria-hidden="true"></div><div><p><b>Escanéalo con la cámara del teléfono.</b> Entra con tu mismo usuario y sigue los pasos que aparecen.</p>
  <p class="ins-url"><code id="ins-url">${esc(enlace)}</code><button class="sm" data-ins="copiar">Copiar enlace</button></p></div></div>
  ${aviso?'<p class="sm">También puedes <button class="lnk" data-ins="ya">instalarla en este computador</button>.</p>':''}`}

function vInstalar(){
 const p=plataforma(),ok=instalada();
 const otros=['android','ios'].filter(x=>ok||x!==p).map(x=>`<details class="card"><summary>${x==='ios'?'Pasos en iPhone y iPad':'Pasos en Android'}</summary>${pasos(x)}${x==='ios'?NOTA_IOS:''}</details>`).join('');
 return`<div class="ins"><section class="card ins-app" aria-labelledby="ins-h">
   <div class="ins-cab"><img src="/icons/icon-192.png" alt="" width="84" height="84"><div><h1 id="ins-h">Kairoth en tu teléfono</h1><p class="mut">Todo el sistema, con tu mismo usuario y tus mismos permisos.</p></div></div>
   ${accion()}</section>
  <ul class="ins-cap" tabindex="0" aria-label="Pantallas de la app en el teléfono, con datos de ejemplo">${CAPTURAS.map(([f,t])=>`<li><figure><img src="/capturas/${f}.webp" alt="" width="412" height="892" loading="lazy" decoding="async"><figcaption>${t}</figcaption></figure></li>`).join('')}</ul>
  <ul class="ins-mas">
   <li><i>${I.todo}</i><span><b>Está todo</b><small>Las mismas secciones del computador, ordenadas para usarlas con una mano.</small></span></li>
   <li><i>${I.pantalla}</i><span><b>A pantalla completa</b><small>Se abre desde su ícono, sin la barra del navegador.</small></span></li>
   <li><i>${I.nueva}</i><span><b>Siempre al día</b><small>Se actualiza sola y muestra los mismos datos que el computador.</small></span></li>
   <li><i>${I.red}</i><span><b>Sin señal</b><small>Abre con lo último que se descargó. Para anotar sin conexión, usa <a href="/movil/">Kairoth Terreno</a>.</small></span></li></ul>
  <div class="ins-otros">${otros}
   ${p==='ios'?'':`<details class="card"><summary>Archivo para Android (APK)</summary><p>Sirve cuando la empresa instala las apps en los teléfonos o el navegador no ofrece instalarla. Abre esta misma app.</p>
    <div class="row"><a class="btn" href="${APK}" download="kairoth.apk">${NAVEG.icono('bajar')}Descargar el APK</a></div>
    <p class="sm mut">Android pedirá permiso para instalar una app que no viene de Play Store. Acéptalo solo si la descargaste desde ${esc(location.host)}.</p></details>`}</div></div>`}

/* ---------- Inicio y entrada ---------- */
function tarjeta(){if(!telefono()||instalada()||guardado()||(window.DEMO&&window.DEMO.activa))return'';
 return`<section class="insb" aria-label="Instalar la app"><img src="/icons/icon-192.png" alt="" width="42" height="42"><p><b>Kairoth como app</b><span>Con su ícono y a pantalla completa.</span></p>
  ${aviso?'<button class="sm" data-ins="ya">Instalar</button>':'<a class="btn sm" href="#instalar">Instalar</a>'}<button class="insb-x" data-ins="no" aria-label="Ocultar este aviso">${NAVEG.icono('cerrar')}</button></section>`}
/* en el inicio de sesión: los pasos quedan a mano aunque todavía no se haya entrado */
function ayudaEntrada(){if(!telefono()||instalada())return'';const p=plataforma()==='ios'?'ios':'android';
 return`<details name="lg-ayuda" class="lg-app"><summary>Instalar la app en este teléfono</summary>${p==='android'&&aviso?'<p><button type="button" data-ins="ya">Instalar ahora</button></p>':'<p>Queda con su ícono y se abre a pantalla completa.</p>'+pasos(p)+(p==='ios'?NOTA_IOS:'')}</details>`}

/* número de pendientes sobre el ícono (donde el sistema lo permite) */
let globo=-1;
function poner(n){n=Math.max(0,Number(n)||0);if(n===globo||!instalada()||!navigator.setAppBadge)return;globo=n;
 try{(n?navigator.setAppBadge(n):navigator.clearAppBadge()).catch(()=>{})}catch(e){}}

const redibujar=()=>{const a=A();if(a&&a.ready&&['inicio','instalar'].includes(a.cur()))a.render()};
async function instalar(){if(!aviso){location.hash='#instalar';return}
 const e=aviso;aviso=null;e.prompt();let r='';try{r=(await e.userChoice).outcome}catch(x){}
 if(r==='accepted')guardado('si');redibujar()}
addEventListener('beforeinstallprompt',e=>{e.preventDefault();aviso=e;redibujar()});
addEventListener('appinstalled',()=>{aviso=null;guardado('si');redibujar();const a=A();if(a&&a.toast)a.toast('Kairoth quedó instalada en este equipo')});
document.addEventListener('click',async ev=>{const b=ev.target.closest&&ev.target.closest('[data-ins]');if(!b)return;const k=b.dataset.ins;
 if(k==='ya')instalar();
 else if(k==='no'){guardado('no');const c=b.closest('.insb');if(c)c.remove();A().toast('Aviso oculto. Siempre está en Menú → App del teléfono')}
 else if(k==='copiar'){try{await navigator.clipboard.writeText(document.getElementById('ins-url').textContent);A().toast('Enlace copiado')}catch(e){A().toast('Selecciona el enlace y cópialo')}}});

const antes=window.XAFTER;
window.XAFTER=function(r,m){if(antes)antes(r,m);if(r!=='instalar')return;document.title='Kairoth en tu teléfono · Kairoth';
 const q=document.getElementById('ins-qr');if(q&&window.PRO&&PRO.qrSVG)PRO.qrSVG(location.origin+'/#instalar').then(s=>{if(s&&q.isConnected)q.innerHTML=s})};
window.XV=Object.assign(window.XV||{},{instalar:vInstalar});
window.INSTALAR={tarjeta,ayudaEntrada,globo:poner,instalada,telefono};
})();
