// Reglas compartidas por el editor, las exportaciones y el servidor.
(function(){
const AUTO=['cambios','firmas','aprobacion','portada','codigo','version','diagrama','anexos'];
const DEFAULT_SEC=[
{id:'portada',t:'1. Portada',tabla:'portada'},
{id:'codigo',t:'2. Código del documento',tabla:'codigo'},
{id:'version',t:'3. Versión y fecha',tabla:'version'},
{id:'modificaciones',t:'4. Control de modificaciones',tabla:'cambios'},
{id:'objetivo',t:'5. Objetivo',ayuda:'Una o dos líneas: qué se logra con esta operación.'},
{id:'alcance',t:'6. Alcance',ayuda:'Etapa, línea, equipo y tipos de producto a los que aplica. Desde qué paso hasta qué paso.'},
{id:'responsabilidades',t:'7. Responsabilidades',tabla:'responsables'},
{id:'definiciones',t:'8. Definiciones y abreviaturas',ayuda:'Las palabras de planta y su definición.'},
{id:'descripcion',t:'9. Descripción general del equipo o proceso',ayuda:'Qué es y para qué sirve. Solo lo que consta en fuentes autorizadas.'},
{id:'componentes',t:'10. Componentes y funciones',tabla:'componentes'},
{id:'epp',t:'11. Elementos de protección personal',tabla:'epp'},
{id:'previas',t:'12. Condiciones previas a la operación',tecnica:1,ayuda:'Qué debe estar listo y verificado antes de partir: equipo limpio, insumos, EPP, bloqueos.'},
{id:'pasos',t:'13. Procedimiento paso a paso',tabla:'pasos',sinTexto:1},
{id:'parametros',t:'14. Parámetros operacionales',tabla:'parametros'},
{id:'controles',t:'15. Puntos de control',tabla:'controles'},
{id:'advertencias',t:'16. Advertencias y medidas de seguridad',tecnica:1,ayuda:'Riesgos y cómo evitarlos.'},
{id:'detencion',t:'17. Procedimiento de detención',tecnica:1,ayuda:'Cómo detener la operación en forma normal y de emergencia, según el fabricante o la planta.'},
{id:'limpieza',t:'18. Limpieza y sanitización',tecnica:1,ayuda:'Cuando corresponda; si no aplica, marca “No aplica”.'},
{id:'fallas',t:'19. Fallas y acciones autorizadas',tabla:'fallas'},
{id:'registros',t:'20. Registros asociados',tabla:'registros'},
{id:'diagramas',t:'21. Diagramas de flujo',tabla:'diagrama'},
{id:'referencias',t:'22. Referencias técnicas',ayuda:'Manuales del fabricante, fichas técnicas, normas y códigos de fuente (F-001…).'},
{id:'anexos',t:'23. Anexos fotográficos',tabla:'anexos',sinTexto:1},
{id:'aprobacion',t:'24. Elaboración, revisión y aprobación',tabla:'aprobacion'}];
const sk=id=>String(id).replace(/^\d+$/,'s$&');
const sx=(p,id)=>((p.sec||{})[sk(id)])||{};

function estructura(config,tipo){
  const lista=config[tipo]||config.default;
  return Array.isArray(lista)&&lista.length?lista:DEFAULT_SEC;
}
const conTexto=v=>String(v??'').trim().length>0;
function tablaTiene(p,t){
  if(t==='diagrama')return !!(p.diagrama||p.pasos?.length);
  if(t==='parametros'&&p.pq?.length)return true;
  return Array.isArray(p[t])&&p[t].length>0;
}
/* secciones que se exigen siempre: no admiten «No aplica» (el procedimiento paso a paso y las marcadas «siempre») */
const siempre=s=>!!(s&&(s.siempre||s.tabla==='pasos'));
function vacia(p,s){
  const x=sx(p,s.id);
  return !AUTO.includes(s.tabla)&&!(x.na&&!siempre(s))&&!conTexto(x.t)&&!tablaTiene(p,s.tabla);
}
function faltantes(p,lista){
  return lista.filter(s=>!s.opcional&&vacia(p,s)).map(s=>s.t);
}
const reglas={AUTO,DEFAULT_SEC,estructura,sk,sx,conTexto,tablaTiene,vacia,faltantes,siempre};
if(typeof module==='object'&&module.exports)module.exports=reglas;
else window.Secciones=reglas;
})();
