/* Documentos parecidos (fase 2.2): antes de crear un documento se compara con los que ya existen en la empresa por
   operación (título), etapa, tipo y producto. Solo sugiere: la persona elige «Continuar existente», «Ver diferencias» o
   «Crear otro». Nunca fusiona dos actividades por compartir nombre.
   Lo usan el navegador (window.Parecidos) y las pruebas en Node (require). Los datos de otra empresa nunca llegan aquí:
   el servidor solo entrega los de la empresa de la sesión. */
(function (root, f) { const m = f(); if (typeof module === 'object' && module.exports) module.exports = m; else root.Parecidos = m; })(this, function () {
  const nz = s => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  // palabras que no distinguen una operación de otra
  const VACIAS = new Set(['de', 'del', 'la', 'el', 'los', 'las', 'y', 'e', 'en', 'a', 'al', 'con', 'para', 'por', 'un', 'una', 'unos', 'unas', 'o', 'u', 'se', 'su', 'sus', 'que', 'procedimiento', 'operacion', 'operaciones', 'proceso', 'poev', 'poe', 'manual', 'instructivo', 'nuevo', 'nueva']);
  const raiz = w => w.length > 4 ? w.replace(/(es|s)$/, '') : w;
  const palabras = s => [...new Set(nz(s).split(/[^a-z0-9ñ]+/).filter(w => w.length > 2 && !VACIAS.has(w)).map(raiz))];
  /* parecido de títulos entre 0 y 1: palabras en común sobre las del título más corto («Recepción de leche» y
     «Recepción de leche e insumos» = 1; «Recepción de leche» y «Recepción de insumos» = 0,5) */
  function similitud(a, b) {
    const A = palabras(a), B = new Set(palabras(b));
    if (!A.length || !B.size) return 0;
    const comun = A.filter(w => B.has(w)).length;
    return comun / Math.min(A.length, B.size);
  }
  /* igualdad de títulos en ambos sentidos (palabras en común sobre todas las palabras): «Salado en salmuera» y
     «Checklist de puesta en marcha: Salado en salmuera» = 0,4 aunque la similitud anterior sea 1 */
  function igualdad(a, b) {
    const A = new Set(palabras(a)), B = new Set(palabras(b));
    if (!A.size || !B.size) return 0;
    const comun = [...A].filter(w => B.has(w)).length;
    return comun / new Set([...A, ...B]).size;
  }
  const lista = v => Array.isArray(v) ? v.filter(Boolean) : String(v || '').split(/[,;]\s*/).filter(Boolean);
  /* n = lo que se va a crear {titulo, etapa, tipo, productos}; docs = [{codigo, ...documento}] de la misma empresa.
     o.vacio(p) dice si un documento no tiene contenido (los de la carga inicial «por levantar»).
     Devuelve los candidatos, del más parecido al menos, con las razones en palabras. */
  function parecidos(n, docs, o) {
    o = o || {};
    const vacio = o.vacio || (() => false), nombreEtapa = o.etName || (id => id);
    const tipo = n.tipo || 'POEV', q = lista(n.productos), R = [];
    for (const p of docs || []) {
      if (!p || !p.codigo || p.estado === 'Obsoleto') continue;
      const mismaEt = !!n.etapa && p.etapa === n.etapa, mismoTipo = (p.tipo || 'POEV') === tipo;
      const s = n.titulo ? similitud(n.titulo, p.titulo) : 0, pq = lista(p.productos);
      const otrosProd = q.length && pq.length && !q.some(x => pq.includes(x));
      const razones = []; let pts = 0;
      if (mismaEt && mismoTipo && vacio(p)) { pts = 0.7; razones.push('Está en la misma etapa y todavía no tiene contenido: conviene llenarlo en vez de crear otro'); }
      // otro tipo de documento (checklist, limpieza, ficha) solo se avisa si el título es prácticamente el mismo
      if (s >= 0.6 && (mismoTipo || igualdad(n.titulo, p.titulo) >= 0.8)) {
        pts = Math.max(pts, s * (mismaEt ? 1 : 0.85) * (mismoTipo ? 1 : 0.8));
        razones.unshift(s >= 0.99 ? 'Mismo nombre de operación' : 'Nombre de operación parecido');
        if (!mismaEt && p.etapa) razones.push('Está en otra etapa: ' + p.etapa + ' ' + nombreEtapa(p.etapa));
        if (!mismoTipo) razones.push('Es de otro tipo: ' + (p.tipo || 'POEV'));
      }
      if (!pts) continue;
      if (mismaEt && razones.length) razones.push('Misma etapa: ' + p.etapa + ' ' + nombreEtapa(p.etapa));
      if (otrosProd) { pts *= 0.7; razones.push('Pero es para otros productos'); }
      R.push({ codigo: p.codigo, titulo: p.titulo || '', etapa: p.etapa || '', tipo: p.tipo || 'POEV', estado: p.estado || 'Borrador', version: +p.version || 0, puntaje: Math.round(pts * 100) / 100, fuerte: pts >= 0.8, razones: [...new Set(razones)] });
    }
    return R.sort((a, b) => b.puntaje - a.puntaje || a.codigo.localeCompare(b.codigo)).slice(0, o.max || 5);
  }
  /* diferencias en palabras entre lo que se iba a crear y un documento existente (para «Ver diferencias») */
  function diferencias(n, p, o) {
    o = o || {};
    const nombreEtapa = o.etName || (id => id), prod = o.qName || (x => x);
    const pasos = d => (d.pasos || []).map(x => x && x.accion).filter(Boolean);
    const fila = (campo, a, b) => ({ campo, nuevo: a, existente: b, igual: nz(a) === nz(b) });
    return [
      fila('Operación (título)', n.titulo || '', p.titulo || ''),
      fila('Etapa', n.etapa ? n.etapa + ' ' + nombreEtapa(n.etapa) : '', p.etapa ? p.etapa + ' ' + nombreEtapa(p.etapa) : ''),
      fila('Tipo', n.tipo || 'POEV', p.tipo || 'POEV'),
      fila('Productos', lista(n.productos).map(prod).join(', ') || 'Todos', lista(p.productos).map(prod).join(', ') || 'Todos'),
      fila('Estado', 'Borrador v0 (nuevo)', (p.estado || 'Borrador') + ' v' + (+p.version || 0)),
      fila('Pasos', pasos(n).length ? pasos(n).length + ': ' + pasos(n).slice(0, 3).join(' · ') : 'Sin pasos todavía', pasos(p).length ? pasos(p).length + ': ' + pasos(p).slice(0, 3).join(' · ') + (pasos(p).length > 3 ? ' …' : '') : 'Sin pasos todavía')
    ];
  }
  return { parecidos, diferencias, similitud, igualdad, palabras, nz };
});
