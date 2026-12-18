# Kairoth · Auditoría técnica integral

**18 de diciembre de 2026** · Rama `claude/youthful-fermat-dxsab5`, partiendo de `main` `cff77da` (fases 3 a 6 incluidas).

Las fases 0 a 6 y las tres entregas de la auditoría de experiencia (`docs/AUDITORIA_UX.md`, `docs/AVANCE.md`) ya revisaron a fondo la interfaz. Esta auditoría mira lo que queda debajo: seguridad, datos, rendimiento, fiabilidad, dependencias, pruebas y operación. Todo se probó con datos ficticios, en la base en memoria; no se tocó producción.

## 1. Cómo funciona Kairoth (resumen para quien llega)

| Capa | Qué es | Dónde |
|---|---|---|
| App | PWA sin compilar: 37 scripts, rutas con `#`, copia sin conexión en IndexedDB y service worker de red primero | `public/` |
| Sincronización | La app pide `/api/db?since=…` cada 6 s mientras está visible: solo lo cambiado y lo borrado desde la última consulta | `public/shim.js`, `api/db.js` |
| API | Funciones de Vercel. Cada pedido lee el usuario de la base (rol, empresa y vigencia rigen al instante) y filtra todo por `emp` | `api/*.js` |
| Datos | Postgres (Neon): `docs` (documentos JSON por colección), `blobs`, `users`, `audit`, `empresas`, supervisión `sv_*` y Multirubro `mr_*` | `api/_lib.js`, `migrations/` |
| Control documental | El servidor firma, versiona, archiva y rechaza aprobar con pendientes (misma evaluación que la app) | `api/db.js`, `public/evaluacion.js` |
| Alta de empresas | Solo por órdenes firmadas (HMAC, 5 min, idempotentes) de la Supersuite | `api/supersuite/ordenes.js` |
| Multirubro | Lectura de Word/PDF/Excel/CSV, candidatos, modelo validado con Zod, IA opcional con consentimiento | `lib/multirubro/`, `api/multirubro.js` |

## 2. Resultado por área

| Área | Antes | Después | Comentario |
|---|---|---|---|
| Aislamiento entre empresas | Muy bueno | Muy bueno | Toda consulta lleva `emp` de la sesión; llaves compuestas; pruebas de aislamiento existentes |
| Sesión y contraseñas | Bueno | Muy bueno | scrypt, cookie `HttpOnly; Secure; SameSite=Strict`, versión de sesión `sv`. Faltaba tope por cuenta y defensa de origen |
| Control documental | Muy bueno | Muy bueno | Reglas en el servidor, concurrencia optimista con `updated_at`, firmas que solo escribe el servidor |
| Archivos | Bueno | Muy bueno | Se confiaba en el tipo que declara el navegador |
| Dependencias | **Débil** | Muy bueno | 4 avisos (1 alto) y PDF.js del navegador sin la mitigación del CVE-2024-4367 |
| Rendimiento de la sincronización | Aceptable | Bueno | 4 viajes a la base por consulta cada 6 s; sin espera creciente ante fallas |
| Uso sin conexión | Bueno | Muy bueno | El service worker podía guardar páginas de error en la caché |
| Operación y monitoreo | Débil | Bueno | Sin punto de salud ni pruebas automáticas en los pull request |
| Pruebas | Muy bueno | Muy bueno | 85 unitarias y 79 de navegador; ahora 94 unitarias y corren solas en GitHub |
| Cabeceras de seguridad | Muy bueno | Muy bueno | CSP sin `unsafe-inline` en scripts, HSTS, `frame-ancestors 'none'`, `noindex` |

## 3. Hallazgos y cambios

