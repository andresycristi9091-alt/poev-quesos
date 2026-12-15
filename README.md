# Kairoth · Estandarización y eficiencia operativa (código fuente)

**Kairoth es un proyecto de Aether.** App web (PWA) para levantar los procesos de la planta, subir material, armar borradores de manuales POEV, generar diagramas de flujo automáticos y producir el material visual de capacitación (fichas de estación, modo capacitación y evaluación).

## Qué hace
- **Cuenta y acceso**: botón para **ver u ocultar la contraseña** en todos los campos, aviso de Bloq Mayús, medidor de seguridad y confirmación al crear o cambiar una clave. **Datos de inicio de sesión**: «Recordar mi usuario en este equipo» (lista de cuentas guardadas para tocar y entrar; solo nombres, nunca contraseñas) y ofrecimiento de guardar la contraseña en el gestor del navegador (Chrome, Edge, Safari, Firefox). «Mantener la sesión iniciada» (30 días) o sesión que se cierra al cerrar el navegador, para equipos compartidos. En «Mi cuenta»: ingreso anterior, cerrar la sesión en los demás equipos y, para el administrador, crear usuarios y dar claves nuevas con un generador de contraseñas seguras.
- **Procesos** (`#procesos`): cada etapa se levanta con su ficha (SIPOC, actividades, decisiones, responsables, equipos, riesgos). Estados: Por levantar → En levantamiento → Levantado → Validado. Etapas principales y de apoyo, orden y «siguiente etapa» editables; se pueden crear, renombrar (actualiza documentos, productos y fuentes) y borrar.
- **Diagramas** (`#diagramas`): se dibujan solos (SVG, sin internet): mapa general, uno por producto, uno por etapa, uno por documento, flujos de gestión y tabla SIPOC. Descarga en SVG/PNG y «paquete» HTML para imprimir o guardar como PDF. Cuando **todas** las etapas quedan Levantado/Validado se avisa y el paquete sale como versión FINAL.
- **Configuración** (`#ajustes`): nada es fijo. Nombres y metas, tipos de documento, secciones de cada tipo, columnas de cada tabla (y tablas nuevas), campos de las fichas de producto/etapa/fuente, plantillas y guía de redacción; exportar/importar/restablecer.
- Manuales con editor completo (código, tipo y etapa editables), versiones, Word, ficha rápida, evaluación (preguntas y observación práctica), fuentes y respaldo.
- **Control documental** (`#maestra`): lista maestra con versión vigente, estado, aprobador, firma electrónica y **revisión periódica** (cada N meses, con aviso previo). Exporta a Excel (CSV) e imprime en PDF.
- **Aprobación con firma electrónica**: solo los roles *aprobador* y *administrador* pueden aprobar o dejar obsoleto un documento; el servidor registra el usuario y la hora y archiva la versión aprobada. Un editor no puede saltarse esta regla ni llamando a la API directamente.
- **El servidor es dueño del control documental**: el número de versión, la fecha de aprobación, las firmas electrónicas y el archivo de versiones los pone el servidor; lo que mande el navegador en esos campos se ignora. Un documento aprobado u obsoleto no se modifica en el lugar (solo se puede reubicar de etapa o producto): para cambiarlo se crea una **nueva versión**. Las versiones archivadas no se pueden alterar.
- **Versión vigente**: mientras se prepara la v2, en planta sigue rigiendo la v1 aprobada. El borrador muestra «📌 En planta rige la v1 · Ver versión vigente», la tarjeta y la lista maestra dicen «rige v1», y el **modo capacitación** (y el QR de la ficha) enseña la v1 vigente, no el borrador; quien edita puede practicar con el borrador, con aviso. Un documento obsoleto se marca «no usar para operar». Al aprobar la v2, la v1 archivada queda obsoleta («reemplazada por v2»); al dejar obsoleto un documento se retiran todas sus versiones.
- **Comparar versiones** («⇄ Qué cambia»): desde el aviso de versión vigente, el historial de versiones o la ventana de envío a revisión/aprobación, muestra sección por sección qué se agregó, quitó o modificó (palabra por palabra) respecto de la versión anterior, sin mezclar datos de control (versión, estado, firmas). Quien aprueba ve exactamente qué cambia antes de firmar.
- **Estado del sistema** (`#sistema`, solo administrador): espacio usado en la base de datos, fotos y archivos, documentos, versiones y auditoría, y lista de **archivos sin uso** (fotos reemplazadas o de documentos borrados) con vista previa. «Liberar espacio» borra solo los que llevan más de 30 días sin uso; el servidor vuelve a comprobar cada uno y lo deja en la auditoría.
- **Registro de auditoría** (`#auditoria`): el servidor anota cada creación, cambio, aprobación, borrado, subida de archivo, ingreso, intento fallido y cambio de usuarios. Filtros y descarga CSV. Cada documento muestra además su propio historial en «Versiones».
- **Edición simultánea segura**: si otra persona guardó el documento mientras lo editabas, se avisa quién y cuándo, y se elige entre revisar primero (los cambios quedan en el equipo) o guardar igual.
- **Sincronización incremental y uso sin conexión**: cada equipo descarga solo lo que cambió (no toda la base cada 6 s) y guarda una copia local; si se corta la red en planta, se puede seguir consultando documentos en modo lectura.
- **Búsqueda global** (botón 🔍, tecla `/` o Ctrl+K): documentos (código, título y contenido de los pasos), procesos, productos y fuentes; sin importar tildes ni mayúsculas.
- **Respaldo completo** (ZIP con datos **y** fotos, diagramas, logo y archivos de fuentes) y restauración por el administrador; recordatorio mensual en Inicio.
- **Sin dependencias externas**: librerías (JSZip, pdf.js, QR) y tipografía alojadas en `public/vendor/`; la app no llama a servidores de terceros y la CSP solo permite el propio dominio.
- **Usuarios y contraseñas**: el usuario creado por el administrador debe crear su propia contraseña al entrar por primera vez (y después de un restablecimiento); hasta entonces no puede modificar nada. Contraseñas de 8 a 128 caracteres, sin el nombre de usuario ni claves comunes (12345678, aaaaaaaa…).
- **Privada para buscadores**: `robots.txt`, cabecera `X-Robots-Tag` y meta `noindex` evitan que Google indexe la plataforma.
- **Mantenimiento**: los errores de la app en los navegadores quedan en la auditoría («Errores de la app»); cuando se publica una versión nueva, las tablets abiertas muestran «Hay una versión nueva · Actualizar».

