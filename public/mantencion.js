/* Fase 4.2 · Activos y mantenimiento. Cada equipo (colección «maquinas», el nombre visible sale del vocabulario del rubro)
   puede tener planes y registros:
     planes:  [{ id, tipo: 'preventivo'|'calibracion'|'inspeccion'|'limpieza', tarea, cada, unidad: 'dias'|'semanas'|'meses',
                 responsable, poev, desde }]
     mant:    [{ id, plan, fecha, por, resultado: 'conforme'|'observaciones'|'no-conforme', nota, ts }]
     estadoEquipo: 'operativo'|'mantencion'|'fuera'
   La próxima fecha se cuenta desde la última ejecución registrada (o desde «desde», si aún no hay ninguna). Un resultado
   «no conforme» no adelanta el plan: queda a la vista hasta que se registre una ejecución conforme o con observaciones.
   La lógica es pura (sirve a la app y a las pruebas); la pantalla está más abajo y solo corre en el navegador. */
(function (root) {
  const TIPOS = { preventivo: 'Mantención preventiva', calibracion: 'Calibración', inspeccion: 'Inspección', limpieza: 'Limpieza' };
  const UNIDADES = { dias: ['día', 'días'], semanas: ['semana', 'semanas'], meses: ['mes', 'meses'] };
  const RESULTADOS = { conforme: 'Conforme', observaciones: 'Con observaciones', 'no-conforme': 'No conforme' };
  const ESTADOS = { operativo: 'Operativo', mantencion: 'En mantención', fuera: 'Fuera de servicio' };
  const AVISO_DIAS = 7;
  const cut = (s, n) => String(s == null ? '' : s).trim().slice(0, n);
  const fechaOk = f => /^\d{4}-\d{2}-\d{2}$/.test(String(f || ''));

  function limpiarPlan(p, i) {
    p = p && typeof p === 'object' ? p : {};
    return { id: cut(p.id, 40) || 'p' + (i + 1), tipo: TIPOS[p.tipo] ? p.tipo : 'preventivo', tarea: cut(p.tarea, 200),
      cada: Math.max(1, Math.min(999, parseInt(p.cada) || 1)), unidad: UNIDADES[p.unidad] ? p.unidad : 'meses',
      responsable: cut(p.responsable, 80), poev: cut(p.poev, 60).toUpperCase(), desde: fechaOk(p.desde) ? p.desde : '' };
  }
  function limpiarRegistro(r) {
    r = r && typeof r === 'object' ? r : {};
    return { id: cut(r.id, 40), plan: cut(r.plan, 40), fecha: fechaOk(r.fecha) ? r.fecha : '', por: cut(r.por, 80),
      resultado: RESULTADOS[r.resultado] ? r.resultado : 'conforme', nota: cut(r.nota, 2000), ts: cut(r.ts, 40) };
  }
  /* suma un intervalo a una fecha AAAA-MM-DD (fin de mes: 31-ene + 1 mes = 28/29-feb) */
  function sumar(fecha, cada, unidad) {
    if (!fechaOk(fecha)) return null;
    const [y, m, d] = fecha.split('-').map(Number);
    if (unidad === 'meses') {
      const t = new Date(Date.UTC(y, m - 1 + cada, 1)), ult = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
      t.setUTCDate(Math.min(d, ult)); return t.toISOString().slice(0, 10);
    }
    return new Date(Date.UTC(y, m - 1, d + cada * (unidad === 'semanas' ? 7 : 1))).toISOString().slice(0, 10);
  }
  const dias = (a, b) => Math.round((Date.parse(a + 'T00:00:00Z') - Date.parse(b + 'T00:00:00Z')) / 864e5);
  const cadaTxt = p => { const u = UNIDADES[p.unidad] || UNIDADES.meses; return p.cada === 1 ? 'cada ' + u[0] : 'cada ' + p.cada + ' ' + u[1] };

  /* estado de un plan: { k: 'ok'|'porVencer'|'vencida'|'sinFecha'|'noConforme', proxima, dias, ultima } */
  function estadoPlan(plan, registros, hoy) {
    const p = limpiarPlan(plan, 0), R = (registros || []).map(limpiarRegistro).filter(r => r.plan === p.id && r.fecha).sort((a, b) => a.fecha.localeCompare(b.fecha) || a.ts.localeCompare(b.ts));
    const ult = R[R.length - 1] || null, base = [...R].reverse().find(r => r.resultado !== 'no-conforme') || null;
    if (ult && ult.resultado === 'no-conforme') return { k: 'noConforme', t: 'Última ejecución no conforme (' + ult.fecha + ')', ultima: ult, proxima: null };
    const desde = base ? base.fecha : p.desde;
    if (!desde) return { k: 'sinFecha', t: 'Sin ejecuciones ni fecha de inicio', ultima: null, proxima: null };
    const proxima = base ? sumar(desde, p.cada, p.unidad) : desde, n = hoy ? dias(proxima, hoy) : null;
    const k = n == null ? 'ok' : n < 0 ? 'vencida' : n <= AVISO_DIAS ? 'porVencer' : 'ok';
    const t = k === 'vencida' ? `Venció el ${proxima} (hace ${-n} ${-n === 1 ? 'día' : 'días'})` : k === 'porVencer' ? (n === 0 ? `Toca hoy (${proxima})` : `Toca el ${proxima} (en ${n} ${n === 1 ? 'día' : 'días'})`) : `Próxima: ${proxima}`;
    return { k, t, proxima, dias: n, ultima: ult };
  }
  /* agenda de toda la organización: equipos { id: {nombre, planes, mant, estadoEquipo} } */
  function agenda(equipos, hoy) {
    const L = [];
    for (const [id, m] of Object.entries(equipos || {})) {
      if (!m || id[0] === '_') continue;
      for (const [i, p] of (Array.isArray(m.planes) ? m.planes : []).entries()) {
        const pl = limpiarPlan(p, i);
        L.push({ equipo: id, nombre: m.nombre || id, estadoEquipo: m.estadoEquipo || 'operativo', plan: pl, ...estadoPlan(pl, m.mant, hoy) });
      }
    }
    const O = ['noConforme', 'vencida', 'porVencer', 'sinFecha', 'ok'];
    return L.sort((a, b) => O.indexOf(a.k) - O.indexOf(b.k) || String(a.proxima || '9').localeCompare(String(b.proxima || '9')) || a.nombre.localeCompare(b.nombre));
  }
  const ETIQ = { ok: 'Al día', porVencer: 'Próxima', vencida: 'Vencida', sinFecha: 'Sin fecha', noConforme: 'No conforme' };
  const api = { TIPOS, UNIDADES, RESULTADOS, ESTADOS, ETIQ, AVISO_DIAS, limpiarPlan, limpiarRegistro, sumar, estadoPlan, agenda, cadaTxt };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.Mantencion = api;
})(typeof window !== 'undefined' ? window : globalThis);

