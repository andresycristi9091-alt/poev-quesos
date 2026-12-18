const test = require('node:test');
const assert = require('node:assert/strict');
const PA = require('../public/pasoapaso.js');
const { DEFAULT_SEC } = require('../public/secciones.js');
const R = require('../public/redaccion.js');

test('las 24 secciones estándar quedan cada una en una sola pantalla, en el orden de la plantilla', () => {
  const g = PA.agrupar(DEFAULT_SEC);
  const vistas = [...PA.PANTALLAS.map(p => p.id), 'solas'].flatMap(k => g[k].map(s => s.id));
  assert.equal(vistas.length, DEFAULT_SEC.length, 'ninguna sección se pierde ni se repite');
  assert.deepEqual(new Set(vistas), new Set(DEFAULT_SEC.map(s => s.id)));
  assert.deepEqual(g.describir.map(s => s.id), ['pasos']);
  assert.deepEqual(g.solas.map(s => s.id), ['portada', 'codigo', 'version', 'modificaciones'], 'lo que se genera solo no se pide');
  assert.deepEqual(g.revisar.map(s => s.id), ['aprobacion']);
  for (const k of Object.keys(g)) { const idx = g[k].map(s => DEFAULT_SEC.indexOf(s)); assert.deepEqual(idx, [...idx].sort((a, b) => a - b), 'orden de la plantilla en ' + k) }
  assert.equal(PA.total, 7);
});

test('una plantilla personalizada: sus secciones propias van a «Completar» y se marcan como propias', () => {
  const lista = [{ id: 'objetivo', t: '1. Objetivo' }, { id: 'pasos', t: '2. Pasos', tabla: 'pasos' }, { id: 'haccp', t: '3. Plan HACCP' }, { id: 'tabla-x', t: '4. Tabla propia', tabla: 'mitabla' }, { id: 'equipos', t: '5. Equipos', tabla: 'componentes' }];
  const g = PA.agrupar(lista);
  assert.deepEqual(g.completar.map(s => s.id), ['haccp', 'tabla-x']);
  assert.ok(PA.propia(lista[2]) && PA.propia(lista[3]) && !PA.propia(lista[0]));
  assert.deepEqual(g.preparar.map(s => s.id), ['equipos'], 'si el identificador es distinto, se ubica por su tabla');
});

test('sugerencias de redacción: verbo primero, largo, palabras vagas y forma, con razón y propuesta', () => {
  assert.deepEqual(R.sugerencias('Registrar el código del lote', { maxPalabras: 15 }), [], 'un buen ejemplo no recibe sugerencias');
  const a = R.sugerencias('Apertura de la válvula de entrada', {});
  assert.equal(a[0].regla, 'verbo'); assert.equal(a[0].propuesta, 'Abrir la válvula de entrada'); assert.match(a[0].razon, /infinitivo/);
  assert.equal(R.sugerencias('Verificación del pH', {})[0].propuesta, 'Verificar el pH');
  assert.equal(R.sugerencias('Revisando la temperatura', {})[0].propuesta, 'Revisar la temperatura');
  const l = R.sugerencias('Cargar la leche en la tina, para que el agitador la mezcle durante diez minutos sin parar y sin derramar', { maxPalabras: 15 }).find(x => x.regla === 'largo');
  assert.equal(l.propuesta, 'Cargar la leche en la tina'); assert.match(l.alPunto, /^para que el agitador/);
  const v = R.sugerencias('Limpiar bien la tina', {}).find(x => x.regla === 'vaga');
  assert.equal(v.propuesta, 'Limpiar la tina'); assert.match(v.razon, /no se puede comprobar/);
  assert.equal(R.sugerencias('Cerrar la llave.', {}).find(x => x.regla === 'punto').propuesta, 'Cerrar la llave');
  assert.equal(R.sugerencias('cerrar la llave', {}).find(x => x.regla === 'mayuscula').propuesta, 'Cerrar la llave');
  const s = R.sugerencias('El operador revisa la tina', {});
  assert.equal(s[0].regla, 'verbo'); assert.equal(s[0].propuesta, undefined, 'si no se puede proponer sin inventar, solo explica');
  assert.deepEqual(R.sugerencias('', {}), []);
});