| # | Gravedad | Hallazgo | Cambio | Archivos | Evidencia |
|---|---|---|---|---|---|
| A1 | **Alta** | «Subir material» abre los PDF con PDF.js 3.11 sin `isEvalSupported:false`. Un PDF preparado podía ejecutar código (CVE-2024-4367). La CSP sin `unsafe-eval` ya lo frenaba, pero era la única barrera | `isEvalSupported:false` y `disableFontFace:true`, la mitigación oficial, igual que en el servidor | `public/extra.js` | Revisión de código |
| A2 | **Alta** | `npm audit`: `pdfjs-dist` 5.x (alta, ejecución de código al abrir un PDF), `csv-parse` 6.x (moderada, contaminación de prototipo), `mermaid` 11 / `katex` (baja) | `pdfjs-dist` ^6.5, `csv-parse` ^7.0.3 y `mermaid` ^13. `npm audit` → 0 vulnerabilidades | `package.json`, `package-lock.json` | Pruebas de lectura de PDF, CSV, XLSX y Word de `test/multirubro.test.js`; diagramas en navegador |
| A3 | Media | El tope de intentos era por cuenta **y red** (5) y por red (50): repartiendo intentos entre muchas direcciones se podía probar claves contra una cuenta sin límite | Tercer tope: 30 fallos por cuenta desde cualquier red en 15 min. Vence solo; queda en la auditoría como `cuentaBloqueada` | `api/auth.js` | `test/seguridad.test.js` · «intentos repartidos…» |
| A4 | Media | Contra pedidos de otro sitio (CSRF) solo protegía `SameSite=Strict` | Un pedido que escribe y declara otro origen (`Origin` o `Sec-Fetch-Site: cross-site`) se trata como sin sesión; iniciar sesión desde otro sitio responde 403. Sin cabeceras (servidor a servidor) sigue igual | `api/_lib.js`, `api/auth.js` | `test/seguridad.test.js` · «origen…» |
| A5 | Media | Un archivo declarado «imagen» o «PDF» se guardaba con ese tipo aunque no lo fuera | Se comprueban los primeros bytes (JPEG, PNG, WebP, PDF). Si no calzan, se guarda como binario: se descarga con `sandbox`, nunca se muestra | `api/_lib.js` (`tipoReal`), `api/blob.js` | `test/seguridad.test.js` · «archivos…» (SVG y HTML disfrazados) |
| A6 | Media | Sin `AUTH_SECRET`, el ingreso «funcionaba» pero la cookie no se podía verificar: la persona entraba y volvía al ingreso sin explicación | Responde 503 «Falta configurar AUTH_SECRET» y no emite la cookie | `api/_lib.js` | `test/seguridad.test.js` · «sin AUTH_SECRET…» |
| A7 | Baja | Un supervisor con clave restablecida («debe cambiarla») podía administrar usuarios y registrar evaluaciones, aunque la regla dice «solo lee hasta cambiarla» | Esas acciones piden cambiar la clave primero | `api/auth.js`, `api/equipo.js` | `test/seguridad.test.js` · «quien debe cambiar…» |
| A8 | Baja | Registro de auditoría: una fecha mal escrita respondía 500; buscar «%» calzaba con todo | Fechas solo `AAAA-MM-DD`; `%`, `_` y `\` se buscan como texto | `api/audit.js` | `test/seguridad.test.js` · «registro de auditoría…» |
| A9 | Baja | Supervisión de práctica: `vincular` con una persona no numérica respondía 500 | Responde 400 «Selecciona una persona válida» | `api/supervision.js` | Revisión de código |
| R1 | Media | Cada consulta de cambios (cada 6 s por persona) hacía 3 viajes a la base más la sesión | Hora, cambios y borrados en **un** pedido de solo lectura, sobre la misma fotografía de los datos (`RepeatableRead`) | `api/db.js` | `test/seguridad.test.js` · «lectura incremental…» y todas las de navegador |
| R2 | Media | Con el servidor caído, la app reintentaba cada 6 s sin pausa | Espera creciente 6 → 12 → 24 → 48 → 60 s; vuelve a 0 al recuperar la red, al volver a la pestaña o al guardar | `public/shim.js` | Pruebas de navegador (sin conexión y recorridos) |
| R3 | Media | El service worker guardaba cualquier respuesta, también un 404 o 500: sin red, podía mostrar una página de error | Solo guarda respuestas correctas del propio sitio. Caché `kairoth-v31` | `public/sw.js` | Revisión de código; pruebas de navegador sin conexión |
| O1 | Media | No había cómo saber desde fuera si la base responde | `GET /api/salud`: 200 `{ok, base, ms, version}` o 503. Sin sesión y sin datos de empresas | `api/salud.js` | `test/seguridad.test.js` · «salud…» |
| O2 | Media | Ninguna prueba corría sola: dependía de que alguien recordara correrlas | Flujo `Pruebas` en GitHub para cada pull request y `main`: verificación, 94 unitarias, `npm audit` alto y pruebas en Chromium | `.github/workflows/pruebas.yml` | Se verá en el pull request |
| O3 | Baja | Un script nuevo en `index.html` sin agregarlo al service worker rompía el uso sin conexión sin aviso | `npm run verificar`: sintaxis de los 100 archivos propios, scripts guardados para uso sin conexión y cabeceras de seguridad | `scripts/verificar.js` | `npm run verificar` |

## 4. Lo que se revisó y está bien (no se cambió)

- **Inyección SQL:** todas las consultas usan parámetros del driver; no hay SQL armado con texto del usuario.
- **Firma de órdenes de la Supersuite:** HMAC-SHA256 con comparación de tiempo constante, ventana de 5 min e idempotencia por id de orden.
- **Enlaces de activación:** solo se guarda su SHA-256, un solo uso (la condición va en la misma instrucción que lo borra), 7 días.
- **Ficha pública por QR:** token de 192 bits, lista explícita de campos publicables y fotos solo de la ficha publicada.
- **Escritura concurrente:** `updated_at` como versión, con rechazo 409 y reaplicación en `api/revision.js`.
- **HTML generado en la app:** se arma con texto escapado (`escapeHTML`) y la CSP impide scripts en línea y de otros orígenes, así que una falla puntual de escape no ejecuta código.
- **Contraseñas:** scrypt con sal, mínimo 8, lista de comunes, sin el nombre de usuario; usuario inexistente toma el mismo tiempo.

## 5. Recomendaciones que no se implementaron (y por qué)

| Recomendación | Motivo para no hacerlo ahora |
|---|---|
| Unir y minificar los 37 scripts (≈1,3 MB sin comprimir) | Exige un paso de compilación que hoy no existe y cambia cómo se publica. Vercel ya comprime con brotli. Conviene medirlo primero en un celular de planta |
| Pasar PDF.js del navegador a la versión 4 o superior | Esas versiones solo se distribuyen como módulos ES y hay que cambiar la carga. Con A1 y la CSP el riesgo conocido queda cerrado |
| Políticas de fila (RLS) en Postgres por empresa | Defensa en profundidad valiosa, pero toca todas las consultas y la migración. Hoy el filtro `emp` es obligatorio y está probado |
| Segundo factor para quien supervisa | Requiere decidir el método (app, correo) con quien usa Kairoth |
| Revisar contraseñas contra filtraciones conocidas | Requiere consultar un servicio externo; hay que decidirlo por privacidad |
| Monitoreo externo de `/api/salud` | Se configura fuera del repositorio (por ejemplo, un monitor de disponibilidad) |
| Límite de funciones en Vercel | Con `api/salud.js` son 10 funciones. El plan Hobby admite 12: antes de agregar otra, conviene unir funciones |

## 6. Riesgos y cómo revertir

- **Bloqueo por cuenta:** quien conozca un nombre de usuario puede bloquearlo 15 minutos con 30 claves erradas. Se eligió un umbral alto (30) para que no ocurra por error. Se ve en Auditoría como `login_fallido` con `cuentaBloqueada`. Para desbloquear antes, el supervisor restablece la clave: borra todos los topes de esa cuenta y la clave nueva entra de inmediato desde cualquier red. Activar la cuenta con un enlace también los borra. Si no, el bloqueo vence solo a los 15 minutos.
- **Origen:** si Kairoth se sirviera detrás de otro dominio que no reenvíe `Host` ni `X-Forwarded-Host`, las escrituras responderían 401. En Vercel ambos llegan con el dominio real. Las pruebas de navegador cubren el caso local.
- **Archivos ya guardados:** no cambian. Solo los nuevos se comprueban.
- **Dependencias:** `mermaid` 13 y `pdfjs-dist` 6 son versiones mayores. Las pruebas de lectura de PDF y de diagramas pasan; conviene mirar a ojo un diagrama Mermaid en producción.
- **Sin cambios de esquema** ni de datos. Revertir es `git revert` del commit de esta rama.

## 7. Comandos y resultados

```bash
npm run verificar
```
100 archivos sin errores de sintaxis, 51 recursos sin conexión, cabeceras presentes.

```bash
npm test
```
94 de 94 (85 anteriores + 9 de `test/seguridad.test.js`).

```bash
npm audit
```
0 vulnerabilidades (antes: 4, una alta).

```bash
npm run test:e2e
```
79 de 79 antes y después de los cambios (con una comprobación nueva del diagrama Mermaid 13). Detalle en `docs/AVANCE.md`, sección «Auditoría técnica integral».
