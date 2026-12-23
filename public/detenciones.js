// @ts-nocheck: la mitad de este archivo es pantalla (DOM); la lógica pura se prueba en test/detenciones.test.js
/* Detenciones diarias por tina (#detenciones). Se anotan las producciones del día (llenado y fin de moldeado) y las
   detenciones salen solas: son los huecos entre dos producciones de la misma tina.
     hueco corto (hasta «umbral»)  → 501 Aclarado + 601 espera de producto
     hueco largo o fin de jornada  → 501 CIP final (hasta su término real, si se anotó) + 507 espera programada; si además
                                     pasa de «sinPrograma», 302 sin programa y 507 solo en el último tramo
   Las fallas y lo demás (502, 504, 606…) se anotan aparte y le quitan ese tiempo a la espera, no al lavado.
   Las horas se guardan en minutos desde las 00:00 del día; después de medianoche siguen contando (24:43 = 1483).
   Para calcular un día se miran también los vecinos: el hueco de las 00:00 empieza en la última producción anterior.
   Datos: config/detenciones (tinas, tiempos, productos, códigos) y un documento por día, config/detenciones-AAAA-MM-DD.
   Las horas también pueden venir de la foto de las planillas (public/planillas.js): lo que se leyó con dudas queda en
   «dudas» {campo: otra lectura posible} y hay que confirmarlo. «listo» es la marca de que el día ya se puede traer al Excel;
   se borra con cualquier cambio.
   El resultado lo trae el Excel de la planta con su macro (api/v1.js, r=detenciones), o se copia y se pega, y se puede imprimir.
   La lógica es pura (sirve a la app y a las pruebas); la pantalla está más abajo y solo corre en el navegador. */
