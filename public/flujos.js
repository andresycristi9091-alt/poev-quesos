/* Diagramas de flujo automáticos: motor de dibujo SVG (sin librerías) y pantalla Diagramas */
(function(){
const A=()=>window.APP;
const esc=window.escapeHTML;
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
  a.forEach((n,k)=>{let ps=par(n.id).filter(p=>p.layer<li);
   // si llega desde la rama principal y desde una rama lateral, se alinea con la principal
   if(!n.side){const m=ps.filter(p=>!p.side);if(m.length)ps=m}
   n.dx=ps.length?ps.reduce((s,p)=>s+p.cx,0)/ps.length+(n.side?(n.side*(W/2+GAPX+n.w/2)):0):(k?a[k-1].dx+a[k-1].w/2+GAPX+n.w/2:n.w/2)});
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
 const body=`<g${n.paso!=null?` data-paso="${n.paso}" class="fxn"`:''}>${n.tip?`<title>${esc(n.tip)}</title>`:''}${g}${t}</g>`;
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
 const top=opt.title?(opt.subtitle?58:40):12,legend=opt.legend||[],legH=legend.length?28+Math.ceil(legend.length/3)*24:0,legW=Math.max(180,40+Math.max(0,...legend.map(l=>String(l[1]).length))*6.4);
 const W2=Math.max(lay.width+nb*14+20,opt.title?Math.min(900,opt.title.length*9+60):0,opt.subtitle?Math.min(140,opt.subtitle.length)*6.4+44:0,legend.length?Math.min(legend.length,3)*legW+20:0),H2=lay.height+top+legH+30;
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
   s+=ic+`<text x="${x+30}" y="${y+12}" font-size="11.5" fill="#15202b">${esc(l)}</text>`;x+=legW});
 }
 return s+'</svg>';
}

/* ---------- datos de la plataforma ---------- */
const S=()=>A().S();
const etapasAll=()=>A().etapas();
/* apoyo = proceso transversal. Lo dice la etapa (tipo) o, si no lo trae, el paquete del rubro (config/rubro.apoyo). Las
   organizaciones anteriores a los rubros (sin config/rubro) eran plantas de quesos: para ellas siguen siendo apoyo las del
   paquete de alimentos. */
const APOYO_PREVIO=['CAL','LIM','NUE'];
const esApoyo=e=>{if(e.tipo)return e.tipo==='apoyo';const r=(S().config||{}).rubro;return(r&&r.rubro&&Array.isArray(r.apoyo)?r.apoyo:APOYO_PREVIO).includes(e.id)};
const principales=()=>etapasAll().filter(e=>!esApoyo(e));
const apoyo=()=>etapasAll().filter(esApoyo);
const levE=e=>e.lev||'Por levantar';
const lines=t=>Array.isArray(t)?t.filter(Boolean):String(t||'').split(/\r?\n|;/).map(x=>x.trim()).filter(Boolean);

/* criterio ★ y riesgo ⚠ de un paso. Antes había un solo campo «control» para ambos:
   en un paso solo ⚠ ese texto era el riesgo; si tenía ★, era el criterio. */
function partes(s){
 s=s||{};const sim=s.sim||'',ctl=String(s.control||'').trim();
 if(s.riesgo!=null)return{crit:ctl,riesgo:String(s.riesgo||'').trim()};
 return sim.includes('⚠')&&!sim.includes('★')?{crit:'',riesgo:ctl}:{crit:ctl,riesgo:''};
}

/* qué pasa si un paso no resulta: a dónde sigue el flujo (paso.vuelve: '' repetir, 'sigue', 'fin' o el N° de otro paso) */
function destino(s,i,n){
 const v=String((s&&s.vuelve)||'').trim(),k=parseInt(v,10);
 if(v==='fin')return{k:'fin',t:'Detener el proceso'};
 if(v==='sigue')return{k:'sigue',t:i+1<n?`Seguir con el paso ${i+2}`:'Seguir hasta el cierre'};
 if(/^\d+$/.test(v)&&k>=1&&k<=n&&k!==i+1)return{k:'paso',n:k,t:k<i+1?`Volver al paso ${k}`:`Saltar al paso ${k}`};
 return{k:'repite',t:'Repetir este paso'};
}

/* qué hacer si un ★ no cumple y el paso no lo dice: solo lo que el propio documento indica (acción del parámetro crítico o
   de la falla). Si el documento no lo dice, queda marcado como pendiente: una frase genérica escrita por la app nunca debe
   leerse como una instrucción autorizada de planta. */
const PEND=()=>(A()&&A().PC)||'[PENDIENTE DE VALIDACIÓN]';
function fueraDe(p){
 const crit=(p.parametros||[]).find(x=>x&&x.critico&&x.accion),fall=(p.fallas||[]).find(x=>x&&x.accion);
 return clip(crit?crit.accion:fall?fall.accion:PEND()+' qué hacer si no cumple',110);
}

/* revisión del modelo, como la validación de Bizagi: qué le falta a cada paso para que el diagrama
   y la ficha queden completos. No bloquea nada: orienta. n: 'error' (falta), 'aviso' (revisar), 'sug' (sugerencia) */
const VERBO=/^(no\s+)?[a-záéíóúñü]+(ar|er|ir|ír)(se|lo|la|los|las|le|les)?$/i;
function revisar(p,lim){
 p=p||{};lim=lim||{};
 const mp=+lim.maxPasos||12,mw=+lim.maxPalabras||15,ps=p.pasos||[],R=[],add=(n,paso,t,k)=>R.push({n,paso,t,k:k||''});
 if(!ps.length){add('error',null,'El documento no tiene pasos: el diagrama se dibuja desde ellos.','pasos');return R}
 if(ps.length>mp)add('aviso',null,`Tiene ${ps.length} pasos: sobre ${mp} conviene dividirlo en dos documentos.`,'pasos');
 const sinFoto=[],sinPunto=[],sinVerbo=[],sinTope=[],fuera=fueraDe(p);
 ps.forEach((s,i)=>{
  s=s||{};const ac=one(s.accion),sim=s.sim||'',q=partes(s),sino=one(s.sino),to=destino(s,i,ps.length),N=i+1,pk=one(s.punto);
  if(!ac)add('error',i,`Paso ${N} sin acción: escribe qué se hace, empezando con el verbo.`,'accion');
  else{
   const w=ac.split(' ').length,v1=ac.replace(/^\d+[.)]?\s*/,'').split(' ').slice(0,/^no$/i.test(ac.split(' ')[0])?2:1).join(' ').replace(/[^\p{L}\s]/gu,'');
   if(w>mw)add('aviso',i,`Paso ${N}: la acción tiene ${w} palabras (máximo ${mw}); el detalle va en el punto clave.`,'accion');
   if(!VERBO.test(v1))sinVerbo.push(i);
  }
  if(/aproximad|\baprox\b|más o menos|un poco|\bharto\b/i.test([ac,pk,q.crit].join(' ')))add('aviso',i,`Paso ${N}: evita «aproximadamente» o «un poco»; escribe el valor con su unidad y rango.`,'punto');
  if(sim.includes('★')&&!q.crit)add('error',i,`Paso ${N} es punto crítico ★ pero no dice cómo se sabe que cumple: el diagrama pregunta «¿Cumple?» sin criterio.`,'control');
  if(sim.includes('★')&&!sino)add('aviso',i,`Paso ${N} ★: falta qué hacer si no cumple; ${fuera.startsWith(PEND())?'el diagrama lo marca como pendiente':'mientras tanto el diagrama usa «'+clip(fuera,60)+'», tomado del propio documento'}.`,'sino');
  if(sim.includes('⚠')&&!q.riesgo)add('aviso',i,`Paso ${N} ⚠: falta el riesgo y cómo evitarlo.`,'riesgo');
  if(sim.includes('✋')&&!pk)add('aviso',i,`Paso ${N} ✋ requiere habilidad: explica en el punto clave cómo se hace y por qué.`,'punto');
  else if(!pk&&ac)sinPunto.push(i);
  if(sino&&to.k==='repite'&&!/avis|jefe|supervis|encargad|\bvez\b|veces|intento|máx|\bmax/i.test(sino))sinTope.push(i);
  if(to.k==='fin'&&!/avis|jefe|supervis|encargad|llam|inform|report/i.test(sino))add('aviso',i,`Paso ${N} detiene el proceso: indica a quién se avisa.`,'sino');
  const v=String(s.vuelve||'').trim();
  if(/^\d+$/.test(v)&&(+v<1||+v>ps.length||+v===N))add('aviso',i,`Paso ${N}: el paso ${v} al que debía volver ya no existe; se toma como «repetir este paso».`,'vuelve');
  if(!s.foto)sinFoto.push(i);
 });
 const lista=a=>a.length===1?'El paso '+(a[0]+1):'Los pasos '+a.slice(0,-1).map(i=>i+1).join(', ')+' y '+(a[a.length-1]+1);
 if(sinVerbo.length)add('sug',sinVerbo[0],`${lista(sinVerbo)} no ${sinVerbo.length>1?'empiezan':'empieza'} con un verbo en infinitivo (Abrir, Verificar, Agregar…).`,'accion');
 if(sinTope.length)add('sug',sinTope[0],`${lista(sinTope)} ${sinTope.length>1?'repiten':'repite'} el paso si no resulta: indica cuántas veces y a quién avisar si sigue mal, para que no quede un ciclo sin salida.`,'sino');
 if(sinPunto.length)add('sug',sinPunto[0],`${lista(sinPunto)} ${sinPunto.length>1?'no tienen':'no tiene'} punto clave (cómo + por qué).`,'punto');
 if(sinFoto.length)add('sug',sinFoto[0],`${lista(sinFoto)} ${sinFoto.length>1?'no tienen':'no tiene'} foto (1 paso = 1 foto).`,'foto');
 const pc=(p.parametros||[]).filter(x=>x&&x.critico);
 pc.forEach(x=>{const n=clip(one(x.param)||'sin nombre',40);
  if(!one(x.rango)&&!one(x.objetivo))add('aviso',null,`Parámetro crítico «${n}» sin valor objetivo ni rango.`,'parametros');
  if(!one(x.accion))add('aviso',null,`Parámetro crítico «${n}» sin acción si está fuera de rango.`,'parametros')});
 if(pc.length&&!ps.some(s=>((s&&s.sim)||'').includes('★')))add('sug',null,'Hay parámetros críticos, pero ningún paso marcado ★ que los controle.','pasos');
 if(!(p.registros||[]).some(r=>r&&one(r.reg)))add('sug',null,'Sin registros asociados: el diagrama termina sin «Registrar en…».','registros');
 const o={error:0,aviso:1,sug:2};
 return R.map((x,i)=>[x,i]).sort((a,b)=>o[a[0].n]-o[b[0].n]||((a[0].paso??99)-(b[0].paso??99))||a[1]-b[1]).map(x=>x[0]);
}

