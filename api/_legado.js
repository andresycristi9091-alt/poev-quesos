/* Valores que la app traía escritos para la primera planta (ALSUR, quesería) antes de ser multiempresa.
   Ahora los valores por defecto del código son genéricos; para que esa empresa siga viendo exactamente lo mismo,
   la migración multiempresa guarda estos valores en SU configuración, solo donde no tenía uno propio.
   No se usan para ninguna otra empresa. */
const fl = a => a.map(([k, l, t, w, o, e]) => ({ k, l, t: t || '', w: w || 2, o: o || '', e: e || '' }));

module.exports = {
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
  // config/campos.queso: ficha de producto de la quesería
  queso: fl([['formato', 'Formato / peso', '', 2, '', 'ENV'], ['seProduce', '¿Se produce?', 'opt', 2, 'Por confirmar|Sí|No'], ['grasa', 'Leche: % grasa estandarizada', '', 2, '', 'EST'], ['pasteurizacion', 'T° pasteurización / tiempo', '', 2, '', 'EST'], ['fermento', 'Fermento (tipo, dosis)', '', 2, '', 'COA'], ['cacl2', 'CaCl2 (dosis)', '', 2, '', 'COA'], ['cuajo', 'Cuajo (dosis)', '', 2, '', 'COA'], ['tCoag', 'T° coagulación (°C)', '', 2, '', 'COA'], ['tiempoCoag', 'Tiempo coagulación (min)', '', 2, '', 'COA'], ['grano', 'Tamaño grano de corte', '', 2, '', 'COR'], ['lavado', 'Lavado de cuajada (sí/no, %)', '', 2, '', 'COR'], ['coccion', 'T° / tiempo cocción', '', 2, '', 'COR'], ['acidez', 'Acidez/pH al desuerar', '', 2, '', 'COR'], ['molde', 'Molde', '', 2, '', 'MOL'], ['prensado', 'Presión / tiempo prensado', '', 2, '', 'PRE'], ['salmuera', '°Bé salmuera / T° / horas', '', 2, '', 'SAL'], ['maduracion', 'Maduración: días / T° / HR', '', 2, '', 'MAD'], ['envase', 'Envase', '', 2, '', 'ENV'], ['vidaUtil', 'Vida útil', '', 2, '', 'BOD'], ['notas', 'Notas', 'ta']]),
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
