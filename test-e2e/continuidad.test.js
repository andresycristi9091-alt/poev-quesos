/* Flujos completos sobre el servidor en memoria. Nunca usa una cuenta real. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { preparar, entrar, texto, hayNavegador } = require('./_navegador');
const opc = { skip: hayNavegador ? false : 'Se necesita Playwright' };
let E;
test.before(async () => { if (hayNavegador) E = await preparar() });
test.after(async () => { if (E) await E.cerrar() });

test('fijar una etapa, buscar con teclado, revisar conexión, quitar y limpiar',opc,async()=>{
  const {page,ctx,errores}=await entrar(E,'demo.editor','#proceso-REC');
  try{
    await page.click('#j-pin',{timeout:4000});
    assert.equal(await page.getAttribute('#j-pin','aria-pressed'),'true');
    await page.click('#j-ir');
    await page.waitForSelector('.j-area');
    assert.match(await texto(page,'#j-fase'),/Conectado/);
    assert.match(await texto(page,'#j-ultima'),/Última lectura/);
    assert.equal(await page.locator('.j-area a[href="#proceso-REC"]').count(),1);
    await page.click('#gsb');
    await page.waitForSelector('#gsq:focus');
    assert.equal(await page.getAttribute('#gsq','aria-activedescendant'),'gs-op-0');
    assert.equal(await page.getAttribute('#gs-op-0','href'),'#proceso-REC');
    await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(()=>document.activeElement.id),'gsb');
    await page.keyboard.press('Control+k');
    await page.waitForSelector('#gsq:focus');
    await page.keyboard.press('Enter');
    await page.waitForSelector('#j-pin[aria-pressed=true]');
    await page.click('#j-ir');
    await page.click('[data-j=actualizar]');
    await page.waitForSelector('[data-j=actualizar]:enabled');
    await page.click('.j-star');
    assert.equal(await page.locator('.j-star').count(),0);
    await page.click('[data-j=limpiar]');
    assert.equal(await page.locator('.j-area a[href="#proceso-REC"]').count(),0);
    assert.deepEqual(errores,[]);
  }finally{await ctx.close()}
});

test('dos ediciones interrumpidas se recuperan por separado sin guardar antes de comparar',opc,async()=>{
  const {page,ctx,errores}=await entrar(E,'demo.editor','#manuales');
  try{
    page.setDefaultTimeout(5000);
    const codes=['POEV-CUA-001','POEV-COR-001'];
    for(const c of codes){
      await page.evaluate(code=>APP.openEditor(code),c);
      const campo=page.locator('#ed [data-k=titulo]').first();
      await campo.evaluate((x,code)=>{
        x.value='Trabajo local '+code;x.dispatchEvent(new Event('input',{bubbles:true}));
      },c);
      await page.waitForSelector('#edst[data-estado=local]');
      page.once('dialog',d=>d.accept());
      await page.keyboard.press('Escape');
      await page.waitForSelector('#ed',{state:'detached'});
    }
    await page.click('#j-ir');
    await page.waitForSelector('.j-borrador');
    assert.equal(await page.locator('.j-borrador').count(),2);
    if(process.env.KAIROTH_CAPTURAS)await page.screenshot({path:process.env.KAIROTH_CAPTURAS+'/j-escritorio.png'});
    await page.locator('.j-borrador',{hasText:'Trabajo local '+codes[0]}).locator('[data-j=abrir]').click();
    assert.match(await texto(page,'#edrec'),/Trabajo local POEV-CUA-001/);
    assert.notEqual(await page.evaluate(c=>APP.S().poev[c].titulo,codes[0]),'Trabajo local '+codes[0]);
    await page.click('#edrec [data-act=edrec]');
    assert.equal(await page.inputValue('#ed [data-k=titulo]'),'Trabajo local '+codes[0]);
    await page.keyboard.press('Control+s');
    await page.waitForSelector('#ed',{state:'detached'});
    assert.equal(await page.evaluate(c=>APP.S().poev[c].titulo,codes[0]),'Trabajo local '+codes[0]);
    await page.click('#j-ir');
    await page.waitForSelector('.j-borrador');
    assert.equal(await page.locator('.j-borrador').count(),1);
    assert.match(await texto(page,'.j-borrador'),/POEV-COR-001/);
    page.once('dialog',d=>d.accept());
    await page.click('[data-j=eliminar]');
    assert.equal(await page.locator('.j-borrador').count(),0);
    assert.deepEqual(errores,[]);
  }finally{await ctx.close()}
});

test('sin cuota y sin red, una nota nunca muestra un éxito falso ni pierde el texto',opc,async()=>{
  const {page,ctx}=await entrar(E,'demo.editor','#espacio');
  try{
    page.setDefaultTimeout(5000);
    await page.click('.j-rutas [data-tn=anotar]');
    await page.fill('#trt','x'.repeat(2001));
    await page.click('[data-tn=guardar]');
    assert.match(await texto(page,'#tr-error'),/2.000 caracteres/);
    await page.evaluate(()=>{
      const set=Storage.prototype.setItem;
      Storage.prototype.setItem=function(k,v){
        if(k.includes('/nota/'))throw new DOMException('Lleno','QuotaExceededError');
        set.call(this,k,v);
      };
    });
    await ctx.setOffline(true);
    await page.fill('#trt','Texto sin guardar');
    await page.click('[data-tn=guardar]');
    await page.waitForFunction(()=>document.querySelector('#tr-error')?.textContent.includes('No se pudo guardar en este equipo'),null,{timeout:5000});
    assert.equal(await page.inputValue('#trt'),'Texto sin guardar');
    assert.equal(await page.isEnabled('[data-tn=guardar]'),true);
    assert.equal(await page.evaluate(()=>TERRENO.cola().length),0);
    assert.match(await texto(page,'#j-fase'),/Sin conexión/);
    await ctx.setOffline(false);
    await page.click('[data-tn=guardar]');
    await page.waitForSelector('#trt',{state:'detached'});
    assert.equal(await page.evaluate(()=>TERRENO.porClasificar().filter(n=>n.texto==='Texto sin guardar').length),1);
  }finally{await ctx.close()}
});

test('un lector no tiene acciones de escritura y Mi espacio se adapta a celular, tablet, escritorio y modo oscuro',opc,async()=>{
  const {page,ctx,errores}=await entrar(E,'demo.lector','#espacio',{colorScheme:'dark'});
  try{
    await page.waitForSelector('.j-area');
    assert.equal(await page.locator('.j-area [data-tn],.j-area [href="#capturar"],.j-local,.j-area [href^="#bandeja"]').count(),0);
    assert.equal(await page.locator('.j-area a[href="#buscar?vig=1"]').count(),1);
    for(const width of [320,360,390,430,600,768,1024,1280,1440,1920]){
      await page.setViewportSize({width,height:850});
      await page.evaluate(()=>document.fonts.ready);
      await page.locator('#lat').evaluate(el=>Promise.allSettled(el.getAnimations().map(x=>x.finished)));
      const {sobran,botones}=await page.evaluate(()=>({
        sobran:document.documentElement.scrollWidth-innerWidth,
        botones:[...document.querySelectorAll('.j-area button,.j-area a')].filter(e=>e.offsetHeight&&e.offsetHeight<44).map(e=>e.textContent)
      }));
      assert.ok(sobran<=1,width+'px, desborde '+sobran);
      assert.deepEqual(botones,[]);
      if(width===390&&process.env.KAIROTH_CAPTURAS)await page.screenshot({path:process.env.KAIROTH_CAPTURAS+'/j-movil.png'});
    }
    assert.deepEqual(errores,[]);
  }finally{await ctx.close()}
});

test('reiniciar sin internet conserva la consulta y volver a conectar recupera los permisos',opc,async()=>{
  const {page,ctx,errores}=await entrar(E,'demo.editor','#espacio');
  try{
    page.setDefaultTimeout(8000);
    await page.waitForFunction(()=>!!navigator.serviceWorker.controller&&APP.db.estado().copia==='lista');
    const titulo=await page.evaluate(()=>APP.S().poev['POEV-REC-001'].titulo);
    await ctx.setOffline(true);
    await page.reload({waitUntil:'domcontentloaded'});
    await page.waitForSelector('#j-fase[data-fase=consulta]');
    assert.equal(await page.evaluate(()=>APP.canW),false);
    assert.equal(await page.evaluate(()=>APP.S().poev['POEV-REC-001'].titulo),titulo);
    assert.equal(await page.locator('#main [data-tn=anotar]').count(),0);
    await ctx.setOffline(false);
    await page.waitForSelector('#j-fase[data-fase=conectado]');
    assert.equal(await page.evaluate(()=>APP.canW),true);
    assert.equal(await page.locator('#main [data-tn=anotar]').count(),1);
    assert.deepEqual(errores.filter(e=>!/Failed to fetch|NetworkError|ERR_INTERNET/.test(e)),[]);
  }finally{await ctx.close()}
});

test('si la sincronización inicial llega incompleta ofrece reintentar y no crea una planta vacía',opc,async()=>{
  const sesion=await entrar(E,'demo.lector');
  const limpio=await E.nav.newContext({storageState:await sesion.ctx.storageState()});
  await sesion.ctx.close();
  try{
    const page=await limpio.newPage();
    page.setDefaultTimeout(6000);
    let incompleta=true;
    await page.route('**/api/db?cols=*',r=>incompleta?r.fulfill({json:{t:100,full:true,d:{},v:{}}}):r.continue());
    await page.goto(E.url+'/#manuales');
    await page.waitForSelector('.j-reintento');
    assert.equal(await page.locator('.k-entrada,.drow').count(),0);
    incompleta=false;
    await page.click('.j-reintento button');
    await page.waitForSelector('#list .drow');
    assert.ok(await page.locator('.drow').count()>0);
  }finally{await limpio.close()}
});

