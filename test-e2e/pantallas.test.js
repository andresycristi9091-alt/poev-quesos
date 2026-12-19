/* Comprobaciones de presentación sobre información ficticia y ventanas reales del navegador. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { preparar, entrar, hayNavegador } = require('./_navegador');
const opc = {skip:hayNavegador?false:'Requiere Playwright'};
let E;
test.before(async()=>{if(hayNavegador)E=await preparar()});
test.after(async()=>{if(E)await E.cerrar()});
for(const width of [360,1024,1366]){
  test('las secciones operativas caben en '+width+' px y conservan su título',opc,async()=>{
    const {page,ctx,errores}=await entrar(E,'demo.admin','#inicio',{viewport:{width,height:width===360?800:900}});
    const defectos=[];
    try{
      for(const ruta of ['inicio','procesos','proceso-REC','manuales','poev-poev-rec-001','maquinas','capturar','pendientes','bandeja','notas','indicadores','espacio','diagramas','guia']){
        await page.evaluate(r=>{location.hash=r},ruta);
        await page.waitForFunction(r=>APP.cur()===r,ruta,{timeout:5000});
        await page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok()))));
        const datos=await page.evaluate(()=>{
          const m=document.querySelector('main');
          return {ancho:document.documentElement.scrollWidth,viewport:innerWidth,titulo:m.querySelector('h1')?.innerText,
            error:/Error al dibujar|No encontramos esta página/.test(m.innerText),
            fuera:[...m.querySelectorAll('a,button,div,p,input,select,table')].filter(e=>e.offsetWidth&&e.getBoundingClientRect().right>innerWidth+1)
              .slice(0,4).map(x=>x.className||x.id||x.tagName)};
        });
        if(datos.ancho>datos.viewport+1||datos.error||!datos.titulo)defectos.push({ruta,...datos});
        if(process.env.KAIROTH_CAPTURAS)await page.screenshot({path:process.env.KAIROTH_CAPTURAS+'/'+width+'-'+ruta+'.png',animations:'disabled'});
      }
      assert.deepEqual(errores,[]);
      assert.deepEqual(defectos,[]);
    }finally{await ctx.close()}
  });
}
