/* Escritor BPMN 2.0 único de Kairoth. Lo usan los diagramas de los documentos (public/flujos.js, que calcula su propio
   trazado de izquierda a derecha) y los procesos importados (public/salidas-modelo.js, con un carril por responsable).
   Cada uno dibuja su escena; este módulo la escribe como XML, así lo que exige BPMN (y lo que necesitan Bizagi, Camunda o
   bpmn.io para abrirlo) se corrige en un solo lugar.

   Escena: {
     nombre, documentacion?,
     piscinas: [{ id, nombre, proceso: { id, nombre, documentacion? }, bounds: [x,y,w,h],
       carriles?: [{ id, nombre, bounds, nodos: [id…] }],
       nodos: [{ id, tipo: start|end|task|gw|timer|sub, nombre, documentacion?, bounds, etiqueta?: bounds,
                 color?: [fondo, borde], expandido?: false }],
       flujos: [{ id, de, a, nombre?, puntos: [[x,y]…], etiqueta?: bounds, color? }],
       notas?: [{ id, texto, bounds, asociacion: { id, de, puntos } }] }]
   } */
(function (root, factory) {
  const B = factory();
  if (typeof module === 'object' && module.exports) module.exports = B; else root.Bpmn = B;
})(typeof window === 'object' ? window : globalThis, () => {
  const xe = s => String(s ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const TAG = { start: 'startEvent', end: 'endEvent', timer: 'intermediateCatchEvent', gw: 'exclusiveGateway', task: 'task', sub: 'subProcess' };
  const R = v => Math.round(v);
  const bounds = b => `<dc:Bounds x="${R(b[0])}" y="${R(b[1])}" width="${R(b[2])}" height="${R(b[3])}"/>`;
  const wps = pts => pts.map(p => `<di:waypoint x="${R(p[0])}" y="${R(p[1])}"/>`).join('');
  const color = c => c ? ` color:background-color="${c[0]}" color:border-color="${c[1]}"` : '';

  function elemento(n, flujos) {
    const tag = TAG[n.tipo] || 'task';
    const io = flujos.filter(e => e.a === n.id).map(e => `<bpmn:incoming>${e.id}</bpmn:incoming>`).join('')
      + flujos.filter(e => e.de === n.id).map(e => `<bpmn:outgoing>${e.id}</bpmn:outgoing>`).join('');
    const doc = n.documentacion ? `<bpmn:documentation>${xe(n.documentacion)}</bpmn:documentation>` : '';
    return `    <bpmn:${tag} id="${n.id}" name="${xe(n.nombre)}">${doc}${io}${n.tipo === 'timer' ? `<bpmn:timerEventDefinition id="${n.id}_timer"/>` : ''}</bpmn:${tag}>\n`;
  }
  function proceso(p) {
    const f = p.flujos || [], pr = p.proceso;
    let x = `  <bpmn:process id="${pr.id}" name="${xe(pr.nombre)}" isExecutable="false">\n`;
    if (pr.documentacion) x += `    <bpmn:documentation>${xe(pr.documentacion)}</bpmn:documentation>\n`;
    if (p.carriles && p.carriles.length) x += `    <bpmn:laneSet id="${pr.id}_carriles">${p.carriles.map(l => `<bpmn:lane id="${l.id}" name="${xe(l.nombre)}">${l.nodos.map(id => `<bpmn:flowNodeRef>${id}</bpmn:flowNodeRef>`).join('')}</bpmn:lane>`).join('')}</bpmn:laneSet>\n`;
    x += p.nodos.map(n => elemento(n, f)).join('');
    x += f.map(e => `    <bpmn:sequenceFlow id="${e.id}"${e.nombre ? ` name="${xe(e.nombre)}"` : ''} sourceRef="${e.de}" targetRef="${e.a}"/>\n`).join('');
    x += (p.notas || []).map(t => `    <bpmn:textAnnotation id="${t.id}"><bpmn:text>${xe(t.texto)}</bpmn:text></bpmn:textAnnotation>\n    <bpmn:association id="${t.asociacion.id}" associationDirection="None" sourceRef="${t.asociacion.de}" targetRef="${t.id}"/>\n`).join('');
    return x + '  </bpmn:process>\n';
  }
  function dibujo(p) {
    let d = `      <bpmndi:BPMNShape id="${p.id}_di" bpmnElement="${p.id}" isHorizontal="true">${bounds(p.bounds)}</bpmndi:BPMNShape>\n`;
    d += (p.carriles || []).map(l => `      <bpmndi:BPMNShape id="${l.id}_di" bpmnElement="${l.id}" isHorizontal="true">${bounds(l.bounds)}</bpmndi:BPMNShape>\n`).join('');
    d += p.nodos.map(n => `      <bpmndi:BPMNShape id="${n.id}_di" bpmnElement="${n.id}"${n.tipo === 'gw' ? ' isMarkerVisible="true"' : ''}${n.tipo === 'sub' && n.expandido === false ? ' isExpanded="false"' : ''}${color(n.color)}>${bounds(n.bounds)}${n.etiqueta ? `<bpmndi:BPMNLabel>${bounds(n.etiqueta)}</bpmndi:BPMNLabel>` : ''}</bpmndi:BPMNShape>\n`).join('');
    d += (p.flujos || []).map(e => `      <bpmndi:BPMNEdge id="${e.id}_di" bpmnElement="${e.id}"${e.color ? ` color:border-color="${e.color}"` : ''}>${wps(e.puntos)}${e.etiqueta ? `<bpmndi:BPMNLabel>${bounds(e.etiqueta)}</bpmndi:BPMNLabel>` : ''}</bpmndi:BPMNEdge>\n`).join('');
    d += (p.notas || []).map(t => `      <bpmndi:BPMNShape id="${t.id}_di" bpmnElement="${t.id}">${bounds(t.bounds)}</bpmndi:BPMNShape>\n      <bpmndi:BPMNEdge id="${t.asociacion.id}_di" bpmnElement="${t.asociacion.id}">${wps(t.asociacion.puntos)}</bpmndi:BPMNEdge>\n`).join('');
    return d;
  }
  /* La escena como documento BPMN 2.0 (modelo + diagrama), listo para Bizagi, Camunda o bpmn.io */
  function xml(E) {
    const P = E.piscinas || [];
    return `<?xml version="1.0" encoding="UTF-8"?>
<bpmn:definitions xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL" xmlns:bpmndi="http://www.omg.org/spec/BPMN/20100524/DI" xmlns:dc="http://www.omg.org/spec/DD/20100524/DC" xmlns:di="http://www.omg.org/spec/DD/20100524/DI" xmlns:color="http://www.omg.org/spec/BPMN/non-normative/color/1.0" id="Definitions_1" targetNamespace="urn:kairoth:bpmn" exporter="Kairoth" exporterVersion="2">
  <bpmn:collaboration id="Collaboration_1">
${P.map(p => `    <bpmn:participant id="${p.id}" name="${xe(p.nombre)}" processRef="${p.proceso.id}"/>\n`).join('')}  </bpmn:collaboration>
${P.map(proceso).join('')}  <bpmndi:BPMNDiagram id="BPMNDiagram_1" name="${xe(E.nombre)}">
    <bpmndi:BPMNPlane id="BPMNPlane_1" bpmnElement="Collaboration_1">
${P.map(dibujo).join('')}    </bpmndi:BPMNPlane>
  </bpmndi:BPMNDiagram>
</bpmn:definitions>
`;
  }
  return { xml, xe, TAG };
});