test('Escape en un conflicto conserva el texto del editor y la versión de la otra persona',opc,async()=>{
  const x=await entrar(E,'demo.editor','#manuales'),y=await entrar(E,'demo.admin','#manuales');
  try{
    const page=x.page,doc='POEV-SAL-001';
    page.setDefaultTimeout(6000);
    await page.evaluate(c=>APP.openEditor(c),doc);
    await page.locator('#ed [data-k=titulo]').first().evaluate(el=>{
      el.value='Copia antes de comparar';el.dispatchEvent(new Event('input',{bubbles:true}));
    });
    await page.waitForSelector('#edst[data-estado=local]');
    assert.equal(await y.page.evaluate(c=>APP.write('poev/'+c,{titulo:'Trabajo confirmado por otra persona'},true),doc),true);
    await page.keyboard.press('Control+s');
    await page.waitForSelector('#modal2 [data-act=cf]');
    await page.keyboard.press('Escape');
    await page.waitForSelector('#edst[data-estado=error]');
    assert.equal(await page.inputValue('#ed [data-k=titulo]'),'Copia antes de comparar');
    assert.equal(await page.isEnabled('#modal [data-act=guardar] >> nth=0'),true);
    await y.page.evaluate(()=>APP.db.comprobar());
    assert.equal(await y.page.evaluate(c=>APP.S().poev[c].titulo,doc),'Trabajo confirmado por otra persona');
    assert.equal(await page.evaluate(c=>Continuidad.actual().lista().some(x=>x.code===c),doc),true);
  }finally{await x.ctx.close();await y.ctx.close()}
});
