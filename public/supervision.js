/* Supervisión del trabajo documental.
   - #supervision (supervisor y aprobador): indicadores, bandeja de revisión, correcciones por verificar, equipo en línea con
     su semáforo y actividad, estado de los documentos y avance por etapa.
   - #tablero (todos): tablero kanban de documentos (Por iniciar → En elaboración → Devueltos → En revisión → Aprobados) o de
     procesos (etapas por levantamiento). Se arrastra una tarjeta o se usa «Mover…»; cada movimiento pasa por la misma regla
     y el mismo formulario que dentro del documento (firma, requisitos, observaciones).
   - #persona-<usuario> (supervisor y aprobador, o la propia persona) y #mi-avance (quien crea documentos): indicadores,
     lo que tiene por corregir, su tablero, la retroalimentación recibida, su actividad y sus evaluaciones.
   - En el documento y en el editor: responsable, plazo y observaciones del supervisor junto al campo que hay que corregir.
   Las reglas viven en public/revisiones.js (las mismas que aplica el servidor en api/revision.js). */
(function(){
const A=()=>window.APP,RV=window.Revisiones,h=window.escapeHTML,enc=encodeURIComponent;
const plq=(n,u,v)=>n===1?u:v;
const ROL={admin:'Supervisor',aprobador:'Aprobador',editor:'Creador de documentos',validador:'Validador / Operador',lector:'Solo lectura'};
const ESCRIBE=r=>['admin','aprobador','editor'].includes(r);
const CRIT={calidad:'Calidad de los documentos',plazos:'Cumplimiento de plazos',autonomia:'Autonomía',colaboracion:'Respuesta a las observaciones'};
const ESCALA=['','Insuficiente','En desarrollo','Cumple','Muy bien','Destacado'];
const DIAS=['dom','lun','mar','mié','jue','vie','sáb'];
const docH=c=>'#poev-'+String(c).toLowerCase();
const perH=n=>'#persona-'+enc(n);
const ini=n=>String(n||'?').split(/[\s._-]+/).filter(Boolean).slice(0,2).map(x=>x[0]).join('').toUpperCase()||'?';
const pctTxt=x=>x==null?'–':Math.round(x*100)+'%';
const hoyCL=()=>Region.hoyAqui(); // «hoy» en la zona horaria de la organización
const hoy=()=>(EQ&&EQ.hoy)||hoyCL();
function hace(ts){const t=Date.parse(ts);if(!isFinite(t))return'';const s=(Date.now()-t)/1e3;
  if(s<90)return'hace un momento';if(s<3600)return`hace ${Math.round(s/60)} min`;if(s<86400)return`hace ${Math.round(s/3600)} h`;
  const d=Math.floor(s/86400);if(d<2)return'ayer';if(d<30)return`hace ${d} días`;return'el '+new Date(t).toLocaleDateString(Region.idioma(),{timeZone:Region.zona()})}
const fdt=ts=>{const t=Date.parse(ts);return isFinite(t)?new Date(t).toLocaleString(Region.idioma(),{timeZone:Region.zona(),dateStyle:'short',timeStyle:'short'}):''};
const diasDesde=ts=>{const t=Date.parse(ts);return isFinite(t)?Math.max(0,Math.floor((Date.now()-t)/864e5)):null};
function ultDias(n){const t=Date.parse(hoy()+'T12:00:00Z'),o=[];for(let i=n-1;i>=0;i--)o.push(new Date(t-i*864e5).toISOString().slice(0,10));return o}
const diaLbl=d=>{const x=new Date(d+'T12:00:00Z');return DIAS[x.getUTCDay()]+' '+x.getUTCDate()};
/* pantalla donde está una persona (la envía su app cada 6 s; ver shim.js) */
function lugar(d){if(!d)return'';let s=String(d);try{s=decodeURIComponent(s)}catch(e){}
  if(s.startsWith('editor:'))return s==='editor:nuevo'?'creando un documento':'editando '+s.slice(7).toUpperCase();
  if(s.startsWith('poev-'))return'en el documento '+s.slice(5).toUpperCase();if(s.startsWith('entrenar-'))return'capacitando con '+s.slice(9).toUpperCase();
  if(s.startsWith('proceso-'))return'en la etapa '+s.slice(8);if(s.startsWith('persona-'))return'en Supervisión';if(s.startsWith('maquina-'))return'en Máquinas';
  return'en '+({inicio:'Inicio',supervision:'Supervisión',tablero:'el Tablero','mi-avance':'Mi trabajo',manuales:'Documentos',procesos:'Procesos',maquinas:'Máquinas',subir:'Subir',mas:'Más',maestra:'la Lista maestra',auditoria:'Auditoría',ajustes:'Configuración',pendientes:'Pendientes'}[s]||s)}
window.kDonde=()=>{const b=document.querySelector('#modal .box[aria-label]');if(b&&document.getElementById('ed')){const t=b.getAttribute('aria-label');return t.startsWith('Editar ')?'editor:'+t.slice(7):'editor:nuevo'}return''};

/* ---------- equipo (api/equipo.js) ---------- */
let EQ=null,EQt=0,EQp=null,EQerr=0;
const J=r=>r.ok?r.json():r.json().catch(()=>({})).then(d=>{throw new Error(d.error||'Error '+r.status)});
function cargarEquipo(force){
  const a=A();if(!a||!a.db||!a.me().name)return Promise.resolve(EQ); // antes de iniciar sesión no se pide nada
  if(EQp)return EQp;if(!force&&EQ&&Date.now()-EQt<20e3)return Promise.resolve(EQ);if(!force&&!EQ&&Date.now()-EQerr<5e3)return Promise.resolve(null);
  EQp=fetch('/api/equipo',{credentials:'same-origin'}).then(J).then(d=>{EQ=d;EQt=Date.now();return d}).catch(()=>{EQerr=Date.now();return EQ}).finally(()=>{EQp=null});return EQp}
const MIAS=r=>r==='supervision'||r==='tablero'||r==='mi-avance'||r==='inicio'||r.startsWith('persona-')||r.startsWith('poev-');
function redibujar(){const a=A();if(!a||!MIAS(a.cur()))return;const ae=document.activeElement,m=document.getElementById('main');
  if(ae&&m&&m.contains(ae)&&/INPUT|SELECT|TEXTAREA/.test(ae.tagName))return;
  // Una respuesta tardía del equipo no debe quitar el foco al dato que abrió el lector.
  if(a.cur().startsWith('poev-')){
    const panel=m.querySelector('.sv-doc'),codigo=a.cur().slice(5).toUpperCase(),p=a.S().poev[codigo];
    if(panel&&p&&!panel.contains(ae))panel.outerHTML=panelDoc({...p,codigo});
    return;
  }
  a.render()}
const pedir=()=>{if(!EQ||Date.now()-EQt>=20e3)cargarEquipo().then(d=>{if(d)redibujar()})};
setInterval(()=>{const a=A();if(!a||document.hidden||!a.db)return;const r=a.cur();if(r==='supervision'||r==='tablero'||r==='mi-avance'||r.startsWith('persona-'))cargarEquipo(true).then(d=>{if(d)redibujar()})},30e3);
const gente=()=>(EQ&&EQ.equipo)||[];
const persona=n=>gente().find(x=>x.name.toLowerCase()===String(n||'').toLowerCase())||null;
const nombres=()=>EQ?new Set(gente().map(x=>x.name.toLowerCase())):null;
const actDe=n=>(EQ&&EQ.actividad&&EQ.actividad[n])||{dias:{},total:0,docs:0,ultima:null};
const yo=()=>((A().me()||{}).name)||'';
const metr=usr=>{const a=A();return RV.metricas(a.activos(),usr,{hoy:hoy(),nombres:nombres(),pct:a.progreso})};
const resp=p=>RV.responsable(p,nombres());
function av(n,cls){const g=persona(n),on=g&&g.enLinea;return`<span class="av ${cls||''}" aria-hidden="true">${h(ini(n))}${on?'<i class="dot"></i>':''}</span>`}
function estadoLinea(g){if(!g)return'';if(g.enLinea)return`<span class="online"><i aria-hidden="true"></i>En línea${g.donde?' · '+h(lugar(g.donde)):''}</span>`;
  const a=actDe(g.name),t=g.visto||(a.ultima&&a.ultima.at)||g.last_login;return`<span class="mut sm">${t?'Visto '+h(hace(t)):'Todavía no ingresa'}</span>`}

/* ---------- escritura (api/revision.js) ---------- */
async function api(body){const a=A();if(a.db&&a.db.offline)throw new Error('Sin conexión: no se puede guardar ahora');
  return J(await fetch('/api/revision',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}))}
async function enviar(body,btn,ok){const a=A();if(btn)btn.disabled=true;
  try{await api(body);if(ok)ok();if(a.db&&a.db.refrescar)await a.db.refrescar()}catch(e){a.toast(e.message)}finally{if(btn&&btn.isConnected)btn.disabled=false}}

/* ---------- gráficos (paleta validada de estados; ver styles.css .k-*) ---------- */
function barra(col,{alto,etiqueta,enlace}={}){const tot=RV.COLUMNAS.reduce((s,c)=>s+(col[c.id]||0),0);
  if(!tot)return`<div class="sgb sgb-vacia${alto?' sgb-alto':''}" role="img" aria-label="${h(etiqueta||'Sin documentos')}: sin documentos"></div>`;
  const seg=RV.COLUMNAS.filter(c=>col[c.id]).map(c=>{const n=col[c.id],t=`${c.t}: ${n} de ${tot} (${Math.round(n/tot*100)}%)`;
    return enlace?`<a class="sgb-s k-${c.id}" style="flex:${n} 1 0" href="${enlace(c.id)}" data-tip="${h(t)}" aria-label="${h(t)}"></a>`:`<span class="sgb-s k-${c.id}" style="flex:${n} 1 0" data-tip="${h(t)}"></span>`}).join('');
  return`<div class="sgb${alto?' sgb-alto':''}" role="group" aria-label="${h(etiqueta||'Estado de los documentos')}">${seg}</div>`}
function leyenda(col){const tot=RV.COLUMNAS.reduce((s,c)=>s+(col[c.id]||0),0)||1;
  return`<ul class="sgb-l">${RV.COLUMNAS.map(c=>`<li><i class="k-${c.id}" aria-hidden="true"></i>${h(c.t)} <b>${col[c.id]||0}</b> <span class="mut">${Math.round((col[c.id]||0)/tot*100)}%</span></li>`).join('')}</ul>`}
const tope=m=>{if(m<=4)return 4;const p=Math.pow(10,Math.floor(Math.log10(m))),f=m/p;return(f<=2?2:f<=5?5:10)*p};
/* columnas de una sola serie, con su tabla (dataviz: una serie no lleva leyenda; el detalle va en el tooltip y la tabla) */
function columnas(D,{titulo,unidad='acciones',porPersona}={}){const max=Math.max(0,...D.map(d=>d.n)),T=tope(max||1),tot=D.reduce((s,d)=>s+d.n,0);
  const tip=d=>`${diaLbl(d.k)}: ${d.n} ${d.n===1?(unidad==='acciones'?'acción':unidad):unidad}${d.det?' · '+d.det:''}`;
  return`<div class="cc" role="group" aria-label="${h(titulo)}: ${tot} ${unidad} en ${D.length} días">
   <div class="cc-y" aria-hidden="true"><span style="bottom:100%">${T}</span><span style="bottom:50%">${T/2}</span><span style="bottom:0">0</span></div>
   <div class="cc-p"><i class="cc-g" style="bottom:50%"></i><i class="cc-g" style="bottom:100%"></i>${D.map(d=>`<button type="button" class="cc-c" data-tip="${h(tip(d))}" aria-label="${h(tip(d))}"><span style="height:${d.n?Math.max(2,d.n/T*100):0}%"></span></button>`).join('')}</div>
   <div class="cc-x" aria-hidden="true">${D.map((d,i)=>`<span>${(D.length-1-i)%2?'':h(diaLbl(d.k).split(' ')[1])}</span>`).join('')}</div></div>
   <details class="cc-t"><summary class="sm">Ver como tabla</summary><table><thead><tr><th>Día</th><th>${h(unidad[0].toUpperCase()+unidad.slice(1))}</th>${porPersona?'<th>Detalle</th>':''}</tr></thead><tbody>${D.map(d=>`<tr><td>${h(diaLbl(d.k))}</td><td>${d.n}</td>${porPersona?`<td>${h(d.det||'')}</td>`:''}</tr>`).join('')}</tbody></table></details>`}
function chispa(dias,n=14){const D=ultDias(n),v=D.map(d=>dias[d]||0),T=Math.max(1,...v),tot=v.reduce((s,x)=>s+x,0);
  return`<span class="spk" role="img" aria-label="${tot} ${plq(tot,'acción','acciones')} en los últimos ${n} días">${v.map((x,i)=>`<i style="height:${x?Math.max(8,x/T*100):0}%" title="${h(diaLbl(D[i]))}: ${x}"></i>`).join('')}</span>`}
/* tooltip compartido */
const tip=document.createElement('div');tip.className='svtip';tip.setAttribute('role','tooltip');tip.hidden=true;
function verTip(el){const t=el&&el.dataset.tip;if(!t){tip.hidden=true;return}if(!tip.isConnected)document.body.append(tip);tip.textContent=t;tip.hidden=false;
  const r=el.getBoundingClientRect(),w=tip.offsetWidth;tip.style.left=Math.max(6,Math.min(innerWidth-w-6,r.left+r.width/2-w/2))+'px';tip.style.top=(r.top+scrollY-tip.offsetHeight-8)+'px'}
['pointerover','focusin'].forEach(e=>document.addEventListener(e,ev=>{const el=ev.target.closest&&ev.target.closest('[data-tip]');if(el)verTip(el)}));
['pointerout','focusout'].forEach(e=>document.addEventListener(e,ev=>{const el=ev.target.closest&&ev.target.closest('[data-tip]');if(el)tip.hidden=true}));
addEventListener('scroll',()=>{tip.hidden=true},{passive:true});

/* ---------- semáforo y tarjetas de persona ---------- */
const SEM={ok:['✓','sem-ok'],atencion:['!','sem-at'],riesgo:['▲','sem-r']};
function semaforo(s,todos){return`<span class="sem ${SEM[s.nivel][1]}"><b aria-hidden="true">${SEM[s.nivel][0]}</b>${h(s.t)}</span>${s.motivos.length?`<ul class="sem-m">${(todos?s.motivos:s.motivos.slice(0,2)).map(x=>`<li>${h(x)}</li>`).join('')}</ul>`:''}`}
function tarjetaPersona(g){const m=metr(g.name),ac=actDe(g.name),s=RV.semaforo(m,ac),es=ESCRIBE(g.role);
  return`<article class="card eqc"><div class="eqh">${av(g.name,'lg')}<div><a href="${perH(g.name)}" class="eqn">${h(g.name)}</a><small>${h(ROL[g.role]||g.role)}</small>${estadoLinea(g)}</div></div>
   ${es?`<div class="eqs">${semaforo(s)}</div><dl class="eqk"><div><dt>A cargo</dt><dd>${m.total}</dd></div><div><dt>En revisión</dt><dd>${m.col.rev}</dd></div><div><dt>Devueltos</dt><dd>${m.col.dev}</dd></div><div><dt>Vencidos</dt><dd class="${m.vencidos?'pc':''}">${m.vencidos}</dd></div></dl>`:'<p class="sm mut" style="margin:8px 0">Consulta documentos; no elabora.</p>'}
   <div class="eqa"><span class="sm mut">Actividad, 14 días</span>${chispa(ac.dias)}<span class="sm"><b>${ac.total}</b> en 30 días</span></div>
   <a class="btn sm" href="${perH(g.name)}">Ver avance y evaluar</a></article>`}

/* ---------- SUPERVISIÓN ---------- */
function vSupervision(){const a=A();pedir();
  if(!a.canAprob)return`<div class="card" role="note" style="margin-top:18px"><h1 style="font-size:1.6rem">Supervisión</h1><p>Esta pantalla es del supervisor y de los aprobadores. Tu avance y lo que te observaron están en <a href="#mi-avance">Mi trabajo</a>.</p></div>`;
  const L=a.activos(),M=metr(null),emp=a.EMP(),eq=gente(),on=eq.filter(g=>g.enLinea);
  const rev=L.filter(p=>p.estado==='En revisión').sort((x,y)=>String(RV.desde(x)||'').localeCompare(String(RV.desde(y)||'')));
  const verif=L.flatMap(p=>RV.porVerificar(p).map(x=>({p,...x})));
  const sinR=L.filter(p=>p.estado!=='Aprobado'&&!resp(p).usr);
  const kpi=(href,lbl,val,sub)=>`<a class="card kpi-a" href="${href.startsWith('#sv-')?'#supervision':href}"${href.startsWith('#sv-')?` data-sv="ir" data-to="#supervision" data-y="${href}"`:''}><span>${lbl}</span><b>${val}</b>${sub?`<small>${sub}</small>`:''}</a>`;
  const masAnt=rev[0]&&diasDesde(RV.desde(rev[0]));
  const kp=`<div class="kpis sv-k">
    ${kpi('#sv-bandeja','Por revisar',rev.length,rev.length?`el más antiguo espera ${masAnt?masAnt+' '+plq(masAnt,'día','días'):'desde hoy'}`:'Nada esperando')}
    ${kpi('#tablero?col=dev','Devueltos',M.col.dev,`${M.obs.abiertas} ${plq(M.obs.abiertas,'observación','observaciones')} por corregir`)}
    ${kpi('#sv-verif','Correcciones por verificar',verif.length,verif.length?'Confirmar o reabrir':'Nada por verificar')}
    ${kpi('#tablero?solo=plazo','Vencidos',`<span class="${M.vencidos?'pc':''}">${M.vencidos}</span>`,`${M.porVencer} ${plq(M.porVencer,'vence','vencen')} en 7 días`)}
    ${kpi('#tablero?col=apr','Aprobados',`${M.col.apr}<small> de ${M.total}</small>`,M.aprobados?`${pctTxt(M.tasaPrimera)} a la primera`:'Aún sin aprobados')}
    ${kpi('#sv-equipo','En línea ahora',EQ?`${on.length}<small> de ${eq.length}</small>`:'…',EQ?(on.length?on.map(g=>h(g.name)).join(', '):'Nadie conectado'):'Cargando el equipo')}
  </div>`;
  const bandeja=rev.length?`<ul class="bx">${rev.map(p=>{const e=a.EVAL(p),d=diasDesde(RV.desde(p)),pv=RV.porVerificar(p).length,env=(p.envioRevision||{}).usr;
    return`<li><div class="bx-d"><a href="${docH(p.codigo)}"><b>${h(p.codigo)}</b> ${h(p.titulo||'')}</a><small>${env?'Enviado por '+h(env):'En revisión'}${d!=null?` · ${d?'hace '+d+' '+plq(d,'día','días'):'hoy'}`:''} · v${h(p.version||0)}${p.plazo?' · plazo '+h(a.fmtD(p.plazo)):''}</small></div>
     <div class="bx-m">${a.pgBar(a.progreso(p),'Avance de '+p.codigo)}<small>${e.aprobar.length?`<span class="pc">${e.aprobar.length} ${plq(e.aprobar.length,'requisito impide','requisitos impiden')} aprobar</span>`:'Cumple los requisitos para aprobar'}${pv?` · ${pv} ${plq(pv,'corrección','correcciones')} por verificar`:''}</small></div>
     <div class="row"><a class="btn p sm" href="${docH(p.codigo)}">Revisar</a><button class="sm" data-sv="devolver" data-c="${h(p.codigo)}">Devolver con observaciones</button></div></li>`}).join('')}</ul>`:'<p class="mut">No hay documentos esperando revisión.</p>';
  const ver=verif.length?`<ul class="obl">${verif.slice(0,12).map(({p,r,o})=>obsItem(p,r,o,{doc:true})).join('')}</ul>${verif.length>12?`<p class="sm mut">y ${verif.length-12} más en sus documentos.</p>`:''}`:'<p class="mut">No hay correcciones esperando tu verificación.</p>';
  const dias=ultDias(14),AC=(EQ&&EQ.actividad)||{};
  const serie=dias.map(k=>{const per=Object.entries(AC).map(([n,x])=>[n,x.dias[k]||0]).filter(x=>x[1]);return{k,n:per.reduce((s,x)=>s+x[1],0),det:per.map(([n,v])=>n+' '+v).join(', ')}});
  const E=a.etapas(),porEt=E.map(e=>{const ds=L.filter(p=>p.etapa===e.id),col={sin:0,ela:0,dev:0,rev:0,apr:0};ds.forEach(p=>{const c=RV.columna(p);if(c)col[c]++});return{e,ds,col}}).filter(x=>x.ds.length);
  const lev={};E.forEach(e=>{const l=e.lev||'Por levantar';lev[l]=(lev[l]||0)+1});
  return`<div class="pgh sv-cab"><div><p class="eyebrow">${h(emp.nombre||'Kairoth')}</p><h1>Supervisión</h1></div><div class="row"><a class="btn" href="#tablero">Tablero de documentos</a><a class="btn" href="#tablero?vista=procesos">Tablero de procesos</a></div></div>
  <p class="mut sv-int">Selecciona un indicador para ver los documentos o las personas.</p>
  ${kp}
  <div class="sv-g">
   <section class="card" id="sv-bandeja" aria-labelledby="svb-h"><h2 id="svb-h">Bandeja de revisión</h2>${rev.length?'<p class="sm mut">Los más antiguos aparecen primero. Al devolver un documento, indica qué corregir en cada campo.</p>':''}${bandeja}</section>
   <section class="card" id="sv-verif" aria-labelledby="svv-h"><h2 id="svv-h">Correcciones por verificar</h2>${verif.length?'<p class="sm mut">Confirma cada corrección o reabre la observación con un comentario.</p>':''}${ver}</section>
  </div>
  <section class="sv-sec" id="sv-equipo" aria-labelledby="sve-h"><div class="pgh" style="margin:0 0 12px"><h2 id="sve-h" style="margin:0">Equipo</h2>${sinR.length?`<a class="btn sm" href="#tablero?persona=__sin">${sinR.length} ${plq(sinR.length,'documento sin responsable','documentos sin responsable')} · Asignar</a>`:''}</div>
   ${EQ?`<div class="eqg">${eq.map(tarjetaPersona).join('')}</div><p class="sm mut notap">«En línea» = la app abierta en los últimos 75 segundos. El semáforo nunca es un puntaje: dice qué mirar y por qué (plazos vencidos, observaciones sin corregir hace más de 3 días o sin actividad con trabajo pendiente).</p>`:'<p class="mut">Cargando el equipo…</p>'}</section>
  <div class="sv-g">
   <section class="card" aria-labelledby="svs-h"><h2 id="svs-h">Estado de los documentos</h2><p class="sm mut">${M.total} ${plq(M.total,'documento vigente o en preparación','documentos vigentes o en preparación')} (sin obsoletos). Toca un tramo para ver esos documentos en el tablero.</p>
    ${barra(M.col,{alto:true,etiqueta:'Documentos por estado',enlace:c=>'#tablero?col='+c})}${leyenda(M.col)}
    ${porEt.length?`<h3 class="sv-h3">Por etapa</h3><ul class="etb2">${porEt.map(({e,ds,col})=>`<li><a href="#tablero?etapa=${enc(e.id)}"><b>${h(e.id)}</b> ${h(e.nombre||'')}</a><span class="sm mut">${col.apr} de ${ds.length} ${plq(ds.length,'aprobado','aprobados')}</span>${barra(col,{etiqueta:'Etapa '+e.id})}</li>`).join('')}</ul>`:''}
    ${E.length?`<p class="sm" style="margin:12px 0 0">Procesos: ${['Por levantar','En levantamiento','Levantado','Validado'].map(l=>`${lev[l]||0} ${l.toLowerCase()}`).join(' · ')}. <a href="#tablero?vista=procesos">Ver tablero de procesos</a></p>`:''}</section>
   <section class="card" aria-labelledby="sva-h"><h2 id="sva-h">Actividad del equipo</h2><p class="sm mut">Acciones registradas por día en los últimos 14 días (crear, editar, enviar, corregir, aprobar…). Pasa el cursor o el foco por una columna para ver el detalle por persona.</p>
    ${EQ?columnas(serie,{titulo:'Actividad del equipo',porPersona:true}):'<p class="mut">Cargando…</p>'}</section>
  </div>`}

/* ---------- observaciones ---------- */
const ESTOBS={abierta:['●','ob-a'],corregida:['✎','ob-c'],verificada:['✓','ob-v']};
function irBtn(p,o){const d=o.donde||{};if(!d.campo&&!d.ancla)return'';const ed=A().editable(p);
  return`<button class="sm" data-act="ircampo" data-c="${h(p.codigo)}" data-k="${h(d.campo||'')}" data-a="${h(d.ancla||'')}">${ed?'Ir al campo':'Ver dónde'}</button>`}
function obsItem(p,r,o,opt={}){const a=A(),me=yo(),e=ESTOBS[o.estado]||ESTOBS.abierta,dat=`data-c="${h(p.codigo)}" data-r="${h(r.id)}" data-o="${h(o.id)}"`;
  const vig=r.decision!==('aprobado')&&+r.v===(+p.version||0),btn=[];
  if(!opt.lectura){
    if(!opt.doc)btn.push(irBtn(p,o));
    if(vig&&a.canW&&o.estado==='abierta'&&r.decision!=='aprobado')btn.push(`<button class="sm p" data-sv="responder" ${dat}>Marcar como corregida</button>`);
    if(o.estado==='corregida'&&a.canW&&!a.canAprob&&o.resp&&o.resp.usr===me)btn.push(`<button class="sm" data-sv="deshacer" ${dat}>Deshacer</button>`);
    if(o.estado==='corregida'&&a.canAprob)btn.push(`<button class="sm p" data-sv="verificar" ${dat}>Verificar ✓</button><button class="sm" data-sv="reabrir" ${dat}>Reabrir</button>`);
    if(r.decision==='aprobado'&&o.estado==='abierta'&&a.canAprob)btn.push(`<button class="sm" data-sv="verificar" ${dat}>Aplicada ✓</button>`);
  }
  return`<li class="ob ${e[1]}">${opt.doc?`<a class="ob-doc" href="${docH(p.codigo)}"><b>${h(p.codigo)}</b> ${h(p.titulo||'')}</a>`:''}
   <div class="ob-h"><span class="chip ob-t">${h(RV.TIPOS[o.tipo]||o.tipo)}</span>${o.donde&&o.donde.ubic?`<span class="ob-u">${h(o.donde.ubic)}</span>`:''}<span class="ob-e"><b aria-hidden="true">${e[0]}</b>${h(r.decision==='aprobado'&&o.estado==='abierta'?'Sugerencia para la próxima versión':RV.ESTADOS[o.estado]||o.estado)}</span></div>
   <p class="ob-x">${h(o.texto)}</p>
   ${o.resp?`<p class="ob-r"><b>${h(o.resp.usr)}</b> la marcó corregida ${h(hace(o.resp.ts))}${o.resp.texto?`: «${h(o.resp.texto)}»`:''}</p>`:''}
   ${o.reab?`<p class="ob-r ob-rr"><b>${h(o.reab.usr)}</b> la reabrió ${h(hace(o.reab.ts))}${o.reab.texto?`: «${h(o.reab.texto)}»`:''}</p>`:''}
   ${o.verif?`<p class="ob-r"><b>${h(o.verif.usr)}</b> la verificó ${h(hace(o.verif.ts))}</p>`:''}
   ${btn.filter(Boolean).length?`<div class="row">${opt.doc?irBtn(p,o):''}${btn.join('')}</div>`:opt.doc?`<div class="row">${irBtn(p,o)}</div>`:''}</li>`}
function rondaHTML(p,r,opt){const o=r.obs||[];
  return`<div class="rd rd-${r.decision}"><p class="rd-h"><b>${h(RV.DECISIONES[r.decision]||r.decision)}</b> · ${h(r.usr)} · ${h(fdt(r.ts))} · v${h(r.v)}</p>${r.comentario?`<blockquote>${h(r.comentario)}</blockquote>`:''}${o.length?`<ul class="obl">${o.map(x=>obsItem(p,r,x,opt)).join('')}</ul>`:''}</div>`}
/* panel del documento: responsable, plazo y observaciones */
function panelDoc(P){const a=A(),p=P,est=p.estado||'Borrador';if(est==='Obsoleto')return'';pedir();
  const R=RV.rondas(p).slice().sort((x,y)=>String(y.ts).localeCompare(String(x.ts))),v=+p.version||0,rs=resp(p);
  /* a la vista: lo de esta versión (lo aprobado, si está aprobado) con algo sin verificar o la última ronda; y las sugerencias de una aprobación aún sin aplicar */
  const act=r=>+r.v===v&&(r.decision==='aprobado'?est==='Aprobado':est!=='Aprobado'),ult=R.find(act);
  const vig=R.filter(r=>act(r)&&((r.obs||[]).some(o=>o.estado!=='verificada')||r===ult)||r.decision==='aprobado'&&est!=='Aprobado'&&(r.obs||[]).some(o=>o.estado==='abierta'));
  const hist=R.filter(r=>!vig.includes(r)),pend=RV.pendientes(p).length,pv=RV.porVerificar(p).length;
  const plazo=p.plazo?`<span class="chip ${RV.vencido(p,hoy())?'venc':RV.porVencer(p,hoy())?'pvenc':''}">${RV.vencido(p,hoy())?'Vencido · ':''}Plazo ${h(a.fmtD(p.plazo))}</span>`:'';
  const btn=a.canAprob?`<button class="sm" data-sv="asignar" data-c="${h(p.codigo)}">${p.asignado?'Reasignar o cambiar plazo':'Asignar responsable y plazo'}</button>`:a.canW&&!p.asignado&&est!=='Aprobado'?`<button class="sm" data-sv="tomar" data-c="${h(p.codigo)}">Tomar este documento</button>`:'';
  const linea=`<div class="sv-resp"><span>${rs.usr?`${av(rs.usr,'sm')}Responsable: <b>${h(rs.usr)}</b>${rs.inferido?' <span class="mut sm">(según el historial; sin asignar)</span>':''}`:'<span class="mut">Sin responsable asignado</span>'}</span>${plazo}${btn}</div>`;
  if(!R.length)return`<div class="card sv-doc">${linea}</div>`;
  const tit=pend?`${pend} ${plq(pend,'observación por corregir','observaciones por corregir')}`:pv?`${pv} ${plq(pv,'corrección espera','correcciones esperan')} verificación`:'Observaciones de revisión';
  const ayuda=pend&&a.canW&&!a.canAprob?'<p class="sm">Corrige cada punto (el botón «Ir al campo» abre el editor justo ahí), márcalo como corregido y vuelve a enviar a revisión.</p>':pv&&a.canAprob?'<p class="sm">Revisa los cambios y verifica cada corrección o reábrela con un comentario.</p>':'';
  return`<section class="card sv-doc ${pend?'sv-doc-dev':''}" aria-labelledby="svd-h">${linea}<h2 id="svd-h">${h(tit)}</h2>${ayuda}
   ${vig.map(r=>rondaHTML(p,r)).join('')||'<p class="sm mut">Todo lo observado en esta versión está verificado.</p>'}
   ${hist.length?`<details class="rd-hist"><summary class="sm">Historial de revisión (${hist.length} ${plq(hist.length,'ronda anterior','rondas anteriores')})</summary>${hist.map(r=>rondaHTML(p,r,{lectura:true})).join('')}</details>`:''}</section>`}
/* dentro del editor: lo que falta corregir, con un botón que lleva al campo */
function panelEditor(code){const p=code&&A().S().poev[code];if(!p)return'';const L=RV.pendientes({...p,codigo:code});if(!L.length)return'';
  return`<details class="rec sv-ed" open><summary><b>${L.length} ${plq(L.length,'observación del supervisor por corregir','observaciones del supervisor por corregir')}</b></summary><ol>${L.map(({o})=>{const d=o.donde||{};
    return`<li><span class="chip ob-t">${h(RV.TIPOS[o.tipo]||o.tipo)}</span> ${d.ubic?`<span class="mut sm">${h(d.ubic)}:</span> `:''}${h(o.texto)} ${d.campo||d.ancla?`<button type="button" class="sm" data-sv="edir" data-campo="${h(d.campo||'')}" data-a="${h(d.ancla||'')}">Ir</button>`:''}</li>`}).join('')}</ol><p class="sm mut" style="margin:6px 0 0">Después de guardar, márcalas como corregidas en el documento para que el supervisor las verifique.</p></details>`}
function avisoEnvio(p){const n=RV.pendientes(p).length;return n?`<p class="rec" role="note"><b>${n} ${plq(n,'observación sigue','observaciones siguen')} sin marcar como corregida.</b> Puedes enviarlo igual, pero el supervisor verá que están abiertas.</p>`:''}

/* ---------- formulario de observaciones (devolver, comentar, nota de aprobación) ---------- */
let NOTA=null;
function lugares(p){const a=A(),sk=window.Secciones.sk,L=[{ubic:'Todo el documento'}];
  a.secciones(a.tipoDe(p)).forEach(s=>L.push({ubic:'Sección «'+s.t+'»',ancla:'es-'+sk(s.id)}));
  (p.pasos||[]).forEach((x,i)=>L.push({ubic:`Paso ${i+1}${x.accion?': '+String(x.accion).slice(0,40):''}`,campo:`pasos.${i}.accion`,ancla:''}));return L}
function abrirNota(code,modo){const a=A(),p=a.S().poev[code];if(!p)return;const P={...p,codigo:code};
  NOTA={code,modo,obs:[],L:lugares(P),ev:a.EVAL(P).aprobar};if(modo==='devolver')NOTA.obs.push({tipo:'corregir',texto:'',d:0});
  const T={devolver:['Devolver con observaciones','El documento vuelve a borrador. Quien lo elabora verá cada observación junto al campo que hay que corregir, la marcará como corregida y lo volverá a enviar.','Devolver al borrador'],
    comentario:['Dejar observaciones','El documento no cambia de estado. Sirve para orientar mientras se elabora o antes de decidir.','Guardar observaciones'],
    aprobado:['Nota de aprobación','Quedan como sugerencias para la próxima versión. El documento sigue aprobado.','Guardar nota']}[modo];
  a.modal(T[0]+' · '+code,`<p><b>${h(code)}</b> · ${h(p.titulo||'')}</p><p class="rec">${T[1]}</p>
   <label for="svc">Comentario general</label><textarea id="svc" rows="3" maxlength="2000" placeholder="${modo==='devolver'?'Ej.: Buen avance; faltan los criterios de aceptación y la foto de la prensa.':'Comentario'}"></textarea>
   <h3 style="margin:16px 0 6px">${modo==='aprobado'?'Sugerencias':'Observaciones'}</h3><ol class="svl" id="svl"></ol>
   <div class="row"><button type="button" data-sv="obs-add">+ Agregar ${modo==='aprobado'?'sugerencia':'observación'}</button>${NOTA.ev.length&&modo!=='aprobado'?`<button type="button" data-sv="obs-eval">Agregar lo que falta según la evaluación (${NOTA.ev.length})</button>`:''}</div>
   <p class="sm mut" id="svn" aria-live="polite"></p>`,`<button class="p" data-sv="nota-ok">${T[2]}</button>`,'#modal2');
  dibujarObs();const t=document.getElementById(modo==='devolver'?'svo-0':'svc');if(t)t.focus()}
function dibujarObs(){const ol=document.getElementById('svl');if(!ol||!NOTA)return;const ap=NOTA.modo==='aprobado';
  ol.innerHTML=NOTA.obs.map((o,i)=>`<li><div class="row svl-r">${ap?'':`<select data-svi="tipo" data-i="${i}" aria-label="Tipo de observación ${i+1}">${Object.entries(RV.TIPOS).map(([k,t])=>`<option value="${k}" ${o.tipo===k?'selected':''}>${t}</option>`).join('')}</select>`}
    <select data-svi="d" data-i="${i}" aria-label="Dónde (observación ${i+1})">${NOTA.L.map((l,j)=>`<option value="${j}" ${o.d===j?'selected':''}>${h(l.ubic)}</option>`).join('')}</select>
    <button type="button" class="x sm" data-sv="obs-del" data-i="${i}" aria-label="Quitar observación ${i+1}">Quitar</button></div>
    <textarea id="svo-${i}" data-svi="texto" data-i="${i}" rows="2" maxlength="1000" aria-label="Texto de la observación ${i+1}" placeholder="${ap?'Qué mejorar en la próxima versión':'Qué falta o qué corregir, y cómo'}">${h(o.texto)}</textarea></li>`).join('');
  const n=NOTA.obs.filter(o=>o.texto.trim()).length,s=document.getElementById('svn');if(s)s.textContent=n?`${n} ${plq(n,'observación lista','observaciones listas')}`:''}
async function notaOk(btn){const a=A(),c=(document.getElementById('svc')||{}).value||'';
  const obs=NOTA.obs.filter(o=>o.texto.trim()).map(o=>{const l=NOTA.L[o.d]||NOTA.L[0];return{tipo:o.tipo,texto:o.texto.trim(),donde:{ubic:l.ubic,campo:l.campo||'',ancla:l.ancla||''}}});
  if(!obs.length&&!c.trim()){a.toast('Escribe qué falta o qué mejorar: al menos una observación o un comentario');return}
  const {code,modo}=NOTA,body=modo==='devolver'?{action:'devolver',codigo:code,comentario:c,obs}:{action:'comentar',codigo:code,decision:modo==='aprobado'?'aprobado':'comentario',comentario:c,obs};
  await enviar(body,btn,()=>{a.closeModal('#modal2');NOTA=null;const rs=resp(a.S().poev[code]||{}).usr;
    a.toast(modo==='devolver'?`${code} volvió a borrador ${obs.length?`con ${obs.length} ${plq(obs.length,'observación','observaciones')}`:'con tu comentario'}${rs?'. '+rs+' lo verá en su documento':''}`:'Observaciones guardadas')})}

/* ---------- asignar responsable y plazo ---------- */
async function asignar(code){const a=A(),p=a.S().poev[code];if(!p)return;await cargarEquipo();
  const M=gente().filter(g=>ESCRIBE(g.role)),rs=p.asignado||'';
  const mas=n=>{const t=Date.parse(hoy()+'T12:00:00Z')+n*864e5;return new Date(t).toISOString().slice(0,10)};
  a.modal('Responsable y plazo · '+code,`<p><b>${h(code)}</b> · ${h(p.titulo||'')}</p>
   <label for="sva">Responsable</label><select id="sva"><option value="">Sin responsable</option>${M.map(g=>`<option ${g.name===rs?'selected':''} value="${h(g.name)}">${h(g.name)} · ${h(ROL[g.role]||g.role)}</option>`).join('')}</select>
   <label for="svp">Plazo (fecha límite para tenerlo aprobado)</label><input id="svp" type="date" value="${h(p.plazo||'')}">
   <div class="row" style="margin-top:8px">${[[7,'En 1 semana'],[14,'En 2 semanas'],[30,'En 1 mes']].map(([n,t])=>`<button type="button" class="sm" data-sv="plazo" data-v="${mas(n)}">${t}</button>`).join('')}<button type="button" class="sm" data-sv="plazo" data-v="">Sin plazo</button></div>
   <p class="sm mut">La persona lo verá en «Mi trabajo» y en su tablero. El plazo aparece en rojo cuando vence sin aprobación.</p>`,`<button class="p" data-sv="asignar-ok" data-c="${h(code)}">Guardar</button>`,'#modal2')}

/* ---------- tablero ---------- */
const FILTROS=['vista','persona','etapa','tipo','q','solo','col','estado','producto','nl'];
function filtros(q){const f={};FILTROS.forEach(k=>f[k]=q.get(k)||'');return f}
function pasaFiltro(p,f){
  if(f.persona){const r=resp(p).usr;if(f.persona==='__sin'?r:String(r).toLowerCase()!==f.persona.toLowerCase())return false}
  if(f.solo==='plazo'&&!(RV.vencido(p,hoy())||RV.porVencer(p,hoy())))return false;
  if(f.solo==='obs'&&!(RV.pendientes(p).length||RV.porVerificar(p).length))return false;
  return true}
function transiciones(p){const a=A(),c=RV.columna(p),me=yo(),L=[];
  if(['sin','ela','dev'].includes(c)&&a.canW&&a.editable(p))L.push({to:'rev',t:'Enviar a revisión',act:'enviar'});
  if(c==='rev'&&a.canAprob)L.push({to:'apr',t:'Aprobar (con tu firma)',act:'aprobar'},{to:'dev',t:'Devolver con observaciones',act:'devolver'});
  if(c==='rev'&&a.canW&&!a.canAprob)L.push({to:'ela',t:(p.envioRevision||{}).usr===me?'Retirar de revisión (vuelve a borrador)':'Retirar de revisión',act:'retirar'});
  return L}
function porQueNo(p,to){const c=RV.columna(p),a=A();
  if(!a.canW)return'Tu usuario es de consulta: no mueve documentos.';
  if(c==='apr')return'Está aprobado: para cambiarlo, abre el documento y crea una versión nueva.';
  if(to==='sin'||to==='ela'){if(c==='dev')return'Pasa a «En elaboración» sola cuando se marcan como corregidas todas las observaciones.';return'«Por iniciar» y «En elaboración» dependen del contenido: la tarjeta se mueve sola al escribir el documento.'}
  if(to==='dev')return a.canAprob?'Para devolver, el documento tiene que estar en revisión.':'Solo el supervisor o un aprobador devuelve con observaciones.';
  if(to==='apr')return a.canAprob?'Para aprobar, el documento tiene que estar en revisión.':'Solo el supervisor o un aprobador aprueba (con firma electrónica).';
  return'Ese movimiento no corresponde a este documento.'}
function ejecutar(code,act){const a=A();
  if(act==='enviar')a.flujo(code,'En revisión');else if(act==='aprobar')a.flujo(code,'Aprobado');else if(act==='retirar')a.flujo(code,'Borrador');else if(act==='devolver')abrirNota(code,'devolver')}
function mover(code,to){const a=A(),p=a.S().poev[code];if(!p)return;const t=transiciones({...p,codigo:code}).find(x=>x.to===to);
  if(RV.columna(p)===to)return;if(t)ejecutar(code,t.act);else a.toast(porQueNo(p,to))}
function tarjeta(p,opt={}){const a=A(),c=RV.columna(p),rs=resp(p),pend=RV.pendientes(p).length,pv=RV.porVerificar(p).length,sug=RV.sugerencias(p).length,dv=RV.rondas(p).filter(r=>r.decision==='devuelto').length;
  const pc=a.progreso(p),d=diasDesde(RV.desde(p)),T=transiciones(p),venc=RV.vencido(p,hoy()),pvn=RV.porVencer(p,hoy());
  const badges=[pend?`<span class="kb kb-o"><b aria-hidden="true">●</b>${pend} por corregir</span>`:'',pv?`<span class="kb kb-v"><b aria-hidden="true">✎</b>${pv} por verificar</span>`:'',
    dv&&c!=='dev'?`<span class="kb">Devuelto ${dv} ${plq(dv,'vez','veces')}</span>`:'',sug&&c==='apr'?`<span class="kb">${sug} ${plq(sug,'sugerencia','sugerencias')}</span>`:'',
    p.plazo?`<span class="kb ${venc?'kb-r':pvn?'kb-w':''}">${venc?'▲ Vencido ':pvn?'Vence ':'Plazo '}${h(a.fmtD(p.plazo))}</span>`:''].filter(Boolean).join('');
  const drag=!opt.fijo&&a.canW&&c!=='apr';
  return`<article class="kc${venc?' kc-venc':''}" ${drag?'draggable="true"':''} data-kc="${h(p.codigo)}" aria-label="${h(p.codigo+' '+(p.titulo||''))}">
   <div class="kc-h"><a href="${docH(p.codigo)}"><b>${h(p.codigo)}</b></a><span class="chip">${h(a.tipoDe(p))}</span></div>
   <a class="kc-t" href="${docH(p.codigo)}">${h(p.titulo||'(sin título)')}</a>
   ${c!=='apr'?`<div class="kc-p">${a.pgBar(pc,'Avance de '+p.codigo)}<span class="sm mut">${pc}%</span></div>`:''}
   ${badges?`<div class="kc-b">${badges}</div>`:''}
   <div class="kc-f">${rs.usr?`${av(rs.usr,'sm')}<span>${h(rs.usr)}${rs.inferido?' <span class="mut">(sin asignar)</span>':''}</span>`:'<span class="mut">Sin responsable</span>'}${d!=null?`<span class="mut" title="Tiempo en esta columna">${d?d+' '+plq(d,'día','días'):'hoy'}</span>`:''}</div>
   ${opt.fijo?'':`<div class="kc-a">${T.length?`<button class="sm" data-sv="mover" data-c="${h(p.codigo)}">Mover…</button>`:''}${a.canAprob&&c!=='apr'?`<button class="sm" data-sv="asignar" data-c="${h(p.codigo)}">Asignar</button>`:''}${!a.canAprob&&a.canW&&!p.asignado&&c!=='apr'?`<button class="sm" data-sv="tomar" data-c="${h(p.codigo)}">Tomar</button>`:''}</div>`}</article>`}
function tableroHTML(f,opt={}){
  if(f.estado==='Obsoleto')return '<p class="empty">Los documentos obsoletos solo se muestran en la lista. Usa «Ver como lista» o quita el filtro de estado.</p>';
  const a=A(),coincide=a.filtroDocumentos(f),L=a.activos().filter(p=>coincide(p)&&pasaFiltro(p,f)),G={};RV.COLUMNAS.forEach(c=>G[c.id]=[]);
  L.forEach(p=>{const c=RV.columna(p);if(c)G[c].push(p)});
  const ord=(x,y)=>(RV.vencido(y,hoy())-RV.vencido(x,hoy()))||String(x.plazo||'9999').localeCompare(String(y.plazo||'9999'))||String(RV.desde(x)||'').localeCompare(String(RV.desde(y)||''))||x.codigo.localeCompare(y.codigo);
  const cols=f.col?RV.COLUMNAS.filter(c=>c.id===f.col):RV.COLUMNAS,max=opt.max||40;
  return`<div class="kbd${f.col?' kbd-1':''}" ${opt.fijo?'':'data-kbd'}>${cols.map(c=>{const D=G[c.id].sort(ord);return`<section class="kcol k-top-${c.id}" data-col="${c.id}" aria-labelledby="kh-${c.id}${opt.id||''}">
    <header><h3 id="kh-${c.id}${opt.id||''}"><i class="k-${c.id}" aria-hidden="true"></i>${h(c.t)}</h3><span class="kn" aria-label="${D.length} ${plq(D.length,'documento','documentos')}">${D.length}</span><p class="sm mut">${h(c.d)}</p></header>
    <div class="kl">${D.slice(0,max).map(p=>tarjeta(p,opt)).join('')||'<p class="kv">Nada aquí</p>'}${D.length>max?`<p class="sm mut">y ${D.length-max} más. Usa los filtros para acotar.</p>`:''}</div></section>`}).join('')}</div>`}
function procesosHTML(f){const a=A(),E=a.etapas().filter(e=>!f.etapa||e.id===f.etapa),L=a.activos(),COL=[['Por levantar','Aún sin levantar en terreno'],['En levantamiento','Se está observando y documentando'],['Levantado','Documentado, falta validar'],['Validado','Validado en terreno']];
  return`<div class="kbd">${COL.map(([l,d],i)=>{const D=E.filter(e=>(e.lev||'Por levantar')===l);return`<section class="kcol kp-${i}" aria-labelledby="kp-${i}"><header><h3 id="kp-${i}">${h(l)}</h3><span class="kn">${D.length}</span><p class="sm mut">${h(d)}</p></header>
   <div class="kl">${D.map(e=>{const ds=L.filter(p=>p.etapa===e.id),col={sin:0,ela:0,dev:0,rev:0,apr:0};ds.forEach(p=>{const c=RV.columna(p);if(c)col[c]++});
     const rsp=[...new Set(ds.map(p=>resp(p).usr).filter(Boolean))];
     return`<article class="kc"><div class="kc-h"><a href="${a.rutaEtapa(e.id)}"><b>${h(e.id)}</b></a>${e.tipo==='apoyo'?'<span class="chip">Apoyo</span>':''}</div><a class="kc-t" href="${a.rutaEtapa(e.id)}">${h(e.nombre||e.id)}</a>
      ${ds.length?barra(col,{etiqueta:'Documentos de '+e.id}):''}<p class="sm mut" style="margin:6px 0 0">${ds.length?`${col.apr} de ${ds.length} ${plq(ds.length,'documento aprobado','documentos aprobados')}`:'Sin documentos'}${rsp.length?' · '+rsp.map(h).join(', '):''}</p>
      <div class="kc-a"><a class="btn sm" href="#tablero?etapa=${enc(e.id)}">Ver sus documentos</a></div></article>`}).join('')||'<p class="kv">Nada aquí</p>'}</div></section>`}).join('')}</div>`}
function listaTablero(f){
  const a=A();
  return f.vista==='procesos'?'#procesos':a.rutaDocs(a.consultaDocs(f));
}
function filtrosHeredados(f){
  const nombres={estado:f.estado,producto:f.producto&&A().qName(f.producto),nl:f.nl&&'Nueva línea'};
  const activos=Object.entries(nombres).filter(([,v])=>v);
  return activos.length?`<div class="f-activos" role="group" aria-label="Filtros de la lista">${activos.map(([k,t])=>
    `<button data-sv="kf-quitar" data-filtro="${k}" aria-label="Quitar filtro ${h(t)}">${h(t)}${NAVEG.icono('cerrar')}</button>`).join('')}</div>`:'';
}
function vTablero(q){const a=A(),f=filtros(q),proc=f.vista==='procesos';pedir();
  const eq=gente().filter(g=>ESCRIBE(g.role)),me=yo();
  const per=`<select id="kf-persona" aria-label="Responsable"><option value="">Todo el equipo</option>${me?`<option value="${h(me)}" ${f.persona.toLowerCase()===me.toLowerCase()?'selected':''}>Mis documentos</option>`:''}${eq.filter(g=>g.name!==me).map(g=>`<option value="${h(g.name)}" ${f.persona===g.name?'selected':''}>${h(g.name)}</option>`).join('')}<option value="__sin" ${f.persona==='__sin'?'selected':''}>Sin responsable</option></select>`;
  const fil=`<div class="filters kbf">${proc?'':`<input id="kf-q" type="search" placeholder="Código, título, etapa o paso" aria-label="Buscar en el tablero" value="${h(f.q)}">${per}`}
   <select id="kf-etapa" aria-label="Etapa"><option value="">Todas las etapas</option>${a.etapas().map(e=>`<option value="${h(e.id)}" ${f.etapa===e.id?'selected':''}>${h(e.id+' · '+(e.nombre||''))}</option>`).join('')}</select>
   ${proc?'':`<select id="kf-tipo" aria-label="Tipo"><option value="">Todos los tipos</option>${a.tiposL().map(([c,n])=>`<option value="${h(c)}" ${f.tipo===c?'selected':''}>${h(n)}</option>`).join('')}</select>
   <select id="kf-solo" aria-label="Mostrar"><option value="">Todos</option><option value="plazo" ${f.solo==='plazo'?'selected':''}>Vencidos o por vencer</option><option value="obs" ${f.solo==='obs'?'selected':''}>Con observaciones abiertas</option></select>
   ${f.col?`<button class="sm" data-sv="kf-col">Ver todas las columnas</button>`:''}`}</div>`;
  return`<p class="sm"><a href="${a.canAprob?'#supervision':a.canW?'#mi-avance':'#manuales'}">← ${a.canAprob?'Supervisión':a.canW?'Mi trabajo':'Documentos'}</a></p>
  <div class="pgh kb-cab"><div><h1>Tablero</h1></div><div class="row"><div class="seg" role="group" aria-label="Qué mostrar"><a class="btn sm ${proc?'':'on'}" href="#tablero" ${proc?'':'aria-current="page"'}>Documentos</a><a class="btn sm ${proc?'on':''}" href="#tablero?vista=procesos" ${proc?'aria-current="page"':''}>Procesos</a></div><a class="btn sm" id="kb-lista" href="${h(listaTablero(f))}">Ver como lista</a></div></div>
  <p class="mut sm" style="margin-top:-8px">${proc?'Abre una etapa para cambiar su estado de levantamiento.':a.canW?'Arrastra una tarjeta o usa «Mover…» para cambiar el estado.':'Selecciona un documento para consultar su estado.'}</p>
  ${proc?'':filtrosHeredados(f)}${fil}<div id="kbw">${proc?procesosHTML(f):tableroHTML(f)}</div>`}
function quitarFiltro(k){
  const a=A(),q=a.qp();q.delete(k);a.rutaReemplazar('#tablero'+(q.toString()?'?'+q:''));a.render();
  document.querySelector('.f-activos button,#kf-q')?.focus();
}
function aplicarFiltro(){const a=A();if(a.cur()!=='tablero')return;const q=a.qp(),f=filtros(q),g=id=>{const e=document.getElementById(id);return e?e.value:null};
  ['persona','etapa','tipo','solo','q'].forEach(k=>{const v=g('kf-'+k);if(v!=null)f[k]=v.trim()});
  const s=new URLSearchParams();FILTROS.forEach(k=>{if(f[k])s.set(k,f[k])});const t=s.toString();a.rutaReemplazar('#tablero'+(t?'?'+t:''));
  const lista=document.getElementById('kb-lista');if(lista)lista.href=listaTablero(f);
  const w=document.getElementById('kbw');if(w)w.innerHTML=f.vista==='procesos'?procesosHTML(f):tableroHTML(f)}
/* arrastrar y soltar */
let ARR=null;
document.addEventListener('dragstart',e=>{const k=e.target.closest&&e.target.closest('[data-kc][draggable]');if(!k)return;ARR=k.dataset.kc;e.dataTransfer.setData('text/plain',ARR);e.dataTransfer.effectAllowed='move';k.classList.add('arr')});
document.addEventListener('dragend',e=>{document.querySelectorAll('.kc.arr,.kcol.over,.kcol.no').forEach(x=>x.classList.remove('arr','over','no'));ARR=null});
document.addEventListener('dragover',e=>{const c=ARR&&e.target.closest&&e.target.closest('[data-kbd] .kcol');if(!c)return;e.preventDefault();
  const p=A().S().poev[ARR],ok=p&&transiciones({...p,codigo:ARR}).some(t=>t.to===c.dataset.col);c.classList.toggle('over',!!ok);c.classList.toggle('no',!ok);e.dataTransfer.dropEffect=ok?'move':'none'});
document.addEventListener('dragleave',e=>{const c=e.target.closest&&e.target.closest('.kcol');if(c&&!c.contains(e.relatedTarget))c.classList.remove('over','no')});
document.addEventListener('drop',e=>{const c=ARR&&e.target.closest&&e.target.closest('[data-kbd] .kcol');if(!c)return;e.preventDefault();const code=ARR;ARR=null;c.classList.remove('over','no');mover(code,c.dataset.col)});

/* ---------- persona y «Mi trabajo» ---------- */
const PER={};
function cargarPersona(n){const c=PER[n]||(PER[n]={}),a=A();if(!a||!a.db||!a.me().name)return c;if(c.cargando||c.t&&Date.now()-c.t<30e3)return c;c.cargando=true;
  Promise.all([fetch('/api/equipo?persona='+enc(n)+'&limit=60',{credentials:'same-origin'}).then(J),fetch('/api/equipo?evaluaciones='+enc(n),{credentials:'same-origin'}).then(J)])
   .then(([r,e])=>{c.rows=r.rows||[];c.evals=e.rows||[];c.err=''}).catch(e=>{c.err=e.message}).finally(()=>{c.t=Date.now();c.cargando=false;redibujar()});return c}
const OPN=()=>(window.CONTROL&&CONTROL.OPS)||{};
function linea(r){const i=r.info||{},col=r.col==='poev'?'documento':r.col==='equipo'?'':r.col||'';
  return`<li><span class="mut sm">${h(fdt(r.at))}</span><span>${h(OPN()[r.op]||r.op)}${r.did&&col?` ${h(col)} ${r.col==='poev'?`<a href="${docH(r.did)}">${h(r.did)}</a>`:h(r.did)}`:''}${i.titulo?` · ${h(i.titulo)}`:''}${i.de?` · ${h(i.de)} → ${h(i.estado||'')}`:''}</span></li>`}
function evalHTML(ev,n){const a=A(),d=ev.data||{},sup=a.isAdmin,m=d.metricas||{};
  return`<article class="evc"><div class="row" style="justify-content:space-between"><h3>${h(ev.periodo)}</h3><span class="chip">${ev.visible?'Compartida con '+h(n):'Privada (solo el supervisor)'}</span></div>
   <p class="sm mut">Por ${h(ev.autor)} · ${h(fdt(ev.creada))}</p>
   ${Object.keys(d.notas||{}).length?`<dl class="evn">${Object.entries(CRIT).filter(([k])=>d.notas[k]).map(([k,t])=>`<div><dt>${h(t)}</dt><dd><span class="evd" aria-hidden="true">${'●'.repeat(d.notas[k])}${'○'.repeat(5-d.notas[k])}</span> ${d.notas[k]} · ${h(ESCALA[d.notas[k]])}</dd></div>`).join('')}</dl>`:''}
   ${d.fortalezas?`<h4>Fortalezas</h4><p>${h(d.fortalezas)}</p>`:''}${d.mejorar?`<h4>Qué mejorar</h4><p>${h(d.mejorar)}</p>`:''}${d.acuerdos?`<h4>Acuerdos</h4><p>${h(d.acuerdos)}</p>`:''}
   ${m.total!=null?`<p class="sm mut">Al evaluar: ${m.total} a cargo · ${m.aprobados||0} aprobados (${m.primera||0} a la primera) · ${m.obsTotal||0} observaciones recibidas · ${m.vencidos||0} vencidos.</p>`:''}
   ${sup?`<div class="row"><button class="x sm" data-sv="ev-del" data-id="${h(ev.id)}" data-n="${h(n)}">Borrar evaluación</button></div>`:''}</article>`}
function vPersona(n,mio){const a=A(),me=yo();pedir();
  if(!mio&&!a.canAprob&&n.toLowerCase()!==me.toLowerCase())return`<div class="card" role="note" style="margin-top:18px"><h1 style="font-size:1.6rem">Sin acceso</h1><p>El avance de otras personas lo ve el supervisor. El tuyo está en <a href="#mi-avance">Mi trabajo</a>.</p></div>`;
  const g=persona(n)||(mio?{name:me,role:(a.me()||{}).role}:null),nm=g?g.name:n,m=metr(nm),ac=actDe(nm),s=RV.semaforo(m,ac),C=cargarPersona(nm),emp=a.EMP();
  const L=m.docs,pend=L.flatMap(p=>RV.pendientes(p).map(x=>({p,...x}))),R=L.flatMap(p=>RV.rondas(p).map(r=>({p,r}))).sort((x,y)=>String(y.r.ts).localeCompare(String(x.r.ts)));
  const kpi=(lbl,val,sub)=>`<div class="card"><span>${lbl}</span><b>${val}</b>${sub?`<small>${sub}</small>`:''}</div>`;
  const dc=m.diasCorreccion,sinR=mio&&a.canW?a.activos().filter(p=>p.estado!=='Aprobado'&&!resp(p).usr):[];
  const serie=ultDias(30).map(k=>({k,n:ac.dias[k]||0}));
  const tit=mio?'Mi trabajo':nm;
  return`${mio?'':`<p class="sm"><a href="#supervision">← Supervisión</a></p>`}
  <div class="pgh"><div class="perh">${av(nm,'xl')}<div><p class="eyebrow">${h(mio?emp.nombre||'Kairoth':ROL[g&&g.role]||'')}</p><h1>${h(tit)}</h1><p class="sm" style="margin:2px 0 0">${mio?h(ROL[g&&g.role]||''):g&&EQ?estadoLinea(g):''}</p></div></div>
   <div class="row">${a.isAdmin&&!mio&&nm!==me?`<button class="p" data-sv="evaluar" data-n="${h(nm)}">Registrar evaluación</button>`:''}<a class="btn" href="#tablero?persona=${enc(nm)}">${mio?'Mi tablero':'Su tablero'}</a>${mio?'<a class="btn" href="#bandeja">Bandeja de trabajo</a>':''}</div></div>
  <div class="sv-sem card">${semaforo(s,true)}${s.nivel==='ok'&&!s.motivos.length?'<span class="sm mut">Sin atrasos ni observaciones pendientes.</span>':''}</div>
  <div class="kpis kpis-s">
   ${kpi(mio?'Documentos a mi cargo':'Documentos a cargo',m.total,`${m.col.ela+m.col.sin} en elaboración · ${m.col.rev} en revisión`)}
   ${kpi('Aprobados',m.aprobados,m.aprobados?`${m.primera} a la primera (${pctTxt(m.tasaPrimera)})`:'Aún sin aprobados')}
   ${kpi('Observaciones recibidas',m.obs.total,`${m.obs.abiertas} por corregir · ${m.obs.verificadas} verificadas`)}
   ${kpi('Tiempo en corregir',dc==null?'–':dc<1?'< 1 día':Math.round(dc*10)/10+' días','promedio desde que se observa hasta que se corrige')}
   ${kpi('Plazos cumplidos',m.plazos.con?`${m.plazos.cumplidos}<small> de ${m.plazos.con}</small>`:'–',m.vencidos?`<span class="pc">${m.vencidos} ${plq(m.vencidos,'vencido','vencidos')}</span>`:m.porVencer?`${m.porVencer} por vencer en 7 días`:'Ningún plazo vencido')}
   ${kpi('Avance de los borradores',m.avance==null?'–':Math.round(m.avance)+'%','contenido completado, en promedio')}
  </div>
  ${mio&&window.CONSULTA&&CONSULTA.misCompetencias?CONSULTA.misCompetencias():''}
  <section class="card sv-sec" aria-labelledby="pp-h"><h2 id="pp-h">${mio?'Lo que tienes que corregir':'Lo que tiene por corregir'}</h2>${pend.length?`<ul class="obl">${pend.map(({p,r,o})=>obsItem(p,r,o,{doc:true,lectura:!mio&&!a.canAprob})).join('')}</ul>`:`<p class="mut">${mio?'No tienes observaciones abiertas.':'Sin observaciones abiertas.'}</p>`}</section>
  <section class="sv-sec" aria-labelledby="pt-h"><h2 id="pt-h">${mio?'Mis documentos':'Sus documentos'}</h2>${tableroHTML({persona:nm},{fijo:!mio,id:'p',max:8})}</section>
  ${sinR.length?`<section class="card sv-sec" aria-labelledby="ps-h"><h2 id="ps-h">Documentos sin responsable</h2><p class="sm mut">Puedes tomar uno: quedará a tu cargo y el supervisor lo verá en el tablero.</p><ul class="tl">${sinR.slice(0,6).map(p=>`<li><a href="${docH(p.codigo)}"><b>${h(p.codigo)}</b> ${h(p.titulo||'')}</a><button class="sm" data-sv="tomar" data-c="${h(p.codigo)}">Tomar</button></li>`).join('')}</ul></section>`:''}
  <div class="sv-g">
   <section class="card" aria-labelledby="pr-h"><h2 id="pr-h">Retroalimentación recibida</h2>${R.length?R.slice(0,8).map(({p,r})=>`<div class="rd rd-${r.decision}"><p class="rd-h"><a href="${docH(p.codigo)}"><b>${h(p.codigo)}</b></a> · ${h(RV.DECISIONES[r.decision])} · ${h(r.usr)} · ${h(hace(r.ts))}</p>${r.comentario?`<blockquote>${h(r.comentario)}</blockquote>`:''}${(r.obs||[]).length?`<p class="sm mut">${r.obs.length} ${plq(r.obs.length,'observación','observaciones')}: ${['verificada','corregida','abierta'].map(e=>{const n=r.obs.filter(o=>o.estado===e).length;return n+' '+(n===1?e:e+'s')}).join(', ')}</p>`:''}</div>`).join(''):'<p class="mut">Todavía no hay revisiones de sus documentos.</p>'}</section>
   <section class="card" aria-labelledby="pa-h"><h2 id="pa-h">Actividad</h2><p class="sm mut">Acciones por día, últimos 30 días. ${ac.total} en total, en ${ac.docs} ${plq(ac.docs,'documento','documentos')}.</p>${columnas(serie,{titulo:'Actividad de '+nm})}
    <h3 class="sv-h3">Últimas acciones</h3>${C.rows?C.rows.length?`<ul class="tl tl-act">${C.rows.slice(0,15).map(linea).join('')}</ul>`:'<p class="mut">Sin acciones registradas.</p>':C.err?`<p class="pc">${h(C.err)}</p>`:'<p class="mut">Cargando…</p>'}</section>
  </div>
  <section class="card sv-sec" aria-labelledby="pe-h"><h2 id="pe-h">Evaluaciones</h2>${a.isAdmin&&!mio&&nm!==me?'<p class="sm mut">Cada evaluación guarda una fotografía de los indicadores de ese momento. Tú decides si la persona la ve en «Mi trabajo».</p>':mio?'<p class="sm mut">Las evaluaciones que el supervisor decidió compartir contigo.</p>':''}
   ${C.evals?(()=>{const CAPT=['capacitacion','lectura'],ev=C.evals.filter(e=>!CAPT.includes((e.data||{}).tipo)),cp=C.evals.filter(e=>CAPT.includes((e.data||{}).tipo));return(ev.length?ev.map(e=>evalHTML(e,nm)).join(''):`<p class="mut">${mio?'Aún no tienes evaluaciones compartidas.':'Aún no hay evaluaciones.'}</p>`)+(cp.length&&window.CONSULTA?CONSULTA.capLista(cp):'')})():C.err?'':'<p class="mut">Cargando…</p>'}</section>`}
function evaluar(n){const a=A(),mes=hoy().slice(0,7);
  a.modal('Evaluación de '+n,`<p class="rec">Se guarda con los indicadores de hoy. Califica de 1 a 5 lo que puedas fundamentar y escribe ejemplos concretos.</p>
   <label for="evp">Período</label><input id="evp" value="${h(mes)}" maxlength="40">
   ${Object.entries(CRIT).map(([k,t])=>`<fieldset class="evf"><legend>${h(t)}</legend><div class="evr">${[1,2,3,4,5].map(v=>`<label><input type="radio" name="ev-${k}" value="${v}"><span>${v}<small>${ESCALA[v]}</small></span></label>`).join('')}</div></fieldset>`).join('')}
   <label for="evf">Fortalezas</label><textarea id="evf" rows="2" maxlength="2000"></textarea>
   <label for="evm">Qué mejorar</label><textarea id="evm" rows="2" maxlength="2000"></textarea>
   <label for="eva">Acuerdos y próximos pasos</label><textarea id="eva" rows="2" maxlength="2000"></textarea>
   <label class="ck"><input type="checkbox" id="evv" checked> Compartir con ${h(n)} (la verá en «Mi trabajo»)</label>`,`<button class="p" data-sv="ev-ok" data-n="${h(n)}">Guardar evaluación</button>`,'#modal2')}
async function evaluarOk(n,btn){const a=A(),v=id=>(document.getElementById(id)||{}).value||'',notas={};
  Object.keys(CRIT).forEach(k=>{const r=document.querySelector(`input[name="ev-${k}"]:checked`);if(r)notas[k]=+r.value});
  const m=metr(n),mt={total:m.total,aprobados:m.aprobados,primera:m.primera,devoluciones:m.devoluciones,obsTotal:m.obs.total,obsAbiertas:m.obs.abiertas,vencidos:m.vencidos,diasCorreccion:m.diasCorreccion,plazosCon:m.plazos.con,plazosCumplidos:m.plazos.cumplidos,avance:m.avance};
  btn.disabled=true;
  try{await J(await fetch('/api/equipo',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'evaluar',usr:n,periodo:v('evp'),notas,fortalezas:v('evf'),mejorar:v('evm'),acuerdos:v('eva'),visible:document.getElementById('evv').checked,metricas:mt})}));
    a.closeModal('#modal2');a.toast('Evaluación guardada');if(PER[n])PER[n].t=0;cargarPersona(n)}catch(e){a.toast(e.message)}finally{if(btn.isConnected)btn.disabled=false}}

