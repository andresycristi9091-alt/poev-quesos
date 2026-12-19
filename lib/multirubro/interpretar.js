const { nuevoModelo,nuevoPaso,finalizar,PENDIENTE } = require('./modelo');
const { limpiar } = require('./lectura');
const norm = s => String(s ?? '').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()
  .replace(/[^a-z0-9]+/g,' ').trim();
const SINONIMOS = {
  n:['paso','n','nro','numero','n de paso','orden','secuencia','etapa n'],
  actividad:['funcion y actividad','funcion actividad','actividad','tarea','accion','descripcion del paso','descripcion de la actividad'],
  tipo_actuacion:['tipo de actuacion','actuacion','tipo de actividad','tipo'],
  responsable:['unidad responsable','responsable','unidad','ejecuta','actor','rol','encargado'],
  documento_registro:['nombre indice documental','indice documental','documento','registro','documento registro','evidencia','documento generado'],
  plazo:['plazo','tiempo','duracion','plazo estimado','plazo maximo','plazo en dias habiles','dias habiles','plazo dias habiles','plazo maximo dias habiles'],
  sistema_plataforma:['interoperabilidad plataforma','interoperabilidad','plataforma','sistema plataforma','sistema','herramienta'],
  dato_sensible:['dato sensible','datos sensibles','contiene datos sensibles'],
  descripcion:['detalle','descripcion','observaciones','detalle de la actividad'],
  condicion:['condicion','criterio','condicion de salida'],
  siguiente:['siguiente','paso siguiente','continuar en']
};
/** @returns {Record<string, number> | null} */
function columnas(fila, adicionales = {}) {
  /** @type {Record<string, number>} */
  const indices = {};
  const valores = fila.map(norm);
  for (const [k,v] of Object.entries(SINONIMOS)) {
    const nombres = [...v,...(adicionales[k] || []).map(norm)];
    const i = valores.findIndex(x=>nombres.includes(x));
    if (i >= 0) indices[k] = i;
  }
  return 'n' in indices && 'actividad' in indices ? indices : null;
}
function ubicacion(doc,b,fila,columna,cita) {
  return { archivo:doc.nombre,bloque:b.index,ubicacion:b.ubicacion,
    ...(fila ? { fila } : {}), ...(columna ? { columna } : {}), cita:String(cita || '').slice(0,10000) };
}
function evidencia(modelo,ruta,origen,c = 1) {
  modelo.trazabilidad.evidencia_por_campo[ruta] = origen;
  modelo.trazabilidad.confianza_por_campo[ruta] = c;
}
const { reglaRubro,paquete:paqueteDe,publicos } = require('./paquetes');
const nombreFijo = x => /compra [áa]gil|convenio marco|licitaci[oó]n|trato directo|\b3\s*utm\b/i.test(x);
function titulo(texto) {
  const t = limpiar(texto);
  if (!t || /^[a-z]\.\s*procedimiento paso a paso/i.test(t)) return '';
  const rotulado = /^(?:(?:nombre del )?procedimiento|proceso|ficha de procedimiento)\s*[:–-]\s*(.+)$/i.exec(t)?.[1];
  if (rotulado) return rotulado;
  if (nombreFijo(t) && t.length <= 155 && !/^(?:publicar|gestionar|emitir|generar|decreto|recepci[oó]n)\b/i.test(t)) {
    return t.replace(/^(?:ficha de (?:procedimiento|proceso)|procedimiento|nombre)\s*[:\-–]?\s*/i,'');
  }
  if (/^(?:POE[V]?[- ]|FICHA DE\s+)/i.test(t) && t.length <= 155 && !/^ficha de procedimiento\s*$/i.test(t)) return t;
  return '';
}
function indicio(b) {
  if (b.texto !== undefined) {
    const encontrado = titulo(b.texto);
    if (encontrado) return { texto:encontrado, bloque:b };
    if (b.tipo === 'titulo' && b.texto.length <= 140 && !/^(?:[a-z]\.|procedimiento paso|objetivo|anexos|introducci[oó]n|ficha de procedimiento$)/i.test(b.texto)) {
      return { texto:b.texto,bloque:b };
    }
    return null;
  }
  for (const [i,f] of b.filas.entries()) {
    if (f.filter(Boolean).length === 1 || /^(nombre.*|procedimiento|proceso)$/i.test(f[0] || '')) {
      const p = f.filter(Boolean).map(titulo).find(Boolean) ||
        (/^(nombre.*|procedimiento|proceso)$/i.test(f[0] || '') ? limpiar(f.find((x,k)=>k>0 && x && x !== f[0])) : '');
      if (p) return { texto:p,bloque:b,fila:b.numeros?.[i] || i+1 };
    }
  }
  return null;
}
function tablaPasos(b, adicionales) {
  if (b.tipo !== 'tabla') return [];
  const partes = [];
  for (const [i,f] of b.filas.entries()) {
    const col = columnas(f,adicionales);
    if (col) {
      const candidato = { b, columna:col, filas:[], encabezado:f };
      partes.push(candidato);
    } else if (partes.length) {
      partes.at(-1).filas.push({ celdas:f, numero:b.numeros?.[i] || i+1 });
    }
  }
  return partes.filter(x=>x.filas.some(r=>/^\s*\d{1,4}(?:[.)]|\s|$)/.test(r.celdas[x.columna.n] || '')));
}
function segmentar(doc, adicionales) {
  const grupos = [];
  let acumulados = [], rotulo = null, actual = null;
  for (const b of doc.bloques) {
    const tablas = tablaPasos(b,adicionales);
    if (tablas.length) {
      const previo = b.filas.slice(0,b.filas.indexOf(tablas[0].encabezado));
      if (previo.length) rotulo = indicio({ ...b, filas:previo }) || rotulo;
      if (!rotulo && actual && tablas.length === 1 && doc.formato === 'pdf') {
        const primera = Number.parseInt(tablas[0].filas[0]?.celdas[tablas[0].columna.n],10);
        const ultima = Number.parseInt(actual.tablas.at(-1).filas.at(-1)?.celdas[actual.tablas.at(-1).columna.n],10);
        if (primera > ultima) {
          actual.tablas.push(...tablas);
          actual.bloques.push(...acumulados,b);
          acumulados = [];
          continue;
        }
      }
      for (const tabla of tablas) {
        actual = { rotulo, bloques:[...acumulados,b],tablas:[tabla] };
        grupos.push(actual);
        rotulo = null; acumulados = [];
      }
      continue;
    }
    const nombre = indicio(b);
    if (nombre) {
      if (rotulo && !grupos.some(g=>g.tablas.length) && acumulados.length && !actual) {
        grupos.push({ rotulo,bloques:acumulados,tablas:[] });
        acumulados = [];
      }
      rotulo = nombre;
    }
    acumulados.push(b);
  }
  if (!grupos.length || rotulo && acumulados.length || grupos.every(g=>!g.tablas.length) && acumulados.length) {
    grupos.push({ rotulo,bloques:acumulados,tablas:[] });
  } else if (acumulados.length && grupos.length) {
    grupos.at(-1).bloques.push(...acumulados);
  }
  // Las portadas y títulos de sección sin un procedimiento propio no son candidatos adicionales.
  if (grupos.some(g=>g.tablas.length)) return grupos.filter(g=>g.tablas.length || g.rotulo && nombreFijo(g.rotulo.texto));
  return grupos;
}
function piezas(g) {
  return g.bloques.flatMap(b => b.tipo === 'tabla' ? b.filas.flatMap((f,i) => {
    const fila = b.numeros?.[i] || i+1;
    const visibles = [...new Set(f.filter(Boolean))];
    return visibles.length ? [{ b,fila,texto:visibles.join(' · '),celda:visibles[0] }] : [];
  }) : [{ b,texto:b.texto }]);
}
function plazo(texto, encabezado = '') {
  const raw = norm(texto);
  const m = /^([0-9]+(?:[.,][0-9]+)?)(?:\s+([a-z ]+))?/.exec(String(texto||'').trim().normalize('NFD').replace(/\p{M}/gu,'').toLowerCase());
  if (!m || /[–—-]|\b(a|hasta|entre)\s+\d/.test(String(texto))) return {valor:null,unidad:null};
  const unidad = (m[2] || raw || '') + ' ' + norm(encabezado);
  if (/habiles|habil/.test(unidad)) return {valor:Number(m[1].replace(',','.')),unidad:'dias_habiles'};
  if (/horas?|\bhrs?\b/.test(unidad)) return {valor:Number(m[1].replace(',','.')),unidad:'horas'};
  if (/minutos?|\bmin\b/.test(unidad)) return {valor:Number(m[1].replace(',','.')),unidad:'minutos'};
  if (/dias?/.test(unidad)) return {valor:Number(m[1].replace(',','.')),unidad:'dias'};
  return {valor:Number(m[1].replace(',','.')),unidad:null};
}
function binario(s) {
  const n = norm(s);
  return ['si','s','verdadero','yes','x'].includes(n) ? true : ['no','n','falso'].includes(n) ? false : null;
}
const metas = {
  objetivo:/^objetivo(?: del proceso| general)?\s*[:·-]\s*(.+)/i,
  alcance:/^alcance\s*[:·-]\s*(.+)/i,
  descripcion:/^descripci[oó]n(?: del proceso)?\s*[:·-]\s*(.+)/i,
  dueno:/^(?:due[ñn]o|propietario)(?: del proceso)?\s*[:·-]\s*(.+)/i,
  unidad_responsable:/^unidad responsable\s*[:·-]\s*(.+)/i,
  normativa:/^(?:normativa|marco normativo|base legal|normas)\s*[:·-]\s*(.+)/i,
  entradas:/^entradas?\s*[:·-]\s*(.+)/i,
  salidas:/^salidas?\s*[:·-]\s*(.+)/i,
  plazo_total:/^(?:(?:plazo|duraci[oó]n|tiempo)\s+(?:total|global|m[aá]xim[oa])(?:\s+(?:del proceso|de tramitaci[oó]n|estimad[oa]))?|total)\s*[:·-]\s*(.+)/i,
  nivel_acceso:/^(?:nivel de acceso|acceso)\s*[:·-]\s*(.+)/i,
  datos_sensibles:/^datos? sensibles?\s*[:·-]\s*(.+)/i,
  disposicion_final:/^disposici[oó]n final\s*[:·-]\s*(.+)/i,
  tipo_inicio:/^tipo de inicio\s*[:·-]\s*(.+)/i
};
/* Metadatos propios de cada rubro (paquetes/*.json → metadatos): «Código CPAT» e «Id OAE» son del paquete municipal, «Límite
   crítico» del de alimentos… Se reconocen por su etiqueta o por su clave («Código CPAT: 12», «CPAT: 12», «id oae: 7») y se
   guardan en proceso.metadatos_rubro. Con rubro detectado, solo los de ese paquete; sin rubro, los de todos. */
