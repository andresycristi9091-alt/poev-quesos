# Arquitectura de Kairoth multirubro

Kairoth conserva la PWA, las funciones Node.js en Vercel y el driver HTTP de Neon. La aplicación histórica y el análisis multirubro comparten sesión y organización. El análisis vive en **Procesos → Procedimientos importados** y en **Subir → Analizar procedimientos**.

## Organizaciones y catálogo

- `empresas` y `users.emp` siguen identificando la organización y su membresía. La API obtiene `emp` de la sesión firmada. Las consultas y las claves que relacionan análisis, procesos y versiones incluyen ese identificador.
- `mr_organizaciones` guarda rubros activos, licencia, formato de códigos, contador, política de IA y plantillas de la organización. `mr_catalogos` guarda etapas, productos y tipos con orden, color y archivo lógico. Las fichas existentes siguen en `docs`; proyectar una etapa nueva conserva el resto de sus campos.
- Los permisos de edición, validación y firma se verifican en el servidor. El validador puede pasar un proceso a revisión. La firma requiere un aprobador o administrador. Los cupos aprobados se aplican en la misma transacción que valida el alta de usuarios.
- El aislamiento usa el contexto obligatorio de la API y claves compuestas en Postgres. La instalación actual utiliza las credenciales de la aplicación para ejecutar consultas SQL.

## De la fuente al modelo

1. `lectura.js` convierte DOCX, PDF, XLSX, CSV y notas en bloques con ubicación. Las tablas conservan sus filas y columnas. El código tiene límites de páginas, tamaño, expansión ZIP y número de registros.
2. `interpretar.js` detecta secciones y tablas de pasos y genera candidatos. Las columnas reconocidas se mapean por reglas y sinónimos. Se conservan las citas y sus localizadores, y se informa la discrepancia entre el plazo declarado y la suma cuando las unidades son comparables.
3. `modelo.js` valida el esquema con Zod. El texto desconocido se marca con `[PENDIENTE DE VALIDACIÓN]`. Valores numéricos, booleanos o enumerados desconocidos usan `null`, con su ruta en el listado de pendientes. Se comprueba la integridad de identificadores y conexiones.
4. `ia.js` ofrece clasificación, extracción y visión a través de Gemini y Groq. Los datos propuestos deben coincidir con una cita del segmento. Una transcripción visual se etiqueta como evidencia por revisar. La organización habilita el plan y el usuario confirma cada envío. Se registran proveedor, operación, tokens, duración y resultado.
5. `mr_analisis` conserva el original, los bloques y los candidatos. La caché incluye organización, hash, formato, versión del algoritmo y política aplicable. Confirmar el mismo candidato dos veces devuelve el mismo borrador. Los cambios posteriores usan un número de revisión para evitar sobrescribir otra edición.

La primera tanda de cada organización comienza después del último correlativo histórico reconocible. El formato configurable incluye `{AREA}`, `{TIPO}` y `{NNN}`. Los códigos asignados son estables.

## Control documental y salidas

`mr_procesos` guarda el estado de trabajo. `mr_eventos` registra cada transición. Aprobar archiva una instantánea en `mr_versiones` con la firma del servidor y la plantilla usada. Al crear una versión nueva, la aprobada anterior sigue vigente hasta el reemplazo o retiro. Versionado, firma y retiro se escriben juntos.

Las salidas comparten el esquema universal. El editor BPMN usa carriles, auto-layout y tipos representables por el modelo. Guarda actividades, responsables, conexiones, etiquetas y posición de los pasos compatibles. También se generan Mermaid, SIPOC, RACI, Word y PDF. Las matrices y las fotos de POEV se guardan como datos del proceso.

## Migración y recuperación

Las migraciones `001` a `005` agregan tablas y configuración, y cargan las referencias de los catálogos existentes. En producción, el primer acceso a Multirubro las aplica bajo un candado de Postgres. La captura y revisión de procedimientos están disponibles para todas las organizaciones. Las licencias siguen definiendo los paquetes permitidos, la IA, las salidas y el control documental, y los administradores eligen qué paquetes incorporar a su catálogo.

La conversión histórica a multiempresa sigue en `api/_lib.js`. Para un ensayo o una instalación manual, crea una rama Neon de prueba y usa su conexión directa con permisos de migración.

```sh
npm ci
npm run migrate:multirubro -- up
npm run build
npm test
```

Define `KAIROTH_MIGRATION_URL` para la rama elegida antes de ejecutar. `npm run migrate:multirubro -- down` revierte una migración por vez y conserva las tablas del módulo con sufijo `_resguardo`. La reversión manual pausa la instalación automática. Ejecutar `up` manualmente recupera esos datos y reanuda la instalación automática. Los cambios proyectados en el catálogo histórico siguen siendo legibles por el código anterior. Para una validación completa, compara conteos, firmas, versiones vigentes, usuarios, fuentes y archivos de la copia antes y después. Documenta si corresponde asignar Alimentos – Lácteos a `principal` antes de activar el paquete.

## Respaldo y recuperación desde la aplicación

El ZIP de respaldo incluye los análisis, procesos, versiones, firmas, historial, catálogos y referencias de archivos de Multirubro. El JSON contiene los mismos datos y referencias. Las fotos y los originales viajan en la carpeta `archivos/` del ZIP.

La restauración requiere una cuenta administradora y añade los registros multirubro faltantes dentro de la organización de la sesión. Los registros existentes se conservan. La restauración se puede reintentar si falla un lote. El destino conserva su política de IA y su licencia.

## Vercel

El build copia los recursos del editor a `public/vendor/multirubro-v1`. Despliega la rama `feature/multirubro` como Preview. Las variables `KAIROTH_PREVIEW_DATABASE_URL` y `KAIROTH_PREVIEW_AUTH_SECRET` se configuran solo en Preview con una rama de prueba y una clave nueva. Una preview sin estas variables responde con estado 503 en la API. Para las órdenes de alta de esa vista usa `KAIROTH_PREVIEW_SUPERSUITE_WEBHOOK_SECRET`. La telemetría de Supersuite se desactiva en previews.

La aplicación usa `GEMINI_API_KEY` o `GEMINI_PAID_API_KEY` según la política de la organización. Groq usa `GROQ_API_KEY` o `GROQ_PAID_API_KEY`. Los modelos son configurables con `GEMINI_MODEL`, `GROQ_MODEL` y `GROQ_VISION_MODEL`. `KAIROTH_AI_PROVIDER` permite priorizar Gemini o Groq. La visión de PDF depende de Gemini. Groq puede servir de respaldo para imágenes cuando su modelo de visión está configurado.

## Alcance de las muestras

La muestra de DAF está generada a partir de los criterios de aceptación. Los casos de equipo que incluyen datos reales, calidad visual de OCR con proveedores activos y despliegue en la cuenta dueña deben ensayarse con los accesos correspondientes.
