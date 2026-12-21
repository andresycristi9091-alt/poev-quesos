# Análisis del sistema para un Kairoth multirubro universal

**Fecha:** 19 de diciembre de 2026. **Alcance:** todo el repositorio, revisado por ocho analistas en paralelo, uno por área. Solo se leyó el código y se ejecutaron las pruebas. No se cambió nada.

**Estado de partida, medido:** `npm run verificar` está en orden. `npm test` pasa 99 de 99 pruebas (33 s) y `npm run test:e2e` pasa 94 de 94 (4 min). `npm audit --omit=dev` no encuentra vulnerabilidades.

---

## 1. Resumen ejecutivo

Kairoth tiene una base técnica sólida:

- consultas SQL parametrizadas, órdenes firmadas con HMAC, cookies `HttpOnly`/`SameSite=Strict` y CSP estricta;
- control de concurrencia optimista en los documentos, y firma con versionado atómico;
- un núcleo multirubro (`lib/multirubro`) que ya separa el modelo del rubro;
- 193 pruebas en verde y un CI serio.

Pero **todavía es una aplicación de planta láctea con un módulo multirubro al lado**. Que sea universal depende de cinco cambios estructurales:

1. **Dos sistemas en uno.** El mundo histórico (`docs`, colección `quesos`, etapas y actividades, POEV con 4 estados) y el mundo multirubro (`mr_procesos`, pasos, 5 estados) conviven sin conversión entre ellos. Por eso hay dos generadores BPMN, dos SIPOC, dos motores de requisitos, dos modelos de firma y dos historiales. La lista maestra y la revisión periódica solo cubren el mundo histórico.
2. **Vocabulario fijo de lácteos e industria.** En la interfaz hay unas 141 menciones de «planta», 121 de «queso» y 103 de «máquina», repartidas en unos 30 archivos. Además aparecen «Observado en planta» guardado como valor de datos, PCC/HACCP, EPP, salmuera, cuajo y grados Baumé. No hay i18n.
3. **Supuestos de Chile en el código:** la zona horaria `America/Santiago` en al menos 8 sitios, `es-CL`, el campo `rut`, CPAT, ID OAE, UTM y compra ágil en el núcleo del intérprete.
4. **Plataforma pensada para empresas pequeñas de una sola planta:**
   - cupo de 3 accesos por defecto;
   - nombres de usuario únicos en toda la instalación, así que una persona no puede pertenecer a dos organizaciones;
   - roles fijos, sin sedes ni unidades;
   - sin RLS en Postgres;
   - sincronización inicial completa y sin paginar;
   - archivos guardados en Postgres.
5. **Pruebas casi monorrubro.** Ninguna prueba recorre los 7 paquetes de punta a punta. Las pruebas funcionales usan datos de lácteos o el caso municipal «DAF».

---

## 2. Hallazgos transversales (afectan a varios módulos)

| # | Hallazgo | Evidencia | Impacto |
|---|---|---|---|
| T1 | Modelo duplicado: el histórico y el multirubro no se convierten entre sí | `public/flujos.js:473` frente a `public/salidas-modelo.js:30`; `public/control.js:11-30` solo lee `S.poev`; `lib/multirubro/control.js:7-13` | Cada mejora se hace dos veces y los clientes multirubro no tienen lista maestra ni vencimientos |
| T2 | La colección `quesos` es el concepto «producto» | `api/db.js:17,198`; `lib/multirubro/catalogos.js:8`; `paquetes.js:76`; `api/supervision.js:175`; `public/maquinas.js:280,368,511` | No se puede renombrar sin migrar. Hay que separar la clave interna de la etiqueta visible |
| T3 | «Observado en planta» es un **valor** que el código compara, no solo un texto | `public/app.js:22`; `public/maquinas.js:275,279-280`; `public/extra.js:8,231`; `public/cruce.js:184`; `lib/multirubro/repositorio.js:98` | Traducirlo o cambiarlo rompe la lógica. Conviene usar una clave como `origen:'observado'` y mostrar la etiqueta según el rubro |
| T4 | Zona horaria y región fijas | `api/db.js:67`, `api/equipo.js:13,18`, `api/revision.js:13,139`, `public/supervision.js:23`, `public/terreno.js:18`, `lib/multirubro/exportar.js:9`, `catalogos.js:32` | Las fechas y los vencimientos salen mal fuera de Chile |
| T5 | Sin segregación de funciones: la misma persona puede revisar y aprobar | `lib/multirubro/control.js:171-180,249` (`reviso` y `aprobo` con el mismo actor); `public/app.js:1168-1169` (firmantes en texto libre); `api/db.js:77` (fecha de aprobación editable) | Bloquea ISO 9001, salud y sector público |
| T6 | Roles fijos y criterios de evaluación fijos | `api/_lib.js:15,225-229`; `public/supervision.js:14-17`; `api/equipo.js:12` | Una clínica o un municipio no pueden expresar su organigrama |
| T7 | Sin sedes, unidades ni jerarquía organizativa | No aparece en `api/` ni en las migraciones; solo un campo `planta` en la configuración | Una organización con varias sedes no cabe |
| T8 | Sin notificaciones fuera de la app; solo sondeo | Cada 6 s (`public/shim.js:425`) y cada 20 s (`public/practica.js:284`) | Plazos, devoluciones y vencimientos pasan inadvertidos |
| T9 | Heurísticas de reconocimiento en español y de planta | `lib/multirubro/interpretar.js:5-17,37,132-163`; `public/extra.js:203-206`; `public/cruce.js:245-257`; `public/asistencia.js:13-35` | La detección y la extracción fallan en otros rubros e idiomas |
| T10 | Modo sin conexión incompleto | `public/shim.js:450` rechaza guardar sin red; `maquinas.js` no usa cola; `operacion.js` sin caché; las fotos nunca se encolan (`terreno.js:73,78`) | Se pierden datos de terreno, justo donde más se usa |

---

## 3. Análisis por área

### 3.1 Núcleo multirubro y paquetes (`lib/multirubro`, `paquetes/`, `migrations/`, `api/multirubro.js`)

**Funcionamiento:**
- Un esquema Zod estricto (`modelo.js`) donde lo desconocido se marca `[PENDIENTE DE VALIDACIÓN]` o `null`.
- Lectura de DOCX, PDF, XLSX y CSV a bloques con ubicación (`lectura.js`).
- Detección de tablas de pasos por sinónimos (`interpretar.js`).
- IA con Gemini y Groq que exige citas literales (`ia.js`).
- Control de estados con versiones archivadas (`control.js`).
- Respaldo y restauración, y migraciones con candado.

