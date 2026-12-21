/* Fase 4.1 · Competencias y capacitación con vencimientos (lógica pura: la usan la app y las pruebas).
   Reglas (config/competencias, las edita quien cambia la configuración):
     { reglas: [{ id, quien: { tipo: 'todos'|'rol'|'perfil'|'unidad'|'persona', valor }, codigos: [...], vigencia: meses,
                  modo: 'capacitacion'|'lectura' }] }
   - «capacitacion»: hace falta la autorización para operar del supervisor (registro de Capacitación) en la versión vigente.
   - «lectura»: basta que la persona confirme que leyó la versión vigente (o que esté autorizada para operar).
   - vigencia: meses que dura lo registrado (0 = no vence). Si varias reglas exigen lo mismo, manda la más exigente:
     capacitación sobre lectura y la vigencia más corta.
   Estados de una exigencia: ok (al día), porVencer (vence en los próximos 30 días), vencida, version (lo registrado es de
   una versión anterior), parcial (hay registros pero falta la autorización), falta (nada registrado).
   Nada se da por cumplido solo: lo que falta queda a la vista y la autorización la decide una persona. */
(function (root) {
  const TIPOS = ['todos', 'rol', 'perfil', 'unidad', 'persona'];
  const MODOS = ['capacitacion', 'lectura'];
  const AVISO_DIAS = 30;
  const cut = (s, n) => String(s == null ? '' : s).trim().slice(0, n);
  const codigo = c => cut(c, 60).toUpperCase();

  function limpiarRegla(r, i) {
    r = r && typeof r === 'object' ? r : {};
    const q = r.quien && typeof r.quien === 'object' ? r.quien : {};
    const tipo = TIPOS.includes(q.tipo) ? q.tipo : 'todos';
    const codigos = [...new Set((Array.isArray(r.codigos) ? r.codigos : []).map(codigo).filter(Boolean))].slice(0, 500);
    const vigencia = Math.max(0, Math.min(120, parseInt(r.vigencia) || 0));
    return { id: cut(r.id, 40) || 'r' + (i + 1), quien: { tipo, valor: tipo === 'todos' ? '' : cut(q.valor, 80) }, codigos, vigencia, modo: MODOS.includes(r.modo) ? r.modo : 'capacitacion' };
  }
  const limpiar = cfg => ({ reglas: (Array.isArray(cfg && cfg.reglas) ? cfg.reglas : []).slice(0, 200).map(limpiarRegla).filter(r => r.codigos.length && (r.quien.tipo === 'todos' || r.quien.valor)) });

  /* persona: { name, role, perfil, unidad, unidades: ids de la unidad y las que están sobre ella } */
  function aplica(regla, p) {
    const q = regla.quien, v = String(q.valor || '').toLowerCase();
    if (q.tipo === 'todos') return true;
    if (q.tipo === 'rol') return String(p.role || '').toLowerCase() === v;
    if (q.tipo === 'perfil') return String(p.perfil || '').toLowerCase() === v;
    if (q.tipo === 'persona') return String(p.name || '').toLowerCase() === v;
    if (q.tipo === 'unidad') return (p.unidades || (p.unidad ? [p.unidad] : [])).some(u => String(u).toLowerCase() === v);
    return false;
  }
  /* Unidad de la persona y todas las que están por encima (una regla de la sede alcanza a sus unidades) */
  function cadena(unidad, unidades) {
    const por = new Map((unidades || []).map(u => [u.id, u])), out = [];
    let x = unidad, n = 0;
    while (x && !out.includes(x) && n++ < 50) { out.push(x); x = (por.get(x) || {}).padre }
    return out;
  }
  /* Lo que se le exige a una persona: Map código → { modo, vigencia, reglas: [ids] } */
  function exigidas(cfg, p) {
    const out = new Map();
    for (const r of limpiar(cfg).reglas) {
      if (!aplica(r, p)) continue;
      for (const c of r.codigos) {
        const o = out.get(c);
        if (!o) { out.set(c, { modo: r.modo, vigencia: r.vigencia, reglas: [r.id] }); continue }
        if (r.modo === 'capacitacion') o.modo = 'capacitacion';
        if (r.vigencia && (!o.vigencia || r.vigencia < o.vigencia)) o.vigencia = r.vigencia;
        o.reglas.push(r.id);
      }
    }
    return out;
  }

  const fechaOk = f => /^\d{4}-\d{2}-\d{2}$/.test(String(f || ''));
  /* fecha + meses (si el día no existe en ese mes, el último del mes: 31-ene + 1 = 28/29-feb) */
  function vence(fecha, meses) {
    if (!meses || !fechaOk(fecha)) return null;
    const [y, m, d] = fecha.split('-').map(Number), t = new Date(Date.UTC(y, m - 1 + meses, 1));
    const ult = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
    t.setUTCDate(Math.min(d, ult));
    return t.toISOString().slice(0, 10);
  }
  const dias = (a, b) => Math.round((Date.parse(a + 'T00:00:00Z') - Date.parse(b + 'T00:00:00Z')) / 864e5);
  const masNuevo = (a, b) => String(b.fecha || '') !== String(a.fecha || '') ? String(b.fecha || '') > String(a.fecha || '') : String(b.creada || '') > String(a.creada || '');

  /* registros: [{ usr, creada, data: { tipo: 'capacitacion'|'lectura', codigo, version, fecha, habilitado } }] de ESA persona
     vigente: número de la versión vigente del documento (null si no tiene) · hoy: 'AAAA-MM-DD' */
  function estado({ registros, codigo: c, vigente, exig, hoy }) {
    c = codigo(c);
    const L = (registros || []).filter(r => r && r.data && codigo(r.data.codigo) === c);
    if (!vigente) return { k: 'sinVigente', t: 'Sin versión vigente' };
    const sirve = r => { const d = r.data; return d.tipo === 'capacitacion' ? !!d.habilitado : exig.modo === 'lectura' && d.tipo === 'lectura' };
    let ult = null;
    for (const r of L) if (sirve(r) && (!ult || masNuevo(ult, r))) ult = r;
    if (!ult) {
      const algo = L.some(r => r.data.tipo === 'capacitacion' || r.data.tipo === 'lectura');
      return algo ? { k: 'parcial', t: exig.modo === 'lectura' ? 'Falta confirmar la lectura' : 'Falta la autorización para operar' } : { k: 'falta', t: exig.modo === 'lectura' ? 'Lectura sin confirmar' : 'Sin capacitación' };
    }
    const d = ult.data, v = +d.version || 0, base = d.tipo === 'capacitacion' ? 'Autorizado' : 'Leído';
    if (v < vigente) return { k: 'version', t: `${base} en v${v}; rige la v${vigente}`, version: v, fecha: d.fecha };
    const fin = vence(d.fecha, exig.vigencia);
    if (fin && hoy) {
      const n = dias(fin, hoy);
      if (n < 0) return { k: 'vencida', t: `Venció el ${fin}`, vence: fin, version: v, fecha: d.fecha };
      if (n <= AVISO_DIAS) return { k: 'porVencer', t: `Vence el ${fin} (${n} ${n === 1 ? 'día' : 'días'})`, vence: fin, version: v, fecha: d.fecha, dias: n };
    }
    return { k: 'ok', t: `${base} · v${v}${fin ? ' · vence el ' + fin : ''}`, vence: fin, version: v, fecha: d.fecha };
  }

  /* Resumen de toda la organización: personas [{name, role, perfil, unidad}], vigentes { código: versión } */
  function resumen({ cfg, personas, unidades, registros, vigentes, hoy }) {
    const filas = [], cuenta = { ok: 0, porVencer: 0, vencida: 0, version: 0, parcial: 0, falta: 0, sinVigente: 0 };
    for (const p of personas || []) {
      const ex = exigidas(cfg, { ...p, unidades: cadena(p.unidad, unidades) });
      const R = (registros || []).filter(r => String(r.usr || '').toLowerCase() === String(p.name || '').toLowerCase());
      for (const [c, e] of ex) {
        const s = estado({ registros: R, codigo: c, vigente: (vigentes || {})[c] || null, exig: e, hoy });
        cuenta[s.k] = (cuenta[s.k] || 0) + 1;
        filas.push({ persona: p.name, codigo: c, modo: e.modo, vigencia: e.vigencia, ...s });
      }
    }
    const exigibles = filas.filter(f => f.k !== 'sinVigente').length;
    return { filas, cuenta, exigibles, alDia: cuenta.ok + cuenta.porVencer, pct: exigibles ? (cuenta.ok + cuenta.porVencer) / exigibles : null };
  }

  const ETIQ = { ok: 'Al día', porVencer: 'Por vencer', vencida: 'Vencida', version: 'Versión nueva', parcial: 'Incompleta', falta: 'Falta', sinVigente: 'Sin vigente' };
  const api = { TIPOS, MODOS, AVISO_DIAS, ETIQ, limpiar, limpiarRegla, aplica, cadena, exigidas, vence, estado, resumen };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.Competencias = api;
})(typeof window !== 'undefined' ? window : globalThis);
