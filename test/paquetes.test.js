/* Contrato de los paquetes de rubro (paquetes/*.json) y matriz por rubro.
   Un paquete nuevo o editado tiene que cumplir esto para entrar: así lo propio de cada rubro vive en su paquete y el código
   no vuelve a suponer quesería ni Chile. Los documentos de test/fixtures/rubros son ficticios. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const P = require('../lib/multirubro/paquetes');
const V = require('../public/vocab');
const AS = require('../public/asistencia');
const { interpretar } = require('../lib/multirubro/lectura');
const { candidatos } = require('../lib/multirubro/interpretar');
const { dto, word, pdf } = require('../lib/multirubro/exportar');

const archivos = fs.readdirSync(path.join(__dirname, '..', 'paquetes')).filter(f => f.endsWith('.json'));
const crudos = archivos.map(f => JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'paquetes', f), 'utf8')));
const paquetes = P.publicos().map(x => P.paquete(x.id));
const repetidos = a => a.filter((x, i) => a.indexOf(x) !== i);
const simple = s => String(s).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

test('contrato: cada archivo carga y trae lo que el sistema ya no supone', () => {
  assert.equal(paquetes.length, new Set(crudos.map(p => p.id)).size, 'cada paquete del directorio se carga');
  for (const p of crudos) for (const k of ['vocabulario', 'politica', 'menu', 'terminos'])
    assert.ok(k in p, `${p.id}: falta «${k}» (sin él valdría el valor por defecto, no lo que decide el rubro)`);
});

test('contrato: códigos únicos, obligatorias dentro de las secciones y etiqueta para cada sección', () => {
  for (const p of paquetes) {
    assert.deepEqual(repetidos(p.etapas.map(e => e.codigo)), [], p.id + ' etapas');
    assert.deepEqual(repetidos(p.productos.map(e => e.codigo)), [], p.id + ' productos');
    assert.deepEqual(repetidos(p.tipos.map(e => e.codigo)), [], p.id + ' tipos');
    for (const t of p.tipos) {
      assert.deepEqual(t.obligatorias.filter(o => !t.secciones.includes(o)), [], `${p.id}/${t.codigo}: obligatoria que no está en las secciones`);
      // ninguna sección sale impresa con su clave interna: o es un campo general o el paquete le da etiqueta en metadatos
      const d = dto({ tipo: t.codigo, estado: 'Borrador', version: 0, codigo: 'X', modelo: modeloVacio() }, 'Prueba', null, t, null, p.metadatos);
      d.secciones.forEach(([etiqueta], i) => assert.notEqual(etiqueta, t.secciones[i], `${p.id}/${t.codigo}: «${t.secciones[i]}» no tiene etiqueta`));
    }
  }
});

test('contrato: vocabulario, términos, menú y etapas de apoyo válidos', () => {
  for (const p of paquetes) {
    for (const k of Object.keys(p.vocabulario)) assert.ok(V.CLAVES.includes(k), `${p.id}: «${k}» no es una palabra del vocabulario`);
    for (const [k, v] of Object.entries(p.vocabulario)) assert.ok(v.trim() && v.length <= 80, `${p.id}: «${k}» vacío o largo`);
    const cfg = P.configRubro(p);
    assert.deepEqual(V.terminosDe(cfg), p.terminos, `${p.id}: algún término no pasa la validación del navegador`);
    assert.deepEqual(repetidos(p.terminos.magnitudes.map(m => m.clave)), [], p.id + ' magnitudes');
    for (const k of p.menu.ocultar) assert.ok(P.MENU_OCULTABLE.includes(k));
    for (const e of p.etapas) for (const c of e.claves || []) assert.equal(c, simple(c), `${p.id}/${e.codigo}: clave «${c}» con mayúsculas o tildes no se encontraría`);
    for (const c of cfg.apoyo) assert.ok(p.etapas.some(e => e.codigo === c));
  }
});

test('contrato: ninguna señal está en dos paquetes y cada paquete se reconoce por sus señales', () => {
  const de = new Map();
  for (const p of paquetes) for (const s of p.senales) de.set(s, [...(de.get(s) || []), p.id]);
  assert.deepEqual([...de].filter(([, v]) => v.length > 1), [], 'una señal compartida haría depender el rubro del orden de los archivos');
  for (const p of paquetes) for (const s of p.senales) assert.equal(P.reglaRubro(s), p.id, `«${s}» debería reconocer ${p.id}`);
});

/* matriz: un documento ficticio por rubro recorre importación → rubro → metadatos → vocabulario → exportación */
for (const p of paquetes) {
  test(`matriz ${p.id}: se reconoce, toma sus metadatos y exporta con sus etiquetas y palabras`, async () => {
    const archivo = path.join(__dirname, 'fixtures', 'rubros', p.id + '.csv');
    assert.ok(fs.existsSync(archivo), 'falta el documento de ejemplo del rubro: ' + archivo);
    // primera línea «# Título»: es el nombre del archivo que se sube; el resto, una tabla de pasos y los metadatos del rubro
    const [cabeza, ...resto] = fs.readFileSync(archivo, 'utf8').split('\n'), texto = resto.join('\n');
    const [c] = candidatos(await interpretar(cabeza.replace(/^#\s*/, '').replace(/\s*\(.*$/, '') + '.csv', Buffer.from(texto)));
    assert.equal(c.rubro, p.id);
    assert.ok(c.modelo.pasos.length >= 2, 'lee los pasos');
    const esperados = Object.entries(p.metadatos).filter(([, l]) => new RegExp('^' + l.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*:', 'im').test(texto));
    for (const [k] of esperados) assert.ok(c.modelo.proceso.metadatos_rubro[k] || c.modelo.proceso[k] != null, `${p.id}: no tomó «${k}»`);
    const tipo = p.tipos[0];
    const d = dto({ tipo: tipo.codigo, estado: 'Borrador', version: 0, codigo: 'MTZ-001', modelo: c.modelo }, 'Organización ficticia', null, tipo, null, p.metadatos);
    assert.ok((await word(d, {})).length > 1000);
    assert.equal((await pdf(d, {})).subarray(0, 4).toString(), '%PDF');
    V.fijar(P.configRubro(p));
    assert.equal(V.T('Equipos'), p.vocabulario.Equipos || V.BASE.Equipos);
    assert.ok(Array.isArray(AS.analizar([{ id: 'F-1', titulo: 'x', orig: 'autorizado', texto }]).sugerencias));
    V.fijar(null);
  });
}

function modeloVacio() {
  return { proceso: { nombre: 'X', objetivo: null, alcance: null, descripcion: null, normativa: [], entradas: [], salidas: [], unidad_responsable: null,
    nivel_acceso: null, disposicion_final: null, plazo_total: { valor: null, unidad: null }, metadatos_rubro: {} }, pasos: [], roles: [], documentos: [] };
}
