/* Fase 3.1 · «Paso a paso»: el mismo documento, repartido en 7 pantallas con una pregunta cada una.
   Solo agrupa lo que muestra el editor: no cambia la plantilla, el orden del documento impreso ni los campos.
   Cada sección de la plantilla de la empresa cae en una sola pantalla; las que la app no conoce (secciones propias
   de la plantilla) van a «Completar», marcadas como propias, para que nada quede fuera antes de revisar. */
(function(){
const PANTALLAS=[
 {id:'identificar',t:'Identificar',q:'¿Qué operación vas a documentar y dónde se realiza?',ayuda:'Elige el tipo de documento y la etapa. Un documento, una operación: «Recepción de leche en el estanque», no «Recepción».'},
 {id:'preparar',t:'Preparar',q:'¿Quién participa, qué equipos se usan y qué se necesita antes de comenzar?',ayuda:'Las personas por su función (no por su nombre), los equipos y lo que debe estar listo antes de partir.'},
 {id:'describir',t:'Describir',q:'¿Qué hace la persona en cada paso?',ayuda:'Una tarjeta por actividad: verbo primero y el detalle en «Punto clave». Ejemplo de redacción: «Registrar el código del lote».'},
 {id:'adjuntar',t:'Adjuntar',q:'¿Qué foto o fuente corresponde a cada paso?',ayuda:'Una foto por paso. Puedes reutilizar una foto que ya está en este documento y citar la fuente (F-001…) de cada dato técnico.'},
 {id:'verificar',t:'Verificar',q:'¿Qué se debe comprobar y dónde está autorizado?',ayuda:'Valores, rangos y controles con su fuente. Si no sabes un dato, no lo inventes: anótalo como pendiente o contradicción.'},
 {id:'completar',t:'Completar',q:'¿Qué falta según la plantilla de tu empresa?',ayuda:'Lo que queda de la plantilla, incluidos registros, anexos, referencias y las secciones propias de tu empresa.'},
 {id:'revisar',t:'Revisar',q:'¿Está listo para guardar o enviar a revisión?',ayuda:'Vista previa, lo que falta, quién revisa y aprueba, y el siguiente paso que permite tu permiso.'}];
/* por identificador de sección y, si la plantilla usa otro identificador, por su tabla */
const POR_ID={objetivo:'identificar',alcance:'identificar',
 responsabilidades:'preparar',descripcion:'preparar',componentes:'preparar',epp:'preparar',previas:'preparar',
 pasos:'describir',
 parametros:'verificar',controles:'verificar',advertencias:'verificar',fallas:'verificar',
 definiciones:'completar',detencion:'completar',limpieza:'completar',registros:'completar',referencias:'completar',anexos:'completar',diagramas:'completar',
 aprobacion:'revisar'};
const POR_TABLA={responsables:'preparar',componentes:'preparar',epp:'preparar',pasos:'describir',parametros:'verificar',controles:'verificar',fallas:'verificar',registros:'completar',anexos:'completar',diagrama:'completar',firmas:'revisar',aprobacion:'revisar'};
/* se generan solas: no se piden en ninguna pantalla (se ven en la vista previa) */
const SOLAS=['portada','codigo','version','cambios'];
const CONOCIDAS=new Set(Object.keys(POR_ID).concat(['portada','codigo','version','modificaciones']));
function pantallaDe(s){
  if(!s)return'completar';
  if(SOLAS.includes(s.tabla))return null;
  return POR_ID[s.id]||POR_TABLA[s.tabla]||'completar';
}
/* reparto completo: { identificar:[secciones], …, solas:[secciones] } en el orden de la plantilla */
function agrupar(lista){
  const g={};PANTALLAS.forEach(p=>g[p.id]=[]);g.solas=[];
  (lista||[]).forEach(s=>{const p=pantallaDe(s);(p?g[p]:g.solas).push(s)});
  return g;
}
const propia=s=>!!s&&!CONOCIDAS.has(String(s.id));
const indice=id=>Math.max(0,PANTALLAS.findIndex(p=>p.id===id));
const R={PANTALLAS,agrupar,pantallaDe,propia,indice,total:PANTALLAS.length};
if(typeof module==='object'&&module.exports)module.exports=R;else window.PasoAPaso=R;
})();
