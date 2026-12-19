# Guía de implementación de Kairoth (plataforma POEV)

Esta guía explica cómo dejar funcionando Kairoth para una empresa nueva (en la instalación compartida o en una propia) con el mismo estándar: mismo flujo de levantamiento de procesos, mismo control documental y mismas reglas de seguridad. Está pensada para que la pueda seguir una persona de procesos o de calidad con apoyo puntual de TI.

**Caso habitual:** la instalación ya existe (www.kairoth.online) y solo hay que dar de alta una empresa desde la Supersuite. En ese caso basta con los pasos 5 a 8; los pasos 3 y 4 son para montar una instalación nueva.

---

## 1. Cómo funciona (resumen)

```
Navegador / tablet (PWA)  ──HTTPS──▶  Vercel (sitio + funciones /api)  ──▶  Neon Postgres
   copia local sin conexión              reglas de permisos, firma            empresas, documentos,
   sincronización incremental            electrónica, auditoría,              fotos, usuarios,
                                         aislamiento por empresa              auditoría
                                                  ▲
                         Supersuite de Aether ────┘ órdenes firmadas: crear empresa, tope de
                                                    accesos, suspender, reactivar, restablecer
```

- **Una instalación, varias empresas.** Cada empresa tiene sus propios documentos, procesos, fotos, configuración, respaldo y auditoría; el servidor filtra cada consulta por la empresa de la sesión, así que ninguna ve lo de otra. Cada empresa tiene **como máximo 3 accesos** (usuarios).
- **La Supersuite es el habilitante.** Kairoth no tiene superusuarios: las empresas y su primer acceso se crean, suspenden y reactivan con órdenes firmadas de la Supersuite de Aether (contrato completo en [`SUPERSUITE.md`](SUPERSUITE.md)). Dentro de cada empresa, su administrador crea a sus usuarios.
- **El estándar se comparte con la configuración.** Tipos de documento, secciones, tablas, campos, plantillas, guía de redacción y metas se exportan desde una empresa modelo como un archivo `.json` y se importan en la nueva (ver paso 5). Una empresa nueva parte con valores genéricos.
- Si la política de una empresa exige su propia base de datos, se puede montar una instalación aparte con el mismo código (pasos 3 y 4); funciona igual, con sus propias empresas.

## 2. Qué se necesita

| Servicio | Para qué | Plan |
|---|---|---|
| GitHub | Guardar el código (este repositorio o una copia) | Gratis |
| Vercel | Publicar la app y las funciones del servidor | Hobby sirve para empezar; Pro si lo exige la política de la empresa |
| Neon | Base de datos Postgres | Free sirve para empezar; activar retención de historial para restauraciones |

## 3. Crear la base de datos (Neon)

1. Crear un proyecto nuevo en Neon (región más cercana: `sa-east-1` São Paulo o la que use la empresa).
2. No hace falta ejecutar SQL: la app crea todas sus tablas (`empresas`, `docs`, `blobs`, `users`, `audit`, `auth_fail`, `kairoth_meta`) la primera vez que se usa. Por eso la cadena de conexión debe ser la del **rol propietario** de la base.
3. Copiar la **cadena de conexión** (Connection string) del rol propietario.

> En una base que ya tenía datos de la versión anterior (sin empresas), la primera llamada a la API **de producción** los pasa todos a la empresa `principal`, una sola vez y en una transacción (las vistas previas de otras ramas no migran: comparten la base con producción). Antes de publicar esa versión, conviene crear una rama de respaldo en Neon (*Branches → Create branch*); después de migrar no se puede volver a la versión anterior sin restaurar también la base. Detalle en [`SUPERSUITE.md`](SUPERSUITE.md), sección 4.

## 4. Publicar la app (Vercel)

1. *Add New → Project* y elegir el repositorio. Framework: **Other**. Build command: vacío. Output directory: `public`.
2. En *Settings → Environment Variables* agregar, marcadas como **Sensitive**:
   - `DATABASE_URL` = la cadena de conexión de Neon.
   - `AUTH_SECRET` = un texto aleatorio largo y único por instalación.
   - `SUPERSUITE_WEBHOOK_SECRET` = otro texto aleatorio largo; el mismo valor se registra en la Supersuite.
   - Opcionales: `SUPERSUITE_URL` y `SUPERSUITE_KEY` (telemetría hacia la Supersuite) y `KAIROTH_URL` (dirección pública para los enlaces de activación).
   - Opcionales, para sacar los archivos de Postgres: `KAIROTH_S3_ENDPOINT`, `KAIROTH_S3_BUCKET` (privado), `KAIROTH_S3_KEY` y `KAIROTH_S3_SECRET` de un almacenamiento S3-compatible (por ejemplo Cloudflare R2), y si hace falta `KAIROTH_S3_REGION` (en AWS, la del bucket) y `KAIROTH_S3_PREFIX`. Desde ese momento los archivos nuevos van al bucket; los que ya estaban se pasan con `KAIROTH_MIGRATION_URL=… npm run mover:archivos` (se puede cortar y repetir). Sin estas variables todo sigue en la base, como antes.

   Cada secreto se puede generar con:

