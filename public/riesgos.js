/* Fase 4.4 · Matriz de riesgos y KPI (lógica pura: la usan el navegador y las pruebas).
   Riesgos (config/riesgos, una clave por riesgo; se guarda con «update», así dos personas no se pisan):
     { titulo, causa, consecuencia, etapa, docs: [códigos], prob 1–5, imp 1–5, controles, responsable,
       revisar 'AAAA-MM-DD', estado abierto|tratamiento|aceptado|cerrado, resProb, resImp (riesgo residual, opcional), origen }
     nivel = probabilidad × impacto (matriz 5×5): 1–4 bajo, 5–9 medio, 10–16 alto, 20–25 crítico.
   KPI (config/kpi, una clave por indicador):
     { nombre, unidad, meta, sentido 'mayor'|'menor', tolerancia (% de la meta, por defecto 10), frecuencia
       'semanal'|'mensual'|'trimestral', fuente 'manual' o una automática, responsable, mediciones: [{periodo, valor, por, ts, nota}] }
     Las fuentes automáticas se calculan con lo que la app ya guarda: registros en terreno conformes, planes de mantención
     al día, documentos vigentes y riesgos altos abiertos. El semáforo compara el último valor con la meta. */
(function(){
const ESTADOS={abierto:'Abierto',tratamiento:'En tratamiento',aceptado:'Aceptado',cerrado:'Cerrado'};
const CLASES=[['bajo','Bajo',4],['medio','Medio',9],['alto','Alto',16],['critico','Crítico',25]];
const PROB=['','Rara vez','Poco probable','Posible','Probable','Casi seguro'];
const IMP=['','Menor','Moderado','Mayor','Grave','Catastrófico'];
const txt=(v,n)=>String(v==null?'':v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').trim().slice(0,n);
const n15=v=>{const x=parseInt(v);return x>=1&&x<=5?x:0};
const FECHA=/^\d{4}-\d\d-\d\d$/;
const nivel=(p,i)=>n15(p)&&n15(i)?n15(p)*n15(i):0;
const clase=n=>{if(!n)return null;const c=CLASES.find(x=>n<=x[2]);return{k:c[0],t:c[1]}};
function limpiarRiesgo(x){x=x||{};
  return{titulo:txt(x.titulo,160),causa:txt(x.causa,600),consecuencia:txt(x.consecuencia,600),etapa:txt(x.etapa,40),
    docs:(Array.isArray(x.docs)?x.docs:[]).map(c=>txt(c,120).toUpperCase()).filter(Boolean).slice(0,20),
    prob:n15(x.prob),imp:n15(x.imp),controles:txt(x.controles,1000),responsable:txt(x.responsable,80),
    revisar:FECHA.test(String(x.revisar||''))?x.revisar:'',estado:Object.hasOwn(ESTADOS,x.estado)?x.estado:'abierto',
    resProb:n15(x.resProb),resImp:n15(x.resImp),origen:txt(x.origen,160),creado:txt(x.creado,30),por:txt(x.por,80)}}
/* cómo está un riesgo hoy: nivel inherente, residual (si se evaluó) y si la revisión venció */
function evaluar(r,hoy){const n=nivel(r.prob,r.imp),res=nivel(r.resProb,r.resImp),act=res||n;
  return{nivel:n,clase:clase(n),residual:res,claseResidual:clase(res),actual:act,claseActual:clase(act),
    vencido:!!(r.revisar&&hoy&&r.revisar<hoy&&r.estado!=='cerrado'),abierto:r.estado!=='cerrado'}}
/* matriz 5×5: cuántos riesgos abiertos hay en cada celda (por su nivel actual) */
function matriz(riesgos){const M=Array.from({length:6},()=>Array(6).fill(0));
  for(const r of riesgos||[]){if(!r||r.estado==='cerrado')continue;const p=n15(r.resProb&&r.resImp?r.resProb:r.prob),i=n15(r.resProb&&r.resImp?r.resImp:r.imp);if(p&&i)M[p][i]++}
  return M}
function resumen(riesgos,hoy){const c={total:0,abiertos:0,bajo:0,medio:0,alto:0,critico:0,sinEvaluar:0,vencidos:0};
  for(const r of riesgos||[]){if(!r)continue;c.total++;const e=evaluar(r,hoy);if(!e.abierto)continue;c.abiertos++;
    if(e.claseActual)c[e.claseActual.k]++;else c.sinEvaluar++;if(e.vencido)c.vencidos++}
  return c}
/* sugerencias: pasos ⚠ de los documentos vigentes que todavía no tienen un riesgo registrado */
function sugerencias(docs,riesgos){const ya=new Set((riesgos||[]).map(r=>r&&r.origen).filter(Boolean)),out=[];
  for(const d of docs||[]){if(!d||!d.codigo)continue;(d.pasos||[]).forEach((s,i)=>{s=s||{};const sim=String(s.sim||'');if(!sim.includes('⚠'))return;
    const ctl=String(s.control||'').trim(),riesgo=s.riesgo!=null?String(s.riesgo||'').trim():(!sim.includes('★')?ctl:'');
    const origen=d.codigo+' · paso '+(i+1);if(ya.has(origen))return;
    out.push({origen,titulo:txt(riesgo||s.accion,160)||'Riesgo en '+origen,causa:txt(s.accion,600),controles:txt(riesgo,1000),etapa:txt(d.etapa,40),docs:[d.codigo]})})}
  return out}

/* --- KPI --- */
const SENTIDOS={mayor:'Más es mejor',menor:'Menos es mejor'};
const FRECUENCIAS={semanal:'Semanal',mensual:'Mensual',trimestral:'Trimestral'};
const FUENTES={manual:'Ingreso manual',registros:'% de registros en terreno conformes (últimos 30 días)',mantencion:'% de planes de mantención al día',
  vigentes:'% de documentos con versión vigente',riesgosAltos:'Riesgos altos o críticos abiertos'};
const num=v=>{if(v===''||v==null)return null;const x=Number(String(v).replace(',','.'));return Number.isFinite(x)?x:null};
function limpiarKpi(x){x=x||{};const tol=num(x.tolerancia);
  return{nombre:txt(x.nombre,120),unidad:txt(x.unidad,20),meta:num(x.meta),sentido:Object.hasOwn(SENTIDOS,x.sentido)?x.sentido:'mayor',
    tolerancia:tol==null?10:Math.min(100,Math.max(0,tol)),frecuencia:Object.hasOwn(FRECUENCIAS,x.frecuencia)?x.frecuencia:'mensual',
    fuente:Object.hasOwn(FUENTES,x.fuente)?x.fuente:'manual',responsable:txt(x.responsable,80),
    mediciones:(Array.isArray(x.mediciones)?x.mediciones:[]).map(m=>({periodo:txt(m&&m.periodo,10),valor:num(m&&m.valor),por:txt(m&&m.por,80),ts:txt(m&&m.ts,30),nota:txt(m&&m.nota,300)})).filter(m=>m.periodo&&m.valor!=null).slice(-120)}}
/* periodo de una fecha según la frecuencia: 2026-12 · 2026-T4 · 2026-S51 (semana ISO) */
function periodo(fecha,frec){const d=new Date(String(fecha).slice(0,10)+'T12:00:00Z');if(!isFinite(d.getTime()))return'';const y=d.getUTCFullYear(),m=d.getUTCMonth()+1;
  if(frec==='trimestral')return y+'-T'+Math.ceil(m/3);
  if(frec==='semanal'){const t=new Date(Date.UTC(y,d.getUTCMonth(),d.getUTCDate()));const dia=t.getUTCDay()||7;t.setUTCDate(t.getUTCDate()+4-dia);const y0=new Date(Date.UTC(t.getUTCFullYear(),0,1));return t.getUTCFullYear()+'-S'+String(Math.ceil(((t-y0)/864e5+1)/7)).padStart(2,'0')}
  return y+'-'+String(m).padStart(2,'0')}
/* semáforo: verde si cumple la meta, amarillo si está dentro de la tolerancia, rojo si no */
function semaforo(k,valor){if(valor==null)return{k:'sin',t:'Sin medición'};if(k.meta==null)return{k:'info',t:'Sin meta'};
  const tol=Math.abs(k.meta)*(k.tolerancia==null?10:k.tolerancia)/100,ok=k.sentido==='menor'?valor<=k.meta:valor>=k.meta;
  if(ok)return{k:'ok',t:'Cumple la meta'};const cerca=k.sentido==='menor'?valor<=k.meta+tol:valor>=k.meta-tol;return cerca?{k:'warn',t:'Cerca de la meta'}:{k:'bad',t:'No cumple la meta'}}
function tendencia(meds,sentido){const L=(meds||[]).filter(m=>m.valor!=null).sort((a,b)=>String(a.periodo).localeCompare(String(b.periodo)));
  if(L.length<2)return null;const d=L[L.length-1].valor-L[L.length-2].valor;if(!d)return{k:'igual',t:'Sin cambio'};
  const mejora=sentido==='menor'?d<0:d>0;return{k:mejora?'mejora':'empeora',t:(d>0?'Sube ':'Baja ')+Math.abs(+d.toFixed(2))}}
/* valores automáticos (null si no hay denominador) */
function automatico(fuente,{registros,planes,docs,riesgos,hoy}){
  const pct=(a,b)=>b?Math.round(a*1000/b)/10:null;
  if(fuente==='registros'){const lim=hoy?new Date(Date.parse(hoy+'T12:00:00Z')-30*864e5).toISOString().slice(0,10):'';
    const L=(registros||[]).filter(r=>r&&r.resultado&&(!lim||String((r.firma||{}).ts||'').slice(0,10)>=lim));return{valor:pct(L.filter(r=>r.resultado==='conforme').length,L.length),n:L.length}}
  if(fuente==='mantencion'){const L=(planes||[]).filter(p=>p&&p.k&&p.k!=='sinFecha');return{valor:pct(L.filter(p=>p.k==='ok'||p.k==='porVencer').length,L.length),n:L.length}}
  if(fuente==='vigentes'){const L=(docs||[]).filter(d=>d&&d.estado!=='Obsoleto');return{valor:pct(L.filter(d=>(d.estado==='Aprobado')||(d.vigente&&+d.vigente.v)).length,L.length),n:L.length}}
  if(fuente==='riesgosAltos'){const c=resumen(riesgos,hoy);return{valor:c.alto+c.critico,n:c.abiertos}}
  return{valor:null,n:0}}
const API={ESTADOS,CLASES,PROB,IMP,nivel,clase,limpiarRiesgo,evaluar,matriz,resumen,sugerencias,
  SENTIDOS,FRECUENCIAS,FUENTES,limpiarKpi,periodo,semaforo,tendencia,automatico,num};
if(typeof module==='object'&&module.exports)module.exports=API;else window.Riesgos=API;
})();
