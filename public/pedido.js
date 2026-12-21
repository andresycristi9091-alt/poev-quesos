/* Pedido de insumos (#pedido). Se carga el programa semanal de producción (Excel) y se calcula el pedido de insumos por
   SKU con las recetas de la organización:
     kilos de cada producto en el programa ÷ kilos por tina = tinas (hacia arriba)
     tinas × cantidad por tina de cada insumo de la receta = consumo; se suma el sobrante y se redondea al envase.
   Lo que no sale de una receta (cuajo, sal, aseo…) se escribe a mano en el pedido.
   Configuración en config/pedido (productos, recetas, grupos de insumos intercambiables, lista de insumos y cómo leer el
   programa). Los pedidos guardados van en config/pedidos (los últimos 40).
   Inventario en config/inventario: stock por SKU y sus movimientos (conteo = toma de inventario, entrada, salida). Un pedido
   guardado se puede recibir (suma al stock lo pedido) y descontar (resta el consumo calculado por receta); con «Descontar
   stock» activo, lo calculado por receta pide solo lo que falta sobre el stock.
   El Excel se lee y se escribe aquí mismo con JSZip: nada sale del equipo hasta que se guarda el pedido.
   La lógica es pura (sirve a la app y a las pruebas); la pantalla está más abajo y solo corre en el navegador. */
