/* Tareas de práctica: tablero, lista, sugerencias automáticas, automatizaciones, importador, plan de práctica, bitácora de horas e informe */
(function(){
const A=()=>window.APP;
const S=()=>A().S();
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const $=s=>document.querySelector(s);
const enc=encodeURIComponent;
const ESTS=['Pendiente','En curso','Bloqueada','Hecha'];
const ESTC={'Pendiente':'#6b747c','En curso':'#1f5fbf','Bloqueada':'#c4162a','Hecha':'#157347'};
const PRIOS=['Alta','Media','Baja'];
const CFG=()=>S().config.tareas||{};
const DEF_CATS=['Levantamiento','Documentación','Validación','Capacitación','Nuevas líneas','Informe de práctica','Reunión','Otro'];
const cats=()=>Array.isArray(CFG().categorias)&&CFG().categorias.length?CFG().categorias:DEF_CATS;
const EVENTOS=[['etapa_nueva','Se crea una etapa (proceso)'],['doc_nuevo','Se crea un documento'],['doc_revision','Un documento pasa a revisión'],['doc_aprobado','Un documento se aprueba'],['nueva_version','Se crea una nueva versión de un documento'],['persona_nueva','Se agrega una persona'],['procesos_completos','Todas las etapas quedan levantadas']];
const DEF_REGLAS=[
 {evento:'etapa_nueva',activo:true,tareas:[{titulo:'Levantar proceso {etapa} · {etapaNombre}',cat:'Levantamiento',prio:'Alta',dias:10,sub:['Recorrer el área y observar el proceso en terreno','Identificar y entrevistar a operadores y supervisor','Fotografiar cada paso del procedimiento y la operación de equipos','Levantar secuencia de trabajo, puntos de control, insumos y parámetros','Completar SIPOC y actividades (el diagrama se dibuja solo)','Validar el levantamiento con operadores y jefatura']}]},
 {evento:'doc_nuevo',activo:true,tareas:[{titulo:'Redactar {codigo}: {titulo}',cat:'Documentación',prio:'Media',dias:7,sub:['Completar las secciones vacías','Agregar una foto por paso (círculo rojo en lo importante)','Describir condiciones operacionales, controles críticos ★ y seguridad ⚠','Resolver los [PENDIENTE DE VALIDACIÓN] con su fuente','Validar en terreno con el operador','Enviar a revisión']}]},
 {evento:'doc_revision',activo:true,tareas:[{titulo:'Conseguir aprobación de {codigo}',cat:'Validación',prio:'Alta',dias:3,sub:['Revisar el documento con jefatura','Corregir observaciones','Registrar la aprobación con firmas']}]},
 {evento:'doc_aprobado',activo:true,tareas:[{titulo:'Implementar en terreno {codigo}',cat:'Capacitación',prio:'Media',dias:10,sub:['Imprimir y dejar la ficha rápida en la estación','Capacitar a cada turno (preparar, mostrar, practicar, verificar)','Evaluar y registrar niveles en la matriz']}]},
 {evento:'nueva_version',activo:true,tareas:[{titulo:'Actualizar capacitación por {codigo} v{version}',cat:'Capacitación',prio:'Media',dias:10,sub:['Avisar el cambio a los turnos','Reevaluar a las personas habilitadas']}]},
 {evento:'persona_nueva',activo:true,tareas:[{titulo:'Inducción y entrenamiento de {nombre}',cat:'Capacitación',prio:'Media',dias:5,sub:['Checklist de inducción del día 1','Demostración en la estación','Práctica supervisada','Evaluación del documento de su estación']}]},
 {evento:'procesos_completos',activo:true,tareas:[{titulo:'Revisar el paquete final de diagramas con jefatura',cat:'Informe de práctica',prio:'Alta',dias:5,sub:['Descargar el paquete final (Diagramas)','Revisarlo con jefatura','Incluirlo en el informe de práctica']}]}];
const reglas=()=>Array.isArray(CFG().reglas)?CFG().reglas:DEF_REGLAS;
const autoLev=()=>CFG().autoLev!==false;
const modoPract=()=>CFG().practica!==false; // módulo «Mi práctica» (se puede apagar en plantas sin practicante)

/* datos de la práctica (ficha de inscripción): todo editable en Tareas → Práctica */
const IND=[['','(sin indicador automático)'],['recorrido','Etapas conocidas en terreno'],['entrevistas','Etapas con operadores entrevistados'],['fotos','Pasos con fotografía'],['pasoapaso','Etapas principales documentadas paso a paso'],['condiciones','Documentos con parámetros, controles y seguridad'],['poev','Documentos aprobados'],['capacitacion','Personas capacitadas (nivel ≥1)'],['nuevalinea','Documentos de nuevas líneas'],['diagramas','Etapas con diagrama de flujo']];
const DEF_PRACT={universidad:'Universidad Autónoma de Chile',carrera:'Ingeniería Civil Industrial',tipo:'Práctica I',cargo:'Procesos',depto:'Producción',inicio:'2026-12-21',fin:'2027-02-26',horas:315,
 objetivo:'Levantar, documentar y estandarizar los procesos operacionales de la planta mediante la elaboración de Procedimientos Estándar Operacional Visual (POEV), con el fin de apoyar la capacitación del personal y la implementación de nuevas líneas y procesos productivos.',
 objetivos:[{t:'Conocer en terreno los procesos productivos de cada área asignada.',ind:'recorrido'},{t:'Identificar y entrevistar a los operadores responsables de cada operación.',ind:'entrevistas'},{t:'Registrar fotográficamente cada etapa de los procesos y la operación de equipos.',ind:'fotos'},{t:'Documentar paso a paso la elaboración de productos desde la recepción de materias primas hasta el producto terminado.',ind:'pasoapaso'},{t:'Describir las condiciones operacionales, controles críticos, medidas de seguridad y parámetros relevantes de cada proceso.',ind:'condiciones'},{t:'Elaborar POEV de las distintas operaciones y equipos de producción.',ind:'poev'},{t:'Generar material visual de apoyo para capacitación y entrenamiento de nuevos colaboradores.',ind:'capacitacion'},{t:'Apoyar la documentación requerida para la implementación de nuevas líneas y mejoras de procesos.',ind:'nuevalinea'}],
 plan:[
  {sem:1,t:'Recorrer las áreas productivas para conocer los procesos operacionales',cat:'Levantamiento',sub:['Recorrer recepción, elaboración, salado, maduración, envasado y bodega','Conocer organigrama, turnos y responsables de cada área','Revisar normas de seguridad, EPP y BPM de la planta']},
  {sem:1,t:'Reunión de inicio con jefatura: alcance, prioridades y nueva línea',cat:'Reunión',sub:['Confirmar qué variedades de producto se elaboran','Definir el orden de levantamiento de las etapas','Acordar el formato y la aprobación de los POEV']},
  {sem:1,t:'Recopilar documentación existente (manuales, instructivos y registros)',cat:'Documentación',sub:['Pedir manuales de los fabricantes de equipos','Pedir los registros de control en uso','Registrar cada uno como fuente en «Subir y armar»']},
  {sem:2,t:'Identificar a los operadores y supervisores responsables de cada operación',cat:'Levantamiento',sub:['Lista de operadores por etapa y turno','Agendar las entrevistas','Cargar al personal en Capacitación']},
  {sem:8,t:'Generar material visual de apoyo para capacitación',cat:'Capacitación',sub:['Imprimir las fichas rápidas de las estaciones','Preparar las evaluaciones por POEV','Capacitar al personal nuevo con los POEV aprobados']},
  {sem:8,t:'Apoyar la documentación de nuevas líneas y mejoras de proceso',cat:'Nuevas líneas',sub:['Identificar las estaciones de la nueva línea','Priorizar sus POEV','Registrar mejoras propuestas']},
  {sem:9,t:'Validar toda la información levantada con operadores y jefaturas',cat:'Validación',sub:['Revisión final de cada POEV','Firmas de aprobación','Archivar versiones']},
  {sem:9,t:'Mantener actualizada la documentación y apoyar su implementación en terreno',cat:'Documentación',sub:['Revisar cambios en terreno','Crear nuevas versiones si corresponde']},
  {sem:10,t:'Descargar y revisar el paquete final de diagramas de flujo',cat:'Informe de práctica',sub:['Mapa general, por producto, por etapa y por documento','Tabla SIPOC']},
  {sem:10,t:'Elaborar el informe de práctica',cat:'Informe de práctica',sub:['Descargar el informe de avance desde la plataforma','Redactar conclusiones y recomendaciones','Adjuntar diagramas, SIPOC y POEV']},
  {sem:10,t:'Presentación final a jefatura y entrega de la documentación',cat:'Reunión',sub:['Preparar presentación','Entregar respaldo de la plataforma']}],
 levDesde:2,levHasta:7};
const pract=()=>{const c=S().config.practica||{},d=structuredClone(DEF_PRACT);for(const [k,v] of Object.entries(c))if(v!==''&&v!=null&&!(Array.isArray(v)&&!v.length))d[k]=v;d.horas=+d.horas||315;d.levDesde=+d.levDesde||2;d.levHasta=+d.levHasta||7;return d};

/* ---------- utilidades ---------- */
const list=()=>Object.entries(S().tareas||{}).map(([id,t])=>({id,...t}));
const today=()=>A().today();
const fmtD=d=>A().fmtD(d);
const due=t=>t.fecha||'';
const vencida=t=>t.estado!=='Hecha'&&t.fecha&&t.fecha<today();
const slug=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^A-Za-z0-9]+/g,'_').replace(/^_|_$/g,'').slice(0,40)||'x';
const fill=(s,v)=>String(s||'').replace(/\{(\w+)\}/g,(m,k)=>v[k]!=null?v[k]:m);
const subProg=t=>{const s=t.sub||[];return s.length?`${s.filter(x=>x.ok).length}/${s.length}`:''};
const estChip=e=>`<span class="chip" style="background:${ESTC[e]||'#6b747c'};color:#fff">${esc(e||'Pendiente')}</span>`;
const prioChip=p=>p?`<span class="chip ${p==='Alta'?'pri-a':''}">${esc(p)}</span>`:'';
const linkOf=t=>{const a=A(),o=[];if(t.etapa)o.push(`<a href="#proceso-${enc(t.etapa)}">${esc(t.etapa)}</a>`);if(t.doc)o.push(`<a href="#poev-${esc(String(t.doc).toLowerCase())}">${esc(t.doc)}</a>`);if(t.persona&&S().personas[t.persona])o.push(`<a href="#persona-${esc(t.persona)}">${esc(S().personas[t.persona].nombre)}</a>`);return o.join(' · ')};
const tfields=()=>{const c=(S().config.campos||{}).tarea;return Array.isArray(c)?c:[]};
const parseD=s=>A().parseD(s);
const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const HOL=['12-25','01-01'];
function weekDue(n){const p=pract(),d=parseD(p.inicio)||new Date();d.setDate(d.getDate()+(n-1)*7);const dow=d.getDay();d.setDate(d.getDate()+((5-dow+7)%7));while(HOL.includes(iso(d).slice(5))||d.getDay()%6===0)d.setDate(d.getDate()-1);const f=p.fin;return f&&iso(d)>f?f:iso(d)}
function weekOf(date){const p=pract(),a=parseD(p.inicio),b=parseD(date);if(!a||!b)return 0;return Math.floor((b-a)/(7*864e5))+1}
function bizDays(a,b){const x=parseD(a),y=parseD(b);if(!x||!y||y<x)return 0;let n=0;const d=new Date(x);while(d<=y){if(d.getDay()%6&&!HOL.includes(iso(d).slice(5)))n++;d.setDate(d.getDate()+1)}return n}

