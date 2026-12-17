const { z } = require('zod');

const PENDIENTE = '[PENDIENTE DE VALIDACIÓN]';
const UNIDADES = ['dias_habiles','dias','horas','minutos'];
const text = z.string().trim().max(10000);
const simple = z.string().trim().min(1).max(240);
const lista = z.array(simple).max(200);
const plazo = z.strictObject({ valor: z.number().nonnegative().nullable(), unidad: z.enum(UNIDADES).nullable() });
const procedencia = z.strictObject({
  archivo: simple, bloque: z.number().int().nonnegative(), ubicacion: simple,
  fila: z.number().int().positive().optional(), columna: z.number().int().positive().optional(),
  cita: text
});
const proceso = z.strictObject({
  codigo: text, nombre: text, version: text, rubro: text, area_etapa: text,
  objetivo: text, alcance: text, descripcion: text, dueno: text, unidad_responsable: text,
  tipo_inicio: z.enum(['de_oficio','a_peticion','evento','programado']).nullable(),
  normativa: lista, entradas: lista, salidas: lista, plazo_total: plazo,
  nivel_acceso: z.enum(['publico','interno','reservado','secreto']).nullable(),
  datos_sensibles: z.boolean().nullable(), disposicion_final: text.nullable(),
  productos_aplica: lista, metadatos_rubro: z.record(z.string(), z.json())
});
const paso = z.strictObject({
  n: z.number().int().positive(), id: z.string().regex(/^[A-Za-z][A-Za-z0-9_-]{0,69}$/),
  actividad: text, descripcion: text, tipo: z.enum(['inicio','tarea','decision','subproceso','espera','fin']),
  tipo_actuacion: text.nullable(), responsable: text, documento_registro: text.nullable(), plazo,
  sistema_plataforma: text.nullable(), dato_sensible: z.boolean().nullable(), controles: lista, riesgos: lista,
  punto_critico: z.boolean().nullable(), siguiente: z.array(simple).max(200), condicion: text.nullable(),
  condiciones: z.record(simple,text).optional()
});
const modelo = z.strictObject({
  proceso, pasos: z.array(paso).max(200),
  roles: z.array(z.strictObject({ nombre: simple, tipo: z.enum(['persona','unidad','sistema','externo']) })).max(200),
  documentos: z.array(z.strictObject({ nombre: simple, tipo: simple, paso_origen: simple })).max(200),
  indicadores: z.array(z.strictObject({ nombre: simple, formula: text, meta: text })).max(100),
  trazabilidad: z.strictObject({
    archivo_origen: simple, pagina_o_tabla: text,
    campos_pendientes: z.array(simple).max(4500),
    confianza_por_campo: z.record(simple,z.number().min(0).max(1)),
    evidencia_por_campo: z.record(simple,procedencia)
  })
}).superRefine((valor, ctx) => {
  const ids = new Set(valor.pasos.map(x => x.id));
  const numeros = new Set(valor.pasos.map(x => x.n));
  if (ids.size !== valor.pasos.length || numeros.size !== valor.pasos.length) {
    ctx.addIssue({ code:'custom', path:['pasos'], message:'Los identificadores y números de paso deben ser únicos.' });
  }
  valor.pasos.forEach((x, i) => {
    if (new Set(x.siguiente).size !== x.siguiente.length || x.siguiente.some(id => !ids.has(id)) ||
        Object.keys(x.condiciones || {}).some(id => !x.siguiente.includes(id))) {
      ctx.addIssue({ code:'custom', path:['pasos',i,'siguiente'], message:'Revisa las conexiones del paso.' });
    }
  });
  if (valor.documentos.some(x => !ids.has(x.paso_origen))) {
    ctx.addIssue({ code:'custom', path:['documentos'], message:'Un documento tiene un paso de origen inexistente.' });
  }
});

function nuevoModelo(archivo, ubicacion) {
  return {
    proceso: {
      codigo: PENDIENTE, nombre: PENDIENTE, version: '0', rubro: PENDIENTE, area_etapa: PENDIENTE,
      objetivo: PENDIENTE, alcance: PENDIENTE, descripcion: PENDIENTE,
      dueno: PENDIENTE, unidad_responsable: PENDIENTE, tipo_inicio: null,
      normativa: [], entradas: [], salidas: [], plazo_total: { valor:null, unidad:null },
      nivel_acceso:null, datos_sensibles:null, disposicion_final:null, productos_aplica: [], metadatos_rubro: {}
    },
    pasos: [], roles: [], documentos: [], indicadores: [],
    trazabilidad: {
      archivo_origen: archivo, pagina_o_tabla: ubicacion, campos_pendientes: [],
      confianza_por_campo: {}, evidencia_por_campo: {}
    }
  };
}

function nuevoPaso(n) {
  return { n, id:'p'+n, actividad:PENDIENTE, descripcion:PENDIENTE, tipo:'tarea',
    tipo_actuacion:null, responsable:PENDIENTE, documento_registro:null, plazo:{valor:null,unidad:null},
    sistema_plataforma:null, dato_sensible:null, controles:[], riesgos:[], punto_critico:null, siguiente:[], condicion:null };
}

function pendientes(valor) {
  const rutas = [];
  function recorrer(dato, ruta) {
    if (dato === null || dato === PENDIENTE || dato === '' || Array.isArray(dato) && !dato.length) {
      rutas.push(ruta);
      return;
    }
    if (dato && typeof dato === 'object') for (const [key, v] of Object.entries(dato)) recorrer(v, ruta + '.' + key);
  }
  recorrer(valor.proceso,'proceso');
  if (!valor.pasos.length) rutas.push('pasos');
  valor.pasos.forEach((p,i) => {
    for (const [k,v] of Object.entries(p)) {
      if (['siguiente','condiciones'].includes(k) || k === 'condicion' && p.tipo !== 'decision') continue;
      recorrer(v,'pasos.'+i+'.'+k);
    }
  });
  return rutas;
}

function finalizar(valor) {
  valor.trazabilidad.campos_pendientes = pendientes(valor);
  return modelo.parse(valor);
}
module.exports = { PENDIENTE, UNIDADES, modelo, nuevoModelo, nuevoPaso, finalizar };
