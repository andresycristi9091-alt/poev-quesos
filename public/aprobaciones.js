/* Fase 4.6 · Flujos de aprobación de N niveles, con quórum y delegación (lógica pura: servidor, navegador y pruebas).
   config/aprobacion (solo quien cambia la configuración):
     flujos: [{ id, nombre, tipos: ['POEV',…] (vacío = todos), etapas: [...] (vacío = todas),
                niveles: [{ nombre, roles: [...], perfiles: [...], personas: [...], quorum: N }] }]
     delegaciones: [{ de, a, desde 'AAAA-MM-DD', hasta 'AAAA-MM-DD', motivo }]
   Un documento al que se aplica un flujo, ya enviado a revisión, junta «vistos buenos» nivel por nivel (POST /api/revision
   action=visto). Cada nivel se completa con «quorum» personas distintas que cumplan su condición (rol, perfil o nombre).
   Una misma persona firma un solo nivel por ronda. Quien recibió una delegación vigente firma en nombre de quien delegó
   (queda escrito así). Con «Separar funciones», quien elaboró o envió el documento no firma.
   Las firmas valen para la versión y el envío a revisión en curso: si se devuelve, la ronda empieza de cero.
   Aprobar (estado «Aprobado») exige todos los niveles completos; el permiso para aprobar se sigue exigiendo aparte.
   Las firmas las escribe solo el servidor (campo «aprobaciones» del documento). */