**Qué tan universal es.** El modelo no menciona lácteos. Sin embargo:
- Solo `alimentos` tiene productos (7); los otros 6 paquetes tienen 0.
- `epp` y `parametros` son campos fijos del modelo (`modelo.js:18`).
- `cpat` e `id_oae` son metadatos globales (`interpretar.js:161-162`, `exportar.js:22-23`).
- `nivel_acceso` usa un vocabulario de sector público (`modelo.js:15`).
- Los estados en español están dentro de un CHECK de SQL (`002-procesos.up.sql`).
- Los pasos son lineales y todos los roles se derivan como `unidad` (`interpretar.js:226`).

**Bugs y riesgos:**
- **El versionado de paquetes no actualiza nada.** Se guarda solo la versión mayor y la carga usa `on conflict do nothing` (`paquetes.js:19,74,79`).
- **La detección del rubro es frágil** (`paquetes.js:37-41`). Gana el primer paquete con una señal que sea subcadena del texto, sin puntaje. Señales amplias como «oficina» o «maquina» bastan.
- **El tipo `FP` se fuerza** aunque la organización no lo tenga (`repositorio.js:111-112`, `interpretar.js:239`).
- **La búsqueda recorre `modelo::text` sin índice** (`repositorio.js:168-174`).
- **La IA tiene tres fallas:**
  - trunca el texto a 24.000 caracteres sin avisar (`ia.js:440`);
  - no valida el rubro contra los paquetes (`ia.js:445-451`);
  - elimina duplicados por cita y puede borrar pasos repetidos legítimos (`ia.js:405`).
- **Sin licencia, se habilitan todos los paquetes** (`paquetes.js:46`), y al reducir rubros se borran los activos.
- **Faltan tipos en `TITULOS`:** NORM, ACTA y FP no están (`exportar.js:12-13`).
- **Cada petición ejecuta `ensureMultirubro` y `to_regclass`** (`api/multirubro.js:13-15`).

**Mejoras:**

| Mejora | Prioridad | Esfuerzo |
|---|---|---|
| Versionado real de paquetes, con diff, actualización e historial por organización | Alta | M |
| `reglaRubro` con puntaje, umbral y respuesta «no sé» | Alta | S |
| Mover sinónimos, regex de metadatos, unidades, `binario` y `nombreFijo` a los paquetes o a un diccionario por idioma | Alta | M |
| Sacar CPAT y OAE del núcleo y llevarlos al paquete municipal; idioma y zona horaria por organización en `exportar.js` | Alta | S |
| Colección `productos` en lugar de `quesos`, con migración | Media | M |
| Búsqueda con `tsvector` | Media | M |
| Prompts por idioma; avisar el truncado | Media | S |
| Roles reales (persona, sistema, externo), periodicidad, SLA y versión de esquema en `modelo.js` | Media | M |
| Cursor en lugar de OFFSET en el respaldo; validar con Zod al restaurar | Baja | S |

**Qué agregar:**
- **Rubros faltantes:** educación, construcción, minería, agro, hotelería, retail, banca, energía, TI, ONG y seguridad.
- **Herencia y composición de paquetes**, con un campo `extiende: ["generico"]`. Además, que un proceso pueda tener varios rubros: hoy es un solo valor, aunque la organización ya guarda un arreglo.
- **Campos personalizados declarados** (tipo, etiqueta, obligatoriedad, validación) en lugar del `metadatos_rubro` libre.
- **Normativa como objetos** `{pais, norma, vigencia, url}`.
- **Registro y marketplace de paquetes**, con checksum y estado borrador o publicado.
- **Editor visual de paquetes**, para no editar JSON a mano.

### 3.2 Backend de plataforma (`api/_lib.js`, `auth.js`, `db.js`, `blob.js`, `audit.js`, `supersuite/`)

**Funcionamiento:**
- API de documentos `col/id` con control documental, concurrencia optimista y sincronización incremental `?since=`.
- Autenticación con scrypt, activación por enlace y bloqueo por usuario, IP y cuenta.
- Archivos de hasta 4 MB, cuyo tipo se valida por los primeros bytes.
- Auditoría.
- Órdenes firmadas desde la Supersuite como única vía de alta.

**Frenos para ser universal:**
- **Cupo de 3 accesos por defecto.** Es el máximo global de la variable `KAIROTH_MAX_ACCESOS` (`api/_lib.js:18-19`). Las órdenes de alta y de cambio de plan rechazan un número mayor (`ordenes.js:69-70,127-129`).
- **Nombres de usuario únicos en toda la instalación** (índice `users_name_lower`, `api/_lib.js:124`). Una persona no puede estar en dos organizaciones, y nombres comunes ya pueden estar tomados.
- **Roles fijos**: `validador` no tiene permisos propios (`api/_lib.js:15,225-229`).
- **Colecciones fijas**, entre ellas `quesos` y `maquinas` (`api/db.js:17`).
- **Datos de Chile**: el campo `rut` (`api/_lib.js:44`) y `api/_legado.js`, con los datos de ALSUR.

**Riesgos:**
- **Sin RLS.** El aislamiento depende de que cada consulta incluya `emp` (lo reconoce `docs/AUDITORIA_TECNICA.md:70`).
- **Sin límite de peticiones** en las rutas autenticadas: subidas, escrituras, presencia.
- **`ip()` toma el primer valor de `X-Forwarded-For`** (`api/_lib.js:290`). Puede debilitar los topes por IP. No se probó.
- **Carga inicial sin paginar** (`api/db.js:51`). Los borrados se deducen de `audit` (`db.js:53`), así que esa tabla no se puede purgar.
- **El estado de archivos concatena todo el JSON de la empresa** con `string_agg` y busca con `strpos` (`blob.js:83-85,103-105`).
- **Archivos en `bytea`** sin cuota por empresa y con `Cache-Control: no-store` (`blob.js:83`).
- **`opcionales()` traga los errores.** Si falla la creación de `auth_fail`, el bloqueo contra fuerza bruta deja de funcionar sin aviso (`auth.js:6-10`).
- **Tres mecanismos de migración** y DDL en cada arranque en frío.
- **Sin rotación de `AUTH_SECRET`.**
- **El borrado de usuario no es transaccional** (`auth.js:166-167`).

**Mejoras:**

