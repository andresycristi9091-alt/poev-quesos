/* Pedido de insumos (#pedido). Se carga el programa semanal de producción (Excel) y se calcula el pedido de insumos por
   SKU con las recetas de la organización:
     kilos de cada producto en el programa ÷ kilos por tina = tinas (hacia arriba)
     tinas × cantidad por tina de cada insumo de la receta = consumo; se suma el sobrante y se redondea al envase.
   Al cargar el Excel no se calcula nada: se muestran las semanas que trae y el pedido se hace de la que la persona elige.
   El número de la semana sale del nombre de la hoja (la celda del programa suele quedar con el de la hoja copiada).
   Lo que no sale de una receta (sal, tierra de diatomeas…) lleva una cantidad fija que se revisa en el pedido; puede
   depender de que se produzca algo («solo»). Las áreas excluidas (aseo) no se piden nunca.
   Configuración en config/pedido (productos, recetas, grupos de insumos intercambiables, lista de insumos y cómo leer el
   programa). Los pedidos guardados van en config/pedidos (los últimos 40).
   Inventario en config/inventario: stock por SKU y sus movimientos (conteo = toma de inventario, entrada, salida). Un pedido
   guardado se puede recibir (suma al stock lo pedido) y descontar (resta el consumo calculado por receta); con «Descontar
   stock» activo, lo calculado por receta pide solo lo que falta sobre el stock que habrá al empezar esa semana.
   El stock se guarda en la unidad del pedido, con decimales (1,2 bidones); se cuenta y se muestra como envases cerrados
   más lo abierto (1 BIDON + 4 L) cuando se sabe cuánto trae el envase.
   Con «Pedir solo lo que sale de las recetas», las cantidades fijas no se piden: quedan como guía a la vista.
   El Excel se lee y se escribe aquí mismo con JSZip: el archivo no se sube; lo que se guarda es lo leído de cada semana.
   La lógica es pura (sirve a la app y a las pruebas); la pantalla está más abajo y solo corre en el navegador. */
