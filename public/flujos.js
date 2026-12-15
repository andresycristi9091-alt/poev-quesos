/* Diagramas de flujo automáticos: motor de dibujo SVG (sin librerías) y pantalla Diagramas */
(function(){
const A=()=>window.APP;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const FONT='Arial, Helvetica, sans-serif';
const FS=13,LH=16,SFS=11,SLH=13,W=240,PAD=10,GAPY=44,GAPX=56;

/* ---------- utilidades de texto ---------- */
function wrap(t,maxW,fs,maxL){
 const cw=fs*0.56,max=Math.max(6,Math.floor(maxW/cw)),out=[];let line='';
 for(let w of String(t??'').replace(/\s+/g,' ').trim().split(' ')){
  if(!w)continue;
  while(w.length>max){if(line){out.push(line);line=''}out.push(w.slice(0,max-1)+'-');w=w.slice(max-1)}
  if(!line)line=w;else if((line+' '+w).length<=max)line+=' '+w;else{out.push(line);line=w}
 }
 if(line)out.push(line);
 if(maxL&&out.length>maxL){out.length=maxL;out[maxL-1]=out[maxL-1].replace(/.{0,2}$/,'')+'…'}
 return out;
}
const clip=(s,n)=>{s=String(s??'').replace(/\s+/g,' ').trim();return s.length>n?s.slice(0,n-1)+'…':s};

/* ---------- estilos por forma ---------- */
const ST={
 term:{f:'#14232e',s:'#14232e',t:'#ffffff'},
 proc:{f:'#ffffff',s:'#14232e',t:'#15202b'},
 dec:{f:'#fff6d6',s:'#b38600',t:'#2b2100'},
 insp:{f:'#e6efff',s:'#0b5cad',t:'#0b2f5c',tag:'CONTROL'},
 doc:{f:'#eaf6ee',s:'#157347',t:'#0d3b24',tag:'REGISTRO'},
 io:{f:'#f2f2ee',s:'#5b6873',t:'#15202b'},
 wait:{f:'#fbf1e4',s:'#8a5a00',t:'#3d2800',tag:'ESPERA'},
 store:{f:'#efeaf8',s:'#5b3fa0',t:'#2a1b52',tag:'ALMACENAMIENTO'},
 trans:{f:'#e8f4f7',s:'#1d6f80',t:'#0d3640',tag:'TRANSPORTE'},
 bad:{f:'#ffe8ea',s:'#c4162a',t:'#5c0a14'},
 stage:{f:'#ffffff',s:'#14232e',t:'#15202b'}
};
const LEV={'Por levantar':'#9aa7b2','En levantamiento':'#f2b705','Levantado':'#1f5fbf','Validado':'#157347'};

/* ---------- medidas de cada nodo ---------- */
function measure(n){
 const sh=n.shape||'proc',w=n.w||(sh==='dec'?260:sh==='term'?220:W);
 const tw=sh==='dec'?w*0.58:sh==='io'?w-44:w-2*PAD-(n.star?14:0);
 const L=wrap(n.label,tw,FS,sh==='dec'?4:6),Sb=n.sub?wrap(n.sub,tw,SFS,sh==='dec'?2:5):[];
 const tag=n.tag||(ST[sh]||{}).tag;
 let hh=PAD*2+L.length*LH+Sb.length*SLH+(tag?14:0)+(Sb.length?4:0);
 if(sh==='dec')hh=Math.max(92,Math.round(hh*1.75));
 if(sh==='term')hh=Math.max(42,hh);
 if(sh==='doc')hh+=8;
 Object.assign(n,{w,h:Math.max(hh,40),L,Sb,tagT:tag});
}

/* ---------- distribución por capas (de arriba a abajo) ---------- */
function layout(nodes,edges){
 const by={};nodes.forEach((n,i)=>{n.i=i;by[n.id]=n;measure(n)});
 edges=edges.filter(e=>by[e.from]&&by[e.to]);
 const out={};nodes.forEach(n=>out[n.id]=[]);edges.forEach(e=>out[e.from].push(e));
 // aristas de retorno (ciclos) con DFS en el orden de entrada
 const st={};const dfs=id=>{st[id]=1;for(const e of out[id]){if(st[e.to]===1)e.back=true;else if(!st[e.to])dfs(e.to)}st[id]=2};
 nodes.forEach(n=>{if(!st[n.id])dfs(n.id)});
 const fw=edges.filter(e=>!e.back),indeg={};nodes.forEach(n=>indeg[n.id]=0);fw.forEach(e=>indeg[e.to]++);
 const q=nodes.filter(n=>!indeg[n.id]).map(n=>n.id),lay={};nodes.forEach(n=>lay[n.id]=0);
 while(q.length){const id=q.shift();for(const e of fw.filter(x=>x.from===id)){lay[e.to]=Math.max(lay[e.to],lay[id]+1);if(!--indeg[e.to])q.push(e.to)}}
 nodes.forEach(n=>n.layer=n.fixLayer!=null?n.fixLayer:lay[n.id]);
 const nl=Math.max(0,...nodes.map(n=>n.layer))+1,L=[...Array(nl)].map(()=>[]);
 nodes.forEach(n=>L[n.layer].push(n));
 const par=id=>fw.filter(e=>e.to===id).map(e=>by[e.from]);
 // orden dentro de la capa: la rama principal (sin etiqueta «No») primero
 L.forEach(a=>a.sort((x,y)=>(x.side||0)-(y.side||0)||x.i-y.i));
 // posiciones x: cada nodo bajo sus padres, sin traslapes
 L.forEach((a,li)=>{
  a.forEach((n,k)=>{const ps=par(n.id).filter(p=>p.layer<li);n.dx=ps.length?ps.reduce((s,p)=>s+p.cx,0)/ps.length+(n.side?(n.side*(W/2+GAPX/2+n.w/2)):0):(k?a[k-1].dx+a[k-1].w/2+GAPX+n.w/2:n.w/2)});
  a.sort((x,y)=>x.dx-y.dx);
  let last=-1e9;a.forEach(n=>{n.cx=Math.max(n.dx,last+GAPX+n.w/2);last=n.cx+n.w/2});
  const shift=a.reduce((s,n)=>s+(n.dx-n.cx),0)/(a.length||1);if(shift<0)a.forEach(n=>n.cx+=shift);
 });
 const minX=Math.min(...nodes.map(n=>n.cx-n.w/2));nodes.forEach(n=>n.cx+=40-minX);
 let y=0;L.forEach(a=>{const mh=Math.max(...a.map(n=>n.h));a.forEach(n=>{n.cy=y+mh/2});y+=mh+GAPY});
 return{by,edges,height:y-GAPY,width:Math.max(...nodes.map(n=>n.cx+n.w/2))+40};
}

/* ---------- dibujo ---------- */
function shapeSVG(n){
 const s=ST[n.shape]||ST.proc,x=n.cx-n.w/2,y=n.cy-n.h/2,w=n.w,h=n.h;
 let fill=n.fill||s.f,stroke=n.danger?'#c4162a':(n.stroke||s.s),sw=n.danger||n.star?2.6:1.6,g='';
 if(n.shape==='term')g=`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h/2}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
 else if(n.shape==='dec')g=`<polygon points="${n.cx},${y} ${x+w},${n.cy} ${n.cx},${y+h} ${x},${n.cy}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
 else if(n.shape==='io')g=`<polygon points="${x+16},${y} ${x+w},${y} ${x+w-16},${y+h} ${x},${y+h}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
 else if(n.shape==='doc')g=`<path d="M${x},${y} H${x+w} V${y+h-10} C${x+w*0.75},${y+h-22} ${x+w*0.5},${y+h+6} ${x+w*0.25},${y+h-6} S${x},${y+h-10} ${x},${y+h-10} Z" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
 else if(n.shape==='stage'){const c=n.band||'#9aa7b2';g=`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/><rect x="${x}" y="${y}" width="10" height="${h}" rx="5" fill="${c}"/>`}
 else g=`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
 if(n.shape==='insp')g+=`<rect x="${x+4}" y="${y+4}" width="${w-8}" height="${h-8}" rx="6" fill="none" stroke="${stroke}" stroke-width="0.8"/>`;
 const tc=n.textColor||s.t,tot=(n.tagT?14:0)+n.L.length*LH+(n.Sb.length?4+n.Sb.length*SLH:0);
 let ty=n.cy-tot/2,t='';
 if(n.tagT){t+=`<text x="${n.cx}" y="${ty+10}" font-size="9.5" font-weight="700" letter-spacing="1" fill="${stroke}" text-anchor="middle">${esc(n.tagT)}</text>`;ty+=14}
 n.L.forEach((l,i)=>{t+=`<text x="${n.cx+(n.star?-6:0)}" y="${ty+12+i*LH}" font-size="${FS}" font-weight="${n.shape==='term'||n.bold?700:600}" fill="${tc}" text-anchor="middle">${esc(l)}</text>`});
 ty+=n.L.length*LH+4;
 n.Sb.forEach((l,i)=>{t+=`<text x="${n.cx+(n.star?-6:0)}" y="${ty+10+i*SLH}" font-size="${SFS}" fill="${n.shape==='term'?'#d3dbe1':'#505e6b'}" text-anchor="middle">${esc(l)}</text>`});
 if(n.star)t+=`<circle cx="${x+w-14}" cy="${y+14}" r="10" fill="#f2b705"/><text x="${x+w-14}" y="${y+18.5}" font-size="12" text-anchor="middle" fill="#1d1600">★</text>`;
 if(n.danger)t+=`<text x="${x+(n.shape==='dec'?w/2-8:10)}" y="${y+(n.shape==='dec'?h/2+5:16)}" font-size="13" fill="#c4162a" font-weight="700">${n.shape==='dec'?'':'⚠'}</text>`;
 const body=`<g>${g}${t}</g>`;
 return n.link?`<a href="${esc(n.link)}">${body}</a>`:body;
}
function edgeSVG(e,by,lane){
 const u=by[e.from],v=by[e.to],col=e.color||'#3b4a56',dash=e.dash?' stroke-dasharray="6 4"':'';let d,lx,ly,anchor='start';
 const ub=u.cy+u.h/2,vt=v.cy-v.h/2;
 if(e.back){const xr=lane.x+lane.k*14,ey=vt-10-(lane.k%3)*5,ex=v.cx+v.w*0.3;lane.k++;d=`M${u.cx+u.w/2},${u.cy} H${xr} V${ey} H${ex} V${vt-2}`;lx=u.cx+u.w/2+6;ly=u.cy-6}
 else if(u.shape==='dec'&&Math.abs(v.cx-u.cx)>2){const sx=v.cx>u.cx?u.cx+u.w/2:u.cx-u.w/2;d=`M${sx},${u.cy} H${v.cx} V${vt-2}`;lx=sx+(v.cx>u.cx?6:-6);ly=u.cy-6;anchor=v.cx>u.cx?'start':'end'}
 else if(Math.abs(v.cx-u.cx)<=2){
  const blocked=Object.values(by).some(n=>n!==u&&n!==v&&n.layer>u.layer&&n.layer<v.layer&&Math.abs(n.cx-u.cx)<n.w/2+4);
  if(blocked){const xl=Math.min(...Object.values(by).filter(n=>n.layer>=u.layer&&n.layer<=v.layer).map(n=>n.cx-n.w/2))-18-lane.l*12;lane.l++;d=`M${u.cx-u.w/2},${u.cy} H${xl} V${v.cy} H${v.cx-v.w/2-2}`;lx=u.cx-u.w/2-6;ly=u.cy-6;anchor='end'}
  else{d=`M${u.cx},${ub} V${vt-2}`;lx=u.cx+6;ly=ub+13}
 }
 else{const my=vt-GAPY/2;d=`M${u.cx},${ub} V${my} H${v.cx} V${vt-2}`;lx=u.cx+6;ly=ub+13}
 const lab=e.label?`<text x="${lx}" y="${ly}" font-size="11.5" font-weight="700" fill="${e.label==='No'?'#c4162a':e.label==='Sí'?'#157347':'#3b4a56'}" text-anchor="${anchor}">${esc(e.label)}</text>`:'';
 return`<path d="${d}" fill="none" stroke="${col}" stroke-width="1.6"${dash} marker-end="url(#ah)"/>${lab}`;
}
let SEQ=0;
function render(nodes,edges,opt={}){
 const lay=layout(nodes,edges),by=lay.by;
 const nb=lay.edges.filter(e=>e.back).length;
 const top=opt.title?(opt.subtitle?58:40):12,legend=opt.legend||[],legH=legend.length?28+Math.ceil(legend.length/3)*24:0;
 const W2=Math.max(lay.width+nb*14+20,opt.title?Math.min(900,opt.title.length*9+60):0,opt.subtitle?Math.min(140,opt.subtitle.length)*6.4+44:0,legend.length?560:0),H2=lay.height+top+legH+30;
 const lane={x:Math.max(...Object.values(by).map(n=>n.cx+n.w/2))+18,k:0,l:0};
 const id='ah'+(++SEQ);
 let s=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.ceil(W2)} ${Math.ceil(H2)}" width="${Math.ceil(W2)}" height="${Math.ceil(H2)}" font-family="${FONT}" role="img" aria-label="${esc(opt.title||'Diagrama de flujo')}"><defs><marker id="${id}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#3b4a56"/></marker></defs><rect width="100%" height="100%" fill="#ffffff"/>`;
 if(opt.title)s+=`<text x="20" y="26" font-size="17" font-weight="700" fill="#14232e">${esc(opt.title)}</text>`;
 if(opt.subtitle)s+=`<text x="20" y="46" font-size="12" fill="#505e6b">${esc(clip(opt.subtitle,140))}</text>`;
 s+=`<g transform="translate(0,${top})">`;
 s+=lay.edges.map(e=>edgeSVG(e,by,lane)).join('').replace(/url\(#ah\)/g,`url(#${id})`);
 s+=Object.values(by).map(shapeSVG).join('');
 s+='</g>';
 if(legend.length){let x=20,y=lay.height+top+38;s+=`<text x="20" y="${y-8}" font-size="11" font-weight="700" fill="#505e6b">SIMBOLOGÍA</text>`;
  legend.forEach(([sh,l,c],i)=>{if(i&&i%3===0){x=20;y+=24}const st=ST[sh]||ST.proc,f=c||st.f,k=c||st.s;
   const ic=sh==='dec'?`<polygon points="${x+11},${y} ${x+22},${y+8} ${x+11},${y+16} ${x},${y+8}" fill="${f}" stroke="${k}"/>`:sh==='term'?`<rect x="${x}" y="${y+1}" width="22" height="14" rx="7" fill="${f}" stroke="${k}"/>`:sh==='io'?`<polygon points="${x+5},${y+1} ${x+22},${y+1} ${x+17},${y+15} ${x},${y+15}" fill="${f}" stroke="${k}"/>`:sh==='dot'?`<circle cx="${x+11}" cy="${y+8}" r="7" fill="${c}"/>`:`<rect x="${x}" y="${y+1}" width="22" height="14" rx="3" fill="${f}" stroke="${k}"/>`;
   s+=ic+`<text x="${x+30}" y="${y+12}" font-size="11.5" fill="#15202b">${esc(l)}</text>`;x+=180});
 }
 return s+'</svg>';
}

/* ---------- datos de la plataforma ---------- */
const S=()=>A().S();
const etapasAll=()=>A().etapas();
const esApoyo=e=>e.tipo?e.tipo==='apoyo':['CAL','LIM','NUE'].includes(e.id);
const principales=()=>etapasAll().filter(e=>!esApoyo(e));
const apoyo=()=>etapasAll().filter(esApoyo);
const levE=e=>e.lev||'Por levantar';
const lines=t=>Array.isArray(t)?t.filter(Boolean):String(t||'').split(/\r?\n|;/).map(x=>x.trim()).filter(Boolean);

/* diagrama de un documento: desde sus pasos */
function docSVG(p){
 const a=A(),N=[],E=[],ps=p.pasos||[],add=n=>(N.push(n),n.id),link=(f,t,l,x)=>E.push({from:f,to:t,label:l,...(x||{})});
 const crit=(p.parametros||[]).find(x=>x.critico&&x.accion),fall=(p.fallas||[]).find(x=>x.accion);
 const fuera=clip(crit?crit.accion:fall?fall.accion:'Detener, corregir y avisar al supervisor; registrar la desviación',110);
 let prev=add({id:'ini',shape:'term',label:'Inicio: '+(p.titulo||'operación'),sub:(p.codigo||'')+(p.codigo?' v'+(p.version||0):'')});
 const sec=p.sec||{},prv=Object.entries(sec).find(([k])=>/previa/.test(k)),epp=(p.epp||[]).filter(e=>e.obl).map(e=>e.item);
 if((prv&&prv[1].t)||epp.length){const id=add({id:'prev',shape:'io',label:'Antes de partir',sub:clip([(prv&&prv[1].t)||'',epp.length?'EPP: '+epp.join(', '):''].filter(Boolean).join(' · '),180)});link(prev,id);prev=id}
 ps.forEach((s,i)=>{
  const id=add({id:'p'+i,shape:'proc',label:`${i+1}. ${s.accion||a.PC}`,sub:s.punto?clip(s.punto,110):'',star:(s.sim||'').includes('★'),danger:(s.sim||'').includes('⚠')});
  link(prev,id,prev.startsWith('d')?'Sí':'');prev=id;
  if((s.sim||'').includes('★')){const d=add({id:'d'+i,shape:'dec',label:'¿Cumple? '+clip(s.control||'criterio del punto crítico',70)});link(id,d);
   const no=add({id:'n'+i,shape:'proc',side:1,fill:ST.bad.f,stroke:ST.bad.s,textColor:ST.bad.t,label:'No cumple',sub:fuera});link(d,no,'No');link(no,id,'',{color:'#c4162a',dash:1});prev=d}
 });
 const regs=(p.registros||[]).map(r=>r.reg).filter(Boolean);
 if(regs.length){const id=add({id:'reg',shape:'doc',label:'Registrar en: '+clip(regs.join(', '),90)});link(prev,id,prev.startsWith('d')?'Sí':'');prev=id}
 const fin=add({id:'fin',shape:'term',label:'Fin'});link(prev,fin,prev.startsWith('d')?'Sí':'');
 return render(N,E,{title:`${p.codigo||''} · ${p.titulo||''}`,subtitle:`Diagrama de flujo generado desde los pasos · ${p.estado||'Borrador'} · ${a.fmtD(p.actualizado||a.today())}`,legend:[['term','Inicio / fin'],['proc','Paso de la operación'],['dec','Decisión en punto crítico ★'],['io','Condiciones previas'],['doc','Registro'],['bad','Acción si no cumple']]});
}

/* tipos de actividad del levantamiento */
const TACT=[['act','Actividad','proc'],['dec','Decisión (¿…?)','dec'],['insp','Control / inspección','insp'],['doc','Registro / documento','doc'],['wait','Espera','wait'],['trans','Transporte / traslado','trans'],['store','Almacenamiento','store']];
function etapaSVG(e){
 const N=[],E=[],add=n=>(N.push(n),n.id),link=(f,t,l,x)=>E.push({from:f,to:t,label:l,...(x||{})});
 const acts=(e.actividades||[]).filter(x=>(x.desc||'').trim()),ent=lines(e.entradas),sal=lines(e.salidas);
 let prev=add({id:'ini',shape:'term',label:'Inicio: '+(e.nombre||e.id)});
 if(ent.length){const id=add({id:'ent',shape:'io',label:'Entradas',sub:clip(ent.join(', '),180)});link(prev,id);prev=id}
 const pend=[];// decisiones cuya rama «Sí» espera al siguiente nodo
 acts.forEach((x,i)=>{
  const sh=(TACT.find(t=>t[0]===x.tipo)||TACT[0])[2];
  const id=add({id:'a'+i,shape:sh,label:(sh==='dec'?'':`${i+1}. `)+x.desc,sub:[x.resp,x.tiempo?x.tiempo+' min':''].filter(Boolean).join(' · '),star:!!x.pcc,danger:!!x.riesgo});
  if(prev)link(prev,id,prev.startsWith('a')&&N.find(n=>n.id===prev).shape==='dec'?'Sí':'');
  prev=id;
  if(sh==='dec'){
   const back=parseInt(x.vuelve,10);
   if((x.no||'').trim()){const nid=add({id:'no'+i,shape:'proc',side:1,fill:ST.bad.f,stroke:ST.bad.s,textColor:ST.bad.t,label:'No: '+clip(x.no,80)});link(id,nid,'No');if(back>0&&back<=acts.length)link(nid,'a'+(back-1),'',{color:'#c4162a',dash:1});else pend.push(nid)}
   else if(back>0&&back<=acts.length)link(id,'a'+(back-1),'No',{color:'#c4162a',dash:1});
  }
 });
 const last=add(sal.length?{id:'sal',shape:'io',label:'Salidas',sub:clip(sal.join(', '),180)}:{id:'fin',shape:'term',label:'Fin'});
 link(prev,last,prev.startsWith('a')&&N.find(n=>n.id===prev).shape==='dec'?'Sí':'');
 pend.forEach(n=>link(n,last,'',{dash:1}));
 if(sal.length){const f=add({id:'fin',shape:'term',label:'Fin'});link(last,f)}
 const docs=A().activos().filter(p=>p.etapa===e.id).map(p=>p.codigo);
 return render(N,E,{title:`${e.id} · ${e.nombre||''}`,subtitle:[`Levantamiento: ${levE(e)}`,e.resp?'Responsable: '+e.resp:'',docs.length?'Documentos: '+docs.join(', '):''].filter(Boolean).join(' · '),legend:[['term','Inicio / fin'],['io','Entradas / salidas'],['proc','Actividad'],['dec','Decisión'],['insp','Control / inspección'],['doc','Registro'],['wait','Espera'],['trans','Transporte'],['store','Almacenamiento']]});
}

/* mapa general del proceso productivo */
function mapaSVG(){
 const a=A(),g=a.G(),P=principales(),Q=apoyo(),N=[],E=[],act=a.activos();
 const nodeOf=e=>{const ds=act.filter(p=>p.etapa===e.id),ap=ds.filter(p=>p.estado==='Aprobado').length;return{id:'e_'+e.id,shape:'stage',band:LEV[levE(e)],label:`${e.id} · ${e.nombre||''}`,sub:`${levE(e)} · ${ds.length} doc. · ${ap} aprob.`,link:'#proceso-'+encodeURIComponent(e.id),bold:1}};
 N.push({id:'ini',shape:'io',label:g.inicioFlujo});
 P.forEach(e=>N.push(nodeOf(e)));
 N.push({id:'fin',shape:'term',label:g.finFlujo});
 const ids=new Set(P.map(e=>e.id)),inc={};
 P.forEach((e,i)=>{let sig=Array.isArray(e.sig)?e.sig.filter(x=>ids.has(x)&&x!==e.id):(P[i+1]?[P[i+1].id]:[]);
  sig.forEach(t=>{E.push({from:'e_'+e.id,to:'e_'+t});inc[t]=1});if(!sig.length)E.push({from:'e_'+e.id,to:'fin'})});
 P.filter(e=>!inc[e.id]).forEach(e=>E.push({from:'ini',to:'e_'+e.id}));
 if(!P.length)E.push({from:'ini',to:'fin'});
 let svg=render(N,E,{title:'Mapa general del proceso productivo',subtitle:`${g.empresa} · ${g.area} · etapas principales en orden; toca una etapa para abrir su ficha`,legend:[['io','Entrada del proceso'],['term','Producto final'],...Object.entries(LEV).map(([k,c])=>['dot','Levantamiento: '+k,c])]});
 if(!Q.length)return svg;
 // procesos de apoyo: columna a la derecha
 const m=/viewBox="0 0 (\d+) (\d+)"/.exec(svg),w0=+m[1],h0=+m[2],QN=Q.map(e=>{const n=nodeOf(e);measure(n);return n});
 const qh=QN.reduce((s,n)=>s+n.h+16,0)+44,x0=w0+10,W3=w0+W+70,H3=Math.max(h0,qh+100);
 let y=104,box=`<rect x="${x0}" y="70" width="${W+40}" height="${qh}" rx="16" fill="#f6f5f1" stroke="#9aa7b2" stroke-dasharray="6 4"/><text x="${x0+16}" y="92" font-size="12" font-weight="700" fill="#505e6b">PROCESOS DE APOYO (TRANSVERSALES)</text>`;
 QN.forEach(n=>{n.cx=x0+20+n.w/2;n.cy=y+n.h/2;y+=n.h+16;n.L=n.L||[];box+=shapeSVG(n)});
 return svg.replace(/viewBox="0 0 \d+ \d+" width="\d+" height="\d+"/,`viewBox="0 0 ${W3} ${H3}" width="${W3}" height="${H3}"`).replace('</svg>',box+'</svg>');
}

/* flujo por tipo de producto */
function quesoSVG(qid){
 const a=A(),g=a.G(),q=S().quesos[qid]||{},all=etapasAll(),sel=(q.etapas||[]).filter(id=>all.some(e=>e.id===id));
 const es=sel.length?sel.map(id=>all.find(e=>e.id===id)):principales();
 const N=[{id:'ini',shape:'io',label:g.inicioFlujo}],E=[];let prev='ini';
 es.forEach(e=>{const vals=a.qf().filter(f=>f.e===e.id&&q[f.k]!==''&&q[f.k]!=null).map(f=>`${f.l}: ${a.fieldShow(f,q[f.k])}`);
  const docs=a.activos().filter(p=>p.etapa===e.id&&((p.quesos||[]).includes(qid)||(p.quesos||[]).includes('TOD'))).map(p=>p.codigo);
  const id='e_'+e.id;N.push({id,shape:'stage',band:LEV[levE(e)],label:`${e.id} · ${e.nombre||''}`,sub:[...vals,docs.length?'Doc.: '+docs.join(', '):''].filter(Boolean).join(' · ')||'Parámetros '+a.PC,link:'#proceso-'+encodeURIComponent(e.id),bold:1,w:280});E.push({from:prev,to:id});prev=id});
 N.push({id:'fin',shape:'term',label:(q.nombre||qid)+' terminado'});E.push({from:prev,to:'fin'});
 return render(N,E,{title:`Flujo de elaboración · ${q.nombre||qid}`,subtitle:`${sel.length?'Etapas definidas para este producto':'Usa todas las etapas principales (define las suyas en Productos)'} · parámetros desde la matriz de productos`});
}

/* flujos de gestión (cómo funciona la plataforma) */
function gestion(){
 const a=A(),g=a.G(),nv=a.niv();
 const F=[];
 {const N=[{id:'a',shape:'term',label:'Crear o armar el borrador',sub:'Desde «Subir y armar» o «+ Nuevo documento»'},{id:'b',shape:'proc',label:'Borrador v0',sub:'Completar secciones, pasos con foto y fuentes'},{id:'c',shape:'dec',label:'¿Completo? (sin pendientes, con fuentes y «Autorizado»)'},{id:'c2',shape:'proc',side:1,label:'Completar datos, fotos y fuentes',fill:ST.bad.f,stroke:ST.bad.s},{id:'d',shape:'proc',label:'Validar en terreno con el operador'},{id:'e',shape:'proc',label:'Enviar a revisión',sub:'Estado: En revisión (no vigente)'},{id:'f',shape:'dec',label:'¿Lo aprueba la jefatura?'},{id:'f2',shape:'proc',side:1,label:'Devolver a borrador',fill:ST.bad.f,stroke:ST.bad.s},{id:'g',shape:'proc',label:'Aprobado v1+ (vigente)',sub:'Se generan la ficha rápida, la evaluación y el diagrama'},{id:'h',shape:'dec',label:'¿Cambia el proceso?'},{id:'h2',shape:'proc',side:1,label:'Nueva versión',sub:'La anterior queda archivada como obsoleta'},{id:'z',shape:'term',label:'Documento vigente en uso'}];
  const E=[['a','b'],['b','c'],['c','d','Sí'],['c','c2','No'],['c2','b'],['d','e'],['e','f'],['f','g','Sí'],['f','f2','No'],['f2','b'],['g','h'],['h','h2','Sí'],['h2','b'],['h','z','No']].map(([f,t,l])=>({from:f,to:t,label:l}));
  F.push({id:'ciclo',t:'Ciclo de vida de un documento',svg:render(N,E,{title:'Ciclo de vida de un documento',subtitle:'Borrador → En revisión → Aprobado → Nueva versión / Obsoleto'})})}
 {const N=[{id:'a',shape:'term',label:'Persona nueva'},{id:'b',shape:'proc',label:'Inducción (checklist del día 1)',sub:'Nivel 1 en '+a.ind().map(x=>x[0]).join(', ')},{id:'c',shape:'proc',label:'Demostración en la estación',sub:'Nivel 1 · '+nv[1]},{id:'d',shape:'proc',label:'Práctica supervisada',sub:'Nivel 2 · '+nv[2]},{id:'e',shape:'insp',label:'Evaluación del documento'},{id:'f',shape:'dec',label:`¿≥ ${g.notaMin} % y 100 % de pasos ★/⚠?`},{id:'f2',shape:'proc',side:1,label:'Repetir práctica supervisada',fill:ST.bad.f,stroke:ST.bad.s},{id:'g',shape:'proc',label:'Nivel 3 · '+nv[3],sub:'Habilitada si también tiene su limpieza e inducción de seguridad'},{id:'h',shape:'proc',label:'Nivel 4 · '+nv[4],sub:'Candidata a instructor'},{id:'z',shape:'term',label:`Meta: ${g.meta} personas nivel ≥3 por turno`}];
  const E=[['a','b'],['b','c'],['c','d'],['d','e'],['e','f'],['f','g','Sí'],['f','f2','No'],['f2','d'],['g','h'],['h','z']].map(([f,t,l])=>({from:f,to:t,label:l}));
  F.push({id:'capac',t:'Capacitación y habilitación',svg:render(N,E,{title:'Capacitación y habilitación del personal',subtitle:'Niveles de la matriz de competencias'})})}
 {const N=[{id:'a',shape:'term',label:'Elegir una etapa a levantar'},{id:'b',shape:'proc',label:'Observar el proceso en terreno'},{id:'c',shape:'proc',label:'Entrevistar a operador y supervisor'},{id:'d',shape:'doc',label:'Registrar fuentes, fotos y notas'},{id:'e',shape:'proc',label:'Completar SIPOC y actividades',sub:'El diagrama de la etapa se dibuja solo'},{id:'f',shape:'dec',label:'¿Lo valida el supervisor?'},{id:'f2',shape:'proc',side:1,label:'Corregir con lo observado',fill:ST.bad.f,stroke:ST.bad.s},{id:'g',shape:'proc',label:'Etapa «Validado»'},{id:'h',shape:'dec',label:'¿Todas las etapas levantadas?'},{id:'z',shape:'term',label:'Paquete final de diagramas',sub:'Mapa general, por producto, por etapa, por documento y SIPOC'}];
  const E=[['a','b'],['b','c'],['c','d'],['d','e'],['e','f'],['f','g','Sí'],['f','f2','No'],['f2','e'],['g','h'],['h','z','Sí'],['h','a','No']].map(([f,t,l])=>({from:f,to:t,label:l}));
  F.push({id:'lev',t:'Método de levantamiento de procesos',svg:render(N,E,{title:'Método de levantamiento de procesos',subtitle:'Cómo se levanta cada etapa hasta obtener los diagramas finales'})})}
 {const N=[{id:'a',shape:'io',label:'Fuente recibida',sub:'Manual, foto, nota o entrevista'},{id:'b',shape:'doc',label:'Registrar como fuente F-00X'},{id:'c',shape:'proc',label:'Etiquetar etapa, producto y origen'},{id:'d',shape:'proc',label:'Armar borrador automático',sub:'Ordena en secciones y marca '+a.PC},{id:'e',shape:'dec',label:'¿Dos fuentes se contradicen?'},{id:'e2',shape:'proc',side:1,label:'Marcar '+a.CT+' y confirmar con jefatura',fill:ST.bad.f,stroke:ST.bad.s},{id:'z',shape:'term',label:'Borrador listo para completar'}];
  const E=[['a','b'],['b','c'],['c','d'],['d','e'],['e','z','No'],['e','e2','Sí'],['e2','z']].map(([f,t,l])=>({from:f,to:t,label:l}));
  F.push({id:'fuente',t:'De la fuente al borrador',svg:render(N,E,{title:'De la fuente de información al borrador',subtitle:'Nunca se inventan datos: lo que falta queda marcado'})})}
 {const N=[{id:'a',shape:'io',label:'Evento en la plataforma',sub:'Nueva etapa, documento, persona, aprobación…'},{id:'b',shape:'proc',label:'Automatización (plantilla de tareas)',sub:'Configurable en Tareas → Automatización'},{id:'c',shape:'proc',label:'Tareas creadas: Pendiente'},{id:'d',shape:'proc',label:'En curso'},{id:'e',shape:'dec',label:'¿Bloqueada?'},{id:'e2',shape:'wait',side:1,label:'Esperar o pedir ayuda'},{id:'z',shape:'term',label:'Hecha'}];
  const E=[['a','b'],['b','c'],['c','d'],['d','e'],['e','z','No'],['e','e2','Sí'],['e2','d']].map(([f,t,l])=>({from:f,to:t,label:l}));
  F.push({id:'tareas',t:'Tareas y automatización',svg:render(N,E,{title:'Tareas y automatización',subtitle:'Las tareas se crean solas según lo que pasa en la plataforma'})})}
 return F;
}

/* tabla SIPOC */
function sipocHTML(list){
 const es=list||etapasAll(),c=t=>lines(t).map(x=>esc(x)).join('<br>')||'<span class="pc">'+esc(A().PC)+'</span>';
 return`<div class="scroll"><table class="sipoc"><thead><tr><th>Etapa</th><th>Proveedores (S)</th><th>Entradas (I)</th><th>Proceso (P)</th><th>Salidas (O)</th><th>Clientes (C)</th></tr></thead><tbody>${es.map(e=>`<tr><td><b>${esc(e.id)}</b><br>${esc(e.nombre||'')}<div class="sm" style="color:${LEV[levE(e)]}">${esc(levE(e))}</div></td><td>${c(e.proveedores)}</td><td>${c(e.entradas)}</td><td>${(e.actividades||[]).filter(x=>x.desc).map((x,i)=>esc((i+1)+'. '+x.desc)).join('<br>')||esc(e.descripcion||'')||'<span class="pc">'+esc(A().PC)+'</span>'}</td><td>${c(e.salidas)}</td><td>${c(e.clientes)}</td></tr>`).join('')}</tbody></table></div>`;
}

/* ---------- exportar ---------- */
function png(svg,scale=2){return new Promise((ok,no)=>{const m=/viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(svg),w=+(m?m[1]:800),h=+(m?m[2]:600),im=new Image();
 im.onload=()=>{const c=document.createElement('canvas');c.width=Math.round(w*scale);c.height=Math.round(h*scale);const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(im,0,0,c.width,c.height);c.toBlob(b=>b?ok(b):no(new Error('No se pudo crear la imagen')),'image/png')};
 im.onerror=()=>no(new Error('No se pudo dibujar el diagrama'));im.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)})}
async function save(name,data){const a=A();if(!a.dl){a.toast('Las descargas no están disponibles');return}try{await a.dl.save({filename:name,data})}catch(e){if(!e||e.code!=='declined')a.toast('No se pudo descargar: '+(e&&e.message||e))}}
function stats(){const es=etapasAll(),done=es.filter(e=>['Levantado','Validado'].includes(levE(e)));return{total:es.length,done:done.length,falta:es.filter(e=>!['Levantado','Validado'].includes(levE(e))),final:es.length>0&&done.length===es.length}}
function allDiagrams(){
 const a=A(),out=[{grupo:'Mapa general',items:[{t:'Mapa general del proceso productivo',svg:mapaSVG()}]}];
 out.push({grupo:'Flujo por tipo de producto',items:a.quesos().filter(q=>q.seProduce!=='No').map(q=>({t:q.nombre||q.id,svg:quesoSVG(q.id)}))});
 out.push({grupo:'Diagrama de cada etapa (levantamiento)',items:etapasAll().filter(e=>(e.actividades||[]).some(x=>x.desc)).map(e=>({t:e.id+' · '+(e.nombre||''),svg:etapaSVG(e)}))});
 out.push({grupo:'Diagrama de cada documento',items:a.activos().filter(p=>(p.pasos||[]).length).map(p=>({t:p.codigo+' · '+p.titulo,svg:docSVG(p)}))});
 out.push({grupo:'Flujos de gestión (cómo funciona la plataforma)',items:gestion().map(f=>({t:f.t,svg:f.svg}))});
 return out;
}
async function paquete(){
 const a=A(),g=a.G(),st=stats(),D=allDiagrams(),css=window.CSSTXT||'';
 const est=st.final?`<p style="border:3px solid #157347;color:#157347;padding:8px;font-weight:800;text-align:center">VERSIÓN FINAL · todas las etapas (${st.total}) están levantadas o validadas</p>`:`<p style="border:3px solid #d62839;color:#d62839;padding:8px;font-weight:800;text-align:center">BORRADOR · faltan ${st.total-st.done} de ${st.total} etapas por levantar: ${esc(st.falta.map(e=>e.id).join(', '))}</p>`;
 let n=0;const idx=D.map(gr=>gr.items.length?`<li>${esc(gr.grupo)} (${gr.items.length})</li>`:'').join('');
 const body=D.map(gr=>gr.items.length?`<h2 class="pb">${esc(gr.grupo)}</h2>`+gr.items.map(it=>`<h3>${++n}. ${esc(it.t)}</h3><div class="flowbox">${it.svg}</div>`).join(''):'').join('');
 const html=`<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Diagramas de flujo · ${esc(g.empresa)}</title><style>${css}\nbody{padding:20px;color:#111;background:#fff;max-width:1100px;margin:auto}:root{color-scheme:light}.flowbox{border:1px solid #ddd;border-radius:12px;overflow:auto;margin:8px 0 20px}.flowbox svg{max-width:100%;height:auto;display:block;margin:auto}@page{margin:10mm}@media print{.pb{page-break-before:always}.noprint{display:none}.flowbox{border:0;page-break-inside:avoid}}</style></head><body><p class="noprint"><button class="p" onclick="print()">Imprimir o guardar como PDF</button></p>
 <h1>Diagramas de flujo del proceso</h1><p><b>${esc(g.empresa)}</b> · ${esc(g.area)} · generado el ${a.fmtD(a.today())} por la plataforma de manuales POEV</p>${est}<h2>Contenido</h2><ol>${idx}<li>Tabla SIPOC de todas las etapas</li></ol>${body}<h2 class="pb">Tabla SIPOC</h2>${sipocHTML()}</body></html>`;
 await save('Diagramas_de_flujo_'+(st.final?'FINAL_':'BORRADOR_')+a.today()+'.html',html);
}

/* ---------- pantalla Diagramas ---------- */
const V={tab:'general',q:'',e:'',d:''};
function card(t,svg,name,extra){const k='fx'+(++SEQ);return`<div class="card" style="margin:14px 0"><div class="row" style="justify-content:space-between"><h3 style="margin:0">${esc(t)}</h3><div class="row"><button class="sm" data-fx="svg" data-src="#${k}" data-name="${esc(name)}">SVG</button><button class="sm" data-fx="png" data-src="#${k}" data-name="${esc(name)}">PNG</button></div></div>${extra||''}<div class="flowbox" id="${k}">${svg}</div></div>`}
function vDiagramas(){
 const a=A(),st=stats(),tabs=[['general','Mapa general'],['queso','Por producto'],['etapa','Por etapa'],['doc','Por documento'],['gestion','Gestión'],['sipoc','SIPOC']];
 const pct=st.total?Math.round(st.done/st.total*100):0;
 const head=`<p class="sm"><a href="#procesos">← Procesos</a></p><div class="row" style="justify-content:space-between"><h1>Diagramas de flujo</h1><button class="p" data-fx="pack">${st.final?'Descargar paquete FINAL':'Descargar paquete (borrador)'}</button></div>
 <div class="card ${st.final?'okc':''}" style="margin:10px 0"><div class="row" style="justify-content:space-between"><b>${st.final?'✔ Todos los procesos están levantados: los diagramas finales están listos.':`Levantamiento: ${st.done} de ${st.total} etapas listas (${pct} %)`}</b><a href="#procesos">Ver procesos</a></div><div class="bar lt" style="margin-top:8px"><span style="width:${pct}%;background:var(--ok)"></span></div>${st.final?'':`<p class="sm mut" style="margin:8px 0 0">Faltan: ${st.falta.map(e=>`<a href="#proceso-${encodeURIComponent(e.id)}">${esc(e.id)}</a>`).join(', ')}. Cuando todas estén en «Levantado» o «Validado», el paquete sale como versión final. Los diagramas se actualizan solos con cada cambio.</p>`}</div>
 <div class="subtabs">${tabs.map(([k,l])=>`<button class="${V.tab===k?'on':''}" data-fx="tab" data-t="${k}">${l}</button>`).join('')}</div>`;
 let b='';
 if(V.tab==='general')b=card('Mapa general del proceso productivo',mapaSVG(),'Mapa_general');
 else if(V.tab==='queso'){const Q=a.quesos();if(!Q.length)b='<div class="empty">No hay tipos de producto.</div>';else{const q=V.q&&S().quesos[V.q]?V.q:Q[0].id;b=`<label for="fxq">Producto</label><select id="fxq" data-fxs="q" style="max-width:360px">${Q.map(x=>`<option value="${esc(x.id)}" ${x.id===q?'selected':''}>${esc(x.nombre)}</option>`).join('')}</select>`+card('Flujo de elaboración · '+(S().quesos[q].nombre||q),quesoSVG(q),'Flujo_'+q,`<p class="sm mut">Define las etapas de este producto y sus parámetros en <a href="#quesos">Productos</a>.</p>`)}}
 else if(V.tab==='etapa'){const E=etapasAll();if(!E.length)b='<div class="empty">No hay etapas.</div>';else{const e=E.find(x=>x.id===V.e)||E.find(x=>(x.actividades||[]).length)||E[0];b=`<label for="fxe">Etapa</label><select id="fxe" data-fxs="e" style="max-width:420px">${E.map(x=>`<option value="${esc(x.id)}" ${x.id===e.id?'selected':''}>${esc(x.id+' · '+x.nombre)} ${(x.actividades||[]).length?'':'(sin actividades)'}</option>`).join('')}</select>`+((e.actividades||[]).some(x=>x.desc)?card(e.id+' · '+e.nombre,etapaSVG(e),'Etapa_'+e.id,`<p class="sm mut"><a href="#proceso-${encodeURIComponent(e.id)}">Editar actividades de esta etapa</a></p>`):`<div class="empty" style="margin-top:12px">Esta etapa aún no tiene actividades. <a href="#proceso-${encodeURIComponent(e.id)}">Agrégalas en su ficha</a> y el diagrama se dibuja solo.</div>`)}}
 else if(V.tab==='doc'){const L=a.activos();if(!L.length)b='<div class="empty">No hay documentos.</div>';else{const p=L.find(x=>x.codigo===V.d)||L.find(x=>(x.pasos||[]).length)||L[0];b=`<label for="fxd">Documento</label><select id="fxd" data-fxs="d" style="max-width:560px">${L.map(x=>`<option value="${esc(x.codigo)}" ${x.codigo===p.codigo?'selected':''}>${esc(x.codigo+' · '+x.titulo)} ${(x.pasos||[]).length?'':'(sin pasos)'}</option>`).join('')}</select>`+((p.pasos||[]).length?card(p.codigo,docSVG(p),p.codigo+'_flujo'):`<div class="empty" style="margin-top:12px">Este documento aún no tiene pasos. <a href="#poev-${esc(p.codigo.toLowerCase())}">Ábrelo</a> y agrégalos.</div>`)}}
 else if(V.tab==='gestion')b=gestion().map(f=>card(f.t,f.svg,'Gestion_'+f.id)).join('');
 else b=`<p class="mut">Proveedores, entradas, proceso, salidas y clientes de cada etapa (se completa en cada ficha de proceso).</p>${sipocHTML()}`;
 return head+b;
}
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-fx]');if(!b)return;const k=b.dataset.fx,a=A();
 if(k==='tab'){V.tab=b.dataset.t;a.render();return}
 if(k==='pack'){b.disabled=true;a.toast('Armando el paquete de diagramas…');try{await paquete()}finally{b.disabled=false}return}
 const el=document.querySelector(b.dataset.src+' svg');if(!el)return;const svg=el.outerHTML.replace(/<a href="[^"]*">|<\/a>/g,'');
 if(k==='svg')await save(b.dataset.name+'.svg',new Blob([svg],{type:'image/svg+xml'}));
 if(k==='png'){try{await save(b.dataset.name+'.png',await png(svg))}catch(x){a.toast(x.message)}}
});
document.addEventListener('change',e=>{const t=e.target;if(t.dataset.fxs){V[t.dataset.fxs]=t.value;A().render()}});
window.FLOW={render,docSVG,etapaSVG,mapaSVG,quesoSVG,gestion,sipocHTML,png,paquete,stats,TACT,LEV,esApoyo,lines,allDiagrams};
window.XV=Object.assign(window.XV||{},{diagramas:vDiagramas});
})();
