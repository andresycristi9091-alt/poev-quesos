const { ErrorMultirubro } = require('./catalogos');
const { modelo } = require('./modelo');

// Los nombres de tabla y columna se eligen de esta lista, nunca del archivo.
const TABLAS = {
  organizaciones: { orden:'emp', columnas:'formato_codigo,rubros,siguiente,plantillas' },
  catalogos: { orden:'clase,codigo', columnas:'clase,codigo,nombre,orden,color,archivado' },
  paquetes: { orden:'rubro', columnas:'rubro,version,aplicado' },
  analisis: { orden:'id', columnas:'id,hash,nombre,blob,contenido,candidatos,creado' },
  procesos: { orden:'id', columnas:'id,codigo,tipo,modelo,estado,version,revision,analisis,candidato,vigente,actualizada' },
  versiones: { orden:'proceso,version', columnas:'proceso,version,codigo,tipo,modelo,firmas,estado,fecha' },
  eventos: { orden:'id', columnas:'proceso,anterior,estado,version,usuario,rol,fecha,comentario' }
};
const LIMITE = 3000000;
function tablaDe(tipo) {
  if (!Object.hasOwn(TABLAS,tipo)) throw new ErrorMultirubro(400,'Colección de respaldo inválida.');
  return { nombre:'mr_'+tipo, ...TABLAS[tipo] };
}
async function exportar(sql,emp,tipo,desde) {
  const { nombre,orden,columnas } = tablaDe(tipo);
  const inicio = Number(desde ?? 0);
  if (!Number.isSafeInteger(inicio) || inicio < 0) throw new ErrorMultirubro(400,'Posición de respaldo inválida.');
  const filas = await sql([`select to_jsonb(x) fila from (select ${columnas} from ${nombre} where emp = `,` order by ${orden} limit 25 offset `,' ) x'],emp,inicio);
  const datos=[];
  let peso=0;
  for (const {fila} of filas) {
    peso+=Buffer.byteLength(JSON.stringify(fila))+1;
    if (peso>LIMITE) {
      if (!datos.length) throw new ErrorMultirubro(413,'Un registro excede el tamaño que admite este respaldo.');
      break;
    }
    datos.push(fila);
  }
  return {datos,siguiente:datos.length===filas.length && filas.length<25 ? null : inicio+datos.length};
}

async function restaurar(sql,emp,tipo,datos) {
  const { nombre,columnas } = tablaDe(tipo);
  if (!Array.isArray(datos) || !datos.length || datos.length>25 || datos.some(f=>!f || Array.isArray(f) || typeof f!=='object')) {
    throw new ErrorMultirubro(400,'Lote de respaldo inválido.');
  }
  const json=JSON.stringify(datos);
  if (Buffer.byteLength(json)>LIMITE) throw new ErrorMultirubro(413,'Lote de respaldo demasiado grande.');
  const campos=columnas.split(',');
  if (datos.some(f=>campos.some(k=>!Object.hasOwn(f,k)))) throw new ErrorMultirubro(400,'El respaldo tiene campos incompletos.');

  if (['procesos','versiones'].includes(tipo) && datos.some(f=>!modelo.safeParse(f.modelo).success)) {
    throw new ErrorMultirubro(400,'El respaldo contiene un modelo de proceso inválido.');
  }
  const valores=campos.map(k=>'x.'+k).join(',');
  let filtro='';
  let conflicto='on conflict do nothing';
  if (tipo==='eventos') {
    // Los ids son globales. El contenido identifica el evento al reintentar en la misma organización.
    const igual=campos.map(k=>`e.${k} is not distinct from x.${k}`).join(' and ');
    filtro=`where not exists(select 1 from mr_eventos e where e.emp=x.destino and ${igual})`;
  }
  if (tipo==='organizaciones') {
    conflicto='on conflict(emp) do update set siguiente=greatest(mr_organizaciones.siguiente,excluded.siguiente)';
  }
  const consulta=sql([`insert into ${nombre}(emp,${columnas})
    select x.destino,${valores} from (
      select `,`::text destino,(jsonb_populate_record(null::${nombre}, registro)).*
      from jsonb_array_elements(`,`::jsonb) registro
    ) x ${filtro} ${conflicto} returning 1`],emp,json);
  try {
    const [, filas]=await sql.transaction([
      sql`select pg_advisory_xact_lock(hashtext('multirubro-respaldo'),hashtext(${emp}))`, consulta
    ]);
    return {guardados:filas.length,existentes:datos.length-filas.length};
  } catch (e) {
    if (['23502','23503','23505','23514','22P02','22007','22008'].includes(e.code)) {
      throw new ErrorMultirubro(409,'Hay registros incompatibles o dependencias que faltan en este respaldo.');
    }
    throw e;
  }
}
module.exports={colecciones:Object.keys(TABLAS),exportar,restaurar};
