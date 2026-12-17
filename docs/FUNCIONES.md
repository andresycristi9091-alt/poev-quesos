# Kairoth · Funciones

Detalle de lo que hace la plataforma, pantalla por pantalla. Para instalar y operar, ver el [README](../README.md); para habilitar empresas, [`IMPLEMENTACION.md`](IMPLEMENTACION.md) y [`SUPERSUITE.md`](SUPERSUITE.md).

## Navegación
Seis secciones: **Inicio**, **Procesos**, **Máquinas**, **Subir**, **Documentos** y **Más**, más **Supervisión** (quien aprueba o supervisa) o **Mi trabajo** (quien crea documentos), con un número cuando hay algo que atender. Arriba están **Buscar** (tecla `/` o Ctrl+K) y **Mi cuenta**. En el celular las secciones quedan en una barra inferior.

Una dirección que no existe muestra «No encontramos esta página» con enlaces a Inicio, Procesos y Documentos (antes mostraba Inicio sin avisar). «Saltar al contenido» lleva el foco al contenido sin cambiar de pantalla.

Cada pantalla abre con una frase de ayuda. Se ocultan o se vuelven a mostrar en *Mi cuenta → Preferencias*, junto con el tamaño del texto y el tema (automático, claro u oscuro). Estas preferencias se guardan en cada equipo.

## Inicio
- **Primeros pasos**: datos de la empresa, etapas y primer documento. El **último paso depende del estado real** del documento elegido y de los permisos: «Crear mi primer borrador», «Continuar el borrador y ver qué falta», «Revisar requisitos y enviar a revisión», «Consultar estado y responsable» (en revisión, sin permiso de aprobar), «Abrir la revisión de esta versión» (con permiso), «Corregir lo observado y volver a enviar» (devuelto con observaciones) y, tras la primera aprobación, «Ver documento vigente» y «Contraer la bienvenida». Se muestra por qué se eligió ese documento (criterio visible) y se puede elegir otro, separados en «Míos» y «Del equipo». Ningún atajo aprueba: la aprobación se hace dentro del documento, con firma.
- **Próxima acción** (arriba del mapa): la tarea concreta siguiente, con su botón. Ej.: «Continuar Recepción de leche e insumos · El paso 2 todavía no indica qué se hace · [Completar paso 2]». El botón abre el campo exacto; al guardar se vuelve a Inicio y la tarea se reemplaza por la siguiente.
- **Indicadores que llevan a su tarea**: «Documentos aprobados» y «En revisión» abren la lista filtrada; «Datos por validar» abre Pendientes agrupado por documento; «Pasos con foto» abre «Pasos sin foto». Sin pasos se lee «Aún no hay pasos registrados».
- **Estado documental** (aprobado, en revisión, borrador) separado del **avance de captura** (completo, en captura, sin iniciar). Ej.: «Los 9 borradores incluyen 7 sin iniciar». Un documento completo puede seguir en borrador.
- **Etapas del proceso**: filas ordenadas (lista compacta en el celular), etapas principales y de apoyo por separado, con nombre completo, estado del levantamiento, cantidad de documentos y dos enlaces: «Continuar levantamiento» (abre la etapa por su código) y «Ver documentos de la etapa» (lista filtrada). Sin desplazamiento horizontal, también con 25 etapas.
- **Etapas por verificar**: si un documento menciona una etapa que no está en Procesos, quien puede editar la ve marcada y puede revisarla: reasignar los documentos a otra etapa (con vista previa; el código del documento se conserva y queda registro) o crear la etapa. Nada se cambia solo. El lector la ve como «Otros documentos».
- **Qué falta hacer**: una fila por documento con el botón de su primera tarea; avance del levantamiento; revisiones periódicas y respaldo.

## Pendientes
- `#pendientes?tipo=datos`: cada [PENDIENTE DE VALIDACIÓN] o [CONTRADICCIÓN], agrupado por documento, con su lugar exacto y el botón «Ir al dato».
- `#pendientes?tipo=fotos`: cada paso sin foto con «Agregar foto». Al guardar se vuelve a la misma lista, en el mismo lugar.

## Empresas y accesos
- Cada empresa tiene sus propios documentos, procesos, fotos, configuración, respaldo y auditoría, aislados en el servidor.
- Como máximo **3 accesos** por empresa. *Mi cuenta → Usuarios* muestra «2 de 3 accesos»; borrar un usuario libera su acceso.
- El primer acceso llega como **enlace de activación** de un solo uso (vence en 7 días) para que la persona cree su contraseña.
- Una empresa suspendida desde la Supersuite pierde el acceso en segundos, sin perder datos. Las empresas nuevas parten vacías.

