# Kairoth · Estandarización y eficiencia operativa (código fuente)

**Kairoth es un proyecto de Aether.** App web (PWA) para levantar los procesos de cualquier empresa o área, subir material, armar borradores de manuales POEV, generar diagramas de flujo automáticos y producir el material visual de capacitación (fichas de estación, modo capacitación y evaluación).

**Multiempresa:** una sola instalación atiende a varias empresas; cada una ve solo lo suyo y tiene **como máximo 3 accesos**. Las empresas y su primer acceso se habilitan desde la **Supersuite de Aether** con órdenes firmadas (Kairoth no tiene superusuarios). Detalle y contrato: [`docs/SUPERSUITE.md`](docs/SUPERSUITE.md).

## Qué hace
- **Empresas y accesos**: cada empresa tiene sus propios documentos, procesos, fotos, configuración, respaldo y auditoría, aislados en el servidor. Su administrador crea hasta 3 usuarios en total (*Usuarios* muestra «2 de 3 accesos»; borrar uno libera su acceso). El primer acceso llega como **enlace de activación** de un solo uso (vence en 7 días) para que la persona cree su contraseña. Una empresa suspendida desde la Supersuite pierde el acceso en segundos, sin perder datos. Las empresas nuevas parten con valores genéricos (sin datos de otra empresa).
- **Cuenta y acceso**: botón para **ver u ocultar la contraseña** en todos los campos, aviso de Bloq Mayús, medidor de seguridad y confirmación al crear o cambiar una clave. **Datos de inicio de sesión**: «Recordar mi usuario en este equipo» (lista de cuentas guardadas para tocar y entrar; solo nombres, nunca contraseñas) y ofrecimiento de guardar la contraseña en el gestor del navegador (Chrome, Edge, Safari, Firefox). «Mantener la sesión iniciada» (30 días) o sesión que se cierra al cerrar el navegador, para equipos compartidos. En «Mi cuenta»: ingreso anterior, cerrar la sesión en los demás equipos y, para el administrador, crear usuarios y dar claves nuevas con un generador de contraseñas seguras.
- **Procesos** (`#procesos`): cada etapa se levanta con su ficha (SIPOC, actividades, decisiones, responsables, equipos, riesgos). Estados: Por levantar → En levantamiento → Levantado → Validado. Etapas principales y de apoyo, orden y «siguiente etapa» editables; se pueden crear, renombrar (actualiza documentos, productos y fuentes) y borrar.
- **Diagramas** (`#diagramas`): se dibujan solos (SVG, sin internet): mapa general, uno por producto, uno por etapa, uno por documento, flujos de gestión y tabla SIPOC. Descarga en SVG/PNG, en **BPMN 2.0** (XML con su dibujo: piscina, eventos, compuertas con Sí/No y tareas, para abrirlo y editarlo en Bizagi Modeler —Exportar/Importar → Importar → BPMN—, Camunda o bpmn.io) y «paquete» ZIP con todos los diagramas en HTML (para imprimir o guardar como PDF), el `.bpmn` de cada uno numerado igual y un `LEAME.txt` con cómo abrirlos en Bizagi. Cuando **todas** las etapas quedan Levantado/Validado se avisa y el paquete sale como versión FINAL.
- **Visor de diagramas**: cada diagrama (documento, etapa, producto, mapa, gestión) se ve **vertical** o **horizontal BPMN** —el mismo dibujo del archivo `.bpmn`: piscina, eventos de inicio y fin, compuertas con su X, ★/⚠ marcados y el detalle de cada paso al pasar el mouse—, ajustado al ancho, completo o al 100 %, y en pantalla completa (Esc para salir). Un clic en un paso abre el editor en ese paso si el documento está en borrador o revisión; si está aprobado, lo muestra resaltado en «Paso a paso».
- **Revisión del modelo** (`FLOW.revisar`): como la validación de Bizagi, dice qué le falta al flujo de cada documento —falta (★ sin criterio, paso sin acción), revisar (★ sin «si no resulta», ⚠ sin riesgo, detener sin a quién avisar, paso de destino que ya no existe, parámetro crítico sin rango o sin acción, «aproximadamente») y sugerencias (verbo en infinitivo, punto clave, foto, repetir sin tope, registros)— con un botón «Ir al paso». Orienta: no impide guardar ni aprobar. Se ve en la pestaña Diagrama, en el panel de aprobación y en el editor.
- **Diagrama en vivo en el editor**: «◧ Diagrama en vivo» abre al costado (o abajo en pantallas chicas) el diagrama y la revisión, que se actualizan mientras escribes; tocar un paso del diagrama lleva a su campo.
- **Configuración** (`#ajustes`): nada es fijo. Nombres y metas, tipos de documento, secciones de cada tipo, columnas de cada tabla (y tablas nuevas), campos de las fichas de producto/etapa/fuente, plantillas y formato de la empresa. La guía se edita desde Más → Guía. La configuración se exporta, importa o restablece en Más → Respaldo → Configuración de la planta.
- Manuales con editor completo (código, tipo y etapa editables), versiones, Word, ficha rápida, evaluación (preguntas y observación práctica), fuentes y respaldo.
- **Control documental** (`#maestra`): lista maestra con versión vigente, estado, aprobador, firma electrónica y **revisión periódica** (cada N meses, con aviso previo). Exporta a Excel (CSV) e imprime en PDF.
- **Aprobación con firma electrónica**: solo los roles *aprobador* y *administrador* pueden aprobar o dejar obsoleto un documento; el servidor registra el usuario y la hora y archiva la versión aprobada. Un editor no puede saltarse esta regla ni llamando a la API directamente.
- **El servidor es dueño del control documental**: el número de versión, la fecha de aprobación, las firmas electrónicas y el archivo de versiones los pone el servidor; lo que mande el navegador en esos campos se ignora. Un documento aprobado u obsoleto no se modifica en el lugar (solo se puede reubicar de etapa o producto): para cambiarlo se crea una **nueva versión**. Las versiones archivadas no se pueden alterar.
- **Versión vigente**: mientras se prepara la v2, en planta sigue rigiendo la v1 aprobada. El borrador muestra «📌 En planta rige la v1 · Ver versión vigente», la tarjeta y la lista maestra dicen «rige v1», y el **modo capacitación** (y el QR de la ficha) enseña la v1 vigente, no el borrador; quien edita puede practicar con el borrador, con aviso. Un documento obsoleto se marca «no usar para operar». Al aprobar la v2, la v1 archivada queda obsoleta («reemplazada por v2»); al dejar obsoleto un documento se retiran todas sus versiones.
- **Comparar versiones** («⇄ Qué cambia»): desde el aviso de versión vigente, el historial de versiones o la ventana de envío a revisión/aprobación, muestra sección por sección qué se agregó, quitó o modificó (palabra por palabra) respecto de la versión anterior, sin mezclar datos de control (versión, estado, firmas). Quien aprueba ve exactamente qué cambia antes de firmar.
- **Estado del sistema** (`#sistema`, solo administrador): espacio que ocupa su empresa (base de datos, fotos y archivos, documentos, versiones y auditoría), accesos usados y lista de **archivos sin uso** (fotos reemplazadas o de documentos borrados) con vista previa. «Liberar espacio» borra solo los que llevan más de 30 días sin uso; el servidor vuelve a comprobar cada uno y lo deja en la auditoría.
- **Registro de auditoría** (`#auditoria`): el servidor anota cada creación, cambio, aprobación, borrado, subida de archivo, ingreso, intento fallido y cambio de usuarios. Filtros y descarga CSV. Cada documento muestra además su propio historial en «Versiones».
- **Edición simultánea segura**: si otra persona guardó el documento mientras lo editabas, se avisa quién y cuándo, y se elige entre revisar primero (los cambios quedan en el equipo) o guardar igual.
- **Sincronización incremental y uso sin conexión**: cada equipo descarga solo lo que cambió (no toda la base cada 6 s) y guarda una copia local; si se corta la red en planta, se puede seguir consultando documentos en modo lectura.
- **Búsqueda global** (botón 🔍, tecla `/` o Ctrl+K): documentos (código, título y contenido de los pasos), procesos, productos y fuentes; sin importar tildes ni mayúsculas.
- **Respaldo completo** (ZIP con datos **y** fotos, diagramas, logo y archivos de fuentes) y restauración por el administrador; recordatorio mensual en Inicio.
- **Sin dependencias externas**: librerías (JSZip, pdf.js, QR) y tipografía alojadas en `public/vendor/`; la app no llama a servidores de terceros y la CSP solo permite el propio dominio. El servidor solo habla con la Supersuite de Aether, si se configura, y solo envía ids (nunca nombres, correos ni contenido).
- **Usuarios y contraseñas**: como máximo 3 por empresa; los nombres de usuario son únicos en toda la plataforma (se entra solo con usuario y contraseña). El usuario creado por el administrador debe crear su propia contraseña al entrar por primera vez (y después de un restablecimiento); hasta entonces no puede modificar nada. Contraseñas de 8 a 128 caracteres, sin el nombre de usuario ni claves comunes (12345678, aaaaaaaa…).
- **Privada para buscadores**: `robots.txt`, cabecera `X-Robots-Tag` y meta `noindex` evitan que Google indexe la plataforma.
- **Mantenimiento**: los errores de la app en los navegadores quedan en la auditoría («Errores de la app»); cuando se publica una versión nueva, las tablets abiertas muestran «Hay una versión nueva · Actualizar».

