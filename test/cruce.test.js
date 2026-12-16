const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../public/cruce');

const MANUAL = `Manual de operación Envasadora EV-200

Descripción general: la máquina llena y sella bolsas de leche de un litro.

Antes de arrancar, verificar que la presión de aire sea de 6 bar y que la bobina de film esté montada.

Puesta en marcha: presionar el botón verde START y esperar que la luz quede fija.

Tabla de alarmas
E12 Falta de film en la bobina. Cambiar la bobina y presionar RESET.
E07 Temperatura de mordaza fuera de rango.

Limpieza: lavar las mordazas con agua caliente al final del turno.`;

const fuentes = [{ id: 'F-001', titulo: 'Manual EV-200', texto: MANUAL, orig: 'Autorizado' }];

test('lee los códigos de error del manual y los normaliza', () => {
  const cod = C.codigos(MANUAL);
  assert.ok(cod.has('E12'));
  assert.ok(cod.has('E7'));
  assert.equal(C.codigo('err-012'), 'E12');
  assert.equal(C.codigo('Alarma 5'), C.codigo('ALM 5'));
});

test('ordena el manual por temas', () => {
  const an = C.analizar(fuentes);
  assert.ok(an.temas.errores.n > 0, 'encuentra la tabla de alarmas');
  assert.ok(an.temas.limpieza.n > 0, 'encuentra la limpieza');
  assert.equal(an.conTexto, 1);
});

test('cruza cada observación con el manual', () => {
  const an = C.analizar(fuentes);
  const visto = C.cruzar(an, { tipo: 'error', codigo: 'E-12', texto: 'Se detuvo la cinta' });
  assert.equal(visto.estado, 'coincide');
  assert.equal(visto.sugerido, true);
  assert.equal(C.cruzar(an, { tipo: 'error', codigo: 'E31', texto: 'Pantalla en negro' }).estado, 'falta');
  assert.equal(C.cruzar(an, { tipo: 'diferencia', texto: 'No verifican la presión de aire' }).estado, 'distinto');
  // lo que decide la persona manda sobre la sugerencia
  const elegido = C.cruzar(an, { tipo: 'error', codigo: 'E31', texto: 'x', cruce: 'coincide' });
  assert.equal(elegido.estado, 'coincide');
  assert.equal(elegido.sugerido, false);
});

test('marca los huecos: errores sin qué hacer, códigos que el manual no trae, acciones equivocadas sin vuelta', () => {
  const an = C.analizar(fuentes);
  const maq = { nombre: 'Envasadora', fuentes: ['F-001'], obs: [
    { id: 'a', n: 1, tipo: 'error', codigo: 'E31', texto: 'Pantalla en negro' },
    { id: 'b', n: 2, tipo: 'malUso', texto: 'Se apretó STOP en vez de PAUSA', resultado: 'Se perdió la bolsa' }
  ] };
  const v = C.vacios(maq, an).map(x => x.t).join('\n');
  assert.match(v, /E31: apareció en planta y no está en los manuales/);
  assert.match(v, /falta qué hizo el operador/);
  assert.match(v, /falta cómo se volvió a la normalidad/);
  const cov = C.cobertura(maq, an);
  assert.equal(cov.find(c => c.id === 'malUso').estado, 'soloPlanta');
  assert.equal(cov.find(c => c.id === 'limpieza').estado, 'soloManual');
  const conNa = C.cobertura({ ...maq, temas: { seguridad: { na: true } } }, an);
  assert.equal(conNa.find(c => c.id === 'seguridad').estado, 'na');
});

