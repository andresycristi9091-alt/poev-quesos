/* Historial único de estados y versiones, para un documento (POEV, colección `poev`) o un proceso importado
   (multirubro, `mr_procesos`). Los dos llegan con la misma forma:
     { flujo: 'documento' | 'proceso', eventos: [{ fecha, usuario, rol, anterior, estado, version, comentario }],
       versiones: [{ version, estado, firmas: { aprobo }, fecha }] }
   Los eventos del documento salen del registro de auditoría (cada guardado que cambió el estado); los del proceso, de
   mr_eventos, que además guarda el comentario de cada paso. Las versiones son las que el servidor archivó al aprobar. */
const LIMITE = 100;

async function documento(sql, emp, codigo) {
  const [eventos, versiones] = await Promise.all([
    sql`select at fecha, usr usuario, rol, info->>'de' anterior, coalesce(info->>'estado','Borrador') estado,
        nullif(info->>'version','')::int version, info->>'comentario' comentario
      from audit where emp = ${emp} and col = 'poev' and did = ${codigo} and op in ('create','update')
        and (info ? 'de' or info->>'nuevo' = 'true') order by id desc limit ${LIMITE}`,
    sql`select data from docs where emp = ${emp} and col = ${'poev/' + codigo + '/versiones'}`
  ]);
  return {
    flujo: 'documento',
    eventos: eventos.map(e => ({ ...e, anterior: e.anterior || null })),
    versiones: versiones.map(({ data: d }) => ({
      version: +d.version || 0, estado: d.estado || 'Aprobado',
      firmas: { aprobo: ((d.firmas || {}).aprobo || {}).usr || ((d.aprobacion || {}).usr) || '' },
      fecha: (d.aprobacion || {}).ts || d.fechaAprob || d.archivado || null
    })).sort((a, b) => b.version - a.version).slice(0, LIMITE)
  };
}

async function proceso(sql, emp, id) {
  const [eventos, versiones] = await sql.transaction([
    sql`select fecha, usuario, rol, anterior, estado, version, comentario from mr_eventos
      where emp = ${emp} and proceso = ${id} order by id desc limit ${LIMITE}`,
    sql`select version, estado, firmas, fecha from mr_versiones where emp = ${emp} and proceso = ${id} order by version desc limit ${LIMITE}`
  ], { readOnly: true });
  return { flujo: 'proceso', eventos, versiones };
}

module.exports = { documento, proceso };
