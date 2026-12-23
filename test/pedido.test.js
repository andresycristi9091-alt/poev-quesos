/* Pedido de insumos (public/pedido.js): lectura del programa en Excel, tinas, recetas, envases y Excel de salida.
   Datos ficticios. */
const test = require('node:test');
const assert = require('node:assert/strict');
const JSZip = require('../public/vendor/jszip-3.10.1.min.js');
const P = require('../public/pedido');
const { ficha } = require('./_ficha');

const CFG = {
  programa: { hoja: '^SEM', colCodigo: 'B', desde: 'E', hasta: 'L', celdaSemana: 'H2' }, litrosTina: 10000, sobrante: 0,
  productos: [{ cod: 'QDUR_1', nombre: 'Queso duro', kgTina: 1000 }, { cod: 'qbla_2', nombre: 'Queso blando', kgTina: 1400 }, { cod: 'FRESCO_9', nombre: 'Fresco', kgTina: 0 }],
  grupos: [{ id: 'CULT', nombre: 'Cultivo base', opciones: ['100', '101'], usar: '101' }],
  recetas: [{ prod: 'QDUR_1', insumo: '@CULT', cant: 2 }, { prod: 'QDUR_1', insumo: '200', cant: 2 }, { prod: 'QBLA_2', insumo: '@CULT', cant: 1 }, { prod: 'QBLA_2', insumo: '200', cant: 2 }, { prod: 'QBLA_2', insumo: '300', cant: 0.5 }],
  insumos: [
    { id: 'a', area: 'Queseria', sku: '100', desc: 'Cultivo A', um: 'und', tipo: 'receta' },
    { id: 'b', area: 'QUESERIA', sku: '101', desc: 'Cultivo B', um: 'UND', tipo: 'receta' },
    { id: 'c', area: 'QUESERIA', sku: '200', desc: 'Sal de calcio', um: 'KG', tipo: 'receta', envase: 25 },
    { id: 'd', area: 'QUESERIA', sku: '400', desc: 'Cuajo', um: 'BIDON', tipo: 'manual', manual: 1 },
    { id: 'e', area: 'OTRA', sku: '200', desc: 'Sal de calcio (otra área)', um: 'KG', tipo: 'receta', manual: 10 }
  ]
};
/* hoja del programa como la de la planta: código en B, días en E..L, semana en H2 */
const FILAS = [[], [null, 'PLANTA', 'PROGRAMA', null, null, null, null, 7], [], [null, 'ABC', 'fechas', null, 46000, 46001, 46002],
  [null, 'QDUR_1', 'Queso duro', null, 0, 3000, 4500, 0, 0, 0, 0, 0, 999], [null, 'QBLA_2 ', 'Queso blando', null, 1400, 1450, '', 0], [null, 'QBLA_2', 'repetido', null, 0, 0, 0, 0, 0, 0, 0, 100],
  [null, 'FRESCO_9', 'Fresco', null, 500], [null, 'NUEVO_7', 'No configurado', null, 0, 20], [null, 'TOTAL_KG', 'Total', null, 5000]];

test('pedido: limpiar la configuración', () => {
  const c = P.limpiarConfig(CFG);
  assert.equal(c.productos[1].cod, 'QBLA_2', 'códigos en mayúscula');
  assert.equal(c.grupos[0].usar, '101');
  assert.equal(P.limpiarConfig({ grupos: [{ id: 'g', opciones: ['1', '2'], usar: '9' }] }).grupos[0].usar, '1', 'opción inexistente: la primera');
  assert.equal(c.insumos[0].area, 'QUESERIA');
  assert.equal(c.insumos[0].envase, 1);
  assert.equal(c.insumos[3].manual, 1);
  assert.equal(c.insumos[0].manual, null);
  assert.deepEqual(P.limpiarConfig({ programa: { colCodigo: 'zz9', desde: 'c' } }).programa, { ...P.PROGRAMA_DEF, desde: 'C' });
  assert.ok(P.vacia(P.limpiarConfig(null)));
  assert.equal(P.limpiarConfig({ sobrante: 99 }).sobrante, 5);
});

test('pedido: leer el programa suma los días por código y encuentra la semana', () => {
  const p = P.leerPrograma(FILAS, P.limpiarConfig(CFG));
  assert.equal(p.semana, 7);
  assert.equal(p.kg.QDUR_1, 7500, 'la columna M queda fuera del rango E..L');
  assert.equal(p.kg.QBLA_2, 2950, 'filas repetidas se suman; el código se compara sin espacios');
  assert.deepEqual(p.dias.QBLA_2.slice(0, 3), [1400, 1450, 0]);
  assert.deepEqual(Object.keys(p.otros), ['NUEVO_7'], 'ni siglas, ni fechas, ni totales');
  assert.equal(P.colNum('AA'), 26); assert.equal(P.colLetra(26), 'AA'); assert.equal(P.colLetra(0), 'A');
});

test('pedido: tinas, recetas, grupos, envases y lo manual', () => {
  const prog = P.leerPrograma(FILAS, P.limpiarConfig(CFG));
  const r = P.calcular(prog, CFG);
  const t = Object.fromEntries(r.prods.map(p => [p.cod, p.tinas]));
  assert.deepEqual(t, { QDUR_1: 8, QBLA_2: 3, FRESCO_9: 0 }, '7500/1000 → 8; 2950/1400 → 3 (hacia arriba)');
  assert.equal(r.tinas, 11); assert.equal(r.litros, 110000);
  assert.deepEqual(r.sinReceta, ['Fresco']);
  const L = Object.fromEntries(r.lineas.map(l => [l.id, l]));
  assert.equal(L.a.cant, 0, 'la opción no elegida del grupo no se pide');
  assert.equal(L.b.cant, 8 * 2 + 3, 'el grupo usa el SKU elegido');
  assert.equal(L.c.neto, 8 * 2 + 3 * 2); assert.equal(L.c.cant, 25, '22 kg → un envase de 25');
  assert.deepEqual(L.c.det.map(d => [d.cod, d.tinas, d.cant]), [['QDUR_1', 8, 16], ['QBLA_2', 3, 6]]);
  assert.equal(L.d.cant, 1); assert.equal(L.d.origen, 'Manual');
  assert.equal(L.e.calculado, false, 'el mismo SKU en otra área no vuelve a sumar la receta');
  assert.equal(L.e.cant, 10);
  assert.deepEqual(r.sinLinea, ['300'], 'la receta pide un SKU que no está en la lista');
  const s = P.calcular(prog, { ...CFG, sobrante: 0.1 });
  assert.equal(s.lineas.find(l => l.id === 'b').cant, 21, '19 × 1,1 = 20,9 → 21');
  const aj = P.calcular(prog, CFG, { QDUR_1: 10 }, { d: 3, b: 5 });
  assert.equal(aj.prods[0].tinas, 10); assert.ok(aj.prods[0].ajustado);
  assert.equal(aj.lineas.find(l => l.id === 'c').neto, 26);
  assert.equal(aj.lineas.find(l => l.id === 'b').cant, 5); assert.equal(aj.lineas.find(l => l.id === 'b').origen, 'Ajuste manual');
  assert.equal(aj.lineas.find(l => l.id === 'd').cant, 3);
  assert.equal(P.calcular(null, CFG).tinas, 0, 'sin programa no se calcula nada');
});