test('arma el manual final con pasos, tabla de errores, mandos y pendientes', () => {
  const an = C.analizar(fuentes);
  const maq = { id: 'EV-1', nombre: 'Envasadora 1', marca: 'Acme', modelo: 'EV-200', fuentes: ['F-001'], obs: [
    { id: 'p2', n: 2, tipo: 'paso', texto: 'Presionar START', ts: '2026-12-21T10:02:00Z', critico: true, criterio: 'Luz verde fija' },
    { id: 'p1', n: 1, tipo: 'paso', texto: 'Montar la bobina de film', ts: '2026-12-21T10:01:00Z' },
    { id: 'e1', n: 3, tipo: 'error', codigo: 'E12', texto: 'Se detuvo', accion: 'Cambiar la bobina y presionar RESET', paso: '2', vuelve: '' },
    { id: 'm1', n: 4, tipo: 'malUso', texto: 'Apretar STOP en vez de PAUSA', resultado: 'Pide reinicio', accion: 'RESET y luego START' },
    { id: 'c1', n: 5, tipo: 'control', texto: 'Botón azul RESET', accion: 'Borra la alarma' },
    { id: 'd1', n: 6, tipo: 'dato', texto: 'Temperatura de sellado', valor: '165 °C', rango: '160–170 °C' },
    { id: 'x1', n: 7, tipo: 'diferencia', texto: 'No purgan el aire', cruce: 'distinto', manualDice: 'Purgar 30 s' }
  ] };
  const d = C.armar(maq, an, { titulo: '', sec: {}, pasos: [] }, { hoy: '2026-12-21', resp: 'Isco' });
  assert.equal(d.titulo, 'Operación de Envasadora 1');
  assert.deepEqual(d.pasos.map(p => p.accion), ['Montar la bobina de film', 'Presionar START']);
  assert.equal(d.pasos[1].sim, '★');
  assert.match(d.pasos[1].sino, /Si aparece E12: Cambiar la bobina/);
  const e12 = d.fallas.find(f => f.falla.startsWith('E12'));
  assert.equal(e12.accion, 'Cambiar la bobina y presionar RESET');
  assert.ok(d.fallas.some(f => f.falla.startsWith('E7')), 'los códigos del manual también entran');
  assert.match(d.sec.advertencias.t, /Acción equivocada: Apretar STOP en vez de PAUSA/);
  assert.equal(d.componentes[0].func, 'Borra la alarma');
  assert.equal(d.parametros[0].objetivo, '165 °C');
  assert.match(d.pendientes, /\[CONTRADICCIÓN\]/);
  assert.match(d.sec.descripcion.t, /Marca: Acme/);
});

test('anotar rápido: corta el texto en líneas y deja junto un texto largo de manual', () => {
  assert.deepEqual(C.trocear('- E12 se detuvo\n\n• Presionar START\n'), [{ texto: 'E12 se detuvo', largo: false }, { texto: 'Presionar START', largo: false }]);
  const largo = 'El manual dice que la máquina debe purgarse antes de partir y que la presión de aire se revisa cada turno. '.repeat(8);
  const r = C.trocear(largo);
  assert.equal(r.length, 1);
  assert.equal(r[0].largo, true);
  assert.deepEqual(C.trocear('   '), []);
});

test('anotar rápido: reconoce qué es cada línea y a qué máquina va', () => {
  const ms = [{ id: 'EV-1', nombre: 'Envasadora A3', marca: 'Acme', modelo: 'EV-200' }, { id: 'PAS-1', nombre: 'Pasteurizador', modelo: 'HTST-5' }];
  const e = C.clasificar('E12 en la envasadora → cambió la bobina y apretó RESET', ms);
  assert.equal(e.tipo, 'error');
  assert.equal(e.codigo, 'E12');
  assert.match(e.accion, /cambió la bobina/);
  assert.equal(e.maquina, 'EV-1');
  const al = C.clasificar('alarma 5 puerta abierta', ms);
  assert.equal(al.tipo, 'error');
  assert.equal(al.codigo, 'AL5');
  assert.equal(C.clasificar('El botón de parada no funciona', ms).tipo, 'error');
  const mu = C.clasificar('Apretó STOP en vez de PAUSA, se perdió la bolsa → retirar la bolsa y RESET', ms);
  assert.equal(mu.tipo, 'malUso');
  assert.match(mu.resultado, /se perdió la bolsa/);
  assert.match(mu.accion, /retirar la bolsa/);
  const ct = C.clasificar('Botón azul RESET: borra la alarma', ms);
  assert.equal(ct.tipo, 'control');
  assert.equal(ct.texto, 'Botón azul RESET');
  assert.equal(ct.accion, 'borra la alarma');
  const d = C.clasificar('Temperatura de sellado 165 °C, normal 160 a 170 °C', ms);
  assert.equal(d.tipo, 'dato');
  assert.equal(d.valor, '165 °C');
  assert.equal(d.rango, '160–170 °C');
  const p = C.clasificar('Presionar el botón verde de partida', ms);
  assert.equal(p.tipo, 'paso');
  assert.equal(p.tema, 'arranque');
  assert.equal(C.clasificar('Limpiar las mordazas al terminar el turno', ms).tema, 'limpieza');
  const r = C.clasificar('Ojo: mordazas calientes, usar guantes', ms);
  assert.equal(r.tipo, 'riesgo');
  const df = C.clasificar('No purgan el aire, el manual dice purgar 30 s antes de partir', ms);
  assert.equal(df.tipo, 'diferencia');
  assert.match(df.manualDice, /purgar 30 s/);
  const n = C.clasificar('El pasteurizador HTST-5 hace mucho ruido', ms);
  assert.equal(n.tipo, 'nota');
  assert.equal(n.maquina, 'PAS-1');
  assert.equal(C.clasificar('Se ve todo normal', ms).maquina, '');
  assert.equal(C.clasificar('x'.repeat(600), ms).tipo, 'documento');
});