Guía para replicar la plataforma en otra planta o empresa: [`docs/IMPLEMENTACION.md`](docs/IMPLEMENTACION.md).

Publicación automática: cada cambio en la rama main se despliega solo en Vercel.

En producción: https://www.kairoth.online (Vercel + base de datos Neon Postgres). `kairoth.online` redirige a `www`; la dirección antigua `poev-quesos.vercel.app` ya no existe.

## Marca
Estética Aether: marino `#0E1A3A`, dorado `#E0B050`, crema `#F5F3EC` y tipografía Inter (alojada en `public/vendor/fonts/`). Los logos de Kairoth (`public/marca/`) se usan **solo en la interfaz**: barra superior, pantalla de ingreso, panel «Mi cuenta», ícono de la app y de la pestaña. Los archivos oficiales (documento PDF/Word, fichas de estación, diagramas descargados y respaldos) no llevan el logo de Kairoth; usan el logo y los datos de la empresa (Configuración → Empresa y formato), que en la barra superior aparecen junto a la marca.

Nota técnica: por compatibilidad se mantienen los nombres internos `poev` (cookie de sesión, copia local y ajustes guardados en cada equipo), así nadie pierde su sesión ni sus ajustes al actualizar.

## Estructura
- `public/` — la app (HTML, JS, CSS sin compilar). `app.js` = pantallas y editor; `extra.js` = Subir y armar, motor de borradores (sin IA), ayudas y accesibilidad; `pro.js` = documento PDF y ficha de estación profesionales, modo capacitación, puesta en marcha de procesos nuevos (asistente de ingreso y hoja de ruta), datos de la empresa y duplicar documentos; `procesos.js` = levantamiento de procesos por etapa y SIPOC; `flujos.js` = motor de diagramas de flujo; `ajustes.js` = configuración; `control.js` = lista maestra, revisión periódica y auditoría; `buscar.js` = búsqueda global; `borrar.js` = borrar datos con confirmación; `vendor/` = librerías y tipografía de terceros con sus licencias; `shim.js` = inicio de sesión, cuenta (ver contraseña, cuentas guardadas, sesión), sincronización incremental, copia sin conexión y usuarios; `marca/` = logos de Kairoth para la interfaz.
- `api/` — funciones de servidor de Vercel: `auth.js` (usuarios, roles admin/aprobador/editor/lector, claves con scrypt, bloqueo tras intentos fallidos, sesión recordada o de navegador, cerrar sesión en otros equipos), `db.js` (datos, reglas de permisos y control documental, firma electrónica, sincronización incremental), `audit.js` (consulta del registro de auditoría y registro de errores de la app), `blob.js` (fotos y archivos, máx. 4 MB; restauración con id original solo para el administrador), `_lib.js` (sesión, permisos, auditoría y creación automática de tablas nuevas).
- `vercel.json` — además de las rutas, las cabeceras de seguridad (CSP, HSTS, anti-clickjacking, noindex).
- `package.json` y `package-lock.json` — dependencia del servidor (`@neondatabase/serverless`) con versión fijada.
- `datos-iniciales/seed.json` — datos cargados al inicio (13 etapas, 7 productos, 10 documentos vacíos, checklist).