const escRe = s => s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const VOCAL = {a:'[aá]',e:'[eé]',i:'[ií]',o:'[oó]',u:'[uúü]'};
const sinTilde = s => s.replace(/[aáeéiíoóuúü]/gi,c=>VOCAL[c.toLowerCase().normalize('NFD')[0]]); // «Codigo CPAT» también vale
const patronMeta = (k,l) => new RegExp('^(?:'+[...new Set([l,k.replace(/_/g,' ')].filter(Boolean))].map(x=>sinTilde(escRe(x))).join('|')+')\\s*[:·-]\\s*(.+)','i');
function metasRubro(rubro) {
  const r = {};
  let ps; try { ps = [paqueteDe(rubro)]; } catch { ps = publicos(); } // sin rubro detectado (o pendiente): los de todos
  for (const p of ps)
    for (const [k,l] of Object.entries(p.metadatos||{})) if (!(k in metas) && !(k in r)) r[k] = patronMeta(k,l);
  return r;
}
function mapearMetadatos(doc,g,m) {
  const vistos = new Set();
  const propios = metasRubro(m.proceso.rubro);
  for (const {b,fila,texto} of piezas(g)) for (const [k,regexp] of [...Object.entries(metas),...Object.entries(propios)]) {
    const valor = regexp.exec(texto)?.[1]?.trim();
    if (!valor || vistos.has(k)) continue;
    let destino = 'proceso.'+k;
    if (k in propios) { m.proceso.metadatos_rubro[k] = valor.slice(0,240); destino = 'proceso.metadatos_rubro.'+k; }
    else if (k === 'plazo_total') {
      const p = plazo(valor);
      if (p.valor === null) continue;
      m.proceso[k] = p;
      destino += '.valor';
      if (p.unidad) evidencia(m,'proceso.plazo_total.unidad',ubicacion(doc,b,fila,null,valor));
    } else if (k === 'nivel_acceso' || k === 'tipo_inicio') {
      const opcion = norm(valor).replaceAll(' ','_');
      if (!(k === 'nivel_acceso' ? ['publico','interno','reservado','secreto'] : ['de_oficio','a_peticion','evento','programado']).includes(opcion)) continue;
      m.proceso[k] = opcion;
    } else if (k === 'datos_sensibles') {
      const bul = binario(valor);
      if (bul === null) continue;
      m.proceso[k] = bul;
    } else if (['normativa','entradas','salidas'].includes(k)) m.proceso[k] = valor.split(/\s*;\s*/).map(x=>x.slice(0,240));
    else m.proceso[k] = valor;
    evidencia(m,destino,ubicacion(doc,b,fila,null,valor));
    vistos.add(k);
  }
}
function mapearPasos(doc,g,m) {
  const vistos = new Set(), salidas = new Map();
  for (const t of g.tablas) for (const {celdas,numero} of t.filas) {
    const num = /^\s*(\d{1,4})(?:[.)]|\s|$)/.exec(celdas[t.columna.n] || '');
    const actividad = celdas[t.columna.actividad];
    if (!num || !actividad || vistos.size >= 200 || !Number(num[1]) || vistos.has(Number(num[1]))) continue;
    const n = Number(num[1]), p = nuevoPaso(n), j = m.pasos.length;
    vistos.add(n);
    for (const [k,i] of Object.entries(t.columna)) {
      const raw = celdas[i];
      if (!raw || /^\s*[-–—]+\s*$/.test(raw)) continue;
      const ref = ubicacion(doc,t.b,numero,i+1,raw);
      if (k === 'n') evidencia(m,`pasos.${j}.n`,ref);
      else if (k === 'plazo') {
        p[k] = plazo(raw,t.encabezado[i]);
        for (const f of ['valor','unidad']) if (p[k][f] !== null) evidencia(m,`pasos.${j}.plazo.${f}`,ref);
      } else if (k === 'dato_sensible') {
        p[k] = binario(raw);
        if (p[k] !== null) evidencia(m,`pasos.${j}.${k}`,ref);
      } else if (k === 'siguiente') salidas.set(p.id,{ raw,ref,i:j });
      else { p[k] = raw; evidencia(m,`pasos.${j}.${k}`,ref); }
    }
    if (p.condicion) p.tipo = 'decision';
    m.pasos.push(p);
  }
  const ids = new Set(m.pasos.map(p=>p.id));
  m.pasos.forEach((p,i) => {
    const salida = salidas.get(p.id);
    if (salida) {
      p.siguiente = [...new Set((salida.raw.match(/\d+/g)||[]).map(x=>'p'+Number(x)).filter(x=>ids.has(x)))];
      if (p.siguiente.length) evidencia(m,`pasos.${i}.siguiente`,salida.ref);
    } else if (i+1 < m.pasos.length) p.siguiente = [m.pasos[i+1].id];
  });
}
function normalizarDerivados(m) {
  m.roles = [...new Set(m.pasos.map(p=>p.responsable).filter(x=>x && x!==PENDIENTE))].map(nombre=>({nombre:nombre.slice(0,240),tipo:'unidad'}));
  m.documentos = m.pasos.filter(p=>p.documento_registro && p.documento_registro!==PENDIENTE)
    .map(p=>({nombre:p.documento_registro.slice(0,240),tipo:'Registro',paso_origen:p.id}));
}
function candidatos(doc, adicionales = {}) {
  return segmentar(doc,adicionales).slice(0,40).map((g,i) => {
    const m = nuevoModelo(doc.nombre,g.tablas[0]?.b.ubicacion || g.bloques[0]?.ubicacion || '');
    if (g.rotulo) {
      m.proceso.nombre = g.rotulo.texto;
      evidencia(m,'proceso.nombre',ubicacion(doc,g.rotulo.bloque,g.rotulo.fila,null,g.rotulo.texto));
    }
    const pistas = [m.proceso.nombre,doc.nombre,...piezas(g).slice(0,20).map(x=>x.texto)].join(' ');
    const inferido = reglaRubro(norm(pistas));
    const tipo = g.tablas.length ? 'FP' : /\bpoev\b/.test(norm(pistas)) ? 'POEV' : /\bpoe\b/.test(norm(pistas)) ? 'POE' : null;
    if (inferido) m.proceso.rubro = inferido;
    mapearMetadatos(doc,g,m);
    mapearPasos(doc,g,m);
    normalizarDerivados(m);
    return { indice:i,tipo,rubro:inferido,confianza:g.tablas.length && (inferido || g.rotulo) ? 0.95 : g.rotulo ? 0.65 : 0.25,
      bloques:g.bloques.map(b=>b.index),estructurado:g.tablas.length > 0,modelo:finalizar(m) };
  });
}
function indicadores(m) {
  const suma = {};
  let desconocidos = 0;
  for (const p of m.pasos) {
    const {valor,unidad} = p.plazo;
    if (valor === null || !unidad) { desconocidos++; continue; }
    suma[unidad] = (suma[unidad] || 0) + valor;
  }
  const declarado = m.proceso.plazo_total;
  const total = desconocidos === 0 && Object.keys(suma).length === 1 ? suma[declarado.unidad] ?? null : null;
  return {
    suma, declarado, desconocidos, pasos:m.pasos.length, responsables:m.roles.length, documentos:m.documentos.length,
    discrepancia: total !== null && declarado.valor !== null && Math.abs(total-declarado.valor) > 0.00001
      ? {calculado:total,declarado:declarado.valor,unidad:declarado.unidad} : null
  };
}
module.exports = { candidatos, indicadores, plazo, norm, normalizarDerivados };