| Mejora | Prioridad | Esfuerzo |
|---|---|---|
| RLS por `emp` con `set_config('app.emp')` en cada transacción | Alta | L |
| Cupo por plan, guardado en la empresa o la licencia, en lugar del techo global | Alta | S |
| Tabla `membresias` usuario-empresa, inicio de sesión por correo y selector de organización | Alta | L |
| Límite de peticiones por IP, usuario y empresa | Alta | M |
| Roles configurables con permisos atómicos (`doc.aprobar`, `usuarios.admin`…) y plantillas por paquete | Alta | L |
| Sincronización paginada; borrados en una tabla `tombstones` con TTL | Alta | M |
| Zona horaria, país e identificador fiscal genérico por empresa | Media | S |
| Archivos en Vercel Blob o S3 con URL firmada, cuota y tabla `blob_refs` | Media | M |
| Un solo sistema de migraciones, ejecutado al desplegar | Media | M |
| Retención de la auditoría y exportación | Media | M |

**Qué agregar:**
- Sedes y unidades jerárquicas, con alcance de datos por unidad.
- SSO (OIDC o SAML), SCIM y MFA.
- API pública con claves por organización y webhooks salientes. Se puede reutilizar el patrón HMAC de `ordenes.js`.
- Cuotas de almacenamiento, IA y sedes.
- Exportación portable completa.
- Derecho al olvido y residencia de datos.
- Observabilidad: métricas, trazas y Sentry.

### 3.3 Documentos y control documental (`public/app.js`, `secciones.js`, `evaluacion.js`, `control.js`, `pro.js`…)

**Funcionamiento:**
- 24 secciones por defecto.
- Un motor de requisitos común entre navegador y servidor (`evaluacion.js` y `api/db.js:202-206`).
- Flujo Borrador → En revisión → Aprobado → Obsoleto.
- Versiones con comparación por sección.
- Lista maestra y revisión periódica.
- PDF por impresión del navegador, Word OOXML, ficha de estación y modo capacitación.

**Supuestos de planta de alimentos:**
- **Valores por defecto de planta:** el área por defecto es «Producción» y en los documentos se imprime «Planta o área» (`app.js:10,14`; `pro.js:77,180,428`).
- **Lógica HACCP obligatoria:** los símbolos PCC/HACCP (`app.js:37-39`) y las reglas `pcc_*` bloquean la aprobación (`evaluacion.js:97-100`). También vienen fijas la tabla `epp` y la regla de bloqueo/LOTO `SEGBAD` (`evaluacion.js:26,41`).
- **Secciones y tipos de planta:** las secciones de EPP y de limpieza y sanitización (`secciones.js:15-23`). Además, los tipos `DEF_TIPOS` son POEV, POE, MAQ, FT, CHK y LYM (`app.js:18`).
- **Eje lácteo y ejemplos:** el eje queso/producto con formato, vida útil y envase (`app.js:46-56`), y ejemplos como «Cargar la leche» (`crear.js:64,111`; `pasoapaso.js:7-16`).
- **Límites fijos** para todos los rubros, como 12 pasos o 15 palabras (`app.js:14`).

**Bugs y riesgos:**
- **Firmantes en texto libre:** no quedan ligados a la persona que inicia sesión (`app.js:1168-1169`).
- **Fecha de aprobación editable** (`app.js:1169`).
- **Revisión periódica solo informativa:** un documento vencido sigue figurando como «Aprobado».
- **`app.js` ilegible:** 198 KB en 1.528 líneas, 78 de ellas de más de 400 caracteres.
- **Permisos duplicados** entre cliente y servidor (`control-multirubro.js:3-9` y `lib/multirubro/control.js:5-13`).
- **Historial truncado a 100 entradas y diff de JSON ilegible** en multirubro.
- **PDF sin control:** depende de la impresión del navegador, sin PDF/A ni etiquetado.

**Mejoras:**

| Mejora | Prioridad | Esfuerzo |
|---|---|---|
| Políticas de requisitos por tipo y rubro; apagar PCC, EPP y SEGBAD cuando no apliquen | Alta | S/M |
| Lista maestra y vencimientos que incluyan `mr_procesos` | Alta | M |
| Revisión periódica con efectos: estado «Vencido», tarea, aviso y responsable | Alta | M |
| Firma ligada al usuario y fecha fijada por el servidor; segregación de funciones | Alta | S |
| Un solo motor de estados y permisos, compartido | Alta | L |
| Textos y ejemplos desde el paquete de rubro | Alta | M |
| PDF generado en el servidor, accesible y con la marca de la organización | Media | L |
| Diff legible y paginado en multirubro; detección de duplicados en `mr_procesos` | Media | M |

**Qué agregar:**
- **Tipos documentales completos**, cada uno con estructura, política, prefijo y flujo propios: política, instructivo, protocolo clínico, ordenanza, checklist, formulario y registro.
- **Flujos de aprobación de N niveles**, con quórum y delegación.
- **Lectura confirmada y matriz de distribución** (ISO 9001 7.5.3), reutilizando el modo capacitación con QR.
- **Catálogo de normas** (ISO 9001, 14001, 45001 y 27001, más normas sectoriales) y mapa de cobertura.
- **Documentos externos** con vigencia propia.
- **Clasificación de cambios** (menor o mayor), con la recapacitación que derive de ellos.
- **Multi-idioma.**

### 3.4 Procesos, diagramas y salidas (`procesos.js`, `flujos.js`, `salidas-*.js`, `revision-procesos.js`, `medicion.js`)

**Funcionamiento:**
- Levantamiento de etapas con SIPOC.
- Motor SVG propio y exportación BPMN 2.0 en el mundo histórico.
- Editor bpmn-js con carriles, Mermaid, SIPOC y RACI en el mundo multirubro.
- PDF y DOCX generados en el servidor.

**Supuestos y límites:**
- **Mapa lineal de planta.** Tiene una sola entrada y una sola salida, «Producto final» (`flujos.js:286-297`). Los procesos de apoyo se fijan por código `['CAL','LIM','NUE']` (`flujos.js:145`). Existe un `quesoModel` (`flujos.js:311-321`).
- **Código fijo del rubro municipal:** `c.rubro==='municipal'` y `'ADQ'` (`revision-procesos.js:86,97,250`).
- **Jerarquía de un solo nivel.** Un `subproceso` es una caja vacía, sin hijos (`salidas-modelo.js:9`).
- **Responsable en texto libre.** Escrito de dos formas distintas, genera dos carriles (`salidas-modelo.js:32`).
- **Tiempos solo en minutos en el histórico.** Los temporizadores salen sin duración.
- **Sin compuertas paralelas ni inclusivas**: se degradan a exclusivas.
- **`medicion.js` mide el uso de la app**, no el desempeño de los procesos.

