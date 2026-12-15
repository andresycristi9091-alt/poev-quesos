# Manuales POEV · plataforma de procesos y control documental (código fuente)

App web (PWA) para levantar los procesos de la planta, subir material, armar borradores de manuales POEV, organizar las tareas de la práctica, generar diagramas de flujo automáticos y gestionar la capacitación.

## Qué hace
- **Procesos** (`#procesos`): cada etapa se levanta con su ficha (SIPOC, actividades, decisiones, responsables, equipos, riesgos). Estados: Por levantar → En levantamiento → Levantado → Validado. Etapas principales y de apoyo, orden y «siguiente etapa» editables; se pueden crear, renombrar (actualiza documentos, quesos, fuentes y tareas) y borrar.
- **Diagramas** (`#diagramas`): se dibujan solos (SVG, sin internet): mapa general, uno por producto, uno por etapa, uno por documento, flujos de gestión y tabla SIPOC. Descarga en SVG/PNG y «paquete» HTML para imprimir o guardar como PDF. Cuando **todas** las etapas quedan Levantado/Validado se avisa y el paquete sale como versión FINAL.
- **Tareas** (`#tareas`): tablero, lista, subtareas, fechas, prioridades y vínculos a etapa/documento/persona. «Mi práctica» guarda los datos de la práctica (fechas, horas, objetivos con indicadores automáticos, plan semanal cargable en un clic), bitácora de horas e informe de avance descargable. «Sugeridas» propone tareas según lo que falta; «Automatización» crea tareas solas cuando pasa algo (nueva etapa, documento nuevo/en revisión/aprobado, nueva versión, persona nueva, procesos completos) con plantillas editables; «Importar lista» convierte texto pegado en tareas. El avance de las tareas de levantamiento mueve solo el estado de la etapa.
- **Configuración** (`#ajustes`): nada es fijo. Nombres y metas, tipos de documento, secciones de cada tipo, columnas de cada tabla (y tablas nuevas), campos de las fichas de producto/etapa/persona/fuente/tarea, plantillas, niveles, inducciones, checklist, guía de redacción; exportar/importar/restablecer.
- Manuales con editor completo (código, tipo y etapa editables), versiones, Word, ficha rápida, evaluación, matriz de capacitación, fuentes y respaldo.
- **Control documental** (`#maestra`): lista maestra con versión vigente, estado, aprobador, firma electrónica y **revisión periódica** (cada N meses, con aviso previo, tarea de revisión en un clic). Exporta a Excel (CSV) e imprime en PDF.
- **Aprobación con firma electrónica**: solo los roles *aprobador* y *administrador* pueden aprobar o dejar obsoleto un documento; el servidor registra el usuario y la hora y archiva la versión aprobada. Un editor no puede saltarse esta regla ni llamando a la API directamente.
- **El servidor es dueño del control documental**: el número de versión, la fecha de aprobación, las firmas electrónicas y el archivo de versiones los pone el servidor; lo que mande el navegador en esos campos se ignora. Un documento aprobado u obsoleto no se modifica en el lugar (solo se puede reubicar de etapa o producto): para cambiarlo se crea una **nueva versión**. Las versiones archivadas no se pueden alterar.
- **Versión vigente**: mientras se prepara la v2, en planta sigue rigiendo la v1 aprobada. El borrador muestra «📌 En planta rige la v1 · Ver versión vigente», la tarjeta y la lista maestra dicen «rige v1», y la capacitación se compara contra la versión vigente. Al aprobar la v2, la v1 archivada queda obsoleta («reemplazada por v2»); al dejar obsoleto un documento se retiran todas sus versiones.
- **Registro de auditoría** (`#auditoria`): el servidor anota cada creación, cambio, aprobación, borrado, subida de archivo, ingreso, intento fallido y cambio de usuarios. Filtros y descarga CSV. Cada documento muestra además su propio historial en «Versiones».
- **Edición simultánea segura**: si otra persona guardó el documento mientras lo editabas, se avisa quién y cuándo, y se elige entre revisar primero (los cambios quedan en el equipo) o guardar igual.
- **Sincronización incremental y uso sin conexión**: cada equipo descarga solo lo que cambió (no toda la base cada 6 s) y guarda una copia local; si se corta la red en planta, se puede seguir consultando documentos en modo lectura.
- **Búsqueda global** (botón 🔍, tecla `/` o Ctrl+K): documentos (código, título y contenido de los pasos), procesos, productos, personas, tareas y fuentes; sin importar tildes ni mayúsculas.
- **Mis tareas**: Inicio muestra primero las tareas asignadas al usuario conectado; el tablero filtra por responsable.
- **Capacitación al día con las versiones**: si un documento aprobado cambia de versión, Inicio avisa quiénes fueron capacitados en la versión anterior (↻ en la matriz).
- **Respaldo completo** (ZIP con datos **y** fotos, diagramas, logo y archivos de fuentes) y restauración por el administrador; recordatorio mensual en Inicio.
- **Sin dependencias externas**: librerías (JSZip, pdf.js, QR) y tipografía alojadas en `public/vendor/`; la app no llama a servidores de terceros y la CSP solo permite el propio dominio.
- **Usuarios y contraseñas**: el usuario creado por el administrador debe crear su propia contraseña al entrar por primera vez (y después de un restablecimiento); hasta entonces no puede modificar nada. Contraseñas de 8 a 128 caracteres, sin el nombre de usuario ni claves comunes (12345678, aaaaaaaa…). «Cerrar sesión en mis otros equipos» sirve si se pierde una tablet o se entró en un equipo ajeno.
- **Privada para buscadores**: `robots.txt`, cabecera `X-Robots-Tag` y meta `noindex` evitan que Google indexe la plataforma.
- **Mantenimiento**: los errores de la app en los navegadores quedan en la auditoría («Errores de la app»); cuando se publica una versión nueva, las tablets abiertas muestran «Hay una versión nueva · Actualizar».