/* ---------- Inicio y navegación ---------- */
function home(){const a=A();if(!a.canW&&!a.canAprob)return'';pedir();const L=a.activos(),me=yo();
  if(a.canAprob){const M=metr(null),rev=L.filter(p=>p.estado==='En revisión').length,pv=L.reduce((s,p)=>s+RV.porVerificar(p).length,0),on=gente().filter(g=>g.enLinea&&g.name!==me);
    return`<section class="card" aria-labelledby="hs-h"><h2 id="hs-h">Supervisión</h2><ul class="tl"><li><a href="#supervision" data-sv="ir" data-to="#supervision" data-y="#sv-bandeja">Por revisar</a><span><b>${rev}</b></span></li><li><a href="#tablero?col=dev">Devueltos con observaciones</a><span><b>${M.col.dev}</b></span></li><li><a href="#supervision" data-sv="ir" data-to="#supervision" data-y="#sv-verif">Correcciones por verificar</a><span><b>${pv}</b></span></li><li><a href="#tablero?solo=plazo">Vencidos</a><span><b class="${M.vencidos?'pc':''}">${M.vencidos}</b></span></li><li><a href="#supervision" data-sv="ir" data-to="#supervision" data-y="#sv-equipo">En línea ahora</a><span>${EQ?on.length?on.map(g=>h(g.name)).join(', '):'Nadie más':'…'}</span></li></ul><p style="margin:12px 0 0"><a class="btn sm" href="#supervision">Abrir Supervisión</a> <a class="btn sm" href="#tablero">Tablero</a></p></section>`}
  const m=metr(me),pend=m.docs.flatMap(p=>RV.pendientes(p).map(x=>({p,...x})));
  return`<section class="card" aria-labelledby="hm-h"><h2 id="hm-h">Mi trabajo</h2>${pend.length?`<p><b>${pend.length} ${plq(pend.length,'observación por corregir','observaciones por corregir')}</b></p><ul class="tl">${pend.slice(0,3).map(({p,o})=>`<li><a href="${docH(p.codigo)}"><b>${h(p.codigo)}</b> ${h(o.texto.slice(0,70))}${o.texto.length>70?'…':''}</a></li>`).join('')}</ul>`:'<p class="mut">No tienes observaciones por corregir.</p>'}
   <p class="sm">${m.total} ${plq(m.total,'documento a tu cargo','documentos a tu cargo')} · ${m.col.rev} en revisión${m.vencidos?` · <span class="pc">${m.vencidos} ${plq(m.vencidos,'vencido','vencidos')}</span>`:m.porVencer?` · ${m.porVencer} por vencer`:''}</p><p style="margin:12px 0 0"><a class="btn sm" href="#mi-avance">Abrir Mi trabajo</a></p></section>`}