**Bugs:**
- **La importación BPMN destruye datos sin avisar** (`salidas-procesos.js:100-125`). Pierde los hijos de subprocesos, los eventos de frontera y de mensaje, las piscinas adicionales y las duraciones.
- **Layout por índice, no por grafo** (`salidas-modelo.js:41,59`). Las flechas de retorno se superponen y los carriles tienen alto fijo.
- **El RACI siempre asigna la A al dueño**, y la C y la I quedan pendientes (`salidas-modelo.js:85`).
- **PDF y Word sin el diagrama.** Las fotos en Word se deforman (`exportar.js:82-84`). La fuente Helvetica no cubre Unicode completo.
- **Un error de descarga llega como JSON dentro del archivo** (`salidas-procesos.js:42`).
- **`move()` y `renameRefs` sin transacción** (`procesos.js:137-164`).

**Mejoras:**

| Mejora | Prioridad | Esfuerzo |
|---|---|---|
| Pruebas de ida y vuelta BPMN y aviso de lo que se pierde al importar; guardar el XML original | Alta | M |
| Layout por capas (reutilizar `layout()` de `flujos.js`) y carriles normalizados con catálogo de roles | Alta | M |
| Sacar del código `ADQ`, `municipal`, `CAL/LIM/NUE`, `es-CL` y CPAT/OAE | Alta | S/M |
| Modelo único de proceso; migrar etapas y actividades | Alta | L |
| Diagrama, SIPOC y RACI como tablas en PDF y Word | Media | M |
| Editor de `metadatos_rubro` con campos reales en lugar de JSON crudo (`revision-procesos.js:141`) | Media | M |

**Qué agregar:**
- **Jerarquía de procesos** (macroproceso → proceso → subproceso → procedimiento), con un mapa de procesos estratégicos, operativos y de apoyo, y una cadena de valor.
- **Carriles, piscinas y mensajes** entre actores.
- **KPI por proceso**: fórmula, meta, frecuencia y registro de valores.
- **Matriz de riesgos y controles** (probabilidad, impacto y tratamiento), sobre los campos `controles` y `riesgos` que ya existen.
- **Análisis lean o VSM**: valor agregado o no, tiempo de espera frente a tiempo de trabajo.
- **Simulación básica.**
- **Importación BPMN completa** desde Bizagi o Camunda, con validación contra el esquema.
- **Versionado de diagramas con diff.**

### 3.5 Supervisión, equipo, revisiones, práctica y asistencia

**Funcionamiento:**
- Supervisión 1 a 1 entre un autor y un supervisor, con rondas, observaciones tipificadas, chat, tareas y ficha pública por QR.
- Evaluaciones de desempeño.
- Registro de capacitación.
- Tablero kanban y «Mi trabajo».
- Extracción de parámetros desde las fuentes.

**Supuestos:**
- **La «práctica» revisa documentos, no evalúa personas en terreno** (`api/_supervision.js:7`). Un tutor con 8 estudiantes necesita 8 cuentas.
- **Roles y criterios fijos** (`public/supervision.js:14-17`).
- **Sin turnos ni cargos.**
- **Magnitudes y EPP de planta** (`asistencia.js:13-35`).
- **La capacitación solo acepta documentos `poev/`** y excluye los `mr/` (`api/equipo.js:100`).

**Bugs y riesgos:**
- **Las evaluaciones se guardan por nombre, no por id** (`api/equipo.js:89`): quien cambia de nombre pierde su historial.
- **Privacidad de las evaluaciones:** cualquier administrador las ve, el borrado es físico y no queda registro de quién las consultó.
- **El QR público no vence**, no tiene límite de peticiones ni contador, y no se revoca cuando el documento queda obsoleto (`api/supervision.js:41-48`).
- **El chat es un `jsonb` que crece sin límite** (`api/supervision.js:319-322`).
- **`setInterval` sin limpieza** (`practica.js:284`).
- **Copias locales sin cifrar durante 14 días** (`continuidad.js:65`).
- **`quiet()` oculta errores** (`api/equipo.js:15`).

**Mejoras:**

| Mejora | Prioridad | Esfuerzo |
|---|---|---|
| Evaluaciones por `usr_id`, con migración del historial | Alta | M |
| Criterios y escalas configurables; un permiso propio de evaluador y registro de lecturas | Alta | M |
| Zona horaria por empresa | Alta | S |
| Capacitación que acepte `mr/`, en una tabla propia | Alta | M |
| QR con caducidad, límite de peticiones, contador y revocación automática | Alta | S/M |
| Cohortes: varios autores y varios supervisores | Media | L |
| Chat paginado | Media | M |

**Qué agregar:**
- **Cargos y matriz de competencias.**
- **Plan de capacitación con vencimientos**, y recapacitación automática al aprobar una versión nueva (la versión ya se registra).
- **Evaluaciones configurables**: quiz, observación y checklist.
- **Confirmación de lectura**, con una tabla `lecturas(usr_id, codigo, version, fecha)`.
- **Turnos.**
- **Roles renombrables por rubro**: tutor clínico, inspector, jefe de bodega.
- **Notificaciones** por correo, push o WhatsApp.
- **Reportes exportables.**
- **Supervisión en terreno** con checklist, foto y geolocalización.

### 3.6 Operación en terreno, máquinas y captura (`maquinas.js`, `cruce.js`, `terreno.js`, `capturar.js`, `operacion.js`, `extra.js`)

**Funcionamiento:**
- Ficha de máquina en 4 pestañas: manuales, observación, comparación y manual final.
- Lógica de cruce pura y bien diseñada (`cruce.js`), con temas y tipos de observación casi genéricos.
- Notas de terreno con cola sin conexión.
- Ficha pública de operación.
- «Subir y armar» con un motor de borradores sin IA.

**Supuestos:**
- **Modelo de máquina plano** (`maquinas.js:66,500`): no tiene tipo, código de inventario, estado, criticidad, responsable, geolocalización ni jerarquía.
- **Parámetros y unidades lácteas** (`extra.js:203-206`): salmuera, cuajo, fermento, grados Baumé (°Bé).
- **Regex de maquinaria** (`cruce.js:245-257`).
- **Anexos fijos** en «Sección 13» y «Sección 10» (`extra.js:268,273`).
- **Los paquetes de rubro no incluyen** tipos de activo, temas, unidades ni vocabulario de captura.

