(function(root,factory){
  const salidas=factory(typeof module==='object' && module.exports?require('./bpmn'):root.Bpmn);
  if (typeof module==='object' && module.exports) module.exports=salidas;
  else root.SalidasModelo=salidas;
})(typeof window==='object'?window:globalThis,Bpmn=>{
  const P='[PENDIENTE DE VALIDACIÓN]';
  const nombre=x=>String(x ?? '').trim() || P;
  const tipos={inicio:'start',tarea:'task',decision:'gw',subproceso:'sub',espera:'timer',fin:'end'};
  function grafico(m) {
    const nodos=m.pasos.map(x=>({ ...x, id:'Paso_'+x.id,siguiente:x.siguiente.map(id=>'Paso_'+id) }));
    const edges=nodos.flatMap(x=>x.siguiente.map(y=>({de:x.id,a:y,nombre:x.condiciones?.[y.slice(5)] || (x.siguiente.length===1 ? x.condicion : null)})));
    if (!nodos.length) return { nodos,edges:[] };
    if (!nodos.some(x=>x.tipo==='inicio')) {
      const primero=nodos[0];
      nodos.unshift({id:'Inicio',actividad:'Inicio',responsable:primero.responsable,tipo:'inicio'});
      const raices=nodos.filter(x=>x.id!=='Inicio' && !edges.some(e=>e.a===x.id));
      for (const x of raices.length?raices:[primero]) edges.unshift({de:'Inicio',a:x.id});
    }
    if (!nodos.some(x=>x.tipo==='fin')) {
      const ultimos=nodos.filter(x=>x.id!=='Inicio' && !edges.some(e=>e.de===x.id));
      if (ultimos.length) {
        nodos.push({id:'Fin',actividad:'Fin',responsable:ultimos.at(-1).responsable,tipo:'fin'});
        for (const x of ultimos) edges.push({de:x.id,a:'Fin'});
      }
    }
    return {nodos,edges:edges.map((x,i)=>({...x,id:'Flujo_'+(i+1)}))};
  }
  const d = (x,defecto,min,max) => typeof x==='number' && Number.isFinite(x) && x>=min && x<=max ? x : defecto;
  function bpmn(m) {
    const {nodos,edges}=grafico(m);
    const lanes=[...new Set(nodos.map(x=>nombre(x.responsable)))].map((label,i)=>({label,id:'Carril_'+(i+1),y:70+i*120}));
    if (!lanes.length) lanes.push({label:P,id:'Carril_1',y:70});
    const mapa=new Map();
    const layout=m.proceso.metadatos_rubro?.bpmn_layout || {};
    for (const [i,x] of nodos.entries()) {
      const lane=lanes.find(l=>l.label===nombre(x.responsable));
      const evento=['inicio','fin','espera'].includes(x.tipo),decision=x.tipo==='decision';
      const w=evento?36:decision?50:154,h=evento?36:decision?50:68;
      const guardado=layout[x.id];
      mapa.set(x.id,{x:d(guardado?.x,125+i*192,110,50000),y:d(guardado?.y,lane.y+(120-h)/2,lane.y,lane.y+120-h),w,h});
    }
    const w=Math.max(340,...[...mapa.values()].map(x=>x.x+x.w+35));
    const puntos=e=>{
      const a=mapa.get(e.de),b=mapa.get(e.a);
      const hx=a.x+a.w,hy=a.y+a.h/2,ex=b.x,ey=b.y+b.h/2;
      const mid=(hx+ex)/2;
      return ex<=hx?[[hx,hy],[hx+12,hy],[hx+12,hy+43],[ex-12,hy+43],[ex-12,ey],[ex,ey]]
        : hy===ey?[[hx,hy],[ex,ey]]:[[hx,hy],[mid,hy],[mid,ey],[ex,ey]];
    };
    // un carril por responsable, escrito por el escritor BPMN único (public/bpmn.js)
    return Bpmn.xml({nombre:m.proceso.nombre,piscinas:[{id:'Piscina',nombre:m.proceso.nombre,proceso:{id:'Proceso',nombre:m.proceso.nombre},
      bounds:[50,70,w,120*lanes.length],
      carriles:lanes.map(l=>({id:l.id,nombre:l.label,bounds:[80,l.y,w-30,120],nodos:nodos.filter(x=>nombre(x.responsable)===l.label).map(x=>x.id)})),
      nodos:nodos.map(x=>{const g=mapa.get(x.id);return {id:x.id,tipo:tipos[x.tipo]||'task',nombre:x.actividad,
        documentacion:x.descripcion && x.descripcion!==P?x.descripcion:'',bounds:[g.x,g.y,g.w,g.h]};}),
      flujos:edges.map(e=>({id:e.id,de:e.de,a:e.a,nombre:e.nombre,puntos:puntos(e)}))}]});
  }
  const sinMarcas=x=>String(x??'').replace(/[\r\n]/g,' ').replace(/["<>|&#]/g,c=>'#'+c.charCodeAt(0)+';');
  function mermaid(m) {
    const {nodos,edges}=grafico(m);
    const n=nodos.map(x=>`${x.id}${x.tipo==='decision'?'{':x.tipo==='inicio'||x.tipo==='fin'?'([':'['}"${sinMarcas(x.actividad)}"${x.tipo==='decision'?'}':x.tipo==='inicio'||x.tipo==='fin'?'])':']'}`);
    return ['flowchart TD',...n,...edges.map(e=>`${e.de} -->${e.nombre?`|"${sinMarcas(e.nombre)}"|`:''} ${e.a}`)].join('\n');
  }
  function sipoc(m) {
    const p=m.proceso, s=p.metadatos_rubro.sipoc || {};
    const lista=x=>Array.isArray(x)&&x.length?x.join('\n'):P;
    return {
      proveedores:s.proveedores || P, entradas:s.entradas || lista(p.entradas),
      proceso:s.proceso || lista(m.pasos.map(x=>x.actividad)), salidas:s.salidas || lista(p.salidas), clientes:s.clientes || P
    };
  }
  function raci(m) {
    const ajustes=m.proceso.metadatos_rubro.raci || {};
    return m.pasos.map(p=>({id:p.id,actividad:p.actividad,responsable:p.responsable,aprueba:m.proceso.dueno,
      consultado:P,informado:P,...(['responsable','aprueba','consultado','informado'].reduce((o,k)=>{
        if (typeof ajustes[p.id]?.[k]==='string' && ajustes[p.id][k]) o[k]=ajustes[p.id][k];return o;
      },{}))}));
  }
  return {bpmn,mermaid,sipoc,raci};
});