```bash
openssl rand -base64 48
```

3. Desplegar. Cada cambio en `main` se publica solo, y el control *Verificar despliegue en Vercel* (`.github/workflows/verificar-despliegue.yml`) comprueba en GitHub que así sea: si Vercel no reacciona en 5 minutos, el despliegue falla o no termina en 15, el control queda en rojo y GitHub avisa por correo.
   - Si el control avisa, hay que crear en Vercel un despliegue de producción desde la rama `main`. «Redeploy» sobre un despliegue anterior no sirve: vuelve a publicar el código viejo.
   - Para que lo vuelva a desplegar solo: en Vercel, *Settings → Git → Deploy Hooks*, crear uno para la rama `main` y copiar la URL. En GitHub, *Settings → Secrets and variables → Actions → New repository secret*, con nombre `VERCEL_DEPLOY_HOOK` y la URL como valor.
   - Vercel solo publica commits cuyo autor tiene el correo de una cuenta de GitHub. Si un commit se hace con otro correo, el control lo informa como bloqueado.
4. (Opcional) Asignar un dominio de la empresa, por ejemplo `poev-planta.empresa.cl`.

> Nunca escribir `DATABASE_URL`, `AUTH_SECRET` ni `SUPERSUITE_WEBHOOK_SECRET` en el código, en un correo ni en un chat. Si se filtran, cambiarlos en Vercel/Neon (y el de la Supersuite también allá): cambiar `AUTH_SECRET` cierra todas las sesiones.

5. En la Supersuite, registrar Kairoth con la URL de órdenes `https://<dominio>/api/supersuite/ordenes` y el secreto. Probar con la orden `ping`.

## 5. Alta de la empresa, primer ingreso y configuración estándar

1. **Desde la Supersuite**, mandar la orden `empresa.crear` con la razón social y el usuario del administrador (una cuenta nominativa: `nombre.apellido` o el correo, no genérica). La respuesta trae el id de la empresa y un **enlace de activación** de un solo uso que vence en 7 días. Sin los botones de la Supersuite, se puede mandar la misma orden con `npm run orden` (ver [`SUPERSUITE.md`](SUPERSUITE.md), sección 5).
2. Entregar el enlace a la persona: al abrirlo ve el nombre de su empresa y su usuario, crea su contraseña y entra. Si el enlace venció o se perdió, la orden `usuario.restablecer` entrega uno nuevo.
3. **Más → Configuración → Empresa y formato**: razón social, planta o área, logo, firmantes por defecto y nota al pie de las copias impresas.
4. **Importar el estándar**: en la empresa modelo, *Más → Respaldo → Configuración de la planta → Descargar configuración (.json)*. En la empresa nueva, *Más → Respaldo → Configuración de la planta → Importar configuración*. Así quedan iguales los tipos de documento, secciones, tablas, campos, plantillas, guía, niveles e inducción.
5. Ajustar lo propio de la empresa: etapas del proceso (*Procesos*), productos (*Procesos → Tipos de producto*) y secciones opcionales por tipo (*Más → Configuración → Secciones*).
6. **Configuración → General**: frecuencia de **revisión periódica** de documentos aprobados (por defecto 12 meses) y días de aviso (por defecto 60).

## 6. Usuarios y permisos

Se crean en el botón del usuario (arriba a la derecha) → *Usuarios* (solo el supervisor). **Cada empresa tiene como máximo 3 accesos**, contando al supervisor: la pantalla muestra «2 de 3 accesos» y, al completarlos, deja de ofrecer agregar; borrar un usuario libera su acceso. El tope lo puede bajar (nunca subir de 3) la Supersuite con `limites.ajustar`. Los nombres de usuario son únicos en toda la plataforma: si uno ya existe en otra empresa, hay que elegir otro. Al crear un usuario (o restablecerle la clave) queda marcado «Que la cambie al entrar por primera vez»: la persona debe crear su propia contraseña antes de poder modificar nada, así la firma electrónica solo la conoce ella.

