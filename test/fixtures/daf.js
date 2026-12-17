// Muestra sintética basada en los criterios del encargo. No es el Word municipal original.
const Zip = require('../../public/vendor/jszip-3.10.1.min.js');
const titulos = ['Compra Ágil','Convenio Marco','Menor a 3 UTM','Licitación < 100 UTM','Licitación > 100 UTM','Trato Directo'];
const pasosAgil = ['Solicitud de Pedido','Publicación y Selección de Proveedor','Orden de Compra','Recepción','Decreto de Pago','Egreso'];
const escape = s => String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const p = s => '<w:p><w:r><w:t>'+escape(s)+'</w:t></w:r></w:p>';
const tr = f => '<w:tr>'+f.map(c=>'<w:tc>'+p(c)+'</w:tc>').join('')+'</w:tr>';
async function crearDAF() {
  const zip=new Zip();
  const contenido=titulos.map((t,i)=>p('Procedimiento: '+t)+p('Plazo total: '+(i ? '4' : '25')+' días hábiles')+
    p('B. Procedimiento paso a paso')+'<w:tbl>'+
    tr(['Paso','Función y Actividad','Tipo de Actuación','Nombre Índice Documental','Unidad Responsable','Plazo','Dato Sensible','Interoperabilidad/Plataforma'])+
    (i ? ['Recepción','Cierre'] : pasosAgil).map((a,j)=>tr([j+1,a,'Gestión','Documento '+(j+1),
      j%2?'Dirección de Administración':'Unidad Solicitante',(i?2:[3,5,3,5,4,3][j])+' días hábiles','No',j%2?'Mercado Público':'SGD'])).join('')+
    '</w:tbl>').join('');
  zip.file('word/document.xml','<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'+contenido+'</w:body></w:document>');
  return zip.generateAsync({type:'nodebuffer'});
}
module.exports={crearDAF,titulos,pasosAgil};
