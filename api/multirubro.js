const L = require('./_lib');
const { catalogos, ErrorMultirubro } = require('../lib/multirubro/catalogos');

module.exports = async (req,res) => {
  L.nocache(res);
  try {
    await L.ensure();
    const usuario = await L.me(req);
    if (!usuario) throw new ErrorMultirubro(401, 'Vuelve a iniciar sesión.');
    const [tabla] = await L.sql`select to_regclass('mr_catalogos') is not null disponible`;
    if (!tabla.disponible) throw new ErrorMultirubro(503, 'El módulo multirubro aún no está habilitado.');
    const catalogo = catalogos(L.sql, usuario.e);
    if (req.method === 'GET') return res.json({ catalogos: await catalogo.listar() });
    if (req.method !== 'POST') throw new ErrorMultirubro(405, 'Método no permitido.');
    const body = await L.body(req);
    if (body.accion !== 'catalogo') throw new ErrorMultirubro(400, 'Acción desconocida.');
    if (!L.isAdmin(usuario) || usuario.cambiar) throw new ErrorMultirubro(403, 'Solo la administración puede cambiar estos catálogos.');
    const fila = await catalogo.guardar(body);
    await L.audit(req, usuario, 'catalogo', 'multirubro', fila.codigo, { clase: fila.clase, archivado: fila.archivado });
    return res.json({ fila });
  } catch (error) {
    if (error instanceof ErrorMultirubro) return res.status(error.status).json({ error: error.message });
    L.fail(res,error);
  }
};
