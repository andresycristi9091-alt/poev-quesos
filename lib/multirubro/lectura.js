const path = require('node:path');
const { DOMParser } = require('@xmldom/xmldom');
const yauzl = require('yauzl');
const { parse } = require('csv-parse/sync');
const { ErrorMultirubro } = require('./catalogos');

const MAX_BLOQUES = 3000;
const MAX_FILAS = 1200;
const MAX_COLUMNAS = 80;
const MAX_XML = 12e6;
const MAX_TEXTO = 6000;
const limpiar = s => String(s ?? '').replace(/\s+/g,' ').trim().slice(0,MAX_TEXTO);
const hijos = (n,nombre) => Array.from(n?.childNodes || []).filter(c => c.nodeType === 1 && (!nombre || c.localName === nombre));
const hijo = (n,nombre) => hijos(n,nombre)[0];
const todos = (n,nombre) => Array.from(n?.getElementsByTagNameNS('*',nombre) || []);
const attr = (n,nombre) => Array.from(n?.attributes || []).find(a => a.localName === nombre)?.value || '';
function xml(bytes) {
  const texto = String(bytes ?? '');
  if (!texto || /<!DOCTYPE|<!ENTITY/i.test(texto)) throw new ErrorMultirubro(422,'El archivo contiene XML inválido.');
  return new DOMParser({ onError: level => { if (level !== 'warning') throw new Error('XML inválido'); } })
    .parseFromString(texto,'application/xml');
}
function partesZip(bytes, acepta) {
  return new Promise((resolve,reject) => {
    yauzl.fromBuffer(bytes,{ lazyEntries:true, validateEntrySizes:true },(err,zip) => {
      if (err) { reject(err); return; }
      const encontrados = new Map();
      let total = 0;
      zip.on('error',reject);
      zip.on('end',() => resolve(encontrados));
      zip.on('entry',entry => {
        if (!acepta(entry.fileName)) { zip.readEntry(); return; }
        total += entry.uncompressedSize;
        if (total > MAX_XML) { zip.close(); reject(new ErrorMultirubro(413,'El archivo expandido es demasiado grande.')); return; }
        zip.openReadStream(entry,(error,stream) => {
          if (error) { zip.close(); reject(error); return; }
          const chunks = [];
          stream.on('error',error => { zip.close(); reject(error); });
          stream.on('data',b => chunks.push(b));
          stream.on('end',() => { encontrados.set(entry.fileName,Buffer.concat(chunks).toString('utf8')); zip.readEntry(); });
        });
      });
      zip.readEntry();
    });
  });
}
const textos = (n,tag='t') => todos(n,tag).map(x=>x.textContent).join('');
const parrafo = n => limpiar(todos(n,'t').map(t => t.textContent).join(''));
function tablaWord(t) {
  const base = [];
  return hijos(t,'tr').slice(0,MAX_FILAS).map(r => {
    const out = [];
    let i = Number(attr(hijo(hijo(r,'trPr'),'gridBefore'),'val')) || 0;
    for (const c of hijos(r,'tc')) {
      if (i >= MAX_COLUMNAS) break;
      const p = hijo(c,'tcPr');
      const span = Math.min(Math.max(Number(attr(hijo(p,'gridSpan'),'val')) || 1,1),MAX_COLUMNAS-i);
      const merge = hijo(p,'vMerge');
      const v = limpiar(hijos(c,'p').map(parrafo).filter(Boolean).join('\n'));
      for (let k = 0; k < span; k++) {
        const j = i + k;
        out[j] = merge && attr(merge,'val') !== 'restart' ? v || base[j] || '' : v;
        base[j] = merge ? out[j] : '';
      }
      i += span;
    }
    return Array.from(out,v => v || '');
  });
}
async function word(bytes) {
  const zip = await partesZip(bytes,s => s === 'word/document.xml');
  const doc = xml(zip.get('word/document.xml'));
  const body = todos(doc,'body')[0];
  let paginas = 1, ordinal = 0;
  return hijos(body).flatMap(/** @returns {any[]} */ n => {
    if (n.localName === 'tbl') {
      const filas = tablaWord(n);
      return filas.length ? [{ tipo:'tabla', filas, ubicacion:'Tabla ' + (++ordinal) + ' · página aproximada ' + paginas }] : [];
    }
    if (n.localName !== 'p') return [];
    const texto = parrafo(n);
    const estilo = attr(hijo(hijo(n,'pPr'),'pStyle'),'val');
    const posicion = 'Página aproximada ' + paginas;
    paginas += todos(n,'lastRenderedPageBreak').length + todos(n,'br').filter(x => attr(x,'type') === 'page').length;
    if (!texto) return [];
    return [{ tipo: /heading|titulo|title|encabezado/i.test(estilo) ? 'titulo' :
      hijo(hijo(n,'pPr'),'numPr') ? 'lista' : 'parrafo', texto, ubicacion:posicion }];
  });
}
function colExcel(ref) {
  return (String(ref).match(/^[A-Z]+/)?.[0] || '').split('').reduce((n,c)=>n*26+c.charCodeAt(0)-64,0)-1;
}
async function excel(bytes) {
  const zip = await partesZip(bytes, n => /^xl\/(workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/[^/]+\.xml)$/.test(n));
  const libro = xml(zip.get('xl/workbook.xml'));
  const rel = xml(zip.get('xl/_rels/workbook.xml.rels'));
  const links = new Map(todos(rel,'Relationship').map(r=>[attr(r,'Id'),attr(r,'Target')]));
  const shared = zip.has('xl/sharedStrings.xml') ? todos(xml(zip.get('xl/sharedStrings.xml')),'si').map(x=>textos(x)) : [];
  return todos(libro,'sheet').slice(0,50).flatMap(sheet => {
    const target = links.get(attr(sheet,'id'));
    if (!target) return [];
    const nombre = attr(sheet,'name');
    const archivo = target.startsWith('/') ? target.slice(1) : path.posix.normalize('xl/'+target);
    if (!zip.has(archivo)) return [];
    const hoja = xml(zip.get(archivo));
    const filas = [];
    const numeros = [];
    for (const row of todos(hoja,'row').slice(0,MAX_FILAS)) {
      const fila = [];
      for (const c of hijos(row,'c')) {
        const i = colExcel(attr(c,'r'));
        if (i < 0 || i >= MAX_COLUMNAS) continue;
        const v = hijo(c,'v')?.textContent || '';
        const t = attr(c,'t');
        fila[i] = limpiar(t === 's' ? shared[Number(v)] : t === 'inlineStr' ? textos(c) : t === 'b' ? (v === '1' ? 'Sí' : 'No') : v);
      }
      if (fila.some(Boolean)) { filas.push(Array.from(fila,x=>x||'')); numeros.push(Number(attr(row,'r')) || filas.length); }
    }
    return filas.length ? [{ tipo:'tabla', filas, numeros, ubicacion:'Hoja ' + nombre }] : [];
  });
}
function csv(bytes) {
  const texto = bytes.toString('utf8').replace(/^\ufeff/,'');
  const primera = texto.split(/\r?\n/,1)[0];
  const delimitador = primera.includes(';') ? ';' : primera.includes('\t') ? '\t' : ',';
  const filas = parse(texto,{ delimiter:delimitador,bom:true,relax_column_count:true,skip_empty_lines:true,
    max_record_size:100000,to:MAX_FILAS }).map(f=>f.slice(0,MAX_COLUMNAS).map(limpiar));
  return [{ tipo:'tabla',filas,ubicacion:'Tabla CSV' }];
}
function lineasPdf(items) {
  const r = [];
  for (const x of items.filter(item=>item.str?.trim()).sort((a,b)=>b.transform[5]-a.transform[5])) {
    const y = x.transform[5], ultima = r.at(-1);
    if (ultima && Math.abs(ultima.y-y) < 3) ultima.items.push(x);
    else r.push({ y,items:[x] });
  }
  return r.map(({ items: c }) => {
    const grupos = [];
    for (const x of c.sort((a,b)=>a.transform[4]-b.transform[4])) {
      const izq = x.transform[4], previo = grupos.at(-1);
      if (previo && izq - previo.fin < 10) { previo.texto += ' '+x.str; previo.fin = izq+x.width; }
      else grupos.push({ izq, fin:izq+x.width, texto:x.str });
    }
    return grupos;
  });
}
async function pdf(bytes) {
  const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const loading = getDocument(/** @type {any} */ ({ data:new Uint8Array(bytes),isEvalSupported:false,disableFontFace:true,verbosity:0 }));
  const bloques = [];
  try {
    const doc = await loading.promise;
    if (doc.numPages > 100) throw new ErrorMultirubro(413,'Divide el PDF en archivos de hasta 100 páginas.');
    for (let p = 1; p <= doc.numPages; p++) {
      const text = await (await doc.getPage(p)).getTextContent();
      const r = lineasPdf(text.items);
      let tabla, columnas, pagina = 'Página ' + p;
      for (const l of r) {
        const valores = l.map(x=>limpiar(x.texto));
        if (l.length >= 3 && valores.some(x=>/^paso$|^n[.°º]*$/i.test(x)) && valores.some(x=>/actividad|funci[oó]n|tarea/i.test(x))) {
          columnas = l.map(x=>x.izq - 4);
          tabla = { tipo:'tabla',filas:[valores],ubicacion:pagina+' · tabla' };
          bloques.push(tabla);
          continue;
        }
        if (tabla && l.length && (/^\d+[.)]?$/u.test(valores[0]) || l[0].izq > columnas[0]+8 && tabla.filas.length > 1)) {
          const nueva = /^\d+[.)]?$/u.test(valores[0]);
          const fila = nueva ? Array(columnas.length).fill('') : tabla.filas.at(-1);
          for (const celda of l) {
            const i = Math.max(0,columnas.findLastIndex(x=>celda.izq >= x));
            fila[i] = limpiar(fila[i]+' '+celda.texto);
          }
          if (nueva) tabla.filas.push(fila);
          continue;
        }
        tabla = null;
        const t = limpiar(valores.join(' '));
        if (t) bloques.push({ tipo:'parrafo',texto:t,ubicacion:pagina });
      }
    }
  } finally { await loading.destroy(); }
  return bloques;
}
async function interpretar(nombre,bytes) {
  if (bytes.length > 4e6) throw new ErrorMultirubro(413,'El archivo supera los 4 MB.');
  const extension = nombre.split('.').at(-1).toLowerCase();
  let bloques;
  try {
    switch (extension) {
      case 'docx': bloques = await word(bytes); break;
      case 'xlsx': bloques = await excel(bytes); break;
      case 'pdf': bloques = await pdf(bytes); break;
      case 'csv': case 'tsv': bloques = csv(bytes); break;
      case 'txt': case 'md': bloques = bytes.toString('utf8').split(/\r?\n/).filter(x=>x.trim()).map((texto,i) =>
        ({ tipo:/^\s*#/.test(texto) ? 'titulo' : /^\s*(\d+[.)]|[-•])/.test(texto) ? 'lista' : 'parrafo',texto:texto.slice(0,MAX_TEXTO),ubicacion:'Línea ' +(i+1) })); break;
      case 'jpg': case 'jpeg': case 'png': case 'webp': bloques = []; break;
      default: throw new ErrorMultirubro(415,'Usa Word .docx, PDF, Excel .xlsx, CSV, texto o una foto JPG, PNG o WebP.');
    }
  } catch (error) {
    if (error instanceof ErrorMultirubro) throw error;
    throw new ErrorMultirubro(422,'No se pudo leer el archivo. Revisa su formato y vuelve a subirlo.');
  }
  if (bloques.length > MAX_BLOQUES) throw new ErrorMultirubro(413,'Divide el archivo en secciones más cortas.');
  return { nombre, formato:extension, bloques:bloques.map((b,index)=>({...b,index})) };
}
module.exports = { interpretar, limpiar };