/* diagrama de un documento: desde sus pasos */
function docModel(p){
 const a=A(),N=[],E=[],ps=p.pasos||[],add=n=>(N.push(n),n.id),link=(f,t,l,x)=>E.push({from:f,to:t,label:l,...(x||{})});
 const fuera=fueraDe(p);
 const RED={color:'#c4162a',dash:1};
 let prev=add({id:'ini',shape:'term',label:'Inicio: '+(p.titulo||'operación'),sub:(p.codigo||'')+(p.codigo?' v'+(p.version||0):'')});
 const pend=[];// ramas «No» que siguen con lo que venga después
 const next=(id,l)=>{link(prev,id,l!=null?l:prev.startsWith('d')?'Sí':'');pend.splice(0).forEach(n=>link(n,id,'',RED));prev=id};
 const sec=p.sec||{},prv=Object.entries(sec).find(([k])=>/previa/.test(k)),epp=(p.epp||[]).filter(e=>e.obl).map(e=>e.item);
 if((prv&&prv[1].t)||epp.length){next(add({id:'prev',shape:'io',label:'Antes de partir',sub:clip([(prv&&prv[1].t)||'',epp.length?'EPP: '+epp.join(', '):''].filter(Boolean).join(' · '),180)}))}
 const jumps=[];
 ps.forEach((s,i)=>{
  const sim=s.sim||'',star=sim.includes('★'),sino=String(s.sino||'').trim(),q=partes(s);
  next(add({id:'p'+i,shape:'proc',label:`${i+1}. ${s.accion||a.PC}`,sub:s.punto?clip(s.punto,110):'',star,danger:sim.includes('⚠'),crit:q.crit,riesgo:q.riesgo,paso:i,
   tip:[`Paso ${i+1}: ${s.accion||''}`,s.punto&&'Punto clave: '+s.punto,q.crit&&'★ Cómo se sabe que cumple: '+q.crit,q.riesgo&&'⚠ Riesgo y cómo evitarlo: '+q.riesgo,sino&&'Si no resulta: '+sino+' → '+destino(s,i,ps.length).t].filter(Boolean).join('\n')}));
  // un ★ siempre se controla; cualquier otro paso, solo si se anotó qué hacer cuando no resulta
  if(!star&&!sino)return;
  const id='p'+i,d=add({id:'d'+i,shape:'dec',label:star?'¿Cumple? '+clip(q.crit||PEND()+' criterio',70):'¿Resultó bien?',paso:i});link(id,d);
  const to=destino(s,i,ps.length);
  const no=add({id:'n'+i,paso:i,shape:'proc',side:1,fill:ST.bad.f,stroke:ST.bad.s,textColor:ST.bad.t,label:(star?'No cumple: ':'No resulta: ')+clip(sino||fuera,80),sub:'Luego: '+to.t.toLowerCase()});link(d,no,'No');
  if(to.k==='fin')link(no,add({id:'x'+i,shape:'term',side:1,label:'Proceso detenido',sub:'Avisar al supervisor'}));
  else if(to.k==='sigue')pend.push(no);
  else if(to.k==='paso')jumps.push([no,'p'+(to.n-1)]);
  else link(no,id,'',RED);
  prev=d;
 });
 const regs=(p.registros||[]).map(r=>r.reg).filter(Boolean);
 if(regs.length)next(add({id:'reg',shape:'doc',label:'Registrar en: '+clip(regs.join(', '),90)}));
 next(add({id:'fin',shape:'term',label:'Fin'}));
 jumps.forEach(([f,t])=>link(f,t,'',RED));
 const L=[['term','Inicio / fin'],['proc','Paso de la operación'],['dec','Decisión: ★ «¿Cumple?» o «¿Resultó bien?»'],['io','Condiciones previas'],['doc','Registro'],['bad','Qué hacer si no resulta (flecha roja: a dónde sigue)']];
 return{nodes:N,edges:E,opt:{title:`${p.codigo||''} · ${p.titulo||''}`,subtitle:`Diagrama de flujo generado desde los pasos · ${p.estado||'Borrador'} · ${a.fmtD(p.actualizado||a.today())}`,legend:L}};
}
const draw=m=>render(m.nodes,m.edges,m.opt);
const docSVG=p=>draw(docModel(p));

/* tipos de actividad del levantamiento */
const TACT=[['act','Actividad','proc'],['dec','Decisión (¿…?)','dec'],['insp','Control / inspección','insp'],['doc','Registro / documento','doc'],['wait','Espera','wait'],['trans','Transporte / traslado','trans'],['store','Almacenamiento','store']];
function etapaModel(e){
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
 return{nodes:N,edges:E,opt:{title:`${e.id} · ${e.nombre||''}`,subtitle:[`Levantamiento: ${levE(e)}`,e.resp?'Responsable: '+e.resp:'',docs.length?'Documentos: '+docs.join(', '):''].filter(Boolean).join(' · '),legend:[['term','Inicio / fin'],['io','Entradas / salidas'],['proc','Actividad'],['dec','Decisión'],['insp','Control / inspección'],['doc','Registro'],['wait','Espera'],['trans','Transporte'],['store','Almacenamiento']]}};
}
const etapaSVG=e=>draw(etapaModel(e));

/* mapa general del proceso productivo */
function mapaModel(){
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
 return{nodes:N,edges:E,opt:{title:'Mapa general del proceso productivo',subtitle:`${g.empresa} · ${g.area} · etapas principales en orden; toca una etapa para abrir su ficha`,legend:[['io','Entrada del proceso'],['term','Producto final'],...Object.entries(LEV).map(([k,c])=>['dot','Levantamiento: '+k,c])]},apoyo:Q.map(nodeOf)};
}
function mapaSVG(){
 const mo=mapaModel(),svg=draw(mo);
 if(!mo.apoyo.length)return svg;
 // procesos de apoyo: columna a la derecha
 const m=/viewBox="0 0 (\d+) (\d+)"/.exec(svg),w0=+m[1],h0=+m[2],QN=mo.apoyo.map(n=>{measure(n);return n});
 const qh=QN.reduce((s,n)=>s+n.h+16,0)+44,x0=w0+10,W3=w0+W+70,H3=Math.max(h0,qh+100);
 let y=104,box=`<rect x="${x0}" y="70" width="${W+40}" height="${qh}" rx="16" fill="#f6f5f1" stroke="#9aa7b2" stroke-dasharray="6 4"/><text x="${x0+16}" y="92" font-size="12" font-weight="700" fill="#505e6b">PROCESOS DE APOYO (TRANSVERSALES)</text>`;
 QN.forEach(n=>{n.cx=x0+20+n.w/2;n.cy=y+n.h/2;y+=n.h+16;n.L=n.L||[];box+=shapeSVG(n)});
 return svg.replace(/viewBox="0 0 \d+ \d+" width="\d+" height="\d+"/,`viewBox="0 0 ${W3} ${H3}" width="${W3}" height="${H3}"`).replace('</svg>',box+'</svg>');
}

/* flujo por tipo de producto */
function quesoModel(qid){
 const a=A(),g=a.G(),q=S().quesos[qid]||{},all=etapasAll(),sel=(q.etapas||[]).filter(id=>all.some(e=>e.id===id));
 const es=sel.length?sel.map(id=>all.find(e=>e.id===id)):principales();
 const N=[{id:'ini',shape:'io',label:g.inicioFlujo}],E=[];let prev='ini';
 es.forEach(e=>{const vals=a.qf().filter(f=>f.e===e.id&&q[f.k]!==''&&q[f.k]!=null).map(f=>`${f.l}: ${a.fieldShow(f,q[f.k])}`);
  const docs=a.activos().filter(p=>p.etapa===e.id&&((p.quesos||[]).includes(qid)||(p.quesos||[]).includes('TOD'))).map(p=>p.codigo);
  const id='e_'+e.id;N.push({id,shape:'stage',band:LEV[levE(e)],label:`${e.id} · ${e.nombre||''}`,sub:[...vals,docs.length?'Doc.: '+docs.join(', '):''].filter(Boolean).join(' · ')||'Parámetros '+a.PC,link:'#proceso-'+encodeURIComponent(e.id),bold:1,w:280});E.push({from:prev,to:id});prev=id});
 N.push({id:'fin',shape:'term',label:(q.nombre||qid)+' terminado'});E.push({from:prev,to:'fin'});
 return{nodes:N,edges:E,opt:{title:`Flujo de elaboración · ${q.nombre||qid}`,subtitle:`${sel.length?'Etapas definidas para este producto':'Usa todas las etapas principales (define las suyas en Productos)'} · parámetros desde la matriz de productos`}};
}
const quesoSVG=qid=>draw(quesoModel(qid));