## Cuenta y acceso
- Ver u ocultar la contraseña, aviso de Bloq Mayús, medidor de seguridad y confirmación al crear o cambiar una clave.
- «Recordar mi usuario en este equipo» (solo nombres, nunca contraseñas) y ofrecimiento de guardar la contraseña en el gestor del navegador.
- «Mantener la sesión iniciada» (30 días) o sesión que se cierra con el navegador, para equipos compartidos.
- En *Mi cuenta*: ingreso anterior, cerrar la sesión en los demás equipos y, para el supervisor, crear usuarios y dar claves nuevas.
- Contraseñas de 8 a 128 caracteres, sin el nombre de usuario ni claves comunes. Quien recibe una clave del supervisor debe cambiarla al entrar; hasta entonces es solo lectura.

## Procesos
- Cada etapa se levanta con su ficha: SIPOC, actividades, decisiones, responsables, equipos y riesgos.
- Estados: Por levantar → En levantamiento → Levantado → Validado. Etapas principales y de apoyo; orden, nombre y «siguiente etapa» editables.
- **Ingresar nuevo proceso**: asistente de 3 pasos que crea de una vez los documentos estándar (POEV de operación, checklist de puesta en marcha, limpieza y, si se quiere, manual de máquina y ficha técnica). Cada proceso tiene una hoja de ruta: fotos, contenido, validación y aprobación.

## Diagramas
- Se dibujan solos (SVG, sin internet): mapa general, uno por producto, uno por etapa, uno por documento, flujos de gestión y tabla SIPOC.
- Descarga en SVG, PNG y **BPMN 2.0** (piscina, eventos, compuertas Sí/No y tareas) para abrir y editar en Bizagi Modeler (*Exportar/Importar → Importar → BPMN*), Camunda o bpmn.io.
- **Visor**: cada diagrama se ve **vertical** u **horizontal BPMN** (el mismo dibujo del archivo `.bpmn`, con el detalle de cada paso al pasar el mouse), ajustado al ancho, completo o al 100 %, y en pantalla completa (Esc para salir). Un clic en un paso abre el editor en ese paso si el documento está en borrador o revisión; si está aprobado, lo resalta en «Paso a paso».
- **Revisión del modelo**: como la validación de Bizagi, dice qué le falta al flujo de cada documento (★ sin criterio, ⚠ sin riesgo, paso de destino que ya no existe, parámetro crítico sin rango…), con un botón «Ir al paso». Orienta, no impide guardar ni aprobar. Se ve en la pestaña Diagrama, en el panel de aprobación y en el editor.
- **Paquete ZIP**: todos los diagramas en HTML (para imprimir o guardar como PDF), el `.bpmn` de cada uno y un `LEAME.txt`. Cuando todas las etapas quedan Levantado o Validado, el paquete sale como versión FINAL.

## Máquinas
Una ficha por máquina (`#maquinas`), en cuatro pasos:
1. **Manuales y diagramas**: PDF, Word, fotos o texto pegado (manuales del fabricante, instructivos, diagramas antiguos, foto de la placa). Quedan como fuentes F-00N con su texto leído. Un botón busca el manual en internet con marca y modelo.
2. **En planta**: anotar en el momento un paso del operador, un error o alarma, un botón apretado por error, un mando, un valor, un riesgo o una diferencia con el manual, con foto, hora y usuario.
3. **Cruce**: once temas que el manual debe responder, con su estado; los códigos de error del manual contra los vistos en planta; cada observación contra el párrafo más parecido del manual (Coincide / Distinto / No está) y la lista de huecos.
4. **Manual final**: genera un borrador de «Manual de operación de maquinaria» con pasos, tabla de fallas, mandos, valores, advertencias y pendientes, más su diagrama de flujo y un informe imprimible del cruce.

- **Anotar** (botón flotante en el celular): se escribe como salga, una cosa por línea, o se suben fotos y manuales. La app reconoce qué es cada línea (paso, error con su código y qué hacer, botón, valor y rango, riesgo, diferencia con el manual) y a qué máquina va por su nombre o modelo; lo muestra antes de guardar y se corrige con dos selectores.
- **Por ordenar**: lo que no tiene máquina queda en una bandeja para asignarlo después. Cada anotación se puede mover de máquina o cambiar de tipo al editarla.
- **Siguiente paso**: cada ficha indica qué conviene hacer ahora (manual, planta, cruce o manual final).
- **Sacar información**: el manual, el informe del cruce, el diagrama en PNG, SVG o BPMN para Bizagi, la planilla de lo anotado para Excel y un resumen para copiar.

