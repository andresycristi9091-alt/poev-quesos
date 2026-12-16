// Exportación de los diagramas a BPMN 2.0 (para abrirlos en Bizagi Modeler, Camunda o bpmn.io).
// Carga public/flujos.js con un navegador mínimo simulado: el motor no usa el DOM para armar el XML.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function cargar(datos = {}) {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const APP = {
    S: () => ({ quesos: {} }), etapas: () => datos.etapas || [], activos: () => datos.docs || [], quesos: () => [], qf: () => [],
    dl: datos.dl, toast: datos.toast || (() => {}),
    G: () => ({ inicioFlujo: 'Recepción', finFlujo: 'Producto listo', empresa: 'Planta', area: 'Producción' }),
    fieldShow: (f, v) => v, PC: '[POR COMPLETAR]', CT: '[CONTRADICCIÓN]', fmtD: d => d, today: () => '2026-12-15'
  };
  const ctx = { window: { APP, escapeHTML: esc, JSZip: datos.JSZip }, document: { addEventListener() {} } };
  vm.createContext(ctx);
  vm.runInContext('var window=this.window,document=this.document;' + fs.readFileSync(path.join(__dirname, '../public/flujos.js'), 'utf8'), ctx);
  return ctx.window.FLOW;
}

// atributos de cada elemento <prefijo:tag …> del XML
const elementos = (xml, tag) => [...xml.matchAll(new RegExp(`<${tag}\\b([^>]*?)/?>`, 'g'))]
  .map(m => Object.fromEntries([...m[1].matchAll(/([\w:-]+)="([^"]*)"/g)].map(a => [a[1], a[2]])));

function revisar(xml) {
  assert.match(xml, /^<\?xml version="1.0" encoding="UTF-8"\?>/);
  assert.doesNotMatch(xml, /NaN|undefined|Infinity/);
  // todo lo que se abre se cierra (XML bien formado, sin entidades sueltas)
  const pila = [];
  for (const m of xml.matchAll(/<(\/?)([\w:]+)[^>]*?(\/?)>/g)) {
    if (m[3]) continue;
    if (m[1]) assert.equal(pila.pop(), m[2]); else pila.push(m[2]);
  }
  assert.deepEqual(pila, []);
  assert.doesNotMatch(xml.replace(/&(amp|lt|gt|quot|#\d+);/g, ''), /&/);
  // cada flujo une elementos que existen y cada elemento tiene su dibujo
  const ids = new Set([...xml.matchAll(/ id="([^"]+)"/g)].map(m => m[1]));
  for (const f of elementos(xml, 'bpmn:sequenceFlow')) { assert.ok(ids.has(f.sourceRef)); assert.ok(ids.has(f.targetRef)); }
  const dibujados = new Set(elementos(xml, 'bpmndi:BPMN(?:Shape|Edge)').map(s => s.bpmnElement));
  const tags = 'startEvent|endEvent|intermediateCatchEvent|exclusiveGateway|task|subProcess|sequenceFlow|textAnnotation|association|participant';
  for (const e of elementos(xml, `bpmn:(?:${tags})`)) assert.ok(dibujados.has(e.id), 'sin dibujo: ' + e.id);
  // nada entra a un inicio ni sale de un fin
  const inicios = new Set(elementos(xml, 'bpmn:startEvent').map(e => e.id));
  const fines = new Set(elementos(xml, 'bpmn:endEvent').map(e => e.id));
  for (const f of elementos(xml, 'bpmn:sequenceFlow')) { assert.ok(!inicios.has(f.targetRef)); assert.ok(!fines.has(f.sourceRef)); }
  return xml;
}

test('el diagrama de un documento sale como BPMN con piscina, compuerta y respuestas', () => {
  const F = cargar();
  const doc = {
    codigo: 'POEV-COR-001', titulo: 'Corte & cocción <cuajada>', version: 0,
    epp: [{ item: 'Cofia y mascarilla', obl: 1 }],
    pasos: [{ accion: 'Cortar', sim: '⚠' }, { accion: 'Agitar', sim: '★', control: 'pH 6,5' }, { accion: 'Cocer' }]
  };
  const xml = revisar(F.bpmn(F.docModel(doc)));
  assert.equal(elementos(xml, 'bpmn:participant').length, 1);
  assert.equal(elementos(xml, 'bpmn:participant')[0].name, 'POEV-COR-001 · Corte &amp; cocción &lt;cuajada&gt;');
  assert.equal(elementos(xml, 'bpmn:startEvent').length, 1);
  assert.equal(elementos(xml, 'bpmn:endEvent').length, 1);
  assert.deepEqual(elementos(xml, 'bpmn:exclusiveGateway').map(g => g.name), ['¿Cumple? pH 6,5']);
  assert.deepEqual(elementos(xml, 'bpmn:sequenceFlow').map(f => f.name).filter(Boolean).sort(), ['No', 'Sí']);
  assert.deepEqual(elementos(xml, 'bpmn:task').map(t => t.name), ['1. Cortar', '2. Agitar', 'No cumple: Detener, corregir y avisar al supervisor; registrar la desviación', '3. Cocer']);
  // las condiciones previas no son una actividad: van como anotación del inicio
  assert.match(xml, /<bpmn:text>Antes de partir: EPP: Cofia y mascarilla<\/bpmn:text>/);
  assert.equal(elementos(xml, 'bpmn:association')[0].sourceRef, elementos(xml, 'bpmn:startEvent')[0].id);
  // el detalle del paso queda en su documentación
  assert.match(xml, /★ Punto crítico/);
  assert.match(xml, /⚠ Riesgo \/ seguridad/);
});

test('si un paso no resulta, el flujo sigue a donde se indicó', () => {
  const F = cargar();
  const doc = {
    codigo: 'POEV-COR-002', titulo: 'Cuajado',
    pasos: [
      { accion: 'Llenar' },
      { accion: 'Calentar', sino: 'Revisar vapor', vuelve: 'sigue' },
      { accion: 'Medir pH', sim: '★', control: 'pH 6,5' },
      { accion: 'Cuajar', sim: '⚠', sino: 'Avisar al jefe de turno', vuelve: 'fin' },
      { accion: 'Cortar', sim: '★✋', sino: 'Recortar', vuelve: '2' },
      { accion: 'Agitar', sino: 'Moldeo manual', vuelve: '7' },
      { accion: 'Moldear', sino: 'Repetir', vuelve: '99' }
    ]
  };
  const xml = revisar(F.bpmn(F.docModel(doc)));
  // un paso sin señal ni «si no resulta» no lleva decisión; los demás sí
  assert.deepEqual(elementos(xml, 'bpmn:exclusiveGateway').map(g => g.name), [
    '¿Resultó bien?', '¿Cumple? pH 6,5', '¿Resultó bien?', '¿Cumple? criterio del punto crítico', '¿Resultó bien?', '¿Resultó bien?'
  ]);
  assert.deepEqual(elementos(xml, 'bpmn:endEvent').map(e => e.name).sort(), ['Fin', 'Proceso detenido']);
  const nombre = Object.fromEntries([...elementos(xml, 'bpmn:task'), ...elementos(xml, 'bpmn:endEvent')].map(t => [t.id, t.name]));
  const destinoDe = rama => {
    const id = Object.keys(nombre).find(k => nombre[k] === rama);
    assert.ok(id, 'falta la rama ' + rama);
    return elementos(xml, 'bpmn:sequenceFlow').filter(f => f.sourceRef === id).map(f => nombre[f.targetRef]);
  };
  assert.deepEqual(destinoDe('No resulta: Revisar vapor'), ['3. Medir pH']);
  assert.deepEqual(destinoDe('No cumple: Detener, corregir y avisar al supervisor; registrar la desviación'), ['3. Medir pH']);
  assert.deepEqual(destinoDe('No resulta: Avisar al jefe de turno'), ['Proceso detenido']);
  assert.deepEqual(destinoDe('No cumple: Recortar'), ['2. Calentar']);
  assert.deepEqual(destinoDe('No resulta: Moldeo manual'), ['7. Moldear']);
  assert.deepEqual(destinoDe('No resulta: Repetir'), ['7. Moldear']); // paso 99 no existe: repite el paso
  // el diagrama dibujado dice a dónde sigue cada rama
  const svg = F.docSVG(doc);
  assert.match(svg, /Luego: volver al paso 2/);
  assert.match(svg, /Luego: detener el proceso/);
  assert.match(svg, /Proceso detenido/);
  // el mismo texto que ven el editor, el documento y la capacitación
  const t = (vuelve, i) => F.destino({ vuelve }, i, 7).t;
  assert.equal(t('', 2), 'Repetir este paso');
  assert.equal(t('sigue', 1), 'Seguir con el paso 3');
  assert.equal(t('sigue', 6), 'Seguir hasta el cierre');
  assert.equal(t('2', 4), 'Volver al paso 2');
  assert.equal(t('7', 5), 'Saltar al paso 7');
  assert.equal(t('5', 4), 'Repetir este paso');
  assert.equal(t('0', 4), 'Repetir este paso');
  assert.equal(t('fin', 3), 'Detener el proceso');
});

test('cada flujo de la plataforma y cada etapa generan un BPMN válido', () => {
  const etapa = {
    id: 'REC', nombre: 'Recepción', entradas: 'Leche', salidas: 'Leche apta',
    actividades: [
      { desc: 'Tomar muestra' }, { desc: '¿Apta?', tipo: 'dec', no: 'Rechazar' },
      { desc: 'Medir', tipo: 'insp' }, { desc: '¿Bajo 4 °C?', tipo: 'dec', vuelve: '3' }, { desc: 'Reposo', tipo: 'wait' }
    ]
  };
  const F = cargar({ etapas: [etapa, { id: 'LIM', nombre: 'Limpieza', tipo: 'apoyo' }] });
  const xe = revisar(F.bpmn(F.etapaModel(etapa)));
  assert.equal(elementos(xe, 'bpmn:intermediateCatchEvent').length, 1);
  assert.match(xe, /<bpmn:timerEventDefinition /);
  assert.match(xe, /<bpmn:text>Entradas: Leche<\/bpmn:text>/);
  assert.match(xe, /<bpmn:text>Salidas: Leche apta<\/bpmn:text>/);
  // el mapa general lleva los procesos de apoyo en su propia piscina
  const xm = revisar(F.bpmn(F.mapaModel()));
  assert.deepEqual(elementos(xm, 'bpmn:participant').map(p => p.name), ['Mapa general del proceso productivo', 'Procesos de apoyo (transversales)']);
  for (const g of F.gestion()) revisar(F.bpmn(g.m()));
});

test('un inicio al que vuelve el flujo se convierte en tarea con su propio evento de inicio', () => {
  const F = cargar();
  const lev = F.gestion().find(g => g.id === 'lev');
  const xml = revisar(F.bpmn(lev.m()));
  assert.ok(elementos(xml, 'bpmn:task').some(t => t.name === 'Elegir una etapa a levantar'));
  assert.deepEqual(elementos(xml, 'bpmn:startEvent').map(e => e.name), ['Inicio']);
});

test('el paquete de diagramas es un ZIP con el HTML para imprimir y un BPMN por diagrama', async () => {
  const JSZip = require('../public/vendor/jszip-3.10.1.min.js');
  const guardados = [], avisos = [];
  const etapa = { id: 'REC', nombre: 'Recepción', lev: 'Validado', actividades: [{ desc: 'Tomar muestra' }, { desc: '¿Apta?', tipo: 'dec', no: 'Rechazar' }] };
  const docs = [{ codigo: 'POEV-COR-001', titulo: 'Corte', etapa: 'REC', pasos: [{ accion: 'Cortar', sim: '★' }] }, { codigo: 'POEV-SIN', titulo: 'Sin pasos', pasos: [] }];
  const F = cargar({ etapas: [etapa], docs, JSZip, dl: { save: async x => guardados.push(x) }, toast: m => avisos.push(m) });
  await F.paquete();
  assert.equal(guardados.length, 1);
  assert.equal(guardados[0].filename, 'Diagramas_de_flujo_FINAL_2026-12-15.zip');
  const zip = await JSZip.loadAsync(await guardados[0].data.arrayBuffer());
  const nombres = Object.keys(zip.files).filter(n => !zip.files[n].dir).sort();
  // mapa general, la etapa con actividades, el documento con pasos y los 3 flujos de gestión
  assert.deepEqual(nombres, [
    'BPMN/01_Mapa_general.bpmn', 'BPMN/02_Etapa_REC.bpmn', 'BPMN/03_POEV-COR-001_flujo.bpmn',
    'BPMN/04_Gestion_ciclo.bpmn', 'BPMN/05_Gestion_lev.bpmn', 'BPMN/06_Gestion_fuente.bpmn',
    'Diagramas_de_flujo_FINAL_2026-12-15.html', 'LEAME.txt'
  ]);
  for (const n of nombres.filter(n => n.endsWith('.bpmn'))) revisar(await zip.file(n).async('string'));
  const html = await zip.file('Diagramas_de_flujo_FINAL_2026-12-15.html').async('string');
  assert.match(html, /<h3>3\. POEV-COR-001 · Corte<\/h3>/);
  assert.match(html, /<a href="BPMN\/03_POEV-COR-001_flujo\.bpmn">/);
  assert.match(await zip.file('LEAME.txt').async('string'), /Importar > BPMN/);
  assert.deepEqual(avisos, []);
});

test('sin compresor ZIP el paquete sale igual, solo en HTML, y lo avisa', async () => {
  const guardados = [], avisos = [];
  const F = cargar({ dl: { save: async x => guardados.push(x) }, toast: m => avisos.push(m) });
  await F.paquete();
  assert.equal(guardados.length, 1);
  assert.match(guardados[0].filename, /\.html$/);
  assert.doesNotMatch(guardados[0].data, /BPMN\//);
  assert.match(avisos[0], /solo en HTML/);
});