/* flujos de gestión (cómo funciona la plataforma) */
function gestion(){
 const a=A(),g=a.G();
 const F=[];
 F.push({id:'ciclo',t:'Ciclo de vida de un documento',m:()=>({nodes:[{id:'a',shape:'term',label:'Crear o armar el borrador',sub:'Desde «Subir y armar» o «+ Nuevo documento»'},{id:'b',shape:'proc',label:'Borrador v0',sub:'Completar secciones, pasos con foto y fuentes'},{id:'c',shape:'dec',label:'¿Completo? (sin pendientes, con fuentes y «Autorizado»)'},{id:'c2',shape:'proc',side:1,label:'Completar datos, fotos y fuentes',fill:ST.bad.f,stroke:ST.bad.s},{id:'d',shape:'proc',label:'Validar en terreno con el operador'},{id:'e',shape:'proc',label:'Enviar a revisión',sub:'Estado: En revisión (no vigente)'},{id:'f',shape:'dec',label:'¿Lo aprueba la jefatura?'},{id:'f2',shape:'proc',side:1,label:'Devolver a borrador',fill:ST.bad.f,stroke:ST.bad.s},{id:'g',shape:'proc',label:'Aprobado v1+ (vigente)',sub:'Se generan la ficha rápida, la evaluación y el diagrama'},{id:'h',shape:'dec',label:'¿Cambia el proceso?'},{id:'h2',shape:'proc',side:1,label:'Nueva versión',sub:'La anterior queda archivada como obsoleta'},{id:'z',shape:'term',label:'Documento vigente en uso'}],
  edges:[['a','b'],['b','c'],['c','d','Sí'],['c','c2','No'],['c2','b'],['d','e'],['e','f'],['f','g','Sí'],['f','f2','No'],['f2','b'],['g','h'],['h','h2','Sí'],['h2','b'],['h','z','No']].map(([f,t,l])=>({from:f,to:t,label:l})),
  opt:{title:'Ciclo de vida de un documento',subtitle:'Borrador → En revisión → Aprobado → Nueva versión / Obsoleto'}})});
 F.push({id:'lev',t:'Método de levantamiento de procesos',m:()=>({nodes:[{id:'a',shape:'term',label:'Elegir una etapa a levantar'},{id:'b',shape:'proc',label:'Observar el proceso en terreno'},{id:'c',shape:'proc',label:'Entrevistar a operador y supervisor'},{id:'d',shape:'doc',label:'Registrar fuentes, fotos y notas'},{id:'e',shape:'proc',label:'Completar SIPOC y actividades',sub:'El diagrama de la etapa se dibuja solo'},{id:'f',shape:'dec',label:'¿Lo valida el supervisor?'},{id:'f2',shape:'proc',side:1,label:'Corregir con lo observado',fill:ST.bad.f,stroke:ST.bad.s},{id:'g',shape:'proc',label:'Etapa «Validado»'},{id:'h',shape:'dec',label:'¿Todas las etapas levantadas?'},{id:'z',shape:'term',label:'Paquete final de diagramas',sub:'Mapa general, por producto, por etapa, por documento y SIPOC'}],
  edges:[['a','b'],['b','c'],['c','d'],['d','e'],['e','f'],['f','g','Sí'],['f','f2','No'],['f2','e'],['g','h'],['h','z','Sí'],['h','a','No']].map(([f,t,l])=>({from:f,to:t,label:l})),
  opt:{title:'Método de levantamiento de procesos',subtitle:'Cómo se levanta cada etapa hasta obtener los diagramas finales'}})});
 F.push({id:'fuente',t:'De la fuente al borrador',m:()=>({nodes:[{id:'a',shape:'io',label:'Fuente recibida',sub:'Manual, foto, nota o entrevista'},{id:'b',shape:'doc',label:'Registrar como fuente F-00X'},{id:'c',shape:'proc',label:'Etiquetar etapa, producto y origen'},{id:'d',shape:'proc',label:'Armar borrador automático',sub:'Ordena en secciones y marca '+a.PC},{id:'e',shape:'dec',label:'¿Dos fuentes se contradicen?'},{id:'e2',shape:'proc',side:1,label:'Marcar '+a.CT+' y confirmar con jefatura',fill:ST.bad.f,stroke:ST.bad.s},{id:'z',shape:'term',label:'Borrador listo para completar'}],
  edges:[['a','b'],['b','c'],['c','d'],['d','e'],['e','z','No'],['e','e2','Sí'],['e2','z']].map(([f,t,l])=>({from:f,to:t,label:l})),
  opt:{title:'De la fuente de información al borrador',subtitle:'Nunca se inventan datos: lo que falta queda marcado'}})});
 F.forEach(f=>{f.svg=draw(f.m())});
 return F;
}

/* tabla SIPOC */
/* «SIPOC» explicado con sus cinco conceptos al abrirlo (auditoría) */
function sipocQue(){return`<details class="card sipq" open><summary><b>Qué es SIPOC</b> <span class="sm mut">Se completa en la ficha de cada etapa, en Procesos.</span></summary><dl class="sipq-l"><div><dt>S · Proveedores</dt><dd>Quién entrega lo que la etapa necesita.</dd></div><div><dt>I · Entradas</dt><dd>Qué llega: materias primas, insumos, información.</dd></div><div><dt>P · Proceso</dt><dd>Las actividades de la etapa, en orden.</dd></div><div><dt>O · Salidas</dt><dd>Qué sale: producto, registro o resultado.</dd></div><div><dt>C · Clientes</dt><dd>Quién recibe la salida: la etapa siguiente, otra área o el cliente final.</dd></div></dl></details>`}
function sipocHTML(list){
 const es=list||etapasAll(),c=t=>lines(t).map(x=>esc(x)).join('<br>')||'<span class="pc">'+esc(A().PC)+'</span>';
 return`<div class="scroll"><table class="sipoc"><thead><tr><th>Etapa</th><th>Proveedores (S)</th><th>Entradas (I)</th><th>Proceso (P)</th><th>Salidas (O)</th><th>Clientes (C)</th></tr></thead><tbody>${es.map(e=>`<tr><td><b>${esc(e.id)}</b><br>${esc(e.nombre||'')}<div class="sm" style="color:${LEV[levE(e)]}">${esc(levE(e))}</div></td><td>${c(e.proveedores)}</td><td>${c(e.entradas)}</td><td>${(e.actividades||[]).filter(x=>x.desc).map((x,i)=>esc((i+1)+'. '+x.desc)).join('<br>')||esc(e.descripcion||'')||'<span class="pc">'+esc(A().PC)+'</span>'}</td><td>${c(e.salidas)}</td><td>${c(e.clientes)}</td></tr>`).join('')}</tbody></table></div>`;
}

/* ---------- exportar a BPMN 2.0 (XML con su dibujo) ----------
   Para abrir y editar en Bizagi Modeler (Exportar/Importar → Importar → BPMN), Camunda, Signavio o bpmn.io.
   Sale del mismo modelo que el SVG, pero dibujado como un diagrama BPMN: de izquierda a derecha y en una
   piscina. Inicio y fin son eventos, cada «¿…?» es una compuerta exclusiva con sus respuestas en las flechas,
   los pasos son tareas, las etapas subprocesos y la espera un temporizador. Entradas, salidas y condiciones
   previas no son actividades: pasan a ser anotaciones. El detalle de cada caja (punto clave, ★, ⚠) va en su
   documentación, que Bizagi muestra como descripción. */
const BCOL=200,BROW=140,BUNIT=282;
const xe=s=>String(s??'').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const one=s=>String(s??'').replace(/\s+/g,' ').trim();
const KTAG={start:'startEvent',end:'endEvent',timer:'intermediateCatchEvent',gw:'exclusiveGateway',task:'task',sub:'subProcess'};
const KID={start:'StartEvent',end:'EndEvent',timer:'Event',gw:'Gateway',task:'Activity',sub:'Activity'};
const TIPO={insp:'Control / inspección',doc:'Registro',wait:'Espera',trans:'Transporte / traslado',store:'Almacenamiento'};
const isEv=n=>['start','end','timer'].includes(n.k);
const isBad=n=>n.shape==='bad'||n.fill===ST.bad.f||n.stroke===ST.bad.s;

