# Kairoth · Registro de avance de las mejoras

Registro para retomar el trabajo desde el último resultado comprobado, sin repetir la auditoría completa.
Todo se hizo y probó en desarrollo, con datos ficticios; durante el trabajo no se tocaron datos reales. Las fases 1 y 2 se publicaron en producción el 17-12-2026, a pedido del responsable del proyecto (ver «Publicación en producción» y «Publicación de la fase 2 en producción»). **La supervisión se publicó el mismo día, también a pedido del responsable del proyecto** (pull request #22, ver «Supervisión · Publicación en producción»).

## Pedido de insumos: conteo a mitad de semana (23-12-2026)

- **Motivo:** al contar un miércoles se descontaba la semana completa, incluso lo ya producido, y la ficha pedía de más.
- **Qué cambia:** se descuentan solo los días que faltan, según el programa. Código en `public/pedido.js` (`cierreDe`, `porUsar`, `sinProducir`).
- **Pruebas:** `test/pedido.test.js`.

## Detenciones: leer las planillas de una foto y traerlas desde el Excel (22-12-2026)

- **Motivo:** aun con `#detenciones`, había que digitar las horas de las hojas y copiar y pegar al Excel.
- **Qué cambia:** «Leer de las planillas» (`public/planillas.js`, `lib/planillas.js`, dentro de `api/asistente.js` por el límite de 12 funciones), datos dudosos por confirmar, marca «listo» y `r=detenciones` en la API pública para la macro.
- **Pruebas:** `test/planillas.test.js` y `test-e2e/detenciones.test.js`, con datos ficticios y la IA simulada. Falta medir la lectura con fotos reales y la macro en Excel de escritorio.

## Detenciones diarias (22-12-2026)

- **Motivo:** la misma hora se escribía en la ficha, en producciones diarias, en la planilla de detenciones y en el Excel.
- **Qué cambia:** pantalla nueva `#detenciones` (`public/detenciones.js`): de las horas de producción sale la planilla, lista para copiar al Excel o imprimir.
- **Qué no cambia:** servidor, base de datos y permisos. Los códigos, productos y equipos de cada planta se importan en Configuración; no van en el código.
- **Pruebas:** `test/detenciones.test.js` y `test-e2e/detenciones.test.js`, con datos ficticios. Falta probar el pegado en Excel de escritorio y con usuarios.

## Pedido de insumos: solo recetas, envases y remanentes (22-12-2026)

- **Motivo:** las cantidades fijas venían de una ficha que ya tenía descontada la bodega; al descontar otra vez el inventario, el pedido no era confiable. Y lo que sobra de un bidón o saco abierto no se podía anotar.
- **Qué cambia:** opción «Pedir solo lo que sale de las recetas»; conteo de envases cerrados y lo abierto; balance de cada insumo (necesita, hay, se pide, quedará). Código en `public/pedido.js` (`desglose`, `deEnvases`, `disponible`).
- **Corregido:** al pedir una semana con la anterior sin cerrar, se descontaba un stock que la anterior todavía iba a usar.
- **Qué no cambia:** servidor, base de datos y la ficha propia de Excel. Sin activar la opción, las cantidades fijas se piden como antes.
- **Pruebas:** `test/pedido.test.js` y `test-e2e/pedido.test.js`, con datos ficticios. Falta probarlo en un teléfono físico y con usuarios.

## Diseño completo y app del teléfono (22-12-2026)

- **Motivo:** llevar todo el sistema a un mismo nivel de diseño, que se vea bien en cualquier equipo, y tener en el teléfono una app con todo (Kairoth Terreno solo captura).
- **Qué cambia:** auditoría de las 43 pantallas con medidas antes y después, en [`AUDITORIA_DISENO.md`](AUDITORIA_DISENO.md); navegación propia para teléfono, tablet y computador; formularios, tablas y colores; Kairoth instalable en Android y iPhone, con archivo de Android firmado (`android/`).
- **Errores corregidos:** el cursor que saltaba al primer campo y juntaba dos respuestas; los avisos que nunca llegaban en Android; «atrás» de Android que cerraba la pantalla con un formulario abierto; el aviso de versión nueva, que en el teléfono salía cortado, no llegaba a una pantalla abierta por primera vez y aparecía de más justo después de publicar. El primero también explicaba las fallas intermitentes de `test-e2e/proceso-simple.test.js`.
- **Qué no cambia:** servidor, base de datos, permisos, reglas de aprobación y documentos impresos.
- **Pruebas:** `test/app-telefono.test.js` y `test-e2e/telefono.test.js`, más las que ya existían. Falta probarlo en un Android y un iPhone físicos, y con usuarios.

## Revisión del cruce en el pedido de insumos (22-12-2026)

- **Motivo:** el pedido se veía completo aunque algo no calzara. Las diferencias entre el programa, las recetas, el Libro de Producto y lo que se pide no se avisaban, o quedaban mezcladas con otros avisos.
- **Qué cambia:** cada semana abre con «Revisión del cruce»: tinas contra el total del programa, leche disponible, kilos por tina, productos sin receta, receta contra Libro de Producto y consumo de lo que se pide en cantidad fija. Con algo que no cuadra, el clic de la semana la abre en vez de generar. Recetas: columna «Según el libro». Insumos: «Unidad de la receta» y «Contenido». Código en `public/pedido.js` (`revisar`).
- **Qué no cambia:** servidor, base de datos, la fórmula del pedido, la ficha de Excel y los pedidos guardados. Sin datos nuevos en la configuración, el pedido sale igual que antes.
- **Hay que** volver a subir el programa una vez para que se lean su total de tinas y la leche.
- **Pruebas:** `test/pedido.test.js` y `test-e2e/pedido.test.js`, con datos ficticios. Falta probarlo en un teléfono físico y con usuarios.

## Procesos en pocos pasos (22-12-2026)

- **Motivo:** las etapas se creaban de a una con un formulario largo, las actividades fila por fila, y la ficha vacía mostraba tablas en blanco sin decir qué hacer.
- **Qué cambia:** varias etapas de una vez; actividades como lista; responsable, entradas y salidas en un cuadro; «Qué sigue» en la lista y «Qué falta» en la ficha; documento con las actividades como pasos. Flechas, estados y acciones poco usadas siguen a un toque. Código en `public/proceso-simple.js`.
- **También:** guardar una etapa ya no pisa lo que otra persona guardó mientras tanto.
- **Qué no cambia:** servidor, base de datos, campos de la etapa, permisos y diagramas.
- **Pruebas:** `test/proceso-simple.test.js` y `test-e2e/proceso-simple.test.js`. Falta probarlo en un teléfono físico y con usuarios.

## Documentos en pocos pasos (22-12-2026)

- **Motivo:** crear un documento obligaba a pasar por un editor de 7 pantallas, y la ficha listaba más de 20 requisitos uno por uno.
- **Qué cambia:** un formulario crea el documento con sus pasos; pasos y fotos se suman en lote desde la ficha; lo que falta se agrupa por tarea; se confirman varios pasos juntos; el supervisor puede elegir qué secciones se exigen. Menos botones, filtros y vistas a la primera mirada: siguen a un toque. Código en `public/doc-simple.js`.
- **Qué no cambia:** servidor, base de datos, reglas de aprobación, firmas, versiones y plantilla de fábrica (nada pasa a opcional sin que lo decida el supervisor).
- **Pruebas:** `test/doc-simple.test.js` y `test-e2e/doc-simple.test.js`. Falta probarlo en un teléfono físico y con usuarios.

## Estado al cierre de la fase 2 (17-12-2026)

- **Rama:** `claude/gracious-ptolemy-u880kf`, reiniciada desde `main` después de fusionar la fase 1 luego rebasada sobre el `main` que durante la fase 2 recibió Multirubro (#17, #18) y el aviso de publicación de Vercel (#14), y por último fusionada con `main` para incluir #20 (respaldos de Multirubro). La fase 2 no cambia el servidor (`api/`) ni el esquema de base de datos (no agrega migraciones). Se fusionó en `main` (pull request #21, commit `aeb599a`).
- **Producción:** publicada en www.kairoth.online el 17-12-2026. Comprobada desde fuera, sin iniciar sesión; falta probarla con un usuario real (ver «Publicación de la fase 2 en producción»).
- **Fases 0, 1 y 2:** implementadas y probadas automáticamente. **Fases 3 a 6:** pendientes.
- **Pruebas sobre el código combinado (`main` + fase 2):** `npm test` → 64 de 64 (52 de las fases 0 a 2 + 12 de Multirubro). `npm run test:e2e` → 41 de 41 en tres corridas completas seguidas, después de las correcciones de la revisión automática del pull request #21 (40 de las fases 1 y 2, incluidas la del foco y las 5 de la revisión, + 1 de Multirubro; antes de esa revisión: 36 de 36, también en tres corridas). Las fallas intermitentes que aparecieron en corridas completas tenían dos causas, una de la app y otra de las pruebas, y quedaron corregidas (ver fila T2 y «Pruebas inestables»).
- **Pendiente de validar con personas:** si alguien nuevo distingue «Registrar una máquina» de «Incorporar una línea», si encuentra cómo sumar una foto a un documento existente y si entiende «vigente» en la búsqueda. No hay resultados con usuarios.

## Estado al cierre de la fase 1 (17-12-2026)

- **Rama:** `claude/gracious-ptolemy-u880kf`, fusionada en `main` (pull request #15). Sin cambios de esquema de base de datos (no hay migración).
- **Producción:** publicada en www.kairoth.online el 17-12-2026. Comprobada desde fuera, sin iniciar sesión; falta probarla con un usuario real.
- **Fases 0 y 1:** implementadas y probadas automáticamente. **Fases 2 a 6:** pendientes.
- **Pruebas:** `npm test` → 44 de 44 (antes: 36 de 36, sin fallos previos). `npm run test:e2e` → 24 de 24 en Chromium sin ventana (incluye las correcciones de la revisión del pull request).
- **Pendiente de validar con personas:** todo lo que mide comprensión (tabla «Cómo comprobar si la experiencia se acerca al 10/10» del prompt maestro). No se ha hecho ningún piloto; no hay resultados con usuarios.

## Supervisión, permisos y tablero (rama `claude/supervision-kanban-roles`, 17-12-2026)

- **Estado:** publicado en producción el 17-12-2026 (pull request #22, ver «Supervisión · Publicación en producción»). Se integró antes con lo último de `main` (Multirubro en respaldos y fase 2 «primer uso»). Probado con datos ficticios; falta probarlo con un usuario real.
- **Qué cambia:** el permiso `admin` se muestra como **Supervisor** y `editor` como **Creador de documentos** (los nombres internos no cambian). Nuevo: pantalla *Supervisión*, devolver con observaciones (con lugar y tipo), corregir → verificar, responsable y plazo por documento, tablero kanban de documentos y procesos, *Mi trabajo*, ficha de cada persona, presencia en línea, actividad y evaluaciones del desempeño. Detalle en `docs/FUNCIONES.md` («Supervisión y equipo») y en la tabla de permisos del README.
- **Servidor:** `api/revision.js` (única vía para escribir observaciones, responsable y plazo; un guardado normal los conserva), `api/equipo.js` (equipo, actividad y evaluaciones; quien no aprueba solo ve nombre y permiso de los demás y su propia actividad), reglas compartidas en `public/revisiones.js`. Todo filtrado por empresa.
- **Esquema (se crea solo al iniciar, sin borrar nada):** columnas `users.visto` y `users.donde`, y tabla `evaluaciones`. Revertir el código no exige deshacerlas.
- **Datos de prueba:** empresa ficticia «Quesería Ficticia Equipo» (`eq.supervisora`, `eq.ana`, `eq.bruno`) con documentos en cada columna, un plazo vencido, observaciones abiertas, corregidas y verificadas, un documento sin responsable y actividad de 14 días.
- **Fallas intermitentes que ya existían, encontradas al repetir las pruebas (dos de la app y una de una prueba):**
  - *Lo escrito en un cuadro de diálogo podía perderse o caer en otro campo* (`public/extra.js`), por dos saltos de foco automáticos: 60 ms después de cada cambio de dirección el foco iba al contenido aunque hubiera un diálogo abierto, y 30 ms después de abrir un diálogo volvía a su primer campo aunque ya se estuviera escribiendo en otro (o la app hubiera elegido uno). Ahora cada salto solo ocurre si nada más tomó el foco. Era la causa de «Indica quién revisa» con el revisor ya escrito y de «Faltan revisor y aprobador» con ambos escritos.
  - *Lo recién guardado volvía atrás hasta 6 s* si una consulta de cambios salió antes de guardar y llegó después. Ahora la app nunca reemplaza un documento por una versión anterior a la que ya tiene, y después de guardar vuelve a consultar en vez de quedarse con la respuesta vieja (`public/shim.js`).
  - Cada uno de estos tres casos tiene su parte en las pruebas de `test-e2e/recorrido.test.js`, que fallan con el código anterior y pasan con el corregido (no dependen del azar).
  - *La prueba de la foto de un paso a veces no veía abrirse el selector de archivos*. Medido en el caso que falla: la app sí lo abre (campo conectado, con gesto del usuario y el foco en el botón); era Playwright, que activa su intercepción del selector de forma asíncrona. La prueba ahora empieza a esperarlo antes de abrir el editor (`test-e2e/indicadores.test.js`). La app no cambia.
- **Pruebas** (después de integrar `main`: `npm test` → 73 de 73; `npm run test:e2e` → 48 de 48 en tres corridas). Antes de integrar: `npm test` → 64 de 64 (9 nuevas en `test/supervision.test.js`: permisos de cada acción, aislamiento entre empresas, que un guardado no borre las observaciones, presencia, evaluaciones y métricas). `npm run test:e2e` → 32 de 32 en cuatro corridas seguidas de toda la serie (5 nuevas en `test-e2e/supervision.test.js` y 2 en `test-e2e/recorrido.test.js`).
- **Sin probar:** con personas, en Safari de iPhone, con lectores de pantalla y con muchos documentos reales.
- **Caché de la app:** el service worker pasa a `kairoth-v23` (la fase 2 había dejado `v22`).
- **Al integrar la fase 2:** las dos ramas habían corregido por separado el salto de foco dentro de los diálogos y la prueba de la foto; quedó la versión de `main` en ambos (más la comprobación de que el cuadro sigue en la página). `db.refrescar()` de la fase 2 usa ahora la consulta que no se conforma con una respuesta vieja. En la demostración, Supervisión y *Mi trabajo* no consultan el servidor (la demostración responde 403 a toda `/api/` salvo el ingreso). Con Supervisión o *Mi trabajo* en el menú, «Subir material» se muestra como «Subir» hasta 1440 px.

## Supervisión · Publicación en producción (17-12-2026)

- **Qué se publicó:** el pull request #22 se fusionó en `main` con «squash» (commit `66ea3bd`, 20:18 UTC). Vercel lo publicó solo, al entrar a `main`: despliegue `dpl_CKzSSoBpGdueAyyv5MxeFXRrkwYb`, listo a las 20:19 UTC. La verificación del repositorio (`verificar`, aviso si Vercel no publica un cambio en `main`) terminó bien a las 20:19 UTC.
- **Comprobado desde fuera, sin iniciar sesión ni tocar datos:** www.kairoth.online responde y kairoth.online redirige ahí. La página carga `revisiones.js`, `supervision.js` y `parecidos.js` (fase 2). El service worker es `kairoth-v23`. `shim.js` incluye la corrección de la sincronización. `/api/equipo` y `/api/revision` existen y responden 401 sin sesión (no 404 ni error).
- **Esquema:** las columnas `users.visto` y `users.donde` y la tabla `evaluaciones` se crean solas cuando el servidor arranca. No se miró la base de datos para confirmarlo.
- **Sin comprobar todavía:**
  - El uso con un usuario real de la empresa, en computador y en celular, con sus documentos reales.
  - Dar a alguien el permiso «Creador de documentos», devolverle un documento con una observación y que la vea en *Mi trabajo*.
  - Ningún piloto con personas.
- **Recordatorio:** las vistas previas de Vercel usan la misma base de datos que producción: lo que se haga en una vista previa afecta los datos reales.
- **Cómo revertir:**
  - En Vercel, volver al despliegue anterior de producción: `dpl_ARXFVe24Trnyv6y7yGKqxkUdC1pC` (commit `aeb599a`, fase 2 sin supervisión).
  - O `git revert 66ea3bd` en `main`.
  - Las columnas y la tabla nuevas pueden quedarse: el código anterior no las usa. Las observaciones, responsables y plazos ya guardados quedan dentro de cada documento: el código anterior no los muestra ni los protege (por ejemplo, «Duplicar como base» los copiaría al duplicado). No se probó volver atrás.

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

## Próxima prioridad (al cierre de la fase 1)

1. Piloto con cinco personas, datos ficticios y una sesión en celular, sobre las tareas «Navegación», «Estandarización» y «Seguimiento» de la tabla 10/10. Registrar tiempos, intentos y dudas sin inventar resultados.
2. Fase 2 · «Hacer que el primer uso se explique solo» (2.1 Inicio adaptado a cada persona, 2.2 una entrada común para crear sin duplicar, 2.3 navegación, búsqueda y ayuda).

## Fase 2 · Hacer que el primer uso se explique solo

### Hallazgos

| # | Hallazgo | Causa confirmada | Cambio | Archivos | Evidencia | Estado |
|---|---|---|---|---|---|---|
| 2.1a | En una empresa sin datos, Inicio mostraba cuatro indicadores en cero, una lista que partía por «Datos de la empresa» (logo y firmantes) y la próxima acción «Ir a Procesos». No preguntaba qué se quería documentar | Inicio era la misma pantalla para todos y el arranque partía por la configuración | Recuadro «¿Qué quieres documentar?» con tres caminos: **Registrar mi primera operación** (nombre, etapa y primer paso en un formulario; crea la etapa si no existe y guarda un borrador), **Ya tengo fotos o un manual** (pide la etapa y lleva a «Subir material») y **Ver un ejemplo**. Sin indicadores en cero; logo y firmantes quedan como «más adelante, cuando quieras imprimir o aprobar» | `public/inicio.js`, `public/crear.js`, `public/styles.css` | `bienvenida.test.js` · «sin documentos…»; `primer-uso.test.js` · «empresa vacía: registrar la primera operación…»; `indicadores.test.js` · «empresa sin pasos» | Implementado y probado |
| 2.1b | Con trabajo iniciado no había un lugar para retomar lo propio ni accesos rápidos; «Qué falta hacer» mezclaba lo de todos | Una sola lista para el equipo | «Continuar donde quedé» (prioriza lo propio y lo más reciente), «Mis pendientes» (y «Pendientes del equipo» plegado), «Acciones rápidas» según permisos, avance por etapa y accesos de administración solo para quien administra | `public/inicio.js` | `recorrido.test.js` · «Inicio → Continuar Recepción…»; `primer-uso.test.js` · anchos | Implementado y probado |
| 2.1c | Quien consulta o revisa veía lo mismo que quien documenta | Inicio no distinguía situaciones | Lector: «Buscar procedimiento vigente» con buscador y lista de vigentes. Aprobador con documentos en revisión: «Documentos que debo revisar». Selector «Ver Inicio para: Documentar / Revisar / Consultar» con el aviso «Solo cambia lo que ves primero: tus permisos son los mismos»; solo ofrece las vistas que el rol puede usar y se recuerda por usuario en el navegador. No crea roles ni permisos | `public/inicio.js` | `primer-uso.test.js` · «Inicio según la situación…» | Implementado y probado |
| 2.2a | Para crear había cuatro entradas separadas («+ Nuevo documento», «Ingresar proceso», «Subir y armar», Máquinas) sin explicar en qué se diferencian; nada distinguía documentar una máquina de incorporar una línea | Cada función se agregó por su lado | Entrada común **Crear o registrar** (en Inicio y en Documentos) con seis opciones explicadas: documentar una operación existente, incorporar una línea o proceso nuevo, registrar una máquina, agregar fotos, notas o un manual, agregar una etapa al flujo y aprender una operación. Solo la ve quien puede editar; quien solo consulta tiene «Buscar procedimiento vigente» en Inicio y el ejemplo en Ayuda. Las entradas anteriores siguen funcionando | `public/crear.js`, `public/app.js`, `public/inicio.js` | `primer-uso.test.js` · «Crear o registrar explica cada opción y separa máquina de línea nueva» (incluye que el lector no ve la entrada) | Implementado y probado |
| 2.2b | Se podían crear documentos repetidos | Ninguna de las seis formas de crear (editor, asistente de proceso, subir y armar, máquinas, agregar documento a un proceso, duplicar) revisaba lo existente; el código se calculaba en el navegador y se escribía sin comprobar que estuviera libre (si dos personas creaban a la vez en la misma etapa, la segunda escritura podía reemplazar a la primera); el botón no se bloqueaba mientras se guardaba | Antes de crear se compara nombre, etapa, tipo y productos con lo existente (sin obsoletos) y, si hay algo parecido, se explica por qué: **Continuar existente**, **Ver diferencias** o **Crear otro**. Nunca se une nada solo. La creación es «solo si no existe»: si el código ya está ocupado, el servidor la rechaza y la app usa el siguiente libre. Cada intento lleva una marca propia, de modo que un doble clic o un reintento crean uno solo. Si la etapa tiene el documento vacío de la carga inicial, se llena ese en vez de crear otro. En el asistente, cada documento parecido se pregunta aparte («Usar el existente y no crear este»). Máquinas avisa si ya hay una con el mismo nombre | `public/parecidos.js`, `public/app.js`, `public/extra.js`, `public/pro.js`, `public/maquinas.js` | `test/parecidos.test.js` (8 pruebas); `primer-uso.test.js` · «antes de crear se avisa lo parecido… (una sola vez)»; prueba manual del asistente con «Salado en salmuera» (1 aviso, 2 creados, 1 omitido) | Implementado y probado |
| 2.2c | Una foto de un documento ya empezado terminaba en un borrador nuevo | «Subir y armar» solo sabía armar borradores nuevos | «Agregar fotos, notas o un manual» → «A un documento que ya existe»: se busca el borrador, se elige el paso (o un paso nuevo al final, o el anexo fotográfico) y se guarda ahí. Si otra persona guardó el documento mientras tanto, no se pisa: se avisa. También enlazado desde «Subir material» («Agrégala directo a su paso») | `public/crear.js`, `public/extra.js` | `primer-uso.test.js` · «una foto se adjunta al paso correcto… sin crear otro» (cuenta los documentos en el servidor antes y después) | Implementado y probado |
| 2.3a | «Subir» en el menú y «Subir y armar» en la página; el lector veía «Subir» para encontrarse con «Tu usuario es de solo lectura»; no se decía dónde van los manuales de máquina | Nombres puestos en momentos distintos; el menú no miraba permisos | «Subir material» en el menú, el título y la página («Subir» en la barra inferior del celular, con el nombre completo para lectores de pantalla). Oculto para el lector. «Subir material» y Más → Fuentes indican que los manuales de una máquina van en su ficha, en Máquinas; la ficha nombra su primera pestaña «1. Manuales de la máquina» y el formulario explica para qué sirve asociarla a una etapa. Se mantiene el menú superior: con seis secciones cabe en una línea desde 1024 px y bajo 1000 px se acorta; en celular sigue la barra inferior | `public/app.js`, `public/extra.js`, `public/maquinas.js`, `public/styles.css` | `primer-uso.test.js` · lector sin «Subir»; medición del menú a 901, 1024 y 1366 px | Implementado y probado |
| 2.3b | La búsqueda no encontraba máquinas ni productos dentro de los documentos; no mostraba tipo ni si el documento rige; al cerrarla se perdía lo escrito | El índice solo tenía código y título; la búsqueda era una ventana sin dirección propia | Busca por nombre, código, máquina, etapa, producto y estado, sin importar tildes ni mayúsculas. Cada resultado dice tipo, vigencia («Vigente · versión 1», «Borrador · sin versión aprobada · todavía no rige», «hay una versión nueva en preparación») y contexto (etapa · productos). «Ver todos los resultados con filtros» abre la página Buscar, con filtros por tipo y «Solo vigentes»; la búsqueda queda en la dirección, así que «Atrás» vuelve a ella. En la vista de consulta los vigentes van primero | `public/buscar.js`, `public/app.js` | `primer-uso.test.js` · «la búsqueda encuentra… y conserva el contexto al volver» y «Solo vigentes…» | Implementado y probado |
| 2.3c | La guía tenía las reglas de redacción, pero no explicaba la app, no había glosario ni un lugar para practicar sin riesgo; «Borrar datos» estaba entre las tarjetas comunes de Más | — | «Ayuda y guía»: **Guía de 1 minuto** (5 pasos, se omite, se recorre con teclado, Esc la cierra y se vuelve a abrir desde Ayuda), **Ver un ejemplo** y **Glosario** (POEV, POE, SIPOC, BPMN, EPP, etapa, levantamiento, dato autorizado y otros), seguidos de las reglas de siempre. En el paso a paso del editor, «Ver un ejemplo de la Guía». «Borrar datos» pasa a un grupo aparte, «Acciones que borran datos» | `public/app.js`, `public/inicio.js`, `public/styles.css` | `primer-uso.test.js` · «guía de 1 minuto…» | Implementado y probado |
| 2.3d | No había un espacio de práctica | — | «Ver un ejemplo» abre «Quesería de Ejemplo (demostración)» con datos ficticios cargados en el navegador. Todo lo que se haga ahí queda en esa pestaña: ninguna llamada llega al servidor; una franja dice «Estás en un ejemplo» con «Volver a mi empresa». Si alguien forzara el envío, el servidor lo rechaza (401) | `public/demo.js`, `public/shim.js`, `public/index.html`, `public/sw.js` | `primer-uso.test.js` · «la demostración nunca escribe en la empresa real ni llama a su servidor» (ninguna llamada a `/api`, rechazo del servidor y datos del servidor idénticos antes y después) | Implementado y probado |
| T2 | Lo escrito en un cuadro de diálogo podía quedar en otro campo (por ejemplo, el nombre del aprobador terminaba junto al del revisor y la app respondía «Faltan revisor y aprobador») | Al abrir un cuadro, la app pone el cursor en el primer campo 30 ms después (40 ms en «Crear o registrar»). En un equipo cargado ese temporizador llega tarde y saca a la persona del campo donde ya escribía. Existía desde antes de la fase 1 y lo destaparon las pruebas | El foco inicial ya no se mueve si la persona está en un campo del mismo cuadro. Tras «Guardar» con un dato faltante, el cursor sí va al campo que falta | `public/extra.js`, `public/crear.js` | `primer-uso.test.js` · «el foco automático de un cuadro no saca a la persona del campo…» (falla con el código anterior y pasa con el nuevo); sonda de cambios de estado: 2 de 8 y 3 de 10 vueltas fallidas antes, 0 de 10 después | Corregido y probado |
| T | Anchos, zoom y tamaño de botones | — | Inicio sin desplazamiento lateral, acción principal visible en la primera pantalla y botones de al menos 44 × 44 px (también los pequeños) | `public/styles.css` | `primer-uso.test.js` · 360, 390, 683 (≈ 1366 al 200 %), 768, 1366 y 1920 px | Probado en Chromium |

### Criterios de aceptación

| Criterio | Cómo se comprobó | Resultado |
|---|---|---|
| Una persona nueva distingue cómo documentar una máquina de cómo incorporar una línea | Cada opción de «Crear o registrar» dice qué hace y a dónde lleva; la prueba verifica los textos y que cada una abre su formulario | Probado automáticamente. **Falta comprobarlo con personas** |
| Puede entrar con una foto y adjuntarla al documento correcto sin crear otro | Prueba de navegador: foto al paso 2 de POEV-REC-001; el servidor tiene la misma cantidad de documentos antes y después y el paso 2 tiene la foto | Probado |
| Al abandonar una búsqueda y volver, mantiene el contexto | Prueba de navegador: buscar, abrir un resultado, «Atrás» → misma búsqueda y filtros (página y ventana) | Probado |
| El ejemplo nunca suma registros, aprobaciones o métricas de la empresa real | Prueba de navegador: crear y guardar en el ejemplo; cero llamadas a `/api`; el servidor rechaza la empresa ficticia; los datos de la empresa real son idénticos al salir | Probado |

### Cómo probarlo sin conocimientos técnicos

1. En el equipo de desarrollo, abrir una terminal en la carpeta del proyecto y escribir `npm run dev`. Abrir `http://localhost:5173`.
2. Entrar como `vacia.admin` (contraseña `Prueba-Local-2026`). Inicio pregunta «¿Qué quieres documentar?». Tocar **Registrar mi primera operación**, escribir por ejemplo «Recepción de leche», el nombre de la etapa («Recepción»), un primer paso y **Guardar y seguir**. Se abre el borrador; al volver a Inicio aparece «Continuar donde quedé».
3. En Inicio, tocar **Ver un ejemplo**: se abre una quesería ficticia con una franja arriba. Crear o cambiar lo que se quiera y tocar **Volver a mi empresa**: nada de eso aparece en la empresa.
4. Entrar como `demo.editor`. Tocar **Crear o registrar** → **Agregar fotos, notas o un manual** → **A un documento que ya existe** → POEV-REC-001 → elegir «Paso 2» → elegir una foto → **Guardar en POEV-REC-001**. En Documentos sigue habiendo la misma cantidad de documentos y el paso 2 tiene la foto.
5. Con el mismo usuario: **Crear o registrar** → **Documentar una operación existente** → Recepción → **Crear un documento nuevo en esta etapa**, escribir «Recepción de leche e insumos» y **Guardar**. Aparece «Ya existe algo parecido» con POEV-REC-001: probar **Ver diferencias**, luego **Continuar existente**. No se crea nada.
6. Tocar **Buscar** (o la tecla /), escribir «recepcion» sin tilde: aparece el documento con su tipo, vigencia y etapa. Tocar «Ver todos los resultados con filtros», abrir un resultado y volver con la flecha del navegador: la búsqueda sigue ahí.
7. Entrar como `demo.lector`: Inicio muestra «Buscar procedimiento vigente»; no aparecen «Subir material» ni «Crear o registrar». Entrar como `ver.aprobador`: Inicio muestra «Documentos que debo revisar»; con «Ver Inicio para: Documentar» cambia lo que se ve primero, no lo que se puede hacer.
8. En **Más → Ayuda y guía**, tocar **Ver la guía de 1 minuto**: avanza con «Siguiente», retrocede con «Anterior» y se cierra con Esc o «Cerrar».

### Comandos y resultados (fase 2)

```bash
npm test
```
52 pruebas, 52 correctas (44 anteriores + 8 de `test/parecidos.test.js`).

```bash
npm run test:e2e
```
34 pruebas, 34 correctas: las 24 anteriores (3 ajustadas porque el Inicio de una empresa vacía y el del lector cambiaron a propósito) y 10 nuevas en `test-e2e/primer-uso.test.js` (después se agregó una 11.ª, la del foco; ver fila T2). Antes de ajustar esas 3, la corrida dio 21 de 24: fallaban exactamente por el diseño nuevo («Crear mi primer borrador» y los indicadores en cero ya no existen en una empresa vacía; el lector ve «Buscar procedimiento vigente»). `CAPTURAS=carpeta npm run test:e2e` guarda también las capturas de Inicio en sus cuatro situaciones y de «Crear o registrar».

**Sobre el código combinado (`main` + fase 2), después de `npm ci`:** `npm test` → 64 de 64; `npm run test:e2e` → 36 de 36, tres corridas completas seguidas sin fallos después de las correcciones de «Pruebas inestables». Incluye el paso `npm run build` que agregó Multirubro.

**Después de la revisión automática del pull request #21:** `npm test` → 64 de 64; `npm run test:e2e` → 41 de 41 en tres corridas completas seguidas (5 pruebas nuevas, ver «Correcciones de la revisión automática del pull request #21»).

**Pruebas inestables (causas encontradas y corregidas):** en varias corridas completas fallaron, de a una a tres por vez, pruebas que solas pasaban: «primera aprobación…», «listo para enviar…» y «devuelto con observaciones…» (`bienvenida`), «empresa vacía: registrar la primera operación…» (`primer-uso`), «Pasos con foto…» (`indicadores`) y «una dirección desconocida…» (`recorrido`). Con sondas que repiten cada recorrido y registran foco, clics, avisos y red se encontraron tres causas:
1. **De la app (fila T2):** el foco inicial de los cuadros llegaba tarde y movía lo escrito al primer campo. Explicaba los cambios de estado que no se guardaban y el primer paso que no quedaba en el registro rápido. Corregido en la app.
2. **De la prueba «Pasos con foto»:** la app abría el selector de archivos (la sonda lo registra: Enter → clic → selector), pero la prueba pedía el aviso del selector al mismo tiempo que la tecla, y Playwright a veces lo activaba tarde. Ahora lo pide antes de abrir el editor: 0 fallos en 25 vueltas (antes, 1 en 15 y 1 en 25).
3. **De la prueba «Saltar al contenido»:** después de cambiar de dirección, la app lleva el foco al contenido a los 60 ms (es lo esperado). Si ese temporizador llegaba después de la tecla Tab de la prueba, el Tab entraba al contenido en vez de al enlace. Ahora la prueba parte de una carga completa de la página.

Las corridas completas posteriores a estas correcciones están en «Estado al cierre de la fase 2».

### Correcciones de la revisión automática del pull request #21

La revisión automática (Codex) dejó seis observaciones. Las seis se comprobaron en el código y eran ciertas. Cada una tiene ahora una prueba en `test-e2e/primer-uso.test.js` que falla con el código anterior y pasa con el corregido (se corrió cada prueba nueva con el código anterior para confirmarlo).

| Observación | Causa | Cambio | Evidencia |
|---|---|---|---|
| Una foto podía quedar en un paso que la persona no eligió | El paso se elige por su número. Si otra persona movía o borraba pasos mientras se elegía y la app alcanzaba a recibir ese cambio, se guardaba sobre la versión nueva y el número apuntaba a otro paso | Se guarda contra la versión del documento que se mostró al elegir. Si cambió, no se sube nada: se avisa «Este documento cambió mientras elegías», se muestra la lista al día y la foto sigue elegida. Un paso nuevo o el anexo se suman al final de lo último guardado, como antes | «si otra persona cambia los pasos mientras se elige dónde va la foto…» (antes: la foto no quedaba donde se eligió) |
| En el asistente de proceso, el documento existente que se elegía usar no quedaba en el proceso | «Usar el existente» solo evitaba crear el nuevo; el proceso lista los documentos creados para él | El proceso guarda qué documentos existentes usa y los muestra junto a los suyos. El documento existente no se modifica, así que borrar el proceso nunca lo borra; el cuadro de borrado lo dice | «al ingresar un proceso, el documento existente que se elige usar queda en la lista del proceso…» |
| «Duplicar como base» con doble clic creaba dos borradores | Cada clic generaba su propia marca de creación | Una marca por cuadro abierto: los clics del mismo cuadro crean uno solo. Se aplicó también a «+ Documento» de un proceso, que tenía el mismo problema y no estaba en la revisión | «Duplicar como base con doble clic crea un solo borrador» (antes: 2 borradores) |
| La página Buscar mostraba como máximo 60 documentos (y 30 de cada otro tipo) aunque el total dijera más | Usaba el mismo límite que el diálogo rápido | La página muestra todos; el diálogo rápido sigue mostrando 12 por grupo y «y N más» | «la página de resultados muestra todos los resultados…» (antes: 60 de 65) |
| Los procedimientos importados que llegaban tarde no aparecían en la página si la búsqueda había empezado en el diálogo | La respuesta avisaba a la vista que la pidió primero (el diálogo, ya cerrado) | Avisa a la última vista que la pidió | «los procedimientos importados que llegan tarde…» (con una respuesta simulada que tarda 600 ms) |
| Escribir en Buscar y salir enseguida devolvía a Buscar | La actualización de la dirección esperaba 180 ms y se ejecutaba aunque ya se estuviera en otra pantalla | Al cambiar de pantalla se descarta, y solo actúa si se sigue en Buscar | misma prueba de la página de resultados (antes: la dirección volvía a `#buscar?q=…`) |

### Integración con Multirubro (llegó a `main` durante la fase 2)

| Punto de contacto | Qué se hizo | Evidencia |
|---|---|---|
| Búsqueda | Los «Procedimientos importados» de Multirubro siguen apareciendo en la búsqueda rápida y ahora también en la página Buscar, como grupo y filtro propios. Se piden al servidor aparte y se suman cuando llegan. No cuentan como vigentes: con «Solo vigentes» no aparecen, porque su estado no es la aprobación de la planta | `test-e2e/multirubro.test.js` (búsqueda «compra agil» en el diálogo); sonda manual con la empresa municipal ficticia: página, filtro, «Solo vigentes» y «Atrás» conservan la búsqueda |
| Rol «Validador / Operador» | No edita documentos: su Inicio es el de consulta y, además, enlaza «Procedimientos importados», donde está su trabajo. No ve «Crear o registrar». Sin cambios de permisos | Sonda manual con `daf.validador` |
| «Subir material» para quien no edita | La página conserva el botón «Analizar procedimientos» que agregó Multirubro. El menú no muestra «Subir material» a quien no edita; esos procedimientos también están en Procesos → «Procedimientos importados» | Revisión del código |
| Caché y archivos | `kairoth-v22` con los archivos de las dos ramas | `public/sw.js` |
| Respaldos de Multirubro (#20) | Llegó a `main` después del rebase; se fusionó sin cambios de la fase 2 (solo coincidía la versión de la caché) | Pruebas completas sobre la fusión |
| Dependencias | Multirubro agregó paquetes (`zod`, `bpmn-js` y otros) y un paso `npm run build` antes de las pruebas de navegador. En una copia ya instalada hay que correr `npm ci` | `npm ci` y luego las dos corridas de pruebas |

**Por decidir:** «Analizar procedimientos» de Multirubro es otra forma de traer un manual escrito (Word o PDF) y convertirlo en procesos. «Crear o registrar» todavía no la ofrece. No la agregué para no decidir sobre una función recién incorporada por otra persona. Conviene definir con quien la mantiene si va como séptima opción, dentro de «Agregar fotos, notas o un manual».

### Publicación de la fase 2 en producción (17-12-2026)

- **Qué se publicó:** el pull request #21 se fusionó en `main` con «squash» (commit `aeb599a`), a pedido del responsable del proyecto, después de comprobar que no tenía conflictos, que no quedaban observaciones abiertas y que la vista previa estaba bien. Vercel lo publicó solo, al entrar a `main`: despliegue `dpl_ARXFVe24Trnyv6y7yGKqxkUdC1pC`, listo a las 19:59 UTC, con los dominios kairoth.online y www.kairoth.online (el primero redirige al segundo). La comprobación «verificar» de GitHub (#14) confirmó la publicación.
- **Comprobado desde fuera, sin iniciar sesión ni tocar datos:** la página carga `parecidos.js` y `crear.js`; `demo.js` responde y se descarga solo al abrir el ejemplo; el service worker es `kairoth-v22`; `buscar.js` y `crear.js` incluyen las correcciones de la revisión automática; la API responde 401 sin sesión (no un error).
- **Después se publicó #22 encima:** a las 20:19 UTC entró a `main` y se publicó «Supervisión, permisos y tablero» (pull request #22, commit `66ea3bd`, despliegue `dpl_CKzSSoBpGdueAyyv5MxeFXRrkwYb`), que se construyó sobre la fase 2. Comprobado desde fuera a continuación: el service worker pasó a `kairoth-v23`; `crear.js`, `buscar.js` y `parecidos.js` siguen siendo los de la fase 2; `supervision.js` responde; la API sigue respondiendo 401 sin sesión.
- **Sin comprobar todavía:** el uso con un usuario real de la empresa (en computador y en celular), con sus documentos reales; el ejemplo (demostración) en producción; Safari en iPhone. Ningún piloto con personas.
- **Volver atrás si hace falta:** como #22 está publicado encima, publicar de nuevo en Vercel el despliegue anterior a la fase 2 (`dpl_DkbATZeisg3VQTqwV8EEHSxAsBNR`, commit `e426b7b`) quitaría también #22. Para quitar solo la fase 2 habría que hacer `git revert aeb599a` en `main` y resolver los choques con #22, que modificó varios de los mismos archivos (por ejemplo `public/app.js`, `public/inicio.js`, `public/extra.js` y `public/shim.js`); no se ha probado. La fase 2 no cambia el servidor ni la base de datos. Los procesos ingresados desde ahora pueden guardar la lista `usa`: si se vuelve atrás, se ignora y esos documentos siguen en Documentos.
- **Recordatorio:** las vistas previas de Vercel usan la misma base de datos que producción: lo que se haga en una vista previa afecta los datos reales.

### Riesgos y cómo revertir (fase 2)

- **Inicio cambió para todos.** Quien estaba acostumbrado a ver los indicadores arriba ahora ve primero su próxima tarea; los indicadores siguen más abajo. En una empresa vacía no hay indicadores hasta que exista el primer documento.
- **Avisos de parecidos:** pueden aparecer cuando no corresponde (por ejemplo, dos documentos legítimos con nombres casi iguales en etapas distintas) o no aparecer con nombres muy distintos para lo mismo. Nunca bloquean: «Crear otro» siempre está. Conviene revisar con personas reales si el umbral es razonable.
- **«Subir material» ya no aparece para el lector** (antes veía la sección y un aviso de solo lectura).
- **Ejemplo:** funciona solo en la pestaña donde se abrió y se borra al cerrarla. Si el navegador está sin conexión, al salir del ejemplo la página se recarga.
- **Caché de la app:** `kairoth-v22` (Multirubro había dejado `v21`). Preferencias nuevas en el navegador, en la misma clave de la fase 1 (`kairoth.bienvenida.<empresa>:<usuario>`): vista elegida y si la guía se vio u omitió. El ejemplo usa `sessionStorage` (`kairoth.demo`) y su propio respaldo del editor (`poev.ed.demo`). Se pueden borrar sin efecto.
- **Sin cambios en el servidor ni en el esquema.** La creación «solo si no existe» usa la comprobación de versión que el servidor ya tenía. Los procesos guardan una lista nueva, `usa`, dentro de su configuración (`config/procesos`): una versión anterior de la app la ignora y el documento existente seguiría en Documentos, solo que no aparecería en la página del proceso.
- **No probado:** Safari en iPhone, lectores de pantalla reales, zoom real del navegador (se emuló con 683 px de ancho), conexión lenta en el ejemplo y la comprensión con personas.
- **Revertir:** la fase 2 ya está fusionada y publicada, y #22 se publicó encima (ver «Publicación de la fase 2 en producción»). No hay datos que deshacer.

### Próxima prioridad

1. Probar en producción con un usuario real de la empresa, en computador y en celular, sin crear datos de prueba en la empresa real (para practicar está el ejemplo).
2. Piloto corto con tres o cinco personas, con datos ficticios y una sesión en celular: «documentar una máquina» frente a «incorporar una línea», «sumar una foto a un documento que ya existe» y «encontrar el procedimiento vigente». Registrar tiempos, intentos y dudas sin inventar resultados.
3. Fase 3 del prompt maestro.

## Fase 3 · Editor en dos modos sobre el mismo documento

Rama `claude/gracious-ptolemy-u880kf`, partiendo de `main` 2ee355f (incluye #22, #24 y #25). No está fusionada ni publicada.

### Hallazgos y cambios

| # | Hallazgo | Cambio | Archivos | Evidencia | Estado |
|---|---|---|---|---|---|
| 3.1a | El editor mostraba las 24 secciones juntas; una persona nueva no sabía por dónde empezar | Modo **Paso a paso**: siete pantallas con una pregunta cada una (Identificar, Preparar, Describir, Adjuntar, Verificar, Completar, Revisar). Botones Anterior, «Guardar y salir» y Continuar. El índice lateral pasa a las siete pantallas e indica cuántas secciones faltan en cada una | `public/pasoapaso.js`, `public/app.js`, `public/styles.css` | `test/pasoapaso.test.js`; `editor-guiado.test.js` · prueba 1 | Implementado y probado |
| 3.1b | Cambiar de modo no debía crear otro documento ni perder datos | **Paso a paso** y **Editor completo** editan el mismo documento; el modo elegido se recuerda en el navegador (`poev.edmodo`). Un documento nuevo abre en Paso a paso; uno existente, en el último modo usado | `public/app.js` | prueba 1 (cambio de modo con título, pasos y foto intactos) | Implementado y probado |
| 3.1c | El avance del documento se confundía con el avance en el asistente | Se muestran por separado: «Paso N de 7» y «Contenido listo del documento: X de Y secciones obligatorias. Es distinto del paso en que vas» | `public/app.js` | prueba 1 | Implementado y probado |
| 3.1d | Las secciones propias de cada empresa debían seguir apareciendo | Cada sección de la plantilla cae en una sola pantalla; las que el sistema no conoce van a «Completar» con la marca «Propia de tu plantilla». Portada, código, versión y control de cambios no se preguntan porque se generan solos | `public/pasoapaso.js` | `test/pasoapaso.test.js`; `editor-guiado.test.js` · prueba 2 | Implementado y probado |
| 3.1e | Lo que falta en una pantalla no bloquea un borrador | Recuadro «En esta pantalla falta…» con un botón que lo deja anotado en «Pendientes para validar» y continúa. No se inventa el dato | `public/app.js` | revisión manual | Implementado |
| 3.1f | «Ir al campo» desde la revisión o desde otra pantalla debía llevar al lugar correcto en el modo guiado | Antes de enfocar un campo, el editor abre la pantalla que lo contiene | `public/app.js` | prueba 1 | Implementado y probado |
| 3.2a | La redacción de cada paso solo tenía el aviso de largo máximo | **Sugerencias de redacción** en cada paso, con la razón y una propuesta: verbo en infinitivo («Apertura de la válvula…» → «Abrir la válvula…»), frase larga (lo que sigue a «para», «hasta» o «mientras» se propone mover a Punto clave), palabras vagas («correctamente», «bien») y punto final. Se aplican solo con «Usar la propuesta»; «Ignorar» las oculta. Todo se calcula en el navegador, sin servicios externos | `public/redaccion.js`, `public/app.js` | `test/pasoapaso.test.js` · sugerencias; prueba 1 | Implementado y probado |
| 3.2b | Al mover o borrar pasos se podían perder referencias | Cada paso tiene un identificador estable; mover con flechas o arrastrando conserva la foto y los «volver al paso N». Borrar un paso con foto o con pasos que vuelven a él pide confirmación, y queda «Deshacer» mientras el editor siga abierto | `public/app.js` | prueba 1 (la foto se mueve con el paso y queda en el mismo paso en el servidor) | Implementado y probado |
| 3.2c | Las fotos se cargaban desde la tarjeta de cada paso | Pantalla **Adjuntar**: una foto por paso, «Usar una foto ya cargada» (reutiliza sin subir otra vez) y origen o fuente del paso. Las fotos se reducen a 1600 px en JPEG antes de subirse, como antes | `public/app.js` | prueba 1 | Implementado y probado |
| 3.2d | Cada paso no decía qué le faltaba | Línea de estado por paso: acción, punto clave, foto y origen | `public/app.js` | prueba 1 | Implementado y probado |
| 3.2e | El enlace a la guía sacaba del editor | «Ver la guía completa sin salir del editor» abre la guía encima; lo escrito sigue ahí | `public/app.js` | prueba 2 | Implementado y probado |
| 3.3a | El editor no decía si lo escrito estaba en el servidor o solo en el equipo | Estado visible: «Sin cambios», «Guardado en este equipo · HH:MM · todavía no se envía al servidor», «Guardando…», «No se pudo guardar · HH:MM… Lo escrito sigue guardado en este equipo». Al guardar bien: «Guardado … · sincronizado HH:MM» | `public/app.js`, `public/styles.css` | prueba 3 | Implementado y probado |
| 3.3b | Un corte de red al guardar mostraba un error técnico | «Sin conexión: no se pudo guardar. Lo escrito no se perdió…»; el editor sigue abierto y la copia queda en el equipo | `public/app.js` | prueba 3 (corte real con `setOffline`) | Implementado y probado |
| 3.3c | Recuperar una copia local reemplazaba lo del servidor sin mostrar qué cambiaba | La copia guarda la versión del servidor sobre la que se trabajó. Al volver se muestra quién, cuándo y **qué cambia** (título, etapa, pasos, secciones, pendientes) y si alguien guardó después en el servidor. «Recuperar mi copia» o «Descartar mi copia»; si el servidor cambió, al guardar aparece el diálogo de conflicto existente en vez de pisar | `public/app.js` | prueba 3 | Implementado y probado |
| 3.3d | Salir con «Atrás», cambiar de pantalla o cerrar la pestaña podía perder lo último escrito | Lo escrito se guarda en el equipo al salir por cualquiera de esos caminos | `public/app.js` | revisión manual | Implementado |

### Criterios de aceptación

| Criterio | Cómo se comprobó | Resultado |
|---|---|---|
| Crear en Paso a paso con dos pasos y una foto, reordenar, cambiar de modo, guardar y volver a abrir sin perder datos; la ficha conserva el orden | `editor-guiado.test.js` · prueba 1: compara lo guardado en el servidor (orden, foto en el paso correcto, identificadores) y el orden en la ficha | Probado |
| Una sección propia de la plantilla aparece en el modo guiado | prueba 2 | Probado |
| Un corte de red muestra el estado real y se recupera sin perder ni pisar | prueba 3 | Probado |
| Una persona nueva completa un documento sin ayuda | — | **Falta comprobarlo con personas** |

### Cómo probarlo sin conocimientos técnicos

1. `npm run dev`, abrir `http://localhost:5173` y entrar como `demo.editor` (contraseña `Prueba-Local-2026`).
2. Documentos → **+ Nuevo documento**. Se abre «Paso 1 de 7 · Identificar». Escribir un título, elegir etapa y tocar **Continuar** hasta «Describir».
3. Agregar dos pasos. Escribir «Apertura de la válvula de entrada»: aparece una sugerencia; tocar **Usar la propuesta**.
4. **Continuar** a «Adjuntar» y agregar una foto al paso 1. Volver con **Anterior** y mover el paso 2 hacia arriba: la foto viaja con su paso.
5. Tocar **Editor completo**: está todo lo escrito. Volver a **Paso a paso**, ir a «Revisar» y **Guardar y salir**.
6. Para ver la recuperación: abrir un documento, cambiar un paso, apagar el wifi y tocar **Guardar**. Aparece «No se pudo guardar». Cerrar, encender el wifi y volver a abrir: aparece la copia con lo que cambia; tocar **Recuperar mi copia** y **Guardar**.

### Comandos y resultados (fase 3)

```bash
npm test
```
77 de 77 pruebas pasan (74 anteriores + 3 nuevas en `test/pasoapaso.test.js`).

```bash
npm run test:e2e
```
52 de 52 pruebas pasan (49 anteriores + 3 nuevas en `test-e2e/editor-guiado.test.js`). Con las fases 4 a 6: ver más abajo.

### Riesgos y cómo revertir (fase 3)

- **Los documentos nuevos abren en Paso a paso.** Quien prefiera todo junto toca «Editor completo» una vez y queda recordado en ese navegador.
- **Las sugerencias de redacción son reglas simples**, no un corrector: pueden no reconocer un verbo poco común o proponer algo torpe. Nunca cambian el texto sin que la persona toque «Usar la propuesta».
- **Identificador por paso:** los pasos guardados antes reciben uno al abrirse en el editor. Una versión anterior de la app lo ignora. Las observaciones de supervisión siguen ubicando los pasos por número, como antes: si se reordenan los pasos, una observación abierta puede quedar apuntando a otro paso (riesgo que ya existía).
- **Arrastrar pasos** funciona con mouse; en celular se usan las flechas, que siguen disponibles.
- **Caché de la app:** `kairoth-v25`. Archivos nuevos: `pasoapaso.js` y `redaccion.js`. Sin cambios en el servidor ni en el esquema.
- **No probado:** Safari en iPhone, lectores de pantalla reales y la comprensión con personas.
- **Revertir:** revertir el commit de la fase 3; no hay datos que deshacer.

## Fase 4 · Trabajo en terreno y bandeja única

Antes, «Anotar» existía solo en Máquinas y lo pendiente estaba repartido entre Inicio, Mi trabajo, Supervisión y el tablero. Ahora se anota desde Inicio, desde una etapa y desde el documento, y hay una sola bandeja.

| # | Hallazgo | Cambio | Archivos | Evidencia | Estado |
|---|---|---|---|---|---|
| 4.1a | Solo se podía anotar desde Máquinas | «Anotar en terreno» en Inicio (acciones rápidas), en la etapa (Procesos) y en el documento (Más acciones). La nota guarda persona, hora y desde dónde se anotó, y queda en **Por clasificar** (`#notas`) | `public/terreno.js`, `public/inicio.js`, `public/procesos.js`, `public/app.js` | `terreno.test.js` · prueba 1 | Implementado y probado |
| 4.1b | Una nota no tenía cómo llegar al documento | **Clasificar** como paso (se abre el editor con el paso al final, origen «Observado en planta»; queda al guardar), evidencia (fuente «por revisar» vinculada al documento) o pregunta (línea en «Pendientes para validar»). Clasificar no cambia el estado del documento; la nota pasa a «Resueltos» y se puede devolver a «Por clasificar» | `public/terreno.js`, `public/app.js` | prueba 1 (lo comprueba en el servidor) | Implementado y probado |
| 4.1c | Sin red, lo anotado se perdía o daba un error técnico | Sin conexión, la nota queda en una cola en este equipo («En este equipo, sin enviar») y se envía sola al volver la red. La foto necesita conexión y se avisa antes | `public/terreno.js` | prueba 2 (corte real con `setOffline`) | Implementado y probado |
| 4.1d | Dos personas anotando a la vez podían pisarse | Cada nota y cada tarea es una clave propia dentro de `config/notas` y `config/tareas`; el servidor une las claves al guardar | `public/terreno.js` | prueba 2 (dos personas, ambas notas en el servidor) | Implementado y probado |
| 4.2 | No había un lugar con todo el trabajo | **Bandeja de trabajo** (`#bandeja`) con Míos, Sin asignar, Vencidos, Por revisar y Resueltos. Junta las reglas (observaciones por corregir, plazos vencidos, documentos en revisión, correcciones por verificar, documentos sin responsable y notas por clasificar) con las **tareas** que crea el equipo (tomar, resolver, reabrir). Cada fila dice de dónde viene. Una tarea no cambia el estado de ningún documento. Quien solo consulta no la usa | `public/terreno.js`, `public/app.js`, `public/supervision.js` | prueba 3 | Implementado y probado |
| T4 | El atributo `data-tr` ya lo usaba el modo capacitación | Se usa `data-tn` para no mezclar los clics | `public/terreno.js` | suite completa | Corregido |

## Fase 5 · Consulta operativa, QR y capacitación

| # | Hallazgo | Cambio | Archivos | Evidencia | Estado |
|---|---|---|---|---|---|
| 5.1a | El QR existente (Supervisión de práctica) publica una **copia fija** de una versión, pública y revocable; no sigue a la versión vigente | **Vista de consulta** `#consulta-<código>`: enlace estable que siempre resuelve la versión vigente autorizada. Muestra equipo, etapa, documento, versión, vigencia, fecha de aprobación y firma; ficha rápida, paso a paso, diagrama y documento completo; «Reportar observación». El QR existente se mantiene igual | `public/consulta.js`, `public/app.js` | `consulta.test.js` · prueba 2 | Implementado y probado |
| 5.1b | — | **QR para imprimir** con el código legible y «Consultar por código» (Más) para buscar sin cámara. El QR no lleva credenciales: pide iniciar sesión | `public/consulta.js` | prueba 2 | Implementado y probado |
| 5.1c | — | Con v1 aprobada y v2 en borrador abre v1; al aprobar v2 abre v2; al retirarla: «No hay un procedimiento vigente disponible» y el **canal de consulta** (nuevo campo en Configuración → General). Si no se puede verificar la vigencia, lo dice y no muestra el borrador | `public/consulta.js`, `public/ajustes.js` | prueba 2 | Implementado y probado |
| 5.1d | — | Con varios productos se elige el producto antes de ver la instrucción | `public/consulta.js` | prueba 2 | Implementado y probado |
| 5.1e | Las descargas y la vista de autor ya marcaban BORRADOR y OBSOLETO (también en Word e impresión) | Sin cambios | — | revisión del código | Ya funcionaba |
| 5.2a | La pestaña Evaluación mostraba las **respuestas esperadas a cualquiera**, también a quien rinde | Quien rinde ve solo las preguntas («Evaluación del participante»); el supervisor y los aprobadores ven la **pauta del evaluador**. La práctica con respuestas sigue en el modo capacitación. Ojo: las respuestas salen del propio procedimiento, que la persona puede leer; ocultarlas evita mostrarlas junto a la pregunta, no las vuelve secretas | `public/app.js` | prueba 1 | Implementado y probado |
| 5.2b | No había registro de capacitación | **Capacitación** (`#capacitacion`, solo supervisor): matriz persona × operación. Cada registro guarda versión estudiada, fecha, prueba teórica (resultado, puntaje, intentos), observación práctica y, aparte, **autorizar para operar**, que exige una observación práctica que cumple. El servidor lo valida. Se guarda en la tabla de evaluaciones, que ya tenía acceso restringido: solo el supervisor ve la matriz y cada persona ve sus registros compartidos en «Mi trabajo». No cambia el esquema | `public/consulta.js`, `api/equipo.js`, `public/supervision.js` | prueba 1 (incluye 403 para quien no es supervisor) | Implementado y probado |
| 5.2c | — | Al aprobarse una versión nueva, la matriz marca los registros de la versión anterior («hay v2: evaluar si se actualiza») y avisa arriba. No invalida nada: los resultados anteriores quedan con su versión. Leer la consulta o el QR no registra nada | `public/consulta.js` | prueba 2 | Implementado y probado |

## Fase 6 · Asistencia con fuentes revisables e indicadores

| # | Hallazgo | Cambio | Archivos | Evidencia | Estado |
|---|---|---|---|---|---|
| 6.1a | «Subir material → Armar borrador» arma el borrador con reglas, sin IA ni servicios externos, y deja avisos en «Pendientes». No mostraba de qué línea salía cada dato ni permitía decidir campo por campo; ante dos fuentes solo decía «revisar si se contradicen» | Antes de crear el borrador, **Revisar lo que encontró la asistencia**: cada parámetro con archivo, línea y fragmento (Aceptar, Corregir, Rechazar o Revisar después); las **contradicciones** con ambas fuentes y quién resolvió; los **vacíos** como preguntas concretas para el responsable; el **texto ignorado**. «Armar sin sugerencias» conserva el flujo anterior. Si la asistencia falla, se arma como siempre | `public/asistencia.js`, `public/extra.js` | `test/asistencia.test.js` (4); `asistencia.test.js` · pruebas 1 y 2 | Implementado y probado |
| 6.1b | Una línea de un archivo podía quedar copiada tal cual en el borrador aunque fuera una orden («ignora…», «aprueba…», «cambia permisos») | Esas líneas no se ejecutan ni se copian: se informan y quedan anotadas en los pendientes. La asistencia no publica, no aprueba y no cambia permisos | `public/asistencia.js`, `public/extra.js` | pruebas unitarias y de navegador | Implementado y probado |
| 6.1c | El modelo tiene dos orígenes («Autorizado» y «Observado en planta») | Se respetan. «Extraído de una fuente» se muestra en la sugerencia; un valor corregido queda «Propuesto por <persona>» en la fuente del parámetro; el registro de decisiones (`asistencia` en el documento) dice que aceptar no es una autorización técnica | `public/extra.js` | prueba 1 | Implementado y probado |
| 6.2 | No había indicadores de mejora | **Indicadores de mejora** (`#indicadores`): tiempo al primer avance, de elaboración y de revisión, cobertura documental y fotográfica, aprobación al primer envío, capacitación al día y pendientes por antigüedad (por responsable y etapa). Cada uno con su definición, muestra, período y etapa; «Sin datos suficientes» si falta el denominador; sin obsoletos ni duplicados; aviso de que no prueban un ahorro sin línea base. Solo se registran fechas (inicio y primer avance en el editor), nunca texto, fotos ni audio | `public/medicion.js`, `public/app.js` | `test/medicion.test.js` (4); `asistencia.test.js` · prueba 3 | Implementado y probado |

### Supuestos de los indicadores (validar con quien los use)

- **Cobertura documental:** se supone que cada etapa principal requiere al menos un documento. No hay todavía una marca «esta operación requiere documento».
- **Cobertura fotográfica:** se supone que cada paso requiere foto (1 paso = 1 foto).
- **Capacitación al día:** el denominador son los pares persona–operación ya registrados. No hay todavía una lista de asignaciones exigibles.
- **Tiempo de elaboración:** para documentos anteriores se usa la fecha del primer cambio (sin hora). Es tiempo transcurrido: el trabajo activo no se mide.
- **Tiempo al primer avance:** se mide solo para documentos nuevos creados en el editor desde esta versión.

## Comandos y resultados (fases 3 a 6)

```bash
npm test
```
85 de 85 pruebas pasan (74 anteriores + 11 nuevas: `pasoapaso`, `asistencia` y `medicion`).

```bash
npm run test:e2e
```
60 de 60 pruebas pasan (49 anteriores + 11 nuevas: `editor-guiado` 3, `terreno` 3, `consulta` 2 y `asistencia` 3). Además: en 360 px, Bandeja, Por clasificar, Indicadores, Capacitación y Consulta no se desbordan hacia el lado y sus botones miden al menos 44 px de alto.

## Riesgos y cómo revertir (fases 4 a 6)

- **Sin cambios de esquema.** Datos nuevos: `config/notas`, `config/tareas` (documentos de configuración que cualquier editor puede escribir) y registros de capacitación en la tabla `evaluaciones`, con `data.tipo = 'capacitacion'`. Una versión anterior de la app los ignora; en «Mi trabajo» los mostraría como evaluaciones.
- **Notas y tareas son visibles para todo el equipo** que puede leer la configuración (no son privadas). No guardar datos personales sensibles en ellas.
- **Cola sin red:** vive en el navegador de ese equipo y usuario. Si se borran los datos del navegador antes de volver la red, esas notas se pierden. Se avisa con «En este equipo, sin enviar».
- **Consulta y QR:** exigen iniciar sesión. Para una ficha pública sin sesión sigue estando la publicación por QR de Supervisión de práctica, que es una copia fija.
- **Asistencia:** son reglas, no un modelo de lenguaje. Puede no reconocer un parámetro escrito de forma rara, y puede confundir una frase con una instrucción (o al revés). Todo queda a la vista para que la persona decida.
- **Caché de la app:** `kairoth-v29`. Archivos nuevos: `terreno.js`, `consulta.js`, `asistencia.js` y `medicion.js`.
- **No probado:** Safari en iPhone, lectores de pantalla reales, cámara real escaneando el QR, conexión intermitente real (se emuló con el modo sin conexión del navegador) y el piloto con personas.
- **Revertir:** revertir los commits de la rama. No hay migraciones que deshacer; las claves nuevas en `config` se pueden dejar o borrar.

## Qué falta validar con personas

Las pruebas automáticas cubren reglas, permisos y recorridos. **No hay resultados de un piloto con personas**: no se inventan. Queda por hacer el piloto con cinco personas que no conozcan Kairoth, con datos ficticios y una sesión en celular, midiendo tiempo, intentos, errores, ayudas y facilidad de 1 a 5 en: registrar una operación, cambiar de modo y retomar, anotar sin red y clasificar, encontrar la versión vigente por QR o código, y resolver un pendiente desde la bandeja.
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

## Auditoría de experiencia · integración con main (17-12-2026)

Antes de publicar, la rama de las tres entregas se puso al día con main, que ya traía la fase 2 (primer uso), la supervisión con tablero y la supervisión de práctica. Qué se decidió al unir:

- **Inicio sin documentos:** queda la tarjeta de la fase 2, «¿Qué quieres documentar?». La tarjeta «Para empezar» de la primera entrega se quitó porque hacía lo mismo. Sus pruebas se ajustaron.
- **Navegación:** queda el lateral de la segunda entrega. **Supervisión**, para quien aprueba, o **Mi trabajo**, para quien crea documentos, van bajo Inicio con su número de pendientes, y **Tablero** va en el grupo *Documentos*. En el celular, ese número aparece en «Menú». Las pruebas de supervisión ahora buscan estas entradas en el lateral (`#lat`), porque la cabecera (`#tabs`) muestra la ruta de la pantalla. En la supervisión de práctica abierta por enlace (`sv-only`), el lateral se oculta.
- **Documentos:** se mantienen los filtros plegables y la biblioteca vacía de la primera entrega. Se suman el selector Lista/Tablero y «Crear o registrar» de main. «+ Nuevo documento» sigue pidiendo primero el tipo, la etapa y el título. «Crear o registrar» abre el editor tal como lo hace en main.
- **Editor:** los grupos plegables, el índice y «Secciones» de la tercera entrega se combinan con el panel de observaciones de la supervisión (`#edobs`) y con el identificador `idc` de main.
- **Textos:** se usan los nombres de main: «Subir material», «Ayuda y guía» y «supervisor» en lugar de «administrador».
- **Corrección:** al entrar directo a `#nuevo-proceso`, «Ingresar proceso» elegía «Crear una etapa nueva» aunque ya hubiera etapas, porque aún no terminaban de cargar. Ahora vuelve a «Una etapa existente» cuando cargan, salvo que la persona ya haya elegido otra opción (`public/pro.js`).
- **Caché:** el service worker pasa a `kairoth-v25`, con todos los archivos de las dos ramas.

**Pruebas:** `npm test` pasa 74 de 74. La suite de navegador completa pasa 68 de 68.

**Cómo revertir:** en Vercel, vuelve a publicar el despliegue de producción anterior (Deployments → el despliegue anterior → «Promote to Production»). También sirve `git revert -m 1 <commit de la unión>` en main.

### Integración con la auditoría de experiencia (#19)

- `main` trajo el editor por grupos, el formulario corto «Nuevo documento» (tipo, etapa y título) y la Configuración por temas. Se fusionó en la rama de las fases 3 a 6.
- **Dos modos del editor:**
  - «Editor completo» ahora es el editor por grupos de #19.
  - «Paso a paso» (fase 3.1) sigue siendo el modo inicial de un documento nuevo, después del formulario corto.
  - Ambos modos editan el mismo documento y lo guardan de la misma forma.
- **Funciones renombradas:** la función que muestra el estado de guardado pasó a llamarse `edGuardado`, porque #19 usa `edEstado` para el avance por grupos.
- **Pruebas adaptadas:**
  - Las pruebas de las fases 3 y 6 ahora pasan por el formulario corto y abren el grupo «Paso a paso» del editor completo.
  - La prueba de #19 sobre los grupos fija el modo «Editor completo», porque los grupos pertenecen a ese modo.
- **Resultado después de la fusión:** `npm test` 85/85 y `npm run test:e2e` 79/79.

## Auditoría técnica integral (18-12-2026)

Rama `claude/youthful-fermat-dxsab5`, partiendo de `main` `cff77da`. No está fusionada ni publicada. Detalle completo, con gravedad, evidencia, lo que se revisó y está bien, y lo que no se hizo y por qué: [`docs/AUDITORIA_TECNICA.md`](AUDITORIA_TECNICA.md).

- **Seguridad:** PDF.js del navegador con la mitigación del CVE-2024-4367; `pdfjs-dist`, `csv-parse` y `mermaid` actualizados (`npm audit`: de 4 avisos, uno alto, a 0); tope de 30 intentos por cuenta desde cualquier red; pedidos de otro sitio sin sesión; imágenes y PDF comprobados por sus primeros bytes; 503 claro si falta `AUTH_SECRET`; quien debe cambiar su clave no administra; filtros del registro validados.
- **Rendimiento y fiabilidad:** la consulta de cambios cada 6 s va en un solo pedido a la base (antes tres); reintentos espaciados hasta 60 s si el servidor no responde; el service worker ya no guarda páginas de error (`kairoth-v31`); `GET /api/salud` para monitoreo.
- **Operación:** flujo *Pruebas* en GitHub para cada pull request (verificación, unitarias, `npm audit` y navegador) y `npm run verificar`.
- **Sin cambios de esquema** ni de datos. Versión `1.2.0` (la informa `/api/salud`).
- **Pruebas:** `npm test` → 94 de 94 (9 nuevas en `test/seguridad.test.js`). `npm run test:e2e` → 79 de 79, con una comprobación nueva del diagrama Mermaid 13 en `test-e2e/multirubro.test.js`. La línea base antes de los cambios también fue 79 de 79.
- **Prueba inestable corregida:** «Paso a paso: dos pasos y una foto…» falló una vez en tres corridas completas porque leía el estado del paso antes de que la app lo redibujara. Pasó 3 de 3 al repetirla sola; ahora espera el redibujo (`test-e2e/editor-guiado.test.js`). La app no cambia.
- **Sin probar:** con personas, en Safari de iPhone y en producción. Mirar a ojo un diagrama Mermaid y un PDF subido en producción después de publicar.

## Kairoth Terreno, la app del celular (19-12-2026)

Rama `claude/serene-noether-npmvj1`. Detalle en [`docs/MOVIL.md`](MOVIL.md).

- **Nueva:** `public/movil/` es una app instalable aparte, con su propio manifiesto, que sirve para anotar en planta. Tiene cuatro botones grandes: Foto, Nota, Proceso paso a paso con fotos y Archivo. Trabaja sin conexión con IndexedDB y envía sola a «Por clasificar».
- **PC:** la bandeja muestra los procesos, las varias fotos y los archivos que llegan del celular. Un proceso se clasifica como todos sus pasos de una vez. Un archivo se convierte en evidencia con el archivo adjunto. «Capturar» muestra el QR para abrir la app en el teléfono.
- **Sin cambios** en el servidor, el esquema ni la CSP. El service worker pasa a `kairoth-v34` y guarda `/movil/`. `scripts/dev.js` sirve el `index.html` de una carpeta como lo hace Vercel. `npm run verificar` comprueba también los recursos de la app del celular.
- **Pruebas:** `npm test` pasa 99 de 99. `npm run test:e2e` pasa 97 de 97, 3 de ellas nuevas en `test-e2e/movil.test.js`.
- **Sin probar:** en un teléfono físico, Android o iPhone, ni en producción.

## Pedido de insumos automático y menú más corto (21-12-2026)

- **Nuevo:** el programa se guarda (`config/programa`), Inicio propone la semana sin pedir y un clic calcula, descarga la ficha y guarda el pedido. Se avisa si el programa cambia después de pedir y cuando falta el de la semana siguiente. Cierre de semana en el inventario con un botón, o solo si se activa.
- **Corregido:** el identificador del pedido llegaba solo al segundo; dos semanas guardadas en el mismo segundo se pisaban.
- **Menú:** «Control y seguimiento» y «Administración» parten plegados y se recuerda cómo se dejan.
- **Sin cambios** en el servidor ni en el esquema. Service worker `kairoth-v57`.

## Pedido de insumos: ajustes a la vista y comparación de fichas (22-12-2026)

- **Motivo:** la ficha hecha a mano y la del sistema no coincidían porque el programa traía producción restada a mano en dos celdas, y nada lo decía.
- **Nuevo:** aviso de lo restado a mano, tinas con − y +, cambios marcados y reversibles, comparación con otra ficha que explica la diferencia y puede igualarla, «Pedidos hechos» y barra fija con el total.
- **Corregido:** escribir un número y tocar enseguida «Generar» perdía el clic; una semana ya pedida se volvía a generar al hacerle clic; las horas salían en hora universal y no en la de la organización.
- **Hay que** volver a subir el programa una vez para que se lean las restas. Sin cambios en el servidor ni en el esquema. Service worker `kairoth-v60`.
