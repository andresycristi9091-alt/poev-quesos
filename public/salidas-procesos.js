(function () {
  const H=window.MRUI, A=()=>window.APP, R=window.MRRevision;
  const { h,api }=H;
  const M=window.SalidasModelo;
  const BASE='/vendor/multirubro-v1/';
  const P='[PENDIENTE DE VALIDACIÓN]';
  const paquetes=new Map();
  const pasosBpmn={
    'bpmn:StartEvent':'inicio','bpmn:EndEvent':'fin','bpmn:IntermediateCatchEvent':'espera','bpmn:IntermediateThrowEvent':'espera',
    'bpmn:ExclusiveGateway':'decision','bpmn:InclusiveGateway':'decision','bpmn:ParallelGateway':'decision',
    'bpmn:SubProcess':'subproceso','bpmn:Task':'tarea','bpmn:UserTask':'tarea','bpmn:ServiceTask':'tarea','bpmn:ManualTask':'tarea',
    'bpmn:BusinessRuleTask':'tarea','bpmn:SendTask':'tarea','bpmn:ReceiveTask':'tarea','bpmn:ScriptTask':'tarea'
  };
  let editor=null, fila=null;
  function cargar(nombre) {
    if (paquetes.has(nombre)) return paquetes.get(nombre);
    const p=new Promise((ok,no)=>{
      const s=document.createElement('script');
      s.src=BASE+nombre+'.js';s.onload=ok;s.onerror=()=>no(new Error('No se pudo cargar '+nombre+'.'));
      document.head.append(s);
    });
    paquetes.set(nombre,p);
    p.catch(()=>paquetes.delete(nombre));
    return p;
  }
  function css() {
    for (const s of ['assets/diagram-js.css','assets/bpmn-js.css','assets/bpmn-font/css/bpmn.css']) {
      if (!document.querySelector('link[href="'+BASE+s+'"]')) {
        const link=document.createElement('link');
        link.rel='stylesheet';link.href=BASE+s;document.head.append(link);
      }
    }
  }
  const disponible=r => A().canW && ['Borrador','En validación'].includes(r.estado);
  function controles(r) {
    const l=R.estado.datos?.config.licencia;
    if (l && !l.modulos.includes('salidas')) return '';
    const adjunto = r.tipo==='POEV' && disponible(r) ? '<button data-mr-salida="foto">Agregar foto a un paso</button>' : '';
    return `<div class="row mr-salidas"><button data-mr-salida="bpmn">${disponible(r)?'Editar BPMN':'Ver BPMN'}</button>
      <button data-mr-salida="mermaid">Ver flujo simple</button>
      <button data-mr-salida="matrices">SIPOC y RACI</button>
      <a class="btn" href="/api/multirubro?proceso=${h(r.id)}&formato=pdf">Descargar PDF</a>
      <a class="btn" href="/api/multirubro?proceso=${h(r.id)}&formato=docx">Descargar Word</a>${adjunto}
      ${r.vigente && r.estado!=='Aprobado'? `<a class="btn" href="/api/multirubro?proceso=${h(r.id)}&formato=pdf&vigente=1">PDF vigente · v${r.vigente}</a><a class="btn" href="/api/multirubro?proceso=${h(r.id)}&formato=docx&vigente=1">Word vigente · v${r.vigente}</a>`:''}
    </div>`;
  }
  const download=(contenido,name,type)=>A().dl.save({filename:name,data:new Blob([contenido],{type})});
  function ventana(titulo,html) {
    editor?.destroy();editor=null;
    A().modal(titulo,html);
    requestAnimationFrame(()=>document.getElementById('mr-lienzo')?.closest('.modal')?.classList.add('mr-modal-ancho'));
  }
  async function verBpmn(r) {
    css();
    fila=r;
    ventana('Diagrama BPMN',`<div class="row"><button data-mr-exportar="bpmn">BPMN</button><button data-mr-exportar="svg">SVG</button>
      <button data-mr-exportar="png">PNG</button><button data-mr-exportar="pdf">PDF</button>
      <button data-mr-exportar="ajustar">Ajustar al ancho</button>
      ${disponible(r)?'<button class="p" data-mr-exportar="guardar">Guardar cambios del diagrama</button>':''}</div>
      <div id="mr-lienzo" aria-label="Diagrama BPMN" style="height:58vh"></div>`);
    await cargar('bpmn');
    const contenedor=document.getElementById('mr-lienzo');
    if (!contenedor) return;
    editor=new window.BpmnJS({container:contenedor,keyboard:{bindTo:disponible(r)?document:null}});
    if (!disponible(r)) contenedor.classList.add('mr-visor');
    const original=r.modelo.proceso.metadatos_rubro?.bpmn_original;
    let abierto=false;
    if (original?.xml && original.huella===huella(r.modelo)) {
      try { await editor.importXML(original.xml);abierto=true; } catch { abierto=false; }
    }
    if (!abierto) await editor.importXML(M.bpmn(r.modelo));
    editor.get('canvas').zoom('fit-viewport');
  }
  async function flujo(r) {
    const codigo=M.mermaid(r.modelo);
    ventana('Flujo simple',`<div class="row"><button data-mr-codigo>Descargar Mermaid</button>
      <button data-mr-imprimir>Imprimir</button></div><div id="mr-mermaid" class="scroll" aria-label="Diagrama de flujo"></div>
      <details><summary>Código Mermaid</summary><pre>${h(codigo)}</pre></details>`);
    await cargar('mermaid');
    window.mermaid.initialize({startOnLoad:false,securityLevel:'strict'});
    const { svg }=await window.mermaid.render('mr-flujo-'+Date.now(),codigo);
    const destino=document.getElementById('mr-mermaid');
    if (destino) destino.innerHTML=svg;
  }
  function matrices(r) {
    const sipoc=M.sipoc(r.modelo),raci=M.raci(r.modelo);
    const editable=disponible(r);
    ventana('SIPOC y RACI',`<form data-mr-matrices class="mr-panel">
      <fieldset ${editable?'':'disabled'} class="mr-panel"><legend>SIPOC</legend>
        ${Object.entries(sipoc).map(([k,v])=>`<label>${k[0].toUpperCase()+k.slice(1)}<textarea name="sipoc.${k}" rows="2">${h(v)}</textarea></label>`).join('')}
      </fieldset>
      <fieldset ${editable?'':'disabled'} class="scroll"><legend>Matriz RACI</legend>
        <table><thead><tr>${['Paso','Responsable','Aprueba','Consultado','Informado'].map(x=>`<th>${x}</th>`).join('')}</tr></thead>
        <tbody>${raci.map(p=>`<tr><th>${h(p.actividad)}</th>${['responsable','aprueba','consultado','informado'].map(k=>`<td>
          <input aria-label="${k} de ${h(p.actividad)}" name="raci.${p.id}.${k}" value="${h(p[k])}"></td>`).join('')}</tr>`).join('')}</tbody></table>
      </fieldset>${editable?'<div><button class="p">Guardar SIPOC y RACI</button></div>':''}</form>`);
  }
  function foto(r) {
    if (!r.modelo.pasos.length) throw new Error('Agrega un paso antes de asignar la foto.');
    ventana('Foto del paso',`<form data-mr-foto class="mr-panel">
      <label>Paso<select name="paso">${r.modelo.pasos.map(x=>`<option value="${h(x.id)}">${x.n}. ${h(x.actividad)}</option>`).join('')}</select></label>
      <label>Foto JPEG o PNG<input type="file" accept="image/png,image/jpeg" name="foto" required></label>
      <div><button class="p">Guardar foto</button></div></form>`);
  }
  /* El procedimiento guarda pasos, carriles y conexiones de un solo proceso. Lo demás que permite dibujar el editor
     (otras piscinas, contenido de subprocesos, eventos de borde, datos, notas, tipo de compuerta o de evento) no tiene
     lugar en el modelo: se avisa antes de guardar y el dibujo completo se conserva aparte (bpmn_original). */
  const FUERA={'bpmn:Participant':'piscina adicional','bpmn:MessageFlow':'flujo de mensaje','bpmn:BoundaryEvent':'evento de borde',
    'bpmn:DataObjectReference':'objeto de datos','bpmn:DataStoreReference':'almacén de datos','bpmn:TextAnnotation':'nota de texto',
    'bpmn:Group':'grupo','bpmn:CallActivity':'actividad de llamada','bpmn:Transaction':'transacción'};
  const SIN_PERDIDA=new Set(['bpmn:Process','bpmn:Collaboration','bpmn:Lane','bpmn:LaneSet','bpmn:SequenceFlow','label','__implicitroot',
    'bpmn:Association','bpmn:DataInputAssociation','bpmn:DataOutputAssociation']);
  const MAX_ORIGINAL=300000;
  function procesoPrincipal() {
    const todos=editor.get('elementRegistry').getAll();
    const pisc=todos.find(e=>e.type==='bpmn:Participant' && e.businessObject?.processRef);
    if (pisc) return pisc.businessObject.processRef;
    return todos.find(e=>e.businessObject?.$type==='bpmn:Process')?.businessObject || null;
  }
  function perdidas() {
    const principal=procesoPrincipal(), cuenta=new Map(), sumar=t=>cuenta.set(t,(cuenta.get(t)||0)+1);
    let piscinas=0;
    for (const e of editor.get('elementRegistry').getAll()) {
      const ob=e.businessObject;
      if (!ob || SIN_PERDIDA.has(e.type)) continue;
      if (e.type==='bpmn:Participant') { if (++piscinas>1) sumar(FUERA[e.type]); continue; }
      if (pasosBpmn[e.type]) {
        if (ob.$parent?.$type==='bpmn:SubProcess') { sumar('paso dentro de un subproceso'); continue; }
        if (ob.$parent!==principal) { sumar('paso de otra piscina'); continue; }
        if (e.type==='bpmn:ParallelGateway') sumar('compuerta paralela (queda como decisión)');
        if (e.type==='bpmn:InclusiveGateway') sumar('compuerta inclusiva (queda como decisión)');
        if (ob.eventDefinitions?.length) sumar('detalle de evento: temporizador, mensaje u otro (queda como evento simple)');
        continue;
      }
      sumar(FUERA[e.type] || 'otro elemento ('+String(e.type).replace('bpmn:','')+')');
    }
    return [...cuenta].map(([t,n])=>n+' × '+t);
  }
  /* Huella de los pasos: si cambian fuera del diagrama, el dibujo guardado ya no corresponde y se vuelve a generar. */
  function huella(m) {
    const s=JSON.stringify(m.pasos.map(p=>[p.id,String(p.actividad||'').trim(),p.tipo,String(p.responsable||'').trim(),(p.siguiente||[]).join(',')]));
    let x=5381;for (let i=0;i<s.length;i++) x=(x*33+s.charCodeAt(i))>>>0;
    return s.length+':'+x.toString(36);
  }
  function convertirDiagrama(row) {
    const m=structuredClone(row.modelo), viejos=new Map(m.pasos.map(x=>['Paso_'+x.id,x])), principal=procesoPrincipal();
    const shapes=editor.get('elementRegistry').getAll()
      .filter(e=>e.businessObject?.$parent===principal && pasosBpmn[e.type] && e.id!=='Inicio' && e.id!=='Fin');
    if (shapes.length>200) throw new Error('El proceso admite hasta 200 pasos.');
    const ids=new Map(shapes.map(e=>[e.id,viejos.get(e.id)?.id || ('p_'+e.id.replace(/[^a-zA-Z0-9_-]/g,'_')).slice(0,65)]));
    const layout={};
    const fotos=m.proceso.metadatos_rubro.fotos_por_paso || {};
    const nuevos=shapes.sort((a,b)=>a.x-b.x || a.y-b.y).map((e,i)=>{
      const ob=e.businessObject;
      const x=viejos.get(e.id)||{descripcion:P,tipo_actuacion:null,responsable:P,documento_registro:null,
        plazo:{valor:null,unidad:null},sistema_plataforma:null,dato_sensible:null,controles:[],riesgos:[],punto_critico:null,condicion:null};
      const id=ids.get(e.id);
      const siguientes=(ob.outgoing||[]).filter(f=>ids.has(f.targetRef?.id));
      const lane=ob.lanes?.[0] || (e.parent?.type==='bpmn:Lane'?e.parent.businessObject:null);
      layout['Paso_'+id]={x:e.x,y:e.y};
      return {...x,n:i+1,id,actividad:ob.name||P,tipo:pasosBpmn[e.type],responsable:lane?.name||x.responsable,
        siguiente:siguientes.map(f=>ids.get(f.targetRef.id)),
        condiciones:Object.fromEntries(siguientes.filter(f=>f.name).map(f=>[ids.get(f.targetRef.id),f.name]))};
    });
    m.pasos=nuevos;
    m.documentos=m.documentos.filter(x=>nuevos.some(p=>p.id===x.paso_origen));
    m.proceso.metadatos_rubro.bpmn_layout=layout;
    m.proceso.metadatos_rubro.fotos_por_paso=Object.fromEntries(Object.entries(fotos).filter(([k])=>nuevos.some(x=>x.id===k)));
    return m;
  }
  async function guardar(m) {
    const r=R.estado.fila;
    const respuesta=await api({accion:'guardar',id:r.id,revision:r.revision,modelo:m});
    R.estado.fila=respuesta.fila;R.estado.ind=respuesta.ind;
    A().closeModal();R.render();
  }
  function convertir(svg) {
    return new Promise((ok,no)=>{
      const url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml;charset=utf-8'}));
      const img=new Image();
      img.onload=()=>{
        const ratio=Math.min(2,3000/Math.max(img.width,img.height));
        const c=document.createElement('canvas');
        c.width=Math.max(1,Math.round(img.width*ratio));c.height=Math.max(1,Math.round(img.height*ratio));
        const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(img,0,0,c.width,c.height);
        URL.revokeObjectURL(url);ok(c);
      };
      img.onerror=()=>{URL.revokeObjectURL(url);no(new Error('No se pudo exportar la imagen del diagrama.'));};img.src=url;
    });
  }
  async function exportar(accion) {
    if (!editor || !fila) return;
    if (accion==='ajustar') { editor.get('canvas').zoom('fit-viewport');return; }
    if (accion==='guardar') {
      const {xml}=await editor.saveXML({format:false}), lista=perdidas(), cabe=xml.length<=MAX_ORIGINAL;
      if (lista.length && !confirm('Estos elementos del dibujo no tienen lugar en los pasos del procedimiento:\n\n• '+lista.join('\n• ')+
        (cabe?'\n\nEl dibujo completo se guarda tal cual y se vuelve a abrir así mientras los pasos no cambien.':
          '\n\nEl dibujo es demasiado grande para guardarlo completo: descárgalo en BPMN antes de continuar.')+'\n\n¿Guardar los cambios?')) return;
      const m=convertirDiagrama(fila), meta=m.proceso.metadatos_rubro;
      if (cabe) meta.bpmn_original={xml,huella:huella(m),fecha:new Date().toISOString()}; else delete meta.bpmn_original;
      await guardar(m);A().toast('Diagrama guardado');return;
    }
    if (accion==='bpmn') { await download((await editor.saveXML({format:true})).xml,fila.codigo+'.bpmn','application/xml');return; }
    const {svg}=await editor.saveSVG();
    if (accion==='svg') { await download(svg,fila.codigo+'.svg','image/svg+xml');return; }
    const c=await convertir(svg);
    if (accion==='png') { await A().dl.save({filename:fila.codigo+'.png',data:await new Promise(ok=>c.toBlob(ok,'image/png'))});return; }
    await cargar('jspdf');
    const {jsPDF}=window.jspdf;
    const pdf=new jsPDF({orientation:c.width>c.height?'landscape':'portrait',unit:'pt',format:[c.width+28,c.height+28]});
    pdf.addImage(c.toDataURL('image/png'),'PNG',14,14,c.width,c.height);
    await A().dl.save({filename:fila.codigo+'-diagrama.pdf',data:pdf.output('blob')});
  }
  document.addEventListener('click',async e=>{
    const b=e.target.closest('[data-mr-salida],[data-mr-exportar],[data-mr-codigo],[data-mr-imprimir]');
    if (!b || !R.estado.fila) return;
    const r=R.estado.fila;
    b.disabled=true;
    try {
      if (b.dataset.mrSalida==='bpmn') await verBpmn(r);
      if (b.dataset.mrSalida==='mermaid') await flujo(r);
      if (b.dataset.mrSalida==='matrices') matrices(r);
      if (b.dataset.mrSalida==='foto') foto(r);
      if (b.dataset.mrExportar) await exportar(b.dataset.mrExportar);
      if (b.hasAttribute('data-mr-codigo')) await download(M.mermaid(r.modelo),r.codigo+'.mmd','text/plain');
      if (b.hasAttribute('data-mr-imprimir')) {
        document.body.classList.add('mr-imprimir');
        window.print();
        document.body.classList.remove('mr-imprimir');
      }
    } catch (error) { A().toast(error.message); }
    finally { b.disabled=false; }
  });
  document.addEventListener('submit',async e=>{
    const f=e.target;
    if (!f.matches('[data-mr-matrices],[data-mr-foto]')) return;
    e.preventDefault();
    const r=R.estado.fila;
    if (!r || !disponible(r)) return;
    const m=structuredClone(r.modelo), d=new FormData(f), b=f.querySelector('button');
    b.disabled=true;
    try {
      const meta=m.proceso.metadatos_rubro;
      if (f.hasAttribute('data-mr-matrices')) {
        meta.sipoc={};meta.raci={};
        for (const [k,v] of d) {
          const [l,id,prop]=k.split('.');
          if (l==='sipoc') meta.sipoc[id]=String(v).slice(0,6000);
          if (l==='raci') (meta.raci[id]??={})[prop]=String(v).slice(0,240);
        }
      } else {
        const x=d.get('foto');
        if (!x?.size || !['image/png','image/jpeg'].includes(x.type)) throw new Error('Selecciona una foto JPEG o PNG.');
        if (x.size>4000000) throw new Error('La foto supera los 4 MB.');
        const bitmap=await createImageBitmap(x);
        const escala=Math.min(1,1500/Math.max(bitmap.width,bitmap.height));
        const canvas=document.createElement('canvas');
        canvas.width=Math.max(1,Math.round(escala*bitmap.width));canvas.height=Math.max(1,Math.round(escala*bitmap.height));
        const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
        ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();
        const foto=await new Promise(ok=>canvas.toBlob(ok,'image/jpeg',0.8));
        if (!foto || foto.size>=1000000) throw new Error('Usa una imagen más pequeña para el paso.');
        (meta.fotos_por_paso??={})[d.get('paso')]=(await A().assets.upload(foto)).id;
      }
      await guardar(m);A().toast('Cambios guardados');
    } catch (error) { A().toast(error.message); }
    finally {b.disabled=false;}
  });
  new MutationObserver(()=>{
    if (editor && !document.getElementById('mr-lienzo')) {editor.destroy();editor=null;}
  }).observe(document.getElementById('modal'),{childList:true});
  window.MRSalidas={controles};
})();