/* qué es cada caja en BPMN; las entradas/salidas intermedias se vuelven anotaciones */
function bpmnGraph(m){
 const nodes=m.nodes.map(n=>({...n})),ids=new Set(nodes.map(n=>n.id)),notes=[];
 let edges=m.edges.filter(e=>ids.has(e.from)&&ids.has(e.to)).map(e=>({...e}));
 for(const n of nodes){
  if(n.shape!=='io')continue;
  const I=edges.filter(e=>e.to===n.id),O=edges.filter(e=>e.from===n.id);
  if(!I.length||!O.length)continue;
  // lo que viene justo después del inicio se anota en el inicio; lo demás, en lo que sigue
  const p=I[0].from,on=I.length===1&&!edges.some(e=>e.to===p)?p:O[0].to;
  notes.push({on,text:clip([one(n.label),one(n.sub)].filter(Boolean).join(': '),400)});
  const nx=[];
  for(const e of edges){
   if(e.from===n.id)continue;
   if(e.to!==n.id){nx.push(e);continue}
   O.forEach(o=>{if(o.to!==e.from&&!nx.concat(edges).some(x=>x.from===e.from&&x.to===o.to))nx.push({from:e.from,to:o.to,label:e.label||o.label,color:e.color||o.color})});
  }
  edges=nx;n.drop=1;
 }
 const keep=[];
 for(const n of nodes){
  if(n.drop)continue;
  const i=edges.some(e=>e.to===n.id),o=edges.some(e=>e.from===n.id),sh=n.shape||'proc';
  n.k=sh==='dec'?'gw':sh==='wait'?'timer':sh==='stage'?'sub':(sh==='term'||sh==='io')?(!i?'start':!o?'end':'task'):'task';
  // un inicio al que vuelve el flujo es una actividad: en BPMN nada entra a un evento de inicio
  if((sh==='term'||sh==='io')&&i&&o){const id=n.id+'__ini';keep.push({id,shape:'term',label:'Inicio',k:'start'});edges.unshift({from:id,to:n.id})}
  keep.push(n);
 }
 notes.forEach(t=>{if(!keep.some(n=>n.id===t.on))t.on=(keep[0]||{}).id});
 return{nodes:keep,edges,notes};
}

/* columnas = capas del flujo; filas = ramas. La rama «No» queda bajo su compuerta, como en Bizagi */
function bpmnLayout(G){
 const nodes=G.nodes;if(!nodes.length)return;
 const L=layout(nodes,G.edges),by=L.by,base=nodes[0].cx,used=new Set(),key=(c,r)=>c+':'+r;
 G.edges=L.edges;
 nodes.forEach(n=>{n.col=n.layer;n.row=Math.round((n.cx-base)/BUNIT)});
 nodes.forEach(n=>{if(!n.side)return;const f=L.edges.filter(e=>!e.back&&e.to===n.id);if(f.length===1&&by[f[0].from].k==='gw')n.col=by[f[0].from].col});
 // un fin que sale de una rama lateral queda a su lado, en la misma fila (no estorba a las vueltas atrás)
 nodes.forEach(n=>{if(n.k!=='end')return;const f=L.edges.filter(e=>!e.back&&e.to===n.id),p=f.length===1&&by[f[0].from];if(p&&p.side){n.col=p.col+1;n.row=p.row}});
 nodes.forEach(n=>{while(used.has(key(n.col,n.row)))n.row++;used.add(key(n.col,n.row))});
 nodes.forEach(n=>{const len=one(n.label).length,[w,h]=n.k==='gw'?[50,50]:isEv(n)?[36,36]:[len>48?150:130,len>80?100:80];
  Object.assign(n,{w,h,cx:n.col*BCOL+BCOL/2,cy:n.row*BROW});n.x=n.cx-w/2;n.y=n.cy-h/2;
  const t=one(n.label);
  if(t&&(n.k==='gw'||isEv(n))){const l=wrap(t,120,11,4).length*14;n.lb=n.k==='gw'?[n.cx-65,n.y-8-l,130,l]:[n.cx-60,n.y+n.h+6,120,l]}
 });
}

/* flechas en ángulo recto que no atraviesan cajas; las vueltas atrás van por debajo */
function bpmnRoute(G){
 const nodes=G.nodes;if(!nodes.length)return{top:0};
 const top=Math.min(...nodes.map(n=>n.lb&&n.k==='gw'?n.lb[1]:n.y)),bot=Math.max(...nodes.map(n=>n.lb&&n.k!=='gw'?n.lb[1]+n.lb[3]:n.y+n.h));
 let cb=0,ct=0;
 const R=n=>[n.x+n.w,n.cy],Lf=n=>[n.x,n.cy],T=n=>[n.cx,n.y],B=n=>[n.cx,n.y+n.h];
 const hit=(pts,u,v)=>pts.some((p,i)=>{if(!i)return false;const q=pts[i-1],lx=Math.min(p[0],q[0]),hx=Math.max(p[0],q[0]),ly=Math.min(p[1],q[1]),hy=Math.max(p[1],q[1]);
  return nodes.some(n=>n!==u&&n!==v&&hx>n.x-6&&lx<n.x+n.w+6&&hy>n.y-6&&ly<n.y+n.h+6)});
 const clean=P=>{const o=[];P.forEach(p=>{const q=o[o.length-1];if(q&&q[0]===p[0]&&q[1]===p[1])return;const r=o[o.length-2];if(q&&r&&((r[0]===q[0]&&q[0]===p[0])||(r[1]===q[1]&&q[1]===p[1])))o.pop();o.push(p)});return o};
 for(const e of G.edges){
  const u=nodes.find(n=>n.id===e.from),v=nodes.find(n=>n.id===e.to),C=[],chB=()=>bot+30+cb*16,chT=()=>top-30-ct*16;
  if(v.col>u.col){
   const mx=v.col*BCOL,mu=(u.col+1)*BCOL;
   if(Math.abs(u.cy-v.cy)<1)C.push([R(u),Lf(v)]);
   else if(u.k==='gw')C.push([v.cy>u.cy?B(u):T(u),[u.cx,v.cy],Lf(v)]);
   C.push([R(u),[mx,u.cy],[mx,v.cy],Lf(v)],[R(u),[mu,u.cy],[mu,v.cy],Lf(v)]);
   C.push({b:1,p:()=>[B(u),[u.cx,chB()],[mx,chB()],[mx,v.cy],Lf(v)]},{t:1,p:()=>[T(u),[u.cx,chT()],[mx,chT()],[mx,v.cy],Lf(v)]});
  }else if(Math.abs(u.cx-v.cx)<1){
   const mu=(u.col+1)*BCOL;
   C.push([v.cy<u.cy?T(u):B(u),v.cy<u.cy?B(v):T(v)],[R(u),[mu,u.cy],[mu,v.cy],R(v)]);
  }else{
   if(v.cx<u.x&&u.cy>v.y+v.h)C.push([Lf(u),[v.cx,u.cy],B(v)]);
   if(v.cx<u.x&&u.cy<v.y)C.push([Lf(u),[v.cx,u.cy],T(v)]);
   C.push({b:1,p:()=>[B(u),[u.cx,chB()],[v.cx,chB()],B(v)]},{t:1,p:()=>[T(u),[u.cx,chT()],[v.cx,chT()],T(v)]});
  }
  let pick=null,pts=null;
  for(const c of C){const p=Array.isArray(c)?c:c.p();if(!hit(p,u,v)){pick=c;pts=p;break}}
  if(!pts){pick=C.find(c=>c.b)||C[C.length-1];pts=Array.isArray(pick)?pick:pick.p()}
  if(pick.b)cb++;if(pick.t)ct++;
  e.pts=clean(pts);
  if(e.label){const [p0,p1]=e.pts,w=Math.max(22,one(e.label).length*7+6),dx=Math.sign(p1[0]-p0[0]),dy=Math.sign(p1[1]-p0[1]);
   e.lb=dx>0?[p0[0]+6,p0[1]-20,w,14]:dx<0?[p0[0]-6-w,p0[1]-20,w,14]:dy>0?[p0[0]+6,p0[1]+4,w,14]:[p0[0]+6,p0[1]-20,w,14]}
 }
 return{top:ct?top-30-(ct-1)*16:top};
}