**Bugs graves:**
- **Las observaciones se pierden cuando dos personas anotan a la vez.** Cada guardado reemplaza el arreglo `obs` completo sin enviar `base`, así que la última escritura pisa a las demás (`maquinas.js:165-173,396,422,520`). Verificado.
- **El código F-nnn se calcula en el navegador** (`maquinas.js:266`) y puede repetirse.
- **El documento de cada máquina crece sin límite** hasta el tope de 1,5 MB (`api/db.js:19`).
- **Máquinas sin modo sin conexión**, y las fotos nunca se encolan.
- **`operacion.js` no tiene caché**: un operario sin señal ve «Ficha no disponible».

**Otros problemas:**
- **Sin OCR:** las imágenes devuelven 0 bloques (`lectura.js:196`).
- **Límites de PDF distintos y sin aviso:** 60 páginas en el navegador y 100 en el servidor.
- **Lógica duplicada:** dos reconocedores de unidades y tres implementaciones de subida de archivos.
- **Se pierden los datos EXIF y GPS** al reducir las fotos.
- **`Permissions-Policy` bloquea geolocalización y micrófono.**

**Mejoras:**

| Mejora | Prioridad | Esfuerzo |
|---|---|---|
| Guardar las observaciones como mapa por clave o colección propia; código asignado por el servidor | Alta | M |
| Cola sin conexión para observaciones, fotos y subidas | Alta | M/L |
| Caché de la ficha de operación en el service worker | Alta | S |
| Vocabulario, temas, unidades y tipos de observación desde el paquete de rubro | Alta | M |
| OCR en el servidor | Media | L |
| Unificar subida y reconocimiento de unidades; conservar EXIF y GPS; miniaturas | Media | M |

**Qué agregar:**
- **Catálogo de activos genérico**: equipo médico, vehículo, software, puesto de atención, bodega o maquinaria de faena, con campos por rubro, jerarquía y ciclo de vida.
- **Mantenimiento preventivo y calibraciones** con alertas.
- **Ejecución de checklists**: el tipo CHK existe, pero no se puede ejecutar.
- **Bitácoras de operación** como registros separados del activo.
- **Geolocalización.**
- **QR o código de barras por activo.**
- **OCR y voz.**
- **Importación y exportación CSV, y API** para conectar con CMMS o ERP.

### 3.7 Interfaz, navegación, PWA y modo sin conexión (`index.html`, `navegacion.js`, `inicio.js`, `shim.js`, `sw.js`, `buscar.js`, `ajustes.js`)

**Terminología:**
- Recuento: planta 141, queso 121, máquina 103, lote 20, sala 13, quesería 9 y turno 6.
- Aparece en el menú («Planta», «Máquinas», `navegacion.js:108,116`), en la búsqueda, en el inicio de sesión (`marca/planta.svg`) y en los ajustes («Vocabulario de planta»).
- La demo es «Quesería de Ejemplo» (`shim.js:491`) y la semilla solo crea empresas lácteas (`scripts/semilla.js:112,125`).

**Riesgos:**
- **Service worker frágil** (`sw.js`). `cache.addAll` falla entero si falla un solo archivo de los 55, la lista es manual y la versión `kairoth-v33` se sube a mano.
- **Todo pasa por la red primero**, archivo por archivo.
- **Sin cola de escritura sin conexión.**
- **Conflictos sin comparación ni fusión** (`shim.js:447`).
- **Usuario completo guardado en `localStorage`** (`shim.js:500`).
- **Carga pesada:** 37 scripts síncronos, cerca de 1 MB sin minificar, y `jszip` se carga siempre.
- **CSP con `'unsafe-inline'`** (`vercel.json:15`), forzado por 251 atributos `style=` en línea.

**Mejoras:**

| Mejora | Prioridad | Esfuerzo |
|---|---|---|
| Módulo `vocab.js` con `T(clave)` y un diccionario por organización y rubro (unas 250-300 cadenas); dejar intactas las claves de la base de datos | Alta | L |
| Menú armado según la configuración del rubro | Alta | M |
| Demos y semillas por rubro (clínica, municipio, logística, construcción, educación) | Alta | M |
| `defer`, bundle y minificado; `jszip` bajo demanda | Alta | M |
| `SHELL` y versión del service worker generados en el build; instalación tolerante a fallos | Alta | S |
| Cola de escrituras sin conexión y diálogo de conflicto con diferencias | Alta | L |
| Marca por organización (logo, colores, manifest dinámico) | Alta | M |
| Quitar los estilos en línea para cerrar la CSP; contraste | Media | M |

**Qué agregar:**
- Un asistente de inicio por rubro. Hoy activar un rubro está escondido en `#multirubro`.
- Interruptor de modo oscuro (ya existe `data-theme`).
- Multi-idioma: es, en y pt.
- Tablero de inicio por widgets.
- Notificaciones push con VAPID.
- Hoja de atajos.
- Búsqueda con sinónimos por rubro y luego semántica.
- Papelera con restauración.

### 3.8 Calidad, pruebas, CI y arquitectura global

**Estado:** 193 pruebas en verde y 0 vulnerabilidades. El CI tiene pruebas unitarias, auditoría y E2E, y además verifica el despliegue en Vercel.

**Brechas:**
- **No hay prueba de contrato de paquetes.** El esquema Zod valida la forma, pero no que `obligatorias ⊆ secciones`, que los códigos sean únicos ni que las señales no colisionen entre rubros.
- **La única iteración sobre los 7 rubros** es `test/multirubro.test.js:193-199`, y solo comprueba la clasificación.
- **Hay un solo fixture**, `test/fixtures/daf.js`, del caso municipal.
- **Módulos sin prueba directa:** `ia.js`, `exportar.js`, `respaldo.js`, `lectura.js` y `control.js` de `lib/multirubro`, además de `api/blob.js`, `equipo.js` y `auth.js`.
- **Herramientas ausentes:** no hay lint, typecheck, medición de cobertura ni Dependabot.
- **Frontend acoplado:** funciona con variables globales, depende del orden de carga y no tiene módulos. `app.js:161` resuelve las rutas por prefijo de cadena.
- **Sin piloto con usuarios reales** (`docs/AVANCE.md`).

**Mejoras:**