/* ---------- escritura ---------- */
async function put(id,t){return A().write('tareas/'+id,t)}
async function setEstado(id,est){
 const a=A(),t=S().tareas[id];if(!t)return;const upd={estado:est,hecha:est==='Hecha'?today():''};
 if(!await a.write('tareas/'+id,upd,true))return;a.toast(t.titulo.slice(0,40)+': '+est);
 if(autoLev()&&t.etapa)await syncEtapa(t.etapa,{...t,...upd,id});
}
/* automatización: el avance de las tareas mueve el estado del levantamiento de la etapa */
async function syncEtapa(eid,changed){
 const a=A(),e=(S().etapas||{})[eid];if(!e||!window.PROC)return;const lev=e.lev||'Por levantar';
 const ts=list().map(t=>t.id===changed.id?changed:t).filter(t=>t.etapa===eid&&(t.cat==='Levantamiento'||String(t.origen||'').includes('etapa_nueva')));
 if(!ts.length)return;
 if(ts.every(t=>t.estado==='Hecha')){if(['Por levantar','En levantamiento'].includes(lev)){await PROC.setLev(eid,'Levantado');a.toast('Etapa '+eid+' pasa a «Levantado» (todas sus tareas de levantamiento están hechas)')}}
 else if(ts.some(t=>t.estado==='En curso'||t.estado==='Hecha'||(t.sub||[]).some(x=>x.ok))&&lev==='Por levantar')await PROC.setLev(eid,'En levantamiento');
}
async function toggleSub(id,i,ok){
 const a=A(),t=structuredClone(S().tareas[id]);if(!t||!t.sub||!t.sub[i])return;t.sub[i].ok=ok;t.sub[i].f=ok?today():'';
 let est=t.estado||'Pendiente';if(t.sub.every(x=>x.ok)&&est!=='Hecha'){est='Hecha';a.toast('Todas las subtareas listas: tarea «Hecha»')}else if(ok&&est==='Pendiente')est='En curso';else if(!ok&&est==='Hecha')est='En curso';
 t.estado=est;t.hecha=est==='Hecha'?(t.hecha||today()):'';
 const done=await put(id,t);if(done){S().tareas[id]=t;rerender();if(autoLev()&&t.etapa)await syncEtapa(t.etapa,{...t,id})}
}
/* redibuja conservando lo que se está escribiendo en el formulario de la tarea */
function rerender(){const f=document.getElementById('tform'),v={};if(f)f.querySelectorAll('[id]').forEach(e=>{if(e.id!=='te')v[e.id]=e.type==='checkbox'?e.checked:e.value});const ae=document.activeElement&&document.activeElement.dataset.tsub!=null?document.activeElement.dataset.i:null;A().render();for(const [k,x] of Object.entries(v)){const e=document.getElementById(k);if(e){if(e.type==='checkbox')e.checked=x;else e.value=x}}if(ae!=null){const n=document.querySelector(`[data-tsub][data-i="${ae}"]`);if(n)n.focus()}}

/* ---------- motor de automatizaciones ---------- */
function vars(ev,d){const a=A(),v={...d,fecha:fmtD(today())};if(d.etapa||ev==='etapa_nueva'){const eid=ev==='etapa_nueva'?d.id:d.etapa;v.etapa=eid;v.etapaNombre=(ev==='etapa_nueva'&&d.nombre)||a.etName(eid)}if(ev==='persona_nueva')v.nombre=d.nombre;return v}
async function applyEvent(ev,d,opt={}){
 const a=A();
 if(!d){// aplicar a lo que ya existe
  let items=[];
  if(ev==='etapa_nueva')items=a.etapas().filter(e=>!list().some(t=>t.etapa===e.id&&String(t.origen||'').includes('etapa_nueva'))).map(e=>({...e}));
  else if(ev==='doc_nuevo')items=a.activos().filter(p=>p.estado==='Borrador');
  else if(ev==='doc_revision')items=a.activos().filter(p=>p.estado==='En revisión');
  else if(ev==='doc_aprobado')items=a.activos().filter(p=>p.estado==='Aprobado');
  else if(ev==='persona_nueva')items=a.personas();
  else if(ev==='procesos_completos')items=window.FLOW&&FLOW.stats().final?[{}]:[];
  let n=0;for(const it of items)n+=await applyEvent(ev,it,{silent:1});
  a.toast(n?`${n} tarea${n>1?'s':''} creada${n>1?'s':''}`:'No hay nada nuevo para crear');return n;
 }
 const ref=ev==='etapa_nueva'?d.id:ev==='persona_nueva'?d.id:['doc_aprobado','nueva_version'].includes(ev)?(d.codigo+'_v'+(d.version||0)):(d.codigo||'todo');
 const v=vars(ev,d);let n=0;
 for(const [ri,r] of reglas().entries()){if(r.evento!==ev||r.activo===false)continue;
  for(const [k,tp] of (r.tareas||[]).entries()){
   const id=('a_'+ev+'_'+slug(ref)+'_'+ri+'_'+k).slice(0,100);if(S().tareas[id])continue;
   const t={titulo:fill(tp.titulo,v)||'Tarea',desc:fill(tp.desc,v),cat:tp.cat||'Otro',prio:tp.prio||'Media',estado:'Pendiente',resp:fill(tp.resp,v)||'',fecha:opt.fecha||A().addBiz(today(),+tp.dias||5),etapa:ev==='etapa_nueva'?d.id:(d.etapa||''),doc:d.codigo||'',persona:ev==='persona_nueva'?d.id:'',sub:(Array.isArray(tp.sub)?tp.sub:String(tp.sub||'').split('\n')).map(x=>String(x).trim()).filter(Boolean).map(x=>({t:fill(x,v),ok:false})),origen:'auto:'+ev,creada:today()};
   if(await put(id,t))n++}}
 // cierres automáticos
 if(ev==='doc_revision')for(const t of list())if(t.doc===d.codigo&&t.origen==='auto:doc_nuevo'&&t.estado!=='Hecha')await A().write('tareas/'+t.id,{estado:'Hecha',hecha:today()},true);
 if(ev==='doc_aprobado')for(const t of list())if(t.doc===d.codigo&&t.origen==='auto:doc_revision'&&t.estado!=='Hecha')await A().write('tareas/'+t.id,{estado:'Hecha',hecha:today()},true);
 if(n&&!opt.silent)a.toast(`Automatización: ${n} tarea${n>1?'s':''} nueva${n>1?'s':''} en Tareas`);
 return n;
}
window.XEVT=async(name,d)=>{
 const a=A();if(!a.canW)return;
 if(name==='doc_estado'){if(d.estado==='En revisión')return applyEvent('doc_revision',d);if(d.estado==='Aprobado')return applyEvent('doc_aprobado',d);return}
 if(name==='doc_renombrado'){for(const t of list())if(t.doc===d.old)await a.write('tareas/'+t.id,{doc:d.neu},true);return}
 if(name==='etapa_renombrada'){for(const t of list())if(t.etapa===d.old)await a.write('tareas/'+t.id,{etapa:d.neu},true);return}
 if(name==='etapa_estado'){if(d.lev==='Validado'&&autoLev())for(const t of list())if(t.etapa===d.id&&String(t.origen||'').includes('etapa_nueva')&&t.estado!=='Hecha')await a.write('tareas/'+t.id,{estado:'Hecha',hecha:today()},true);return}
 if(EVENTOS.some(e=>e[0]===name))return applyEvent(name,d);
};

