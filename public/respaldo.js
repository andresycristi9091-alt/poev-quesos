/* Respaldo y restauración: respaldo solo datos (JSON) o completo con los archivos (ZIP), y restaurar cualquiera de los
   dos. Las partes sin pantalla (qué archivos lleva un respaldo y qué registros se restauran) se prueban en Node; un
   respaldo descargado antes de la Fase 3 trae los productos en `quesos` y se restaura en `productos` (public/compat.js).
   Antes vivía en app.js. */
(function(root){
const Compat=root.Compat||require('./compat');
/* respaldo: ids de archivos subidos (fotos de pasos y anexos, diagramas, logo, archivos de fuentes) */
const BKEYS=new Set(['foto','diagrama','logo','blob']);
function blobIds(o,acc=new Set()){
  const id=v=>typeof v==='string'&&/^[A-Za-z0-9_.~-]{1,100}$/.test(v);
  if(Array.isArray(o))o.forEach(x=>blobIds(x,acc));
  else if(o&&typeof o==='object')for(const [k,v] of Object.entries(o)){
    if(BKEYS.has(k)&&id(v))acc.add(v);
    else if(k==='fotos_por_paso'&&v&&typeof v==='object')Object.values(v).filter(id).forEach(x=>acc.add(x));
    else if(v&&typeof v==='object')blobIds(v,acc);
  }
  return acc;
}
/* un respaldo de esta app trae al menos una de sus colecciones (con su nombre de hoy o el de antes) */
const nombres=c=>[c,...(Compat.ANTIGUAS[c]?[Compat.ANTIGUAS[c]]:[])];
const valido=(o,cols)=>!!o&&typeof o==='object'&&cols.some(c=>nombres(c).some(n=>o[n]));
/* [ruta, datos] de cada registro a restaurar, con los nombres de hoy */
function registros(o,cols){
  const regs=[];
  for(const c of cols){const d=nombres(c).map(n=>o[n]).find(x=>x&&typeof x==='object')||{};for(const [id,x] of Object.entries(d))regs.push([c+'/'+id,Compat.doc(c,id,x)])}
  for(const [c,vs] of Object.entries(o.versiones||{}))for(const [id,d] of Object.entries(vs||{}))regs.push([`poev/${c}/versiones/${id}`,Compat.doc('poev/'+c+'/versiones',id,d)]);
  return regs;
}
if(typeof module==='object'&&module.exports){module.exports={blobIds,valido,registros};return}
const A=()=>window.APP;
function vRespaldo(){const {S,fmtD,h,dl,isAdmin}=A(),R=(S().config||{}).respaldo||{},dias=R.ultimo?Math.floor((Date.now()-R.ultimo)/864e5):null;
  return`<p class="sm"><a href="#mas">← Más</a></p><h1>Respaldo y exportar</h1>
  <p class="${dias===null||dias>30?'pc':'mut'}">${R.ultimo?`Último respaldo: ${fmtD(R.fecha)} (hace ${dias} día${dias===1?'':'s'}) · ${R.tipo==='completo'?'completo con archivos':'solo datos'}${R.usr?' · por '+h(R.usr):''}.`:'Todavía no se registra ningún respaldo.'}${dias===null||dias>30?' Se recomienda un respaldo completo al menos una vez al mes, guardado fuera del computador (pendrive o carpeta compartida de la empresa).':''}</p>
  <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:14px">
   <div class="card"><h2 style="margin-top:0">Respaldo completo (ZIP)</h2><p>Todos los datos <b>más las fotos, diagramas, logo y archivos de fuentes</b>. Es el que sirve para recuperar la planta completa o trasladarla a otro servidor.</p>${dl?'<button class="p" data-act="backupzip">Descargar respaldo completo</button>':''}</div>
   <div class="card"><h2 style="margin-top:0">Solo datos (JSON)</h2><p>Documentos con sus versiones archivadas, productos, etapas y levantamiento, fuentes con su texto y configuración. Liviano; las fotos quedan como referencia.</p>${dl?'<button data-act="backup">Descargar solo datos</button>':''}</div>
  </div>
  <p class="sm mut">Ambos respaldos incluyen los registros históricos de personas, capacitación, tareas y bitácora.</p>
  ${window.CFG.respaldo()}
  ${dl?'':'<p class="mut">Las descargas no están disponibles en esta vista.</p>'}
  ${isAdmin?'<section class="card" style="margin-top:18px"><h2 style="margin-top:0">Restaurar respaldo</h2><p class="mut">Acepta el ZIP completo o el JSON. Actualiza los registros históricos y sube los archivos faltantes. En Multirubro agrega los registros que falten y conserva los que ya existen. Las firmas y fechas de aprobación se conservan tal como estaban.</p><label for="rest">Archivo de respaldo</label><input type="file" id="rest" accept=".json,.zip,application/json,application/zip"></section>':''}`}
async function respaldoMultirubro(){
  const {api}=window.MRUI;
  const {colecciones}=await api(null,'?respaldo=1');
  if(!colecciones.length)return;
  const datos={};
  for(const coleccion of colecciones){
    let desde=0;datos[coleccion]=[];
    do{
      const lote=await api(null,`?respaldo=1&coleccion=${encodeURIComponent(coleccion)}&desde=${desde}`);
      datos[coleccion].push(...lote.datos);desde=lote.siguiente;
    }while(desde!==null);
  }
  return {version:1,datos};
}
async function restaurarMultirubro(respaldo){
  if(respaldo.version!==1||!respaldo.datos)throw new Error('Formato de respaldo multirubro incompatible.');
  const {api}=window.MRUI;
  const {colecciones}=await api(null,'?respaldo=1');
  if(!colecciones.length)throw new Error('Habilita Multirubro antes de restaurar este respaldo.');
  let n=0,existentes=0;
  for(const coleccion of colecciones){
    const filas=respaldo.datos[coleccion];
    if(!Array.isArray(filas))throw new Error('Falta una colección del respaldo multirubro.');
    let lote=[],peso=2;
    const enviar=async()=>{
      if(!lote.length)return;
      const r=await api({accion:'restaurar',coleccion,datos:lote});
      n+=r.guardados;existentes+=r.existentes;lote=[];peso=2;
    };
    for(const fila of filas){
      const bytes=new TextEncoder().encode(JSON.stringify(fila)).length+1;
      if(peso+bytes>3000000||lote.length>=25)await enviar();
      lote.push(fila);peso+=bytes;
    }
    await enviar();
  }
  return {n,existentes};
}
async function snapshotAll(){const {today,db,RESPALDO}=A(),o={exportado:today(),exportadoEn:new Date().toISOString(),versiones:{}};
  /* se lee todo directo del servidor (no de la copia en pantalla), para que el respaldo incluya lo último guardado por cualquiera */
  const cs=await Promise.all(RESPALDO.map(c=>db.collection(c).get()));
  RESPALDO.forEach((c,i)=>{o[c]={};cs[i].docs.forEach(d=>o[c][d.id]=d.data())});
  for(const c of Object.keys(o.poev)){const v=await db.collection('poev/'+c+'/versiones').get();if(!v.empty){o.versiones[c]={};v.docs.forEach(d=>o.versiones[c][d.id]=d.data())}}
  const multirubro=await respaldoMultirubro();if(multirubro)o.multirubro=multirubro;
  return o}
async function backup(full){
  const {toast,dl,banner,img,EMP,canW,db,today,me}=A();
  toast('Preparando respaldo…');let o,falt=0,nf=0;
  try{o=await snapshotAll()}catch(e){console.error(e);toast('No se pudo leer todo desde el servidor; revisa la conexión e intenta de nuevo.');return}
  try{
    if(!full)await dl.save({filename:'Respaldo_POEV_'+today()+'.json',data:JSON.stringify(o,null,1)});
    else{
      if(!window.JSZip)throw new Error('No se pudo cargar el compresor ZIP');
      const z=new JSZip(),ids=[...blobIds(o)],meta={};
      for(let i=0;i<ids.length;i++){banner(`Respaldo: descargando archivo ${i+1} de ${ids.length}…`);
        try{const r=await fetch(img(ids[i]),{credentials:'same-origin'});if(!r.ok)throw new Error(r.status);const b=await r.blob();meta[ids[i]]=(b.type||'application/octet-stream').split(';')[0];z.file('archivos/'+ids[i],b);nf++}catch(e){falt++}}
      if(falt)throw new Error('Faltan '+falt+' archivos. Reintenta el ZIP o descarga el respaldo solo datos.');
      banner('Respaldo: comprimiendo…');
      z.file('respaldo.json',JSON.stringify(o,null,1),{compression:'DEFLATE'});
      z.file('archivos.json',JSON.stringify(meta,null,1));
      z.file('LEAME.txt',`Respaldo completo de Kairoth\r\nEmpresa: ${EMP().nombre||''}\r\nFecha: ${new Date().toLocaleString(Region.idioma(),{timeZone:Region.zona()})}\r\nRegistros: respaldo.json · Archivos: ${nf} en la carpeta archivos/ (tipos en archivos.json)\r\n\r\nPara restaurar: Más > Respaldo y exportar > Restaurar respaldo (solo el supervisor), y elegir este ZIP.\r\n`);
      const blob=await z.generateAsync({type:'blob',mimeType:'application/zip'});
      await dl.save({filename:'Respaldo_POEV_completo_'+today()+'.zip',data:blob});
    }
    if(canW)await db.doc('config/respaldo').set({ultimo:Date.now(),fecha:today(),tipo:full?'completo':'datos',usr:me().name||'',archivos:nf}).catch(()=>{});
    toast(full?`Respaldo completo descargado (${nf} archivos${falt?`; ${falt} no se encontraron`:''})`:'Respaldo de datos descargado');
  }catch(e){if(e.code!=='declined')toast(e.message||String(e))}finally{banner('')}}
document.addEventListener('change',async e=>{if(e.target.id!=='rest')return;const f=e.target.files[0];e.target.value='';if(!f)return;
  const {fmtD,banner,assets,write,toast,RESPALDO}=A();
  try{let o,files=null;
    if(/\.zip$/i.test(f.name)||/zip/.test(f.type)){
      if(!window.JSZip)throw new Error('no se pudo cargar el lector ZIP');
      const z=await JSZip.loadAsync(f),j=z.file('respaldo.json');if(!j)throw new Error('el ZIP no trae respaldo.json');
      o=JSON.parse(await j.async('string'));const mf=z.file('archivos.json'),meta=mf?JSON.parse(await mf.async('string')):{};
      files=Object.entries(meta).map(([id,mime])=>({id,mime,f:z.file('archivos/'+id)})).filter(x=>x.f&&/^[A-Za-z0-9_.~-]{1,100}$/.test(x.id));
    }else o=JSON.parse(await f.text());
    if(!valido(o,RESPALDO))throw new Error('no parece un respaldo de esta app');
    const regs=registros(o,RESPALDO);
    if(!confirm(`Restaurar el respaldo del ${o.exportado?fmtD(o.exportado):'(sin fecha)'}:\n\n• ${regs.length} registros${files?`\n• ${files.length} archivos (fotos, diagramas, logo, fuentes)`:''}\n\nSe actualizan los registros históricos. Los registros existentes de Multirubro se conservan. ¿Continuar?`))return;
    let n=0,nf=0,bad=0;
    if(files)for(let i=0;i<files.length;i++){banner(`Restaurando archivo ${i+1} de ${files.length}…`);const x=files[i];try{await assets.restore(x.id,new Blob([await x.f.async('arraybuffer')],{type:x.mime}));nf++}catch(err){bad++;console.error(err)}}
    if(bad&&o.multirubro)throw new Error('Algunos archivos no se pudieron restaurar. Reintenta antes de restaurar los procedimientos.');
    const mr=o.multirubro?await restaurarMultirubro(o.multirubro):{n:0,existentes:0};
    for(let i=0;i<regs.length;i++){if(i%10===0)banner(`Restaurando registro ${i+1} de ${regs.length}…`);if(await write(regs[i][0],regs[i][1],false,{restore:true}))n++}
    toast(`${n+mr.n} registros${files?` y ${nf} archivos`:''} restaurados${bad?` (${bad} archivos con error)`:''}${mr.existentes?` · ${mr.existentes} registros multirubro ya existentes`:''}`);
  }catch(err){toast('No se pudo restaurar: '+err.message)}finally{banner('')}});
window.Respaldo={vista:vRespaldo,descargar:backup,blobIds,valido,registros};
})(typeof window==='object'?window:globalThis);
