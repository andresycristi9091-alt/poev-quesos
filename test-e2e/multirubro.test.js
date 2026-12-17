const {test}=require('node:test');
const assert=require('node:assert/strict');
const {preparar,entrar,hayNavegador}=require('./_navegador');

test('del Word sintético a seis borradores, edición de diagrama, búsqueda y exportación', {skip:!hayNavegador,timeout:60000},async()=>{
  const e=await preparar({multirubro:true});
  try {
    const {page,ctx,errores}=await entrar(e,'daf.admin','#analizar');
    const doc=await ctx.request.get(e.url+'/muestra-daf.docx');
    const archivo=page.locator('[name=archivo]');
    await archivo.setInputFiles({name:'Muestra DAF.docx',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',buffer:await doc.body()});
    await page.getByRole('button',{name:'Analizar',exact:true}).click();
    await page.getByRole('heading',{name:'Detectamos 6 procesos candidatos'}).waitFor();
    const nombre=page.locator('[data-mr-candidato]').first();
    assert.equal(await nombre.locator('select[name=etapa]').inputValue(),'ADQ');
    await page.getByRole('button',{name:'Crear borradores seleccionados'}).click();
    await page.getByRole('button',{name:'Compra Ágil',exact:true}).click();
    await page.getByText('El plazo declarado es 25 y los pasos suman 23 días hábiles.').waitFor();
    const pdf=await ctx.request.get(e.url+await page.getByRole('link',{name:'Descargar PDF',exact:true}).getAttribute('href'));
    assert.equal((await pdf.body()).subarray(0,5).toString(),'%PDF-');
    await page.getByRole('button',{name:'Editar BPMN'}).click();
    const figura=page.locator('.djs-element[data-element-id="Paso_p1"]').first();
    await figura.dblclick();
    const edición=page.locator('.djs-direct-editing-content');
    await edición.fill('Solicitud de Pedido revisada');
    await edición.press('Enter');
    await page.getByRole('button',{name:'Guardar cambios del diagrama'}).click();
    await page.getByText('Diagrama guardado').first().waitFor();
    await page.locator('summary').filter({hasText:'1. Solicitud de Pedido revisada'}).waitFor();
    await page.locator('#gsb').click();
    await page.locator('#gsq').fill('compra agil');
    const resultado=page.locator('#gsr a[href^="#analizar-"]').first();
    await resultado.click();
    await page.locator('summary').filter({hasText:'1. Solicitud de Pedido revisada'}).waitFor();
    assert.deepEqual(errores,[]);
  } finally {await e.cerrar();}
});
