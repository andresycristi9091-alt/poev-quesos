const { createHash,randomUUID } = require('node:crypto');
const { interpretar } = require('./lectura');
const { candidatos,normalizarDerivados,norm } = require('./interpretar');
const { modelo,finalizar,PENDIENTE } = require('./modelo');
const { ErrorMultirubro,CODIGO,catalogos } = require('./catalogos');
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const idValido = id => {
  if (typeof id !== 'string' || !UUID.test(id)) throw new ErrorMultirubro(400,'Identificador inválido.');
  return id;
};
const LIMIT_JSON = 1200000;
const FORMA = /^(?=[A-Z0-9_{}-]{7,58}$)(?=.*\{NNN\})(?:[A-Z0-9_-]|\{(?:AREA|TIPO|NNN)\})+$/;
function json(x) {
  const texto = JSON.stringify(x);
  if (Buffer.byteLength(texto) > LIMIT_JSON) throw new ErrorMultirubro(413,'El análisis es demasiado grande. Divide el material en partes más pequeñas.');
  return texto;
}
function validado(nuevo) {
  const parsed = modelo.safeParse(nuevo);
  if (!parsed.success) {
    const p = parsed.error.issues[0];
    throw new ErrorMultirubro(400,'Revisa ' + (p.path.join('.') || 'el modelo') + '. ' + p.message);
  }
  return parsed.data;
}
function acceso(sql,usuario) {
  const { e:emp } = usuario;
  if (!emp) throw new ErrorMultirubro(401,'Vuelve a iniciar sesión.');

  async function ajustes() {
    const [config] = await sql`select formato_codigo,ia,rubros,licencia,to_jsonb(mr_organizaciones)->'plantillas' plantillas from mr_organizaciones where emp=${emp}`;
    return config || { formato_codigo:'{AREA}-{TIPO}-{NNN}',ia:'desactivada',rubros:[],licencia:null,plantillas:{} };
  }
  async function guardarAjustes(datos) {
    const { formato_codigo,ia } = datos;
    if (!FORMA.test(formato_codigo??'') || !['desactivada','gratuita','pago'].includes(ia)) {
      throw new ErrorMultirubro(400,'Revisa el formato de código. Debe incluir {NNN}.');
    }
    await sql`insert into mr_organizaciones(emp,formato_codigo,ia) values(${emp},${formato_codigo},${ia})
      on conflict(emp) do update set formato_codigo=excluded.formato_codigo,ia=excluded.ia`;
    return ajustes();
  }
  async function guardarPlantilla(datos) {
    const {rubro,tipo,secciones,obligatorias}=datos;
    const nombre=typeof datos.nombre==='string'?datos.nombre.trim():null;
    const valida=x=>Array.isArray(x)&&x.length<=30&&x.every(k=>typeof k==='string'&&/^[a-z][a-z0-9_]{1,59}$/.test(k));
    if (!rubro || !CODIGO.test(tipo||'') || !nombre || nombre.length>120 || !valida(secciones) || !secciones.length ||
        !valida(obligatorias) || !obligatorias.every(k=>secciones.includes(k))) {
      throw new ErrorMultirubro(400,'Revisa el tipo y las secciones de la plantilla.');
    }
    const key=rubro+'/'+tipo;
    const configuracion={ nombre,secciones:[...new Set(secciones)],obligatorias:[...new Set(obligatorias)] };
    await sql`insert into mr_organizaciones(emp,plantillas) values(${emp},jsonb_build_object(${key}::text,${json(configuracion)}::jsonb))
      on conflict(emp) do update set plantillas=mr_organizaciones.plantillas||excluded.plantillas`;
    return ajustes();
  }
  async function verAnalisis(id) {
    const [fila] = await sql`select id,nombre,blob,contenido,candidatos from mr_analisis where emp=${emp} and id=${idValido(id)}`;
    if (!fila) throw new ErrorMultirubro(404,'No se encontró ese análisis.');
    return fila;
  }
  async function analizar({ nombre,blob,nota,asistencia }, enriquecer, sinonimos = {}) {
    const archivo = (typeof nombre === 'string' ? nombre : '').trim().replace(/[\u0000-\u001f/\\]/g,'_').slice(0,170);
    let bytes, mime;
    if (typeof nota === 'string' && nota.trim()) {
      if (Buffer.byteLength(nota) > 120000) throw new ErrorMultirubro(413,'La nota es demasiado extensa.');
      bytes = Buffer.from(nota);
      nombre = (archivo || 'Nota') + '.txt';
      blob = null;
      mime = 'text/plain';
    } else {
      nombre = archivo;
      if (!archivo || typeof blob !== 'string' || !/^[A-Za-z0-9_-]{6,80}$/.test(blob)) throw new ErrorMultirubro(400,'Selecciona un archivo o escribe una nota.');
      const [original] = await sql`select encode(data,'base64') bytes,mime from blobs where emp=${emp} and id=${blob}`;
      if (!original) throw new ErrorMultirubro(404,'No se encontró el archivo en esta organización.');
      bytes = Buffer.from(original.bytes,'base64');
      mime = original.mime;
    }
    const config = await ajustes();
    const hash = createHash('sha256').update(bytes).update('\0'+nombre.split('.').at(-1).toLowerCase())
      .update('\0'+JSON.stringify([3,config.ia,!!asistencia,sinonimos])).digest('hex');
    const [previo] = await sql`select id,nombre,blob,contenido,candidatos from mr_analisis where emp=${emp} and hash=${hash}`;
    if (previo) return previo;
    const contenido = await interpretar(nombre,bytes);
    let detectados = candidatos(contenido,sinonimos);
    if (enriquecer && asistencia === true) {
      const resultado = await enriquecer({ doc:contenido,bytes,mime,config,detectados });
      detectados = resultado.candidatos;
      contenido.asistencia = resultado.estado;
    }
    const id = randomUUID();
    const [filas] = await sql.transaction([
      sql`insert into mr_analisis(emp,id,hash,nombre,blob,contenido,candidatos)
        values(${emp},${id},${hash},${nombre},${blob},${json(contenido)}::jsonb,${json(detectados)}::jsonb)
        on conflict(emp,hash) do update set hash=excluded.hash
        returning id,nombre,blob,contenido,candidatos`,
      sql`insert into docs(emp,col,id,data) select ${emp},'fuentes','MR-'||id::text,
        jsonb_build_object('titulo',nombre,'archivo',nombre,'blob',blob,'tipo','Fuente de análisis','estado','por revisar','origen','observado','orig','observado')
        from mr_analisis where emp=${emp} and hash=${hash} and blob is not null
        on conflict(emp,col,id) do nothing`
    ]);
    return filas[0];
  }
  async function confirmar(id,seleccion) {
    if (!Array.isArray(seleccion) || !seleccion.length || seleccion.length > 40) throw new ErrorMultirubro(400,'Selecciona uno o más procesos.');
    const analisis = await verAnalisis(id);
    const permitidos = await catalogos(sql,emp).listar();
    const vistos = new Set();
    const lote = seleccion.map(({ indice,tipo,etapa,rubro,productos,nombre }) => {
      const x = analisis.candidatos.find(c => c.indice === indice);
      if (!x || vistos.has(indice) || !CODIGO.test(tipo || '') ||
          !permitidos.some(c => c.clase==='tipo' && c.codigo===tipo && !c.archivado) && tipo!=='FP') {
        throw new ErrorMultirubro(400,'Revisa la selección y el tipo de documento.');
      }
      if (etapa && !permitidos.some(c => c.clase==='etapa' && c.codigo===etapa && !c.archivado)) {
        throw new ErrorMultirubro(400,'Selecciona una etapa activa de la organización.');
      }
      if (!Array.isArray(productos) || productos.some(p=>!permitidos.some(c=>c.clase==='producto' && c.codigo===p && !c.archivado))) {
        throw new ErrorMultirubro(400,'Selecciona productos o servicios activos de la organización.');
      }
      if (typeof nombre !== 'string' || !nombre.trim() || nombre.length > 240 || typeof rubro !== 'string' || !rubro ||
          !/^[a-z][a-z0-9_-]{0,49}$/.test(rubro)) {
        throw new ErrorMultirubro(400,'Confirma el nombre y el rubro del procedimiento.');
      }
      vistos.add(indice);
      const m = structuredClone(x.modelo);
      const p = m.proceso;
      if (p.nombre !== nombre.trim()) {
        delete m.trazabilidad.evidencia_por_campo['proceso.nombre'];
        delete m.trazabilidad.confianza_por_campo['proceso.nombre'];
      }
      Object.assign(p,{ nombre:nombre.trim(),area_etapa:etapa||PENDIENTE,rubro,productos_aplica:[...new Set(productos)] });
      return { id:randomUUID(),indice,tipo,etapa:etapa||'GEN',modelo:finalizar(m) };
    });
    const [, , filas] = await sql.transaction([
      sql`select id from empresas where id=${emp} for update`,
      sql`with registros as (
        select x.*,row_number() over(order by x.indice) orden
        from jsonb_to_recordset(${json(lote)}::jsonb) as x(id uuid,indice int,tipo text,etapa text,modelo jsonb)
        where not exists(select 1 from mr_procesos p where p.emp=${emp} and p.analisis=${id} and p.candidato=x.indice)
      ), inicio as (
        select coalesce(max(substring(d.id from '-([0-9]{1,12})$')::bigint),0) primero
        from docs d where d.emp=${emp} and d.col='poev'
      ), numeros as (
        insert into mr_organizaciones(emp,siguiente)
        select ${emp},(select primero from inicio)+count(*) from registros having count(*)>0
        on conflict(emp) do update
          set siguiente=greatest(mr_organizaciones.siguiente,(select primero from inicio))+(select count(*) from registros)
        returning siguiente,formato_codigo
      ), codificados as (
        select r.*,replace(replace(replace(n.formato_codigo,'{AREA}',r.etapa),'{TIPO}',r.tipo),'{NNN}',
          lpad((n.siguiente-(select count(*) from registros)+r.orden)::text,
            greatest(3,length((n.siguiente-(select count(*) from registros)+r.orden)::text)),'0')) codigo
        from registros r cross join numeros n
      ), nuevos as (
      insert into mr_procesos(emp,id,codigo,tipo,modelo,analisis,candidato)
      select ${emp},id,codigo,tipo,jsonb_set(
        jsonb_set(modelo,'{proceso,codigo}',to_jsonb(codigo)),
        '{trazabilidad,campos_pendientes}',(modelo#>'{trazabilidad,campos_pendientes}')-'proceso.codigo'
      ),${id},indice from codificados returning id)
      insert into sv_productos(emp,clave,autor)
        select ${emp},'mr/'||id::text,${usuario.id||0} from nuevos where ${!!usuario.id}`,
      sql`select id,codigo,tipo,estado from mr_procesos where emp=${emp} and analisis=${id} and candidato=any(${[...vistos]}::int[]) order by candidato`
    ]);
    return filas;
  }
  async function listar(buscar = '', limite = 100) {
    const palabras=norm(String(buscar || '').slice(0,200)).split(' ').filter(Boolean).slice(0,12);
    return sql`select id,codigo,tipo,estado,version,vigente,actualizada,modelo#>>'{proceso,nombre}' nombre,
      modelo#>>'{proceso,area_etapa}' etapa,modelo#>>'{proceso,rubro}' rubro
      from mr_procesos where emp=${emp} and not exists (
        select 1 from unnest(${palabras}::text[]) palabra where position(palabra in
          translate(lower(codigo||' '||tipo||' '||estado||' '||modelo::text),'áéíóúñü','aeiounu'))=0
      ) order by actualizada desc limit ${limite}`;
  }
  async function obtener(id) {
    const [fila] = await sql`select p.id,p.codigo,p.tipo,p.estado,p.version,p.vigente,p.revision,p.modelo,p.actualizada,p.analisis,p.candidato,a.blob,a.nombre
       from mr_procesos p left join mr_analisis a on a.emp=p.emp and a.id=p.analisis where p.emp=${emp} and p.id=${idValido(id)}`;
    if (!fila) throw new ErrorMultirubro(404,'No se encontró ese proceso.');
    return fila;
  }
  async function guardar(id,revision,nuevo) {
    const anterior = await obtener(id);
    if (anterior.estado !== 'Borrador' && anterior.estado !== 'En validación') {
      throw new ErrorMultirubro(409,'Abre un borrador para editar este proceso.');
    }
    const m = validado(nuevo);
    m.proceso.codigo = anterior.codigo;
    m.proceso.version = String(anterior.version);
    const fotos=m.proceso.metadatos_rubro.fotos_por_paso;
    if (fotos!==undefined) {
      if (!fotos || typeof fotos!=='object' || Array.isArray(fotos) || Object.values(fotos).some(x=>typeof x!=='string') ||
          Object.keys(fotos).some(k=>!m.pasos.some(p=>p.id===k))) throw new ErrorMultirubro(400,'Revisa la foto de cada paso.');
      const ids=[...new Set(Object.values(fotos))];
      if (ids.length>20) throw new ErrorMultirubro(400,'Cada procedimiento admite hasta 20 fotos.');
      if (ids.length) {
        const [r]=await sql`select count(*)::int n from blobs where emp=${emp} and id=any(${ids})
          and mime in ('image/png','image/jpeg') and octet_length(data)<1000000`;
        if (r.n!==ids.length) throw new ErrorMultirubro(400,'Faltan fotos de la organización o alguna supera 1 MB.');
      }
    }

    const rastreo = structuredClone(anterior.modelo.trazabilidad);
    for (const r of Object.keys(rastreo.evidencia_por_campo)) {
      const leer = x=>r.split('.').reduce((valor,k)=>valor?.[k],x);
      if (JSON.stringify(leer(m)) !== JSON.stringify(leer(anterior.modelo))) {
        delete rastreo.evidencia_por_campo[r]; delete rastreo.confianza_por_campo[r];
      }
    }
    m.trazabilidad = rastreo;
    normalizarDerivados(m);
    const [fila] = await sql`update mr_procesos set modelo=${json(finalizar(m))}::jsonb,revision=revision+1,actualizada=now()
      where emp=${emp} and id=${id} and revision=${Number.isInteger(revision)?revision:-1}
      returning revision`;
    if (!fila) throw new ErrorMultirubro(409,'El proceso cambió. Recarga antes de volver a guardar.');
    return obtener(id);
  }
  return { ajustes,guardarAjustes,guardarPlantilla,analizar,verAnalisis,confirmar,listar,obtener,guardar };
}
module.exports = { acceso,idValido,json };