Guía de implementación (instalación, alta de empresas, configuración estándar): [`docs/IMPLEMENTACION.md`](docs/IMPLEMENTACION.md). Órdenes de la Supersuite: [`docs/SUPERSUITE.md`](docs/SUPERSUITE.md).

Publicación automática: cada cambio en la rama main se despliega solo en Vercel.

En producción: https://www.kairoth.online (Vercel + base de datos Neon Postgres). `kairoth.online` redirige a `www`; la dirección antigua `poev-quesos.vercel.app` ya no existe.

## Marca
Estética Aether: marino `#0E1A3A`, dorado `#E0B050`, crema `#F5F3EC` y tipografía Inter (alojada en `public/vendor/fonts/`). Los logos de Kairoth (`public/marca/`) se usan **solo en la interfaz**: barra superior, pantalla de ingreso, panel «Mi cuenta», ícono de la app y de la pestaña. Los archivos oficiales (documento PDF/Word, fichas de estación, diagramas descargados y respaldos) no llevan el logo de Kairoth; usan el logo y los datos de la empresa (Más → Configuración → Empresa y formato), que en la barra superior aparecen junto a la marca.

Nota técnica: por compatibilidad se mantienen los nombres internos `poev` (cookie de sesión, copia local y ajustes guardados en cada equipo) y `quesos` (colección de productos), así nadie pierde su sesión ni sus ajustes al actualizar.

