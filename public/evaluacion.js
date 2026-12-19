/* Evaluación común de un documento: qué impide enviarlo a revisión, qué impide aprobarlo y qué es solo una sugerencia.
   La usan la ficha, el editor, el diagrama, la lista de documentos, Inicio, la lista de pendientes y el servidor (api/db.js),
   para que todas las pantallas digan lo mismo y el servidor aplique exactamente la regla que la app muestra.

   Cada observación dice: documento, versión, dónde (sección, paso o fila, con el campo exacto del editor), motivo,
   gravedad, qué transición bloquea y qué hacer para corregirla. Un mismo pendiente puede bloquear enviar y aprobar:
   aparece en ambas listas, pero se cuenta una sola vez en el total.

   Política vigente (POLITICA, un solo lugar para cambiarla). Proviene de la regla que ya aplicaban la app y el servidor:
   - Aprobar: secciones obligatorias vacías (servidor), datos [PENDIENTE DE VALIDACIÓN]/[CONTRADICCIÓN], datos técnicos sin
     fuente y datos sin autorizar (app). Se agregan, por ser contenido incompleto que no puede quedar vigente: paso sin acción,
     punto crítico ★ sin criterio y ★ sin «qué hacer si no cumple» (antes el diagrama inventaba una frase genérica).
   - Enviar a revisión: solo la identificación (título y etapa), que el editor ya exigía para guardar.
   - No bloquean: pasos sin foto, alertas de seguridad por revisar a mano y la revisión del modelo del diagrama. */