## Subir y armar
Fotos, PDF, Word y notas (varios a la vez, hasta 4 MB cada uno; las fotos se reducen solas). Al elegir una etapa, la app arma un borrador con todas las secciones del manual y marca lo que falta como `[PENDIENTE DE VALIDACIÓN]`. No inventa datos ni usa IA externa.

## Documentos
- Lista con búsqueda y filtros por etapa, producto, tipo y estado, agrupada por etapa.
- La dirección guarda los filtros (`#manuales?estado=Aprobado`, `#manuales?etapa=REC`): al volver desde un documento se conservan.
- **Requisitos del documento** (evaluación común, la misma en la ficha, el editor, el diagrama, la lista, Inicio y el servidor): tres grupos separados, «Impide enviar a revisión», «Impide aprobar» y «Sugerencias». Cada fila dice dónde (sección o paso), por qué y trae el botón que abre ese campo. Las cifras tienen nombre: «Secciones con contenido: 4 de 17 obligatorias» (las automáticas no se cuentan) y «Pasos con foto: 0 de 4».
- **«No aplica»**: se marca sección por sección, viendo antes el efecto; el procedimiento paso a paso y las secciones «siempre» no lo admiten; queda registrado quién y cuándo.
- Editor con índice de secciones (✔ con contenido · ! impide aprobar · ○ obligatoria vacía · ◇ opcional · – no aplica · ⚙ automática), autoguardado en el equipo y aviso al salir sin guardar. Si se llegó desde Inicio o Pendientes, lo dice y al guardar o cerrar vuelve ahí. «Duplicar como base» crea un documento nuevo a partir de otro.
- **Diagrama en vivo**: en el editor, abre al costado (o abajo en pantallas chicas) el diagrama y la revisión del modelo, que se actualizan mientras escribes; tocar un paso lleva a su campo.
- **Pasos**: cada paso puede llevar ★ punto crítico (pide «cómo se sabe que cumple»), ⚠ riesgo (pide «riesgo y cómo evitarlo») o ✋ punto clave, y «Si este paso no resulta» (qué se hace y a dónde sigue). El diagrama lo dibuja como decisión con una flecha roja, también en el BPMN.
- **Documento PDF / Word**: portada, tabla de firmas, encabezado con logo, código y versión en cada página y marca de agua BORRADOR mientras no esté aprobado.
- **Ficha de estación**: hoja A4 horizontal con fotos, ★, ⚠, ✋ y un código QR que abre el modo capacitación. Se imprime una o todas las de la lista.
- **Modo capacitación** (`#entrenar-CODIGO`): un paso por pantalla, para tablet o celular, con repaso de preguntas al final.
- **Evaluación**: preguntas y observación práctica.

## Control documental
- **Lista maestra**: versión vigente, estado, aprobador, firma electrónica y revisión periódica (cada N meses, con aviso previo). Exporta a Excel y se imprime en PDF.
- **Aprobación con firma electrónica**: solo *aprobador* y *supervisor* aprueban o dejan obsoleto; el servidor registra usuario y hora y archiva la versión aprobada. **El servidor rechaza aprobar** si la evaluación común encuentra algo que impide aprobar (y responde la lista).
- **El servidor es dueño del control documental**: número de versión, fecha de aprobación, firmas y archivo de versiones los pone el servidor. Un documento aprobado u obsoleto no se modifica en el lugar: se crea una **nueva versión**. Las versiones archivadas no se pueden alterar.
- **Versión vigente**: mientras se prepara la v2, en planta rige la v1 aprobada. El borrador lo avisa, la lista dice «rige v1» y el modo capacitación (y el QR) enseña la v1. Al aprobar la v2, la v1 queda obsoleta.
- **Comparar versiones** («Qué cambia»): sección por sección, qué se agregó, quitó o modificó respecto de la versión anterior. Quien aprueba ve exactamente qué cambia antes de firmar.
- **Edición simultánea segura**: si otra persona guardó mientras editabas, se avisa quién y cuándo, y se elige entre revisar primero o guardar igual.

