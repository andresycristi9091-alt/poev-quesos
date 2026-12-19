const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const {crear, mismaCopia} = require('../public/continuidad');
const me = { name:'ana', empresa:{id:'planta-a',nombre:'Planta Central'}, role:'editor' };
function memoria(){
  const m = new Map();
  return {
    get length(){return m.size},
    key:i=>[...m.keys()][i],
    getItem:k=>m.get(k)??null,
    setItem:(k,v)=>m.set(k,v),
    removeItem:k=>m.delete(k)
  };
}
const nota = id=>({id,usr:'ana',texto:'Observación '+id});

test('los cambios en sesiones y documentos distintos se recuperan y caducan individualmente',()=>{
  let t=1;
  const st=memoria(),a=crear(me,st,()=>t);
  assert.equal(a.guardar('a','DOC',1,{titulo:'Inicial'}),true);
  t+=10;
  a.guardar('b','DOC',1,{titulo:'Otra pestaña'});
  t+=10;
  a.guardar('c','',null,{titulo:'Nuevo'});
  assert.deepEqual(a.lista().map(x=>x.id),['c','b','a']);
  assert.equal(a.eliminar('b'),true);
  assert.equal(a.leerCopia('a').D.titulo,'Inicial');
  t=1+14*86400000;
  assert.deepEqual(a.lista().map(x=>x.id),['c']);
  assert.equal(st.length,1);
});

test('no se cruzan plantas, cuentas, permisos reducidos, modo de ejemplo ni supervisión',()=>{
  const st=memoria(),a=crear(me,st);
  a.guardar('doc','DOC',0,{titulo:'Privado'});
  a.encolar(nota('n'));
  a.preferir('recientes',['proceso-ABC']);
  const c={t:1,owner:'planta-a:ana',role:me.role,d:{},v:{}};
  assert.equal(mismaCopia(c,me),true);
  assert.equal(mismaCopia({...c,owner:undefined},me),false);
  for(const otro of [{...me,name:'Eva'},{...me,empresa:{...me.empresa,id:'planta-b'}},{...me,demo:true},{...me,role:'supervisor'},{...me,role:'lector'}]){
    const b=crear(otro,st);
    assert.equal(mismaCopia(c,otro),false);
    assert.deepEqual(b.lista(),[]);
    assert.deepEqual(b.notas(),[]);
    if(otro.role!=='lector')assert.equal(b.obtener('recientes'),null);
  }
  assert.equal(a.encolar({...nota('falsa'),usr:'Eva'}),false);
  assert.equal(crear(me,st).notas().length,1);
});

test('confirmar un envío no borra lo que otra pestaña acaba de agregar',()=>{
  const st=memoria(),a=crear(me,st),b=crear(me,st);
  a.encolar(nota('nn1'));
  const enviando=a.notas();
  b.encolar(nota('nn2'));
  for(const x of enviando)a.confirmar(x.id);
  assert.deepEqual(b.notas(),[nota('nn2')]);
  assert.equal(a.pendiente('nn2'),true);
});

test('migración anterior por nombre de planta y propietario, con recuperación ante falta de espacio',()=>{
  const st=memoria(),a=crear(me,st,()=>1000),k='kairoth.notas.cola.Planta Central:ana';
  const x={t:100,u:'planta-a:ana',code:'DOC',base:1,D:{titulo:'Documento'}};
  st.setItem('poev.ed',JSON.stringify(x));
  st.setItem(k,JSON.stringify([nota('n1')]));
  st.setItem('kairoth.notas.cola.planta-b:ana',JSON.stringify([nota('n2')]));
  const set=st.setItem;
  st.setItem=()=>{throw new Error('Lleno')};
  a.migrar();
  assert.equal(a.guardar('a','',null,{}),false);
  assert.equal(a.encolar(nota('n3')),false);
  assert.ok(st.getItem('poev.ed')&&st.getItem(k));
  st.setItem=set;a.migrar();a.migrar();
  assert.equal(st.getItem('poev.ed'),null);
  assert.equal(st.getItem(k),null);
  assert.deepEqual(a.notas(),[nota('n1')]);
  assert.deepEqual(a.lista().map(x=>x.D),[x.D]);
  assert.equal(crear(me,null).guardar('a','',0,{}),false);
});

test('el modo sin red no almacena datos de sesión ni sustituye archivos ausentes por la página de inicio',async()=>{
  const eventos={},leidos=[],eliminados=[],origin='https://planta.test';
  const sandbox={
    self:{addEventListener:(k,f)=>eventos[k]=f,clients:{claim(){}}},
    caches:{keys:async()=>['ajena','kairoth-v2','kairoth-imagenes'],delete:k=>eliminados.push(k),
      open:async()=>({match:k=>{leidos.push(k);return k==='/'?'HTML':undefined}})},
    location:{origin},URL,fetch:async()=>{throw new Error('sin conexión')}
  };
  vm.runInNewContext(fs.readFileSync(require.resolve('../public/sw.js'),'utf8'),sandbox);
  let listo;
  eventos.activate({waitUntil:p=>{listo=p}});await listo;
  assert.deepEqual(eliminados,['kairoth-v2']);
  function pedir(path,mode='cors',method='GET'){
    let r;
    eventos.fetch({request:{url:origin+path,mode,method},waitUntil(){},respondWith:p=>{r=p}});
    return r;
  }
  for(const ruta of ['/api/auth','/api/db?cols=poev','/_blob/foto','/externo.pdf','/'])assert.equal(pedir(ruta),undefined);
  assert.equal(pedir('/app.js','cors','POST'),undefined);
  assert.equal(await pedir('/','navigate'),'HTML');
  await assert.rejects(pedir('/app.js'),/sin conexión/);
  assert.deepEqual(leidos,['/','/app.js']);
});
