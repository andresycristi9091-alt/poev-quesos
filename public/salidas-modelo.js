(function(root,factory){
  const salidas=factory();
  if (typeof module==='object' && module.exports) module.exports=salidas;
  else root.SalidasModelo=salidas;
})(typeof window==='object'?window:globalThis,()=>{
  const P='[PENDIENTE DE VALIDACIÓN]';
  const xml=x=>String(x??'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
  const nombre=x=>String(x ?? '').trim() || P;
  const tags={inicio:'startEvent',tarea:'task',decision:'exclusiveGateway',subproceso:'subProcess',espera:'intermediateCatchEvent',fin:'endEvent'};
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
    const bounds=(x,y,width,height)=>`<dc:Bounds x="${x}" y="${y}" width="${width}" height="${height}"/>`;
    const lanesXml=lanes.map(l=>`<bpmn:lane id="${l.id}" name="${xml(l.label)}">${nodos.filter(x=>nombre(x.responsable)===l.label)
      .map(x=>`<bpmn:flowNodeRef>${x.id}</bpmn:flowNodeRef>`).join('')}</bpmn:lane>`).join('');
    const nodes=nodos.map(x=>{
      const tag=tags[x.tipo] || 'task';
      return `<bpmn:${tag} id="${x.id}" name="${xml(x.actividad)}">${x.descripcion && x.descripcion!==P?`<bpmn:documentation>${xml(x.descripcion)}</bpmn:documentation>`:''}${edges.filter(e=>e.a===x.id).map(e=>`<bpmn:incoming>${e.id}</bpmn:incoming>`).join('')}${edges.filter(e=>e.de===x.id).map(e=>`<bpmn:outgoing>${e.id}</bpmn:outgoing>`).join('')}${x.tipo==='espera'?'<bpmn:timerEventDefinition id="Timer_'+x.id+'"/>':''}</bpmn:${tag}>`;
    }).join('');
    const seq=edges.map(e=>`<bpmn:sequenceFlow id="${e.id}" sourceRef="${e.de}" targetRef="${e.a}"${e.nombre?` name="${xml(e.nombre)}"`:''}/>`).join('');
    const shapes=[`<bpmndi:BPMNShape id="Piscina_di" bpmnElement="Piscina" isHorizontal="true">${bounds(50,70,w,120*lanes.length)}</bpmndi:BPMNShape>`,
      ...lanes.map(l=>`<bpmndi:BPMNShape id="${l.id}_di" bpmnElement="${l.id}" isHorizontal="true">${bounds(80,l.y,w-30,120)}</bpmndi:BPMNShape>`),
      ...nodos.map(x=>{const g=mapa.get(x.id);return `<bpmndi:BPMNShape id="${x.id}_di" bpmnElement="${x.id}"${x.tipo==='decision'?' isMarkerVisible="true"':''}>${bounds(g.x,g.y,g.w,g.h)}</bpmndi:BPMNShape>`;})];
    const puntos=edges.map(e=>{
      const a=mapa.get(e.de),b=mapa.get(e.a);
      const hx=a.x+a.w,hy=a.y+a.h/2,ex=b.x,ey=b.y+b.h/2;
      const mid=(hx+ex)/2;
      const recorrido=ex<=hx?[[hx,hy],[hx+12,hy],[hx+12,hy+43],[ex-12,hy+43],[ex-12,ey],[ex,ey]]
        : hy===ey?[[hx,hy],[ex,ey]]:[[hx,hy],[mid,hy],[mid,ey],[ex,ey]];
      return `<bpmndi:BPMNEdge id="${e.id}_di" bpmnElement="${e.id}">${recorrido.map(([x,y])=>`<di:waypoint x="${x}" y="${y}"/>`).join('')}</bpmndi:BPMNEdge>`;
    });
    return `<?xml version="1.0" encoding="UTF-8"?>
<bpmn:definitions xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL" xmlns:bpmndi="http://www.omg.org/spec/BPMN/20100524/DI" xmlns:di="http://www.omg.org/spec/DD/20100524/DI" xmlns:dc="http://www.omg.org/spec/DD/20100524/DC" id="Definiciones" targetNamespace="https://www.kairoth.online/bpmn">
<bpmn:collaboration id="Colaboracion"><bpmn:participant id="Piscina" name="${xml(m.proceso.nombre)}" processRef="Proceso"/></bpmn:collaboration>
<bpmn:process id="Proceso" name="${xml(m.proceso.nombre)}" isExecutable="false"><bpmn:laneSet id="Carriles">${lanesXml}</bpmn:laneSet>${nodes}${seq}</bpmn:process>
<bpmndi:BPMNDiagram id="Diagrama"><bpmndi:BPMNPlane id="Plano" bpmnElement="Colaboracion">${shapes.join('')}${puntos.join('')}</bpmndi:BPMNPlane></bpmndi:BPMNDiagram></bpmn:definitions>`;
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
