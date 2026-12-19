/* Supervisión es una vista separada. No requiere cargar las colecciones de la empresa. */
window.supervision=function(me){
  const solo=me.role==='supervisor',h=window.escapeHTML;
  const base='/api/supervision',url=t=>location.origin+'/operacion.html#'+t;
  const fecha=s=>s?new Date(s).toLocaleString(Region.idioma(),{timeZone:Region.zona(),dateStyle:'short',timeStyle:'short'}):'';
  const btn=(a,t,v='',c='sm')=>`<button type="button" class="${c}" data-sv="${a}" data-v="${h(v)}">${h(t)}</button>`;
  const opt=(v,t,s)=>`<option value="${h(v)}" ${s?'selected':''}>${h(t)}</option>`;
  const root=document.createElement(solo?'section':'dialog');
  root.id='sv';root.setAttribute('aria-label','Supervisión');
  let panel,clave='',detalle,numero=0,busy=false,entrada,generacion=0;
  const $=sel=>root.querySelector(sel);
  const abierta=()=>solo||root.open;
  const chat=()=>clave.startsWith('chat/');
  const visto=k=>'sv:'+me.empresa.id+':'+me.name+':'+k;
  const nuevo=x=>x.ultimo && x.ultimo.uid!==panel.id && localStorage.getItem(visto(x.clave))!==x.ultimo.id;
  const aviso=t=>{if($('.sv-notice'))$('.sv-notice').textContent=t};
  const consulta=async(params={},body)=>{
    const r=await fetch(base+'?'+new URLSearchParams(params),body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{});
    if(r.status===401)location.reload();
    const j=await r.json();
    if(!r.ok)throw new Error(j.error||'No se pudo completar la operación.');
    return j;
  };
  function marco(t){
    root.innerHTML=`<div class="sv-head">${clave?btn('volver','← Bandeja'):''}<strong>${h(t)}</strong>${btn('actualizar','Actualizar')}${solo?'':btn('cerrar','Cerrar')}</div>
      <div role="status" class="sv-notice"></div><div class="sv-body"></div>`;
  }
  function autores(id){
    return panel.usuarios.filter(x=>['admin','editor','aprobador'].includes(x.role)).map(x=>opt(x.id,x.name,id===x.id)).join('');
  }
  function ajustes(){
    if(!panel.admin)return panel.links.filter(x=>x.autor===panel.id&&x.delegar).map(x=>`<div class="card sv-line"><b>${h(x.revisor)}</b>
      <label><input type="checkbox" ${x.crear?'checked':''}> Crear productos propios</label>${btn('permiso','Guardar permiso',x.supervisor)}</div>`).join('');
    const supervisores=panel.usuarios.filter(x=>x.role==='supervisor');
    return `<details class="card" ${supervisores.length&&!panel.links.length?'open':''}><summary>Asignaciones y permisos</summary>
      <p>Crea la cuenta en Mi cuenta → Usuarios con el permiso Supervisión de práctica. Elige a quién puede revisar. La creación propia es opcional.</p>
      ${supervisores.map(x=>{
        const v=panel.links.find(l=>l.supervisor===x.id);
        return `<div class="sv-line sv-row"><b>${h(x.name)}</b><label>Autor <select>${opt(0,'Sin acceso',!v)}${autores(v?.autor)}</select></label>
          <label><input type="checkbox" ${v?.crear?'checked':''}> Crear productos propios</label>
          <label><input class="sv-delegar" type="checkbox" ${v?.delegar?'checked':''}> Permitir que el autor active o retire la creación</label>${btn('vincular','Guardar permisos',x.id)}</div>`;
      }).join('')}</details>`;
  }
  const nombres={avance:'Avance enviado',final:'Revisión final solicitada',devolver:'Devuelto',validar:'Avance validado',aprobar:'Aprobación final',rechazar:'Rechazado',retirar:'Envío retirado',mensaje:'Mensaje',responder:'Respuesta',observar:'Observación',tarea:'Tarea',completar:'Completada',resolver:'Resuelta',reabrir:'Reabierta',atender:'Corrección realizada',publicar:'Publicado',revocar:'Publicación retirada',editar:'Borrador guardado'};
  function bandeja(){
    marco('Supervisión');
    const docs=panel.lista.filter(x=>!x.clave.startsWith('chat/')).sort((a,b)=>new Date(b.fecha)-new Date(a.fecha));
    const chats=panel.lista.filter(x=>x.clave.startsWith('chat/'));
    const link=panel.links.find(x=>x.supervisor===panel.id);
    const total=docs.length;
    const recientes=dias=>docs.filter(x=>Date.now()-new Date(x.fecha).getTime()<dias*86400000).length;
    const fila=x=>`<button class="sv-item" data-sv="abrir" data-v="${h(x.clave)}"><span class="chip">${h(x.fase)}</span>
      ${nuevo(x)?'● Nuevo · ':''}${h(x.codigo)} ${h(x.titulo||'Sin título')}
      <small>${h(x.ultimo?nombres[x.ultimo.accion]+' · '+x.ultimo.usuario:'')}${x.fecha?' · Modificado '+fecha(x.fecha):fecha(x.ultimo?.fecha)}</small></button>`;
    const aprobados=docs.filter(x=>x.estado==='Aprobado').length;
    $('.sv-body').innerHTML=`<h2>${solo?link?'Trabajo de '+h(link.nombre):'Sin autor asignado':'Seguimiento de productos'}</h2>
      ${ajustes()}
      ${link?.crear?`<div class="sv-line card"><input id="sv-titulo" placeholder="Título del producto" aria-label="Título del producto">${btn('crear','Crear borrador propio','','p')}</div>`:''}
      <div class="sv-metrics">${[[docs.length,'Productos'],[docs.filter(x=>x.fase?.startsWith('Revisión')).length,'Por revisar'],[docs.filter(x=>['Con observaciones','Rechazado'].includes(x.fase)).length,'Por corregir'],[aprobados+' / '+docs.length,'Aprobados']].map(([n,l])=>`<div><b>${n}</b>${l}</div>`).join('')}</div>
      <p>Productos modificados en las últimas 24 h · <b>${recientes(1)}</b> &nbsp; 7 días · <b>${recientes(7)}</b> &nbsp; 30 días · <b>${recientes(30)}</b></p>
      ${total?'<label>Aprobación · '+Math.round(aprobados*100/total)+'% <progress value="'+aprobados+'" max="'+total+'"></progress></label>':''}
      ${chats.length?'<h3>Conversaciones</h3>'+chats.map(fila).join(''):''}
      <div class="sv-line"><h3>Productos</h3><input id="sv-buscar" aria-label="Filtrar productos" placeholder="Título, código o estado"><select id="sv-autor" aria-label="Filtrar por autor">${opt('','Todos')}${opt(panel.id,'Mis productos')}${panel.admin?autores(0):''}</select></div>
      <div id="sv-lista"></div>`;
    const filtrar=()=>{
      const s=$('#sv-buscar').value.toLowerCase(),autor=$('#sv-autor').value;
      $('#sv-lista').innerHTML=docs.filter(x=>(!autor||String(x.autor)===autor)&&[x.titulo,x.codigo,x.fase].join(' ').toLowerCase().includes(s)).map(fila).join('')||'<p>No hay productos para mostrar.</p>';
    };
    $('#sv-buscar').oninput=filtrar;$('#sv-autor').onchange=filtrar;filtrar();
  }
  function campos(obj,ruta=''){
    if(obj==null||obj==='')return '';
    if(typeof obj==='object')return Object.entries(obj).map(([k,v])=>campos(v,ruta?(ruta+' › '+(Array.isArray(obj)?Number(k)+1:k)):k)).join('');
    const texto=ruta+' · '+String(obj);
    return detalle.revisa?`<button class="sv-field" data-sv="ubicar" data-v="${h(texto.slice(0,450))}"><b>${h(ruta)}</b> · ${h(obj)}</button>`:`<div class="sv-row"><b>${h(ruta)}</b> · ${h(obj)}</div>`;
  }
  function ficha(publica=false){
    const {vista,d}=detalle;
    const params={clave};if(numero)params.ronda=numero;
    return vista.pasos.map((s,i)=>{
      const lugar='Paso '+(i+1)+' · '+s.accion.slice(0,150);
      return `<div class="sv-row"><b>Paso ${i+1}</b><p>${h(s.accion)}</p>${h(s.punto)}
        ${s.foto?`<img loading="lazy" alt="Foto del paso ${i+1}" src="${base}?${new URLSearchParams({...params,foto:s.foto})}" ${!publica&&detalle.revisa?`data-sv="foto" data-v="${h(lugar)}"`:''}>`:''}
        ${!publica&&detalle.revisa?btn('ubicar','Comentar paso',lugar):''}</div>`;
    }).join('');
  }
  function registro(){
    const {eventos,propio,revisa,d}=detalle;
    const item=x=>`<small>${h(x.usuario)} · ${fecha(x.fecha)} · ${h(x.tipo||nombres[x.accion])}${x.ronda?' · Ronda '+x.ronda:''}</small>
      ${x.lugar?'<p><b>'+h(x.lugar)+'</b></p>':''}<p>${h(x.texto)}</p>${x.plazo?'Para '+h(x.responsable)+' · '+h(x.plazo):''}`;
    return eventos.filter(x=>!x.ref).map(x=>{
      const hilo=eventos.filter(y=>y.ref===x.id);
      const cerrado=['resolver','completar'].includes(hilo.filter(y=>['resolver','completar','reabrir'].includes(y.accion)).at(-1)?.accion);
      let acciones='';
      if(x.accion==='observar' && d?.estado!=='Aprobado'){
        if(propio&&!cerrado)acciones+=btn('atender','Marcar atendida',x.id);
        if(revisa)acciones+=cerrado?btn('reabrir','Reabrir',x.id):btn('resolver','Confirmar corrección',x.id);
      }
      if(x.accion==='tarea' && propio && !cerrado)acciones+=btn('completar','Completar',x.id);
      if((propio||revisa||chat()) && ['mensaje','observar','tarea'].includes(x.accion))acciones+=btn('ref','Responder',x.id);
      return `<div class="sv-row">${item(x)}${hilo.map(y=>'<blockquote>'+item(y)+'</blockquote>').join('')}<div class="sv-line">${acciones}</div></div>`;
    }).join('')||'<p>Sin actividad todavía.</p>';
  }
  function comunicacion(){
    const {d,fase,propio,revisa,ronda}=detalle;
    const envio=fase.startsWith('Revisión'),final=fase==='Revisión final';
    let acciones='';
    if(propio&&!solo && !numero && d?.estado==='Borrador' && panel.links.some(x=>x.autor===panel.id))
      acciones=envio?btn('retirar','Retirar envío'):btn('avance','Enviar avance')+btn('final','Solicitar revisión final','','p');
    if(revisa&&envio && numero===ronda)
      acciones=btn('devolver','Pedir cambios')+(final?btn('rechazar','Rechazar')+btn('aprobar','Aprobar versión','','p'):btn('validar','Validar avance','','p'));
    return `<section class="card"><h3>${chat()?'Conversación':'Actividad y revisión'}</h3><div class="sv-chat">${registro()}</div>
      ${(propio&&panel.links.some(x=>x.autor===panel.id))||revisa||chat()?`<div id="sv-lugar"></div><textarea id="sv-nota" aria-label="Comentario o motivo" maxlength="2000" placeholder="Mensaje, comentario o motivo de la decisión"></textarea>
      <div class="sv-line">${btn('mensaje','Enviar mensaje')}${revisa&&d?.estado!=='Aprobado'&&!chat()?'<select id="sv-tipo" aria-label="Tipo de observación"><option>Obligatoria</option><option>Sugerencia</option><option>Consulta</option></select>'+btn('observar','Comentar'):''}</div>
      <details><summary>Asignar tarea al autor</summary><div class="sv-line"><input id="sv-plazo" type="date" aria-label="Fecha límite">${btn('tarea','Asignar con el texto escrito')}</div></details>
      <div class="sv-line sv-row">${acciones}</div>`:''}</section>`;
  }
  function publicacion(){
    const {token,d}=detalle;
    if(!panel.admin||numero)return '';
    let s='';
    if(token){
      const q=qrcode(0,'M');q.addData(url(token));q.make();
      const svg=q.createSvgTag({cellSize:5,margin:20});
      const pub=detalle.publicado||{},fecha=x=>new Date(x).toLocaleString(Region.idioma(),{timeZone:Region.zona(),dateStyle:'short',timeStyle:'short'});
      const uso=(pub.vence?`Vence el ${h(pub.vence.split('-').reverse().join('-'))}`:'Sin vencimiento: rige mientras esta versión siga vigente')+
        ` · ${detalle.lecturas?`abierta ${h(detalle.lecturas)} ${detalle.lecturas===1?'vez':'veces'}${detalle.leida?', la última el '+h(fecha(detalle.leida)):''}`:'aún no se ha abierto'}`;
      s=`<h3>QR público · v${h(pub.version)}</h3><p class="sv-uso">${uso}</p><div class="sv-qr">${svg}</div><div class="sv-line"><a href="${url(token)}" target="_blank" rel="noopener">Abrir ficha pública</a><a download="QR.svg" href="data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}">Descargar QR</a>${btn('revocar','Retirar publicación')}</div>`;
    }
    if(d.estado==='Aprobado' && detalle.rev==null)return '<p>Asigna el autor antes de publicar.</p>';
    if(d.estado==='Aprobado')s+=`<details><summary>Revisar y publicar por QR</summary><p>Cualquier persona con el enlace verá el título, código, versión y estos pasos. Comprueba que contienen las medidas de seguridad necesarias.</p>${ficha(true)}<label><input type="checkbox" id="sv-fotos"> Incluir fotografías</label><label>Vencimiento <select id="sv-dias"><option value="">Sin vencimiento (rige mientras la versión esté vigente)</option><option value="30">30 días</option><option value="90">90 días</option><option value="180">180 días</option><option value="365">1 año</option></select></label>${btn('publicar','Publicar ficha','','p')}</details>`;
    return s;
  }
  function documentos(){
    const {d,adjuntos,revisa}=detalle;
    const params={clave};if(numero)params.ronda=numero;
    const imagenes=adjuntos.map((id,i)=>`<img alt="Adjunto ${i+1}" loading="lazy" src="${base}?${new URLSearchParams({...params,foto:id})}" ${revisa?`data-sv="foto" data-v="Adjunto ${i+1} · ${h(id)}"`:''}>`).join('');
    let diagrama='';
    if(clave.startsWith('poev/')&&d.datos.pasos?.length){
      try{diagrama='<details><summary>Diagrama de flujo</summary><div class="sv-diagrama" style="overflow:auto">'+window.FLOW.docSVG({...d.datos,codigo:d.codigo})+'</div></details>'}
      catch{diagrama='<p>No se pudo generar el diagrama. Revisa los pasos.</p>'}
    }
    return diagrama+imagenes;
  }
  async function comparar(){
    const previo=numero?numero-1:detalle.ronda;
    if(previo<1)return;
    const a=await consulta({clave,ronda:previo});
    const salida=[];
    function recorrer(x,y,ruta){
      if(x===y)return;
      if(x&&y&&typeof x==='object'&&typeof y==='object'){
        for(const k of new Set([...Object.keys(x),...Object.keys(y)]))
          recorrer(x[k],y[k],ruta+' › '+(Array.isArray(x)?Number(k)+1:k));
      }else salida.push(`<div class="sv-row"><b>${h(ruta)}</b><p>Antes · ${h(JSON.stringify(x)??'—')}</p><p>Ahora · ${h(JSON.stringify(y)??'—')}</p></div>`);
    }
    recorrer(a.d.datos,detalle.d.datos,'Documento');
    $('#sv-diferencias').innerHTML=salida.join('')||'<p>Sin cambios en el contenido.</p>';
  }
  function mostrar(){
    const {d,ronda,rev,fase,revisa,cambio,editable}=detalle;
    marco(chat()?panel.lista.find(x=>x.clave===clave)?.titulo:d.codigo);
    if(chat())$('.sv-body').innerHTML=comunicacion();
    else {
      const asignar=panel.admin&&!rev?`<div class="sv-line"><select id="sv-asignar" aria-label="Autor">${opt('','Seleccionar autor')}${autores(panel.lista.find(p=>p.clave===clave)?.autor)}</select>${btn('asignar','Asignar autor')}</div>`:'';
      $('.sv-body').innerHTML=`<h2>${h(d.titulo)}</h2><div class="sv-line"><span class="chip">${h(fase||d.estado)}</span>
        ${ronda?`<select id="sv-ronda" aria-label="Copia a consultar">${opt(0,'Trabajo actual',!numero)}${Array.from({length:ronda},(_,i)=>opt(i+1,'Envío '+(i+1),numero===i+1)).join('')}</select>`:''}
        ${!solo && clave.startsWith('poev/')?`<a href="#poev-${encodeURIComponent(d.codigo.toLowerCase())}" data-sv="cerrar">Abrir documento</a>`:''}
        ${asignar}</div>
        ${cambio?'<p>Esta entrega difiere del trabajo actual. Consulta ambas copias antes de decidir.</p>':''}
        <div class="sv-grid"><section class="card">${publicacion()}
        ${editable&&!numero?editor(d.datos):''}
        ${revisa?'<p>Selecciona un paso, una foto o un campo para dejar una observación. Las decisiones se toman sobre el último envío.</p>':''}
        ${(numero>1||(!numero&&ronda))?btn('comparar','Comparar con envío '+(numero?numero-1:ronda)):''}
        <div id="sv-diferencias"></div>${documentos()}${ficha()}<details><summary>Ver todos los campos</summary>${campos(d.datos)}</details></section>${comunicacion()}</div>`;
      if($('#sv-ronda'))$('#sv-ronda').onchange=e=>abrir(clave,+e.target.value);
    }
    if(detalle.revisa)root.querySelectorAll('.sv-diagrama [data-paso]').forEach(el=>{
      el.dataset.sv='ubicar';el.dataset.v='Diagrama · Paso '+(Number(el.dataset.paso)+1);
      el.style.cursor='pointer';
    });
    const box=$('.sv-chat');box.scrollTop=box.scrollHeight;
  }
  function paso(s={}){
    return `<div class="sv-paso sv-row"><input placeholder="Acción" aria-label="Acción" value="${h(s.accion)}"><input placeholder="Punto clave" aria-label="Punto clave" value="${h(s.punto)}">${btn('quitar','Quitar')}</div>`;
  }
  function editor(m){
    return `<details open><summary>Editar borrador propio</summary><label>Título<input id="sv-titulo" value="${h(m.titulo)}"></label><label>Etapa<input id="sv-etapa" value="${h(m.etapa)}"></label>
    <div id="sv-pasos">${(m.pasos||[]).map(paso).join('')}</div>${btn('paso','Añadir paso')}${btn('editar','Guardar borrador','','p')}</details>`;
  }
  async function abrir(k='',n){
    const g=++generacion;
    try{
      const p=await consulta();
      if(g!==generacion)return;
      panel=p;clave=k;
      if(!k){detalle=null;bandeja()}
      else {
        const x=p.lista.find(x=>x.clave===k);
        if(!x){clave='';bandeja();aviso('Producto no disponible.');return}
        numero=n??(solo&&x.fase?.startsWith('Revisión')?x.ronda:0);
        const r=await consulta(numero?{clave:k,ronda:numero}:{clave:k});
        if(g!==generacion)return;
        detalle=r;
        mostrar();
        if(r.eventos.length)localStorage.setItem(visto(k),r.eventos.at(-1).id);
      }
      root.scrollTop=0;if(solo)scrollTo(0,0);
    }catch(e){marco('Supervisión');aviso(e.message)}
  }
  root.addEventListener('click',async e=>{
    const el=e.target.closest('[data-sv]');if(!el||busy)return;
    let {sv:a,v}=el.dataset;
    if(a==='cerrar'){root.close();return}
    if(a==='volver')return abrir();
    if(a==='abrir')return abrir(v);
    if(a==='actualizar')return abrir(clave);
    if(a==='comparar'){try{await comparar()}catch(err){aviso(err.message)}return}
    if(a==='paso')return $('#sv-pasos').insertAdjacentHTML('beforeend',paso());
    if(a==='quitar')return el.parentElement.remove();
    const nota=$('#sv-nota');
    if(['foto','ubicar','ref'].includes(a)){
      if(a==='foto')v+=' · Foto ('+Math.round(e.offsetX/el.clientWidth*100)+'%, '+Math.round(e.offsetY/el.clientHeight*100)+'%)';
      nota.dataset.ref=a==='ref'?v:'';
      nota.dataset.lugar=a==='ref'?'':v;
      $('#sv-lugar').textContent=a==='ref'?'Respondiendo al hilo seleccionado':v;
      nota.focus();return;
    }
    if(a==='mensaje' && nota.dataset.ref){a='responder';v=nota.dataset.ref}
    const b={accion:a,clave,rev:detalle?.rev,marca:detalle?.d?.marca,ref:v,texto:nota?.value,lugar:nota?.dataset.lugar,ronda:numero,tipo:$('#sv-tipo')?.value,plazo:$('#sv-plazo')?.value,titulo:$('#sv-titulo')?.value};
    if(a==='permiso')Object.assign(b,{supervisor:+v,crear:el.parentElement.querySelector('input').checked});
    if(a==='vincular')Object.assign(b,{supervisor:+v,delegar:el.parentElement.querySelector('.sv-delegar').checked,autor:+el.parentElement.querySelector('select').value,crear:el.parentElement.querySelector('input').checked});
    if(a==='asignar'){
      b.autor=+$('#sv-asignar').value;
      if(!b.autor){aviso('Selecciona un autor.');return}
    }
    if(a==='editar')Object.assign(b,{etapa:$('#sv-etapa').value,pasos:[...root.querySelectorAll('.sv-paso')].map(x=>({accion:x.children[0].value,punto:x.children[1].value}))});
    if(a==='publicar')Object.assign(b,{fotos:$('#sv-fotos').checked,dias:+$('#sv-dias').value||undefined});
    if(['publicar','revocar','aprobar','rechazar'].includes(a)&&!confirm('¿Confirmar «'+el.textContent+'» para '+detalle.d.codigo+'?'))return;
    busy=true;el.disabled=true;
    try{
      const r=await consulta({},b);
      await abrir(r.clave||clave);
      if(a==='permiso'||a==='vincular'||a==='asignar')aviso('Asignación guardada.');
    }catch(err){aviso(err.message)}finally{busy=false;el.disabled=false}
  });
  async function novedades(){
    if(document.hidden||busy)return;
    const g=generacion;
    try{
      const p=await consulta();if(g!==generacion||busy)return;
      panel=p;
      const cantidad=p.lista.filter(nuevo).length;
      if(entrada){
        const texto='Supervisión de práctica'+(cantidad?' · '+cantidad+' nuevas':'');
        entrada.setAttribute('aria-label',texto);entrada.title=texto;
        entrada.querySelector('span').textContent=cantidad||'';
      }
      if(!abierta())return;
      const actual=p.lista.find(x=>x.clave===clave);
      if(clave && !actual)return abrir();
      if(clave && (actual.rev||0)!==(detalle?.rev||0) && !$('#sv-nota')?.value && !detalle?.editable)return abrir(clave);
      if(cantidad)aviso('Hay novedades en la bandeja. Pulsa Actualizar para consultarlas.');
    }catch(err){if(abierta())aviso(err.message)}
  }
  window.abrirSupervision=async k=>{
    if(solo || (panel && !panel.links.length))return false;
    const p=await consulta();
    const x=p.lista.find(y=>y.clave===k);
    if(!x||(!x.ronda && !p.links.some(v=>v.autor===x.autor)))return false;
    root.showModal();await abrir(k);return true;
  };
  window.urlPublicada=code=>{const t=panel?.lista.find(x=>x.clave==='poev/'+code)?.token;return t?url(t):''};
  if(solo){
    document.body.classList.remove('tm');document.body.classList.add('sv-only');
    document.querySelector('#main').replaceChildren(root);abrir();
  }else{
    document.body.append(root);
    const bar=document.createElement('div');bar.id='sv-entry';bar.innerHTML=btn('inicio','Supervisión de práctica');
    document.getElementById('ayuda-pagina').before(bar);
    entrada=bar.firstElementChild;
    entrada.title='Supervisión de práctica';entrada.setAttribute('aria-label',entrada.title);
    entrada.innerHTML=NAVEG.icono('capacitacion')+'<span aria-hidden="true"></span>';
    entrada.onclick=()=>{root.showModal();abrir()};
    novedades();
  }
  setInterval(novedades,20000);
};
