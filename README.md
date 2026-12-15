# Manuales POEV quesería (código fuente)

App web (PWA) para subir material de planta, armar borradores de manuales POEV con las 24 secciones y gestionar capacitación. Solo producción de quesos.

Publicación automática: cada cambio en la rama main se despliega solo en Vercel.

En producción: https://poev-quesos.vercel.app (Vercel + base de datos Neon Postgres).

## Estructura
- `public/` — la app (HTML, JS, CSS sin compilar). `app.js` = pantallas y editor; `extra.js` = Subir y armar, motor de borradores (sin IA), ayudas y accesibilidad; `pro.js` = documento PDF y ficha de estación profesionales, modo capacitación, procesos (asistente de ingreso y hoja de ruta), datos de la empresa y duplicar documentos; `shim.js` = inicio de sesión y conexión a la base de datos.
- `api/` — funciones de servidor de Vercel: `auth.js` (usuarios y roles admin/editor/lector, claves con scrypt), `db.js` (datos), `blob.js` (fotos y archivos, máx. 4 MB), `_lib.js` (utilidades).
- `vercel.json`, `package.json` — configuración.
- `datos-iniciales/seed.json` — datos cargados al inicio (13 etapas, 7 quesos, 10 documentos vacíos, checklist).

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
- `users` (nombre, clave con hash, rol) — ver `api/auth.js` para las columnas exactas.

## Cómo desplegar de nuevo
1. Subir esta carpeta a un repositorio de GitHub.
2. En Vercel: Add New Project, elegir el repositorio. Framework: Other. Build command: vacío. Output directory: `public`.
3. Agregar las dos variables de entorno y desplegar. Cada cambio en GitHub se publica solo.
4. Primera visita: crea el usuario administrador.

Nota: el despliegue actual se hizo sin Git (archivos partidos con un `build.js` que los reconstruye); esa carpeta de trabajo no se guarda aquí porque este código ya está completo y sin ese truco. No incluye `api/import.js` (herramienta de importación única, no desplegada).

## Respaldo de datos
La app tiene Más → Respaldo (descarga JSON). El código no incluye los datos reales: esos viven en Neon.