Guía para replicar la plataforma en otra planta o empresa: [`docs/IMPLEMENTACION.md`](docs/IMPLEMENTACION.md).

Publicación automática: cada cambio en la rama main se despliega solo en Vercel.

En producción: https://poev-quesos.vercel.app (Vercel + base de datos Neon Postgres).

## Estructura
- `public/` — la app (HTML, JS, CSS sin compilar). `app.js` = pantallas y editor; `extra.js` = Subir y armar, motor de borradores (sin IA), ayudas y accesibilidad; `pro.js` = documento PDF y ficha de estación profesionales, modo capacitación, puesta en marcha de procesos nuevos (asistente de ingreso y hoja de ruta), datos de la empresa y duplicar documentos; `procesos.js` = levantamiento de procesos por etapa y SIPOC; `flujos.js` = motor de diagramas de flujo; `tareas.js` = tareas, práctica, automatizaciones e informe; `ajustes.js` = configuración; `control.js` = lista maestra, revisión periódica y auditoría; `buscar.js` = búsqueda global; `vendor/` = librerías y tipografía de terceros con sus licencias; `shim.js` = inicio de sesión, sincronización incremental, copia sin conexión y usuarios.
- `api/` — funciones de servidor de Vercel: `auth.js` (usuarios, roles admin/aprobador/editor/lector, claves con scrypt, bloqueo tras intentos fallidos), `db.js` (datos, reglas de permisos y control documental, firma electrónica, sincronización incremental), `audit.js` (consulta del registro de auditoría y registro de errores de la app), `blob.js` (fotos y archivos, máx. 4 MB; restauración con id original solo para el administrador), `_lib.js` (sesión, permisos, auditoría y creación automática de tablas nuevas).
- `vercel.json` — además de las rutas, las cabeceras de seguridad (CSP, HSTS, anti-clickjacking, noindex).
- `package.json` y `package-lock.json` — dependencia del servidor (`@neondatabase/serverless`) con versión fijada.
- `datos-iniciales/seed.json` — datos cargados al inicio (13 etapas, 7 productos, 10 documentos vacíos, checklist).

