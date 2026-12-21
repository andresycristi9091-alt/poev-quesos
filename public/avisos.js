/* Fase 4.7 · Avisos: lo que la persona tiene que atender, juntado desde los módulos (lógica pura).
   Fuentes: lo que se le exige (vencido, por vencer o pendiente), vistos buenos y aprobaciones que le tocan, mantención
   vencida o no conforme, riesgos con revisión vencida y KPI fuera de meta a su cargo, y registros no conformes recientes.
   Cada aviso tiene un id estable: la app recuerda en este equipo cuáles ya vio y puede avisar con una notificación del
   navegador (solo si la persona lo activa) cuando aparece uno nuevo. No se envía correo: eso requiere un proveedor
   de correo configurado en el servidor (pendiente). */
(function(){
const mismo=(a,b)=>String(a||'').toLowerCase()===String(b||'').toLowerCase();
const NIVEL={bad:0,warn:1,info:2};
/* entrada: { yo, hoy, puedeAprobar, puedeEditar, exigencias, revision: [{codigo,titulo,visto,aprobar}], mantencion: agenda,
   riesgos: [{id,titulo,responsable,vencido,clase}], kpis: [{id,nombre,responsable,semaforo}], registros: [{id,plantilla,titulo,resultado,ts}],
   pedido: Pedido.panorama() o null } */
function calcular(x){x=x||{};const L=[],yo=x.yo||'',hoy=x.hoy||'';
  for(const f of x.exigencias||[]){
    if(f.k==='vencida')L.push({id:'cap:'+f.codigo+':v',k:'bad',t:'Venció tu '+(f.modo==='lectura'?'lectura':'autorización')+' de '+f.codigo,d:f.titulo||'',href:'#consulta-'+String(f.codigo).toLowerCase()});
    else if(f.k==='porVencer')L.push({id:'cap:'+f.codigo+':p:'+(f.vence||''),k:'warn',t:'Por vencer: '+f.codigo,d:(f.titulo||'')+(f.vence?' · vence el '+f.vence:''),href:'#consulta-'+String(f.codigo).toLowerCase()});
    else if(['falta','version','parcial'].includes(f.k)&&f.modo==='lectura')L.push({id:'cap:'+f.codigo+':l:'+(f.version||''),k:'warn',t:'Confirma la lectura de '+f.codigo,d:f.titulo||'',href:'#consulta-'+String(f.codigo).toLowerCase()});
  }
  for(const r of x.revision||[]){
    if(r.visto)L.push({id:'ap:'+r.codigo+':'+(r.ronda||''),k:'warn',t:'Te toca dar el visto bueno a '+r.codigo,d:r.titulo||'',href:'#poev-'+String(r.codigo).toLowerCase()});
    else if(r.aprobar&&x.puedeAprobar)L.push({id:'apr:'+r.codigo+':'+(r.ronda||''),k:'info',t:r.codigo+' espera aprobación',d:r.titulo||'',href:'#poev-'+String(r.codigo).toLowerCase()});
  }
  if(x.puedeEditar)for(const m of x.mantencion||[]){
    if(m.k==='vencida'||m.k==='noConforme')L.push({id:'mt:'+m.equipo+':'+((m.plan||{}).id||'')+':'+m.k+':'+(m.proxima||''),k:m.k==='noConforme'?'bad':'warn',
      t:(m.k==='noConforme'?'Mantención no conforme: ':'Mantención vencida: ')+(m.nombre||m.equipo),d:((m.plan||{}).tarea||''),href:'#maquina-'+encodeURIComponent(m.equipo)});
  }
  for(const r of x.riesgos||[])if(r.vencido&&(mismo(r.responsable,yo)||(!r.responsable&&x.puedeEditar)))L.push({id:'rk:'+r.id+':'+(r.revisar||''),k:r.clase==='critico'||r.clase==='alto'?'bad':'warn',t:'Revisar el riesgo: '+r.titulo,d:r.revisar?'Revisión prevista el '+r.revisar:'',href:'#riesgos?f=vencidos'});
  for(const k of x.kpis||[])if(k.semaforo==='bad'&&mismo(k.responsable,yo))L.push({id:'kp:'+k.id+':'+(k.periodo||''),k:'warn',t:'KPI fuera de meta: '+k.nombre,d:'',href:'#kpi'});
  if(x.puedeAprobar)for(const r of x.registros||[]){if(r.resultado!=='no-conforme')continue;const d=String(r.ts||'').slice(0,10);
    if(hoy&&d&&(Date.parse(hoy)-Date.parse(d))/864e5>7)continue;
    L.push({id:'rg:'+r.id,k:'bad',t:'Registro no conforme en '+r.plantilla,d:(r.titulo||'')+(r.por?' · '+r.por:''),href:'#registro-'+String(r.plantilla).toLowerCase()+'?id='+encodeURIComponent(r.id)})}
  /* pedido de insumos: lo de esta semana sin pedir, la siguiente y el programa que falta (desde el jueves), y lo que cambió */
  const pd=x.puedeEditar&&x.pedido;
  if(pd){const tarde=(new Date(hoy+'T00:00:00Z').getUTCDay()+6)%7>=3,href='#pedido';
    for(const s of pd.siguientes||[])if(s.esta||tarde&&s===pd.siguientes.find(y=>!y.esta))L.push({id:'pd:'+s.anio+'-'+s.semana,k:s.esta?'bad':'warn',t:'Falta pedir los insumos de la semana '+s.semana,d:s.hojas.map(y=>y.tinas+' tinas').join(' o '),href});
    for(const c of pd.cambios||[])L.push({id:'pc:'+c.pedido.id+':'+c.tinasAhora+':'+c.insumos.map(i=>i.ahora).join(','),k:'bad',t:'La semana '+c.semana+' cambió después de pedir los insumos',d:c.tinasAntes+' → '+c.tinasAhora+' tinas',href});
    for(const c of pd.porCerrar||[])L.push({id:'pi:'+c.pedido.id,k:'info',t:'Poner al día el inventario de la semana '+c.pedido.semana,d:'',href});
    if(pd.faltaPrograma&&tarde)L.push({id:'pp:'+(pd.ultima?pd.ultima.lunes:''),k:'warn',t:'Subir el programa de producción actualizado',d:pd.ultima?'Llega hasta la semana '+pd.ultima.semana:'',href})}
  return L.sort((a,b)=>NIVEL[a.k]-NIVEL[b.k]||a.t.localeCompare(b.t))}
function nuevos(L,vistos){const V=new Set(vistos||[]);return(L||[]).filter(a=>!V.has(a.id))}
const API={calcular,nuevos};
if(typeof module==='object'&&module.exports)module.exports=API;else window.Avisos=API;
})();