/* ---------- sugerencias calculadas con el estado de la plataforma ---------- */
function suggest(){
 const a=A(),out=[],has=k=>list().some(t=>t.origen==='sug:'+k),add=(k,o)=>{if(!has(k))out.push({key:k,prio:'Media',...o})};
 const open=list().filter(t=>t.estado!=='Hecha');
 for(const e of a.etapas()){const l=e.lev||'Por levantar',linked=open.some(t=>t.etapa===e.id);
  if(l==='Por levantar'&&!linked)add('lev_'+e.id,{titulo:`Levantar proceso ${e.id} · ${e.nombre}`,cat:'Levantamiento',etapa:e.id,prio:'Alta'});
  if(l==='En levantamiento'&&!(e.actividades||[]).some(x=>x.desc))add('act_'+e.id,{titulo:`Registrar las actividades de ${e.id} (para su diagrama)`,cat:'Levantamiento',etapa:e.id});
  if(l==='En levantamiento'&&!e.participantes)add('ent_'+e.id,{titulo:`Entrevistar a los operadores de ${e.id} · ${e.nombre}`,cat:'Levantamiento',etapa:e.id});
  if(l==='Levantado')add('val_'+e.id,{titulo:`Validar con el supervisor el levantamiento de ${e.id}`,cat:'Validación',etapa:e.id});}
 for(const p of a.activos()){
  if(p.estado==='Borrador'&&a.vacio(p))add('doc0_'+p.codigo,{titulo:`Levantar el contenido de ${p.codigo}: ${p.titulo}`,cat:'Documentación',doc:p.codigo,etapa:p.etapa});
  else if(p.estado==='Borrador'){const q=a.calidad(p);if(q.pend)add('pend_'+p.codigo+'_'+q.pend,{titulo:`Resolver ${q.pend} datos pendientes en ${p.codigo}`,cat:'Documentación',doc:p.codigo,etapa:p.etapa});const nf=(p.pasos||[]).filter(s=>!s.foto).length;if(nf)add('foto_'+p.codigo+'_'+nf,{titulo:`Tomar ${nf} foto${nf>1?'s':''} para ${p.codigo}`,cat:'Levantamiento',doc:p.codigo,etapa:p.etapa})}
  if(p.estado==='En revisión')add('rev_'+p.codigo+'_'+(p.version||0),{titulo:`Conseguir aprobación de ${p.codigo}`,cat:'Validación',doc:p.codigo,etapa:p.etapa,prio:'Alta'});}
 for(const [id,f] of Object.entries(S().fuentes))if(f.estado==='por revisar')add('fte_'+id,{titulo:`Validar con jefatura la fuente ${id}: ${f.titulo||''}`,cat:'Validación'});
 for(const q of a.quesos()){if(q.seProduce==='Por confirmar'||!q.seProduce)add('qsp_'+q.id,{titulo:`Confirmar si se produce ${q.nombre}`,cat:'Reunión'});const vac=a.qf().filter(f=>f.k!=='notas'&&(q[f.k]===''||q[f.k]==null)).length;if(q.seProduce==='Sí'&&vac)add('qpar_'+q.id+'_'+vac,{titulo:`Completar ${vac} parámetros de ${q.nombre}`,cat:'Levantamiento'})}
 for(const x of a.personas()){const ev=a.addBiz(x.fechaIngreso,3);if(ev&&x.estacion&&a.lv(x,x.estacion)<3)add('eval_'+x.id+'_'+x.estacion,{titulo:`Evaluar a ${x.nombre} en ${x.estacion}`,cat:'Capacitación',persona:x.id,doc:x.estacion,fecha:ev})}
 if(window.FLOW&&FLOW.stats().final)add('pack',{titulo:'Descargar y revisar el paquete final de diagramas de flujo',cat:'Informe de práctica',prio:'Alta'});
 return out;
}
async function fromSug(s){const a=A();return put('t'+a.rid(),{titulo:s.titulo,desc:'',cat:s.cat||'Otro',prio:s.prio||'Media',estado:'Pendiente',resp:'',fecha:s.fecha||a.addBiz(today(),5),etapa:s.etapa||'',doc:s.doc||'',persona:s.persona||'',sub:[],origen:'sug:'+s.key,creada:today()})}

/* ---------- plan de práctica ---------- */
function planPreview(){
 const p=pract(),a=A(),E=[...a.etapas().filter(e=>!(window.FLOW&&FLOW.esApoyo(e))),...a.etapas().filter(e=>window.FLOW&&FLOW.esApoyo(e))];
 const span=Math.max(1,p.levHasta-p.levDesde+1);
 const gen=p.plan.map((x,i)=>({id:'plan_'+i,t:x.t,cat:x.cat,sem:+x.sem||1,fecha:weekDue(+x.sem||1),sub:(Array.isArray(x.sub)?x.sub:String(x.sub||'').split('\n')).filter(Boolean)}));
 const lev=E.map((e,i)=>({e,sem:p.levDesde+Math.floor(i*span/E.length)})).map(o=>({...o,fecha:weekDue(o.sem)}));
 return{gen,lev,p};
}
async function cargarPlan(){
 const a=A(),{gen,lev}=planPreview();let n=0;
 for(const g of gen){if(S().tareas[g.id])continue;if(await put(g.id,{titulo:g.t,desc:'',cat:g.cat||'Otro',prio:'Media',estado:'Pendiente',resp:a.G().elab,fecha:g.fecha,etapa:'',doc:'',persona:'',sub:g.sub.map(t=>({t,ok:false})),origen:'plan',creada:today(),sem:g.sem}))n++}
 for(const l of lev)n+=await applyEvent('etapa_nueva',{...l.e},{fecha:l.fecha,silent:1});
 a.closeModal();a.toast(`Plan de práctica cargado: ${n} tareas nuevas`);T.tab='practica';a.render();
}

/* ---------- indicadores por objetivo ---------- */
function indicador(k){
 const a=A(),E=a.etapas(),P=E.filter(e=>!(window.FLOW&&FLOW.esApoyo(e))),D=a.activos(),pas=D.flatMap(p=>p.pasos||[]),per=a.personas();
 const r=(n,d,l)=>({n,d,pct:d?Math.round(n/d*100):0,l});
 switch(k){
  case'recorrido':return r(E.filter(e=>(e.lev||'Por levantar')!=='Por levantar').length,E.length,'etapas conocidas en terreno');
  case'entrevistas':return r(E.filter(e=>String(e.participantes||'').trim()).length,E.length,'etapas con entrevistados registrados');
  case'fotos':return r(pas.filter(s=>s.foto).length,pas.length,'pasos con foto');
  case'pasoapaso':return r(P.filter(e=>(e.actividades||[]).some(x=>x.desc)).length,P.length,'etapas principales con actividades paso a paso');
  case'condiciones':return r(D.filter(p=>(p.parametros||[]).length&&(p.controles||[]).length).length,D.length,'documentos con parámetros y controles');
  case'poev':return r(D.filter(p=>p.estado==='Aprobado').length,D.length,'documentos aprobados');
  case'capacitacion':return r(per.filter(x=>Object.values(x.niveles||{}).some(v=>v>=1)).length,per.length,'personas con capacitación registrada');
  case'nuevalinea':{const nl=D.filter(p=>p.nuevaLinea);return r(nl.filter(p=>p.estado==='Aprobado').length,nl.length,'documentos de nueva línea aprobados')}
  case'diagramas':return r(E.filter(e=>(e.actividades||[]).some(x=>x.desc)).length,E.length,'etapas con diagrama de flujo');
 }return null;
}
const horasTot=()=>Object.values(S().bitacora||{}).reduce((s,x)=>s+(+x.horas||0),0);

