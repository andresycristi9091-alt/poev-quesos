/* Región de la organización: país, zona horaria, idioma (formato de fechas y orden alfabético) e identificador fiscal.
   La usan el navegador (window.Region) y el servidor (require('../public/region')), para que «hoy», los vencimientos y
   las fechas impresas sean los de la organización y no los de Chile por defecto. Se guarda en config/empresa
   (pais, zona, idioma, idFiscal); lo que falte se completa con lo habitual del país. Sin país, se asume Chile: así las
   organizaciones que ya usaban Kairoth no cambian. */
(()=>{
const PAISES={
  CL:{nombre:'Chile',zona:'America/Santiago',idioma:'es-CL',idFiscal:'RUT'},
  AR:{nombre:'Argentina',zona:'America/Argentina/Buenos_Aires',idioma:'es-AR',idFiscal:'CUIT'},
  BO:{nombre:'Bolivia',zona:'America/La_Paz',idioma:'es-BO',idFiscal:'NIT'},
  BR:{nombre:'Brasil',zona:'America/Sao_Paulo',idioma:'pt-BR',idFiscal:'CNPJ'},
  CO:{nombre:'Colombia',zona:'America/Bogota',idioma:'es-CO',idFiscal:'NIT'},
  CR:{nombre:'Costa Rica',zona:'America/Costa_Rica',idioma:'es-CR',idFiscal:'Cédula jurídica'},
  EC:{nombre:'Ecuador',zona:'America/Guayaquil',idioma:'es-EC',idFiscal:'RUC'},
  ES:{nombre:'España',zona:'Europe/Madrid',idioma:'es-ES',idFiscal:'NIF'},
  GT:{nombre:'Guatemala',zona:'America/Guatemala',idioma:'es-GT',idFiscal:'NIT'},
  MX:{nombre:'México',zona:'America/Mexico_City',idioma:'es-MX',idFiscal:'RFC'},
  PA:{nombre:'Panamá',zona:'America/Panama',idioma:'es-PA',idFiscal:'RUC'},
  PE:{nombre:'Perú',zona:'America/Lima',idioma:'es-PE',idFiscal:'RUC'},
  PY:{nombre:'Paraguay',zona:'America/Asuncion',idioma:'es-PY',idFiscal:'RUC'},
  DO:{nombre:'República Dominicana',zona:'America/Santo_Domingo',idioma:'es-DO',idFiscal:'RNC'},
  US:{nombre:'Estados Unidos',zona:'America/New_York',idioma:'en-US',idFiscal:'EIN'},
  UY:{nombre:'Uruguay',zona:'America/Montevideo',idioma:'es-UY',idFiscal:'RUT'},
  VE:{nombre:'Venezuela',zona:'America/Caracas',idioma:'es-VE',idFiscal:'RIF'}
};
const DEF='CL';
const zonaOk=z=>{if(typeof z!=='string'||!z||z.length>64)return false;try{new Intl.DateTimeFormat('en-CA',{timeZone:z});return true}catch(e){return false}};
const idiomaOk=l=>{if(typeof l!=='string'||!/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/.test(l))return false;try{return Intl.DateTimeFormat.supportedLocalesOf([l]).length>0}catch(e){return false}};
/* normaliza lo guardado: nunca devuelve una zona o un idioma que rompa Intl */
function region(cfg){
  const c=cfg&&typeof cfg==='object'?cfg:{};
  const codigo=String(c.pais||'').trim().toUpperCase();
  const pais=/^[A-Z]{2}$/.test(codigo)?codigo:DEF;
  const base=PAISES[pais]||PAISES[DEF];
  return {
    pais,
    zona:zonaOk(c.zona)?c.zona:base.zona,
    idioma:idiomaOk(c.idioma)?c.idioma:base.idioma,
    idFiscal:String(c.idFiscal||'').trim().slice(0,30)||base.idFiscal
  };
}
/* fecha AAAA-MM-DD en la zona de la organización */
const hoy=(zona,d)=>new Intl.DateTimeFormat('en-CA',{timeZone:zonaOk(zona)?zona:PAISES[DEF].zona,year:'numeric',month:'2-digit',day:'2-digit'}).format(d||new Date());
/* la región vigente en el navegador (la fija app.js al leer config/empresa); en el servidor se pasa explícita */
let actual=region({});
const fijar=cfg=>{actual=region(cfg);return actual};
/* una fecha sin hora (AAAA-MM-DD) se muestra tal cual: no se corre al día anterior por la zona horaria */
const fmt=(x,opt,r)=>{const solo=typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x),t=x instanceof Date?x:new Date(x);if(!isFinite(+t))return'';const g=r||actual;
  try{return t.toLocaleString(g.idioma,{timeZone:solo?'UTC':g.zona,...(opt||{})})}catch(e){return t.toISOString()}};
const fecha=(x,opt,r)=>fmt(x,opt||{day:'2-digit',month:'2-digit',year:'numeric'},r);
const comparar=(a,b,r)=>String(a).localeCompare(String(b),(r||actual).idioma);
const R={PAISES,DEF,region,hoy,fijar,actual:()=>actual,zona:()=>actual.zona,idioma:()=>actual.idioma,hoyAqui:()=>hoy(actual.zona),fmt,fecha,comparar,zonaOk,idiomaOk};
if(typeof module==='object'&&module.exports)module.exports=R;else window.Region=R;
})();
