(()=>{
  const url='/api/supervision?token='+encodeURIComponent(location.hash.slice(1));
  const root=document.querySelector('#ficha');
  function nodo(parent,type,text){
    const el=document.createElement(type);el.textContent=text;parent.append(el);return el;
  }
  let anterior='',vista=false;
  async function actualizar(){
    try{
      // solo la primera carga cuenta como lectura; el refresco periódico no infla el contador
      const r=await fetch(url+(vista?'&repite=1':''),{cache:'no-store',credentials:'omit'});
      if(r.status===404||r.status===410){
        const e=await r.json().catch(()=>({}));
        anterior='';root.textContent=e.error||'Esta ficha ya no está disponible. Consulta con tu supervisor.';return;
      }
      if(!r.ok)throw new Error();
      vista=true;
      const f=await r.json(),cadena=JSON.stringify(f);
      if(cadena===anterior)return;
      anterior=cadena;root.replaceChildren();
      nodo(root,'p',f.codigo+' · Versión publicada '+f.version);
      nodo(root,'h1',f.titulo);
      f.pasos.forEach((s,i)=>{
        const card=nodo(root,'article','');card.className='card';
        nodo(card,'h2','Paso '+(i+1));
        if(s.foto){
          const img=nodo(card,'img','');img.src=url+'&foto='+encodeURIComponent(s.foto);
          img.alt='Imagen del paso '+(i+1);img.style.maxWidth='100%';
        }
        nodo(card,'p',s.accion);if(s.punto)nodo(card,'strong',s.punto);
      });
    }catch{anterior='';root.textContent='Ficha no disponible. Comprueba tu conexión o consulta con tu supervisor.'}
  }
  addEventListener('pageshow',actualizar);
  addEventListener('hashchange',()=>location.reload());
  setInterval(actualizar,60000);
})();
