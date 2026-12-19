// Modelado de un documento: criterio y riesgo por paso, revisión del modelo y el dibujo BPMN horizontal de la app.
// Carga public/flujos.js con un navegador mínimo simulado, igual que bpmn.test.js.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function cargar(datos = {}) {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const APP = {
    S: () => ({ productos: {} }), etapas: () => datos.etapas || [], activos: () => [], productos: () => [], qf: () => [],
    G: () => ({ inicioFlujo: 'Recepción', finFlujo: 'Producto listo', empresa: 'Planta', area: 'Producción' }),
    fieldShow: (f, v) => v, PC: '[POR COMPLETAR]', CT: '[CONTRADICCIÓN]', fmtD: d => d, today: () => '2026-12-15', toast: () => {}
  };
  const ctx = { window: { APP, escapeHTML: esc, Bpmn: require('../public/bpmn') }, document: { addEventListener() {} } };
  vm.createContext(ctx);
  vm.runInContext('var window=this.window,document=this.document;' + fs.readFileSync(path.join(__dirname, '../public/flujos.js'), 'utf8'), ctx);
  return ctx.window.FLOW;
}

// documento completo: cada paso con verbo, punto clave y foto; ★ con criterio y qué hacer; ⚠ con su riesgo
const completo = () => ({
  codigo: 'POEV-COR-001', titulo: 'Corte de la cuajada', estado: 'Borrador',
  pasos: [
    { accion: 'Verificar la leche a 32 °C', punto: 'Termómetro de la tina y de mano', sim: '★', control: '31–33 °C', riesgo: '', sino: 'Ajustar el vapor; si sigue fuera, avisar al jefe de turno', foto: 'f1' },
    { accion: 'Agregar el cuajo', punto: 'Diluido en agua fría', sim: '⚠', control: '', riesgo: 'Cuajo irritante: usar guantes', foto: 'f2' },
    { accion: 'Cortar la cuajada', punto: 'Lira vertical y luego horizontal', sim: '★✋', control: 'Cubos de 1 cm', riesgo: '', sino: 'Detener y avisar al supervisor', vuelve: 'fin', foto: 'f3' }
  ],
  parametros: [{ param: 'Temperatura', critico: true, objetivo: '32 °C', rango: '31–33 °C', accion: 'Ajustar el vapor' }],
  registros: [{ reg: 'Planilla R-02' }]
});

test('criterio ★ y riesgo ⚠ por separado, y los documentos antiguos con un solo campo se leen bien', () => {
  const F = cargar();
  // antes había un solo «control»: en un paso solo ⚠ era el riesgo; con ★ era el criterio
  assert.deepEqual({ ...F.partes({ sim: '⚠', control: 'Vapor: guantes' }) }, { crit: '', riesgo: 'Vapor: guantes' });
  assert.deepEqual({ ...F.partes({ sim: '★⚠', control: 'pH 6,5' }) }, { crit: 'pH 6,5', riesgo: '' });
  assert.deepEqual({ ...F.partes({ sim: '★⚠', control: 'pH 6,5', riesgo: 'Ácido' }) }, { crit: 'pH 6,5', riesgo: 'Ácido' });
  assert.deepEqual({ ...F.partes({}) }, { crit: '', riesgo: '' });
  // el diagrama pregunta por el criterio y lleva el riesgo en la documentación del BPMN
  const m = F.docModel(completo());
  assert.ok(m.nodes.some(n => n.shape === 'dec' && n.label === '¿Cumple? 31–33 °C'));
  assert.match(F.bpmn(m), /⚠ Riesgo \/ seguridad: Cuajo irritante: usar guantes/);
});

test('un documento completo pasa la revisión del modelo sin observaciones', () => {
  const F = cargar();
  assert.deepEqual([...F.revisar(completo(), { maxPasos: 12, maxPalabras: 15 })], []);
});

test('la revisión del modelo dice qué falta en cada paso y lo ordena por gravedad', () => {
  const F = cargar(), p = completo();
  p.pasos[0].control = '';                       // ★ sin criterio
  p.pasos[0].sino = '';                          // ★ sin qué hacer si no cumple
  p.pasos[1].riesgo = '';                        // ⚠ sin riesgo
  p.pasos[2].sino = 'Detener el corte';          // detiene sin decir a quién avisar
  p.pasos.push({ accion: 'Moldear aproximadamente 10 minutos', punto: 'Moldes limpios', sino: 'Volver a moldear', vuelve: '9', foto: 'f4' });
  p.pasos.push({ accion: '', punto: '' });
  p.parametros[0].accion = '';
  p.registros = [];
  const R = F.revisar(p, { maxPasos: 12, maxPalabras: 15 }), de = (paso, k) => R.find(x => x.paso === paso && x.k === k);
  assert.equal(de(0, 'control').n, 'error');
  assert.equal(de(4, 'accion').n, 'error');
  assert.equal(de(0, 'sino').n, 'aviso');
  assert.equal(de(1, 'riesgo').n, 'aviso');
  assert.equal(de(2, 'sino').n, 'aviso');
  assert.match(de(3, 'vuelve').t, /paso 9/);
  assert.match(de(3, 'punto').t, /aproximadamente/);
  assert.ok(R.some(x => x.paso === null && x.k === 'parametros' && /sin acción/.test(x.t)));
  assert.ok(R.some(x => x.k === 'registros' && x.n === 'sug'));
  assert.ok(R.some(x => x.k === 'foto' && /paso 5/i.test(x.t)));
  // primero lo que falta, luego lo que hay que revisar y al final las sugerencias
  const orden = { error: 0, aviso: 1, sug: 2 };
  assert.deepEqual(R.map(x => orden[x.n]), R.map(x => orden[x.n]).sort((a, b) => a - b));
  // sin pasos no hay diagrama
  assert.equal(F.revisar({ pasos: [] })[0].n, 'error');
});

test('el diagrama horizontal BPMN de la app es un SVG válido, con cada paso clicable y su detalle', () => {
  const F = cargar({ etapas: [{ id: 'REC', nombre: 'Recepción', lev: 'Validado' }, { id: 'LIM', nombre: 'Limpieza', tipo: 'apoyo' }] });
  const m = F.docModel(completo()), svg = F.bpmnSVG(m);
  assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 \d+ \d+"/);
  assert.doesNotMatch(svg, /NaN|undefined|Infinity/);
  const pila = [];
  for (const t of svg.matchAll(/<(\/?)([\w:]+)[^>]*?(\/?)>/g)) {
    if (t[3]) continue;
    if (t[1]) assert.equal(pila.pop(), t[2]); else pila.push(t[2]);
  }
  assert.deepEqual(pila, []);
  // la misma escena que el archivo BPMN: una compuerta con su X por cada decisión
  const gws = (F.bpmn(m).match(/<bpmn:exclusiveGateway /g) || []).length;
  assert.equal((svg.match(/stroke-width="3" stroke-linecap="round"/g) || []).length, gws);
  for (const i of [0, 1, 2]) assert.match(svg, new RegExp(`data-paso="${i}"`));
  assert.match(svg, /<title>Paso 1: Verificar la leche a 32 °C\n[^<]*★ Cómo se sabe que cumple: 31–33 °C/);
  assert.match(svg, /SIMBOLOGÍA BPMN/);
  // el mapa general dibuja los procesos de apoyo en su propia piscina, con su nombre
  const mapa = F.bpmnSVG(F.mapaModel());
  assert.match(mapa, /Procesos de apoyo/);
  assert.match(mapa, />LIM · Limpieza</);
});