## Estructura
- `public/` — la app (HTML, JS, CSS sin compilar). `app.js` = pantallas y editor; `extra.js` = Subir y armar, motor de borradores (sin IA), ayudas y accesibilidad; `pro.js` = documento PDF y ficha de estación profesionales, modo capacitación, puesta en marcha de procesos nuevos (asistente de ingreso y hoja de ruta), datos de la empresa y duplicar documentos; `procesos.js` = levantamiento de procesos por etapa y SIPOC; `flujos.js` = motor de diagramas de flujo (SVG y exportación a BPMN 2.0); `ajustes.js` = configuración; `control.js` = lista maestra, revisión periódica y auditoría; `buscar.js` = búsqueda global; `maquinas.js` = fichas de máquinas (manuales, observación en planta, cruce y manual final); `cruce.js` = lógica del cruce manual ↔ planta, sin interfaz y probada con `npm test`; `borrar.js` = borrar datos con confirmación; `vendor/` = librerías y tipografía de terceros con sus licencias; `shim.js` = inicio de sesión, cuenta (ver contraseña, cuentas guardadas, sesión), sincronización incremental, copia sin conexión y usuarios; `marca/` = logos de Kairoth para la interfaz.
- `api/` — funciones de servidor de Vercel, todas filtradas por la empresa de la sesión: `auth.js` (usuarios, roles admin/aprobador/editor/lector, tope de 3 accesos, enlace de activación, claves con scrypt, bloqueo tras intentos fallidos, sesión recordada o de navegador, cerrar sesión en otros equipos), `db.js` (datos, reglas de permisos y control documental, firma electrónica, sincronización incremental), `audit.js` (consulta del registro de auditoría y registro de errores de la app), `blob.js` (fotos y archivos, máx. 4 MB; restauración con id original solo para el administrador), `supersuite/ordenes.js` (órdenes firmadas de la Supersuite: crear empresa, tope de accesos, suspender, reactivar, cerrar sesiones, restablecer acceso), `_supersuite.js` (telemetría hacia la Supersuite, solo ids), `_lib.js` (sesión, permisos, auditoría, creación automática de tablas y migración multiempresa), `_legado.js` (valores de la planta original que la migración guarda en su configuración).
- `scripts/orden.js` — manda una orden firmada igual que la Supersuite (`npm run orden`); ver `docs/SUPERSUITE.md`.
- `test/` — pruebas (`npm test`): con un Postgres en memoria, migración, aislamiento entre empresas, tope de accesos y órdenes; y que cada diagrama exportado a BPMN sea un archivo válido.
- `vercel.json` — además de las rutas, las cabeceras de seguridad (CSP, HSTS, anti-clickjacking, noindex).
- `package.json` y `package-lock.json` — dependencia del servidor (`@neondatabase/serverless`) con versión fijada; `@electric-sql/pglite` solo para las pruebas.
- `datos-iniciales/seed.json` — datos con que partió la planta original (13 etapas, 7 productos, 10 documentos vacíos, checklist). La app no lo carga: las empresas nuevas parten vacías.