/* ---------- pantallas (solo en el navegador): pestaña «Mantención» de cada equipo y #mantencion con la agenda ---------- */
(function () {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const A = () => window.APP, MT = () => window.Mantencion, h = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const CLS = { ok: 'ok', porVencer: 'warn', vencida: 'bad', sinFecha: '', noConforme: 'bad' };
  const equipos = () => A().S().maquinas || {};
  const nomEq = () => (window.T ? T('equipo') : 'equipo');
  const opt = (O, sel) => Object.entries(O).map(([k, t]) => `<option value="${h(k)}" ${k === sel ? 'selected' : ''}>${h(t)}</option>`).join('');
  /* guardar sin pisar lo que otra persona guardó mientras tanto (como maquinas.js): se recalcula sobre la ficha vigente */
  async function guardar(id, cambio) {
    const a = A(), ruta = 'maquinas/' + id;
    for (let i = 0; i < 3; i++) {
      const m = equipos()[id]; if (!m) return false;
      const patch = cambio(m); if (!patch) return false;
      const v = a.db && a.db.ver ? a.db.ver(ruta) : 0;
      const r = await a.write(ruta, patch, true, v ? { base: v, onConflict: () => 'otra' } : undefined);
      if (r !== 'otra') return r;
      if (!a.db.comprobar || !await a.db.comprobar()) break;
    }
    a.toast('Otra persona está guardando en esta ficha. Espera un momento y vuelve a intentar.'); return false;
  }
  const rid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  /* pestaña de la ficha del equipo */
  function tab(m) {
    const a = A(), hoy = a.today(), planes = (m.planes || []).map(MT().limpiarPlan), R = (m.mant || []).map(MT().limpiarRegistro).sort((x, y) => y.fecha.localeCompare(x.fecha) || y.ts.localeCompare(x.ts));
    const est = m.estadoEquipo || 'operativo';
    return `<section class="card"><h2 style="margin-top:0">Estado del ${h(nomEq())}</h2>
     ${a.canW ? `<label class="row" style="gap:8px">Estado <select data-mt="estado" data-id="${h(m.id)}" style="width:auto">${opt(MT().ESTADOS, est)}</select></label>` : `<p><b>${h(MT().ESTADOS[est])}</b></p>`}
     ${est !== 'operativo' ? `<p class="rec" role="note">Este ${h(nomEq())} figura como <b>${h(MT().ESTADOS[est].toLowerCase())}</b>.</p>` : ''}</section>
    <section class="card"><div class="row" style="justify-content:space-between"><h2 style="margin:0">Planes</h2>${a.canW ? `<button class="sm" data-mt="plan" data-id="${h(m.id)}">+ Agregar plan</button>` : ''}</div>
     ${planes.length ? `<ul class="mtl">${planes.map(p => { const s = MT().estadoPlan(p, m.mant, hoy); return `<li class="${CLS[s.k]}"><div><b>${h(MT().TIPOS[p.tipo])}</b> · ${h(p.tarea || 'Sin descripción')} · ${h(MT().cadaTxt(p))}${p.responsable ? ' · ' + h(p.responsable) : ''}${p.poev ? ` · <a href="#consulta-${h(p.poev.toLowerCase())}">${h(p.poev)}</a>` : ''}
        <br><span class="chip ${CLS[s.k]}">${h(MT().ETIQ[s.k])}</span> <span class="sm">${h(s.t)}</span></div>
        <div class="row">${a.canW ? `<button class="sm p" data-mt="registrar" data-id="${h(m.id)}" data-p="${h(p.id)}">Registrar ejecución</button><button class="sm" data-mt="plan" data-id="${h(m.id)}" data-p="${h(p.id)}">Editar</button>` : ''}</div></li>` }).join('')}</ul>`
      : `<p class="mut">Sin planes. Agrega la mantención preventiva, las calibraciones o inspecciones que este ${h(nomEq())} necesita y cada cuánto.</p>`}</section>
    <section class="card"><h2 style="margin-top:0">Historial</h2>${R.length ? `<ul class="tl">${R.slice(0, 50).map(r => { const p = planes.find(x => x.id === r.plan); return `<li><b>${h(a.fmtD(r.fecha))}</b> · ${h(p ? MT().TIPOS[p.tipo] + ': ' + (p.tarea || '') : 'Plan borrado')} · <b>${h(MT().RESULTADOS[r.resultado])}</b>${r.por ? ' · ' + h(r.por) : ''}${r.nota ? '<br><span class="sm">' + h(r.nota) + '</span>' : ''}</li>` }).join('')}</ul>` : '<p class="mut">Aún no hay ejecuciones registradas.</p>'}</section>`;
  }
  function formPlan(id, pid) {
    const a = A(), m = equipos()[id] || {}, p = pid ? MT().limpiarPlan((m.planes || []).find(x => x.id === pid), 0) : { tipo: 'preventivo', tarea: '', cada: 1, unidad: 'meses', responsable: '', poev: '', desde: a.today() };
    a.modal(pid ? 'Editar plan' : 'Nuevo plan de ' + (m.nombre || id), `<label for="mtt">Tipo</label><select id="mtt">${opt(MT().TIPOS, p.tipo)}</select>
     <label for="mtd">Qué se hace</label><input id="mtd" value="${h(p.tarea)}" placeholder="Ej.: cambiar filtros y revisar correas">
     <div class="row"><label>Cada <input id="mtc" type="number" min="1" max="999" value="${h(p.cada)}" style="width:6em"></label><label>Unidad <select id="mtu">${opt({ dias: 'días', semanas: 'semanas', meses: 'meses' }, p.unidad)}</select></label></div>
     <label for="mtr">Responsable (opcional)</label><input id="mtr" value="${h(p.responsable)}" placeholder="Persona o cargo">
     <label for="mtp">Procedimiento (código, opcional)</label><input id="mtp" value="${h(p.poev)}" placeholder="POEV-MAN-001" style="text-transform:uppercase">
     <label for="mtf">Primera vez (si nunca se ha hecho)</label><input id="mtf" type="date" value="${h(p.desde)}">`,
      `${pid ? `<button class="x" data-mt="plan-del" data-id="${h(id)}" data-p="${h(pid)}">Quitar plan</button>` : ''}<button class="p" data-mt="plan-ok" data-id="${h(id)}" data-p="${h(pid || '')}">Guardar</button>`, '#modal2');
  }
  async function planOk(id, pid) {
    const a = A(), x = MT().limpiarPlan({ id: pid || 'p' + rid(), tipo: a.val('mtt'), tarea: a.val('mtd'), cada: a.val('mtc'), unidad: a.val('mtu'), responsable: a.val('mtr'), poev: a.val('mtp'), desde: a.val('mtf') }, 0);
    if (!x.tarea) { a.toast('Escribe qué se hace'); return }
    if (await guardar(id, m => { const L = [...(m.planes || [])], i = L.findIndex(p => p.id === x.id); if (i >= 0) L[i] = x; else L.push(x); return { planes: L } })) { a.closeModal('#modal2'); a.toast('Plan guardado'); a.render() }
  }
  function formRegistro(id, pid) {
    const a = A(), m = equipos()[id] || {}, p = MT().limpiarPlan((m.planes || []).find(x => x.id === pid), 0);
    a.modal('Registrar ejecución', `<p><b>${h(m.nombre || id)}</b> · ${h(MT().TIPOS[p.tipo])}: ${h(p.tarea)}</p>
     <label for="mrf">Fecha</label><input id="mrf" type="date" value="${h(a.today())}">
     <label for="mrr">Resultado</label><select id="mrr">${opt(MT().RESULTADOS, 'conforme')}</select>
     <label for="mrn">Qué se hizo o se encontró</label><textarea id="mrn" rows="3"></textarea>
     <p class="sm mut">Queda a tu nombre (${h(a.yo())}). Un resultado «No conforme» deja el plan pendiente hasta una ejecución conforme.</p>`,
      `<button class="p" data-mt="reg-ok" data-id="${h(id)}" data-p="${h(pid)}">Guardar</button>`, '#modal2');
  }
  async function registroOk(id, pid) {
    const a = A(), r = MT().limpiarRegistro({ id: 'm' + rid(), plan: pid, fecha: a.val('mrf'), resultado: a.val('mrr'), nota: a.val('mrn'), por: a.yo(), ts: new Date().toISOString() });
    if (!r.fecha) { a.toast('Indica la fecha'); return }
    if (r.resultado !== 'conforme' && !r.nota) { a.toast('Describe lo que se encontró'); return }
    if (await guardar(id, m => ({ mant: [...(m.mant || []), r].slice(-500) }))) { a.closeModal('#modal2'); a.toast('Ejecución registrada'); a.render() }
  }

  /* #mantencion: agenda de todos los equipos */
  function vista(q) {
    const a = A(), hoy = a.today(), L = MT().agenda(equipos(), hoy), f = (q && q.get('ver')) || 'pendiente';
    const pend = L.filter(x => x.k !== 'ok'), M = f === 'todo' ? L : pend;
    const fuera = Object.entries(equipos()).filter(([id, m]) => id[0] !== '_' && m && m.estadoEquipo && m.estadoEquipo !== 'operativo');
    const c = k => L.filter(x => x.k === k).length;
    return `<div class="pgh"><h1>Mantención</h1></div>
     <p class="mut">Planes de mantención, calibración e inspección de cada ${h(nomEq())}. La próxima fecha se cuenta desde la última ejecución registrada.</p>
     <div class="kpis kpis-s"><div class="card"><span>Vencidas</span><b>${c('vencida')}</b></div><div class="card"><span>Próximos ${MT().AVISO_DIAS} días</span><b>${c('porVencer')}</b></div><div class="card"><span>No conformes</span><b>${c('noConforme')}</b></div><div class="card"><span>Planes</span><b>${L.length}</b></div></div>
     ${fuera.length ? `<p class="rec" role="note">${fuera.map(([id, m]) => `<a href="#maquina-${encodeURIComponent(id)}">${h(m.nombre || id)}</a>: ${h(MT().ESTADOS[m.estadoEquipo] || m.estadoEquipo)}`).join(' · ')}</p>` : ''}
     <div class="seg" role="tablist"><a class="btn sm${f !== 'todo' ? ' on' : ''}" href="#mantencion">Por atender (${pend.length})</a><a class="btn sm${f === 'todo' ? ' on' : ''}" href="#mantencion?ver=todo">Todos los planes</a></div>
     ${M.length ? `<div class="tw"><table class="cqt"><caption class="sr">Agenda de mantención</caption><thead><tr><th scope="col">Estado</th><th scope="col">${h(window.T ? T('Equipo') : 'Equipo')}</th><th scope="col">Plan</th><th scope="col">Cuándo</th><th scope="col"></th></tr></thead><tbody>
      ${M.map(x => `<tr><td><span class="chip ${CLS[x.k]}">${h(MT().ETIQ[x.k])}</span></td><th scope="row"><a href="#maquina-${encodeURIComponent(x.equipo)}">${h(x.nombre)}</a></th><td>${h(MT().TIPOS[x.plan.tipo])}: ${h(x.plan.tarea)} · ${h(MT().cadaTxt(x.plan))}</td><td>${h(x.t)}</td>
       <td>${a.canW ? `<button class="sm" data-mt="registrar" data-id="${h(x.equipo)}" data-p="${h(x.plan.id)}">Registrar</button>` : ''}</td></tr>`).join('')}</tbody></table></div>`
      : L.length ? '<div class="card ok" role="status"><b>Nada por atender.</b> Ningún plan está vencido, próximo ni con un resultado no conforme.</div>' : `<div class="empty">Aún no hay planes. Abre la ficha de un ${h(nomEq())} y agrega sus planes en la pestaña «Mantención».</div>`}`;
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-mt]'); if (!b || b.tagName === 'SELECT') return; const k = b.dataset.mt, id = b.dataset.id, pid = b.dataset.p;
    if (k === 'plan') { e.preventDefault(); formPlan(id, pid) }
    else if (k === 'plan-ok') { e.preventDefault(); planOk(id, pid) }
    else if (k === 'plan-del') { e.preventDefault(); guardar(id, m => ({ planes: (m.planes || []).filter(p => p.id !== pid) })).then(ok => { if (ok) { A().closeModal('#modal2'); A().toast('Plan quitado. Su historial se conserva.'); A().render() } }) }
    else if (k === 'registrar') { e.preventDefault(); formRegistro(id, pid) }
    else if (k === 'reg-ok') { e.preventDefault(); registroOk(id, pid) }
  });
  document.addEventListener('change', e => {
    const s = e.target.closest('[data-mt=estado]'); if (!s) return; const v = s.value;
    guardar(s.dataset.id, () => ({ estadoEquipo: v })).then(ok => { if (ok) { A().toast('Estado actualizado'); A().render() } });
  });
  window.MANT = { tab };
  window.XV = Object.assign(window.XV || {}, { mantencion: vista });
})();
