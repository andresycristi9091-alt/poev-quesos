(function(){
  const A=()=>window.APP, R=window.MRRevision, {api,h}=window.MRUI;
  const fecha=x=>new Date(x).toLocaleString(Region.idioma(),{timeZone:Region.zona(),dateStyle:'short',timeStyle:'short'});
  function controles(r) {
    const licencia=R.estado.datos?.config.licencia;
    if (licencia && !licencia.modulos.includes('control')) return '';
    // public/estados.js (flujo «proceso»): los mismos botones que el servidor deja usar, según los permisos de la persona
    const botones=Estados.opciones('proceso',r.estado,A().me().permisos||Permisos.BASE[A().me().role]||[]);
    return `<div class="row mr-control">
      ${botones.map(o=>`<button data-mr-transicion="${h(o.a)}">${h(o.accion)}</button>`).join('')}
      <button data-mr-historial>Historial y versiones</button>
      ${A().canW&&(A().me().permisos||[]).includes('doc.editar')?'<button data-mr-documento title="Crea un borrador en Documentos con lo que el proceso ya tiene">Pasar a documento editable</button>':''}</div>`;
  }
  async function confirmar(b) {
    const r=R.estado.fila, destino=b.dataset.mrTransicion;
    if(destino!=='Borrador' && window.abrirSupervision){
      try{if(await window.abrirSupervision('mr/'+r.id))return}
      catch(e){A().toast(e.message);return}
    }
    const aviso=destino==='Aprobado'?'Se guardará una versión aprobada y se registrará tu firma.':
      destino==='Obsoleto'?'La versión vigente se retirará del uso.':
      destino==='Borrador'&&r.estado==='Aprobado'?'La versión aprobada seguirá vigente mientras preparas el borrador.':'El cambio quedará asociado a tu cuenta.';
    A().modal(b.textContent,`<form class="mr-panel" data-mr-estado-form>
      <input type="hidden" name="destino" value="${h(destino)}"><p>${aviso}</p>
      <label>Comentario<textarea name="comentario" maxlength="1000"></textarea></label><div><button class="p">Confirmar</button></div></form>`);
  }
  async function historial() {
    const r=R.estado.fila, d=await api(null,'?proceso='+encodeURIComponent(r.id)+'&historial=1');
    A().modal('Historial y versiones',`<h3>Versiones archivadas</h3>
      ${d.versiones.length?`<div class="scroll"><table><thead><tr><th>Versión</th><th>Estado</th><th>Aprobó</th><th>Fecha</th><th>Comparación</th></tr></thead><tbody>
      ${d.versiones.map(v=>`<tr><td>v${v.version}</td><td>${h(v.estado)}</td><td>${h(v.firmas.aprobo)}</td><td>${h(fecha(v.fecha))}</td>
        <td><button data-mr-comparar="${v.version}">Comparar con la actual</button></td></tr>`).join('')}</tbody></table></div>`:'<p>Este proceso todavía no tiene versiones aprobadas.</p>'}
      <h3>Transiciones</h3>${d.eventos.length?`<ol>${d.eventos.map(e=>`<li>${h(fecha(e.fecha))} · ${h(e.usuario)} · ${h(e.anterior)} → ${h(e.estado)}
        ${e.comentario?`<p>${h(e.comentario)}</p>`:''}</li>`).join('')}</ol>`:'<p>No hay transiciones registradas.</p>'}`);
  }
  function cambios(anterior,actual) {
    const resultado=[];
    const recorrer=(a,b,ruta)=>{
      if (JSON.stringify(a)===JSON.stringify(b)) return;
      if (a && b && typeof a==='object' && typeof b==='object' && !Array.isArray(a) && !Array.isArray(b)) {
        for (const k of new Set([...Object.keys(a),...Object.keys(b)])) recorrer(a[k],b[k],ruta+'.'+k);
      } else {
        const texto=x=>typeof x==='object'?JSON.stringify(x):String(x??'');
        resultado.push({ruta,a:texto(a),b:texto(b)});
      }
    };
    recorrer(anterior.proceso,actual.proceso,'Proceso');
    const ap=new Map(anterior.pasos.map(p=>[p.id,p])), bp=new Map(actual.pasos.map(p=>[p.id,p]));
    for (const id of new Set([...ap.keys(),...bp.keys()])) recorrer(ap.get(id),bp.get(id),'Paso '+(bp.get(id)?.n||ap.get(id)?.n));
    return resultado;
  }
  async function comparar(id) {
    const r=R.estado.fila, anterior=(await api(null,`?proceso=${encodeURIComponent(r.id)}&version=${id}`)).fila;
    const diferencias=cambios(anterior.modelo,r.modelo);
    A().modal(`Comparar v${anterior.version} con ${r.estado} v${r.version}`,`
      <p><button data-mr-historial>Volver al historial</button></p>
      ${diferencias.length?`<div class="scroll"><table><thead><tr><th>Campo</th><th>Versión archivada</th><th>Actual</th></tr></thead>
        <tbody>${diferencias.map(d=>`<tr><th>${h(d.ruta)}</th><td>${h(d.a||'—')}</td><td>${h(d.b||'—')}</td></tr>`).join('')}</tbody></table></div>`:
        '<p>El contenido coincide con la versión archivada.</p>'}`);
  }
  /* El proceso importado pasa a documento (public/conversion.js): un borrador nuevo en Documentos, en la misma etapa.
     Convertir dos veces la misma versión abre el documento ya creado. */
  async function aDocumento(b) {
    const a=A(),r=R.estado.fila,c=Conversion.modeloADocumento(r.modelo);
    if (!a.etapas().some(e=>e.id===c.etapa)) throw new Error('La etapa del proceso no está entre las etapas de Documentos. Créala o corrige la etapa del proceso.');
    const tipos=a.tiposL().map(([k])=>k),tipo=tipos.includes(r.tipo)?r.tipo:tipos.includes('POEV')?'POEV':tipos[0];
    const base=a.blankDoc(c.etapa,tipo);
    const doc={...base,...c,sec:{...base.sec,...c.sec},deProceso:{id:r.id,codigo:r.codigo,version:r.version},idc:'mr-'+r.id+'-v'+r.version};
    b.disabled=true;
    try {
      const codigo=await a.crearDoc(a.codigoNuevo(c.etapa,tipo),doc);
      if (!codigo) return;
      a.toast('Documento '+codigo+' creado como borrador desde el proceso '+r.codigo);
      location.hash='#poev-'+codigo.toLowerCase();
    } finally { b.disabled=false; }
  }
  document.addEventListener('click',async e=>{
    const b=e.target.closest('[data-mr-transicion],[data-mr-historial],[data-mr-comparar],[data-mr-documento]');
    if (!b || !R.estado.fila) return;
    try {
      if (b.hasAttribute('data-mr-documento')) await aDocumento(b);
      else if (b.dataset.mrTransicion) confirmar(b);
      else if (b.dataset.mrComparar) await comparar(b.dataset.mrComparar);
      else await historial();
    } catch (error) { A().toast(error.message); }
  });
  document.addEventListener('submit',async e=>{
    const f=e.target,r=R.estado.fila;
    if (!r || !f.matches('[data-mr-estado-form]')) return;
    e.preventDefault();
    const b=f.querySelector('button');b.disabled=true;
    try {
      const d=Object.fromEntries(new FormData(f));
      await api({accion:'transicion',id:r.id,revision:r.revision,...d});
      await R.abrir(r.id);A().closeModal();R.render();A().toast('Estado actualizado');
    } catch (error) { A().toast(error.message); }
    finally { b.disabled=false; }
  });
  window.MRControl={controles};
})();
