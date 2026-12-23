# Kairoth · Estandarización y eficiencia operativa

**Kairoth es un proyecto de Aether.** App web (PWA) para levantar los procesos de una empresa, armar y aprobar sus procedimientos (POEV), generar diagramas de flujo y producir material de capacitación.

- Producción: https://www.kairoth.online (Vercel + Neon Postgres). Cada cambio en `main` se publica solo.
- **Multiempresa**: una instalación atiende a varias empresas, cada una aislada y con un cupo configurable de accesos (3 por defecto). Las empresas se habilitan desde la Supersuite de Aether con órdenes firmadas; Kairoth no tiene superusuarios.

| Documento | Contenido |
|---|---|
| [`docs/SUPERVISION.md`](docs/SUPERVISION.md) | Permisos, revisiones, chat y fichas públicas por QR |
| [`docs/FUNCIONES.md`](docs/FUNCIONES.md) | Qué hace cada pantalla |
| [`docs/MOVIL.md`](docs/MOVIL.md) | Las dos apps del teléfono: Kairoth completa y Kairoth Terreno |
| [`docs/AUDITORIA_DISENO.md`](docs/AUDITORIA_DISENO.md) | Diseño y experiencia de uso: hallazgos medidos, cambios y pendientes |
| [`docs/IMPLEMENTACION.md`](docs/IMPLEMENTACION.md) | Instalación, alta de empresas y configuración estándar |
| [`docs/SUPERSUITE.md`](docs/SUPERSUITE.md) | Órdenes de la Supersuite y migración multiempresa |
| [`docs/AUDITORIA_TECNICA.md`](docs/AUDITORIA_TECNICA.md) | Seguridad, rendimiento, dependencias y operación: hallazgos, cambios y pendientes |
| [`docs/ANALISIS_MULTIRUBRO.md`](docs/ANALISIS_MULTIRUBRO.md) | Análisis por módulo y hoja de ruta para un Kairoth multirubro universal |

## En pocas palabras
- **Procesos**: cada etapa se levanta con su ficha (SIPOC, actividades, decisiones, responsables).
- **Documentos**: editor por secciones, versiones, PDF y Word, ficha de estación con QR, modo capacitación y evaluación.
- **Control documental**: lista maestra, aprobación con firma electrónica, versión vigente, comparación de versiones y revisión periódica. Las reglas las aplica el servidor.
- **Diagramas**: se dibujan solos, se ven en vertical u horizontal BPMN y se descargan en SVG, PNG, BPMN 2.0 (Bizagi, Camunda, bpmn.io) o en un ZIP. La revisión del modelo indica qué le falta a cada flujo.
- **Máquinas**: una ficha por máquina que cruza sus manuales con lo observado en planta y genera el manual de operación final. Se anota rápido con texto o fotos; la app reconoce qué es cada cosa y a qué máquina va.
- **App del teléfono**: todo Kairoth instalado en Android o iPhone, a pantalla completa y con los mismos permisos. Se instala desde *Menú → App del teléfono* o con el archivo de Android ([`android/`](android/README.md)).
- **App para anotar en planta (Kairoth Terreno, `/movil/`)**: se instala aparte en el teléfono para anotar en planta con una mano: foto, nota, proceso paso a paso con fotos o archivo. Guarda todo primero en el teléfono, también sin señal, y lo envía solo a «Por clasificar», donde se ordena en el PC. Ver [`docs/MOVIL.md`](docs/MOVIL.md).
- **Pedido de insumos**: guarda el programa semanal de producción en Excel, propone la semana que falta pedir (en Inicio, con un clic) y avisa si el programa cambia después; calcula el pedido por SKU con las recetas por tina (tinas por producto, sobrante y envases), con desglose, historial y descarga en Excel. Antes de pedir contrasta el programa, las recetas, el Libro de Producto y lo que se pide, y dice qué no cuadra. Lleva el inventario de esos insumos: tomas de inventario, recepción de pedidos, descuento del consumo y, si se activa, pedir solo lo que falta.
- **Detenciones**: se escriben las horas de llenado y fin de moldeado de cada producción y sale la planilla diaria de detenciones por tina (aclarado, CIP, esperas y fallas), con lo que falta por revisar. Las horas también se leen de la foto de las planillas, con lo dudoso marcado para confirmar. El Excel de la planta trae los días listos con su macro, o se copian, y se imprime.
- **Auditoría, respaldo y uso sin conexión**: todo cambio queda registrado; respaldo completo en ZIP; consulta en modo lectura si se corta la red.

