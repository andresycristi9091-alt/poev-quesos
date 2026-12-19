/* Control documental: lista maestra, revisión periódica de documentos aprobados y registro de auditoría.
   Requisitos típicos de ISO 9001 (7.5) / FSSC 22000: documentos identificados, versión vigente a la vista,
   aprobación por personal autorizado, revisión periódica y trazabilidad de cambios. */
(function(){
const A=()=>window.APP;
const esc=s=>A().h(s);
const ST={q:'',est:'',rev:'',tipo:''};                       // filtros de la lista maestra
const AU={rows:[],users:[],more:false,f:{col:'',usr:'',op:'',desde:'',hasta:'',q:''},loading:false,err:'',loaded:false};
const day=d=>new Date(String(d).slice(0,10)+'T12:00:00');
const addM=(d,m)=>{const x=day(d);if(isNaN(x))return'';x.setMonth(x.getMonth()+m);return x.toISOString().slice(0,10)};
const dias=d=>Math.round((day(d)-day(A().today()))/864e5);
const fdt=s=>s?new Date(s).toLocaleString(Region.idioma(),{timeZone:Region.zona(),dateStyle:'short',timeStyle:'short'}):'';
const REV={Vencida:'pc',['Por vencer']:'chip warnc',Vigente:'chip okc','Sin fecha':'chip','—':'mut'};

/* ---------- lista maestra ---------- */
/* Una sola lista para los documentos y los procesos importados (multirubro): misma vigencia, aprobación y revisión
   periódica. Los procesos se piden al servidor (api/multirubro.js ?maestra=1) al abrir la lista; sin el módulo, no hay. */
const MR={filas:null,cargando:false,err:''};
function cargarProcesos(forzar){
  if(MR.cargando||(MR.filas&&!forzar)||!window.MRUI)return;
  MR.cargando=true;
  MRUI.api(null,'?maestra=1').then(d=>{MR.filas=d.procesos||[];MR.err=''}).catch(e=>{MR.filas=[];MR.err=e instanceof TypeError||e instanceof SyntaxError||/habilitado/.test(e.message||'')?'':e.message})
    .finally(()=>{MR.cargando=false;if(/^#maestra/.test(location.hash))A().render()});
}
function filasProcesos(g){
  const a=A();
  return (MR.filas||[]).map(r=>{
    const est=r.estado,rige=r.vigente!=null,fa=rige&&r.aprobada?String(r.aprobada).slice(0,10):'';
    const meses=+r.meses||g.revisionMeses,prox=rige&&fa?addM(fa,meses):'',dd=prox?dias(prox):null;
    const rev=!rige?'—':!prox?'Sin fecha':dd<0?'Vencida':dd<=g.avisoRevision?'Por vencer':'Vigente';
    return{code:r.codigo,href:'#analizar-'+r.id,proceso:true,est,ver:+r.version||0,vig:rige?+r.vigente:null,tipo:a.tipoNom(r.tipo),tc:r.tipo,etapa:r.etapa||'',etN:a.etName(r.etapa)||'',
      titulo:r.nombre||'',fa,prox,dd,rev,aprobo:rige?r.aprobo||'':'',usr:rige?r.aprobo||'':''};
  });
}
function rows(){
  const a=A(),g=a.G(),S=a.S();
  return Object.entries(S.poev).map(([code,p])=>{
    const est=p.estado||'Borrador',vg=a.vigenteDe(p);  // vg: versión aprobada que sigue rigiendo mientras se prepara una nueva
    const fa=vg?vg.fecha||(vg.ts||'').slice(0,10):est==='Aprobado'||est==='Obsoleto'?p.fechaAprob||(p.aprobacion&&p.aprobacion.ts||'').slice(0,10)||'':'';
    const rige=est==='Aprobado'||!!vg;
    const meses=+p.revisionMeses||g.revisionMeses,prox=rige&&fa?addM(fa,meses):'',dd=prox?dias(prox):null;
    const rev=!rige?'—':!prox?'Sin fecha':dd<0?'Vencida':dd<=g.avisoRevision?'Por vencer':'Vigente';
    return{code,p,est,ver:+p.version||0,vig:vg?+vg.v:est==='Aprobado'?+p.version||0:null,tipo:a.tipoNom(a.tipoDe(p)),tc:a.tipoDe(p),etapa:p.etapa||'',etN:a.etName(p.etapa)||'',titulo:p.titulo||'',fa,prox,dd,rev,
      aprobo:vg?vg.n||'':(est==='Aprobado'||est==='Obsoleto')&&p.firmas&&p.firmas.aprobo&&p.firmas.aprobo.n||'',usr:vg?vg.usr||'':(p.aprobacion&&p.aprobacion.usr)||'',href:'#poev-'+code.toLowerCase()};
  }).concat(filasProcesos(g)).sort((x,y)=>(A().etOrd(x.etapa)-A().etOrd(y.etapa))||x.code.localeCompare(y.code));
}
function resumen(R){const c={total:R.length,Aprobado:0,'En validación':0,'En revisión':0,Borrador:0,Obsoleto:0,Vencida:0,'Por vencer':0};R.forEach(r=>{c[r.est]=(c[r.est]||0)+1;if(r.rev==='Vencida'||r.rev==='Por vencer')c[r.rev]++});return c}
function filtrar(R){const q=ST.q.trim().toLowerCase();return R.filter(r=>(!ST.est||r.est===ST.est)&&(!ST.rev||r.rev===ST.rev)&&(!ST.tipo||r.tipo===ST.tipo)&&(!q||(r.code+' '+r.titulo+' '+r.etN+' '+r.aprobo).toLowerCase().includes(q)))}
const COLS=['Código','Origen','Título','Tipo','Etapa','Versión','Estado','Versión vigente','Aprobación','Aprobó','Firma electrónica','Próxima revisión','Revisión'];
const fila=r=>[r.code,r.proceso?'Proceso importado':'Documento',r.titulo,r.tipo,r.etapa+(r.etN?' · '+r.etN:''),'v'+r.ver,r.est,r.vig!=null?'v'+r.vig:'',r.fa?A().fmtD(r.fa):'',r.aprobo,r.usr,r.prox?A().fmtD(r.prox):'',r.rev==='—'?'':r.rev+(r.dd!=null&&r.rev!=='Vigente'?' ('+(r.dd<0?-r.dd+' días atrasada':r.dd+' días')+')':'')];

function vMaestra(){
  cargarProcesos();
  const a=A(),g=a.G(),R=rows(),c=resumen(R),L=filtrar(R),tipos=[...new Set(R.map(r=>r.tipo))].sort();
  const sel=(id,v,opts,l)=>`<label class="sr" for="${id}">${l}</label><select id="${id}" data-cm="${id}">${opts.map(([k,t])=>`<option value="${esc(k)}"${k===v?' selected':''}>${esc(t)}</option>`).join('')}</select>`;
  const kpi=(n,t,f,cls)=>`<button class="kpi ${cls||''}" data-cmf="${esc(f||'')}"><b>${n}</b><span>${t}</span></button>`;
  const body=L.map(r=>`<tr><td><a href="${esc(r.href)}"><b>${esc(r.code)}</b></a>${r.proceso?' <small class="chip" title="Proceso importado (multirubro)">proceso</small>':''}</td><td>${esc(r.titulo)}</td><td><abbr title="${esc(r.tipo)}">${esc(r.tc)}</abbr></td><td>${esc(r.etapa)}${r.etN?' · '+esc(r.etN):''}</td><td>v${r.ver}</td><td><span class="${a.stCls(r.est)}">${esc(r.est)}</span>${r.vig!=null&&r.vig!==r.ver?`<br><small class="mut" title="Versión aprobada que rige en planta mientras se prepara la nueva">rige v${r.vig}</small>`:''}</td><td>${r.fa?esc(a.fmtD(r.fa)):''}</td><td>${esc(r.aprobo)}</td><td>${r.usr?esc(r.usr):''}</td><td>${r.prox?esc(a.fmtD(r.prox)):''}</td><td>${r.rev==='—'?'<span class="mut">—</span>':`<span class="${REV[r.rev]||''}">${esc(r.rev)}</span>${r.dd!=null&&r.rev!=='Vigente'?`<br><small class="mut">${r.dd<0?(-r.dd)+' días atrasada':'en '+r.dd+' días'}</small>`:''}`}</td></tr>`).join('');
  return`<p class="sm"><a href="#manuales">← Documentos</a></p><div class="pgh"><h1>Lista maestra de documentos</h1><div class="row">${a.dl?'<button data-cm-x="csv">Exportar a Excel</button><button data-cm-x="print">Imprimir o PDF</button>':''}</div></div>
  <p class="mut">Cada documento aprobado se revisa cada <b>${g.revisionMeses} meses</b> (se avisa ${g.avisoRevision} días antes; se cambia en Configuración → Mapa y límites).</p>
  <div class="kpis2">${kpi(c.total,'documentos','')}${kpi(c.Aprobado,'aprobados','est:Aprobado','okk')}${c['En validación']?kpi(c['En validación'],'en validación','est:En validación'):''}${kpi(c['En revisión'],'en revisión','est:En revisión')}${kpi(c.Borrador,'borradores','est:Borrador')}${kpi(c.Obsoleto,'obsoletos','est:Obsoleto')}${kpi(c.Vencida,'revisiones vencidas','rev:Vencida',c.Vencida?'bad':'')}${kpi(c['Por vencer'],'por vencer','rev:Por vencer',c['Por vencer']?'warn':'')}</div>
  <div class="row filt"><label class="sr" for="cmq">Buscar</label><input id="cmq" data-cm="cmq" type="search" placeholder="Buscar código, título, etapa, aprobador…" value="${esc(ST.q)}">${sel('cmest',ST.est,[['','Todos los estados'],...Estados.TODOS.map(e=>[e,e])],'Estado')}${sel('cmrev',ST.rev,[['','Toda revisión'],['Vencida','Vencida'],['Por vencer','Por vencer'],['Vigente','Vigente']],'Revisión')}${sel('cmtipo',ST.tipo,[['','Todos los tipos'],...tipos.map(t=>[t,t])],'Tipo')}${ST.q||ST.est||ST.rev||ST.tipo?'<button class="sm" data-cm-x="clear">Quitar filtros</button>':''}</div>
  <p class="sm mut" aria-live="polite">${L.length} de ${R.length} documentos${MR.cargando?" · cargando los procesos importados…":""}</p>${MR.err?`<p class="pc sm">No se pudieron cargar los procesos importados: ${esc(MR.err)}</p>`:""}
  ${L.length?`<div class="tw"><table class="stack mtab"><thead><tr>${COLS.filter(x=>x!=='Versión vigente'&&x!=='Origen').map(x=>`<th scope="col">${x}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table></div>`:'<div class="empty">No hay documentos con esos filtros.</div>'}`;
}
function csvOut(){
  const q=v=>'"'+String(v??'').replace(/"/g,'""')+'"';
  const txt='﻿'+[COLS,...filtrar(rows()).map(fila)].map(r=>r.map(q).join(';')).join('\r\n');
  A().dl.save({filename:'lista-maestra_'+A().today()+'.csv',data:new Blob([txt],{type:'text/csv;charset=utf-8'})});
}
function printOut(){
  const a=A(),E=a.EMP(),L=filtrar(rows());
  const html=`<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Lista maestra de documentos</title><style>body{font:11px/1.35 system-ui,Segoe UI,Arial,sans-serif;margin:18px;color:#222}h1{font-size:18px;margin:0}table{border-collapse:collapse;width:100%;margin-top:10px}th,td{border:1px solid #999;padding:3px 5px;text-align:left;vertical-align:top}th{background:#eee}.hd{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2px solid #222;padding-bottom:6px}.mut{color:#666}.bar{margin-bottom:10px}@media print{.bar{display:none}@page{size:A4 landscape;margin:12mm}}</style></head><body><div class="bar"><button id="pr">Imprimir o guardar como PDF</button></div><div class="hd"><div><h1>Lista maestra de documentos</h1><div>${esc(E.nombre||'')}${E.planta?' · '+esc(E.planta):''}</div></div><div class="mut">Emitida: ${esc(a.fmtD(a.today()))} por ${esc(a.me().name||'')}<br>${L.length} documentos${ST.est||ST.rev||ST.tipo||ST.q?' (filtrada)':''}</div></div><table><thead><tr>${COLS.map(c=>`<th>${c}</th>`).join('')}</tr></thead><tbody>${L.map(r=>'<tr>'+fila(r).map(v=>`<td>${esc(v)}</td>`).join('')+'</tr>').join('')}</tbody></table><p class="mut">${esc(E.pie||'')}</p></body></html>`;
  const w=window.open('','_blank');
  if(w){w.document.open();w.document.write(html);w.document.close();const b=w.document.getElementById('pr');if(b)b.addEventListener('click',()=>w.print());w.focus()}
  else a.dl.save({filename:'lista-maestra_'+a.today()+'.html',data:html});
}

/* ---------- registro de auditoría ---------- */
const OPS={create:'Creó',update:'Modificó',delete:'Borró',upload:'Subió archivo',login:'Inició sesión',logout:'Cerró sesión',login_fallido:'Intento fallido de ingreso',setup:'Creó la plataforma',usuario_creado:'Creó usuario',usuario_borrado:'Borró usuario',rol_cambiado:'Cambió permiso',clave_cambiada:'Cambió su contraseña',clave_restablecida:'Restableció contraseña',sesiones_cerradas:'Cerró sus sesiones en otros equipos',purge:'Liberó espacio',error_cliente:'Error en la app',revision_devuelta:'Devolvió con observaciones',revision_comentario:'Dejó observaciones',revision_nota_aprobacion:'Dejó nota de aprobación',observacion_corregida:'Marcó una observación como corregida',observacion_abierta:'Deshizo una corrección',observacion_verificada:'Verificó una corrección',observacion_reabierta:'Reabrió una observación',asignado:'Asignó responsable o plazo',evaluacion_registrada:'Registró una evaluación',evaluacion_borrada:'Borró una evaluación'};
const COLN={poev:'Documentos',multirubro:'Procesos importados',etapas:'Etapas',productos:'Productos',quesos:'Productos',personas:'Personas',capac:'Capacitación',fuentes:'Fuentes',config:'Configuración',tareas:'Tareas',bitacora:'Bitácora',textos:'Textos subidos',users:'Usuarios',blobs:'Archivos',app:'App (navegador)'};
const colN=c=>c?COLN[c]||(/^poev\/.+\/versiones$/.test(c)?'Versiones archivadas':c):'Sesión';
function detalle(r){const i=r.info||{},p=[];
  if(i.de)p.push(i.de+' → '+(i.estado||''));
  if(i.titulo)p.push(i.titulo);
  if(i.campos&&i.campos.length&&!i.de)p.push('campos: '+i.campos.slice(0,8).join(', ')+(i.campos.length>8?'…':''));
  if(r.op==='error_cliente')p.push(String(i.msg||'')+(i.src?' ('+i.src+')':''));
  if(i.obs!=null&&/^revision_/.test(r.op))p.push(i.obs+' '+(i.obs===1?'observación':'observaciones'));
  if(r.op==='asignado')p.push('responsable: '+(i.asignado||'sin asignar')+(i.plazo?' · plazo '+i.plazo:''));
  if(i.periodo)p.push('período: '+i.periodo);
  if(i.restore)p.push('restaurado desde respaldo');
  if(i.cambiar)p.push('debe cambiar la clave al entrar');
  if(i.rol)p.push('permiso: '+i.rol);if(i.usuario)p.push('usuario: '+i.usuario);if(i.mime)p.push(i.mime+' · '+Math.round((i.bytes||0)/1024)+' KB');if(r.op==='purge')p.push((i.n||0)+' archivo(s) sin uso · '+Math.round((i.bytes||0)/1024)+' KB');
  return p.join(' · ')}
function link(r){if(r.col==='poev'&&r.op!=='delete')return`<a href="#poev-${esc(String(r.did).toLowerCase())}">${esc(r.did)}</a>`;if(r.col==='etapas'&&r.op!=='delete')return`<a href="#proceso-${esc(encodeURIComponent(r.did))}">${esc(r.did)}</a>`;return esc(r.did||'')}
async function cargar(mas){
  const a=A();if(!a.audit)return;AU.loading=true;AU.err='';a.render();
  try{const d=await a.audit.list({...AU.f,limit:100,before:mas&&AU.rows.length?AU.rows[AU.rows.length-1].id:''});
    AU.rows=mas?AU.rows.concat(d.rows):d.rows;AU.users=d.users||AU.users;AU.more=d.more}
  catch(e){AU.err=e.message}
  AU.loading=false;AU.loaded=true;a.render();
}
function vAuditoria(){
  const a=A();
  if(!a.canAprob)return'<p class="sm"><a href="#mas">← Más</a></p><h1>Registro de auditoría</h1><div class="empty">Solo el supervisor o un aprobador puede ver el registro completo. El historial de cada documento está en su pestaña «Versiones».</div>';
  if(!a.audit)return'<h1>Registro de auditoría</h1><div class="empty">Sin conexión con el servidor.</div>';
  if(!AU.loaded&&!AU.loading)setTimeout(()=>cargar(false),0);
  const f=AU.f,opt=(o,v)=>o.map(([k,t])=>`<option value="${esc(k)}"${k===v?' selected':''}>${esc(t)}</option>`).join('');
  const rows=AU.rows.map(r=>`<tr><td>${esc(fdt(r.at))}</td><td>${esc(r.usr||'—')}${r.rol?` <small class="mut">${esc(r.rol)}</small>`:''}</td><td>${esc(OPS[r.op]||r.op)}</td><td>${esc(colN(r.col))}</td><td>${link(r)}</td><td>${esc(detalle(r))}</td>${a.isAdmin?`<td><small class="mut">${esc(r.ip||'')}</small></td>`:''}</tr>`).join('');
  return`<p class="sm"><a href="#mas">← Más</a></p><div class="pgh"><h1>Registro de auditoría</h1>${AU.rows.length&&a.dl?'<button data-au="csv">Descargar CSV</button>':''}</div>
  
  <form class="row filt" id="auf"><label>Qué<select name="col">${opt([['','Todo'],['poev','Documentos'],['etapas','Etapas'],['productos','Productos'],['personas','Personas'],['capac','Capacitación'],['tareas','Tareas'],['config','Configuración'],['fuentes','Fuentes'],['users','Usuarios'],['blobs','Archivos'],['app','Errores de la app']],f.col)}</select></label><label>Usuario<select name="usr">${opt([['','Todos'],...AU.users.map(u=>[u,u])],f.usr)}</select></label><label>Acción<select name="op">${opt([['','Todas'],...Object.entries(OPS)],f.op)}</select></label><label>Desde<input type="date" name="desde" value="${esc(f.desde)}"></label><label>Hasta<input type="date" name="hasta" value="${esc(f.hasta)}"></label><label>Texto<input type="search" name="q" value="${esc(f.q)}" placeholder="código, título…"></label><button class="p">Filtrar</button></form>
  ${AU.err?`<p class="pc">${esc(AU.err)}</p>`:''}
  ${AU.rows.length?`<div class="tw"><table class="stack mtab"><thead><tr><th scope="col">Fecha y hora</th><th scope="col">Usuario</th><th scope="col">Acción</th><th scope="col">Dónde</th><th scope="col">Registro</th><th scope="col">Detalle</th>${a.isAdmin?'<th scope="col">IP</th>':''}</tr></thead><tbody>${rows}</tbody></table></div>`:AU.loading?'':'<div class="empty">Sin registros con esos filtros.</div>'}
  ${AU.loading?'<p class="mut" aria-live="polite">Cargando…</p>':AU.more?'<p><button data-au="more">Cargar más</button></p>':''}`;
}
function auCsv(){const q=v=>'"'+String(v??'').replace(/"/g,'""')+'"',a=A();
  const head=['Fecha y hora','Usuario','Permiso','Acción','Dónde','Registro','Detalle',...(a.isAdmin?['IP']:[])];
  const txt='﻿'+[head,...AU.rows.map(r=>[fdt(r.at),r.usr||'',r.rol||'',OPS[r.op]||r.op,colN(r.col),r.did||'',detalle(r),...(a.isAdmin?[r.ip||'']:[])])].map(r=>r.map(q).join(';')).join('\r\n');
  a.dl.save({filename:'auditoria_'+a.today()+'.csv',data:new Blob([txt],{type:'text/csv;charset=utf-8'})})}

/* ---------- inicio: lo que necesita atención ---------- */
function home(){
  const a=A();if(!Object.keys(a.S().poev).length)return'';
  const R=rows(),c=resumen(R),rv=R.filter(r=>r.est==='En revisión');
  const B=(a.S().config||{}).respaldo||{},bd=B.ultimo?Math.floor((Date.now()-B.ultimo)/864e5):null,bk=a.isAdmin&&(bd===null||bd>30);
  if(!c.Vencida&&!c['Por vencer']&&!rv.length&&!bk)return'';
  const li=[];
  if(bk)li.push(`<li class="pc">${bd===null?'Aún no hay un <b>respaldo completo</b> registrado':`El último respaldo es de hace <b>${bd} días</b>`}: <a href="#respaldo">descargar respaldo con fotos</a></li>`);
  if(rv.length)li.push(`<li>${a.canAprob?'<b>Tienes que aprobar</b>':'Esperan aprobación'}: ${rv.slice(0,5).map(r=>`<a href="#poev-${esc(r.code.toLowerCase())}">${esc(r.code)}</a>`).join(', ')}${rv.length>5?' y '+(rv.length-5)+' más':''}</li>`);
  if(c.Vencida)li.push(`<li class="pc"><b>${c.Vencida}</b> documento${c.Vencida>1?'s':''} con la revisión periódica vencida</li>`);
  if(c['Por vencer'])li.push(`<li><b>${c['Por vencer']}</b> documento${c['Por vencer']>1?'s':''} por revisar en los próximos ${a.G().avisoRevision} días</li>`);
  return`<section class="card"><div class="row" style="justify-content:space-between"><h2 style="margin:0">Control de documentos</h2><a href="#maestra">Lista maestra</a></div><ul style="margin:8px 0 0;padding-left:20px">${li.join('')}</ul></section>`;
}

/* ---------- eventos ---------- */
document.addEventListener('input',e=>{const t=e.target;if(t.dataset&&t.dataset.cm==='cmq'){ST.q=t.value;const p=t.selectionStart;A().render();const n=document.getElementById('cmq');if(n){n.focus();try{n.setSelectionRange(p,p)}catch(x){}}}});
document.addEventListener('change',e=>{const t=e.target,k=t.dataset&&t.dataset.cm;if(!k||k==='cmq')return;if(k==='cmest')ST.est=t.value;if(k==='cmrev')ST.rev=t.value;if(k==='cmtipo')ST.tipo=t.value;A().render()});
document.addEventListener('submit',e=>{if(e.target.id!=='auf')return;e.preventDefault();const fd=new FormData(e.target);for(const k in AU.f)AU.f[k]=String(fd.get(k)||'');cargar(false)});
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-cmf],[data-cm-x],[data-au]');if(!b)return;
  if(b.dataset.cmf!=null){const [k,v]=b.dataset.cmf.split(':');ST.est='';ST.rev='';if(k==='est')ST.est=v;if(k==='rev')ST.rev=v;A().render();return}
  const x=b.dataset.cmX;if(x==='csv')csvOut();else if(x==='print')printOut();else if(x==='clear'){ST.q=ST.est=ST.rev=ST.tipo='';A().render()}
  if(b.dataset.au==='more')cargar(true);else if(b.dataset.au==='csv')auCsv();
});
const prevAfter=window.XAFTER;
window.XAFTER=function(r,m){if(prevAfter)prevAfter(r,m);
  const E=A().EMP(),og=document.getElementById('org'),key=(E.logo||'')+'|'+(E.nombre||'');   // empresa (logo y nombre) junto a la marca Kairoth en la barra superior
  if(og&&og.dataset.k!==key){og.dataset.k=key;og.hidden=!(E.logo||E.nombre);og.title=E.nombre||'';og.innerHTML=(E.logo?`<i class="img"><img src="${A().img(E.logo)}" alt=""></i>`:'')+(E.nombre?`<span>${esc(E.nombre)}</span>`:'')}
  if(r!=='auditoria'&&!AU.loading)AU.loaded=false; // al volver a la pantalla se recarga
};
window.XV=Object.assign(window.XV||{},{maestra:vMaestra,auditoria:vAuditoria});
(window.XHOMES=window.XHOMES||[]).push(home);
window.CONTROL={rows,resumen,OPS,colN,detalle};
})();