function bpmnScene(m){
 const G=bpmnGraph(m);bpmnLayout(G);const rt=bpmnRoute(G),nodes=G.nodes,edges=G.edges;
 const title=one(m.opt&&m.opt.title)||'Diagrama de flujo',subt=one(m.opt&&m.opt.subtitle);
 // anotaciones sobre el diagrama, unidas a su evento
 const cnt={};
 G.notes.forEach(t=>{const n=nodes.find(x=>x.id===t.on);if(!n)return;const k=(cnt[n.id]=(cnt[n.id]||0)+1)-1,w=190,h=14+wrap(t.text,170,12,8).length*15,x=n.cx-w/2+k*(w+20),y=rt.top-24-h;
  Object.assign(t,{n,b:[x,y,w,h],pts:[[n.cx,n.y],[x+w/2,y+h]]})});
 const notes=G.notes.filter(t=>t.b);
 // piscina que encierra todo
 const P=[];
 nodes.forEach(n=>{P.push([n.x,n.y],[n.x+n.w,n.y+n.h]);if(n.lb)P.push([n.lb[0],n.lb[1]],[n.lb[0]+n.lb[2],n.lb[1]+n.lb[3]])});
 edges.forEach(e=>{P.push(...e.pts);if(e.lb)P.push([e.lb[0],e.lb[1]],[e.lb[0]+e.lb[2],e.lb[1]+e.lb[3]])});
 notes.forEach(t=>P.push([t.b[0],t.b[1]],[t.b[0]+t.b[2],t.b[1]+t.b[3]]));
 if(!P.length)P.push([0,0],[200,100]);
 const x0=Math.min(...P.map(p=>p[0]))-70,y0=Math.min(...P.map(p=>p[1]))-30;
 const pool=[x0,y0,Math.max(...P.map(p=>p[0]))+30-x0,Math.max(...P.map(p=>p[1]))+30-y0];
 // procesos de apoyo (mapa general): segunda piscina, sin flujo entre ellos
 const Q=(m.apoyo||[]).map((n,i)=>{const w=130,h=80,cx=x0+70+i*BCOL+BCOL/2;return{...n,k:'sub',w,h,cx,cy:y0+pool[3]+40+30+h/2,x:cx-w/2,y:y0+pool[3]+40+30}});
 let pool2=null;
 if(Q.length){pool2=[x0,y0+pool[3]+40,Math.max(pool[2],70+Q.length*BCOL),140];pool[2]=pool2[2]}
 return{nodes,edges,notes,Q,pool,pool2,title,subt,dx:20-x0,dy:20-y0};
}
const docOf=n=>[TIPO[n.shape]?'Tipo: '+TIPO[n.shape]:'',one(n.sub),n.star?'★ Punto crítico'+(n.crit?': '+one(n.crit):''):'',n.danger?'⚠ Riesgo / seguridad'+(n.riesgo?': '+one(n.riesgo):''):''].filter(Boolean).join('\n');
const bcolor=n=>n.k==='start'?['#e7f5ec','#157347']:n.k==='end'?['#ffe8ea','#c4162a']:n.k==='gw'?['#fff6d6','#b38600']:isBad(n)?['#ffe8ea','#c4162a']:n.danger?['#ffffff','#c4162a']:n.star?['#fff6d6','#b38600']:n.k==='sub'&&n.band?['#ffffff',n.band]:null;
function bpmn(m){
 const {nodes,edges,notes,Q,pool,pool2,title,subt,dx,dy}=bpmnScene(m);
 const X=v=>Math.round(v+dx),Y=v=>Math.round(v+dy),Z=v=>Math.round(v);
 const bounds=b=>`<dc:Bounds x="${X(b[0])}" y="${Y(b[1])}" width="${Z(b[2])}" height="${Z(b[3])}"/>`;
 const wps=pts=>pts.map(p=>`<di:waypoint x="${X(p[0])}" y="${Y(p[1])}"/>`).join('');
 let seq=0;nodes.forEach(n=>{n.bid=KID[n.k]+'_'+(++seq)});Q.forEach(n=>{n.bid='Activity_'+(++seq)});
 edges.forEach((e,i)=>{e.bid='Flow_'+(i+1)});notes.forEach((t,i)=>{t.bid='TextAnnotation_'+(i+1);t.aid='Association_'+(i+1)});
 const cattr=c=>c?` color:background-color="${c[0]}" color:border-color="${c[1]}"`:'';
 const el=n=>{const d=docOf(n),io=edges.filter(e=>e.to===n.id).map(e=>`<bpmn:incoming>${e.bid}</bpmn:incoming>`).join('')+edges.filter(e=>e.from===n.id).map(e=>`<bpmn:outgoing>${e.bid}</bpmn:outgoing>`).join('');
  return`    <bpmn:${KTAG[n.k]} id="${n.bid}" name="${xe(one(n.label))}">${d?`<bpmn:documentation>${xe(d)}</bpmn:documentation>`:''}${io}${n.k==='timer'?`<bpmn:timerEventDefinition id="${n.bid}_timer"/>`:''}</bpmn:${KTAG[n.k]}>\n`};
 const shp=n=>`      <bpmndi:BPMNShape id="${n.bid}_di" bpmnElement="${n.bid}"${n.k==='gw'?' isMarkerVisible="true"':''}${n.k==='sub'?' isExpanded="false"':''}${cattr(bcolor(n))}>${bounds([n.x,n.y,n.w,n.h])}${n.lb?`<bpmndi:BPMNLabel>${bounds(n.lb)}</bpmndi:BPMNLabel>`:''}</bpmndi:BPMNShape>\n`;
 let proc=`  <bpmn:process id="Process_1" name="${xe(title)}" isExecutable="false">\n${subt?`    <bpmn:documentation>${xe(subt)}</bpmn:documentation>\n`:''}`;
 proc+=nodes.map(el).join('');
 proc+=edges.map(e=>`    <bpmn:sequenceFlow id="${e.bid}"${e.label?` name="${xe(one(e.label))}"`:''} sourceRef="${nodes.find(n=>n.id===e.from).bid}" targetRef="${nodes.find(n=>n.id===e.to).bid}"/>\n`).join('');
 proc+=notes.map(t=>`    <bpmn:textAnnotation id="${t.bid}"><bpmn:text>${xe(t.text)}</bpmn:text></bpmn:textAnnotation>\n    <bpmn:association id="${t.aid}" associationDirection="None" sourceRef="${t.n.bid}" targetRef="${t.bid}"/>\n`).join('');
 proc+='  </bpmn:process>\n';
 if(pool2)proc+=`  <bpmn:process id="Process_2" name="Procesos de apoyo (transversales)" isExecutable="false">\n${Q.map(el).join('')}  </bpmn:process>\n`;
 let di=`      <bpmndi:BPMNShape id="Participant_1_di" bpmnElement="Participant_1" isHorizontal="true">${bounds(pool)}</bpmndi:BPMNShape>\n`;
 if(pool2)di+=`      <bpmndi:BPMNShape id="Participant_2_di" bpmnElement="Participant_2" isHorizontal="true">${bounds(pool2)}</bpmndi:BPMNShape>\n`;
 di+=nodes.map(shp).join('')+Q.map(shp).join('');
 di+=edges.map(e=>`      <bpmndi:BPMNEdge id="${e.bid}_di" bpmnElement="${e.bid}"${e.color?` color:border-color="${e.color}"`:''}>${wps(e.pts)}${e.lb?`<bpmndi:BPMNLabel>${bounds(e.lb)}</bpmndi:BPMNLabel>`:''}</bpmndi:BPMNEdge>\n`).join('');
 di+=notes.map(t=>`      <bpmndi:BPMNShape id="${t.bid}_di" bpmnElement="${t.bid}">${bounds(t.b)}</bpmndi:BPMNShape>\n      <bpmndi:BPMNEdge id="${t.aid}_di" bpmnElement="${t.aid}">${wps(t.pts)}</bpmndi:BPMNEdge>\n`).join('');
 return`<?xml version="1.0" encoding="UTF-8"?>
<bpmn:definitions xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL" xmlns:bpmndi="http://www.omg.org/spec/BPMN/20100524/DI" xmlns:dc="http://www.omg.org/spec/DD/20100524/DC" xmlns:di="http://www.omg.org/spec/DD/20100524/DI" xmlns:color="http://www.omg.org/spec/BPMN/non-normative/color/1.0" id="Definitions_1" targetNamespace="urn:kairoth:bpmn" exporter="Kairoth" exporterVersion="1">
  <bpmn:collaboration id="Collaboration_1">
    <bpmn:participant id="Participant_1" name="${xe(title)}" processRef="Process_1"/>
${pool2?'    <bpmn:participant id="Participant_2" name="Procesos de apoyo (transversales)" processRef="Process_2"/>\n':''}  </bpmn:collaboration>
${proc}  <bpmndi:BPMNDiagram id="BPMNDiagram_1" name="${xe(title)}">
    <bpmndi:BPMNPlane id="BPMNPlane_1" bpmnElement="Collaboration_1">
${di}    </bpmndi:BPMNPlane>
  </bpmndi:BPMNDiagram>
</bpmn:definitions>
`;
}
/* el mismo diagrama BPMN dibujado en la app (de izquierda a derecha, en su piscina, como en Bizagi) */
function bpmnSVG(m){
 const {nodes,edges,notes,Q,pool,pool2,title,subt,dx,dy}=bpmnScene(m),X=v=>Math.round(v+dx),Y=v=>Math.round(v+dy);
 const HD=subt?58:40,bottom=pool2?pool2[1]+pool2[3]:pool[1]+pool[3],legY=Y(bottom)+HD+26;
 const LEG=[['start','Inicio'],['end','Fin'],['task','Paso'],['gw','Decisión (¿…?)'],['bad','Si no resulta'],['star','Punto crítico'],['danger','Riesgo / seguridad'],['note','Nota']];
 const W2=Math.max(X(pool[0]+pool[2])+20,LEG.reduce((a,[,l])=>a+44+Math.ceil(l.length*6.6),40),Math.min(900,title.length*9+60)),H2=legY+30,id='bh'+(++SEQ);
 const T=(x,y,t,o)=>`<text x="${x}" y="${y}"${o||''}>${esc(t)}</text>`;
 const lines=(L,cx,y0,fs,lh,o)=>L.map((l,i)=>T(cx,y0+i*lh,l,` font-size="${fs}" text-anchor="middle"${o||''}`)).join('');
 const poolSVG=(b,name)=>{const x=X(b[0]),y=Y(b[1]),w=Math.round(b[2]),h=Math.round(b[3]),L=wrap(name,Math.max(60,h-20),12,2);
  return`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#ffffff" stroke="#14232e" stroke-width="1.4"/><rect x="${x}" y="${y}" width="30" height="${h}" fill="#f3f5f8" stroke="#14232e" stroke-width="1.4"/><g transform="translate(${x+15},${y+h/2}) rotate(-90)">${L.map((l,i)=>T(0,(i-(L.length-1)/2)*14+4,l,' font-size="12" font-weight="700" text-anchor="middle" fill="#14232e"')).join('')}</g>`};
 const node=n=>{
  const x=X(n.x),y=Y(n.y),w=n.w,h=n.h,cx=X(n.cx),cy=Y(n.cy),c=bcolor(n)||['#ffffff','#14232e'];let g='';
  if(n.k==='start')g=`<circle cx="${cx}" cy="${cy}" r="18" fill="${c[0]}" stroke="${c[1]}" stroke-width="2"/>`;
  else if(n.k==='end')g=`<circle cx="${cx}" cy="${cy}" r="17" fill="${c[0]}" stroke="${c[1]}" stroke-width="4"/>`;
  else if(n.k==='timer')g=`<circle cx="${cx}" cy="${cy}" r="18" fill="#fbf1e4" stroke="#8a5a00" stroke-width="1.6"/><circle cx="${cx}" cy="${cy}" r="14" fill="none" stroke="#8a5a00" stroke-width="1.2"/><path d="M${cx},${cy-9} V${cy} H${cx+7}" fill="none" stroke="#8a5a00" stroke-width="1.6"/>`;
  else if(n.k==='gw')g=`<polygon points="${cx},${y} ${x+w},${cy} ${cx},${y+h} ${x},${cy}" fill="${c[0]}" stroke="${c[1]}" stroke-width="2"/><path d="M${cx-8},${cy-8} L${cx+8},${cy+8} M${cx+8},${cy-8} L${cx-8},${cy+8}" stroke="${c[1]}" stroke-width="3" stroke-linecap="round"/>`;
  else{
   const sw=n.star||n.danger||isBad(n)?2.4:1.4,L=wrap(one(n.label),w-14,11.5,Math.max(2,Math.floor((h-12)/14)));
   g=`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="${c[0]}" stroke="${c[1]}" stroke-width="${sw}"/>`+lines(L,cx,cy-(L.length-1)*7+4,11.5,14,` font-weight="${isBad(n)?600:500}" fill="${isBad(n)?'#5c0a14':'#15202b'}"`);
   if(n.k==='sub')g+=`<rect x="${cx-7}" y="${y+h-16}" width="14" height="14" fill="none" stroke="${c[1]}"/><path d="M${cx-4},${y+h-9} H${cx+4} M${cx},${y+h-13} V${y+h-5}" stroke="${c[1]}" stroke-width="1.4"/>`;
   if(n.star)g+=`<circle cx="${x+w-2}" cy="${y+2}" r="10" fill="#f2b705" stroke="#ffffff" stroke-width="1.5"/>`+T(x+w-2,y+6.5,'★',' font-size="12" text-anchor="middle" fill="#1d1600"');
   if(n.danger)g+=`<circle cx="${x+2}" cy="${y+2}" r="10" fill="#c4162a" stroke="#ffffff" stroke-width="1.5"/>`+T(x+2,y+6.5,'!',' font-size="13" font-weight="700" text-anchor="middle" fill="#ffffff"');
  }
  if(n.lb){const L=wrap(one(n.label),n.lb[2],11,4);g+=lines(L,X(n.lb[0]+n.lb[2]/2),Y(n.lb[1])+11,11,14,' fill="#15202b"')}
  const tip=n.tip||[one(n.label),docOf(n)].filter(Boolean).join('\n');
  const body=`<g${n.paso!=null?` data-paso="${n.paso}" class="fxn"`:''}>${tip?`<title>${esc(tip)}</title>`:''}${g}</g>`;
  return n.link?`<a href="${esc(n.link)}">${body}</a>`:body};
 const edge=e=>{const red=e.color&&e.color!=='#3b4a56',col=e.color||'#3b4a56',d='M'+e.pts.map(p=>X(p[0])+','+Y(p[1])).join(' L');
  let s=`<path d="${d}" fill="none" stroke="${col}" stroke-width="1.5"${e.dash?' stroke-dasharray="6 4"':''} marker-end="url(#${id}${red?'r':''})"/>`;
  if(e.lb){const l=one(e.label);s+=T(X(e.lb[0])+2,Y(e.lb[1])+11,l,` font-size="11.5" font-weight="700" fill="${l==='No'?'#c4162a':l==='Sí'?'#157347':'#3b4a56'}"`)}
  return s};
 const note=t=>{const x=X(t.b[0]),y=Y(t.b[1]),w=t.b[2],h=t.b[3],L=wrap(t.text,170,12,8);
  return`<path d="M${X(t.pts[0][0])},${Y(t.pts[0][1])} L${X(t.pts[1][0])},${Y(t.pts[1][1])}" stroke="#5b6873" stroke-dasharray="2 3" fill="none"/><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#fafaf7"/><path d="M${x+14},${y} H${x} V${y+h} H${x+14}" fill="none" stroke="#5b6873" stroke-width="1.4"/>`+L.map((l,i)=>T(x+8,y+16+i*15,l,' font-size="12" fill="#3b4a56"')).join('')};
 let s=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.ceil(W2)} ${Math.ceil(H2)}" width="${Math.ceil(W2)}" height="${Math.ceil(H2)}" font-family="${FONT}" role="img" aria-label="${esc(title)} (BPMN)"><defs>`+
  ['#3b4a56','#c4162a'].map((f,i)=>`<marker id="${id}${i?'r':''}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="${f}"/></marker>`).join('')+`</defs><rect width="100%" height="100%" fill="#ffffff"/>`;
 s+=T(20,26,title,' font-size="17" font-weight="700" fill="#14232e"');
 if(subt)s+=T(20,46,clip(subt,140),' font-size="12" fill="#505e6b"');
 s+=`<g transform="translate(0,${HD})">`+poolSVG(pool,title)+(pool2?poolSVG(pool2,'Procesos de apoyo (transversales)'):'');
 s+=notes.map(note).join('')+edges.map(edge).join('')+nodes.map(node).join('')+Q.map(node).join('')+'</g>';
 s+=T(20,legY-8,'SIMBOLOGÍA BPMN',' font-size="11" font-weight="700" fill="#505e6b"');
 let lx=20;LEG.forEach(([k,l])=>{const x=lx,y=legY,cy=y+8;lx+=44+Math.ceil(l.length*6.6);
  const ic=k==='start'?`<circle cx="${x+9}" cy="${cy}" r="7" fill="#e7f5ec" stroke="#157347" stroke-width="1.6"/>`:k==='end'?`<circle cx="${x+9}" cy="${cy}" r="7" fill="#ffe8ea" stroke="#c4162a" stroke-width="3"/>`:k==='gw'?`<polygon points="${x+9},${cy-8} ${x+17},${cy} ${x+9},${cy+8} ${x+1},${cy}" fill="#fff6d6" stroke="#b38600" stroke-width="1.4"/>`:k==='bad'?`<rect x="${x}" y="${cy-7}" width="20" height="14" rx="4" fill="#ffe8ea" stroke="#c4162a" stroke-width="1.6"/>`:k==='star'?`<circle cx="${x+9}" cy="${cy}" r="8" fill="#f2b705"/>${T(x+9,cy+4,'★',' font-size="10" text-anchor="middle" fill="#1d1600"')}`:k==='danger'?`<circle cx="${x+9}" cy="${cy}" r="8" fill="#c4162a"/>${T(x+9,cy+4,'!',' font-size="11" font-weight="700" text-anchor="middle" fill="#ffffff"')}`:k==='note'?`<path d="M${x+8},${cy-8} H${x} V${cy+8} H${x+8}" fill="none" stroke="#5b6873" stroke-width="1.4"/>`:`<rect x="${x}" y="${cy-7}" width="20" height="14" rx="4" fill="#ffffff" stroke="#14232e" stroke-width="1.4"/>`;
  s+=ic+T(x+26,cy+4,l,' font-size="11.5" fill="#15202b"')});
 return s+'</svg>';
}

