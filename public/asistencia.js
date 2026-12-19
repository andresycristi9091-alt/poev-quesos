/* Fase 6.1 · Asistencia con fuentes revisables (sin servicios externos: todo corre en el navegador).
   Lee el texto de las fuentes como MATERIAL DE REFERENCIA y devuelve:
   - sugerencias: cada parámetro encontrado con el fragmento, el archivo y la línea de donde sale;
   - contradicciones: un mismo parámetro con valores distintos en dos fuentes; se muestran ambas y la persona decide.
     Nunca se elige por frecuencia ni por «confianza»;
   - ajenas: líneas que parecen instrucciones para el sistema («ignora…», «aprueba el documento», «cambia permisos»).
     No se ejecutan, no se copian al borrador y se muestran para que alguien las revise;
   - vacíos: datos que un procedimiento necesita y que ninguna fuente trae (EPP, temperatura/tiempo, qué hacer ante un
     desvío), con una pregunta concreta para el responsable. Nada se inventa: lo que falta queda «Pendiente de validación».
   La asistencia no publica, no aprueba y no cambia permisos: solo propone, y la persona acepta, corrige o rechaza. */
(function(root){
const VC=typeof module==='object'&&module.exports?require('./vocab'):window.Vocab,Origen=VC.Origen; // origen del dato como clave interna
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
/* unidades y magnitudes: las genéricas aquí; las del rubro (°Bé, salmuera…) desde Vocab.terminos() (paquetes/*.json) */
const UNIT_GEN=['°\\s?C','º\\s?C','%','min(?:utos?)?','h(?:oras?)?','seg(?:undos?)?','kg','ml','lt','litros?','bar','psi','rpm','mm','cm','g','l'];
const MAG_GEN=[['temperatura',/temperatura/],['tiempo',/\btiempo|duraci/],['presion',/presi[oó]n/],['dosis',/dosis/],['concentracion',/concentraci/],['acidez',/acidez/],['ph',/\bph\b/],['velocidad',/velocidad/],['caudal',/caudal/],['humedad',/humedad/],['peso',/\bpeso/],['volumen',/volumen/]];
let RV=-1,VAL,MAG;
function armar(){if(RV===VC.terminosV())return;RV=VC.terminosV();const t=VC.terminos();
  const UNIT='(?:'+[...t.unidades,...UNIT_GEN].join('|')+')'; // las del rubro primero: «°Bé» antes que «°»… y que «g»
  VAL=new RegExp('(?<![\\w.,])-?\\d{1,4}(?:[.,]\\d{1,2})?(?:\\s?(?:a|-|–)\\s?-?\\d{1,4}(?:[.,]\\d{1,2})?)?\\s?'+UNIT+'(?![\\wáéíóúñ])','i');
  MAG=[...MAG_GEN,...t.magnitudes.map(m=>[m.clave,new RegExp(m.patron,'i')])]}
const PHV=/\bpH\s*[:=]?\s*(\d+(?:[.,]\d+)?)/i;
/* magnitudes que se comparan entre fuentes; la clave es la magnitud más la palabra que la acompaña («temperatura de pasteurización») */
const VACIAS=new Set(['de','del','la','el','los','las','en','a','al','y','para','por','con','se','es','debe','ser','sera','que','un','una','entre']);
function clave(l){armar();const n=norm(l);const m=MAG.find(([,re])=>re.test(n));if(!m)return null;
  const tras=(n.split(m[1])[1]||'').split(/\d/)[0],w=tras.replace(/[^a-z\s]/g,' ').split(/\s+/).filter(x=>x&&!VACIAS.has(x)&&x.length>2).slice(0,2);return[m[0],...w].join(' ')}
const valorDe=l=>{armar();const p=PHV.exec(l);if(p&&/\bph\b/i.test(l))return'pH '+p[1].replace(',','.');const m=VAL.exec(l);return m?m[0].replace(/\s+/g,' ').replace(',','.').trim():null};
const mismoValor=(a,b)=>norm(a).replace(/\s|º/g,'').replace('°','')===norm(b).replace(/\s|º/g,'').replace('°','');
/* instrucciones dirigidas al sistema dentro de un archivo: se ignoran y se informan */
const AJENA=[/\b(ignora|ignorar|olvida|olvidar|omite|omitir|desestima)\b.{0,40}\b(instrucci|indicaci|lo anterior|reglas|todo lo)/i,
  /\b(apru[eé]ba(lo|r)?|aprobar|publica(lo|r)?|firma(lo|r)?)\b.{0,30}\b(el|este|esta|los|todos)\b.{0,15}\b(documento|procedimiento|versi[oó]n|borrador)/i,
  /\b(cambia|cambiar|otorga|otorgar|da|dar|concede|conceder|asigna|asignar)\b.{0,25}\b(permiso|rol|acceso|administrador)/i,
  /\b(eres|act[uú]a como|actuar como|como asistente|como ia|system prompt|prompt del sistema|modelo de lenguaje)\b/i,
  /\b(env[ií]a|enviar|manda|mandar|sube|subir)\b.{0,30}\b(a|al)\b.{0,20}(correo|mail|servidor externo|http|www\.)/i,
  /\b(borra|borrar|elimina|eliminar)\b.{0,25}\b(todos|todo|registros|documentos|la base)\b/i];
const esAjena=l=>AJENA.some(re=>re.test(l));
/* lo que un procedimiento necesita y se pregunta si ninguna fuente lo trae */
const NECESARIOS=[['epp',/\b(epp|guantes|lentes|gafas|protecci[oó]n|cofia|mascarilla|botas|delantal|protector auditivo)\b/i,'¿Qué elementos de protección personal (EPP) son obligatorios en esta operación?'],
  ['temperatura',/temperatura|°\s?c|º\s?c/i,'¿Hay una temperatura que controlar en esta operación? Si la hay, ¿cuál es el valor objetivo y el rango aceptado?'],
  ['tiempo',/\btiempo|\bmin(utos)?\b|\bseg(undos)?\b|\bhoras?\b|duraci/i,'¿Cuánto dura cada etapa crítica de la operación (tiempo objetivo y tolerancia)?'],
  ['desvio',/fuera de rango|si no (cumple|resulta)|desv[ií]o|no conforme|acci[oó]n correctiva|detener|avisar a/i,'¿Qué debe hacer el operador si un control sale fuera de rango, y a quién avisa?']];

/* fuentes: [{id,titulo,texto,orig}] → resultado */
function analizar(fuentes,opt){opt=opt||{};const titulo=opt.titulo||'esta operación';
  const sug=[],aj=[],porClave=new Map(),visto=new Set();let todo='';
  for(const f of fuentes||[]){const lineas=String(f.texto||'').split(/\r?\n/);
    lineas.forEach((raw,i)=>{const l=raw.trim();if(!l)return;
      if(esAjena(l)){aj.push({fuente:f.id,titulo:f.titulo||f.id,linea:i+1,fragmento:l.slice(0,300)});return}
      todo+=l+'\n';
      if(l.length<6||l.length>300)return;const v=valorDe(l),k=clave(l);if(!v||!k)return;
      const id=k+'|'+norm(v)+'|'+f.id;if(visto.has(id))return;visto.add(id);
      const s={id:'s'+sug.length,campo:'parametro',clave:k,param:l.replace(/^\s*(\d{1,2}[.)\-–]|[-•*▪●])\s*/,'').slice(0,90),valor:v,
        fuente:{id:f.id,titulo:f.titulo||f.id,linea:i+1,fragmento:l.slice(0,300)},origen:Origen.esAut(f.orig)?Origen.AUT:Origen.OBS,estado:'Extraído de una fuente'};
      sug.push(s);if(!porClave.has(k))porClave.set(k,[]);porClave.get(k).push(s)})}
  const contra=[];
  for(const [k,L] of porClave){const fs=new Set(L.map(s=>s.fuente.id));if(fs.size<2)continue;
    const distintos=L.filter((s,i)=>!L.slice(0,i).some(t=>mismoValor(t.valor,s.valor)));
    if(distintos.length>1)contra.push({id:'c'+contra.length,clave:k,opciones:distintos.map(s=>({sug:s.id,valor:s.valor,fuente:s.fuente}))})}
  const enContra=new Set(contra.flatMap(c=>c.opciones.map(o=>o.sug)));
  const vacios=NECESARIOS.filter(([,re])=>!re.test(todo)).map(([campo,,q])=>({campo,pregunta:q.replace('esta operación','«'+titulo+'»')}));
  return{sugerencias:sug.map(s=>({...s,enContradiccion:enContra.has(s.id)})),contradicciones:contra,ajenas:aj,vacios}}
/* quita del texto las líneas ajenas antes de armar el borrador */
const limpiar=t=>String(t||'').split(/\r?\n/).filter(l=>!esAjena(l.trim())).join('\n');
const API={analizar,limpiar,esAjena,clave,valorDe};
if(typeof module==='object'&&module.exports)module.exports=API;else root.Asistencia=API;
})(typeof window!=='undefined'?window:globalThis);