test('pedido: historial acotado y sin duplicados', () => {
  const prog = P.leerPrograma(FILAS, P.limpiarConfig(CFG)), r = P.calcular(prog, CFG);
  const p = P.resumen(prog, r, 'ana', '2026-12-21T10:00:00.000Z');
  assert.equal(p.semana, '7'); assert.equal(p.lineas.length, CFG.insumos.length, 'la planilla lleva toda la lista'); assert.ok(P.pedidas(p).every(l => l.cant > 0)); assert.equal(P.pedidas(p).length, 4);
  let L = []; for (let i = 0; i < 45; i++) L = P.agregarPedido(L, { ...p, semana: String(i), id: 'P' + i });
  assert.equal(L.length, P.MAX_PEDIDOS); assert.equal(L[0].id, 'P44');
  assert.equal(P.agregarPedido(L, { ...p, semana: '44', id: 'P44' }).length, P.MAX_PEDIDOS);
  // generar otra vez la misma semana actualiza su pedido; si ya se recibió, se conserva
  const M = P.agregarPedido([{ ...p, id: 'A', tinas: 5 }], { ...p, id: 'B' }); assert.deepEqual(M.map(x => [x.id, x.tinas]), [['A', 11]]);
  assert.equal(P.agregarPedido([{ ...p, id: 'A', tinas: 5, recibido: { ts: 'x' } }], { ...p, id: 'B' })[0].tinas, 5);
  assert.equal(P.agregarPedido([{ ...p, id: 'A', tinas: 5 }], { ...p, id: 'B' }, { 'A:consumido': 'x' })[0].tinas, 5);
  assert.equal(P.agregarPedido([{ ...p, id: 'A', anio: 2025 }], { ...p, id: 'B', anio: 2026 }).length, 2, 'la misma semana de otro año es otro pedido');
});

async function libro(hojas) {
  const z = await JSZip.loadAsync(await P.aXlsx(JSZip, hojas));
  return P.abrirLibro(z);
}
test('pedido: el Excel que se escribe se vuelve a leer igual', async () => {
  const L = await libro([{ nombre: 'SEMANA 7', filas: FILAS }, { nombre: 'Otra <&>', filas: [['á "ñ"', 1.5, true]] }]);
  assert.deepEqual(L.hojas.map(h => h.nombre), ['SEMANA 7', 'Otra <&>']);
  const f = await L.hoja('SEMANA 7');
  assert.equal(f[4][1], 'QDUR_1'); assert.equal(f[4][6], 4500); assert.equal(f[1][7], 7);
  assert.deepEqual((await L.hoja('Otra <&>'))[0].slice(0, 2), ['á "ñ"', 1.5]);
  assert.deepEqual(P.hojasSemana(L.hojas, '^SEM'), ['SEMANA 7']);
  await assert.rejects(L.hoja('No existe'));
});

test('pedido: lee cadenas compartidas, hojas ocultas y valores de fórmulas', async () => {
  const z = new JSZip();
  z.file('xl/workbook.xml', '<workbook xmlns:r="r"><sheets><sheet name="proyeccion" sheetId="1" state="hidden" r:id="rId1"/><sheet name="SEMANA 9" sheetId="2" r:id="rId2"/></sheets></workbook>');
  z.file('xl/_rels/workbook.xml.rels', '<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Target="/xl/worksheets/sheet2.xml"/></Relationships>');
  z.file('xl/sharedStrings.xml', '<sst><si><t>QDUR_1</t></si><si><r><t>Queso </t></r><r><t xml:space="preserve">duro</t></r><rPh><t>x</t></rPh></si></sst>');
  z.file('xl/worksheets/sheet1.xml', '<worksheet><sheetData/></worksheet>');
  z.file('xl/worksheets/sheet2.xml', '<worksheet><sheetData><row r="2"><c r="H2"><v>9</v></c></row><row r="5"><c r="B5" t="s"><v>0</v></c><c r="C5" t="s"><v>1</v></c><c r="E5"><f>1000+500</f><v>1500</v></c><c r="F5" t="e"><v>#REF!</v></c><c r="G5" s="3"/><c r="I5" t="str"><f>A1</f><v>a&amp;b</v></c></row></sheetData></worksheet>');
  const L = await P.abrirLibro(z);
  assert.deepEqual(L.hojas, [{ nombre: 'proyeccion', oculta: true }, { nombre: 'SEMANA 9', oculta: false }]);
  assert.deepEqual(P.hojasSemana(L.hojas, '^XX'), ['SEMANA 9'], 'sin coincidencia: las visibles');
  const f = await L.hoja('SEMANA 9');
  assert.deepEqual([f[4][1], f[4][2], f[4][4], f[4][5], f[4][8]], ['QDUR_1', 'Queso duro', 1500, undefined, 'a&b']);
  const p = P.leerPrograma(f, P.limpiarConfig(CFG));
  assert.equal(p.semana, 9); assert.equal(p.kg.QDUR_1, 1500);
  await assert.rejects(P.abrirLibro(new JSZip()), /no es un Excel/);
});

test('pedido: hojas del Excel de salida', () => {
  const prog = P.leerPrograma(FILAS, P.limpiarConfig(CFG)), p = P.resumen(prog, P.calcular(prog, CFG), 'ana', '2026-12-21T10:00:00.000Z');
  const H = P.hojasPedido(p, 'Planta Demo');
  assert.deepEqual(H.map(h => h.nombre), ['semanal', 'Produccion', 'Desglose']);
  const v = H[0].filas.map(f => Array.from(f || [], x => (x && typeof x === 'object' ? x.v : x) ?? ''));
  assert.deepEqual(v[8].slice(1), ['SEMANA', 7, 'Total de Tinas', 11, 110000], 'semana y totales en la fila 9, como la planilla de la planta');
  assert.deepEqual(v[3].slice(3), ['Queso duro', 8]); assert.deepEqual(v[4].slice(3), ['Queso blando', 3]);
  assert.deepEqual(v[10].slice(1), ['AREA', 'ITEM', 'DESCRIPCION', 'Cantidad', 'U.M.']);
  assert.deepEqual(v.slice(11).map(f => [f[1], f[3], f[4], f[5]]), [['QUESERIA', '100 Cultivo A', 0, 'UND'], ['', '101 Cultivo B', 19, 'UND'], ['', '200 Sal de calcio', 25, 'KG'], ['', '400 Cuajo', 1, 'BIDON'], ['OTRA', '200 Sal de calcio (otra área)', 10, 'KG']]);
  assert.deepEqual(H[2].filas.filter(f => f[0] === '200').map(f => [f[2], f[4]]), [['Queso duro', 16], ['Queso blando', 6], ['PEDIDO', 25], ['QUEDARÁ', 3], ['PEDIDO', 10]], 'consumo exacto y lo que se pide');
});

test('pedido: la planilla con logo y decimales es un Excel válido', async () => {
  const prog = P.leerPrograma(FILAS, P.limpiarConfig(CFG)), c = { ...CFG, recetas: [...CFG.recetas, { prod: 'QDUR_1', insumo: '500', cant: 0.013 }], insumos: [...CFG.insumos, { id: 'f', area: 'QUESERIA', sku: '500', desc: 'Colorante', um: 'LITRO', tipo: 'receta', envase: 0 }] };
  const r = P.calcular(prog, c); assert.equal(r.lineas.find(l => l.id === 'f').cant, 0.104, 'envase 0: la cantidad exacta de la formulación, sin redondear');
  const z = await JSZip.loadAsync(await P.aXlsx(JSZip, P.hojasPedido(P.resumen(prog, r, 'ana', '2026-12-21T10:00:00.000Z'), 'Planta', { png: new Uint8Array([137, 80, 78, 71]), w: 400, h: 200 })));
  assert.ok(z.file('xl/media/image1.png')); assert.match(await z.file('xl/worksheets/sheet1.xml').async('string'), /<drawing r:id="rId1"\/>/);
  assert.equal(z.file('xl/drawings/drawing2.xml'), null);
  const f = await (await P.abrirLibro(z)).hoja('semanal');
  assert.equal(f[8][2], 7); assert.equal(f[16][4], 0.104);
});

