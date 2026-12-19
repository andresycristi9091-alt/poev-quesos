const { ErrorMultirubro }=require('./catalogos');
const { plantilla }=require('./paquetes');
const { idValido,acceso }=require('./repositorio');
const { PENDIENTE }=require('./modelo');

const EDICION=['admin','aprobador','editor'];
const VALIDACION=['admin','aprobador','validador'];
const APROBACION=['admin','aprobador'];
const permisos={
  'Borrador':{'En validación':EDICION},
  'En validación':{'En revisión':VALIDACION,'Borrador':VALIDACION},
  'En revisión':{'Aprobado':APROBACION,'Borrador':APROBACION},
  'Aprobado':{'Borrador':EDICION,'Obsoleto':APROBACION},
  'Obsoleto':{'Borrador':APROBACION}
};
const existe=x=>x!==null && x!==undefined && x!==PENDIENTE && x!=='' && (!Array.isArray(x)||x.length>0);
function verificar(fila,formato) {
  const m=fila.modelo, p=m.proceso;
  const requeridos=formato?.obligatorias || ['objetivo','alcance'];
  const campos=[...new Set(['nombre','rubro','area_etapa',...requeridos])];
  const alias = { responsable:'unidad_responsable', acceso:'nivel_acceso', plazo:'plazo_total' };
  const faltan=campos.filter(seccion=>{
    const campo=alias[seccion] || seccion;
    const valor=p[campo] ?? p.metadatos_rubro[campo];
    if (campo==='plazo_total') return !existe(valor?.valor) || !existe(valor?.unidad);
    return !existe(valor);
  });
  if (!m.pasos.length) faltan.push('pasos');
  if (m.pasos.some(x=>!existe(x.actividad)||!existe(x.responsable))) faltan.push('actividad y responsable de cada paso');
  if (faltan.length) throw new ErrorMultirubro(400,'Completa antes de aprobar: '+faltan.join(', ')+'.');
}