| Rol | Para quién | Qué puede hacer |
|---|---|---|
| **Supervisor** (interno: `admin`) | Jefatura de calidad o procesos, o quien lleva el trabajo (1 persona) | Todo dentro de su empresa: usuarios, datos de la empresa, configuración, borrar documentos controlados, asignar responsables y plazos, devolver con observaciones, ver *Supervisión* y el equipo en línea, y registrar evaluaciones del desempeño |
| **Aprobador** | Jefes de planta, de turno o de calidad que firman documentos | Editar y además **aprobar** o **dejar obsoleto** con firma electrónica, devolver con observaciones, verificar correcciones, asignar responsables y plazos, ver *Supervisión* y la auditoría completa |
| **Creador de documentos** (interno: `editor`) | Practicantes, analistas de procesos, personas que redactan | Crear y editar borradores, enviar a revisión, crear versiones y procesos; ver lo que le observaron y marcarlo como corregido en *Mi trabajo* |
| **Solo lectura** | Operadores, tablets de estación | Consultar documentos, fichas y el modo capacitación |

Con 3 accesos, una distribución típica es: 1 supervisor, 1 aprobador y 1 creador de documentos o solo lectura.

Buenas prácticas:
- Una cuenta por persona (la firma electrónica y la auditoría identifican a la persona por su usuario).
- La persona que redacta un documento idealmente no es la misma que lo aprueba.
- Cuando alguien deja la empresa o cambia de cargo: cambiar su permiso o borrarlo. Rige de inmediato en todos sus equipos.
- Para las tablets de planta, un usuario de *Solo lectura* compartido por el área (con 3 accesos no alcanza uno por estación).
- Contraseñas: de 8 a 128 caracteres, sin el nombre de usuario y sin claves comunes (12345678, aaaaaaaa, password…). Lo más fácil de recordar es una frase corta: tres palabras y un número.
- Si se pierde una tablet o alguien entró en un equipo ajeno: *Mi cuenta* → «Cerrar sesión en los demás equipos».

## 7. Control documental (cómo se cumple el estándar)

| Requisito típico (ISO 9001 7.5, FSSC 22000, BRC) | Cómo lo resuelve la plataforma |
|---|---|
| Documentos identificados y con versión | Código por tipo y etapa (p. ej. `POEV-REC-001`), versión `vN`, estado visible en cada pantalla y en cada hoja impresa |
| Revisión y aprobación antes de usar | Ciclo *Borrador → En revisión → Aprobado*; marca de agua BORRADOR mientras no se apruebe; solo aprobadores pueden aprobar (lo controla el servidor) |
| Evidencia de aprobación | Firma electrónica: usuario, rol y hora del servidor, más nombre y cargo impresos en la tabla de firmas |
| Control de cambios | Un documento aprobado no se modifica en el lugar: se abre una **nueva versión** (borrador vN+1). Tabla de modificaciones por versión; el servidor archiva cada versión aprobada y nadie (salvo el administrador) puede alterarla; registro de auditoría por documento. «⇄ Qué cambia» muestra lo agregado, quitado y modificado respecto de la versión anterior, también en la ventana de aprobación |
| Versión vigente en el punto de uso | Mientras la versión nueva se redacta y revisa, sigue rigiendo la última aprobada: el borrador lo indica («En planta rige la v1 · Ver versión vigente»), la lista maestra muestra «rige vN» y el modo capacitación y el QR de la ficha enseñan la versión vigente. Al aprobar la nueva, la anterior queda obsoleta automáticamente |
| Documentos obsoletos | Estado *Obsoleto* con firma de quién lo retiró; todas sus versiones archivadas pasan a obsoletas; quedan como referencia, no para uso |
| Lista maestra | *Documentos → Lista maestra*: exportable a Excel y PDF |
| Revisión periódica | Fecha de próxima revisión calculada sola; avisos en Inicio y en la lista maestra |
| Copias impresas | Pie «Copia impresa no controlada…» configurable; el QR de la ficha lleva a la versión vigente |
| Trazabilidad de cambios | *Más → Registro de auditoría*: quién, cuándo, qué registro y qué campos; ingresos y cambios de usuarios |
| Competencia del personal | Modo capacitación paso a paso con la versión vigente (en tablet o por el QR de la ficha) y evaluación por documento (preguntas y observación práctica) que se imprime con el documento |

