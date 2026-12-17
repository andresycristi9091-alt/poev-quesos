# Kairoth · Registro de avance de las mejoras

Registro para retomar el trabajo desde el último resultado comprobado, sin repetir la auditoría completa.
Todo se hizo y probó en desarrollo, con datos ficticios; durante el trabajo no se tocaron datos reales. La fase 1 se publicó en producción el 17-12-2026, a pedido del responsable del proyecto (ver «Publicación en producción»).

## Estado al cierre de la fase 1 (17-12-2026)

- **Rama:** `claude/gracious-ptolemy-u880kf`, fusionada en `main` (pull request #15). Sin cambios de esquema de base de datos (no hay migración).
- **Producción:** publicada en www.kairoth.online el 17-12-2026. Comprobada desde fuera, sin iniciar sesión; falta probarla con un usuario real.
- **Fases 0 y 1:** implementadas y probadas automáticamente. **Fases 2 a 6:** pendientes.
- **Pruebas:** `npm test` → 44 de 44 (antes: 36 de 36, sin fallos previos). `npm run test:e2e` → 24 de 24 en Chromium sin ventana (incluye las correcciones de la revisión del pull request).
- **Pendiente de validar con personas:** todo lo que mide comprensión (tabla «Cómo comprobar si la experiencia se acerca al 10/10» del prompt maestro). No se ha hecho ningún piloto; no hay resultados con usuarios.

## Fase 0 · Referencia

- **Arquitectura:** app web sin compilar (`public/`, JavaScript, rutas con `#`), funciones de servidor en `api/` (Vercel) y Postgres (Neon). Sesión con cookie; roles lector, editor, aprobador y administrador; cada consulta filtrada por empresa. Los borradores sin guardar se respaldan en el equipo (`localStorage`); la copia sin conexión, en IndexedDB.
- **Entorno aislado:** `npm run dev` (nuevo, `scripts/dev.js`) levanta la app con un Postgres en memoria (PGlite) y datos ficticios (`scripts/semilla.js`). No usa Neon ni variables de producción (las borra al iniciar).
- **Datos ficticios:** «Lácteos Ficticios Demo» (11 etapas; 9 borradores: 2 con pasos y 7 sin levantar; 6 pasos sin foto; 2 documentos con etapas que no existen, EST y MOL; 3 datos por validar en 1 documento), «Empresa Vacía Demo» y «Conservas Ficticias Demo» (versión aprobada vigente, versión nueva en borrador con la anterior rigiendo, en revisión y obsoleta). Aislamiento comprobado (prueba `otra empresa no ve estas etapas ni documentos` y `test/multiempresa.test.js`).
- **Dónde se calculaba cada cosa (antes):** progreso en `progreso()` de `public/app.js` (secciones con texto, contaba un paso vacío como «Paso a paso» completo); pendientes en `pendCount()` (marcas en todo el documento) y `calidad()`; enviar a revisión sin condiciones; aprobar: el navegador exigía datos pendientes, fuentes, autorizaciones y secciones, y el servidor solo secciones vacías; la revisión del modelo del diagrama (`FLOW.revisar`) era otra lista distinta.
- **Pasos medidos por inspección en el entorno local (no son mediciones con personas):**

| Tarea | Antes | Después |
|---|---|---|
| Retomar el documento empezado en el primer dato que falta | Inicio → fila del documento → Editar → buscar el paso en el editor → tocar el campo (4 acciones y búsqueda manual) | Inicio → «Completar paso 2» (1 acción; el campo queda enfocado) |
| Encontrar un dato pendiente | El indicador no era un enlace: Documentos → documento → Editar → buscar el texto marcado (3 acciones y búsqueda manual) | «Datos por validar» → «Ir al dato» (2 acciones; el campo queda enfocado) |
| Abrir la versión vigente de un documento con versión nueva en preparación | Documentos → documento → «Ver versión vigente» (3) | Sin cambios en esta fase (3). Corresponde a la fase 5 |

## Fase 1 · Hallazgos

| # | Hallazgo | Causa confirmada | Cambio | Archivos | Evidencia | Estado |
|---|---|---|---|---|---|---|
| 1.1 | Desde Inicio, Recepción no abría la etapa correcta | **No se reprodujo** en esta versión (clic, enlace directo, recarga, atrás, adelante, base lenta, inicio de sesión desde el enlace y celular). Sí se confirmaron tres mecanismos que producen síntomas parecidos: (a) al abrir un enlace a una etapa sin copia local, durante la carga decía «No existe la etapa REC»; (b) cualquier dirección desconocida mostraba Inicio sin avisar; (c) «Saltar al contenido» cambiaba la dirección a `#main` y volvía a Inicio | Una sola ruta por etapa (`rutaEtapa`, `rutaDocsEtapa`) usada en Inicio y Procesos; rótulos «Continuar levantamiento» y «Ver documentos de la etapa»; «Cargando la etapa…» mientras se leen los datos; etapa retirada explicada con sus documentos y salidas; «No encontramos esta página»; el salto enfoca el contenido; los filtros de Documentos viajan en la dirección y al volver se recupera la posición | `public/app.js`, `public/procesos.js`, `public/inicio.js` | `test-e2e/recorrido.test.js` (5 pruebas) | Implementado y probado (defecto original: no reproducido) |
| 1.2 | «Primera aprobación» era un callejón sin salida (llevaba a la lista) | El último paso era fijo, sin mirar estado ni permisos | El último paso depende del documento elegido y del rol: crear el primer borrador, continuar y ver qué falta, revisar y enviar, consultar estado y responsable, abrir la revisión, corregir lo observado, ver vigente y contraer. Criterio visible, «Elegir otro», «Míos» / «Del equipo». Ningún atajo aprueba | `public/inicio.js` | `test-e2e/bienvenida.test.js` (5 pruebas, incluye lector, devuelto con observaciones y sin documentos) | Implementado y probado |
| 1.3 | La ficha, el editor, el diagrama y el servidor decían cosas distintas sobre lo que falta | Cuatro reglas separadas (ver fase 0); un paso vacío contaba como completo; el ★ sin «qué hacer si no cumple» usaba una frase genérica que parecía una instrucción autorizada; «3 puntos del diagrama por completar» figuraban como requisito para aprobar mientras la revisión decía que no bloqueaban; el editor permitía marcar «No aplica» en el paso a paso (encontrado por una prueba nueva) | Módulo común `public/evaluacion.js`, usado por la ficha, el editor, el diagrama, la lista, Inicio y el servidor. Cada observación lleva documento, versión, lugar, motivo, gravedad, acción que bloquea y destino. Tres grupos: «Impide enviar a revisión», «Impide aprobar», «Sugerencias». Cifras con nombre («Secciones con contenido: 4 de 17 obligatorias», «Pasos con foto: 0 de 4»). El diagrama marca lo pendiente como `[POR COMPLETAR]` en vez de inventar una respuesta. «No aplica» sección por sección, con el efecto a la vista, sin «Seleccionar todas» y con registro de quién y cuándo. El servidor rechaza aprobar con pendientes | `public/evaluacion.js`, `public/app.js`, `public/flujos.js`, `public/secciones.js`, `api/db.js`, `public/pro.js` | `test/evaluacion.test.js` (8 pruebas, incluye el rechazo en el servidor), `test/bpmn.test.js`, prueba de humo | Implementado y probado |
| 1.4 | Los indicadores no llevaban a ninguna parte | Eran tarjetas sin enlace; «Qué falta» decía «toca Editar» sin botón | Indicadores como enlaces: aprobados y en revisión → lista filtrada; datos por validar → Pendientes agrupado por documento; pasos con foto → «Pasos sin foto». Cada fila abre el campo o paso exacto con foco visible y, al guardar o cerrar, vuelve a la misma lista, en el mismo lugar. «Aún no hay pasos registrados» cuando corresponde | `public/inicio.js`, `public/app.js` | `test-e2e/indicadores.test.js` (4 pruebas: 3 datos en 1 documento; 0 de 6 → 6 faltantes; tras una foto 1 de 6 y quedan 5; empresa vacía sin «undefined») | Implementado y probado |
| 1.5 | Etapas y documentos no cuadraban (EST y MOL, «9 borradores») | Dos documentos de la carga inicial mencionan etapas que no están en Procesos; la lista mostraba «EST · EST»; Inicio no separaba estado documental de avance de captura | «Etapa por verificar» solo para quien puede editar; revisión con vista previa y confirmación para reasignar (el código se conserva y queda línea en el historial y en la auditoría) o crear la etapa; nada se cambia solo. Inicio separa «Estado documental» y «Avance de captura» y explica «Los 9 borradores incluyen 7 sin iniciar» | `public/app.js`, `public/inicio.js`, `public/procesos.js` | `test-e2e/etapas.test.js` (lector, aislamiento, EST, MOL) | Implementado y probado |
| 1.6 | No se veía la próxima acción y el mapa se cortaba | El mapa era una tira con desplazamiento interno (a 1366 px la última etapa quedaba cortada) y no había una tarea destacada | «Próxima acción» arriba del mapa, con el botón que abre el destino y que se reemplaza al resolverla. Mapa en filas ordenadas (lista compacta en celular), principal y apoyo por separado, nombre completo, estado y cantidad de documentos | `public/inicio.js`, `public/styles.css` | `test-e2e/etapas.test.js` con 11 y 25 etapas a 360, 390, 683 (zoom 200 %), 768, 1366 y 1920 px; `test-e2e/recorrido.test.js` | Implementado y probado |

## Cómo probarlo sin conocimientos técnicos

1. En el equipo de desarrollo, abrir una terminal en la carpeta del proyecto y escribir `npm run dev`. Abrir `http://localhost:5173` en el navegador.
2. Entrar como `demo.editor` con la contraseña `Prueba-Local-2026`.
3. En Inicio, arriba, el recuadro **Próxima acción** dice «Continuar Recepción de leche e insumos · El paso 2 todavía no indica qué se hace». Tocar **Completar paso 2**: se abre el editor con el cursor en el paso 2 y un aviso «Vienes de Inicio».
4. Escribir una acción (por ejemplo «Registrar la temperatura de la leche») y tocar **Guardar**. Se vuelve a Inicio y la próxima acción cambia a la siguiente tarea («Escribir el criterio del paso 3»).
5. Tocar el indicador **Pasos con foto** (0 de 6): aparece la lista de pasos sin foto. Tocar **Agregar foto**, elegir cualquier imagen, «Usar foto» y **Guardar**: se vuelve a la lista, que ahora dice «1 de 6. Faltan 5».
6. En **Etapas del proceso**, tocar «Continuar levantamiento» en Recepción: se abre esa etapa. Volver con la flecha del navegador: se vuelve a Inicio.
7. Entrar como `demo.admin`: en «Etapas por verificar» aparecen EST y MOL. «Revisar y reasignar» muestra qué cambiaría antes de confirmar. Entrar como `demo.lector`: no aparecen botones para editar, aprobar ni reasignar.
8. Para empezar de nuevo, cerrar la terminal y volver a escribir `npm run dev` (la base se borra al cerrar).

## Comandos y resultados

```bash
npm test
```
44 pruebas, 44 correctas (36 previas + 8 nuevas de `test/evaluacion.test.js`). Antes de los cambios: 36 de 36.

```bash
npm run test:e2e
```
24 pruebas, 24 correctas: recorrido (6), indicadores (5), bienvenida (5), etapas y mapa (8). Requiere Playwright con Chromium en el equipo; si falta, las pruebas se omiten con un aviso. `CAPTURAS=carpeta npm run test:e2e` guarda capturas del mapa y de la vista previa de reasignación.

## Correcciones de la revisión del pull request

| Observación | Causa | Cambio | Evidencia |
|---|---|---|---|
| Al volver atrás a «Documentos» sin filtros quedaban los filtros anteriores, y la dirección se reescribía con ellos | Los filtros se leían de la dirección solo cuando traía alguno | En «Documentos» la dirección manda siempre: sin filtros en la dirección, lista sin filtros | `indicadores.test.js` · «Aprobados y En revisión…» (atrás y adelante entre `#manuales` y `#manuales?estado=Aprobado`) |
| Reasignar la etapa podía borrar un cambio que otra persona guardó mientras se revisaba | La actualización se enviaba sin la versión leída | Se envía la versión leída; si otra persona guardó después, no se reasigna y se avisa «otra persona lo guardó mientras revisabas» | `etapas.test.js` · «reasignar no pisa lo que otra persona guardó…» |
| «Ver dónde» (lector o documento no editable) abría el documento completo arriba, sin mostrar el lugar | Se descartaban la sección y la fila | Marca y enfoca el título de la sección y, si es una tabla, la fila | `indicadores.test.js` · «lector: Ver dónde lleva a la sección o fila exacta» |

Las tres pruebas fallan con el código anterior y pasan con el corregido.

## Publicación en producción (17-12-2026)

- **Qué se publicó:** el pull request #15 se fusionó en `main` con «squash» (commit `04361dd`). Vercel lo publicó solo, al entrar a `main`: despliegue `dpl_DQPY6HTVz2TxeqX4h7Lv4n13hbBd`, listo a las 02:33 UTC, con los dominios kairoth.online y www.kairoth.online (el primero redirige al segundo).
- **Comprobado desde fuera, sin iniciar sesión ni tocar datos:** la página carga `evaluacion.js` e `inicio.js`; el service worker es `kairoth-v13`; `app.js` incluye las correcciones de la revisión; la API responde 401 sin sesión (no un error), lo que confirma que el servidor arranca con la evaluación común que impide aprobar documentos incompletos.
- **Sin comprobar todavía:** el uso con un usuario real de la empresa (en computador y en celular), con sus documentos reales. Ningún piloto con personas.
- **Recordatorio:** las vistas previas de Vercel usan la misma base de datos que producción (ver `docs/SUPERSUITE.md`, sección 4): lo que se haga en una vista previa afecta los datos reales.

## Riesgos y cómo revertir

- **El servidor ahora rechaza aprobar** si algo impide aprobar. Además de lo que ya exigía el navegador, ahora bloquean: un paso sin acción, un ★ sin «cómo se sabe que cumple» y un ★ sin «qué hacer si no cumple» (salvo que el documento lo indique en sus fallas o parámetros). Los documentos ya aprobados no cambian, pero su próxima versión deberá completar eso. Conviene validarlo con calidad antes de publicar.
- **«No aplica» en el paso a paso** que alguien haya marcado antes ya no se acepta: el documento vuelve a mostrar ese bloqueo y el editor lo explica.
- **Direcciones desconocidas** ahora muestran «No encontramos esta página» en vez de Inicio. Enlaces viejos mal formados lo mostrarán.
- **Caché de la app:** la versión del service worker pasó a `kairoth-v13`; los equipos toman la nueva al recargar.
- **Sin cambios de esquema** ni migraciones. Preferencia nueva en el navegador: `kairoth.bienvenida.<empresa>:<usuario>` (bienvenida contraída y documento elegido); se puede borrar sin efecto.
- **No probado:** Safari en iPhone, lectores de pantalla, tema oscuro revisado a ojo, rendimiento con muchas fotos y documentos reales, y la comprensión con personas.
- **Revertir:** en Vercel, volver al despliegue anterior de producción (`dpl_EK6KMnzhvewU7ozmcr93tmXuU82u`, commit `dc25ab7`), o `git revert 04361dd` en `main`. No hay datos que deshacer: la fase 1 no cambió el esquema.

## Próxima prioridad

1. Piloto con cinco personas, datos ficticios y una sesión en celular, sobre las tareas «Navegación», «Estandarización» y «Seguimiento» de la tabla 10/10. Registrar tiempos, intentos y dudas sin inventar resultados.
2. Fase 2 · «Hacer que el primer uso se explique solo» (2.1 Inicio adaptado a cada persona, 2.2 una entrada común para crear sin duplicar, 2.3 navegación, búsqueda y ayuda).

## Auditoría de experiencia · primera entrega (17-12-2026)

Referencia: [`docs/AUDITORIA_UX.md`](AUDITORIA_UX.md), sección 4, «Primera entrega». Se hizo con la navegación actual: sin barra lateral, sin «Capturar» unificado y sin cambios de permisos ni de direcciones. Sin cambios de esquema. Probado en desarrollo con datos ficticios; no se ha probado con personas.

| Punto de la auditoría | Cambio | Archivos | Evidencia |
|---|---|---|---|
| Inicio sin datos: tres caminos compiten y dice «Nada pendiente» | Para quien edita y aún no tiene documentos, «Primeros pasos» y «Próxima acción» se unen en una tarjeta «Para empezar» con un único botón principal: «Crear primera etapa» (abre el formulario ahí mismo) y, con etapas, «Crear el primer documento». «Registrar una nota» queda como alternativa (Anotar, por ordenar). Sin indicadores en cero, barras vacías ni «Qué falta hacer». La ayuda de la pantalla se adapta | `public/inicio.js`, `public/extra.js` | `test-e2e/bienvenida.test.js`, `test-e2e/indicadores.test.js`, `test-e2e/primera-entrega.test.js` |
| Etapa vacía en Nuevo documento | Antes del editor se piden solo tipo, etapa y título, con el código que tendrá. El selector ofrece «+ Crear etapa…»; si no hay etapas lo dice con un botón. Con una sola etapa, viene elegida | `public/app.js`, `public/etapa-rapida.js` | `primera-entrega.test.js` (crear, cancelar y conservar el título) |
| Etapa vacía en Subir y armar | «Aún no hay etapas. Crea una para organizar este material» en el mismo lugar, con botón. Todos los selectores de etapa ofrecen «+ Crear etapa…». La etapa nueva se asigna a lo que no tenía etapa; los archivos de la lista, el título y el tipo se conservan | `public/extra.js`, `public/etapa-rapida.js` | `primera-entrega.test.js` |
| Etapa vacía en Ingresar proceso | Sin etapas viene elegida «Crear una etapa nueva» y la otra opción queda deshabilitada con la razón. «Nueva línea» viene sin marcar y explica su efecto (marca y filtro en Documentos). «Cancelar» y el enlace superior vuelven a la pantalla de origen | `public/pro.js` | `primera-entrega.test.js` |
| Enlace #2B4C9B sobre #0E1A3A (2,13 a 1) | Enlaces del panel azul en blanco subrayado, con foco visible; en la empresa vacía la repetición desaparece | `public/styles.css`, `public/inicio.js` | `primera-entrega.test.js` (color calculado) |
| Filtros recortados a 390 y 1024 px | Búsqueda en una fila propia; filtros en filas completas que no se recortan; en pantallas angostas se pliegan en «Filtros» con la cantidad activa | `public/app.js`, `public/styles.css` | `primera-entrega.test.js` (mide el texto de cada selector; detecta el diseño anterior) |
| Biblioteca vacía decía «no hay coincidencias» | Tres casos: «Aún no hay documentos · Crea tu primer documento» (sin buscador ni filtros), «Sin resultados · Limpiar filtros» y «todos obsoletos» | `public/app.js` | `primera-entrega.test.js` |
| «Fichas de la lista» poco claro | Ahora «Imprimir fichas de estación», con explicación. Además se corrigió un defecto: buscaba filas `a.card` que la lista ya no usa (`a.drow`), por lo que siempre decía «No hay documentos para imprimir» | `public/pro.js` | Inspección y `primera-entrega.test.js` (filas presentes) |

**Formulario común «Crear etapa»** (`public/etapa-rapida.js`): pide el nombre y propone un código único (2 a 6 letras o números) y el orden, ambos editables. Se abre encima de la pantalla, así no se pierde lo elegido. La primera vez muestra el ejemplo de vocabulario de la auditoría (proceso, etapa, máquina, documento). Un usuario de consulta recibe a quién pedir la etapa. El resto de la ficha (SIPOC, actividades) sigue en Procesos.

**Pruebas:** `npm test` 55 de 55. `npm run test:e2e` 31 pruebas (6 nuevas); una corrida completa dio 31 de 31. Hay fallos intermitentes previos a estos cambios: en `bienvenida.test.js` el cambio de estado a veces no llega a tiempo, y «Pasos con foto» a veces no abre el selector de archivos. Se comprobó corriendo la suite sobre el código original (`9f38873`): falló en las mismas pruebas.

**Caché:** el service worker pasó a `kairoth-v21` e incluye `etapa-rapida.js`.

**Cambios que la auditoría pedía y que modifican pruebas anteriores:** «sin documentos: Crear mi primer borrador» y «empresa sin pasos» esperaban la bienvenida y los indicadores en cero; ahora verifican la tarjeta única y la ausencia de indicadores.

**Pendiente tras la primera entrega:** se cubre en la sección siguiente (segunda entrega); la tercera sigue pendiente.

## Auditoría de experiencia · segunda entrega (17-12-2026)

Referencia: [`docs/AUDITORIA_UX.md`](AUDITORIA_UX.md), sección 4, «Segunda entrega»: lateral y barra inferior, Capturar con rutas que conservan el contexto y Nueva etapa simplificada. Las direcciones y los permisos no cambian. Sin cambios de esquema. Probado en desarrollo con datos ficticios a 1366, 1024 y 390 px; no se ha probado con personas.

| Punto de la auditoría | Cambio | Archivos | Evidencia |
|---|---|---|---|
| Lateral de 224 px plegable a 64 px desde 1200 px, que recuerda la preferencia | Capturar arriba, Trabajo diario, Documentos, Ayuda y Administración. «Plegar menú» deja solo íconos (con nombre accesible y título) y se guarda en el equipo. La sección actual queda marcada (`aria-current`) | `public/navegacion.js`, `public/styles.css`, `public/index.html` | `test-e2e/segunda-entrega.test.js` (mide 224 y 64 px, recarga) |
| Panel superpuesto entre 768 y 1199 px | Botón «Menú» en la cabecera; el panel lleva los nombres, recibe el foco, lo encierra mientras está abierto y lo devuelve al cerrar (Escape, fuera o al elegir) | `public/navegacion.js` | `segunda-entrega.test.js` (1024 px) |
| Barra inferior bajo 768 px | Inicio, Procesos, Capturar, Documentos y Menú. Para consulta, Máquinas en lugar de Capturar | `public/navegacion.js`, `public/app.js` | `segunda-entrega.test.js` (390 px, editor y lector) |
| Cabecera compacta | Empresa, ruta («Máquinas › Envasadora 1»), Buscar y cuenta; la ruta se oculta bajo 600 px | `public/navegacion.js`, `public/styles.css` | Capturas a 1366, 1024 y 390 px |
| Pendientes visibles, solo lo accionable | Cantidad junto a Pendientes en el lateral, solo para quien puede resolver (datos y fotos por completar) | `public/inicio.js` (`cuentaPendientes`), `public/navegacion.js` | Inspección |
| Administración con destino según permiso | Configuración, Auditoría (quien aprueba), Respaldo, Estado del sistema (administración) y «Gestión de datos» para borrar (quien edita) | `public/navegacion.js` | `segunda-entrega.test.js` (el lector no ve Auditoría ni Gestión de datos) |
| Capturar unificado | `#capturar`: Foto (botón principal), Nota, Archivo o Manual de la máquina, Analizar. Cada opción dice qué admite, qué se guarda y si algo va a IA externa | `public/capturar.js`, `public/maquinas.js` | `segunda-entrega.test.js` |
| Capturar con la máquina elegida | Desde una máquina, `#capturar?maquina=ID` y su etapa; desde una etapa o un documento, `#capturar?etapa=COD`, que llega a Subir y armar con la etapa elegida. Subir cuenta como Capturar en el lateral | `public/navegacion.js`, `public/capturar.js`, `public/extra.js` | `segunda-entrega.test.js` |
| Nueva etapa: nombre, código y orden sugeridos, grupos plegados, obligatorios marcados, etiquetas unidas | El nombre va primero y recibe el foco; el código se propone mientras no se edite a mano, con la vista POEV-COD-001; Levantamiento, SIPOC, Actividades y Siguiente etapa plegados con resumen y recordados al redibujar; cada `label` con su `for`; el campo que falta queda marcado y con el foco | `public/procesos.js`, `public/styles.css` | `segunda-entrega.test.js` |
| Editor y diagramas pliegan la navegación general | En diagramas y capacitación el lateral queda en 64 px sin cambiar la preferencia. El editor de documentos queda para la tercera entrega (editor por grupos) | `public/navegacion.js` | `segunda-entrega.test.js` |

**Corrección encontrada al probar:** al guardar una etapa, una fila de actividad vacía se guardaba igual porque su tipo («act») contaba como contenido. Ahora se descarta.

**Pruebas:** `npm test` 55 de 55. Suite de navegador completa (`node --test --test-concurrency=1 test-e2e/*.test.js`): 37 de 37, 6 nuevas.

**Caché:** el service worker pasó a `kairoth-v22` e incluye `navegacion.js` y `capturar.js`.

**Pendiente tras la segunda entrega:** se cubre en la sección siguiente (tercera entrega), salvo la prueba con personas.

## Auditoría de experiencia · tercera entrega (17-12-2026)

Referencia: [`docs/AUDITORIA_UX.md`](AUDITORIA_UX.md), sección 4, «Tercera entrega»: reorganizar el editor, los diagramas y los ajustes, y comprobar que un documento existente conserva todas sus secciones, adjuntos, origen, historial y criterios de aprobación. Sin cambios de esquema, permisos ni direcciones. Probado en desarrollo con datos ficticios; no se ha probado con personas.

| Punto de la auditoría | Cambio | Archivos | Evidencia |
|---|---|---|---|
| Editor: 24 secciones seguidas | Cinco grupos plegables (Identificación, Preparación y seguridad, Paso a paso, Evidencia y validación, Revisión y firmas) con resumen en cada encabezado; el índice va por los mismos grupos. Lo abierto se recuerda al redibujar. Una sección propia de la empresa va al grupo de la anterior (o al indicado con `grupo`). A 1366 px el editor de POEV-REC-001 bajó de 11 687 a 2 561 px de alto | `public/app.js`, `public/styles.css` | `test-e2e/tercera-entrega.test.js` |
| «2 de 17 obligatorias» confuso al empezar | El avance separa completadas, **de plantilla por revisar** (responsables y EPP iguales a la plantilla) y por completar. La métrica y las reglas de aprobación no cambian | `public/app.js` | `tercera-entrega.test.js` (documento nuevo) |
| Ir al siguiente pendiente | Botón en el índice (y en «Secciones» en el teléfono): abre el grupo y lleva a la próxima sección por completar o que impide aprobar, después de la última usada | `public/app.js` | `tercera-entrega.test.js` |
| Diagrama sin pasos ocupa la vista amplia | Sin preferencia guardada, el diagrama en vivo aparece solo cuando hay pasos (al agregar el primero) o cuando se pide | `public/app.js` | `tercera-entrega.test.js` |
| Tira horizontal de secciones en el teléfono | Botón «Secciones» que abre el índice con nombres completos; elegir una cierra el índice y abre su grupo | `public/app.js`, `public/styles.css` | `tercera-entrega.test.js` (390 px) |
| Guardar siempre accesible | Ya estaba en la cabecera fija del editor; en el teléfono los botones se compactan | `public/styles.css` | Capturas |
| El documento conserva todo | Se abrió y guardó sin cambios cada documento editable de la demo con el código anterior (`1dfc632`) y con el nuevo: lo guardado y la evaluación (impide enviar, impide aprobar, secciones) resultaron idénticos en los 7. POEV-EST-001 y POEV-MOL-001 no se guardan en ninguna de las dos versiones porque su etapa ya no existe (se corrige en «Etapas por verificar»). La prueba automática exige que un segundo guardado no cambie nada | — | Comparación manual y `tercera-entrega.test.js` |
| Diagramas sin etapas | «Aún no hay etapas» con «+ Crear etapa», sin pestañas, barra ni paquete; lo mismo en la tabla SIPOC | `public/flujos.js`, `public/procesos.js` | `tercera-entrega.test.js` |
| BPMN caía a otra fila a 1024 px | SVG, PNG y BPMN agrupados en «Exportar» (menú que se cierra con Escape o fuera); Ajustar y Pantalla completa siguen a la vista y la barra cabe en una fila | `public/flujos.js`, `public/styles.css` | `tercera-entrega.test.js` |
| Explicar SIPOC | Al abrirlo, los cinco conceptos con una línea cada uno | `public/flujos.js`, `public/procesos.js` | `tercera-entrega.test.js` |
| Configuración: siete pestañas, Plantillas fuera de vista a 1024 px | Índice por tema (Empresa, Documentos, Datos, Más) a la izquierda; bajo 1100 px, selector «Ajuste» con los mismos temas. «General» se llama ahora «Mapa y límites» | `public/ajustes.js`, `public/styles.css` | `tercera-entrega.test.js` |
| Secciones de 5782 px de alto | Filas plegables con resumen (título, contenido, marcas) y «Abrir todas / Plegar todas»; a 1024 × 768 px mide unos 2 200 px | `public/ajustes.js` | `tercera-entrega.test.js` |
| Guardado persistente y «Cambios sin guardar» frente a «Guardado» | Barra fija al pie (sobre la barra inferior en el teléfono) con el estado; «Descartar cambios» solo se activa con cambios | `public/ajustes.js`, `public/styles.css` | `tercera-entrega.test.js` |

**Pruebas:** `npm test` 55 de 55. Suite de navegador completa: 44 pruebas, 7 nuevas. La corrida completa dio 42 de 44: fallaron dos pruebas de `bienvenida.test.js` por el tiempo de espera de `cambiarEstado`, el fallo intermitente ya conocido; esa prueba sola pasó 5 de 5 en la segunda corrida.

**Caché:** el service worker pasó a `kairoth-v23` (`kairoth-v24` al unir los cambios de main).

**Pendiente:** la prueba comparativa con cinco personas (sección «Prueba comparativa sugerida» de la auditoría). Ninguna de las tres entregas se ha probado con personas, en un teléfono físico ni con lector de pantalla.