test('pedido: la semana sale del nombre de la hoja', () => {
  const n = s => { const x = P.semanaDeHoja(s); return x && [x.n, x.nota] };
  assert.deepEqual(['SEMANA 52', 'SEMANA 43 ', 'SEMANA 37 M', 'SEMA 27 (2)', 'SEM4', 'SEM 05', 'SEMANA 34  MD'].map(n), [[52, ''], [43, ''], [37, 'M'], [27, '(2)'], [4, ''], [5, ''], [34, 'MD']]);
  assert.deepEqual(['Hoja', 'SEMANA', 'SEMANA 60', 'SEMANA 2026'].map(n), [null, null, null, null]);
  const p = P.leerPrograma(FILAS, P.limpiarConfig(CFG), 'SEMANA 8');
  assert.deepEqual([p.semana, p.enCelda], [8, 7], 'manda el nombre; la celda queda para avisar');
  assert.equal(P.leerPrograma(FILAS, P.limpiarConfig(CFG), 'Hoja').semana, 7, 'sin número en el nombre: la celda');
});

test('pedido: semanas para elegir, con copias, versiones y semanas sin producción', () => {
  const c = P.limpiarConfig(CFG), otra = FILAS.map(f => f && f.slice()); otra[4] = [null, 'QDUR_1', 'x', null, 1000];
  const S = P.semanas([['SEMANA 9', FILAS], ['SEMANA 8', FILAS], ['SEMANA 7 M', otra], ['SEMANA 7', FILAS], ['SEMANA 6', [[], []]]].map(([h, f]) => P.leerPrograma(f, c, h)), c);
  assert.deepEqual(S.map(x => x.semana), [9, 8, 7, 7, 6]);
  assert.deepEqual(S[0].igualA, [8, 7]); assert.deepEqual(S[2].igualA, []); assert.equal(S[2].versiones, 2); assert.equal(S[2].nota, 'M');
  assert.equal(S[0].tinas, 11); assert.equal(S[0].kg, 10450, 'solo los kilos de lo que tiene receta');
  assert.ok(S[4].vacia); assert.deepEqual(S[4].igualA, []);
});

test('pedido: el aseo no se pide y lo fijo depende de lo que se produce', () => {
  const prog = P.leerPrograma(FILAS, P.limpiarConfig(CFG));
  const c = { ...CFG, insumos: [{ id: 'x', area: 'aseo', sku: '200', desc: 'Detergente', um: 'BIDON', tipo: 'manual', manual: 5 }, ...CFG.insumos, { id: 'y', area: 'QUESERIA', desc: 'Solo duro', tipo: 'manual', manual: 2, solo: 'qdur_1, OTRO_1' }, { id: 'z', area: 'QUESERIA', desc: 'Solo otro', tipo: 'manual', manual: 2, solo: 'OTRO_1' }] };
  const L = Object.fromEntries(P.calcular(prog, c).lineas.map(l => [l.id, l]));
  assert.equal(L.x, undefined); assert.equal(L.c.cant, 25);
  assert.equal(L.y.cant, 2); assert.equal(L.z.cant, 0); assert.ok(L.z.fuera);
  assert.equal(P.calcular(prog, c, {}, { z: 4 }).lineas.find(l => l.id === 'z').cant, 4, 'lo escrito a mano manda');
  assert.equal(P.limpiarConfig(c).insumos.find(x => x.id === 'y').solo, 'QDUR_1, OTRO_1');
  assert.deepEqual(P.limpiarConfig({ excluir: [] }).excluir, [], 'se puede pedir el aseo');
  assert.ok(P.calcular(prog, { ...c, excluir: [] }).lineas.some(l => l.id === 'x'));
});

test('inventario: conteo, entradas, salidas y saldo', () => {
  let I = P.aplicar(null, [{ tipo: 'conteo', sku: '200', cant: 30 }, { tipo: 'conteo', sku: '101', cant: 4 }, { tipo: 'raro', sku: '101', cant: 1 }, { tipo: 'entrada', sku: '', cant: 1 }], 'ana', '2026-12-21T10:00:00.000Z');
  assert.deepEqual(P.stockMapa(I), { 200: 30, 101: 4 }, 'tipos desconocidos o sin SKU no cuentan');
  I = P.aplicar(I, [{ tipo: 'entrada', sku: '200', cant: 25 }, { tipo: 'salida', sku: '101', cant: 6.5, nota: 'merma' }], 'luis', '2026-12-22T08:00:00.000Z');
  assert.deepEqual(P.stockMapa(I), { 200: 55, 101: -2.5 }, 'el saldo puede quedar negativo y se ve');
  assert.equal(I.movs.length, 4); assert.equal(I.movs[0].tipo, 'salida', 'lo último primero');
  assert.deepEqual([I.movs[0].antes, I.movs[0].saldo, I.movs[0].por, I.movs[0].nota], [4, -2.5, 'luis', 'merma']);
  I = P.aplicar(I, [{ tipo: 'conteo', sku: '101', cant: 3 }], 'ana', '2026-12-23T08:00:00.000Z');
  assert.equal(P.stockMapa(I)['101'], 3, 'el conteo deja el stock igual a lo contado');
  let J = null; for (let i = 0; i < P.MAX_MOVS + 10; i++) J = P.aplicar(J, [{ tipo: 'entrada', sku: 'x', cant: 1 }], 'a', 't' + i);
  assert.equal(J.movs.length, P.MAX_MOVS); assert.equal(P.stockMapa(J).x, P.MAX_MOVS + 10, 'el stock no depende del largo del historial');
  assert.deepEqual(P.articulos(CFG).map(x => x.sku), ['100', '101', '200', '400'], 'un artículo por SKU');
  const R1 = P.aplicar(I, [{ tipo: 'entrada', sku: '101', cant: 5 }], 'ana', '2026-12-24T08:00:00.000Z', 'P1:recibido');
  assert.equal(P.stockMapa(R1)['101'], 8); assert.ok(R1.aplicados['P1:recibido']);
  assert.equal(P.aplicar(R1, [{ tipo: 'entrada', sku: '101', cant: 5 }], 'luis', '2026-12-24T09:00:00.000Z', 'P1:recibido'), null, 'la misma operación no se aplica dos veces');
  assert.ok(P.limpiarInventario(R1).aplicados['P1:recibido'], 'se conserva al guardar');
});

test('inventario: el pedido descuenta el stock y se recibe o consume desde el historial', () => {
  const prog = P.leerPrograma(FILAS, P.limpiarConfig(CFG)), stock = { 101: 10, 200: 5, 400: 3 };
  const sin = P.calcular(prog, CFG, null, null, stock);
  assert.equal(sin.lineas.find(l => l.id === 'b').cant, 19, 'sin activar, el stock solo se muestra');
  assert.equal(sin.lineas.find(l => l.id === 'b').stock, 10);
  const con = P.calcular(prog, { ...CFG, descontarStock: true }, null, null, stock);
  const L = Object.fromEntries(con.lineas.map(l => [l.id, l]));
  assert.equal(L.b.cant, 9, '19 − 10'); assert.equal(L.b.origen, 'Receta − stock');
  assert.equal(L.c.cant, 25, '22 − 5 = 17 → un envase de 25');
  assert.equal(L.d.cant, 1, 'lo manual no se descuenta');
  assert.equal(P.calcular(prog, { ...CFG, descontarStock: true }, null, null, { 101: 50 }).lineas.find(l => l.id === 'b').cant, 0, 'con stock suficiente no se pide');
  assert.equal(P.calcular(prog, { ...CFG, descontarStock: true }, null, null, { 101: -4 }).lineas.find(l => l.id === 'b').cant, 19, 'un saldo negativo no aumenta el pedido');
  const p = P.resumen(prog, P.calcular(prog, { ...CFG, descontarStock: true }, null, null, { 101: 50 }), 'ana', '2026-12-21T10:00:00.000Z');
  const b = p.lineas.find(l => l.sku === '101');
  assert.deepEqual([b.cant, b.neto], [0, 19], 'lo cubierto por stock queda en el pedido para descontar su consumo');
  assert.deepEqual(P.entradaDe(p).map(m => [m.sku, m.cant]), [['200', 35], ['400', 1]], 'suma las líneas del mismo SKU (25 de receta + 10 de otra área)');
  assert.deepEqual(P.consumoDe(p).map(m => [m.sku, m.cant]), [['101', 19], ['200', 22]]);
  assert.match(P.consumoDe(p)[0].ref, /semana 7/);
  const H = P.hojasInventario(P.aplicar(null, P.entradaDe(p), 'ana', '2026-12-21T10:00:00.000Z'), CFG, 'Planta Demo', '2026-12-21');
  assert.deepEqual(H.map(h => h.nombre), ['Inventario', 'Movimientos']);
  assert.deepEqual(H[0].filas.find(f => f[1] === '200').slice(1, 5), ['200', 'Sal de calcio', 35, 'KG']);
  assert.equal(H[1].filas.length, 3);
});

