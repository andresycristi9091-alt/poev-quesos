/* Valores que la app traía escritos en el código para la primera planta (ALSUR, quesería), antes de ser multiempresa.
   Hasta la Fase 3 los aplicaba sola la migración multiempresa (api/_legado.js); ahora el código no trae datos de ninguna
   empresa y esto se aplica a mano, una vez, solo si hace falta (por ejemplo, al restaurar una base de una sola planta
   anterior a 2026). Completa la configuración de la empresa indicada SOLO donde no tenía un valor propio, igual que antes.
   Uso:  KAIROTH_MIGRATION_URL=postgres://… node scripts/legado-principal.js [empresa]   (por omisión, «principal») */
const fl = a => a.map(([k, l, t, w, o, e]) => ({ k, l, t: t || '', w: w || 2, o: o || '', e: e || '' }));

const LEGADO = {
  nombre: 'ALSUR SPA',
  // config/empresa: lo propio de la empresa gana siempre (también un texto vacío, igual que antes)
  empresa: { nombre: 'ALSUR SPA', planta: 'Producción', aprobN: 'Johanna Romero', aprobC: 'Jefe de turno' },
  // config/general: un texto vacío no contaba (se usaba el valor por defecto), así que se completa
  general: {
    empresa: 'ALSUR SPA', area: 'Producción', elabCargo: 'Practicante de Procesos', aprob: 'Johanna Romero', aprobCargo: 'Jefe de turno',
    lema: 'Del estanque de leche al producto terminado, cada operación documentada',
    sub: 'Planta de producción · procesos levantados, documentados y estandarizados.',
    inicioFlujo: 'Leche cruda e insumos', finFlujo: 'Producto terminado despachado'
  },
  // config/campos.producto: ficha de producto de la quesería
  producto: fl([['formato', 'Formato / peso', '', 2, '', 'ENV'], ['seProduce', '¿Se produce?', 'opt', 2, 'Por confirmar|Sí|No'], ['grasa', 'Leche: % grasa estandarizada', '', 2, '', 'EST'], ['pasteurizacion', 'T° pasteurización / tiempo', '', 2, '', 'EST'], ['fermento', 'Fermento (tipo, dosis)', '', 2, '', 'COA'], ['cacl2', 'CaCl2 (dosis)', '', 2, '', 'COA'], ['cuajo', 'Cuajo (dosis)', '', 2, '', 'COA'], ['tCoag', 'T° coagulación (°C)', '', 2, '', 'COA'], ['tiempoCoag', 'Tiempo coagulación (min)', '', 2, '', 'COA'], ['grano', 'Tamaño grano de corte', '', 2, '', 'COR'], ['lavado', 'Lavado de cuajada (sí/no, %)', '', 2, '', 'COR'], ['coccion', 'T° / tiempo cocción', '', 2, '', 'COR'], ['acidez', 'Acidez/pH al desuerar', '', 2, '', 'COR'], ['molde', 'Molde', '', 2, '', 'MOL'], ['prensado', 'Presión / tiempo prensado', '', 2, '', 'PRE'], ['salmuera', '°Bé salmuera / T° / horas', '', 2, '', 'SAL'], ['maduracion', 'Maduración: días / T° / HR', '', 2, '', 'MAD'], ['envase', 'Envase', '', 2, '', 'ENV'], ['vidaUtil', 'Vida útil', '', 2, '', 'BOD'], ['notas', 'Notas', 'ta']]),
  // config/guia: ejemplos y vocabulario de la quesería (el resto de la guía ya era genérico)
  guia: {
    ejemplos: [
      { no: 'Se procede a realizar la adición del cuajo una vez que la leche haya alcanzado la temperatura adecuada.', si: 'Agregar el cuajo cuando la leche esté a la T° indicada (valor y rango). ★' },
      { no: 'Cortar la cuajada cuando esté lista.', si: 'Cortar la cuajada cuando el corte con cuchillo salga limpio. ✋' },
      { no: 'Tener cuidado con la prensa.', si: 'Mantener las manos fuera de la zona de prensado mientras baje el pistón. ⚠' }
    ],
    vocab: [
      { t: 'Cuajada', no: 'masa, cuajo (para la masa)', d: 'Gel que se forma con la leche al coagular, antes de moldear.' },
      { t: 'Cuajo', no: 'coagulante', d: 'Enzima que se agrega para coagular la leche.' },
      { t: 'Suero', no: 'agua del queso', d: 'Líquido que se separa de la cuajada.' },
      { t: 'Grano', no: 'trozos, cubitos', d: 'Partículas de cuajada después del corte.' },
      { t: 'Tina quesera', no: 'olla, estanque', d: 'Equipo donde se coagula, se corta y se agita.' },
      { t: 'Salmuera', no: 'agua con sal', d: 'Solución de sal para salar los quesos, se mide en °Bé.' }
    ]
  }
};