/* ---------- vistas ---------- */
const T={tab:'tablero',q:'',cat:'',etapa:'',est:'',resp:'',hide:true};
/* responsable: texto libre; «mías» compara sin tildes ni mayúsculas con el usuario conectado (nombre o una de sus palabras) */
const nz=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
function mia(t){const me=nz((A().me()||{}).name),r=nz(t.resp);if(!me||!r)return false;const sp=x=>x.split(/[\s.@_-]+/).filter(Boolean);return r===me||sp(r).includes(me)||sp(me).includes(r)}
function resps(conPersonas){const set=new Set(list().map(t=>String(t.resp||'').trim()).filter(Boolean));if(conPersonas){A().personas().forEach(p=>p.nombre&&set.add(p.nombre));const me=(A().me()||{}).name;if(me)set.add(me)}return[...set].sort((a,b)=>a.localeCompare(b,'es'))}
function filt(L){const q=T.q.trim().toLowerCase();return L.filter(t=>(!T.cat||t.cat===T.cat)&&(!T.etapa||t.etapa===T.etapa)&&(!T.est||t.estado===T.est)&&(!T.resp||(T.resp==='__yo'?mia(t):T.resp==='__sin'?!String(t.resp||'').trim():String(t.resp||'').trim()===T.resp))&&(!q||[t.titulo,t.desc,t.resp,t.doc,t.etapa,...(t.sub||[]).map(x=>x.t)].join(' ').toLowerCase().includes(q)))}
const sortT=(a,b)=>(a.fecha||'9999').localeCompare(b.fecha||'9999')||PRIOS.indexOf(a.prio)-PRIOS.indexOf(b.prio)||A().etOrd(a.etapa)-A().etOrd(b.etapa)||String(a.titulo).localeCompare(String(b.titulo));
function filters(){const a=A();return`<div class="filters tf"><input id="tfq" type="search" placeholder="Buscar tarea" value="${esc(T.q)}" aria-label="Buscar tarea"><select data-tf="cat" aria-label="Categoría"><option value="">Todas las categorías</option>${cats().map(c=>`<option ${T.cat===c?'selected':''}>${esc(c)}</option>`).join('')}</select><select data-tf="etapa" aria-label="Etapa"><option value="">Todas las etapas</option>${a.etapas().map(e=>`<option value="${esc(e.id)}" ${T.etapa===e.id?'selected':''}>${esc(e.id+' · '+e.nombre)}</option>`).join('')}</select><select data-tf="resp" aria-label="Responsable"><option value="">Todos los responsables</option><option value="__yo" ${T.resp==='__yo'?'selected':''}>Asignadas a mí</option><option value="__sin" ${T.resp==='__sin'?'selected':''}>Sin responsable</option>${resps().map(r=>`<option value="${esc(r)}" ${T.resp===r?'selected':''}>${esc(r)}</option>`).join('')}</select>${T.tab==='lista'?`<select data-tf="est" aria-label="Estado"><option value="">Todos los estados</option>${ESTS.map(e=>`<option ${T.est===e?'selected':''}>${e}</option>`).join('')}</select>`:`<label class="ck" style="margin:0"><input type="checkbox" data-tf="hide" ${T.hide?'checked':''}> Ocultar hechas antiguas</label>`}</div>`}
function tcard(t){const a=A(),i=ESTS.indexOf(t.estado||'Pendiente');return`<div class="tcard ${vencida(t)?'late':''}"><a href="#tarea-${enc(t.id)}" class="tt">${esc(t.titulo)}</a><div class="row sm" style="gap:6px;margin-top:6px">${t.cat?`<span class="chip">${esc(t.cat)}</span>`:''}${prioChip(t.prio)}${t.fecha?`<span class="${vencida(t)?'pc':'mut'}">${vencida(t)?'Venció ':''}${fmtD(t.fecha)}</span>`:''}${subProg(t)?`<span class="mut">☑ ${subProg(t)}</span>`:''}</div>${linkOf(t)?`<div class="sm" style="margin-top:4px">${linkOf(t)}</div>`:''}
 ${a.canW?`<div class="row" style="gap:4px;margin-top:8px"><button class="sm" data-ta="mv" data-id="${esc(t.id)}" data-to="${esc(ESTS[i-1]||'')}" ${i>0?'':'disabled'} aria-label="Mover a ${esc(ESTS[i-1]||'')}">◀</button><button class="sm" data-ta="mv" data-id="${esc(t.id)}" data-to="${esc(ESTS[i+1]||'')}" ${i<ESTS.length-1?'':'disabled'} aria-label="Mover a ${esc(ESTS[i+1]||'')}">▶</button>${t.estado!=='Hecha'?`<button class="sm" data-ta="mv" data-id="${esc(t.id)}" data-to="Hecha">✓ Hecha</button>`:''}</div>`:''}</div>`}
function tablero(){const cut=(()=>{const d=parseD(today());d.setDate(d.getDate()-7);return iso(d)})(),L=filt(list()).sort(sortT),old=a=>T.hide&&a.estado==='Hecha'&&a.hecha&&a.hecha<cut;
 return filters()+`<div class="kanban">${ESTS.map(e=>{const c=L.filter(t=>(t.estado||'Pendiente')===e&&!old(t));return`<div class="kcol"><h3>${estChip(e)} <span class="mut sm">${c.length}</span></h3>${c.map(tcard).join('')||'<p class="mut sm">Nada aquí.</p>'}</div>`}).join('')}</div>`}
function lista(){const a=A(),L=filt(list()).sort(sortT);
 return filters()+(L.length?a.tbl(['','Tarea','Categoría','Estado','Prioridad','Fecha límite','Vínculo','Subtareas'],L.map(t=>[a.canW?`<input type="checkbox" data-tdone="${esc(t.id)}" ${t.estado==='Hecha'?'checked':''} aria-label="Marcar hecha: ${esc(t.titulo)}">`:'',`<a href="#tarea-${enc(t.id)}">${esc(t.titulo)}</a>`,esc(t.cat),a.canW?`<select data-test="${esc(t.id)}" aria-label="Estado de ${esc(t.titulo)}">${ESTS.map(e=>`<option ${(t.estado||'Pendiente')===e?'selected':''}>${e}</option>`).join('')}</select>`:estChip(t.estado),esc(t.prio),`<span class="${vencida(t)?'pc':''}">${fmtD(t.fecha)}</span>`,linkOf(t),subProg(t)])):'<div class="empty">No hay tareas con estos filtros.</div>')}
function sugeridas(){const a=A(),L=suggest();
 return`<p class="mut">La plataforma revisa lo que falta (etapas sin levantar, documentos con pendientes o sin fotos, revisiones, fuentes por validar, productos sin confirmar, evaluaciones próximas) y te propone tareas. Se actualizan solas.</p>${L.length&&a.canW?`<p><button class="p" data-ta="sug-all">Crear las ${L.length} tareas</button></p>`:''}
 ${L.length?a.tbl(['Tarea sugerida','Categoría','Vínculo',''],L.map((s,i)=>[esc(s.titulo),esc(s.cat),linkOf(s),a.canW?`<button class="sm" data-ta="sug" data-i="${i}">Crear tarea</button>`:''])):'<div class="empty">No hay sugerencias: todo lo detectable ya tiene tarea o está al día.</div>'}`}