## Supervisión y equipo
Permisos: **Supervisor** (todo, incluidos los datos de la empresa, la configuración, los usuarios y las evaluaciones), **Aprobador**, **Creador de documentos** y **Solo lectura**. La app muestra a cada uno solo lo que puede hacer: quien crea documentos ve la configuración en modo lectura y no ve los botones de aprobar ni de devolver.
- **Supervisión** (`#supervision`): indicadores que llevan a su lista (por revisar, devueltos, correcciones por verificar, vencidos, aprobados y % aprobado a la primera, en línea); **bandeja de revisión** con antigüedad y plazo; **correcciones por verificar**; **equipo** con quién está en línea y en qué pantalla, su avance, plazos vencidos, observaciones abiertas y un semáforo que dice qué mirar y por qué; **estado de los documentos** por etapa; **actividad del equipo** de los últimos 14 días (con tabla).
- **Devolver con observaciones**: en vez de rechazar, quien revisa devuelve el documento con una lista de observaciones. Cada una tiene tipo (falta, corregir, mejorar o sugerencia) y lugar (sección o paso); «Agregar lo que falta según la evaluación» las propone solas. También se puede comentar sin devolver o dejar una nota al aprobar.
- **Quien elabora lo ve donde trabaja**: en el documento, en el editor (con «Ir al campo») y en *Mi trabajo*. Marca cada observación como corregida con una respuesta; quien supervisa la verifica o la reabre. Las rondas anteriores quedan como historial.
- **Responsable y plazo**: quien supervisa asigna a cada documento una persona y una fecha (botones de 3, 7 y 14 días). Los documentos vencidos o por vencer se destacan. Quien crea documentos puede tomar uno que no tiene responsable.
- **Tablero** (`#tablero`, o «Tablero» en Documentos): columnas Por iniciar, En elaboración, Devuelto, En revisión y Aprobado, con filtros por persona, etapa y tipo, y una vista por proceso. Las tarjetas se arrastran (o se usa «Mover…» con teclado y en el celular); cada movimiento pide lo que corresponde (enviar a revisión, devolver con observaciones o aprobar con firma) y respeta los permisos.
- **Ficha de cada persona** (`#persona-NOMBRE`): su avance, lo que tiene por corregir, su tablero, la retroalimentación recibida, su actividad de 30 días y las evaluaciones.
- **Evaluaciones**: solo el supervisor registra una evaluación (calidad, plazos, autonomía y colaboración, de 1 a 5, con comentario) y decide si la persona la ve. Cada una guarda los indicadores de ese momento.
- **En línea**: la app abierta en los últimos 75 segundos. La pantalla en que está cada persona solo la ve quien supervisa; nunca la dirección IP.

## Más
- **Lista maestra**, **Fuentes** (de dónde sale cada dato, F-001…) y **Guía** de redacción (editable por el supervisor).
- **Configuración**: empresa y formato (logo, razón social, firmantes, nota al pie), tipos de documento, secciones de cada tipo (obligatorias u opcionales), columnas de cada tabla, campos de las fichas y plantillas. Se exporta, importa o restablece en *Respaldo*.
- **Respaldo**: completo (ZIP con datos y archivos) o solo datos (JSON). El supervisor restaura cualquiera de los dos.
- **Auditoría**: el servidor anota cada creación, cambio, aprobación, borrado, subida, ingreso, intento fallido y cambio de usuarios. Filtros y descarga CSV. Los errores de la app en los navegadores quedan como «Errores de la app».
- **Borrar datos**: procesos, documentos con sus versiones, etapas, productos y fuentes, con confirmación escrita. Un creador de documentos solo borra borradores que nunca se aprobaron.
- **Estado del sistema** (supervisor): espacio usado, accesos y archivos sin uso. «Liberar espacio» borra solo los que llevan más de 30 días sin uso.

## Uso sin conexión y actualizaciones
- Cada equipo descarga solo lo que cambió y guarda una copia local: si se corta la red en planta, se siguen consultando los documentos en modo lectura.
- Cuando se publica una versión nueva, las tablets abiertas muestran «Hay una versión nueva · Actualizar».

## Privacidad y seguridad
- Sin dependencias externas: librerías y tipografía alojadas en `public/vendor/`; la CSP solo permite el propio dominio.
- El servidor solo habla con la Supersuite de Aether, si se configura, y solo envía ids (nunca nombres, correos ni contenido).
- `robots.txt`, cabecera `X-Robots-Tag` y meta `noindex` evitan que los buscadores indexen la plataforma.