test('pedido: un grupo que no existe se avisa en vez de perder el insumo en silencio', () => {
  const prog = P.leerPrograma(FILAS, P.limpiarConfig(CFG));
  const r = P.calcular(prog, { ...CFG, recetas: [...CFG.recetas, { prod: 'QDUR_1', insumo: '@CULTX', cant: 1 }] });
  assert.deepEqual(r.sinGrupo, ['@CULTX']);
  assert.deepEqual(P.calcular(prog, CFG).sinGrupo, []);
});

test('ficha propia: solo cambian la semana, las tinas, los litros y las cantidades', async () => {
  const f = await ficha(), lin = (sku, desc, cant, um, area = 'QUESERIA') => ({ sku, desc, cant, um, area });
  const p = { semana: '7', tinas: 13, litros: 130000, lineas: [lin('101', 'Cultivo B', 23, 'UND'), lin('200', 'Sal de calcio', 25, 'KG'), lin('400', 'Cuajo', 3.9, 'LITRO'), lin('200', 'Sal de calcio', 4, 'KG', 'RICOTTA'), lin('700', 'Sin fila', 2, 'KG'), lin('701', 'Sin fila ni cantidad', 0, 'KG')] };
  const { data, faltan } = await P.llenarPlantilla(JSZip, f, p);
  assert.deepEqual(faltan.map(l => l.sku), ['700'], 'lo que no tiene fila se informa; lo que no se pide, no');
  const z = await JSZip.loadAsync(data), a = await (await P.abrirLibro(await JSZip.loadAsync(f))).hoja('semanal'), b = await (await P.abrirLibro(z)).hoja('semanal');
  assert.deepEqual([b[2][2], b[2][4], b[2][5]], [7, 13, 130000]);
  assert.deepEqual([5, 6, 7, 8, 9, 10].map(i => b[i][4] ?? null), [null, 23, 25, 0, 3.9, 4], 'aseo vacío, lo que no se pide en 0 y el SKU repetido en su área');
  assert.deepEqual([b[7][5], b[9][5]], ['KG', 'LITRO'], 'la unidad es la de la cantidad');
  for (let i = 0; i < a.length; i++) for (const c of [0, 1, 3]) assert.equal((b[i] || [])[c], (a[i] || [])[c], 'los textos no se tocan');
  const xml = await z.file('xl/worksheets/sheet1.xml').async('string'), est = await z.file('xl/styles.xml').async('string');
  assert.match(xml, /<c r="F3" s="1"><f>E3\*10000<\/f><v>130000<\/v><\/c>/, 'la fórmula de los litros sigue');
  assert.match(xml, /<c r="E7" s="3"><v>23<\/v><\/c>/, 'mismo formato'); assert.match(xml, /<c r="E6" s="3"\/>/); assert.match(xml, /<col min="4" max="4" width="40"\/>/);
  assert.match(xml, /<c r="E10" s="4"><v>3\.9<\/v>/); assert.match(est, /<cellXfs count="5">/);
  assert.match(est, /<xf fontId="1" numFmtId="200" applyNumberFormat="1"><alignment horizontal="right"\/><\/xf><\/cellXfs>/, 'con decimales: la misma letra y alineación');
  assert.doesNotMatch(xml, /shared/, 'no queda una fórmula sin su original');
  assert.equal(z.file('xl/calcChain.xml'), null); assert.doesNotMatch(await z.file('[Content_Types].xml').async('string') + await z.file('xl/_rels/workbook.xml.rels').async('string'), /calcChain/);
  await assert.rejects(P.abrirPlantilla(JSZip, Buffer.from(await P.aXlsx(JSZip, [{ nombre: 'x', filas: [['hola']] }]))), /SEMANA/);
});

test('ficha propia: la configuración guarda solo la referencia y el programa da el año', () => {
  assert.deepEqual(P.limpiarConfig({ plantilla: { blob: 'abc-1', nombre: 'Insumos.xlsx', otro: 1 } }).plantilla, { blob: 'abc-1', nombre: 'Insumos.xlsx' });
  assert.equal(P.limpiarConfig({ plantilla: { blob: '../x' } }).plantilla, null); assert.equal(P.limpiarConfig({}).plantilla, null);
  const c = P.limpiarConfig({ programa: { hoja: '^SEM', colCodigo: 'B', desde: 'E', hasta: 'L', celdaSemana: 'H2' } });
  const fechas = d => [[], [null, null, null, null, ...d]];
  assert.equal(P.leerPrograma(fechas([46385, 46378, 46379, 46380, 46381, 46382, 46383, 46384]), c, 'SEMANA 52').anio, 2026, 'el primer día mal fechado no estorba');
  assert.equal(P.leerPrograma(fechas([46383, 46384, 46385, 46386, 46387, 46388, 46389, 46390]), c, 'SEMANA 53').anio, 2026);
  assert.equal(P.leerPrograma(FILAS, c, 'SEMANA 7').anio, null);
});

/* ---------- automatización: el programa guardado dice qué toca ---------- */
const serie = f => Date.parse(f + 'T00:00:00Z') / 864e5 + 25569;
const semanaDe = (lunes, duro) => [[], [], [null, null, null, null, ...[0, 1, 2, 3, 4, 5, 6].map(i => serie(P.masDias(lunes, i)))], [null, 'QDUR_1', 'Queso duro', null, 0, duro], [null, 'NUEVO_9', 'Sin configurar', null, 0, 500]];
const programa = (L, c = P.limpiarConfig(CFG)) => P.limpiarPrograma(JSON.parse(JSON.stringify({ archivo: 'x.xlsx', hojas: L.map(([hoja, lunes, kg]) => P.extraer(semanaDe(lunes, kg), c, hoja)) })));
const progs = (L, c = P.limpiarConfig(CFG)) => programa(L, c).hojas.map(x => P.clasificar(x, c));
const pedir = (pr, ts = '2026-12-10T10:00:00.000Z', aj = {}) => P.resumen(pr, P.calcular(pr, CFG, aj), 'ana', ts, { ajustes: aj, manual: {} });

test('pedido: el programa guardado da lo mismo que leer el Excel, también con productos nuevos', () => {
  const c = P.limpiarConfig(CFG), g = P.limpiarPrograma(JSON.parse(JSON.stringify({ hojas: [P.extraer(FILAS, c, 'SEMANA 7')] })));
  assert.deepEqual(P.clasificar(g.hojas[0], c), P.leerPrograma(FILAS, c, 'SEMANA 7'));
  const con = P.limpiarConfig({ ...CFG, productos: [...CFG.productos, { cod: 'NUEVO_9', kgTina: 100 }] });
  const h = programa([['SEMANA 50', '2026-12-07', 3000]]).hojas[0];
  assert.deepEqual(P.clasificar(h, c).otros, { NUEVO_9: 500 }); assert.equal(P.clasificar(h, con).kg.NUEVO_9, 500);
  assert.deepEqual(P.limpiarPrograma(null).hojas, []);
});

test('pedido: lunes de cada semana del calendario', () => {
  assert.equal(P.lunesDe(2026, 1), '2025-12-29'); assert.equal(P.lunesDe(2026, 52), '2026-12-21'); assert.equal(P.lunesDe(2026, 53), '2026-12-28'); assert.equal(P.lunesDe(2027, 1), '2027-01-04');
  assert.equal(P.lunesDe(null, 3), null); assert.equal(P.lunesHoy('2026-12-27'), '2026-12-21'); assert.equal(P.lunesHoy('2026-12-21'), '2026-12-21');
});