function practica(){
 const a=A(),p=pract(),g=a.G(),L=list(),hT=horasTot(),hoy=today();
 const tot=bizDays(p.inicio,p.fin),pas=hoy<p.inicio?0:bizDays(p.inicio,hoy<p.fin?hoy:p.fin),esp=tot?Math.round(p.horas*pas/tot):0;
 const pctD=tot?Math.round(pas/tot*100):0,pctH=Math.min(100,Math.round(hT/p.horas*100)),done=L.filter(t=>t.estado==='Hecha').length,pctT=L.length?Math.round(done/L.length*100):0;
 const plan=L.filter(t=>t.origen==='plan'||String(t.origen||'').includes('etapa_nueva'));
 const weeks={};plan.forEach(t=>{const w=t.sem||weekOf(t.fecha)||0;(weeks[w]=weeks[w]||[]).push(t)});
 const B=Object.entries(S().bitacora||{}).map(([id,x])=>({id,...x})).sort((x,y)=>(y.fecha||'').localeCompare(x.fecha||''));
 const hw={};B.forEach(x=>{const w=weekOf(x.fecha);hw[w]=(hw[w]||0)+(+x.horas||0)});
 return`<div class="row" style="justify-content:space-between"><div><h2 style="margin:0">${esc(p.tipo)} · ${esc(g.elab)}</h2><p class="mut" style="margin:4px 0 0">${esc(p.carrera)} · ${esc(p.universidad)}<br>${esc(g.empresa)} · cargo ${esc(p.cargo)} · departamento ${esc(p.depto)} · jefe directo ${esc(g.aprob)} (${esc(g.aprobCargo)})<br>Del ${fmtD(p.inicio)} al ${fmtD(p.fin)} · ${p.horas} horas</p></div><div class="row">${a.canW?'<button data-ta="pract-ed">Editar datos de la práctica</button>':''}<button class="p" data-ta="informe">Descargar informe de avance</button></div></div>
 <div class="kpis"><div class="card"><b>${pctD}%</b>del período transcurrido (${pas} de ${tot} días hábiles)</div><div class="card"><b class="${hT<esp?'pc':''}">${hT}<span class="mut" style="font-size:18px"> / ${p.horas} h</span></b>horas registradas · esperado a hoy ≈ ${esp} h</div><div class="card"><b>${pctT}%</b>de las tareas hechas (${done} de ${L.length})</div></div>
 <div class="bar lt"><span style="width:${pctH}%;background:var(--ok)" title="Horas"></span></div>
 ${a.canW&&!L.some(t=>t.origen==='plan')?`<div class="card" style="margin:16px 0;border:2px solid var(--y)"><b>Carga tu plan de práctica en un clic</b><p class="sm" style="margin:6px 0">Crea las tareas semanales de tus actividades (recorrido, entrevistas, fotos, POEV, validación, informe) y una tarea de levantamiento por cada etapa, repartidas entre la semana ${p.levDesde} y la ${p.levHasta}. Después puedes cambiar cualquier cosa.</p><button class="p" data-ta="plan">Ver y cargar el plan</button></div>`:''}
 <section><h2>Objetivo general</h2><p>${esc(p.objetivo)}</p><h2>Objetivos específicos y avance</h2>${a.tbl(['Objetivo','Indicador automático','Avance'],p.objetivos.map(o=>{const r=indicador(o.ind);return[esc(o.t),r?`${r.n} de ${r.d} ${esc(r.l)}`:'<span class="mut">Manual</span>',r?`<div class="bar lt sm2"><span style="width:${r.pct}%;background:var(--ok)"></span></div> ${r.pct}%`:'']}))}</section>
 <section><h2>Plan por semana</h2>${Object.keys(weeks).length?Object.keys(weeks).sort((x,y)=>x-y).map(w=>{const ts=weeks[w].sort(sortT),d=ts.filter(t=>t.estado==='Hecha').length;return`<details class="card" style="margin:8px 0" ${+w===weekOf(hoy)?'open':''}><summary><b>Semana ${w}</b> · ${fmtD(weekDue(+w))} · ${d}/${ts.length} hechas${hw[w]?` · ${hw[w]} h registradas`:''}</summary><ul style="list-style:none;padding:0;margin:8px 0 0">${ts.map(t=>`<li style="margin:6px 0">${estChip(t.estado)} <a href="#tarea-${enc(t.id)}">${esc(t.titulo)}</a> <span class="sm mut">${fmtD(t.fecha)}${subProg(t)?' · ☑ '+subProg(t):''}</span></li>`).join('')}</ul></details>`}).join(''):'<p class="mut">Aún no hay plan cargado.</p>'}</section>
 <section><div class="row" style="justify-content:space-between"><h2 style="margin:0">Bitácora de horas (${hT} h)</h2>${a.canW?'<button class="p" data-ta="hora">+ Registrar horas</button>':''}</div>
 ${B.length?a.tbl(['Fecha','Semana','Horas','Actividad','Tarea / etapa',''],B.map(x=>[fmtD(x.fecha),String(weekOf(x.fecha)||''),esc(x.horas),esc(x.act),[x.tarea&&S().tareas[x.tarea]?`<a href="#tarea-${enc(x.tarea)}">${esc(S().tareas[x.tarea].titulo)}</a>`:'',x.etapa?`<a href="#proceso-${enc(x.etapa)}">${esc(x.etapa)}</a>`:''].filter(Boolean).join(' · '),a.canW?`<button class="sm" data-ta="hora" data-id="${esc(x.id)}">Editar</button>`:''])):'<div class="empty">Sin horas registradas. Registra cada día lo que hiciste: sirve para el informe y para cumplir las '+p.horas+' horas.</div>'}</section>`;
}
function auto(){const a=A(),R=RD||reglas();
 return`<p class="mut">Cuando pasa algo en la plataforma, se crean tareas solas con estas plantillas. Puedes cambiar textos, plazos (días hábiles), subtareas, desactivar reglas o agregar otras. Variables: {etapa} {etapaNombre} {codigo} {titulo} {nombre} {version} {fecha}.</p>
 <fieldset><legend>Opciones</legend><label class="ck"><input type="checkbox" id="tauto" ${autoLev()?'checked':''}> El avance de las tareas de levantamiento cambia solo el estado de la etapa (En levantamiento → Levantado) y validar la etapa cierra sus tareas</label><label class="ck"><input type="checkbox" id="tpract" ${modoPract()?'checked':''}> Mostrar «Mi práctica» (plan, bitácora de horas e informe de práctica profesional)</label><label for="tcats">Categorías (una por línea)</label><textarea id="tcats">${esc(cats().join('\n'))}</textarea></fieldset>
 <div id="trules">${R.map((r,ri)=>`<fieldset class="rule"><legend><label class="ck" style="display:inline-flex"><input type="checkbox" data-rk="${ri}.activo" ${r.activo!==false?'checked':''}> Regla ${ri+1}</label></legend>
  <label>Cuando…</label><select data-rk="${ri}.evento">${EVENTOS.map(([k,l])=>`<option value="${k}" ${r.evento===k?'selected':''}>${esc(l)}</option>`).join('')}</select>
  ${(r.tareas||[]).map((t,k)=>`<div class="et" style="margin-top:10px"><div class="r"><input data-rk="${ri}.tareas.${k}.titulo" value="${esc(t.titulo)}" placeholder="Título de la tarea" aria-label="Título"><select data-rk="${ri}.tareas.${k}.cat" aria-label="Categoría">${[...new Set([...cats(),t.cat].filter(Boolean))].map(c=>`<option ${t.cat===c?'selected':''}>${esc(c)}</option>`).join('')}</select><select data-rk="${ri}.tareas.${k}.prio" aria-label="Prioridad">${PRIOS.map(p=>`<option ${t.prio===p?'selected':''}>${p}</option>`).join('')}</select><input data-rk="${ri}.tareas.${k}.dias" type="number" min="0" value="${esc(t.dias)}" placeholder="Plazo (días hábiles)" aria-label="Plazo en días hábiles"><textarea data-rk="${ri}.tareas.${k}.sub" placeholder="Subtareas (una por línea)" aria-label="Subtareas">${esc((Array.isArray(t.sub)?t.sub:String(t.sub||'').split('\n')).join('\n'))}</textarea><button class="x sm" data-ta="rt-del" data-r="${ri}" data-k="${k}">Quitar tarea</button></div></div>`).join('')}
  <div class="row" style="margin-top:8px"><button class="sm" data-ta="rt-add" data-r="${ri}">+ Tarea en esta regla</button>${a.canW?`<button class="sm" data-ta="r-apply" data-ev="${esc(r.evento)}">Aplicar a lo que ya existe</button>`:''}<button class="x sm" data-ta="r-del" data-r="${ri}">Borrar regla</button></div></fieldset>`).join('')}</div>
 ${a.canW?`<div class="row" style="margin-top:12px"><button data-ta="r-add">+ Nueva regla</button><button class="p" data-ta="r-save">Guardar automatizaciones</button><button class="x" data-ta="r-reset">Restablecer las de fábrica</button></div>`:''}`}
let RD=null;// borrador de reglas en edición
function rdraft(){if(!RD)RD=structuredClone(reglas());return RD}
function rsync(){const R=rdraft();document.querySelectorAll('#trules [data-rk]').forEach(el=>{const k=el.dataset.rk.split('.');let x=R;for(let i=0;i<k.length-1;i++)x=x[/^\d+$/.test(k[i])?+k[i]:k[i]];const last=k.at(-1);x[last]=el.type==='checkbox'?el.checked:last==='sub'?el.value.split('\n').map(s=>s.trim()).filter(Boolean):last==='dias'?(+el.value||0):el.value})}
function importar(){const a=A();return`<p class="mut">Pega tu lista de tareas (de un correo, Word o la ficha de práctica). Cada línea es una tarea; las líneas con sangría o que empiezan con «a)», «-» bajo una tarea numerada quedan como subtareas. Una línea que termina en «:» (por ejemplo «Semana 1:») se usa como categoría de las siguientes. Se detectan fechas (21-12-2026), #categoría y @responsable.</p>
 <label for="timp">Lista</label><textarea id="timp" style="min-height:220px" placeholder="1. Recorrer las áreas productivas 21-12-2026&#10;2. Entrevistar operadores #Levantamiento&#10;   - Operador de tina&#10;   - Supervisor de turno">${esc(T.imp||'')}</textarea>
 <div class="row" style="flex-wrap:nowrap"><div style="flex:1"><label for="timc">Categoría por defecto</label><select id="timc">${cats().map(c=>`<option>${esc(c)}</option>`).join('')}</select></div><div style="flex:1"><label for="time">Etapa (opcional)</label><select id="time"><option value=""></option>${a.etapas().map(e=>`<option value="${esc(e.id)}">${esc(e.id+' · '+e.nombre)}</option>`).join('')}</select></div><div style="flex:1"><label for="timf">Fecha límite si no trae</label><input id="timf" type="date"></div></div>
 <div class="row" style="margin-top:10px"><button data-ta="imp-prev">Vista previa</button>${a.canW?'<button class="p" data-ta="imp-ok">Crear tareas</button>':''}</div><div id="timpv"></div>`}