| Mejora | Prioridad | Esfuerzo |
|---|---|---|
| Prueba de contrato de cada `paquetes/*.json` | Alta | S |
| Matriz por rubro: crear empresa → importar → revisar → aprobar → exportar → respaldar, para los 7 paquetes | Alta | M |
| Un fixture por rubro; `npm run dev -- --multirubro=<rubro>` | Alta | M |
| Pruebas de los módulos sin cobertura; `--experimental-test-coverage` con umbral en CI | Alta | M |
| ESLint, `// @ts-check` y `jsconfig` con `checkJs`: primero `lib/` y `api/`, después `public/` | Media | M |
| ES modules o esbuild; partir `app.js` y `shim.js`; tabla de rutas declarativa | Media | L |
| Fecha de retiro del mundo histórico (`quesos`, `poev`, `_legado.js`) | Media | M |
| E2E por shards; Dependabot; comprobar que la versión del service worker sube cuando cambia `SHELL` | Media | S |

---

## 4. Módulos nuevos que se proponen para un sistema universal

| Módulo nuevo | Para qué | Base existente que se reutiliza |
|---|---|---|
| **Vocabulario e i18n** | Etiquetas por rubro y organización; es, en y pt | Sección «Vocabulario» de `ajustes.js:84`; paquetes |
| **Estructura organizativa** | Sedes, unidades, cargos y jerarquía | Campo `planta` en la configuración; `mr_organizaciones` |
| **Roles y permisos configurables** | Permisos atómicos y plantillas por rubro | `canWrite`, `canApprove` y `isAdmin` en `_lib.js` |
| **Flujos de aprobación configurables** | N niveles, quórum, delegación y segregación de funciones | `lib/multirubro/control.js` |
| **Competencias y capacitación** | Matriz por cargo, vencimientos, quiz y lectura confirmada | `api/equipo.js:95-117`; modo capacitación de `pro.js` |
| **Activos** | Catálogo genérico, mantenimiento, calibraciones y QR | `maquinas.js` y `cruce.js` |
| **Registros y checklists en terreno** | Ejecución con evidencia, firma y geolocalización | Tipo CHK; cola de `terreno.js` |
| **Riesgos y controles** | Matriz con probabilidad, impacto y tratamiento | Campos `riesgos` y `controles` del modelo |
| **Indicadores de proceso (KPI)** | Fórmula, meta, frecuencia y registro de valores | `medicion.js`; `plazo` por paso |
| **Normas y cumplimiento** | Catálogo ISO y sectorial, con mapa de cobertura | `referencias` en los paquetes |
| **Notificaciones** | Correo, push o WhatsApp para plazos, devoluciones y vencimientos | Bandeja de `terreno.js:207-224` |
| **Integraciones** | API pública, webhooks y CSV | Patrón HMAC de `supersuite/ordenes.js` |

---

## 5. Hoja de ruta sugerida

**Fase 0. Riesgos de pérdida de datos y seguridad (1-2 semanas)**
1. Observaciones de máquinas sin sobrescritura, con código asignado por el servidor (3.6).
2. Aviso y conservación del original al importar BPMN (3.4).
3. Firma ligada al usuario, fecha del servidor y segregación de funciones (T5).
4. Evaluaciones por `usr_id` (3.5).
5. QR público con caducidad y revocación (3.5).
6. Límite de peticiones e `ip()` confiable (3.2).
7. Que un error de `auth_fail` no desactive el bloqueo en silencio (3.2).

> **Estado: Fase 0 implementada** (pruebas en `test/fase0.test.js` y `test-e2e/fase0.test.js`).
> 1. Las fichas de máquina se guardan con la versión abierta (`base`) y el servidor comprueba y escribe en una sola sentencia; ante un 409 la app relee la ficha y vuelve a aplicar solo el cambio (agregar, mover, editar, borrar), sin pisar lo de otra persona. Los códigos de fuente se crean con `base: 0` (nunca reemplazan).
> 2. Importar un BPMN avisa qué se pierde (otros pools, subprocesos, compuertas paralelas o inclusivas, eventos con definición, datos y notas), importa solo el proceso principal y guarda el XML original; se exporta tal cual mientras los pasos no cambien.
> 3. La fecha de aprobación indicada a mano no puede ser futura. Opción **Separar funciones** (Configuración → General): quien elaboró o envió a revisión no aprueba (POEV) y, en multirubro, quien elaboró no valida ni aprueba y quien validó no aprueba. Lo exige el servidor.
> 4. Las evaluaciones y capacitaciones guardan `usr_id`; las anteriores se completan por nombre al iniciar.
> 5. La ficha pública por QR responde 410 cuando vence (vencimiento opcional de 30 días a 1 año) o cuando la versión publicada deja de regir (versión nueva aprobada, procedimiento obsoleto o retirado), y cuenta las lecturas (se ven junto al QR).
> 6. `ip()` usa la dirección que escribe Vercel (no la que manda el navegador) y, fuera de Vercel, la que agregó el proxy más cercano. Tope de peticiones (`L.frenar`) para subidas (300 cada 10 min por persona; la restauración de respaldos no cuenta) y para la ficha pública (1200 cada 10 min por red).
> 7. Si no se pueden consultar o anotar los intentos fallidos, el ingreso responde 503 en vez de dejar probar claves sin tope.

**Fase 1. Desacoplar de lácteos y de Chile (3-4 semanas)**
1. Zona horaria, país, idioma e identificador fiscal por organización (T4).
2. Claves internas en lugar de textos como valor (`origen`, estados) (T3).
3. `vocab.js` y vocabulario por paquete; menú según el rubro (3.7).
4. Políticas de requisitos por tipo y rubro (PCC, EPP y SEGBAD opcionales) (3.3).
5. Sacar del código CPAT/OAE, `ADQ`, `municipal`, `CAL/LIM/NUE` y las regex lácteas, y llevarlos a los paquetes (3.1, 3.4, 3.6).
6. Prueba de contrato de paquetes, fixtures y matriz E2E por rubro, y demos por rubro (3.8).

