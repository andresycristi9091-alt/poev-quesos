/* Fase 4.7 · Idioma de la interfaz (primera entrega): diccionario de frases del menú y de las pantallas principales
   en inglés y portugués. La preferencia es de este equipo (localStorage) y, si no hay, se toma la de la organización
   (Region.idioma) o la del navegador. Lo que no está en el diccionario se muestra en español: la traducción completa
   de la app y de los documentos queda pendiente. */
(function(){
const IDIOMAS=[['es','Español'],['en','English'],['pt','Português']];
const D={
  en:{'Inicio':'Home','Mi espacio':'My space','Pendientes':'To do','Bandeja de trabajo':'Work inbox','Supervisión':'Supervision','Mi trabajo':'My work',
    'Procesos':'Processes','Mapa de procesos':'Process map','Equipos':'Equipment','Máquinas':'Machines','Mantención':'Maintenance','Registros en terreno':'Field records',
    'Documentos':'Documents','Tablero':'Board','Lista maestra':'Master list','Fuentes':'Sources','Capacitación':'Training','Indicadores':'Indicators',
    'KPI y metas':'KPIs and targets','Matriz de riesgos':'Risk matrix','Ayuda y guía':'Help and guide','Configuración':'Settings','Flujos de aprobación':'Approval workflows',
    'Auditoría':'Audit trail','Respaldo':'Backup','Estado del sistema':'System status','Gestión de datos':'Data management','Menú':'Menu','Capturar':'Capture',
    'Consulta por código':'Look up by code','Buscar':'Search','Avisos':'Notices','Preferencias':'Preferences','API pública':'Public API',
    'Trabajo diario':'Daily work','Control y seguimiento':'Control and follow-up','Administración':'Administration','Plegar menú':'Collapse menu','Mostrar nombres':'Show labels',
    'Lugar de trabajo':'Workplace','Planta':'Plant','Ayuda y app':'Help and app','App del teléfono':'Phone app','Asistente':'Assistant','Mi cuenta':'My account','Volver':'Back','Pedido de insumos':'Supply order','Detenciones':'Downtime'},
  pt:{'Inicio':'Início','Mi espacio':'Meu espaço','Pendientes':'Pendências','Bandeja de trabajo':'Caixa de trabalho','Supervisión':'Supervisão','Mi trabajo':'Meu trabalho',
    'Procesos':'Processos','Mapa de procesos':'Mapa de processos','Equipos':'Equipamentos','Máquinas':'Máquinas','Mantención':'Manutenção','Registros en terreno':'Registros em campo',
    'Documentos':'Documentos','Tablero':'Painel','Lista maestra':'Lista mestra','Fuentes':'Fontes','Capacitación':'Treinamento','Indicadores':'Indicadores',
    'KPI y metas':'KPIs e metas','Matriz de riesgos':'Matriz de riscos','Ayuda y guía':'Ajuda e guia','Configuración':'Configurações','Flujos de aprobación':'Fluxos de aprovação',
    'Auditoría':'Auditoria','Respaldo':'Backup','Estado del sistema':'Status do sistema','Gestión de datos':'Gestão de dados','Menú':'Menu','Capturar':'Capturar',
    'Consulta por código':'Consulta por código','Buscar':'Buscar','Avisos':'Avisos','Preferencias':'Preferências','API pública':'API pública',
    'Trabajo diario':'Trabalho diário','Control y seguimiento':'Controle e acompanhamento','Administración':'Administração','Plegar menú':'Recolher menu','Mostrar nombres':'Mostrar nomes',
    'Lugar de trabajo':'Local de trabalho','Planta':'Planta','Ayuda y app':'Ajuda e app','App del teléfono':'App do celular','Asistente':'Assistente','Mi cuenta':'Minha conta','Volver':'Voltar','Pedido de insumos':'Pedido de insumos','Detenciones':'Paradas'}};
const K='kairoth.idioma';
const base=l=>String(l||'').slice(0,2).toLowerCase();
const valido=l=>IDIOMAS.some(([k])=>k===l);
function idioma(){let l='';try{l=localStorage.getItem(K)||''}catch(e){}
  if(valido(l))return l;
  const org=typeof window==='object'&&window.Region&&window.Region.idioma?base(window.Region.idioma()):'';
  return valido(org)?org:'es'}
function t(s,l){if(s==null)return s;const d=D[l||idioma()];return d&&Object.hasOwn(d,s)?d[s]:s}
function poner(l){if(!valido(l))return;try{localStorage.setItem(K,l)}catch(e){}if(typeof document==='object')document.documentElement.lang=l}
const API={IDIOMAS,D,idioma,t,poner};
if(typeof module==='object'&&module.exports)module.exports=API;else{window.I18N=API;try{const l=localStorage.getItem(K);if(valido(l))document.documentElement.lang=l}catch(e){}}
})();