function parseList(txt,defCat){
 const out=[];let cat=defCat||'Otro',last=null,numbered=/^\s*\d{1,3}[.)\-–]\s+/m.test(String(txt));
 for(const raw of String(txt||'').split(/\r?\n/)){
  if(!raw.trim())continue;
  const ind=/^(\s{2,}|\t)/.test(raw),line=raw.trim();
  const isNum=/^(\d{1,3}[.)\-–]|[•▪●*])\s+/.test(line),isSub=/^([a-z][.)]|[-–]\s|o\s)/i.test(line)&&!isNum;
  if(/:$/.test(line)&&!isNum&&line.length<60){cat=line.replace(/:$/,'').trim();last=null;continue}
  let t=line.replace(/^(\d{1,3}[.)\-–]|[•▪●*]|[a-z][.)]|[-–]|o(?=\s))\s*/i,'').trim(),fecha='',tag='',resp='',prio='';
  const m=/(\d{1,2})[-/](\d{1,2})[-/](\d{4})|(\d{4})-(\d{2})-(\d{2})/.exec(t);if(m){fecha=m[4]?`${m[4]}-${m[5]}-${m[6]}`:`${m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`;t=t.replace(m[0],'').trim()}
  t=t.replace(/#([\wáéíóúñÁÉÍÓÚÑ]+)/g,(x,c)=>{tag=c;return''}).replace(/@([\wáéíóúñÁÉÍÓÚÑ.]+)/g,(x,c)=>{resp=c;return''}).replace(/\((alta|urgente)\)|!+$/i,()=>{prio='Alta';return''}).replace(/\s{2,}/g,' ').replace(/[\s,;-]+$/,'').trim();
  if(!t)continue;
  if(last&&(ind||(isSub&&numbered))){last.sub.push({t,ok:false});continue}
  last={titulo:t,cat:tag?(cats().find(c=>c.toLowerCase()===tag.toLowerCase())||tag):cat,fecha,resp,prio:prio||'Media',sub:[]};out.push(last);
 }
 return out;
}
function vTareas(){
 const a=A(),L=list(),open=L.filter(t=>t.estado!=='Hecha'),late=open.filter(vencida),wk=open.filter(t=>t.fecha&&t.fecha>=today()&&t.fecha<=a.addBiz(today(),5)),done=L.length-open.length,sg=suggest().length;
 const tabs=[['tablero','Tablero'],['lista','Lista'],...(modoPract()?[['practica','Mi práctica']]:[]),['sugeridas',`Sugeridas${sg?' ('+sg+')':''}`],['auto','Automatización'],['importar','Importar lista']];
 const b=T.tab==='lista'?lista():T.tab==='practica'&&modoPract()?practica():T.tab==='sugeridas'?sugeridas():T.tab==='auto'?auto():T.tab==='importar'?importar():tablero();
 return`<div class="row" style="justify-content:space-between"><h1>Tareas</h1><div class="row">${a.canW?'<button class="p" data-ta="nueva">+ Tarea</button>':''}<button data-ta="csv">CSV</button></div></div>
 <div class="kpis"><div class="card"><b>${open.length}</b>abiertas</div><div class="card"><b class="${late.length?'pc':''}">${late.length}</b>vencidas</div><div class="card"><b>${wk.length}</b>vencen en los próximos 5 días hábiles</div><div class="card"><b>${L.length?Math.round(done/L.length*100):0}%</b>hechas (${done} de ${L.length})</div></div>
 <div class="subtabs">${tabs.map(([k,l])=>`<button class="${T.tab===k?'on':''}" data-ta="tab" data-t="${k}">${l}</button>`).join('')}</div>${b}`;
}
function vTarea(id){
 const a=A(),t=S().tareas[id];if(!t)return`<p>No existe la tarea. <a href="#tareas">Volver</a></p>`;
 const sub=t.sub||[];
 return`<p class="sm"><a href="#tareas">← Tareas</a></p><div class="row">${estChip(t.estado)}${prioChip(t.prio)}${t.cat?`<span class="chip">${esc(t.cat)}</span>`:''}${t.origen?`<span class="chip">${esc(String(t.origen).startsWith('auto:')?'Creada por automatización':String(t.origen).startsWith('sug:')?'Desde sugerencia':t.origen==='plan'?'Plan de práctica':t.origen==='import'?'Importada':'Manual')}</span>`:''}</div>
 <h1 style="margin-top:8px">${esc(t.titulo)}</h1>${linkOf(t)?`<p>${linkOf(t)}</p>`:''}
 <section><h2>Subtareas ${subProg(t)?'('+subProg(t)+')':''}</h2>${sub.length?sub.map((x,i)=>`<label class="ck"><input type="checkbox" data-tsub="${esc(id)}" data-i="${i}" ${x.ok?'checked':''} ${a.canW?'':'disabled'}> <span style="${x.ok?'text-decoration:line-through;color:var(--mut)':''}">${esc(x.t)}</span> ${x.f?`<span class="sm mut">${fmtD(x.f)}</span>`:''}</label>`).join(''):'<p class="mut">Sin subtareas.</p>'}<p class="sm mut">Al marcar la primera pasa a «En curso»; al marcar todas, a «Hecha».</p></section>
 ${a.canW?`<section><h2>Editar</h2>${form(t,id)}</section>`:`<p>${esc(t.desc||'')}</p>`}`;
}
function form(t,id){const a=A(),sub=t.sub||[];
 return`<div id="tform"><label for="tt">Título</label><input id="tt" value="${esc(t.titulo)}"><label for="td">Descripción</label><textarea id="td">${esc(t.desc)}</textarea>
 <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,190px),1fr));gap:10px"><div><label for="tc">Categoría</label><input id="tc" list="tcl" value="${esc(t.cat||cats()[0])}"><datalist id="tcl">${cats().map(c=>`<option value="${esc(c)}">`).join('')}</datalist></div><div><label for="te">Estado</label><select id="te" data-o="${esc(t.estado||'Pendiente')}">${ESTS.map(e=>`<option ${(t.estado||'Pendiente')===e?'selected':''}>${e}</option>`).join('')}</select></div><div><label for="tp">Prioridad</label><select id="tp">${PRIOS.map(p=>`<option ${(t.prio||'Media')===p?'selected':''}>${p}</option>`).join('')}</select></div><div><label for="tf">Fecha límite</label><input id="tf" type="date" value="${esc(t.fecha)}"></div><div><label for="tr">Responsable</label><input id="tr" list="trl" value="${esc(t.resp)}" autocomplete="off"><datalist id="trl">${resps(true).map(r=>`<option value="${esc(r)}">`).join('')}</datalist></div><div><label for="th">Horas estimadas</label><input id="th" type="number" step="0.5" min="0" value="${esc(t.horas)}"></div></div>
 <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:10px"><div><label for="tet">Etapa</label><select id="tet"><option value=""></option>${a.etapas().map(e=>`<option value="${esc(e.id)}" ${t.etapa===e.id?'selected':''}>${esc(e.id+' · '+e.nombre)}</option>`).join('')}</select></div><div><label for="tdo">Documento</label><select id="tdo"><option value=""></option>${a.poevs().map(p=>`<option value="${esc(p.codigo)}" ${t.doc===p.codigo?'selected':''}>${esc(p.codigo+' · '+p.titulo)}</option>`).join('')}</select></div><div><label for="tpe">Persona</label><select id="tpe"><option value=""></option>${a.personas().map(p=>`<option value="${esc(p.id)}" ${t.persona===p.id?'selected':''}>${esc(p.nombre)}</option>`).join('')}</select></div></div>
 ${tfields().map(f=>a.fieldInput(f,(t.extra||{})[f.k],'tx_')).join('')}
 <label for="ts">Subtareas (una por línea; las ya marcadas se conservan)</label><textarea id="ts">${esc(sub.map(x=>x.t).join('\n'))}</textarea>
 <label for="tn">Notas</label><textarea id="tn">${esc(t.notas)}</textarea>
 <p class="row"><button class="p" data-ta="guardar" data-id="${esc(id||'')}">Guardar</button>${id?`<button class="x" data-ta="borrar" data-id="${esc(id)}">Borrar tarea</button>`:''}</p></div>`}
async function saveForm(id){
 const a=A(),old=id?S().tareas[id]:{},v=x=>a.val(x);if(!v('tt')){a.toast('Escribe el título');return}
 const prev=Object.fromEntries((old.sub||[]).map(x=>[x.t,x]));
 const te=document.getElementById('te'),est=id&&te&&te.value===te.dataset.o?(old.estado||'Pendiente'):v('te');
 const t={...old,titulo:v('tt'),desc:v('td'),cat:v('tc'),estado:est,prio:v('tp'),fecha:v('tf'),resp:v('tr'),horas:v('th'),etapa:v('tet'),doc:v('tdo'),persona:v('tpe'),notas:v('tn'),sub:v('ts').split('\n').map(s=>s.trim()).filter(Boolean).map(s=>prev[s]||{t:s,ok:false}),extra:{...(old.extra||{}),...Object.fromEntries(tfields().map(f=>[f.k,a.fieldVal(f,'tx_')]))}};
 t.hecha=t.estado==='Hecha'?(old.hecha||today()):'';if(!id){t.origen='manual';t.creada=today()}
 const nid=id||'t'+a.rid();
 if(await put(nid,t)){a.closeModal();a.toast('Tarea guardada');if(autoLev()&&t.etapa&&old.estado!==t.estado)await syncEtapa(t.etapa,{...t,id:nid});if(!id)location.hash='tarea-'+enc(nid);else a.render()}
}
function horaForm(id){const a=A(),x=id?S().bitacora[id]:{fecha:today(),horas:''};
 a.modal(id?'Editar registro de horas':'Registrar horas',`<div class="row" style="flex-wrap:nowrap"><div style="flex:1"><label for="hf">Fecha</label><input id="hf" type="date" value="${esc(x.fecha)}"></div><div style="flex:1"><label for="hh">Horas</label><input id="hh" type="number" step="0.5" min="0" max="24" value="${esc(x.horas)}"></div></div><label for="ha">¿Qué hiciste?</label><textarea id="ha">${esc(x.act)}</textarea><label for="ht">Tarea (opcional)</label><select id="ht"><option value=""></option>${list().filter(t=>t.estado!=='Hecha'||t.id===x.tarea).sort(sortT).map(t=>`<option value="${esc(t.id)}" ${x.tarea===t.id?'selected':''}>${esc(t.titulo)}</option>`).join('')}</select><label for="he">Etapa (opcional)</label><select id="he"><option value=""></option>${a.etapas().map(e=>`<option value="${esc(e.id)}" ${x.etapa===e.id?'selected':''}>${esc(e.id+' · '+e.nombre)}</option>`).join('')}</select><p class="row"><button class="p" data-ta="hora-ok" data-id="${esc(id||'')}">Guardar</button>${id?`<button class="x" data-ta="hora-del" data-id="${esc(id)}">Borrar</button>`:''}</p>`)}
