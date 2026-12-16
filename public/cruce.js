/* Cruce entre los manuales y diagramas subidos de una máquina y lo que se observa en planta (sin IA).
   Lógica pura: la usa la pantalla Máquinas (public/maquinas.js) y la prueban test/cruce.test.js.
   Nada se inventa: lo que sale de un manual cita su fuente (F-001…) y lo observado queda «Observado en planta». */
(function(){
/* Lo que un manual de máquina debe responder para que el operador nunca llegue a un caso que no esté escrito. */
const TEMAS=[
 {id:'descripcion',t:'Qué es y para qué sirve',sec:'descripcion',q:'¿Qué hace la máquina, qué entra y qué sale?',re:/descripci[oó]n|para qu[eé] sirve|principio de funcionamiento|funcionamiento general|generalidades|introducci[oó]n|caracter[ií]sticas t[eé]cnicas|datos t[eé]cnicos/i},
 {id:'controles',t:'Botones, perillas, pantallas y luces',sec:'componentes',q:'¿Qué hace cada botón, perilla, pantalla y luz?',re:/bot[oó]n|pulsador|perilla|selector|panel de control|tablero|pantalla|\bhmi\b|indicador|luz piloto|piloto|interruptor|palanca|mando/i},
 {id:'previas',t:'Antes de partir',sec:'previas',q:'¿Qué se revisa antes de encenderla?',re:/antes de (poner|iniciar|arrancar|operar|usar|encender)|condiciones previas|verificar que|inspecci[oó]n (previa|inicial|diaria)|chequeo|check ?list|lista de verificaci/i},
 {id:'arranque',t:'Encendido y puesta en marcha',sec:'pasos',q:'¿Cómo se enciende y en qué orden?',re:/arranque|arrancar|puesta en marcha|poner en marcha|encender|encendido|iniciar (el )?ciclo|\bstart\b/i},
 {id:'operacion',t:'Operación normal paso a paso',sec:'pasos',q:'¿Qué hace el operador durante el trabajo normal?',re:/operaci[oó]n normal|modo de operaci|procedimiento de operaci|modo autom[aá]tico|modo manual|ciclo de trabajo|instrucciones de (uso|operaci)|operar la/i},
 {id:'parametros',t:'Valores normales y ajustes',sec:'parametros',q:'¿Qué valores debe marcar (temperatura, presión, velocidad, tiempo)?',re:/temperatura|presi[oó]n|velocidad|\brpm\b|caudal|consigna|set ?point|par[aá]metro|ajuste de|rango de trabajo/i},
 {id:'detencion',t:'Apagado normal y parada de emergencia',sec:'detencion',q:'¿Cómo se apaga y cómo se para en una emergencia?',re:/detenci[oó]n|parada|apagar|apagado|paro de emergencia|parada de emergencia|bot[oó]n de emergencia|\bseta\b|\bstop\b/i},
 {id:'errores',t:'Alarmas, códigos de error y qué hacer',sec:'fallas',q:'¿Qué significa cada alarma o código y qué hace el operador?',re:/alarma|c[oó]digo de (error|falla)|\berror\b|falla|fallo|aver[ií]a|soluci[oó]n de problemas|diagn[oó]stico|troubleshoot/i},
 {id:'malUso',t:'Botón o acción equivocada: qué pasa y cómo volver',sec:'advertencias',q:'Si se aprieta un botón equivocado o se hace algo fuera de orden, ¿qué pasa y cómo se vuelve a la normalidad?',re:/no (presione|pulse|apriete|accione|abra|toque|opere|introduzca)|uso indebido|mal uso|uso incorrecto|prohibido|nunca (presione|abra|opere|introduzca|ponga)|por error|equivocad/i},
 {id:'seguridad',t:'Riesgos, seguridad y EPP',sec:'advertencias',q:'¿Qué puede lastimar a alguien y cómo se evita?',re:/seguridad|riesgo|peligro|advertencia|precauci[oó]n|\bepp\b|protecci[oó]n personal|guantes|bloqueo|\bloto\b|atrapamiento|quemadura/i},
 {id:'limpieza',t:'Limpieza y mantención',sec:'limpieza',q:'¿Cómo se limpia y cada cuánto se mantiene?',re:/limpieza|lavado|sanitiz|\bcip\b|mantenci[oó]n|mantenimiento|lubricaci[oó]n|engrase|cambio de filtro/i}
];
const temaDe=id=>TEMAS.find(t=>t.id===id)||null;

/* Qué se anota en planta. Cada tipo cae en un tema por defecto (se puede cambiar). */
const TIPOS_OBS=[
 {id:'paso',t:'Paso que hace el operador',ic:'👣',tema:'operacion'},
 {id:'error',t:'Error, alarma o falla',ic:'🚨',tema:'errores'},
 {id:'malUso',t:'Botón o acción equivocada',ic:'✋',tema:'malUso'},
 {id:'control',t:'Botón, perilla o luz',ic:'🎛',tema:'controles'},
 {id:'dato',t:'Valor o parámetro',ic:'🌡',tema:'parametros'},
 {id:'riesgo',t:'Riesgo o peligro',ic:'⚠',tema:'seguridad'},
 {id:'diferencia',t:'Distinto a lo que dice el manual',ic:'≠',tema:''},
 {id:'nota',t:'Otra nota',ic:'📝',tema:''}
];
const tipoObs=id=>TIPOS_OBS.find(t=>t.id===id)||TIPOS_OBS[TIPOS_OBS.length-1];

/* ---------- texto ---------- */
const sinTilde=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();
const STOP=new Set('para como cuando donde desde hasta sobre entre este esta estos estas ese esa esos esas aquel aquella cual cuales todo toda todos todas otro otra otros otras porque pero sino tambien solo cada debe deben puede pueden hace hacer haya sera seran esta estan tiene tienen tener mismo misma segun antes despues luego mientras durante sin con los las del una unos unas que por mas muy ser son fue han hay sus nos les asi bien ver vez the and with from this that will when into your'.split(' '));
function tokens(s){
 const o=new Set();
 for(const w of sinTilde(s).split(/[^a-z0-9ñ]+/))if(w.length>=4&&!STOP.has(w))o.add(w.length>6?w.slice(0,6):w);
 return o;
}
const recorta=(s,n)=>{s=String(s||'').replace(/\s+/g,' ').trim();return s.length>n?s.slice(0,n-1)+'…':s};

/* Párrafos de un texto: bloques separados por línea en blanco o por un título corto. */
function parrafos(texto){
 const out=[];let buf=[];
 const push=()=>{const t=buf.join(' ').replace(/\s+/g,' ').trim();if(t.length>=12)out.push(t);buf=[]};
 for(const raw of String(texto||'').split(/\r?\n/)){
  const l=raw.trim();
  if(!l){push();continue}
  const titulo=l.length<=60&&!/[.;,]$/.test(l)&&/^(\d+(\.\d+)*[.)]?\s+)?[A-ZÁÉÍÓÚÑ]/.test(l)&&buf.length>2;
  if(titulo)push();
  buf.push(l);
  if(buf.join(' ').length>900)push();
 }
 push();
 return out;
}

/* Códigos de error o alarma escritos en un texto: E01, ER-12, AL 3, F04, «Error 23», «Alarma n.º 5», «código A12». */
const COD1=/\b(ERR|ER|E|ALM|AL|FLT|F)[\s\-]?(\d{1,4})\b/g;
const COD2=/\b(error|alarma|falla|fallo|c[oó]digo)\s*(?:n\.?\s*[°ºo]\.?\s*|nro\.?\s*|#\s*)?:?\s*([A-Z]{0,3})[\s\-]?(\d{1,4})\b/gi;
function normCod(letras,num){
 const L=String(letras||'').toUpperCase(),n=parseInt(num,10);
 if(isNaN(n))return '';
 const P={ERR:'E',ER:'E',ERROR:'E',ALM:'AL',ALARMA:'AL',ALARM:'AL',FLT:'F',FALLA:'F',FALLO:'F',FAULT:'F',CODIGO:'',CÓDIGO:''};
 return (L in P?P[L]:L)+n;
}
const codigo=s=>{const t=String(s||'').trim();if(!t)return'';const m=/^(alarma|alarm|error|falla|fallo|fault|c[oó]digo|[A-Za-z]{0,3})\s*(?:n\.?\s*[°ºo]\.?\s*|nro\.?\s*|#\s*)?[\s\-]?0*(\d{1,4})$/i.exec(t);return m?normCod(m[1],m[2]):''};
function codigos(texto){
 const out=new Map();
 for(const linea of String(texto||'').split(/\r?\n/)){
  const l=linea.trim();if(!l||l.length>400)continue;
  const add=(c)=>{if(c&&!out.has(c))out.set(c,recorta(l,220))};
  for(const m of l.matchAll(COD1))add(normCod(m[1],m[2]));
  for(const m of l.matchAll(COD2))add(normCod(m[2]||m[1],m[3]));
 }
 return out;
}

/* ---------- análisis de los documentos de una máquina ---------- */
/* fuentes: [{id, titulo, texto, orig}] → por tema, los párrafos que lo tratan; y los códigos de error del manual */
function analizar(fuentes){
 const P=[],cods=new Map(),temas={};
 for(const f of fuentes||[]){
  if(!f||!f.texto)continue;
  parrafos(f.texto).forEach((t,i)=>P.push({f:f.id,i,t,tk:tokens(t),orig:f.orig||''}));
  for(const [c,l] of codigos(f.texto))if(!cods.has(c))cods.set(c,{codigo:c,linea:l,f:f.id});
 }
 for(const T of TEMAS){
  const hits=P.filter(p=>T.re.test(p.t));
  // primero los que parecen título del tema (empiezan con la palabra), luego los más cortos (más precisos)
  hits.sort((a,b)=>(T.re.test(b.t.slice(0,40))-T.re.test(a.t.slice(0,40)))||a.t.length-b.t.length);
  temas[T.id]={n:hits.length,extractos:hits.slice(0,4).map(p=>({f:p.f,t:recorta(p.t,420)}))};
 }
 return {parrafos:P,codigos:cods,temas,conTexto:new Set(P.map(p=>p.f)).size};
}

/* Lo más parecido en los manuales a una observación de planta. */
function buscar(an,texto){
 const tk=tokens(texto);if(!tk.size||!an||!an.parrafos.length)return null;
 let mejor=null;
 for(const p of an.parrafos){
  let c=0;for(const w of tk)if(p.tk.has(w))c++;
  if(!c)continue;
  const s=c/tk.size;
  if(!mejor||s>mejor.s||(s===mejor.s&&p.t.length<mejor.t.length))mejor={s,f:p.f,t:p.t};
 }
 return mejor&&mejor.s>=0.2?{...mejor,t:recorta(mejor.t,320),s:Math.round(mejor.s*100)/100}:null;
}

/* Resultado del cruce de una observación: lo que eligió la persona manda; si no eligió, una sugerencia. */
const CRUCE={coincide:'Coincide con el manual',distinto:'Distinto al manual',falta:'No está en el manual'};
function cruzar(an,o){
 const txt=[o.texto,o.codigo,o.accion,o.resultado].filter(Boolean).join(' ');
 let sug='',m=null;
 if(o.tipo==='error'&&codigo(o.codigo)){
  const c=an&&an.codigos.get(codigo(o.codigo));
  if(c){sug='coincide';m={s:1,f:c.f,t:c.linea}}else sug='falta';
 }
 if(!sug){
  m=buscar(an,txt);
  sug=o.tipo==='diferencia'?'distinto':!m?'falta':m.s>=0.5?'coincide':'';
 }
 const estado=o.cruce||sug||'revisar';
 return {estado,sugerido:!o.cruce,sug,match:m};
}

/* ---------- cobertura: ¿está todo cubierto? ---------- */
function temaObs(o){return o.tema||tipoObs(o.tipo).tema||''}
function cobertura(maq,an){
 const obs=(maq&&maq.obs)||[],marca=(maq&&maq.temas)||{};
 return TEMAS.map(T=>{
  const man=(an&&an.temas[T.id])||{n:0,extractos:[]},vistas=obs.filter(o=>temaObs(o)===T.id);
  const m=marca[T.id]||{};
  let estado=m.na?'na':man.n&&vistas.length?'cubierto':man.n?'soloManual':vistas.length?'soloPlanta':'vacio';
  if(m.ok&&estado!=='na')estado='cubierto';
  return {...T,re:undefined,manual:man.n,extractos:man.extractos,obs:vistas.length,estado,nota:m.nota||''};
 });
}
const ESTADO_TEMA={cubierto:['Cubierto','En el manual y visto en planta'],soloManual:['Verificar en planta','Está en el manual, pero aún no lo ves en terreno'],soloPlanta:['Falta en el manual','Lo viste en planta, pero el manual no lo trae'],vacio:['Sin información','Ni el manual ni lo observado lo cubren: pregunta al operador o a mantención'],na:['No aplica','Marcado como no aplica']};

/* Tabla de errores: los del manual y los vistos en planta, cruzados. */
function errores(maq,an){
 const out=new Map();
 for(const [c,x] of (an&&an.codigos)||[])out.set(c,{codigo:c,manual:x.linea,f:x.f,obs:[]});
 for(const o of (maq&&maq.obs)||[]){
  if(o.tipo!=='error')continue;
  const c=codigo(o.codigo)||String(o.codigo||'').trim()||('sin código: '+recorta(o.texto,40));
  if(!out.has(c))out.set(c,{codigo:c,manual:'',f:'',obs:[]});
  out.get(c).obs.push(o);
 }
 return [...out.values()].map(e=>({...e,estado:e.manual&&e.obs.length?'cubierto':e.manual?'soloManual':'soloPlanta',accion:(e.obs.find(o=>o.accion)||{}).accion||''}))
  .sort((a,b)=>({soloPlanta:0,cubierto:1,soloManual:2}[a.estado]-{soloPlanta:0,cubierto:1,soloManual:2}[b.estado])||a.codigo.localeCompare(b.codigo,'es',{numeric:true}));
}

/* Lo que falta para que el manual final no deje al operador sin respuesta. */
function vacios(maq,an){
 const v=[],obs=(maq&&maq.obs)||[];
 for(const c of cobertura(maq,an)){
  if(c.estado==='vacio')v.push({n:'falta',t:`${c.t}: nadie lo ha documentado. ${c.q}`,tema:c.id});
  else if(c.estado==='soloPlanta')v.push({n:'falta',t:`${c.t}: lo viste en planta (${c.obs}) pero ningún manual subido lo trae. Quedará como «Observado en planta» hasta que jefatura lo valide.`,tema:c.id});
  else if(c.estado==='soloManual')v.push({n:'aviso',t:`${c.t}: el manual lo describe, pero todavía no lo has visto en terreno. Verifícalo con el operador.`,tema:c.id});
 }
 for(const e of errores(maq,an)){
  if(e.estado==='soloPlanta')v.push({n:'falta',t:`Error ${e.codigo}: apareció en planta y no está en los manuales subidos.${e.accion?'':' Además falta anotar qué hace el operador.'}`});
  else if(e.estado==='soloManual')v.push({n:'aviso',t:`Error ${e.codigo}: el manual lo nombra; confirma con mantención qué hace el operador si aparece.`});
 }
 obs.forEach(o=>{
  const k=o.n?`Observación ${o.n}`:'Una observación';
  if(o.tipo==='error'&&!String(o.accion||'').trim())v.push({n:'falta',t:`${k} (error${o.codigo?' '+o.codigo:''}): falta qué hizo el operador para resolverlo.`,obs:o.id});
  if(o.tipo==='malUso'&&!String(o.accion||'').trim())v.push({n:'falta',t:`${k} (acción equivocada): falta cómo se volvió a la normalidad.`,obs:o.id});
  if(o.cruce==='distinto')v.push({n:'aviso',t:`${k}: en planta se hace distinto a lo que dice el manual. Decide con jefatura cuál rige y márcalo [CONTRADICCIÓN] hasta resolverlo.`,obs:o.id});
 });
 if(!(maq&&maq.fuentes||[]).length)v.unshift({n:'falta',t:'Todavía no hay manuales ni diagramas de esta máquina. Sube el manual del fabricante o búscalo con «Buscar en internet».'});
 return v;
}

/* ---------- manual final ---------- */
/* Arma el contenido del manual de la máquina con lo observado y lo de los manuales. base: documento en blanco de la app. */
function armar(maq,an,base,opt){
 opt=opt||{};const PC=opt.PC||'[PENDIENTE DE VALIDACIÓN]',CT=opt.CT||'[CONTRADICCIÓN]',hoy=opt.hoy||'';
 const d=base;const obs=[...((maq&&maq.obs)||[])].sort((a,b)=>(a.orden||1e9)-(b.orden||1e9)||String(a.ts).localeCompare(String(b.ts)));
 const OBS='Observado en planta',AUT='Autorizado';
 const fuenteObs=o=>'Observación '+(o.n||'')+(o.ts?' · '+String(o.ts).slice(0,10):'');
 d.titulo=d.titulo||('Operación de '+(maq.nombre||'la máquina'));
 d.maquina=maq.id||'';
 d.sec=d.sec||{};
 const ponSec=(id,partes,orig,fuente)=>{const t=partes.filter(Boolean).join('\n\n').trim();if(t)d.sec[id]={t,origen:orig,fuente}};
 const ext=id=>((an&&an.temas[id])||{extractos:[]}).extractos;
 const desdeManual=id=>{const e=ext(id);return{t:e.map(x=>`${x.t} (${x.f})`),f:[...new Set(e.map(x=>x.f))].join(', ')}};
 const ficha=[maq.marca&&'Marca: '+maq.marca,maq.modelo&&'Modelo: '+maq.modelo,maq.serie&&'N.º de serie: '+maq.serie,maq.ubicacion&&'Ubicación: '+maq.ubicacion].filter(Boolean).join(' · ');
 const de=desdeManual('descripcion');
 ponSec('descripcion',[ficha,maq.funcion,...de.t],de.t.length?AUT:OBS,de.f);
 ponSec('objetivo',[`Operar ${maq.nombre||'la máquina'} en forma segura y estándar, sabiendo qué hacer ante cada alarma, error o acción equivocada.`],OBS,'');
 for(const [tema,sec] of [['previas','previas'],['detencion','detencion'],['limpieza','limpieza']]){
  const m=desdeManual(tema),o=obs.filter(x=>temaObs(x)===tema).map(x=>`${x.texto} (${fuenteObs(x)})`);
  ponSec(sec,[...m.t,...o],m.t.length&&!o.length?AUT:OBS,[m.f,o.length?'observación en planta':''].filter(Boolean).join(', '));
 }
 /* advertencias: riesgos vistos, acciones equivocadas y lo que dice el manual */
 const seg=desdeManual('seguridad'),mal=desdeManual('malUso');
 const riesgos=obs.filter(o=>o.tipo==='riesgo').map(o=>`⚠ ${o.texto}${o.accion?' → Cómo evitarlo: '+o.accion:''}`);
 const malas=obs.filter(o=>o.tipo==='malUso').map(o=>`✋ Acción equivocada: ${o.texto}. Qué pasa: ${o.resultado||PC}. Cómo volver a la normalidad: ${o.accion||PC}`);
 ponSec('advertencias',[...riesgos,...malas,...seg.t,...mal.t],riesgos.length||malas.length?OBS:AUT,[seg.f,mal.f].filter(Boolean).join(', '));
 /* pasos: lo que hace el operador (arranque, operación y apagado, en el orden en que se anotaron) */
 const pasosObs=obs.filter(o=>o.tipo==='paso');
 const errPorPaso={};obs.filter(o=>o.tipo==='error'&&+o.paso>0).forEach(o=>{(errPorPaso[+o.paso]=errPorPaso[+o.paso]||[]).push(o)});
 d.pasos=pasosObs.map((o,i)=>{
  const es=errPorPaso[i+1]||[];
  const s={accion:o.texto,punto:o.punto||'',sim:(o.critico?'★':'')+(o.peligro?'⚠':''),control:o.criterio||'',riesgo:o.peligro?(o.riesgoTxt||PC):'',foto:o.foto||'',origen:OBS,fuente:fuenteObs(o)};
  if(es.length){s.sino=es.map(e=>`${e.codigo?'Si aparece '+e.codigo:'Si falla'}: ${e.accion||PC}`).join(' · ');s.vuelve=es[0].vuelve||''}
  return s;
 });
 /* fallas: cada código del manual y cada error visto */
 d.fallas=errores(maq,an).map(e=>({falla:e.codigo.startsWith('sin código')?recorta((e.obs[0]||{}).texto,80):(e.manual&&e.manual.toUpperCase().replace(/[\s\-]/g,'').includes(e.codigo)?recorta(e.manual,110):e.codigo+(e.manual?' · '+recorta(e.manual,90):'')),
  causa:(e.obs.find(o=>o.causa)||{}).causa||(e.manual?recorta(e.manual,120):PC),
  accion:e.accion||PC,aviso:(e.obs.find(o=>o.aviso)||{}).aviso||PC,
  origen:e.obs.length?OBS:AUT,fuente:[e.f,...e.obs.map(fuenteObs)].filter(Boolean).join(', ')}));
 /* componentes: los botones y mandos que se anotaron */
 d.componentes=obs.filter(o=>o.tipo==='control').map(o=>({comp:recorta(o.texto.split(/[:\-–]/)[0],60),func:o.accion||o.resultado||(o.texto.includes(':')?o.texto.split(':').slice(1).join(':').trim():PC),origen:OBS,fuente:fuenteObs(o)}));
 /* parámetros vistos */
 d.parametros=obs.filter(o=>o.tipo==='dato').map(o=>({param:recorta(o.texto,90),critico:!!o.critico,objetivo:o.valor||PC,rango:o.rango||PC,frec:PC,quien:PC,accion:o.accion||PC,origen:OBS,fuente:fuenteObs(o)}));
 /* diagrama antiguo subido */
 if(opt.diagrama&&!d.diagrama)d.diagrama=opt.diagrama;
 ponSec('referencias',[(maq.fuentes||[]).length?'Manuales, diagramas y documentos de la máquina: '+(maq.fuentes||[]).join(', ')+'.':''],AUT,(maq.fuentes||[]).join(', '));
 /* pendientes: todo vacío o contradicción queda escrito */
 const contra=obs.filter(o=>o.cruce==='distinto').map(o=>`${CT} ${fuenteObs(o)}: en planta «${recorta(o.texto,140)}»; el manual dice otra cosa${o.manualDice?': «'+recorta(o.manualDice,140)+'»':''}.`);
 const pend=[...vacios(maq,an).map(x=>x.t),...contra];
 d.pendientes=pend.map((x,i)=>(i+1)+'. '+x).join('\n');
 d.cambios=[{v:0,fecha:hoy,desc:'Borrador armado desde la ficha de la máquina «'+(maq.nombre||'')+'»: '+pasosObs.length+' pasos observados, '+(maq.fuentes||[]).length+' manual(es)/diagrama(s) y el cruce entre ambos (sin IA)',resp:opt.resp||''}];
 return d;
}

const API={TEMAS,TIPOS_OBS,temaDe,tipoObs,tokens,parrafos,codigos,codigo,analizar,buscar,cruzar,CRUCE,cobertura,ESTADO_TEMA,errores,vacios,armar,temaObs,recorta};
if(typeof module==='object'&&module.exports)module.exports=API;
else window.CRUCE=API;
})();