(function(){
const txt=(v,n)=>String(v==null?'':v).replace(/[\u0000-\u001f]/g,' ').trim().slice(0,n);
const lista=(v,n,f)=>(Array.isArray(v)?v:String(v||'').split(/[,;\n]+/)).map(x=>txt(x,80)).filter(Boolean).map(f||(x=>x)).slice(0,n);
const FECHA=/^\d{4}-\d\d-\d\d$/;
const mismo=(a,b)=>String(a||'').toLowerCase()===String(b||'').toLowerCase();
function limpiarNivel(x,i){x=x||{};return{nombre:txt(x.nombre,80)||'Nivel '+(i+1),roles:lista(x.roles,10),perfiles:lista(x.perfiles,20),personas:lista(x.personas,50),quorum:Math.min(20,Math.max(1,parseInt(x.quorum)||1))}}
function limpiarFlujo(x,i){x=x||{};return{id:txt(x.id,40)||'f'+(i+1),nombre:txt(x.nombre,80)||'Flujo '+(i+1),tipos:lista(x.tipos,20,s=>s.toUpperCase()),etapas:lista(x.etapas,50,s=>s.toUpperCase()),
  niveles:(Array.isArray(x.niveles)?x.niveles:[]).slice(0,8).map(limpiarNivel)}}
function limpiarCfg(c){c=c||{};return{flujos:(Array.isArray(c.flujos)?c.flujos:[]).slice(0,30).map(limpiarFlujo).filter(f=>f.niveles.length),
  delegaciones:(Array.isArray(c.delegaciones)?c.delegaciones:[]).slice(0,100).map(d=>({de:txt(d&&d.de,80),a:txt(d&&d.a,80),desde:FECHA.test(String(d&&d.desde))?d.desde:'',hasta:FECHA.test(String(d&&d.hasta))?d.hasta:'',motivo:txt(d&&d.motivo,200)})).filter(d=>d.de&&d.a&&!mismo(d.de,d.a))}}
/* el primer flujo cuyo tipo y etapa calzan con el documento */
function flujoDe(cfg,doc){const C=limpiarCfg(cfg),t=String((doc&&doc.tipo)||'POEV').toUpperCase(),e=String((doc&&doc.etapa)||'').toUpperCase();
  return C.flujos.find(f=>(!f.tipos.length||f.tipos.includes(t))&&(!f.etapas.length||f.etapas.includes(e)))||null}
/* quién delegó en «persona» con vigencia hoy */
function delegantes(cfg,persona,hoy){return limpiarCfg(cfg).delegaciones.filter(d=>mismo(d.a,persona)&&(!d.desde||d.desde<=hoy)&&(!d.hasta||hoy<=d.hasta)).map(d=>d.de)}
/* p: { n, r, perfil (clave) } */
const cumple=(nivel,p)=>!!p&&(nivel.roles.includes(p.r)||(!!p.perfil&&nivel.perfiles.includes(p.perfil))||nivel.personas.some(x=>mismo(x,p.n)));
/* firmas de la ronda en curso (misma versión y mismo envío a revisión) */
function ronda(doc){const a=(doc&&doc.aprobaciones)||{},env=((doc&&doc.envioRevision)||{}).ts||'';
  return a.v===(+(doc&&doc.version)||0)&&a.envio===env&&Array.isArray(a.firmas)?a.firmas:[]}
function estado(flujo,firmas){if(!flujo)return null;let actual=-1;
  const niveles=flujo.niveles.map((n,i)=>{const F=(firmas||[]).filter(f=>f.nivel===i);const completo=F.length>=n.quorum;if(!completo&&actual<0)actual=i;return{...n,firmas:F,completo,faltan:Math.max(0,n.quorum-F.length)}});
  return{niveles,actual,completo:actual<0}}
const firmo=(firmas,n)=>(firmas||[]).some(f=>mismo(f.usr,n)||mismo(f.por,n));
/* ¿puede esta persona firmar el nivel en curso? devuelve por quién firma (ella o quien le delegó) o el motivo */
function puedeFirmar({cfg,doc,persona,personas,hoy,separar}){
  const f=flujoDe(cfg,doc);if(!f)return{error:'Este documento no tiene un flujo de aprobación por niveles.'};
  if((doc.estado||'Borrador')!=='En revisión')return{error:'Primero hay que enviar el documento a revisión.'};
  const F=ronda(doc),E=estado(f,F);if(E.completo)return{error:'Todos los niveles ya tienen sus vistos buenos: falta aprobar.',completo:true};
  const N=f.niveles[E.actual];
  if(separar&&[(doc.envioRevision||{}).usr,doc.asignado].some(x=>x&&mismo(x,persona.n)))return{error:'Con funciones separadas, quien elaboró o envió el documento no puede dar el visto bueno.'};
  if(firmo(F,persona.n))return{error:'Ya diste tu visto bueno en esta ronda. Cada persona firma un solo nivel.'};
  if(cumple(N,persona))return{nivel:E.actual,flujo:f,por:''};
  for(const d of delegantes(cfg,persona.n,hoy)){const q=(personas||{})[String(d).toLowerCase()];
    if(q&&cumple(N,q)&&!firmo(F,d)&&!(separar&&[(doc.envioRevision||{}).usr,doc.asignado].some(x=>x&&mismo(x,d))))return{nivel:E.actual,flujo:f,por:q.n}}
  return{error:'El nivel «'+N.nombre+'» lo firma '+quienTxt(N)+'.'}}
const NOMROL={admin:'Supervisor',aprobador:'Aprobador',validador:'Validador / Operador',editor:'Creador de documentos'};
function quienTxt(N){const L=[...N.roles.map(r=>NOMROL[r]||r),...N.perfiles.map(p=>'perfil '+p),...N.personas];return(L.length?L.join(', '):'nadie (revisa la configuración)')+(N.quorum>1?' ('+N.quorum+' personas)':'')}
/* aplica el visto bueno: devuelve el campo «aprobaciones» nuevo */
function firmar(args){const r=puedeFirmar(args);if(r.error)return r;const{doc,persona,ts,comentario}=args;
  const F=[...ronda(doc),{nivel:r.nivel,usr:persona.n,rol:persona.r,ts,...(r.por?{por:r.por}:{}),...(comentario?{comentario:txt(comentario,400)}:{})}];
  const E=estado(r.flujo,F);
  return{aprobaciones:{flujo:r.flujo.id,v:+doc.version||0,envio:(doc.envioRevision||{}).ts||'',firmas:F},nivel:r.nivel,completo:E.completo,estado:E}}
/* para aprobar: ¿están todos los niveles? */
function listoParaAprobar(cfg,doc){const f=flujoDe(cfg,doc);if(!f)return{ok:true,sinFlujo:true};const E=estado(f,ronda(doc));
  if(E.completo)return{ok:true,estado:E};const N=E.niveles[E.actual];
  return{ok:false,estado:E,motivo:'Faltan vistos buenos del nivel «'+N.nombre+'» ('+N.firmas.length+' de '+N.quorum+'). Lo firma '+quienTxt(N)+'.'}}
const API={limpiarCfg,limpiarFlujo,flujoDe,delegantes,cumple,ronda,estado,puedeFirmar,firmar,listoParaAprobar,quienTxt};
if(typeof module==='object'&&module.exports)module.exports=API;else window.Aprobaciones=API;
})();
