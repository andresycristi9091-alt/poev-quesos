/* Copia local en este equipo (IndexedDB, base «poev», almacén «kv»): la última copia de los datos para consultar sin
   conexión. Nunca falla hacia afuera: sin IndexedDB, get devuelve null y put/clear devuelven false. Antes vivía en shim.js. */
(function(){
const IDB={
  open(){return new Promise((ok,no)=>{if(!window.indexedDB)return no(new Error('sin idb'));const r=indexedDB.open('poev',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})},
  async get(k){
    let d;
    try{
      d=await this.open();
      return await new Promise(ok=>{
        const q=d.transaction('kv').objectStore('kv').get(k);
        q.onsuccess=()=>ok(q.result);q.onerror=()=>ok(null);
      });
    }catch{return null}finally{d?.close()}
  },
  async modificar(f){
    let d;
    try{
      d=await this.open();
      return await new Promise(ok=>{
        const t=d.transaction('kv','readwrite');
        t.oncomplete=()=>ok(true);t.onabort=t.onerror=()=>ok(false);
        f(t.objectStore('kv'));
      });
    }catch{return false}finally{d?.close()}
  },
  put(k,v){return this.modificar(store=>store.put(v,k))},
  clear(){return this.modificar(store=>store.clear())}
};
window.CopiaLocal=IDB;
})();