const J = o => JSON.stringify(o);
/* sql: el cliente de Neon (o el de las pruebas). Devuelve los ids de configuración que tocó. */
async function aplicar(sql, emp = 'principal') {
  const [e] = await sql`select id, nombre from empresas where id = ${emp}`;
  if (!e) throw new Error('No existe la empresa ' + emp + '.');
  await sql.transaction([
    sql`update empresas set nombre = ${LEGADO.nombre} where id = ${emp} and nombre = 'Empresa principal'`,
    // config/empresa: lo propio gana siempre (también un texto vacío)
    sql`insert into docs(emp, col, id, data, updated_at) values (${emp}, 'config', 'empresa', ${J(LEGADO.empresa)}::jsonb, now())
      on conflict (emp, col, id) do update set data = ${J(LEGADO.empresa)}::jsonb || coalesce(docs.data, '{}'::jsonb), updated_at = now()`,
    // config/general: un texto vacío no contaba, así que se completa
    sql`insert into docs(emp, col, id, data, updated_at) values (${emp}, 'config', 'general', ${J(LEGADO.general)}::jsonb, now())
      on conflict (emp, col, id) do update set data = ${J(LEGADO.general)}::jsonb
        || coalesce((select jsonb_object_agg(x.k, x.v) from jsonb_each(docs.data) as x(k, v) where x.v not in ('""'::jsonb, 'null'::jsonb)), '{}'::jsonb), updated_at = now()`,
    sql`insert into docs(emp, col, id, data, updated_at) values (${emp}, 'config', 'campos', ${J({ producto: LEGADO.producto })}::jsonb, now())
      on conflict (emp, col, id) do update set data = case when jsonb_typeof(docs.data->'producto') = 'array' and jsonb_array_length(docs.data->'producto') > 0
        then docs.data else coalesce(docs.data, '{}'::jsonb) || ${J({ producto: LEGADO.producto })}::jsonb end, updated_at = now()`,
    sql`insert into docs(emp, col, id, data, updated_at) values (${emp}, 'config', 'guia', ${J(LEGADO.guia)}::jsonb, now())
      on conflict (emp, col, id) do update set data = coalesce(docs.data, '{}'::jsonb)
        || case when jsonb_typeof(docs.data->'ejemplos') = 'array' and jsonb_array_length(docs.data->'ejemplos') > 0 then '{}'::jsonb else jsonb_build_object('ejemplos', ${J(LEGADO.guia.ejemplos)}::jsonb) end
        || case when jsonb_typeof(docs.data->'vocab') = 'array' and jsonb_array_length(docs.data->'vocab') > 0 then '{}'::jsonb else jsonb_build_object('vocab', ${J(LEGADO.guia.vocab)}::jsonb) end,
        updated_at = now()`
  ]);
  return ['empresa', 'general', 'campos', 'guia'];
}

module.exports = { LEGADO, aplicar };

if (require.main === module) {
  const url = process.env.KAIROTH_MIGRATION_URL;
  if (!url) { console.error('Configura KAIROTH_MIGRATION_URL para la base de destino.'); process.exitCode = 1; }
  else {
    const { neon } = require('@neondatabase/serverless');
    const emp = process.argv[2] || 'principal';
    aplicar(neon(url), emp)
      .then(ids => console.log('Listo: config ' + ids.join(', ') + ' de ' + emp + ' completadas donde no tenían valor propio.'))
      .catch(e => { console.error(e.message); process.exitCode = 1; });
  }
}
