(function () {
  const A = () => window.APP;
  const h = value => window.escapeHTML(value);
  const S = { datos: null, error: '', cargando: false, filtro: 'etapa' };
  const clases = { etapa: 'Etapas', producto: 'Productos y servicios', tipo: 'Tipos de documento' };
  const select = (valores, actual) => Object.entries(valores).map(([id,nombre]) =>
    `<option value="${h(id)}"${actual === id ? ' selected' : ''}>${h(nombre)}</option>`).join('');

  async function api(body, consulta = '') {
    const options = body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {};
    const respuesta = await fetch('/api/multirubro' + consulta, options);
    const data = await respuesta.json();
    if (!respuesta.ok) throw new Error(data.error || 'No se pudo completar la operación.');
    return data;
  }
  function cargar() {
    if (S.cargando) return;
    S.cargando = true;
    api().then(data => { S.datos = data; S.error = ''; },
      error => { S.error = error.message; }).finally(() => { S.cargando = false; if (location.hash === '#multirubro') A().render(); });
  }
  const campo = (label, contenido) => `<label>${label}${contenido}</label>`;
  function formulario(clase, fila) {
    const x = fila || { codigo: '', nombre: '', orden: 0, color: '', archivado: false };
    return `<form data-mr-catalogo class="mr-catalogo">
      <input type="hidden" name="clase" value="${clase}">
      ${campo('Código', `<input name="codigo" value="${h(x.codigo)}" required maxlength="20" ${fila ? 'readonly' : ''}>`)}
      ${campo('Nombre', `<input name="nombre" value="${h(x.nombre)}" required maxlength="160">`)}
      ${campo('Orden', `<input type="number" name="orden" min="0" max="999999" value="${x.orden}">`)}
      ${clase === 'etapa' ? campo('Color', `<input name="color" placeholder="#32667a" pattern="#[0-9A-Fa-f]{6}" value="${h(x.color)}">`) : ''}
      ${fila ? `<label class="ck"><input type="checkbox" name="archivado"${x.archivado ? ' checked' : ''}> Archivado</label>` : ''}
      <button ${fila ? '' : 'class="p"'}>${fila ? 'Guardar' : 'Agregar'}</button>
    </form>`;
  }
  function activarRubros() {
    if (!S.datos.config) return '';
    const instalados=S.datos.config.rubros;
    const disponibles=(S.datos.paquetes || []).filter(p=>!instalados.includes(p.id));
    return `<section class="card"><h2>Rubros de la organización</h2>
      <p>${(S.datos.paquetes || []).filter(p=>instalados.includes(p.id)).map(p=>{const v=(S.datos.instalados||[]).find(x=>x.rubro===p.id);return h(p.nombre)+(v?` <span class="sm mut">v${h(v.version)}</span>`:'')}).join(' · ') || 'Selecciona un paquete según la actividad de la organización.'}</p>
      ${(S.datos.historial||[]).length?`<details class="sm"><summary>Actualizaciones de paquetes</summary><ul>${S.datos.historial.map(x=>{const p=(S.datos.paquetes||[]).find(y=>y.id===x.rubro);
        return `<li>${h(Region.fecha(x.fecha))} · ${h(p?p.nombre:x.rubro)}: v${h(x.de)} → v${h(x.a)}${(x.cambios.tipos||[]).length?' · tipos nuevos: '+h(x.cambios.tipos.join(', ')):''}${x.cambios.rubroPrincipal?' · vocabulario del rubro actualizado (tus palabras se conservan)':''}</li>`}).join('')}</ul></details>`:''}
      ${A().isAdmin && disponibles.length?`<form data-mr-rubro class="row">
        ${campo('Paquete de rubro',`<select name="rubro" required>${select(Object.fromEntries(disponibles.map(p=>[p.id,p.nombre])))}</select>`)}
        <button class="p">Activar paquete</button></form>`:''}</section>`;
  }
  function asistencia() {
    const c = S.datos.config;
    if (!c || !A().isAdmin) return '';
    return `<section class="card"><h2>Procesamiento y codificación</h2>
      <form data-mr-ajustes class="mr-panel">
        ${campo('Formato de código',`<input name="formato_codigo" required value="${h(c.formato_codigo)}">`)}
        <p class="sm mut">Variables disponibles {AREA}, {TIPO} y {NNN}.</p>
        ${campo('IA externa',`<select name="ia">${select({desactivada:'Desactivada',gratuita:'Credenciales de plan gratuito',pago:'Credenciales de plan de pago'},c.ia)}</select>`)}
        <p class="sm mut">En el plan gratuito de Gemini, Google puede usar el contenido para mejorar sus productos. Cada carga requiere confirmar el envío. Las claves se administran en el servidor.</p>
        <div><button class="p">Guardar ajustes</button></div>
      </form></section>`;
  }
  function plantillas() {
    if (!S.datos.config || !A().isAdmin) return '';
    const rs=S.datos.paquetes||[];
    if (!rs.length) return '';
    const rubro=S.rubroPlantilla||rs[0].id;
    const tipos={FP:'Ficha de procedimiento',...Object.fromEntries(S.datos.catalogos.filter(x=>x.clase==='tipo'&&!x.archivado).map(x=>[x.codigo,x.nombre]))};
    const tipo=S.tipoPlantilla||'FP';
    const valores=S.datos.config.plantillas?.[rubro+'/'+tipo];
    return `<details class="card"><summary>Plantillas de documentos del rubro</summary>
      <form data-mr-plantilla class="mr-panel">
        ${campo('Rubro',`<select name="rubro" data-mr-editar-plantilla="rubro">${select(Object.fromEntries(rs.map(p=>[p.id,p.nombre])),rubro)}</select>`)}
        ${campo('Tipo de documento',`<select name="tipo" data-mr-editar-plantilla="tipo">${select(tipos,tipo)}</select>`)}
        ${campo('Nombre de la plantilla',`<input name="nombre" required value="${h(valores?.nombre||tipos[tipo])}">`)}
        ${campo('Secciones, una clave por línea',`<textarea name="secciones" rows="5" required>${h(valores?.secciones.join('\n')||'objetivo\nalcance\ndescripcion\nresponsable\nplazo')}</textarea>`)}
        ${campo('Secciones obligatorias, una clave por línea',`<textarea name="obligatorias" rows="2">${h(valores?.obligatorias.join('\n')??'objetivo\nalcance')}</textarea>`)}
        <p class="sm mut">Puedes usar objetivo, alcance, descripcion, responsable, normativa, entradas, salidas, plazo, acceso, disposicion_final, cpat, id_oae, epp, parametros o claves de metadatos.</p>
        <div><button class="p">Guardar plantilla</button></div>
      </form></details>`;
  }
  function vista() {
    if (!A().me().name) return '<p role="status">Cargando catálogos…</p>';
    if (!S.datos && !S.error) cargar();
    const datos = S.datos?.catalogos || [];
    const admin = A().isAdmin;
    return `<p class="sm"><a href="#ajustes">← Configuración</a></p><h1>Catálogos de la organización</h1>
      ${S.error ? `<p class="warn" role="alert">${h(S.error)}</p><button data-mr-recargar>Reintentar</button>` : ''}
      ${!S.datos ? S.error ? '' : '<p role="status">Cargando catálogos…</p>' : `
      <section class="card"><label>Catálogo<select data-mr-tipo>${select(clases, S.filtro)}</select></label>
        ${admin ? formulario(S.filtro) : ''}
      </section>
      <section class="card"><h2>${clases[S.filtro]}</h2>
        ${datos.filter(x => x.clase === S.filtro).map(x => admin ? formulario(S.filtro,x) :
          `<p>${h(x.codigo)} · ${h(x.nombre)} ${x.archivado ? ' (archivado)' : ''}</p>`).join('') || '<p class="mut">Todavía no hay registros.</p>'}
      </section>${activarRubros()}${plantillas()}${asistencia()}`}`;
  }
  document.addEventListener('change', event => {
    if (event.target.matches('[data-mr-editar-plantilla]')) {
      const f=event.target.form;
      S.rubroPlantilla=f.elements.rubro.value;S.tipoPlantilla=f.elements.tipo.value;
      A().render(); document.querySelector('[data-mr-plantilla]')?.closest('details')?.setAttribute('open','');
    }
    if (event.target.matches('[data-mr-tipo]')) { S.filtro = event.target.value; A().render(); }
  });
  document.addEventListener('click', event => {
    if (event.target.closest('[data-mr-recargar]')) cargar();
  });
  document.addEventListener('submit', async event => {
    if (event.target.matches('[data-mr-plantilla]')) {
      event.preventDefault();
      const form=event.target, b=form.querySelector('button');b.disabled=true;
      const d=Object.fromEntries(new FormData(form));
      for (const k of ['secciones','obligatorias']) d[k]=d[k].split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
      try {
        S.datos.config=(await api({accion:'plantilla',...d})).config; A().toast('Plantilla guardada'); A().render();
        document.querySelector('[data-mr-plantilla]')?.closest('details')?.setAttribute('open','');
      } catch (error) { A().toast(error.message); }
      finally { b.disabled=false; }
      return;
    }
    if (event.target.matches('[data-mr-rubro]')) {
      event.preventDefault();
      const form=event.target, b=form.querySelector('button');b.disabled=true;
      try {
        const r=await api({accion:'rubro',rubro:new FormData(form).get('rubro')});
        S.datos={...S.datos,...r}; A().toast('Paquete activado'); A().render();
      } catch (error) { A().toast(error.message); }
      finally { b.disabled=false; }
      return;
    }
    if (event.target.matches('[data-mr-ajustes]')) {
      event.preventDefault();
      const form=event.target, boton=form.querySelector('button');
      boton.disabled=true;
      try {
        S.datos.config=(await api({accion:'ajustes',...Object.fromEntries(new FormData(form))})).config;
        A().toast('Ajustes guardados'); A().render();
      } catch (error) { A().toast(error.message); }
      finally { boton.disabled=false; }
      return;
    }
    if (!event.target.matches('[data-mr-catalogo]')) return;
    event.preventDefault();
    const form = event.target;
    const boton = form.querySelector('button');
    boton.disabled = true;
    try {
      const datos = new FormData(form);
      const { fila } = await api({ ...Object.fromEntries(datos), accion: 'catalogo', archivado: datos.has('archivado') });
      S.datos.catalogos = S.datos.catalogos.filter(x => x.clase !== fila.clase || x.codigo !== fila.codigo).concat(fila)
        .sort((a,b) => a.orden - b.orden || Region.comparar(a.codigo, b.codigo));
      A().toast('Catálogo guardado');
      A().render();
    } catch (error) {
      A().toast(error.message);
    } finally {
      boton.disabled = false;
    }
  });
  window.MRUI = { api, h, campo, select, cargar, get datos() { return S.datos; } };
  window.XV = { ...window.XV, multirubro: vista };
})();
