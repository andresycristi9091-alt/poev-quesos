const fs=require('node:fs');
const path=require('node:path');

const raiz=path.join(__dirname,'..');
const destino=path.join(raiz,'public/vendor/multirubro-v1');
fs.mkdirSync(destino,{recursive:true});
for (const [origen,archivo] of [
  ['bpmn-js/dist/bpmn-modeler.production.min.js','bpmn.js'],
  ['bpmn-js/dist/assets','assets'],
  ['bpmn-js/LICENSE','LICENSE-bpmn-js'],
  ['mermaid/dist/mermaid.min.js','mermaid.js'],
  ['mermaid/LICENSE','LICENSE-mermaid'],
  ['jspdf/dist/jspdf.umd.min.js','jspdf.js'],
  ['jspdf/LICENSE','LICENSE-jspdf']
]) {
  fs.cpSync(path.join(raiz,'node_modules',origen),path.join(destino,archivo),{recursive:true});
}