(window.XHOMES=window.XHOMES||[]).push(home);
const ICO=p=>'<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+p+'</svg>';
/* entrada del menú según el permiso: supervisor y aprobador → Supervisión; quien crea documentos → Mi trabajo */
function nav(){const a=A();if(!a)return null;const L=a.activos();
  if(a.canAprob){const n=L.filter(p=>p.estado==='En revisión').length+L.reduce((s,p)=>s+RV.porVerificar(p).length,0);return['supervision','Supervisión',ICO('<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/>'),n,'por revisar o verificar']}
  if(a.canW){const me=yo(),n=L.filter(p=>String(resp(p).usr).toLowerCase()===me.toLowerCase()).reduce((s,p)=>s+RV.pendientes(p).length,0);return['mi-avance','Mi trabajo',ICO('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M8 9h8M8 13h5"/><path d="m14 16 2 2 4-4"/>'),n,'observaciones por corregir']}
  return null}
const top=r=>r==='supervision'||r.startsWith('persona-')?(A().canAprob?'supervision':'mi-avance'):r==='mi-avance'?'mi-avance':r==='tablero'?'manuales':null;

/* ---------- eventos ---------- */
document.addEventListener('click',e=>{const b=e.target.closest('[data-sv]');if(!b)return;const a=A(),s=b.dataset.sv,c=b.dataset.c,dat={codigo:c,ronda:b.dataset.r,obs:b.dataset.o};
  const M={
    devolver:()=>abrirNota(c,'devolver'),comentar:()=>abrirNota(c,'comentario'),'nota-ap':()=>abrirNota(c,'aprobado'),
    'obs-add':()=>{NOTA.obs.push({tipo:NOTA.modo==='aprobado'?'sugerencia':'corregir',texto:'',d:0});dibujarObs();const t=document.getElementById('svo-'+(NOTA.obs.length-1));if(t)t.focus()},
    'obs-del':()=>{NOTA.obs.splice(+b.dataset.i,1);dibujarObs()},
    'obs-eval':()=>{const ya=new Set(NOTA.obs.map(o=>o.texto));NOTA.ev.forEach(x=>{const t=`${x.motivo}${x.accion?' ('+x.accion.toLowerCase()+')':''}`;if(ya.has(t))return;
      let j=NOTA.L.findIndex(l=>(x.donde.campo&&l.campo===x.donde.campo)||(!x.donde.campo&&x.donde.ancla&&l.ancla===x.donde.ancla));if(j<0){NOTA.L.push({ubic:x.ubic,campo:x.donde.campo||'',ancla:x.donde.ancla||''});j=NOTA.L.length-1}
      NOTA.obs.push({tipo:x.regla==='seccion_vacia'||x.regla==='paso_sin_accion'?'falta':'corregir',texto:t,d:j})});NOTA.obs=NOTA.obs.filter(o=>o.texto.trim()||NOTA.obs.length===1);dibujarObs();b.disabled=true},
    'nota-ok':()=>notaOk(b),
    asignar:()=>asignar(c),plazo:()=>{const i=document.getElementById('svp');if(i)i.value=b.dataset.v},
    'asignar-ok':()=>enviar({action:'asignar',codigo:c,asignado:(document.getElementById('sva')||{}).value||'',plazo:(document.getElementById('svp')||{}).value||''},b,()=>{a.closeModal('#modal2');a.toast('Responsable y plazo guardados')}),
    tomar:()=>enviar({action:'asignar',codigo:c,asignado:yo()},b,()=>a.toast(c+' quedó a tu cargo')),
    responder:()=>{a.modal('Marcar como corregida',`<p>Cuéntale al supervisor qué cambiaste (opcional). La observación queda «Corregida, por verificar» hasta que la confirme.</p><label for="svr">Qué corregiste</label><textarea id="svr" rows="3" maxlength="1000"></textarea>`,`<button class="p" data-sv="responder-ok" data-c="${h(c)}" data-r="${h(dat.ronda)}" data-o="${h(dat.obs)}">Marcar como corregida</button>`,'#modal2');const t=document.getElementById('svr');if(t)t.focus()},
    'responder-ok':()=>enviar({action:'responder',...dat,estado:'corregida',texto:(document.getElementById('svr')||{}).value||''},b,()=>{a.closeModal('#modal2');const p=a.S().poev[c],n=p?RV.pendientes(p).length-1:0;a.toast(n>0?`Marcada. Quedan ${n} por corregir.`:'Marcada. Cuando termines, envía el documento a revisión.')}),
    deshacer:()=>enviar({action:'responder',...dat,estado:'abierta'},b,()=>a.toast('La observación volvió a «Por corregir»')),
    verificar:()=>enviar({action:'verificar',...dat,estado:'verificada'},b,()=>a.toast('Corrección verificada')),
    reabrir:()=>{a.modal('Reabrir observación',`<p>Explica qué sigue faltando: la persona lo verá en la observación.</p><label for="svx">Motivo</label><textarea id="svx" rows="3" maxlength="1000"></textarea>`,`<button class="p" data-sv="reabrir-ok" data-c="${h(c)}" data-r="${h(dat.ronda)}" data-o="${h(dat.obs)}">Reabrir</button>`,'#modal2');const t=document.getElementById('svx');if(t)t.focus()},
    'reabrir-ok':()=>{const t=(document.getElementById('svx')||{}).value||'';if(!t.trim()){a.toast('Escribe qué sigue faltando');return}enviar({action:'verificar',...dat,estado:'abierta',texto:t},b,()=>{a.closeModal('#modal2');a.toast('Observación reabierta')})},
    mover:()=>{const p=a.S().poev[c];if(!p)return;const T=transiciones({...p,codigo:c});
      a.modal('Mover '+c,`<p><b>${h(c)}</b> · ${h(p.titulo||'')}<br><span class="mut sm">Ahora en «${h((RV.COLUMNAS.find(x=>x.id===RV.columna(p))||{}).t||'')}»</span></p><div class="mvl">${T.map(t=>`<button class="${t.act==='aprobar'||t.act==='enviar'?'p':''}" data-sv="mv" data-c="${h(c)}" data-a="${t.act}">${h(t.t)}</button>`).join('')}</div>`,'','#modal2')},
    mv:()=>{a.closeModal('#modal2');ejecutar(c,b.dataset.a)},
    'kf-col':()=>quitarFiltro('col'),
    'kf-quitar':()=>quitarFiltro(b.dataset.filtro),
    edir:()=>a.enfocar(b.dataset.campo,b.dataset.a),
    evaluar:()=>evaluar(b.dataset.n),'ev-ok':()=>evaluarOk(b.dataset.n,b),
    'ev-del':async()=>{if(!confirm('¿Borrar esta evaluación? Queda registro en la auditoría.'))return;try{await J(await fetch('/api/equipo',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'evaluacion_borrar',id:b.dataset.id})}));a.toast('Evaluación borrada');const n=b.dataset.n;if(PER[n])PER[n].t=0;cargarPersona(n)}catch(err){a.toast(err.message)}},
    ir:()=>{const go=()=>{const t=document.querySelector(b.dataset.y);if(t){t.scrollIntoView({block:'start'});t.tabIndex=-1;t.focus({preventScroll:true})}};if((location.hash||'#inicio')!==b.dataset.to){location.hash=b.dataset.to;setTimeout(go,120)}else go()}
  };
  if(M[s]){if(b.tagName==='A')e.preventDefault();M[s]()}});
