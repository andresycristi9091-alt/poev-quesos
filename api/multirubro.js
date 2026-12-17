const L = require('./_lib');
const { catalogos, ErrorMultirubro } = require('../lib/multirubro/catalogos');
const { acceso } = require('../lib/multirubro/repositorio');
const { crearIA,enriquecer } = require('../lib/multirubro/ia');
const { indicadores } = require('../lib/multirubro/interpretar');

module.exports = async (req,res) => {
  L.nocache(res);
  try {
    await L.ensure();
    const usuario = await L.me(req);
    if (!usuario) throw new ErrorMultirubro(401, 'Vuelve a iniciar sesión.');
    const [tabla] = await L.sql`select to_regclass('mr_procesos') is not null disponible`;
    if (!tabla.disponible) throw new ErrorMultirubro(503, 'El módulo multirubro aún no está habilitado.');
    const catalogo = catalogos(L.sql,usuario.e);
    const repo = acceso(L.sql,usuario);
    const q = req.query || {};
    if (req.method === 'GET') {
      if (q.proceso) {
        const fila = await repo.obtener(q.proceso);
        return res.json({ fila,ind:indicadores(fila.modelo) });
      }
      if (q.analisis) return res.json({ analisis:await repo.verAnalisis(q.analisis) });
      return res.json({ catalogos:await catalogo.listar(),procesos:await repo.listar(q.buscar),config:await repo.ajustes() });
    }
    if (req.method !== 'POST') throw new ErrorMultirubro(405, 'Método no permitido.');
    const body = await L.body(req);
    if (['catalogo','ajustes'].includes(body.accion)) {
      if (!L.isAdmin(usuario) || usuario.cambiar) throw new ErrorMultirubro(403,'Solo la administración puede cambiar estos ajustes.');
      if (body.accion === 'ajustes') {
        const config = await repo.guardarAjustes(body);
        await L.audit(req,usuario,'configurar','multirubro',null,{ ia:config.ia,formato:config.formato_codigo });
        return res.json({ config });
      }
      const fila = await catalogo.guardar(body);
      await L.audit(req, usuario, 'catalogo', 'multirubro', fila.codigo, { clase: fila.clase, archivado: fila.archivado });
      return res.json({ fila });
    }
    if (!L.canWrite(usuario)) throw new ErrorMultirubro(403,'Se requieren permisos de edición.');
    if (body.accion === 'analizar') {
      const opciones = (await catalogo.listar()).filter(x=>!x.archivado);
      const ia = crearIA({ sql:L.sql,emp:usuario.e });
      return res.json({ analisis:await repo.analizar(body, datos=>enriquecer({...datos,opciones},ia)) });
    }
    if (body.accion === 'confirmar') {
      const procesos = await repo.confirmar(body.id,body.seleccion);
      return res.json({ procesos });
    }
    if (body.accion === 'guardar') {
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
