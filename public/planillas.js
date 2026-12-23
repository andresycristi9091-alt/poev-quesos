/* De la foto de las planillas al día de #detenciones. Lógica pura (app, servidor y pruebas).
   - combinar(a, b): dos lecturas de la misma foto; donde no coinciden queda la primera y la otra como alternativa dudosa.
   - aplicar(D, cfg, dias, fecha, hojas): pone lo leído en el día. Los datos dudosos van en p.dudas = {campo: 'otra lectura' | ''}. */
(function (root) {
  const DIA = 1440, dos = n => String(n).padStart(2, '0'), hhmm = m => m == null ? '' : dos(Math.floor(m % DIA / 60)) + ':' + dos(m % 60);
  const norm = s => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  function depurarHora(t) {
    const s = String(t == null ? '' : t).trim(), m = /^(\d{1,2})\s*[:.,h\s]\s*(\d{2})$/i.exec(s) || /^(\d{1,2})(\d{2})$/.exec(s); if (!m) return null;
    const h = +m[1], n = +m[2]; return n > 59 || h > 24 || h === 24 && n ? null : h % 24 * 60 + n;
  }
  function depurarFecha(t) {
    const s = String(t || ''), a = /(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s), b = a ? null : /(\d{1,2})\s*[/.\- ]\s*(\d{1,2})\s*[/.\- ]\s*(\d{4}|\d{2})/.exec(s); if (!a && !b) return '';
    const [y, m, d] = a ? [a[1], a[2], a[3]] : [b[3].length === 2 ? '20' + b[3] : b[3], b[2], b[1]], f = `${y}-${dos(+m)}-${dos(+d)}`, x = new Date(f + 'T00:00:00Z'); return !isNaN(+x) && x.toISOString().slice(0, 10) === f ? f : '';
  }

  /* ---------- dos lecturas ---------- */
  const HORAS = ['inicio', 'termino'], ver = (k, v) => HORAS.includes(k) ? hhmm(v) : String(v == null ? '' : v);
  function parejas(A, B, clave) {
    const libres = B.map((_, i) => i), par = A.map(() => null), toma = (i, j) => { par[i] = B[j]; libres.splice(libres.indexOf(j), 1) };
    A.forEach((a, i) => { const k = clave(a), j = k ? libres.find(x => clave(B[x]) === k) : undefined; if (j !== undefined) toma(i, j) });
    A.forEach((a, i) => { if (!par[i]) { const j = libres.find(x => a.inicio != null && B[x].inicio === a.inicio || a.termino != null && B[x].termino === a.termino); if (j !== undefined) toma(i, j) } });
    if (A.length === B.length) A.forEach((a, i) => { if (!par[i] && libres.includes(i)) toma(i, i) });
    return { par, solos: libres.map(j => B[j]) };
  }
  function filas(A, B, campos, clave, igual) {
    const { par, solos } = parejas(A, B, clave), una = (f, extra) => ({ ...f, dudas: Object.fromEntries([...f.dudas, ...extra].filter(k => campos.includes(k)).map(k => [k, ''])) });
    const out = A.map((a, i) => {
      const b = par[i]; if (!b) return una(a, HORAS); // solo una lectura la vio
      const f = { ...a, dudas: {} };
      for (const k of campos) {
        const x = a[k], y = b[k], vx = x == null || x === '', vy = y == null || y === '';
        if (vx && !vy) { f[k] = y; f.dudas[k] = '' } else if (!vx && vy) f.dudas[k] = ''; else if (!vx && !igual(k, x, y)) f.dudas[k] = ver(k, y); else if (a.dudas.includes(k) && b.dudas.includes(k)) f.dudas[k] = '';
      }
      return f;
    });
    return [...out, ...solos.map(b => una(b, HORAS))];
  }
  const mismo = (k, x, y) => x === y || norm(x) === norm(y) || k === 'quesero' && iniciales(x) === iniciales(y) || k === 'sku' && distancia(norm(x), norm(y)) <= 2;
  function combinar(a, b) {
    if (!b || b.hoja !== a.hoja) b = null;
    const solo = L => L.map(f => ({ ...f, dudas: Object.fromEntries(f.dudas.map(k => [k, ''])) }));
    return { hoja: a.hoja, fecha: a.fecha || (b ? b.fecha : ''), fechaDudosa: !!(b && a.fecha && b.fecha && a.fecha !== b.fecha), dos: !!b,
      producciones: b ? filas(a.producciones, b.producciones, ['n', 'tina', 'sku', 'inicio', 'termino', 'quesero'], f => f.n, mismo) : solo(a.producciones),
      aseos: b ? filas(a.aseos, b.aseos, ['equipo', 'inicio', 'termino'], f => norm(f.equipo) + '|' + f.inicio, mismo) : solo(a.aseos),
      fallas: b ? filas(a.fallas, b.fallas, ['inicio', 'termino', 'equipo'], f => f.inicio == null ? '' : 'h' + f.inicio, mismo) : solo(a.fallas) };
  }

  /* ---------- buscar en las listas de la planta ---------- */
  function distancia(a, b) { let p = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { const q = [i]; for (let j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = q } return p[b.length] }
  const iniciales = s => { const P = norm(s).split(' ').filter(Boolean); return P.length > 1 ? (P[0][0] + P[1][0]).toUpperCase() : String(s || '').trim().toUpperCase() };
  function parecido(t, L, de = x => x) {
    const a = norm(t).replace(/ /g, ''); if (!a) return null; let mejor = null, d = 99, igualados = 0;
    for (const x of L) { const b = norm(de(x)).replace(/ /g, ''), k = a === b ? 0 : distancia(a, b); if (k < d) { d = k; mejor = x; igualados = 1 } else if (k === d) igualados++ }
    return mejor && d <= Math.max(1, Math.floor(a.length / 4)) && igualados === 1 ? { x: mejor, seguro: d <= 2 } : null;
  }
  const nTina = t => (/tina\D*(\d+)/i.exec(String(t || '')) || /(\d+)/.exec(String(t || '')) || [])[1] || '', tinaDe = (c, t) => { const n = nTina(t); return n ? (c.tinas.find(x => nTina(x.id) === String(+n)) || {}).id || '' : '' };

  /* ---------- al día ---------- */
  function aplicar(D, cfgIn, dias, fecha, hojas) {
    const c = D.limpiarConfig(cfgIn), d = D.limpiarDia(JSON.parse(JSON.stringify(dias[fecha] || {})), fecha), avisos = [], cuenta = { prods: 0, cip: 0, fallas: 0 }; let id = Date.now();
    const nuevo = p => p + (id++).toString(36);
    d.prods = d.prods.filter(p => p.ini != null || p.fin != null); d.listo = '';
    for (const h of hojas) if (h.hoja === 'otra') avisos.push('Una foto no parece planilla de producción, de aseo CIP ni de fallas: no se usó.'); else if (h.fecha && h.fecha !== fecha) avisos.push(`Una planilla ${h.hoja === 'cip' ? 'de CIP' : h.hoja === 'fallas' ? 'de fallas' : 'de producción'} dice ${h.fecha.split('-').reverse().join('-')}, no ${fecha.split('-').reverse().join('-')}: revisa que sea del día.`);

    /* producciones */
    const T = c.tinas.map(t => t.id), leidas = [...hojas.filter(h => h.hoja === 'produccion').flatMap(h => h.producciones), ...hojas.filter(h => h.hoja === 'ficha').flatMap(h => h.producciones).sort((a, b) => (+a.n || 0) - (+b.n || 0))]; let u = null; // la fila de arriba
    for (const f of leidas) {
      const du = { ...f.dudas }, q = {}, pasa = (de, a) => { if (de in du) q[a] = du[de] }; pasa('inicio', 'ini'); pasa('termino', 'fin');
      let n = f.n.replace(/\D/g, ''); if (n) pasa('n', 'n'); else if (u && +u.n) { n = String(+u.n + 1); q.n = '' }
      let tina = tinaDe(c, f.tina); if (tina) { if ('tina' in du) q.tina = tinaDe(c, du.tina) } else if (u) { tina = T[(T.indexOf(u.tina) + 1) % T.length] || ''; if (f.tina) q.tina = '' }
      const s = f.sku ? parecido(f.sku, c.productos, x => x.cod) : null; let prod = s ? s.x.cod : u && !f.sku ? u.prod : c.productos.length === 1 ? c.productos[0].cod : u ? u.prod : ''; if (f.sku && !(s && s.seguro)) q.prod = '';
      let mq = f.quesero ? c.queseros.find(x => norm(x) === norm(f.quesero)) || c.queseros.find(x => x.toUpperCase() === iniciales(f.quesero)) || '' : u ? u.mq : '';
      if (f.quesero && !mq) { mq = iniciales(f.quesero).slice(0, 40); q.mq = '' } else if (f.quesero && 'quesero' in du) q.mq = du.quesero ? iniciales(du.quesero) : '';
      const ini = f.inicio == null ? null : D.llenado(f.inicio, u ? u.ini : null), fin = f.termino == null ? null : D.despues(f.termino, ini);
      if (ini != null && fin != null && (fin - ini < 120 || fin - ini > 400)) { if (!('ini' in q)) q.ini = ''; if (!('fin' in q)) q.fin = '' }
      if (ini == null) delete q.ini; if (fin == null) delete q.fin; // lo que falta ya se pide aparte
      const ya = d.prods.find(p => p.n === n && n && (p.prod === prod || !p.prod)), x = { n, tina, prod, ini, fin, mq };
      if (ya) { for (const k of Object.keys(x)) if (x[k] == null || x[k] === '' || x[k] === ya[k]) { if (x[k] === ya[k] && !(k in (ya.dudas || {}))) delete q[k] } else ya[k] = x[k]; ya.dudas = q; u = ya }
      else { u = { id: nuevo('p'), ...x, kg: D.kgDe(c, prod), obs: '', lav: '', lfin: null, lineas: null, dudas: q }; d.prods.push(u) }
      cuenta.prods++;
    }
    d.prods.sort((a, b) => (a.ini ?? 1e9) - (b.ini ?? 1e9));

    /* aseos: cada lavado se busca en la producción de esa tina que terminó justo antes */
    const cip = hojas.filter(h => h.hoja === 'cip').flatMap(h => h.aseos), tras = (hora, base) => ((hora - base) % DIA + DIA) % DIA; // minutos desde «base» hasta esa hora
    const conD = { ...dias, [fecha]: d }, cierran = D.cierres(conD, c, fecha), ayer = D.mas(fecha, -1), hayAyer = Object.entries(dias).some(([k, x]) => k < fecha && D.mas(k, 20) >= fecha && x.prods.some(D.listo));
    const L = cip.map(a => ({ ...a, tina: /tina/.test(norm(a.equipo)) ? tinaDe(c, a.equipo) : '', linea: /desuer|molde/.test(norm(a.equipo)), dura: a.inicio == null || a.termino == null ? null : tras(a.termino, a.inicio) }));
    const lavados = L.filter(a => a.tina && a.inicio != null && !/aclarad/.test(norm(a.nota)) && !(a.dura != null && a.dura < 20));
    const dudaCip = (p, k, a) => { if ('termino' in a.dudas) p.dudas = { ...p.dudas, [k]: a.dudas.termino } };
    for (const x of cierran) {
      const p = d.prods.find(y => y.id === x.id), cerca = a => { const m = tras(a.inicio, p.fin); return m > DIA - 25 ? m - DIA : m }, a = lavados.filter(y => y.tina === x.tina && cerca(y) <= 90).sort((y, z) => Math.abs(cerca(y)) - Math.abs(cerca(z)))[0]; if (!a) continue;
      if (a.termino != null) { p.lfin = p.fin + tras(a.termino, p.fin); dudaCip(p, 'lfin', a); cuenta.cip++ } else avisos.push(`${D.nomTina(x.tina)}: el CIP de la N.º ${p.n} no tiene término anotado.`);
      if (x.lineas) { const li = L.filter(y => y.linea && y.termino != null && y.inicio != null && tras(y.inicio, p.fin) <= 360).sort((y, z) => tras(z.termino, p.fin) - tras(y.termino, p.fin))[0]; if (li) { p.lineas = p.fin + tras(li.termino, p.fin); dudaCip(p, 'lineas', li); cuenta.cip++ } }
      a.usado = true;
    }
    /* primer día que se anota: la hoja de CIP del día anterior dice cómo cerró */
    if (!hayAyer) for (const h of hojas) if (h.hoja === 'cip' && h.fecha === ayer) for (const t of c.tinas) {
      const a = lavados.filter(y => h.aseos.some(z => z.inicio === y.inicio && z.equipo === y.equipo) && y.tina === t.id && !y.usado).pop(); if (!a) continue;
      const ini = a.inicio >= DIA / 2 ? a.inicio - DIA : a.inicio; d.previo[t.id] = { fin: ini, lfin: a.termino == null ? null : ini + tras(a.termino, a.inicio), lineas: null }; cuenta.cip++; avisos.push(`${D.nomTina(t.id)}: el fin de moldeado del día anterior se tomó del inicio de su CIP (${hhmm(a.inicio)}). Confírmalo.`);
    }

    /* fallas */
    const Q = c.equipos.filter(x => x.cod === 606);
    for (const f of hojas.filter(h => h.hoja === 'fallas').flatMap(h => h.fallas)) {
      if (f.inicio != null && d.fallas.some(x => x.ini === f.inicio && x.cod === 606)) continue;
      const e = f.equipo ? parecido(f.equipo, Q, x => x.nombre) || (Q.filter(x => norm(x.nombre).includes(norm(f.equipo)) || norm(f.equipo).includes(norm(x.nombre))).length === 1 ? { x: Q.find(x => norm(x.nombre).includes(norm(f.equipo)) || norm(f.equipo).includes(norm(x.nombre))) } : null) : null;
      const det = e ? e.x.detalles.find(x => norm(f.descripcion).includes(norm(x))) || e.x.detalles.find(x => /^otra/.test(norm(x))) || '' : '', du = {}; if ('inicio' in f.dudas && f.inicio != null) du.ini = f.dudas.inicio; if ('termino' in f.dudas && f.termino != null) du.fin = f.dudas.termino;
      let fin = f.termino; if (f.inicio != null && fin != null && fin <= f.inicio) { avisos.push(`La falla de las ${hhmm(f.inicio)} termina al otro día: se cortó a las 24:00.`); fin = DIA }
      d.fallas.push({ id: nuevo('f'), tinas: f.tinas.map(x => tinaDe(c, x)).filter(Boolean), ini: f.inicio, fin, cod: 606, equipo: e ? e.x.nombre : '', detalle: det, nota: [e ? '' : f.equipo, f.descripcion].filter(Boolean).join(': ').slice(0, 160), prog: null, dudas: du }); cuenta.fallas++;
    }
    return { dia: D.limpiarDia(d, fecha), avisos: [...new Set(avisos)], cuenta };
  }
  /* de qué día son las hojas: la fecha de la planilla de producción, si todas dicen la misma */
  function fechaDe(hojas) { const F = [...new Set(hojas.filter(h => ['produccion', 'ficha'].includes(h.hoja) && !h.fechaDudosa).map(h => h.fecha).filter(Boolean))]; return F.length === 1 ? F[0] : '' }

  const api = { depurarHora, depurarFecha, combinar, aplicar, fechaDe, iniciales, hhmm };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.Planillas = api;
})(typeof window === 'undefined' ? globalThis : window);