## 8. Lista de verificación de puesta en marcha

- [ ] (Instalación nueva) Base Neon con retención de historial activada; proyecto Vercel con `DATABASE_URL`, `AUTH_SECRET` y `SUPERSUITE_WEBHOOK_SECRET` (sensibles) y despliegue en verde; la orden `ping` responde OK.
- [ ] Empresa creada con `empresa.crear`; el administrador activó su cuenta con el enlace; Empresa y formato completos (logo y firmantes).
- [ ] Configuración estándar importada desde la empresa modelo.
- [ ] Usuarios creados con su rol, sin pasar de 3 (al menos un aprobador distinto del redactor).
- [ ] Prueba de flujo: crear un documento de prueba, enviarlo a revisión, aprobarlo con el aprobador y verlo en la Lista maestra con firma electrónica.
- [ ] *Más → Registro de auditoría* muestra los pasos anteriores (confirma que la tabla `audit` se creó).
- [ ] Probar 5 claves erróneas seguidas con un usuario de prueba: debe bloquearse 15 minutos.
- [ ] En una tablet de planta: instalar la app («Agregar a pantalla de inicio»), entrar con usuario de solo lectura, abrir un documento y probar sin Wi-Fi.
- [ ] Primer **respaldo completo (ZIP)** descargado (*Más → Respaldo*) y guardado en la carpeta corporativa.

## 9. Respaldo y recuperación

- **Neon** guarda el historial de la base y permite restaurarla a un momento anterior (*Branches → Restore*). Revisar en el plan contratado cuántos días de historial se conservan.
- **Respaldo completo ZIP** (*Más → Respaldo → Descargar respaldo completo*): al menos una vez al mes, guardado fuera del computador (carpeta corporativa). Trae `respaldo.json` (documentos, versiones archivadas, procesos, historial de personas, capacitaciones, tareas y bitácora, fuentes y configuración, leídos directo del servidor), la carpeta `archivos/` con todas las fotos, diagramas, logo y archivos de fuentes, y `LEAME.txt`. Si pasan más de 30 días sin respaldo, Inicio se lo recuerda al administrador.
- **Respaldo solo datos (JSON)**: liviano, para revisiones rápidas; las fotos quedan como referencia.
- Al **restaurar** (solo administrador, acepta ZIP o JSON) primero se suben los archivos con su id original (si ya existen no se tocan) y luego los registros. Se conservan las firmas electrónicas originales y todo queda marcado en la auditoría como «restaurado desde respaldo». No se borra lo que no esté en el respaldo.
- **Archivos sin uso** (*Más → Estado del sistema*, administrador): fotos reemplazadas o de documentos borrados siguen ocupando espacio hasta que se liberan. Como ningún registro los usa, **no van en el respaldo**: revisar la vista previa antes de liberar. Solo se liberan los de más de 30 días, y el servidor conserva cualquiera que haya vuelto a usarse. La misma pantalla muestra el tamaño de la base para compararlo con el límite del plan de Neon.
- El respaldo y la restauración son **por empresa**: el administrador descarga y restaura solo los datos de la suya.
- Prueba de recuperación recomendada una vez al año: crear una base Neon vacía, desplegar una copia de la app apuntando a ella, crear la empresa con `empresa.crear`, restaurar el último ZIP y verificar documentos y fotos.

## 10. Seguridad (resumen técnico)

- **Aislamiento por empresa:** la sesión identifica al usuario y su empresa y su estado se leen de la base en cada pedido (caché de 15 s); toda consulta de documentos, fotos, auditoría y usuarios lleva el filtro de esa empresa. Un administrador solo ve y administra usuarios de su empresa. Una empresa suspendida pierde el acceso en segundos.
- **Tope de accesos:** el servidor crea un usuario solo si la empresa está bajo su tope (máximo 3), dentro de una transacción con la fila de la empresa bloqueada, así dos altas simultáneas no lo pasan.
- **Órdenes de la Supersuite:** firmadas con HMAC-SHA256 y `SUPERSUITE_WEBHOOK_SECRET`, con 5 minutos de vigencia; sin el secreto, la ruta no acepta nada. Una orden reentregada (mismo id) no se vuelve a aplicar.
- **Una pestaña, una sesión:** cada pedido lleva la empresa y el usuario con que se abrió la pestaña; si la cookie del navegador cambió de cuenta en otra pestaña, el servidor no lee ni guarda nada con ella. El respaldo local del editor solo se ofrece a la misma persona que lo dejó. Los enlaces de activación son de un solo uso, vencen en 7 días y en la base solo se guarda su SHA-256.

