/* Una ficha de pedido ficticia, con lo que trae un Excel real: estilos propios, celdas vacías con borde, fórmulas y orden de cálculo */
const JSZip = require('../public/vendor/jszip-3.10.1.min.js');
const T = (r, s, t) => `<c r="${r}" s="${s}" t="inlineStr"><is><t>${t}</t></is></c>`;
const fila = (n, area, desc, cant, um) => `<row r="${n}" ht="13">${T('B' + n, 2, area)}${T('D' + n, 2, desc)}${cant}${um}</row>`;
exports.ficha = async () => {
  const z = new JSZip(), hoja = `<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols><col min="4" max="4" width="40"/></cols><sheetData>`
    + `<row r="1">${T('D1', 1, 'N° TINAS')}</row><row r="2">${T('F2', 1, 'LITROS')}</row>`
    + `<row r="3">${T('B3', 1, 'SEMANA')}<c r="C3" s="1"><v>99</v></c>${T('D3', 1, 'Total de Tinas')}<c r="E3" s="1"><v>50</v></c><c r="F3" s="1"><f>E3*10000</f><v>500000</v></c></row>`
    + `<row r="5">${T('B5', 1, 'AREA')}${T('D5', 1, 'DESCRIPCIÓN')}${T('E5', 1, 'Cantidad')}${T('F5', 1, 'U.M.')}</row>`
    + fila(6, 'ASEO', '900 GUANTES', '<c r="E6" s="3"/>', '<c r="F6" s="2"/>')
    + fila(7, 'QUESERIA', '101CULTIVO B', '<c r="E7" s="3"><v>77</v></c>', T('F7', 2, 'UND'))
    + fila(8, 'QUESERIA', '200 SAL DE CALCIO', '<c r="E8" s="3"><f t="shared" ref="E8:E9" si="0">E3*2</f><v>100</v></c>', T('F8', 2, 'KG'))
    + fila(9, 'QUESERIA', '555 YA NO SE USA', '<c r="E9" s="3"><f t="shared" si="0"/><v>5</v></c>', T('F9', 2, 'KG'))
    + fila(10, 'QUESERIA', '400CUAJO', '<c r="E10" s="3"><v>1</v></c>', T('F10', 2, 'BIDON'))
    + fila(11, 'RICOTTA', '200 SAL DE CALCIO', '', T('F11', 2, 'KG'))
    + '</sheetData></worksheet>';
  const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', X = '<?xml version="1.0" encoding="UTF-8"?>';
  z.file('[Content_Types].xml', `${X}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/xl/calcChain.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.calcChain+xml"/></Types>`);
  z.file('_rels/.rels', `${X}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
  z.file('xl/workbook.xml', `${X}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${R}"><sheets><sheet name="semanal" sheetId="1" r:id="rId1"/></sheets></workbook>`);
  z.file('xl/_rels/workbook.xml.rels', `${X}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${R}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${R}/styles" Target="styles.xml"/><Relationship Id="rId3" Type="${R}/calcChain" Target="calcChain.xml"/></Relationships>`);
  z.file('xl/styles.xml', `${X}<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="10"/></font><font><b/><sz val="12"/></font></fonts><fills count="1"><fill><patternFill patternType="none"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="4"><xf numFmtId="0" fontId="0"/><xf numFmtId="0" fontId="1"/><xf numFmtId="0" fontId="0"/><xf numFmtId="3" fontId="1" applyNumberFormat="1"><alignment horizontal="right"/></xf></cellXfs></styleSheet>`);
  z.file('xl/calcChain.xml', `${X}<calcChain xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><c r="F3" i="1"/><c r="E8"/><c r="E9"/></calcChain>`);
  z.file('xl/worksheets/sheet1.xml', hoja);
  return z.generateAsync({ type: 'nodebuffer' });
};
