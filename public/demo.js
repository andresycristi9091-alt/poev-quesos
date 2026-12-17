/* Datos de la demostración «Quesería de Ejemplo».
   Todo es ficticio y vive solo en la memoria de esta pestaña: shim.js los carga cuando la demostración está activa,
   no los envía al servidor y los borra al salir. Ningún nombre corresponde a una empresa real. */
(function(){
const HOY=new Date().toISOString().slice(0,10);
const svg=(fondo,cuerpo)=>'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(
 `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 240"><rect width="320" height="240" fill="${fondo}"/>${cuerpo}<text x="12" y="228" font-family="Arial,sans-serif" font-size="13" fill="#1d2a33" opacity=".75">Foto de ejemplo</text></svg>`);
/* dibujos simples en lugar de fotos reales: se ven en la ficha y en el documento completo */
window.KDEMO_FOTOS={
 'demo-foto-termometro':svg('#e8eef4','<rect x="140" y="30" width="40" height="150" rx="20" fill="#fff" stroke="#1d2a33" stroke-width="4"/><circle cx="160" cy="185" r="28" fill="#c0392b" stroke="#1d2a33" stroke-width="4"/><rect x="152" y="80" width="16" height="100" fill="#c0392b"/><path d="M190 60h20M190 90h14M190 120h20M190 150h14" stroke="#1d2a33" stroke-width="4"/>'),
 'demo-foto-pasteurizador':svg('#eef2e8','<rect x="60" y="50" width="200" height="130" rx="10" fill="#fff" stroke="#1d2a33" stroke-width="4"/><path d="M90 70v90M120 70v90M150 70v90M180 70v90M210 70v90" stroke="#8aa0b3" stroke-width="6"/><circle cx="240" cy="40" r="14" fill="#c9a227" stroke="#1d2a33" stroke-width="4"/><path d="M20 120h40M260 120h40" stroke="#1d2a33" stroke-width="8"/>'),
 'demo-foto-queso':svg('#f6efdc','<ellipse cx="160" cy="150" rx="110" ry="40" fill="#e3b448" stroke="#1d2a33" stroke-width="4"/><rect x="50" y="90" width="220" height="60" fill="#f1c85a"/><ellipse cx="160" cy="90" rx="110" ry="40" fill="#f6d77a" stroke="#1d2a33" stroke-width="4"/><path d="M50 90v60M270 90v60" stroke="#1d2a33" stroke-width="4"/><circle cx="120" cy="85" r="8" fill="#e3b448"/><circle cx="190" cy="95" r="10" fill="#e3b448"/>')
};

const AUT={origen:'Autorizado',fuente:'F-001'};
function doc(etapa,titulo,extra){
 return Object.assign({tipo:'POEV',titulo,etapa,quesos:[],version:0,estado:'Borrador',nuevaLinea:false,sec:{},
  responsables:[],epp:[],pq:[],pasos:[],anexos:[],parametros:[],
  cambios:[{v:0,fecha:HOY,desc:'Creación del documento',resp:'Ejemplo'}],firmas:{},pendientes:'',actualizado:HOY,demo:true},extra||{});
}
function completo(){
 const sec={};
 for(const id of ['objetivo','alcance','definiciones','descripcion','previas','advertencias','detencion','limpieza','referencias'])sec[id]={t:'Texto de ejemplo para esta sección.',...AUT};
 sec.objetivo={t:'Pasteurizar la leche a la temperatura y el tiempo definidos para eliminar microorganismos dañinos.',...AUT};
 sec.alcance={t:'Leche cruda recibida y aprobada, antes de pasar a cuajado.',...AUT};
 for(const id of ['componentes','controles','fallas','registros'])sec[id]={na:true};
 return sec;
}

window.KDEMO_DATOS=function(){
 const pas=doc('PAS','Pasteurización de la leche',{
  quesos:['GAU','FRE'],estado:'Aprobado',version:1,fechaAprob:HOY,
  sec:completo(),
  responsables:[{rol:'Operador de pasteurización',resp:'Ejecuta y registra'},{rol:'Jefatura de producción',resp:'Revisa el registro diario'}],
  epp:[{epp:'Guantes térmicos',uso:'Siempre'},{epp:'Lentes de seguridad',uso:'Al abrir válvulas'}],
  pasos:[
   {accion:'Encender el pasteurizador y esperar que el agua caliente llegue a temperatura',punto:'No pasar leche con el equipo frío',foto:'demo-foto-pasteurizador',...AUT},
   {accion:'Pasar la leche y registrar la temperatura de salida',punto:'Cada 30 minutos en la planilla',foto:'demo-foto-termometro',sim:'★',control:'Entre 72 °C y 75 °C',...AUT},
   {accion:'Enfriar la leche antes de enviarla a la tina de cuajado',punto:'Verificar que baje de 35 °C',...AUT}
  ],
  parametros:[{param:'Temperatura de pasteurización',objetivo:'72 a 75 °C durante 15 segundos',...AUT}],
  firmas:{aprobo:{n:'Jefatura de ejemplo'}},
  vigente:{n:'Jefatura de ejemplo',v:1,fecha:HOY},
  cambios:[{v:0,fecha:HOY,desc:'Creación del documento',resp:'Ejemplo'},{v:1,fecha:HOY,desc:'Aprobación',resp:'Jefatura de ejemplo'}]
 });
 const rec=doc('REC','Recepción de leche',{
  quesos:['GAU','FRE'],
  sec:{objetivo:{t:'Recibir la leche y registrar su estado antes de usarla.',origen:'Observado en planta'}},
  pasos:[
   {accion:'Registrar el número de guía y el proveedor',punto:'Anotar en la planilla de recepción',origen:'Observado en planta'},
   {accion:'',punto:''},
   {accion:'Tomar muestra para medir acidez',punto:'Rango aceptado [PENDIENTE DE VALIDACIÓN]',origen:'Observado en planta'}
  ],
  pendientes:'Confirmar con calidad el rango de acidez.'
 });
 const sal=doc('SAL','Salado en salmuera',{quesos:['GAU'],
  pasos:[{accion:'Sumergir los quesos en la salmuera',punto:'Anotar la hora de entrada',foto:'demo-foto-queso',origen:'Observado en planta'}]});
 return {
  config:{empresa:{nombre:'Quesería de Ejemplo',planta:'Planta de demostración'}},
  etapas:{
   REC:{nombre:'Recepción de leche',tipo:'principal',orden:1,lev:'En levantamiento',actividades:[]},
   PAS:{nombre:'Pasteurización',tipo:'principal',orden:2,lev:'Levantado',actividades:[]},
   CUA:{nombre:'Cuajado y corte',tipo:'principal',orden:3,lev:'Por levantar',actividades:[]},
   SAL:{nombre:'Salado',tipo:'principal',orden:4,lev:'En levantamiento',actividades:[]},
   MAD:{nombre:'Maduración',tipo:'principal',orden:5,lev:'Por levantar',actividades:[]},
   LIM:{nombre:'Limpieza y sanitización',tipo:'apoyo',orden:6,lev:'Por levantar',actividades:[]}
  },
  quesos:{GAU:{nombre:'Queso gauda (ejemplo)',orden:1,etapas:['REC','PAS','CUA','SAL','MAD']},FRE:{nombre:'Queso fresco (ejemplo)',orden:2,etapas:['REC','PAS','CUA']}},
  poev:{'POEV-PAS-001':pas,'POEV-REC-001':rec,'POEV-SAL-001':sal,'POEV-CUA-001':doc('CUA','Cuajado y corte',{cambios:[{v:0,fecha:HOY,desc:'Documento por levantar (carga inicial)',resp:'Carga inicial'}]})},
  fuentes:{'F-001':{titulo:'Manual del pasteurizador (ejemplo)',tipo:'Manual o instructivo existente',estado:'vigente',etapas:'PAS',orig:'Autorizado',fecha:HOY}},
  maquinas:{'PASTEURIZADOR':{nombre:'Pasteurizador de placas (ejemplo)',marca:'Marca de ejemplo',modelo:'PX-200',etapa:'PAS',obs:[],fuentes:['F-001'],poev:'POEV-PAS-001'}}
 };
};
})();