> **Estado: Fase 1 implementada** (pruebas en `test/fase1.test.js`, `test/paquetes.test.js` y `test-e2e/rubros.test.js`).
> 1. `public/region.js` (navegador y servidor): país, zona horaria, idioma e identificador fiscal por organización (Configuración → Empresa). «Hoy», la fecha de aprobación, los vencimientos, la actividad del equipo, los PDF/Word y las fechas en pantalla usan la zona y el idioma de la organización. Sin datos, Chile, como antes.
> 2. El origen de un dato se guarda como clave (`autorizado` / `observado`) y se muestra con la palabra del rubro; los textos antiguos («Autorizado», «Observado en planta») se leen igual, sin migración. **Pendiente:** los estados del documento (Borrador, En revisión, Aprobado…) siguen guardados como texto: son un conjunto cerrado que no depende del rubro, y pasarlos a claves requiere migrar los documentos; queda para cuando haya otro idioma.
> 3. `public/vocab.js` y `T()`: las palabras que ve la gente (planta, máquinas, operador, productos, ejemplos de los formularios…) salen del paquete del rubro (`config/rubro`, que se escribe al instalar el primer paquete) y la organización puede cambiarlas en Configuración → Rubro y vocabulario. El rubro también oculta entradas del menú (servicios no muestra «Equipos»).
> 4. Política de requisitos por rubro (`politica: {pcc, epp, segbad}`): sin PCC exigido, un ★ sin criterio pasa a sugerencia; sin EPP exigido, esa sección es opcional; la alerta de anular dispositivos de seguridad se puede apagar. La app y el servidor aplican la misma política al aprobar. Sin rubro, se exige todo, como antes.
> 5. CPAT/OAE y las demás etiquetas de metadatos se reconocen y se imprimen desde `metadatos` del paquete; las etapas de apoyo (`tipo: "apoyo"`) y las etapas sugeridas al importar (`claves`, antes «ADQ» para municipios) viven en el paquete; las magnitudes y unidades técnicas (salmuera, cuajo, °Bé; glucosa y mg/dl en el clínico…) están en `terminos`. Para las organizaciones sin rubro (anteriores a esta fase) se conservan los valores de quesería.
> 6. Contrato de paquetes (claves de vocabulario válidas, obligatorias dentro de las secciones, etiqueta para cada sección, códigos únicos, señales sin colisión, expresiones válidas), un documento ficticio por rubro en `test/fixtures/rubros` que recorre importación → rubro → metadatos → exportación, una matriz en el navegador con una organización por rubro y `npm run dev -- --rubros` para tener esas demos en local (usuario `<rubro>.admin`).

**Fase 2. Plataforma para organizaciones de cualquier tamaño (4-6 semanas)**
1. Cupo por plan y membresías usuario-empresa con inicio de sesión por correo (3.2).
2. Roles y permisos configurables; sedes y unidades (T6, T7).
3. RLS; sincronización paginada con tombstones; archivos fuera de Postgres (3.2).
4. Versionado real de paquetes y `reglaRubro` con puntaje (3.1).

> **Estado: Fase 2 implementada** (pruebas en `test/fase2.test.js`, `test-e2e/membresias.test.js` y `test-e2e/organizacion.test.js`).
> 1. **Cupo por plan:** los planes básico (3 accesos), equipo (25), organización (250) y corporativo (5000) fijan el techo de accesos de cada organización (`empresas.plan`); el servidor lo hace cumplir al crear usuarios, al invitar y al unirse. Sin plan, el techo de siempre (`KAIROTH_MAX_ACCESOS`).
> 2. **Membresías e inicio por correo:** una persona tiene una sola cuenta (con usuario o correo para entrar) y puede pertenecer a varias organizaciones con un rol distinto en cada una. Las invitaciones son enlaces de un solo uso (`/#unirse=…`, 7 días); en Mi cuenta se cambia de organización o se sale de una.
> 3. **Permisos, perfiles, sedes y unidades:** ocho permisos atómicos (`public/permisos.js`); cada rol base conserva los permisos de antes y la organización puede crear perfiles que **quitan** permisos a un rol, sin dar más. Sedes y unidades en árbol (Configuración → Sedes, unidades y perfiles); una persona asignada a una unidad ve y edita solo los POE, máquinas y fuentes de su rama, más los que no tienen unidad. Los paquetes traen perfiles de ejemplo.
> 4. **RLS y sincronización:** política `kairoth_emp` con `FORCE` en `docs`, `blobs`, `tombstones`, `unidades` y `perfiles`; la sincronización completa va por páginas (`n`, `pag`, `sig`) y las bajas se informan con tombstones (60 días; si el cliente está más atrasado, recarga entera).
> 5. **Archivos fuera de Postgres:** con las variables `KAIROTH_S3_*`, los archivos nuevos van a un almacenamiento compatible con S3 (firma SigV4 propia, sin dependencias) y `npm run mover:archivos` lleva los existentes. Sin esas variables, todo sigue en `blobs.data`.
> 6. **Paquetes:** `reglaRubro` suma las señales por palabra y elige el rubro con más puntaje (con un empate, la persona elige). Al subir la versión de un paquete, cada organización recibe los códigos, tipos, vocabulario y términos nuevos, y conserva sus palabras, su política y su menú; el historial queda en `mr_paquetes_historial`.
>
> **Límites conocidos:**
> - El alcance por unidad aplica a la sincronización y a la escritura de documentos; la auditoría, las revisiones y la supervisión siguen mostrando toda la organización.
> - En la sincronización incremental, un documento que sale del alcance llega como baja, con su código.
> - La RLS es una segunda barrera en el camino de `api/db.js`: sin `kairoth.emp` fijado, la política deja pasar todo (las demás rutas filtran por `emp` en la consulta, como antes).
> - Borrar la cuenta principal de una persona borra también sus membresías en otras organizaciones.
> - Las invitaciones son enlaces que el administrador comparte; la app no envía correos y no verifica que el correo sea de quien lo registra.

**Fase 3. Un solo modelo (6-8 semanas)**
1. Unificar el modelo histórico y el multirubro: un motor de estados, un BPMN, una lista maestra y un historial (T1).
2. Migrar `quesos` a `productos` y retirar `_legado.js`.
3. Dividir `app.js` y `shim.js` en módulos, con lint y typecheck.