function practForm(){const a=A(),p=pract();
 a.modal('Datos de la práctica',`<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:10px">${[['universidad','Universidad'],['carrera','Carrera'],['tipo','Tipo de práctica'],['cargo','Cargo'],['depto','Departamento'],['inicio','Fecha de inicio','date'],['fin','Fecha de término','date'],['horas','Horas totales','num'],['levDesde','Levantamiento desde la semana','num'],['levHasta','Levantamiento hasta la semana','num']].map(([k,l,t])=>`<div><label for="pr_${k}">${l}</label><input id="pr_${k}" ${t==='date'?'type="date"':t==='num'?'type="number" min="0"':''} value="${esc(p[k])}"></div>`).join('')}</div>
 <p class="sm mut">Nombre del estudiante, empresa y jefe directo se cambian en Configuración → General.</p><label for="pr_objetivo">Objetivo general</label><textarea id="pr_objetivo">${esc(p.objetivo)}</textarea>
 <fieldset><legend>Objetivos específicos</legend><div class="et" id="pobj">${p.objetivos.map((o,i)=>`<div class="r"><textarea data-po="${i}" aria-label="Objetivo ${i+1}">${esc(o.t)}</textarea><select data-poi="${i}" aria-label="Indicador ${i+1}">${IND.map(([k,l])=>`<option value="${k}" ${o.ind===k?'selected':''}>${esc(l)}</option>`).join('')}</select></div>`).join('')}<div class="r"><textarea data-po="new" placeholder="Nuevo objetivo (opcional)" aria-label="Nuevo objetivo"></textarea><select data-poi="new" aria-label="Indicador del nuevo objetivo">${IND.map(([k,l])=>`<option value="${k}">${esc(l)}</option>`).join('')}</select></div></div><p class="sm mut">Deja un objetivo vacío para quitarlo.</p></fieldset>
 <fieldset><legend>Plan semanal (tareas que crea «Cargar plan»)</legend><p class="sm mut">Una fila por tarea: semana, título, categoría y subtareas (una por línea). Las tareas de levantamiento de cada etapa se agregan solas.</p><div class="et">${p.plan.map((x,i)=>`<div class="r"><input data-pp="${i}.sem" type="number" min="1" value="${esc(x.sem)}" aria-label="Semana"><input data-pp="${i}.t" value="${esc(x.t)}" aria-label="Título"><input data-pp="${i}.cat" value="${esc(x.cat)}" list="tcl2" aria-label="Categoría"><textarea data-pp="${i}.sub" aria-label="Subtareas">${esc((Array.isArray(x.sub)?x.sub:[]).join('\n'))}</textarea></div>`).join('')}<div class="r"><input data-pp="new.sem" type="number" min="1" placeholder="Semana" aria-label="Semana nueva"><input data-pp="new.t" placeholder="Nueva tarea del plan" aria-label="Título nuevo"><input data-pp="new.cat" list="tcl2" placeholder="Categoría" aria-label="Categoría nueva"><textarea data-pp="new.sub" placeholder="Subtareas" aria-label="Subtareas nuevas"></textarea></div></div><datalist id="tcl2">${cats().map(c=>`<option value="${esc(c)}">`).join('')}</datalist><p class="sm mut">Deja el título vacío para quitar una fila.</p></fieldset>
 <p class="row"><button class="p" data-ta="pract-ok">Guardar</button></p>`)}
