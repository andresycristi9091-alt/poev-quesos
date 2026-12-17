# Kairoth · Registro de avance de las mejoras

Registro para retomar el trabajo desde el último resultado comprobado, sin repetir la auditoría completa.
Todo se hizo y probó en desarrollo, con datos ficticios; durante el trabajo no se tocaron datos reales. Las fases 1 y 2 se publicaron en producción el 17-12-2026, a pedido del responsable del proyecto (ver «Publicación en producción» y «Publicación de la fase 2 en producción»). **La supervisión se publicó el mismo día, también a pedido del responsable del proyecto** (pull request #22, ver «Supervisión · Publicación en producción»).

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
