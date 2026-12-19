/* Nombres antiguos de los datos de Kairoth, de cuando era una app de quesería. La colección `quesos` ahora es `productos`;
   el campo `quesos` de un documento o una fuente ahora es `productos`; la ficha de producto de config/campos pasó de
   `queso` a `producto`. La base se migra una vez (api/_lib.js); esto traduce lo que todavía llegue con el nombre antiguo:
   una pestaña abierta antes de la actualización, un respaldo descargado antes o las versiones ya archivadas de un
   documento (que no se reescriben). Lo usan el servidor (api/db.js) y la app (shim.js).
   - doc(): de antiguo a nuevo. Si vienen los dos nombres gana el antiguo: solo una app antigua los manda juntos (recibió
     los dos con antiguo() y editó el que conoce); la app actual nunca manda el antiguo.
   - antiguo(): agrega los nombres antiguos junto a los nuevos, para la app que todavía pide la colección `quesos`. */
(function (root, factory) {
  const C = factory();
  if (typeof module === 'object' && module.exports) module.exports = C; else root.Compat = C;
})(typeof window === 'object' ? window : globalThis, () => {
  const COLECCIONES = { quesos: 'productos' };
  const ANTIGUAS = Object.fromEntries(Object.entries(COLECCIONES).map(([a, n]) => [n, a]));
  const coleccion = c => COLECCIONES[c] || c;
  const dic = x => !!x && typeof x === 'object' && !Array.isArray(x);
  /* Devuelve el mismo objeto si no hay nada antiguo, o una copia con el nombre nuevo */
  function renombrar(d, viejo, nuevo) {
    if (!dic(d) || !Object.hasOwn(d, viejo)) return d;
    const o = { ...d };
    o[nuevo] = o[viejo];
    delete o[viejo];
    return o;
  }
  function duplicar(d, nuevo, viejo) {
    if (!dic(d) || !Object.hasOwn(d, nuevo) || Object.hasOwn(d, viejo)) return d;
    return { ...d, [viejo]: d[nuevo] };
  }
  const top = col => String(col || '').split('/')[0];
  /* Un registro de la colección `col` (ruta sin el id: 'poev', 'poev/X/versiones', 'config'…) con id `id` */
  function doc(col, id, data) {
    if (!dic(data)) return data;
    const t = top(col);
    if (t === 'poev' || t === 'fuentes') return renombrar(data, 'quesos', 'productos');
    if (t !== 'config') return data;
    if (id === 'campos') {
      let d = renombrar(data, 'queso', 'producto');
      if (Array.isArray(d.fuente) && d.fuente.some(f => dic(f) && f.k === 'quesos'))
        d = { ...d, fuente: d.fuente.map(f => dic(f) && f.k === 'quesos' ? { ...f, k: 'productos' } : f) };
      return d;
    }
    if (id === 'procesos' && dic(data.items) && Object.values(data.items).some(x => dic(x) && Object.hasOwn(x, 'quesos'))) {
      const items = {};
      for (const [k, v] of Object.entries(data.items)) items[k] = renombrar(v, 'quesos', 'productos');
      return { ...data, items };
    }
    return data;
  }
  function antiguo(col, id, data) {
    if (!dic(data)) return data;
    const t = top(col);
    if (t === 'poev' || t === 'fuentes') return duplicar(data, 'productos', 'quesos');
    if (t !== 'config') return data;
    if (id === 'campos') return duplicar(data, 'producto', 'queso');
    if (id === 'procesos' && dic(data.items)) {
      const items = {};
      for (const [k, v] of Object.entries(data.items)) items[k] = duplicar(v, 'productos', 'quesos');
      return { ...data, items };
    }
    return data;
  }
  return { COLECCIONES, ANTIGUAS, coleccion, doc, antiguo };
});
