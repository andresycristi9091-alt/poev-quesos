/* Motor de estados único de Kairoth. Lo usan el servidor (api/db.js para los documentos, lib/multirubro/control.js para los
   procesos importados) y la app (botones, filtros, lista maestra). Antes cada modelo tenía su propia máquina de estados;
   ahora los dos son «flujos» de este motor y una mejora (permisos por perfil, funciones separadas, versiones) vale para ambos.

   Un flujo declara:
   - estados: en orden de avance. `vigente` es el estado que rige (Aprobado) y `retirado` el que deja de regir (Obsoleto).
   - transiciones: desde cada estado, a qué estado se puede ir, con qué permiso atómico (public/permisos.js) y el texto del botón.
     '*' vale desde cualquier estado (el documento histórico siempre permitió saltar entre estados con el permiso adecuado).
   - firmas: la cadena de aprobación. Cada paso es el estado al que se llega y quién firma al llegar. Con funciones separadas,
     cada firma la pone una persona distinta y a un paso solo se llega desde el anterior.
   La versión sube al abrir una versión nueva: al pasar de vigente o retirado a un estado de trabajo. */
(function () {
  const FLUJOS = {
    documento: {
      nombre: 'Documento',
      estados: ['Borrador', 'En revisión', 'Aprobado', 'Obsoleto'],
      inicial: 'Borrador', vigente: 'Aprobado', retirado: 'Obsoleto',
      transiciones: {
        '*': {
          'Borrador': { permiso: 'doc.editar', accion: 'Volver a borrador' },
          'En revisión': { permiso: 'doc.editar', accion: 'Enviar a revisión' },
          'Aprobado': { permiso: 'doc.aprobar', accion: 'Aprobar y firmar' },
          'Obsoleto': { permiso: 'doc.aprobar', accion: 'Dejar obsoleto' }
        }
      },
      firmas: [{ estado: 'En revisión', firma: 'elaboro' }, { estado: 'Aprobado', firma: 'aprobo' }]
    },
    proceso: {
      nombre: 'Proceso',
      estados: ['Borrador', 'En validación', 'En revisión', 'Aprobado', 'Obsoleto'],
      inicial: 'Borrador', vigente: 'Aprobado', retirado: 'Obsoleto',
      transiciones: {
        'Borrador': { 'En validación': { permiso: 'doc.editar', accion: 'Enviar a validación' } },
        'En validación': {
          'En revisión': { permiso: 'doc.validar', accion: 'Validar y enviar a revisión' },
          'Borrador': { permiso: 'doc.validar', accion: 'Devolver al borrador' }
        },
        'En revisión': {
          'Aprobado': { permiso: 'doc.aprobar', accion: 'Aprobar y firmar' },
          'Borrador': { permiso: 'doc.aprobar', accion: 'Devolver al borrador' }
        },
        'Aprobado': {
          'Borrador': { permiso: 'doc.editar', accion: 'Crear versión nueva' },
          'Obsoleto': { permiso: 'doc.aprobar', accion: 'Dejar obsoleto' }
        },
        'Obsoleto': { 'Borrador': { permiso: 'doc.aprobar', accion: 'Crear versión nueva' } }
      },
      firmas: [{ estado: 'En validación', firma: 'elaboro' }, { estado: 'En revisión', firma: 'valido' }, { estado: 'Aprobado', firma: 'aprobo' }]
    }
  };
  const TODOS = [...new Set(Object.values(FLUJOS).flatMap(f => f.estados))];

  const flujo = n => { const f = FLUJOS[n]; if (!f) throw new Error('Flujo de estados desconocido: ' + n); return f; };
  const tiene = (permisos, k) => !!permisos && (typeof permisos.has === 'function' ? permisos.has(k) : permisos.includes(k));
  /* La transición de → a, si el flujo la tiene (sin mirar permisos). Un origen desconocido (dato antiguo) solo admite
     las transiciones '*'. */
  function regla(n, de, a) {
    const f = flujo(n), t = f.transiciones;
    if (!f.estados.includes(a) || de === a) return null;
    return (t[de] && t[de][a]) || (t['*'] && t['*'][a]) || null;
  }
  /* ¿Puede pasar de → a quien tiene estos permisos? */
  const permite = (n, de, a, permisos) => { const r = regla(n, de, a); return !!r && tiene(permisos, r.permiso); };
  /* Las transiciones que puede hacer, para mostrar los botones */
  function opciones(n, de, permisos) {
    const f = flujo(n);
    return f.estados.filter(a => permite(n, de, a, permisos)).map(a => ({ a, accion: regla(n, de, a).accion, permiso: regla(n, de, a).permiso }));
  }
  /* ¿Este paso abre una versión nueva? (de lo que rige o se retiró, a un estado de trabajo) */
  function abreVersion(n, de, a) {
    const f = flujo(n), cerrado = x => x === f.vigente || x === f.retirado;
    return cerrado(de) && !cerrado(a);
  }
  /* Funciones separadas. firmas: quién firmó cada paso de la versión en curso ({ elaboro, valido, ... }).
     Devuelve el motivo del rechazo o null. Llegar a vigente desde vigente (corregir la fecha) no es un paso nuevo. */
  function separacion(n, de, a, actor, firmas) {
    const f = flujo(n), i = f.firmas.findIndex(p => p.estado === a);
    if (i <= 0 || de === a) return null;
    const previo = f.firmas[i - 1];
    if (de !== previo.estado) return { motivo: 'orden', previo: previo.estado };
    const mismo = x => !!x && String(x).toLowerCase() === String(actor || '').toLowerCase();
    const choca = f.firmas.slice(0, i).find(p => [].concat((firmas || {})[p.firma] || []).some(mismo));
    return choca ? { motivo: 'misma_persona', firma: choca.firma } : null;
  }
  const api = { FLUJOS, TODOS, flujo, regla, permite, opciones, abreVersion, separacion };
  if (typeof module === 'object' && module.exports) module.exports = api; else window.Estados = api;
})();