test('pedido: panorama dice qué falta pedir, qué cambió y cuándo falta programa', () => {
  const L = progs([['SEMANA 50', '2026-12-07', 3000], ['SEMANA 51', '2026-12-14', 4000], ['SEMANA 52', '2026-12-21', 5000]]), hoy = '2026-12-16';
  let a = P.panorama(L, CFG, [], hoy);
  assert.deepEqual(a.siguientes.map(x => [x.semana, x.esta, x.lunes, x.hojas.length]), [[51, true, '2026-12-14', 1], [52, false, '2026-12-21', 1]], 'lo pasado no se propone');
  assert.equal(a.faltaPrograma, false); assert.deepEqual(a.porCerrar, []);
  const p51 = pedir(L[1]), p52 = pedir(L[2]);
  a = P.panorama(L, CFG, [p51], hoy); assert.deepEqual(a.siguientes.map(x => x.semana), [52]); assert.deepEqual(a.cambios, []);
  a = P.panorama(L, CFG, [p52, p51], '2026-12-22'); assert.deepEqual(a.siguientes, []); assert.equal(a.faltaPrograma, true);
  // el programa nuevo recorta la semana 52
  const N = progs([['SEMANA 51', '2026-12-14', 4000], ['SEMANA 52', '2026-12-21', 3000]]);
  const c = P.panorama(N, CFG, [p52, p51], hoy).cambios; assert.equal(c.length, 1);
  assert.deepEqual([c[0].semana, c[0].tinasAntes, c[0].tinasAhora, c[0].recibido], [52, 5, 3, false]);
  assert.deepEqual(c[0].insumos.map(x => [x.sku, x.antes, x.ahora]).find(x => x[0] === '200'), ['200', 10, 6]);
  assert.deepEqual(P.panorama(N, CFG, [{ ...p52, aceptado: c[0].firma }, p51], hoy).cambios, [], 'dejarlo como está no vuelve a avisar');
  assert.equal(P.panorama(progs([['SEMANA 52', '2026-12-21', 2000]]), CFG, [{ ...p52, aceptado: c[0].firma }], hoy).cambios.length, 1, 'otro cambio sí');
  assert.deepEqual(P.panorama(N, CFG, [{ ...p52, consumido: { ts: 'x' } }, p51], hoy).cambios, []);
  // un ajuste a mano no es un cambio del programa
  assert.deepEqual(P.panorama(L, CFG, [pedir(L[2], undefined, { QDUR_1: 9 }), p51], hoy).cambios, []);
  // dos versiones de la misma semana: se ofrecen las dos y solo se compara con la usada
  const V = progs([['SEMANA 52', '2026-12-21', 5000], ['SEMANA 52 M', '2026-12-21', 7000]]);
  assert.equal(P.panorama(V, CFG, [], hoy).siguientes[0].hojas.length, 2);
  assert.deepEqual(P.panorama(V, CFG, [pedir(V[1])], hoy).cambios, []);
  assert.equal(P.panorama([], CFG, [], hoy).faltaPrograma, false);
  // cambio de año: 2026 tiene semana 53; si la planta la llama «1», es la 1 de 2027 y manda su fecha
  const Y = P.panorama(progs([['SEMANA 53', '2026-12-28', 5000]]), CFG, [], '2026-12-22').siguientes[0]; assert.deepEqual([Y.semana, Y.anio, Y.lunes], [53, 2026, '2026-12-28']);
  const Z = P.panorama(progs([['SEMANA 1', '2026-12-28', 5000]]), CFG, [], '2026-12-22').siguientes[0]; assert.deepEqual([Z.semana, Z.anio, Z.lunes], [1, 2027, '2026-12-28']);
  // hoja copiada con las fechas de otra semana: vale el calendario
  assert.deepEqual(P.panorama(progs([['SEMANA 51', '2026-12-14', 1000], ['SEMANA 52', '2026-12-14', 2000]]), CFG, [], hoy).siguientes.map(x => x.lunes), ['2026-12-14', '2026-12-21']);
});

test('pedido: cerrar la semana terminada mueve el inventario una vez y respeta los conteos', () => {
  const L = progs([['SEMANA 50', '2026-12-07', 3000]]), p = pedir(L[0], '2026-12-01T10:00:00.000Z'), hoy = '2026-12-16';
  assert.deepEqual(P.panorama(L, CFG, [p], hoy).porCerrar, [], 'sin inventario no se propone');
  let I = P.aplicar({}, [{ tipo: 'conteo', sku: '200', cant: 100 }], 'ana', '2026-12-01T10:00:00.000Z');
  const [x] = P.panorama(L, CFG, [p], hoy, I).porCerrar; assert.deepEqual([x.pedido.id, x.recibir, x.consumir, x.lunes], [p.id, true, true, '2026-12-07']);
  const m = P.cierreDe(x, I); assert.ok(m.entra.some(y => y.sku === '200' && y.cant === 35)); assert.ok(m.sale.some(y => y.sku === '200' && y.cant === 6));
  I = P.aplicar(I, m.entra, 'ana', '2026-12-16T10:00:00.000Z', p.id + ':recibido'); I = P.aplicar(I, m.sale, 'ana', '2026-12-16T10:00:00.000Z', p.id + ':consumido');
  assert.equal(I.stock['200'].cant, 129); assert.deepEqual(P.panorama(L, CFG, [p], hoy, I).porCerrar, []);
  const J = P.aplicar({}, [{ tipo: 'conteo', sku: '200', cant: 40 }], 'ana', '2026-12-15T10:00:00.000Z'), k = P.cierreDe(P.panorama(L, CFG, [p], hoy, J).porCerrar[0], J);
  assert.ok(![...k.entra, ...k.sale].some(y => y.sku === '200'), 'contado después de la semana: ya está incluido'); assert.ok(k.entra.length);
  assert.deepEqual(P.panorama(L, CFG, [p], '2026-12-10', I).porCerrar, [], 'la semana aún no termina');
  assert.equal(P.limpiarConfig({}).cerrarSolo, false);
});

test('pedido: dos semanas pedidas en el mismo segundo no se pisan', () => {
  const L = progs([['SEMANA 51', '2026-12-14', 4000], ['SEMANA 52', '2026-12-21', 5000]]);
  const H = P.agregarPedido([pedir(L[0], '2026-12-10T10:00:00.120Z')], pedir(L[1], '2026-12-10T10:00:00.840Z'));
  assert.deepEqual(H.map(x => x.semana), ['52', '51']); assert.equal(new Set(H.map(x => x.id)).size, 2);
});

test('pedido: avisos de lo que falta pedir', () => {
  const { calcular } = require('../public/avisos'), L = progs([['SEMANA 51', '2026-12-14', 4000], ['SEMANA 52', '2026-12-21', 5000]]);
  const av = (hoy, ped, ed = true) => calcular({ hoy, puedeEditar: ed, pedido: P.panorama(L, CFG, ped, hoy) }).map(x => x.t);
  assert.deepEqual(av('2026-12-15', []), ['Falta pedir los insumos de la semana 51'], 'la siguiente se avisa desde el jueves');
  assert.deepEqual(av('2026-12-17', [pedir(L[0])]), ['Falta pedir los insumos de la semana 52']);
  assert.deepEqual(av('2026-12-24', [pedir(L[1])]), ['Subir el programa de producción actualizado']);
  assert.deepEqual(av('2026-12-15', [], false), [], 'quien solo consulta no recibe estos avisos');
});

/* ---------- ajustes: recortes del Excel y comparación con otra ficha ---------- */
test('pedido: una resta escrita con números en el Excel se reconoce como recorte', () => {
  assert.equal(P.antesDe('9000-(1000*3)', 6000), 9000); assert.equal(P.antesDe('1000*10-1000', 9000), 10000); assert.equal(P.antesDe(' 8000 - 2000', 6000), 8000);
  for (const f of ['5000', '1000*7', '7000+(1000*3)', 'E5-100', 'SUM(E1:E3)-2', '100-(-50)']) assert.equal(P.antesDe(f, 150), null, f);
});

