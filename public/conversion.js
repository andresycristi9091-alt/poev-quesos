/* Conversión entre los dos modelos de Kairoth: el documento histórico (POEV, colección `poev`, editor por secciones) y el
   modelo multirubro (procesos importados, `mr_procesos`, validado con lib/multirubro/modelo.js). Antes no se convertían
   entre sí; ahora un proceso importado se puede pasar a documento editable y un documento se puede leer como proceso
   (para sus carriles, SIPOC, RACI o el BPMN del proceso). Lo que no tiene lugar en el otro modelo queda como
   [PENDIENTE DE VALIDACIÓN] (hacia el proceso) o se omite (hacia el documento); nada se inventa. */
(function (root, factory) {
  const C = factory();
  if (typeof module === 'object' && module.exports) module.exports = C; else root.Conversion = C;
})(typeof window === 'object' ? window : globalThis, () => {
  const P = '[PENDIENTE DE VALIDACIÓN]';
  const txt = v => String(v ?? '').replace(/\s+/g, ' ').trim();
  const real = v => { const t = txt(v); return t && t !== P ? t : ''; };
  const o = (v, n) => real(v).slice(0, n || 10000) || P;
  const simple = v => real(v).slice(0, 240);
  const sec = (p, id) => ((p.sec || {})[id] || {}).t;
  const sinRepetir = a => [...new Set(a.map(simple).filter(Boolean))];

  /* Documento → proceso. ctx: { rubro, responsable } (el documento no dice quién hace cada paso: se usa el primer rol de
     su tabla de responsabilidades, o el indicado, o queda pendiente). */
  function documentoAModelo(p, ctx) {
    p = p || {}; ctx = ctx || {};
    const roles = sinRepetir((p.responsables || []).map(r => r.rol));
    const quien = simple(ctx.responsable) || roles[0] || P;
    const lista = (p.pasos || []).filter(s => real(s.accion) || real(s.punto));
    const pasos = lista.map((s, i) => {
      const sim = String(s.sim || ''), star = sim.includes('★');
      const ctl = real(s.control), riesgo = s.riesgo != null ? real(s.riesgo) : sim.includes('⚠') && !star ? ctl : '';
      const crit = s.riesgo != null || star || !sim.includes('⚠') ? ctl : '';
      const nota = [real(s.punto), real(s.sino) && 'Si no resulta: ' + real(s.sino)].filter(Boolean).join(' · ');
      return {
        n: i + 1, id: 'p' + (i + 1), actividad: o(s.accion), descripcion: o(nota), tipo: 'tarea', tipo_actuacion: null,
        responsable: quien, documento_registro: null, plazo: { valor: null, unidad: null }, sistema_plataforma: null,
        dato_sensible: null, controles: crit ? [crit.slice(0, 240)] : [], riesgos: riesgo ? [riesgo.slice(0, 240)] : [],
        punto_critico: star || null, siguiente: i + 1 < lista.length ? ['p' + (i + 2)] : [], condicion: null
      };
    });
    const regs = sinRepetir((p.registros || []).map(r => r.reg));
    const ultimo = pasos.length ? pasos[pasos.length - 1].id : null;
    return {
      proceso: {
        codigo: o(p.codigo), nombre: o(p.titulo), version: String(+p.version || 0), rubro: o(ctx.rubro), area_etapa: o(p.etapa),
        objetivo: o(sec(p, 'objetivo')), alcance: o(sec(p, 'alcance')), descripcion: o(sec(p, 'descripcion')),
        dueno: o(((p.firmas || {}).aprobo || {}).n), unidad_responsable: o(p.unidad), tipo_inicio: null,
        normativa: [], entradas: [], salidas: [], plazo_total: { valor: null, unidad: null },
        nivel_acceso: null, datos_sensibles: null, disposicion_final: null,
        productos_aplica: sinRepetir(p.productos || p.quesos || []),
        metadatos_rubro: { origen: { modelo: 'documento', codigo: real(p.codigo) || null, version: +p.version || 0 } }
      },
      pasos,
      roles: roles.map(nombre => ({ nombre, tipo: 'persona' })),
      documentos: ultimo ? regs.map(nombre => ({ nombre, tipo: 'registro', paso_origen: ultimo })) : [],
      indicadores: [],
      trazabilidad: { archivo_origen: simple('Documento ' + (real(p.codigo) || 'sin código')) || 'Documento', pagina_o_tabla: 'Kairoth',
        campos_pendientes: [], confianza_por_campo: {}, evidencia_por_campo: {} }
    };
  }

  /* Proceso → campos de un documento nuevo (borrador). Solo lo que el documento sabe guardar; el resto del documento
     (portada, firmas, plantillas de la organización) lo pone el editor como en cualquier documento nuevo. */
  function modeloADocumento(m) {
    const pr = (m && m.proceso) || {}, ps = ((m && m.pasos) || []).filter(x => x.tipo !== 'inicio' && x.tipo !== 'fin');
    const s = {};
    for (const k of ['objetivo', 'alcance', 'descripcion']) if (real(pr[k])) s[k] = { t: real(pr[k]) };
    const pasos = ps.map(x => {
      const crit = (x.controles || []).map(real).filter(Boolean).join('; '), riesgo = (x.riesgos || []).map(real).filter(Boolean).join('; ');
      const quien = real(x.responsable), punto = [real(x.descripcion), quien && 'Responsable: ' + quien].filter(Boolean).join(' · ');
      return { accion: real(x.actividad), punto, sim: (x.punto_critico ? '★' : '') + (riesgo ? '⚠' : ''), control: crit, riesgo };
    });
    const resp = sinRepetir(ps.map(x => x.responsable));
    const regs = sinRepetir([...(m.documentos || []).map(d => d.nombre), ...ps.map(x => x.documento_registro)]);
    const d = { titulo: real(pr.nombre), etapa: real(pr.area_etapa), sec: s, pasos };
    const productos = sinRepetir(pr.productos_aplica || []);
    if (productos.length) d.productos = productos;
    if (resp.length) d.responsables = resp.map(rol => ({ rol, resp: 'Realiza: ' + ps.filter(x => simple(x.responsable) === rol).map(x => real(x.actividad)).filter(Boolean).join('; ').slice(0, 400) }));
    if (regs.length) d.registros = regs.map(reg => ({ reg }));
    return d;
  }
  return { documentoAModelo, modeloADocumento, PENDIENTE: P };
});
