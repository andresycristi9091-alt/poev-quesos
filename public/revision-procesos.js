(function () {
  const A = () => window.APP;
  const H = window.MRUI;
  const { api,h,campo,select } = H;
  const P = '[PENDIENTE DE VALIDACIÓN]';
  const unidades = { '':'Sin confirmar',dias_habiles:'Días hábiles',dias:'Días',horas:'Horas',minutos:'Minutos' };
  const s = { datos:null,analisis:null,fila:null,ind:null,proceso:null,buscar:'',error:'',cargando:false,procesos:[] };

  const rubros=()=>Object.fromEntries((s.datos?.paquetes||[]).map(p=>[p.id,p.nombre]));
  const rubrosEditar=actual=>{
    const r=rubros();
    return actual && actual!==P && !(actual in r)?{[actual]:actual,...r}:r;
  };
  function render() { if (location.hash.startsWith('#analizar')) A().render(); }
  async function ejecutar(f) {
    if (s.cargando) return;
    s.cargando = true; s.error = '';
    const aviso = document.querySelector('[data-mr-estado]');
    if (aviso) aviso.textContent = 'Procesando…';
    const botones = document.querySelectorAll('#mr-area button:not([disabled])');
    botones.forEach(x=>x.disabled=true);
    try { await f(); } catch (error) { s.error = error.message; }
    finally { s.cargando = false; botones.forEach(x=>x.disabled=false); render(); }
  }
  function cargar() {
    if (!s.cargando) queueMicrotask(()=>ejecutar(async () => {
      s.datos = await api(null,'?buscar='+encodeURIComponent(s.buscar));
      s.procesos = s.datos.procesos || [];
    }));
  }
  const opciones = (tipo) => Object.fromEntries((s.datos?.catalogos || [])
    .filter(c=>c.clase===tipo && !c.archivado).map(c=>[c.codigo,`${c.codigo} · ${c.nombre}`]));
  const marca = valor => s.fila && (valor==null || valor==='' || valor===P) ? ' class="mr-pendiente"' : '';
  const input = (label, nombre, valor, extra = '') => campo(label,
    `<input${marca(valor)} name="${nombre}" value="${h(valor ?? '')}" ${extra}>`);
  const combo = (label,nombre,vals,actual) => campo(label,`<select${marca(actual)} name="${nombre}">${select(vals,actual || '')}</select>`);
  const text = (label,nombre,valor) => campo(label,`<textarea${marca(valor)} name="${nombre}" rows="2">${h(valor || '')}</textarea>`);
  const simplificar = x => String(x || '').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
  /* etapa que el paquete del rubro propone para un proceso importado: la primera cuyas claves aparecen en su nombre,
     descripción o actividades (paquetes/*.json → etapas[].claves) */
  const sugerida = c => {
    const p=(s.datos?.paquetes||[]).find(x=>x.id===c.rubro);if(!p)return null;
    const m=c.modelo||{},txt=' '+simplificar([m.proceso?.nombre,m.proceso?.descripcion,...(m.pasos||[]).map(x=>x.actividad)].join(' ')).replace(/[^a-z0-9]+/g,' ')+' ';
    return (p.etapas||[]).find(e=>(e.claves||[]).some(k=>txt.includes(' '+simplificar(k)+' ')))||null;
  };
  const etapas = () => ({ '':'Asignar después', ...opciones('etapa') });
  const tipo = () => ({ '':'Seleccionar', FP:'Ficha de procedimiento', ...opciones('tipo') });
  const bools = { '':'Sin confirmar', true:'Sí',false:'No' };
  const tiposPaso = { inicio:'Inicio',tarea:'Tarea',decision:'Decisión',subproceso:'Subproceso',espera:'Espera',fin:'Fin' };
  function subida() {
    if (!A().canW) return '';
    const opcionesIA = s.datos?.config?.ia !== 'desactivada' && (!s.datos.config.licencia || s.datos.config.licencia.modulos.includes('ia')) ? '<label class="ck"><input type="checkbox" name="asistencia"> Usar IA externa con este material</label>' : '';
    return `<section class="card"><h2>Analizar material</h2>
      <form data-mr-form="analizar" class="mr-panel">
        ${campo('Archivo de origen', '<input type="file" name="archivo" accept=".docx,.xlsx,.csv,.tsv,.pdf,.txt,.md,.jpg,.jpeg,.png,.webp">')}
        ${text('O escribe una nota','nota','')}
        ${opcionesIA}<div><button class="p">Analizar</button></div>
      </form>
      <p class="sm mut">Word, PDF, Excel, CSV, texto o fotos de hasta 4 MB.</p>
    </section>`;
  }
  function lista() {
    return `<section class="card"><h2>Procedimientos</h2><form data-mr-form="buscar" class="row">
      <label class="sr" for="mr-buscar">Buscar procedimientos</label>
      <input id="mr-buscar" name="buscar" value="${h(s.buscar)}" placeholder="Texto, responsable, documento o etapa">
      <button>Buscar</button></form>
      ${s.procesos.length ? `<div class="scroll"><table><thead><tr><th>Código</th><th>Nombre</th><th>Etapa</th><th>Estado</th></tr></thead><tbody>
      ${s.procesos.map(p=>`<tr><td>${h(p.codigo)}</td><td><button class="linklike" data-mr-abrir="${h(p.id)}">${h(p.nombre)}</button></td>
        <td>${h(p.etapa)}</td><td>${h(p.estado)} · v${p.version}</td></tr>`).join('')}</tbody></table></div>` : '<p class="mut">Todavía no hay procedimientos en esta lista.</p>'}</section>`;
  }
  function original(analisis,solo) {
    const fuente = analisis.blob ? `<a class="btn sm" href="${h(blobUrl(analisis.blob))}" target="_blank" rel="noopener">Abrir original</a>` : '';
    const indices = solo ? new Set(solo) : null;
    return `<section class="card mr-original"><div class="row"><h2>Material de origen</h2>${fuente}</div>
      <p class="sm mut">${h(analisis.nombre)}</p>
      ${(analisis.contenido.bloques || []).filter(b=>!indices || indices.has(b.index)).map(b=>`
        <article id="mr-origen-${b.index}"><p class="sm mut">${h(b.ubicacion)}</p>
        ${b.tipo === 'tabla' ? `<div class="scroll"><table><tbody>${b.filas.map((f,i)=>`<tr data-mr-fila="${b.numeros?.[i] || i+1}">${f.map(x=>`<td>${h(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
          : b.tipo === 'titulo' ? `<h3>${h(b.texto)}</h3>` : `<p>${h(b.texto)}</p>`}</article>`).join('') ||
        '<p class="mut">No se detectó texto en el material.</p>'}</section>`;
  }
  function propuesta() {
    const analisis = s.analisis;
    const reconocidos = analisis.candidatos;
    const asistencia = { usada:'Se usó IA para proponer hallazgos con evidencia.',pendiente:'La IA no completó el análisis. Puedes revisar y completar el borrador.',desactivada:'La IA externa está desactivada.' };
    return `<section><div class="row"><button data-mr-volver>Volver a procedimientos</button></div>
      <h2>Detectamos ${reconocidos.length} ${reconocidos.length === 1 ? 'proceso candidato' : 'procesos candidatos'}</h2>
      ${asistencia[analisis.contenido.asistencia] ? `<p class="sm mut">${asistencia[analisis.contenido.asistencia]}</p>` : ''}
      <div class="mr-revision"><form data-mr-form="confirmar" class="mr-panel">
        ${reconocidos.map(c=>{
          const m = c.modelo.proceso;
          const nombre = m.nombre===P?'':m.nombre;
          const sug = sugerida(c), ed = sug && Object.entries(opciones('etapa')).find(([id,t])=>id===sug.codigo||simplificar(t)===simplificar(sug.nombre));
          const confiable = c.confianza >= 0.8;
          return `<fieldset data-mr-candidato="${c.indice}" class="card mr-panel">
            <legend>${h(nombre || 'Proceso '+(c.indice+1))}</legend>
            <label class="ck"><input type="checkbox" name="incluir" checked> Crear borrador</label>
            <p class="sm mut">Confianza ${Math.round(c.confianza*100)} % · ${c.modelo.pasos.length} pasos${c.estructurado ? ' · tabla de pasos' : ''}</p>
            ${!confiable ? '<p class="warn sm">Confirma el nombre, el tipo y el rubro.</p>' : ''}
            ${input('Nombre','nombre',nombre,'maxlength="240"')}
            ${combo('Tipo de documento','tipo',tipo(),confiable ? c.tipo : '')}
            ${combo('Rubro','rubro',{'':'Seleccionar',...rubros()},confiable ? c.rubro : '')}
            ${combo('Etapa','etapa',etapas(),ed?.[0] || (confiable ? c.etapa : ''))}
            ${sug && !ed ? `<p class="sm"><button type="button" data-mr-sugerir="${h(c.rubro)}:${h(sug.codigo)}">Agregar ${h(sug.codigo)} · ${h(sug.nombre)}</button></p>` : ''}
            ${Object.keys(opciones('producto')).length ? campo('Productos o servicios',`<select name="productos" multiple>${select(opciones('producto'))}</select>`) : ''}
          </fieldset>`;
        }).join('')}
        <div><button class="p">Crear borradores seleccionados</button></div>
      </form>${original(analisis)}</div></section>`;
  }
  const datosProceso = [
    ['Nombre','nombre'],['Objetivo','objetivo'],['Alcance','alcance'],['Descripción','descripcion'],
    ['Dueño del proceso','dueno'],['Unidad responsable','unidad_responsable'],['Disposición final','disposicion_final']
  ];
  const datosPaso = [
    ['Actividad','actividad'],['Descripción','descripcion'],['Responsable','responsable'],['Tipo de actuación','tipo_actuacion'],
    ['Documento o registro','documento_registro'],['Plataforma','sistema_plataforma'],['Condición','condicion']
  ];
  function verEvidencia(m) {
    const t = m.trazabilidad;
    return `<section class="card"><h2>Evidencia y pendientes</h2>
      <p>${t.campos_pendientes.length} campos por confirmar.</p>
      <details><summary>Ver campos pendientes</summary><ul>${t.campos_pendientes.map(r=>`<li>${h(r)}</li>`).join('')}</ul></details>
      <details><summary>Ver evidencia del material</summary><ul>
        ${Object.entries(t.evidencia_por_campo).map(([k,v])=>`<li><button type="button" class="sm" data-mr-ref="${v.bloque}" data-mr-ref-fila="${v.fila || ''}">${h(v.ubicacion)}${v.fila ? ' · fila '+v.fila : ''}</button>
          <b>${h(k)}</b> ${h(v.cita)}</li>`).join('')}
      </ul></details></section>`;
  }
  function verProceso() {
    const row = s.fila, m = row.modelo, p = m.proceso, ind = s.ind;
    const editar = A().canW && ['Borrador','En validación'].includes(row.estado);
    const indicadores = ind.discrepancia;
    return `<p><button data-mr-volver>Volver a procedimientos</button></p><h2>${h(row.codigo)} · ${h(p.nombre)}</h2>
      <p class="mut">${h(row.estado)} · v${row.version} ${row.vigente !== null ? ' · Rige v'+row.vigente : ''}</p>
      ${indicadores ? `<p class="warn" role="status">El plazo declarado es ${indicadores.declarado} y los pasos suman ${indicadores.calculado} ${unidades[indicadores.unidad].toLowerCase()}.</p>` : ''}
      <p>${ind.pasos} pasos · ${ind.responsables} responsables · ${ind.documentos} documentos asociados</p>
      ${window.MRSalidas?.controles(row) || ''}${window.MRControl?.controles(row) || ''}
      <div class="mr-revision"><div><form data-mr-form="guardar" class="mr-panel">
        <fieldset class="card mr-panel" ${editar?'':'disabled'}><legend>Datos del proceso</legend>
          ${datosProceso.map(([l,k])=>text(l,'proceso.'+k,p[k])).join('')}
          ${combo('Rubro','proceso.rubro',rubrosEditar(p.rubro),p.rubro)}
          ${combo('Etapa','proceso.area_etapa',etapas(),p.area_etapa)}
          ${input('Plazo total', 'total.valor', p.plazo_total.valor, 'type="number" min="0" step="any"')}
          ${combo('Unidad de plazo','total.unidad',unidades,p.plazo_total.unidad)}
          ${combo('Nivel de acceso','proceso.nivel_acceso',{'':'Sin confirmar',publico:'Público',interno:'Interno',reservado:'Reservado',secreto:'Secreto'},p.nivel_acceso)}
          ${combo('Datos sensibles','proceso.datos_sensibles',bools,p.datos_sensibles === null ? '' : String(p.datos_sensibles))}
          ${['normativa','entradas','salidas'].map(k=>text(k[0].toUpperCase()+k.slice(1),'proceso.'+k,p[k].join('\n'))).join('')}
          ${text('Metadatos del rubro (JSON)','meta',JSON.stringify(visibles(p.metadatos_rubro),null,2))}
        </fieldset>
        <h3>Pasos</h3>
        ${m.pasos.map((x,i)=>`<details class="card" ${s.pasoAbierto === x.id ? 'open' : ''}><summary>${x.n}. ${h(x.actividad)}</summary>
          <fieldset class="mr-panel" ${editar?'':'disabled'}>
            ${datosPaso.map(([l,k])=>text(l,i+'.'+k,x[k])).join('')}
            ${combo('Tipo de paso',i+'.tipo',tiposPaso,x.tipo)}
            ${input('Plazo',i+'.valor',x.plazo.valor,'type="number" min="0" step="any"')}
            ${combo('Unidad de plazo',i+'.unidad',unidades,x.plazo.unidad)}
            ${combo('Dato sensible',i+'.dato_sensible',bools,x.dato_sensible === null ? '' : String(x.dato_sensible))}
            ${combo('Punto crítico',i+'.punto_critico',bools,x.punto_critico === null ? '' : String(x.punto_critico))}
            ${text('Controles',i+'.controles',x.controles.join('\n'))}${text('Riesgos',i+'.riesgos',x.riesgos.join('\n'))}
            ${campo('Conectar a',`<select multiple name="${i}.siguiente">${m.pasos.filter(y=>y.id!==x.id).map(y=>`<option value="${h(y.id)}"${x.siguiente.includes(y.id)?' selected':''}>${y.n}. ${h(y.actividad)}</option>`).join('')}</select>`)}
            ${editar ? `<div><button type="button" data-mr-quitar="${i}">Quitar paso</button></div>` : ''}
          </fieldset></details>`).join('')}
        ${editar ? '<div class="row"><button type="button" data-mr-agregar>Agregar paso</button><button class="p">Guardar proceso</button></div>' : ''}
      </form>${verEvidencia(m)}</div>
        ${s.analisis ? original(s.analisis,s.analisis.candidatos.find(c=>c.indice===row.candidato)?.bloques) : ''}
      </div>`;
  }
  function vista(id) {
    if (!A().me().name) return '<p role="status">Cargando procedimientos…</p>';
    if (id && id!==s.fila?.id && !s.cargando && s.proceso!==id) {
      s.proceso=id;
      queueMicrotask(()=>ejecutar(async()=>{if(!s.datos)await recargar();await abrir(id);}));
    } else if (!id && !s.datos && !s.error) cargar();
    return `<div id="mr-area"><p class="sm"><a href="#procesos">← Procesos</a></p><h1>Análisis de procedimientos</h1>
      <p class="sm" data-mr-estado role="status">${s.cargando ? 'Procesando…' : ''}</p>
      ${s.error ? `<p class="warn" role="alert">${h(s.error)}</p>` : ''}
      ${s.datos ? s.fila ? verProceso() : s.analisis ? propuesta() : subida()+lista() :
        s.error ? '<button data-mr-reintentar>Reintentar</button>' : '<p>Cargando procedimientos…</p>'}</div>`;
  }
  const lineas = t => String(t).split('\n').map(x=>x.trim()).filter(Boolean);
  const numero = v => v === '' || v == null ? null : Number(v);
  const booleano = v => v === '' || v == null ? null : v === 'true';
  const INTERNOS=['bpmn_original'];
  const visibles=meta=>Object.fromEntries(Object.entries(meta||{}).filter(([k])=>!INTERNOS.includes(k)));
  function copiarFormulario(form,conMeta = true) {
    const d = new FormData(form);
    const m = structuredClone(s.fila.modelo), p=m.proceso;
    for (const [,k] of datosProceso) p[k] = String(d.get('proceso.'+k) || '').trim() || (k==='disposicion_final'?null:P);
    for (const k of ['normativa','entradas','salidas']) p[k] = lineas(d.get('proceso.'+k) || '');
    for (const k of ['rubro','area_etapa','nivel_acceso']) p[k] = d.get('proceso.'+k) || (k === 'nivel_acceso' ? null : P);
    p.datos_sensibles = booleano(d.get('proceso.datos_sensibles'));
    p.plazo_total = { valor:numero(d.get('total.valor')),unidad:d.get('total.unidad') || null };
    if (conMeta) {
      let meta;
      try { meta = JSON.parse(d.get('meta')); } catch { throw new Error('Revisa el JSON de los metadatos.'); }
      if (!meta || typeof meta!=='object' || Array.isArray(meta)) throw new Error('Los metadatos deben ser un objeto JSON.');
      // El dibujo BPMN completo no se edita a mano: se conserva tal cual.
      for (const k of INTERNOS) { delete meta[k]; if (p.metadatos_rubro?.[k]!==undefined) meta[k]=p.metadatos_rubro[k]; }
      p.metadatos_rubro = meta;
    }
    m.pasos.forEach((x,i)=>{
      for (const [,k] of datosPaso) x[k] = String(d.get(i+'.'+k) || '').trim() || (['actividad','descripcion','responsable'].includes(k)?P:null);
      for (const k of ['controles','riesgos']) x[k] = lineas(d.get(i+'.'+k) || '');
      for (const k of ['dato_sensible','punto_critico']) x[k] = booleano(d.get(i+'.'+k));
      x.tipo = d.get(i+'.tipo') || x.tipo;
      x.plazo = { valor:numero(d.get(i+'.valor')),unidad:d.get(i+'.unidad') || null };
      x.siguiente = d.getAll(i+'.siguiente');
      if (x.condiciones) x.condiciones = Object.fromEntries(Object.entries(x.condiciones).filter(([k])=>x.siguiente.includes(k)));
    });
    return m;
  }
  async function abrir(id) {
    const r = await api(null,'?proceso='+encodeURIComponent(id));
    s.fila=r.fila; s.ind=r.ind;
    if (s.fila.analisis && s.analisis?.id!==s.fila.analisis) {
      s.analisis=(await api(null,'?analisis='+encodeURIComponent(s.fila.analisis))).analisis;
    }
  }
  const recargar = async () => { s.datos=await api(null,'?buscar='+encodeURIComponent(s.buscar)); s.procesos=s.datos.procesos; };

  document.addEventListener('submit',event=>{
    const form=event.target, accion=form.dataset.mrForm;
    if (!accion) return;
    event.preventDefault();
    const d = new FormData(form);
    ejecutar(async ()=>{
      if (accion === 'analizar') {
        const archivo=d.get('archivo'), nota=String(d.get('nota') || '').trim();
        if (nota && archivo?.size) throw new Error('Para este análisis, selecciona un archivo o escribe una nota.');
        if (!nota && !archivo?.size) throw new Error('Selecciona un archivo o escribe una nota.');
        if (archivo?.size > 4000000) throw new Error('El archivo supera los 4 MB.');
        const blob = archivo?.size ? (await A().assets.upload(archivo)).id : null;
        s.analisis=(await api({ accion,blob,nombre:archivo?.name,nota,asistencia:d.has('asistencia') })).analisis;
      } else if (accion === 'confirmar') {
        const seleccion=[...form.querySelectorAll('[data-mr-candidato]')].filter(n=>n.querySelector('[name=incluir]').checked)
          .map(n=>({ indice:Number(n.dataset.mrCandidato),nombre:n.querySelector('[name=nombre]').value,
            tipo:n.querySelector('[name=tipo]').value,rubro:n.querySelector('[name=rubro]').value,
            etapa:n.querySelector('[name=etapa]').value,
            productos:[...n.querySelectorAll('[name=productos] option:checked')].map(o=>o.value) }));
        const resultado=await api({accion,id:s.analisis.id,seleccion});
        const total=resultado.procesos.length;
        await recargar();
        if (total===1) await abrir(resultado.procesos[0].id); else s.analisis=null;
        A().toast(total===1?'Borrador creado':total+' borradores creados');
      } else if (accion === 'guardar') {
        // Los botones se deshabilitan durante la petición. Los campos mantienen su estado.
        const r=await api({accion,id:s.fila.id,revision:s.fila.revision,modelo:copiarFormulario(form)});
        s.fila=r.fila; s.ind=r.ind;
        A().toast('Proceso guardado');
      } else if (accion === 'buscar') { s.buscar=String(d.get('buscar') || ''); await recargar(); }
    });
  });
  document.addEventListener('click',event=>{
    const b=event.target.closest('button');
    if (!b) return;
    if (b.hasAttribute('data-mr-volver')) {
      s.fila=null;s.analisis=null;s.proceso=null;s.error='';cargar();
      if(location.hash!=='#analizar')location.hash='#analizar';else render();
    }
    if (b.hasAttribute('data-mr-abrir')) ejecutar(()=>abrir(b.dataset.mrAbrir));
    if (b.hasAttribute('data-mr-reintentar')) cargar();
    if (b.hasAttribute('data-mr-sugerir')) {
      const [rid,cod]=b.dataset.mrSugerir.split(':'),e=((s.datos?.paquetes||[]).find(p=>p.id===rid)?.etapas||[]).find(x=>x.codigo===cod);
      if (!e) return;
      if (!A().isAdmin) { A().toast('Pide a la administración que habilite la etapa '+e.nombre+'.'); return; }
      ejecutar(async()=>{await api({accion:'catalogo',clase:'etapa',codigo:e.codigo,nombre:e.nombre,orden:e.orden||0,color:e.color||'#31678b'});await recargar();});
    }
    if (b.hasAttribute('data-mr-ref')) {
      const origen=document.getElementById('mr-origen-'+b.dataset.mrRef);
      const fila=origen?.querySelector('[data-mr-fila="'+b.dataset.mrRefFila+'"]');
      (fila||origen)?.scrollIntoView({block:'center'});
      document.querySelectorAll('.mr-evidencia').forEach(x=>x.classList.remove('mr-evidencia'));
      (fila||origen)?.classList.add('mr-evidencia');
    }
    if (b.hasAttribute('data-mr-agregar') || b.hasAttribute('data-mr-quitar')) {
      try {
        const m=copiarFormulario(b.closest('form'));
        if (b.hasAttribute('data-mr-agregar')) {
          const n=Math.max(0,...m.pasos.map(x=>x.n))+1;
          const x={ n,id:'p'+n,actividad:P,descripcion:P,tipo:'tarea',tipo_actuacion:null,responsable:P,documento_registro:null,
            plazo:{valor:null,unidad:null},sistema_plataforma:null,dato_sensible:null,controles:[],riesgos:[],punto_critico:null,siguiente:[],condicion:null };
          s.pasoAbierto=x.id;m.pasos.push(x);
        } else {
          const [borrado]=m.pasos.splice(Number(b.dataset.mrQuitar),1);
          if (m.proceso.metadatos_rubro.fotos_por_paso) delete m.proceso.metadatos_rubro.fotos_por_paso[borrado.id];
          m.documentos=m.documentos.filter(x=>x.paso_origen!==borrado.id);
          m.pasos.forEach(x=>{x.siguiente=x.siguiente.filter(y=>y!==borrado.id);if(x.condiciones)delete x.condiciones[borrado.id];});
        }
        s.fila.modelo=m;render();
      } catch (error) { A().toast(error.message); }
    }
  });
  window.MRRevision={ ejecutar,abrir,recargar,render,estado:s,rubros,unidades };
  window.XV={...window.XV,analizar:id=>vista(typeof id==='string'?id:undefined)};
})();