test('pedido: recortes por producto, con las tinas de antes, también desde el programa guardado', async () => {
  const c = P.limpiarConfig(CFG), z = await JSZip.loadAsync(await P.aXlsx(JSZip, [{ nombre: 'SEMANA 50', filas: semanaDe('2026-12-07', 3000) }])), r = 'xl/worksheets/sheet1.xml';
  z.file(r, (await z.file(r).async('string')).replace('<v>3000</v>', '<f>5500-2500</f><v>3000</v>'));
  const F = await (await P.abrirLibro(await JSZip.loadAsync(await z.generateAsync({ type: 'nodebuffer' })))).hoja('SEMANA 50');
  const g = P.clasificar(P.limpiarPrograma(JSON.parse(JSON.stringify({ hojas: [P.extraer(F, c, 'SEMANA 50')] }))).hojas[0], c);
  assert.equal(g.kg.QDUR_1, 3000); assert.equal(g.lun, 0, 'el lunes es la primera columna');
  assert.deepEqual(P.recortes(g, c), [{ cod: 'QDUR_1', nombre: 'Queso duro', dias: [{ i: 1, antes: 5500, ahora: 3000 }], tinasAntes: 6, tinas: 3 }]);
  assert.deepEqual(P.recortes(P.leerPrograma(FILAS, c), c), []);
});

test('pedido: comparar con otra ficha explica la diferencia y la deja igual', async () => {
  const c = P.limpiarConfig(CFG), prog = P.leerPrograma(FILAS, c, 'SEMANA 7'), base = P.calcular(prog, c);
  const hacer = async (aj, man, tinas) => { const r = P.calcular(prog, c, aj, man); return P.abrirPlantilla(JSZip, (await P.llenarPlantilla(JSZip, await ficha(), { semana: '7', tinas: tinas ?? r.tinas, litros: 0, lineas: r.lineas })).data) };
  const listo = (T, i) => P.compararFicha(T, P.calcular(prog, c, i.ajustes, i.manual)); // «300» no tiene fila en la ficha de prueba y no se pide
  assert.equal(P.compararFicha(await hacer({}, {}), base).dif.length, 0);
  // otra cantidad de un solo queso
  let T = await hacer({ QDUR_1: 13 }, {}), i = P.igualarFicha(T, prog, c, {}, {});
  assert.deepEqual(P.compararFicha(T, base).tinas, { ficha: 16, sistema: 11 }); assert.equal(i.prod.nombre, 'Queso duro'); assert.deepEqual([i.prod.antes, i.prod.ahora], [8, 13]);
  assert.deepEqual([i.ajustes, i.manual, i.tinasOk], [{ QDUR_1: 13 }, {}, true]); assert.ok(listo(T, i).igual);
  // además, una cantidad fija distinta: se copia a mano
  T = await hacer({ QDUR_1: 13 }, { d: 4 }); i = P.igualarFicha(T, prog, c, {}, {}); assert.deepEqual(i.manual, { d: 4 }); assert.ok(listo(T, i).igual);
  // tinas que no calzan con ningún queso: no se inventa la causa
  T = await hacer({}, {}, 40); i = P.igualarFicha(T, prog, c, {}, {}); assert.equal(i.prod, null); assert.equal(i.tinasOk, false); assert.equal(P.compararFicha(T, base).igual, false);
  // otra unidad: no se copia; en cero da igual la unidad
  const lin = q => ({ semana: '7', tinas: 11, litros: 0, lineas: base.lineas.map(l => l.id === 'd' ? { ...l, cant: q, um: 'LITRO' } : l) });
  T = await P.abrirPlantilla(JSZip, (await P.llenarPlantilla(JSZip, await ficha(), lin(3))).data); i = P.igualarFicha(T, prog, c, {}, {});
  assert.deepEqual(i.manual, {}); assert.equal(i.no[0].unidad, 'LITRO');
});

test('pedido: el pedido guardado se reconoce igual hasta que algo cambia', () => {
  const c = P.limpiarConfig(CFG), prog = P.leerPrograma(FILAS, c, 'SEMANA 7'), r = P.calcular(prog, c), p = JSON.parse(JSON.stringify(P.resumen(prog, r, 'ana', '2026-02-10T10:00:00.000Z')));
  assert.ok(P.mismoPedido(p, r)); assert.ok(!P.mismoPedido(p, P.calcular(prog, c, { QDUR_1: 9 }))); assert.ok(!P.mismoPedido(p, P.calcular(prog, c, {}, { d: 2 })));
  assert.deepEqual(P.cambiosDe(r, P.calcular(prog, c, {}, { d: 2 })).map(x => [x.sku, x.antes, x.ahora]), [['400', 1, 2]]);
});

/* hoja con lo que el propio programa dice: total de tinas, litros de leche, crema y la división «kilos ÷ kilos por tina» (en N; el total, en M) */
const conControl = ({ duro = 3000, blando = 2800, tinas = 5, leche = 62000, crema = 2000, extra = [] } = {}) => [[], [null, null, null, null, null, null, null, 7],
  [null, 'TOTAL LITROS', null, null, 0, 0, 0, 0, 0, 0, 0, 0, leche], [null, 'QDUR_1', 'Queso duro', null, 0, duro, 0, 0, 0, 0, 0, 0, duro, duro / 1000], [null, 'QBLA_2', 'Queso blando', null, 0, blando, 0, 0, 0, 0, 0, 0, blando, blando / 1000],
  ...extra, [null, null, 'TOTAL FABRICACIÓN TINAS', null, 0, 0, 0, 0, 0, 0, 0, 0, tinas], [null, null, 'Crema de leche', null, 0, 0, 0, 0, 0, 0, 0, 0, crema]];
const COMPLETA = { ...CFG, insumos: [...CFG.insumos, { id: 'f', area: 'QUESERIA', sku: '300', desc: 'Colorante', um: 'L', tipo: 'receta', envase: 0 }] };
const revisar = (F, c = COMPLETA, aj = {}, man = {}) => { const g = P.clasificar(P.limpiarPrograma(JSON.parse(JSON.stringify({ hojas: [P.extraer(F, P.limpiarConfig(c), 'SEMANA 7')] }))).hojas[0], P.limpiarConfig(c)); return P.revisar(g, c, P.calcular(g, c, aj, man)) };
const niveles = R => R.map(x => x.nivel + ':' + x.id);

test('pedido: del programa se leen su total de tinas, la leche sin crema y los kilos por tina, también de una fórmula copiada', async () => {
  const z = await JSZip.loadAsync(await P.aXlsx(JSZip, [{ nombre: 'SEMANA 7', filas: conControl() }])), r = 'xl/worksheets/sheet1.xml'; let x = await z.file(r).async('string');
  const poner = (ref, f) => { const a = x; x = x.replace(new RegExp(`(<c r="${ref}"[^>]*>)(<v>)`), `$1${f}$2`); assert.notEqual(x, a, ref) };
  poner('N4', '<f t="shared" ref="N4:N5" si="0">+M4/1000</f>'); poner('N5', '<f t="shared" si="0"/>'); z.file(r, x);
  const F = await (await P.abrirLibro(await JSZip.loadAsync(await z.generateAsync({ type: 'nodebuffer' })))).hoja('SEMANA 7');
  const p = P.limpiarPrograma(JSON.parse(JSON.stringify({ control: true, hojas: [P.extraer(F, P.limpiarConfig(CFG), 'SEMANA 7')] })));
  assert.equal(p.control, true); assert.deepEqual(p.hojas[0].control, { tinas: 5, leche: 60000, kgTina: { QDUR_1: 1000, QBLA_2: 1000 } });
  // 2800 kg: con 1000 kg por tina son 3; con los 1400 de la configuración, 2
  const g = P.clasificar(p.hojas[0], P.limpiarConfig(COMPLETA)), R = P.revisar(g, COMPLETA, P.calcular(g, COMPLETA)), k = R.find(q => q.id === 'kgtina');
  assert.equal(k.nivel, 'ojo'); assert.match(k.texto, /Queso blando: el programa divide por 1000 kg por tina y aquí está en 1400\. Con lo del programa serían 3 tinas y no 2/);
  assert.equal(P.limpiarPrograma({ hojas: [] }).control, false, 'un programa guardado antes no trae el contraste');
});

