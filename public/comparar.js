/* Comparar dos versiones de un documento, línea por línea y palabra por palabra (vista «Qué cambia»).
   Recibe las líneas de cada sección ya armadas por la app ([{t, L:[{k, d}]}]: k es la clave que se compara, d el texto
   que se muestra) y devuelve el HTML del resumen. Sin DOM: se prueba en Node (test/fase3.test.js). */
(function (root, factory) {
  const C = factory();
  if (typeof module === 'object' && module.exports) module.exports = C; else root.Comparar = C;
})(typeof window === 'object' ? window : globalThis, () => {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  /* subsecuencia común más larga: [{op:'='|'-'|'+', d}] */
  function lcs(a, b) {
    const n = a.length, m = b.length, T = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) T[i][j] = a[i].k === b[j].k ? T[i + 1][j + 1] + 1 : Math.max(T[i + 1][j], T[i][j + 1]);
    const o = []; let i = 0, j = 0;
    while (i < n && j < m) { if (a[i].k === b[j].k) { o.push({ op: '=', d: b[j].d }); i++; j++ } else if (T[i + 1][j] >= T[i][j + 1]) o.push({ op: '-', d: a[i++].d }); else o.push({ op: '+', d: b[j++].d }) }
    while (i < n) o.push({ op: '-', d: a[i++].d }); while (j < m) o.push({ op: '+', d: b[j++].d });
    return o;
  }
  const tokens = s => String(s).split(/(\s+)/).filter(x => x !== '');
  const palabras = s => new Set(String(s).toLowerCase().split(/[\s·|.,;:()]+/).filter(Boolean));
  function similitud(a, b) { const A = palabras(a), B = palabras(b); if (!A.size || !B.size) return 0; let n = 0; A.forEach(x => { if (B.has(x)) n++ }); return 2 * n / (A.size + B.size) }
  /* una línea modificada se muestra una sola vez, con lo quitado tachado y lo agregado subrayado */
  function porPalabra(a, b, h = esc) {
    const x = tokens(a).map(k => ({ k, d: k })), y = tokens(b).map(k => ({ k, d: k }));
    if (x.length * y.length > 40000) return `<del>${h(a)}</del> <ins>${h(b)}</ins>`;
    return lcs(x, y).map(o => o.op === '=' ? h(o.d) : /^\s+$/.test(o.d) ? (o.op === '+' ? ' ' : '') : o.op === '-' ? `<del>${h(o.d)}</del>` : `<ins>${h(o.d)}</ins>`).join('')
      .replace(/<\/ins>(\s*)<ins>/g, '$1').replace(/<\/del>(\s*)<del>/g, '$1');
  }
  /* A1, B1: secciones de la versión anterior y de la nueva. h: escape de texto; pc: escape que además marca los pendientes */
  function html(A1, B1, { h = esc, pc = h } = {}) {
    const T = [...new Set([...B1.map(x => x.t), ...A1.map(x => x.t)])], out = []; let nA = 0, nQ = 0, nM = 0;
    for (const t of T) {
      const a = (A1.find(x => x.t === t) || { L: [] }).L, b = (B1.find(x => x.t === t) || { L: [] }).L, ops = lcs(a, b);
      if (!ops.some(o => o.op !== '=')) continue;
      let li = '', eq = [];
      const flush = () => { if (eq.length > 2) li += `<li class="gap">… ${eq.length} línea(s) sin cambios …</li>`; else li += eq.map(d => `<li class="eq">${pc(d)}</li>`).join(''); eq = [] };
      for (let i = 0; i < ops.length;) {
        if (ops[i].op === '=') { eq.push(ops[i++].d); continue }
        flush(); const R = [], Ad = []; while (i < ops.length && ops[i].op !== '=') { (ops[i].op === '-' ? R : Ad).push(ops[i].d); i++ }
        const par = new Map(), usado = new Set();
        R.forEach((r, ri) => { let best = -1, bs = .5; Ad.forEach((x, ai) => { if (par.has(ai)) return; const v = similitud(r, x); if (v > bs) { bs = v; best = ai } }); if (best >= 0) { par.set(best, ri); usado.add(ri) } });
        R.forEach((r, ri) => { if (!usado.has(ri)) { nQ++; li += `<li class="rm"><span class="sr">Quitado: </span>${pc(r)}</li>` } });
        Ad.forEach((x, ai) => { if (par.has(ai)) { nM++; li += `<li class="md"><span class="sr">Modificado: </span>${porPalabra(R[par.get(ai)], x, h)}</li>` } else { nA++; li += `<li class="ad"><span class="sr">Agregado: </span>${pc(x)}</li>` } });
      }
      flush();
      out.push(`<section class="cmps"><h3>${h(t)}${!a.length ? ' <span class="chip okc">nueva</span>' : !b.length ? ' <span class="chip">quitada</span>' : ''}</h3><ul class="cmpl">${li}</ul></section>`);
    }
    return out.length ? `<p class="cmpk"><span class="ad">+ ${nA} agregado(s)</span> <span class="md">✎ ${nM} modificado(s)</span> <span class="rm">− ${nQ} quitado(s)</span> <span>· ${out.length} sección(es) con cambios. En lo modificado, lo quitado aparece <del>tachado</del> y lo agregado <ins>subrayado</ins>.</span></p>` + out.join('')
      : '<p class="good"><b>Sin cambios de contenido</b> entre las dos versiones: solo cambian los datos de control (versión, estado, firmas).</p>';
  }
  return { lcs, similitud, porPalabra, html };
});