(function (root) {
  const cut = (s, n) => String(s == null ? '' : s).replace(/[\t\r\n\u00a0]+/g, ' ').trim().slice(0, n);
  const num = (v, def) => { const n = typeof v === 'number' ? v : parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : def };
  const DIA = 1440, PRE = 'detenciones-', FECHA = /^\d{4}-\d\d-\d\d$/;
  const nDia = f => Math.round(Date.parse(f + 'T00:00:00Z') / 864e5), fechaDe = n => new Date(n * 864e5).toISOString().slice(0, 10), mas = (f, n) => fechaDe(nDia(f) + n);

  /* ---------- configuración ---------- */
  const LAVADOS = { aclarado: 'Aclarado', tina: 'Cip Tina', final: 'CIP Final Diario', semana: 'Cip Final Semana' };
  const CODIGOS_DEF = [[302, 'Sin programa'], [501, 'Aseo'], [502, 'Inicio de producción'], [504, 'Cambio de formato'], [507, 'Espera de producto programada'], [601, 'Espera de producto'], [606, 'Falla de máquina']];
  /* el Excel busca el tiempo estándar con código y equipo: sin el equipo de la lista (501, 504), o con equipo donde no va, queda en #N/A */
  const DE_LISTA = [501, 504], CON_EQUIPO = [...DE_LISTA, 606, 609], CON_PROGRAMA = [303, 304, 401], SIN_EQUIPO = [503, 505, 506, 507, 508];
  const aEspera = c => c.codigos.filter(x => !CON_EQUIPO.includes(x.cod) && !CON_PROGRAMA.includes(x.cod));
  const TINAS_DEF = [{ id: 'Tina_1', cip: 60 }, { id: 'Tina_2', cip: 60 }, { id: 'Tina_3', cip: 60 }];
  const lista = x => Array.isArray(x) ? x : [];
  const unicos = (L, k) => { const v = new Set(); return L.filter(x => x[k] && !v.has(x[k]) && v.add(x[k])) };
  function limpiarConfig(c) {
    c = c && typeof c === 'object' ? c : {};
    const m = (k, d) => Math.min(DIA, Math.max(0, Math.round(num(c[k], d))));
    const tinas = unicos(lista(c.tinas).map(t => ({ id: cut(t && t.id, 30), cip: Math.min(DIA, Math.max(0, Math.round(num(t && t.cip, 60)))), lineas: !!(t && t.lineas) })), 'id');
    const codigos = unicos((lista(c.codigos).length ? lista(c.codigos) : CODIGOS_DEF.map(([cod, nombre]) => ({ cod, nombre }))).map(x => ({ cod: Math.round(num(x && x.cod, 0)), nombre: cut(x && x.nombre, 80) })), 'cod');
    return { planta: cut(c.planta, 60), area: cut(c.area, 60), documento: cut(c.documento, 60), aclarado: m('aclarado', 6), umbral: m('umbral', 180), sinPrograma: m('sinPrograma', 360), previo: m('previo', 60),
      tinas: tinas.length ? tinas : TINAS_DEF.map(t => ({ ...t, lineas: false })), productos: unicos(lista(c.productos).map(p => ({ cod: cut(p && p.cod, 40), nombre: cut(p && p.nombre, 80), kg: Math.max(0, num(p && p.kg, 0)) })), 'cod'),
      queseros: [...new Set(lista(c.queseros).map(x => cut(x, 40)).filter(Boolean))], codigos: codigos.sort((a, b) => a.cod - b.cod),
      equipos: lista(c.equipos).map(x => ({ cod: Math.round(num(x && x.cod, 0)), nombre: cut(x && x.nombre, 80), detalles: lista(x && x.detalles).map(d => cut(d, 80)).filter(Boolean) })).filter(x => x.cod && x.nombre) };
  }
  const vacia = c => !c.productos.length;
  const nomTina = id => String(id || '').replace(/_/g, ' ');

  /* ---------- horas ---------- */
  /* lo que se escribe rápido: 735, 0735, 7:35, 7.35, 24:43. Devuelve minutos o null */
  function hora(t) {
    const s = String(t ?? '').trim(); if (!s) return null;
    const m = /^(\d{1,2})\s*[:.,h]\s*(\d{2})$/i.exec(s) || /^(\d{1,2})(\d{2})$/.exec(s) || /^(\d{1,2})()$/.exec(s); if (!m) return null;
    const h = +m[1], n = +(m[2] || 0); return h > 35 || n > 59 ? null : h * 60 + n;
  }
  const dos = n => String(n).padStart(2, '0');
  const hh = m => m == null ? '' : dos(Math.floor(((m % DIA) + DIA) % DIA / 60)) + ':' + dos(((m % 60) + 60) % 60);
  const hFin = m => m === DIA ? '24:00' : hh(m);
  /* una hora que va después de otra: si es menor, es del día siguiente */
  const despues = (m, de) => m == null ? null : de == null || m >= de ? m : m + DIA * Math.ceil((de - m) / DIA);

  /* ---------- el día ---------- */
  const ent = (v, max) => v == null || v === '' || !Number.isFinite(+v) ? null : Math.min(max, Math.max(0, Math.round(+v)));
  const CAMPOS = { n: 'el número', tina: 'la tina', prod: 'el producto', ini: 'el llenado', fin: 'el fin de moldeado', mq: 'el quesero', lfin: 'el término del CIP', lineas: 'el término de líneas' };
  const dudasDe = (x, C) => Object.fromEntries(Object.entries(x && x.dudas && typeof x.dudas === 'object' ? x.dudas : {}).filter(([k]) => C.includes(k)).map(([k, v]) => [k, cut(v, 40)]));
  function limpiarDia(x, fecha) {
    x = x && typeof x === 'object' ? x : {};
    const id = (y, p, i) => cut(y && y.id, 24).replace(/[^\w-]/g, '') || p + (i + 1), T = 4 * DIA;
    const prods = lista(x.prods).slice(0, 80).map((p, i) => ({ id: id(p, 'p', i), n: cut(p && p.n, 12), tina: cut(p && p.tina, 30), prod: cut(p && p.prod, 40), ini: ent(p && p.ini, T), fin: ent(p && p.fin, T), kg: ent(p && p.kg, 1e6), mq: cut(p && p.mq, 40), obs: cut(p && p.obs, 160),
      lav: Object.hasOwn(LAVADOS, p && p.lav) ? p.lav : '', lfin: ent(p && p.lfin, T), lineas: ent(p && p.lineas, T), dudas: dudasDe(p, Object.keys(CAMPOS)) }));
    const fallas = lista(x.fallas).slice(0, 80).map((f, i) => ({ id: id(f, 'f', i), tinas: [...new Set(lista(f && f.tinas).map(t => cut(t, 30)).filter(Boolean))], ini: ent(f && f.ini, DIA), fin: ent(f && f.fin, DIA), cod: ent(f && f.cod, 9999), equipo: cut(f && f.equipo, 80), detalle: cut(f && f.detalle, 80), nota: cut(f && f.nota, 160), prog: ent(f && f.prog, DIA), dudas: dudasDe(f, ['ini', 'fin']) }));
    const previo = {}; for (const [k, v] of Object.entries(x.previo || {}).slice(0, 20)) if (v && typeof v === 'object') { const n = y => y == null || y === '' || !Number.isFinite(+y) ? null : Math.max(-DIA, Math.min(DIA, Math.round(+y))); previo[cut(k, 30)] = { fin: n(v.fin), lfin: n(v.lfin), lineas: n(v.lineas) } }
    const ajustes = {}; for (const [k, v] of Object.entries(x.ajustes || {}).slice(0, 200)) if (ent(v, 9999)) ajustes[cut(k, 50)] = ent(v, 9999);
    return { fecha: FECHA.test(String(x.fecha)) ? x.fecha : fecha || '', prods, fallas, previo, ajustes, listo: cut(x.listo, 30) };
  }
  const listo = p => !!p.tina && p.ini != null && p.fin != null;
  const vacioDia = d => !d.prods.some(p => p.ini != null || p.fin != null) && !d.fallas.length;
  /* los días guardados: {fecha: día} */
  function diasDe(config) {
    const D = {}; for (const k of Object.keys(config || {})) if (k.startsWith(PRE) && FECHA.test(k.slice(PRE.length))) { const f = k.slice(PRE.length); D[f] = limpiarDia({ ...config[k], fecha: f }, f) } return D;
  }
  /* producciones de una tina alrededor de un día, en minutos desde las 00:00 de ese día */
  function linea(dias, fecha, tina) {
    const n0 = nDia(fecha), L = [];
    for (const [f, d] of Object.entries(dias)) { const k = nDia(f) - n0; if (Math.abs(k) > 20) continue;
      for (const p of d.prods) if (p.tina === tina && listo(p)) { const o = k * DIA, s = v => v == null ? null : v + o; L.push({ ...p, dia: f, ini: s(p.ini), fin: s(p.fin), lfin: s(p.lfin), lineas: s(p.lineas) }) } }
    return L.sort((a, b) => a.ini - b.ini || a.fin - b.fin);
  }

  /* ---------- cálculo ---------- */
  /* qué lavado sigue a una producción: el elegido, o el que dice el largo del hueco */
  const tipoLavado = (p, sig, c) => p.lav || (sig == null || sig - p.fin > c.umbral ? 'final' : 'aclarado');
  /* tramos entre el fin de «p» y el inicio de la siguiente (sig, o null si no se conoce) */
  function hueco(p, sig, c, t, tope) {
    const a = p.fin, b = sig == null ? tope : sig, tipo = tipoLavado(p, sig, c), S = [], nota = [];
    const pon = (x, y, cod, equipo, extra) => { if (y > x) S.push({ ini: x, fin: y, cod, equipo: equipo || '', nota: [...nota, ...(extra ? [extra] : [])].join(' ') }) };
    if (b <= a) return S;
    if (tipo === 'aclarado') { const f = Math.min(b, p.lfin != null && p.lfin > a ? p.lfin : a + c.aclarado); pon(a, f, 501, LAVADOS.aclarado); pon(f, b, 601); return S }
    const real = Math.max(p.lfin != null && p.lfin > a ? p.lfin : 0, t.lineas && p.lineas != null && p.lineas > a ? p.lineas : 0);
    if (tipo === 'tina') { const f = Math.min(b, real || a + 30); pon(a, f, 501, LAVADOS.tina, real ? '' : 'Falta el término del CIP: se supusieron 30 min.'); pon(f, b, 507); return S }
    const f = Math.min(b, real || a + t.cip); pon(a, f, 501, LAVADOS[tipo], real ? '' : `Falta el término del CIP: se supusieron ${t.cip} min.`);
    if (sig != null && b - a > c.sinPrograma) { const m = Math.max(f, b - c.previo); pon(f, m, 302, '', 'Confirma si va 302 o 507.'); pon(m, b, 507) }
    else pon(f, b, 507);
    return S;
  }
  /* le quita a una espera el tiempo de las fallas anotadas; el lavado no se toca */
  function sinFallas(s, F) {
    if (s.cod === 501) return [s]; let L = [s];
    for (const f of F) L = L.flatMap(x => f.fin <= x.ini || f.ini >= x.fin ? [x] : [{ ...x, fin: f.ini }, { ...x, ini: f.fin }].filter(y => y.fin > y.ini));
    return L;
  }
  /* detenciones de un día, por tina: [{tina, filas:[{ini, fin, cod, equipo, detalle, nota, revisar, clave, falla}], avisos, cierre}] */
  function generar(dias, cfgIn, fecha) {
    const c = limpiarConfig(cfgIn), d = dias[fecha] || limpiarDia(null, fecha);
    return c.tinas.map(t => {
      const L = linea(dias, fecha, t.id), av = [], S = [], F = d.fallas.filter(f => f.tinas.includes(t.id) && f.ini != null && f.fin != null && f.fin > f.ini && f.cod);
      const hoy = L.filter(p => p.ini < DIA && p.fin > 0), i0 = L.findIndex(p => p.ini >= 0), prim = i0 < 0 ? null : L[i0]; let previa = i0 < 0 ? L[L.length - 1] : L[i0 - 1], falta = false;
      if (!hoy.length) return { tina: t.id, filas: F.map(f => filaFalla(f)), avisos: L.length || d.fallas.length || d.prods.length ? ['Sin producciones este día.'] : [], cierre: null, falta: false, min: 0 };
      if (!previa && prim && prim.ini > 0) { const q = d.previo[t.id]; if (q && q.fin != null) previa = { ...q, id: '', n: '', tina: t.id, ini: q.fin - 1, dia: mas(fecha, -1), lav: '' }; else falta = true }
      const todos = previa ? [previa, ...L.filter(p => p.ini >= 0)] : L;
      todos.forEach((p, i) => {
        const s = todos[i + 1]; if (p.ini >= DIA) return;
        if (s && s.ini < p.fin && s.ini < DIA) av.push(`La N.º ${s.n || '?'} parte ${hh(s.ini)}, antes de que termine la ${p.n || 'anterior'} (${hh(p.fin)}).`);
        if (p.fin < DIA) S.push(...hueco(p, s ? s.ini : null, c, t, DIA));
      });
      if (falta) S.push({ ini: 0, fin: prim.ini, cod: 507, equipo: '', nota: 'No se sabe cuándo terminó la producción anterior.' });
      const filas = S.map(s => ({ ...s, ini: Math.max(0, s.ini), fin: Math.min(DIA, s.fin) })).filter(s => s.fin > s.ini).flatMap(s => sinFallas(s, F))
        .map(s => { const clave = t.id + '|' + s.ini, aj = s.cod !== 501 && d.ajustes[clave]; return { ini: s.ini, fin: s.fin, cod: aj || s.cod, equipo: s.equipo, detalle: '', nota: '', revisar: aj ? '' : s.nota, clave, falla: false } });
      filas.push(...F.map(filaFalla)); filas.sort((a, b) => a.ini - b.ini || a.fin - b.fin);
      const ult = [...todos].reverse().find(p => p.ini < DIA), sig = L.find(p => p.ini > ult.ini);
      return { tina: t.id, filas, avisos: av, falta, min: hoy.reduce((n, p) => n + Math.min(DIA, p.fin) - Math.max(0, p.ini), 0), cierre: ult && ult.id && ult.dia === fecha ? { id: ult.id, n: ult.n, fin: ult.fin, tipo: tipoLavado(ult, sig ? sig.ini : null, c) } : null };
    });
  }
  const filaFalla = f => ({ ini: f.ini, fin: f.fin, cod: f.cod, equipo: f.equipo, detalle: f.detalle, nota: f.nota, prog: f.prog, revisar: '', clave: '', falla: true });
  /* producciones del día que llevan lavado de cierre (CIP): son las que piden anotar su término */
  function cierres(dias, cfgIn, fecha) {
    const c = limpiarConfig(cfgIn), out = [];
    for (const t of c.tinas) { const L = linea(dias, fecha, t.id); L.forEach((p, i) => { if (p.dia !== fecha) return; const k = tipoLavado(p, L[i + 1] ? L[i + 1].ini : null, c); if (k !== 'aclarado') out.push({ tina: t.id, lineas: t.lineas, tipo: k, id: p.id, n: p.n, fin: p.fin, lfin: p.lfin, lin: p.lineas, ultima: !L[i + 1] }) }) }
    return out;
  }
  /* qué revisar antes de llevarlo al Excel: error (no se copia), duda (leído de una foto y sin confirmar) u ojo */
  function revision(dias, cfgIn, fecha) {
    const c = limpiarConfig(cfgIn), d = dias[fecha] || limpiarDia(null, fecha), L = [], pon = (nivel, t) => L.push({ nivel, t }), ns = {};
    for (const p of d.prods) {
      const q = 'N.º ' + (p.n || '?') + (p.tina ? ' (' + nomTina(p.tina) + ')' : ''); if (p.ini == null && p.fin == null) continue;
      const falta = [[!p.n, 'el número'], [!p.tina, 'la tina'], [!p.prod, 'el producto'], [p.ini == null, 'el llenado'], [p.fin == null, 'el fin de moldeado'], [p.kg == null || !(p.kg > 0), 'los kilos'], [!p.mq, 'el maestro quesero']].filter(x => x[0]).map(x => x[1]);
      if (falta.length) pon('error', `${q}: falta ${falta.join(', ')}.`);
      if (listo(p) && (p.fin - p.ini < 120 || p.fin - p.ini > 400)) pon('ojo', `${q}: dura ${dur(p.fin - p.ini)}. Revisa las horas.`);
      for (const [k, v] of Object.entries(p.dudas || {})) if (p[k] != null && p[k] !== '') pon('duda', `${q}: confirma ${CAMPOS[k]}, ${typeof p[k] === 'number' ? hh(p[k]) : nomTina(p[k])}${v ? ' o ' + nomTina(v) : ''}.`);
      const k = p.prod + '|' + p.n; if (p.n && ns[k]) pon('error', `${q}: el número está repetido.`); ns[k] = 1;
    }
    for (const f of d.fallas) {
      const q = `Detención ${f.cod || '?'}${f.ini != null ? ' de las ' + hh(f.ini) : ''}`, falta = [[!f.tinas.length, 'la tina'], [f.ini == null, 'el inicio'], [f.fin == null, 'el término'], [!f.cod, 'el código'], [CON_EQUIPO.includes(f.cod) && !f.equipo, f.cod === 501 ? 'el tipo de lavado' : 'el equipo'], [f.cod === 606 && !f.detalle, 'el detalle'], [CON_PROGRAMA.includes(f.cod) && f.prog == null, 'el tiempo programado']].filter(x => x[0]).map(x => x[1]);
      if (falta.length) pon('error', `${q}: falta ${falta.join(', ')}.`); else if (f.fin <= f.ini) pon('error', `${q}: termina antes de empezar. Si pasa de las 24:00, anótala en dos días.`);
      for (const [k, v] of Object.entries(f.dudas || {})) if (f[k] != null) pon('duda', `${q}: confirma ${k === 'ini' ? 'el inicio' : 'el término'}, ${hh(f[k])}${v ? ' o ' + v : ''}.`);
      const op = c.equipos.filter(x => x.cod === f.cod).map(x => x.nombre); if (DE_LISTA.includes(f.cod) && f.equipo && op.length && !op.includes(f.equipo)) pon('error', `${q}: «${f.equipo}» no está en la lista del Excel. Elige ${op.join(' o ')}.`);
    }
    for (const g of generar(dias, c, fecha)) { for (const a of g.avisos) pon(/antes de que termine/.test(a) ? 'error' : 'ojo', nomTina(g.tina) + ': ' + a); for (const f of g.filas) if (f.revisar) pon('ojo', `${nomTina(g.tina)} ${hh(f.ini)}–${hFin(f.fin)}: ${f.revisar}`) }
    return L;
  }
  const dur = m => m >= 60 ? Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + (m % 60) + ' min' : '') : m + ' min';

  /* ---------- ingreso rápido ---------- */
  /* la fila que viene: tina siguiente en el orden, mismo producto y quesero, número correlativo del mes */
  function sugerir(dias, cfgIn, fecha) {
    const c = limpiarConfig(cfgIn), d = dias[fecha], antes = Object.keys(dias).filter(f => f < fecha).sort().reverse().map(f => dias[f]).find(x => x.prods.some(listo));
    const u = d && d.prods.length ? d.prods[d.prods.length - 1] : antes ? [...antes.prods].filter(listo).sort((a, b) => a.ini - b.ini).pop() : null;
    const T = c.tinas.map(t => t.id), prod = u && u.prod || (c.productos.length === 1 ? c.productos[0].cod : '');
    return { n: numeroDe(dias, fecha, prod), tina: u ? T[(T.indexOf(u.tina) + 1) % T.length] : T[0], prod, ini: null, fin: null, kg: kgDe(c, prod), mq: u ? u.mq : '', obs: '', lav: '', lfin: null, lineas: null };
  }
  const kgDe = (c, cod) => { const p = c.productos.find(x => x.cod === cod); return p && p.kg ? p.kg : null };
  function numeroDe(dias, fecha, prod, sin) {
    let n = 0; for (const [f, d] of Object.entries(dias)) if (f.slice(0, 7) === fecha.slice(0, 7) && f <= fecha) for (const p of d.prods) if (p.prod === prod && p.id !== sin && /^\d+$/.test(p.n)) n = Math.max(n, +p.n); return String(n + 1);
  }
  /* hora de llenado: la planilla sigue de corrido, así que una hora muy anterior a la fila de arriba es del día siguiente */
  const llenado = (m, arriba) => m == null ? null : m < DIA && arriba != null && arriba - m > DIA / 2 ? m + DIA : m;

  /* dos personas en el mismo día: se parte de lo guardado por la otra y se le pone encima lo que cambié yo */
  function fusionar(base, mio, otro) {
    const J = JSON.stringify, juntar = k => { const B = new Map(base[k].map(x => [x.id, x])), M = new Map(mio[k].map(x => [x.id, x])), O = new Map(otro[k].map(x => [x.id, x])), out = [];
      for (const x of otro[k]) { const b = B.get(x.id), m = M.get(x.id); if (b && !m) continue; out.push(m && b && J(m) !== J(b) ? Object.fromEntries(Object.keys(x).map(p => [p, J(m[p]) !== J(b[p]) ? m[p] : x[p]])) : x) }
      for (const x of mio[k]) if (!O.has(x.id) && !B.has(x.id)) out.push(x); return out };
    const mapa = k => { const r = { ...otro[k] }; for (const x of new Set([...Object.keys(base[k]), ...Object.keys(mio[k])])) if (J(base[k][x]) !== J(mio[k][x])) { if (mio[k][x] === undefined) delete r[x]; else r[x] = mio[k][x] } return r };
    return { fecha: mio.fecha, prods: juntar('prods'), fallas: juntar('fallas'), previo: mapa('previo'), ajustes: mapa('ajustes'), listo: '' };
  }

  /* ---------- salida al Excel ---------- */
  const paraExcel = d => d.prods.filter(listo).sort((a, b) => a.ini - b.ini), fCL = f => f.split('-').reverse().join('-');
  const tsv = (L, filas, cols) => { L = L.map(r => r.map(x => cut(x, 200)).join('\t')); while (L.length < filas) L.push('\t'.repeat(cols - 1)); return L.join('\r\n') };
  const enExcel = x => SIN_EQUIPO.includes(x.cod) && x.equipo ? { ...x, equipo: '', nota: [x.equipo, x.nota].filter(Boolean).join('. ') } : x;
  /* un solo bloque para la hoja «Kairoth» del Excel; fechas AAAAMMDD, horas en minutos y kilos en gramos: así no depende
     del idioma ni del calendario del libro. Las filas vacías del final borran lo que quedó de un día más largo. */
  function bloqueMacro(dias, cfgIn, fecha) {
    const c = limpiarConfig(cfgIn), f8 = f => f.replace(/-/g, ''), en = m => [f8(mas(fecha, Math.floor(m / DIA))), ((m % DIA) + DIA) % DIA], L = [['KAIROTH', 1, f8(fecha), c.planta, c.area]];
    for (const p of paraExcel(dias[fecha] || limpiarDia(null, fecha))) L.push(['P', p.n, p.tina, p.prod, ...en(p.ini), ...en(p.fin), Math.round((p.kg || 0) * 1000), p.mq, p.obs]);
    for (const g of generar(dias, c, fecha)) for (const x of g.filas.map(enExcel)) L.push(['D', g.tina, x.ini, x.fin, x.cod, x.equipo, x.detalle, x.nota, x.prog ?? '']);
    return tsv(L.map(r => [...r, ...Array(12).fill('')].slice(0, 12)), 200, 12);
  }
  /* lo que el Excel pide solo (api/v1.js): los días marcados «listo» desde una fecha, y cuáles faltan por revisar */
  function paraExcelDesde(dias, cfgIn, desde, max) {
    const F = Object.keys(dias).filter(f => f >= desde && !vacioDia(dias[f])).sort(), bien = f => !!dias[f].listo && !revision(dias, cfgIn, f).some(r => r.nivel !== 'ojo'), f8 = f => f.replace(/-/g, '');
    const listos = F.filter(bien), faltan = F.filter(f => !bien(f)), van = listos.slice(0, max || 31);
    return [['KAIROTH-DIAS', 1, van.length, faltan.length].join('\t'), ...faltan.map(f => 'X\t' + f8(f)), ...van.map(f => bloqueMacro(dias, cfgIn, f).split('\r\n').filter(l => l.trim()).join('\r\n'))].join('\r\n') + '\r\n';
  }
  /* sin macro: las celdas de las hojas de ingreso, en su orden */
  const bloqueProduccion = (dias, fecha) => tsv(paraExcel(dias[fecha] || limpiarDia(null, fecha)).map(p => [p.n, p.tina, p.prod, fCL(mas(fecha, Math.floor(p.ini / DIA))), hh(p.ini), fCL(mas(fecha, Math.floor(p.fin / DIA))), hh(p.fin), String(p.kg ?? '').replace('.', ','), p.mq, p.obs]), 35, 10);
  function bloquesIngreso(dias, cfgIn, fecha, tina) {
    const F = (generar(dias, cfgIn, fecha).find(g => g.tina === tina) || { filas: [] }).filas.map(enExcel);
    return { n: F.length, horas: tsv(F.map(x => [hh(x.ini), hFin(x.fin), x.cod]), 35, 3), detalle: tsv(F.map(x => [x.equipo, x.detalle, x.prog == null ? '' : hh(x.prog), '', '', x.nota]), 35, 6) };
  }

  const api = { DIA, PRE, LAVADOS, limpiarConfig, vacia, nomTina, hora, hh, hFin, despues, limpiarDia, vacioDia, diasDe, tipoLavado, generar, cierres, revision, sugerir, kgDe, numeroDe, llenado, fusionar, paraExcelDesde, bloqueMacro, bloqueProduccion, bloquesIngreso, dur, mas, listo, aEspera, CON_PROGRAMA };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.Detenciones = api;
})(typeof window === 'undefined' ? globalThis : window);