## Funciones principales
- **Procesos → Ingresar nuevo proceso**: asistente de 3 pasos que crea de una vez los documentos estándar (POEV de operación, checklist de puesta en marcha, limpieza y, si se quiere, manual de máquina y ficha técnica), con etapa nueva si hace falta. Cada proceso tiene una hoja de ruta: fotos, contenido, validación, aprobación y personal capacitado.
- **Modo capacitación** (`#entrenar-CODIGO`): un paso por pantalla, para tablet o celular, con repaso de preguntas al final. El QR de la ficha de estación abre esta vista.
- **Ficha de estación**: una hoja A4 horizontal con fotos, ★ críticos, ⚠ seguridad/EPP y ✋ puntos clave. Se imprime una sola o todas las de la lista (Documentos → «Fichas de la lista»).
- **Documento PDF / Word**: documento controlado con portada, tabla de firmas, encabezado con logo, código y versión en cada página, número de página y marca de agua BORRADOR mientras no esté aprobado.
- **Más → Empresa y formato**: logo, razón social, nota al pie y firmantes por defecto (`config/empresa`). El responsable de cada cambio es el usuario que inició sesión.
- **Editor**: índice de secciones con su estado, avance, autoguardado en el equipo y aviso al salir sin guardar. «Duplicar como base» crea un documento nuevo a partir de otro.

## Variables de entorno (en Vercel, tipo «sensible»; NO van en el código)
- `DATABASE_URL` — cadena de conexión de Neon.
- `AUTH_SECRET` — texto largo aleatorio para firmar las sesiones.

## Base de datos (Neon), tablas
- `docs(col text, id text, data jsonb, updated_at timestamptz, primary key(col,id))`
- `blobs(id text primary key, mime text, data bytea)`
- `users(id serial, name text unique, pw text, role text)` (+ `sv`, `last_login` y `cambiar`, que se agregan solas)
- `audit` y `auth_fail`: se crean solas la primera vez que se usa la API (registro de auditoría y bloqueo de intentos fallidos). El SQL completo está en `docs/IMPLEMENTACION.md`.

## Cómo desplegar de nuevo
1. Subir esta carpeta a un repositorio de GitHub.
2. En Vercel: Add New Project, elegir el repositorio. Framework: Other. Build command: vacío. Output directory: `public`.
3. Agregar las dos variables de entorno y desplegar. Cada cambio en GitHub se publica solo.
4. Primera visita: crea el usuario administrador.

Nota: el despliegue actual se hizo sin Git (archivos partidos con un `build.js` que los reconstruye); esa carpeta de trabajo no se guarda aquí porque este código ya está completo y sin ese truco. No incluye `api/import.js` (herramienta de importación única, no desplegada).

## Dónde se guarda la configuración
Colección `config` (un documento por grupo): `general`, `listas` (tipos, niveles, inducciones), `estructura` (secciones por tipo), `campos` (tablas y campos de fichas), `plantillas`, `induccion`, `guia`, `tareas` (automatizaciones y categorías), `practica` (datos y plan de la práctica), `diagramas`. Si un grupo no existe se usan los valores de fábrica del código. Colecciones de datos nuevas: `tareas` y `bitacora` (horas).

## Respaldo de datos
Más → Respaldo: **respaldo completo (ZIP)** con todos los datos y archivos, o solo datos (JSON). El administrador restaura cualquiera de los dos desde la misma pantalla. El código no incluye los datos reales: esos viven en Neon.

## Roles y permisos (los aplica el servidor)
| Acción | Lector | Editor | Aprobador | Administrador |
|---|:-:|:-:|:-:|:-:|
| Consultar documentos, fichas, modo capacitación | ✔ | ✔ | ✔ | ✔ |
| Crear y editar borradores, tareas, personas, procesos | | ✔ | ✔ | ✔ |
| Enviar a revisión / crear nueva versión | | ✔ | ✔ | ✔ |
| Aprobar o dejar obsoleto (firma electrónica), corregir la fecha de aprobación | | | ✔ | ✔ |
| Modificar en el lugar un documento aprobado u obsoleto, mover o renombrar documentos con versiones | | | | ✔ |
| Ver registro de auditoría completo | | | ✔ | ✔ |
| Configuración del sistema, empresa y formato | | | | ✔ |
| Borrar documentos ya revisados o aprobados, usuarios | | | | ✔ |

Si el administrador cambia el permiso de alguien, lo borra o le restablece la clave, el cambio rige en segundos en todos sus equipos. Todo usuario debe tener su propia contraseña: un usuario que aún no cambia la clave entregada por el administrador queda como solo lectura en el servidor.
