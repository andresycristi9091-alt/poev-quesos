const PDFDocument = require('pdfkit');
const { Document, Packer, Paragraph, Table, TableCell, TableRow, ImageRun, HeadingLevel, TextRun,
  Header, Footer, PageNumber,WidthType } = require('docx');
const { sipoc,raci } = require('../../public/salidas-modelo');
const { indicadores } = require('./interpretar');
const { PENDIENTE } = require('./modelo');

const NIVELES = { dias_habiles:'días hábiles',dias:'días',horas:'horas',minutos:'minutos' };
const Region = require('../../public/region');
// fecha impresa con el idioma y la zona horaria de la organización (sin región, los de Chile)
const fecha = (x,region) => x ? Region.fecha(x,null,region||Region.region({})) : PENDIENTE;
const disponible = x => x===null||x===undefined||x===''?PENDIENTE:String(x);
const numeroPlazo = x => x?.valor!==null && x?.valor!==undefined ? x.valor+' '+(NIVELES[x.unidad]||PENDIENTE) : PENDIENTE;
const TITULOS = {FP:'Ficha de procedimiento',POE:'Procedimiento operacional estándar',POEV:'Procedimiento estándar operacional visual',
  IT:'Instrucción de trabajo',CK:'Checklist',MAQ:'Manual de operación de maquinaria',FT:'Ficha técnica',LYM:'Limpieza y mantención'};
/* etiquetas: metadatos del paquete del rubro (paquetes/*.json); «Código CPAT» o «Límite crítico» ya no viven en el código */
function dto(row,empresa,firmas,plantilla,region,etiquetas={}) {
  const m=row.modelo,p=m.proceso,ind=indicadores(m);
  const titulo=plantilla?.nombre||TITULOS[row.tipo]||'Procedimiento';
  const campos = {
    objetivo:['Objetivo',disponible(p.objetivo)],alcance:['Alcance',disponible(p.alcance)],
    descripcion:['Descripción',disponible(p.descripcion)],normativa:['Normativa',p.normativa.join('\n')||PENDIENTE],
    entradas:['Entradas',p.entradas.join('\n')||PENDIENTE],salidas:['Salidas',p.salidas.join('\n')||PENDIENTE],
    responsable:['Unidad responsable',disponible(p.unidad_responsable)],acceso:['Nivel de acceso',disponible(p.nivel_acceso)],
    disposicion_final:['Disposición final',disponible(p.disposicion_final)],
    plazo:['Plazo total declarado',numeroPlazo(p.plazo_total)+(ind.discrepancia?` · La suma de pasos es ${ind.discrepancia.calculado} ${NIVELES[ind.discrepancia.unidad]}.`:'')],
    epp:['Seguridad y EPP',disponible(p.metadatos_rubro.epp)],parametros:['Parámetros',disponible(p.metadatos_rubro.parametros)]
  };
  const secciones=(plantilla?.secciones||['objetivo','alcance','descripcion','normativa','responsable','plazo']).map(s=>campos[s]||[etiquetas[s]||s,disponible(p.metadatos_rubro[s])]);
  const pasos=m.pasos.map(x=>({
    encabezado:(row.tipo==='CK'?'☐ ':'')+x.n+'. '+x.actividad,
    detalle:[x.descripcion && x.descripcion!==PENDIENTE?x.descripcion:'',
      'Responsable · '+disponible(x.responsable),'Registro · '+disponible(x.documento_registro),
      'Plazo · '+numeroPlazo(x.plazo),'Plataforma · '+disponible(x.sistema_plataforma),
      ...(x.controles.length?['Controles · '+x.controles.join(', ')]:[]),...(x.riesgos.length?['Riesgos · '+x.riesgos.join(', ')]:[])].filter(Boolean),
    id:x.id
  }));
  return { titulo, nombre:p.nombre, codigo:row.codigo, version:row.version,estado:row.estado, empresa,
    fecha:fecha(firmas?.fecha||row.actualizada,region),firmas:firmas||{},secciones,pasos,sipoc:sipoc(m),raci:raci(m) };
}
const firma = d => ['elaboro','valido','reviso','aprobo'].map(k=>[({elaboro:'Elaboró',valido:'Validó',reviso:'Revisó',aprobo:'Aprobó'})[k],disponible(d.firmas[k])]);
const etiqueta = d => `${d.codigo}   ·   v${d.version}   ·   ${d.estado}   ·   ${d.fecha}`;
function pdf(d,fotos) {
  return new Promise((resolve,reject)=>{
    const doc=new PDFDocument({size:'A4',margin:53,bufferPages:true,info:{Title:d.nombre,Author:d.empresa}});
    const chunks=[];
    doc.on('data',x=>chunks.push(x));doc.on('end',()=>resolve(Buffer.concat(chunks)));doc.on('error',reject);
    doc.fontSize(12).fillColor('#315978').text(d.titulo);doc.moveDown(.4);
    doc.fontSize(21).fillColor('#14283b').text(d.nombre);doc.moveDown(.6);
    doc.fontSize(10).text(etiqueta(d));doc.moveDown(.4);
    for (const [k,v] of firma(d)) doc.text(k+' · '+v);
    for (const [k,v] of d.secciones) {doc.moveDown(.7).fontSize(13).text(k);doc.fontSize(10).text(v);}
    doc.moveDown().fontSize(14).text('Procedimiento paso a paso');
    for (const p of d.pasos) {
      doc.moveDown(.7).fontSize(11).text(p.encabezado.replace('☐','[ ]'));
      for (const v of p.detalle) doc.fontSize(10).text(v);
      if (fotos[p.id]) { if (doc.y>600)doc.addPage();try{doc.image(fotos[p.id],{fit:[300,168]});}catch{} }
    }
    for (const [k,v] of Object.entries(d.sipoc)) {doc.moveDown(.5).fontSize(11).text(k.toUpperCase());doc.fontSize(10).text(v);}
    doc.moveDown().fontSize(13).text('Matriz RACI');
    for (const x of d.raci) doc.fontSize(9).text(`${x.actividad} · R ${x.responsable} · A ${x.aprueba} · C ${x.consultado} · I ${x.informado}`);
    const pages=doc.bufferedPageRange();
    for (let i=0;i<pages.count;i++) {
      doc.switchToPage(i);
      doc.fontSize(9).fillColor('#315978').text(d.empresa,53,27,{width:488,lineBreak:false});
      doc.text(etiqueta(d),53,806,{width:430,lineBreak:false});
      doc.text(String(i+1)+' / '+pages.count,493,806,{width:50,align:'right',lineBreak:false});
    }
    doc.end();
  });
}
const par = (text,heading) => new Paragraph({text, heading});
const tabla = filas => new Table({width:{size:100,type:WidthType.PERCENTAGE},
  rows:filas.map((fila,i)=>new TableRow({tableHeader:i===0,children:fila.map(text=>new TableCell({children:[par(String(text))]}))}))});
