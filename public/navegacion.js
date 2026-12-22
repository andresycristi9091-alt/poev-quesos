/* Navegación (auditoría de experiencia, segunda entrega).
   - Desde 1200 px: barra lateral de 224 px que se pliega a 64 px; la preferencia se recuerda en el equipo.
   - Entre 768 y 1199 px: botón «Menú» en la cabecera que abre el mismo panel encima del contenido, con etiquetas.
   - Bajo 768 px: barra inferior de cinco accesos (Inicio, Procesos, Capturar, Documentos y Menú). «Menú» abre una hoja
     con todas las secciones a la vista, el buscador y la cuenta.
   - Cabecera: en pantalla grande, empresa activa, ruta, búsqueda y cuenta. En el teléfono, «volver» con el destino que
     ofrece la propia pantalla y, al desplazarse, el título de lo que se está mirando (cabecera()).
   Las direcciones (#inicio, #manuales, #subir, #mas…) no cambian; los destinos se muestran según el permiso:
   Supervisión (supervisor y aprobador) o Mi trabajo (quien crea documentos) van bajo Inicio, con lo que espera.
   «Capturar» abre #capturar con el contexto de la pantalla actual (máquina o etapa). */
(function(){
const A=()=>window.APP;
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const SVG=p=>'<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+p+'</svg>';
const IC={
 avisos:SVG('<path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/>'),
 asistente:SVG('<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.9A8 8 0 1 1 21 12Z"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.4 2.3c-.6.3-.9.8-.9 1.4M12 16h.01"/>'),
 preferencias:SVG('<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>'),
 'api-claves':SVG('<circle cx="7.5" cy="15.5" r="4.5"/><path d="m10.7 12.3 9.3-9.3M16 7l3 3M14 9l2 2"/>'),
 filtro:SVG('<path d="M3 6h11m4 0h3M3 17h4m4 0h10"/><circle cx="16" cy="6" r="2"/><circle cx="9" cy="17" r="2"/>'),
 imprimir:SVG('<path d="M6 9V3h12v6M6 18H3V9h18v9h-3M6 14h12v7H6zM17 11.5h.2"/>'),
 espacio:SVG('<path d="M6 4.5h12v16l-6-4-6 4z"/><path d="M9.5 9h5"/>'),
 fijar:SVG('<path d="m12 3 2.9 5.9 6.6.9-4.8 4.7 1.2 6.5-5.9-3.1L6.1 21l1.2-6.5-4.8-4.7 6.6-.9z"/>'),
 instalar:SVG('<rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M12 7v7m-3-3 3 3 3-3M10.5 18.5h3"/>'),
 consulta:SVG('<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3"/><path d="M8 8h3v3H8zM13 13h3v3h-3zM13 8h3v2M8 14v2h2"/>'),
 notas:SVG('<path d="M5 3h14v11l-5 5H5z"/><path d="M14 19v-5h5M8.5 8h7M8.5 11.5h5"/>'),
 diagramas:SVG('<rect x="8.5" y="2.5" width="7" height="5" rx="1.2"/><path d="m12 10.5 4 3.25-4 3.25-4-3.25z"/><path d="M12 7.5v3M12 17v4.5M16 13.75h4.5v5"/>'),
 sipoc:SVG('<rect x="3" y="5" width="18" height="14" rx="1.5"/><path d="M3 10h18M7.5 5v14M12 5v14M16.5 5v14"/>'),
 productos:SVG('<path d="m12 2.5 8.5 4.5v10L12 21.5 3.5 17V7z"/><path d="M3.5 7 12 11.5 20.5 7M12 11.5v10"/>'),
 puesta:SVG('<path d="M5 21V4h11l-2 4 2 4H5"/><path d="M19 15v6m-3-3h6"/>'),
 practica:SVG('<path d="m2 9 10-5 10 5-10 5ZM6 11v6q6 5 12 0v-6M22 9v7"/>'),
 bandeja:SVG('<path d="M3 13 6 4h12l3 9v6H3zM3 13h5l2 3h4l2-3h5"/>'),
 editar:SVG('<path d="m4 16 12-12a2.8 2.8 0 0 1 4 4L8 20l-5 1zM14 6l4 4"/>'),
 nuevo:SVG('<path d="M6 2h8l4 4v15H6zM14 2v5h4m-9 7h6m-3-3v6"/>'),
 adjunto:SVG('<path d="m20 11-8.5 8.5a5 5 0 0 1-7-7L13 4a3.3 3.3 0 0 1 4.7 4.7L9.3 17a1.7 1.7 0 0 1-2.4-2.4L14.500 7"/>'),
 subir:SVG('<path d="M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5"/>'),
 crear:SVG('<circle cx="12" cy="12" r="9"/><path d="M8 12h8m-4-4v8"/>'),
 aprobado:SVG('<path d="M9 3H5v18h14V3h-4"/><rect x="9" y="2" width="6" height="4" rx="1"/><path d="m8.5 13 2.5 2.5 5-5"/>'),
 revisar:SVG('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
 datos:SVG('<path d="m10 4-8 14a2 2 0 0 0 2 3h16a2 2 0 0 0 2-3L14 4a2.3 2.3 0 0 0-4 0ZM12 9v4m0 4v.1"/>'),
 flecha:SVG('<path d="M4 12h16m-6-6 6 6-6 6"/>'),
 analizar:SVG('<circle cx="14" cy="15" r="5"/><path d="M7 21H4V3h10l4 4v2m0 10 3 3"/>'),
 indicadores:SVG('<path d="M3 3v18h18M8 16v-5m5 5V6m5 10V9"/>'),
 capacitacion:SVG('<path d="m2 9 10-5 10 5-10 5ZM6 11v6q6 5 12 0v-6M22 9v7"/>'),
 inicio:SVG('<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/>'),
 pendientes:SVG('<path d="M9 6h11M9 12h11M9 18h11"/><path d="m3 6 1.5 1.5L7 5M3 12l1.5 1.5L7 11M3 18l1.5 1.5L7 17"/>'),
 procesos:SVG('<rect x="3" y="3" width="7" height="6" rx="1.5"/><rect x="14" y="15" width="7" height="6" rx="1.5"/><path d="M6.5 9v4a2 2 0 0 0 2 2H14"/>'),
 aprobaciones:SVG('<path d="M4 6h6M4 12h6M4 18h6"/><path d="m14 6 2 2 4-4M14 12l2 2 4-4M14 18l2 2 4-4"/>'),
 mapa:SVG('<rect x="3" y="3" width="18" height="5" rx="1"/><rect x="3" y="10" width="5" height="11" rx="1"/><rect x="10" y="10" width="11" height="5" rx="1"/><rect x="10" y="17" width="11" height="4" rx="1"/>'),
 pisadas:SVG('<path d="M7.5 3C9.5 3 10.5 5 10.5 7.2S9.7 10 9.5 12h-4C5.3 10 4.5 9.4 4.5 7.2S5.5 3 7.5 3ZM5.5 15h4v.5a2 2 0 0 1-4 0zM16.5 7c2 0 3 2 3 4.2s-.8 2.8-1 4.8h-4c-.2-2-1-2.6-1-4.8s1-4.2 3-4.2ZM14.5 19h4v.5a2 2 0 0 1-4 0z"/>'),
 alarma:SVG('<path d="M6.5 17v-4.5a5.5 5.5 0 0 1 11 0V17M4 17h16v4H4zM12 2v2M4.2 5l1.6 1.6M19.8 5l-1.6 1.6"/>'),
 evitar:SVG('<circle cx="12" cy="12" r="9"/><path d="m5.8 5.8 12.4 12.4"/>'),
 perilla:SVG('<circle cx="12" cy="13" r="5.5"/><path d="M12 12V8.5M4.8 18.5a9 9 0 1 1 14.4 0"/>'),
 termometro:SVG('<path d="M14.5 14.2V5a2.5 2.5 0 0 0-5 0v9.2a4.5 4.5 0 1 0 5 0ZM12 8.5V18"/>'),
 distinto:SVG('<path d="M5 9h14M5 15h14M15.5 5l-7 14"/>'),
 riesgos:SVG('<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17h.01"/>'),
 kpi:SVG('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'),
 registros:SVG('<path d="M9 5h10M9 12h10M9 19h10"/><path d="m3 5 1.5 1.5L7 4M3 12l1.5 1.5L7 11M3 19l1.5 1.5L7 18"/>'),
 pedido:SVG('<path d="M6 2h12v20l-3-2-3 2-3-2-3 2z"/><path d="M9 7h6M9 11h6M9 15h4"/>'),
 detenciones:SVG('<circle cx="12" cy="13" r="8"/><path d="M10 10.5v5M14 10.5v5M9 2h6"/>'),
 mantencion:SVG('<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z"/>'),
 maquinas:SVG('<path d="M2 20V9l6 4V9l6 4V4h6v16z"/><path d="M6 17h2M11 17h2M16 17h2"/>'),
 manuales:SVG('<path d="M6 2h8l4 4v16H6z"/><path d="M14 2v4h4"/><path d="M9 12h6M9 16h6"/>'),
 capturar:SVG('<path d="M4 8h3l2-3h6l2 3h3v12H4z"/><circle cx="12" cy="13.5" r="3.5"/>'),
 maestra:SVG('<path d="M4 4h16v16H4z"/><path d="M8 9h8M8 13h8M8 17h5"/>'),
 fuentes:SVG('<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5"/>'),
 guia:SVG('<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7M12 17h.01"/>'),
 ajustes:SVG('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
 auditoria:SVG('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
 respaldo:SVG('<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M4 19h16"/>'),
 sistema:SVG('<path d="M4 18a8 8 0 1 1 16 0"/><path d="m12 18 4-5"/>'),
 borrar:SVG('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>'),
 menu:SVG('<path d="M4 6h16M4 12h16M4 18h16"/>'),
 plegar:SVG('<path d="m14 7-5 5 5 5"/><path d="M20 4v16"/>'),
 desplegar:SVG('<path d="m10 7 5 5-5 5"/><path d="M4 4v16"/>'),
 cerrar:SVG('<path d="M6 6l12 12M18 6 6 18"/>'),
 bajar:SVG('<path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5"/>'),
 supervision:SVG('<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/>'),
 'mi-avance':SVG('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M8 9h8M8 13h5"/><path d="m14 16 2 2 4-4"/>'),
 tablero:SVG('<rect x="3" y="4" width="5" height="16" rx="1"/><rect x="10" y="4" width="5" height="10" rx="1"/><rect x="17" y="4" width="4" height="13" rx="1"/>'),
 buscar:SVG('<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>')};

/* pantalla → destino de la navegación (para marcar dónde estás) */
function clave(r){
 /* Supervisión, Mi trabajo y Tablero (public/supervision.js) */
 if(r==='supervision'||r.startsWith('persona-'))return A().canAprob?'supervision':'mi-avance';
 if(r==='mi-avance'||r==='tablero')return r;
 if(r==='notas')return'bandeja';
 if(r.startsWith('poev-')||r.startsWith('consulta-')||r.startsWith('entrenar-')||r==='manuales')return'manuales';
 if(r.startsWith('proceso-')||r.startsWith('analizar')||r.startsWith('puesta')||['procesos','productos','diagramas','sipoc','nuevo-proceso'].includes(r))return'procesos';
 if(r.startsWith('maquina-')||r==='maquinas')return'maquinas';
 if(r==='capturar'||r==='subir')return'capturar';
 if(r.startsWith('registro-'))return'registros';
 if(r==='editar-guia')return'guia';
 if(['empresa','multirubro'].includes(r))return'ajustes';
 return r||'inicio'}
const tr=s=>window.I18N?window.I18N.t(s):s;
/* los nombres pasan por el idioma elegido en este equipo (idioma.js) */
const NOMBRE=new Proxy({asistente:'Asistente',avisos:'Avisos',preferencias:'Preferencias','api-claves':'API pública',aprobaciones:'Flujos de aprobación',mapa:'Mapa de procesos',riesgos:'Matriz de riesgos',kpi:'KPI y metas',registros:'Registros en terreno',mantencion:'Mantención',pedido:'Pedido de insumos',detenciones:'Detenciones',espacio:'Mi espacio',inicio:'Inicio',indicadores:'Indicadores',capacitacion:'Capacitación',consulta:'Consulta por código',bandeja:'Bandeja de trabajo',pendientes:'Pendientes',procesos:'Procesos',get maquinas(){return T('Equipos')},manuales:'Documentos',capturar:'Capturar',maestra:'Lista maestra',fuentes:'Fuentes',guia:'Ayuda y guía',supervision:'Supervisión','mi-avance':'Mi trabajo',tablero:'Tablero',buscar:'Buscar',instalar:'App del teléfono',diagramas:'Diagramas de flujo',sipoc:'Tabla SIPOC',get productos(){return T('Productos')},puesta:'Puesta en marcha',analizar:'Procedimientos importados',notas:'Notas de terreno',subir:'Subir material',ajustes:'Configuración',auditoria:'Auditoría',respaldo:'Respaldo',sistema:'Estado del sistema',borrar:'Gestión de datos',mas:'Menú'},{get:(o,k)=>tr(Reflect.get(o,k))});
/* grupo al que pertenece cada destino, para la ruta de la cabecera */
const GRUPO={asistente:'ayuda','api-claves':'admin',preferencias:'ayuda',instalar:'ayuda',aprobaciones:'admin',kpi:'manuales',riesgos:'manuales',capacitacion:'manuales',consulta:'manuales',maestra:'manuales',fuentes:'manuales',tablero:'manuales',guia:'ayuda',ajustes:'admin',auditoria:'admin',respaldo:'admin',sistema:'admin',borrar:'admin'};

/* destinos según permiso: [clave, href] */
/* entradas que el rubro no usa (config/rubro.menuOcultar; p. ej. «Máquinas» en servicios). La pantalla sigue existiendo por su enlace */
const oculto=k=>{const L=(A().S().config.rubro||{}).menuOcultar||[];return L.includes(k)||(k==='mantencion'&&L.includes('maquinas'))}; // sin equipos tampoco hay su mantención
/* con el pedido de insumos configurado, es trabajo de todas las semanas: sube a «Trabajo diario» */
const usaPedido=()=>!!(((A().S().config||{}).pedido||{}).insumos||[]).length&&!oculto('pedido');
/* las detenciones diarias, igual: configuradas son trabajo de todos los días */
const usaDetenciones=()=>!!(((A().S().config||{}).detenciones||{}).productos||[]).length&&!oculto('detenciones');
function destinos(){const a=A(),w=a.canW,ad=a.isAdmin,ap=a.canAprob,sv=equipo(),ver=L=>L.filter(([k])=>!oculto(k));
 return{
  diario:[['inicio','#inicio'],['avisos','#avisos'],...(usaPedido()?[['pedido','#pedido']]:[]),...(usaDetenciones()?[['detenciones','#detenciones']]:[]),['espacio','#espacio'],...(sv?[[sv[0],'#'+sv[0]]]:[]),['pendientes','#pendientes'],...(w||ap?[['bandeja','#bandeja']]:[])],
  lugar:ver([['procesos','#procesos'],['mapa','#mapa'],['maquinas','#maquinas'],['mantencion','#mantencion'],['registros','#registros'],...(usaPedido()?[]:[['pedido','#pedido']]),...(usaDetenciones()||!w?[]:[['detenciones','#detenciones']]),['manuales','#manuales']]),
  docs:ver([...(w||ap?[['tablero','#tablero']]:[]),['maestra','#maestra'],['fuentes','#fuentes'],...(ad?[['capacitacion','#capacitacion']]:[]),...(w||ap?[['indicadores','#indicadores'],['kpi','#kpi'],['riesgos','#riesgos']]:[])]),
  ayuda:[['guia','#guia'],['asistente','#asistente'],['preferencias','#preferencias'],['instalar','#instalar']],
  admin:[['ajustes','#ajustes'],...(ad?[['aprobaciones','#aprobaciones'],['api-claves','#api-claves']]:[]),...(ap?[['auditoria','#auditoria']]:[]),['respaldo','#respaldo'],...(ad?[['sistema','#sistema']]:[]),...(w?[['borrar','#borrar']]:[])]}}

/* El buscador reutiliza los destinos visibles para cada perfil. */
function secciones(){
 const a=A(),r=a.cur();
 return [
   ...Object.values(destinos()).flat().map(([k,href])=>[href,NOMBRE[k]]),
   ['#consulta',NOMBRE.consulta],['#diagramas','Diagramas de flujo'],['#sipoc','SIPOC'],
   ['#productos',T('Productos')],['#puesta','Hojas de ruta'],['#analizar','Procedimientos importados'],
   ...(a.canW?[[hrefCapturar(r),'Capturar'],['#subir','Subir material'],['#notas','Notas de terreno'],['#nuevo-proceso','Ingresar nuevo proceso']]:[])
 ];
}

/* Capturar conserva el contexto de la pantalla: la máquina o la etapa que se está mirando */
function hrefCapturar(r){const a=A();
 if(r.startsWith('maquina-'))return'#capturar?maquina='+r.slice(8);
 if(r.startsWith('proceso-'))return'#capturar?etapa='+r.slice(8);
 if(r.startsWith('poev-')){const p=a.S().poev[r.slice(5).toUpperCase()];if(p&&p.etapa)return'#capturar?etapa='+encodeURIComponent(p.etapa)}
 if(r==='capturar')return location.hash;
 return'#capturar'}

/* Supervisión (supervisor y aprobador) o Mi trabajo (quien crea documentos), con lo que espera: [clave, nombre, icono, n, qué] */
function equipo(){try{return window.SUP&&SUP.nav()||null}catch(e){console.error(e);return null}}

/* avisos nuevos (avisos-ui.js) */
function nAv(){try{return window.AVISOS_UI?window.AVISOS_UI.n():0}catch(e){return 0}}
/* solo lo accionable: quien no puede editar no tiene pendientes que resolver */
function nPend(){const a=A();if(!a.canW||!window.INICIO||!INICIO.cuentaPendientes)return 0;try{const c=INICIO.cuentaPendientes();return c.datos+c.fotos}catch(e){return 0}}

const PK='kairoth.lat.plegado';
const plegado=()=>{try{return localStorage.getItem(PK)==='1'}catch(e){return false}};

function item(k,href,on,extra){const sv=(k==='supervision'||k==='mi-avance')&&equipo(),n=k==='pendientes'?nPend():k==='avisos'?nAv():sv?+sv[3]||0:0,nom=NOMBRE[k],que=sv?sv[4]:k==='avisos'?'nuevos':'por resolver';
 return`<li><a href="${esc(href)}" class="${on?'on':''}" ${on?'aria-current="page"':''} data-nom="${esc(nom)}" title="${esc(nom)}${n?` (${n})`:''}"><span class="li-ic">${IC[k]||''}</span><span class="li-t">${esc(nom)}</span>${n?`<span class="li-n" aria-label="${n} ${esc(que)}">${n>99?'99+':n}</span>`:''}${extra||''}</a></li>`}
/* lo que se usa de vez en cuando parte plegado; cada equipo recuerda cómo lo dejó */
const GK='kairoth.lat.grupos';
const gruposCerrados=new Set((()=>{try{const L=JSON.parse(localStorage.getItem(GK));if(Array.isArray(L))return L}catch(e){}return['docs','admin','ayuda']})());
let plegadoAqui=null; // el grupo de esta pantalla, si la persona lo plegó a mano
/* Teléfono: la misma condición que usa public/navegacion.css. Acostado y bajo usa el riel de iconos, no la barra. */
const TEL=matchMedia('(max-width:767px) and (min-height:541px),(max-width:767px) and (orientation:portrait)');
function panel(r){const k=clave(r),D=destinos();
 if(TEL.matches)return hoja(k,D);
 const g=(id,t,L)=>{
  if(!L.length)return '';
  const expandido=!gruposCerrados.has(id)||id!==plegadoAqui&&L.some(([x])=>x===k); // el grupo de la pantalla en que estás se muestra abierto
  return `<li class="lg"><h2 class="lg-t"><button type="button" data-nav="grupo" aria-expanded="${expandido}" aria-controls="lat-${id}">${esc(tr(t))}</button></h2>
   <ul id="lat-${id}">${L.map(([x,h])=>item(x,h,x===k)).join('')}</ul></li>`;
 };
 const reducido=modoAmplio(r)?!menuEnDiagrama:plegado();
 const accion=esc(tr(reducido?'Mostrar nombres':'Plegar menú'));
 const cap=A().canW&&!oculto('capturar')?`<a class="lat-cap ${k==='capturar'?'on':''}" href="${esc(hrefCapturar(r))}" ${k==='capturar'?'aria-current="page"':''} data-nom="Capturar" title="Capturar: foto, nota, archivo o análisis"><span class="li-ic">${IC.capturar}</span><span class="li-t">${esc(tr('Capturar'))}</span></a>`:'';
 return`<div class="lat-in"><div class="lat-hd"><span class="lat-tt">${esc(tr('Menú'))}</span><button type="button" class="lat-x" data-nav="cerrar" aria-label="Cerrar el menú">${IC.cerrar}</button></div>${cap}
 <ul class="lat-g">${g('diario','Trabajo diario',D.diario)}${g('lugar',T('lugar.titulo'),D.lugar)}${g('docs','Control y seguimiento',D.docs)}${g('admin','Administración',D.admin.filter(([x])=>x!=='ajustes'))}${g('ayuda','Ayuda y app',D.ayuda.filter(([x])=>x!=='guia'))}</ul>
 <div class="lat-pie"><ul>${item('ajustes','#ajustes',k==='ajustes')}${item('guia','#guia',k==='guia')}</ul>
 <button type="button" class="lat-pl" data-nav="plegar" title="${accion}" aria-label="${accion}" aria-expanded="${!reducido}" aria-controls="lat">${reducido?IC.desplegar:IC.plegar}</button></div></div>`}

/* Menú del teléfono: una hoja con todas las secciones a la vista, sin grupos plegados, más el buscador y la cuenta. */
function hoja(k,D){
 const g=(id,t,L,extra='')=>L.length||extra?`<li class="lg"><h2 class="lg-t">${esc(tr(t))}</h2><ul id="lat-${id}">${L.map(([x,h])=>item(x,h,x===k)).join('')}${extra}</ul></li>`:'';
 const ub=document.getElementById('ub'),empresa=A().EMP().nombre||'';
 const cuenta=ub?`<button type="button" class="lat-yo" data-nav="cuenta"><span class="av" aria-hidden="true">${esc(ub.querySelector('.av')?.textContent||'')}</span><span class="lat-yt"><b>${esc(A().me().name)}</b><small>${esc([ub.querySelector('small')?.textContent,empresa].filter(Boolean).join(' · '))}</small></span><span class="lat-yv">${esc(tr('Mi cuenta'))}</span></button>`:'';
 /* la supervisión de práctica vive en la cabecera de escritorio (practica.js); aquí se ofrece como una entrada más */
 const pr=document.querySelector('#sv-entry button'),n=pr?+pr.querySelector('span')?.textContent||0:0;
 const practica=pr?`<li><button type="button" class="lat-b" data-nav="practica"><span class="li-ic">${IC.practica}</span><span class="li-t">Supervisión de práctica</span>${n?`<span class="li-n" aria-label="${n} nuevas">${n}</span>`:''}</button></li>`:'';
 return`<div class="lat-in"><div class="lat-hd"><span class="lat-tt">${esc(tr('Menú'))}</span><button type="button" class="lat-x" data-nav="cerrar" aria-label="Cerrar el menú">${IC.cerrar}</button></div>
 <div class="lat-g"><button type="button" class="lat-q" data-nav="buscar">${IC.buscar}<span>${esc(tr('Buscar'))} documentos, máquinas o secciones</span></button>${cuenta}
 <ul class="lat-gs">${g('diario','Trabajo diario',D.diario)}${g('lugar',T('lugar.titulo'),D.lugar)}${g('docs','Control y seguimiento',D.docs)}${g('admin','Administración',D.admin)}${g('ayuda','Ayuda y app',D.ayuda,practica)}</ul></div></div>`}

/* barra inferior del celular: cinco accesos; Máquinas queda a un toque desde Capturar y en Menú */
function inferior(r){const k=clave(r),a=A();
 const sel=k==='inicio'||k==='pendientes'?'inicio':k==='procesos'?'procesos':k==='capturar'?'capturar':['manuales','maestra','fuentes','tablero'].includes(k)?'manuales':'menu';
 /* lo que espera en Supervisión o Mi trabajo se avisa en «Menú», donde está la entrada */
 const sv=equipo(),n=sv?+sv[3]||0:0;
 const L=[['inicio','#inicio',tr('Inicio')],['procesos','#procesos',tr('Procesos')],...(a.canW&&!oculto('capturar')?[['capturar',hrefCapturar(r),tr('Capturar')]]:oculto('maquinas')?[]:[['maquinas','#maquinas',tr(T('Equipos'))]]),['manuales','#manuales',tr('Documentos')]];
 const on=x=>x===sel||(x==='maquinas'&&k==='maquinas');
 const visibles=L.filter(([x])=>!oculto(x));
 return visibles.map(([x,h,t])=>`<a href="${esc(h)}" class="${on(x)?'on':''} ${x==='capturar'?'cap':''}" ${on(x)?'aria-current="page"':''}><b aria-hidden="true">${IC[x]}</b><span>${esc(t)}</span></a>`).join('')+
  `<button type="button" class="${visibles.some(([x])=>on(x))?'':'on'}" data-nav="abrir" aria-controls="lat" aria-haspopup="dialog" aria-expanded="false"><b aria-hidden="true">${IC.menu}${n?`<i class="nb">${n>99?'99+':n}</i>`:''}</b><span>${esc(tr('Menú'))}</span>${n?`<span class="sr">, ${n} ${esc(sv[4])} en ${esc(sv[1])}</span>`:''}</button>`}

/* ruta de la pantalla en la cabecera: «Documentos › POEV-REC-001» */
function miga(r){const a=A(),k=clave(r),S=a.S();let det='';
 if(r.startsWith('poev-'))det=r.slice(5).toUpperCase();
 else if(r.startsWith('consulta-'))det='Consulta '+r.slice(9).toUpperCase();
 else if(r.startsWith('entrenar-'))det='Capacitación '+r.slice(9).toUpperCase();
 else if(r.startsWith('proceso-')){const id=decodeURIComponent(r.slice(8));det=id+((S.etapas||{})[id]?' · '+S.etapas[id].nombre:'')}
 else if(r.startsWith('maquina-')){const id=decodeURIComponent(r.slice(8));det=((S.maquinas||{})[id]||{}).nombre||id}
 else if(r.startsWith('persona-'))det=decodeURIComponent(r.slice(8));
 else if(r.startsWith('analizar'))det='Procedimientos importados';
 else if(r.startsWith('puesta')||r==='nuevo-proceso')det='Puesta en marcha';
 else if(r.startsWith('registro-'))det=r.slice(9).toUpperCase();
 else det={notas:'Por clasificar',productos:'Productos',diagramas:'Diagramas',sipoc:'SIPOC',subir:'Subir material',buscar:'',empresa:'Empresa y formato',multirubro:'Rubros','editar-guia':'Editar'}[r]||'';
 const gr=GRUPO[k],pre=gr==='admin'?'Administración':gr==='manuales'?'Documentos':gr==='ayuda'?'Ayuda':'';
 const partes=[[pre,gr==='manuales'?'manuales':''],[NOMBRE[k],k],[det,'']].filter(([t])=>t);
 return partes.map(([t,destino],i)=>i===partes.length-1?`<span aria-current="location">${esc(t)}</span>`:destino?`<a href="${esc(a.volverLista(destino))}">${esc(t)}</a>`:`<span>${esc(t)}</span>`).join('<i aria-hidden="true">›</i>')}

let ultimo='inicio',menuEnDiagrama=false;
const modoAmplio=r=>r==='diagramas'||r.startsWith('entrenar-');
/* Accesos intermedios cuando no se ve ni el lateral ni la barra móvil. */
function atajos(r){
 const a=A(),k=clave(r),lista=[['inicio','#inicio'],['procesos','#procesos'],['maquinas','#maquinas'],['manuales','#manuales']];
 if(a.canW||a.canAprob)lista.push(['indicadores','#indicadores']);
 if(a.canW)lista.push(['capturar',hrefCapturar(r)]);
 return lista.filter(([x])=>!oculto(x)).map(([x,h])=>`<a href="${esc(h)}" ${x===k?'aria-current="page"':''}>${IC[x]}${esc(NOMBRE[x])}</a>`).join('');
}
function dibujar(r){document.body.dataset.ruta=r.split('-')[0];if(ultimo!==r){menuEnDiagrama=false;plegadoAqui=null}ultimo=r;const lat=document.getElementById('lat'),bot=document.getElementById('bot'),tb=document.getElementById('tabs');
 const scroll=lat?.querySelector('.lat-g')?.scrollTop||0;
 if(lat)lat.innerHTML=panel(r);if(bot)bot.innerHTML=inferior(r);if(tb)tb.innerHTML=miga(r);
 const at=document.getElementById('atajos');if(at)at.innerHTML=atajos(r);
 document.body.classList.toggle('lat-min',!modoAmplio(r)&&plegado());
 /* en los diagramas y la capacitación la navegación general se pliega para dar espacio */
 document.body.classList.toggle('lat-auto',modoAmplio(r)&&!menuEnDiagrama);
 // Conserva el punto de lectura del menú sin desplazar la página al cambiar de sección.
 const lista=lat?.querySelector('.lat-g');
 if(lista&&innerWidth>=1200){
   lista.scrollTop=scroll;
   const activo=lista.querySelector('a.on');
   if(activo){
     const caja=lista.getBoundingClientRect(),item=activo.getBoundingClientRect();
     if(item.top<caja.top)lista.scrollTop+=item.top-caja.top-6;
     else if(item.bottom>caja.bottom)lista.scrollTop+=item.bottom-caja.bottom+6;
   }
 }
 if(abierto&&!lat.contains(document.activeElement))cerrar(false);
 /* lo que espera por esta persona, sobre el ícono de la app instalada */
 if(window.INSTALAR){const sv=equipo();INSTALAR.globo(nAv()+(sv?+sv[3]||0:0))}}

/* ---------- cabecera del teléfono ----------
   «Volver» usa el destino que ya ofrece la pantalla en su enlace «← …», así cada módulo sigue decidiendo a dónde vuelve y
   con qué filtros; ese enlace no se repite en la página. Cuando el título sale de la vista pasa a la cabecera. */
let vigia=null,enlace=null;
function cabecera(r,m){
 const top=document.querySelector('header.top'),vol=document.getElementById('vol'),tit=document.getElementById('tit');
 if(!top||!vol||!tit)return;
 const h1=m.querySelector('h1');
 enlace=[...m.querySelectorAll('p a[href^="#"]')].find(a=>/^\s*←/.test(a.textContent)&&(!h1||a.compareDocumentPosition(h1)&4));
 let destino='',nombre='';
 if(enlace){
  destino=enlace.getAttribute('href');nombre=enlace.textContent.replace(/^\s*←\s*/,'').trim();
  const sep=enlace.nextSibling,parrafo=enlace.closest('p');
  enlace.classList.add('vlt');
  if(sep?.nodeType===3){const t=/^\s*·\s*/.exec(sep.data);
   if(t){const s=document.createElement('span');s.className='vsp';s.textContent=t[0];sep.data=sep.data.slice(t[0].length);enlace.after(s)}}
  const resto=parrafo.cloneNode(true);resto.querySelectorAll('.vlt,.vsp').forEach(x=>x.remove());
  parrafo.classList.add('vuelta');parrafo.classList.toggle('vlt-p',!resto.textContent.trim());
  /* las secciones que cuelgan de «Más» se abren desde el menú: ahí se vuelve a la pantalla anterior */
  if(destino==='#mas'){destino=A().previa()||'#inicio';nombre=NOMBRE[clave(destino.slice(1).split('?')[0])]||NOMBRE.inicio}
 }
 vol.hidden=!destino;
 if(destino){vol.href=destino;vol.setAttribute('aria-label','Volver a '+nombre)}
 top.classList.toggle('con-vol',!!destino);
 const texto=h1?h1.textContent.replace(/\s+/g,' ').trim():'';
 tit.innerHTML=`<span>${esc(destino?nombre:A().EMP().nombre||'Kairoth')}</span><b>${esc(texto)}</b>`;
 vigia?.disconnect();top.classList.remove('tit-on');
 if(h1&&texto&&window.IntersectionObserver){
  vigia=new IntersectionObserver(([x])=>top.classList.toggle('tit-on',!x.isIntersecting&&x.boundingClientRect.top<top.offsetHeight),{rootMargin:`-${top.offsetHeight}px 0px 0px 0px`});
  vigia.observe(h1);
 }
}
/* Si la pantalla anterior es justo el destino, «volver» deshace ese paso: así el botón atrás del teléfono no da vueltas. */
function deshacer(href){
 const N=window.navigation,antes=N?.entries&&N.currentEntry?N.entries()[N.currentEntry.index-1]:null;
 if(!antes?.sameDocument||!antes.url||(new URL(antes.url).hash||'#inicio')!==href)return false;
 history.back();return true;
}
function volver(e){
 /* el enlace de la pantalla puede hacer algo más que llevar a otra (cancelar el ingreso de un proceso): se usa ese mismo */
 if(enlace?.isConnected&&Object.keys(enlace.dataset).length){e.preventDefault();enlace.click()}
 else if(deshacer(e.currentTarget.getAttribute('href')))e.preventDefault();
}
document.addEventListener('DOMContentLoaded',()=>{
 document.getElementById('vol')?.addEventListener('click',volver);
 document.getElementById('tit')?.addEventListener('click',()=>{
  if(document.querySelector('header.top').classList.contains('tit-on'))scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'});
  else{const v=document.getElementById('vol');if(!v.hidden)v.click()}
 });
});

/* Botón atrás de Android: cierra lo que está encima (cuenta, diálogo o diagrama a pantalla completa) en vez de salir de
   la pantalla. Pasa por el mismo camino que la tecla Escape, así que un editor con cambios también pregunta.
   Con un teclado de verdad el navegador avisa por las dos vías: ahí manda la tecla, que cierra solo lo de más arriba
   (un menú dentro del editor, por ejemplo) y no lo que está debajo. */
let atras=null,conTecla=false;
addEventListener('keydown',e=>{if(e.key==='Escape'&&e.isTrusted){conTecla=true;setTimeout(()=>{conTecla=false},0)}},true);
const encima=()=>['.um','#modal2 .box','#modal .box','.fxv.max'].map(s=>document.querySelector(s)).find(Boolean);
function vigilar(){
 if(!window.CloseWatcher)return;
 if(!encima()){atras?.destroy();atras=null;return}
 if(atras)return;
 atras=new CloseWatcher();
 atras.onclose=()=>{atras=null;if(!conTecla)encima()?.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));vigilar()};
}
document.addEventListener('DOMContentLoaded',()=>{const v=new MutationObserver(vigilar);
 for(const e of [document.body,document.getElementById('modal'),document.getElementById('modal2')])if(e)v.observe(e,{childList:true})});

let abierto=false,quien=null,vigilaAtras=null;
function abrir(btn){const lat=document.getElementById('lat');if(!lat)return;abierto=true;if(TEL.matches)lat.innerHTML=panel(ultimo);quien=btn||document.activeElement;document.body.classList.add('lat-open');
 lat.setAttribute('role','dialog');lat.setAttribute('aria-modal','true');document.querySelectorAll('[data-nav=abrir]').forEach(b=>b.setAttribute('aria-expanded','true'));
 /* botón atrás de Android: cierra el menú en vez de salir de la pantalla */
 if(window.CloseWatcher){vigilaAtras=new CloseWatcher();vigilaAtras.onclose=()=>{vigilaAtras=null;if(abierto)cerrar()}}
 const f=lat.querySelector('a.on');requestAnimationFrame(()=>{if(abierto)(f?.offsetWidth&&!TEL.matches?f:lat.querySelector('[data-nav=cerrar]'))?.focus({preventScroll:true})})}
function cerrar(devolver=true){const lat=document.getElementById('lat');abierto=false;document.body.classList.remove('lat-open');
 vigilaAtras?.destroy();vigilaAtras=null;
 if(lat){lat.style.transform='';lat.removeAttribute('role');lat.removeAttribute('aria-modal')}document.querySelectorAll('[data-nav=abrir]').forEach(b=>b.setAttribute('aria-expanded','false'));
 if(devolver&&quien&&document.contains(quien))quien.focus();quien=null}

document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-nav]');
 if(b){e.preventDefault();const k=b.dataset.nav;
  if(k==='abrir')abierto?cerrar():abrir(b);
  else if(k==='cerrar')cerrar();
  else if(k==='buscar'){cerrar(false);document.getElementById('gsb')?.click()}
  else if(k==='cuenta'){cerrar();document.getElementById('ub')?.click()}
  else if(k==='practica'){cerrar();document.querySelector('#sv-entry button')?.click()}
  else if(k==='vistas')b.setAttribute('aria-expanded',String(b.getAttribute('aria-expanded')!=='true'));
  else if(k==='grupo'){
   const id=b.getAttribute('aria-controls').slice(4),cerrar=b.getAttribute('aria-expanded')==='true';
   if(cerrar){gruposCerrados.add(id);plegadoAqui=id}else{gruposCerrados.delete(id);if(plegadoAqui===id)plegadoAqui=null}
   try{localStorage.setItem(GK,JSON.stringify([...gruposCerrados]))}catch(x){}
   b.setAttribute('aria-expanded',String(!cerrar));
   if(!cerrar)b.closest('.lg').scrollIntoView({block:'nearest'});
  }
  else if(k==='plegar'){
   if(modoAmplio(ultimo))menuEnDiagrama=!menuEnDiagrama;
   else try{localStorage.setItem(PK,plegado()?'0':'1')}catch(x){}
   dibujar(ultimo);
   document.querySelector('#lat .lat-pl')?.focus()
  }
  return}
 if(abierto){const l=e.target.closest&&e.target.closest('#lat a');if(l)cerrar(false);else if(!e.target.closest('#lat'))cerrar()}});
