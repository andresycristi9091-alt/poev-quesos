const CLASES = ['etapa', 'producto', 'tipo'];
const CODIGO = /^[A-Z0-9][A-Z0-9_]{0,19}$/;
const DEFAULT_TIPOS = [
  ['POEV','Procedimiento estándar operacional visual'], ['POE','Procedimiento operacional estándar'],
  ['MAQ','Manual de operación de maquinaria'], ['IT','Instrucción de trabajo'], ['FT','Ficha técnica'],
  ['CK','Checklist'], ['LYM','Limpieza y mantención']
];
const porClase = { etapa: 'etapas', producto: 'productos', tipo: 'config' };
const parametros = (texto, max) => typeof texto === 'string' ? texto.trim().slice(0, max) : '';
class ErrorMultirubro extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

function catalogos(sql, emp) {
  async function listar() {
    const [filas, anteriores] = await sql.transaction([
      sql`select clase,codigo,nombre,orden,color,archivado from mr_catalogos where emp = ${emp} order by orden,codigo`,
      sql`select col,id,data from docs where emp = ${emp}
        and (col in ('etapas','productos') or col = 'config' and id = 'listas')`
    ], { readOnly: true });
    const tipos = anteriores.find(x => x.col === 'config')?.data?.tipos;
    const disponibles = Array.isArray(tipos) && tipos.length ? tipos.map(x => [x.id, x.nombre]) : DEFAULT_TIPOS;
    const registros = [
      ...anteriores.filter(x => x.col !== 'config').map(x => ({
        clase: x.col === 'etapas' ? 'etapa' : 'producto', codigo: x.id,
        nombre: x.data?.nombre || x.id, orden: Number(x.data?.orden) || 0, color: '', archivado: false
      })),
      ...disponibles.map(([codigo,nombre], orden) => ({ clase:'tipo', codigo, nombre:nombre || codigo, orden, color:'', archivado:false }))
    ];
    // Los registros que se hayan editado o archivado desde el catálogo tienen preferencia.
    const mapa = new Map([...registros, ...filas].map(x => [x.clase + '/' + x.codigo, x]));
    return [...mapa.values()].sort((a,b) => a.orden - b.orden || a.codigo.localeCompare(b.codigo, 'es'));
  }

  async function guardar(datos) {
    const { clase, archivado = false } = datos;
    const codigo = parametros(datos.codigo, 60).toUpperCase();
    const nombre = parametros(datos.nombre, 160);
    const orden = Number(datos.orden ?? 0);
    const color = parametros(datos.color, 12);
    if (!CLASES.includes(clase) || !CODIGO.test(codigo) || !nombre || !Number.isInteger(orden) || orden < 0 || orden > 999999 ||
        typeof archivado !== 'boolean' || (color && !/^#[0-9a-f]{6}$/i.test(color))) {
      throw new ErrorMultirubro(400, 'Revisa el código, el nombre, el orden y el color.');
    }
    const guardarCatalogo = sql`insert into mr_catalogos(emp,clase,codigo,nombre,orden,color,archivado)
      values(${emp},${clase},${codigo},${nombre},${orden},${color},${archivado})
      on conflict(emp,clase,codigo) do update set nombre=excluded.nombre,orden=excluded.orden,
        color=excluded.color,archivado=excluded.archivado`;
    // Las fichas de planta siguen usando sus campos históricos. Se proyectan solo los datos del catálogo que comparten.
    if (clase !== 'tipo' && !archivado) {
      const data = JSON.stringify({ nombre, orden, color });
      await sql.transaction([guardarCatalogo, sql`insert into docs(emp,col,id,data) values(${emp},${porClase[clase]},${codigo},${data}::jsonb)
        on conflict(emp,col,id) do update set data=docs.data || excluded.data,updated_at=now()`]);
    } else {
      await guardarCatalogo;
    }
    return { clase,codigo,nombre,orden,color,archivado };
  }

  return { listar, guardar };
}

module.exports = { catalogos, CLASES, CODIGO, ErrorMultirubro };