## Alcance
Kairoth es un sistema estándar para el trabajo de procesos en cualquier empresa o rubro: conocer y levantar los procesos en terreno, registrar fuentes y fotos, documentar paso a paso desde la entrada hasta el producto o servicio entregado (parámetros, controles críticos, seguridad), redactar los POEV, generar diagramas, validarlos con quienes operan y con la jefatura, mantenerlos actualizados, generar material visual de capacitación y documentar procesos nuevos. Todo lo propio de cada empresa (tipos de documento, secciones, campos, etapas, productos, guía) se configura dentro de ella. Se quitaron el gestor de tareas y la gestión de personal (personas, matriz de habilidades, niveles, inducción y registros de capacitación); sus datos anteriores siguen en la base de datos y en los respaldos.

## Funciones principales
- **Procesos → Ingresar nuevo proceso**: asistente de 3 pasos que crea de una vez los documentos estándar (POEV de operación, checklist de puesta en marcha, limpieza y, si se quiere, manual de máquina y ficha técnica), con etapa nueva si hace falta. Cada proceso tiene una hoja de ruta: fotos, contenido, validación y aprobación; lo aprobado queda listo para el modo capacitación.
- **Modo capacitación** (`#entrenar-CODIGO`): un paso por pantalla, para tablet o celular, con repaso de preguntas al final. El QR de la ficha de estación abre esta vista.
- **Ficha de estación**: una hoja A4 horizontal con fotos, ★ críticos, ⚠ seguridad/EPP y ✋ puntos clave. Se imprime una sola o todas las de la lista (Documentos → «Fichas de la lista»).
- **Documento PDF / Word**: documento controlado con portada, tabla de firmas, encabezado con logo, código y versión en cada página, número de página y marca de agua BORRADOR mientras no esté aprobado.
- **Más → Configuración → Empresa y formato**: logo, razón social, nota al pie y firmantes por defecto (`config/empresa`). El responsable de cada cambio es el usuario que inició sesión.
- **Editor**: índice de secciones con su estado, avance, autoguardado en el equipo y aviso al salir sin guardar. «Duplicar como base» crea un documento nuevo a partir de otro.
- **Pasos (sección 13)**: cada paso explica sus señales (★ punto crítico, ⚠ riesgo, ✋ punto clave); al marcar ★ pide «Cómo se sabe que cumple» (el criterio) y al marcar ⚠ «Riesgo y cómo evitarlo», por separado. Admite «Si este paso no resulta»: qué se hace y después a dónde sigue (repetir el paso, volver o saltar a otro, seguir o detener el proceso). El diagrama del documento lo dibuja como decisión «¿Cumple?»/«¿Resultó bien?» con una flecha roja hacia ese destino (también en el BPMN), y sale en el documento, la ficha de estación, el modo capacitación y la evaluación.
- **Borrar datos** (Más → Borrar datos, o ⋯ → Borrar documento en cada documento): procesos (solo el proceso o también sus documentos), documentos con sus versiones archivadas, etapas, productos y fuentes. Pide escribir el código o la palabra BORRAR y queda en la auditoría. Un editor solo borra borradores que nunca se aprobaron; lo aprobado o revisado lo borra el administrador.