> **Estado: Fase 3 implementada** (pruebas en `test/fase3.test.js` y en los recorridos `test-e2e/multirubro.test.js` y `test-e2e/recorrido.test.js`).
> 1. **Un motor de estados** (`public/estados.js`): el documento y el proceso son dos flujos del mismo motor, con las mismas reglas de permisos, firmas, versión nueva y funciones separadas. El proceso tiene además «En validación» y el permiso nuevo `doc.validar` (rol validador y aprobadores). El servidor (`api/db.js`, `lib/multirubro/control.js`) y la app usan el mismo módulo.
> 2. **Un escritor BPMN** (`public/bpmn.js`) para los diagramas de documentos y de procesos, y **conversión** entre los dos modelos (`public/conversion.js`): cualquier proceso se pasa a un borrador de documento desde su ficha («Pasar a documento editable»).
> 3. **Una lista maestra y un historial:** la lista maestra muestra documentos y procesos importados juntos; los cambios de estado de un proceso quedan en la misma auditoría, y `GET /api/audit?estados=…` devuelve el historial de los dos con la misma forma (`lib/historial.js`).
> 4. **`productos` en lugar de `quesos`:** la base se migra una vez (colección, campos de documentos y fuentes, ficha de producto y procesos). `public/compat.js` traduce lo que todavía llegue con el nombre antiguo: versiones archivadas, respaldos anteriores y pestañas abiertas antes de actualizar, que siguen funcionando hasta recargar. `#quesos` lleva a `#productos`.
> 5. **Sin valores de una empresa en el código:** sale `api/_legado.js`; sus valores quedan en `scripts/legado-principal.js`, que se aplica a mano si alguna vez se restaura una base de una sola planta.
> 6. **Módulos, lint y tipos:** de `app.js` salen comparar versiones, exportar a Word y respaldo (`comparar.js`, `word.js`, `respaldo.js`); de `shim.js`, la copia local y las contraseñas (`copia-local.js`, `claves.js`). `npm run lint` (ESLint, todo el proyecto) y `npm run tipos` (TypeScript sobre JSDoc para `lib/` y `api/`) corren en CI.
>
> **Límites conocidos:**
> - La pantalla del documento sigue mostrando su propia lista de auditoría; el historial unificado está en la API y en la lista maestra.
> - Quedan dos diseños de diagrama (por pasos y por carriles), aunque los escribe un solo módulo.
> - La conversión es lineal: los pasos de un documento no tienen responsable propio, así que todos quedan con el primer responsable.
> - `app.js` (unas 1 360 líneas) y `shim.js` (unas 540) siguen siendo grandes: el editor y la sincronización están muy acoplados a su estado y no se separaron.
> - El chequeo de tipos cubre el servidor y los módulos que usa; el resto de `public/` solo pasa por el lint.
> - El registro de auditoría conserva el nombre `quesos` en los cambios anteriores a la migración; la auditoría los lee junto con los de `productos`.

**Fase 4. Funciones universales (continuo)**
- Competencias y capacitación con vencimientos.
- Activos y mantenimiento.
- Checklists y registros en terreno.
- KPI y riesgos.
- Jerarquía y mapa de procesos.
- Flujos de aprobación de N niveles.
- Notificaciones, SSO, API pública, OCR, multi-idioma, marketplace de paquetes y nuevos rubros.

> **Estado: Fase 4 implementada en su mayor parte** (pruebas en `test/fase4.test.js` y `test-e2e/fase4.test.js`).
> 1. **Competencias** (`public/competencias.js`): reglas de qué se exige por rol, perfil o unidad (autorización para operar o lectura confirmada), con vigencia en meses; matriz y vencimientos en Capacitación, y «Lo que se me exige» en Mi trabajo. La lectura la confirma la persona en la consulta del documento (`api/equipo.js`, acción `lectura`).
> 2. **Mantención** (`public/mantencion.js`): planes por equipo (preventiva, calibración, inspección…) con frecuencia, ejecuciones conformes o no conformes y agenda en `#mantencion`.
> 3. **Registros en terreno** (`public/registros.js`, `registros-ui.js`): cualquier documento vigente se ejecuta como lista de verificación; el servidor arma los ítems desde la versión vigente, calcula el resultado y firma (persona, rol y hora del servidor). Un registro firmado no se modifica. Cola sin conexión y ubicación opcional.
> 4. **Riesgos y KPI** (`public/riesgos.js`, `gestion.js`): matriz 5×5 con riesgo inherente y residual, revisión periódica y sugerencias desde los pasos con ⚠; indicadores manuales por periodo y automáticos (registros conformes, mantención al día, documentos vigentes, riesgos altos abiertos) con semáforo y tendencia.
> 5. **Mapa de procesos** (`public/mapa.js`, `mapa-ui.js`): macroprocesos estratégicos, operativos y de apoyo; etapas con proceso padre (hasta 3 niveles) y migas en la ficha.
> 6. **Aprobación por niveles** (`public/aprobaciones.js`, `aprobaciones-ui.js`): flujos por tipo y etapa, niveles con roles, perfiles o personas y quórum, y delegaciones con fechas. El visto bueno lo registra el servidor (`api/revision.js`, acción `visto`) y no deja aprobar sin todos los niveles.
> 7. **API pública** (`api/v1.js`): claves por organización (`#api-claves`; se guarda solo la huella SHA-256 y la clave se muestra una vez), de solo lectura: lista maestra, versión vigente de un documento, registros firmados, KPI y riesgos; 600 consultas cada 10 minutos por clave.
> 8. **Avisos** (`public/avisos.js`, `avisos-ui.js`): `#avisos` junta lo que le toca a cada persona (vencimientos, lecturas, vistos buenos, aprobaciones, mantención, riesgos, KPI y registros no conformes) con contador en el menú; notificación del navegador opcional, una vez por aviso.
> 9. **Idioma del menú** (`public/idioma.js`): inglés y portugués para el menú y los títulos principales, elegido en `#preferencias` (o el idioma de la organización).
>
> **Pendiente:**
> - **Notificaciones por correo o push en segundo plano:** requieren un proveedor de correo y claves VAPID en el servidor.
> - **SSO** (SAML/OIDC): requiere un proveedor de identidad por organización.
> - **OCR** de documentos escaneados: requiere un servicio externo o un motor en el navegador.
> - **Marketplace de paquetes** y **nuevos rubros** más allá de los cinco paquetes actuales.
> - **Traducción completa** de las pantallas y de los paquetes: hoy solo el menú y los títulos principales.

---

## 6. Límites de este análisis

- Cada analista leyó su área completa o por fragmentos. Algunos puntos se marcaron como no verificados en los informes de origen:
  - el posible spoofing de `X-Forwarded-For`;
  - la página en blanco del PDF;
  - la persistencia de una ficha QR obsoleta.
- Se verificaron directamente en el código el cupo de accesos, el índice global de nombres de usuario, la sobrescritura de observaciones en `maquinas.js` y `reglaRubro`.
- No se midió la cobertura de código ni el tamaño de las funciones desplegadas en Vercel, y no se probó nada en producción.