(function (root) {
  const cut = (s, n) => String(s == null ? '' : s).replace(/\u00a0/g, ' ').trim().slice(0, n);
  const numero = (v, def) => { const n = typeof v === 'number' ? v : parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : def };
  const codigo = s => cut(s, 60).toUpperCase();
  const codigos = s => [...new Set((Array.isArray(s) ? s : String(s ?? '').split(/[,;]/)).map(codigo).filter(Boolean))];
  const MAX_PEDIDOS = 40;
  const EXCLUIR_DEF = ['ASEO']; // áreas de la lista de insumos que no van en el pedido

  /* ---------- configuración ---------- */
  const PROGRAMA_DEF = { hoja: '^SEM', colCodigo: 'B', desde: 'E', hasta: 'L', celdaSemana: 'H2' };
  const colOk = c => /^[A-Z]{1,3}$/.test(String(c || '').toUpperCase());
  function limpiarConfig(c) {
    c = c && typeof c === 'object' ? c : {};
    const pg = c.programa && typeof c.programa === 'object' ? c.programa : {};
    const programa = {
      hoja: cut(pg.hoja ?? PROGRAMA_DEF.hoja, 60),
      colCodigo: colOk(pg.colCodigo) ? pg.colCodigo.toUpperCase() : PROGRAMA_DEF.colCodigo,
      desde: colOk(pg.desde) ? pg.desde.toUpperCase() : PROGRAMA_DEF.desde,
      hasta: colOk(pg.hasta) ? pg.hasta.toUpperCase() : PROGRAMA_DEF.hasta,
      celdaSemana: /^[A-Z]{1,3}\d{1,5}$/.test(String(pg.celdaSemana || '').toUpperCase()) ? pg.celdaSemana.toUpperCase() : (pg.celdaSemana === '' ? '' : PROGRAMA_DEF.celdaSemana)
    };
    const vistos = new Set();
    const productos = (Array.isArray(c.productos) ? c.productos : []).map(p => ({ cod: codigo(p && p.cod), nombre: cut(p && p.nombre, 120), kgTina: Math.max(0, numero(p && p.kgTina, 0)) }))
      .filter(p => p.cod && !vistos.has(p.cod) && vistos.add(p.cod));
    const grupos = (Array.isArray(c.grupos) ? c.grupos : []).map((g, i) => {
      const opciones = [...new Set((Array.isArray(g && g.opciones) ? g.opciones : []).map(x => cut(x, 40)).filter(Boolean))];
      const usar = cut(g && g.usar, 40);
      return { id: cut(g && g.id, 40).replace(/[^\w-]/g, '') || 'g' + (i + 1), nombre: cut(g && g.nombre, 120), opciones, usar: opciones.includes(usar) ? usar : opciones[0] || '' };
    }).filter(g => g.opciones.length);
    const recetas = (Array.isArray(c.recetas) ? c.recetas : []).map(r => ({ prod: codigo(r && r.prod), insumo: cut(r && r.insumo, 41), cant: Math.max(0, numero(r && r.cant, 0)),
      libro: r && r.libro != null && r.libro !== '' ? Math.max(0, numero(r.libro, 0)) : null, ok: !!r && r.ok === true })) // libro: lo que dice el Libro de Producto (null: no se ha contrastado); ok: la planta confirmó la receta aunque el libro diga otra cosa
      .filter(r => r.prod && r.insumo);
    const insumos = (Array.isArray(c.insumos) ? c.insumos : []).map((x, i) => {
      x = x && typeof x === 'object' ? x : {};
      const m = x.manual === '' || x.manual == null ? null : Math.max(0, numero(x.manual, 0));
      return { id: cut(x.id, 40) || 'i' + (i + 1), area: cut(x.area, 60).toUpperCase(), item: cut(x.item, 12), sku: cut(x.sku, 40), desc: cut(x.desc, 160), um: cut(x.um, 20).toUpperCase(),
        tipo: x.tipo === 'receta' ? 'receta' : 'manual', envase: Math.max(0, numero(x.envase, 1)), manual: m, solo: codigos(x.solo).join(', '),
        umReceta: cut(x.umReceta, 20).toUpperCase(), contenido: Math.max(0, numero(x.contenido, 0)) }; // la receta está en otra unidad que el pedido: 1 BIDON = 20 (contenido) L (umReceta)
    }).filter(x => x.sku || x.desc);
    const excluir = [...new Set((Array.isArray(c.excluir) ? c.excluir : typeof c.excluir === 'string' ? c.excluir.split(',') : EXCLUIR_DEF).map(x => cut(x, 60).toUpperCase()).filter(Boolean))];
    const pl = c.plantilla && typeof c.plantilla === 'object' && /^[A-Za-z0-9_.~-]{1,100}$/.test(String(c.plantilla.blob || '')) ? { blob: String(c.plantilla.blob), nombre: cut(c.plantilla.nombre, 120) } : null;
    return { programa, excluir, plantilla: pl, litrosTina: Math.max(0, numero(c.litrosTina, 0)), sobrante: Math.min(5, Math.max(0, numero(c.sobrante, 0))), descontarStock: c.descontarStock === true, soloRecetas: c.soloRecetas === true, cerrarSolo: c.cerrarSolo === true, productos, grupos, recetas, insumos };
  }
  const vacia = c => !c.productos.length && !c.insumos.length;

  /* ---------- lectura de Excel (.xlsx) sin librerías extra: JSZip + expresiones sobre el XML ---------- */
  const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
  const desXml = s => String(s).replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e) => e[0] === '#' ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e] ?? m);
  const attrs = s => { const o = {}; for (const m of String(s).matchAll(/([\w:]+)\s*=\s*"([^"]*)"/g)) o[m[1]] = desXml(m[2]); return o };
  const textos = s => [...String(s).matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map(m => desXml(m[1])).join('');
  function colNum(c) { let n = 0; for (const ch of String(c).toUpperCase()) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1 }
  function colLetra(n) { let s = ''; n++; while (n > 0) { const r = (n - 1) % 26; s = String.fromCharCode(65 + r) + s; n = Math.floor((n - 1) / 26) } return s }
  function celda(ref) { const m = /^([A-Z]+)(\d+)$/.exec(String(ref || '').toUpperCase()); return m ? { c: colNum(m[1]), f: +m[2] - 1 } : null }
  /* una resta escrita con números en la celda («=9000-(1000*3)») es un recorte hecho a mano: devuelve lo que había (9000).
     Las fórmulas con referencias a otras celdas no cuentan. */
  function antesDe(f, val) {
    const m = /^(\d+(?:\.\d+)?(?:\*\d+(?:\.\d+)?)*)-[\d.*+()-]+$/.exec(String(f).replace(/\s/g, '')); if (!m) return null;
    const n = m[1].split('*').reduce((a, x) => a * Number(x), 1); return n > val ? n : null;
  }
  /* zip: instancia de JSZip ya abierta. Devuelve las hojas (nombre, oculta) y una función para leer una hoja como matriz. */
  async function abrirLibro(zip) {
    const leer = async p => { const f = zip.file(p); return f ? f.async('string') : null };
    const wb = await leer('xl/workbook.xml'); if (!wb) throw new Error('El archivo no es un Excel (.xlsx) válido');
    const rels = {};
    for (const m of ((await leer('xl/_rels/workbook.xml.rels')) || '').matchAll(/<Relationship\b([^>]*)\/?>/g)) { const a = attrs(m[1]); rels[a.Id] = a.Target }
    const ss = [];
    for (const m of ((await leer('xl/sharedStrings.xml')) || '').matchAll(/<si>([\s\S]*?)<\/si>/g)) ss.push(textos(m[1].replace(/<rPh\b[\s\S]*?<\/rPh>/g, '')));
    const hojas = [...wb.matchAll(/<sheet\b([^>]*)\/?>/g)].map(m => { const a = attrs(m[1]), t = rels[a['r:id']] || '';
      return { nombre: a.name || '', oculta: !!a.state && a.state !== 'visible', ruta: t.startsWith('/') ? t.slice(1) : 'xl/' + t.replace(/^\.\//, '') } });
    async function hoja(nombre) {
      const h = hojas.find(x => x.nombre === nombre); if (!h) throw new Error('No existe la hoja ' + nombre);
      const xml = await leer(h.ruta); if (xml == null) throw new Error('No se pudo leer la hoja ' + nombre);
      const filas = [], comp = {}; filas.antes = {}; // «fila,columna»: lo que decía la celda antes de restarle a mano
      filas.divide = {}; // fila: [columna del total, kilos por tina] de una fórmula como «=M32/1450»
      for (const m of xml.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const a = attrs(m[1]), p = celda(a.r); if (!p || m[2] == null) continue;
        const v = /<v>([\s\S]*?)<\/v>/.exec(m[2]); let val = null;
        if (a.t === 's') val = v ? ss[+v[1]] ?? null : null;
        else if (a.t === 'inlineStr') val = textos(m[2]);
        else if (a.t === 'str') val = v ? desXml(v[1]) : null;
        else if (a.t === 'b') val = v ? v[1] === '1' : null;
        else if (a.t === 'e') val = null;
        else if (v) { const n = Number(v[1]); val = Number.isFinite(n) ? n : desXml(v[1]) }
        if (val == null) continue;
        (filas[p.f] = filas[p.f] || [])[p.c] = val;
        const fx = typeof val === 'number' && /<f\b[^>]*>([^<]*)<\/f>/.exec(m[2]), an = fx && antesDe(fx[1], val); if (an) filas.antes[p.f + ',' + p.c] = an;
        if (typeof val === 'number') {
          const fa = attrs((/<f\b([^>]*?)\/?>/.exec(m[2]) || [])[1] || ''), q = fx ? /^\+?\$?([A-Z]{1,3})\$?(\d+)\/(\d+(?:\.\d+)?)$/.exec(desXml(fx[1]).replace(/\s/g, '')) : null;
          const dv = q ? (+q[2] === p.f + 1 ? [colNum(q[1]), +q[3]] : null) : fa.t === 'shared' ? comp[fa.si] : null; // una fórmula copiada hacia abajo solo está escrita en la primera celda
          if (q && fa.si != null) comp[fa.si] = dv; if (dv && dv[1] > 0) filas.divide[p.f] = dv;
        }
      }
      return filas;
    }
    return { hojas: hojas.map(({ nombre, oculta }) => ({ nombre, oculta })), hoja, rutaDe: n => (hojas.find(h => h.nombre === n) || {}).ruta };
  }
  /* filas: matriz de la hoja. Suma, por código de producto, los kilos de las columnas desde..hasta. «otros»: códigos con
     kilos que no están configurados (con número o guion bajo, para no confundirlos con títulos o siglas de la planilla). */
  function leerPrograma(filas, cfg, hoja) { return clasificar(extraer(filas, cfg, hoja), cfg) }
  /* lo leído de una hoja, sin depender de los productos configurados: así el programa se guarda una vez y sirve aunque
     después cambien los productos. filas: {código: kilos por día}. */
  function extraer(filas, cfg, hoja) {
    const pg = cfg.programa, cc = colNum(pg.colCodigo), d = colNum(pg.desde), hst = colNum(pg.hasta), cod = {}, cortes = {}, antes = (filas && filas.antes) || {};
    /* lo que el propio programa dice, para contrastar el cálculo: su total de tinas, los litros de leche (sin la crema) y los kilos por tina de cada producto */
    const control = { tinas: null, leche: null, kgTina: {} }, tot = hst + 1; let crema = 0;
    for (let i = 0; i < (filas || []).length; i++) {
      const f = filas[i]; if (!f) continue;
      const et = f.slice(0, d).filter(x => typeof x === 'string').map(plano), n = typeof f[tot] === 'number' ? f[tot] : null, dv = (filas.divide || {})[i];
      if (n != null && et.some(x => /^TOTAL (DE )?(FABRICACION )?(DE )?TINAS$/.test(x))) control.tinas = n;
      if (n != null && et.includes('TOTAL LITROS')) control.leche = n;
      if (n != null && et.includes('CREMA DE LECHE')) crema = n;
      if (dv && dv[0] === tot && codigo(f[cc])) control.kgTina[codigo(f[cc])] = dv[1];
      const k = codigo(f[cc]); if (!k || /^TOTAL/.test(k)) continue;
      const D = []; for (let c = d; c <= hst; c++) D.push(typeof f[c] === 'number' ? f[c] : 0);
      if (D.some(x => x)) cod[k] = D.map((x, i) => x + ((cod[k] || [])[i] || 0));
      for (let c = d; c <= hst; c++) if (antes[i + ',' + c]) (cortes[k] = cortes[k] || []).push([c - d, antes[i + ',' + c], f[c]]);
    }
    const sc = celda(pg.celdaSemana), sv = sc && filas[sc.f] ? filas[sc.f][sc.c] : null;
    const enCelda = typeof sv === 'number' ? sv : sv ? cut(sv, 20) : null, deHoja = hoja ? semanaDeHoja(hoja) : null;
    /* fecha: el lunes de la fila de fechas. Año: el que deja esa semana más cerca de la fecha (la 1 puede empezar en diciembre) */
    const semana = deHoja ? deHoja.n : enCelda; let anio = null, fecha = null, lun = null;
    for (const f of filas || []) {
      const F = [], C = []; for (let c = d + 1; f && c <= hst; c++) if (f[c] != null && f[c] !== '') { F.push(f[c]); C.push(c - d) } // el primer día no se mira: suele venir mal fechado
      if (F.length > 4 && F.every((x, i) => typeof x === 'number' && x > 40000 && x < 60000 && (!i || x >= F[i - 1])) && F[F.length - 1] - F[0] < 31) {
        const med = fechaIso(Math.round((F[F.length >> 1] - 25569) * 864e5)); fecha = lunesHoy(med); lun = C[F.length >> 1] - Math.round((Date.parse(med) - Date.parse(fecha)) / 864e5); // en qué columna cae el lunes
        const y = +masDias(fecha, 3).slice(0, 4), lejos = a => Math.abs(Date.parse(lunesDe(a, +semana) || '') - Date.parse(fecha));
        anio = [y - 1, y + 1].reduce((m, a) => lejos(a) < lejos(m) ? a : m, y); break }
    }
    if (control.leche != null) control.leche = Math.max(0, control.leche - crema);
    return { anio, fecha, semana, enCelda, hoja: hoja || '', lun, cortes, control, filas: cod };
  }
  function clasificar(x, cfg) {
    const cods = new Set(cfg.productos.map(p => p.cod)), kg = {}, dias = {}, otros = {};
    for (const [k, D] of Object.entries(x.filas || {})) {
      const t = D.reduce((a, n) => a + n, 0);
      if (cods.has(k)) { kg[k] = t; dias[k] = D }
      else if (t > 0 && /^[A-Z][A-Z0-9_]{2,}$/.test(k) && /[\d_]/.test(k)) otros[k] = t;
    }
    return { anio: x.anio, fecha: x.fecha, semana: x.semana, enCelda: x.enCelda, hoja: x.hoja, lun: Number.isInteger(x.lun) ? x.lun : null, cortes: x.cortes || {}, control: x.control || null, kg, dias, otros };
  }
  /* el programa guardado (config/programa): lo leído de cada hoja, para no volver a cargar el Excel cada semana */
  const limpiarControl = k => !k || typeof k !== 'object' ? null : { tinas: k.tinas == null ? null : numero(k.tinas, null), leche: k.leche == null ? null : numero(k.leche, null),
    kgTina: Object.fromEntries(Object.entries(k.kgTina || {}).slice(0, 100).map(([c, n]) => [codigo(c), numero(n, 0)]).filter(([c, n]) => c && n > 0)) };
  function limpiarPrograma(x) {
    x = x && typeof x === 'object' ? x : {};
    const hojas = (Array.isArray(x.hojas) ? x.hojas : []).slice(0, 120).map(g => {
      const filas = {}; for (const [k, D] of Object.entries((g && g.filas) || {}).slice(0, 300)) if (Array.isArray(D)) filas[codigo(k)] = D.slice(0, 40).map(n => numero(n, 0));
      return { hoja: cut(g && g.hoja, 60), semana: g && g.semana != null ? g.semana : null, anio: Number.isInteger(g && g.anio) ? g.anio : null, fecha: /^\d{4}-\d\d-\d\d$/.test(String(g && g.fecha)) ? g.fecha : null, enCelda: g && g.enCelda != null ? g.enCelda : null, lun: Number.isInteger(g && g.lun) ? g.lun : null,
        cortes: Object.fromEntries(Object.entries((g && g.cortes) || {}).slice(0, 300).filter(([, L]) => Array.isArray(L)).map(([k, L]) => [codigo(k), L.slice(0, 40).filter(Array.isArray).map(c => [0, 1, 2].map(i => numero(c[i], 0)))])), control: limpiarControl(g && g.control), filas };
    }).filter(g => g.hoja);
    return { archivo: cut(x.archivo, 160), ts: cut(x.ts, 40), por: cut(x.por, 80), columnas: cut(x.columnas, 120), cortes: x.cortes === true, control: x.control === true, hojas };
  }

  /* con qué hoja y columnas se leyó: si cambian en Configuración, hay que volver a subir el Excel */
  const columnasDe = cfg => { const g = cfg.programa; return [g.hoja, g.colCodigo, g.desde, g.hasta, g.celdaSemana].join('|') };

  /* ---------- calendario: las semanas son las del calendario (ISO: de lunes a domingo; la 1 es la del primer jueves) ---------- */
  const DIA = 864e5, fechaIso = t => new Date(t).toISOString().slice(0, 10);
  function lunesDe(anio, semana) {
    if (!Number.isInteger(anio) || !(semana >= 1 && semana <= 53)) return null;
    const e = Date.UTC(anio, 0, 4), l = e - ((new Date(e).getUTCDay() + 6) % 7) * DIA; return fechaIso(l + (semana - 1) * 7 * DIA);
  }
  const lunesHoy = hoy => { const t = Date.parse(String(hoy).slice(0, 10) + 'T00:00:00Z'); return fechaIso(t - ((new Date(t).getUTCDay() + 6) % 7) * DIA) };
  const masDias = (f, n) => fechaIso(Date.parse(f + 'T00:00:00Z') + n * DIA);
  /* los ajustes a mano con que se hizo un pedido (los antiguos no los traen: se deducen de las tinas) */
  function ajustesDe(p) {
    const a = {}; if (p && p.ajustes) return { ajustes: p.ajustes, manual: p.manual || {} };
    for (const x of (p && p.prods) || []) if (x.tinas !== x.tinasCalc) a[x.cod] = x.tinas;
    return { ajustes: a, manual: {} };
  }
  /* en qué cambió la necesidad de una semana desde que se pidió: tinas por producto y consumo por insumo */
  function diferencias(prog, cfg, p) {
    const aj = ajustesDe(p), n = calcular(prog, cfg, aj.ajustes, aj.manual), antes = Object.fromEntries((p.prods || []).map(x => [x.cod, x]));
    const T = n.prods.filter(x => x.receta || antes[x.cod]).map(x => ({ nombre: x.nombre || x.cod, antes: (antes[x.cod] || {}).tinas || 0, ahora: x.tinas })).filter(x => x.antes !== x.ahora);
    const suma = L => { const s = {}; for (const l of L) if (l.sku && l.neto != null) s[l.sku] = { desc: l.desc, um: l.um, n: r6(((s[l.sku] || {}).n || 0) + l.neto) }; return s };
    const A = suma(p.lineas || []), B = suma(n.lineas);
    const I = [...new Set([...Object.keys(A), ...Object.keys(B)])].map(sku => ({ sku, desc: (B[sku] || A[sku]).desc, um: (B[sku] || A[sku]).um, antes: (A[sku] || {}).n || 0, ahora: (B[sku] || {}).n || 0 })).filter(x => Math.abs(x.antes - x.ahora) > 1e-6);
    const firma = cut(n.tinas + '|' + n.prods.filter(x => x.tinas).map(x => x.cod + ':' + x.tinas).join('|') + '|' + I.map(x => x.sku + ':' + x.ahora).join('|'), 2000);
    return p.aceptado !== firma && (T.length || I.length) ? { firma, pedido: p, tinasAntes: p.tinas, tinasAhora: n.tinas, tinas: T, insumos: I } : null;
  }
  /* todo lo que la app necesita saber para decir qué toca, sin que nadie lo busque:
     semanas (con fecha y su pedido), siguientes (las próximas sin pedir), cambios (lo pedido que ya no calza con el
     programa), porCerrar (semanas terminadas que faltan en el inventario) y faltaPrograma (no trae semanas futuras). */
  function panorama(progs, cfgIn, pedidos, hoy, invIn) {
    const cfg = limpiarConfig(cfgIn), I = limpiarInventario(invIn), L0 = lunesHoy(hoy), anios = {};
    for (const p of progs) if (p.anio) anios[p.anio] = (anios[p.anio] || 0) + 1;
    const moda = +(Object.entries(anios).sort((a, b) => b[1] - a[1])[0] || [])[0] || +L0.slice(0, 4);
    const lista = pedidos || [], hecho = (p, k) => !!(p[k] || I.aplicados[p.id + ':' + k]), de = (sem, anio) => lista.find(p => p.semana !== '' && String(p.semana) === String(sem) && (p.anio || moda) === anio);
    /* cuándo es cada semana: la fecha de la hoja si calza con su número (a lo más 7 días) y no la repite otra semana (hoja copiada
       con las fechas sin cambiar); si no, la del calendario */
    const cuando = (p, anio) => { const c = lunesDe(anio, +p.semana); return c && p.fecha && Math.abs(Date.parse(p.fecha) - Date.parse(c)) <= 7 * DIA && !progs.some(q => q.fecha === p.fecha && q.semana !== p.semana) ? p.fecha : c };
    const S = semanas(progs, cfg).map((x, i) => { const anio = progs[i].anio || moda; return { ...x, anio, lunes: cuando(progs[i], anio), pedido: x.semana == null ? null : de(x.semana, anio) || null } });
    const abiertas = S.filter(x => !x.vacia && x.lunes && x.lunes >= L0), fechas = [...new Set(abiertas.filter(x => !x.pedido).map(x => x.lunes))].sort();
    const siguientes = fechas.slice(0, 2).map(f => { const h = abiertas.filter(x => x.lunes === f); return { lunes: f, semana: h[0].semana, anio: h[0].anio, esta: f === L0, hojas: h } });
    const cambios = [];
    for (const x of abiertas) { const p = x.pedido; if (!p || hecho(p, 'consumido') || (p.hoja ? p.hoja !== x.hoja : x.versiones > 1)) continue;
      const d = diferencias(progs[S.indexOf(x)], cfg, p); if (d) cambios.push({ ...d, hoja: x.hoja, semana: x.semana, recibido: hecho(p, 'recibido') }) }
    const usa = cfg.descontarStock || cfg.cerrarSolo || Object.keys(I.stock).length > 0;
    const porCerrar = !usa ? [] : lista.map(p => ({ p, lunes: p.lunes || lunesDe(p.anio || moda, +p.semana) })).filter(({ p, lunes }) => lunes && masDias(lunes, 7) <= L0 && masDias(lunes, 28) >= L0 && !(hecho(p, 'recibido') && hecho(p, 'consumido')))
      .map(({ p, lunes }) => ({ pedido: p, lunes, recibir: !hecho(p, 'recibido'), consumir: !hecho(p, 'consumido') }));
    const fin = S.filter(x => !x.vacia && x.lunes).sort((a, b) => a.lunes < b.lunes ? 1 : -1)[0] || null;
    return { semanas: S, siguientes, cambios, porCerrar, ultima: fin, faltaPrograma: progs.length > 0 && !(fin && fin.lunes > L0) };
  }
  /* «SEMANA 52» → {n: 52, nota: ''}; «SEMANA 37 M» → {n: 37, nota: 'M'}; sin número entre 1 y 53, null */
  function semanaDeHoja(nombre) {
    const m = /^\D*?(\d{1,2})(?!\d)\s*(.*)$/.exec(cut(nombre, 60)); if (!m || +m[1] < 1 || +m[1] > 53) return null;
    return { n: +m[1], nota: m[2].trim() };
  }
  /* hojas del libro que son semanas: las visibles cuyo nombre calza con el patrón; si ninguna calza, todas las visibles */
  function hojasSemana(hojas, patron) {
    let re = null; try { re = patron ? new RegExp(patron, 'i') : null } catch (e) { re = null }
    const vis = hojas.filter(h => !h.oculta), si = re ? vis.filter(h => re.test(h.nombre.trim())) : [];
    return (si.length ? si : vis).map(h => h.nombre);
  }
  /* progs: leerPrograma() de cada hoja. Una ficha por semana para elegir, con lo que conviene saber antes de pedir:
     sin producción, el mismo programa que otra semana (hoja copiada sin actualizar) o varias versiones de la semana. */
  function semanas(progs, cfgIn) {
    const firma = p => Object.keys(p.dias).filter(k => p.kg[k] > 0).sort().map(k => k + ':' + p.dias[k].join(',')).join('|');
    const L = progs.map(p => { const r = calcular(p, cfgIn), s = semanaDeHoja(p.hoja), prods = r.prods.filter(x => x.tinas && x.receta);
      return { hoja: p.hoja, semana: p.semana, nota: s ? s.nota : '', enCelda: p.enCelda, tinas: r.tinas, kg: r6(prods.reduce((a, x) => a + x.kg, 0)), vacia: !r.tinas, firma: firma(p) } });
    return L.map(({ firma: f, ...x }) => ({ ...x, versiones: L.filter(y => y.semana != null && y.semana === x.semana).length,
      igualA: x.vacia ? [] : [...new Set(L.filter(y => y.firma === f && y.semana !== x.semana).map(y => y.semana ?? y.hoja))] }));
  }

  /* ---------- cálculo ---------- */
  const r6 = n => Math.round(n * 1e6) / 1e6;
  const tinasDe = (kg, kgTina) => kgTina > 0 && kg > 0 ? Math.ceil(kg / kgTina - 1e-9) : 0;
  function resolver(cfg, insumo) {
    if (insumo[0] !== '@') return insumo;
    const g = cfg.grupos.find(x => x.id === insumo.slice(1)); return g ? g.usar : '';
  }
  /* prog: leerPrograma(); ajustes: {cod: tinas}; manual: {idInsumo: cantidad} */
  function calcular(prog, cfgIn, ajustes, manual, stock) {
    const cfg = limpiarConfig(cfgIn); stock = stock || {}; prog = prog || { kg: {} }; ajustes = ajustes || {}; manual = manual || {};
    const conReceta = new Set(cfg.recetas.filter(r => r.cant > 0).map(r => r.prod));
    const prods = cfg.productos.map(p => {
      const kg = prog.kg[p.cod] || 0, calc = tinasDe(kg, p.kgTina), aj = ajustes[p.cod];
      const tinas = typeof aj === 'number' && aj >= 0 ? Math.round(aj) : calc;
      return { ...p, kg, tinasCalc: calc, tinas, ajustado: tinas !== calc, receta: conReceta.has(p.cod) };
    });
    const neto = {}, det = {}, sinGrupo = new Set();
    for (const p of prods) {
      if (!p.tinas || !p.receta) continue;
      for (const r of cfg.recetas.filter(x => x.prod === p.cod)) {
        const sku = resolver(cfg, r.insumo); if (!sku) { sinGrupo.add(r.insumo); continue } if (!r.cant) continue;
        neto[sku] = (neto[sku] || 0) + r.cant * p.tinas;
        (det[sku] = det[sku] || []).push({ cod: p.cod, nombre: p.nombre || p.cod, tinas: p.tinas, porTina: r.cant, cant: r.cant * p.tinas });
      }
    }
    const f = 1 + cfg.sobrante, usado = new Set(), fijo = new Set();
    const produce = new Set(prods.filter(p => p.kg > 0 || p.tinas > 0).map(p => p.cod));
    const lineas = cfg.insumos.filter(x => !cfg.excluir.includes(x.area)).map(x => {
      const m = typeof manual[x.id] === 'number' && manual[x.id] >= 0 ? manual[x.id] : null;
      if (x.tipo === 'receta' && x.sku && !usado.has(x.sku)) {
        usado.add(x.sku);
        const consumo = r6(neto[x.sku] || 0), n = r6(consumo / (x.contenido || 1)), env = x.envase, st = r6(stock[x.sku] || 0);
        const falta = n > 0 ? Math.max(0, n * f - (cfg.descontarStock ? Math.max(0, st) : 0)) : 0;
        const calc = falta > 1e-5 ? r6(env > 0 ? Math.ceil(falta / env - 1e-5) * env : falta) : 0; // envase 0: la cantidad exacta. El margen es por los decimales del stock: 19 L de un bidón de 12 son 1,583333
        const cant = m ?? calc, hay = cfg.descontarStock ? Math.max(0, st) : 0;
        return { ...x, calculado: true, neto: n, consumo, stock: st, hay, necesita: r6(n * f), queda: r6(hay + cant - n), cant, origen: m != null ? 'Ajuste manual' : cfg.descontarStock && st > 0 && n > 0 ? 'Receta − stock' : 'Receta', det: det[x.sku] || [] };
      }
      const fuera = !!x.solo && !codigos(x.solo).some(k => produce.has(k)); // esta semana no se produce lo que lo usa
      /* con receta pero de cantidad fija (un bidón dura varias semanas): se informa cuánto usa la semana y no se calcula el pedido */
      const usa = x.tipo !== 'receta' && x.sku && !fijo.has(x.sku) && neto[x.sku] > 0 && !cfg.insumos.some(y => y.sku === x.sku && y.tipo === 'receta' && !cfg.excluir.includes(y.area)); if (usa) fijo.add(x.sku);
      const fija = fuera ? 0 : x.manual ?? 0;
      return { ...x, calculado: false, fuera, guia: cfg.soloRecetas && m == null ? fija : 0, neto: null, consumo: usa ? r6(neto[x.sku]) : 0, stock: r6(stock[x.sku] || 0), cant: m ?? (cfg.soloRecetas ? 0 : fija), origen: 'Manual', det: usa ? det[x.sku] : [] };
    });
    const sinLinea = Object.keys(neto).filter(s => neto[s] > 0 && !usado.has(s) && !fijo.has(s)); // la receta pide un SKU que no está en la lista de insumos
    const tinas = prods.filter(p => p.receta).reduce((a, p) => a + p.tinas, 0);
    return { prods, lineas, tinas, litros: tinas * cfg.litrosTina, sinReceta: prods.filter(p => p.kg > 0 && !p.receta).map(p => p.nombre || p.cod),
      noConfigurados: Object.keys(prog.otros || {}), sinLinea, sinGrupo: [...sinGrupo] };
  }

  /* ---------- revisión del cruce ----------
     Contrasta el pedido con lo que dicen las otras fuentes, antes de generarlo. Cada punto trae su nivel:
       error  algo falta o no cuadra y el pedido saldría mal (no se genera con un clic: se abre para corregirlo)
       ojo    dos fuentes se contradicen o conviene mirar la bodega
       info   para saberlo · ok  lo que se comprobó y cuadra
     res: calcular() con los ajustes a mano. nf: cómo escribir los números. */
  function revisar(prog, cfgIn, res, nf) {
    const cfg = limpiarConfig(cfgIn), k = (prog && prog.control) || {}, div = k.kgTina || {}, R = []; nf = nf || (n => String(r6(n)));
    const pon = (nivel, id, texto, mas) => R.push({ nivel, id, texto, ...mas }), y = L => L.length > 1 ? L.slice(0, -1).join(', ') + ' y ' + L[L.length - 1] : L.join(''), nom = p => p.nombre || p.cod, tn = n => nf(n) + (n === 1 ? ' tina' : ' tinas');
    const insumo = s => { const sku = resolver(cfg, s), x = cfg.insumos.find(i => i.sku === sku); return { sku, desc: x ? x.desc : sku || s, um: x ? x.umReceta || x.um : '' } };
    /* productos que ocupan tinas y no aportan ningún insumo: es el error que más cuesta ver, porque el pedido «se ve» completo */
    for (const p of res.prods) if (p.tinas > 0 && !p.receta) pon('error', 'sinreceta', `${nom(p)}: ${tn(p.tinas)} en el programa y no tiene receta. Sus insumos no están en este pedido.`);
    if (res.sinGrupo.length) pon('error', 'singrupo', `Las recetas usan grupos que no existen (no se calcularon): ${res.sinGrupo.join(', ')}. Corrígelos en Configuración.`);
    if (res.sinLinea.length) pon('error', 'sinlinea', `Las recetas usan SKU que no están en la lista de insumos: ${res.sinLinea.join(', ')}. Agrégalos en Configuración.`);
    const tina = res.noConfigurados.filter(c => div[c]), otros = res.noConfigurados.filter(c => !div[c]);
    if (tina.length) pon('error', 'nuevo', `El programa trae productos que ocupan tinas y no están configurados: ${tina.join(', ')}. Agrégalos con su receta en Configuración.`);
    if (otros.length) pon(Object.keys(div).length ? 'info' : 'ojo', 'nuevo', `En el programa pero no configurados${Object.keys(div).length ? ' (no ocupan tinas)' : ''}: ${otros.join(', ')}.`);
    for (const p of res.prods.filter(p => p.kg > 0 && p.kgTina > 0 && div[p.cod] && tinasDe(p.kg, div[p.cod]) !== p.tinasCalc)) pon('ojo', 'kgtina', `${nom(p)}: el programa divide por ${nf(div[p.cod])} kg por tina y aquí está en ${nf(p.kgTina)}. Con lo del programa serían ${tn(tinasDe(p.kg, div[p.cod]))} y no ${nf(p.tinasCalc)}.`);
    /* total de tinas del programa contra la suma de los productos, sin redondear: así solo salta si falta o sobra algo */
    const sumar = f => r6(res.prods.reduce((a, p) => a + (p.kgTina > 0 ? p.kg / f(p) : 0), 0)), suma = sumar(p => p.kgTina), lejos = n => Math.abs(n - k.tinas) > 0.5;
    if (k.tinas > 0) {
      if (lejos(suma)) { if (lejos(sumar(p => div[p.cod] || p.kgTina))) pon('error', 'tinas', `El programa dice ${nf(Math.round(k.tinas * 10) / 10)} tinas en total y los productos suman ${nf(Math.round(suma * 10) / 10)}. Revisa en la hoja si falta producción o si la fórmula del total quedó mala.`) }
      else pon('ok', 'tinas', `Las tinas cuadran con el total del programa (${nf(Math.round(k.tinas * 10) / 10)}).`);
    }
    const usadas = res.prods.reduce((a, p) => a + p.tinas, 0);
    if (k.leche > 0 && cfg.litrosTina > 0 && usadas > 0) {
      const L = usadas * cfg.litrosTina;
      if (L > k.leche + cfg.litrosTina) pon('ojo', 'leche', `${tn(usadas)} usan ${nf(L)} litros y el programa tiene ${nf(k.leche)} litros de leche: alcanza para ${nf(Math.floor(k.leche / cfg.litrosTina))}. Puede que se esté pidiendo de más.`);
      else pon('ok', 'leche', `La leche del programa (${nf(k.leche)} litros) alcanza para las ${tn(usadas)}.`);
    }
    /* receta en uso contra Libro de Producto, solo de lo que se produce esta semana */
    const T = Object.fromEntries(res.prods.map(p => [p.cod, p])), hayLibro = cfg.recetas.some(r => r.libro != null), prodLibro = new Set(cfg.recetas.filter(r => r.libro != null).map(r => r.prod));
    let comp = 0, mal = 0;
    cfg.recetas.forEach((r, i) => {
      const p = T[r.prod]; if (r.libro == null || !p || !p.tinas) return; comp++; if (r.libro === r.cant) return;
      const x = insumo(r.insumo), um = x.um ? ' ' + x.um : '', que = `${nom(p)}: el Libro de Producto ${r.libro ? `pide ${nf(r.libro)}${um} de ${x.desc} por tina` : `no lleva ${x.desc}`} y la receta ${r.cant ? `usa ${nf(r.cant)}` : 'no lo usa'}`;
      if (r.ok) pon('info', 'libro', `${que} (confirmado en planta).`);
      else { mal++; pon('ojo', 'libro', `${que}. Para ${tn(p.tinas)} son ${nf(r6(Math.abs(r.libro - r.cant) * p.tinas))}${um} ${r.libro > r.cant ? 'que hoy no se piden' : 'que se piden de más si manda el libro'}.`, { i, libro: r.libro, cant: r.cant }) }
    });
    if (comp && !mal) pon('ok', 'libro', 'Las recetas de esta semana están contrastadas con el Libro de Producto.');
    const sinLibro = hayLibro ? res.prods.filter(p => p.tinas > 0 && p.receta && !prodLibro.has(p.cod)).map(nom) : [];
    if (sinLibro.length) pon('info', 'sinlibro', `Sin Libro de Producto para contrastar la receta: ${y(sinLibro)}.`);
    /* lo de cantidad fija que la semana sí consume */
    for (const l of res.lineas) {
      if (l.calculado || !(l.consumo > 0)) continue; const um = l.umReceta || l.um, hay = Math.max(0, l.stock);
      if (l.contenido > 0 || um === l.um ? (l.cant + hay) * (l.contenido || 1) >= l.consumo : l.cant + hay > 0) continue; // alcanza, o no se sabe cuánto trae el envase
      pon('ojo', 'consumo', l.cant > 0 ? `${l.desc}: la semana usa ${nf(l.consumo)} ${um} y se piden ${nf(l.cant)} ${l.um}${l.contenido ? ` (${nf(l.cant * l.contenido)} ${um})` : ''}.` : `${l.desc}: la semana usa ${nf(l.consumo)} ${um} y no se pide. Revisa que haya en bodega.`);
    }
    const guia = res.lineas.filter(l => l.guia > 0);
    if (guia.length) pon('ojo', 'guia', `${guia.length === 1 ? 'Este insumo no tiene receta y no va' : 'Estos insumos no tienen receta y no van'} en el pedido: ${y(guia.map(l => `${l.desc} (guía: ${nf(l.guia)} ${l.um})`))}. Mira la bodega y escribe la cantidad de lo que falte.`);
    const orden = { error: 0, ojo: 1, info: 2, ok: 3 }; return R.sort((a, b) => orden[a.nivel] - orden[b.nivel]);
  }

  /* los recortes escritos a mano en el Excel, por producto: qué días y cuántas tinas eran antes */
  function recortes(prog, cfg) {
    return cfg.productos.map(p => {
      const L = ((prog && prog.cortes) || {})[p.cod] || [], kg = ((prog && prog.kg) || {})[p.cod] || 0, kgAntes = r6(kg + L.reduce((s, [, a, b]) => s + a - b, 0));
      return { cod: p.cod, nombre: p.nombre || p.cod, dias: L.map(([i, antes, ahora]) => ({ i, antes, ahora })), tinasAntes: tinasDe(kgAntes, p.kgTina), tinas: tinasDe(kg, p.kgTina) };
    }).filter(x => x.tinasAntes > x.tinas && cfg.recetas.some(r => r.prod === x.cod));
  }
  /* qué insumos cambian entre dos cálculos de la misma semana */
  const cambiosDe = (a, b) => b.lineas.map((l, i) => ({ id: l.id, sku: l.sku, desc: l.desc, um: l.um, antes: a.lineas[i].cant, ahora: l.cant })).filter(x => x.antes !== x.ahora);
  /* ¿el pedido guardado pide lo mismo que este cálculo? */
  function mismoPedido(p, res) {
    const f = L => L.filter(l => l.cant > 0).map(l => [l.area, l.sku, l.desc, l.um, l.cant].join('|')).join('\n'); return p.tinas === res.tinas && f(p.lineas || []) === f(res.lineas);
  }
  /* compara una ficha en Excel (abrirPlantilla) con el cálculo: insumo por insumo y el total de tinas. «unidad»: la ficha
     lo pide en otra unidad, así que los números no se pueden comparar. */
  function compararFicha(T, res) {
    const n = v => typeof v === 'number' ? v : numero(v, 0), { pares, faltan } = cruzarPlantilla(T, res.lineas), dif = []; let iguales = 0;
    for (const x of pares) {
      if (!x.l) continue; const f = r6(n(x.cant)), s = x.l.cant, otra = f > 0 && !!x.um && !!x.l.um && plano(x.um) !== plano(x.l.um); // cero es cero en cualquier unidad
      if (f === s && !otra) iguales++; else dif.push({ id: x.l.id, sku: x.l.sku, desc: x.l.desc, um: x.l.um, ficha: f, sistema: s, unidad: otra ? String(x.um) : '' });
    }
    for (const l of faltan) if (l.cant > 0) dif.push({ id: l.id, sku: l.sku, desc: l.desc, um: l.um, ficha: 0, sistema: l.cant, unidad: '', sinFila: true });
    const t = T.valores && typeof T.valores.tinas === 'number' ? T.valores.tinas : null;
    return { semana: T.valores ? T.valores.semana : null, tinas: { ficha: t, sistema: res.tinas }, dif, iguales, igual: !dif.length && (t == null || t === res.tinas) };
  }
  /* cómo dejar el pedido igual a esa ficha. Si toda la diferencia de tinas es de un solo producto, se nota: con esas tinas
     calzan más insumos que con las de cualquier otro (prod). Lo que siga distinto se copia a mano (resto). */
  function igualarFicha(T, prog, cfg, ajustes, stock) {
    const con = aj => { const r = calcular(prog, cfg, aj, {}, stock); return { aj, r, c: compararFicha(T, r) } }, b = con({ ...ajustes }), d = b.c.tinas.ficha == null ? 0 : b.c.tinas.ficha - b.r.tinas;
    let mejor = b, prod = null, empate = false;
    if (d) for (const p of b.r.prods) {
      if (!p.receta || p.tinas + d < 0) continue;
      const x = con({ ...ajustes, [p.cod]: p.tinas + d });
      if (x.c.dif.length < mejor.c.dif.length) { mejor = x; prod = { cod: p.cod, nombre: p.nombre || p.cod, antes: p.tinas, ahora: p.tinas + d }; empate = false }
      else if (prod && x.c.dif.length === mejor.c.dif.length) empate = true;
    }
    if (empate) { mejor = b; prod = null } // dos productos lo explican igual de bien: no se adivina
    const resto = mejor.c.dif.filter(x => !x.unidad && !x.sinFila), aj = { ...mejor.aj };
    for (const p of mejor.r.prods) if (aj[p.cod] === p.tinasCalc) delete aj[p.cod];
    return { ajustes: aj, manual: Object.fromEntries(resto.map(x => [x.id, x.ficha])), prod, resto, no: mejor.c.dif.filter(x => x.unidad || x.sinFila), tinasOk: d === 0 || !!prod };
  }

  /* pedido guardado: toda la lista (la planilla lleva también lo que va en cero), más la producción, para el historial */
  function resumen(prog, res, por, ts, extra) {
    return { id: 'P' + String(ts).replace(/\D/g, '').slice(0, 17), semana: prog && prog.semana != null ? String(prog.semana) : '', anio: (prog && prog.anio) || null, hoja: (prog && prog.hoja) || '', lunes: (extra && extra.lunes) || null, ajustes: (extra && extra.ajustes) || {}, manual: (extra && extra.manual) || {}, ts, por: cut(por, 80), tinas: res.tinas, litros: res.litros,
      prods: res.prods.filter(p => p.tinas || p.kg).map(p => ({ cod: p.cod, nombre: p.nombre, kg: p.kg, tinas: p.tinas, tinasCalc: p.tinasCalc })),
      lineas: res.lineas.map(l => ({ area: l.area, item: l.item, sku: l.sku, desc: l.desc, cant: l.cant, um: l.um, origen: l.origen, neto: l.calculado ? l.neto : null,
        ...(l.calculado && l.neto > 0 ? { hay: l.hay, queda: l.queda, envase: l.envase, contenido: l.contenido, umReceta: l.umReceta } : {}),
        ...(l.umReceta && l.det.length ? { umDet: l.umReceta } : {}), det: l.det.map(d => ({ cod: d.cod, nombre: d.nombre, tinas: d.tinas, cant: d.cant })) })) };
  }
  const pedidas = p => ((p && p.lineas) || []).filter(l => l.cant > 0);
  /* un pedido por semana: generar otra vez la ficha actualiza el que había. Si ya se recibió (o se descontó su consumo),
     se conserva como estaba, porque el inventario se movió con esas cantidades. */
  function agregarPedido(lista, p, aplicados) {
    const L = (Array.isArray(lista) ? lista : []).filter(x => x && x.id), ap = aplicados || {};
    const y = p.semana ? L.find(x => String(x.semana) === String(p.semana) && (x.anio || null) === (p.anio || null)) : null;
    if (y && (y.recibido || y.consumido || ap[y.id + ':recibido'] || ap[y.id + ':consumido'])) return L;
    return [y ? { ...p, id: y.id } : p, ...L.filter(x => x !== y && x.id !== p.id)].slice(0, MAX_PEDIDOS);
  }

  /* ---------- Excel de salida (.xlsx) armado con JSZip ---------- */
  const xe = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
  /* estilos con nombre de la planilla: [fuente, relleno, borde, formato, alineación]. Los índices son los de styles.xml. */
  const FUENTES = [['Arial', 10], ['Arial', 10, 1], ['Aptos Narrow', 11, 0, 'FFFFFFFF'], ['Aptos Narrow', 11, 0, 'FF0000FF'], ['Aptos Narrow', 11, 1], ['Aptos Narrow', 11, 0, 'FFFF0000'], ['Aptos Narrow', 11], ['Aptos Narrow', 16, 1], ['Aptos Narrow', 11, 1, 'FFFFFFFF'], ['Times New Roman', 16, 1]];
  const BORDES = ['', 'lrtb', 'lr', 'lrt', 'lrb']; // izquierda, derecha, arriba (t), abajo (b)
  const FORMATOS = { 164: '#,##0;-#,##0;"-"', 165: '#,##0.0##;-#,##0.0##;"-"' };
  const ESTILOS = { n: [0, 0, 0, 0], negrita: [1, 0, 0, 0], titulo: [9, 0, 0, 0, 'center'], cab: [2, 2, 1, 0, 'center'], cabDer: [8, 2, 1, 0, 'right'], grande: [7, 0, 1, 164, 'center'], prod: [3, 0, 1, 0], tinas: [6, 0, 1, 164, 'center'] };
  for (const [suf, b] of [['', 2], ['T', 3], ['B', 4], ['TB', 1]]) Object.assign(ESTILOS, { ['area' + suf]: [3, 0, b, 0], ['item' + suf]: [4, 0, 1, 0, 'center'], ['desc' + suf]: [3, 0, b, 0], ['ent' + suf]: [5, 0, b, 164], ['dec' + suf]: [5, 0, b, 165], ['um' + suf]: [6, 0, b, 0, 'center'] });
  const ESTILO_N = Object.fromEntries(Object.keys(ESTILOS).map((k, i) => [k, i]));
  function estilosXml() {
    const lado = (n, si) => si ? `<${n} style="thin"><color rgb="FF000000"/></${n}>` : `<${n}/>`;
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="2">${Object.entries(FORMATOS).map(([i, f]) => `<numFmt numFmtId="${i}" formatCode="${xe(f)}"/>`).join('')}</numFmts>`
      + `<fonts count="${FUENTES.length}">${FUENTES.map(([n, t, b, c]) => `<font>${b ? '<b/>' : ''}<sz val="${t}"/>${c ? `<color rgb="${c}"/>` : ''}<name val="${n}"/></font>`).join('')}</fonts>`
      + '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF000000"/></patternFill></fill></fills>'
      + `<borders count="${BORDES.length}">${BORDES.map(b => `<border>${lado('left', b.includes('l'))}${lado('right', b.includes('r'))}${lado('top', b.includes('t'))}${lado('bottom', b.includes('b'))}<diagonal/></border>`).join('')}</borders>`
      + '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
      + `<cellXfs count="${Object.keys(ESTILOS).length}">${Object.values(ESTILOS).map(([f, r, b, n, al]) => `<xf numFmtId="${n}" fontId="${f}" fillId="${r}" borderId="${b}" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyNumberFormat="1"${al ? ` applyAlignment="1"><alignment horizontal="${al}"/></xf>` : '/>'}`).join('')}</cellXfs>`
      + '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
  }
  /* una celda es un valor o {v, e}: valor y nombre de estilo (con estilo se escribe aunque esté vacía, para sus bordes) */
  function hojaXml(h, conImagen) {
    const { filas, anchos, negritas, altos } = h;
    const cols = anchos && anchos.length ? `<cols>${anchos.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>` : '';
    const rows = filas.map((f, i) => `<row r="${i + 1}"${altos && altos[i] ? ` ht="${altos[i]}" customHeight="1"` : ''}>${Array.from(f || [], (x, j) => {
      const con = x && typeof x === 'object', v = con ? x.v : x, e = con ? ESTILO_N[x.e] || 0 : negritas && negritas.includes(i) ? 1 : 0;
      const r = colLetra(j) + (i + 1), s = e ? ` s="${e}"` : ''; if (v == null || v === '') return con ? `<c r="${r}"${s}/>` : '';
      return typeof v === 'number' && Number.isFinite(v) ? `<c r="${r}"${s}><v>${v}</v></c>` : `<c r="${r}" t="inlineStr"${s}><is><t xml:space="preserve">${xe(v)}</t></is></c>`;
    }).join('')}</row>`).join('');
    const una = h.unaPagina ? '<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView showGridLines="0" workbookViewId="0"/></sheetViews>' : '';
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">${una}${cols}<sheetData>${rows}</sheetData>`
      + (h.combinar && h.combinar.length ? `<mergeCells count="${h.combinar.length}">${h.combinar.map(m => `<mergeCell ref="${m}"/>`).join('')}</mergeCells>` : '')
      + (h.unaPagina ? '<pageMargins left="0.4" right="0.4" top="0.4" bottom="0.4" header="0.2" footer="0.2"/><pageSetup orientation="portrait" fitToWidth="1" fitToHeight="1"/>' : '')
      + (conImagen ? '<drawing r:id="rId1"/>' : '') + '</worksheet>';
  }
  /* imagen PNG de una hoja: {png: Uint8Array, w, h (px), max: [ancho, alto] (px), c, f (celda de la esquina)} */
  function dibujoXml(m) {
    const k = Math.min(m.max[0] / m.w, m.max[1] / m.h), px = n => Math.max(1, Math.round(n * k * 9525));
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><xdr:oneCellAnchor><xdr:from><xdr:col>${m.c}</xdr:col><xdr:colOff>38100</xdr:colOff><xdr:row>${m.f}</xdr:row><xdr:rowOff>38100</xdr:rowOff></xdr:from><xdr:ext cx="${px(m.w)}" cy="${px(m.h)}"/><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="2" name="Logo"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr><xdr:blipFill><a:blip xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${px(m.w)}" cy="${px(m.h)}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor></xdr:wsDr>`;
  }
  /* hojas: [{nombre, filas, anchos, negritas:[índices de fila], altos, combinar, unaPagina, imagen}] → Promise<Uint8Array> */
  async function aXlsx(JSZip, hojas) {
    const z = new JSZip(), n = hojas.length, nom = s => xe(cut(s, 31).replace(/[\\/?*[\]:]/g, ' ') || 'Hoja');
    z.file('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${hojas.map((h, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>${h.imagen ? `<Override PartName="/xl/drawings/drawing${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>` : ''}`).join('')}</Types>`);
    z.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>');
    z.file('xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${hojas.map((h, i) => `<sheet name="${nom(h.nombre)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`);
    z.file('xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${hojas.map((h, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${n + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`);
    z.file('xl/styles.xml', estilosXml());
    const rel = (tipo, a) => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/${tipo}" Target="${a}"/></Relationships>`;
    hojas.forEach((h, i) => {
      const n = i + 1; z.file(`xl/worksheets/sheet${n}.xml`, hojaXml(h, !!h.imagen)); if (!h.imagen) return;
      z.file(`xl/worksheets/_rels/sheet${n}.xml.rels`, rel('drawing', `../drawings/drawing${n}.xml`));
      z.file(`xl/drawings/drawing${n}.xml`, dibujoXml(h.imagen)); z.file(`xl/drawings/_rels/drawing${n}.xml.rels`, rel('image', `../media/image${n}.png`)); z.file(`xl/media/image${n}.png`, h.imagen.png);
    });
    return z.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
  }
  /* ---------- la ficha de la planta como plantilla ----------
     Se escribe sobre el mismo Excel que la planta usa: solo cambian la semana, las tinas, los litros y las cantidades.
     Logo, letras, bordes, anchos, filas (también las de aseo, que quedan sin cantidad) y todo lo demás no se tocan. */
  const plano = v => cut(v, 200).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').toUpperCase();
  async function abrirPlantilla(JSZip, datos) {
    const zip = await JSZip.loadAsync(datos), L = await abrirLibro(zip);
    for (const h of L.hojas.filter(x => !x.oculta)) {
      const F = await L.hoja(h.nombre), buscar = re => { for (let f = 0; f < F.length; f++) for (let c = 0; c < (F[f] || []).length; c++) if (typeof F[f][c] === 'string' && re.test(plano(F[f][c]))) return { f, c }; return null };
      const cant = buscar(/^CANTIDAD$/), cab = cant && F[cant.f], col = re => cab.findIndex(v => typeof v === 'string' && re.test(plano(v)));
      const desc = cab ? col(/^DESCRIPCION$/) : -1, sem = buscar(/^SEMANA$/); if (desc < 0 || !sem) continue;
      const tin = buscar(/^TOTAL (DE )?TINAS$/), lit = buscar(/^LITROS$/), filas = [];
      for (let f = cant.f + 1; f < F.length; f++) if (F[f] && F[f][desc] != null) filas.push({ f, desc: plano(F[f][desc]), cant: F[f][cant.c], um: F[f][col(/^U\.? ?M\.?$/)] });
      const val = x => x ? (F[x.f] || [])[x.c] ?? null : null;
      return { zip, valores: { semana: val({ f: sem.f, c: sem.c + 1 }), tinas: val(tin && { f: tin.f, c: tin.c + 1 }) }, ruta: L.rutaDe(h.nombre), filas, cCant: cant.c, cUm: col(/^U\.? ?M\.?$/), semana: { f: sem.f, c: sem.c + 1 }, tinas: tin && { f: tin.f, c: tin.c + 1 }, litros: lit && { f: lit.f + 1, c: lit.c } };
    }
    throw new Error('no se encontró la ficha: debe tener «SEMANA» y las columnas «DESCRIPCION» y «Cantidad»');
  }
  /* fila de la ficha → línea del pedido. Un SKU que está dos veces (otra área) se asigna en orden. */
  function cruzarPlantilla(T, lineas) {
    const cola = {}, clave = l => l.sku ? plano(l.sku) : '=' + plano(l.desc);
    for (const l of lineas) (cola[clave(l)] = cola[clave(l)] || []).push(l);
    const skus = Object.keys(cola).filter(k => k[0] !== '=').sort((a, b) => b.length - a.length);
    const pares = T.filas.map(x => { const k = skus.find(s => x.desc.startsWith(s)) || '=' + x.desc; return { ...x, l: (cola[k] || []).shift() || null } });
    return { pares, faltan: Object.values(cola).flat() };
  }
  /* escribe un valor en una celda conservando su estilo; si tiene fórmula y «mantener», solo actualiza el resultado */
  function ponerCelda(xml, ref, val, { estilo, mantener } = {}) {
    const re = new RegExp(`<c\\b(?=[^>]*\\sr="${ref}")([^>]*?)(?:/>|>([\\s\\S]*?)</c>)`), m = re.exec(xml);
    const cuerpo = (at, f) => val == null || val === '' ? `<c${at}/>` : typeof val === 'number' ? `<c${at}>${f}<v>${val}</v></c>` : `<c${at} t="inlineStr"><is><t xml:space="preserve">${xe(val)}</t></is></c>`;
    if (m) {
      const f = mantener && m[2] ? (/<f\b[\s\S]*?(?:<\/f>|\/>)/.exec(m[2]) || [''])[0] : '';
      let at = m[1].replace(/\st="[^"]*"/, ''); if (estilo != null) at = at.replace(/\ss="[^"]*"/, '') + ` s="${estilo}"`;
      return xml.slice(0, m.index) + cuerpo(at, f) + xml.slice(m.index + m[0].length);
    }
    const { c, f } = celda(ref), fila = new RegExp(`(<row\\b[^>]*\\sr="${f + 1}"[^>]*?)(/>|>([\\s\\S]*?)</row>)`).exec(xml);
    if (!fila) throw new Error('la ficha no tiene la fila ' + (f + 1));
    const cel = fila[3] || '', sig = [...cel.matchAll(/<c\b[^>]*\sr="([A-Z]+)\d+"/g)].find(x => colNum(x[1]) > c), i = sig ? sig.index : cel.length;
    return xml.slice(0, fila.index) + `${fila[1]}>${cel.slice(0, i)}${cuerpo(` r="${ref}"${estilo != null ? ` s="${estilo}"` : ''}`, '')}${cel.slice(i)}</row>` + xml.slice(fila.index + fila[0].length);
  }
  /* devuelve {data, faltan}: el Excel y lo que se pide y no tiene fila en la ficha */
  async function llenarPlantilla(JSZip, datos, p) {
    const T = await abrirPlantilla(JSZip, datos), { pares, faltan } = cruzarPlantilla(T, p.lineas), z = T.zip, ref = x => colLetra(x.c) + (x.f + 1);
    let xml = await z.file(T.ruta).async('string'), est = await z.file('xl/styles.xml').async('string'); const dec = {};
    const estiloDe = r => +((new RegExp(`<c\\b(?=[^>]*\\sr="${r}")[^>]*?\\ss="(\\d+)"`).exec(xml) || [])[1] || 0);
    /* las cantidades de la ficha se ven sin decimales: una con decimales usa el mismo estilo de su celda, pero mostrándolos */
    const conDecimales = s => {
      if (dec[s] != null) return dec[s];
      const b = /<cellXfs\b[^>]*>([\s\S]*?)<\/cellXfs>/.exec(est), xf = b[1].match(/<xf\b[^>]*?\/>|<xf\b[^>]*>[\s\S]*?<\/xf>/g), n = xf.length;
      const ids = [...est.matchAll(/<numFmt\b[^>]*numFmtId="(\d+)"/g)].map(x => +x[1]), id = Math.max(199, ...ids) + 1, nf = `<numFmt numFmtId="${id}" formatCode="_-* #,##0.0##_-;\\-* #,##0.0##_-;_-* &quot;-&quot;??_-;_-@_-"/>`;
      const nuevo = xf[s].replace(/^<xf\b[^>]*?(?=\/?>)/, a => a.replace(/\s(numFmtId|applyNumberFormat)="[^"]*"/g, '') + ` numFmtId="${id}" applyNumberFormat="1"`);
      est = est.replace(b[0], () => b[0].replace(/\scount="\d+"/, ` count="${n + 1}"`).replace('</cellXfs>', () => nuevo + '</cellXfs>'));
      est = /<numFmts\b[^>]*>/.test(est) ? est.replace(/<numFmts\b[^>]*>/, a => a.replace(/count="\d+"/, `count="${ids.length + 1}"`) + nf) : est.replace(/<styleSheet\b[^>]*>/, a => a + `<numFmts count="1">${nf}</numFmts>`);
      return (dec[s] = n);
    };
    xml = ponerCelda(xml, ref(T.semana), /^\d+$/.test(p.semana) ? +p.semana : p.semana);
    if (T.tinas) xml = ponerCelda(xml, ref(T.tinas), p.tinas);
    if (T.litros) xml = ponerCelda(xml, ref(T.litros), p.litros || null, { mantener: true });
    for (const x of pares) {
      const r = ref({ f: x.f, c: T.cCant }), l = x.l, q = l ? l.cant : 0;
      xml = ponerCelda(xml, r, q > 0 ? q : typeof x.cant === 'number' ? 0 : null, q > 0 && !Number.isInteger(q) ? { estilo: conDecimales(estiloDe(r)) } : {});
      if (q > 0 && l.um && T.cUm >= 0 && plano(l.um) !== plano(x.um)) xml = ponerCelda(xml, ref({ f: x.f, c: T.cUm }), l.um); // la cantidad está en otra unidad
    }
    /* fórmulas copiadas hacia abajo: si la celda que tenía la original cambió, las demás quedan con su valor */
    const origen = new Set([...xml.matchAll(/<f\b(?=[^>]*\sref=)[^>]*\ssi="(\d+)"/g)].map(m => m[1]));
    xml = xml.replace(/<f\b(?=[^>]*\st="shared")[^>]*?(?:\/>|>[^<]*<\/f>)/g, f => origen.has((/\ssi="(\d+)"/.exec(f) || [])[1]) ? f : '');
    z.file(T.ruta, xml); z.file('xl/styles.xml', est);
    /* el orden de cálculo guardado puede citar una celda que ya no tiene fórmula: Excel lo vuelve a armar */
    if (z.file('xl/calcChain.xml')) {
      z.remove('xl/calcChain.xml');
      for (const [n, re] of [['[Content_Types].xml', /<Override\b[^>]*calcChain[^>]*\/>/g], ['xl/_rels/workbook.xml.rels', /<Relationship\b[^>]*calcChain[^>]*\/>/g]]) z.file(n, (await z.file(n).async('string')).replace(re, ''));
    }
    return { data: await z.generateAsync({ type: 'uint8array', compression: 'DEFLATE' }), faltan: faltan.filter(l => l.cant > 0) };
  }
  /* sin plantilla: una planilla con la misma forma: logo, tinas por producto, semana, total de tinas y
     litros, y los insumos por área (área, ítem, código y descripción, cantidad y unidad). Lo que va en cero lleva un guion. */
  function planilla(p, empresa, logo) {
    const F = [], altos = {}, c = (v, e) => ({ v, e }), prods = p.prods.filter(x => x.tinas > 0), n = Math.max(5, prods.length);
    F[1] = [null, c('PROGRAMA ELABORACION QUESOS', 'titulo')];
    F[2] = [null, null, null, null, c('N° TINAS', 'cab')];
    for (let i = 0; i < n; i++) { const x = prods[i]; F[3 + i] = [null, null, null, c(x ? x.nombre || x.cod : '', 'prod'), c(x ? x.tinas : '', 'tinas')]; altos[3 + i] = 21 }
    if (!logo && empresa) F[3][1] = c(empresa, 'negrita');
    const f = 3 + n; F[f - 1][5] = c('LITROS', 'cab'); altos[f] = 21.75;
    F[f] = [null, c('SEMANA', 'cab'), c(/^\d+$/.test(p.semana) ? +p.semana : p.semana, 'grande'), c('Total de Tinas', 'cabDer'), c(p.tinas, 'grande'), c(p.litros || '', 'tinas')];
    F[f + 2] = [null, ...['AREA', 'ITEM', 'DESCRIPCION', 'Cantidad', 'U.M.'].map(t => c(t, 'cab'))];
    p.lineas.forEach((l, i) => {
      const pri = !i || p.lineas[i - 1].area !== l.area, ult = i === p.lineas.length - 1, b = (pri ? 'T' : '') + (ult ? 'B' : '');
      F.push([null, c(pri ? l.area : '', 'area' + b), c(/^\d+$/.test(l.item) ? +l.item : l.item, 'item' + b), c([l.sku, l.desc].filter(Boolean).join(' '), 'desc' + b), c(l.cant, (Number.isInteger(l.cant) ? 'ent' : 'dec') + b), c(l.um, 'um' + b)]);
    });
    return { nombre: 'semanal', filas: F, anchos: [4.7, 18.3, 6.7, 62.3, 12.1, 14], altos, combinar: ['B2:F2'], unaPagina: true, ...(logo ? { imagen: { ...logo, max: [165, 28 * n], c: 1, f: 2 } } : {}) };
  }
  /* las tres hojas del pedido: semanal (la planilla), Produccion y Desglose (de dónde sale cada cantidad) */
  function hojasPedido(p, empresa, logo) {
    const pro = [['Código', 'Producto', 'Kg semana', 'Tinas según programa', 'Tinas usadas']];
    for (const x of p.prods) pro.push([x.cod, x.nombre, x.kg, x.tinasCalc, x.tinas]);
    const des = [['SKU SAP', 'Insumo', 'Producto', 'Tinas', 'Consumo', 'U.M.', 'Origen']];
    for (const l of p.lineas) {
      for (const d of l.det || []) des.push([l.sku, l.desc, d.nombre, d.tinas, d.cant, l.umDet || l.um]);
      if (l.hay > 0) des.push([l.sku, l.desc, 'EN BODEGA', '', l.hay, l.um, textoDesglose(desglose(l, l.hay))]);
      if ((l.det || []).length || l.cant > 0) des.push([l.sku, l.desc, 'PEDIDO', '', l.cant, l.um, l.origen === 'Manual' ? 'Cantidad fija (no sale de la formulación)' : l.origen]);
      if (l.queda > 0) des.push([l.sku, l.desc, 'QUEDARÁ', '', l.queda, l.um, textoDesglose(desglose(l, l.queda))]);
    }
    return [planilla(p, empresa, logo),
      { nombre: 'Produccion', filas: pro, anchos: [18, 30, 12, 20, 13], negritas: [0] },
      { nombre: 'Desglose', filas: des, anchos: [11, 46, 30, 8, 11, 9, 40], negritas: [0] }];
  }

  /* ---------- inventario ---------- */
  const MAX_MOVS = 600, TIPOS_MOV = { conteo: 'Conteo', entrada: 'Entrada', salida: 'Salida' };
  function limpiarInventario(x) {
    x = x && typeof x === 'object' ? x : {};
    const stock = {};
    for (const [k, v] of Object.entries(x.stock && typeof x.stock === 'object' ? x.stock : {})) {
      const sku = cut(k, 40); if (!sku || !v || typeof v !== 'object') continue;
      stock[sku] = { cant: r6(numero(v.cant, 0)), ts: cut(v.ts, 40), por: cut(v.por, 80) };
    }
    const movs = (Array.isArray(x.movs) ? x.movs : []).map(m => ({ id: cut(m && m.id, 40), ts: cut(m && m.ts, 40), fecha: cut(m && m.fecha, 10), tipo: TIPOS_MOV[m && m.tipo] ? m.tipo : 'conteo',
      sku: cut(m && m.sku, 40), cant: r6(Math.max(0, numero(m && m.cant, 0))), antes: r6(numero(m && m.antes, 0)), saldo: r6(numero(m && m.saldo, 0)), ref: cut(m && m.ref, 60), por: cut(m && m.por, 80), nota: cut(m && m.nota, 300) }))
      .filter(m => m.sku).slice(0, MAX_MOVS);
    /* operaciones ya aplicadas (recibir o descontar un pedido): se guardan junto al stock para no aplicarlas dos veces */
    const aplicados = {};
    for (const [k, v] of Object.entries(x.aplicados && typeof x.aplicados === 'object' ? x.aplicados : {}).slice(-400)) if (cut(k, 80)) aplicados[cut(k, 80)] = cut(v, 40);
    return { stock, movs, aplicados };
  }
  const stockMapa = inv => Object.fromEntries(Object.entries(limpiarInventario(inv).stock).map(([k, v]) => [k, v.cant]));
  /* artículos del inventario: un SKU por fila, en el orden de la lista de insumos */
  function articulos(cfgIn) {
    const vistos = new Set(), L = [];
    for (const x of limpiarConfig(cfgIn).insumos) if (x.sku && !vistos.has(x.sku)) { vistos.add(x.sku); L.push({ sku: x.sku, desc: x.desc, um: x.um, area: x.area, envase: x.envase, contenido: x.contenido, umReceta: x.umReceta }) }
    return L;
  }
  /* cómo viene un insumo: cuánto trae el envase, en qué se mide lo suelto y cuántas unidades del pedido es cada cosa.
     null: no se sabe, o se cuenta por unidad */
  function envaseDe(x) {
    if (!x) return null;
    if (x.contenido > 0) return { por: x.contenido, um: x.umReceta || x.um, nombre: x.um, factor: 1 / x.contenido };
    return x.envase > 1 ? { por: x.envase, um: x.um, nombre: '', factor: 1 } : null;
  }
  /* 1,2 BIDON de 20 L → 1 envase y 4 L abiertos */
  function desglose(x, cant) {
    const e = envaseDe(x); if (!e || !(cant >= 0)) return null;
    const total = Math.round(cant / e.factor * 1e4) / 1e4, n = Math.floor(total / e.por + 1e-6);
    return { n, suelto: Math.max(0, Math.round((total - n * e.por) * 1e4) / 1e4), total, ...e };
  }
  function textoDesglose(d, nf) {
    if (!d) return ''; nf = nf || (n => String(n).replace('.', ','));
    const L = []; if (d.n) L.push(d.nombre ? `${nf(d.n)} ${d.nombre}` : `${nf(d.n)} de ${nf(d.por)} ${d.um}`); if (d.suelto || !d.n) L.push(`${nf(d.suelto)} ${d.um}${d.suelto ? ' en uno abierto' : ''}`);
    return L.join(' + ');
  }
  /* lo contado (envases cerrados y lo suelto) en la unidad del pedido */
  const deEnvases = (x, n, suelto) => { const e = envaseDe(x); return e ? r6(((n || 0) * e.por + (suelto || 0)) * e.factor) : r6((n || 0) + (suelto || 0)) };
  /* stock que habrá al empezar la semana del lunes «lunes»: el de hoy, más lo pedido que falta recibir y menos lo que usarán
     las semanas anteriores que aún no se cierran. Sin esto, dos semanas seguidas descontarían el mismo stock.
     Solo toca los SKU con stock registrado y respeta los conteos, igual que el cierre de semana. */
  function disponible(invIn, pedidos, lunes, hoy, progs, zona) {
    const I = limpiarInventario(invIn), stock = stockMapa(I), semanas = []; if (!lunes) return { stock, semanas };
    const desde = masDias(lunesHoy(hoy || lunes), -28); // las mismas semanas que se proponen para cerrar (panorama), contadas desde hoy y no desde la semana que se pide
    for (const p of pedidos || []) {
      const l = p.lunes || lunesDe(p.anio || +String(lunes).slice(0, 4), +p.semana); if (!l || l >= lunes || l < desde) continue;
      const falta = k => !(p[k] || I.aplicados[p.id + ':' + k]), m = cierreDe({ pedido: p, lunes: l, recibir: falta('recibido'), consumir: falta('consumido') }, I, progs, zona); let toca = false;
      for (const x of [...m.entra, ...m.sale]) if (x.sku in stock) { stock[x.sku] = r6(stock[x.sku] + (x.tipo === 'entrada' ? x.cant : -x.cant)); toca = true }
      if (toca) semanas.push(String(p.semana));
    }
    return { stock, semanas };
  }
  /* aplica movimientos [{tipo, sku, cant, ref, nota}] a nombre de «por» en el instante «ts»; devuelve el inventario nuevo */
  /* op: identificador de la operación (p. ej. «P123:recibido»); si ya se aplicó, devuelve null y no cambia nada */
  function aplicar(invIn, movs, por, ts, op) {
    const inv = limpiarInventario(invIn), nuevos = [];
    if (op && inv.aplicados[op]) return null;
    if (op) inv.aplicados[cut(op, 80)] = cut(ts, 40);
    (movs || []).forEach((m, i) => {
      const sku = cut(m && m.sku, 40), cant = Math.max(0, numero(m && m.cant, NaN)), tipo = TIPOS_MOV[m && m.tipo] ? m.tipo : null;
      if (!sku || !tipo || !Number.isFinite(cant)) return;
      const antes = inv.stock[sku] ? inv.stock[sku].cant : 0, saldo = r6(tipo === 'conteo' ? cant : tipo === 'entrada' ? antes + cant : antes - cant);
      inv.stock[sku] = { cant: saldo, ts, por: cut(por, 80) };
      nuevos.push({ id: 'M' + String(ts).replace(/\D/g, '').slice(0, 14) + '-' + i, ts, fecha: String(ts).slice(0, 10), tipo, sku, cant: r6(cant), antes, saldo, ref: cut(m.ref, 60), por: cut(por, 80), nota: cut(m.nota, 300) });
    });
    inv.movs = [...nuevos.reverse(), ...inv.movs].slice(0, MAX_MOVS);
    return inv;
  }
  /* recibir un pedido guardado: entra lo pedido, por SKU */
  function entradaDe(p) {
    const s = {}; for (const l of (p && p.lineas) || []) if (l.sku && l.cant > 0) s[l.sku] = r6((s[l.sku] || 0) + l.cant);
    return Object.entries(s).map(([sku, cant]) => ({ tipo: 'entrada', sku, cant, ref: 'Pedido semana ' + ((p && p.semana) || '') }));
  }
  /* producción realizada: sale el consumo calculado por receta (sin sobrante ni redondeo) */
  function consumoDe(p) {
    const s = {}; for (const l of (p && p.lineas) || []) if (l.sku && l.neto > 0) s[l.sku] = r6((s[l.sku] || 0) + l.neto);
    return Object.entries(s).map(([sku, cant]) => ({ tipo: 'salida', sku, cant, ref: 'Consumo semana ' + ((p && p.semana) || '') }));
  }
  /* cerrar una semana terminada: entra lo pedido y sale lo producido. Un conteo posterior ya incluye esos movimientos, así
     que lo contado desde el lunes de esa semana no vuelve a sumar la entrega, y lo contado después de ella no se descuenta.
     Contado a mitad de semana, solo sale lo de los días que faltaban (progs: las hojas del programa, clasificar()). */
  function cierreDe(x, invIn, progs, zona) {
    const conteo = {}, ts = {}; for (const m of limpiarInventario(invIn).movs) if (m.tipo === 'conteo' && !(conteo[m.sku] >= m.fecha)) { conteo[m.sku] = m.fecha; ts[m.sku] = m.ts || m.fecha }
    return { entra: x.recibir ? entradaDe(x.pedido).filter(m => !(conteo[m.sku] >= x.lunes)) : [], sale: x.consumir ? consumoDe(x.pedido).filter(m => !(conteo[m.sku] >= masDias(x.lunes, 7)))
      .map(m => conteo[m.sku] >= x.lunes ? { ...m, cant: r6(m.cant * porUsar(x.pedido, m.sku, x.lunes, sinProducir(ts[m.sku], zona), progs)) } : m).filter(m => m.cant > 0) : [] };
  }
  /* primer día cuya producción no alcanzó a salir de lo contado. Contado en la jornada, ese día aún cuenta entero: más vale que
     sobre un poco a que falte. Desde las 18:00 el día se da por producido (la fecha
     de seis horas después ya es la siguiente). La hora es la de la organización, no la del equipo de quien mira */
  function sinProducir(ts, zona) {
    const t = Date.parse(ts); return Number.isFinite(t) ? new Intl.DateTimeFormat('en-CA', { timeZone: zona || 'America/Santiago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(t + 6 * 36e5) : '';
  }
  /* qué parte del consumo del insumo queda desde el día «desde», según los kilos por día del programa. Sin el programa de esa
     semana, o si el producto no está en él, la semana completa */
  function porUsar(p, sku, lunes, desde, progs) {
    const g = (progs || []).find(q => q.hoja === p.hoja && String(q.semana) === String(p.semana) && Number.isInteger(q.lun)); if (!g) return 1;
    const parte = {}, porNombre = {}; for (const x of p.prods || []) {
      const D = g.dias[x.cod] || [], t = D.reduce((a, n) => a + n, 0);
      parte[x.cod] = t > 0 ? D.reduce((a, n, i) => masDias(lunes, i - g.lun) >= desde ? a + n : a, 0) / t : 1;
      porNombre[x.nombre] = Math.max(porNombre[x.nombre] || 0, parte[x.cod]); // los pedidos antiguos no guardaban el código: con dos del mismo nombre, el que más falta
    }
    let total = 0, queda = 0; for (const l of p.lineas || []) if (l.sku === sku && l.neto > 0) for (const d of l.det || []) { total += d.cant; queda += d.cant * (parte[d.cod] ?? porNombre[d.nombre] ?? 1) }
    return total > 0 ? queda / total : 1;
  }
  function hojasInventario(inv, cfg, empresa, hoy) {
    const I = limpiarInventario(inv), arts = articulos(cfg), extra = Object.keys(I.stock).filter(k => !arts.some(a => a.sku === k)).map(sku => ({ sku, desc: '', um: '', area: '' }));
    const st = [[`Inventario de insumos${empresa ? ' · ' + empresa : ''} · ${hoy || ''}`], [], ['Área', 'SKU SAP', 'Descripción', 'Stock', 'U.M.', 'Actualizado', 'Por', 'Envases y remanente']];
    for (const a of [...arts, ...extra]) { const x = I.stock[a.sku]; st.push([a.area, a.sku, a.desc, x ? x.cant : 0, a.um, x ? x.ts.slice(0, 16).replace('T', ' ') : '', x ? x.por : '', x ? textoDesglose(desglose(a, x.cant)) : '']) }
    const mv = [['Fecha', 'Tipo', 'SKU SAP', 'Cantidad', 'Antes', 'Saldo', 'Referencia', 'Por', 'Nota']];
    for (const m of I.movs) mv.push([m.ts.slice(0, 16).replace('T', ' '), TIPOS_MOV[m.tipo], m.sku, m.cant, m.antes, m.saldo, m.ref, m.por, m.nota]);
    return [{ nombre: 'Inventario', filas: st, anchos: [16, 11, 46, 11, 9, 17, 16, 34], negritas: [0, 2] }, { nombre: 'Movimientos', filas: mv, anchos: [17, 10, 11, 10, 10, 10, 24, 16, 30], negritas: [0] }];
  }

  const api = { envaseDe, desglose, textoDesglose, deEnvases, disponible, TIPOS_MOV, MAX_MOVS, limpiarInventario, stockMapa, articulos, aplicar, entradaDe, consumoDe, cierreDe, hojasInventario, PROGRAMA_DEF, MAX_PEDIDOS, limpiarConfig, vacia, abrirLibro, hojasSemana, semanaDeHoja, semanas, pedidas, leerPrograma, extraer, clasificar, limpiarPrograma, columnasDe, lunesDe, lunesHoy, masDias, ajustesDe, diferencias, panorama, colNum, colLetra, tinasDe, antesDe, recortes, revisar, cambiosDe, mismoPedido, compararFicha, igualarFicha, calcular, resumen, agregarPedido, aXlsx, hojasPedido, abrirPlantilla, cruzarPlantilla, ponerCelda, llenarPlantilla };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.Pedido = api;
})(typeof window !== 'undefined' ? window : globalThis);

/* ---------- pantalla #pedido (solo en el navegador) ---------- */
(function () {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const A = () => window.APP, P = () => window.Pedido, h = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = n => Number(n || 0).toLocaleString(window.Region ? Region.idioma() : 'es-CL', { maximumFractionDigits: 3 });
  const cfg = () => P().limpiarConfig((A().S().config || {}).pedido);
  const guardados = () => (((A().S().config || {}).pedidos || {}).lista || []).filter(x => x && x.id);
  const inv = () => P().limpiarInventario((A().S().config || {}).inventario);
  const hayStock = () => Object.keys(inv().stock).length > 0;
  /* guardar el inventario sin pisar lo que otra persona guardó mientras tanto: se recalcula sobre el vigente */
  async function guardarInv(movs, msg, op, callado) {
    const a = A(), ruta = 'config/inventario';
    for (let i = 0; i < 3; i++) {
      const nuevo = P().aplicar((a.S().config || {}).inventario, movs, a.yo ? a.yo() : '', new Date().toISOString(), op);
      if (!nuevo) { if (!callado) a.toast('Esto ya se aplicó al inventario.'); return 'ya' }
      const v = a.db && a.db.ver ? a.db.ver(ruta) : 0; // 0: el inventario aún no existe y se crea solo si nadie lo creó antes
      const r = await a.write(ruta, nuevo, false, { base: v, onConflict: () => 'otra' });
      if (r !== 'otra') { if (r && msg) a.toast(msg); if (r) a.render(); return r }
      if (!a.db.comprobar || !await a.db.comprobar()) break;
    }
    a.toast('Otra persona está guardando el inventario. Espera un momento y vuelve a intentar.'); return false;
  }
  const marcarPedido = (id, campo) => { const a = A(); return cambiarPedidos(L => L.map(x => x.id === id ? { ...x, [campo]: { ts: new Date().toISOString(), por: a.yo ? a.yo() : '' } } : x)) };
  /* el programa se guarda para toda la empresa (config/programa). «mem» es el que solo vive en este equipo: quien no puede
     guardar, o sin conexión. Lo demás es lo que se está mirando. */
  const E = { mem: null, recien: false, hoja: '', prog: null, ajustes: {}, manual: {}, borr: {}, cmp: null, leyendo: false, error: '', ocupado: false, abiertos: new Set(['productos']) };
  const MEMO = { k: [], v: null };
  function datos() {
    const a = A(), C = a.S().config || {}, k = [E.mem || C.programa, C.pedido, C.pedidos, C.inventario, a.today()];
    if (MEMO.v && k.every((x, i) => x === MEMO.k[i])) return MEMO.v;
    const c = cfg(), pr = P().limpiarPrograma(k[0]), progs = pr.hojas.map(x => P().clasificar(x, c));
    MEMO.k = k; MEMO.v = { pr, progs, pan: P().panorama(progs, c, guardados(), a.today(), C.inventario), viejo: !!pr.hojas.length && pr.columnas !== P().columnasDe(c) };
    return MEMO.v;
  }
  const dispo = hoja => P().disponible((A().S().config || {}).inventario, guardados(), (datos().pan.semanas.find(x => x.hoja === hoja) || {}).lunes, A().today(), datos().progs, Region.zona());
  const stock = hoja => dispo(hoja || E.hoja).stock;
  const desg = (x, n) => P().textoDesglose(P().desglose(x, n), fmt);
  const cuando = ts => window.Region ? Region.fmt(ts, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false }) : String(ts || '').slice(0, 16).replace('T', ' ');
  /* dibuja otra vez sin perder el foco. Con el dedo o el botón del mouse apretado se espera a que lo suelte: si la pantalla
     cambia entre medio, el clic en «Generar» justo después de escribir un número se perdería. */
  let apretado = false, pendiente = false;
  function pintar() {
    if (apretado) { pendiente = true; return }
    pendiente = false; const id = (document.activeElement || {}).id; A().render();
    const t = id && document.getElementById(id); if (t && t !== document.activeElement) t.focus({ preventScroll: true });
  }
  for (const [ev, v] of [['pointerdown', true], ['pointerup', false], ['pointercancel', false]]) document.addEventListener(ev, () => { apretado = v; if (!v && pendiente) setTimeout(pintar, 0) }, true);
  /* los cambios de una semana se conservan mientras la app siga abierta, aunque se mire otra: se borran al generar la ficha */
  const anotar = () => { E.borr[E.hoja] = { ajustes: { ...E.ajustes }, manual: { ...E.manual } } };
  function ponerTinas(cod, n) {
    const p = P().calcular(E.prog, cfg(), {}, {}).prods.find(x => x.cod === cod); if (!p) return;
    n = Math.max(0, Math.round(n)); if (!Number.isFinite(n) || n === p.tinasCalc) delete E.ajustes[cod]; else E.ajustes[cod] = n; anotar();
  }
  const nombreArchivo = s => String(s || '').replace(/[^\p{L}\p{N} ._-]/gu, ' ').replace(/\s+/g, ' ').trim();

  /* se sube una vez y queda para toda la empresa: las semanas siguientes ya no piden el archivo */
  async function abrir(file) {
    const a = A();
    if (!window.JSZip) { a.toast('No se pudo cargar el lector de Excel. Recarga la página.'); return }
    if (!/\.xls[xm]$/i.test(file.name)) { E.error = 'El programa debe ser un Excel .xlsx (guárdalo como «Libro de Excel» si es .xls).'; a.render(); return }
    E.leyendo = true; E.error = ''; a.render();
    try {
      const L = await P().abrirLibro(await window.JSZip.loadAsync(await file.arrayBuffer())), c = cfg(), hojas = [];
      for (const n of P().hojasSemana(L.hojas, c.programa.hoja)) hojas.push(P().extraer(await L.hoja(n), c, n));
      const pr = P().limpiarPrograma({ archivo: file.name, ts: new Date().toISOString(), por: a.yo ? a.yo() : '', columnas: P().columnasDe(c), cortes: true, control: true, hojas });
      if (!P().semanas(pr.hojas.map(x => P().clasificar(x, c)), c).some(x => !x.vacia)) E.error = 'Ninguna hoja tiene kilos para los productos configurados. Revisa la columna de códigos y los productos en Configuración. Se conserva el programa anterior.';
      else {
        E.hoja = ''; E.prog = null; E.ajustes = {}; E.manual = {}; E.borr = {}; E.cmp = null; E.recien = true; E.mem = pr;
        if (a.canW && await a.write('config/programa', pr, false)) { E.mem = null; const n = datos().pan.cambios.length; a.toast(n ? 'Programa guardado. Cambió algo que ya habías pedido: revísalo.' : 'Programa guardado: ya no hay que volver a subirlo cada semana') }
      }
    } catch (e) { E.error = 'No se pudo leer el archivo: ' + (e.message || e) }
    E.leyendo = false; a.render();
    const t = document.getElementById('pdsem'); if (t) t.focus();
  }
  /* abre el detalle de una semana, con los ajustes a mano del pedido que ya tenga */
  function elegirSemana(hoja, foco) {
    const D = datos(), x = D.pan.semanas.find(y => y.hoja === hoja), aj = E.borr[hoja] || P().ajustesDe(x && x.pedido);
    E.cmp = null; E.hoja = hoja; E.prog = D.progs.find(p => p.hoja === hoja) || null; E.ajustes = { ...aj.ajustes }; E.manual = { ...aj.manual }; A().render();
    const t = foco !== false && document.getElementById('pdsel'); if (t) { t.focus({ preventScroll: true }); t.scrollIntoView({ block: 'start' }) }
  }
  /* un clic: calcula, guarda en el historial (un pedido por semana) y descarga la ficha */
  async function generar() {
    const a = A(); if (!E.prog || E.ocupado) return;
    const p = actual(); if (!P().pedidas(p).length) { a.toast('El pedido está vacío'); return }
    E.ocupado = true;
    try {
      let nota = '';
      if (a.canW && !E.mem) {
        const ok = await cambiarPedidos(L => P().agregarPedido(L, p, inv().aplicados)); if (ok) delete E.borr[E.hoja]; const g = guardados().find(x => String(x.semana) === p.semana && (x.anio || null) === (p.anio || null) || x.id === p.id);
        nota = !ok ? '. No quedó en el historial' : g && g.ts !== p.ts ? '. En el historial se conserva el pedido ya recibido' : ' y guardada en el historial';
      }
      await descargar(p, nota);
    } finally { E.ocupado = false }
  }
  /* pone al día el inventario de una semana terminada; repetirlo no mueve nada dos veces */
  async function cerrarSemana(x) {
    const m = P().cierreDe(x, (A().S().config || {}).inventario, datos().progs, Region.zona()), id = x.pedido.id;
    if (x.recibir && !await guardarInv(m.entra, '', id + ':recibido', true)) return false;
    if (x.consumir && !await guardarInv(m.sale, '', id + ':consumido', true)) return false;
    return cambiarPedidos(L => L.map(p => p.id === id ? { ...p, ...Object.fromEntries([['recibido', x.recibir], ['consumido', x.consumir]].filter(c => c[1]).map(([c]) => [c, { ts: new Date().toISOString(), por: A().yo ? A().yo() : '' }])) } : p), `Semana ${x.pedido.semana} cerrada: inventario al día`);
  }
  /* con «Cerrar solas las semanas terminadas», se hace al abrir la app (una vez por carga y por semana) */
  const CERRADAS = new Set();
  async function cerrarSolas() {
    const a = A(); if (!a || !a.S || !a.canW || E.ocupado || E.mem || !cfg().cerrarSolo) return;
    const L = datos().pan.porCerrar.filter(x => !CERRADAS.has(x.pedido.id)).sort((x, y) => x.lunes < y.lunes ? -1 : 1);
    if (!L.length) return; E.ocupado = true;
    try { for (const x of L) { CERRADAS.add(x.pedido.id); if (!await cerrarSemana(x)) break } } finally { E.ocupado = false }
  }
  /* el historial se cambia sobre la lista vigente y con control de versión: dos personas que guardan a la vez no se pisan */
  async function cambiarPedidos(fn, msg) {
    const a = A(), ruta = 'config/pedidos';
    for (let i = 0; i < 3; i++) {
      const v = a.db && a.db.ver ? a.db.ver(ruta) : 0;
      const r = await a.write(ruta, { lista: fn(guardados()) }, false, { base: v, onConflict: () => 'otra' });
      if (r !== 'otra') { if (r) { if (msg) a.toast(msg); a.render() } return r }
      if (!a.db.comprobar || !await a.db.comprobar()) break;
    }
    a.toast('Otra persona está guardando un pedido. Espera un momento y vuelve a intentar.'); return false;
  }
  async function guardarCfg(c, msg) {
    const ok = await A().write('config/pedido', P().limpiarConfig(c), false);
    if (ok) { if (msg) A().toast(msg); A().render() } return ok;
  }
  /* el logo de la empresa como PNG para la planilla; sin logo (o si no se puede leer) va el nombre */
  async function logoPng() {
    try {
      const a = A(), id = a.EMP && a.EMP().logo; if (!id) return null;
      const r = await fetch(a.img(id), { credentials: 'same-origin' }); if (!r.ok) return null;
      const b = await createImageBitmap(await r.blob()), k = Math.min(1, 600 / Math.max(b.width, b.height)), v = document.createElement('canvas');
      v.width = Math.max(1, Math.round(b.width * k)); v.height = Math.max(1, Math.round(b.height * k)); v.getContext('2d').drawImage(b, 0, 0, v.width, v.height);
      const png = await new Promise(ok => v.toBlob(ok, 'image/png')); return png ? { png: new Uint8Array(await png.arrayBuffer()), w: v.width, h: v.height } : null;
    } catch (e) { return null }
  }
  /* la ficha subida en Configuración; se guarda en memoria para no bajarla en cada pedido */
  const FICHA = { blob: '', datos: null };
  async function ficha() {
    const pl = cfg().plantilla; if (!pl) return null;
    if (FICHA.blob !== pl.blob) {
      const r = await fetch(A().img(pl.blob), { credentials: 'same-origin' }).catch(() => null);
      if (!r || !r.ok) throw new Error('no se pudo leer la ficha guardada; revisa la conexión o súbela otra vez en Configuración');
      FICHA.datos = new Uint8Array(await r.arrayBuffer()); FICHA.blob = pl.blob;
    }
    return FICHA.datos;
  }
  async function subirFicha(datos, nombre) {
    const a = A(); if (!a.assets) throw new Error('tu perfil no permite subir archivos o no hay conexión');
    const T = await P().abrirPlantilla(window.JSZip, datos);
    const r = await a.assets.upload(new Blob([datos], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
    return { pl: { blob: r.id, nombre }, T };
  }
  const aB64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode(...u8.subarray(i, i + 8192)); return btoa(s) };
  const deB64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  async function descargar(p, nota) {
    const a = A(); if (!a.dl || !window.JSZip) { a.toast('La descarga no está disponible en este equipo'); return }
    const emp = ((a.S().config || {}).empresa || {}).nombre || '';
    try {
      const f = await ficha(), x = f ? await P().llenarPlantilla(window.JSZip, f, p) : { data: await P().aXlsx(window.JSZip, P().hojasPedido(p, emp, await logoPng())), faltan: [] };
      await a.dl.save({ filename: nombreArchivo(['Insumos_semana', p.semana || p.ts.slice(0, 10), p.anio].filter(Boolean).join('_')) + '.xlsx', data: new Blob([x.data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }) });
      if (x.faltan.length) a.modal('Falta agregar en la ficha', `<p>La ficha se generó, pero estos insumos no tienen fila en tu Excel. Agrégalos a mano o sube una ficha que los tenga:</p><ul>${x.faltan.map(l => `<li>${h(l.sku)} ${h(l.desc)}: <b>${fmt(l.cant)} ${h(l.um)}</b></li>`).join('')}</ul>`, '', '#modal2');
      else a.toast(`Ficha de insumos${p.semana ? ' de la semana ' + p.semana : ''} generada${nota || ''}`);
    }
    catch (e) { if (!e || e.code !== 'declined') a.toast('No se pudo descargar: ' + (e && e.message || e)) }
  }
  const actual = () => P().resumen(E.prog, P().calcular(E.prog, cfg(), E.ajustes, E.manual, stock()), A().yo ? A().yo() : '', new Date().toISOString(), { ajustes: { ...E.ajustes }, manual: { ...E.manual }, lunes: (datos().pan.semanas.find(x => x.hoja === E.hoja) || {}).lunes });

  /* --- pestaña Pedido --- */
  const nomSemana = x => (x.semana != null ? 'Semana ' + x.semana : x.hoja) + (x.nota ? ' ' + x.nota : '');
  /* lo que conviene saber de la semana elegida antes de pedir */
  function avisosSemana(x) {
    const av = []; if (!x) return av;
    if (x.igualA.length) av.push(`El programa de la semana ${x.semana ?? x.hoja} es idéntico al de la semana ${x.igualA.join(', ')}: puede ser una hoja copiada que falta actualizar.`);
    if (x.versiones > 1) av.push(`El Excel trae ${x.versiones} versiones de la semana ${x.semana}. Esta es la hoja «${x.hoja.trim()}».`);
    if (x.enCelda != null && x.semana != null && String(x.enCelda) !== String(x.semana)) av.push(`Dentro de la hoja «${x.hoja.trim()}» dice semana ${x.enCelda}. Se usa la del nombre de la hoja: ${x.semana}.`);
    return av;
  }
  const dia = f => { const [y, m, d] = String(f).split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString(window.Region ? Region.idioma() : 'es-CL', { day: 'numeric', month: 'long', timeZone: 'UTC' }) };
  const rango = l => `del ${dia(l)} al ${dia(P().masDias(l, 6))}`;
  const listaAv = av => av.length ? `<p class="rec" role="note">${av.map(h).join('<br>')}</p>` : '';
  /* «Queso duro 9 → 6 tinas (jueves 9.000 → 6.000 kg)»: lo que el Excel trae restado a mano */
  const nomDia = (g, i) => Number.isInteger(g.lun) ? new Date(Date.UTC(2024, 0, 1 + i - g.lun)).toLocaleDateString(window.Region ? Region.idioma() : 'es-CL', { weekday: 'long', timeZone: 'UTC' }) : '';
  const diasCorte = (g, x) => x.dias.map(d => `${nomDia(g, d.i)} ${fmt(d.antes)} → ${fmt(d.ahora)} kg`.trim()).join(', ');
  /* ped: el pedido ya hecho; si se pidió con la cantidad original, no hay nada que avisar */
  function avisoCorte(hoja, ped) {
    const g = datos().progs.find(p => p.hoja === hoja), R = (g ? P().recortes(g, cfg()) : []).filter(x => !ped || (ped.prods || []).some(p => p.cod === x.cod && p.tinas === x.tinas)); if (!R.length) return '';
    return `<p class="pdcut">El Excel trae producción restada a mano: ${R.map(x => `<b>${h(x.nombre)} ${x.tinasAntes} → ${x.tinas} tinas</b>`).join(', ')}. ${ped ? 'Se pidió con lo rebajado.' : 'El pedido usa lo rebajado. Si no corresponde, ajústalo antes de pedir.'}</p>`;
  }
  /* la revisión de una semana, con sus ajustes a mano */
  function revisionDe(hoja, r) {
    const g = datos().progs.find(p => p.hoja === hoja), aj = E.prog && E.hoja === hoja ? E : E.borr[hoja] || {}; if (!g) return [];
    return P().revisar(g, cfg(), r || P().calcular(g, cfg(), aj.ajustes, aj.manual, stock(hoja)), fmt);
  }
  function avisoRevision(hoja) {
    const R = revisionDe(hoja), malo = R.filter(x => x.nivel === 'error'), guia = R.find(x => x.id === 'guia'), n = R.filter(x => x.nivel === 'ojo' && x !== guia).length;
    return (guia ? `<p class="pdcut">${h(guia.texto)}</p>` : '') + (malo.length ? `<p class="pdcut"><b>No cuadra:</b> ${malo.map(x => h(x.texto)).join('<br>')}</p>` : n ? `<p class="sm">${n === 1 ? 'Hay 1 punto' : `Hay ${n} puntos`} por confirmar: están en «Revisar o ajustar».</p>` : '');
  }
  function tRevision(R) {
    const w = A().canW, por = n => R.filter(x => x.nivel === n), malo = por('error'), ojo = por('ojo'), bien = [...por('ok'), ...por('info')]; if (!R.length) return '';
    const li = x => `<li class="pdr-${x.nivel}">${h(x.texto)}${w && x.id === 'libro' && x.i != null ? `<div class="row"><button class="sm" data-pd="rlibro" data-i="${x.i}" data-n="${x.libro}">Usar lo del libro</button><button class="sm" data-pd="rlibro" data-i="${x.i}">La receta está bien</button></div>` : ''}</li>`;
    return `<section class="card" id="pdrev" tabindex="-1" aria-labelledby="pdrevt"><h2 id="pdrevt" style="margin-top:0">Revisión del cruce <span class="chip ${malo.length || ojo.length ? 'warnc' : 'okc'}">${malo.length ? 'No cuadra' : ojo.length ? `${ojo.length} por confirmar` : 'Todo cuadra'}</span></h2>
     <p class="sm mut">Programa, recetas, Libro de Producto y bodega, contrastados para esta semana.</p>
     ${malo.length || ojo.length ? `<ul class="pdrev">${[...malo, ...ojo].map(li).join('')}</ul>` : ''}
     ${bien.length ? malo.length || ojo.length ? `<details class="pde" data-pdt="rev" ${E.abiertos.has('rev') ? 'open' : ''}><summary>Lo que se comprobó (${bien.length})</summary><ul class="pdrev">${bien.map(li).join('')}</ul></details>` : `<ul class="pdrev">${bien.map(li).join('')}</ul>` : ''}</section>`;
  }
  /* la próxima semana sin pedir, con un botón por versión del programa */
  function proximo(x) {
    const w = A().canW, varias = x.hojas.length > 1;
    return `<p class="eyebrow" style="margin:0">${x.esta ? 'Falta el pedido de esta semana' : 'Siguiente pedido de insumos'}</p><h2 id="pdprox">Semana ${h(x.semana)} <span class="sm mut">${h(rango(x.lunes))}</span></h2>
     ${varias ? `<p class="sm">El programa trae ${x.hojas.length} versiones de esta semana: elige la que vale.</p>` : ''}
     ${x.hojas.map(y => `<p style="margin:.2em 0 .6em">${varias ? `<b>${h(y.hoja.trim())}</b>: ` : ''}${fmt(y.tinas)} tinas · ${fmt(y.kg)} kg de queso${y.igualA.length ? ` · <span class="pc">idéntica a la semana ${h(y.igualA.join(', '))}: puede faltar actualizarla</span>` : ''}</p>${E.borr[y.hoja] ? '<p class="pdcut">Tienes cambios en esta semana sin generar: el pedido saldrá con ellos.</p>' : avisoCorte(y.hoja)}${avisoRevision(y.hoja)}
      <div class="row"><button class="p" data-pd="semana" data-id="${h(y.hoja)}">Generar pedido${varias ? ' con esta' : ` de la semana ${h(x.semana)}`}</button><button data-pd="detalle" data-id="${h(y.hoja)}">Revisar o ajustar</button></div>`).join('')}
     <p class="sm mut" style="margin:10px 0 0">Calcula los insumos y descarga la ficha en Excel${w && !E.mem ? '; el pedido queda guardado' : ''}.</p>`;
  }
  function cambio(d) {
    const w = A().canW, T = d.tinas.slice(0, 6).map(x => `${h(x.nombre)} ${fmt(x.antes)} → ${fmt(x.ahora)}`).join(' · ') + (d.tinas.length > 6 ? ` y ${d.tinas.length - 6} más` : '');
    return `<section class="card"><h2 style="margin-top:0">La semana ${h(d.semana)} cambió después de pedirla</h2>
     <p>${d.tinasAntes !== d.tinasAhora ? `Se pidió para <b>${fmt(d.tinasAntes)}</b> tinas y ahora son <b>${fmt(d.tinasAhora)}</b>.` : d.tinas.length ? 'El total de tinas es el mismo, pero cambió la mezcla de productos.' : 'Cambiaron las recetas o los insumos.'}${T ? ` ${T}.` : ''}</p>
     ${d.insumos.length ? `<details><summary>Consumo que cambia (${d.insumos.length} ${d.insumos.length === 1 ? 'insumo' : 'insumos'})</summary><div class="tw"><table class="cqt"><thead><tr><th scope="col">Insumo</th><th scope="col" class="num">Pedido</th><th scope="col" class="num">Ahora</th><th scope="col" class="num">Diferencia</th></tr></thead><tbody>${d.insumos.map(x => `<tr><td>${h(x.sku)} ${h(x.desc)}</td><td class="num">${fmt(x.antes)}</td><td class="num">${fmt(x.ahora)}</td><td class="num"><b>${x.ahora > x.antes ? '+' : '−'}${fmt(Math.abs(x.ahora - x.antes))}</b> ${h(x.um)}</td></tr>`).join('')}</tbody></table></div></details>` : ''}
     ${d.recibido ? '<p class="sm">Este pedido ya se recibió: pide solo la diferencia.</p>' : ''}
     ${w ? `<div class="row" style="margin-top:10px">${d.recibido ? '' : `<button class="p" data-pd="semana" data-id="${h(d.hoja)}">Actualizar el pedido</button>`}<button data-pd="igual" data-id="${h(d.pedido.id)}">Dejarlo como está</button></div>` : ''}</section>`;
  }
  const cierre = x => `<section class="card"><h2 style="margin-top:0">La semana ${h(x.pedido.semana)} terminó: pon al día el inventario</h2><p class="sm">${[x.recibir ? 'suma lo pedido' : '', x.consumir ? 'descuenta lo producido según las recetas' : ''].filter(Boolean).join(' y ').replace(/^./, c => c.toUpperCase())}. Si llegó o se produjo otra cosa, corrígelo con un conteo.</p>
     <div class="row"><button class="p" data-pd="cerrar" data-id="${h(x.pedido.id)}">Cerrar la semana ${h(x.pedido.semana)}</button></div></section>`;
  function elegir(D, abierto) {
    const L = D.pan.semanas, n = new Set(L.map(x => x.semana ?? x.hoja)).size;
    /* de un año entero, a la vista solo las más nuevas; el resto, a un clic */
    const corte = L.length > 16 ? L.map(x => x.lunes || '').sort().reverse()[11] : '', nuevas = L.filter(x => !corte || (x.lunes || '') >= corte), viejas = L.filter(x => !nuevas.includes(x));
    /* una semana ya pedida (o con cambios a medias) se abre; no se vuelve a generar sin querer */
    const boton = x => `<button data-pd="${x.pedido || E.borr[x.hoja] ? 'detalle' : 'semana'}" data-id="${h(x.hoja)}" ${x.vacia ? 'disabled' : ''}><b>${h(nomSemana(x))}</b><span class="sm">${x.vacia ? 'Sin producción de queso' : `${fmt(x.tinas)} tinas · ${fmt(x.kg)} kg`}</span>${x.pedido ? '<span class="sm pdya">Pedida: abrir</span>' : ''}${E.borr[x.hoja] ? '<span class="sm pdojo">Con cambios sin generar</span>' : ''}${x.igualA.length ? `<span class="sm pdojo">Igual a la ${h(x.igualA.join(', '))}</span>` : ''}</button>`;
    return `<details class="card" data-pdt="semanas" ${abierto || E.abiertos.has('semanas') ? 'open' : ''}><summary><b id="pdsem" tabindex="-1">¿De qué semana quieres hacer el pedido?</b> <span class="sm mut">(${n})</span></summary>
     <p class="sm mut">El Excel trae ${n} ${n === 1 ? 'semana' : 'semanas'}${L.length > n ? ` en ${L.length} hojas (algunas tienen más de una versión)` : ''}. Haz clic en la semana: se genera la ficha de insumos en Excel y queda abierta por si hay que ajustarla. Si ya está pedida, solo se abre.</p>
     <div class="pdsems">${nuevas.map(boton).join('')}</div>${viejas.length ? `<details class="pdvie" data-pdt="viejas" ${E.abiertos.has('viejas') ? 'open' : ''}><summary>Ver las ${viejas.length} anteriores</summary><div class="pdsems">${viejas.map(boton).join('')}</div></details>` : ''}</details>`;
  }
  /* lo ya pedido desde esta semana en adelante, para ajustarlo o bajarlo otra vez sin buscarlo */
  function pedidasAhora(D) {
    const hoy = P().lunesHoy(A().today()), cam = new Set(D.pan.cambios.map(x => x.pedido.id));
    const L = D.pan.semanas.filter(x => x.pedido && !x.vacia && x.lunes && x.lunes >= hoy && !cam.has(x.pedido.id) && (!x.pedido.hoja || x.pedido.hoja === x.hoja)).sort((a, b) => a.lunes < b.lunes ? -1 : 1).slice(0, 4);
    return L.length ? `<section class="card" aria-label="Pedidos hechos"><h2 style="margin-top:0">Pedidos hechos</h2><ul class="pdhechos">${L.map(x => `<li><div><b>Semana ${h(x.semana)}</b> <span class="sm mut">${h(rango(x.lunes))}</span><div class="sm">${fmt(x.pedido.tinas)} tinas · ${P().pedidas(x.pedido).length} insumos · pedida el ${h(cuando(x.pedido.ts))}${x.pedido.recibido ? ' · <span class="chip okc">Recibida</span>' : ''}${E.borr[x.hoja] ? ' · <span class="chip warnc">Con cambios sin generar</span>' : ''}</div>${avisoCorte(x.hoja, x.pedido)}</div>
     <div class="row"><button data-pd="detalle" data-id="${h(x.hoja)}">Revisar o ajustar</button><button data-pd="hxls" data-id="${h(x.pedido.id)}">Descargar ficha</button></div></li>`).join('')}</ul></section>` : '';
  }
  function tPrograma(D) {
    const pr = D.pr, hay = pr.hojas.length > 0, ult = D.pan.ultima;
    return `<section class="card"><h2 style="margin-top:0">Programa de producción</h2>
     ${E.leyendo ? '<p role="status" class="mut">Leyendo el programa…</p>' : hay ? `<p class="pdarch" style="margin:0 0 4px"><b>${h(pr.archivo)}</b></p><p class="sm mut" style="margin-top:0">Subido el ${h(cuando(pr.ts))}${pr.por ? ' por ' + h(pr.por) : ''}.${E.mem ? ' Solo en este equipo: no quedó guardado.' : ''}</p>` : '<p class="mut">Súbelo una vez: queda guardado y las semanas siguientes ya no lo piden.</p>'}
     ${D.viejo ? '<p class="rec" role="note">Cambiaron las columnas u hojas con que se lee el programa: vuelve a subir el Excel.</p>' : ''}
     ${hay && !D.viejo && !pr.control && !E.leyendo ? '<p class="rec" role="note">Vuelve a subir el Excel una vez: así la app contrasta tus tinas con el total y la leche del programa, y avisa cuando trae producción restada a mano.</p>' : ''}
     ${hay && D.pan.faltaPrograma && !E.leyendo ? `<p class="rec" role="note">${ult ? `El programa llega hasta la semana ${h(ult.semana)}` : 'El programa no trae semanas con fecha'}. Sube el Excel actualizado para pedir lo que sigue.</p>` : ''}
     <div class="row"><button class="${hay && !D.pan.faltaPrograma ? '' : 'p'}" data-pd="abrir" data-f="pdfile">${hay ? 'Subir programa actualizado' : 'Cargar programa (.xlsx)'}</button><input id="pdfile" type="file" accept=".xlsx,.xlsm,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden></div>
     ${E.error ? `<p class="pc" role="alert">${h(E.error)}</p>` : ''}</section>`;
  }
  /* la portada del pedido: lo que toca hacer, y nada más que confirmar */
  function tResumen() {
    const D = datos(), S = D.pan.siguientes, w = A().canW;
    if (!D.progs.length || E.leyendo) return tPrograma(D);
    const listo = !S.length && D.pan.ultima && D.pan.ultima.pedido, alDia = listo && !D.pan.cambios.length;
    return `${S.length ? `<section class="card nxt" aria-labelledby="pdprox">${proximo(S[0])}${S[1] ? `<p class="sm" style="margin:8px 0 0">Después: semana ${h(S[1].semana)}, ${h(rango(S[1].lunes))}${S[1].hojas.length === 1 ? ` · <button class="lnk" data-pd="semana" data-id="${h(S[1].hojas[0].hoja)}">Generarla también</button>` : ''}</p>` : ''}</section>` : alDia ? `<section class="card"><p style="margin:0"><b>Al día:</b> ya están pedidos los insumos hasta la semana ${h(D.pan.ultima.semana)}.</p></section>` : ''}
     ${D.pan.cambios.map(cambio).join('')}${pedidasAhora(D)}${w ? D.pan.porCerrar.map(cierre).join('') : ''}${elegir(D, E.recien || !S.length && !listo)}${tPrograma(D)}`;
  }
  /* --- detalle de una semana: tinas, cambios, insumos y comparación con otra ficha --- */
  function filaTinas(p, corte) {
    const w = A().canW, g = E.prog, id = h(p.cod), nom = h(p.nombre || p.cod);
    const dias = Number.isInteger(g.lun) && p.kgTina ? (g.dias[p.cod] || []).map((k, i) => k > 0 ? `${nomDia(g, i).slice(0, 3)} ${fmt(Math.round(k / p.kgTina * 100) / 100)}` : '').filter(Boolean).join(' · ') : '';
    return `<li class="pdp${p.ajustado ? ' pdcam' : ''}"><div class="pdpn"><b>${nom}</b>
      <div class="sm mut">${p.kg ? `${fmt(p.kg)} kg ÷ ${fmt(p.kgTina)} kg por tina = ${p.tinasCalc}${dias ? `<br>${h(dias)}` : ''}` : 'No está en el programa de esta semana'}</div>
      ${corte ? `<p class="pdcut">En el Excel viene restado a mano: ${h(diasCorte(g, corte))}. Antes eran ${corte.tinasAntes} tinas.${w && p.tinas !== corte.tinasAntes ? ` <button class="lnk" data-pd="tinas" data-id="${id}" data-n="${corte.tinasAntes}">Usar ${corte.tinasAntes} tinas</button>` : ''}</p>` : ''}
      ${p.ajustado ? `<div class="sm"><span class="chip warnc">Programa: ${p.tinasCalc}</span>${w ? ` <button class="lnk" data-pd="tinas" data-id="${id}" data-n="${p.tinasCalc}">Volver a ${p.tinasCalc}</button>` : ''}</div>` : ''}</div>
      ${w ? `<div class="pdst" role="group" aria-label="Tinas de ${nom}"><button id="pdm1-${id}" data-pd="tinas" data-id="${id}" data-d="-1" aria-label="Una tina menos de ${nom}" ${p.tinas ? '' : 'disabled'}>−</button><input type="number" min="0" step="1" inputmode="numeric" id="pdt-${id}" data-pd="ajuste" data-id="${id}" value="${p.tinas}" aria-label="Tinas de ${nom}"><button id="pdp1-${id}" data-pd="tinas" data-id="${id}" data-d="1" aria-label="Una tina más de ${nom}">+</button></div>` : `<b class="pdn">${p.tinas} tinas</b>`}</li>`;
  }
  /* de dónde sale cada cantidad; con más de dos quesos se pliega */
  function calculo(l) {
    const um = h(l.umReceta || l.um), fija = l.cant > 0 && E.manual[l.id] == null ? 'Cantidad fija de cada semana.' : '';
    if (!l.calculado && l.fuera) return 'Esta semana no se produce lo que lo usa.';
    if (!l.det.length) return l.calculado ? '' : fija;
    const t = l.det.map(d => `${h(d.nombre)}: ${d.tinas} × ${fmt(d.porTina)} = ${fmt(d.cant)}`), ex = !l.calculado ? `${fija ? fija + ' ' : ''}La semana usa ${fmt(l.consumo)} ${um}.` : l.origen !== 'Ajuste manual' && l.cant !== l.consumo ? `Se usan ${fmt(l.consumo)} ${um}${l.contenido ? `; cada ${h(l.um)} trae ${fmt(l.contenido)} ${um}` : l.cant > l.neto && l.envase > 1 ? `; se pide en envases de ${fmt(l.envase)}` : ''}.` : '';
    return l.det.length < 3 ? `${t.join(' · ')}${ex ? '. ' + ex : ''}` : `${ex} <details class="pdaj" data-pdt="c-${h(l.id)}" ${E.abiertos.has('c-' + l.id) ? 'open' : ''}><summary>Lo usan ${l.det.length} quesos: ver cálculo</summary>${t.join('<br>')}</details>`;
  }
  /* necesita, hay, se pide y quedará, en la unidad de la receta: con envases, lo que sobra queda abierto para la semana siguiente */
  function balance(l) {
    if (!l.calculado || !(l.neto > 0) || !(l.hay > 0 || P().envaseDe(l) || l.queda)) return '';
    const k = l.contenido || 1, um = h(l.umReceta && l.contenido ? l.umReceta : l.um), n = v => `${fmt(v * k)} ${um}`, con = v => { const t = v > 0 && desg(l, v); return t && t !== `${fmt(v * k)} ${l.um}` ? ` (${h(t)})` : '' };
    return `<div class="sm pdbal">Necesita <b>${n(l.necesita)}</b>${cfg().descontarStock ? ` · hay <b>${n(l.hay)}</b>${con(l.hay)}` : ''} · se pide <b>${n(l.cant)}</b> · ${l.queda < 0 ? `<b class="pdneg">faltarán ${n(-l.queda)}</b>` : `quedará <b>${n(l.queda)}</b>${con(l.queda)}`}</div>`;
  }
  const tDif = (L, a, b) => `<div class="tw"><table class="cqt"><thead><tr><th scope="col">Insumo</th><th scope="col" class="num">${a}</th><th scope="col" class="num">${b}</th></tr></thead><tbody>${L.map(x => `<tr><td>${h(x.sku)} ${h(x.desc)}</td><td class="num">${fmt(x.antes)}</td><td class="num"><b>${fmt(x.ahora)}</b> ${h(x.um)}</td></tr>`).join('')}</tbody></table></div>`;
  function comparacion(r) {
    const w = A().canW, x = E.cmp;
    const pedir = `<div class="row"><button data-pd="abrir" data-f="pdcmp">${x ? 'Comparar otra ficha' : 'Elegir ficha (.xlsx)'}</button>${x ? '<button class="lnk" data-pd="cmpx">Cerrar comparación</button>' : ''}<input id="pdcmp" type="file" accept=".xlsx,.xlsm,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden></div>`;
    if (!x) return `<section class="card" id="pdcomp" tabindex="-1"><h2 style="margin-top:0">¿Tienes otra ficha de esta semana?</h2><p class="sm mut">Súbela y verás en qué se diferencia, por qué, y podrás dejar este pedido igual a ella.</p>${pedir}</section>`;
    const c = P().compararFicha(x.T, r), i = c.igual ? null : P().igualarFicha(x.T, E.prog, cfg(), E.ajustes, stock()), otra = c.semana != null && E.prog.semana != null && String(c.semana) !== String(E.prog.semana);
    const t = c.tinas, difT = t.ficha != null && t.ficha !== t.sistema;
    return `<section class="card" id="pdcomp" tabindex="-1"><h2 style="margin-top:0">Comparación con ${h(x.nombre)}</h2>
     ${otra ? `<p class="rec" role="note">Ojo: esa ficha dice semana ${h(c.semana)} y este pedido es de la ${h(E.prog.semana)}.</p>` : ''}
     ${c.igual ? `<p class="pdok"><b>Son iguales:</b> las mismas ${fmt(r.tinas)} tinas y las mismas cantidades en los ${c.iguales} insumos.</p>` : `
     <p>${difT ? `Esa ficha es para <b>${fmt(t.ficha)}</b> tinas y este pedido para <b>${fmt(t.sistema)}</b>. ` : ''}${c.dif.length === 1 ? 'Cambia 1 insumo' : c.dif.length ? `Cambian ${c.dif.length} insumos` : 'Las cantidades de insumos son las mismas'}${c.dif.length ? ` y ${c.iguales} son iguales` : ''}.</p>
     ${i.prod ? `<p class="pdok"><b>Por qué:</b> ${i.resto.length || i.no.length ? 'la diferencia de tinas calza con' : 'toda la diferencia es'} <b>${h(i.prod.nombre)}</b>: esa ficha cuenta ${i.prod.ahora} tinas y aquí hay ${i.prod.antes}.</p>` : difT ? '<p class="rec" role="note">La diferencia de tinas no calza con un solo queso. Corrige las tinas arriba y la comparación se actualiza sola.</p>' : ''}
     ${c.dif.length ? tDif(c.dif.map(d => ({ ...d, antes: d.sistema, ahora: d.ficha, um: d.unidad || d.um })), 'Este pedido', 'Esa ficha') : ''}
     ${i.no.length ? `<p class="sm mut">No se puede copiar: ${i.no.map(d => `${h(d.desc)} (${d.unidad ? 'está en otra unidad' : 'no tiene fila en esa ficha'})`).join(', ')}.</p>` : ''}
     ${w && (i.prod || i.resto.length) ? `<p><button class="p" data-pd="igualar">Dejar este pedido igual a esa ficha</button></p>` : ''}`}${pedir}</section>`;
  }
  function tPedido() {
    if (!E.prog) return tResumen();
    const c = cfg(), w = A().canW, D = datos(), dis = dispo(E.hoja), st = dis.stock, prev = dis.semanas, r = P().calcular(E.prog, c, E.ajustes, E.manual, st), base = P().calcular(E.prog, c, {}, {}, st), conSt = c.descontarStock || hayStock(), pide = r.lineas.filter(l => l.cant > 0);
    const sem = D.pan.semanas.find(x => x.hoja === E.hoja), ped = sem && sem.pedido, rec = ped && (ped.recibido || inv().aplicados[ped.id + ':recibido']), mismo = !!ped && P().mismoPedido(ped, r), av = avisosSemana(sem);
    if (rec && !mismo) av.push('Este pedido ya se recibió: el guardado no cambia. La ficha nueva trae el total, así que pide solo la diferencia.');
    const con = r.prods.filter(p => p.receta && (p.kg || p.tinas)), sin = r.prods.filter(p => !p.receta && p.kg && !p.tinas), otros = r.prods.filter(p => p.receta && !p.kg && !p.tinas), cortes = P().recortes(E.prog, c);
    const camT = r.prods.filter(p => p.receta && p.ajustado), camI = P().cambiosDe(base, r), aMano = r.lineas.filter(l => E.manual[l.id] != null), hay = camT.length || aMano.length;
    const estado = !ped ? ['warnc', 'Sin pedir'] : mismo ? ['okc', `Pedida el ${cuando(ped.ts)}`] : ['warnc', 'Cambios sin generar'];
    const antes = Object.fromEntries(camI.map(x => [x.id, x.antes])), ceros = r.lineas.filter(l => !(l.cant > 0 || l.guia > 0 || l.neto > 0 || l.consumo > 0 || E.manual[l.id] != null)).length;
    let area = '';
    const filas = r.lineas.filter(l => l.cant > 0 || l.neto > 0 || l.consumo > 0 || l.guia > 0 || E.manual[l.id] != null || E.todos).map(l => {
      const cab = l.area !== area ? (area = l.area, `<tr><th colspan="${conSt ? 5 : 4}" scope="rowgroup" class="pdarea">${h(l.area || 'Sin área')}</th></tr>`) : '', m = E.manual[l.id] != null, sm = m ? P().calcular(E.prog, c, E.ajustes, { ...E.manual, [l.id]: undefined }, st).lineas.find(x => x.id === l.id).cant : null, det = calculo(l);
      return `${cab}<tr class="${l.cant > 0 ? 'pdon' : ''}${l.id in antes ? ' pdcam' : ''}"><td class="sm mut pdsku">${h(l.sku || '—')}</td><td>${h(l.desc)}${det ? `<div class="sm mut">${det}</div>` : ''}${balance(l)}${l.guia > 0 ? `<div class="sm"><span class="chip warnc">Sin receta</span> Guía: ${fmt(l.guia)} ${h(l.um)}. Escribe la cantidad si falta.</div>` : ''}${m ? `<div class="sm"><span class="chip warnc">Escrito a mano</span>${w ? ` <button class="lnk" data-pd="mvolver" data-id="${h(l.id)}">Volver a ${fmt(sm)}</button>` : ''}</div>` : l.id in antes ? `<div class="sm"><span class="chip warnc">Programa: ${fmt(antes[l.id])}</span></div>` : ''}</td><td class="num">${w ? `<input type="number" min="0" step="any" inputmode="decimal" class="pdq" id="pdm-${h(l.id)}" data-pd="manual" data-id="${h(l.id)}" value="${l.cant}" aria-label="Cantidad de ${h(l.desc)}">` : `<b>${fmt(l.cant)}</b>`}</td><td class="pdum">${h(l.um)}</td>${conSt ? `<td class="num sm pdstk">${l.sku ? l.contenido ? `${fmt(l.stock * l.contenido)} ${h(l.umReceta || l.um)}` : fmt(l.stock) : ''}</td>` : ''}</tr>`;
    }).join('');
    return `<div class="row pdsel" id="pdsel" tabindex="-1"><div><h2 style="margin:0">Pedido de la ${h(sem ? nomSemana(sem).toLowerCase() : 'semana')} <span class="chip ${estado[0]}">${h(estado[1])}</span></h2>${sem && sem.lunes ? `<p class="sm mut" style="margin:4px 0 0">${h(rango(sem.lunes))}</p>` : ''}</div><div class="row">${E.cmp ? '' : '<button data-pd="abrir" data-f="pdcmp">Comparar con otra ficha</button>'}<button data-pd="otra">Volver a las semanas</button></div></div>
    ${listaAv(av)}
    ${tRevision(revisionDe(E.hoja, r))}
    <section class="card"><h2 style="margin-top:0">Tinas por queso</h2><p class="sm mut">${w ? 'Vienen del programa. Si se va a hacer otra cantidad, cámbiala con − y +: los insumos se calculan solos.' : 'Vienen del programa.'}</p>
     <ul class="pdps">${con.map(p => filaTinas(p, cortes.find(x => x.cod === p.cod))).join('')}</ul>
     ${w && otros.length ? `<label class="pdotro sm">Agregar un queso que no está en el programa <select id="pdotro" data-pd="otro"><option value="">Elegir…</option>${otros.map(p => `<option value="${h(p.cod)}">${h(p.nombre || p.cod)}</option>`).join('')}</select></label>` : ''}
     ${sin.length ? `<details class="pde"><summary>${sin.length === 1 ? '1 producto no pide insumos: no tiene' : sin.length + ' productos no piden insumos: no tienen'} receta cargada</summary><p class="sm mut">${sin.map(p => `${h(p.nombre || p.cod)} (${fmt(p.kg)} kg)`).join(', ')}. Agrega sus recetas en Configuración para que entren al cálculo.</p></details>` : ''}</section>
    ${hay ? `<section class="card pdres"><div class="row" style="justify-content:space-between"><h2 style="margin:0">Tus cambios</h2>${w ? '<button data-pd="deshacer">Volver a lo del programa</button>' : ''}</div>
     <p>${[...camT.map(p => `${h(p.nombre || p.cod)}: <b>${p.tinasCalc} → ${p.tinas} tinas</b>`), ...aMano.map(l => `${h(l.desc)}: <b>${fmt(l.cant)} ${h(l.um)}</b> a mano`)].join('<br>')}</p>
     ${camI.length ? `<details data-pdt="camb" ${E.abiertos.has('camb') ? 'open' : ''}><summary>${camI.length === 1 ? 'Cambia 1 insumo' : `Cambian ${camI.length} insumos`}</summary>${tDif(camI, 'Programa', 'Ahora')}</details>` : '<p class="sm mut">No cambia ninguna cantidad de la ficha.</p>'}</section>` : ''}
    <section class="card"><h2 style="margin-top:0">Insumos a pedir</h2><p class="sm mut">${w ? 'Puedes escribir otra cantidad en cualquiera: vale solo para este pedido.' : ''}${c.descontarStock ? ' A lo calculado se le descuenta el stock del inventario.' : ''}${prev.length ? ` El stock es el que quedará al empezar esta semana: ya considera lo que llega y lo que se usa en la ${h(prev.join(' y la '))}, que aún no se cierra. De lo contado a mitad de semana se descuentan solo los días que faltaban por producir.` : ''}</p>
     <div class="tw"><table class="cqt pdt"><caption class="sr">Pedido de insumos</caption><thead><tr><th scope="col" class="pdsku">SKU</th><th scope="col">Descripción</th><th scope="col" class="num">Cantidad</th><th scope="col">U.M.</th>${conSt ? '<th scope="col" class="num">Stock</th>' : ''}</tr></thead><tbody>${filas}</tbody></table></div>
     ${ceros || E.todos ? `<label class="ck"><input type="checkbox" id="pdtodos" data-pd="todos" ${E.todos ? 'checked' : ''}> Mostrar también los que van en cero (${ceros})</label>` : ''}
     <details class="pde"><summary>Cómo se calcula</summary><p class="sm mut">${c.sobrante ? `Tinas × receta, más un sobrante de ${fmt(c.sobrante * 100)} %.` : 'Tinas × receta, sin sobrante.'} Las tinas son los kilos de la semana divididos por los kilos por tina, hacia arriba. Solo se redondea lo que tiene envase configurado (por ejemplo, sacos de 25 kg).${c.excluir.length ? ` No se piden las áreas: ${h(c.excluir.join(', ').toLowerCase())}.` : ''}${!c.descontarStock && hayStock() ? ' El stock se muestra como referencia; para descontarlo, actívalo en Configuración.' : ''}</p></details></section>
    ${comparacion(r)}
    <div class="pdbar"><div role="status"><b>${fmt(r.tinas)} tinas</b> <span class="sm">${c.litrosTina ? `${fmt(r.litros)} litros · ` : ''}${pide.length} insumos</span></div><button class="p" data-pd="excel">${!ped ? 'Generar ficha' : mismo ? 'Descargar ficha' : 'Actualizar ficha'}</button></div>`;
  }

  /* --- pestaña Historial --- */
  function tHistorial() {
    const ap = inv().aplicados, L = guardados().map(p => ({ ...p, recibido: p.recibido || (ap[p.id + ':recibido'] ? { ts: ap[p.id + ':recibido'] } : null), consumido: p.consumido || (ap[p.id + ':consumido'] ? { ts: ap[p.id + ':consumido'] } : null) }));
    if (!L.length) return '<div class="empty">Aún no hay pedidos. Al generar la ficha de una semana, el pedido queda aquí, con quién lo hizo y cuándo.</div>';
    return `<ul class="tl">${L.map(p => `<li><b>Semana ${h(p.semana || '—')}</b> · ${h(cuando(p.ts))} · ${h(p.por || '')} · ${fmt(p.tinas)} tinas · ${P().pedidas(p).length} insumos
      ${p.recibido ? ` <span class="chip okc">Recibido ${h(String(p.recibido.ts || '').slice(0, 10))}</span>` : ''}${p.consumido ? ` <span class="chip">Consumo descontado ${h(String(p.consumido.ts || '').slice(0, 10))}</span>` : ''}
      <div class="row"><button class="sm" data-pd="hver" data-id="${h(p.id)}">Ver</button><button class="sm" data-pd="hxls" data-id="${h(p.id)}">Descargar Excel</button>${A().canW ? `${p.recibido ? '' : `<button class="sm" data-pd="hrec" data-id="${h(p.id)}">Recibir: sumar al inventario</button>`}${p.consumido ? '' : `<button class="sm" data-pd="hcon" data-id="${h(p.id)}">Producido: descontar consumo</button>`}<button class="sm x" data-pd="hdel" data-id="${h(p.id)}">Quitar</button>` : ''}</div></li>`).join('')}</ul>`;
  }
  function verGuardado(id) {
    const p = guardados().find(x => x.id === id); if (!p) return; let area = '';
    A().modal(`Pedido semana ${p.semana || '—'}`, `<p class="sm mut">${h(cuando(p.ts))} · ${h(p.por || '')} · ${fmt(p.tinas)} tinas</p>
     <div class="tw"><table class="cqt"><thead><tr><th>SKU</th><th>Descripción</th><th class="num">Cantidad</th><th>U.M.</th></tr></thead><tbody>${(p.lineas || []).filter(l => l.cant > 0 || l.hay > 0 && l.neto > 0).map(l => `${l.area !== area ? (area = l.area, `<tr><th colspan="4" class="pdarea">${h(l.area)}</th></tr>`) : ''}<tr><td class="sm mut">${h(l.sku)}</td><td>${h(l.desc)}${l.hay > 0 || l.queda > 0 ? `<div class="sm mut">${l.hay > 0 ? `Había ${h(desg(l, l.hay) || fmt(l.hay) + ' ' + l.um)}. ` : ''}${l.queda > 0 ? `Quedará ${h(desg(l, l.queda) || fmt(l.queda) + ' ' + l.um)}.` : ''}</div>` : ''}</td><td class="num"><b>${fmt(l.cant)}</b></td><td>${h(l.um)}</td></tr>`).join('')}</tbody></table></div>`,
      `<button class="p" data-pd="hxls" data-id="${h(p.id)}">Descargar Excel</button>`, '#modal2');
  }

  /* --- pestaña Inventario --- */
  function tInventario() {
    const a = A(), I = inv(), arts = P().articulos(cfg()), w = a.canW;
    if (!arts.length) return '<div class="empty">El inventario usa la lista de insumos del pedido. Configúrala primero.</div>';
    const neg = arts.filter(x => I.stock[x.sku] && I.stock[x.sku].cant < 0).length, conteo = I.movs.find(m => m.tipo === 'conteo');
    let area = '';
    const filas = arts.map(x => { const s = I.stock[x.sku], e = P().envaseDe(x), d = s && desg(x, s.cant);
      const cab = x.area !== area ? (area = x.area, `<tr><th colspan="${w ? 5 : 4}" scope="rowgroup" class="pdarea">${h(x.area || 'Sin área')}</th></tr>`) : '';
      return `${cab}<tr><td class="sm mut">${h(x.sku)}</td><td>${h(x.desc)}${d ? `<div class="sm"><b>${h(d)}</b></div>` : ''}${s ? `<div class="sm mut">${h(s.ts.slice(0, 16).replace('T', ' '))} · ${h(s.por)}</div>` : ''}</td><td class="num"><b class="${s && s.cant < 0 ? 'pdneg' : ''}">${s ? fmt(s.cant) : '—'}</b></td><td>${h(x.um)}</td>
        ${w ? `<td class="num">${e ? `<label class="pdenv"><span>${h(e.nombre || 'Envases')} de ${fmt(e.por)} ${h(e.um)}, cerrados</span><input type="number" min="0" step="1" inputmode="numeric" class="pdq" id="pde-${h(x.sku)}" data-env="${h(x.sku)}" aria-label="Envases cerrados de ${h(x.desc)}"></label><label class="pdenv"><span>${h(e.um)} en abiertos</span>` : ''}<input type="number" min="0" step="any" inputmode="decimal" class="pdq" id="pdi-${h(x.sku)}" data-sku="${h(x.sku)}" aria-label="${e ? h(e.um) + ' sueltos de' : 'Conteo de'} ${h(x.desc)}">${e ? '</label>' : ''}</td>` : ''}</tr>` }).join('');
    return `<div class="kpis kpis-s"><div class="card"><span>Artículos</span><b>${arts.length}</b></div><div class="card"><span>Con stock registrado</span><b>${arts.filter(x => I.stock[x.sku]).length}</b></div><div class="card"><span>Stock negativo</span><b>${neg}</b></div><div class="card"><span>Última toma</span><b>${conteo ? h(a.fmtD ? a.fmtD(conteo.fecha) : conteo.fecha) : '—'}</b></div></div>
     ${neg ? '<p class="rec" role="note">Hay artículos con stock negativo: se descontó más de lo que había registrado. Haz un conteo para corregirlo.</p>' : ''}
     <section class="card"><div class="row" style="justify-content:space-between"><h2 style="margin:0">Stock</h2><div class="row">${w ? '<button class="p" data-pd="iconteo">Guardar conteo</button>' : ''}<button data-pd="ixls">Descargar Excel</button></div></div>
      <p class="sm mut">${w ? 'Toma de inventario: escribe lo contado en «Conteo» (solo los que contaste) y pulsa «Guardar conteo». El stock queda igual a lo contado. Si viene en bidón o saco, anota los cerrados y, aparte, cuánto queda en los abiertos. ' : ''}Lo recibido de un pedido suma y el consumo de la producción resta (desde Historial).</p>
      <div class="tw"><table class="cqt pdt"><caption class="sr">Stock de insumos</caption><thead><tr><th scope="col">SKU</th><th scope="col">Descripción</th><th scope="col" class="num">Stock</th><th scope="col">U.M.</th>${w ? '<th scope="col" class="num">Conteo</th>' : ''}</tr></thead><tbody>${filas}</tbody></table></div></section>
     ${w ? `<section class="card"><h2 style="margin-top:0">Entrada o salida</h2><p class="sm mut">Para lo que llega o sale fuera de un pedido (devolución, merma, préstamo a otra planta).</p>
      <div class="pdgrid"><label>Insumo<select id="pdmsku">${arts.map(x => `<option value="${h(x.sku)}">${h(x.sku)} · ${h(x.desc)}</option>`).join('')}</select></label>
      <label>Tipo<select id="pdmtipo"><option value="entrada">Entrada (suma)</option><option value="salida">Salida (resta)</option></select></label>
      <label>Cantidad<input id="pdmcant" type="number" min="0" step="any" inputmode="decimal"></label><label>Medida<select id="pdmen"><option value="">La del inventario (U.M.)</option><option value="suelto">Suelto: L o kg de un envase abierto</option></select></label><label>Nota<input id="pdmnota" placeholder="Motivo"></label></div>
      <button data-pd="imov" style="margin-top:10px">Registrar</button></section>` : ''}
     <section class="card"><h2 style="margin-top:0">Movimientos</h2>${I.movs.length ? `<div class="tw"><table class="cqt"><thead><tr><th scope="col">Fecha</th><th scope="col">Tipo</th><th scope="col">SKU</th><th scope="col" class="num">Cantidad</th><th scope="col" class="num">Saldo</th><th scope="col">Referencia</th></tr></thead><tbody>
      ${I.movs.slice(0, 80).map(m => `<tr><td class="sm">${h(m.ts.slice(0, 16).replace('T', ' '))}<div class="sm mut">${h(m.por)}</div></td><td>${h(P().TIPOS_MOV[m.tipo])}</td><td class="sm">${h(m.sku)}</td><td class="num">${m.tipo === 'salida' ? '−' : m.tipo === 'entrada' ? '+' : '='}${fmt(m.cant)}</td><td class="num">${fmt(m.saldo)}</td><td class="sm">${h([m.ref, m.nota].filter(Boolean).join(' · '))}</td></tr>`).join('')}</tbody></table></div>` : '<p class="mut">Aún no hay movimientos. Parte con una toma de inventario.</p>'}</section>`;
  }

  /* --- pestaña Configuración: tablas editables --- */
  const TABLAS = {
    productos: { t: 'Productos', ayuda: 'Código tal como aparece en la columna de códigos del programa y kilos de queso por tina.', cols: [['cod', 'Código', 'text', 14], ['nombre', 'Nombre', 'text', 22], ['kgTina', 'Kg por tina', 'number', 8]], nuevo: { cod: '', nombre: '', kgTina: 1000 }, req: ['cod'] },
    recetas: { t: 'Recetas por tina', ayuda: 'Cantidad de cada insumo por tina, en la unidad del pedido (sobres, kg, L). Para un grupo intercambiable escribe @ y su identificador (ej.: @DVS50). «Según el libro»: lo que dice el Libro de Producto; si no coincide, se avisa en la revisión del pedido (vacío = sin contrastar; 0 = el libro no lo lleva).', cols: [['prod', 'Producto (código)', 'text', 14], ['insumo', 'SKU o @grupo', 'text', 12], ['cant', 'Por tina', 'number', 8], ['libro', 'Según el libro', 'number', 8]], nuevo: { prod: '', insumo: '', cant: 1, libro: null }, req: ['prod', 'insumo'] },
    insumos: { t: 'Insumos del pedido', ayuda: 'El orden es el del pedido. «Receta»: se calcula. «Manual»: se escribe la cantidad (la de aquí es la sugerida). Envase: se redondea hacia arriba a ese múltiplo (ej.: saco de 25 kg; 0 = sin redondear). «Solo si se produce»: códigos de producto separados por coma; si esa semana no se produce ninguno, la cantidad manual no se pide. Si la receta está en otra unidad (ej.: litros de cuajo) y se pide por bidón, escribe la «Unidad de la receta» y cuánto trae cada envase en «Contenido» (vacío o 0 = no se sabe).', cols: [['area', 'Área', 'text', 10], ['item', 'Ítem', 'text', 4], ['sku', 'SKU SAP', 'text', 8], ['desc', 'Descripción', 'text', 26], ['um', 'U.M.', 'text', 6], ['tipo', 'Tipo', 'sel', 8], ['envase', 'Envase', 'number', 6], ['manual', 'Cant. manual', 'number', 7], ['solo', 'Solo si se produce', 'text', 14], ['umReceta', 'Unidad de la receta', 'text', 6], ['contenido', 'Contenido', 'number', 6]], nuevo: { area: '', item: '', sku: '', desc: '', um: 'UND', tipo: 'manual', envase: 1, manual: null, solo: '', umReceta: '', contenido: 0 }, req: ['desc'] }
  };
  const VACIO = ['manual', 'libro']; // números que pueden quedar sin dato
  /* una fila nueva se completa en un formulario y se guarda entera (una fila vacía no se guardaría) */
  function formFila(t) {
    const T = TABLAS[t], c = cfg();
    const campo = ([f, l, tipo]) => tipo === 'sel' ? `<label for="pdn-${f}">${h(l)}</label><select id="pdn-${f}"><option value="manual">Manual</option><option value="receta">Receta</option></select>`
      : `<label for="pdn-${f}">${h(l)}${T.req.includes(f) ? ' *' : ''}</label><input id="pdn-${f}" ${tipo === 'number' ? 'type="number" step="any" min="0" inputmode="decimal"' : ''} value="${h(T.nuevo[f] ?? '')}" ${f === 'prod' ? 'list="pdn-prods"' : f === 'insumo' ? 'list="pdn-ins"' : ''}>`;
    A().modal('Agregar a ' + T.t.toLowerCase(), `<p class="sm mut">${h(T.ayuda)}</p>${T.cols.map(campo).join('')}
     <datalist id="pdn-prods">${c.productos.map(p => `<option value="${h(p.cod)}">${h(p.nombre)}</option>`).join('')}</datalist>
     <datalist id="pdn-ins">${[...c.grupos.map(g => ['@' + g.id, g.nombre]), ...c.insumos.filter(x => x.sku).map(x => [x.sku, x.desc])].map(([v, n]) => `<option value="${h(v)}">${h(n)}</option>`).join('')}</datalist>`,
      `<button class="p" data-pd="fok" data-t="${h(t)}">Agregar</button>`, '#modal2');
  }
  function tabla(k, c) {
    const T = TABLAS[k], L = c[k], w = A().canW;
    const cel = (x, i, [f, l, tipo]) => {
      const v = x[f] ?? '', id = `pdc-${k}-${i}-${f}`;
      if (!w) return `<td>${h(tipo === 'sel' ? (v === 'receta' ? 'Receta' : 'Manual') : v)}</td>`;
      if (tipo === 'sel') return `<td><select id="${id}" data-pd="cel" data-t="${k}" data-i="${i}" data-f="${f}" aria-label="${h(l)}"><option value="manual" ${v !== 'receta' ? 'selected' : ''}>Manual</option><option value="receta" ${v === 'receta' ? 'selected' : ''}>Receta</option></select></td>`;
      return `<td><input id="${id}" ${tipo === 'number' ? 'type="number" step="any" min="0" inputmode="decimal"' : ''} value="${h(v)}" data-pd="cel" data-t="${k}" data-i="${i}" data-f="${f}" aria-label="${h(l)}"></td>`;
    };
    return `<details class="card" data-pdt="${k}" ${E.abiertos.has(k) ? 'open' : ''}><summary><b>${h(T.t)}</b> <span class="sm mut">(${L.length})</span></summary><p class="sm mut">${h(T.ayuda)}</p>
     <div class="tw"><table class="cqt pdcfg"><thead><tr>${T.cols.map(([, l]) => `<th scope="col">${h(l)}</th>`).join('')}${w ? '<th></th>' : ''}</tr></thead><tbody>
     ${L.map((x, i) => `<tr>${T.cols.map(col => cel(x, i, col)).join('')}${w ? `<td><button class="x sm" data-pd="fdel" data-t="${k}" data-i="${i}" aria-label="Quitar fila">✕</button></td>` : ''}</tr>`).join('')}</tbody></table></div>
     ${w ? `<button class="sm" data-pd="fadd" data-t="${k}">+ Agregar fila</button>` : ''}</details>`;
  }
  function tConfig() {
    const a = A(), c = cfg(), w = a.canW, pg = c.programa;
    const campo = (id, l, v, extra) => `<label>${h(l)}<input id="${id}" value="${h(v)}" data-pd="par" ${w ? '' : 'disabled'} ${extra || ''}></label>`;
    return `<section class="card"><h2 style="margin-top:0">Cálculo y lectura del programa</h2><div class="pdgrid">
      ${campo('pd-sobrante', 'Sobrante (%)', Math.round(c.sobrante * 1000) / 10, 'type="number" min="0" step="any" inputmode="decimal"')}
      <label class="ck" style="align-self:end"><input type="checkbox" id="pd-desc" data-pd="par" ${c.descontarStock ? 'checked' : ''} ${w ? '' : 'disabled'}> Descontar el stock del inventario en lo calculado</label>
      <label class="ck" style="align-self:end"><input type="checkbox" id="pd-solo" data-pd="par" ${c.soloRecetas ? 'checked' : ''} ${w ? '' : 'disabled'}> Pedir solo lo que sale de las recetas (las cantidades fijas quedan como guía)</label>
      <label class="ck" style="align-self:end"><input type="checkbox" id="pd-cerrar" data-pd="par" ${c.cerrarSolo ? 'checked' : ''} ${w ? '' : 'disabled'}> Cerrar solas las semanas terminadas (suma lo pedido y descuenta lo producido)</label>
      ${campo('pd-litros', 'Litros por tina (0 = no mostrar)', c.litrosTina, 'type="number" min="0" step="any" inputmode="decimal"')}
      ${campo('pd-excluir', 'Áreas que no se piden (separadas por coma)', c.excluir.join(', '))}
      ${campo('pd-hoja', 'Hojas que son semanas (empiezan con…, expresión regular)', pg.hoja)}
      ${campo('pd-cod', 'Columna de códigos', pg.colCodigo, 'maxlength="3"')}
      ${campo('pd-desde', 'Kilos desde la columna', pg.desde, 'maxlength="3"')}
      ${campo('pd-hasta', 'hasta la columna', pg.hasta, 'maxlength="3"')}
      ${campo('pd-semana', 'Celda con el número de semana (si el nombre de la hoja no lo trae)', pg.celdaSemana, 'maxlength="8"')}</div></section>
     <section class="card"><h2 style="margin-top:0">Ficha del pedido (Excel)</h2><p class="sm mut">Sube la ficha de insumos que usa la planta. El pedido se escribe sobre ese mismo Excel: solo cambian la semana, las tinas, los litros y las cantidades. Las filas de aseo quedan sin cantidad.</p>
      <p>${c.plantilla ? `En uso: <b class="pdarch">${h(c.plantilla.nombre || 'ficha guardada')}</b>` : 'Aún no hay ficha: se usa un formato parecido.'}</p>
      ${w ? `<div class="row"><button data-pd="abrir" data-f="pdficha">${c.plantilla ? 'Cambiar ficha' : 'Subir ficha (.xlsx)'}</button><input id="pdficha" type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden>${c.plantilla ? '<button class="x" data-pd="fichadel">Quitar</button>' : ''}</div>` : ''}</section>
     ${c.grupos.length ? `<section class="card"><h2 style="margin-top:0">Insumos intercambiables en uso</h2><p class="sm mut">La receta pide «@grupo»; el pedido usa el SKU elegido aquí.</p><div class="pdgrid">${c.grupos.map((g, i) => `<label>${h(g.nombre || g.id)} <span class="sm mut">@${h(g.id)}</span><select data-pd="grupo" data-i="${i}" ${w ? '' : 'disabled'}>${g.opciones.map(o => `<option ${o === g.usar ? 'selected' : ''}>${h(o)}</option>`).join('')}</select></label>`).join('')}</div></section>` : ''}
     ${tabla('productos', c)}${tabla('recetas', c)}${tabla('insumos', c)}
     <section class="card"><h2 style="margin-top:0">Importar o respaldar</h2><p class="sm mut">La configuración completa (productos, recetas, grupos e insumos) en un archivo .json, para respaldarla o llevarla a otra planta. Importar reemplaza la actual.</p>
      <div class="row"><button data-pd="cfgexp">Descargar configuración (.json)</button>${w ? '<button data-pd="abrir" data-f="pdcfgimp">Importar configuración</button><input id="pdcfgimp" type="file" accept=".json,application/json" hidden>' : ''}</div></section>`;
  }

  function vista(q) {
    const c = cfg(), tab = (q && q.get('ver')) || (P().vacia(c) ? 'config' : 'pedido');
    const T = [['pedido', 'Pedido'], ['inventario', 'Inventario'], ['historial', `Historial (${guardados().length})`], ['config', 'Configuración']];
    return `<div class="pgh"><h1>Pedido de insumos</h1></div>
     <p class="mut">Del programa de producción sale el pedido de cada semana, en la ficha de la planta.</p>
     <div class="seg" role="tablist">${T.map(([k, t]) => `<a class="btn sm${k === tab ? ' on' : ''}" role="tab" aria-selected="${k === tab}" href="#pedido${k === 'pedido' ? '' : '?ver=' + k}">${h(t)}</a>`).join('')}</div>
     ${P().vacia(c) && tab !== 'config' ? '<p class="rec" role="note">Primero configura los productos, recetas e insumos (o importa la configuración).</p>' : ''}
     <div class="pdv">${tab === 'historial' ? tHistorial() : tab === 'inventario' ? tInventario() : tab === 'config' ? (P().vacia(c) ? `<p class="rec" role="note">Aún no hay configuración. Importa el archivo .json de tu planta o agrega los productos, recetas e insumos a mano.</p>` : '') + tConfig() : tPedido()}</div>`;
  }

  /* --- eventos --- */
  let espera = null;
  function cambiarCfg(fn, msg, despues) { const c = cfg(); fn(c); clearTimeout(espera); espera = setTimeout(async () => { if (await guardarCfg(c, msg) && despues) await despues() }, 0) }
  /* con otra configuración, la semana abierta se vuelve a leer del programa guardado */
  function releer() { if (E.prog) E.prog = datos().progs.find(p => p.hoja === E.hoja) || null; A().render() }
  const alCambiar = async e => {
    const t = e.target;
    if (t.id === 'pdfile' && t.files[0]) { const f = t.files[0]; t.value = ''; abrir(f); return }
    if (t.id === 'pdcmp' && t.files[0]) {
      const f = t.files[0]; t.value = '';
      try { E.cmp = { nombre: f.name, T: await P().abrirPlantilla(window.JSZip, new Uint8Array(await f.arrayBuffer())) }; A().render(); const s = document.getElementById('pdcomp'); if (s) { s.focus({ preventScroll: true }); s.scrollIntoView({ block: 'start' }) } }
      catch (err) { A().toast('No se pudo leer la ficha: ' + (err.message || err)) }
      return;
    }
    if (t.id === 'pdficha' && t.files[0]) {
      const f = t.files[0]; t.value = '';
      try { const { pl, T } = await subirFicha(new Uint8Array(await f.arrayBuffer()), f.name), c = cfg(), x = P().cruzarPlantilla(T, c.insumos.filter(i => !c.excluir.includes(i.area)));
        c.plantilla = pl; await guardarCfg(c, x.faltan.length ? `Ficha guardada. Sin fila en ella: ${x.faltan.map(l => l.sku || l.desc).join(', ')}` : 'Ficha guardada: tiene todos los insumos de la lista') }
      catch (err) { A().toast('No se pudo usar la ficha: ' + (err.message || err)) }
      return;
    }
    if (t.id === 'pdcfgimp' && t.files[0]) {
      const f = t.files[0]; t.value = '';
      try { const j = JSON.parse(await f.text()), c = P().limpiarConfig(j.pedido || j);
        if (P().vacia(c)) throw new Error('el archivo no trae productos ni insumos');
        if (!P().vacia(cfg()) && !confirm('Esto reemplaza la configuración actual del pedido. ¿Continuar?')) return;
        c.plantilla = j.ficha && j.ficha.datos ? (await subirFicha(deB64(j.ficha.datos), String(j.ficha.nombre || ''))).pl : cfg().plantilla; // la ficha viaja dentro del archivo
        if (await guardarCfg(c, `Configuración importada: ${c.productos.length} productos, ${c.recetas.length} líneas de receta y ${c.insumos.length} insumos`)) await releer() }
      catch (err) { A().toast('No se pudo importar: ' + (err.message || err)) }
      return;
    }
    const k = t.dataset && t.dataset.pd; if (!k) return;
    if (k === 'ajuste') { ponerTinas(t.dataset.id, t.value === '' ? NaN : Number(t.value)); setTimeout(pintar, 0) }
    else if (k === 'manual') {
      const id = t.dataset.id, l = P().calcular(E.prog, cfg(), E.ajustes, { ...E.manual, [id]: undefined }, stock()).lineas.find(x => x.id === id), n = Math.max(0, Number(t.value) || 0);
      if (t.value === '' || l && n === l.cant) delete E.manual[id]; else E.manual[id] = n; anotar(); setTimeout(pintar, 0);
    }
    else if (k === 'otro') { if (t.value) { const id = 'pdt-' + t.value; ponerTinas(t.value, 1); A().render(); const x = document.getElementById(id); if (x) { x.focus(); x.select() } } }
    else if (k === 'todos') { E.todos = t.checked; pintar() }
    else if (k === 'grupo') cambiarCfg(c => { c.grupos[+t.dataset.i].usar = t.value }, 'Guardado');
    else if (k === 'cel') cambiarCfg(c => { const f = t.dataset.f, x = c[t.dataset.t][+t.dataset.i]; if (!x) return; x[f] = t.type === 'number' ? (t.value === '' ? (VACIO.includes(f) ? null : 0) : Number(t.value)) : t.value; if (t.dataset.t === 'recetas') x.ok = false }, 'Guardado', releer);
    else if (k === 'par') cambiarCfg(c => {
      const v = id => (document.getElementById(id) || {}).value;
      c.sobrante = Math.max(0, Number(v('pd-sobrante')) || 0) / 100; c.descontarStock = !!(document.getElementById('pd-desc') || {}).checked; c.soloRecetas = !!(document.getElementById('pd-solo') || {}).checked; c.cerrarSolo = !!(document.getElementById('pd-cerrar') || {}).checked; c.litrosTina = Math.max(0, Number(v('pd-litros')) || 0); c.excluir = String(v('pd-excluir') || '').split(',');
      c.programa = { hoja: v('pd-hoja'), colCodigo: v('pd-cod'), desde: v('pd-desde'), hasta: v('pd-hasta'), celdaSemana: v('pd-semana') };
    }, 'Guardado', releer);
  };
  document.addEventListener('change', alCambiar);
  /* las tablas abiertas siguen abiertas al volver a dibujar la pantalla */
  document.addEventListener('toggle', e => { const d = e.target; if (d && d.dataset && d.dataset.pdt) { if (d.open) E.abiertos.add(d.dataset.pdt); else { E.abiertos.delete(d.dataset.pdt); if (d.dataset.pdt === 'semanas') E.recien = false } } }, true);
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-pd]'); if (!b || b.tagName === 'INPUT' || b.tagName === 'SELECT') return;
    const k = b.dataset.pd, a = A();
    if (k === 'semana') { e.preventDefault(); if (E.ocupado) return; const aqui = a.cur() === 'pedido'; elegirSemana(b.dataset.id, aqui);
      /* si algo no cuadra, el pedido saldría malo: se abre para corregirlo en vez de generarlo */
      if (revisionDe(b.dataset.id).some(x => x.nivel === 'error')) { if (!aqui) location.hash = '#pedido'; a.toast('No se generó: hay algo que no cuadra. Revísalo antes de pedir.'); const t = document.getElementById('pdrev'); if (t) { t.focus({ preventScroll: true }); t.scrollIntoView({ block: 'start' }) } return }
      await generar(); if (!aqui) { E.prog = null; E.hoja = ''; a.render() } }
    else if (k === 'detalle') { e.preventDefault(); const aqui = a.cur() === 'pedido'; elegirSemana(b.dataset.id, aqui); if (!aqui) location.hash = '#pedido' }
    else if (k === 'otra') { e.preventDefault(); E.prog = null; E.hoja = ''; a.render(); const t = document.getElementById('pdsem'); if (t) t.focus() }
    else if (k === 'abrir') { e.preventDefault(); const f = document.getElementById(b.dataset.f); if (!f) return;
      /* si la pantalla se redibuja con el selector de archivos abierto, el campo sale de la página y su aviso no llega al documento */
      f.addEventListener('change', ev => { if (!f.isConnected) alCambiar(ev) }, { once: true }); f.click() }
    else if (k === 'tinas') {
      e.preventDefault(); const p = P().calcular(E.prog, cfg(), E.ajustes, {}).prods.find(x => x.cod === b.dataset.id); if (!p) return;
      ponerTinas(p.cod, b.dataset.d ? p.tinas + Number(b.dataset.d) : Number(b.dataset.n)); const id = b.id || 'pdt-' + p.cod; a.render(); const x = document.getElementById(id); if (x) (x.disabled ? document.getElementById('pdt-' + p.cod) : x).focus({ preventScroll: true });
    }
    else if (k === 'mvolver') { e.preventDefault(); delete E.manual[b.dataset.id]; anotar(); a.render(); const x = document.getElementById('pdm-' + b.dataset.id); if (x) x.focus({ preventScroll: true }) }
    else if (k === 'rlibro') { e.preventDefault(); const usar = b.dataset.n; cambiarCfg(c => { const x = c.recetas[+b.dataset.i]; if (!x) return; if (usar != null) x.cant = Number(usar); else x.ok = true }, usar != null ? 'Receta cambiada a lo que dice el libro' : 'Receta confirmada: ya no se avisa', releer) }
    else if (k === 'deshacer') { e.preventDefault(); E.ajustes = {}; E.manual = {}; anotar(); a.render(); a.toast('Pedido como dice el programa. Genera la ficha para guardarlo.') }
    else if (k === 'igualar') { e.preventDefault(); if (!E.cmp) return; const i = P().igualarFicha(E.cmp.T, E.prog, cfg(), E.ajustes, stock()); E.ajustes = i.ajustes; E.manual = i.manual; anotar(); a.render(); a.toast('Listo. Genera la ficha para guardarlo.'); const x = document.getElementById('pdcomp'); if (x) x.focus({ preventScroll: true }) }
    else if (k === 'cmpx') { e.preventDefault(); E.cmp = null; a.render() }
    else if (k === 'excel') { e.preventDefault(); await generar() }
    else if (k === 'igual') { e.preventDefault(); const d = datos().pan.cambios.find(x => x.pedido.id === b.dataset.id); if (d) await cambiarPedidos(L => L.map(x => x.id === d.pedido.id ? { ...x, aceptado: d.firma } : x), 'Se mantiene el pedido como estaba') }
    else if (k === 'cerrar') { e.preventDefault(); const x = datos().pan.porCerrar.find(y => y.pedido.id === b.dataset.id); if (!x || E.ocupado) return; E.ocupado = true; try { await cerrarSemana(x) } finally { E.ocupado = false } }
    else if (k === 'hrec' || k === 'hcon') {
      e.preventDefault(); const p = guardados().find(x => x.id === b.dataset.id); if (!p) return;
      const movs = k === 'hrec' ? P().entradaDe(p) : P().consumoDe(p);
      if (!movs.length) { a.toast(k === 'hrec' ? 'El pedido no tiene cantidades con SKU' : 'El pedido no tiene consumo calculado por receta'); return }
      if (!confirm(k === 'hrec' ? `¿Sumar al inventario lo pedido en la semana ${p.semana || ''} (${movs.length} artículos)?` : `¿Descontar del inventario el consumo de la semana ${p.semana || ''} (${movs.length} artículos)?`)) return;
      const campo = k === 'hrec' ? 'recibido' : 'consumido', r = await guardarInv(movs, k === 'hrec' ? 'Pedido recibido: inventario actualizado' : 'Consumo descontado del inventario', p.id + ':' + campo);
      if (r) { await marcarPedido(p.id, campo); a.render() }
    }
    else if (k === 'iconteo') {
      e.preventDefault();
      const todos = [...document.querySelectorAll('input[data-sku],input[data-env]')], arts = P().articulos(cfg()), v = i => i && i.value.trim() !== '' ? Number(i.value) : null;
      const malo = todos.find(i => i.validity.badInput || v(i) != null && !(v(i) >= 0));
      if (malo) { a.toast('Un conteo no puede ser negativo ni quedar mal escrito: revisa ' + (malo.dataset.sku || malo.dataset.env)); malo.focus(); return }
      const movs = arts.map(x => { const n = v(document.getElementById('pde-' + x.sku)), s = v(document.getElementById('pdi-' + x.sku)), e = P().envaseDe(x); if (n == null && s == null) return null;
        return { tipo: 'conteo', sku: x.sku, cant: P().deEnvases(x, n, s), ref: 'Toma de inventario', nota: e ? `${fmt(n || 0)} cerrados + ${fmt(s || 0)} ${e.um} en abiertos` : '' } }).filter(Boolean);
      if (!movs.length) { a.toast('Escribe lo contado en la columna «Conteo»'); return }
      await guardarInv(movs, movs.length === 1 ? 'Conteo guardado' : `Conteo guardado: ${movs.length} artículos`);
    }
    else if (k === 'imov') {
      e.preventDefault(); const cant = Number(a.val('pdmcant'));
      if (!(cant > 0)) { a.toast('Indica la cantidad'); return }
      const x = P().articulos(cfg()).find(y => y.sku === a.val('pdmsku')), suelto = a.val('pdmen') === 'suelto';
      if (suelto && !P().envaseDe(x)) { a.toast('No se sabe cuánto trae el envase de ese insumo: complétalo en Configuración o usa la U.M.'); return }
      await guardarInv([{ tipo: a.val('pdmtipo'), sku: a.val('pdmsku'), cant: suelto ? P().deEnvases(x, 0, cant) : cant, nota: a.val('pdmnota') }], 'Movimiento registrado');
    }
    else if (k === 'ixls') {
      e.preventDefault(); if (!a.dl || !window.JSZip) return;
      const data = await P().aXlsx(window.JSZip, P().hojasInventario((a.S().config || {}).inventario, cfg(), ((a.S().config || {}).empresa || {}).nombre || '', a.today()));
      try { await a.dl.save({ filename: nombreArchivo('Inventario insumos ' + a.today()) + '.xlsx', data: new Blob([data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }) }) } catch (err) { if (!err || err.code !== 'declined') a.toast('No se pudo descargar') }
    }
    else if (k === 'hver') { e.preventDefault(); verGuardado(b.dataset.id) }
    else if (k === 'hxls') { e.preventDefault(); const p = guardados().find(x => x.id === b.dataset.id); if (p) descargar(p) }
    else if (k === 'hdel') { e.preventDefault(); if (confirm('¿Quitar este pedido del historial?')) await cambiarPedidos(L => L.filter(x => x.id !== b.dataset.id), 'Pedido quitado del historial') }
    else if (k === 'fadd') { e.preventDefault(); formFila(b.dataset.t) }
    else if (k === 'fok') {
      e.preventDefault(); const t = b.dataset.t, T = TABLAS[t], x = { ...T.nuevo };
      for (const [f, , tipo] of T.cols) { const v = a.val('pdn-' + f); x[f] = tipo === 'number' ? (v === '' ? (VACIO.includes(f) ? null : 0) : Number(v)) : v }
      if (t === 'insumos') x.id = 'i' + Date.now().toString(36);
      const falta = T.req.filter(f => !String(x[f] ?? '').trim());
      if (falta.length) { a.toast('Completa: ' + falta.map(f => T.cols.find(c => c[0] === f)[1]).join(', ')); return }
      if (t === 'insumos' && x.tipo === 'receta' && !x.sku) { a.toast('Un insumo de receta necesita su SKU'); return }
      a.closeModal('#modal2'); cambiarCfg(c => { c[t].push(x) }, 'Fila agregada', releer);
    }
    else if (k === 'fdel') { e.preventDefault(); cambiarCfg(c => { c[b.dataset.t].splice(+b.dataset.i, 1) }, 'Fila quitada', releer) }
    else if (k === 'fichadel') { e.preventDefault(); if (confirm('¿Quitar la ficha? El pedido se generará con un formato parecido.')) cambiarCfg(c => { c.plantilla = null }, 'Ficha quitada') }
    else if (k === 'cfgexp') {
      e.preventDefault(); if (!a.dl) return;
      try { const f = await ficha(); await a.dl.save({ filename: 'Configuracion pedido de insumos.json', data: new Blob([JSON.stringify({ pedido: { ...cfg(), plantilla: null }, ...(f ? { ficha: { nombre: cfg().plantilla.nombre, datos: aB64(f) } } : {}) }, null, 1)], { type: 'application/json' }) }) } catch (err) { if (!err || err.code !== 'declined') a.toast('No se pudo descargar') }
    }
  });
  /* Inicio: lo del pedido que espera algo, con el mismo botón. Sin nada pendiente no se muestra */
  function tarjeta() {
    const a = A(), c = cfg(); if (!a.canW || P().vacia(c)) return '';
    const D = datos(), S = D.pan.siguientes, ul = [], ir = t => `<a href="#pedido">${t}</a>`;
    for (const x of D.pan.cambios) ul.push(`La semana ${h(x.semana)} cambió después de pedirla (${fmt(x.tinasAntes)} → ${fmt(x.tinasAhora)} tinas): ${ir('revisar')}`);
    for (const x of D.pan.porCerrar) ul.push(`La semana ${h(x.pedido.semana)} terminó: ${ir('poner al día el inventario')}`);
    if (!D.progs.length) ul.push(`Para pedir los insumos falta el programa de producción: ${ir('subirlo')}`);
    else if (D.pan.faltaPrograma && !S.length) ul.push(`El programa llega hasta la semana ${h((D.pan.ultima || {}).semana ?? '—')}: ${ir('subir el actualizado')}`);
    if (!S.length && !ul.length) return '';
    return `<section class="card${S.length ? ' nxt' : ''}" aria-label="Pedido de insumos">${S.length ? proximo(S[0]) : '<h2 style="margin-top:0">Pedido de insumos</h2>'}${ul.length ? `<ul class="sm" style="margin:10px 0 0;padding-left:20px">${ul.map(x => `<li>${x}</li>`).join('')}</ul>` : ''}</section>`;
  }
  /* para los avisos: solo lo que hay que atender */
  const avisos = () => { const a = A(); return !a.canW || P().vacia(cfg()) ? null : datos().pan };
  setInterval(() => { cerrarSolas().catch(e => console.error(e)) }, 20e3);
  window.PEDIDO_UI = { tarjeta, avisos, cerrarSolas };
  window.XV = Object.assign(window.XV || {}, { pedido: vista });
})();