/* botón de descarga: guarda cómo rearmar el modelo (no el SVG) */
const REG=new Map();
function reg(f){const k='bp'+(++SEQ);REG.set(k,f);if(REG.size>300)REG.delete(REG.keys().next().value);return k}
const BPMN_TIP='BPMN 2.0 (XML): ábrelo y edítalo en Bizagi Modeler (Exportar/Importar → Importar → BPMN), Camunda Modeler, Signavio o bpmn.io';
const bpmnBtn=(f,name,label)=>`<button class="sm" data-fx="bpmn" data-m="${reg(f)}" data-name="${esc(name)}" title="${esc(BPMN_TIP)}">${esc(label||'BPMN')}</button>`;

/* ---------- exportar ---------- */
function png(svg,scale=2){return new Promise((ok,no)=>{const m=/viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(svg),w=+(m?m[1]:800),h=+(m?m[2]:600),im=new Image();
 im.onload=()=>{const c=document.createElement('canvas');c.width=Math.round(w*scale);c.height=Math.round(h*scale);const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(im,0,0,c.width,c.height);c.toBlob(b=>b?ok(b):no(new Error('No se pudo crear la imagen')),'image/png')};
 im.onerror=()=>no(new Error('No se pudo dibujar el diagrama'));im.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)})}
