# Cómo agregar un rubro

Los paquetes se definen en `paquetes/` y se validan al iniciar la API. El núcleo usa sus identificadores y configuración.

1. Copia un archivo de ejemplo, como `paquetes/clinico.v1.json`, con un identificador nuevo y un nombre visible. El archivo debe seguir el patrón `identificador.v1.json`.
2. Ajusta `etapas` y `productos`. Cada elemento necesita código y nombre. Puedes agregar orden y color. Usa códigos estables para los elementos que luego se referencian por código.
3. Define los `tipos`, sus `secciones` y cuáles son `obligatorias`. Puedes utilizar claves como `objetivo`, `alcance`, `responsable`, `plazo` y `normativa`. También puedes referenciar claves propias de `metadatos`.
4. Agrega referencias normativas, vocabulario distintivo en `senales` y sinónimos de encabezados cuando el rubro los necesite. Los paquetes existentes muestran la estructura de cada clave. Las referencias sirven como configuración de la organización y se distinguen de la normativa que se extrae del archivo.
5. Ejecuta `npm test` y prueba la activación del paquete en una organización de ensayo. Para publicar una revisión crea `identificador.v2.json` con el mismo identificador y nueva versión. Volver a activar el paquete agrega sus códigos nuevos y conserva los catálogos editados.

## Alta y licencia

El campo `datos.rubro` de la orden firmada `empresa.crear` instala el paquete durante la creación. La orden `rubros.listar` devuelve las opciones para un selector en la Supersuite. El administrador también puede activar un paquete desde **Configuración → Catálogos y rubros**. El comando de alta desde consola acepta el mismo identificador mediante `--rubro`.

La orden firmada `plan.cambiar` recibe `usuariosMax`, una lista `rubros` y una lista `modulos`. La captura y revisión (`procesos`) se incluye en todas las licencias. Los demás módulos configurables son `ia`, `salidas` y `control`. Reducir el cupo por debajo de los usuarios existentes requiere liberar esos accesos primero.

Ejemplo de datos para una licencia de laboratorio de ocho usuarios

```json
{
  "usuariosMax": 8,
  "rubros": ["clinico", "generico"],
  "modulos": ["procesos", "salidas", "control"]
}
```

Desde **Plantillas de documentos del rubro** puedes ajustar el nombre, las secciones y su obligatoriedad para una combinación de rubro y tipo. La versión aprobada conserva la plantilla usada al firmar.