test('pedido: la revisión contrasta tinas y leche con el programa', () => {
  assert.deepEqual(niveles(revisar(conControl())), ['ok:tinas', 'ok:leche']);
  const falta = revisar(conControl({ tinas: 8 })); assert.equal(falta[0].nivel, 'error'); assert.match(falta[0].texto, /dice 8 tinas en total y los productos suman 5/);
  assert.match(revisar(conControl({ leche: 40000 })).find(x => x.id === 'leche').texto, /5 tinas usan 50000 litros y el programa tiene 38000 litros de leche: alcanza para 3/);
  assert.deepEqual(niveles(revisar(FILAS, COMPLETA)), ['ojo:nuevo'], 'un producto que no ocupa tinas (kg por tina en 0) no es error');
});

test('pedido: la revisión no deja pasar lo que faltaría en el pedido', () => {
  const sin = { ...COMPLETA, recetas: COMPLETA.recetas.map(r => r.prod === 'QBLA_2' ? { ...r, cant: 0 } : r) }, R = revisar(conControl(), sin);
  assert.deepEqual(niveles(R).slice(0, 1), ['error:sinreceta'], 'una receta con todo en cero es lo mismo que no tenerla'); assert.match(R[0].texto, /Queso blando: 2 tinas/);
  assert.equal(revisar(conControl(), CFG).find(x => x.id === 'sinlinea').nivel, 'error', 'el 300 no tiene línea en el pedido');
  assert.equal(revisar(conControl(), { ...COMPLETA, grupos: [] }).find(x => x.id === 'singrupo').nivel, 'error');
  // un producto nuevo que el programa divide en tinas sí es un error; una barra o un subproducto, no
  const F = conControl({ extra: [[null, 'QNUEVO_3', 'Queso nuevo', null, 0, 2000, 0, 0, 0, 0, 0, 0, 2000, 2], [null, 'BARRA_4', 'Barra', null, 0, 500, 0, 0, 0, 0, 0, 0, 500]], tinas: 5 }); F.divide = { 5: [12, 1000] };
  const N = revisar(F).filter(x => x.id === 'nuevo'); assert.deepEqual(N.map(x => x.nivel), ['error', 'info']); assert.match(N[0].texto, /QNUEVO_3/); assert.match(N[1].texto, /BARRA_4/);
});

test('pedido: la receta se contrasta con el Libro de Producto y se puede confirmar', () => {
  const con = m => ({ ...COMPLETA, recetas: COMPLETA.recetas.map((r, i) => ({ ...r, ...m[i] })) });
  assert.equal(P.limpiarConfig(CFG).recetas[0].libro, null, 'sin dato no es lo mismo que cero'); assert.equal(P.limpiarConfig(con({ 0: { libro: 0 } })).recetas[0].libro, 0); assert.equal(P.limpiarConfig(con({ 0: { libro: '' } })).recetas[0].libro, null);
  let R = revisar(conControl(), con({ 0: { libro: 3 } })), x = R.find(q => q.id === 'libro');
  assert.deepEqual([x.nivel, x.i, x.libro, x.cant], ['ojo', 0, 3, 2]); assert.match(x.texto, /Queso duro: el Libro de Producto pide 3 UND de Cultivo B por tina y la receta usa 2\. Para 3 tinas son 3 UND que hoy no se piden/);
  assert.ok(R.some(q => q.id === 'sinlibro' && /Queso blando/.test(q.texto)));
  R = revisar(conControl(), con({ 1: { libro: 0 } })); assert.match(R.find(q => q.id === 'libro').texto, /no lleva Sal de calcio y la receta usa 2.*que se piden de más/);
  assert.equal(revisar(conControl(), con({ 0: { libro: 3, ok: true } })).find(q => q.id === 'libro').nivel, 'info', 'confirmada en planta: queda a la vista, sin alarmar');
  assert.equal(revisar(conControl(), con({ 0: { libro: 2 } })).find(q => q.id === 'libro').nivel, 'ok');
  assert.ok(!revisar(conControl({ duro: 0, tinas: 2 }), con({ 0: { libro: 3 } })).some(q => q.id === 'libro'), 'solo lo que se produce esa semana');
});

test('pedido: receta en litros y pedido en bidones; lo fijo avisa si no alcanza', () => {
  const cuajo = m => ({ ...COMPLETA, recetas: [...COMPLETA.recetas, { prod: 'QDUR_1', insumo: '400', cant: 0.3 }], insumos: COMPLETA.insumos.map(x => x.id === 'd' ? { ...x, umReceta: 'l', ...m } : x) });
  const linea = c => { const g = P.leerPrograma(FILAS, P.limpiarConfig(c)); return P.calcular(g, c).lineas.find(l => l.id === 'd') };
  let l = linea(cuajo({ tipo: 'receta', contenido: 2 })); assert.equal(l.consumo, 2.4, '8 tinas × 0,3 L'); assert.equal(l.cant, 2, '1,2 bidones → 2'); assert.equal(l.umReceta, 'L');
  l = linea(cuajo({})); assert.deepEqual([l.calculado, l.cant, l.consumo], [false, 1, 2.4], 'la cantidad fija se respeta');
  const aviso = (c, man) => revisar(conControl(), c, {}, man).find(x => x.id === 'consumo'); // 3 tinas: 0,9 L
  assert.equal(aviso(cuajo({ contenido: 1 })), undefined, '1 bidón de 1 L alcanza'); assert.match(aviso(cuajo({ contenido: 0.5 })).texto, /la semana usa 0.9 L y se piden 1 BIDON \(0.5 L\)/);
  assert.equal(aviso(cuajo({})), undefined, 'si no se sabe cuánto trae, no se inventa'); assert.match(aviso(cuajo({}), { d: 0 }).texto, /no se pide\. Revisa que haya en bodega/);
});

/* --- solo recetas, envases con remanente y stock al empezar la semana --- */
const ENV = { ...CFG, descontarStock: true, soloRecetas: true, recetas: [...CFG.recetas, { prod: 'QDUR_1', insumo: '400', cant: 1.5 }, { prod: 'QBLA_2', insumo: '400', cant: 7 / 3 }],
  insumos: [...CFG.insumos.filter(x => x.id !== 'd' && x.id !== 'e'), { id: 'd', area: 'QUESERIA', sku: '400', desc: 'Cuajo', um: 'BIDON', tipo: 'receta', umReceta: 'L', contenido: 20 }, { id: 's', area: 'SALADERO', sku: '500', desc: 'Sal', um: 'PALLET', tipo: 'manual', manual: 1 }] };

test('pedido: necesita 19 L y el bidón trae 20: se pide uno y queda 1 L', () => {
  const prog = P.leerPrograma(FILAS, P.limpiarConfig(CFG)), linea = (st, id = 'd') => P.calcular(prog, ENV, null, null, st).lineas.find(l => l.id === id);
  const a = linea({}); assert.deepEqual([a.consumo, a.cant, a.queda], [19, 1, 0.05]);
  assert.equal(P.textoDesglose(P.desglose(a, a.queda)), '1 L en uno abierto');
  const b = linea({ 400: 0.2 }); assert.deepEqual([b.cant, b.hay, b.queda], [1, 0.2, 0.25], 'con 4 L abiertos faltan 15: un bidón y quedan 5');
  assert.equal(linea({ 400: 0.95 }).cant, 0, 'con 19 L justos no se pide');
  assert.equal(P.calcular(prog, { ...ENV, insumos: ENV.insumos.map(x => x.id === 'd' ? { ...x, contenido: 12 } : x) }, null, null, { 400: P.deEnvases({ um: 'BIDON', umReceta: 'L', contenido: 12 }, 1, 7) }).lineas.find(l => l.id === 'd').cant, 0, 'los decimales periódicos no piden un envase de más');
  const des = P.hojasPedido(P.resumen(prog, P.calcular(prog, ENV, null, null, { 400: 0.2 }), 'ana', '2026-12-21T10:00:00.000Z'), 'X')[2].filas.filter(f => f[0] === '400').map(f => [f[2], f[4]]);
  assert.deepEqual(des.slice(-3), [['EN BODEGA', 0.2], ['PEDIDO', 1], ['QUEDARÁ', 0.25]]);
});

