# Guía de implementación de Kairoth (plataforma POEV) en una planta

Esta guía explica cómo instalar la plataforma en una planta nueva (o en otra empresa del grupo) y dejarla funcionando con el mismo estándar: mismo flujo de levantamiento de procesos, mismo control documental y mismas reglas de seguridad. Está pensada para que la pueda seguir una persona de procesos o de calidad con apoyo puntual de TI.

---

## 1. Cómo funciona (resumen)

```
Navegador / tablet (PWA)  ──HTTPS──▶  Vercel (sitio + funciones /api)  ──▶  Neon Postgres
   copia local sin conexión              reglas de permisos, firma            documentos, fotos,
   sincronización incremental            electrónica, auditoría               usuarios, auditoría
```

- **Una instalación = una planta.** Cada planta tiene su propio proyecto en Vercel y su propia base de datos en Neon. Así los datos, usuarios y auditorías de cada planta quedan separados y cada una puede crecer a su ritmo.
- **El estándar se comparte con la configuración.** Tipos de documento, secciones, tablas, campos, plantillas, guía de redacción y metas se exportan desde la planta modelo como un archivo `.json` y se importan en la planta nueva (ver paso 5).
- El código es el mismo para todas las plantas (este repositorio). Las mejoras se publican en `main` y llegan a cada planta en su próximo despliegue.

## 2. Qué se necesita

| Servicio | Para qué | Plan |
|---|---|---|
| GitHub | Guardar el código (este repositorio o una copia) | Gratis |
| Vercel | Publicar la app y las funciones del servidor | Hobby sirve para una planta; Pro si lo exige la política de la empresa |
| Neon | Base de datos Postgres | Free sirve para empezar; activar retención de historial para restauraciones |

## 3. Crear la base de datos (Neon)

1. Crear un proyecto nuevo en Neon (región más cercana: `sa-east-1` São Paulo o la que use la empresa).
2. En **SQL Editor** ejecutar:

```sql
create table docs(
  col text not null,
  id text not null,
  data jsonb,
  updated_at timestamptz default now(),
  primary key (col, id)
);
create table blobs(id text primary key, mime text, data bytea);
create table users(
  id serial primary key,
  name text unique not null,
  pw text not null,
  role text not null default 'editor'
);
```

Las tablas `audit` (registro de auditoría) y `auth_fail` (bloqueo de intentos fallidos), y las columnas `users.sv`, `users.last_login`, `users.prev_login` y `users.cambiar` (debe cambiar su clave al entrar), las crea la propia app la primera vez que se usa. Si el usuario de la base no tuviera permiso para crearlas, la app sigue funcionando, pero sin esas funciones: conviene revisarlo en el paso 8.

3. Copiar la **cadena de conexión** (Connection string) del rol propietario.

## 4. Publicar la app (Vercel)

1. *Add New → Project* y elegir el repositorio. Framework: **Other**. Build command: vacío. Output directory: `public`.
2. En *Settings → Environment Variables* agregar, marcadas como **Sensitive**:
   - `DATABASE_URL` = la cadena de conexión de Neon.
   - `AUTH_SECRET` = un texto aleatorio largo y único por planta (para generarlo, ver el comando de abajo).
   - (Opcional) `GEMINI_API_KEY` = la clave de Google Gemini, solo si se quiere usar la IA (gratuita; ver 4.1).

   Para generar `AUTH_SECRET`:

```bash
openssl rand -base64 48
```

3. Desplegar. Cada cambio en `main` se publica solo.
4. (Opcional) Asignar un dominio de la empresa, por ejemplo `poev-planta.empresa.cl`.

> Nunca escribir `DATABASE_URL`, `AUTH_SECRET` ni `GEMINI_API_KEY` en el código, en un correo ni en un chat. Si se filtran, cambiarlos en Vercel/Neon: cambiar `AUTH_SECRET` cierra todas las sesiones.

### 4.1 Activar la IA (opcional y gratuita)

La IA redacta borradores completos desde *Subir y armar* y responde el chat de ayuda (botón 💬 Asistente). Usa **Google Gemini con el plan gratuito de su API** (no pide tarjeta ni tiene costo) y se llama solo desde el servidor (`api/ia.js`): la clave nunca llega al navegador.