/* ---------- pantalla #detenciones (solo en el navegador) ---------- */
(function () {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const A = () => window.APP, D = () => window.Detenciones, h = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const el = id => document.getElementById(id), copia = x => JSON.parse(JSON.stringify(x)), igual = (x, y) => JSON.stringify(x) === JSON.stringify(y), nuevoId = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  const conf = () => A().S().config || {}, cfg = () => D().limpiarConfig(conf().detenciones);
  /* el día que se está anotando vive aquí mientras se escribe; «base» es lo último guardado, para juntar los cambios de otra persona */
  const E = { fecha: '', d: null, base: null, sucio: false, guardando: null, espera: null, fotos: [], leyendo: '', avisos: [], antes: null };
  const MEMO = { k: null, v: {} };
  function guardados() { const c = conf(), k = Object.keys(c).filter(x => x.startsWith(D().PRE)).map(x => c[x]); if (!MEMO.k || k.length !== MEMO.k.length || k.some((x, i) => x !== MEMO.k[i])) { MEMO.k = k; MEMO.v = D().diasDe(c) } return MEMO.v }
  const dias = () => ({ ...guardados(), [E.fecha]: E.d });
  /* se abre en el primer día sin anotar después del último; nunca más allá de ayer (el día se pasa cuando terminó) */
  function diaInicial() { const ayer = D().mas(A().today(), -1), G = guardados(), u = Object.keys(G).filter(f => !D().vacioDia(G[f])).sort().pop(); return u && u < ayer ? D().mas(u, 1) : ayer }
  function cargar(f) { if (E.fecha === f && E.d && E.sucio) return; const g = guardados()[f] || D().limpiarDia(null, f); if (E.fecha !== f || !E.d || !igual(E.base, g)) { E.d = copia(g); E.base = copia(g) } E.fecha = f; E.sucio = false }

  /* ---------- guardar solo ---------- */
  function cambio(sigueListo) { if (!sigueListo && E.d.listo) { E.d.listo = ''; pintarBarra() } E.sucio = true; estado('Guardando…'); clearTimeout(E.espera); E.espera = setTimeout(guardar, 700) }
  function guardar() { clearTimeout(E.espera); if (E.guardando) return E.guardando.then(() => E.sucio ? guardar() : true); if (!E.sucio) return Promise.resolve(true); E.guardando = enviar().finally(() => { E.guardando = null }); return E.guardando }
  async function enviar() {
    const a = A(), f = E.fecha, ruta = 'config/' + D().PRE + f;
    for (let i = 0; i < 3; i++) {
      const c = copia(E.d), r = await a.write(ruta, { ...c, ts: new Date().toISOString(), por: a.yo ? a.yo() : '' }, false, { base: a.db && a.db.ver ? a.db.ver(ruta) : 0, onConflict: () => 'otra' });
      if (r === true) { E.base = c; E.sucio = !igual(E.d, c); if (E.sucio) cambio(); else estado('Guardado'); return true }
      if (r !== 'otra' || !a.db.comprobar || !await a.db.comprobar()) break;
      const otro = guardados()[f] || D().limpiarDia(null, f); E.d = D().fusionar(E.base, E.d, otro); E.base = copia(otro); a.toast('Otra persona estaba anotando este día: se juntaron los dos cambios.'); a.render();
    }
    estado('Sin guardar'); return false;
  }
  const estado = t => { const x = el('dtest'); if (x) x.textContent = t };
  window.addEventListener('beforeunload', e => { if (E.sucio) { guardar(); e.preventDefault() } });

  /* ---------- pantalla ---------- */
  const dis = () => A().canW ? '' : 'disabled';
  const opc = (L, v, vacio) => `${vacio != null ? `<option value="">${h(vacio)}</option>` : ''}${v && !L.some(x => String(x[0]) === String(v)) ? `<option selected>${h(v)}</option>` : ''}${L.map(([k, t]) => `<option value="${h(k)}" ${String(k) === String(v) ? 'selected' : ''}>${h(t)}</option>`).join('')}`;
  const inHora = (id, k, v, et, extra) => `<input id="${id}" class="dthora" data-dt="${k}" ${extra || ''} value="${h(v == null ? '' : D().hh(v))}" inputmode="numeric" autocomplete="off" maxlength="5" placeholder="0000" aria-label="${h(et)}" ${dis()}>`;
  /* un dato leído de una foto con dudas: se confirma, o se cambia por la otra lectura */
  function duda(x, k, tipo) {
    const v = (x.dudas || {})[k]; if (v === undefined || x[k] == null || x[k] === '') return '';
    const at = `data-id="${h(x.id)}" data-f="${k}" data-t="${tipo}" ${dis()}`, val = typeof x[k] === 'number' ? D().hh(x[k]) : D().nomTina(x[k]), otro = D().nomTina(v);
    return `<span class="dtdu" data-du="${h(x.id)}-${k}"><button type="button" data-dt="dusi" ${at} aria-label="Confirmar ${h(val)}">✓ ${h(val)}</button>${v ? `<button type="button" data-dt="duno" ${at} aria-label="Cambiar a ${h(otro)}">${h(otro)}</button>` : ''}</span>`;
  }
  const fechaLarga = f => new Date(f + 'T12:00:00Z').toLocaleDateString(window.Region ? Region.idioma() : 'es-CL', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

  /* lo que viene después de cada producción, dicho corto */
  function sigue(p) {
    if (!D().listo(p)) return ''; const L = (D().generar(dias(), cfg(), E.fecha).find(g => g.tina === p.tina) || { filas: [] }).filas.filter(x => !x.falla), i = L.findIndex(x => x.ini === p.fin); if (i < 0) return p.fin >= D().DIA ? 'Sigue al otro día' : '';
    const s = L[i + 1], w = L[i], m = x => D().dur(x.fin - x.ini); return `${w.equipo || w.cod} ${m(w)}${s && s.ini === w.fin && !s.equipo ? ` · espera ${m(s)}` : ''}`;
  }
  function filaProd(p, i) {
    const c = cfg(), q = `N.º ${p.n || i + 1}`, at = `data-id="${h(p.id)}"`;
    return `<tr data-fila="${h(p.id)}"><td data-l="N.º"><input id="dtn-${h(p.id)}" data-dt="p" data-f="n" ${at} value="${h(p.n)}" inputmode="numeric" class="dtn" aria-label="Número de la fila ${i + 1}" ${dis()}>${duda(p, 'n', 'p')}</td>
     <td data-l="Tina"><select data-dt="p" data-f="tina" ${at} aria-label="Tina, ${h(q)}" ${dis()}>${opc(c.tinas.map(t => [t.id, D().nomTina(t.id)]), p.tina, '—')}</select>${duda(p, 'tina', 'p')}</td>
     <td data-l="Llenado">${inHora('dtini-' + p.id, 'p', p.ini, 'Hora de llenado, ' + q, `data-f="ini" ${at}`)}${duda(p, 'ini', 'p')}</td><td data-l="Fin de moldeado">${inHora('dtfin-' + p.id, 'p', p.fin, 'Fin de moldeado, ' + q, `data-f="fin" ${at}`)}${duda(p, 'fin', 'p')}</td>
     <td data-l="Producto" class="dtpr"><select data-dt="p" data-f="prod" ${at} aria-label="Producto, ${h(q)}" ${dis()}>${opc(c.productos.map(x => [x.cod, x.nombre || x.cod]), p.prod, '—')}</select>${duda(p, 'prod', 'p')}</td>
     <td data-l="Kilos"><input data-dt="p" data-f="kg" ${at} value="${h(p.kg ?? '')}" inputmode="decimal" class="dtkg" id="dtkg-${h(p.id)}" aria-label="Kilos, ${h(q)}" ${dis()}></td>
     <td data-l="Quesero"><input data-dt="p" data-f="mq" ${at} value="${h(p.mq)}" list="dtmq" class="dtmq" autocomplete="off" aria-label="Maestro quesero, ${h(q)}" ${dis()}>${duda(p, 'mq', 'p')}</td>
     <td data-l="Después" class="dtlav"><select data-dt="p" data-f="lav" ${at} aria-label="Lavado después de la ${h(q)}" ${dis()}>${opc([['aclarado', 'Aclarado'], ['tina', 'CIP de tina'], ['final', 'CIP final diario'], ['semana', 'CIP final de semana']], p.lav, 'Lavado automático')}</select><span class="sm mut" id="dts-${h(p.id)}">${h(sigue(p))}</span></td>
     <td class="dtx">${A().canW ? `<button class="x sm" data-dt="pdel" ${at} aria-label="Quitar la ${h(q)}">✕</button>` : ''}</td></tr>`;
  }
  function tFotos() {
    if (!A().canW) return ''; const F = E.fotos, hoja = { produccion: 'Producciones', ficha: 'Ficha de una tina', cip: 'Aseos CIP', fallas: 'Fallas', otra: 'No reconocida' };
    return `<section class="card dtfo" aria-busy="${!!E.leyendo}"><h2 style="margin-top:0">Leer de las planillas</h2><p class="sm mut">Sube la foto de producciones diarias (o las fichas de cada tina), la de aseos CIP y la de fallas si hubo. Las horas se anotan solas y las dudosas quedan en amarillo para que las confirmes.</p>
     <div class="row"><button class="${E.d.prods.length ? '' : 'p'}" data-dt="foto" ${E.leyendo ? 'disabled' : ''}>${E.leyendo ? h(E.leyendo) : 'Subir fotos'}</button><input type="file" id="dtfotos" accept="image/*" multiple hidden>${E.antes ? '<button data-dt="deshacer">Deshacer la lectura</button>' : ''}</div>
     <p class="sm mut" role="status" id="dtfoto-est">${h(E.leyendo)}</p>${E.avisos.length ? `<ul class="pdrev">${E.avisos.map(t => `<li class="pdr-ojo">${h(t)}</li>`).join('')}</ul>` : ''}
     ${F.length ? `<div class="dtfs">${F.map((f, i) => `<details data-dtd="foto" data-i="${i}" ${f.abierta ? 'open' : ''}><summary>${h(f.error ? 'No se leyó: ' + f.error : (hoja[f.hoja] || 'Foto ' + (i + 1)))}</summary><button type="button" class="dtfz" data-dt="zoom" data-i="${i}" aria-label="Acercar o alejar la foto"><img src="${f.url}" alt="Foto de la planilla ${i + 1}" class="${f.zoom ? 'z' : ''}"></button></details>`).join('')}</div>` : ''}
     <p class="sm mut">Las lee la IA de Google (Gemini). En su plan gratuito, Google puede usar lo enviado para mejorar sus productos. Kairoth no guarda las fotos.</p></section>`;
  }
  function tProds() {
    return `<section class="card"><h2 style="margin-top:0">Producciones</h2>${A().canW ? '<p class="sm mut">Escribe solo las horas, con cuatro números y sin dos puntos (0735). El cursor pasa solo a la siguiente y lo demás se completa.</p>' : ''}
     ${E.d.prods.length ? `<div class="tw"><table class="cqt dtt"><caption class="sr">Producciones del día</caption><thead><tr>${['N.º', 'Tina', 'Llenado', 'Fin de moldeado', 'Producto', 'Kilos', 'Quesero', 'Después', ''].map(t => `<th scope="col">${t || '<span class="sr">Quitar</span>'}</th>`).join('')}</tr></thead><tbody>${E.d.prods.map(filaProd).join('')}</tbody></table></div>` : ''}
     <datalist id="dtmq">${cfg().queseros.map(x => `<option value="${h(x)}">`).join('')}</datalist>${A().canW ? `<p style="margin:12px 0 0"><button data-dt="padd" id="dtadd" class="${E.d.prods.length ? '' : 'p'}">+ ${E.d.prods.length ? 'Otra producción' : 'Anotar la primera producción'}</button></p>` : ''}</section>`;
  }
  function tCierres() {
    const L = D().cierres(dias(), cfg(), E.fecha), sin = D().generar(dias(), cfg(), E.fecha).filter(g => g.falta || E.d.previo[g.tina] && !linAnterior(g.tina)), c = cfg(); if (!L.length && !sin.length) return '';
    const campo = (et, inp, du) => `<div class="dtca"><label><span>${et}</span>${inp}</label>${du || ''}</div>`;
    return `<section class="card"><h2 style="margin-top:0">Término del CIP</h2><p class="sm mut">Está en el registro de aseos. Sin ese dato se usa el tiempo habitual.</p>
     ${sin.map(g => { const v = E.d.previo[g.tina] || {}, t = c.tinas.find(x => x.id === g.tina), x = k => v[k] == null ? null : v[k], at = f => `data-f="${f}" data-id="${h(g.tina)}"`; return `<div class="dtc"><b>${h(D().nomTina(g.tina))} <span class="sm mut">cierre del día anterior</span></b>${campo('Fin de moldeado', inHora('dtv-fin-' + g.tina, 'v', x('fin'), 'Fin de moldeado del día anterior, ' + D().nomTina(g.tina), at('fin')))}${campo('Término del CIP', inHora('dtv-lfin-' + g.tina, 'v', x('lfin'), 'Término del CIP del día anterior, ' + D().nomTina(g.tina), at('lfin')))}${t && t.lineas ? campo('Término de líneas', inHora('dtv-lineas-' + g.tina, 'v', x('lineas'), 'Término del lavado de líneas del día anterior', at('lineas'))) : ''}</div>` }).join('')}
     ${L.map(x => { const at = f => `data-f="${f}" data-id="${h(x.id)}"`, q = D().nomTina(x.tina) + ', N.º ' + x.n, y = E.d.prods.find(z => z.id === x.id) || {}; return `<div class="dtc"><b>${h(D().nomTina(x.tina))} <span class="sm mut">N.º ${h(x.n)}, terminó ${h(D().hh(x.fin))}</span></b>${campo('Término del CIP', inHora('dtl-lfin-' + x.id, 'l', x.lfin, 'Término del CIP, ' + q, at('lfin')), duda(y, 'lfin', 'p'))}${x.lineas ? campo('Término de líneas', inHora('dtl-lineas-' + x.id, 'l', x.lin, 'Término del lavado de líneas, ' + q, at('lineas')), duda(y, 'lineas', 'p')) : ''}</div>` }).join('')}</section>`;
  }
  /* hay producción de esa tina en un día anterior guardado: entonces el cierre se anota allá */
  const linAnterior = tina => Object.entries(guardados()).some(([f, d]) => f < E.fecha && D().mas(f, 20) >= E.fecha && d.prods.some(p => p.tina === tina && D().listo(p)));
  function tFallas() {
    const c = cfg(), w = A().canW;
    return `<section class="card"><h2 style="margin-top:0">Fallas y otras detenciones</h2>${E.d.fallas.length ? '' : `<p class="sm mut">Solo si hubo: falla de máquina, cambio de formato, inicio de producción…</p>`}
     ${E.d.fallas.map((f, i) => { const at = k => `data-dt="f" data-f="${k}" data-id="${h(f.id)}"`, eq = c.equipos.filter(x => x.cod === f.cod), det = (eq.find(x => x.nombre === f.equipo) || {}).detalles || [], q = `detención ${i + 1}`;
      return `<div class="dtf"><fieldset><legend>Tina que detuvo</legend>${c.tinas.map(t => `<label class="ck"><input type="checkbox" data-dt="ft" data-id="${h(f.id)}" data-t="${h(t.id)}" ${f.tinas.includes(t.id) ? 'checked' : ''} ${dis()}> ${h(D().nomTina(t.id))}</label>`).join('')}</fieldset>
       <div class="dtca"><label><span>Inicio</span>${inHora('dtf-ini-' + f.id, 'f', f.ini, 'Inicio, ' + q, `data-f="ini" data-id="${h(f.id)}"`)}</label>${duda(f, 'ini', 'f')}</div><div class="dtca"><label><span>Término</span>${inHora('dtf-fin-' + f.id, 'f', f.fin, 'Término, ' + q, `data-f="fin" data-id="${h(f.id)}"`)}</label>${duda(f, 'fin', 'f')}</div>
       <label class="dtg"><span>Código</span><select ${at('cod')} ${dis()}>${opc(c.codigos.map(x => [x.cod, x.cod + ' ' + x.nombre]), f.cod, 'Elegir')}</select></label>
       <label class="dtg"><span>Equipo o tipo</span><input ${at('equipo')} value="${h(f.equipo)}" list="dte-${h(f.id)}" autocomplete="off" ${dis()}></label><datalist id="dte-${h(f.id)}">${eq.map(x => `<option value="${h(x.nombre)}">`).join('')}</datalist>
       <label class="dtg"><span>Detalle</span><input ${at('detalle')} value="${h(f.detalle)}" list="dtd-${h(f.id)}" autocomplete="off" ${dis()}></label><datalist id="dtd-${h(f.id)}">${det.map(x => `<option value="${h(x)}">`).join('')}</datalist>
       ${D().CON_PROGRAMA.includes(f.cod) ? `<label><span>Programado (min)</span><input ${at('prog')} value="${h(f.prog ?? '')}" inputmode="numeric" ${dis()}></label>` : ''}<label class="dtg"><span>Comentario</span><input ${at('nota')} value="${h(f.nota)}" ${dis()}></label>
       ${w ? `<button class="x sm" data-dt="fdel" data-id="${h(f.id)}" aria-label="Quitar la ${h(q)}">Quitar</button>` : ''}</div>` }).join('')}
     ${w ? '<p style="margin:12px 0 0"><button data-dt="fadd">+ Agregar detención</button></p>' : ''}</section>`;
  }
  function barra(n, er) {
    const l = E.d.listo, abierto = E.fecha >= A().today(); return `<div><b>${n} detenciones</b> <span class="sm mut">${E.d.prods.filter(D().listo).length} producciones${er ? ` · por revisar: ${er}` : ''}</span></div><div class="row"><button data-dt="cp" data-q="macro">Copiar para Excel</button>${A().canW ? `<button class="${l ? '' : 'p'}" data-dt="listo" aria-pressed="${!!l}" ${abierto ? 'disabled title="El día se cierra cuando terminó"' : ''}>${l ? '✓ Listo para el Excel' : 'Dejar listo para el Excel'}</button>` : ''}</div>`;
  }
  const pendientes = () => D().revision(dias(), cfg(), E.fecha).filter(r => r.nivel !== 'ojo').length;
  const pintarBarra = () => { const b = el('dtbar'); if (b) b.innerHTML = barra(D().generar(dias(), cfg(), E.fecha).reduce((s, g) => s + g.filas.length, 0), pendientes()) };
  function tResultado() {
    const c = cfg(), G = D().generar(dias(), c, E.fecha), R = D().revision(dias(), c, E.fecha), er = R.filter(r => r.nivel !== 'ojo'), n = G.reduce((s, g) => s + g.filas.length, 0), nom = cod => (c.codigos.find(x => x.cod === cod) || {}).nombre || '';
    if (!E.d.prods.some(D().listo) && !n) return '';
    return `${R.length ? `<section class="card" id="dtrev" tabindex="-1"><h2 style="margin-top:0">${R.some(r => r.nivel === 'error') ? 'Falta corregir' : er.length ? 'Falta confirmar' : 'Para revisar'}</h2><ul class="pdrev">${['error', 'duda', 'ojo'].flatMap(k => R.filter(r => r.nivel === k)).map(r => `<li class="pdr-${r.nivel}">${h(r.t)}</li>`).join('')}</ul></section>` : ''}
     <section class="card"><h2 style="margin-top:0">Planilla de detenciones</h2><div class="dtp">${G.map(g => `<div><h3>${h(D().nomTina(g.tina))}</h3>${g.filas.length ? `<table class="cqt"><thead><tr><th scope="col">Inicio</th><th scope="col">Término</th><th scope="col">Código</th><th scope="col">Descripción</th></tr></thead><tbody>${g.filas.map(x => `<tr class="${x.revisar ? 'dtoj' : ''}"><td>${D().hh(x.ini)}</td><td>${D().hFin(x.fin)}</td><td>${A().canW && !x.falla && x.cod !== 501 ? `<select data-dt="aj" data-id="${h(x.clave)}" aria-label="Código de las ${D().hh(x.ini)}, ${h(D().nomTina(g.tina))}">${opc(D().aEspera(c).map(y => [y.cod, y.cod]), x.cod)}</select>` : x.cod}</td><td>${h(x.equipo || nom(x.cod))}${x.detalle ? ` <span class="sm mut">${h(x.detalle)}</span>` : ''}</td></tr>`).join('')}</tbody></table>` : '<p class="sm mut">Sin detenciones.</p>'}</div>`).join('')}</div>
     <p style="margin:12px 0"><button data-dt="imp">Imprimir planilla</button></p><details class="pdvie" data-dtd="partes" ${E.partes ? 'open' : ''}><summary>Pegar sin la macro</summary><p class="sm mut">Copia cada parte y pégala en la celda que dice el botón, en este orden. Antes elige la fecha, el área y la línea en esa hoja.</p>
      <div class="row"><button data-dt="cp" data-q="prod">Producción → C12</button></div>${G.filter(g => g.filas.length).map(g => `<div class="row" style="margin-top:8px"><b>${h(D().nomTina(g.tina))}</b><button data-dt="cp" data-q="horas" data-id="${h(g.tina)}">Ingreso Datos → C12</button><button data-dt="cp" data-q="detalle" data-id="${h(g.tina)}">Ingreso Datos → H12</button></div>`).join('')}</details></section>
     <div class="pdbar dtbar" id="dtbar">${barra(n, er.length)}</div>`;
  }
  function vista(q) {
    const c = cfg(), falta = D().vacia(c), tab = (q && q.get('ver')) || (falta ? 'config' : 'dia');
    const cab = `<div class="pgh"><h1>Detenciones</h1></div><p class="mut">Con las horas de cada producción sale la planilla de detenciones, lista para pegar en el Excel.</p>
     <div class="seg" role="tablist">${[['dia', 'Día'], ['config', 'Configuración']].map(([k, t]) => `<a class="btn sm${k === tab ? ' on' : ''}" role="tab" aria-selected="${k === tab}" href="#detenciones${k === 'dia' ? '' : '?ver=' + k}">${t}</a>`).join('')}</div>`;
    if (tab === 'config') return `${cab}<div class="pdv">${falta ? '<p class="rec" role="note">Aún no hay configuración. Importa el archivo .json de tu planta o escribe los productos a mano.</p>' : ''}${tConfig(c)}</div>`;
    if (falta) return `${cab}<div class="pdv"><p class="rec" role="note">Primero configura los productos (o importa la configuración).</p></div>`;
    cargar(E.fecha || diaInicial()); const hoy = A().today();
    return `${cab}<div class="pdv"><div class="row dtdia"><button data-dt="ir" data-n="-1" aria-label="Día anterior">‹</button><input type="date" id="dtfecha" data-dt="fecha" value="${h(E.fecha)}" max="${h(hoy)}" aria-label="Día"><button data-dt="ir" data-n="1" aria-label="Día siguiente" ${E.fecha >= hoy ? 'disabled' : ''}>›</button><b>${h(fechaLarga(E.fecha))}</b><span class="sm mut" id="dtest" role="status">${E.sucio ? 'Guardando…' : guardados()[E.fecha] ? 'Guardado' : ''}</span></div>
     ${tFotos()}${tProds()}<div id="dtcie">${tCierres()}</div>${tFallas()}<div id="dtres">${tResultado()}</div></div>`;
  }
  /* tras cada dato se redibuja solo lo calculado: el cursor y lo que se está escribiendo no se tocan */
  function refrescar() {
    for (const p of E.d.prods) { const x = el('dts-' + p.id); if (x) x.textContent = sigue(p) }
    const c = el('dtcie'), r = el('dtres'), a = document.activeElement; if (c && !c.contains(a)) c.innerHTML = tCierres();
    if (r) { const id = r.contains(a) && a.dataset.dt === 'aj' ? a.dataset.id : null; r.innerHTML = tResultado(); if (id) { const s = [...r.querySelectorAll('[data-dt=aj]')].find(x => x.dataset.id === id); if (s) s.focus({ preventScroll: true }) } }
  }

  /* ---------- configuración ---------- */
  const LISTAS = {
    tinas: { t: 'Tinas', ej: 'Tina_1; 60', ayuda: 'Una por línea: nombre como va en el Excel; minutos habituales del CIP final. Agrega «; líneas» a la que además espera el lavado de líneas.', de: x => [x.id, x.cip, ...(x.lineas ? ['líneas'] : [])], a: r => ({ id: r[0], cip: r[1] === '' ? 60 : r[1], lineas: /^l[ií]neas?$/i.test(r[2] || '') }) },
    productos: { t: 'Productos', ej: 'CODIGO; Nombre; 1000', ayuda: 'Código del Excel; nombre; kilos que se proponen por tina.', de: x => [x.cod, x.nombre, x.kg || ''], a: r => ({ cod: r[0], nombre: r[1], kg: r[2] }) },
    queseros: { t: 'Maestros queseros', ej: 'AB', ayuda: 'Uno por línea, como van en el Excel.', de: x => [x], a: r => r[0] },
    codigos: { t: 'Códigos de detención', ej: '606; Falla de máquina', ayuda: 'Código; nombre.', de: x => [x.cod, x.nombre], a: r => ({ cod: r[0], nombre: r[1] }) },
    equipos: { t: 'Equipos y detalles por código', ej: '606; Prensa; Sensor, Motor', ayuda: 'Código; equipo; detalles separados por coma.', de: x => [x.cod, x.nombre, x.detalles.join(', ')], a: r => ({ cod: r[0], nombre: r[1], detalles: String(r[2] || '').split(',') }) }
  };
  function tConfig(c) {
    const w = dis(), n = (k, t) => `<label>${t}<input id="dtc-${k}" value="${h(c[k])}" ${typeof c[k] === 'number' ? 'type="number" min="0" max="1440"' : ''} ${w}></label>`;
    return `<section class="card"><h2 style="margin-top:0">Excel de la planta</h2><div class="pdgrid">${n('planta', 'Planta')}${n('area', 'Área')}${n('documento', 'Código del registro (para imprimir)')}</div></section>
     <section class="card"><h2 style="margin-top:0">Tiempos (minutos)</h2><div class="pdgrid">${n('aclarado', 'Aclarado')}${n('umbral', 'Hueco máximo con aclarado')}${n('sinPrograma', 'Desde cuánto va 302')}${n('previo', '507 antes de partir, si hubo 302')}</div></section>
     ${Object.entries(LISTAS).map(([k, L]) => `<section class="card"><h2 style="margin-top:0"><label for="dtc-${k}">${L.t}</label></h2><p class="sm mut">${L.ayuda}</p><textarea id="dtc-${k}" rows="${Math.min(12, Math.max(3, c[k].length + 1))}" placeholder="${h(L.ej)}" spellcheck="false" ${w}>${h(c[k].map(x => L.de(x).join('; ')).join('\n'))}</textarea></section>`).join('')}
     <div class="row">${w ? '' : '<button class="p" data-dt="cguardar">Guardar configuración</button><button data-dt="cimp">Importar</button><input type="file" id="dtcimp" accept=".json,application/json" hidden>'}<button data-dt="cexp">Exportar</button></div>`;
  }
  function leerConfig() {
    const c = {}, v = k => (el('dtc-' + k) || {}).value || ''; for (const k of ['planta', 'area', 'documento', 'aclarado', 'umbral', 'sinPrograma', 'previo']) c[k] = v(k);
    for (const [k, L] of Object.entries(LISTAS)) c[k] = v(k).split('\n').map(x => x.split(/[;\t]/).map(y => y.trim())).filter(r => r[0]).map(L.a); return D().limpiarConfig(c);
  }
  async function guardarCfg(c, msg) { const a = A(); if (D().vacia(c)) { a.toast('Agrega al menos un producto'); return false } const ok = await a.write('config/detenciones', c, false); if (ok) { a.toast(msg); a.render() } return ok }

  /* ---------- salida ---------- */
  async function copiar(texto, msg) {
    const a = A(); try { await navigator.clipboard.writeText(texto); a.toast(msg) }
    catch (e) { a.modal('Copiar', `<p class="sm mut">Este navegador no dejó copiar solo. Selecciónalo todo y cópialo.</p><textarea id="dtcop" rows="10" readonly>${h(texto)}</textarea>`); const t = el('dtcop'); if (t) { t.focus(); t.select() } }
  }
  function imprimir() {
    const a = A(), c = cfg(), G = D().generar(dias(), c, E.fecha), m = Math.max(16, ...G.map(g => g.filas.length)), nom = cod => (c.codigos.find(x => x.cod === cod) || {}).nombre || '', emp = (conf().empresa || {}).nombre || '';
    const html = `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Detenciones ${h(E.fecha)}</title><style>@page{size:landscape;margin:10mm}body{font:11px/1.3 Arial,sans-serif;color:#111;margin:0;padding:12px}h1{font-size:17px;margin:0;text-align:center}.c{display:flex;justify-content:space-between;align-items:center;border:1px solid #111;padding:8px;margin-bottom:8px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #111;padding:3px 5px;height:16px;text-align:left}th{background:#e6e6e6;text-align:center}.bar{margin-bottom:10px}@media print{.bar{display:none}body{padding:0}}</style></head><body>
     <div class="bar"><button id="pr">Imprimir o guardar como PDF</button></div><div class="c"><b>${h(emp)}</b><h1>Registro de detenciones diarias</h1><span>${h(c.documento)}</span></div><p><b>Fecha:</b> ${h(E.fecha.split('-').reverse().join('-'))}</p>
     <table><thead><tr>${G.map(g => `<th colspan="4">${h(D().nomTina(g.tina).toUpperCase())}</th>`).join('')}</tr><tr>${G.map(() => '<th>Hora inicio</th><th>Hora término</th><th>Código</th><th>Descripción</th>').join('')}</tr></thead><tbody>${Array.from({ length: m }, (_, i) => `<tr>${G.map(g => { const x = g.filas[i]; return x ? `<td>${D().hh(x.ini)}</td><td>${D().hFin(x.fin)}</td><td>${x.cod}</td><td>${h([x.equipo || nom(x.cod), x.detalle].filter(Boolean).join(' · '))}</td>` : '<td></td><td></td><td></td><td></td>' }).join('')}</tr>`).join('')}</tbody></table></body></html>`;
    const w = window.open('', '_blank'); if (w) { w.document.open(); w.document.write(html); w.document.close(); const b = w.document.getElementById('pr'); if (b) b.addEventListener('click', () => w.print()); w.focus() }
    else if (a.dl) a.dl.save({ filename: 'Detenciones_' + E.fecha + '.html', data: html });
  }

  /* ---------- eventos ---------- */
  const prod = id => E.d.prods.find(p => p.id === id), falla = id => E.d.fallas.find(f => f.id === id), activa = () => A() && E.d && A().cur() === 'detenciones';
  function agregar() { const p = { id: nuevoId('p'), ...D().sugerir(dias(), cfg(), E.fecha) }; E.d.prods.push(p); A().render(); const x = el('dtini-' + p.id); if (x) x.focus(); return p }
  /* deja la hora escrita en su lugar. Devuelve false si no se entiende */
  function sinDuda(id, f) { const x = prod(id) || falla(id); if (!x || !x.dudas || !(f in x.dudas)) return false; delete x.dudas[f]; const s = document.querySelector(`[data-du="${id}-${f}"]`); if (s) s.remove(); return true }
  function ponerHora(t) {
    const { dt, f, id } = t.dataset, txt = t.value.trim(), m = D().hora(txt), mal = txt !== '' && m == null; t.toggleAttribute('aria-invalid', mal); if (mal) return false; let v = m; if (dt !== 'v' && sinDuda(id, f)) { cambio(); refrescar() }
    if (dt === 'p') { const p = prod(id); if (!p) return true; const i = E.d.prods.indexOf(p); if (f === 'ini') { v = D().llenado(m, (E.d.prods.slice(0, i).reverse().find(x => x.ini != null) || {}).ini); if (p.ini !== v && p.fin != null && v != null) p.fin = D().despues(p.fin % D().DIA, v) } else v = D().despues(m, p.ini); if (p[f] === v) return true; p[f] = v; if (f === 'fin' && p.lfin != null && v != null) p.lfin = D().despues(p.lfin % D().DIA, v) }
    else if (dt === 'l') { const p = prod(id); if (!p) return true; v = D().despues(m, p.fin); if (p[f] === v) return true; p[f] = v }
    else if (dt === 'v') { const y = E.d.previo[id] = E.d.previo[id] || { fin: null, lfin: null, lineas: null }; if (m != null) v = f === 'fin' ? (m % D().DIA >= 720 ? m % D().DIA - D().DIA : m % D().DIA) : D().despues(m % D().DIA - D().DIA, y.fin ?? -D().DIA); if (y[f] === v) return true; y[f] = v }
    else { const x = falla(id); if (!x) return true; v = f === 'fin' && m === 0 && txt ? D().DIA : m; if (x[f] === v) return true; x[f] = v }
    cambio(); refrescar(); return true;
  }
  /* pasa a la hora que sigue: fin de moldeado, y después el llenado de la fila de abajo (que se crea si no existe) */
  function avanzar(t, forzar) {
    const { dt, f, id } = t.dataset; t.value = D().hh(D().hora(t.value)); let x = null;
    if (dt === 'p' && f === 'ini') x = el('dtfin-' + id); else if (dt === 'p') { const n = E.d.prods[E.d.prods.indexOf(prod(id)) + 1]; if (n) x = el('dtini-' + n.id); else { agregar(); return } }
    else { const L = [...document.querySelectorAll('#main .dthora[data-dt="' + dt + '"]')]; x = L[L.indexOf(t) + 1] }
    if (x && (forzar || !x.value)) { x.focus(); x.select() }
  }
  document.addEventListener('input', e => { const t = e.target; if (!activa() || !t.classList || !t.classList.contains('dthora')) return; if (/^\d{4}$/.test(t.value.trim()) && ponerHora(t)) avanzar(t) });
  document.addEventListener('keydown', e => { const t = e.target; if (e.key !== 'Enter' || !activa() || !t.classList || !t.classList.contains('dthora')) return; e.preventDefault(); if (t.value.trim() && ponerHora(t)) avanzar(t, true) });
  /* ---------- fotos de las planillas ---------- */
  async function reducir(origen, giro) {
    const b = await createImageBitmap(origen, { imageOrientation: 'from-image' }), k = Math.min(1, 2200 / Math.max(b.width, b.height)), w = Math.round(b.width * k), al = Math.round(b.height * k), v = document.createElement('canvas'), gira = giro === 90 || giro === 270;
    v.width = gira ? al : w; v.height = gira ? w : al; const x = v.getContext('2d'); x.translate(v.width / 2, v.height / 2); x.rotate((giro || 0) * Math.PI / 180); x.drawImage(b, -w / 2, -al / 2, w, al); b.close();
    for (const q of [.86, .7, .5]) { const f = await new Promise(ok => v.toBlob(ok, 'image/jpeg', q)); if (f && f.size < 2.9e6) return f } throw new Error('la foto es muy pesada');
  }
  const base64 = f => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = () => no(new Error('no se pudo abrir la foto')); r.readAsDataURL(f) });
  async function pedirLectura(foto, segunda) {
    const c = cfg(), pistas = { productos: c.productos.map(x => x.cod), queseros: c.queseros, equipos: c.equipos.filter(x => x.cod === 606).map(x => x.nombre) };
    const r = await fetch('/api/asistente', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ planilla: { mime: 'image/jpeg', datos: await base64(foto) }, segunda, pistas }) });
    const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'no hubo respuesta'); return j;
  }
  async function leerFoto(f) {
    try {
      let img = await reducir(f.archivo), l = await pedirLectura(img, false), l2 = null;
      for (let i = 0; l.giro && i < 2; i++) { img = await reducir(img, l.giro); l = await pedirLectura(img, false) } // una hoja de lado se lee peor: se endereza y se lee otra vez (dos intentos, por si la giró al revés)
      URL.revokeObjectURL(f.url); f.url = URL.createObjectURL(img); if (l.hoja !== 'otra') try { l2 = await pedirLectura(img, true) } catch (e) { f.una = true }
      f.lectura = window.Planillas.combinar(l, l2); f.hoja = l.hoja;
    } catch (e) { f.error = e.message || 'error' }
    delete f.archivo;
  }
  async function leerFotos(archivos) {
    const a = A(); if (E.leyendo || !archivos.length) return; if (archivos.length > 20) { a.toast('Sube hasta 20 fotos por vez'); return }
    if (E.sucio && !await guardar()) return; for (const f of E.fotos) URL.revokeObjectURL(f.url);
    E.fotos = archivos.map(f => ({ archivo: f, url: URL.createObjectURL(f) })); E.avisos = []; E.antes = null; let i = 0, hechas = 0; const n = E.fotos.length;
    const di = () => { E.leyendo = `Leyendo ${hechas + 1} de ${n}…`; const s = el('dtfoto-est'), b = document.querySelector('[data-dt=foto]'); if (s) s.textContent = E.leyendo + ' Puede tardar un minuto.'; if (b) { b.textContent = E.leyendo; b.disabled = true } }; di();
    try {
      await Promise.all([0, 1].map(async () => { while (i < n) { await leerFoto(E.fotos[i++]); hechas++; if (hechas < n) di() } }));
      const H = E.fotos.filter(f => f.lectura).map(f => f.lectura), P = window.Planillas; let f = P.fechaDe(H); if (!f || f >= a.today()) f = E.fecha; E.leyendo = '';
      if (!H.some(x => x.producciones.length || x.aseos.length || x.fallas.length)) { E.avisos = H.length ? ['No se reconocieron horas en las fotos. Saca la foto derecha, con luz y la hoja completa.'] : []; a.render(); return }
      if (f !== E.fecha) { E.fecha = f; E.d = null; cargar(f) }
      const antes = copia(E.d), r = P.aplicar(D(), cfg(), dias(), f, H); E.antes = { fecha: f, d: antes }; E.d = r.dia; E.avisos = [...r.avisos, ...(E.fotos.some(x => x.una) ? ['Una foto se leyó una sola vez, sin contraste. Revisa sus horas con la hoja.'] : [])];
      const nd = [...r.dia.prods, ...r.dia.fallas].reduce((s, p) => s + Object.keys(p.dudas).length, 0);
      cambio(); a.render(); a.toast(`Leído el ${f.split('-').reverse().join('-')}: ${r.cuenta.prods} producciones, ${r.cuenta.cip} términos de CIP y ${r.cuenta.fallas} fallas. ${nd ? `Confirma ${nd} ${nd === 1 ? 'dato' : 'datos'} en amarillo.` : 'Dale una mirada antes de dejarlo listo.'}`);
    } catch (e) { E.leyendo = ''; a.render(); a.toast('No se pudieron leer las fotos: ' + (e.message || e)) }
  }

  document.addEventListener('change', async e => {
    const t = e.target, k = t.dataset && t.dataset.dt, a = A(); if (t.id === 'dtfotos') { const F = [...t.files]; t.value = ''; if (activa()) leerFotos(F); return } if (!k && t.id !== 'dtcimp') return;
    if (t.id === 'dtcimp') { const f = t.files[0]; t.value = ''; if (!f) return; try { const j = JSON.parse(await f.text()), c = D().limpiarConfig(j.detenciones || j); if (D().vacia(c)) throw new Error('el archivo no trae productos'); if (!D().vacia(cfg()) && !confirm('Esto reemplaza la configuración actual de detenciones. ¿Continuar?')) return; await guardarCfg(c, `Configuración importada: ${c.productos.length} productos y ${c.codigos.length} códigos`) } catch (err) { a.toast('No se pudo importar: ' + (err.message || err)) } return }
    if (k === 'fecha') { if (t.value) ir(t.value); return }
    if (!activa()) return;
    if (t.classList.contains('dthora')) { if (ponerHora(t)) t.value = t.value.trim() ? D().hh(D().hora(t.value)) : ''; else a.toast('No se entiende esa hora. Escríbela así: 0735'); return }
    const { f, id } = t.dataset;
    if (k === 'p') {
      const p = prod(id); if (!p) return; sinDuda(id, f); if (f === 'prod') sinDuda(id, 'n'); const c = cfg(), v = t.value.trim(), n = v === '' ? null : Number(v.replace(/\./g, m => v.includes(',') || /\.\d{3}$/.test(v) ? '' : m).replace(',', '.'));
      if (f === 'kg') { if (n != null && !(n >= 0)) { a.toast('Los kilos deben ser un número'); return } p.kg = n == null ? null : Math.round(n); t.value = p.kg ?? '' }
      else if (f === 'prod') { const eraKg = p.kg === D().kgDe(c, p.prod); const eraN = p.n === D().numeroDe(dias(), E.fecha, p.prod, p.id); p.prod = v; if (eraKg || p.kg == null) p.kg = D().kgDe(c, v); if (eraN || !p.n) p.n = D().numeroDe(dias(), E.fecha, v, p.id); const x = el('dtkg-' + id), y = el('dtn-' + id); if (x) x.value = p.kg ?? ''; if (y) y.value = p.n }
      else p[f] = v;
      cambio(); refrescar();
    }
    else if (k === 'f') { const x = falla(id); if (!x) return; x[f] = f === 'cod' ? Number(t.value) || null : f === 'prog' ? (t.value === '' ? null : Math.max(0, Math.round(Number(t.value)) || 0)) : t.value.trim(); cambio(); if (f === 'equipo') { const L = el('dtd-' + id), y = cfg().equipos.find(z => z.cod === x.cod && z.nombre === x.equipo); if (L) L.innerHTML = (y ? y.detalles : []).map(z => `<option value="${h(z)}">`).join('') } if (f === 'cod') setTimeout(() => { const n = document.activeElement, i = n && n.dataset && n.dataset.f && n.dataset.id === id ? n.dataset.f : ''; a.render(); if (i) { const y = [...document.querySelectorAll('.dtf [data-f="' + i + '"]')].find(z => z.dataset.id === id); if (y) y.focus() } }, 0); else refrescar() }
    else if (k === 'ft') { const x = falla(id); if (!x) return; x.tinas = t.checked ? [...new Set([...x.tinas, t.dataset.t])] : x.tinas.filter(y => y !== t.dataset.t); cambio(); refrescar() }
    else if (k === 'aj') { E.d.ajustes[id] = Number(t.value); cambio(); refrescar() }
  });
  async function ir(f) { if (!/^\d{4}-\d\d-\d\d$/.test(f) || f > A().today()) return; if (E.leyendo) { A().toast('Espera a que termine la lectura de las fotos'); return } if (E.sucio && !await guardar()) return; E.fecha = f; E.d = null; E.avisos = []; E.antes = null; A().render() }
  document.addEventListener('toggle', e => { const d = e.target && e.target.dataset; if (d && d.dtd === 'partes') E.partes = e.target.open; else if (d && d.dtd === 'foto' && E.fotos[+d.i]) E.fotos[+d.i].abierta = e.target.open }, true);
  document.addEventListener('click', async e => {
    const b = e.target.closest && e.target.closest('button[data-dt]'); if (!b) return; e.preventDefault(); const k = b.dataset.dt, a = A(), id = b.dataset.id;
    if (k === 'ir') ir(D().mas(E.fecha, Number(b.dataset.n)));
    else if (k === 'padd') agregar();
    else if (k === 'foto') { const f = el('dtfotos'); if (f) f.click() }
    else if (k === 'zoom') { const f = E.fotos[+b.dataset.i]; if (f) { f.zoom = !f.zoom; b.querySelector('img').classList.toggle('z', f.zoom) } }
    else if (k === 'deshacer') { if (!E.antes || E.antes.fecha !== E.fecha) return; E.d = copia(E.antes.d); E.antes = null; E.avisos = []; cambio(); a.render(); a.toast('Se deshizo la lectura') }
    else if (k === 'dusi' || k === 'duno') {
      const esF = b.dataset.t === 'f', x = esF ? falla(id) : prod(id), f = b.dataset.f; if (!x) return; const v = (x.dudas || {})[f]; delete x.dudas[f];
      if (k === 'duno' && v) { if (typeof x[f] !== 'number') x[f] = v; else { const m = D().hora(v); if (esF) x[f] = m; else if (f === 'ini') { x.ini = Math.floor(x.ini / D().DIA) * D().DIA + m; if (x.fin != null) x.fin = D().despues(x.fin % D().DIA, x.ini) } else x[f] = D().despues(m, f === 'fin' ? x.ini : x.fin) } }
      cambio(); a.render(); const s = document.querySelector('.dtdu button'); if (s) s.focus({ preventScroll: true });
    }
    else if (k === 'listo') {
      if (E.d.listo) { E.d.listo = ''; cambio(true); pintarBarra(); return }
      const n = pendientes(); if (n || !E.d.prods.some(D().listo)) { const r = el('dtrev'); if (r) { r.focus({ preventScroll: true }); r.scrollIntoView({ block: 'center' }) } a.toast(n ? `Antes hay que revisar ${n} ${n === 1 ? 'dato' : 'datos'}` : 'Aún no hay producciones completas'); return }
      E.d.listo = new Date().toISOString(); cambio(true); pintarBarra(); if (await guardar()) a.toast('Listo. En el Excel, presiona «Traer de Kairoth».');
    }
    else if (k === 'pdel') { const p = prod(id); if (!p || (p.ini != null || p.fin != null) && !confirm(`¿Quitar la producción N.º ${p.n}?`)) return; E.d.prods = E.d.prods.filter(x => x !== p); cambio(); a.render() }
    else if (k === 'fadd') { const f = { id: nuevoId('f'), tinas: [], ini: null, fin: null, cod: 606, equipo: '', detalle: '', nota: '', prog: null }; E.d.fallas.push(f); a.render(); const x = document.querySelector('.dtf:last-of-type input'); if (x) x.focus() }
    else if (k === 'fdel') { E.d.fallas = E.d.fallas.filter(x => x.id !== id); cambio(); a.render() }
    else if (k === 'imp') imprimir();
    else if (k === 'cp') {
      const er = D().revision(dias(), cfg(), E.fecha).filter(r => r.nivel !== 'ojo').length; if (er && !confirm(`Falta revisar ${er} ${er === 1 ? 'dato' : 'datos'}. ¿Copiar igual?`)) { const r = el('dtrev'); if (r) { r.focus({ preventScroll: true }); r.scrollIntoView({ block: 'center' }) } return }
      const q = b.dataset.q; if (q === 'macro') await copiar(D().bloqueMacro(dias(), cfg(), E.fecha), 'Copiado. En el Excel, pégalo en la celda A1 de la hoja «Kairoth» y presiona Registrar.');
      else if (q === 'prod') await copiar(D().bloqueProduccion(dias(), E.fecha), 'Copiado. Pégalo en la celda C12 de «Producción».');
      else await copiar(D().bloquesIngreso(dias(), cfg(), E.fecha, id)[q], `Copiado. Pégalo en la celda ${q === 'horas' ? 'C12' : 'H12'} de «Ingreso Datos», línea ${id}.`);
    }
    else if (k === 'cguardar') await guardarCfg(leerConfig(), 'Configuración guardada');
    else if (k === 'cimp') { const f = el('dtcimp'); if (f) f.click() }
    else if (k === 'cexp') { if (a.dl) try { await a.dl.save({ filename: 'Configuracion detenciones.json', data: new Blob([JSON.stringify({ detenciones: cfg() }, null, 1)], { type: 'application/json' }) }) } catch (err) { if (!err || err.code !== 'declined') a.toast('No se pudo descargar') } }
  });
  window.XV = Object.assign(window.XV || {}, { detenciones: vista });
})();