function control(sql,usuario) {
  const { e:emp,n:actor,r:rol,cambiar }=usuario;
  async function historial(id) {
    const [actual]=await sql`select id,version,vigente from mr_procesos where emp=${emp} and id=${idValido(id)}`;
    if (!actual) throw new ErrorMultirubro(404,'No se encontró ese proceso.');
    const [eventos,versiones]=await sql.transaction([
      sql`select anterior,estado,version,usuario,rol,fecha,comentario from mr_eventos
        where emp=${emp} and proceso=${id} order by id desc limit 100`,
      sql`select version,estado,firmas,fecha from mr_versiones where emp=${emp} and proceso=${id} order by version desc limit 100`
    ],{readOnly:true});
    return {eventos,versiones};
  }
  async function version(id,n) {
    if (!Number.isInteger(n) || n<=0) throw new ErrorMultirubro(404,'Este proceso todavía no tiene una versión vigente.');
    const [fila]=await sql`select v.version,v.codigo,v.tipo,v.modelo,v.firmas,v.estado,v.fecha,v.fecha actualizada,p.vigente
      from mr_versiones v join mr_procesos p on p.emp=v.emp and p.id=v.proceso
      where v.emp=${emp} and v.proceso=${idValido(id)} and v.version=${n}`;
    if (!fila) throw new ErrorMultirubro(404,'No se encontró esa versión.');
    return fila;
  }
  async function transicion(id,revision,destino,comentario) {
    const [fila]=await sql`select codigo,tipo,modelo,revision,version,estado,vigente
      from mr_procesos where emp=${emp} and id=${idValido(id)}`;
    if (!fila) throw new ErrorMultirubro(404,'No se encontró ese proceso.');
    if (!Number.isInteger(revision) || fila.revision!==revision) throw new ErrorMultirubro(409,'El proceso cambió. Recarga la ficha.');
    if (cambiar || !Object.hasOwn(permisos[fila.estado]||{},destino) || !permisos[fila.estado][destino].includes(rol)) {
      throw new ErrorMultirubro(403,'Tu permiso no habilita esa transición.');
    }
    // Funciones separadas (Configuración → Mapa y límites): quien elaboró no valida ni aprueba, y quien validó no aprueba.
    if (['En revisión','Aprobado'].includes(destino) && fila.estado!=='Aprobado') {
      const [cfg]=await sql`select data->>'separarFunciones' s from docs where emp=${emp} and col='config' and id='general'`;
      if (cfg?.s==='true') {
        const ev=await sql`select estado,usuario from mr_eventos where emp=${emp} and proceso=${id} and version=${fila.version}
          and estado in ('En validación','En revisión') order by id desc`;
        const mismo=x=>!!x && String(x).toLowerCase()===String(actor).toLowerCase();
        const elaboro=ev.find(e=>e.estado==='En validación')?.usuario, valido=ev.find(e=>e.estado==='En revisión')?.usuario;
        if (mismo(elaboro) || (destino==='Aprobado' && mismo(valido))) {
          throw new ErrorMultirubro(403,destino==='Aprobado'?'Con funciones separadas, quien elaboró o validó el proceso no puede aprobarlo. Pide la aprobación a otra persona.':'Con funciones separadas, quien elaboró el proceso no puede validarlo. Pide la validación a otra persona.');
        }
      }
    }
    const formato=destino==='Aprobado'?plantilla(await acceso(sql,usuario).ajustes(),fila.modelo.proceso.rubro,fila.tipo):null;
    if (destino==='Aprobado') verificar(fila,formato);
    const abre=destino==='Borrador' && ['Aprobado','Obsoleto'].includes(fila.estado);
    const nuevo=abre?fila.version+1:destino==='Aprobado'?Math.max(1,fila.version):fila.version;
    const vigente=destino==='Aprobado'?nuevo:destino==='Obsoleto'?null:fila.vigente;
    const nota=typeof comentario==='string'?comentario.trim().slice(0,1000):'';
    const [guardado]=await sql`with actualiza as (
      update mr_procesos set estado=${destino},version=${nuevo},vigente=${vigente},revision=revision+1,
        modelo=jsonb_set(modelo,'{proceso,version}',to_jsonb(${String(nuevo)}::text)),actualizada=now()
      where emp=${emp} and id=${id} and revision=${revision} returning *
    ), evento as (
      insert into mr_eventos(emp,proceso,anterior,estado,version,usuario,rol,comentario)
        select emp,id,${fila.estado},estado,version,${actor},${rol},${nota} from actualiza
    ), reemplaza as (
      update mr_versiones v set estado='Obsoleto' from actualiza a where v.emp=a.emp and v.proceso=a.id
       and v.estado='Aprobado' and (a.estado='Obsoleto' or a.estado='Aprobado' and v.version<>a.version)
    ), archiva as (
      insert into mr_versiones(emp,proceso,version,codigo,tipo,modelo,firmas,estado,fecha)
      select a.emp,a.id,a.version,a.codigo,a.tipo,a.modelo,
        jsonb_build_object('elaboro',(select e.usuario from mr_eventos e where e.emp=a.emp and e.proceso=a.id
            and e.version=${fila.version} and e.estado='En validación' order by e.id desc limit 1),
          'valido',(select e.usuario from mr_eventos e where e.emp=a.emp and e.proceso=a.id
            and e.version=${fila.version} and e.estado='En revisión' order by e.id desc limit 1),
          'reviso',${actor}::text,'aprobo',${actor}::text,'rol',${rol}::text,'fecha',a.actualizada,'plantilla',${JSON.stringify(formato)}::jsonb),
        a.estado,a.actualizada from actualiza a where a.estado='Aprobado'
    )
    select estado,version,revision,vigente from actualiza`;
    if (!guardado) throw new ErrorMultirubro(409,'El proceso cambió. Recarga la ficha.');
    return guardado;
  }

  return {historial,version,transicion};
}
module.exports={control,verificar};