(function(){
const SEC=typeof module==='object'&&module.exports?require('./secciones'):window.Secciones;
const VC=typeof module==='object'&&module.exports?require('./vocab'):window.Vocab,Origen=VC.Origen; // origen como clave ('autorizado'/'observado'); reconoce también el texto antiguo
const obsT=()=>VC.T('origen.observado').toLowerCase(),autT=()=>VC.T('origen.autorizado');
const {AUTO,sk,sx,conTexto,tablaTiene,vacia}=SEC;
const PC='[PENDIENTE DE VALIDACIÓN]',CT='[CONTRADICCIÓN]',MARCA=/\[PENDIENTE DE VALIDACIÓN\]|\[CONTRADICCIÓN\]/g;
const one=s=>String(s??'').replace(/\s+/g,' ').trim();
const rowFull=r=>Object.values(r||{}).some(v=>typeof v==='string'&&v.trim());

/* tablas estándar (antes en app.js): las columnas «origen» y «fuente» marcan datos técnicos que deben autorizarse */
const fl=a=>a.map(([k,l,t,w,o,e])=>({k,l,t:t||'',w:w||2,o:o||'',e:e||''}));
const TABLAS_BASE={
  responsables:{n:'Responsabilidades',cols:fl([['rol','Rol','',3],['resp','Responsabilidad','',7]])},
  epp:{n:'Elementos de protección personal',cols:fl([['item','EPP / medida','',8],['obl','Obligatorio','chk',2]])},
  errores:{n:'Errores típicos',cols:fl([['error','Error típico'],['cons','Consecuencia'],['evitar','Cómo evitarlo']])},
  registros:{n:'Registros asociados',cols:fl([['reg','Registro / documento'],['cod','Código'],['donde','Dónde se archiva']])},
  equipos:{n:'Equipos, herramientas e insumos',cols:fl([['item','Ítem','',3],['tipo','Tipo (equipo / herramienta / insumo / químico)','',2],['espec','Especificación / código','',3],['cant','Cantidad','',1],['origen','Origen','sel',2],['fuente','Fuente','src',2]])},
  componentes:{n:'Componentes y funciones',cols:fl([['comp','Componente','',3],['func','Función','',4],['origen','Origen','sel',2],['fuente','Fuente','src',2]])},
  parametros:{n:'Parámetros operacionales',cols:fl([['param','Parámetro','',3],['critico','★ crítico','chk',1],['objetivo','Valor objetivo','',2],['rango','Rango aceptable','',2],['frec','Frecuencia','',2],['quien','Quién mide / registro','',2],['accion','Acción si está fuera de rango','',3],['origen','Origen','sel',2],['fuente','Fuente','src',2]])},
  controles:{n:'Puntos de control',cols:fl([['punto','Punto de control','',2],['verif','Qué se verifica','',2],['criterio','Criterio / valor','',2],['frec','Frecuencia','',1],['reg','Registro','',2],['accion','Si no cumple','',3],['origen','Origen','sel',2],['fuente','Fuente','src',2]])},
  fallas:{n:'Fallas y acciones autorizadas',cols:fl([['falla','Falla','',2],['causa','Causa posible','',2],['accion','Acción autorizada','',3],['aviso','A quién avisar','',2],['origen','Origen','sel',2],['fuente','Fuente','src',2]])},
  cambios:{n:'Control de modificaciones',cols:fl([['v','Versión','num',1],['fecha','Fecha','date',2],['desc','Descripción del cambio','',5],['resp','Responsable','',3]])}};
/* las tablas de la empresa (config/campos.tablas) reemplazan o agregan a las estándar */
function tablasDe(campos){const o={};for(const [k,v] of Object.entries(TABLAS_BASE))o[k]=v;
  for(const [k,v] of Object.entries((campos&&campos.tablas)||{}))if(v&&Array.isArray(v.cols)&&v.cols.length)o[k]={n:v.n||(o[k]||{}).n||k,cols:v.cols};return o}

const SEGBAD=/(puente|anula|desactiva|inhabilita|bypass|saltar|salt[ae]rse|retira[rn]?\s+la\s+guarda).{0,50}(seguridad|guarda|protecci|parada|enclavamiento|sensor|LOTO|bloqueo)/i;
/* criterio ★ y riesgo ⚠ de un paso (misma lectura que FLOW.partes, para que el servidor no dependa del dibujo) */
function partes(s){s=s||{};const sim=s.sim||'',ctl=String(s.control||'').trim();
  if(s.riesgo!=null)return{crit:ctl,riesgo:String(s.riesgo||'').trim()};
  return sim.includes('⚠')&&!sim.includes('★')?{crit:'',riesgo:ctl}:{crit:ctl,riesgo:''}}
/* qué hacer si un ★ no cumple, cuando el paso no lo dice: solo lo que el propio documento indica (parámetro crítico o falla) */
function respaldoDe(p){const crit=(p.parametros||[]).find(x=>x&&x.critico&&one(x.accion)),fall=(p.fallas||[]).find(x=>x&&one(x.accion));
  return crit?{t:one(crit.accion),de:'el parámetro crítico «'+one(crit.param||'sin nombre')+'»'}:fall?{t:one(fall.accion),de:'la falla «'+one(fall.falla||'sin nombre')+'»'}:null}

const POLITICA={
  identificacion:{bloquea:['enviar','aprobar'],grav:'bloquea'},
  seccion_vacia:{bloquea:['aprobar'],grav:'bloquea'},
  paso_sin_accion:{bloquea:['aprobar'],grav:'bloquea'},
  pcc_sin_criterio:{bloquea:['aprobar'],grav:'bloquea'},
  pcc_sin_respuesta:{bloquea:['aprobar'],grav:'bloquea'},
  dato_pendiente:{bloquea:['aprobar'],grav:'bloquea'},
  sin_fuente:{bloquea:['aprobar'],grav:'bloquea'},
  sin_autorizar:{bloquea:['aprobar'],grav:'bloquea'},
  pcc_respaldo:{bloquea:[],grav:'sugerencia'},
  paso_sin_foto:{bloquea:[],grav:'sugerencia'},
  alerta_seguridad:{bloquea:[],grav:'revisar'},
  modelo:{bloquea:[],grav:'sugerencia'}
};
const TRANS={enviar:'Enviar a revisión',aprobar:'Aprobar'};
/* Política de requisitos del rubro (config/rubro.politica, la copia el paquete al instalarlo): una planta de alimentos exige
   puntos críticos (PCC) y EPP; un municipio o una oficina no. Sin política guardada, todo se exige: así seguían las
   organizaciones que ya existían, sin cambios. */
const POL_DEF={pcc:true,epp:true,segbad:true};
const politicaDe=ctx=>{const x=(ctx&&ctx.politica)||{},r={...POL_DEF};for(const k of Object.keys(POL_DEF))if(typeof x[k]==='boolean')r[k]=x[k];return r};
/* con la política del rubro, una sección de EPP que no se exige cuenta como opcional */
const opcional=(s,pol)=>!!s.opcional||(s.tabla==='epp'&&!pol.epp);

/* dónde está un campo del documento, con la clave del editor (data-k) y el ancla de su bloque */
function lugar(p,ruta,ctx){
  const sc=ctx.secciones||[],T=ctx.tablas||TABLAS_BASE,[a,b,c]=ruta,secDe=t=>sc.find(s=>s.tabla===t);
  if(a==='sec'){const s=sc.find(s=>sk(s.id)===b);return{tipo:'seccion',sec:b,campo:ruta.join('.'),ancla:'es-'+b,ubic:s?s.t:'Sección '+b}}
  if(a==='pasos'&&/^\d+$/.test(b)){const i=+b;return{tipo:'paso',i,k:c||'accion',campo:ruta.join('.'),ancla:'ep-'+i,ubic:'Paso '+(i+1)}}
  if(a==='pq'){const s=secDe('parametros');return{tipo:'fila',tabla:'pq',i:+b,campo:ruta.join('.'),ancla:s?'es-'+sk(s.id):'es-ident',ubic:(s?s.t:'Parámetros')+' · por producto, fila '+(+b+1)}}
  if(T[a]&&/^\d+$/.test(b)){const s=secDe(a),col=((T[a].cols||[]).find(x=>x.k===c)||{}).l;return{tipo:'fila',tabla:a,i:+b,k:c,campo:ruta.join('.'),ancla:s?'es-'+sk(s.id):'es-ident',ubic:(s?s.t:T[a].n)+' · fila '+(+b+1)+(col?' · '+col:'')}}
  if(a==='pendientes')return{tipo:'campo',campo:'pendientes',ancla:'es-pend',ubic:'Pendientes para validar'};
  if(a==='titulo')return{tipo:'campo',campo:'titulo',ancla:'es-ident',ubic:'Título'};
  if(a==='firmas')return{tipo:'campo',campo:ruta.join('.'),ancla:'es-ident',ubic:'Firmas'};
  return{tipo:'campo',campo:ruta.join('.'),ancla:'es-ident',ubic:a==='cambios'?'Control de modificaciones':'Datos del documento'};
}
/* cada [PENDIENTE DE VALIDACIÓN] o [CONTRADICCIÓN] del documento, con su lugar exacto. El total coincide con la cuenta
   de marcas en todo el documento (la misma que usaban los indicadores). */
function marcas(p,ctx){
  ctx=ctx||{};const out=[];
  const walk=(v,ruta)=>{
    if(typeof v==='string'){const re=new RegExp(MARCA.source,'g');let m;while((m=re.exec(v)))out.push({...lugar(p,ruta,ctx),marca:m[0],extracto:one(v.slice(Math.max(0,m.index-60),m.index+m[0].length+40))});return}
    if(Array.isArray(v))v.forEach((x,i)=>walk(x,[...ruta,String(i)]));
    else if(v&&typeof v==='object')for(const [k,x] of Object.entries(v))walk(x,[...ruta,k]);
  };
  for(const [k,v] of Object.entries(p||{}))if(!['codigo','vigente','aprobacion','envioRevision','retiro'].includes(k))walk(v,[k]);
  return out;
}
const contarMarcas=p=>(JSON.stringify(p||{}).match(MARCA)||[]).length;

/* métricas con nombre propio (antes «12 %» en la lista y «9 de 24» en el editor medían cosas distintas sin decirlo):
   - secciones: obligatorias que tienen contenido o están marcadas «No aplica» / total de obligatorias que se llenan a mano.
     Las automáticas (portada, código, versión, firmas, control de cambios, anexos) se cuentan aparte: no las valida nadie.
   - autorizadas: de las secciones con contenido, cuántas no tienen nada pendiente ni sin autorizar.
   - pasos: total y con foto. */
function metricas(p,ctx){
  const sc=(ctx&&ctx.secciones)||[],pol=politicaDe(ctx),man=sc.filter(s=>!AUTO.includes(s.tabla)),obl=man.filter(s=>!opcional(s,pol));
  const conC=obl.filter(s=>!vacia(p,s)),na=obl.filter(s=>sx(p,s.id).na),ps=p.pasos||[];
  return{secciones:{con:conC.length,total:obl.length,na:na.length,auto:sc.length-man.length,opcionales:man.length-obl.length,pct:obl.length?Math.round(conC.length/obl.length*100):100},
    pasos:{total:ps.length,conFoto:ps.filter(s=>s&&s.foto).length},marcas:contarMarcas(p)};
}

function evaluar(p,ctx){
  p=p||{};ctx=ctx||{};const sc=ctx.secciones||[],T=ctx.tablas||TABLAS_BASE,code=p.codigo||ctx.codigo||'',ver=+p.version||0;
  const pol=politicaDe(ctx),suave=r=>!pol.pcc&&(r==='pcc_sin_criterio'||r==='pcc_sin_respuesta');
  const obs=[],add=(regla,donde,motivo,accion,extra)=>{const P=suave(regla)?{grav:'sugerencia',bloquea:[]}:POLITICA[regla];obs.push({id:regla+':'+(donde.campo||donde.ancla||''),regla,doc:code,version:ver,donde,ubic:donde.ubic,motivo,accion,grav:P.grav,bloquea:P.bloquea.slice(),...(extra||{})})};
  // identificación
  if(!one(p.titulo))add('identificacion',{tipo:'campo',campo:'titulo',ancla:'es-ident',ubic:'Título'},'El documento no tiene título','Escribir el título');
  if(!one(p.etapa))add('identificacion',{tipo:'campo',campo:'etapa',ancla:'es-ident',ubic:'Etapa'},'El documento no tiene etapa','Elegir la etapa');
  // pasos: lo que un operador necesita para hacerlo
  const ps=p.pasos||[],resp=respaldoDe(p);
  ps.forEach((s,i)=>{s=s||{};const N=i+1,L=k=>lugar(p,['pasos',String(i),k],ctx),q=partes(s),star=(s.sim||'').includes('★');
    if(!one(s.accion))add('paso_sin_accion',L('accion'),`El paso ${N} todavía no indica qué se hace`,`Completar paso ${N}`);
    if(star&&!q.crit)add('pcc_sin_criterio',L('control'),`El paso ${N} es punto crítico ★ y no dice cómo se sabe que cumple`,`Escribir el criterio del paso ${N}`);
    if(star&&!one(s.sino)){if(resp)add('pcc_respaldo',L('sino'),`El paso ${N} ★ no dice qué hacer si no cumple: se usa la acción de ${resp.de}`,`Confirmar qué hacer si el paso ${N} no cumple`);
      else add('pcc_sin_respuesta',L('sino'),`El paso ${N} es punto crítico ★ y no dice qué hacer si no cumple (dato pendiente)`,`Completar qué hacer si el paso ${N} no cumple`)}
    if(!s.foto)add('paso_sin_foto',{...L('foto'),campo:'pasos.'+i+'.foto'},`El paso ${N} no tiene foto`,`Agregar foto al paso ${N}`);
  });
  // secciones obligatorias vacías (la regla que ya aplicaba el servidor)
  sc.filter(s=>!opcional(s,pol)&&vacia(p,s)).forEach(s=>add('seccion_vacia',{tipo:'seccion',sec:sk(s.id),campo:s.sinTexto?'':'sec.'+sk(s.id)+'.t',ancla:'es-'+sk(s.id),ubic:s.t},`«${s.t}» está vacía`,'Completar o marcar «No aplica»'));
  // datos marcados como pendientes o contradictorios
  marcas(p,ctx).forEach((m,j)=>add('dato_pendiente',m,`${m.marca===CT?'Dato con contradicción entre fuentes':'Dato pendiente de validación'} en ${m.ubic}`,'Completar el dato con su fuente',{id:'dato_pendiente:'+m.campo+'#'+j,extracto:m.extracto}));
  // datos técnicos: fuente y autorización
  const tec=sc.filter(s=>s.tecnica&&conTexto(sx(p,s.id).t)&&!sx(p,s.id).na);
  for(const [k,t] of Object.entries(T)){if(!(t.cols||[]).some(c=>c.k==='origen'))continue;const c0=(t.cols[0]||{}).k;
    (p[k]||[]).forEach((r,i)=>{if(!rowFull(r))return;const L=lugar(p,[k,String(i),'origen'],ctx),nm=(t.cols[0]||{}).l+': '+(r[c0]||'sin nombre');
      if(!one(r.fuente))add('sin_fuente',lugar(p,[k,String(i),'fuente'],ctx),`${nm} no indica su fuente`,'Indicar la fuente (F-001…)');
      if(!Origen.esAut(r.origen))add('sin_autorizar',L,`${nm}: ${r.origen?obsT():'sin clasificar'}, aún no autorizado`,`Confirmar con el responsable y marcar «${autT()}»`)})}
  ps.forEach((s,i)=>{if(rowFull(s)&&!Origen.esAut(s.origen))add('sin_autorizar',lugar(p,['pasos',String(i),'origen'],ctx),`Paso ${i+1}: ${s.origen?obsT():'sin clasificar'}, aún no autorizado`,`Confirmar con el responsable y marcar «${autT()}»`)});
  tec.forEach(s=>{const x=sx(p,s.id),L={tipo:'seccion',sec:sk(s.id),campo:'sec.'+sk(s.id)+'.origen',ancla:'es-'+sk(s.id),ubic:s.t};
    if(!one(x.fuente))add('sin_fuente',{...L,campo:'sec.'+sk(s.id)+'.fuente'},`«${s.t}» es un dato técnico sin fuente`,'Indicar la fuente (F-001…)');
    if(!Origen.esAut(x.origen))add('sin_autorizar',L,`«${s.t}»: ${x.origen?obsT():'sin clasificar'}, aún no autorizado`,`Confirmar con el responsable y marcar «${autT()}»`)});
  if(pol.segbad&&SEGBAD.test(JSON.stringify([p.sec,p.pasos,p.parametros,p.fallas,p.controles])))add('alerta_seguridad',{tipo:'campo',campo:'',ancla:'es-ident',ubic:'Todo el documento'},'Hay texto que parece hablar de anular o puentear un dispositivo de seguridad: revisarlo a mano; eso nunca se propone.','Revisar el texto');
  // revisión del modelo (diagrama): orienta; lo que ya está arriba no se repite
  const ya=new Set(obs.filter(o=>o.donde.tipo==='paso').map(o=>o.donde.i+':'+o.donde.k));
  (ctx.revision||[]).forEach((x,j)=>{if(x.paso!=null&&(ya.has(x.paso+':'+x.k)||(x.k==='foto')))return;if(x.paso==null&&x.k==='pasos'&&!ps.length&&obs.some(o=>o.regla==='seccion_vacia'&&/pasos/.test(o.donde.sec||'')))return;
    const L=x.paso!=null?lugar(p,['pasos',String(x.paso),x.k||'accion'],ctx):(()=>{const s=sc.find(s=>s.tabla===x.k);return s?{tipo:'seccion',sec:sk(s.id),campo:'',ancla:'es-'+sk(s.id),ubic:s.t}:{tipo:'campo',campo:'',ancla:'es-ident',ubic:'Diagrama'}})();
    add('modelo',L,x.t,x.paso!=null?'Ir al paso '+(x.paso+1):'Revisar',{id:'modelo:'+j,nivel:x.n})});
  const por=t=>obs.filter(o=>o.bloquea.includes(t));
  const enviar=por('enviar'),aprobar=por('aprobar'),bloq=obs.filter(o=>o.bloquea.length);
  return{doc:code,version:ver,obs,enviar,aprobar,sugerencias:obs.filter(o=>o.grav==='sugerencia'),revisar:obs.filter(o=>o.grav==='revisar'),
    total:bloq.length,listo:{enviar:!enviar.length,aprobar:!aprobar.length},metricas:metricas(p,ctx),
    cuenta:{pend:obs.filter(o=>o.regla==='dato_pendiente').length,sinFuente:obs.filter(o=>o.regla==='sin_fuente').length,noAut:obs.filter(o=>o.regla==='sin_autorizar').length,vacias:obs.filter(o=>o.regla==='seccion_vacia').length}};
}
/* lo que bloquea una transición (lo usa el servidor) */
const bloqueos=(p,t,ctx)=>evaluar(p,ctx)[t]||[];
/* fotos de un conjunto de documentos: mismo cálculo para Inicio y la lista de pendientes */
function fotos(docs){const L=[];(docs||[]).forEach(p=>(p.pasos||[]).forEach((s,i)=>L.push({doc:p.codigo,i,foto:!!(s&&s.foto),accion:one(s&&s.accion)})));
  return{total:L.length,con:L.filter(x=>x.foto).length,sin:L.filter(x=>!x.foto)}}

const E={PC,CT,TABLAS_BASE,tablasDe,POLITICA,POL_DEF,politicaDe,TRANS,evaluar,bloqueos,marcas,contarMarcas,metricas,fotos,partes,respaldoDe,lugar,rowFull,SEGBAD};
if(typeof module==='object'&&module.exports)module.exports=E;else window.Evaluacion=E;
})();