(function (root) {
  const cut = (s, n) => String(s == null ? '' : s).replace(/\u00a0/g, ' ').trim().slice(0, n);
  const numero = (v, def) => { const n = typeof v === 'number' ? v : parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : def };
  const codigo = s => cut(s, 60).toUpperCase();
  const MAX_PEDIDOS = 40;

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
    const recetas = (Array.isArray(c.recetas) ? c.recetas : []).map(r => ({ prod: codigo(r && r.prod), insumo: cut(r && r.insumo, 41), cant: Math.max(0, numero(r && r.cant, 0)) }))
      .filter(r => r.prod && r.insumo);
    const insumos = (Array.isArray(c.insumos) ? c.insumos : []).map((x, i) => {
      x = x && typeof x === 'object' ? x : {};
      const m = x.manual === '' || x.manual == null ? null : Math.max(0, numero(x.manual, 0));
      return { id: cut(x.id, 40) || 'i' + (i + 1), area: cut(x.area, 60).toUpperCase(), item: cut(x.item, 12), sku: cut(x.sku, 40), desc: cut(x.desc, 160), um: cut(x.um, 20).toUpperCase(),
        tipo: x.tipo === 'receta' ? 'receta' : 'manual', envase: Math.max(0, numero(x.envase, 1)), manual: m };
    }).filter(x => x.sku || x.desc);
    return { programa, litrosTina: Math.max(0, numero(c.litrosTina, 0)), sobrante: Math.min(5, Math.max(0, numero(c.sobrante, 0))), descontarStock: c.descontarStock === true, productos, grupos, recetas, insumos };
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
      const filas = [];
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
      }
      return filas;
    }
    return { hojas: hojas.map(({ nombre, oculta }) => ({ nombre, oculta })), hoja };
  }
  /* hoja del programa por defecto: la primera visible cuyo nombre calza con el patrón (las semanas nuevas van primero) */
  function hojaPorDefecto(hojas, patron) {
    let re = null; try { re = patron ? new RegExp(patron, 'i') : null } catch (e) { re = null }
    const vis = hojas.filter(h => !h.oculta);
    return ((re && vis.find(h => re.test(h.nombre.trim()))) || vis[0] || hojas[0] || {}).nombre || '';
  }
  /* filas: matriz de la hoja. Suma, por código de producto, los kilos de las columnas desde..hasta. «otros»: códigos con
     kilos que no están configurados (con número o guion bajo, para no confundirlos con títulos o siglas de la planilla). */
  function leerPrograma(filas, cfg) {
    const pg = cfg.programa, cc = colNum(pg.colCodigo), d = colNum(pg.desde), hst = colNum(pg.hasta);
    const cods = new Set(cfg.productos.map(p => p.cod)), kg = {}, dias = {}, otros = {};
    for (const f of filas || []) {
      if (!f) continue;
      const k = codigo(f[cc]); if (!k) continue;
      const D = []; for (let c = d; c <= hst; c++) D.push(typeof f[c] === 'number' ? f[c] : 0);
      const t = D.reduce((a, x) => a + x, 0);
      if (cods.has(k)) { kg[k] = (kg[k] || 0) + t; dias[k] = D.map((x, i) => x + ((dias[k] || [])[i] || 0)) }
      else if (t > 0 && /^[A-Z][A-Z0-9_]{2,}$/.test(k) && /[\d_]/.test(k) && !/^TOTAL/.test(k)) otros[k] = (otros[k] || 0) + t;
    }
    const sc = celda(pg.celdaSemana), sv = sc && filas[sc.f] ? filas[sc.f][sc.c] : null;
    return { semana: typeof sv === 'number' ? sv : sv ? cut(sv, 20) : null, kg, dias, otros };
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
    const conReceta = new Set(cfg.recetas.map(r => r.prod));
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
    const f = 1 + cfg.sobrante, usado = new Set();
    const lineas = cfg.insumos.map(x => {
      const m = typeof manual[x.id] === 'number' && manual[x.id] >= 0 ? manual[x.id] : null;
      if (x.tipo === 'receta' && x.sku && !usado.has(x.sku)) {
        usado.add(x.sku);
        const n = Math.round((neto[x.sku] || 0) * 1e6) / 1e6, env = x.envase > 0 ? x.envase : 1, st = r6(stock[x.sku] || 0);
        const falta = n > 0 ? Math.max(0, n * f - (cfg.descontarStock ? Math.max(0, st) : 0)) : 0;
        const calc = falta > 1e-9 ? r6(Math.ceil(falta / env - 1e-9) * env) : 0;
        return { ...x, calculado: true, neto: n, stock: st, cant: m ?? calc, origen: m != null ? 'Ajuste manual' : cfg.descontarStock && st > 0 && n > 0 ? 'Receta − stock' : 'Receta', det: det[x.sku] || [] };
      }
      return { ...x, calculado: false, neto: null, stock: r6(stock[x.sku] || 0), cant: m ?? x.manual ?? 0, origen: 'Manual', det: [] };
    });
    const sinLinea = Object.keys(neto).filter(s => neto[s] > 0 && !usado.has(s)); // la receta pide un SKU que no está en la lista de insumos
    const tinas = prods.filter(p => p.receta).reduce((a, p) => a + p.tinas, 0);
    return { prods, lineas, tinas, litros: tinas * cfg.litrosTina, sinReceta: prods.filter(p => p.kg > 0 && !p.receta).map(p => p.nombre || p.cod),
      noConfigurados: Object.keys(prog.otros || {}), sinLinea, sinGrupo: [...sinGrupo] };
  }

  /* pedido guardado: solo lo que se pide, más la producción, para el historial */
  function resumen(prog, res, por, ts) {
    return { id: 'P' + String(ts).replace(/\D/g, '').slice(0, 14), semana: prog && prog.semana != null ? String(prog.semana) : '', ts, por: cut(por, 80), tinas: res.tinas, litros: res.litros,
      prods: res.prods.filter(p => p.tinas || p.kg).map(p => ({ cod: p.cod, nombre: p.nombre, kg: p.kg, tinas: p.tinas, tinasCalc: p.tinasCalc })),
      lineas: res.lineas.filter(l => l.cant > 0 || (l.calculado && l.neto > 0)).map(l => ({ area: l.area, item: l.item, sku: l.sku, desc: l.desc, cant: l.cant, um: l.um, origen: l.origen, neto: l.calculado ? l.neto : null,
        det: l.det.map(d => ({ nombre: d.nombre, tinas: d.tinas, cant: d.cant })) })) };
  }
  const agregarPedido = (lista, p) => [p, ...(Array.isArray(lista) ? lista : []).filter(x => x && x.id !== p.id)].slice(0, MAX_PEDIDOS);

  /* ---------- Excel de salida (.xlsx) armado con JSZip ---------- */
  const xe = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
  function hojaXml(filas, anchos, negritas) {
    const cols = anchos && anchos.length ? `<cols>${anchos.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>` : '';
    const rows = filas.map((f, i) => `<row r="${i + 1}">${(f || []).map((v, j) => {
      if (v == null || v === '') return ''; const r = colLetra(j) + (i + 1), s = negritas && negritas.includes(i) ? ' s="1"' : '';
      return typeof v === 'number' && Number.isFinite(v) ? `<c r="${r}"${s}><v>${v}</v></c>` : `<c r="${r}" t="inlineStr"${s}><is><t xml:space="preserve">${xe(v)}</t></is></c>`;
    }).join('')}</row>`).join('');
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${cols}<sheetData>${rows}</sheetData></worksheet>`;
  }
  /* hojas: [{nombre, filas, anchos, negritas:[índices de fila]}] → Promise<Uint8Array> */
  async function aXlsx(JSZip, hojas) {
    const z = new JSZip(), n = hojas.length, nom = s => xe(cut(s, 31).replace(/[\\/?*[\]:]/g, ' ') || 'Hoja');
    z.file('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${hojas.map((h, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`);
    z.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>');
    z.file('xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${hojas.map((h, i) => `<sheet name="${nom(h.nombre)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`);
    z.file('xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${hojas.map((h, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${n + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`);
    z.file('xl/styles.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="10"/><name val="Arial"/></font><font><b/><sz val="10"/><name val="Arial"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>');
    hojas.forEach((h, i) => z.file(`xl/worksheets/sheet${i + 1}.xml`, hojaXml(h.filas, h.anchos, h.negritas)));
    return z.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
  }
  /* las tres hojas del pedido: Pedido, Produccion y Desglose */
  function hojasPedido(p, empresa) {
    const ped = [[`Solicitud de insumos${empresa ? ' · ' + empresa : ''}${p.semana ? ' · Semana ' + p.semana : ''}`], ['Tinas', p.tinas, 'Litros', p.litros || ''], ['Generado', p.ts ? String(p.ts).slice(0, 16).replace('T', ' ') : '', 'Por', p.por || ''], [],
      ['Área', 'Ítem', 'SKU SAP', 'Descripción', 'Cantidad', 'U.M.', 'Origen']];
    for (const l of p.lineas) ped.push([l.area, l.item, l.sku, l.desc, l.cant, l.um, l.origen]);
    const pro = [['Código', 'Producto', 'Kg semana', 'Tinas según programa', 'Tinas usadas']];
    for (const x of p.prods) pro.push([x.cod, x.nombre, x.kg, x.tinasCalc, x.tinas]);
    const des = [['SKU SAP', 'Insumo', 'Producto', 'Tinas', 'Cantidad']];
    for (const l of p.lineas) for (const d of l.det || []) des.push([l.sku, l.desc, d.nombre, d.tinas, d.cant]);
    return [{ nombre: 'Pedido', filas: ped, anchos: [18, 6, 11, 48, 11, 9, 14], negritas: [0, 4] },
      { nombre: 'Produccion', filas: pro, anchos: [18, 30, 12, 20, 13], negritas: [0] },
      { nombre: 'Desglose', filas: des, anchos: [11, 46, 30, 8, 11], negritas: [0] }];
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
    for (const x of limpiarConfig(cfgIn).insumos) if (x.sku && !vistos.has(x.sku)) { vistos.add(x.sku); L.push({ sku: x.sku, desc: x.desc, um: x.um, area: x.area }) }
    return L;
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
  function hojasInventario(inv, cfg, empresa, hoy) {
    const I = limpiarInventario(inv), arts = articulos(cfg), extra = Object.keys(I.stock).filter(k => !arts.some(a => a.sku === k)).map(sku => ({ sku, desc: '', um: '', area: '' }));
    const st = [[`Inventario de insumos${empresa ? ' · ' + empresa : ''} · ${hoy || ''}`], [], ['Área', 'SKU SAP', 'Descripción', 'Stock', 'U.M.', 'Actualizado', 'Por']];
    for (const a of [...arts, ...extra]) { const x = I.stock[a.sku]; st.push([a.area, a.sku, a.desc, x ? x.cant : 0, a.um, x ? x.ts.slice(0, 16).replace('T', ' ') : '', x ? x.por : '']) }
    const mv = [['Fecha', 'Tipo', 'SKU SAP', 'Cantidad', 'Antes', 'Saldo', 'Referencia', 'Por', 'Nota']];
    for (const m of I.movs) mv.push([m.ts.slice(0, 16).replace('T', ' '), TIPOS_MOV[m.tipo], m.sku, m.cant, m.antes, m.saldo, m.ref, m.por, m.nota]);
    return [{ nombre: 'Inventario', filas: st, anchos: [16, 11, 46, 11, 9, 17, 16], negritas: [0, 2] }, { nombre: 'Movimientos', filas: mv, anchos: [17, 10, 11, 10, 10, 10, 24, 16, 30], negritas: [0] }];
  }

  const api = { TIPOS_MOV, MAX_MOVS, limpiarInventario, stockMapa, articulos, aplicar, entradaDe, consumoDe, hojasInventario, PROGRAMA_DEF, MAX_PEDIDOS, limpiarConfig, vacia, abrirLibro, hojaPorDefecto, leerPrograma, colNum, colLetra, tinasDe, calcular, resumen, agregarPedido, aXlsx, hojasPedido };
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
  async function guardarInv(movs, msg, op) {
    const a = A(), ruta = 'config/inventario';
    for (let i = 0; i < 3; i++) {
      const nuevo = P().aplicar((a.S().config || {}).inventario, movs, a.yo ? a.yo() : '', new Date().toISOString(), op);
      if (!nuevo) { a.toast('Esto ya se aplicó al inventario.'); return 'ya' }
      const v = a.db && a.db.ver ? a.db.ver(ruta) : 0; // 0: el inventario aún no existe y se crea solo si nadie lo creó antes
      const r = await a.write(ruta, nuevo, false, { base: v, onConflict: () => 'otra' });
      if (r !== 'otra') { if (r && msg) a.toast(msg); if (r) a.render(); return r }
      if (!a.db.comprobar || !await a.db.comprobar()) break;
    }
    a.toast('Otra persona está guardando el inventario. Espera un momento y vuelve a intentar.'); return false;
  }
  const marcarPedido = (id, campo) => { const a = A(); return cambiarPedidos(L => L.map(x => x.id === id ? { ...x, [campo]: { ts: new Date().toISOString(), por: a.yo ? a.yo() : '' } } : x)) };
  /* lo cargado en esta sesión: no se guarda hasta «Guardar pedido» */
  const E = { libro: null, hojas: [], hoja: '', archivo: '', prog: null, ajustes: {}, manual: {}, leyendo: false, error: '', abiertos: new Set(['productos']) };
  const nombreArchivo = s => String(s || '').replace(/[^\p{L}\p{N} ._-]/gu, ' ').replace(/\s+/g, ' ').trim();

  async function abrir(file) {
    if (!window.JSZip) { A().toast('No se pudo cargar el lector de Excel. Recarga la página.'); return }
    if (!/\.xls[xm]$/i.test(file.name)) { E.error = 'El programa debe ser un Excel .xlsx (guárdalo como «Libro de Excel» si es .xls).'; A().render(); return }
    E.leyendo = true; E.error = ''; A().render();
    try {
      const L = await P().abrirLibro(await window.JSZip.loadAsync(await file.arrayBuffer()));
      E.libro = L; E.hojas = L.hojas; E.archivo = file.name; E.ajustes = {}; E.manual = {};
      await elegirHoja(P().hojaPorDefecto(L.hojas, cfg().programa.hoja));
    } catch (e) { E.error = 'No se pudo leer el archivo: ' + (e.message || e); E.prog = null }
    E.leyendo = false; A().render();
  }
  async function elegirHoja(n) {
    if (!E.libro || !n) return;
    try { E.hoja = n; E.prog = P().leerPrograma(await E.libro.hoja(n), cfg()); E.error = '';
      if (!Object.values(E.prog.kg).some(v => v > 0)) E.error = `La hoja «${n}» no tiene kilos para los productos configurados. Revisa la hoja elegida o la columna de códigos en Configuración.` }
    catch (e) { E.error = e.message || String(e); E.prog = null }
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
  async function descargar(p) {
    const a = A(); if (!a.dl || !window.JSZip) { a.toast('La descarga no está disponible en este equipo'); return }
    const emp = ((a.S().config || {}).empresa || {}).nombre || '';
    const data = await P().aXlsx(window.JSZip, P().hojasPedido(p, emp));
    try { await a.dl.save({ filename: nombreArchivo(`Pedido insumos semana ${p.semana || p.ts.slice(0, 10)}`) + '.xlsx', data: new Blob([data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }) }) }
    catch (e) { if (!e || e.code !== 'declined') a.toast('No se pudo descargar: ' + (e && e.message || e)) }
  }
  const actual = () => P().resumen(E.prog, P().calcular(E.prog, cfg(), E.ajustes, E.manual, P().stockMapa((A().S().config || {}).inventario)), A().yo ? A().yo() : '', new Date().toISOString());

  /* --- pestaña Pedido --- */
  function tPedido() {
    const a = A(), c = cfg(), r = P().calcular(E.prog, c, E.ajustes, E.manual, P().stockMapa((a.S().config || {}).inventario)), conSt = c.descontarStock || hayStock(), pide = r.lineas.filter(l => l.cant > 0);
    const av = [];
    if (r.sinReceta.length) av.push('Sin receta (no entran al cálculo): ' + r.sinReceta.join(', ') + '.');
    if (r.noConfigurados.length) av.push('En el programa pero no configurados: ' + r.noConfigurados.join(', ') + '.');
    if (r.sinGrupo.length) av.push('Las recetas usan grupos que no existen (no se calcularon): ' + r.sinGrupo.join(', ') + '. Corrígelos en Configuración.');
    if (r.sinLinea.length) av.push('Las recetas usan SKU que no están en la lista de insumos: ' + r.sinLinea.join(', ') + '. Agrégalos en Configuración.');
    const aj = r.prods.filter(p => p.ajustado); if (aj.length) av.push('Tinas ajustadas a mano: ' + aj.map(p => `${p.nombre || p.cod} ${p.tinas} (programa ${p.tinasCalc})`).join(', ') + '.');
    let area = '';
    const filas = r.lineas.filter(l => l.cant > 0 || !l.calculado || l.neto > 0 || E.todos).map(l => {
      const cab = l.area !== area ? (area = l.area, `<tr><th colspan="${conSt ? 5 : 4}" scope="rowgroup" class="pdarea">${h(l.area || 'Sin área')}</th></tr>`) : '';
      const det = l.det.length ? `<div class="sm mut">${l.det.map(d => `${h(d.nombre)}: ${d.tinas} × ${fmt(d.porTina)} = ${fmt(d.cant)}`).join(' · ')}${l.cant !== l.neto && l.neto ? ` · consumo ${fmt(l.neto)}` : ''}</div>` : '';
      const val = l.calculado && l.origen !== 'Ajuste manual' ? fmt(l.cant) : '';
      const inp = a.canW ? `<input type="number" min="0" step="any" inputmode="decimal" class="pdq" id="pdm-${h(l.id)}" data-pd="manual" data-id="${h(l.id)}" value="${E.manual[l.id] ?? (l.calculado ? '' : l.cant || '')}" placeholder="${h(val || '0')}" aria-label="Cantidad de ${h(l.desc)}">` : fmt(l.cant);
      return `${cab}<tr class="${l.cant > 0 ? 'pdon' : ''}"><td class="sm mut">${h(l.sku || '—')}</td><td>${h(l.desc)}${det}</td><td class="num">${l.calculado ? `<b>${fmt(l.cant)}</b>${a.canW ? `<details class="pdaj"><summary class="sm">Ajustar</summary>${inp}</details>` : ''}` : inp}</td><td>${h(l.um)}</td>${conSt ? `<td class="num sm">${l.sku ? fmt(l.stock) : ''}</td>` : ''}</tr>`;
    }).join('');
    return `<section class="card"><h2 style="margin-top:0">1. Programa de producción</h2>
     <div class="row"><button class="${E.prog ? '' : 'p'}" data-pd="abrir" data-f="pdfile">${E.prog ? 'Cargar otro programa' : 'Cargar programa (.xlsx)'}</button><input id="pdfile" type="file" accept=".xlsx,.xlsm,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden>
      ${E.hojas.length ? `<label class="row" style="gap:6px">Hoja <select data-pd="hoja" style="width:auto">${E.hojas.filter(x => !x.oculta).map(x => `<option ${x.nombre === E.hoja ? 'selected' : ''}>${h(x.nombre)}</option>`).join('')}</select></label>` : ''}</div>
     ${E.leyendo ? '<p role="status" class="mut">Leyendo el programa…</p>' : E.archivo ? `<p class="sm mut">${h(E.archivo)} · hoja ${h(E.hoja)}</p>` : '<p class="sm mut">Se lee en este equipo: el archivo no se sube.</p>'}
     ${E.error ? `<p class="pc" role="alert">${h(E.error)}</p>` : ''}</section>
    ${E.prog ? `<div class="kpis kpis-s"><div class="card"><span>Semana</span><b>${h(E.prog.semana ?? '—')}</b></div><div class="card"><span>Tinas</span><b>${fmt(r.tinas)}</b></div>${c.litrosTina ? `<div class="card"><span>Litros</span><b>${fmt(r.litros)}</b></div>` : ''}<div class="card"><span>Insumos a pedir</span><b>${pide.length}</b></div></div>
    ${av.length ? `<p class="rec" role="note">${av.map(h).join('<br>')}</p>` : ''}
    <section class="card"><h2 style="margin-top:0">2. Tinas por producto</h2><p class="sm mut">Kilos de la semana ÷ kilos por tina, hacia arriba. Escribe otro número en «Ajuste» para usarlo en vez del calculado.</p>
     <div class="tw"><table class="cqt"><caption class="sr">Tinas por producto</caption><thead><tr><th scope="col">Producto</th><th scope="col" class="num">Kg semana</th><th scope="col" class="num">Kg por tina</th><th scope="col" class="num">Tinas</th><th scope="col" class="num">Ajuste</th><th scope="col" class="num">Usadas</th></tr></thead><tbody>
     ${r.prods.filter(p => p.kg || p.ajustado).map(p => `<tr><th scope="row">${h(p.nombre || p.cod)} <span class="sm mut">${h(p.cod)}</span>${p.receta ? '' : ' <span class="chip">Sin receta</span>'}</th><td class="num">${fmt(p.kg)}</td><td class="num">${fmt(p.kgTina)}</td><td class="num">${p.tinasCalc}</td>
      <td class="num">${a.canW ? `<input type="number" min="0" step="1" class="pdq" id="pdt-${h(p.cod)}" data-pd="ajuste" data-id="${h(p.cod)}" value="${E.ajustes[p.cod] ?? ''}" aria-label="Ajuste de tinas de ${h(p.nombre || p.cod)}">` : ''}</td><td class="num"><b>${p.tinas}</b></td></tr>`).join('')}
     <tr><th scope="row">Total</th><td class="num">${fmt(r.prods.reduce((s, p) => s + p.kg, 0))}</td><td></td><td class="num">${r.prods.filter(p => p.receta).reduce((s, p) => s + p.tinasCalc, 0)}</td><td></td><td class="num"><b>${r.tinas}</b></td></tr></tbody></table></div></section>
    <section class="card"><div class="row" style="justify-content:space-between"><h2 style="margin:0">3. Pedido de insumos</h2>
      <div class="row">${a.canW ? '<button class="p" data-pd="guardar">Guardar pedido</button>' : ''}<button data-pd="excel">Descargar Excel</button></div></div>
     <label class="ck"><input type="checkbox" data-pd="todos" ${E.todos ? 'checked' : ''}> Mostrar también lo calculado en cero</label>
     <div class="tw"><table class="cqt pdt"><caption class="sr">Pedido de insumos</caption><thead><tr><th scope="col">SKU</th><th scope="col">Descripción</th><th scope="col" class="num">Cantidad</th><th scope="col">U.M.</th>${conSt ? '<th scope="col" class="num">Stock</th>' : ''}</tr></thead><tbody>${filas}</tbody></table></div>
     <p class="sm mut">Sobrante aplicado: ${fmt(c.sobrante * 100)} %. Lo calculado se redondea al envase de cada insumo.${c.descontarStock ? ' A lo calculado por receta se le descuenta el stock del inventario.' : hayStock() ? ' El stock se muestra como referencia; para descontarlo, actívalo en Configuración.' : ''} Las cantidades escritas a mano valen solo para este pedido.</p></section>`
    : `<div class="empty">Carga el programa semanal en Excel para calcular las tinas y el pedido.</div>`}`;
  }

  /* --- pestaña Historial --- */
  function tHistorial() {
    const ap = inv().aplicados, L = guardados().map(p => ({ ...p, recibido: p.recibido || (ap[p.id + ':recibido'] ? { ts: ap[p.id + ':recibido'] } : null), consumido: p.consumido || (ap[p.id + ':consumido'] ? { ts: ap[p.id + ':consumido'] } : null) }));
    if (!L.length) return '<div class="empty">Aún no hay pedidos guardados. Al guardar uno queda aquí, con quién lo hizo y cuándo.</div>';
    return `<ul class="tl">${L.map(p => `<li><b>Semana ${h(p.semana || '—')}</b> · ${h(String(p.ts || '').slice(0, 16).replace('T', ' '))} · ${h(p.por || '')} · ${fmt(p.tinas)} tinas · ${(p.lineas || []).length} insumos
      ${p.recibido ? ` <span class="chip okc">Recibido ${h(String(p.recibido.ts || '').slice(0, 10))}</span>` : ''}${p.consumido ? ` <span class="chip">Consumo descontado ${h(String(p.consumido.ts || '').slice(0, 10))}</span>` : ''}
      <div class="row"><button class="sm" data-pd="hver" data-id="${h(p.id)}">Ver</button><button class="sm" data-pd="hxls" data-id="${h(p.id)}">Descargar Excel</button>${A().canW ? `${p.recibido ? '' : `<button class="sm" data-pd="hrec" data-id="${h(p.id)}">Recibir: sumar al inventario</button>`}${p.consumido ? '' : `<button class="sm" data-pd="hcon" data-id="${h(p.id)}">Producido: descontar consumo</button>`}<button class="sm x" data-pd="hdel" data-id="${h(p.id)}">Quitar</button>` : ''}</div></li>`).join('')}</ul>`;
  }
  function verGuardado(id) {
    const p = guardados().find(x => x.id === id); if (!p) return; let area = '';
    A().modal(`Pedido semana ${p.semana || '—'}`, `<p class="sm mut">${h(String(p.ts || '').slice(0, 16).replace('T', ' '))} · ${h(p.por || '')} · ${fmt(p.tinas)} tinas</p>
     <div class="tw"><table class="cqt"><thead><tr><th>SKU</th><th>Descripción</th><th class="num">Cantidad</th><th>U.M.</th></tr></thead><tbody>${(p.lineas || []).filter(l => l.cant > 0).map(l => `${l.area !== area ? (area = l.area, `<tr><th colspan="4" class="pdarea">${h(l.area)}</th></tr>`) : ''}<tr><td class="sm mut">${h(l.sku)}</td><td>${h(l.desc)}</td><td class="num"><b>${fmt(l.cant)}</b></td><td>${h(l.um)}</td></tr>`).join('')}</tbody></table></div>`,
      `<button class="p" data-pd="hxls" data-id="${h(p.id)}">Descargar Excel</button>`, '#modal2');
  }

  /* --- pestaña Inventario --- */
  function tInventario() {
    const a = A(), I = inv(), arts = P().articulos(cfg()), w = a.canW;
    if (!arts.length) return '<div class="empty">El inventario usa la lista de insumos del pedido. Configúrala primero.</div>';
    const neg = arts.filter(x => I.stock[x.sku] && I.stock[x.sku].cant < 0).length, conteo = I.movs.find(m => m.tipo === 'conteo');
    let area = '';
    const filas = arts.map(x => { const s = I.stock[x.sku];
      const cab = x.area !== area ? (area = x.area, `<tr><th colspan="${w ? 5 : 4}" scope="rowgroup" class="pdarea">${h(x.area || 'Sin área')}</th></tr>`) : '';
      return `${cab}<tr><td class="sm mut">${h(x.sku)}</td><td>${h(x.desc)}${s ? `<div class="sm mut">${h(s.ts.slice(0, 16).replace('T', ' '))} · ${h(s.por)}</div>` : ''}</td><td class="num"><b class="${s && s.cant < 0 ? 'pdneg' : ''}">${s ? fmt(s.cant) : '—'}</b></td><td>${h(x.um)}</td>
        ${w ? `<td class="num"><input type="number" min="0" step="any" inputmode="decimal" class="pdq" id="pdi-${h(x.sku)}" data-sku="${h(x.sku)}" aria-label="Conteo de ${h(x.desc)}"></td>` : ''}</tr>` }).join('');
    return `<div class="kpis kpis-s"><div class="card"><span>Artículos</span><b>${arts.length}</b></div><div class="card"><span>Con stock registrado</span><b>${arts.filter(x => I.stock[x.sku]).length}</b></div><div class="card"><span>Stock negativo</span><b>${neg}</b></div><div class="card"><span>Última toma</span><b>${conteo ? h(a.fmtD ? a.fmtD(conteo.fecha) : conteo.fecha) : '—'}</b></div></div>
     ${neg ? '<p class="rec" role="note">Hay artículos con stock negativo: se descontó más de lo que había registrado. Haz un conteo para corregirlo.</p>' : ''}
     <section class="card"><div class="row" style="justify-content:space-between"><h2 style="margin:0">Stock</h2><div class="row">${w ? '<button class="p" data-pd="iconteo">Guardar conteo</button>' : ''}<button data-pd="ixls">Descargar Excel</button></div></div>
      <p class="sm mut">${w ? 'Toma de inventario: escribe lo contado en «Conteo» (solo los que contaste) y pulsa «Guardar conteo». El stock queda igual a lo contado. ' : ''}Lo recibido de un pedido suma y el consumo de la producción resta (desde Historial).</p>
      <div class="tw"><table class="cqt pdt"><caption class="sr">Stock de insumos</caption><thead><tr><th scope="col">SKU</th><th scope="col">Descripción</th><th scope="col" class="num">Stock</th><th scope="col">U.M.</th>${w ? '<th scope="col" class="num">Conteo</th>' : ''}</tr></thead><tbody>${filas}</tbody></table></div></section>
     ${w ? `<section class="card"><h2 style="margin-top:0">Entrada o salida</h2><p class="sm mut">Para lo que llega o sale fuera de un pedido (devolución, merma, préstamo a otra planta).</p>
      <div class="pdgrid"><label>Insumo<select id="pdmsku">${arts.map(x => `<option value="${h(x.sku)}">${h(x.sku)} · ${h(x.desc)}</option>`).join('')}</select></label>
      <label>Tipo<select id="pdmtipo"><option value="entrada">Entrada (suma)</option><option value="salida">Salida (resta)</option></select></label>
      <label>Cantidad<input id="pdmcant" type="number" min="0" step="any" inputmode="decimal"></label><label>Nota<input id="pdmnota" placeholder="Motivo"></label></div>
      <button data-pd="imov" style="margin-top:10px">Registrar</button></section>` : ''}
     <section class="card"><h2 style="margin-top:0">Movimientos</h2>${I.movs.length ? `<div class="tw"><table class="cqt"><thead><tr><th scope="col">Fecha</th><th scope="col">Tipo</th><th scope="col">SKU</th><th scope="col" class="num">Cantidad</th><th scope="col" class="num">Saldo</th><th scope="col">Referencia</th></tr></thead><tbody>
      ${I.movs.slice(0, 80).map(m => `<tr><td class="sm">${h(m.ts.slice(0, 16).replace('T', ' '))}<div class="sm mut">${h(m.por)}</div></td><td>${h(P().TIPOS_MOV[m.tipo])}</td><td class="sm">${h(m.sku)}</td><td class="num">${m.tipo === 'salida' ? '−' : m.tipo === 'entrada' ? '+' : '='}${fmt(m.cant)}</td><td class="num">${fmt(m.saldo)}</td><td class="sm">${h(m.ref || m.nota)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="mut">Aún no hay movimientos. Parte con una toma de inventario.</p>'}</section>`;
  }

  /* --- pestaña Configuración: tablas editables --- */
  const TABLAS = {
    productos: { t: 'Productos', ayuda: 'Código tal como aparece en la columna de códigos del programa y kilos de queso por tina.', cols: [['cod', 'Código', 'text', 14], ['nombre', 'Nombre', 'text', 22], ['kgTina', 'Kg por tina', 'number', 8]], nuevo: { cod: '', nombre: '', kgTina: 1000 }, req: ['cod'] },
    recetas: { t: 'Recetas por tina', ayuda: 'Cantidad de cada insumo por tina, en la unidad del pedido (sobres, kg, L). Para un grupo intercambiable escribe @ y su identificador (ej.: @DVS50).', cols: [['prod', 'Producto (código)', 'text', 14], ['insumo', 'SKU o @grupo', 'text', 12], ['cant', 'Por tina', 'number', 8]], nuevo: { prod: '', insumo: '', cant: 1 }, req: ['prod', 'insumo'] },
    insumos: { t: 'Insumos del pedido', ayuda: 'El orden es el del pedido. «Receta»: se calcula. «Manual»: se escribe la cantidad (la de aquí es la sugerida). Envase: se redondea hacia arriba a ese múltiplo (ej.: saco de 25 kg).', cols: [['area', 'Área', 'text', 10], ['item', 'Ítem', 'text', 4], ['sku', 'SKU SAP', 'text', 8], ['desc', 'Descripción', 'text', 26], ['um', 'U.M.', 'text', 6], ['tipo', 'Tipo', 'sel', 8], ['envase', 'Envase', 'number', 6], ['manual', 'Cant. manual', 'number', 7]], nuevo: { area: '', item: '', sku: '', desc: '', um: 'UND', tipo: 'manual', envase: 1, manual: null }, req: ['desc'] }
  };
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
      ${campo('pd-litros', 'Litros por tina (0 = no mostrar)', c.litrosTina, 'type="number" min="0" step="any" inputmode="decimal"')}
      ${campo('pd-hoja', 'Hoja por defecto (empieza con…, expresión regular)', pg.hoja)}
      ${campo('pd-cod', 'Columna de códigos', pg.colCodigo, 'maxlength="3"')}
      ${campo('pd-desde', 'Kilos desde la columna', pg.desde, 'maxlength="3"')}
      ${campo('pd-hasta', 'hasta la columna', pg.hasta, 'maxlength="3"')}
      ${campo('pd-semana', 'Celda con el número de semana', pg.celdaSemana, 'maxlength="8"')}</div></section>
     ${c.grupos.length ? `<section class="card"><h2 style="margin-top:0">Insumos intercambiables en uso</h2><p class="sm mut">La receta pide «@grupo»; el pedido usa el SKU elegido aquí.</p><div class="pdgrid">${c.grupos.map((g, i) => `<label>${h(g.nombre || g.id)} <span class="sm mut">@${h(g.id)}</span><select data-pd="grupo" data-i="${i}" ${w ? '' : 'disabled'}>${g.opciones.map(o => `<option ${o === g.usar ? 'selected' : ''}>${h(o)}</option>`).join('')}</select></label>`).join('')}</div></section>` : ''}
     ${tabla('productos', c)}${tabla('recetas', c)}${tabla('insumos', c)}
     <section class="card"><h2 style="margin-top:0">Importar o respaldar</h2><p class="sm mut">La configuración completa (productos, recetas, grupos e insumos) en un archivo .json, para respaldarla o llevarla a otra planta. Importar reemplaza la actual.</p>
      <div class="row"><button data-pd="cfgexp">Descargar configuración (.json)</button>${w ? '<button data-pd="abrir" data-f="pdcfgimp">Importar configuración</button><input id="pdcfgimp" type="file" accept=".json,application/json" hidden>' : ''}</div></section>`;
  }

  function vista(q) {
    const c = cfg(), tab = (q && q.get('ver')) || (P().vacia(c) ? 'config' : 'pedido');
    const T = [['pedido', 'Pedido'], ['inventario', 'Inventario'], ['historial', `Historial (${guardados().length})`], ['config', 'Configuración']];
    return `<div class="pgh"><h1>Pedido de insumos</h1></div>
     <p class="mut">Carga el programa semanal de producción y obtén el pedido de insumos por SKU, calculado con las recetas por tina. Lleva también el inventario de esos insumos.</p>
     <div class="seg" role="tablist">${T.map(([k, t]) => `<a class="btn sm${k === tab ? ' on' : ''}" role="tab" aria-selected="${k === tab}" href="#pedido${k === 'pedido' ? '' : '?ver=' + k}">${h(t)}</a>`).join('')}</div>
     ${P().vacia(c) && tab !== 'config' ? '<p class="rec" role="note">Primero configura los productos, recetas e insumos (o importa la configuración).</p>' : ''}
     <div class="pdv">${tab === 'historial' ? tHistorial() : tab === 'inventario' ? tInventario() : tab === 'config' ? (P().vacia(c) ? `<p class="rec" role="note">Aún no hay configuración. Importa el archivo .json de tu planta o agrega los productos, recetas e insumos a mano.</p>` : '') + tConfig() : tPedido()}</div>`;
  }

  /* --- eventos --- */
  let espera = null;
  function cambiarCfg(fn, msg, despues) { const c = cfg(); fn(c); clearTimeout(espera); espera = setTimeout(async () => { if (await guardarCfg(c, msg) && despues) await despues() }, 0) }
  /* con otra columna de códigos, otros días o la celda de la semana, el programa ya cargado se vuelve a leer */
  async function releer() { if (E.libro && E.hoja) { await elegirHoja(E.hoja); A().render() } }
  document.addEventListener('change', async e => {
    const t = e.target;
    if (t.id === 'pdfile' && t.files[0]) { const f = t.files[0]; t.value = ''; abrir(f); return }
    if (t.id === 'pdcfgimp' && t.files[0]) {
      const f = t.files[0]; t.value = '';
      try { const j = JSON.parse(await f.text()), c = P().limpiarConfig(j.pedido || j);
        if (P().vacia(c)) throw new Error('el archivo no trae productos ni insumos');
        if (!P().vacia(cfg()) && !confirm('Esto reemplaza la configuración actual del pedido. ¿Continuar?')) return;
        await guardarCfg(c, `Configuración importada: ${c.productos.length} productos, ${c.recetas.length} líneas de receta y ${c.insumos.length} insumos`) }
      catch (err) { A().toast('No se pudo importar: ' + (err.message || err)) }
      return;
    }
    const k = t.dataset && t.dataset.pd; if (!k) return;
    if (k === 'hoja') { await elegirHoja(t.value); E.ajustes = {}; E.manual = {}; A().render() }
    else if (k === 'manual' || k === 'ajuste') { const o = k === 'manual' ? E.manual : E.ajustes; if (t.value === '') delete o[t.dataset.id]; else o[t.dataset.id] = Math.max(0, Number(t.value) || 0); A().render() }
    else if (k === 'todos') { E.todos = t.checked; A().render() }
    else if (k === 'grupo') cambiarCfg(c => { c.grupos[+t.dataset.i].usar = t.value }, 'Guardado');
    else if (k === 'cel') cambiarCfg(c => { const f = t.dataset.f, x = c[t.dataset.t][+t.dataset.i]; if (x) x[f] = t.type === 'number' ? (t.value === '' ? (f === 'manual' ? null : 0) : Number(t.value)) : t.value }, 'Guardado');
    else if (k === 'par') cambiarCfg(c => {
      const v = id => (document.getElementById(id) || {}).value;
      c.sobrante = Math.max(0, Number(v('pd-sobrante')) || 0) / 100; c.descontarStock = !!(document.getElementById('pd-desc') || {}).checked; c.litrosTina = Math.max(0, Number(v('pd-litros')) || 0);
      c.programa = { hoja: v('pd-hoja'), colCodigo: v('pd-cod'), desde: v('pd-desde'), hasta: v('pd-hasta'), celdaSemana: v('pd-semana') };
    }, 'Guardado', releer);
  });
  /* las tablas abiertas siguen abiertas al volver a dibujar la pantalla */
  document.addEventListener('toggle', e => { const d = e.target; if (d && d.dataset && d.dataset.pdt) { if (d.open) E.abiertos.add(d.dataset.pdt); else E.abiertos.delete(d.dataset.pdt) } }, true);
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-pd]'); if (!b || b.tagName === 'INPUT' || b.tagName === 'SELECT') return;
    const k = b.dataset.pd, a = A();
    if (k === 'abrir') { e.preventDefault(); const f = document.getElementById(b.dataset.f); if (f) f.click() }
    else if (k === 'excel') { e.preventDefault(); if (E.prog) descargar(actual()) }
    else if (k === 'guardar') {
      e.preventDefault(); if (!E.prog) return; const p = actual();
      if (!p.lineas.length) { a.toast('El pedido está vacío'); return }
      await cambiarPedidos(L => P().agregarPedido(L, p), 'Pedido guardado en el historial');
    }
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
      const ins = [...document.querySelectorAll('input[data-sku]')].filter(i => i.value.trim() !== '');
      const malo = ins.find(i => !(Number(i.value) >= 0));
      if (malo) { a.toast('Un conteo no puede ser negativo ni quedar mal escrito: revisa ' + malo.dataset.sku); malo.focus(); return }
      const movs = ins.map(i => ({ tipo: 'conteo', sku: i.dataset.sku, cant: Number(i.value), ref: 'Toma de inventario' }));
      if (!movs.length) { a.toast('Escribe lo contado en la columna «Conteo»'); return }
      await guardarInv(movs, movs.length === 1 ? 'Conteo guardado' : `Conteo guardado: ${movs.length} artículos`);
    }
    else if (k === 'imov') {
      e.preventDefault(); const cant = Number(a.val('pdmcant'));
      if (!(cant > 0)) { a.toast('Indica la cantidad'); return }
      await guardarInv([{ tipo: a.val('pdmtipo'), sku: a.val('pdmsku'), cant, nota: a.val('pdmnota') }], 'Movimiento registrado');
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
      for (const [f, , tipo] of T.cols) { const v = a.val('pdn-' + f); x[f] = tipo === 'number' ? (v === '' ? (f === 'manual' ? null : 0) : Number(v)) : v }
      if (t === 'insumos') x.id = 'i' + Date.now().toString(36);
      const falta = T.req.filter(f => !String(x[f] ?? '').trim());
      if (falta.length) { a.toast('Completa: ' + falta.map(f => T.cols.find(c => c[0] === f)[1]).join(', ')); return }
      if (t === 'insumos' && x.tipo === 'receta' && !x.sku) { a.toast('Un insumo de receta necesita su SKU'); return }
      a.closeModal('#modal2'); cambiarCfg(c => { c[t].push(x) }, 'Fila agregada');
    }
    else if (k === 'fdel') { e.preventDefault(); cambiarCfg(c => { c[b.dataset.t].splice(+b.dataset.i, 1) }, 'Fila quitada') }
    else if (k === 'cfgexp') {
      e.preventDefault(); if (!a.dl) return;
      try { await a.dl.save({ filename: 'Configuracion pedido de insumos.json', data: new Blob([JSON.stringify({ pedido: cfg() }, null, 1)], { type: 'application/json' }) }) } catch (err) { if (!err || err.code !== 'declined') a.toast('No se pudo descargar') }
    }
  });
  window.XV = Object.assign(window.XV || {}, { pedido: vista });
})();