## Alcance
La app se limita a las funciones de la práctica de Procesos (Producción): conocer y levantar los procesos en terreno, registrar fuentes y fotos, documentar paso a paso desde la recepción hasta el producto terminado (parámetros, controles críticos, seguridad), redactar los POEV, generar diagramas, validarlos con operadores y jefatura, mantenerlos actualizados, generar material visual de capacitación y documentar nuevas líneas. Se quitaron el gestor de tareas y la gestión de personal (personas, matriz de habilidades, niveles, inducción y registros de capacitación); sus datos anteriores siguen en la base de datos y en los respaldos.

## Funciones principales
- **Procesos → Ingresar nuevo proceso**: asistente de 3 pasos que crea de una vez los documentos estándar (POEV de operación, checklist de puesta en marcha, limpieza y, si se quiere, manual de máquina y ficha técnica), con etapa nueva si hace falta. Cada proceso tiene una hoja de ruta: fotos, contenido, validación y aprobación; lo aprobado queda listo para el modo capacitación.
- **Modo capacitación** (`#entrenar-CODIGO`): un paso por pantalla, para tablet o celular, con repaso de preguntas al final. El QR de la ficha de estación abre esta vista.
- **Ficha de estación**: una hoja A4 horizontal con fotos, ★ críticos, ⚠ seguridad/EPP y ✋ puntos clave. Se imprime una sola o todas las de la lista (Documentos → «Fichas de la lista»).
- **Documento PDF / Word**: documento controlado con portada, tabla de firmas, encabezado con logo, código y versión en cada página, número de página y marca de agua BORRADOR mientras no esté aprobado.
- **Configuración → Empresa y formato**: logo, razón social, nota al pie y firmantes por defecto (`config/empresa`). El responsable de cada cambio es el usuario que inició sesión.
- **Editor**: índice de secciones con su estado, avance, autoguardado en el equipo y aviso al salir sin guardar. «Duplicar como base» crea un documento nuevo a partir de otro.
- **Secciones obligatorias y opcionales**: cada sección de cada tipo de documento se marca como obligatoria u opcional (*Configuración → Secciones*). Una sección opcional vacía no bloquea la aprobación ni cuenta en el avance, y en el documento impreso sale «No aplica». De fábrica son opcionales Definiciones, Descripción del equipo, Componentes, Detención, Limpieza, Fallas y Referencias. En el panel de calidad, «Marcar como «No aplica»…» deja en un paso varias secciones vacías como no aplicables.
- **Acciones del documento**: a la vista solo el paso siguiente (por ejemplo Editar y Enviar a revisión, o Aprobar), Modo capacitación, el menú «🖨 Imprimir y descargar» (ficha, PDF, Word) y el menú «⋯ Más acciones» (devolver a borrador, dejar obsoleto, duplicar, borrar), según el permiso de cada persona.
- **Más** se ordena en dos grupos: *Documentos* (lista maestra, fuentes, guía) y *Administración* (configuración, respaldo, auditoría, borrar datos, estado del sistema; cada uno visible según el permiso). Diagramas, SIPOC y productos están en *Procesos*.
- **Borrar datos** (Más → Borrar datos, o el botón «Borrar» en cada documento y proceso): procesos (solo el proceso o también sus documentos), documentos con sus versiones archivadas, etapas, productos y fuentes. Pide escribir el código o la palabra BORRAR y queda en la auditoría. Un editor solo borra borradores que nunca se aprobaron; lo aprobado o revisado lo borra el administrador.