document.addEventListener('keydown',e=>{
 if(!abierto){
  if(e.key==='Escape'){
   const vistas=e.target.closest?.('.vistas-doc')?.querySelector('[data-nav=vistas][aria-expanded=true]');
   if(vistas?.offsetWidth){vistas.setAttribute('aria-expanded','false');vistas.focus()}
  }
  return;
 }
 if(e.key==='Escape'){e.preventDefault();e.stopPropagation();cerrar();return}
 if(e.key==='Tab'){const f=[...document.querySelectorAll('#lat a,#lat button')].filter(x=>x.offsetParent);if(!f.length)return;
  if(e.shiftKey&&document.activeElement===f[0]){e.preventDefault();f.at(-1).focus()}else if(!e.shiftKey&&document.activeElement===f.at(-1)){e.preventDefault();f[0].focus()}}},true);
/* al pasar a pantalla ancha, el panel deja de ser superpuesto; entre teléfono y tablet cambia de forma */
matchMedia('(min-width:1200px)').addEventListener('change',m=>{if(m.matches&&abierto)cerrar(false)});
TEL.addEventListener('change',()=>{if(abierto)cerrar(false);if(A()?.me().name)dibujar(ultimo)});
/* la hoja del teléfono también se cierra arrastrándola hacia abajo desde su encabezado */
let agarre=null;
document.addEventListener('touchstart',e=>{agarre=abierto&&TEL.matches&&e.target.closest?.('.lat-hd')&&!e.target.closest('button')?e.touches[0].clientY:null},{passive:true});
document.addEventListener('touchmove',e=>{if(agarre!=null)document.getElementById('lat').style.transform=`translateY(${Math.max(0,e.touches[0].clientY-agarre)}px)`},{passive:true});
document.addEventListener('touchend',e=>{if(agarre==null)return;const baja=e.changedTouches[0].clientY-agarre;agarre=null;document.getElementById('lat').style.transform='';if(baja>90)cerrar()});