- **Máquinas** (`#maquinas`, en la barra de abajo): una ficha por máquina. (1) **Manuales y diagramas**: se suben PDF, Word, fotos o texto pegado (manuales del fabricante, instructivos, diagramas de flujo antiguos, foto de la placa); quedan como fuentes F-00N con su texto leído, y hay un botón para buscar el manual en internet con marca y modelo. (2) **En planta**: botones grandes para anotar en el momento un paso del operador, un error o alarma (código, qué hizo, a quién avisó, en qué paso), un botón apretado por error (qué pasó y cómo se volvió), un mando, un valor, un riesgo o una diferencia con el manual, con foto, hora y usuario. (3) **Cruce**: once temas que el manual debe responder (descripción, controles, condiciones previas, arranque, operación, parámetros, detención, errores, acciones equivocadas, seguridad, limpieza) con su estado, la tabla de códigos de error del manual contra los vistos en planta, cada observación contra el párrafo más parecido del manual (Coincide / Distinto / No está, sugerido y confirmable) y la lista de huecos. (4) **Manual final**: genera un borrador del tipo «Manual de operación de maquinaria» con pasos, tabla de fallas y qué hacer, mandos, valores, advertencias, pendientes y contradicciones, más su diagrama de flujo (cada error ligado a un paso es una flecha roja), y un informe imprimible del cruce. **✚ Anotar** (botón flotante en el celular): se escribe como salga, una cosa por línea, o se suben fotos y manuales; la app reconoce qué es cada línea (paso, error con su código y qué hacer, botón, valor y rango, riesgo, diferencia con el manual) y a qué máquina va por su nombre o modelo, lo muestra antes de guardar y se corrige con dos selectores. Lo que no tiene máquina queda en **Por ordenar** (documento `maquinas/_bandeja`), y cada anotación se puede mover de máquina o cambiar de tipo al editarla. Cada ficha muestra el **siguiente paso** (manual, planta, cruce, manual final) y **⇩ Sacar información** reúne el manual, el informe del cruce, el diagrama en PNG, SVG o BPMN para Bizagi, la planilla de lo anotado para Excel y un resumen para copiar. La lógica de reconocimiento (`trocear`, `clasificar`, `maquinaDe`) está en `cruce.js`. Los datos van en la colección `maquinas`.

## Variables de entorno (en Vercel, tipo «sensible»; NO van en el código)
- `DATABASE_URL` — cadena de conexión de Neon.
- `AUTH_SECRET` — texto largo aleatorio para firmar las sesiones.
- `SUPERSUITE_WEBHOOK_SECRET` — secreto compartido con la Supersuite para firmar sus órdenes. Sin él no se pueden crear empresas.
- `SUPERSUITE_URL` y `SUPERSUITE_KEY` — opcionales: telemetría hacia la Supersuite.
- `KAIROTH_URL` — opcional: dirección pública para los enlaces de activación (por omisión, el dominio de la orden).

## Base de datos (Neon), tablas
Todas se crean solas la primera vez que se usa la API (no hace falta correr SQL a mano):
- `empresas(id, nombre, estado 'activa'|'suspendida', max_usuarios ≤ 3, rut, origen, creada, actualizada)`
- `docs(emp, col, id, data jsonb, updated_at, primary key(emp, col, id))`
- `blobs(emp, id, mime, data bytea, creado, primary key(emp, id))`
- `users(id serial, emp, name único en la plataforma, pw, role, sv, last_login, prev_login, cambiar, act_hash, act_exp)` — `act_hash` es el SHA-256 del enlace de activación (el enlace nunca se guarda).
- `audit(…, emp, …)`, `auth_fail` (bloqueo de intentos fallidos), `ordenes` (órdenes de la Supersuite ya aplicadas, para no repetirlas) y `kairoth_meta` (marca de la migración multiempresa).