## Estructura
```
public/              App (HTML, JS y CSS sin compilar)
  movil/             Kairoth Terreno, la app del celular (página, estilos y manifiesto propios)
  app.js             Pantallas principales, rutas y editor de documentos
  inicio.js          Inicio (próxima acción, bienvenida, indicadores, mapa de etapas) y Pendientes
  etapa-rapida.js    Crear etapa sin salir de la pantalla (Inicio, Nuevo documento, editor, Subir y armar)
  navegacion.js      Lateral (224/64 px), menú y barra inferior del teléfono, cabecera y botón «atrás» de Android (estilos en navegacion.css)
  instalar.js        App del teléfono: botón, pasos por equipo, código QR y tarjeta en Inicio
  capturar.js        Capturar: foto, nota, archivo o análisis, con la máquina o etapa de donde se abre
  evaluacion.js      Evaluación común de requisitos: qué impide enviar, qué impide aprobar y sugerencias (compartida con el servidor)
  shim.js            Inicio de sesión, Mi cuenta, sincronización y copia sin conexión
  extra.js           Subir y armar, motor de borradores, ayudas y preferencias
  pro.js             PDF, ficha de estación, modo capacitación, procesos nuevos, empresa
  procesos.js        Levantamiento de procesos y SIPOC
  flujos.js          Diagramas de flujo (SVG y BPMN 2.0)
  control.js         Lista maestra, revisión periódica y auditoría
  supervision.js     Supervisión, tablero kanban, Mi trabajo, ficha y evaluación de cada persona
  revisiones.js      Reglas de la revisión con observaciones, responsables, plazos y métricas (compartidas con el servidor)
  ajustes.js         Configuración
  borrar.js          Borrar datos y estado del sistema
  doc-simple.js      Documentos en pocos pasos: crear con la lista de pasos, varias fotos juntas, lo que falta por tarea
  proceso-simple.js  Procesos en pocos pasos: varias etapas de una vez, actividades como lista y qué falta de cada etapa
  pedido.js          Pedido de insumos: lee el programa en Excel (JSZip), calcula tinas y recetas, y escribe el Excel del pedido
  planillas.js       De la foto de las planillas al día de Detenciones: contraste de dos lecturas y reglas
  detenciones.js     Detenciones diarias por tina: de las horas de producción a la planilla, la copia para el Excel y la impresión
  maquinas.js        Fichas de máquinas: manuales, observación en planta, cruce y manual final
  cruce.js           Lógica del cruce manual ↔ planta y del reconocimiento de anotaciones (sin interfaz)
  buscar.js          Búsqueda global
  asistente.js       Asistente: preguntas de «¿cómo hago…?» respondidas con la ayuda de Kairoth
  secciones.js       Estructura de secciones (compartida con el servidor)
  vendor/            Librerías y tipografía de terceros, con sus licencias
  marca/             Logos de Kairoth (solo para la interfaz)
  capturas/          Pantallas de ejemplo que muestran el manifiesto y la página para instalar la app
  descargas/         App de Android firmada (kairoth.apk)
  .well-known/       Certificado de la app de Android que el sitio reconoce
android/             Proyecto de la app de Android (abre el sitio a pantalla completa)
api/                 Funciones de servidor (Vercel), todas filtradas por la empresa de la sesión
  auth.js            Usuarios, roles, activación, contraseñas (scrypt), bloqueo y sesión
  db.js              Datos, permisos, control documental y sincronización incremental
  revision.js        Devolver con observaciones, comentar, corregir, verificar y asignar responsable y plazo
  equipo.js          Equipo en línea, actividad por persona y evaluaciones del desempeño
  audit.js           Registro de auditoría y errores de la app
  blob.js            Fotos y archivos (máx. 4 MB; el tipo de imágenes y PDF se comprueba por sus primeros bytes)
  salud.js           Estado del servicio para monitoreo (sin sesión, sin datos de empresas)
  asistente.js       Asistente de ayuda (la búsqueda y la llamada a la IA están en lib/asistente.js)
  supersuite/        Órdenes firmadas de la Supersuite
  _lib.js            Sesión, permisos, auditoría, tablas y migración
scripts/orden.js     Envía una orden firmada como la Supersuite (npm run orden)
scripts/dev.js       Servidor local con base en memoria y datos ficticios (npm run dev)
scripts/semilla.js   Datos ficticios de prueba (cuatro empresas de demostración)
scripts/verificar.js Sintaxis, recursos sin conexión y cabeceras de seguridad (npm run verificar)
.github/workflows/   Pruebas en cada pull request y aviso si Vercel no publica main
test/                Pruebas con Postgres en memoria (PGlite)
test-e2e/            Pruebas en navegador (Playwright) sobre el servidor local
docs/AVANCE.md       Registro de avance de las mejoras por fases
datos-iniciales/     Datos con que partió la planta original (la app no los carga)
vercel.json          Rutas y cabeceras de seguridad (CSP, HSTS, noindex)
```