/* Esquemas de orientación sin información de la empresa. */
function plano(tipo){
 const dibujos={
 maquinas:`<g fill="#19385c"><path d="M54 139v32h10v-32m140 0v32h10v-32M99 122V45h85v77h-12V58h-61v64Z"/>
 <rect x="44" y="123" width="183" height="21" rx="10"/><rect x="119" y="22" width="42" height="23" rx="4"/></g>
 <path stroke="#ffc452" stroke-width="4" d="M140 59v20m-15 2h30"/>
 <path d="M109 44V19h-9" /><circle cx="96" cy="19" r="5" fill="#50d9c4"/>
 <rect x="176" y="59" width="27" height="38" rx="3" fill="#335a83"/><path d="M182 67h15v10h-15Z" fill="#86dfdf"/><circle cx="185" cy="87" r="2" fill="#ffc452"/>
 ${Array.from({length:11},(_,i)=>`<circle cx="${55+i*16}" cy="133" r="4"/>`).join('')}
 ${[59,126,193].map(x=>`<g transform="translate(${x} 95)" fill="#ffbf4b" stroke="#ffdb8c"><rect width="26" height="26" rx="2"/><path d="M9 0v10l4-2 4 2V0" fill="#ffe3a1"/></g>`).join('')}
 <path d="M31 174h210M41 87h39l-6-5m-40-3h22m148 76h31l-6 5" opacity=".6"/>`,
 procesos:`<path d="M73 47h127q14 0 14 14v28q0 11-14 11H68q-14 0-14 14v28q0 11 14 11h127" stroke-width="3" stroke-dasharray="5 6"/>
 ${[[55,47],[147,47],[213,99],[134,99],[55,153],[146,153]].map(([x,y],i)=>`<g transform="translate(${x} ${y})"><rect x="-22" y="-16" width="44" height="32" rx="7" fill="${i===2?'#ffc452':'#22496f'}"/><path d="M-9-4h18M-9 4H4" stroke="${i===2?'#142843':'#c3e6ff'}"/></g>`).join('')}
 <circle cx="216" cy="153" r="17" fill="#176663"/><path d="m208 152 6 6 11-12" stroke="#9dfcea" stroke-width="3"/>`,
 manuales:`<g fill="#1b3f62"><rect x="72" y="32" width="113" height="141" rx="7" transform="rotate(-12 128 103)"/><rect x="85" y="24" width="111" height="142" rx="6"/></g>
 <path d="M100 45h42m-42 37h80m-80 16h62m-62 16h80m-80 16h39m-39 16h26"/>
 <path stroke="#ffc452" stroke-width="6" d="M100 61h63"/><circle cx="193" cy="138" r="31" fill="#164e58" stroke="#7ae3ce"/><path d="m179 137 10 10 20-21" stroke-width="5" stroke="#7ae3ce"/>`
 };
 return `<svg class="k-plano" viewBox="0 0 270 195" aria-hidden="true" fill="none" stroke="#afd5f6" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${dibujos[tipo]}</svg>`;
}
function inicioModulo(tipo,titulo,descripcion,acciones,pasos){
 return `<section class="k-entrada" aria-labelledby="k-iniciar"><div class="k-copia"><span class="k-label">${IC[tipo]} ${NOMBRE[tipo]}</span><h2 id="k-iniciar">${titulo}</h2><p>${descripcion}</p><div class="ux-opciones">${acciones}</div></div>${plano(tipo)}</section>
 <section class="k-ruta"><h2>Cómo funciona</h2><ol>${pasos.map(([t,d],i)=>`<li><b aria-hidden="true">0${i+1}</b><div><h3>${t}</h3><p>${d}</p></div></li>`).join('')}</ol></section>`;
}
window.NAVEG={inicioModulo,secciones,oculto,icono:k=>IC[k]||'',dibujar,cabecera,deshacer,clave,hrefCapturar,abrir,cerrar,vigilar,NOMBRE};
})();
