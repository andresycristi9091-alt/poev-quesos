const L = require('./_lib');
const { catalogos, ErrorMultirubro } = require('../lib/multirubro/catalogos');
const { control } = require('../lib/multirubro/control');
const { acceso } = require('../lib/multirubro/repositorio');
const { crearIA,enriquecer } = require('../lib/multirubro/ia');
const P = require('../lib/multirubro/paquetes');
const R = require('../lib/multirubro/respaldo');
const { indicadores } = require('../lib/multirubro/interpretar');
const { alDia } = require('./_paquetes');

module.exports = async (req,res) => {
  L.nocache(res);
  try {
    await L.ensure();
    await L.ensureMultirubro();
    const [tabla] = await L.sql`select to_regclass('mr_eventos') is not null disponible`;
    const q = req.query || {};
    if (!tabla.disponible && !(req.method === 'GET' && q.respaldo === '1')) {
      throw new ErrorMultirubro(503, 'El módulo multirubro aún no está habilitado.');
    }
    const usuario = await L.me(req);
    if (!usuario) throw new ErrorMultirubro(401, 'Vuelve a iniciar sesión.');
    if (usuario.r==='supervisor') throw new ErrorMultirubro(403,'Usa el panel de supervisión.');
    if (req.method === 'GET' && q.respaldo === '1') {
      if (!q.coleccion) return res.json({colecciones:tabla.disponible ? R.colecciones : []});
      if (!tabla.disponible) throw new ErrorMultirubro(503, 'El respaldo multirubro no está disponible.');
      return res.json(await R.exportar(L.sql,usuario.e,q.coleccion,q.desde));
    }
    const catalogo = catalogos(L.sql,usuario.e);
    const repo = acceso(L.sql,usuario);
    const documentos=control(L.sql,usuario);
    await alDia(usuario.e);
    const config=await repo.ajustes();
    function exigir(modulo) {
      if (!P.modulo(config,modulo)) throw new ErrorMultirubro(403,'Este módulo no está habilitado en la licencia.');
    }
    if (req.method === 'GET') {
      if (q.proceso) {
        let fila = await repo.obtener(q.proceso);
        if (q.historial) { exigir('control');return res.json(await documentos.historial(fila.id)); }
        if (q.version) { exigir('control');return res.json({fila:await documentos.version(fila.id,Number(q.version))}); }
        if (q.vigente==='1') fila=await documentos.version(fila.id,fila.vigente);
        if (['pdf','docx'].includes(q.formato)) {
          exigir('salidas');
          const {dto,pdf,word}=require('../lib/multirubro/exportar');
          const meta=fila.modelo.proceso.metadatos_rubro;
          const ids=Object.values(meta.fotos_por_paso || {}).filter(x=>typeof x==='string').slice(0,20);
          const fotos={};
          if (ids.length && fila.tipo==='POEV') {
            const bytes=(await require('../lib/archivos').leerVarios(L.sql,usuario.e,ids)).filter(x=>['image/png','image/jpeg'].includes(x.mime)&&x.buf.length<1000000);
            for (const [paso,id] of Object.entries(meta.fotos_por_paso)) {
              const b=bytes.find(x=>x.id===id);if (b) fotos[paso]=b.buf;
            }
          }
          const firmas=fila.firmas || (fila.estado==='Aprobado' ? (await documentos.version(fila.id,fila.version)).firmas : null);
          const plantilla=firmas?.plantilla || P.plantilla(config,fila.modelo.proceso.rubro,fila.tipo);
          const etiquetas=(()=>{try{return P.paquete(fila.modelo.proceso.rubro).metadatos}catch{return {}}})();
          const doc=dto(fila,usuario.en,firmas,plantilla,await L.region(usuario.e),etiquetas);
          const formato=q.formato;
          const contenido=await (formato==='pdf'?pdf(doc,fotos):word(doc,fotos));
          res.setHeader('Content-Type',formato==='pdf'?'application/pdf':'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
          res.setHeader('Content-Disposition','attachment; filename="'+fila.codigo.replace(/[^A-Za-z0-9_-]/g,'_')+'.'+formato+'"');
          return res.send(contenido);
        }
        return res.json({ fila,ind:indicadores(fila.modelo) });
      }
      if (q.analisis) return res.json({analisis:await repo.verAnalisis(q.analisis)});
      // lista maestra única (public/control.js): los procesos importados con su versión vigente, aprobación y revisión
      if (q.maestra==='1') return res.json({procesos:await L.sql`select p.id,p.codigo,p.tipo,p.estado,p.version,p.vigente,p.actualizada,
          p.modelo#>>'{proceso,nombre}' nombre,p.modelo#>>'{proceso,area_etapa}' etapa,p.modelo#>>'{proceso,metadatos_rubro,revision_meses}' meses,
          v.fecha aprobada,v.firmas->>'aprobo' aprobo
        from mr_procesos p left join mr_versiones v on v.emp=p.emp and v.proceso=p.id and v.version=p.vigente
        where p.emp=${usuario.e} order by p.codigo limit 2000`});
      if (q.solo==='1') return res.json({procesos:await repo.listar(q.buscar,12)});
      const paquetes=P.publicos().filter(p=>P.permitido(config,p.id));
      return res.json({catalogos:await catalogo.listar(),procesos:await repo.listar(q.buscar),config,paquetes,
        instalados:await L.sql`select rubro,version,aplicado from mr_paquetes where emp=${usuario.e}`,historial:await P.historialPaquetes(L.sql,usuario.e)});
    }
    if (req.method !== 'POST') throw new ErrorMultirubro(405, 'Método no permitido.');
    const body = await L.body(req);
    if (body.accion === 'restaurar') {
      if (!L.puede(usuario, 'config.editar') || usuario.cambiar) throw new ErrorMultirubro(403,'Solo la administración puede restaurar respaldos.');
      const resultado=await R.restaurar(L.sql,usuario.e,body.coleccion,body.datos);
      await L.audit(req,usuario,'restaurar','multirubro',body.coleccion,resultado);
      return res.json(resultado);
    }
    if (['catalogo','ajustes','rubro','plantilla'].includes(body.accion)) {
      if (!L.puede(usuario, 'config.editar') || usuario.cambiar) throw new ErrorMultirubro(403,'Solo la administración puede cambiar estos ajustes.');
      if (body.accion === 'rubro') {
        const p=P.paquete(body.rubro);
        if (!P.permitido(config,p.id)) throw new ErrorMultirubro(403,'Este paquete no está habilitado en la licencia.');
        await L.sql.transaction(P.consultasSemilla(L.sql,usuario.e,p));
        const actualizados=await alDia(usuario.e,true);
        await L.audit(req,usuario,'activar_rubro','multirubro',p.id,{version:p.version,...(actualizados.length?{actualizados}:{})});
        return res.json({ config:await repo.ajustes(),catalogos:await catalogo.listar() });
      }
      if (body.accion==='plantilla') {
        if (!P.permitido(config,body.rubro)) throw new ErrorMultirubro(403,'El rubro no está habilitado en la licencia.');
        const fila=await repo.guardarPlantilla(body);
        await L.audit(req,usuario,'plantilla','multirubro',body.rubro+'/'+body.tipo);
        return res.json({config:fila});
      }
      if (body.accion === 'ajustes') {
        if (body.ia!=='desactivada') exigir('ia');
        const config = await repo.guardarAjustes(body);
        await L.audit(req,usuario,'configurar','multirubro',null,{ ia:config.ia,formato:config.formato_codigo });
        return res.json({ config });
      }
      const fila = await catalogo.guardar(body);
      await L.audit(req, usuario, 'catalogo', 'multirubro', fila.codigo, { clase: fila.clase, archivado: fila.archivado });
      return res.json({ fila });
    }
    if (['transicion','guardar'].includes(body.accion)) {
      if(body.destino==='Obsoleto' && (await L.sql`select 1 from sv_productos where emp=${usuario.e}
        and clave=${'mr/'+String(body.id).toLowerCase()} and token is not null`).length)
        throw new ErrorMultirubro(409,'Retira primero la publicación en Supervisión.');
      const p=await require('./_supervision').protegido(L.sql,usuario,'mr/'+String(body.id).toLowerCase());
      if(p && (p.autor!==usuario.id || (body.accion==='transicion' && body.destino!=='Borrador')))
        throw new ErrorMultirubro(403,'Producto asignado. Usa Supervisión para revisarlo.');
    }
    if (body.accion==='transicion') {
      exigir('control');
      const cambio=await documentos.transicion(body.id,body.revision,body.destino,body.comentario);
      // el registro de auditoría único: el cambio de estado de un proceso queda igual que el de un documento
      await L.audit(req,usuario,'update','multirubro',cambio.codigo,{estado:cambio.estado,de:cambio.anterior,version:cambio.version,
        titulo:cambio.nombre,proceso:body.id,...(typeof body.comentario==='string'&&body.comentario.trim()?{comentario:body.comentario.trim().slice(0,300)}:{})});
      return res.json({cambio});
    }
    if (!L.canWrite(usuario)) throw new ErrorMultirubro(403,'Se requieren permisos de edición.');
    if (body.accion === 'analizar') {
      if (body.asistencia===true) exigir('ia');
      const opciones = (await catalogo.listar()).filter(x=>!x.archivado);
      opciones.push(...P.publicos().filter(p=>P.permitido(config,p.id)).map(p=>({clase:'rubro',codigo:p.id,nombre:p.nombre})));
      const ia = crearIA({ sql:L.sql,emp:usuario.e });
      return res.json({ analisis:await repo.analizar(body, datos=>enriquecer({...datos,opciones},ia), P.sinonimos(config.rubros)) });
    }
    if (body.accion === 'confirmar') {
      if (Array.isArray(body.seleccion) && body.seleccion.some(x=>!P.permitido(config,x.rubro))) throw new ErrorMultirubro(403,'El rubro de la selección no está habilitado en la licencia.');
      const procesos = await repo.confirmar(body.id,body.seleccion);
      return res.json({ procesos });
    }
    if (body.accion === 'guardar') {
      const anterior=await repo.obtener(body.id);
      if (body.modelo?.proceso?.rubro!==anterior.modelo.proceso.rubro && !P.permitido(config,body.modelo?.proceso?.rubro)) {
        throw new ErrorMultirubro(403,'El rubro seleccionado no está habilitado en la licencia.');
      }
      const fila = await repo.guardar(body.id,body.revision,body.modelo);
      await L.audit(req,usuario,'update','multirubro',fila.codigo,{ revision:fila.revision });
      return res.json({ fila,ind:indicadores(fila.modelo) });
    }
    throw new ErrorMultirubro(400,'Acción desconocida.');
  } catch (error) {
    if (error instanceof ErrorMultirubro) return res.status(error.status).json({ error:error.message });
    L.fail(res,error);
  }
};