function word(d,fotos) {
  const hijos=[par(d.titulo),par(d.nombre,HeadingLevel.TITLE),par(etiqueta(d)),
    tabla([['Control','Responsable'],...firma(d)])];
  for (const [k,v] of d.secciones) hijos.push(par(k,HeadingLevel.HEADING_1),...v.split('\n').map(x=>par(x)));
  hijos.push(par('Procedimiento paso a paso',HeadingLevel.HEADING_1));
  for (const p of d.pasos) {
    hijos.push(par(p.encabezado,HeadingLevel.HEADING_2),...p.detalle.map(x=>par(x)));
    if (fotos[p.id]) {
      const x=fotos[p.id];
      hijos.push(new Paragraph({children:[new ImageRun({
        type:x[0]===0x89?'png':'jpg',data:x,transformation:{width:330,height:185}
      })]}));
    }
  }
  hijos.push(par('SIPOC',HeadingLevel.HEADING_1),tabla([['Elemento','Descripción'],...Object.entries(d.sipoc)]),
    par('Matriz RACI',HeadingLevel.HEADING_1),tabla([['Paso','R','A','C','I'],...d.raci.map(x=>[x.actividad,x.responsable,x.aprueba,x.consultado,x.informado])]));
  return Packer.toBuffer(new Document({title:d.nombre,creator:d.empresa,sections:[{
    headers:{default:new Header({children:[par(d.empresa+' · '+etiqueta(d))]})},
    footers:{default:new Footer({children:[new Paragraph({children:[new TextRun('Página '),new TextRun({children:[PageNumber.CURRENT]})]})]})},
    children:hijos
  }]}));
}
module.exports={dto,pdf,word};
