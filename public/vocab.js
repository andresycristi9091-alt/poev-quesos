/* Vocabulario por rubro. Las claves internas (las que se guardan en la base y compara el código) no cambian: cambia solo
   la palabra que se muestra. Orden de prioridad: lo que la organización ajustó (config/rubro.propio) > el vocabulario del
   paquete de su rubro (paquetes/*.json → vocabulario, copiado en config/rubro.vocabulario al instalarlo) > la base.
   La base conserva las palabras de siempre, así las organizaciones que ya usaban Kairoth no ven cambios.

   También define el origen de un dato como clave interna: 'autorizado' u 'observado'. Los documentos anteriores guardaban
   el texto («Autorizado», «Observado en planta»); Origen.clave() los reconoce igual, así no hace falta migrarlos.
   Lo usan el navegador (window.Vocab) y el servidor (require('../public/vocab')). */
(()=>{
const BASE={
  'lugar':'planta',                       // «lo viste en planta», «observado en planta»
  'lugar.titulo':'Planta',                // grupo del menú
  'area':'Planta o área',                 // dato de la empresa que sale en el encabezado
  'area.def':'Producción',
  'equipo':'máquina',
  'equipos':'máquinas',
  'Equipo':'Máquina',
  'Equipos':'Máquinas',
  'equipo.nuevo':'Agregar una máquina',
  'operador':'operador',
  'producto':'producto',
  'productos':'productos',
  'Productos':'Productos',
  'origen.autorizado':'Autorizado',
  'origen.autorizado.largo':'Autorizado (manual oficial)',
  'origen.observado':'Observado en planta',
  'origen.observado.corto':'Observado',
  'vocabulario':'Vocabulario de planta',
  // ejemplos que se muestran en los formularios (cada rubro trae los suyos)
  'ej.operacion':'Verificar la temperatura de la leche',
  'ej.primero':'Identificar el lote de leche',
  'ej.etapa':'verificar la temperatura forma parte de la recepción de leche',
  'ej.funcion':'Llena y sella bolsas de 1 L de leche'
};
const CLAVES=Object.keys(BASE);
let dic={...BASE};
const limpio=o=>{const r={};if(o&&typeof o==='object')for(const k of CLAVES){const v=o[k];if(typeof v==='string'&&v.trim())r[k]=v.trim().slice(0,80)}return r};
/* Términos técnicos del rubro (paquetes/*.json → terminos, copiados en config/rubro.terminos): magnitudes que se comparan
   entre fuentes («salmuera», «cuajo» en quesería; «saturación» en un laboratorio) y unidades propias («°Bé»). Las genéricas
   (temperatura, tiempo, presión, °C, kg, bar…) siguen en asistencia.js y extra.js. Las organizaciones de antes de los rubros
   (sin config/rubro) eran plantas de quesos: para ellas valen los del paquete de alimentos, como siempre. */
const TERMINOS_PREVIOS={magnitudes:[{clave:'salmuera',patron:'salmuera'},{clave:'cuajo',patron:'cuajo'},{clave:'fermento',patron:'fermento'},{clave:'cloruro',patron:'cloruro'},{clave:'grasa',patron:'grasa'}],unidades:['°\\s?B[eé]']};
const reOk=x=>{try{new RegExp(x);return true}catch(e){return false}};
const terminosDe=cfg=>{const c=cfg&&typeof cfg==='object'?cfg:null;if(!c||!c.rubro)return TERMINOS_PREVIOS;const t=c.terminos||{};
  return{magnitudes:(Array.isArray(t.magnitudes)?t.magnitudes:[]).filter(m=>m&&/^[a-z0-9_]{2,30}$/.test(m.clave)&&typeof m.patron==='string'&&m.patron.length<=120&&reOk(m.patron)),
    unidades:(Array.isArray(t.unidades)?t.unidades:[]).filter(u=>typeof u==='string'&&u.length<=40&&reOk(u))}};
let term=TERMINOS_PREVIOS,termV=0; // termV cambia con los términos: quien arma una expresión con ellos la rehace
/* combina: base < paquete del rubro < lo propio de la organización. cfg = config/rubro */
function fijar(cfg){const c=cfg&&typeof cfg==='object'?cfg:{};dic={...BASE,...limpio(c.vocabulario),...limpio(c.propio)};
  const t=terminosDe(cfg);if(JSON.stringify(t)!==JSON.stringify(term)){term=t;termV++}return dic}
const dicDe=cfg=>{const c=cfg&&typeof cfg==='object'?cfg:{};return {...BASE,...limpio(c.vocabulario),...limpio(c.propio)}};
/* T('Equipos') → «Máquinas» (o «Equipos médicos», «Vehículos»…). Si la clave no existe devuelve la clave: se nota y no rompe */
const T=(k,d)=>(d||dic)[k]!=null?(d||dic)[k]:k;

const Origen={
  AUT:'autorizado',OBS:'observado',
  /* clave interna desde lo guardado (clave nueva o texto antiguo); '' = sin clasificar */
  clave(v){if(v==null||v==='')return'';const s=String(v).trim().toLowerCase();if(s==='autorizado'||s.startsWith('autorizado'))return'autorizado';return s?'observado':''},
  esAut:v=>Origen.clave(v)==='autorizado',
  esObs:v=>Origen.clave(v)==='observado',
  etiqueta(v,d){const k=Origen.clave(v);return k==='autorizado'?T('origen.autorizado',d):k==='observado'?T('origen.observado',d):'Sin clasificar'},
  /* opciones para un <select>: [valor, texto] */
  opciones:d=>[['autorizado',T('origen.autorizado.largo',d)],['observado',T('origen.observado',d)]]
};
const V={BASE,CLAVES,fijar,dicDe,T,Origen,actual:()=>dic,terminos:()=>term,terminosV:()=>termV,terminosDe,TERMINOS_PREVIOS};
if(typeof module==='object'&&module.exports)module.exports=V;else{window.Vocab=V;window.T=T;window.Origen=Origen}
})();