async function save(name,data){const a=A();if(!a.dl){a.toast('Las descargas no están disponibles');return}try{await a.dl.save({filename:name,data})}catch(e){if(!e||e.code!=='declined')a.toast('No se pudo descargar: '+(e&&e.message||e))}}
function stats(){const es=etapasAll(),done=es.filter(e=>['Levantado','Validado'].includes(levE(e)));return{total:es.length,done:done.length,falta:es.filter(e=>!['Levantado','Validado'].includes(levE(e))),final:es.length>0&&done.length===es.length}}
function allDiagrams(){
 const a=A(),out=[{grupo:'Mapa general',items:[{t:'Mapa general del proceso productivo',svg:mapaSVG(),m:mapaModel,f:'Mapa_general'}]}];
 out.push({grupo:'Flujo por tipo de producto',items:a.quesos().filter(q=>q.seProduce!=='No').map(q=>({t:q.nombre||q.id,svg:quesoSVG(q.id),m:()=>quesoModel(q.id),f:'Flujo_'+q.id}))});
 out.push({grupo:'Diagrama de cada etapa (levantamiento)',items:etapasAll().filter(e=>(e.actividades||[]).some(x=>x.desc)).map(e=>({t:e.id+' · '+(e.nombre||''),svg:etapaSVG(e),m:()=>etapaModel(e),f:'Etapa_'+e.id}))});
 out.push({grupo:'Diagrama de cada documento',items:a.activos().filter(p=>(p.pasos||[]).length).map(p=>({t:p.codigo+' · '+p.titulo,svg:docSVG(p),m:()=>docModel(p),f:p.codigo+'_flujo'}))});
 out.push({grupo:'Flujos de gestión (cómo funciona la plataforma)',items:gestion().map(f=>({t:f.t,svg:f.svg,m:f.m,f:'Gestion_'+f.id}))});
 return out;
}
/* nombre de archivo que abre igual en Windows, Mac y dentro del ZIP */
const archivo=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^\w.-]+/g,'_').replace(/^_+|_+$/g,'').slice(0,80)||'diagrama';
async function paquete(){
 const a=A(),g=a.G(),st=stats(),D=allDiagrams(),css=window.CSSTXT||'',zip=window.JSZip?new window.JSZip():null;
 // el BPMN de cada diagrama, numerado igual que en el HTML; si uno falla, el resto del paquete sale igual
 let k=0,malos=0;
 D.forEach(gr=>gr.items.forEach(it=>{k++;if(!zip)return;
  try{it.bpmn='BPMN/'+String(k).padStart(2,'0')+'_'+archivo(it.f)+'.bpmn';zip.file(it.bpmn,bpmn(it.m()))}
  catch(x){it.bpmn=null;malos++;window.reportErr&&reportErr(x.message,'paquete BPMN: '+it.t,x.stack)}}));
 const est=st.final?`<p style="border:3px solid #157347;color:#157347;padding:8px;font-weight:800;text-align:center">VERSIÓN FINAL · todas las etapas (${st.total}) están levantadas o validadas</p>`:`<p style="border:3px solid #d62839;color:#d62839;padding:8px;font-weight:800;text-align:center">BORRADOR · faltan ${st.total-st.done} de ${st.total} etapas por levantar: ${esc(st.falta.map(e=>e.id).join(', '))}</p>`;
 let n=0;const idx=D.map(gr=>gr.items.length?`<li>${esc(gr.grupo)} (${gr.items.length})</li>`:'').join('');
 const body=D.map(gr=>gr.items.length?`<h2 class="pb">${esc(gr.grupo)}</h2>`+gr.items.map(it=>`<h3>${++n}. ${esc(it.t)}</h3><div class="flowbox">${it.svg}</div>${it.bpmn?`<p class="sm noprint">Para editarlo en Bizagi: <a href="${esc(it.bpmn)}">${esc(it.bpmn)}</a></p>`:''}`).join(''):'').join('');
 const html=`<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Diagramas de flujo · ${esc(g.empresa)}</title><style>${css}\nbody{padding:20px;color:#111;background:#fff;max-width:1100px;margin:auto}:root{color-scheme:light}.flowbox{border:1px solid #ddd;border-radius:12px;overflow:auto;margin:8px 0 20px}.flowbox svg{max-width:100%;height:auto;display:block;margin:auto}@page{margin:10mm}@media print{.pb{page-break-before:always}.noprint{display:none}.flowbox{border:0;page-break-inside:avoid}}</style></head><body><p class="noprint"><button class="p" onclick="print()">Imprimir o guardar como PDF</button></p>
 <h1>Diagramas de flujo del proceso</h1><p><b>${esc(g.empresa)}</b> · ${esc(g.area)} · generado el ${a.fmtD(a.today())} por la plataforma de manuales POEV</p>${est}<h2>Contenido</h2><ol>${idx}<li>Tabla SIPOC de todas las etapas</li></ol>${zip?'<p class="noprint">Cada diagrama viene además como archivo BPMN 2.0 en la carpeta <b>BPMN</b> de este paquete, para abrirlo y editarlo en Bizagi Modeler (Exportar/Importar → Importar → BPMN), Camunda o bpmn.io.</p>':''}${body}<h2 class="pb">Tabla SIPOC</h2>${sipocHTML()}</body></html>`;
 const nom='Diagramas_de_flujo_'+(st.final?'FINAL_':'BORRADOR_')+a.today();
 if(!zip){await save(nom+'.html',html);a.toast('Paquete descargado solo en HTML: no se pudo cargar el compresor ZIP para agregar los BPMN');return}
 zip.file(nom+'.html',html);
 zip.file('LEAME.txt',`Diagramas de flujo · ${g.empresa||''}\r\nGenerado el ${a.fmtD(a.today())} · ${st.final?'VERSIÓN FINAL':'BORRADOR'}\r\n\r\n${nom}.html: todos los diagramas y la tabla SIPOC. Ábrelo en el navegador para verlo, imprimirlo o guardarlo como PDF.\r\n\r\nCarpeta BPMN: un archivo BPMN 2.0 por diagrama, numerado igual que en el HTML (${k-malos} archivos).\r\nPara editarlos en Bizagi Modeler: pestaña Exportar/Importar > Importar > BPMN, y elige el archivo (uno a la vez).\r\nTambién se abren en Camunda Modeler, Signavio o bpmn.io.\r\n`);
 const blob=await zip.generateAsync({type:'blob',mimeType:'application/zip',compression:'DEFLATE'});
 await save(nom+'.zip',blob);
 if(malos)a.toast(`Paquete descargado; ${malos} diagrama${malos>1?'s':''} no se pudo exportar a BPMN`);
}

/* ---------- visor de diagramas ----------
   El mismo modelo se ve de arriba a abajo (flujo) o de izquierda a derecha (BPMN, como en Bizagi).
   Ajustar al ancho, ver todo o 100 %, y pantalla completa. Un clic en un paso lo abre (lo resuelve app.js). */
const VW={o:'v',zv:typeof innerWidth==='number'&&innerWidth<700?'100':'ancho',zh:'100'};// en el teléfono, a tamaño real para leerlo y desplazarse
try{Object.assign(VW,JSON.parse(localStorage.getItem('poev.vista')||'{}'))}catch(e){}
const vwSave=()=>{try{localStorage.setItem('poev.vista',JSON.stringify(VW))}catch(e){}};
const ZOOM=[['ancho','Ajustar al ancho','Ancho'],['todo','Ver todo','Todo'],['100','100 %','100 %']];
function viewSVG(m,vs){try{return VW.o==='h'?bpmnSVG(m):vs?vs():draw(m)}catch(x){window.reportErr&&reportErr(x.message,'diagrama',x.stack);return'<p class="warn">No se pudo dibujar el diagrama.</p>'}}
function viewer(m,name,o){
 o=o||{};const k='fx'+(++SEQ),z=VW.o==='h'?VW.zh:VW.zv,mf=typeof m==='function'?m:()=>m,b=(a,v,l,on,t)=>`<button class="sm${on?' on':''}" data-fx="${a}" data-v="${v}" aria-pressed="${on?'true':'false'}"${t?` title="${esc(t)}"`:''}>${l}</button>`;
 return`<div class="fxv z-${z}"${o.doc?` data-doc="${esc(o.doc)}"`:''}${o.edit?' data-edit="1"':''}>
 <div class="fxbar" role="toolbar" aria-label="Vista del diagrama">
  <div class="seg" role="group" aria-label="Orientación">${b('o','v',o.compact?'⇣':'⇣ Vertical',VW.o!=='h','Vertical: de arriba a abajo, como diagrama de flujo')}${b('o','h',o.compact?'⇢ BPMN':'⇢ Horizontal BPMN',VW.o==='h','Horizontal: de izquierda a derecha, con la notación BPMN de Bizagi')}</div>
  <div class="seg" role="group" aria-label="Tamaño">${ZOOM.map(([v,l,c])=>b('z',v,o.compact?c:l,z===v,l)).join('')}</div>
  <button class="sm" data-fx="full" aria-pressed="false" title="Pantalla completa (Esc para salir)">${o.compact?'⛶':'⛶ Pantalla completa'}</button>
  <span class="fxsp"></span>
  ${o.noDl?'':exportar(k,name,bpmnBtn(mf,name,o.bpmnLabel))}
 </div>
 ${o.doc?`<p class="sm mut fxhint">${o.edit?'Toca un paso del diagrama para editarlo.':'Toca un paso del diagrama para verlo en «Paso a paso».'} Pasa el mouse sobre un paso para ver su detalle.</p>`:''}
 <div class="flowbox" id="${k}">${viewSVG(mf(),o.vsvg)}</div></div>`;
}
/* formatos agrupados en «Exportar» (auditoría): Ajustar y Pantalla completa quedan a la vista */
const exportar=(k,name,bp)=>`<details class="fxexp"><summary class="btn sm">Exportar</summary><div class="fxmenu" role="group" aria-label="Exportar el diagrama"><button class="sm" data-fx="svg" data-src="#${k}" data-name="${esc(name)}">SVG · imagen que se puede ampliar</button><button class="sm" data-fx="png" data-src="#${k}" data-name="${esc(name)}">PNG · imagen</button>${bp}</div></details>`;
document.addEventListener('click',e=>{document.querySelectorAll('details.fxexp[open]').forEach(d=>{if(!d.contains(e.target)||e.target.closest('.fxmenu button'))d.open=false})});
document.addEventListener('keydown',e=>{if(e.key!=='Escape')return;const d=document.activeElement&&document.activeElement.closest&&document.activeElement.closest('details.fxexp[open]');if(d){e.stopPropagation();d.open=false;d.querySelector('summary').focus()}},true);
function setFull(v,on){v.classList.toggle('max',on);document.documentElement.classList.toggle('fxfull',on);const b=v.querySelector('[data-fx=full]');if(b){b.setAttribute('aria-pressed',on?'true':'false');b.textContent=on?'✕ Salir de pantalla completa':b.title&&b.closest('.edlive')?'⛶':'⛶ Pantalla completa'}if(on)b&&b.focus()}
document.addEventListener('keydown',e=>{if(e.key!=='Escape')return;const v=document.querySelector('.fxv.max');if(v){e.stopPropagation();setFull(v,false)}},true);