test('pedido: solo recetas deja las cantidades fijas como guía y lo avisa', () => {
  const prog = P.leerPrograma(FILAS, P.limpiarConfig(CFG)), r = P.calcular(prog, ENV), s = r.lineas.find(l => l.id === 's');
  assert.deepEqual([s.cant, s.guia], [0, 1]);
  assert.match(P.revisar(prog, ENV, r).find(x => x.id === 'guia').texto, /Sal \(guía: 1 PALLET\)/);
  const m = P.calcular(prog, ENV, null, { s: 2 }); assert.equal(m.lineas.find(l => l.id === 's').cant, 2); assert.equal(P.revisar(prog, ENV, m).find(x => x.id === 'guia'), undefined);
  assert.equal(P.calcular(prog, { ...ENV, soloRecetas: false }).lineas.find(l => l.id === 's').cant, 1, 'apagado, como antes');
});

test('inventario: envases cerrados y remanente', () => {
  const bidon = { um: 'BIDON', umReceta: 'L', contenido: 20 }, saco = { um: 'KG', envase: 25 };
  assert.equal(P.deEnvases(bidon, 2, 3.5), 2.175); assert.equal(P.textoDesglose(P.desglose(bidon, 2.175)), '2 BIDON + 3,5 L en uno abierto');
  assert.equal(P.deEnvases(saco, 1, 15), 40); assert.equal(P.textoDesglose(P.desglose(saco, 40)), '1 de 25 KG + 15 KG en uno abierto');
  assert.equal(P.textoDesglose(P.desglose(saco, 50)), '2 de 25 KG'); assert.equal(P.textoDesglose(P.desglose(bidon, 0)), '0 L');
  assert.equal(P.desglose({ um: 'UND', envase: 1 }, 3), null); assert.equal(P.desglose(bidon, -1), null);
  const t = { um: 'BIDON', umReceta: 'L', contenido: 3 }; assert.deepEqual([P.desglose(t, P.deEnvases(t, 2, 1)).n, P.desglose(t, P.deEnvases(t, 2, 1)).suelto], [2, 1]);
});

test('inventario: dos semanas seguidas no descuentan el mismo stock', () => {
  const cuenta = (sku, cant, ts) => P.aplicar(null, [{ tipo: 'conteo', sku, cant }], 'ana', ts), p = { id: 'P1', semana: '51', anio: 2026, lunes: '2026-12-14', lineas: [{ sku: '101', cant: 5, neto: 19 }, { sku: '200', cant: 25, neto: 22 }] };
  const inv = cuenta('101', 20, '2026-12-11T10:00:00.000Z'), d = P.disponible(inv, [p], '2026-12-21');
  assert.deepEqual(d, { stock: { 101: 6 }, semanas: ['51'] }, '20 + 5 − 19; lo que nunca se contó no se supone');
  assert.equal(P.disponible(inv, [p], '2027-01-25', '2026-12-15').stock['101'], 6, 'pidiendo con más de cuatro semanas de anticipación, la semana en curso igual cuenta');
  assert.equal(P.disponible(inv, [p], '2027-01-25', '2027-01-20').stock['101'], 20, 'una semana vieja que ya no se propone cerrar no se supone');
  assert.equal(P.disponible(inv, [p], '2026-12-14').stock['101'], 20, 'su propia semana no se cuenta');
  assert.equal(P.disponible(inv, [{ ...p, recibido: {}, consumido: {} }], '2026-12-21').stock['101'], 20, 'cerrada: el stock ya lo trae');
  assert.equal(P.disponible(cuenta('101', 20, '2026-12-21T07:00:00.000Z'), [p], '2026-12-21').stock['101'], 20, 'contado después: ya incluye esa semana');
});

test('inventario: contado a mitad de semana, solo se descuentan los días que faltan', () => {
  const g = { hoja: 'SEMANA 51', semana: 51, lun: 1, dias: { A: [0, 1000, 1000, 1000, 0, 1000, 0, 0], B: [0, 3000, 0, 0, 0, 0, 0, 0] } };
  const p = { id: 'P1', semana: '51', hoja: 'SEMANA 51', anio: 2026, lunes: '2026-12-14', prods: [{ cod: 'A', nombre: 'Queso A' }, { cod: 'B', nombre: 'Queso B' }],
    lineas: [{ sku: '101', cant: 5, neto: 1, det: [{ nombre: 'Queso A', cant: 8 }, { nombre: 'Queso B', cant: 12 }] }] };
  const st = (d, h, gs = [g], q = p) => P.disponible(P.aplicar(null, [{ tipo: 'conteo', sku: '101', cant: 3 }], 'ana', new Date(Date.UTC(2026, 11, d, h + 3)).toISOString()), [q], '2026-12-21', '2026-12-17', gs).stock['101'];
  assert.equal(st(16, 13), 2.8, 'miércoles en la jornada: faltan miércoles y viernes de A (4 de 20)');
  assert.equal(st(16, 19), 2.9, 'miércoles en la tarde: falta solo el viernes');
  assert.equal(st(16, 17), 2.8, 'la hora es la de Chile: a las 17:00 el miércoles aún cuenta, aunque en UTC ya sean las 20:00');
  assert.equal(P.disponible(P.aplicar(null, [{ tipo: 'conteo', sku: '101', cant: 3 }], 'ana', '2026-12-16T20:00:00.000Z'), [p], '2026-12-21', '2026-12-17', [g], 'Europe/Madrid').stock['101'], 2.9, 'otra zona horaria: allá ya son las 21:00');
  assert.equal(st(19, 13), 3, 'sábado: ya se produjo todo');
  assert.equal(st(11, 13), 7, 'contado antes de la semana: entra el pedido y sale todo');
  assert.equal(st(16, 13, []), 2, 'sin el programa de esa semana, la semana completa');
  assert.equal(st(16, 13, [{ ...g, lun: null }]), 2, 'sin saber qué columna es el lunes, tampoco se reparte');
  assert.equal(st(16, 13, [g], { ...p, lineas: [{ sku: '101', cant: 5, neto: 1 }] }), 2, 'un pedido sin detalle por producto');
  const I = P.aplicar(null, [{ tipo: 'conteo', sku: '101', cant: 3 }], 'ana', '2026-12-16T16:00:00.000Z');
  assert.deepEqual(P.cierreDe({ pedido: p, lunes: p.lunes, recibir: true, consumir: true }, I, [g]).sale.map(m => m.cant), [0.2], 'cerrar la semana usa la misma regla');
  /* dos productos con el mismo nombre: A ya se produjo el lunes y B falta el viernes */
  const g2 = { ...g, dias: { A: [0, 1000, 0, 0, 0, 0, 0, 0], B: [0, 0, 0, 0, 0, 1000, 0, 0] } }, det = [{ cod: 'A', nombre: 'Queso', cant: 5 }, { cod: 'B', nombre: 'Queso', cant: 15 }];
  const q = d => ({ ...p, prods: [{ cod: 'B', nombre: 'Queso' }, { cod: 'A', nombre: 'Queso' }], lineas: [{ sku: '101', cant: 5, neto: 1, det: d }] });
  assert.equal(st(16, 13, [g2], q(det)), 2.25, 'se distinguen por código');
  assert.equal(st(16, 13, [g2], q(det.map(({ cod, ...d }) => d))), 2, 'pedido antiguo, sin código: se supone el que más falta');
});