## Desarrollo y pruebas
```bash
npm install
```
```bash
npm run verificar
```
```bash
npm test
```
GitHub corre lo mismo (más `npm audit` y las pruebas en navegador) en cada pull request: flujo *Pruebas*.

Las pruebas usan un Postgres en memoria: no necesitan Neon ni tocan producción. Cubren la migración, el aislamiento entre empresas, el tope de accesos, las órdenes de la Supersuite, la validez de cada diagrama BPMN, la revisión del modelo, el cruce de máquinas y la evaluación común de requisitos (incluido el rechazo de una aprobación con pendientes en el servidor).

Servidor local con datos ficticios (no usa Neon, no envía nada fuera del equipo; la base se borra al cerrarlo):
```bash
npm run dev
```
Abre http://localhost:5173. Todos los usuarios usan la contraseña `Prueba-Local-2026`: `demo.admin`, `demo.editor` y `demo.lector` (Lácteos Ficticios Demo, con 11 etapas, 9 borradores y 2 etapas por verificar), `vacia.admin` (empresa sin datos), `eq.supervisora`, `eq.ana` y `eq.bruno` (Quesería Ficticia Equipo: supervisión, tablero, observaciones, plazos y evaluaciones) y `ver.admin`, `ver.aprobador`, `ver.editor` (Conservas Ficticias Demo, con versiones aprobadas, en revisión y obsoletas).

Pruebas en navegador (necesitan Playwright con Chromium en el equipo; si no está, se omiten):
```bash
npm run test:e2e
```
Recorren Inicio → Continuar Recepción → resolver un pendiente → volver a Inicio, la navegación a etapas (recarga, atrás, adelante, carga lenta, dirección inválida), los indicadores, la bienvenida según estado y permisos, la conciliación de etapas y el mapa con 11 y 25 etapas en 360 a 1920 px, y la supervisión (menú según el permiso, presencia en línea, devolver arrastrando en el tablero, verificar correcciones, evaluaciones y 360 px sin desplazamiento lateral). Con `CAPTURAS=carpeta` guardan capturas.

## Variables de entorno
En Vercel, de tipo «sensible»; nunca en el código.

