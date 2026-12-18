/* Fase 3.2 · Sugerencias de redacción para la acción de un paso, según la guía vigente.
   Orientan: nunca son obligatorias ni bloquean guardar o aprobar. Cada una dice la regla, la razón y, cuando se puede
   proponer sin inventar contenido, el texto propuesto (que la persona acepta o edita). */
(function(){
/* sustantivos de planta frecuentes que esconden el verbo: «Apertura de la válvula» → «Abrir la válvula» */
const NOMINAL={apertura:'abrir',cierre:'cerrar',limpieza:'limpiar',verificacion:'verificar',revision:'revisar',carga:'cargar',descarga:'descargar',
 medicion:'medir',registro:'registrar',control:'controlar',lavado:'lavar',llenado:'llenar',vaciado:'vaciar',encendido:'encender',apagado:'apagar',
 toma:'tomar',adicion:'agregar',agregado:'agregar',ajuste:'ajustar',inspeccion:'inspeccionar',preparacion:'preparar',retiro:'retirar',
 colocacion:'colocar',pesaje:'pesar',corte:'cortar',mezcla:'mezclar',calentamiento:'calentar',enfriamiento:'enfriar',envasado:'envasar',
 sellado:'sellar',etiquetado:'etiquetar',traslado:'trasladar',desinfeccion:'desinfectar',enjuague:'enjuagar',drenaje:'drenar',
 salado:'salar',prensado:'prensar',moldeo:'moldear',volteo:'voltear',muestreo:'muestrear',rotulado:'rotular'};
const VAGAS=['correctamente','adecuadamente','debidamente','apropiadamente','bien','etc','etcetera','suficiente','normalmente'];
const nz=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const palabras=t=>String(t||'').trim().split(/\s+/).filter(Boolean);
const mayus=t=>t?t.charAt(0).toUpperCase()+t.slice(1):t;
const esInfinitivo=w=>/^[a-záéíóúñ]+(ar|er|ir)(se|lo|la|los|las|le|les)?$/i.test(w);
/* «Abriendo la válvula» → «Abrir la válvula» solo cuando la forma es segura (-ando → -ar) */
const gerundio=w=>/^[a-záéíóúñ]+ando$/i.test(w)?w.replace(/ando$/i,'ar'):null;

function sugerencias(texto,o={}){
  const max=+o.maxPalabras||15,t=String(texto||'').trim(),out=[];if(!t)return out;
  const W=palabras(t),w0=nz(W[0]).replace(/[^a-zñ]/g,'');
  // 1. verbo primero
  if(NOMINAL[w0]){let resto=W.slice(1);if(resto.length&&/^(de|del)$/i.test(resto[0]))resto=nz(resto[0])==='del'?['el',...resto.slice(1)]:resto.slice(1);
    out.push({regla:'verbo',razon:`Empieza con el verbo en infinitivo: quien lee sabe de inmediato qué hacer. «${W[0]}» es el nombre de la acción.`,propuesta:mayus([NOMINAL[w0],...resto].join(' '))})}
  else if(gerundio(w0))out.push({regla:'verbo',razon:'Usa el infinitivo («Abrir», «Verificar»), no el gerundio: es una instrucción, no una descripción.',propuesta:mayus([gerundio(W[0].toLowerCase()),...W.slice(1)].join(' '))});
  else if(!esInfinitivo(w0))out.push({regla:'verbo',razon:'La guía pide empezar con un verbo en infinitivo (Abrir, Verificar, Agregar, Registrar). Revisa si la primera palabra es la acción.'});
  // 2. largo
  if(W.length>max){const m=t.match(/^(.{8,}?)(,|;|\s+para\s+|\s+hasta\s+|\s+mientras\s+)(.+)$/i);
    out.push({regla:'largo',razon:`Tiene ${W.length} palabras y la guía permite ${max}. El detalle (cómo y por qué) va en «Punto clave».`,...(m?{propuesta:m[1].trim(),alPunto:(m[2].trim().replace(/^[,;]$/,'')+' '+m[3]).trim()}:{})})}
  // 3. palabras que no se pueden verificar
  const vaga=W.find(x=>VAGAS.includes(nz(x).replace(/[^a-z]/g,'')));
  if(vaga)out.push({regla:'vaga',razon:`«${vaga.replace(/[.,;]$/,'')}» no se puede comprobar en planta. Indica el criterio (valor, rango o señal) en «Cómo se sabe que cumple».`,propuesta:mayus(W.filter(x=>x!==vaga).join(' ').replace(/\s+([.,;])/g,'$1').replace(/[,;]\s*$/,''))});
  // 4. forma
  if(/[.]$/.test(t)&&!/\.\.\.$/.test(t))out.push({regla:'punto',razon:'Una acción corta no lleva punto final.',propuesta:t.replace(/\.$/,'')});
  if(/^[a-záéíóúñ]/.test(t))out.push({regla:'mayuscula',razon:'Empieza con mayúscula.',propuesta:mayus(t)});
  return out;
}
const R={sugerencias,NOMINAL};
if(typeof module==='object'&&module.exports)module.exports=R;else window.Redaccion=R;
})();