**Migración multiempresa:** en una base que ya tenía datos (esquema anterior, sin `emp`), la primera llamada a la API de **producción** pasa todo a la empresa `principal` en una sola transacción, una sola vez. Las vistas previas de otras ramas no migran (comparten la base con producción) y, después de migrar, no se puede volver a la versión anterior sin restaurar la base. Ver `docs/SUPERSUITE.md`, sección 4.

## Cómo desplegar de nuevo
1. Subir esta carpeta a un repositorio de GitHub.
2. En Vercel: Add New Project, elegir el repositorio. Framework: Other. Build command: vacío. Output directory: `public`.
3. Agregar las variables de entorno (`DATABASE_URL`, `AUTH_SECRET` y `SUPERSUITE_WEBHOOK_SECRET`) y desplegar. Cada cambio en GitHub se publica solo.
4. Crear la primera empresa con la orden `empresa.crear` desde la Supersuite (o `npm run orden`) y abrir el enlace de activación que responde. No hay pantalla para crear el primer administrador.

## Pruebas
`npm install` y luego `npm test`. Usan un Postgres en memoria (PGlite): no necesitan Neon ni tocan la base de producción.

Nota: el despliegue actual se hizo sin Git (archivos partidos con un `build.js` que los reconstruye); esa carpeta de trabajo no se guarda aquí porque este código ya está completo y sin ese truco. No incluye `api/import.js` (herramienta de importación única, no desplegada).

## Dónde se guarda la configuración
La colección `config` contiene un documento por grupo. En **Configuración → Secciones**, elige un tipo o el valor por defecto. Las secciones editables conservan su exigencia anterior hasta que marques «Opcional» y guardes. Las automáticas nunca bloquean la aprobación. Las técnicas con contenido mantienen sus controles de fuente y origen.

En el panel de aprobación, **Marcar como No aplica** permite seleccionar varias secciones vacías. Guardar durante una revisión devuelve el documento a borrador. El menú **⋯** reúne acciones secundarias, descargas y modo capacitación.

La sincronización diaria incluye etapas, productos, documentos, fuentes y configuración. Los respaldos JSON y ZIP incluyen además `personas`, `capac`, `tareas` y `bitacora`. Estos registros históricos conservan el código original aunque se renombre o elimine el documento.

## Respaldo de datos
Más → Respaldo: **respaldo completo (ZIP)** con todos los datos y archivos, o solo datos (JSON). El administrador restaura cualquiera de los dos desde la misma pantalla. El código no incluye los datos reales: esos viven en Neon. Los archivos que ningún registro usa no entran en el respaldo; el administrador los revisa y libera en Más → Estado del sistema.

## Roles y permisos (los aplica el servidor)
| Acción | Lector | Editor | Aprobador | Administrador |
|---|:-:|:-:|:-:|:-:|
| Consultar documentos, fichas, modo capacitación | ✔ | ✔ | ✔ | ✔ |
| Crear y editar borradores, procesos y fuentes | | ✔ | ✔ | ✔ |
| Enviar a revisión / crear nueva versión | | ✔ | ✔ | ✔ |
| Aprobar o dejar obsoleto (firma electrónica), corregir la fecha de aprobación | | | ✔ | ✔ |
| Modificar en el lugar un documento aprobado u obsoleto, mover o renombrar documentos con versiones | | | | ✔ |
| Ver registro de auditoría completo | | | ✔ | ✔ |
| Configuración del sistema, empresa y formato | | | | ✔ |
| Borrar documentos ya revisados o aprobados, usuarios | | | | ✔ |
| Crear usuarios de su empresa (máximo 3 accesos en total) | | | | ✔ |
| Estado del sistema y liberar archivos sin uso | | | | ✔ |

Crear empresas, suspenderlas o reactivarlas, ajustar su tope de accesos y recuperar el acceso de su administrador no lo hace ningún usuario de Kairoth: son órdenes de la Supersuite. Todo permiso rige solo dentro de la propia empresa.

Si el administrador cambia el permiso de alguien, lo borra o le restablece la clave, el cambio rige en segundos en todos sus equipos. Todo usuario debe tener su propia contraseña: un usuario que aún no cambia la clave entregada por el administrador queda como solo lectura en el servidor.
