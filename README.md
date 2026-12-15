# Manuales POEV quesería (código fuente)

App web (PWA) para levantar los procesos de la planta de quesos, subir material, armar borradores de manuales POEV, organizar las tareas de la práctica, generar diagramas de flujo automáticos y gestionar la capacitación.

## Qué hace
- **Procesos** (`#procesos`): cada etapa se levanta con su ficha (SIPOC, actividades, decisiones, responsables, equipos, riesgos). Estados: Por levantar → En levantamiento → Levantado → Validado. Etapas principales y de apoyo, orden y «siguiente etapa» editables; se pueden crear, renombrar (actualiza documentos, quesos, fuentes y tareas) y borrar.
- **Diagramas** (`#diagramas`): se dibujan solos (SVG, sin internet): mapa general, uno por queso, uno por etapa, uno por documento, flujos de gestión y tabla SIPOC. Descarga en SVG/PNG y «paquete» HTML para imprimir o guardar como PDF. Cuando **todas** las etapas quedan Levantado/Validado se avisa y el paquete sale como versión FINAL.
- **Tareas** (`#tareas`): tablero, lista, subtareas, fechas, prioridades y vínculos a etapa/documento/persona. «Mi práctica» guarda los datos de la práctica (fechas, horas, objetivos con indicadores automáticos, plan semanal cargable en un clic), bitácora de horas e informe de avance descargable. «Sugeridas» propone tareas según lo que falta; «Automatización» crea tareas solas cuando pasa algo (nueva etapa, documento nuevo/en revisión/aprobado, nueva versión, persona nueva, procesos completos) con plantillas editables; «Importar lista» convierte texto pegado en tareas. El avance de las tareas de levantamiento mueve solo el estado de la etapa.
- **Configuración** (`#ajustes`): nada es fijo. Nombres y metas, tipos de documento, secciones de cada tipo, columnas de cada tabla (y tablas nuevas), campos de las fichas de queso/etapa/persona/fuente/tarea, plantillas, niveles, inducciones, checklist, guía de redacción; exportar/importar/restablecer.
- Manuales con editor completo (código, tipo y etapa editables), versiones, Word, ficha rápida, evaluación, matriz de capacitación, fuentes y respaldo.

Publicación automática: cada cambio en la rama main se despliega solo en Vercel.

En producción: https://poev-quesos.vercel.app (Vercel + base de datos Neon Postgres).

## Estructura
- `public/` — la app (HTML, JS, CSS sin compilar). `app.js` = pantallas y editor; `extra.js` = Subir y armar, motor de borradores (sin IA), ayudas y accesibilidad; `procesos.js` = levantamiento de procesos y SIPOC; `flujos.js` = motor de diagramas de flujo; `tareas.js` = tareas, práctica, automatizaciones e informe; `ajustes.js` = configuración; `shim.js` = inicio de sesión y conexión a la base de datos.
- `api/` — funciones de servidor de Vercel: `auth.js` (usuarios y roles admin/editor/lector, claves con scrypt), `db.js` (datos), `blob.js` (fotos y archivos, máx. 4 MB), `_lib.js` (utilidades).
- `vercel.json`, `package.json` — configuración.
- `datos-iniciales/seed.json` — datos cargados al inicio (13 etapas, 7 quesos, 10 documentos vacíos, checklist).

## Variables de entorno (en Vercel, tipo «sensible»; NO van en el código)
- `DATABASE_URL` — cadena de conexión de Neon.
- `AUTH_SECRET` — texto largo aleatorio para firmar las sesiones.

## Base de datos (Neon), tablas
- `docs(col text, id text, data jsonb, updated_at timestamptz, primary key(col,id))`
- `blobs(id text primary key, mime text, data bytea)`
- `users` (nombre, clave con hash, rol) — ver `api/auth.js` para las columnas exactas.

## Cómo desplegar de nuevo
1. Subir esta carpeta a un repositorio de GitHub.
2. En Vercel: Add New Project, elegir el repositorio. Framework: Other. Build command: vacío. Output directory: `public`.
3. Agregar las dos variables de entorno y desplegar. Cada cambio en GitHub se publica solo.
4. Primera visita: crea el usuario administrador.

Nota: el despliegue actual se hizo sin Git (archivos partidos con un `build.js` que los reconstruye); esa carpeta de trabajo no se guarda aquí porque este código ya está completo y sin ese truco. No incluye `api/import.js` (herramienta de importación única, no desplegada).

## Dónde se guarda la configuración
Colección `config` (un documento por grupo): `general`, `listas` (tipos, niveles, inducciones), `estructura` (secciones por tipo), `campos` (tablas y campos de fichas), `plantillas`, `induccion`, `guia`, `tareas` (automatizaciones y categorías), `practica` (datos y plan de la práctica), `diagramas`. Si un grupo no existe se usan los valores de fábrica del código. Colecciones de datos nuevas: `tareas` y `bitacora` (horas).

## Respaldo de datos
La app tiene Más → Respaldo (descarga JSON). El código no incluye los datos reales: esos viven en Neon.