/* ---------- pantalla Diagramas ---------- */
const V={tab:'general',q:'',e:'',d:''};
function card(t,svg,name,extra,mf,o){
 if(mf)return`<div class="card" style="margin:14px 0"><h3 style="margin:0 0 8px">${esc(t)}</h3>${extra||''}${viewer(mf,name,o)}</div>`;
 const k='fx'+(++SEQ);return`<div class="card" style="margin:14px 0"><div class="row" style="justify-content:space-between"><h3 style="margin:0">${esc(t)}</h3>${exportar(k,name,'')}</div>${extra||''}<div class="flowbox" id="${k}">${svg}</div></div>`}
function vDiagramas(){
 const a=A(),st=stats(),tabs=[['general','Mapa general'],['queso','Por producto'],['etapa','Por etapa'],['doc','Por documento'],['gestion','Gestión'],['sipoc','SIPOC']];
 const pct=st.total?Math.round(st.done/st.total*100):0;
 if(!st.total)return`<p class="sm"><a href="#procesos">← Procesos</a></p><div class="pgh"><h1>Diagramas de flujo</h1></div>
 <div class="card lib0 dg0"><h2>Aún no hay etapas</h2><p>Los diagramas se dibujan solos a partir de las etapas del proceso y sus actividades. Crea la primera etapa y aquí aparecerá el mapa general.</p>${a.canW?'<button class="p" data-etapa-nueva>+ Crear etapa</button>':'<p class="sm mut">Pide a quien edita en tu empresa que cree las etapas del proceso.</p>'}</div>`;
 const head=`<p class="sm"><a href="#procesos">← Procesos</a></p><div class="pgh"><h1>Diagramas de flujo</h1><button class="p" data-fx="pack" title="ZIP con todos los diagramas para imprimir (HTML) y el BPMN de cada uno para Bizagi">${st.final?'Descargar paquete FINAL':'Descargar paquete (borrador)'}</button></div>
 <div class="card ${st.final?'okc':''}" style="margin:10px 0"><div class="row" style="justify-content:space-between"><b>${st.final?'✔ Todos los procesos están levantados: los diagramas finales están listos.':`Levantamiento: ${st.done} de ${st.total} etapas listas (${pct} %)`}</b><a href="#procesos">Ver procesos</a></div><div class="bar lt" style="margin-top:8px"><span style="width:${pct}%;background:var(--ok)"></span></div>${st.final?'':`<p class="sm mut" style="margin:8px 0 0">${st.falta.length?`Faltan: ${st.falta.map(e=>`<a href="#proceso-${encodeURIComponent(e.id)}">${esc(e.id)}</a>`).join(', ')}. `:'Aún no hay etapas: créalas en Procesos. '}Cuando todas estén en «Levantado» o «Validado», el paquete sale como versión final. Los diagramas se actualizan solos con cada cambio.</p>`}</div>
 <div class="subtabs">${tabs.map(([k,l])=>`<button class="${V.tab===k?'on':''}" data-fx="tab" data-t="${k}">${l}</button>`).join('')}</div>`;
 let b='';
 if(V.tab==='general')b=card('Mapa general del proceso productivo','','Mapa_general','',mapaModel,{vsvg:mapaSVG});
 else if(V.tab==='queso'){const Q=a.quesos();if(!Q.length)b='<div class="empty">No hay tipos de producto.</div>';else{const q=V.q&&S().quesos[V.q]?V.q:Q[0].id;b=`<label for="fxq">Producto</label><select id="fxq" data-fxs="q" style="max-width:360px">${Q.map(x=>`<option value="${esc(x.id)}" ${x.id===q?'selected':''}>${esc(x.nombre)}</option>`).join('')}</select>`+card('Flujo de elaboración · '+(S().quesos[q].nombre||q),quesoSVG(q),'Flujo_'+q,`<p class="sm mut">Define las etapas de este producto y sus parámetros en <a href="#quesos">Productos</a>.</p>`,()=>quesoModel(q))}}
 else if(V.tab==='etapa'){const E=etapasAll();if(!E.length)b='<div class="empty">No hay etapas.</div>';else{const e=E.find(x=>x.id===V.e)||E.find(x=>(x.actividades||[]).length)||E[0];b=`<label for="fxe">Etapa</label><select id="fxe" data-fxs="e" style="max-width:420px">${E.map(x=>`<option value="${esc(x.id)}" ${x.id===e.id?'selected':''}>${esc(x.id+' · '+x.nombre)} ${(x.actividades||[]).length?'':'(sin actividades)'}</option>`).join('')}</select>`+((e.actividades||[]).some(x=>x.desc)?card(e.id+' · '+e.nombre,etapaSVG(e),'Etapa_'+e.id,`<p class="sm mut"><a href="#proceso-${encodeURIComponent(e.id)}">Editar actividades de esta etapa</a></p>`,()=>etapaModel(e)):`<div class="empty" style="margin-top:12px">Esta etapa aún no tiene actividades. <a href="#proceso-${encodeURIComponent(e.id)}">Agrégalas en su ficha</a> y el diagrama se dibuja solo.</div>`)}}
 else if(V.tab==='doc'){const L=a.activos();if(!L.length)b='<div class="empty">No hay documentos.</div>';else{const p=L.find(x=>x.codigo===V.d)||L.find(x=>(x.pasos||[]).length)||L[0];b=`<label for="fxd">Documento</label><select id="fxd" data-fxs="d" style="max-width:560px">${L.map(x=>`<option value="${esc(x.codigo)}" ${x.codigo===p.codigo?'selected':''}>${esc(x.codigo+' · '+x.titulo)} ${(x.pasos||[]).length?'':'(sin pasos)'}</option>`).join('')}</select>`+((p.pasos||[]).length?card(p.codigo+' · '+(p.titulo||''),'',p.codigo+'_flujo',`<p class="sm mut"><a href="#poev-${esc(p.codigo.toLowerCase())}">Abrir el documento</a></p>`,()=>docModel(p),{doc:p.codigo,edit:A().canEdit&&A().canEdit(p)}):`<div class="empty" style="margin-top:12px">Este documento aún no tiene pasos. <a href="#poev-${esc(p.codigo.toLowerCase())}">Ábrelo</a> y agrégalos.</div>`)}}
 else if(V.tab==='gestion')b=gestion().map(f=>card(f.t,f.svg,'Gestion_'+f.id,'',f.m)).join('');
 else b=`${sipocQue()}${sipocHTML()}`;
 return head+b;
}
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-fx]');if(!b)return;const k=b.dataset.fx,a=A();
 if(k==='tab'){V.tab=b.dataset.t;a.render();return}
 if(k==='o'||k==='z'){if(k==='o')VW.o=b.dataset.v;else VW[VW.o==='h'?'zh':'zv']=b.dataset.v;vwSave();
  const full=document.querySelector('.fxv.max');if(full)setFull(full,false);
  a.render();document.dispatchEvent(new CustomEvent('fx:vista'));return}
 if(k==='full'){const v=b.closest('.fxv');if(v)setFull(v,!v.classList.contains('max'));return}
 if(k==='pack'){b.disabled=true;a.toast('Armando el paquete de diagramas…');try{await paquete()}finally{b.disabled=false}return}
 if(k==='bpmn'){const f=REG.get(b.dataset.m);if(!f){a.toast('Vuelve a abrir el diagrama para descargarlo');return}
  let xml;try{xml=bpmn(f())}catch(x){window.reportErr&&reportErr(x.message,'diagrama BPMN',x.stack);a.toast('No se pudo armar el archivo BPMN');return}
  await save(b.dataset.name+'.bpmn',new Blob([xml],{type:'application/xml'}));return}
 const el=document.querySelector(b.dataset.src+' svg');if(!el)return;const svg=el.outerHTML.replace(/<a href="[^"]*">|<\/a>/g,'');
 if(k==='svg')await save(b.dataset.name+'.svg',new Blob([svg],{type:'image/svg+xml'}));
 if(k==='png'){try{await save(b.dataset.name+'.png',await png(svg))}catch(x){a.toast(x.message)}}
});
document.addEventListener('change',e=>{const t=e.target;if(t.dataset.fxs){V[t.dataset.fxs]=t.value;A().render()}});
window.FLOW={sipocQue,render,destino,partes,revisar,bpmnSVG,viewer,viewSVG,docSVG,etapaSVG,mapaSVG,quesoSVG,docModel,etapaModel,mapaModel,quesoModel,bpmn,bpmnBtn,gestion,sipocHTML,png,paquete,stats,TACT,LEV,esApoyo,lines,allDiagrams};
window.XV=Object.assign(window.XV||{},{diagramas:vDiagramas});
})();
