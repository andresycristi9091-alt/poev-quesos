/* Permisos atómicos de Kairoth. Lo usan el servidor (api/_lib.js) y la app (shim.js, ajustes.js).
   Los roles de siempre son plantillas: cada uno da exactamente lo que daba antes. Una organización puede crear perfiles
   propios (p. ej. «Jefatura de turno») a partir de un rol base, pero SOLO QUITANDO permisos: un perfil nunca da más
   que su rol base. Así el servidor sigue razonando con el rol base y los perfiles solo restringen. */
(function () {
  const PERMISOS = [
    { k: 'doc.editar', t: 'Crear y editar borradores' },
    { k: 'doc.validar', t: 'Validar procesos antes de su revisión' },
    { k: 'doc.aprobar', t: 'Aprobar documentos o dejarlos obsoletos' },
    { k: 'doc.borrar', t: 'Borrar o corregir documentos ya controlados' },
    { k: 'archivos.subir', t: 'Subir fotos y archivos' },
    { k: 'auditoria.ver', t: 'Ver el registro de auditoría completo' },
    { k: 'equipo.ver', t: 'Ver al equipo, su avance y su presencia' },
    { k: 'config.editar', t: 'Cambiar la configuración, los catálogos y los respaldos' },
    { k: 'usuarios.admin', t: 'Administrar usuarios, perfiles y unidades' }
  ];
  const TODOS = PERMISOS.map(p => p.k);
  const BASE = {
    admin: TODOS,
    aprobador: ['doc.editar', 'doc.validar', 'doc.aprobar', 'archivos.subir', 'auditoria.ver', 'equipo.ver'],
    editor: ['doc.editar', 'archivos.subir'],
    validador: ['doc.validar'],
    lector: [],
    supervisor: []
  };
  /* Permisos efectivos: los del rol base, recortados por el perfil si lo hay (lo que el perfil no trae, no se tiene;
     lo que trae de más, se ignora) */
  function de(rol, perfil) {
    const base = BASE[rol] || [];
    if (!perfil || !Array.isArray(perfil.permisos)) return base.slice();
    const p = new Set(perfil.permisos);
    return base.filter(k => p.has(k));
  }
  /* Limpia la lista de un perfil: solo claves conocidas que su rol base permite */
  const limpiar = (rol, lista) => { const b = new Set(BASE[rol] || []); return [...new Set((Array.isArray(lista) ? lista : []).filter(k => b.has(k)))]; };
  const api = { PERMISOS, BASE, TODOS, de, limpiar };
  if (typeof module === 'object' && module.exports) module.exports = api; else window.Permisos = api;
})();