| Variable | Uso |
|---|---|
| `DATABASE_URL` | Conexión a Neon |
| `AUTH_SECRET` | Texto largo aleatorio para firmar las sesiones |
| `SUPERSUITE_WEBHOOK_SECRET` | Secreto compartido para firmar las órdenes. Sin él no se pueden crear empresas |
| `SUPERSUITE_URL`, `SUPERSUITE_KEY` | Opcionales: telemetría hacia la Supersuite (solo ids) |
| `KAIROTH_URL` | Opcional: dirección pública para los enlaces de activación |
| `GEMINI_API_KEY`, `GROQ_API_KEY` | Opcionales y gratuitas: con una de ellas el **Asistente** redacta las respuestas (sin ellas muestra las secciones de la ayuda). Gemini: crear la clave en https://aistudio.google.com/apikey · Groq: https://console.groq.com/keys. Si el Asistente dice que la clave fue rechazada, la columna `estado` de `mr_llamadas_ia` (operación `asistente`) guarda el motivo, p. ej. `403:API_KEY_SERVICE_BLOCKED`. También las usa el análisis de procedimientos (ver [Arquitectura](ARQUITECTURA.md)) |
| `GEMINI_PLANILLAS_MODEL` | Opcional: modelo que lee las fotos de planillas en **Detenciones** (por defecto `GEMINI_MODEL` o `gemini-flash-latest`; si no hay cuota, `gemini-flash-lite-latest`). Usa `GEMINI_API_KEY` |
| `GEMINI_ASISTENTE_MODEL`, `GROQ_ASISTENTE_MODEL` | Opcionales: modelo del Asistente (por defecto `gemini-flash-lite-latest` y `openai/gpt-oss-20b`). `KAIROTH_AI_PROVIDER=groq` prueba Groq primero. `KAIROTH_ASISTENTE=0` apaga la IA del Asistente (sigue con la ayuda local) |
| `KAIROTH_S3_ENDPOINT`, `KAIROTH_S3_BUCKET`, `KAIROTH_S3_KEY`, `KAIROTH_S3_SECRET` | Opcionales: guardan los archivos (fotos, PDF) en un almacenamiento S3-compatible (S3, R2, MinIO) en vez de en Postgres; `KAIROTH_S3_REGION` y `KAIROTH_S3_PREFIX` también opcionales. Los archivos antiguos se mueven con `npm run mover:archivos` (ver `lib/archivos.js`) |

## Desplegar
1. En Vercel: *Add New Project* con este repositorio. Framework: Other. Build command: vacío. Output directory: `public`.
2. Agregar `DATABASE_URL`, `AUTH_SECRET` y `SUPERSUITE_WEBHOOK_SECRET` y desplegar.
3. Crear la primera empresa con la orden `empresa.crear` (Supersuite o `npm run orden`) y abrir el enlace de activación que responde.

Cada cambio en `main` se publica solo. Para monitorear la disponibilidad, `GET /api/salud` responde 200 si la base contesta y 503 si no. El control *Verificar despliegue en Vercel* avisa si Vercel no lo publica y, con el secreto `VERCEL_DEPLOY_HOOK`, vuelve a desplegarlo. Detalle en [`docs/IMPLEMENTACION.md`](docs/IMPLEMENTACION.md), sección 4.

## Base de datos
Las tablas se crean solas la primera vez que se usa la API:
- `empresas(id, nombre, estado, max_usuarios ≤ 3, rut, origen, creada, actualizada)`
- `docs(emp, col, id, data jsonb, updated_at)` — datos de cada empresa por colección
- `blobs(emp, id, mime, data bytea, creado)` — fotos y archivos
- `users(id, emp, name, pw, role, sv, last_login, prev_login, cambiar, act_hash, act_exp)` — `act_hash` es el SHA-256 del enlace de activación; el enlace nunca se guarda
- `audit`, `auth_fail`, `ordenes` y `kairoth_meta`

**Migración multiempresa:** en una base con el esquema anterior, la primera llamada a la API de producción pasa todo a la empresa `principal`, en una transacción y una sola vez. Las vistas previas no migran. Ver [`docs/SUPERSUITE.md`](docs/SUPERSUITE.md), sección 4.

**Configuración y respaldos:** la colección `config` guarda un documento por grupo. Los respaldos incluyen además los registros históricos `personas`, `capac`, `tareas` y `bitacora` (módulos retirados), que conservan su código original.

## Roles y permisos
Los aplica el servidor y rigen solo dentro de la propia empresa.

En la app, el permiso `admin` se llama **Supervisor** y `editor`, **Creador de documentos** (los nombres internos no cambian, así que los usuarios existentes conservan su acceso).

| Acción | Solo lectura | Creador de documentos | Aprobador | Supervisor |
|---|:-:|:-:|:-:|:-:|
| Consultar documentos, fichas, modo capacitación y el tablero | ✔ | ✔ | ✔ | ✔ |
| Crear y editar borradores, procesos y fuentes | | ✔ | ✔ | ✔ |
| Enviar a revisión o crear una versión nueva | | ✔ | ✔ | ✔ |
| Ver lo que le observaron, marcarlo como corregido y su avance («Mi trabajo») | | ✔ | ✔ | ✔ |
| Tomar un documento sin responsable | | ✔ | ✔ | ✔ |
| Aprobar o dejar obsoleto (firma electrónica) | | | ✔ | ✔ |
| Devolver con observaciones, comentar, verificar o reabrir correcciones | | | ✔ | ✔ |
| Asignar responsable y plazo | | | ✔ | ✔ |
| Supervisión: bandeja de revisión, equipo en línea, avance y actividad de cada persona | | | ✔ | ✔ |
| Ver el registro de auditoría completo | | | ✔ | ✔ |
| Registrar evaluaciones del desempeño (y decidir si la persona las ve) | | | | ✔ |
| Modificar en el lugar un documento aprobado, mover o renombrar documentos con versiones u observaciones | | | | ✔ |
| Datos de la empresa, configuración y formato | | | | ✔ |
| Borrar documentos ya revisados o aprobados | | | | ✔ |
| Usuarios (máximo 3 accesos), estado del sistema | | | | ✔ |