document.addEventListener('input',e=>{const t=e.target;if(t.dataset&&t.dataset.svi&&NOTA){const i=+t.dataset.i,o=NOTA.obs[i];if(!o)return;o[t.dataset.svi]=t.dataset.svi==='d'?+t.value:t.value;
  if(t.dataset.svi==='texto'){const n=NOTA.obs.filter(x=>x.texto.trim()).length,s=document.getElementById('svn');if(s)s.textContent=n?`${n} ${plq(n,'observación lista','observaciones listas')}`:''}}
  if(t.id==='kf-q'){clearTimeout(t._t);t._t=setTimeout(()=>{if(t.isConnected)aplicarFiltro()},180)}});
document.addEventListener('change',e=>{const t=e.target;if(t.dataset&&t.dataset.svi&&NOTA){const o=NOTA.obs[+t.dataset.i];if(o)o[t.dataset.svi]=t.dataset.svi==='d'?+t.value:t.value}
  if(/^kf-(persona|etapa|tipo|solo)$/.test(t.id))aplicarFiltro()});

window.XV=window.XV||{};
Object.assign(window.XV,{supervision:vSupervision,tablero:vTablero,'mi-avance':()=>vPersona(yo(),true)});
window.SUP={olvidarPersona:n=>{delete PER[n]},panelDoc,panelEditor,avisoEnvio,abrirNota,asignar,nav,top,vPersona,lugar,cargarEquipo,get EQ(){return EQ}};
})();
