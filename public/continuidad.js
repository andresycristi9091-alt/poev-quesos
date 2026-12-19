/* Copias de trabajo de este navegador. Cada nota y cada sesión de edición tiene su clave.
   No se usa el nombre visible de la planta como identificador. Las copias no autorizan escrituras. */
(function (root) {
  'use strict';
  const CADUCIDAD = 14 * 86400000;
  function usuario(me) {
    return me && me.empresa && me.empresa.id && me.name ? me.empresa.id + ':' + me.name : '';
  }
  function mismaCopia(c, me) {
    return !!(usuario(me) && !me.demo && me.role !== 'supervisor' && c &&
      c.owner === usuario(me) && c.role === me.role && c.t > 0 && c.d && c.v);
  }
  const leer = (st, key) => { try { return JSON.parse(st.getItem(key) || 'null'); } catch { return null; } };
  function claves(st, prefijo) {
    const lista = [];
    try {
      for (let i = 0; i < st.length; i++) {
        const k = st.key(i);
        if (k && k.startsWith(prefijo)) lista.push(k);
      }
    } catch {}
    return lista;
  }
  function crear(me, st, ahora = Date.now) {
    const u = usuario(me), prefijo = 'kairoth.local.2.' + encodeURIComponent(u) + '/';
    const activa = !!(u && st && !me.demo && me.role !== 'supervisor');
    const edita = activa && ['editor','admin','aprobador'].includes(me.role);
    const doc = prefijo + 'ed/', nota = prefijo + 'nota/';
    function poner(key, valor) {
      if (!activa) return false;
      try {
        const raw = JSON.stringify(valor);
        st.setItem(key, raw);
        return st.getItem(key) === raw;
      } catch { return false; }
    }
    function quitar(key) {
      if (!activa) return false;
      try { st.removeItem(key); return st.getItem(key) === null; } catch { return false; }
    }
    function valida(x) {
      return x && x.u === u && typeof x.code === 'string' && x.D && typeof x.D === 'object' &&
        !Array.isArray(x.D) && Number.isFinite(x.t) && x.t > 0;
    }
    function leerCopia(id) {
      if (!edita || !id) return null;
      const x = leer(st, doc + id);
      if (!valida(x)) return null;
      if (ahora() - x.t >= CADUCIDAD) { quitar(doc + id); return null; }
      return { ...x, id };
    }
    function lista() {
      if (!edita) return [];
      return claves(st, doc).map(key => leerCopia(key.slice(doc.length))).filter(Boolean)
        .sort((a,b) => b.t - a.t);
    }
    function notaValida(n) {
      return n && typeof n.id === 'string' && n.id && n.usr === me.name && typeof n.texto === 'string';
    }
    function notas() {
      if (!edita) return [];
      return claves(st, nota).map(k => leer(st, k)).filter(notaValida)
        .sort((a,b) => String(a.ts).localeCompare(String(b.ts)));
    }
    // Solo se retira la clave de formato antiguo si todas las copias se pudieron verificar.
    function migrar() {
      if (!edita) return;
      const viejo = leer(st, 'poev.ed');
      if (valida(viejo)) {
        const k = doc + 'prev-' + viejo.t;
        if ((ahora()-viejo.t >= CADUCIDAD || poner(k, viejo)) && leer(st,'poev.ed')?.t === viejo.t &&
            leer(st,'poev.ed')?.u === u) quitar('poev.ed');
      }
      // La versión anterior usaba id de empresa o nombre y el usuario único del servidor.
      // No importar claves de otras cuentas ni una cola que contenga autores diferentes.
      const dueños = new Set([u]);
      if(me.empresa.nombre)dueños.add(me.empresa.nombre+':'+me.name);
      for(const identificador of dueños){
        const key = 'kairoth.notas.cola.' + identificador, previas = leer(st, key);
        if(!Array.isArray(previas)||!previas.every(notaValida))continue;
        const todo=previas.every(n=>{
          const existe=leer(st,nota+n.id);
          return existe ? JSON.stringify(existe)===JSON.stringify(n) : poner(nota+n.id,n);
        });
        if(todo && JSON.stringify(leer(st,key))===JSON.stringify(previas))quitar(key);
      }
      lista();
    }
    return {
      migrar, lista, leerCopia, notas,
      pendiente(id) { return edita && !!notaValida(leer(st,nota+id)); },
      guardar(id, code, base, D) {
        return edita && !!id && poner(doc + id, { u, code: code || '', t: ahora(), base, D });
      },
      eliminar(id) { return edita && !!id && quitar(doc + id); },
      encolar(n) { return edita && notaValida(n) && poner(nota + n.id, n); },
      confirmar(id) { return edita && !!id && quitar(nota + id); },
      obtener(k) { return activa ? leer(st, prefijo + 'prefs/' + k) : null; },
      preferir(k, v) { return poner(prefijo + 'prefs/' + k, v); },
      pertenece(k) { return activa && typeof k === 'string' && k.startsWith(prefijo); }
    };
  }
  let owner, cache;
  function actual() {
    const me = root.APP?.me?.();
    if (me && cache && me === owner) return cache;
    let st;
    try { st = root.localStorage; } catch {}
    const nuevo = crear(me, st);
    if (usuario(me)) { owner = me; cache = nuevo; nuevo.migrar(); }
    return nuevo;
  }
  const api = { crear, usuario, mismaCopia, actual };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Continuidad = api;
})(typeof window !== 'undefined' ? window : globalThis);