1. Entrar a Google AI Studio (https://aistudio.google.com) con una cuenta de Google de la empresa, abrir *Get API key* y crear una clave. AI Studio crea para ella un proyecto de Google Cloud.
2. **No activar la facturación** (*billing*) en ese proyecto: mientras no tenga una cuenta de facturación, el uso es gratis. Si alguien la activa, Google pasa a cobrar por uso.
3. En Vercel, *Settings → Environment Variables*, agregar `GEMINI_API_KEY` = la clave, marcada como **Sensitive**, y volver a desplegar.
4. (Opcional) `IA_MODELO` e `IA_MODELO_CHAT`: lista de modelos separados por comas, que se prueban en orden. Por defecto, para los documentos `gemini-4-hydrogen,gemini-3.8-flash,gemini-3.6-flash,gemini-3.5-flash-lite,gemini-flash-latest` y para el chat `gemini-3.5-flash-lite,gemini-3.6-flash,gemini-3.8-flash,gemini-flash-latest` (el chat empieza por el modelo liviano para no gastar el cupo de los documentos).

Para desactivarla basta con borrar la variable y volver a desplegar: los botones de IA desaparecen y el resto sigue igual.

Qué conviene saber:
- **Cupo gratuito**: Google da a cada modelo un número máximo de solicitudes por minuto y por día, por proyecto (todas las claves del mismo proyecto comparten el cupo). Cada documento generado o pregunta del chat es una solicitud. Google no publica cifras fijas para el plan gratuito y las cambia seguido: el cupo vigente se ve en AI Studio, en la sección de límites de uso (*Rate limit*). Si un modelo se queda sin cupo, está saturado o deja de existir, la app pasa sola al siguiente de la lista; si se agotan todos, avisa que se acabó el cupo del día. El cupo diario se renueva a la medianoche de California (de madrugada en Chile). Mientras tanto se puede usar «Armar sin IA».
- **Privacidad**: en el plan gratuito, Google puede usar lo que se le envía para mejorar sus productos, y sus términos piden no enviar información sensible, confidencial ni personal. La app lo advierte junto al botón «Generar con IA» y en el chat. Revisar con la jefatura que la política de la empresa permita enviar ese material. Si no lo permite, hay dos caminos: no activar la IA, o activar la facturación del proyecto (plan pagado de Gemini, donde el contenido no se usa para mejorar productos).
- **Qué se envía**: al generar un documento, el texto leído de las fuentes de esa etapa, sus fotos (máx. 24) y los PDF escaneados sin texto (máx. 2), más la estructura y la guía de redacción configuradas. En el chat, la pregunta, la conversación y un resumen de la pantalla abierta (y del documento, si hay uno abierto).
- **Control**: cada documento generado y cada pregunta queda en el registro de auditoría («Uso de la IA») con usuario, modelo y tokens, sin el contenido. Además del cupo de Google, la app pone un máximo de 20 documentos y 80 preguntas por usuario y hora. Los lectores pueden usar el chat, pero solo editores, aprobadores y administradores generan documentos.
- **Filtros de Google**: si el filtro de seguridad de Google bloquea el material, la app lo avisa y se puede reintentar o armar el borrador sin IA.
- **Calidad**: el borrador nace como Borrador v0 con su lista de pendientes y la marca «redactado con IA» en el control de modificaciones. Se revisa contra las fuentes y se valida en terreno igual que cualquier borrador; nada se aprueba solo.

## 5. Primer ingreso y configuración estándar

1. Abrir la dirección de la app: la primera vez pide crear el **administrador** (usar una cuenta nominativa, no genérica).
2. **Más → Empresa y formato**: razón social, planta, logo, firmantes por defecto y nota al pie de las copias impresas.
3. **Importar el estándar**: en la planta modelo, *Más → Configuración → Respaldo → Descargar configuración (.json)*. En la planta nueva, *Configuración → Respaldo → Importar configuración*. Así quedan iguales los tipos de documento, secciones, tablas, campos, plantillas, guía, niveles e inducción.
4. Ajustar lo propio de la planta: etapas del proceso (*Procesos*), productos (*Más → Tipos de producto*), personas y turnos (*Capacitación*).
5. **Configuración → General**: frecuencia de **revisión periódica** de documentos aprobados (por defecto 12 meses) y días de aviso (por defecto 60).

## 6. Usuarios y permisos

Se crean en el botón del usuario (arriba a la derecha) → *Usuarios* (solo el administrador). Al crear un usuario (o restablecerle la clave) queda marcado «Que la cambie al entrar por primera vez»: la persona debe crear su propia contraseña antes de poder modificar nada, así la firma electrónica solo la conoce ella.

| Rol | Para quién | Qué puede hacer |
|---|---|---|
| **Administrador** | Jefatura de calidad o procesos (1 o 2 personas) | Todo: usuarios, configuración, empresa, borrar documentos controlados |
| **Aprobador** | Jefes de planta, de turno o de calidad que firman documentos | Editar y además **aprobar** o **dejar obsoleto** con firma electrónica; ver la auditoría completa |
| **Editor** | Practicantes, analistas de procesos, supervisores que redactan | Crear y editar borradores, enviar a revisión, crear versiones, tareas, personas y procesos |
| **Solo lectura** | Operadores, tablets de estación | Consultar documentos, fichas y el modo capacitación |

Buenas prácticas:
- Una cuenta por persona (la firma electrónica y la auditoría identifican a la persona por su usuario).
- La persona que redacta un documento idealmente no es la misma que lo aprueba.
- Cuando alguien deja la empresa o cambia de cargo: cambiar su permiso o borrarlo. Rige de inmediato en todos sus equipos.
- Para las tablets de planta, crear un usuario de *Solo lectura* por estación o por área.
- Contraseñas: de 8 a 128 caracteres, sin el nombre de usuario y sin claves comunes (12345678, aaaaaaaa, password…). Lo más fácil de recordar es una frase corta: tres palabras y un número.
- Si se pierde una tablet o alguien entró en un equipo ajeno: *Mi cuenta* → «Cerrar sesión en los demás equipos».

## 7. Control documental (cómo se cumple el estándar)

| Requisito típico (ISO 9001 7.5, FSSC 22000, BRC) | Cómo lo resuelve la plataforma |
|---|---|
| Documentos identificados y con versión | Código por tipo y etapa (p. ej. `POEV-REC-001`), versión `vN`, estado visible en cada pantalla y en cada hoja impresa |
| Revisión y aprobación antes de usar | Ciclo *Borrador → En revisión → Aprobado*; marca de agua BORRADOR mientras no se apruebe; solo aprobadores pueden aprobar (lo controla el servidor) |
| Evidencia de aprobación | Firma electrónica: usuario, rol y hora del servidor, más nombre y cargo impresos en la tabla de firmas |
| Control de cambios | Un documento aprobado no se modifica en el lugar: se abre una **nueva versión** (borrador vN+1). Tabla de modificaciones por versión; el servidor archiva cada versión aprobada y nadie (salvo el administrador) puede alterarla; registro de auditoría por documento |
| Versión vigente en el punto de uso | Mientras la versión nueva se redacta y revisa, sigue rigiendo la última aprobada: el borrador lo indica («En planta rige la v1 · Ver versión vigente») y la lista maestra muestra «rige vN». Al aprobar la nueva, la anterior queda obsoleta automáticamente |
| Documentos obsoletos | Estado *Obsoleto* con firma de quién lo retiró; todas sus versiones archivadas pasan a obsoletas; quedan como referencia, no para uso |
| Lista maestra | *Documentos → Lista maestra*: exportable a Excel y PDF |
| Revisión periódica | Fecha de próxima revisión calculada sola; avisos en Inicio; tarea de revisión en un clic |
| Copias impresas | Pie «Copia impresa no controlada…» configurable; el QR de la ficha lleva a la versión vigente |
| Trazabilidad de cambios | *Más → Registro de auditoría*: quién, cuándo, qué registro y qué campos; ingresos y cambios de usuarios |
| Competencia del personal | Matriz de capacitación por documento y versión, evaluaciones con nota mínima y tareas automáticas al publicar una versión nueva |

## 8. Lista de verificación de puesta en marcha

- [ ] Base Neon creada con las tres tablas y retención de historial activada.
- [ ] Proyecto Vercel con `DATABASE_URL` y `AUTH_SECRET` (sensibles) y despliegue en verde.
- [ ] Administrador creado; Empresa y formato completos (logo y firmantes).
- [ ] Configuración estándar importada desde la planta modelo.
- [ ] Usuarios creados con su rol (al menos un aprobador distinto del redactor).
- [ ] Prueba de flujo: crear un documento de prueba, enviarlo a revisión, aprobarlo con el aprobador y verlo en la Lista maestra con firma electrónica.
- [ ] *Más → Registro de auditoría* muestra los pasos anteriores (confirma que la tabla `audit` se creó).
- [ ] Probar 5 claves erróneas seguidas con un usuario de prueba: debe bloquearse 15 minutos.
- [ ] En una tablet de planta: instalar la app («Agregar a pantalla de inicio»), entrar con usuario de solo lectura, abrir un documento y probar sin Wi-Fi.
- [ ] Primer **respaldo completo (ZIP)** descargado (*Más → Respaldo*) y guardado en la carpeta corporativa.

## 9. Respaldo y recuperación

- **Neon** guarda el historial de la base y permite restaurarla a un momento anterior (*Branches → Restore*). Revisar en el plan contratado cuántos días de historial se conservan.
- **Respaldo completo ZIP** (*Más → Respaldo → Descargar respaldo completo*): al menos una vez al mes, guardado fuera del computador (carpeta corporativa). Trae `respaldo.json` (documentos, versiones archivadas, procesos, personas, capacitaciones, tareas, fuentes y configuración, leídos directo del servidor), la carpeta `archivos/` con todas las fotos, diagramas, logo y archivos de fuentes, y `LEAME.txt`. Si pasan más de 30 días sin respaldo, Inicio se lo recuerda al administrador.
- **Respaldo solo datos (JSON)**: liviano, para revisiones rápidas; las fotos quedan como referencia.
- Al **restaurar** (solo administrador, acepta ZIP o JSON) primero se suben los archivos con su id original (si ya existen no se tocan) y luego los registros. Se conservan las firmas electrónicas originales y todo queda marcado en la auditoría como «restaurado desde respaldo». No se borra lo que no esté en el respaldo.
- Prueba de recuperación recomendada una vez al año: crear una base Neon vacía, desplegar una copia de la app apuntando a ella, restaurar el último ZIP y verificar documentos y fotos.

## 10. Seguridad (resumen técnico)

- Sesión en cookie `HttpOnly`, `Secure`, `SameSite=Strict`, firmada con HMAC-SHA256; se renueva al usarla y caduca a los 30 días sin entrar. El rol se lee de la base en cada pedido (caché de 15 s), por lo que quitar un permiso rige de inmediato; cambiar la clave cierra las demás sesiones.
- Claves con `scrypt` y sal aleatoria; de 8 a 128 caracteres, sin el nombre de usuario ni claves comunes; cambiar la propia clave exige la actual y no acepta repetirla. Los usuarios creados o restablecidos por el administrador deben cambiarla al entrar (hasta entonces el servidor los trata como solo lectura). «Cerrar sesión en los demás equipos» invalida las demás sesiones del usuario.
- Bloqueo de 15 minutos tras 5 intentos fallidos por usuario y equipo, o 50 por red.
- Permisos aplicados en el servidor (`api/db.js`): lista cerrada de colecciones, tamaño máximo por documento, reglas de aprobación, configuración solo para administradores, borrado de documentos controlados solo para administradores. Los campos de control documental (versión, fecha de aprobación, firmas electrónicas, versión vigente, envío a revisión, retiro) los calcula el servidor e ignora lo que mande el navegador; los documentos aprobados u obsoletos y las versiones archivadas no se modifican en el lugar.
- Cabeceras de seguridad en `vercel.json`: Content-Security-Policy que solo permite el propio dominio (sin CDN ni fuentes externas: librerías y tipografía están en `public/vendor/`), HSTS, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy` y `Cross-Origin-Resource-Policy`; además `X-Robots-Tag: noindex`, meta `robots` y `robots.txt` para que la plataforma no aparezca en buscadores.
- Los errores de JavaScript en los equipos de los usuarios se informan al servidor (máx. 20 por usuario y hora) y se ven en *Auditoría → Qué: Errores de la app*.
- Los errores del servidor no muestran detalles internos al navegador: entregan un código de referencia que se busca en los registros de Vercel.
- IA (si está activada): la clave de Gemini solo existe en el servidor y viaja en una cabecera, no en la dirección; el navegador habla únicamente con `/api/ia`, por lo que la CSP sigue sin permitir dominios externos. El servidor solo envía fuentes que existen en la base (no rutas ni direcciones que mande el navegador), exige sesión y permiso de edición para generar documentos, limita el uso por usuario y hora y registra cada uso en la auditoría sin el contenido. Las instrucciones le indican al modelo que ignore cualquier orden escrita dentro del material subido. El texto que devuelve el chat se muestra escapado y solo admite enlaces internos de la app (`#…`).
- La copia local para uso sin conexión se borra al cerrar sesión. En equipos compartidos, cerrar sesión al terminar.

## 11. Mantenimiento del código

- Todo el código está en `public/` (app, sin compilación) y `api/` (servidor). No hay paso de build.
- Para agregar una colección de datos nueva hay que sumarla en tres lugares: `COLS` en `api/db.js`, `TOP` en `public/shim.js` y `COLS` en `public/app.js`.
- Instrucciones de la IA: el texto que guía la redacción de borradores (`SYS_DOC`) y el mapa de la app que usa el chat (`SYS_CHAT`) están en `api/ia.js`. Si se agrega o cambia una pantalla, actualizar `SYS_CHAT` para que el asistente la conozca.
- Al publicar archivos nuevos del front, subir la versión de caché en `public/sw.js` (`kairoth-vN`; hoy `kairoth-v3`). Las tablets que tengan la app abierta verán «Hay una versión nueva · Actualizar».
- Librerías de terceros en `public/vendor/` con la versión en el nombre (`jszip-3.10.1.min.js`, `pdf-3.11.174.min.js`, `qrcode-1.4.4.js`) porque se cachean un año: para actualizar una, agregar el archivo con el nuevo número y cambiar la referencia (`index.html`, `extra.js` o `pro.js`), sin reemplazar el archivo antiguo con el mismo nombre.
- Cambios de reglas de permisos: solo en `api/db.js` (la app solo muestra u oculta botones; la regla real está en el servidor).