**Supervisión.** Las observaciones, el responsable y el plazo de un documento solo se escriben por `api/revision.js` (un guardado normal no los puede cambiar ni borrar). Cada observación tiene tipo (falta, corregir, mejorar, sugerencia), lugar (sección o paso, con un botón que abre el editor ahí) y estado: *por corregir* → *corregida, por verificar* (lo marca quien elabora, con su respuesta) → *verificada* (lo confirma quien supervisa, que también puede reabrirla). Las rondas no se borran: quedan como historial. «En línea» = la app abierta en los últimos 75 segundos; la pantalla en que está cada persona solo la ve quien supervisa. El semáforo de cada persona no es un puntaje: dice qué mirar y por qué (plazos vencidos, observaciones sin corregir hace más de 3 días, sin actividad con trabajo pendiente). Las evaluaciones guardan una fotografía de los indicadores del momento.

Crear, suspender o reactivar empresas, ajustar su tope de accesos y recuperar el acceso de su administrador son órdenes de la Supersuite. Los cambios de permisos rigen en segundos en todos los equipos.

## Marca
Estética Aether: marino `#0E1A3A`, dorado `#E0B050`, crema `#F5F3EC` y tipografía Inter. Los logos de Kairoth se usan solo en la interfaz; los documentos, fichas, diagramas y respaldos llevan el logo y los datos de la empresa.

Por compatibilidad se mantiene el nombre interno `poev` (cookie de sesión y colección de documentos). La colección de productos se llamaba `quesos` hasta la Fase 3: la base se migra sola a `productos` una vez, y `public/compat.js` traduce lo que todavía llegue con el nombre antiguo (una pestaña abierta antes de actualizar, un respaldo descargado antes o una versión archivada), para que nadie pierda sus datos ni sus ajustes.

## Procedimientos multirubro

**Subir → Analizar procedimientos** detecta uno o más procedimientos en Word, PDF, Excel, CSV, notas y fotos. Cada candidato se confirma antes de crear un borrador. En **Procesos → Procedimientos importados** puedes revisar el origen, los campos pendientes y la evidencia, ajustar el modelo y exportar sus salidas.

Para probar con una base local descartable

1. Ejecuta `npm ci`, `npm test` y `npm run preview:multirubro` con Node.js 22.16 o posterior.
2. Abre `http://localhost:5173/#analizar` e inicia sesión como `daf.admin` con la contraseña de datos ficticios que imprime el servidor local.
3. Descarga `http://localhost:5173/muestra-daf.docx` y súbela en **Analizar material**. Confirma los seis candidatos en Adquisiciones. La muestra es sintética y conserva la estructura del caso descrito.
4. Abre **Compra Ágil**. Comprueba sus seis pasos y la alerta de 25 días declarados frente a 23 calculados. Prueba **Editar BPMN**, **SIPOC y RACI**, **Descargar PDF** y **Descargar Word**.
5. Completa objetivo y alcance e inicia **Enviar a validación → Validar y enviar a revisión → Aprobar y firmar**. El supervisor de la demo puede probar las tres transiciones. Para comprobar los permisos por separado, usa las cuentas `daf.editor` y `daf.validador`.
6. Desde **Configuración → Catálogos y rubros**, activa **Laboratorio clínico / Salud** y revisa sus etapas.

Consulta [Arquitectura](ARQUITECTURA.md) para las migraciones, la política de IA y la configuración de Preview. La guía [Cómo agregar un rubro](COMO_AGREGAR_UN_RUBRO.md) cubre paquetes, plantillas y licencias.
