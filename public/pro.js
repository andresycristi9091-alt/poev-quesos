/* Documentos y fichas profesionales, modo capacitación, ingreso de nuevos procesos y datos de la empresa */
(function(){
const A=()=>window.APP;
const $=s=>document.querySelector(s);
const esc=window.escapeHTML;
const SYM={'★':['b1','Punto crítico de calidad / inocuidad'],'⚠':['b2','Riesgo de seguridad'],'✋':['b3','Punto clave de habilidad']};
const badges=s=>[...String(s||'')].filter(c=>SYM[c]).map(c=>`<span class="sb ${SYM[c][0]}" title="${esc(SYM[c][1])}">${c}</span>`).join('');
const stripSym=s=>String(s||'').replace(/[★⚠✋]/g,'').trim();
const trainURL=code=>window.urlPublicada?.(code)||location.origin+'/#entrenar-'+code.toLowerCase();
const isAprob=p=>p.estado==='Aprobado';

/* ================= estilos compartidos entre la app y la impresión ================= */
const FCSS=`
.sheet{--k:#14202b;--m:#5b6873;--l:#c9d0d6;--br:#14232e;--ac:#f2b705;background:#fff;color:var(--k);font-family:"Segoe UI",Figtree,Arial,sans-serif;line-height:1.4;color-scheme:light}
.sheet *{box-sizing:border-box}
.sb{display:inline-grid;place-items:center;width:20px;height:20px;border-radius:50%;font-size:11px;font-weight:900;vertical-align:middle;margin-right:2px;line-height:1}
.sb.b1{background:#f2b705;color:#1d1600}.sb.b2{background:#c4162a;color:#fff}.sb.b3{background:#0b5cad;color:#fff}
.sheet .pc{color:#c4162a;font-weight:800}
/* encabezado de documento controlado */
.dh{width:100%;border-collapse:collapse;border:1.5px solid var(--br);margin:0 0 14px;table-layout:fixed}
.dh td{border:1px solid var(--l);padding:6px 10px;vertical-align:middle;background:#fff}
.dh .l{width:20%;text-align:center}.dh .l img{max-height:50px;max-width:100%;display:inline-block}
.nl{display:inline-block;border:1.5px dashed #a9b3bb;color:#8a96a0;font-size:10px;padding:10px 12px;border-radius:6px;letter-spacing:.05em}
.dh .t{text-align:center}.dh .t small{display:block;color:var(--m);font-size:10px;letter-spacing:.07em;text-transform:uppercase;font-weight:700}.dh .t b{display:block;font-size:15px;line-height:1.2;margin-top:3px}
.dh .c{width:27%;padding:0}.dh .c div{display:flex;justify-content:space-between;gap:8px;padding:3px 9px;border-bottom:1px solid var(--l);font-size:11px}.dh .c div:last-child{border-bottom:0}.dh .c span{color:var(--m)}.dh .c .no{color:#c4162a}
/* cuerpo del documento */
.sx{font-size:13.5px;margin:20px 0 8px;padding:6px 10px;background:var(--br);color:#fff;border-radius:4px;letter-spacing:.01em;break-after:avoid;page-break-after:avoid}
.sx2{font-size:12.5px;margin:12px 0 6px;color:var(--br);border-bottom:2px solid var(--ac);padding-bottom:2px;break-after:avoid}
.sheet p.tx{white-space:pre-line;margin:4px 2px 8px;font-size:12.5px}
.sheet p.meta{font-size:10.5px;color:var(--m);margin:2px 2px 6px;font-style:italic}
.tp{width:100%;border-collapse:collapse;margin:4px 0 10px;font-size:11px;table-layout:fixed}
.tp th{background:#e9edf0;color:var(--br);font-weight:800;text-align:left;padding:5px 6px;border:1px solid var(--l);font-size:10.5px}
.tp td{padding:5px 6px;border:1px solid var(--l);vertical-align:top;overflow-wrap:anywhere;color:var(--k)}
.tp tr{break-inside:avoid}.tp td.fi{height:38px}
.tp img{width:100%;max-width:150px;border-radius:4px;display:block}
.sheet img.dg{max-width:100%;border:1px solid var(--l);border-radius:6px;display:block;margin:6px auto}
.na{color:var(--m);font-size:11.5px;font-style:italic;margin:4px 2px 10px}
.stps{display:grid;gap:8px;margin:6px 0 12px}
.stp{display:grid;grid-template-columns:40% 1fr;gap:12px;border:1px solid var(--l);border-radius:8px;padding:8px;break-inside:avoid;page-break-inside:avoid;background:#fff}
.stp .im{position:relative;aspect-ratio:4/3;background:#eef1f3;border-radius:6px;overflow:hidden;display:grid;place-items:center;color:#8a96a0;font-size:11px}
.stp .im img{width:100%;height:100%;object-fit:cover;display:block}
.stp .n{position:absolute;top:6px;left:6px;width:30px;height:30px;border-radius:50%;background:var(--ac);color:#1d1600;font-weight:900;display:grid;place-items:center;border:2px solid #fff;font-size:14px;box-shadow:0 1px 4px #0004}
.stp .ac{font-size:15px;font-weight:800;line-height:1.25;margin-bottom:6px}
.stp .pk{font-size:12px;background:#f4f6f8;border-left:3px solid var(--ac);padding:5px 8px;border-radius:0 4px 4px 0;margin-bottom:6px}
.stp small{display:block;font-size:9px;font-weight:800;letter-spacing:.08em;color:var(--m);text-transform:uppercase}
.stp .ct{font-size:12px;margin-bottom:6px}.stp .og{font-size:10px;color:var(--m)}
.stp .sbl{display:flex;align-items:center;gap:6px;font-weight:700;font-size:11.5px}.stp .sbl i{color:var(--m);font-style:normal}
.stp .ck,.stp .rk,.stp .nk{font-size:12px;padding:5px 8px;border-radius:0 4px 4px 0;margin-bottom:6px}.stp .ck{background:#fff8dc;border-left:3px solid #f2b705}.stp .rk{background:#fdecee;border-left:3px solid #c4162a}.stp .nk{background:#fff;border:1px dashed #c4162a;border-left:3px solid #c4162a}
/* hoja POEV (formato Procedimiento Operacional Estándar Visual) */
.fx-st{background:#c4162a;color:#fff;text-align:center;font-weight:800;font-size:11px;padding:3px;letter-spacing:.12em}
.pv{--g:#d9d9d9;--b:#000;border:1.5px solid var(--b);display:flex;flex-direction:column;background:#fff;color:#000;font-family:Calibri,Carlito,"Segoe UI",Arial,sans-serif;font-size:10px;line-height:1.2}
.pv table{width:100%;border-collapse:collapse;table-layout:fixed}
.pv td{border:1px solid var(--b);padding:2px 5px;vertical-align:middle;overflow-wrap:anywhere}
.pv .lb{font-weight:700}
.pv .sec td,.pv .sec{background:#808080;color:#fff;font-weight:700;text-align:center;font-size:9.5px;letter-spacing:.04em;padding:1px 4px}
.pv-h td{height:62px}
.pv-h .l{width:20%;text-align:center}.pv-h .l img{max-height:52px;max-width:100%;display:inline-block}.pv-h .l .nl{padding:8px 10px}
.pv-h .t{text-align:center}.pv-h .t b{display:block;font-size:26px;line-height:1;letter-spacing:.02em}.pv-h .t span{display:block;font-size:12.5px;font-weight:700;margin-top:4px}
.pv-h .r{width:27%}
.pv-reg{display:flex;align-items:center;justify-content:center;gap:8px;text-align:center;font-size:12px}.pv-reg b{display:block;font-size:13px;margin-top:2px}.pv-reg small{display:block;font-size:9.5px;color:#333}
.pv .qr{background:#fff;padding:2px;width:68px;text-align:center;color:#000;font-size:7px;line-height:1.1;font-weight:700;flex:none}.pv .qr svg{width:62px;height:62px;display:block;margin:0 auto}
.pv-i td{height:17px}.pv-i .ck{text-align:center;font-weight:800;font-size:11px}
.pv-i .pi{text-align:center;font-weight:700}
.pv-e .rj{background:#c00000;color:#fff;font-weight:700;text-align:center;font-size:9.5px;padding:1px 4px}
.pv-e .vd{background:#92d050;color:#fff;font-weight:700;text-align:center;font-size:9.5px;padding:1px 4px}
.pv-e .ct{height:40px;vertical-align:middle}
.pv-ic{display:inline-flex;flex-direction:column;align-items:center;gap:2px;margin:2px 8px 2px 0;max-width:96px;text-align:center;font-weight:700;font-size:9px;line-height:1.1;vertical-align:top}
.pv-ic span{display:flex;gap:2px;justify-content:center}.pv-ic img{width:38px;height:38px;display:block}
.pv-tl{display:inline-block;margin:2px 10px 2px 0;font-weight:700;font-size:9.5px}.pv-tl:before{content:"■ ";color:#92d050}
.pv .vc{color:#666;font-style:italic;font-weight:400}
.pv-bk{display:flex;flex-direction:column;min-height:0}
.pv-ps{display:grid;grid-template-columns:repeat(6,minmax(0,1fr))}
.pv-p{display:flex;flex-direction:column;border-right:1px solid var(--b);border-bottom:1px solid var(--b);min-width:0;break-inside:avoid}.pv-p:nth-child(6n){border-right:0}
.pv-p .gl{background:var(--g);font-weight:700;font-size:9.5px;padding:1px 4px;border-bottom:1px solid var(--b)}
.pv-p .im{position:relative;aspect-ratio:4/3;background:#fff;display:grid;place-items:center;color:#9aa3aa;font-size:10px;border-bottom:1px solid var(--b);overflow:hidden}
.pv-p .im img{width:100%;height:100%;object-fit:cover;display:block}
.pv-p .mn{position:absolute;right:5px;bottom:5px;background:#92d050;color:#fff;font-weight:700;font-size:10px;padding:2px 7px;min-width:52px;text-align:center}
.pv-p .ds{padding:2px 4px;border-bottom:1px solid var(--b);min-height:44px;overflow:hidden}
.pv-p .ds b{font-weight:700}.pv-p .ds .kp{display:block;font-size:9px;margin-top:1px}
.pv-p .ds .kc,.pv-p .ds .kr,.pv-p .ds .kn{display:block;font-size:8.5px;margin-top:1px;padding:0 3px;border-radius:2px}.pv-p .ds .kc{background:#fff3c4}.pv-p .ds .kn{color:#a8101f;border:1px dashed #e7a1a9}.pv-p .ds .kr{background:#fde4e6;color:#7a0d18}
.pv-p .dr{padding:2px 4px;min-height:16px;font-size:9.5px}
.pv-p.vac .im{background:#fafafa}
.pv-pc{display:flex;flex-wrap:wrap;gap:2px 14px;padding:3px 6px;font-size:9.5px;font-weight:700;background:#fff8dc;border-bottom:1px solid var(--b)}
.pv-a td{height:26px}.pv-a .fm{font-size:8.5px;color:#333}
.pv-f{display:flex;flex-wrap:wrap;justify-content:space-between;gap:2px 12px;padding:2px 6px;font-size:8.5px;color:#444}
.pv .mt{color:#555;font-size:9.5px;font-style:italic;padding:2px 6px;margin:0}
.pv .sb{width:15px;height:15px;font-size:9px;margin-right:1px}
@media screen and (max-width:760px){.pv-h,.pv-h tbody,.pv-h tr,.pv-i,.pv-i tbody,.pv-a,.pv-a tbody{display:block}.pv-h td,.pv-h .r{display:block;width:auto;height:auto}.pv-h .l{display:none}.pv-h .t b{font-size:20px}.pv-i colgroup,.pv-a colgroup{display:none}.pv-i tr,.pv-a tr{display:flex;flex-wrap:wrap}.pv-i td,.pv-a td{height:auto;min-height:20px}.pv-i td:first-child{flex:0 0 38%}.pv-i td:nth-child(2){flex:1 1 62%}.pv-i td.pi{flex:1 1 100%}.pv-i td.ck{flex:0 0 24px;display:grid;place-items:center}.pv-i td.lb:not(:first-child){flex:1 1 22%}.pv-a td:nth-child(4n+1){flex:0 0 42%}.pv-a td:nth-child(4n+2){flex:1 1 50%}.pv-a td:nth-child(4n+3){flex:0 0 18%}.pv-a td:nth-child(4n){flex:1 1 70%}.pv-ps{grid-template-columns:repeat(2,minmax(0,1fr))}.pv-p:nth-child(6n){border-right:1px solid var(--b)}.pv-p:nth-child(2n){border-right:0}.stp{grid-template-columns:minmax(0,1fr)}}
`;
const st=document.createElement('style');st.id='pro-css';st.textContent=FCSS;document.head.appendChild(st);

/* ================= piezas comunes ================= */
function logoTag(src){const E=A().EMP();return E.logo?`<img src="${src(E.logo)}" alt="${esc(E.nombre)}">`:'<span class="nl">LOGO</span>'}
function docHead(p,src){
 const a=A(),E=a.EMP(),est=p.estado||'Borrador',fa=(p.firmas||{}).aprobo||{};
 return `<table class="dh"><tr><td class="l">${logoTag(src)}</td><td class="t"><small>${esc(E.nombre)}${E.planta?' · '+esc(E.planta):''}</small><small>${esc(a.tipoNom(a.tipoDe(p)))}</small><b>${esc(p.titulo)}</b></td>
 <td class="c"><div><span>Código</span><b>${esc(p.codigo)}</b></div><div><span>Versión</span><b>v${esc(p.version||0)}</b></div><div><span>Estado</span><b class="${isAprob(p)?'':'no'}">${esc(est)}</b></div><div><span>${isAprob(p)?'Aprobado':'Actualizado'}</span><b>${a.fmtD(isAprob(p)?(p.fechaAprob||fa.f||p.actualizado):p.actualizado)||'–'}</b></div></td></tr></table>`;
}
function cellP(c,src){return c&&c.img?`<img src="${src(c.img)}" alt="">`:A().pc(c)}
function tblP(head,rows,w,src){
 const firma=head[0]===''&&head[1]==='Nombre';if(firma){head=[...head,'Firma'];w=[3,3,3,2,3];rows=rows.map(r=>[...r,''])}
 if(!rows.length)return '<p class="na">No aplica / sin datos.</p>';
 const ww=w||head.map(()=>1),sum=ww.reduce((x,y)=>x+y,0);
 return `<table class="tp"><colgroup>${ww.map(x=>`<col style="width:${(x/sum*100).toFixed(1)}%">`).join('')}</colgroup><thead><tr>${head.map(x=>`<th>${esc(x)}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map((c,i)=>`<td${firma&&i===r.length-1?' class="fi"':''}>${cellP(c,src)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}
function stepsP(rows,src,P){
 if(!rows.length)return '<p class="na">Sin pasos todavía.</p>';
 const a=A(),blk=(c,t,x)=>x?`<div class="${c}"><small>${t}</small>${a.pc(x)}</div>`:'';
 const extra=(ct,i)=>{const s=P&&P[i];if(!s)return stripSym(ct)||badges(ct)?`<div class="ct">${badges(ct)} ${a.pc(stripSym(ct))}</div>`:'';
  const q=a.partes(s);return`${s.sim?`<div class="ct sbl">${[...s.sim].filter(c=>a.SYMX[c]).map(c=>`${badges(c)} ${esc(a.SYMX[c][0])}`).join('<i>·</i>')}</div>`:''}${blk('ck','★ Cómo se sabe que cumple',q.crit)}${blk('rk','⚠ Riesgo y cómo evitarlo',q.riesgo)}${s.sino?`<div class="nk"><small>Si no resulta</small>${a.pc(s.sino)} <b>→ ${esc(a.destino(s,i,P.length))}</b></div>`:''}`};
 return `<div class="stps">${rows.map(([n,im,ac,pk,ct,or,fu],i)=>`<div class="stp"><div class="im">${im&&im.img?`<img src="${src(im.img)}" alt="Paso ${esc(n)}">`:'Falta foto'}<b class="n">${esc(n)}</b></div><div><div class="ac">${a.pc(ac)}</div>${pk?`<div class="pk"><small>Punto clave · cómo y por qué</small>${a.pc(pk)}</div>`:''}${extra(ct,i)}<div class="og">${esc([or,fu&&('Fuente: '+fu)].filter(Boolean).join(' · '))}</div></div></div>`).join('')}</div>`;
}
function rBlocks(B,src){const a=A();return B.map(b=>{
 if(b.t==='h')return `<h2 class="sx">${esc(b.x)}</h2>`;
 if(b.t==='h2')return `<h3 class="sx2">${esc(b.x)}</h3>`;
 if(b.t==='meta')return `<p class="meta">${esc(b.x)}</p>`;
 if(b.t==='p')return `<p class="tx">${a.pc(b.x)}</p>`;
 if(b.t==='img')return `<img class="dg" src="${src(b.id)}" alt="Diagrama de flujo">`;
 if(b.t==='svg')return `<div class="dg dgs" style="max-width:100%;overflow:hidden">${String(b.x).replace(/<svg /,'<svg style="max-width:100%;height:auto" ')}</div>`;
 if(!b.head)return '';
 if(b.head[1]==='Imagen')return stepsP(b.rows,src,b.pasos);
 return tblP(b.head,b.rows,b.w,src)}).join('')}
const srcLive=id=>A().img(id);
const srcMap=m=>id=>m[id]||A().img(id);

/* ---------- hoja POEV: formato «Procedimiento Operacional Estándar Visual» (una hoja A4 horizontal) ---------- */
const PILARES=[['SSOMA','SSOMA (Seguridad, Salud Ocupacional, Medio Ambiente)'],['GE','GE (Gestión del Desempeño)'],['Q','Q (Aseguramiento de Calidad)'],['CO','CO (Continuidad Operacional)'],['DP','DP (Desarrollo de Personas)']];
/* íconos de EPP del formato POEV de la empresa (public/epp): se eligen por el nombre del elemento */
const EPP_ICO=[['pechera-calor',/(pechera|delantal).*(calor|t[eé]rmic|temperatura)|(calor|t[eé]rmic|temperatura).*(pechera|delantal)/],['pechera-quimicos',/pechera|delantal/],['auditiva',/auditiv|o[ií]do|tap[oó]n|fono|ruido/],['casco',/casco/],['careta',/careta|soldar|facial/],['lentes',/lente|gafa|antiparra|ocular|\bojos?\b/],['mascarilla',/respirador|filtro|cartucho|gases|vapores/],['cofia',/cofia|gorro|malla|cabello|pelo/],['cubrebocas',/mascarilla|cubreboca|tapaboca|barbijo|nariz/],['guantes',/guante/],['calzado',/bota|calzado|zapat/],['bata',/bata|uniforme|overol|ropa|delantal/],['arnes',/arn[eé]s|altura/],['faja',/faja|lumbar/],['atencion',/bloqueo|loto|candado|tarjeta|energ[ií]a/]];
const eppKeys=t=>{const x=String(t||'').toLowerCase(),o=[];for(const [k,r] of EPP_ICO)if(r.test(x)&&!o.includes(k)&&!(k==='pechera-quimicos'&&o.includes('pechera-calor'))&&!(k==='bata'&&o.some(y=>y.startsWith('pechera'))))o.push(k);return o.length?o.slice(0,3):['equipo']};
const EPPD={};/* versiones en línea (data:) para la ventana de impresión y el archivo descargado */
const eppSrc=k=>EPPD[k]||'/epp/'+k+'.png';
async function eppInline(list){const ks=new Set();for(const p of list)(A().fichaParts(p).epp||[]).forEach(t=>eppKeys(t).forEach(k=>ks.add(k)));
 await Promise.all([...ks].filter(k=>!EPPD[k]).map(async k=>{try{const b=await (await fetch('/epp/'+k+'.png')).blob();EPPD[k]=await new Promise(r=>{const fr=new FileReader();fr.onload=()=>r(fr.result);fr.readAsDataURL(b)})}catch(e){}}))}
function fichaSheet(p,src,qr){
 const a=A(),E=a.EMP(),all=p.pasos||[],n=Math.min(12,all.length),F=p.firmas||{},fa=F.aprobo||{},f=a.fichaParts(p),pil=p.pilares||{};
 const cl=(t,k)=>{t=String(t||'').trim();return t.length>k?t.slice(0,k-1)+'…':t},v=t=>t?a.pc(t):'<span class="vc">–</span>';
 const pcr=(p.parametros||[]).filter(x=>x&&x.critico&&x.param).map(x=>`${x.param}: ${x.objetivo||''}${x.rango?' ('+x.rango+')':''}${x.accion?' → si no: '+x.accion:''}`);
 const bloques=Math.max(1,Math.ceil(n/6)),K=bloques>1?{a:80,p:60,c:50,s:80}:{a:130,p:150,c:90,s:140};
 // datos del encabezado: lo que el documento ya tiene, sin inventar
 const obj=String((a.sx(p,'objetivo')||{}).t||'').trim();
 const desc=`<b>${esc(p.titulo||'(sin título)')}</b>${obj?' · '+a.pc(cl(obj,180)):''}`;
 const equipo=String(p.equipo||'').trim()||[...new Set(['elaboro','valido','reviso'].map(k=>String((F[k]||{}).n||'').trim()).filter(Boolean))].join(', ');
 const area=[p.etapa?esc(p.etapa)+' · '+esc(a.etName(p.etapa)):'',(p.productos||[]).map(a.qName).map(esc).join(', ')].filter(Boolean).join(' · ');
 const fecha=a.fmtD(isAprob(p)?(p.fechaAprob||fa.f||p.actualizado):p.actualizado);
 const X=k=>`<td class="ck">${pil[k]?'X':''}</td>`,P=k=>esc(PILARES.find(x=>x[0]===k)[1]);
 const herr=(p.equipos||[]).filter(e=>e&&e.item&&!/insumo|qu[ií]mic/i.test(e.tipo||'')).map(e=>e.item+(e.espec?' ('+e.espec+')':''));
 const epp=f.epp.length?f.epp.map(t=>`<span class="pv-ic"><span>${eppKeys(t).map(k=>`<img src="${eppSrc(k)}" alt="">`).join('')}</span>${a.pc(t)}</span>`).join(''):'<span class="vc">Sin EPP obligatorio registrado.</span>';
 const tools=herr.length?herr.slice(0,10).map(t=>`<span class="pv-tl">${a.pc(t)}</span>`).join('')+(herr.length>10?`<span class="vc">+${herr.length-10} más en el documento</span>`:''):'<span class="vc">Sin herramientas registradas.</span>';
 const paso=(s,i)=>{if(!s)return`<div class="pv-p vac"><div class="gl">Paso ${i+1}:</div><div class="im"></div><div class="gl">Descripción:</div><div class="ds"></div><div class="gl">Doc. Relacionado: (POE, POES, LUP, Otro)</div><div class="dr"></div></div>`;
  const q=a.partes(s),min=String(s.min??'').trim();
  return`<div class="pv-p"><div class="gl">Paso ${i+1}:</div><div class="im">${s.foto?`<img src="${src(s.foto)}" alt="Paso ${i+1}">`:'Falta foto'}${min?`<span class="mn">${esc(min)} [min]</span>`:''}</div>
  <div class="gl">Descripción:</div><div class="ds">${badges(s.sim)}<b>${a.pc(cl(s.accion,K.a))}</b>${q.crit?`<span class="kc">★ ${a.pc(cl(q.crit,K.c))}</span>`:''}${q.riesgo?`<span class="kr">⚠ ${a.pc(cl(q.riesgo,K.c))}</span>`:''}${s.sino?`<span class="kn">Si no: ${a.pc(cl(s.sino,K.s))} → ${esc(a.destino(s,i,all.length))}</span>`:''}${s.punto?`<span class="kp">${a.pc(cl(s.punto,K.p))}</span>`:''}</div>
  <div class="gl">Doc. Relacionado: (POE, POES, LUP, Otro)</div><div class="dr">${esc(String(s.doc||s.fuente||'').trim())}</div></div>`};
 const bloque=b=>`<div class="pv-bk"><div class="sec">PASO A PASO</div><div class="pv-ps">${[0,1,2,3,4,5].map(j=>{const i=b*6+j;return paso(i<n?all[i]:null,i)}).join('')}</div></div>`;
 const firma=(k,l)=>{const x=F[k]||{},el=k==='aprobo'&&isAprob(p)&&(fa.usr||p.aprobacion);return`<td class="lb">${l}- Nombre:</td><td>${esc(x.n||'')}${x.c?`<span class="fm"> · ${esc(x.c)}</span>`:''}</td><td class="lb">Firma:</td><td class="fm">${el?'Firma electrónica · '+esc(a.fmtD(p.fechaAprob||x.f)||''):''}</td>`};
 const reg=`<div class="pv-reg"><div>N° Registro:<b>${esc(p.codigo)}</b><small>Versión v${esc(p.version||0)} · ${esc(p.estado||'Borrador')}</small></div>${qr==='ph'?`<div data-qr="${esc(trainURL(p.codigo))}"></div>`:qr?`<div class="qr">${qr}Escanea: paso a paso</div>`:''}</div>`;
 return `<div class="sheet pv"><table class="pv-h"><tr><td class="l">${logoTag(src)}</td><td class="t"><b>POEV</b><span>PROCEDIMIENTO OPERACIONAL ESTÁNDAR VISUAL</span></td><td class="r">${reg}</td></tr></table>
 ${isAprob(p)?'':`<div class="fx-st">${p.estado==='Obsoleto'?'OBSOLETO · NO USAR':'BORRADOR · NO VIGENTE HASTA SU APROBACIÓN'}</div>`}
 <table class="pv-i"><colgroup><col style="width:17%"><col style="width:25%"><col style="width:2.6%"><col style="width:16.8%"><col style="width:2.6%"><col style="width:16.8%"><col style="width:2.6%"><col style="width:16.6%"></colgroup>
 <tr><td class="lb">Descripción del POEV:</td><td colspan="7">${desc}</td></tr>
 <tr><td class="lb">Miembros del equipo:</td><td>${v(equipo)}</td><td colspan="6" class="pi">Pilar TPM asociado (Seleccione con una [X]):</td></tr>
 <tr><td class="lb">Área/Línea/Equipo específico:</td><td>${area||'<span class="vc">–</span>'}</td>${X('SSOMA')}<td class="lb" colspan="3">${P('SSOMA')}</td>${X('GE')}<td class="lb">${P('GE')}</td></tr>
 <tr><td class="lb">Fecha:</td><td>${esc(fecha||'–')}</td>${X('Q')}<td class="lb">${P('Q')}</td>${X('CO')}<td class="lb">${P('CO')}</td>${X('DP')}<td class="lb">${P('DP')}</td></tr></table>
 <table class="pv-e"><tr><td class="rj">ELEMENTOS DE PROTECCIÓN PERSONAL (EPP) Y DISPOSITIVOS DE BLOQUEO</td><td class="vd">HERRAMIENTAS/EQUIPOS DE TRABAJO</td></tr><tr><td class="ct">${epp}</td><td class="ct">${tools}</td></tr></table>
 ${Array.from({length:bloques},(_,b)=>bloque(b)).join('')}
 ${all.length>n?`<p class="mt">La hoja muestra ${n} de ${all.length} pasos: sobre 12 pasos conviene dividir el documento en dos.</p>`:''}
 ${pcr.length?`<div class="sec">PARÁMETROS CRÍTICOS</div><div class="pv-pc">${pcr.slice(0,6).map(t=>`<span><span class="sb b1">★</span>${a.pc(t)}</span>`).join('')}${pcr.length>6?`<span class="vc">+${pcr.length-6} más en el documento</span>`:''}</div>`:''}
 <div class="sec">APROBACIONES</div>
 <table class="pv-a"><colgroup><col style="width:15%"><col style="width:17%"><col style="width:5%"><col style="width:13%"><col style="width:15%"><col style="width:17%"><col style="width:5%"><col style="width:13%"></colgroup>
 <tr>${firma('reviso','Especialista que revisa')}${firma('ssoma','Aprobación SSOMA')}</tr><tr>${firma('aprobo','Responsable del área')}${firma('q','Aprobación Q')}</tr></table>
 <div class="pv-f"><span>${esc(E.nombre)} · ${esc(p.codigo)} v${esc(p.version||0)}</span><span>${esc(E.pie||'')}</span></div></div>`;
}

/* ---------- QR (librería liviana, se carga solo al usarla) ---------- */
let QRP=null;
function qrLib(){if(window.qrcode)return Promise.resolve();if(!QRP)QRP=new Promise((ok,no)=>{const s=document.createElement('script');s.src='/vendor/qrcode-1.4.4.js';s.onload=ok;s.onerror=()=>{QRP=null;no(new Error('sin QR'))};document.head.appendChild(s)});return QRP}
async function qrSVG(text){try{await qrLib();const q=qrcode(0,'M');q.addData(text);q.make();return q.createSvgTag({cellSize:2,margin:0,scalable:true})}catch(e){return ''}}
function fillQR(root){root.querySelectorAll('[data-qr]').forEach(async el=>{const s=await qrSVG(el.dataset.qr);if(s){el.innerHTML=s+'Escanea: paso a paso';el.classList.add('qr')}else el.remove()})}

/* ---------- ventana de impresión ---------- */
const PCSS=`
@page{size:A4;margin:12mm 12mm 15mm;@bottom-right{content:"Página " counter(page) " de " counter(pages);font:9px Arial,sans-serif;color:#6b7782}}
@page ficha{size:A4 landscape;margin:8mm}
html,body{margin:0;background:#e9ecef}
body{font-family:"Segoe UI",Arial,sans-serif}
.bar{position:sticky;top:0;z-index:9;background:#14232e;color:#fff;display:flex;flex-wrap:wrap;gap:10px;align-items:center;padding:10px 16px;font:14px "Segoe UI",Arial,sans-serif}
.bar button{font:700 14px inherit;background:#f2b705;color:#1d1600;border:0;border-radius:8px;padding:9px 16px;cursor:pointer}
.bar span{opacity:.85}
.pg{background:#fff;width:210mm;min-height:297mm;margin:14px auto;padding:12mm;box-shadow:0 4px 18px #0002;position:relative}
.pg.ls{width:297mm;min-height:auto;padding:8mm}
.lay{width:100%;border-collapse:collapse}.lay>thead>tr>td,.lay>tbody>tr>td,.lay>tfoot>tr>td{padding:0}
.ft{border-top:1px solid #c9d0d6;margin-top:10px;padding-top:4px;font-size:9px;color:#6b7782;display:flex;justify-content:space-between;gap:10px}
.cov{display:flex;flex-direction:column;min-height:270mm}
.cov .lgb{height:80px;display:flex;align-items:center}.cov .lgb img{max-height:80px;max-width:260px}.cov .lgb .nl{padding:24px 40px;font-size:12px}
.cov .co{margin-top:26px;font-size:13px;color:#5b6873;letter-spacing:.08em;text-transform:uppercase;font-weight:700}
.cov .ty{margin-top:40px;font-size:13px;font-weight:800;color:#14232e;letter-spacing:.1em;text-transform:uppercase;border-left:5px solid #f2b705;padding-left:10px}
.cov h1{font-size:32px;line-height:1.15;margin:10px 0 24px;color:#14202b}
.cov .inf{display:grid;grid-template-columns:repeat(3,1fr);border:1px solid #c9d0d6;border-radius:8px;overflow:hidden;margin-bottom:22px}
.cov .inf div{padding:8px 12px;border-right:1px solid #c9d0d6;border-bottom:1px solid #c9d0d6;font-size:13px}.cov .inf div:nth-child(3n){border-right:0}
.cov .inf span{display:block;font-size:9.5px;color:#5b6873;text-transform:uppercase;letter-spacing:.06em;font-weight:700}
.cov .st{border:3px solid #c4162a;color:#c4162a;font-weight:900;text-align:center;padding:10px;font-size:15px;letter-spacing:.05em;border-radius:6px;margin-bottom:22px}
.cov .lg2{display:flex;flex-wrap:wrap;gap:16px;font-size:11px;color:#5b6873;margin-top:8px}
.cov .toc{columns:2;font-size:11px;color:#3b4853;margin:8px 0 0;padding-left:0;list-style:none}.cov .toc li{padding:1px 0;break-inside:avoid}
.cov .bt{margin-top:auto;font-size:10px;color:#6b7782;border-top:1px solid #c9d0d6;padding-top:8px}
.wm{position:fixed;inset:0;display:grid;place-items:center;pointer-events:none;z-index:0}.wm span{transform:rotate(-32deg);font:900 120px Arial,sans-serif;color:rgba(196,22,42,.07);letter-spacing:.05em}
.fxpg{break-before:page;page:ficha}
.pg.ls .pv{height:192mm;font-size:8px}.pg.ls .pv-bk{flex:1}.pg.ls .pv-ps{flex:1;min-height:0;grid-auto-rows:minmax(0,1fr)}.pg.ls .pv-p{min-height:0}.pg.ls .pv-p .im{flex:1;min-height:0;aspect-ratio:auto}.pg.ls .pv-p .im img{position:absolute;inset:0}.pg.ls .pv-p .ds{flex:none;height:13mm;min-height:0;padding:1px 3px}.pg.ls .pv-p .dr{flex:none;height:4mm;min-height:0;overflow:hidden;font-size:8px;padding:0 3px}.pg.ls .pv>table,.pg.ls .pv>.sec,.pg.ls .pv-f,.pg.ls .pv-pc,.pg.ls .fx-st,.pg.ls .pv-bk>.sec{flex:none}
.pg.ls .pv-h td{height:44px}.pg.ls .pv-h .t b{font-size:22px}.pg.ls .pv-h .t span{font-size:10.5px;margin-top:2px}.pg.ls .pv-h .l img{max-height:40px}.pg.ls .pv .qr{width:54px;font-size:6px}.pg.ls .pv .qr svg{width:48px;height:48px}.pg.ls .pv-reg{font-size:10px}.pg.ls .pv-reg b{font-size:11px}.pg.ls .pv-reg small{font-size:8px}
.pg.ls .pv-i td{height:13px;padding:1px 4px}.pg.ls .pv-i .ck{font-size:9px}.pg.ls .pv .sec,.pg.ls .pv-e .rj,.pg.ls .pv-e .vd{font-size:8px;padding:0 4px}.pg.ls .fx-st{font-size:8.5px;padding:1px}
.pg.ls .pv-e .ct{height:auto;padding:1px 4px}.pg.ls .pv-ic{font-size:7.5px;margin:1px 6px 1px 0}.pg.ls .pv-ic img{width:28px;height:28px}.pg.ls .pv-tl{font-size:8px;margin:1px 8px 1px 0}
.pg.ls .pv-p .gl{font-size:7.5px;padding:0 3px}.pg.ls .pv-p .ds .kp{font-size:7.5px}.pg.ls .pv-p .ds .kc,.pg.ls .pv-p .ds .kr,.pg.ls .pv-p .ds .kn{font-size:7px;margin-top:1px}.pg.ls .pv-p .mn{font-size:8.5px;padding:1px 6px;min-width:44px;right:3px;bottom:3px}.pg.ls .pv .sb{width:12px;height:12px;font-size:7.5px}
.pg.ls .pv-pc{font-size:8px;padding:1px 6px}.pg.ls .pv-a td{height:18px;padding:1px 4px}.pg.ls .pv-f{font-size:7px;padding:1px 6px}.pg.ls .pv .mt{font-size:8px;padding:1px 6px}
@media print{html,body{background:#fff}.bar{display:none}.pg,.pg.ls{width:auto;min-height:0;margin:0;padding:0;box-shadow:none}.cov{min-height:265mm}.brk{break-before:page}}
`;
function openWin(){const w=window.open('','_blank');if(w){try{w.document.write('<p style="font:16px system-ui,sans-serif;padding:24px">Preparando el documento…</p>')}catch(e){}}return w}
function shell(title,inner,note){
 return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>${esc(title)}</title><meta name="viewport" content="width=device-width,initial-scale=1"><style>${FCSS}${PCSS}</style></head><body><div class="bar"><button onclick="print()">Imprimir o guardar como PDF</button><span>${esc(note||'En el cuadro de impresión elige «Guardar como PDF». Activa «Gráficos de fondo» para conservar los colores.')}</span></div>${inner}</body></html>`;
}
async function deliver(w,name,html){
 if(w&&!w.closed){w.document.open();w.document.write(html);w.document.close();w.document.querySelectorAll('button[onclick]').forEach(b=>{b.removeAttribute('onclick');b.addEventListener('click',()=>w.print())});w.focus();return}
 const a=A();if(a.dl)await a.dl.save({filename:name,data:html});a.toast('Descargado: ábrelo y usa «Imprimir o guardar como PDF»');
}
async function toData(id){try{const b=await (await fetch(A().img(id))).blob();return await new Promise(r=>{const fr=new FileReader();fr.onload=()=>r(fr.result);fr.readAsDataURL(b)})}catch(e){return ''}}
async function imgsFor(list){const a=A(),m={},E=a.EMP();for(const p of list)Object.assign(m,await a.inlineImgs(p));if(E.logo)m[E.logo]=await toData(E.logo);return m}

function coverHTML(p,src){
 const a=A(),E=a.EMP(),F=p.firmas||{},sc=a.secciones(a.tipoDe(p));
 const row=(l,k)=>[l,(F[k]||{}).n||'',(F[k]||{}).c||'',a.fmtD((F[k]||{}).f)];
 return `<div class="cov sheet"><div class="lgb">${logoTag(src)}</div><div class="co">${esc(E.nombre)}${E.planta?' · '+esc(E.planta):''}</div>
 <div class="ty">${esc(a.tipoNom(a.tipoDe(p)))}</div><h1>${esc(p.titulo)}</h1>
 ${isAprob(p)?'':`<div class="st">${p.estado==='Obsoleto'?'OBSOLETO · NO USAR, SOLO REFERENCIA':'BORRADOR · NO VIGENTE HASTA SU REVISIÓN Y APROBACIÓN'}</div>`}
 <div class="inf"><div><span>Código</span><b>${esc(p.codigo)}</b></div><div><span>Versión</span><b>v${esc(p.version||0)}</b></div><div><span>Estado</span><b>${esc(p.estado||'Borrador')}</b></div>
 <div><span>Etapa</span>${esc(p.etapa)} · ${esc(a.etName(p.etapa))}</div><div><span>Tipos de producto</span>${(p.productos||[]).map(a.qName).map(esc).join(', ')||'–'}</div><div><span>${isAprob(p)?'Fecha de aprobación':'Última actualización'}</span>${a.fmtD(isAprob(p)?(p.fechaAprob||p.actualizado):p.actualizado)||'–'}</div></div>
 ${tblP(['','Nombre','Cargo','Fecha'],[row('Elaboró','elaboro'),row('Validó (operador)','valido'),row('Revisó','reviso'),row('Aprobó','aprobo')],null,src)}
 <div class="lg2"><span><span class="sb b1">★</span> Punto crítico de calidad / inocuidad</span><span><span class="sb b2">⚠</span> Riesgo de seguridad</span><span><span class="sb b3">✋</span> Punto clave de habilidad</span></div>
 <h3 class="sx2" style="margin-top:22px">Contenido</h3><ol class="toc">${sc.map(s=>`<li>${esc(s.t)}</li>`).join('')}</ol>
 <div class="bt">Documento controlado de ${esc(E.nombre)}. ${esc(E.pie)} La versión vigente está siempre en la plataforma de manuales.</div></div>`;
}
async function docPDF(code){
 const a=A(),w=openWin(),p={...a.S().poev[code],codigo:code};a.toast('Preparando el documento…');
 try{
  const m=await imgsFor([p]),src=srcMap(m),qr=await qrSVG(trainURL(code)),E=a.EMP();await eppInline([p]);
  const wm=isAprob(p)?'':`<div class="wm"><span>${p.estado==='Obsoleto'?'OBSOLETO':'BORRADOR'}</span></div>`;
  const inner=`${wm}<div class="pg">${coverHTML(p,src)}</div><div class="pg brk"><table class="lay"><thead><tr><td>${docHead(p,src)}</td></tr></thead><tbody><tr><td><div class="sheet">${rBlocks(a.model(p),src)}</div></td></tr></tbody><tfoot><tr><td><div class="ft"><span>${esc(E.nombre)} · ${esc(code)} v${esc(p.version||0)} · ${esc(p.estado||'Borrador')}</span><span>${esc(E.pie)}</span></div></td></tr></tfoot></table></div>
  <div class="pg ls fxpg">${fichaSheet(p,src,qr)}</div>`;
  await deliver(w,code+'_v'+(p.version||0)+(isAprob(p)?'':'_BORRADOR')+'.html',shell(code+' · '+p.titulo,inner));
 }catch(e){if(w)w.close();a.toast('No se pudo preparar: '+(e.message||e))}
}
async function fichas(codes){
 const a=A(),S=a.S(),L=codes.map(c=>S.poev[c]?{...S.poev[c],codigo:c}:null).filter(Boolean);if(!L.length){a.toast('No hay documentos para imprimir');return}
 const w=openWin();a.toast(`Preparando ${L.length} ficha${L.length>1?'s':''}…`);
 try{const m=await imgsFor(L),src=srcMap(m);await eppInline(L);const qrs=await Promise.all(L.map(p=>qrSVG(trainURL(p.codigo))));
  const inner=L.map((p,i)=>`<div class="pg ls ${i?'fxpg':''}" style="${i?'':'page:ficha'}">${fichaSheet(p,src,qrs[i])}</div>`).join('');
  await deliver(w,(L.length>1?'Fichas_de_estacion_':'Ficha_'+L[0].codigo+'_')+a.today()+'.html',shell(L.length>1?'Fichas de estación':'Ficha '+L[0].codigo,inner,'Hoja A4 horizontal, una ficha por página. Plastifícala y colócala en la estación; el código QR abre el paso a paso en el celular.'));
 }catch(e){if(w)w.close();a.toast('No se pudo preparar: '+(e.message||e))}
}

/* ---------- vistas dentro de la app ---------- */
function paper(p){const a=A();return `<div class="sheet paper">${docHead(p,srcLive)}${isAprob(p)?'':`<div class="fx-st" style="border-radius:4px;margin-bottom:8px">${p.estado==='Obsoleto'?'OBSOLETO · NO USAR':'BORRADOR · NO VIGENTE HASTA SU APROBACIÓN'}</div>`}${rBlocks(a.model(p),srcLive)}</div>`}
function ficha(p){const a=A();return `<p class="sm mut">Así sale impresa en una hoja A4 horizontal.${a.dl?' Usa «Ficha de estación» para imprimirla.':''}</p><div class="fxwrap">${fichaSheet(p,srcLive,'ph')}</div>`}

/* ================= modo capacitación ================= */
const TR={code:'',i:0,mode:'pasos',q:[],qi:0,show:false,ok:0,first:new Set(),again:new Set(),draft:false};
function trReset(code,draft){Object.assign(TR,{code,i:0,mode:'pasos',q:[],qi:0,show:false,ok:0,first:new Set(),again:new Set(),draft:!!draft})}
/* Qué se enseña: si hay una versión nueva en preparación, la que rige en planta (archivada por el servidor).
   Quien edita puede elegir practicar con el borrador. VIGC guarda la versión vigente ya cargada. */
const VIGC={};
function trDoc(code){
 const a=A(),p0=a.S().poev[code];if(!p0)return null;
 const vg=a.vigenteDe?a.vigenteDe(p0):null;
 if(!vg||TR.draft)return{p:{...p0,codigo:code},vg,fuente:'actual'};
 const c=VIGC[code];
 if(c&&c.v===vg.v&&c.data)return{p:{...c.data,codigo:code},vg,fuente:'vigente'};
 if(c&&c.v===vg.v&&c.err)return{p:{...p0,codigo:code},vg,fuente:'sin-vigente',err:c.err};
 if(!c||c.v!==vg.v){VIGC[code]={v:vg.v,loading:true};
  (async()=>{try{if(!a.db)throw new Error('sin conexión');const s=await a.db.collection('poev/'+code+'/versiones').get();const d=s.docs.find(x=>x.id==='v'+vg.v);
    VIGC[code]=d?{v:vg.v,data:d.data()}:{v:vg.v,err:'no se encontró la versión archivada v'+vg.v}}
   catch(e){VIGC[code]={v:vg.v,err:(e&&e.message)||'sin conexión'}}
   if(location.hash.toLowerCase()==='#entrenar-'+code.toLowerCase())a.render()})()}
 return{loading:true,vg};
}
function vEntrenar(code){
 const a=A(),p0=a.S().poev[code];
 if(!p0)return `<div class="tr"><div class="trb"><p>No existe el documento ${esc(code)}. <a href="#manuales">Volver</a></p></div></div>`;
 if(TR.code!==code)trReset(code);
 const D=trDoc(code);
 if(D.loading)return `<div class="tr"><div class="trb"><p class="lead" style="padding:24px" role="status">Cargando la versión que rige en planta (v${esc(D.vg.v)})…</p></div></div>`;
 const p=D.p,ps=p.pasos||[],N=ps.length,f=a.fichaParts(p),canW=a.canW;
 const sig=+(p0.version||0);
 const aviso=D.fuente==='vigente'?`<div class="trw ok">Versión vigente v${esc(D.vg.v)}: es la que rige en planta.${canW?` Hay un borrador v${esc(sig)} en preparación. <button class="lnk" data-tr="draft">Practicar con el borrador</button>`:''}</div>`
  :D.fuente==='sin-vigente'?`<div class="trw bad">No se pudo cargar la versión vigente v${esc(D.vg.v)} (${esc(D.err)}). Lo que ves es el borrador v${esc(sig)}, todavía no aprobado: no lo uses para operar.</div>`
  :D.vg?`<div class="trw">Borrador v${esc(sig)} en preparación: todavía no es el estándar. En planta rige la v${esc(D.vg.v)}. <button class="lnk" data-tr="vig">Volver a la versión vigente</button></div>`
  :p.estado==='Obsoleto'?'<div class="trw bad">Documento OBSOLETO: no usar para operar; solo como referencia.</div>'
  :isAprob(p)?'':'<div class="trw">Documento en borrador: sirve para practicar, todavía no es el estándar vigente.</div>';
 const tot=N+2,pos=TR.mode==='pasos'?TR.i:N+1,pct=Math.round(pos/(tot-1)*100);
 const head=`<div class="trh"><a href="#poev-${esc(code.toLowerCase())}" class="trx" aria-label="Salir del modo capacitación">✕ <span>Salir</span></a><div class="trt"><b>${esc(code)}</b><span>${esc(p.titulo)}</span></div><div class="trn">${TR.mode!=='pasos'?'Repaso':TR.i===0?'Inicio':`Paso ${TR.i} de ${N}`}</div></div><div class="trp" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" aria-label="Avance"><span style="width:${pct}%"></span></div>${aviso}`;
 let body='',foot='';
 if(TR.mode==='pasos'&&TR.i===0){
  body=`<div class="tri"><h1>${esc(p.titulo)}</h1><p class="lead">${esc(a.sx(p,'objetivo').t||'Aprende esta operación paso a paso. Lee cada paso, mira la foto y fíjate en los símbolos.')}</p>
  <div class="trg"><div class="trc"><h3>Antes de empezar: EPP obligatorio</h3>${f.epp.length?'<ul class="epp">'+f.epp.map(e=>`<li>✔ ${esc(e)}</li>`).join('')+'</ul>':'<p class="mut">Sin EPP registrado.</p>'}</div>
  <div class="trc"><h3>Lo que vas a aprender</h3><p><b>${N}</b> paso${N===1?'':'s'} · <b>${ps.filter(s=>(s.sim||'').includes('★')).length}</b> puntos críticos ★ · <b>${ps.filter(s=>(s.sim||'').includes('⚠')).length}</b> riesgos ⚠</p><p class="sm">Al final hay un repaso con ${(n=>n+(n===1?' pregunta':' preguntas'))(a.evalQs(p).length)} para comprobar lo aprendido.</p></div>
  <div class="trc"><h3>Símbolos</h3><p><span class="sb b1">★</span> Punto crítico: si se hace mal, se pierde calidad o inocuidad.</p><p><span class="sb b2">⚠</span> Riesgo: cuidado con tu seguridad.</p><p><span class="sb b3">✋</span> Habilidad: el truco que hace la diferencia.</p></div></div></div>`;
  foot=`<span></span><button class="p big" data-tr="next" ${N?'':'disabled'}>${N?'Empezar →':'Sin pasos todavía'}</button>`;
 }else if(TR.mode==='pasos'){
  const s=ps[TR.i-1],sy=[...(s.sim||'')].filter(c=>SYM[c]);
  body=`<div class="trs"><div class="trf2">${s.foto?`<img src="${a.img(s.foto)}" alt="Foto del paso ${TR.i}">`:'<div class="nof">Sin foto todavía</div>'}<b class="n">${TR.i}</b></div>
  <div class="trx2"><div class="trac">${a.pc(s.accion)}</div>${sy.length?`<div class="trsy">${sy.map(c=>`<span class="tag ${SYM[c][0]}"><span class="sb ${SYM[c][0]}">${c}</span>${esc(SYM[c][1])}</span>`).join('')}</div>`:''}
  ${s.punto?`<div class="trk"><small>Punto clave · cómo y por qué</small>${a.pc(s.punto)}</div>`:''}${(()=>{const q=a.partes(s);return`${q.crit?`<div class="trc2 trok"><small>★ Cómo se sabe que cumple</small>${a.pc(q.crit)}</div>`:''}${q.riesgo?`<div class="trc2"><small>⚠ Riesgo y cómo evitarlo</small>${a.pc(q.riesgo)}</div>`:''}`})()}${s.sino?`<div class="trc2 trno"><small>Si no resulta</small>${a.pc(s.sino)}<b class="trd">→ ${esc(a.destino(s,TR.i-1,N))}</b></div>`:''}</div></div>`;
  foot=`<button class="big" data-tr="prev">← Anterior</button><span class="dots" aria-hidden="true">${ps.map((_,k)=>`<i class="${k+1===TR.i?'on':k+1<TR.i?'ok':''}"></i>`).join('')}</span><button class="p big" data-tr="next">${TR.i===N?'Ir al repaso →':'Siguiente →'}</button>`;
 }else if(TR.mode==='quiz'){
  const it=TR.q[TR.qi];
  body=`<div class="trq"><p class="sm mut">Pregunta ${TR.qi+1} de ${TR.q.length}${TR.again.size?` · ${TR.again.size} para repasar`:''}</p><div class="card qc"><h2>${a.pc(it.q)}</h2>${TR.show?`<div class="ans"><small>Respuesta esperada</small>${a.pc(it.a)||'—'}</div>`:'<p class="mut">Piensa tu respuesta (o dila en voz alta) y luego toca «Ver respuesta».</p>'}</div></div>`;
  foot=TR.show?`<button class="big" data-tr="no">Tengo que repasarla</button><button class="p big" data-tr="si">✔ La sabía</button>`:`<button class="big" data-tr="back">← Volver a los pasos</button><button class="p big" data-tr="ver">Ver respuesta</button>`;
 }else{
  const T=TR.first.size+TR.again.size,ok=TR.first.size;
  body=`<div class="tri" style="text-align:center"><div class="medal${ok===T?' ok':''}" aria-hidden="true"><svg viewBox="0 0 24 24" width="72" height="72" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/>${ok===T?'<path d="m7.5 12.5 3 3 6-6.5"/>':'<path d="M12 7v5l3 2"/>'}</svg></div><h1>${ok===T?'¡Muy bien!':'Buen avance'}</h1><p class="lead">Supiste <b>${ok} de ${T}</b> preguntas al primer intento.</p><p>${ok===T?'Estás listo para pedir la evaluación práctica con tu instructor.':'Repasa los pasos marcados y vuelve a intentarlo. La práctica supervisada hace al maestro.'}</p>
  <p class="sm mut">Este repaso no queda registrado: para operar solo se requiere aprobar la evaluación práctica del documento.</p></div>`;
  foot=`<button class="big" data-tr="restart">Repetir desde el inicio</button><a class="btn p big" href="#poev-${esc(code.toLowerCase())}" data-tr="toeval">Ir a la evaluación</a>`;
 }
 return `<div class="tr" data-trc="${esc(code)}">${head}<div class="trb">${body}</div><div class="trft">${foot}</div></div>`;
}
function trGo(k){
 const a=A();
 if(k==='draft'||k==='vig'){trReset(TR.code,k==='draft');a.render();scrollTo(0,0);return}
 const D=trDoc(TR.code);if(!D||D.loading)return;const p=D.p,N=(p.pasos||[]).length;
 if(k==='next'){if(TR.i<N)TR.i++;else{TR.mode='quiz';TR.q=a.evalQs(p);TR.qi=0;TR.show=false;TR.first=new Set();TR.again=new Set();if(!TR.q.length)TR.mode='fin'}}
 else if(k==='prev'){if(TR.i>0)TR.i--}
 else if(k==='back'){TR.mode='pasos';TR.i=N}
 else if(k==='ver')TR.show=true;
 else if(k==='si'||k==='no'){const it=TR.q[TR.qi];if(k==='si'&&!TR.again.has(it.q))TR.first.add(it.q);if(k==='no'&&!TR.again.has(it.q)){TR.again.add(it.q);TR.q.push(it)}TR.qi++;TR.show=false;if(TR.qi>=TR.q.length)TR.mode='fin'}
 else if(k==='restart')trReset(TR.code,TR.draft);
 else if(k==='toeval'){return}
 a.render();const b=$('.trb');if(b)b.scrollTop=0;scrollTo(0,0);
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-tr]');if(!b)return;if(b.dataset.tr==='toeval'){A().setTab('eval');return}e.preventDefault();trGo(b.dataset.tr)});
document.addEventListener('keydown',e=>{if(!document.body.classList.contains('tm')||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)||$('#modal').innerHTML)return;
 if(e.key==='ArrowRight'){const b=$('[data-tr=next],[data-tr=ver],[data-tr=si]');if(b&&!b.disabled){e.preventDefault();trGo(b.dataset.tr)}}
 else if(e.key==='ArrowLeft'){const b=$('[data-tr=prev],[data-tr=back]');if(b){e.preventDefault();trGo(b.dataset.tr)}}
 else if(e.key==='Escape'&&TR.code){location.hash='poev-'+TR.code.toLowerCase()}});
addEventListener('hashchange',()=>{const h=location.hash.slice(1);if(h.startsWith('entrenar-'))trReset(h.slice(9).toUpperCase())});
let sx0=null;
document.addEventListener('pointerdown',e=>{if(document.body.classList.contains('tm')&&e.target.closest('.trb')&&e.pointerType!=='mouse')sx0=[e.clientX,e.clientY]});
document.addEventListener('pointerup',e=>{if(!sx0)return;const dx=e.clientX-sx0[0],dy=e.clientY-sx0[1];sx0=null;if(Math.abs(dx)>70&&Math.abs(dx)>Math.abs(dy)*1.5&&TR.mode==='pasos'){if(dx<0){if($('[data-tr=next]:not([disabled])'))trGo('next')}else trGo('prev')}});

/* ================= procesos ================= */
const slug=s=>String(s).normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,40)||'proceso';
const procs=()=>((A().S().config.procesos||{}).items)||{};
/* documentos del proceso: los creados para él (proceso===id) y los existentes que se eligió usar al ingresarlo (lista «usa»; no se
   les cambia nada, así que borrar el proceso nunca los borra) */
const docsOf=id=>{const u=new Set((procs()[id]||{}).usa||[]);return A().poevs().filter(p=>(p.proceso===id||u.has(p.codigo))&&p.estado!=='Obsoleto')};
function nextStep(p){const a=A(),q=a.calidad(p),ps=p.pasos||[];
 if(a.vacio(p))return['Levantar información','#subir','Sube fotos, manuales o notas y arma el borrador'];
 if(p.estado==='Borrador'&&!q.ok){const nf=ps.filter(s=>!s.foto).length;return['Completar borrador','#poev-'+p.codigo.toLowerCase(),[q.vacias.length&&q.vacias.length+' secciones obligatorias vacías',q.pend&&q.pend+' pendientes',nf&&nf+' pasos sin foto',q.noAut.length&&q.noAut.length+' datos sin autorizar'].filter(Boolean).join(' · ')||(q.ev.aprobar.length+' cosas impiden aprobar')]}
 if(p.estado==='Borrador')return['Enviar a revisión','#poev-'+p.codigo.toLowerCase(),'Validar en terreno con el operador'];
 if(p.estado==='En revisión')return['Aprobar','#poev-'+p.codigo.toLowerCase(),'Lo aprueba personal autorizado'];
 return['Usar en capacitación','#entrenar-'+p.codigo.toLowerCase(),'Aprobado: listo para el modo capacitación y la ficha de estación'];
}
function procStats(L){const a=A(),n=L.length||1;return{n:L.length,avg:L.length?Math.round(L.reduce((s,p)=>s+a.progreso(p),0)/n):0,ap:L.filter(isAprob).length}}
function vProcesos(){
 const a=A(),P=procs(),ids=Object.keys(P).sort((x,y)=>(P[y].creado||'').localeCompare(P[x].creado||''));
 const cards=ids.map(id=>{const pr=P[id],L=docsOf(id),s=procStats(L);return `<a class="card pcard" href="#puesta-${encodeURIComponent(id)}"><div class="row" style="justify-content:space-between"><span class="chip">${esc(pr.etapa)} · ${esc(a.etName(pr.etapa))}</span><span class="sm mut">desde ${a.fmtD(pr.creado)}</span></div><h3 style="margin:10px 0 4px">${esc(pr.nombre)}</h3><p class="sm mut" style="margin:0 0 10px">${esc(pr.desc||'')}</p>
  <div class="row sm" style="flex-wrap:nowrap;gap:8px">${a.pgBar(s.avg,'Avance del proceso')}<b>${s.avg} %</b></div><div class="sm" style="margin-top:6px">${s.n} documentos · ${s.ap} aprobados</div></a>`}).join('');
 const et=a.etapas().map(e=>{const L=a.activos().filter(p=>p.etapa===e.id),s=procStats(L);return[esc(e.id)+' · '+esc(e.nombre),String(s.n),`<div class="row sm" style="flex-wrap:nowrap;gap:8px;min-width:140px">${a.pgBar(s.avg)}<b>${s.avg} %</b></div>`,`${s.ap} / ${s.n}`]});
 return `<p class="sm"><a href="#procesos">← Procesos</a></p><div class="pgh"><h1>Puesta en marcha de procesos nuevos</h1>${a.canW?'<a class="btn p" href="#nuevo-proceso">+ Ingresar nuevo proceso</a>':''}</div>
 <ol class="road" aria-label="Cómo entra un proceso nuevo a la planta"><li><b>Definir</b><span>Nombre, etapa, productos y documentos estándar</span></li><li><b>Levantar</b><span>Fotos, manuales y datos con su fuente</span></li><li><b>Validar y aprobar</b><span>Con el operador y la jefatura</span></li><li><b>Capacitar</b><span>Modo capacitación, ficha y evaluación</span></li></ol>
 <section><h2>Procesos ingresados</h2>${cards?`<div class="grid">${cards}</div>`:`<div class="empty">Todavía no se ingresa ningún proceso con el asistente.${a.canW?'<br><br><a class="btn p" href="#nuevo-proceso">Ingresar el primero</a>':''}</div>`}</section>
 <section><h2>Estandarización por etapa</h2><p class="mut sm">Avance promedio de los documentos de cada etapa del flujo del proceso.</p>${a.tbl(['Etapa','Documentos','Avance','Aprobados'],et)}</section>`;
}
function vProceso(id){
 const a=A(),pr=procs()[id];if(!pr)return `<p>No se encontró el proceso. <a href="#puesta">Volver</a></p>`;
 const L=docsOf(id),s=procStats(L),ps=L.flatMap(p=>p.pasos||[]);
 const road=[['Documentos estándar creados',L.length?100:0,`${L.length} documentos`],['Pasos con foto',ps.length?Math.round(ps.filter(x=>x.foto).length/ps.length*100):0,`${ps.filter(x=>x.foto).length} de ${ps.length} pasos`],['Secciones obligatorias con contenido',s.avg,`promedio ${s.avg} % (aprobados cuentan 100 %)`],['Validado en terreno',L.length?Math.round(L.filter(p=>p.estado!=='Borrador').length/L.length*100):0,`${L.filter(p=>p.estado!=='Borrador').length} de ${L.length} documentos`],['Aprobado',L.length?Math.round(s.ap/L.length*100):0,`${s.ap} de ${L.length}`]];
 return `<p class="sm"><a href="#puesta">← Puesta en marcha</a></p><div class="row" style="justify-content:space-between;align-items:flex-start"><div><h1 style="margin-bottom:4px">${esc(pr.nombre)}</h1><p class="mut" style="margin:0">${esc(pr.etapa)} · ${esc(a.etName(pr.etapa))}${(pr.productos||[]).length?' · '+pr.productos.map(a.qName).map(esc).join(', '):''} · ingresado el ${a.fmtD(pr.creado)}${pr.resp?' por '+esc(pr.resp):''}</p>${pr.desc?`<p>${esc(pr.desc)}</p>`:''}</div>
 <div class="row">${a.canW?`<button data-pa="adddoc" data-id="${esc(id)}">+ Documento</button>`:''}${a.dl&&L.length?`<button data-pa="fichas" data-id="${esc(id)}">Fichas del proceso</button>`:''}${a.canW?`<button class="x" data-bx="proc" data-id="${esc(id)}">Borrar proceso</button>`:''}</div></div>
 <section><h2>Hoja de ruta de puesta en marcha</h2><div class="road2">${road.map(([t,v,d],i)=>`<div class="${v>=100?'done':''}"><span class="rn">${v>=100?'✔':i+1}</span><div style="flex:1"><b>${esc(t)}</b><div class="row sm" style="flex-wrap:nowrap;gap:8px">${a.pgBar(v,t)}<span style="white-space:nowrap">${esc(d)}</span></div></div></div>`).join('')}</div></section>
 <section><h2>Documentos y siguiente acción</h2>${L.length?a.tbl(['Documento','Estado','Avance','Siguiente acción'],L.map(p=>{const [t,href,d]=nextStep(p);return[`<a href="#poev-${esc(p.codigo.toLowerCase())}"><b>${esc(p.codigo)}</b></a><br>${esc(p.titulo)}`,`<span class="${a.stCls(p.estado)}">${esc(p.estado||'Borrador')}</span>`,`<div class="row sm" style="flex-wrap:nowrap;gap:8px;min-width:120px">${a.pgBar(a.progreso(p))}<b>${a.progreso(p)} %</b></div>`,`<a href="${href}"><b>${esc(t)}</b></a><br><span class="sm mut">${esc(d)}</span>`]})):'<div class="empty">Sin documentos.</div>'}</section>`;
}

/* ---------- asistente de ingreso ---------- */
const TPL=[['POEV','op','{n}: operación paso a paso',1],['CHK','chk','Checklist de puesta en marcha: {n}',1],['LYM','lim','Limpieza y sanitización: {n}',1],['MAQ','maq','Manual de operación del equipo: {n}',0],['FT','ft','Ficha técnica: {n}',0]];
let W=null;
/* pantalla desde la que se abrió el asistente: «Cancelar» vuelve ahí (antes llevaba siempre a Puesta en marcha) */
let ORIGEN='#puesta';
addEventListener('hashchange',e=>{const nh=location.hash.replace(/\?.*$/,''),oh=(e.oldURL||'').replace(/^[^#]*/,'');if(nh==='#nuevo-proceso'&&oh&&!oh.startsWith('#nuevo-proceso')){ORIGEN=oh;if(W)W.origen=oh}});
const origenNom=h=>{const r=String(h||'').slice(1).replace(/\?.*$/,'');return r==='inicio'||!r?'Inicio':r==='puesta'||r.startsWith('puesta-')?'Puesta en marcha':r==='procesos'||r.startsWith('proceso-')?'Procesos':r==='manuales'?'Documentos':'Volver'};
function wReset(){W={step:1,nombre:'',desc:'',etapa:'',nueva:!A().etapas().length,nAuto:!A().etapas().length,etId:'',etNom:'',productos:[],nl:false,origen:ORIGEN,docs:TPL.map(([tipo,k,t,on])=>({tipo,k,t,on:!!on,ed:false,tit:''}))}}
function wTitles(){W.docs.forEach(d=>{if(!d.ed&&d.t)d.tit=d.t.replace('{n}',W.nombre.trim()||'…')})}
function wEtapa(){return W.nueva?W.etId.toUpperCase():W.etapa}
function codesPreview(){const a=A(),S=a.S(),used={},out=[];
 for(const d of W.docs.filter(x=>x.on&&x.tit.trim())){const et=d.tipo==='LYM'&&S.etapas.LIM?'LIM':wEtapa(),k=d.tipo+'-'+et;
  if(used[k]==null){let m=0;for(const c of Object.keys(S.poev)){const r=new RegExp('^'+d.tipo+'-'+et+'-(\\d+)$').exec(c);if(r)m=Math.max(m,+r[1])}used[k]=m}
  used[k]++;out.push({...d,etapa:et,codigo:d.tipo+'-'+et+'-'+String(used[k]).padStart(3,'0')})}
 return out}
function wErr(){const a=A();if(W.step===1){if(!W.nombre.trim())return'Escribe el nombre del proceso';if(W.nueva){if(!/^[A-Z]{2,4}$/i.test(W.etId))return'El código de la etapa nueva debe tener de 2 a 4 letras';if(a.S().etapas[W.etId.toUpperCase()])return'Ya existe una etapa con ese código';if(!W.etNom.trim())return'Escribe el nombre de la etapa nueva'}else if(!W.etapa)return'Elige la etapa';if(procs()[slug(W.nombre)])return'Ya existe un proceso con ese nombre'}
 if(W.step===2&&!W.docs.some(d=>d.on&&d.tit.trim()))return'Elige al menos un documento';return''}
function vNuevo(){
 const a=A();if(!a.canW)return '<h1>Ingresar nuevo proceso</h1><div class="empty">Tu usuario es de solo lectura.</div>';
 if(!W)wReset();wTitles();const sinEt=!a.etapas().length;if(sinEt)W.nueva=true;else if(W.nAuto){W.nueva=false;W.nAuto=false} /* la etapa nueva venía elegida porque aún no cargaban las etapas */
 const steps=['El proceso','Documentos estándar','Confirmar'];
 let b='';
 if(W.step===1)b=`<div class="card"><label for="wn">¿Cómo se llama el proceso que entra a la planta? *</label><input id="wn" data-w="nombre" value="${esc(W.nombre)}" placeholder="Ej.: Línea de producto fresco, Nueva prensa neumática, Nueva envasadora">
 <label for="wd">Descripción breve</label><input id="wd" data-w="desc" value="${esc(W.desc)}" placeholder="Qué cambia: nuevo equipo, nueva variedad, nueva línea…">
 <fieldset class="wet"><legend>Etapa del flujo del proceso *</legend><div class="seg-w"><label class="ck"><input type="radio" name="wet" data-w="nueva" value="0" ${W.nueva?'':'checked'} ${sinEt?'disabled aria-describedby="wet-h"':''}> Una etapa existente</label><label class="ck"><input type="radio" name="wet" data-w="nueva" value="1" ${W.nueva?'checked':''}> Crear una etapa nueva</label></div>${sinEt?'<p class="sm mut" id="wet-h" style="margin:0">Aún no hay etapas: esta será la primera. Una etapa es una parte del flujo, por ejemplo «Envasado».</p>':''}
 ${W.nueva?`<div class="row" style="flex-wrap:nowrap"><div style="flex:1"><label for="wi">Código (2 a 4 letras)</label><input id="wi" data-w="etId" maxlength="4" value="${esc(W.etId)}" style="text-transform:uppercase" placeholder="AHU"></div><div style="flex:3"><label for="wen">Nombre de la etapa</label><input id="wen" data-w="etNom" value="${esc(W.etNom)}" placeholder="Ahumado"></div></div></fieldset>`:`<select data-w="etapa" aria-label="Etapa"><option value="">Elegir etapa…</option>${a.etapas().map(e=>`<option value="${esc(e.id)}" ${W.etapa===e.id?'selected':''}>${esc(e.id+' · '+e.nombre)}</option>`).join('')}</select></fieldset>`}
 <label>Productos a los que aplica</label><div class="row">${[...a.productos(),{id:'TOD',nombre:'Todos'}].map(q=>`<label class="ck"><input type="checkbox" data-wq="${esc(q.id)}" ${W.productos.includes(q.id)?'checked':''}> ${esc(q.nombre)}</label>`).join('')}</div>
 <fieldset class="wnl"><legend>¿Es parte de la nueva línea?</legend><p class="sm mut" id="wnl-h" style="margin:0 0 4px">Marca esta opción solo si lo sabes. Los documentos llevan la marca «Nueva línea» y en Documentos se pueden filtrar con «Solo estaciones de la nueva línea», para capacitar primero en ellos. Se puede cambiar después en cada documento.</p>
 <label class="ck"><input type="checkbox" data-w="nl" aria-describedby="wnl-h" ${W.nl?'checked':''}> Sí, es parte de la nueva línea</label></fieldset></div>`;
 else if(W.step===2)b=`<p class="mut">Estos son los documentos que la planta usa como estándar para cada proceso. Todos nacen con la misma estructura de secciones, como borrador, para completarlos con fotos y datos con fuente.</p>
 <div class="wdocs">${W.docs.map((d,i)=>`<div class="wd ${d.on?'on':''}"><label class="ck"><input type="checkbox" data-wd="${i}" ${d.on?'checked':''}> <span class="chip">${esc(d.tipo)}</span></label><div style="flex:1"><input data-wt="${i}" value="${esc(d.tit)}" aria-label="Título del documento ${i+1}" ${d.on?'':'disabled'}><div class="sm mut">${esc(a.tipoNom(d.tipo))}</div></div>${d.k==='x'?`<button class="x sm" data-pa="wdel" data-i="${i}" aria-label="Quitar">✕</button>`:''}</div>`).join('')}</div>
 <div class="row" style="margin-top:10px"><select id="wnt" style="width:auto">${a.TIPOS.map(([c,n])=>`<option value="${c}">${esc(n)}</option>`).join('')}</select><button data-pa="wadd">+ Agregar otro documento</button></div>`;
 else{const C=codesPreview();b=`<div class="card"><h3 style="margin-top:0">${esc(W.nombre)}</h3><p class="mut" style="margin-top:0">${W.nueva?`Etapa nueva <b>${esc(W.etId.toUpperCase())} · ${esc(W.etNom)}</b>`:esc(W.etapa+' · '+a.etName(W.etapa))}${W.productos.length?' · '+W.productos.map(q=>q==='TOD'?'Todos':a.qName(q)).map(esc).join(', '):''}${W.nl?' · Nueva línea (prioridad)':' · Sin marca de nueva línea'}</p>
 ${a.tbl(['Código que se crea','Documento','Tipo'],C.map(d=>[`<b>${esc(d.codigo)}</b>`,esc(d.tit),esc(a.tipoNom(d.tipo))]))}</div>
 <div class="card" style="margin-top:14px"><h3 style="margin-top:0">Qué pasa después</h3><ol class="sm" style="margin:0;padding-left:20px"><li>Cada documento queda como <b>Borrador v0</b> con las secciones estándar y los firmantes de la empresa.</li><li>En <b>Subir y armar</b> cargas fotos, manuales y notas de la etapa; o completas cada documento en el editor.</li><li>La hoja de ruta del proceso te muestra qué falta en cada documento y quién debe actuar.</li><li>Una vez aprobado, el personal aprende con el <b>Modo capacitación</b> y la <b>ficha de estación</b>, y se evalúa.</li></ol></div>`}
 const err=wErr();
 return `<p class="sm"><a href="${esc(W.origen||'#puesta')}" data-pa="wcancel">← ${esc(origenNom(W.origen))}</a></p><h1>Ingresar nuevo proceso</h1>
 <ol class="wz" aria-label="Pasos del asistente">${steps.map((t,i)=>`<li class="${i+1===W.step?'on':i+1<W.step?'ok':''}" ${i+1===W.step?'aria-current="step"':''}><span>${i+1<W.step?'✔':i+1}</span><b>${esc(t)}</b></li>`).join('')}</ol>
 ${b}<div class="wnav"><span class="sm mut" id="werr">${W.step<3?esc(err):''}</span>${W.step>1?'<button data-pa="wprev">← Atrás</button>':`<a class="btn" href="${esc(W.origen||'#puesta')}" data-pa="wcancel">Cancelar</a>`}${W.step<3?`<button class="p" data-pa="wnext" ${err?'disabled':''}>Siguiente →</button>`:`<button class="p" data-pa="wcreate">Crear proceso y ${codesPreview().length} documentos</button>`}</div>`;
}
async function wCreate(){
 const a=A(),S=a.S(),C=codesPreview(),id=slug(W.nombre),btn=$('[data-pa=wcreate]');if(W.creando)return;W.creando=true;if(btn)btn.disabled=true;
 const fin=()=>{if(W)W.creando=false;if(btn)btn.disabled=false};
 W.idc=W.idc||a.rid()+a.rid(); // mismo identificador en cada reintento: lo que ya se creó no se duplica
 /* antes de escribir nada: cada documento que se parezca a uno existente se confirma uno por uno */
 const saltar=new Set(),usa=new Map();
 for(const [i,d] of C.entries()){const n={...a.blankDoc(d.etapa,d.tipo),titulo:d.tit.trim(),productos:W.productos.slice()};
  const P=a.parecidosA(n).filter(x=>!String((S.poev[x.codigo]||{}).idc||'').startsWith(W.idc));
  if(!P.length||W.idc&&Object.values(S.poev).some(p=>p&&p.idc===W.idc+'-'+i))continue;
  const r=await a.avisoParecidos(n,P,{lote:true,alElegir:c=>usa.set(i,c),nota:`Documento ${i+1} de ${C.length} del proceso «${esc(W.nombre.trim())}». Si usas el existente, este no se crea y el resto sigue igual.`});
  if(r===null){fin();return}if(r==='existente')saltar.add(i)}
 try{
  if(W.nueva){const et=W.etId.toUpperCase(),ord=Math.max(0,...Object.values(S.etapas).map(e=>+e.orden||0))+1;if(!await a.write('etapas/'+et,{orden:ord,nombre:W.etNom.trim(),descripcion:W.desc.trim()||W.nombre.trim()}))throw new Error('etapa');a.EVT('etapa_nueva',{id:et,nombre:W.etNom.trim()})}
  for(const [i,d] of C.entries()){if(saltar.has(i))continue;const doc=a.blankDoc(d.etapa,d.tipo);doc.idc=W.idc+'-'+i;Object.assign(doc,{titulo:d.tit.trim(),productos:W.productos.slice(),nuevaLinea:W.nl,proceso:id,actualizado:a.today()});doc.cambios=[{v:0,fecha:a.today(),desc:`Creación del documento (ingreso del proceso «${W.nombre.trim()}»)`,resp:a.yo()}];
   doc.pendientes='1. Levantar el procedimiento en terreno con el operador (fotos de cada paso).\n2. Registrar las fuentes (manual del fabricante, ficha técnica) y citar su código en cada dato técnico.\n3. Completar parámetros con valor, rango y acción si está fuera de rango.';
   const ya=Object.keys(a.S().poev).find(c=>(a.S().poev[c]||{}).idc===doc.idc);if(ya)continue;
   const code=await a.crearDoc(d.codigo,doc);if(!code)throw new Error(d.codigo);a.EVT('doc_nuevo',{codigo:code,...doc})}
  const U=[...new Set([...saltar].map(i=>usa.get(i)).filter(Boolean))];
  const items={...procs(),[id]:{nombre:W.nombre.trim(),desc:W.desc.trim(),etapa:wEtapa(),productos:W.productos.slice(),creado:a.today(),resp:a.yo(),...(U.length?{usa:U}:{})}};
  if(!await a.write('config/procesos',{items}))throw new Error('proceso');
  a.toast(`Proceso ingresado: ${C.length-saltar.size} documento${C.length-saltar.size===1?'':'s'} en borrador`+(saltar.size?` y ${saltar.size} que ya existía${saltar.size===1?'':'n'} (queda${saltar.size===1?'':'n'} en la lista del proceso)`:''));W=null;location.hash='puesta-'+encodeURIComponent(id);
 }catch(e){fin();a.toast('No se pudo completar ('+(e.message||e)+'). Lo creado hasta ahora quedó guardado: si vuelves a intentarlo, no se duplica.')}
}
/* un identificador por cuadro abierto: un doble clic o un reintento en el mismo cuadro crean un solo borrador */
const DLG={idc:''};
function addDocToProc(id){
 const a=A(),pr=procs()[id];DLG.idc=a.rid()+a.rid();
 a.modal('Agregar documento al proceso',`<label for="pdt">Tipo</label><select id="pdt">${a.TIPOS.map(([c,n])=>`<option value="${c}">${esc(n)}</option>`).join('')}</select><label for="pdn">Título</label><input id="pdn" placeholder="${esc(pr.nombre)}: …"><p class="row"><button class="p" data-pa="adddoc-ok" data-id="${esc(id)}">Crear borrador</button></p>`);
}
async function addDocOk(id){const a=A(),pr=procs()[id],t=a.val('pdn'),tp=a.val('pdt');if(!t){a.toast('Escribe el título');return}
 const doc=a.blankDoc(pr.etapa,tp);Object.assign(doc,{titulo:t,productos:pr.productos||[],nuevaLinea:true,proceso:id,actualizado:a.today(),idc:DLG.idc});
 const C=a.parecidosA(doc);if(C.length){const r=await a.avisoParecidos(doc,C);if(r!=='otro'){if(r==='existente')a.closeModal();return}}
 const code=await a.crearDoc(a.nextCode(pr.etapa,tp),doc);
 if(code){a.closeModal();a.toast('Creado '+code);a.EVT('doc_nuevo',{codigo:code,...doc})}}

/* ---------- duplicar documento como base ---------- */
function duplicar(code){const a=A(),p=a.S().poev[code];DLG.idc=a.rid()+a.rid();
 a.modal('Duplicar '+code+' como base',`<p class="sm mut">Crea un borrador nuevo con la misma estructura y contenido, para estandarizar un proceso parecido. Revisa y ajusta todo antes de aprobarlo.</p>
 <label for="dt">Título del documento nuevo</label><input id="dt" value="${esc(p.titulo)} (copia)"><label for="de">Etapa</label><select id="de">${a.etapas().map(e=>`<option value="${esc(e.id)}" ${e.id===p.etapa?'selected':''}>${esc(e.id+' · '+e.nombre)}</option>`).join('')}</select>
 <label class="ck"><input type="checkbox" id="dfo" checked> Copiar también las fotos</label><label class="ck"><input type="checkbox" id="dpa" checked> Copiar parámetros y valores (quedan marcados para validar)</label>
 <p class="row"><button class="p" data-pa="dup-ok" data-c="${esc(code)}">Crear borrador</button></p>`)}
async function dupOk(code){
 const a=A(),src=structuredClone(a.S().poev[code]),t=a.val('dt'),et=a.val('de');if(!t){a.toast('Escribe el título');return}
 const tp=a.tipoDe(src),nc=a.nextCode(et,tp),base=a.blankDoc(et,tp),fo=$('#dfo').checked,pa=$('#dpa').checked;
 const d={...src,titulo:t,etapa:et,version:0,estado:'Borrador',firmas:base.firmas,actualizado:a.today(),cambios:[{v:0,fecha:a.today(),desc:`Creado a partir de ${code} v${src.version||0}`,resp:a.yo()}]};
 delete d.fechaAprob;delete d.revisiones;delete d.asignado;delete d.plazo;delete d.envioRevision;delete d.aprobacion;delete d.vigente;if(!fo){(d.pasos||[]).forEach(s=>s.foto='');(d.anexos||[]).forEach(x=>x.foto='');d.diagrama=''}
 if(!pa){d.parametros=[];d.pq=[]}else d.parametros=(d.parametros||[]).map(r=>({...r,origen:''}));
 d.pendientes=[`Copiado desde ${code}: confirmar que cada paso, parámetro y foto aplica a este documento.`,src.pendientes||''].filter(Boolean).join('\n');
 delete d.vigente;d.idc=DLG.idc;const c2=await a.crearDoc(nc,d); // copia pedida a propósito: sin aviso de parecidos; el identificador del cuadro hace que un doble clic cree un solo borrador
 if(c2){a.closeModal();a.toast('Borrador '+c2+' creado');a.EVT('doc_nuevo',{codigo:c2,...d});location.hash='poev-'+c2.toLowerCase()}}

/* ================= empresa y formato ================= */
let LOGO=null;
function vEmpresa(dentro){
 const enAjustes=dentro===true,a=A(),E=a.EMP(),ro=a.isAdmin?'':'disabled',lg=LOGO!=null?LOGO:E.logo;
 const f=(k,l,ph)=>`<label for="e_${k}">${esc(l)}</label><input id="e_${k}" value="${esc(E[k])}" placeholder="${esc(ph||'')}" ${ro}>`;
 const pair=(n,c,l,ph)=>`<fieldset><legend>${esc(l)}</legend><div class="row" style="flex-wrap:nowrap"><div style="flex:1">${f(n,'Nombre',ph)}</div><div style="flex:1">${f(c,'Cargo')}</div></div></fieldset>`;
 return `${enAjustes?'':'<p class="sm"><a href="#ajustes">← Configuración</a></p><h1>Empresa y formato</h1>'}<p class="mut">Estos datos salen en el encabezado de todos los documentos, en las fichas de estación y en el Word. Los firmantes se proponen solos en cada documento nuevo.</p>
 <div class="emp"><div><fieldset><legend>Identidad</legend>${f('nombre','Razón social o nombre de la empresa')}${f('planta',T('area'),T('area.def'))}
 <label>Logo</label><div class="lgbox">${lg?`<img src="${a.img(lg)}" alt="Logo actual">`:'<span class="nl">SIN LOGO</span>'}</div>${a.isAdmin&&a.assets?`<div class="row" style="margin-top:8px"><button class="sm" data-pa="logo">${lg?'Cambiar logo':'Subir logo'}</button>${lg?'<button class="x sm" data-pa="logo-del">Quitar</button>':''}</div><p class="sm mut">PNG o JPG con fondo blanco o transparente. Se ajusta solo.</p>`:''}
 ${f('pie','Nota al pie de cada página','Copia impresa no controlada…')}</fieldset>${region(E,ro)}</div>
 <div>${pair('elabN','elabC','Elabora (por defecto)','Vacío = la persona que crea el documento')}${pair('revN','revC','Revisa (calidad / supervisión)')}${pair('aprobN','aprobC','Aprueba (personal autorizado)')}</div></div>
 ${a.isAdmin?'<p><button class="p" data-pa="emp-ok">Guardar datos de la empresa</button></p>':'<p class="mut">Solo el supervisor puede cambiar estos datos.</p>'}
 <section><h2>Vista previa del encabezado</h2><div class="sheet" style="padding:12px;border-radius:8px">${docHead({codigo:'POEV-PRO-001',titulo:'Carga de materia prima en la mezcladora',tipo:'POEV',version:1,estado:'Aprobado',actualizado:a.today(),firmas:{aprobo:{f:a.today()}}},srcLive)}</div></section>`;
}
async function pickLogo(){const a=A(),i=document.createElement('input');i.type='file';i.accept='image/*';i.onchange=async()=>{const file=i.files[0];if(!file)return;
 try{const bmp=await createImageBitmap(file),k=Math.min(1,600/Math.max(bmp.width,bmp.height)),c=document.createElement('canvas');c.width=Math.round(bmp.width*k);c.height=Math.round(bmp.height*k);c.getContext('2d').drawImage(bmp,0,0,c.width,c.height);
  const blob=await new Promise(r=>c.toBlob(r,'image/png'));const r=await a.assets.upload(blob);LOGO=r.id;a.render();a.toast('Logo listo: toca «Guardar datos de la empresa»')}catch(e){a.toast('No se pudo subir el logo: '+(e.message||e))}};i.click()}
/* región: país, zona horaria, idioma de fechas e identificador fiscal. Vacío = lo habitual del país */
function region(E,ro){
 const R=window.Region,r=R.region(E),pais=E.pais||'',P=R.PAISES[r.pais]||{};
 const zonas=(()=>{try{return Intl.supportedValuesOf('timeZone')}catch(e){return [...new Set(Object.values(R.PAISES).map(x=>x.zona))]}})();
 return `<fieldset><legend>Región</legend><p class="sm mut">Define el «hoy» de los vencimientos y plazos, y cómo se escriben las fechas en pantallas y documentos.</p>
 <label for="e_pais">País</label><select id="e_pais" ${ro}><option value="">Chile (por defecto)</option>${Object.entries(R.PAISES).filter(([k])=>k!=='CL').map(([k,x])=>`<option value="${k}" ${pais===k?'selected':''}>${esc(x.nombre)}</option>`).join('')}${pais==='CL'?'<option value="CL" selected>Chile</option>':''}</select>
 <label for="e_zona">Zona horaria</label><input id="e_zona" list="e_zonas" value="${esc(E.zona||'')}" placeholder="${esc(P.zona||r.zona)} (la del país)" ${ro}><datalist id="e_zonas">${zonas.map(z=>`<option value="${esc(z)}">`).join('')}</datalist>
 <label for="e_idioma">Idioma de fechas y orden alfabético</label><input id="e_idioma" value="${esc(E.idioma||'')}" placeholder="${esc(P.idioma||r.idioma)} (el del país)" ${ro}>
 <label for="e_idFiscal">Nombre del identificador fiscal</label><input id="e_idFiscal" value="${esc(E.idFiscal||'')}" placeholder="${esc(P.idFiscal||r.idFiscal)}" ${ro}>
 <label for="e_rut">${esc(r.idFiscal)} de la organización</label><input id="e_rut" value="${esc(E.rut||'')}" ${ro}></fieldset>`;
}
async function empOk(){const a=A(),d={...(a.S().config.empresa||{})};['nombre','planta','pie','elabN','elabC','revN','revC','aprobN','aprobC','pais','zona','idioma','idFiscal','rut'].forEach(k=>d[k]=a.val('e_'+k));
 const R=window.Region;if(d.zona&&!R.zonaOk(d.zona)){a.toast('La zona horaria no es válida. Elige una de la lista (por ejemplo, America/Lima).');return}
 if(d.idioma&&!R.idiomaOk(d.idioma)){a.toast('El idioma no es válido. Usa un código como es-PE o en-US.');return}if(LOGO!=null)d.logo=LOGO;if(!d.nombre){a.toast('Escribe el nombre de la empresa');return}
 if(await a.write('config/empresa',d)){LOGO=null;a.toast('Datos de la empresa guardados')}}

/* ================= eventos ================= */
document.addEventListener('click',e=>{const b=e.target.closest('[data-pa]');if(!b)return;const k=b.dataset.pa,a=A();
 const M={wcancel:()=>{if(!W)return;const o=W.origen||'#puesta';W=null;if(!window.NAVEG?.deshacer(o))location.hash=o},wnext:()=>{if(!wErr()){W.step++;a.render();scrollTo(0,0)}},wprev:()=>{W.step--;a.render()},wcreate:wCreate,
  wadd:()=>{W.docs.push({tipo:a.val('wnt')||'POEV',k:'x',t:'',on:true,ed:true,tit:''});a.render();const l=document.querySelectorAll('[data-wt]');l[l.length-1]?.focus()},wdel:()=>{W.docs.splice(+b.dataset.i,1);a.render()},
  adddoc:()=>addDocToProc(b.dataset.id),'adddoc-ok':()=>addDocOk(b.dataset.id),fichas:()=>fichas(docsOf(b.dataset.id).map(p=>p.codigo)),
  'dup-ok':()=>dupOk(b.dataset.c),logo:pickLogo,'logo-del':()=>{LOGO='';a.render()},'emp-ok':empOk,
  lote:()=>fichas([...document.querySelectorAll('#list a.drow')].map(x=>x.getAttribute('href').slice(6).toUpperCase()))};
 if(M[k]){e.preventDefault();M[k]()}});
function wField(t){if(!W)return false;if(t.dataset.w){const k=t.dataset.w;W[k]=t.type==='checkbox'?t.checked:k==='nueva'?t.value==='1':t.value;if(k==='nueva')W.nAuto=false;return k}
 if(t.dataset.wq){const s=new Set(W.productos);t.checked?s.add(t.dataset.wq):s.delete(t.dataset.wq);W.productos=[...s];return'q'}
 if(t.dataset.wd!=null){W.docs[+t.dataset.wd].on=t.checked;return'd'}
 if(t.dataset.wt!=null){const d=W.docs[+t.dataset.wt];d.tit=t.value;d.ed=true;return't'}return false}
document.addEventListener('input',e=>{const k=wField(e.target);if(!k)return;const er=$('#werr'),nb=$('[data-pa=wnext]'),m=wErr();if(er)er.textContent=m;if(nb)nb.disabled=!!m});
document.addEventListener('change',e=>{const k=wField(e.target);if(k&&['nueva','etapa','d'].includes(k))A().render()});

/* después de cada pantalla: QR, lote de fichas, título */
const prevAfter=window.XAFTER;
window.XAFTER=function(r,m){
 if(prevAfter)prevAfter(r,m);
 if(r.startsWith('entrenar-')){document.title='Capacitación · '+r.slice(9).toUpperCase();const i=m.querySelector('.intro');if(i)i.remove();return}
 if(r==='puesta'||r.startsWith('puesta-'))document.title=(r==='puesta'?'Puesta en marcha':'Proceso nuevo')+' · Kairoth';
 if(r==='nuevo-proceso')document.title='Nuevo proceso · Kairoth';
 if(r==='empresa')document.title='Empresa · Kairoth';
 fillQR(m);
};
window.PRO={docPDF,fichas,ficha,paper,duplicar,fichaSheet,qrSVG};
window.XV={...(window.XV||{}),entrenar:vEntrenar,puesta:vProcesos,puesta1:vProceso,'nuevo-proceso':vNuevo,empresa:vEmpresa};
})();