- Sesión en cookie `HttpOnly`, `Secure`, `SameSite=Strict`, firmada con HMAC-SHA256; se renueva al usarla y caduca a los 30 días sin entrar. El rol se lee de la base en cada pedido (caché de 15 s), por lo que quitar un permiso rige de inmediato; cambiar la clave cierra las demás sesiones.
- Claves con `scrypt` y sal aleatoria; de 8 a 128 caracteres, sin el nombre de usuario ni claves comunes; cambiar la propia clave exige la actual y no acepta repetirla. Los usuarios creados o restablecidos por el administrador deben cambiarla al entrar (hasta entonces el servidor los trata como solo lectura). «Cerrar sesión en los demás equipos» invalida las demás sesiones del usuario.
- Bloqueo de 15 minutos tras 5 intentos fallidos por usuario y equipo, o 50 por red.
- Permisos aplicados en el servidor (`api/db.js`): lista cerrada de colecciones, tamaño máximo por documento, reglas de aprobación, configuración solo para administradores, borrado de documentos controlados solo para administradores. Los campos de control documental (versión, fecha de aprobación, firmas electrónicas, versión vigente, envío a revisión, retiro) los calcula el servidor e ignora lo que mande el navegador; los documentos aprobados u obsoletos y las versiones archivadas no se modifican en el lugar.
- Cabeceras de seguridad en `vercel.json`: Content-Security-Policy que solo permite el propio dominio (sin CDN ni fuentes externas: librerías y tipografía están en `public/vendor/`), HSTS, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy` y `Cross-Origin-Resource-Policy`; además `X-Robots-Tag: noindex`, meta `robots` y `robots.txt` para que la plataforma no aparezca en buscadores.
- Los errores de JavaScript en los equipos de los usuarios se informan al servidor (máx. 20 por usuario y hora) y se ven en *Auditoría → Qué: Errores de la app*.
- Los errores del servidor no muestran detalles internos al navegador: entregan un código de referencia que se busca en los registros de Vercel.
- La copia local para uso sin conexión se borra al cerrar sesión. En equipos compartidos, cerrar sesión al terminar.

## 11. Mantenimiento del código

- Todo el código está en `public/` (app, sin compilación) y `api/` (servidor). No hay paso de build.
- Para agregar una colección de datos nueva hay que incluirla en `COLS` de `api/db.js`. Para sincronizarla, agregarla también en `TOP` de `public/shim.js`. Para incluirla solo en respaldos, agregarla a `RESPALDO` de `public/app.js`.
- Al publicar archivos nuevos del front, subir la versión de caché en `public/sw.js` (`kairoth-vN`). Las tablets que tengan la app abierta verán «Hay una versión nueva · Actualizar».
- Librerías de terceros en `public/vendor/` con la versión en el nombre (`jszip-3.10.1.min.js`, `pdf-3.11.174.min.js`, `qrcode-1.4.4.js`) porque se cachean un año: para actualizar una, agregar el archivo con el nuevo número y cambiar la referencia (`index.html`, `extra.js` o `pro.js`), sin reemplazar el archivo antiguo con el mismo nombre.
- Cambios de reglas de permisos: solo en `api/db.js` (la app solo muestra u oculta botones; la regla real está en el servidor).
- **Regla multiempresa:** toda consulta nueva a `docs`, `blobs`, `users` o `audit` lleva `emp = ${u.e}` (la empresa de la sesión), y todo insert guarda `emp`. Las pruebas de `test/multiempresa.test.js` fallan si una ruta deja ver datos de otra empresa.
- **Pestañas y caché:** `public/shim.js` agrega a todo pedido a `/api` la cabecera `X-Kairoth-Sesion` (empresa:usuario con que se abrió la pestaña); si en otra pestaña se entró con otra cuenta, el servidor responde 401 y la pestaña se recarga con la cuenta actual, sin leer ni guardar en la otra empresa. Las fotos se piden como `/_blob/<empresa>/<id>` (con `window.blobUrl(id)`), así la caché del navegador nunca mezcla archivos de dos empresas; no armar esas URL a mano.
- Una capacidad de plataforma nueva (algo que hoy haría un superusuario) es una orden nueva en `api/supersuite/ordenes.js` con su prueba, nunca una pantalla.
- Antes de publicar: `npm test` (Postgres en memoria, no toca Neon).
