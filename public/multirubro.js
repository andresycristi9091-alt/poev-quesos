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
  function vista() {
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
      </section>`}`;
  }
  document.addEventListener('change', event => {
    if (event.target.matches('[data-mr-tipo]')) { S.filtro = event.target.value; A().render(); }
  });
  document.addEventListener('click', event => {
    if (event.target.closest('[data-mr-recargar]')) cargar();
  });
  document.addEventListener('submit', async event => {
    if (!event.target.matches('[data-mr-catalogo]')) return;
    event.preventDefault();
    const form = event.target;
    const boton = form.querySelector('button');
    boton.disabled = true;
    try {
      const datos = new FormData(form);
      const { fila } = await api({ ...Object.fromEntries(datos), accion: 'catalogo', archivado: datos.has('archivado') });
      S.datos.catalogos = S.datos.catalogos.filter(x => x.clase !== fila.clase || x.codigo !== fila.codigo).concat(fila)
        .sort((a,b) => a.orden - b.orden || a.codigo.localeCompare(b.codigo, 'es-CL'));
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