async function practOk(){
 const a=A(),d={};['universidad','carrera','tipo','cargo','depto','inicio','fin','horas','levDesde','levHasta','objetivo'].forEach(k=>d[k]=a.val('pr_'+k));
 d.objetivos=[...document.querySelectorAll('[data-po]')].map(el=>({t:el.value.trim(),ind:document.querySelector(`[data-poi="${el.dataset.po}"]`).value})).filter(o=>o.t);
 const rows={};document.querySelectorAll('[data-pp]').forEach(el=>{const [i,k]=el.dataset.pp.split('.');(rows[i]=rows[i]||{})[k]=k==='sub'?el.value.split('\n').map(s=>s.trim()).filter(Boolean):k==='sem'?(+el.value||1):el.value.trim()});
 d.plan=Object.entries(rows).sort((x,y)=>(x[0]==='new')-(y[0]==='new')).map(([,r])=>r).filter(r=>r.t);
 if(await a.write('config/practica',d)){a.closeModal();a.toast('Datos de la práctica guardados')}
}
async function informe(){
 const a=A(),p=pract(),g=a.G(),L=list(),hT=horasTot(),E=a.etapas(),D=a.poevs();
 const B=Object.values(S().bitacora||{}),hw={};B.forEach(x=>{const w=weekOf(x.fecha);hw[w]=(hw[w]||0)+(+x.horas||0)});
 const t=(head,rows)=>`<table><thead><tr>${head.map(x=>`<th>${esc(x)}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map(c=>`<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
 const byCat={};L.forEach(x=>{const c=x.cat||'Otro';byCat[c]=byCat[c]||{n:0,d:0};byCat[c].n++;if(x.estado==='Hecha')byCat[c].d++});
 const html=`<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Informe de avance de práctica</title><style>body{font:15px/1.45 system-ui,Segoe UI,Arial,sans-serif;padding:24px;color:#111;background:#fff;max-width:1000px;margin:auto}h1{font-size:24px}h2{font-size:18px;margin-top:22px;border-bottom:2px solid #f2c300;padding-bottom:4px}table{border-collapse:collapse;width:100%;margin:8px 0 18px;font-size:13px}th{background:#f3f4f6;text-align:left}th,td{border:1px solid #ccc;padding:5px 7px;vertical-align:top}button{font:inherit;padding:8px 14px;border-radius:8px;border:1px solid #333;background:#f2c300;cursor:pointer}.flowbox svg{max-width:100%;height:auto}@media print{.noprint{display:none}.pb{page-break-before:always}}</style></head><body><p class="noprint"><button class="p" onclick="print()">Imprimir o guardar como PDF</button></p>
 <h1>Informe de avance de práctica profesional</h1><p><b>${esc(g.elab)}</b> · ${esc(p.carrera)} · ${esc(p.universidad)} · ${esc(p.tipo)}</p>
 ${t(['Dato','Valor'],[['Empresa',esc(g.empresa)],['Área',esc(g.area)],['Cargo / departamento',esc(p.cargo+' / '+p.depto)],['Jefe directo',esc(g.aprob+' · '+g.aprobCargo)],['Período',`${fmtD(p.inicio)} al ${fmtD(p.fin)}`],['Horas registradas',`${hT} de ${p.horas} (${Math.round(hT/p.horas*100)} %)`],['Fecha del informe',fmtD(today())]])}
 <h2>Objetivo general</h2><p>${esc(p.objetivo)}</p><h2>Objetivos específicos y avance</h2>${t(['Objetivo','Avance medido en la plataforma'],p.objetivos.map(o=>{const r=indicador(o.ind);return[esc(o.t),r?`${r.n} de ${r.d} ${esc(r.l)} (${r.pct} %)`:'—']}))}
 <h2>Procesos levantados</h2>${t(['Etapa','Levantamiento','Actividades','Responsable','Entrevistados'],E.map(e=>[esc(e.id+' · '+e.nombre),esc(e.lev||'Por levantar'),String((e.actividades||[]).filter(x=>x.desc).length),esc(e.resp||''),esc(e.participantes||'')]))}
 <h2>Documentos (POEV y otros)</h2>${t(['Código','Título','Estado','Versión','Pasos','Con foto'],D.map(x=>[esc(x.codigo),esc(x.titulo),esc(x.estado||'Borrador'),'v'+esc(x.version||0),String((x.pasos||[]).length),String((x.pasos||[]).filter(s=>s.foto).length)]))}
 <h2>Tareas por categoría</h2>${t(['Categoría','Hechas','Total'],Object.entries(byCat).map(([c,v])=>[esc(c),String(v.d),String(v.n)]))}
 <h2>Tareas realizadas</h2>${t(['Fecha','Tarea','Categoría'],L.filter(x=>x.estado==='Hecha').sort((x,y)=>(x.hecha||'').localeCompare(y.hecha||'')).map(x=>[fmtD(x.hecha),esc(x.titulo),esc(x.cat)]))}
 <h2>Pendientes</h2>${t(['Fecha límite','Tarea','Estado'],L.filter(x=>x.estado!=='Hecha').sort(sortT).map(x=>[fmtD(x.fecha),esc(x.titulo),esc(x.estado||'Pendiente')]))}
 <h2>Horas por semana</h2>${t(['Semana','Horas'],Object.keys(hw).sort((x,y)=>x-y).map(w=>[String(w),String(hw[w])]))}
 ${window.FLOW?`<h2 class="pb">Mapa general del proceso</h2><div class="flowbox">${a.safe(FLOW.mapaSVG)}</div>`:''}</body></html>`;
 try{await a.dl.save({filename:'Informe_avance_practica_'+today()+'.html',data:html});a.toast('Informe descargado. Ábrelo y usa «Imprimir o guardar como PDF».')}catch(e){if(!e||e.code!=='declined')a.toast(e.message)}
}
async function csv(){const a=A(),q=v=>'"'+String(v??'').replace(/"/g,'""')+'"',L=list().sort(sortT);
 const lines=[['Título','Categoría','Estado','Prioridad','Fecha límite','Responsable','Etapa','Documento','Subtareas','Hecha el','Origen'].map(q).join(';'),...L.map(t=>[t.titulo,t.cat,t.estado,t.prio,a.fmtD(t.fecha),t.resp,t.etapa,t.doc,(t.sub||[]).map(x=>(x.ok?'[x] ':'[ ] ')+x.t).join(' | '),a.fmtD(t.hecha),t.origen].map(q).join(';'))];
 try{await a.dl.save({filename:'Tareas_'+today()+'.csv',data:'﻿'+lines.join('\r\n')})}catch(e){if(!e||e.code!=='declined')a.toast(e.message)}}

/* inicio: próximas tareas */
function home(){const a=A(),all=list().filter(t=>t.estado!=='Hecha').sort(sortT),mine=all.filter(mia),open=(mine.length?mine:all).slice(0,6),late=(mine.length?mine:list()).filter(vencida).length;
 if(!list().length)return a.canW?`<section class="card" style="margin:18px 0"><h2 style="margin:0 0 6px">${modoPract()?'Tus tareas de práctica':'Tareas'}</h2><p style="margin:0">Aún no hay tareas. ${modoPract()?'<a href="#tareas" data-ta="go-practica">Carga tu plan de práctica</a> o ':''}<a href="#tareas" data-ta="go-importar">pega tu lista</a>.</p></section>`:'';
 return`<section class="card" style="margin:18px 0"><div class="row" style="justify-content:space-between"><h2 style="margin:0">${mine.length?'Mis próximas tareas':'Próximas tareas'}</h2><a href="#tareas"${mine.length?' data-ta="go-mias"':''}>${mine.length?`Ver mis ${mine.length} tarea${mine.length>1?'s':''}${all.length>mine.length?' · '+(all.length-mine.length)+' del equipo':''}`:'Ver tablero'}</a></div>${late?`<p class="pc" style="margin:6px 0 0">${late} vencida${late>1?'s':''}</p>`:''}<ul style="list-style:none;padding:0;margin:8px 0 0">${open.map(t=>`<li style="margin:6px 0">${a.canW?`<input type="checkbox" data-tdone="${esc(t.id)}" aria-label="Marcar hecha: ${esc(t.titulo)}" style="vertical-align:middle"> `:''}<a href="#tarea-${enc(t.id)}">${esc(t.titulo)}</a> <span class="sm ${vencida(t)?'pc':'mut'}">${fmtD(t.fecha)}${subProg(t)?' · ☑ '+subProg(t):''}</span></li>`).join('')||'<li class="mut">Todo al día.</li>'}</ul></section>`}
function forEtapa(id){const a=A(),L=list().filter(t=>t.etapa===id).sort(sortT);if(!L.length)return a.canW?`<p class="mut">Sin tareas. <button class="sm" data-ta="lev-etapa" data-id="${esc(id)}">Crear tareas de levantamiento</button></p>`:'';
 return`<ul style="list-style:none;padding:0;margin:0">${L.map(t=>`<li style="margin:6px 0">${estChip(t.estado)} <a href="#tarea-${enc(t.id)}">${esc(t.titulo)}</a> <span class="sm mut">${fmtD(t.fecha)}${subProg(t)?' · ☑ '+subProg(t):''}</span></li>`).join('')}</ul>`}

/* ---------- eventos ---------- */
document.addEventListener('click',async ev=>{
 const st=ev.target.closest('[data-tf-etapa]');if(st){T.etapa=st.dataset.tfEtapa;T.tab='lista'}
 const tc=ev.target.closest('[data-tcfg]');if(tc){T.tab=tc.dataset.tcfg;RD=null}
 const b=ev.target.closest('[data-ta]');if(!b)return;const k=b.dataset.ta,a=A(),id=b.dataset.id;
 if(k==='tab'){if(T.tab==='auto'&&b.dataset.t!=='auto')RD=null;if(T.tab==='importar'){const x=$('#timp');if(x)T.imp=x.value}T.tab=b.dataset.t;a.render();return}
 if(k==='go-mias'){T.tab='lista';T.resp='__yo';T.est='';return}
 if(k==='go-practica'||k==='go-importar'){T.tab=k==='go-practica'?'practica':'importar';return}
 if(k==='nueva'){a.modal('Nueva tarea',form({cat:cats()[0],estado:'Pendiente',prio:'Media',fecha:a.addBiz(today(),5),resp:a.G().elab,etapa:T.etapa||''},null));return}
 if(k==='guardar')return saveForm(id||null);
 if(k==='borrar'){if(confirm('¿Borrar esta tarea?')&&await a.del('tareas/'+id)){a.toast('Tarea borrada');location.hash='tareas'}return}
 if(k==='mv'&&b.dataset.to)return setEstado(id,b.dataset.to);
 if(k==='csv')return csv();
 if(k==='sug'){const s=suggest()[+b.dataset.i];if(s&&await fromSug(s))a.toast('Tarea creada');return}
 if(k==='sug-all'){let n=0;for(const s of suggest())if(await fromSug(s))n++;a.toast(n+' tareas creadas');return}
 if(k==='plan'){const {gen,lev,p}=planPreview();a.modal('Cargar plan de práctica',`<p>Se crearán <b>${gen.filter(g=>!S().tareas[g.id]).length+lev.length}</b> tareas entre el ${fmtD(p.inicio)} y el ${fmtD(p.fin)} (las que ya existen no se duplican):</p>${a.tbl(['Semana','Vence','Tarea'],[...gen.map(g=>[String(g.sem),fmtD(g.fecha),esc(g.t)]),...lev.map(l=>[String(l.sem),fmtD(l.fecha),'Levantar proceso '+esc(l.e.id+' · '+l.e.nombre)])].sort((x,y)=>x[0]-y[0]))}<p class="sm mut">Las fechas, semanas y textos se cambian en «Editar datos de la práctica»; cada tarea se puede editar después.</p><p class="row"><button class="p" data-ta="plan-ok">Crear tareas</button><button data-act="cerrar" data-m="#modal">Cancelar</button></p>`);return}
 if(k==='plan-ok'){b.disabled=true;return cargarPlan()}
 if(k==='pract-ed')return practForm();
 if(k==='pract-ok')return practOk();
 if(k==='informe')return informe();
 if(k==='hora')return horaForm(id);
 if(k==='hora-ok'){const h=+a.val('hh');if(!(h>0)){a.toast('Indica las horas');return}const d={fecha:a.val('hf'),horas:h,act:a.val('ha'),tarea:a.val('ht'),etapa:a.val('he')};if(await a.write('bitacora/'+(id||'h'+a.rid()),d)){a.closeModal();a.toast('Horas registradas')}return}
 if(k==='hora-del'){if(confirm('¿Borrar este registro?')&&await a.del('bitacora/'+id)){a.closeModal();a.toast('Registro borrado')}return}
 if(k==='lev-etapa'){const e=a.etapas().find(x=>x.id===id);if(e)await applyEvent('etapa_nueva',{...e});return}
 // automatizaciones
 if(k==='rt-add'){rsync();const r=rdraft()[+b.dataset.r];(r.tareas=r.tareas||[]).push({titulo:'',cat:cats()[0],prio:'Media',dias:5,sub:[]});a.render();return}
 if(k==='rt-del'){rsync();rdraft()[+b.dataset.r].tareas.splice(+b.dataset.k,1);a.render();return}
 if(k==='r-add'){rsync();rdraft().push({evento:'etapa_nueva',activo:true,tareas:[{titulo:'',cat:cats()[0],prio:'Media',dias:5,sub:[]}]});a.render();return}
 if(k==='r-del'){rsync();rdraft().splice(+b.dataset.r,1);a.render();return}
 if(k==='r-reset'){if(!confirm('¿Volver a las automatizaciones de fábrica?'))return;RD=structuredClone(DEF_REGLAS);a.render();a.toast('Restablecidas: toca «Guardar automatizaciones» para confirmar');return}
 if(k==='r-save'){rsync();const c=$('#tcats').value.split('\n').map(s=>s.trim()).filter(Boolean);if(await a.write('config/tareas',{reglas:rdraft(),categorias:c,autoLev:$('#tauto').checked,practica:$('#tpract').checked},true)){RD=null;a.toast('Automatizaciones guardadas')}return}
 if(k==='r-apply'){rsync();if(JSON.stringify(rdraft())!==JSON.stringify(reglas())){a.toast('Primero guarda los cambios de las automatizaciones');return}b.disabled=true;await applyEvent(b.dataset.ev);b.disabled=false;return}
 // importar
 if(k==='imp-prev'||k==='imp-ok'){const L=parseList(a.val('timp'),a.val('timc')),el=$('#timpv');T.imp=a.val('timp');
  if(!L.length){a.toast('No se encontraron tareas en el texto');return}
  if(k==='imp-prev'){el.innerHTML=`<h3 style="margin-top:16px">Se crearán ${L.length} tareas</h3>`+a.tbl(['Tarea','Categoría','Fecha','Subtareas'],L.map(x=>[esc(x.titulo)+(x.resp?` <span class="sm mut">@${esc(x.resp)}</span>`:''),esc(x.cat),fmtD(x.fecha||a.val('timf')),x.sub.map(s=>esc(s.t)).join('<br>')]));return}
  let n=0;for(const x of L)if(await put('t'+a.rid(),{...x,desc:'',estado:'Pendiente',fecha:x.fecha||a.val('timf')||'',resp:x.resp||a.G().elab,etapa:a.val('time'),doc:'',persona:'',origen:'import',creada:today()}))n++;
  T.imp='';T.tab='lista';a.toast(n+' tareas importadas');a.render();return}
});
document.addEventListener('change',ev=>{const t=ev.target;
 if(t.dataset.tf){T[t.dataset.tf]=t.type==='checkbox'?t.checked:t.value;A().render();return}
 if(t.dataset.test){setEstado(t.dataset.test,t.value);return}
 if(t.dataset.tdone){setEstado(t.dataset.tdone,t.checked?'Hecha':'En curso');return}
 if(t.dataset.tsub){toggleSub(t.dataset.tsub,+t.dataset.i,t.checked);return}
 if(t.dataset.rk&&/evento$/.test(t.dataset.rk)){rsync();return}
});
document.addEventListener('input',ev=>{const t=ev.target;if(t.dataset&&t.dataset.rk&&document.getElementById('trules')){rsync();return}if(t.id==='tfq'){T.q=t.value;const p=t.selectionStart;A().render();const n=$('#tfq');if(n){n.focus();try{n.setSelectionRange(p,p)}catch(e){}}}});
window.XV=Object.assign(window.XV||{},{tareas:vTareas,tarea:vTarea});
(window.XHOMES=window.XHOMES||[]).unshift(home);
window.TASKS={applyEvent,forEtapa,suggest,parseList,list,cargarPlan,pract,indicador};
})();
