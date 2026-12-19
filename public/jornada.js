/* Mi espacio. Los accesos guardan solo la ruta. Al abrirlos se resuelven de nuevo
   sobre los datos del usuario actual, nunca sobre el título de una copia antigua. */
(function(){
  'use strict';
  const A=()=>window.APP, local=()=>Continuidad.actual(), h=x=>A().h(String(x??''));
  const ic=k=>NAVEG.icono(k), $=s=>document.querySelector(s);
  const fecha=t=>new Date(t).toLocaleString(Region.idioma(),{timeZone:Region.zona(),day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  const fases={inicio:'Conectando',conectado:'Conectado',demo:'Demostración',copia:'Verificando la copia local',
    'sin-red':'Sin conexión',error:'Servidor sin respuesta',consulta:'Copia de consulta'};
  const red=()=>A().db?.estado?.()||{fase:'inicio'};
  const cuenta=(n,s,p)=>n+' '+(n===1?s:p);
  function resolver(r){
    if(typeof r!=='string')return;
    const m=r.match(/^(maquina|proceso|poev|consulta)-([^?#/]+)$/);
    if(!m)return;
    const a=A(),s=a.S(),tipo=m[1];
    let id;
    try{id=decodeURIComponent(m[2])}catch{return}
    if(tipo==='maquina'||tipo==='proceso'){
      const k=tipo==='maquina'?'maquinas':'etapas';
      if(id.startsWith('_')||!s[k]||!Object.hasOwn(s[k],id))return;
      const e=s[k][id];
      if(!e||e.archivada||e.archivado)return;
      return {r:tipo+'-'+encodeURIComponent(id),tit:e.nombre||id,sub:(tipo==='maquina'?'Máquina':'Etapa')+' · '+id,ic:tipo==='maquina'?'maquinas':'procesos'};
    }
    id=id.toUpperCase();
    if(!/^[A-Z0-9][A-Z0-9._-]*$/.test(id)||!Object.hasOwn(s.poev,id))return;
    const d=s.poev[id];
    if(!d||d.estado==='Obsoleto')return;
    const planta=tipo==='consulta'||(!a.canW&&!a.canAprob);
    if(planta&&d.estado!=='Aprobado'&&!(+d.vigente?.v))return;
    return {r:(planta?'consulta-':'poev-')+id.toLowerCase(),ic:'manuales',
      tit:planta&&d.estado!=='Aprobado'?id:d.titulo||id,sub:id+' · '+(planta?'Consultar versión vigente':d.estado||'Borrador')};
  }
  function lista(k){
    const raw=local().obtener(k);
    if(!Array.isArray(raw))return [];
    const unicos=new Map();
    for(const v of raw.slice(0,20)){const x=resolver(v);if(x)unicos.set(x.r,x)}
    return [...unicos.values()];
  }
  function alternar(r){
    const x=resolver(r);if(!x||window.KDEMO)return;
    const ids=lista('fijos').map(i=>i.r),quitar=ids.includes(x.r);
    if(!quitar&&ids.length>=12){A().toast('Puedes fijar 12 accesos. Quita uno en Mi espacio para agregar otro.');return}
    if(!local().preferir('fijos',quitar?ids.filter(i=>i!==x.r):[x.r,...ids])){
      A().toast('No se pudo guardar la preferencia en este navegador.');return}
    A().toast(quitar?'Acceso quitado de Mi espacio.':'Acceso fijado en Mi espacio.');
    if(A().cur()==='espacio'){A().render();$('#j-fijos')?.focus({preventScroll:true})}
    else actualizarPin(x);
  }
  function actualizarPin(x){
    const b=$('#j-pin');if(!b)return;
    const si=lista('fijos').some(i=>i.r===x.r);
    b.setAttribute('aria-pressed',String(si));
    b.title=si?'Quitar de Mi espacio':'Fijar en Mi espacio';
    b.innerHTML=ic('espacio')+'<span>'+(si?'Fijado':'Fijar')+'</span>';
  }
  function accesos(){
    const f=lista('fijos');
    return [...f,...lista('recientes').filter(x=>!f.some(y=>y.r===x.r))].slice(0,6)
      .map(x=>({href:'#'+x.r,tit:x.tit,w:[],ctx:x.sub,chips:[f.includes(x)?'Fijado':'Reciente']}));
  }
  function acceso(x,fijo){
    return `<li class="j-item"><a href="#${h(x.r)}">${ic(x.ic)}<span><b>${h(x.tit)}</b><small>${h(x.sub)}</small></span></a>
    ${fijo?`<button class="j-star" data-j="fijar" data-id="${h(x.r)}" aria-label="Quitar ${h(x.tit)} de fijados" title="Quitar de fijados">${ic('espacio')}</button>`:''}</li>`;
  }
  function tareas(){
    if(!A().canW&&!A().canAprob)return '';
    const jobs=TERRENO.items().filter(x=>!x.res&&(x.mio||x.rev));
    jobs.sort((a,b)=>Number(!!b.venc)-Number(!!a.venc)||String(a.plazo||'9').localeCompare(b.plazo||'9'));
    const det=x=>`<li class="j-item ${x.venc?'j-atraso':''}"><a href="${h(x.href||'#bandeja?ver=mios')}">
      ${ic(x.rev?'bandeja':'pendientes')}<span><b>${h(x.t)}</b><small>${h(x.sub||x.origen)}</small></span>
      ${x.venc?'<strong>Vencido</strong>':ic('flecha')}</a></li>`;
    return `<section class="j-panel"><div class="j-fila"><h2>Por atender <small>${jobs.length}</small></h2>
      <a href="#bandeja?ver=${jobs[0]?.rev?'revisar':'mios'}">Ir a la bandeja</a></div>
      ${jobs.length?`<ul>${jobs.slice(0,4).map(det).join('')}</ul>${jobs.length>4?`<details><summary>Ver ${jobs.length-4} más</summary><ul>${jobs.slice(4).map(det).join('')}</ul></details>`:''}`:
      '<p>No tienes tareas asignadas ni revisiones pendientes.</p>'}</section>`;
  }
  function copias(){
    const a=A();
    if(!a.canW||window.KDEMO)return '';
    const L=local().lista(),n=TERRENO.cola().length;
    if(!L.length&&!n)return '';
    const fila=x=>{
      const d=x.code?a.S().poev[x.code]:null,puede=!x.code||a.editable(d);
      const conflicto=d&&x.base!=null&&a.db.ver('poev/'+x.code)!==x.base;
      return `<li class="j-item j-borrador"><div><b>${h(x.D.titulo||x.code||'Sin título')}</b>
        <small>${h(x.code||'Nuevo documento')} · ${fecha(x.t)}</small>
        ${!puede?'<strong>El original ya no admite cambios</strong>':conflicto?'<strong>El original cambió. Compara antes de guardar.</strong>':''}</div>
        <div class="j-acciones"><button class="sm" data-j="${puede?'abrir':'leer'}" data-id="${h(x.id)}">${puede?'Revisar copia':'Consultar copia'}</button>
        <button class="sm x" data-j="eliminar" data-id="${h(x.id)}" data-t="${x.t}" aria-label="Descartar copia de ${h(x.D.titulo||x.code||'documento nuevo')}">Descartar</button></div></li>`;
    };
    return `<section class="j-panel j-local" aria-labelledby="j-rescate"><h2 id="j-rescate">Solo en este equipo</h2>
      ${n?`<a class="j-notas" href="#notas">${cuenta(n,'nota pendiente de envío','notas pendientes de envío')} · Ver notas ${ic('flecha')}</a>`:''}
      ${L.length?`<p>Las copias duran 14 días desde el último cambio. Al recuperarlas puedes comparar antes de guardar.</p><ul>${L.map(fila).join('')}</ul>`:''}</section>`;
  }
  const primera=()=>`<div class="j-fila"><h2>Accesos rápidos</h2></div><div class="j-rutas">
    <a href="#buscar?vig=1">${ic('buscar')}Consultar vigentes</a>
    ${A().canW?`<a href="#capturar">${ic('capturar')}Capturar material</a><button data-tn="anotar">${ic('notas')||ic('manuales')}Anotar en terreno</button>`:
    `<a href="#consulta">${ic('manuales')}Buscar por código</a>`}
    <a href="#guia">${ic('guia')}Guía de uso</a></div>`;
  function vista(){
    const a=A(),f=lista('fijos'),r=lista('recientes').filter(x=>!f.some(y=>y.r===x.r));
    return `<div class="j-area"><section class="j-cab"><div><p>${h(a.EMP().nombre||'Kairoth')}</p><h1>Mi espacio</h1>
      <span>${h(a.me().name)} · ${a.canW?'Trabajo y seguimiento':'Consulta de documentos'}</span></div>
      <div class="j-sinc"><div><b id="j-fase" role="status"></b><small id="j-ultima"></small><small id="j-copia"></small></div>
      ${window.KDEMO?'':'<button class="sm" data-j="actualizar">Actualizar</button>'}</div></section>
      <div class="j-columnas"><div>${copias()}${tareas()}
      <section class="j-panel">${primera()}</section></div>
      <div><section class="j-panel"><h2 id="j-fijos" tabindex="-1">${ic('espacio')} Fijados</h2>${f.length?`<ul>${f.map(x=>acceso(x,true)).join('')}</ul>`:
      `<p>${window.KDEMO?'La práctica no guarda accesos personales.':'Usa «Fijar» en un documento, una etapa o una máquina para tenerla a mano en este navegador.'}</p>`}</section>
      ${window.KDEMO?'':`<section class="j-panel"><div class="j-fila"><h2>Recientes</h2>
        ${r.length?'<button class="sm" data-j="limpiar">Limpiar</button>':''}</div>
        ${r.length?`<ul>${r.map(x=>acceso(x,false)).join('')}</ul>`:'<p>Aquí verás las últimas fichas que abriste en este navegador.</p>'}</section>`}</div></div></div>`;
  }
  let actualizando=false;
  function conexion(){
    if(!A()?.me().name||A().me().role==='supervisor')return;
    const s=red(),fase=fases[s.fase]||fases.inicio;
    const b=$('#j-ir');
    if(b){b.dataset.fase=s.fase;b.title='Mi espacio · '+fase;b.setAttribute('aria-label',b.title)}
    const boton=$('[data-j=actualizar]');if(boton)boton.disabled=actualizando;
    const f=$('#j-fase');if(!f)return;
    f.dataset.fase=s.fase;
    const mensaje=actualizando?'Actualizando…':fase;
    if(f.textContent!==mensaje)f.textContent=mensaje;
    $('#j-ultima').textContent=window.KDEMO?'Datos de práctica':s.ultima?'Última lectura · '+fecha(s.ultima):'Sin lectura confirmada';
    const c=$('#j-copia');
    c.textContent=window.KDEMO?'':s.fase==='consulta'?'Solo lectura':s.copia==='error'?'No se pudo actualizar la copia de consulta.':s.copia==='lista'?'Copia de datos en este navegador':'Preparando copia de datos…';
  }
  function despues(r,m){
    const a=A();
    if(!a.me().name||a.me().role==='supervisor')return;
    const b=$('#j-ir');
    if(b){b.hidden=false;if(r==='espacio')b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')}
    conexion();
    if(window.KDEMO)return;
    const x=resolver(r);
    if(x){
      const prev=local().obtener('recientes');
      if(!Array.isArray(prev)||prev[0]!==x.r)
        local().preferir('recientes',[x.r,...(Array.isArray(prev)?prev.filter(i=>typeof i==='string'&&i!==x.r):[])].slice(0,8));
      const pin=`<button id="j-pin" class="sm" data-j="fijar" data-id="${h(x.r)}"></button>`;
      const barra=m.querySelector(':scope > p.sm:has(a[href^="#"]), :scope > p:first-child:has(a)');
      if(barra){
        barra.classList.add('j-volver');
        const texto=document.createElement('span');
        texto.append(...barra.childNodes);barra.append(texto);barra.insertAdjacentHTML('beforeend',pin)
      }
      else m.insertAdjacentHTML('afterbegin',`<div class="j-volver">${pin}</div>`);
      actualizarPin(x);
    }else if(r==='inicio'){
      const n=a.canW?local().lista().length:0,c=a.canW?TERRENO.cola().length:0;
      const aviso=[n?cuenta(n,'borrador local','borradores locales'):'',c?cuenta(c,'nota sin enviar','notas sin enviar'):''].filter(Boolean).join(' · ');
      const hero=m.querySelector('.nxt');
      if(hero&&aviso)hero.insertAdjacentHTML('afterbegin',`<a href="#espacio" class="j-aviso">${ic('espacio')} ${aviso} · Revisar en Mi espacio</a>`);
    }
  }
  function consultar(x){
    const a=A();
    if(!x||!a.canW)return;
    a.modal('Copia local · Solo lectura',`<p>El original ya no admite cambios. Esta copia no está aprobada para uso en planta.</p>
      <h3>${h(x.D.titulo||x.code)}</h3><ol>${(Array.isArray(x.D.pasos)?x.D.pasos:[]).map(p=>`<li>${h(p?.accion)} ${h(p?.punto)}</li>`).join('')}</ol>
      <details><summary>Ver todos los campos de la copia</summary><pre style="white-space:pre-wrap;overflow-wrap:anywhere">${h(JSON.stringify(x.D,null,2))}</pre></details>`);
  }
  document.addEventListener('click',async e=>{
    const b=e.target.closest('[data-j]');if(!b)return;
    const a=A(),id=b.dataset.id,k=b.dataset.j;
    if(k==='fijar')alternar(id);
    if(k==='limpiar'){
      if(!local().preferir('recientes',[])){a.toast('No se pudo limpiar el historial.');return}
      a.render();a.toast('Se limpió el historial de este navegador. Los fijados se conservan.');
    }
    if(k==='actualizar'&&!actualizando){
      actualizando=true;conexion();
      try{
        const ok=await a.db.comprobar();
        if(ok&&a.canW)await TERRENO.vaciarCola();
        a.toast(ok?'Datos actualizados.':'Sin respuesta del servidor. Se conservan los datos anteriores.');
      }catch{a.toast('No se pudo completar la actualización.')}
      finally{actualizando=false;conexion();$('[data-j=actualizar]')?.focus({preventScroll:true})}
    }
    if(!a.canW||!id)return;
    if(k==='abrir')a.revisarCopia(id);
    if(k==='leer')consultar(local().leerCopia(id));
    if(k==='eliminar'&&confirm('¿Descartar esta copia local? El documento del servidor se conserva.')){
      if(local().leerCopia(id)?.t!==Number(b.dataset.t))a.toast('La copia cambió en otra pestaña. Revísala de nuevo.');
      else if(!local().eliminar(id))a.toast('No se pudo descartar la copia.');
      a.render();
    }
  });
  function refrescar(){
    const a=A();
    if(a&&['espacio','inicio'].includes(a.cur())&&!$('#modal .box,#modal2 .box')&&!document.activeElement?.matches('input,select,textarea'))a.render();
  }
  document.addEventListener('kairoth:local',refrescar);
  document.addEventListener('kairoth:conexion',conexion);
  window.addEventListener('storage',e=>{if(A()&&local().pertenece(e.key))refrescar()});
  window.XV=Object.assign(window.XV||{},{espacio:vista});
  window.Jornada={despues,accesos,conexion};
})();