## Variables de entorno (en Vercel, tipo «sensible»; NO van en el código)
- `DATABASE_URL` — cadena de conexión de Neon.
- `AUTH_SECRET` — texto largo aleatorio para firmar las sesiones.

## Base de datos (Neon), tablas
- `docs(col text, id text, data jsonb, updated_at timestamptz, primary key(col,id))`
- `blobs(id text primary key, mime text, data bytea)` (+ `creado`, fecha de subida, que se agrega sola)
- `users(id serial, name text unique, pw text, role text)` (+ `sv`, `last_login`, `prev_login` y `cambiar`, que se agregan solas)
- `audit` y `auth_fail`: se crean solas la primera vez que se usa la API (registro de auditoría y bloqueo de intentos fallidos). El SQL completo está en `docs/IMPLEMENTACION.md`.

## Cómo desplegar de nuevo
1. Subir esta carpeta a un repositorio de GitHub.
2. En Vercel: Add New Project, elegir el repositorio. Framework: Other. Build command: vacío. Output directory: `public`.
3. Agregar las dos variables de entorno y desplegar. Cada cambio en GitHub se publica solo.
4. Primera visita: crea el usuario administrador.

Nota: el despliegue actual se hizo sin Git (archivos partidos con un `build.js` que los reconstruye); esa carpeta de trabajo no se guarda aquí porque este código ya está completo y sin ese truco. No incluye `api/import.js` (herramienta de importación única, no desplegada).

## Dónde se guarda la configuración
Colección `config` (un documento por grupo): `empresa` (logo, razón social, firmantes), `general`, `listas` (tipos de documento), `estructura` (secciones por tipo, con su marca de opcional), `campos` (tablas y campos de fichas), `plantillas`, `guia`, `diagramas`, `procesos` (procesos ingresados con el asistente) y `respaldo` (fecha del último respaldo). Si un grupo no existe se usan los valores de fábrica del código.

Los módulos que se quitaron de la app (personas, capacitaciones, tareas y bitácora de horas) ya no se sincronizan con los equipos. Si la base tiene datos de ellos, el respaldo los sigue guardando y restaurando, y el servidor solo deja escribirlos al administrador (al restaurar un respaldo).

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
| Estado del sistema y liberar archivos sin uso | | | | ✔ |

Si el administrador cambia el permiso de alguien, lo borra o le restablece la clave, el cambio rige en segundos en todos sus equipos. Todo usuario debe tener su propia contraseña: un usuario que aún no cambia la clave entregada por el administrador queda como solo lectura en el servidor.
