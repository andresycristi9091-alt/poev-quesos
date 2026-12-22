# Kairoth · Funciones

Detalle de lo que hace la plataforma, pantalla por pantalla. Para instalar y operar, ver el [README](../README.md); para habilitar empresas, [`IMPLEMENTACION.md`](IMPLEMENTACION.md) y [`SUPERSUITE.md`](SUPERSUITE.md).

## Navegación
- La **cabecera** muestra la empresa, la ruta de la pantalla, la búsqueda, la ayuda y la cuenta según el espacio disponible. Desde una ficha, el enlace a la sección recupera los filtros de la lista de origen.
- Abre **Buscar** con `/`, Ctrl+K o ⌘+K. Puedes escribir el nombre de una sección, un código o una palabra sin tildes. El filtro **Solo vigentes** lleva a la consulta de la versión aprobada, incluso si hay una versión posterior en preparación.
- A partir de 1200 px, el **menú lateral** reúne el trabajo diario, la gestión documental, la administración y la ayuda. Según tu perfil, puedes entrar directamente en la bandeja, el tablero, la capacitación y los indicadores. El botón **Capturar** queda a mano mientras recorres la lista.
- Los grupos **Control y seguimiento** y **Administración** parten plegados; el equipo recuerda cuáles dejas abiertos. Con el pedido de insumos configurado, su acceso está en **Trabajo diario**.
- **Plegar menú** reduce el ancho de 224 a 64 px. El equipo recuerda tu preferencia. En los diagramas y durante una capacitación el menú se pliega temporalmente.
- **Entre 768 y 1199 px** (y en el teléfono acostado): una columna de accesos a la izquierda lleva a Capturar, Inicio, Procesos, Máquinas, Documentos e Indicadores (según tu permiso), y el botón **Menú** de la cabecera abre el lateral completo, con nombres. El foco entra al panel; Escape, tocar fuera o elegir una sección lo cierran y el foco vuelve al botón.
- **En el celular** (menos de 768 px): barra inferior con **Inicio**, **Procesos**, **Capturar**, **Documentos** y **Menú**. El menú sube desde abajo con todas las secciones que tu perfil puede abrir, el buscador y tu cuenta; se cierra arrastrando su encabezado hacia abajo, tocando fuera o con «atrás». Dentro de una ficha, la flecha de la cabecera vuelve a su lista con los mismos filtros. Para un usuario de consulta, Capturar se reemplaza por Máquinas.
- Las direcciones de siempre siguen funcionando (`#mas`, `#subir`, `#borrar`, etc.) y los permisos no cambian: el lateral solo muestra lo que cada perfil ya podía abrir.

## App del teléfono: instalarla en Android o iPhone
Kairoth se instala como una app: tiene su ícono, se abre a pantalla completa y muestra **todo el sistema**, con el mismo usuario, los mismos permisos y los mismos datos del computador. Se actualiza sola.
- **Dónde está**: *Menú → App del teléfono* (`#instalar`). En el computador muestra un código QR para abrirla con la cámara del teléfono. En el teléfono, Inicio lo ofrece en una tarjeta que se puede ocultar, y el inicio de sesión trae los pasos.
- **Android**: toca **Instalar la app** y confirma. Si el botón no aparece: menú ⋮ de Chrome → **Instalar app**. También hay un **archivo APK** para cuando la empresa instala las apps en los equipos; Android pide permiso porque no viene de Play Store.
- **iPhone y iPad**: en Safari, **Compartir → Agregar a inicio**. Si abriste el enlace desde WhatsApp, ábrelo primero en Safari.
- **Atajos del ícono** (Android, dejándolo presionado): Capturar foto o nota, Pendientes, Documentos y Anotar sin señal.
- **Botón «atrás» de Android**: cierra lo que está abierto encima (menú, búsqueda, cuenta, un formulario o un diagrama a pantalla completa) antes de cambiar de pantalla. Si un documento tiene cambios sin guardar, pregunta.
- **Avisos**: si los activas en *Avisos*, llegan como notificación del teléfono mientras la app está abierta, y al tocarlos llevan a su pantalla.
- **Sin señal** abre con lo último que se descargó, para consultar. Para **anotar** sin señal se usa **Kairoth Terreno** (`/movil/`), una app aparte que solo captura.

## Capturar
Una sola entrada (`#capturar`) para **Foto**, **Nota**, **Archivo** (o **Manual de la máquina**) y **Analizar procedimientos**. Cada opción dice antes de elegir qué admite (formatos y límite de 4 MB), qué se guarda (el original se conserva y nunca se edita) y si algo se envía a una IA externa (solo en Analizar, si la organización lo habilitó y se marca en esa carga; el consentimiento sigue aparte). Abierto desde una máquina viene con esa máquina y su etapa elegidas (`#capturar?maquina=…`); desde una etapa o un documento, con su etapa (`#capturar?etapa=…`), que pasa también a Subir y armar. Abajo, «Anotar en una máquina» deja anotar en otra con un toque. Un usuario de consulta ve a quién pedir permiso.

Una dirección que no existe muestra «No encontramos esta página» con enlaces a Inicio, Procesos y Documentos (antes mostraba Inicio sin avisar). «Saltar al contenido» lleva el foco al contenido sin cambiar de pantalla.

El botón **Ayuda de esta pantalla** abre las instrucciones sin salir del trabajo. Pulsa Escape o toca fuera para cerrarlas. En *Mi cuenta → Preferencias* puedes ocultar o recuperar el botón, ampliar el texto y elegir el tema. Las preferencias se guardan en cada equipo.

## Inicio
- **Documentar**, **Revisar** y **Consultar** organizan Inicio según la tarea y los permisos del usuario. Cambiar de vista conserva esos permisos.
- Cuando todavía no hay documentos, puedes registrar la primera operación, subir material o explorar un ejemplo. Los datos administrativos se pueden completar después.
- Al documentar, **Mis pendientes** distingue los documentos propios de los del equipo. **Acciones rápidas** reúne la creación de documentos, las notas en terreno, la carga de material, el ingreso de procesos y la bandeja de trabajo.
- **Primeros pasos**: datos de la empresa, etapas y primer documento. El **último paso depende del estado real** del documento elegido y de los permisos: «Crear mi primer borrador», «Continuar el borrador y ver qué falta», «Revisar requisitos y enviar a revisión», «Consultar estado y responsable» (en revisión, sin permiso de aprobar), «Abrir la revisión de esta versión» (con permiso), «Corregir lo observado y volver a enviar» (devuelto con observaciones) y, tras la primera aprobación, «Ver documento vigente» y «Contraer la bienvenida». Se muestra por qué se eligió ese documento (criterio visible) y se puede elegir otro, separados en «Míos» y «Del equipo». Ningún atajo aprueba: la aprobación se hace dentro del documento, con firma.
- **Próxima acción** (arriba del mapa): la tarea concreta siguiente, con su botón. Ej.: «Continuar Recepción de leche e insumos · El paso 2 todavía no indica qué se hace · [Completar paso 2]». El botón abre el campo exacto; al guardar se vuelve a Inicio y la tarea se reemplaza por la siguiente.
- **Indicadores que llevan a su tarea**: «Documentos aprobados» y «En revisión» abren la lista filtrada; «Datos por validar» abre Pendientes agrupado por documento; «Pasos con foto» abre «Pasos sin foto». Sin pasos se lee «Aún no hay pasos registrados».
- **Estado documental** (aprobado, en revisión, borrador) separado del **avance de captura** (completo, en captura, sin iniciar). Ej.: «Los 9 borradores incluyen 7 sin iniciar». Un documento completo puede seguir en borrador.
- **Etapas del proceso**: filas ordenadas (lista compacta en el celular), etapas principales y de apoyo por separado, con nombre completo, estado del levantamiento, cantidad de documentos y dos enlaces: «Continuar levantamiento» (abre la etapa por su código) y «Ver documentos de la etapa» (lista filtrada). Sin desplazamiento horizontal, también con 25 etapas.
- **Etapas por verificar**: si un documento menciona una etapa que no está en Procesos, quien puede editar la ve marcada y puede revisarla: reasignar los documentos a otra etapa (con vista previa; el código del documento se conserva y queda registro) o crear la etapa. Nada se cambia solo. El lector la ve como «Otros documentos».
- Cada documento pendiente incluye un acceso a su primera tarea. La parte inferior reúne el avance del levantamiento, las revisiones periódicas y el respaldo.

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
- **Agregar etapas**: se escriben o pegan varias a la vez, una por línea y en orden. El código y el orden se ponen solos, y las que ya existen no se repiten. Una casilla las marca como procesos de apoyo.
- **Qué sigue**: la lista muestra, por etapa, el próximo paso con su botón (escribir actividades, completar datos, marcar como levantada, crear documento). La ficha de la etapa muestra los cuatro pasos con lo que falta.
- **Actividades como lista**: una por línea. Una pregunta entre ¿…? es una decisión y «Si no: …» indica qué se hace en ese caso. El tipo (control, registro, espera, traslado) se propone según el verbo. Al editar la lista se conserva lo ya indicado de cada actividad (quién, tiempo, ★, ⚠). Si la etapa tiene documentos con pasos, se pueden traer.
- **Datos de la etapa**: responsable, qué entra y qué sale en un cuadro; quién entrega y quién recibe, plegado. Ofrece usar lo que sale de la etapa anterior o lo que entra en la siguiente; nada se escribe solo.
- **Crear documento** desde la etapa abre el formulario con las actividades ya puestas como pasos.
- Busca etapas por nombre, código o responsable, y filtra tocando un estado. **Ordenar** muestra las flechas y el estado de cada etapa; para mover, quita los filtros.
- Estados: Por levantar → En levantamiento → Levantado → Validado. Al escribir el primer dato la etapa pasa sola a «En levantamiento»; Levantado y Validado los decide una persona.
- **Más acciones** en la ficha: editar la ficha completa, anotar en terreno, cambiar el estado y borrar la etapa.
- **Ficha completa** («Agregar una sola con su ficha completa» o «Editar ficha completa»): pide primero el nombre, propone código y orden, y deja plegados Levantamiento, SIPOC, Actividades y Siguiente etapa, con un resumen de lo completado.
- Si otra persona guardó la misma etapa mientras la editabas, no se pisa: se avisa y lo escrito sigue en pantalla.
- **Ingresar nuevo proceso** (en «Más»): si aún no hay etapas, viene elegida «Crear una etapa nueva». La marca «nueva línea» viene sin marcar y explica su efecto. «Cancelar» vuelve a la pantalla de origen. Es un asistente de 3 pasos que crea de una vez los documentos estándar (POEV de operación, checklist de puesta en marcha, limpieza y, si se quiere, manual de máquina y ficha técnica). Cada proceso tiene una hoja de ruta: fotos, contenido, validación y aprobación.

## Diagramas
- Se dibujan solos (SVG, sin internet): mapa general, uno por producto, uno por etapa, uno por documento, flujos de gestión y tabla SIPOC. Al abrir SIPOC se explican sus cinco conceptos (proveedores, entradas, proceso, salidas y clientes); las etapas sin datos se listan debajo de la tabla, con acceso directo para completarlas; sin etapas, la tabla vacía se reemplaza por «+ Crear etapa».
- Sin etapas, la pantalla ofrece «+ Crear etapa» en lugar de herramientas y descargas vacías.
- Descarga en SVG, PNG y **BPMN 2.0**, agrupados en el menú **Exportar** de cada diagrama (Ajustar y Pantalla completa quedan a la vista) (piscina, eventos, compuertas Sí/No y tareas) para abrir y editar en Bizagi Modeler (*Exportar/Importar → Importar → BPMN*), Camunda o bpmn.io.
- **Visor**: cada diagrama se ve **vertical** u **horizontal BPMN** (el mismo dibujo del archivo `.bpmn`, con el detalle de cada paso al pasar el mouse), ajustado al ancho, completo o al 100 %, y en pantalla completa (Esc para salir). Un clic en un paso abre el editor en ese paso si el documento está en borrador o revisión; si está aprobado, lo resalta en «Paso a paso».
- **Revisión del modelo**: como la validación de Bizagi, dice qué le falta al flujo de cada documento (★ sin criterio, ⚠ sin riesgo, paso de destino que ya no existe, parámetro crítico sin rango…), con un botón «Ir al paso». Orienta, no impide guardar ni aprobar. Se ve en la pestaña Diagrama, en el panel de aprobación y en el editor.
- **Paquete ZIP**: todos los diagramas en HTML (para imprimir o guardar como PDF), el `.bpmn` de cada uno y un `LEAME.txt`. Cuando todas las etapas quedan Levantado o Validado, el paquete sale como versión FINAL.

## Máquinas
Busca por nombre, marca, modelo, ubicación o etapa. Al crear una ficha puedes desplegar los datos técnicos o completarlos más adelante.

Una ficha por máquina (`#maquinas`), en cuatro pasos:
1. **Manuales y diagramas**: PDF, Word, fotos o texto pegado (manuales del fabricante, instructivos, diagramas antiguos, foto de la placa). Quedan como fuentes F-00N con su texto leído. Un botón busca el manual en internet con marca y modelo.
2. **En planta**: anotar en el momento un paso del operador, un error o alarma, un botón apretado por error, un mando, un valor, un riesgo o una diferencia con el manual, con foto, hora y usuario.
3. **Cruce**: once temas que el manual debe responder, con su estado; los códigos de error del manual contra los vistos en planta; cada observación contra el párrafo más parecido del manual (Coincide / Distinto / No está) y la lista de huecos.
4. **Manual final**: genera un borrador de «Manual de operación de maquinaria» con pasos, tabla de fallas, mandos, valores, advertencias y pendientes, más su diagrama de flujo y un informe imprimible del cruce.

- **Anotar** (botón flotante en el celular): se escribe como salga, una cosa por línea, o se suben fotos y manuales. La app reconoce qué es cada línea (paso, error con su código y qué hacer, botón, valor y rango, riesgo, diferencia con el manual) y a qué máquina va por su nombre o modelo; lo muestra antes de guardar y se corrige con dos selectores.
- **Por ordenar**: lo que no tiene máquina queda en una bandeja para asignarlo después. Cada anotación se puede mover de máquina o cambiar de tipo al editarla.
- **Siguiente paso**: cada ficha indica qué conviene hacer ahora (manual, planta, cruce o manual final).
- **Sacar información**: el manual, el informe del cruce, el diagrama en PNG, SVG o BPMN para Bizagi, la planilla de lo anotado para Excel y un resumen para copiar.

## Pedido de insumos
`#pedido` calcula el pedido semanal de insumos a partir del programa de producción en Excel.
- **El programa se sube una vez** y queda guardado para toda la empresa (`config/programa`: los kilos por código y día de cada hoja, no el archivo). Solo se vuelve a subir cuando cambia. Si cambian las columnas de lectura en Configuración, se pide subirlo otra vez.
- **Un clic por semana**: la pantalla propone la próxima semana sin pedir (la actual o las que siguen) y el mismo botón está en **Inicio**. Calcula, descarga la ficha y guarda el pedido. «Revisar antes» abre el detalle sin generar nada. La fecha de cada semana sale de la hoja si calza con su número; si no (hoja copiada con fechas viejas), del calendario ISO.
- **Un pedido por semana**: generar otra vez la ficha actualiza el pedido guardado y conserva los ajustes hechos a mano. Si ya se recibió o se descontó su consumo, no se toca.
- **Cambios después de pedir**: al subir un programa nuevo (o cambiar las recetas) se compara con lo ya pedido desde la semana en curso y se muestra qué tinas e insumos cambiaron, con «Actualizar el pedido» o «Dejarlo como está».
- **Avisos** (`#avisos` y contador del menú, para quien puede editar): la semana en curso sin pedir, la siguiente desde el jueves, un pedido que cambió, el programa que no trae la semana siguiente (desde el jueves) y las semanas terminadas sin cerrar en el inventario.
- **Elegir otra semana**: la lista muestra las semanas que trae (hojas visibles cuyo nombre calza con el patrón configurado, p. ej. `^SEM`), con sus tinas y kilos. **No se calcula nada hasta elegir la semana**; al hacer clic en una, se calcula y se descarga de inmediato la ficha del pedido. El número sale del nombre de la hoja; si la celda de la semana dice otro, se avisa. También se avisa si el programa es idéntico al de otra semana (hoja copiada sin actualizar) o si hay varias versiones de la misma semana; una semana sin producción no se puede elegir. Para cada producto configurado se suman los kilos de los días (columnas configurables) y se calculan las tinas: kilos ÷ kilos por tina, hacia arriba. «Ajuste» reemplaza las tinas de un producto solo para ese pedido.
- Cada insumo de tipo **Receta** suma tinas × cantidad por tina de todas las recetas que lo usan, aplica el sobrante (%; en 0 pide lo exacto) y se redondea hacia arriba al envase (p. ej. sacos de 25 kg; con envase 0 queda la cantidad exacta). Bajo cada insumo se ve el desglose por producto. Los insumos **Manuales** (los que no están en la formulación) traen una cantidad fija que se revisa; con «Solo si se produce» van en cero las semanas en que no se produce ninguno de esos productos. Las áreas excluidas (por defecto, `ASEO`) no se piden. También se puede ajustar a mano una cantidad calculada.
- Avisos: productos del programa sin receta, códigos del programa que no están configurados, SKU que una receta usa y no están en la lista de insumos, y tinas ajustadas.
- **Historial** guarda los últimos 40 pedidos, con quién y cuándo. **Generar ficha (Excel)**, en el detalle, la entrega otra vez con los ajustes hechos a mano y actualiza el pedido (`Insumos_semana_52_2026.xlsx`; el año sale de las fechas de la hoja).
- **Ficha propia**: en Configuración se sube el Excel de solicitud que usa la planta y el pedido se escribe sobre ese mismo archivo. Solo cambian la semana, el total de tinas, los litros y las cantidades (y la unidad, si la receta usa otra); logo, letras, bordes, anchos, textos y filas quedan igual. Cada línea se ubica por el SKU con que empieza la descripción; si está repetido, en orden. Las filas de áreas que no se piden (aseo) quedan listadas y sin cantidad. Lo que se pide y no tiene fila se avisa en pantalla. Si la ficha no se puede leer se avisa, sin entregar otro formato. Viaja dentro de la configuración exportada y entra en el respaldo. Sin ficha propia, se dibuja una planilla de solicitud (hoja `semanal`: logo de la empresa, tinas por producto, semana, total de tinas, litros y toda la lista de insumos por área, con guion en lo que no se pide), más Producción y Desglose (consumo por producto y lo que se pide).
- **Inventario**: stock de cada insumo de la lista (un artículo por SKU). **Toma de inventario**: se escribe lo contado y el stock queda igual a lo contado. Desde **Historial**, «Recibir: sumar al inventario» suma lo pedido y «Producido: descontar consumo» resta el consumo calculado por receta (cada uno se puede hacer una vez por pedido). Entradas y salidas sueltas (devolución, merma) con su nota. Cada movimiento guarda quién, cuándo, el saldo anterior y el nuevo (los últimos 600). Un saldo negativo queda a la vista hasta el próximo conteo. Descarga en Excel: Inventario y Movimientos.
- **Cerrar la semana**: si se lleva inventario, al terminar una semana pedida se propone sumar lo pedido y descontar lo producido con un botón. Con **Cerrar solas las semanas terminadas** (Configuración, apagado de fábrica) se hace al abrir la app, una sola vez por semana. Lo contado desde el lunes de esa semana no vuelve a sumar la entrega, y lo contado después de ella no se descuenta. Supone que llegó y se produjo lo pedido; si no, se corrige con un conteo.
- Con **Descontar el stock** activo (Configuración), lo calculado por receta pide solo lo que falta: consumo con sobrante − stock, redondeado al envase. Sin activarlo, el stock se muestra como referencia en el pedido.
- **Configuración**: sobrante, áreas que no se piden, litros por tina, cómo leer el programa (columna de códigos, columnas de kilos, celda de la semana, hoja por defecto), grupos de insumos intercambiables (la receta pide `@grupo` y el pedido usa el SKU elegido, p. ej. la cepa en uso), productos, recetas por tina e insumos del pedido en su orden. Se puede descargar e importar completa en un .json. La guardan quienes crean documentos; el lector solo consulta.

## Subir y armar
Fotos, PDF, Word y notas (varios a la vez, hasta 4 MB cada uno; las fotos se reducen solas). Si aún no hay etapas lo dice en el mismo lugar y permite crearla sin salir: la etapa nueva queda elegida en lo que no tenía etapa y se conservan los archivos, el título y el tipo. Al elegir una etapa, la app arma un borrador con todas las secciones del manual y marca lo que falta como `[PENDIENTE DE VALIDACIÓN]`. No inventa datos ni usa IA externa.

## Documentos
- El acceso al **Tablero** conserva la etapa, el tipo y el texto de búsqueda. En la ficha, las acciones de edición y revisión aparecen junto al estado y la versión, antes de la lista de requisitos.
- **Crear etapa sin salir de la pantalla**: todo selector de etapa (Nuevo documento, editor, Subir y armar, notas) ofrece «+ Crear etapa…». Pide el nombre y propone un código único y el orden, ambos editables. La primera vez muestra el ejemplo de vocabulario (proceso, etapa, máquina, documento).
- **Nuevo documento, en una sola pantalla**: qué operación, en qué etapa y, si se quiere, los pasos escritos o pegados de una vez (uno por línea; la numeración se quita sola). **Guardar** crea el borrador y abre su ficha, sin pasar por el editor. «Seguir en el editor» lo abre con lo ya escrito. El tipo viene en POEV y se cambia en el mismo cuadro. «Ver otras formas de empezar» lleva a «Crear o registrar».
- **Trabajar desde la ficha** (borradores): «+ Agregar pasos» suma varios al final; «Subir fotos de los pasos» recibe varias fotos juntas, las ordena por la hora en que se tomaron y las reparte entre los pasos sin foto. Antes de guardar se ve y se corrige a qué paso va cada una.
- **Qué falta para aprobarlo**: un renglón por tarea («Completar 10 secciones», «Confirmar 4 datos y pasos») con su botón, y el detalle a un toque. Las reglas no cambian.
- **Confirmar o indicar la fuente de varios a la vez**: se marca lo revisado, se escribe quién lo confirmó (o la fuente) y queda en el control de modificaciones. Confirmar no aprueba el documento.
- **Elegir qué secciones se exigen** (solo supervisor): en «Qué falta» o en Configuración → Secciones. Las no marcadas siguen disponibles como opcionales. Hay una lista corta sugerida; sin elegir nada, se exige lo mismo que antes.
- Lista con búsqueda a la vista y filtros por etapa, producto, tipo y estado, agrupada por etapa. Los filtros se pliegan en «Filtros», con la cantidad activa, y se abren solos si hay alguno puesto. «Más» reúne Lista maestra, Fuentes e Imprimir fichas.
- Biblioteca vacía («Aún no hay documentos · Crea tu primer documento») distinta de «Sin resultados · Limpiar filtros».
- «Imprimir fichas de estación» genera una ficha imprimible por cada documento que se ve en la lista.
- La dirección guarda los filtros (`#manuales?estado=Aprobado`, `#manuales?etapa=REC`): al volver desde un documento se conservan.
- **Requisitos del documento** (evaluación común, la misma en la ficha, el editor, el diagrama, la lista, Inicio y el servidor): se separa lo que impide enviar a revisión, lo que impide aprobar (agrupado por tarea) y las sugerencias. Cada fila dice dónde (sección o paso), por qué y trae el botón que abre ese campo. Las cifras tienen nombre: «Secciones con contenido: 4 de 17 obligatorias» (las automáticas no se cuentan) y «Pasos con foto: 0 de 4».
- **«No aplica»**: se marca sección por sección, viendo antes el efecto; el procedimiento paso a paso y las secciones «siempre» no lo admiten; queda registrado quién y cuándo.
- **Editor por grupos**: las secciones del tipo de documento se reparten en cinco grupos plegables, *Identificación*, *Preparación y seguridad*, *Paso a paso*, *Evidencia y validación* y *Revisión y firmas*. Cada encabezado resume lo completado y lo que falta. Al imprimir o exportar, las secciones siguen numeradas y en su orden, y no cambian los obligatorios, la trazabilidad ni las firmas. Una sección agregada en Configuración va al grupo de la sección anterior.
- El índice distingue **Completado**, **De plantilla: revisar** (responsables o EPP que siguen iguales a la plantilla), **Por completar**, **Impide aprobar**, opcional, no aplica y automática. «Ir al siguiente pendiente» abre el grupo y lleva a la próxima sección por completar. En el teléfono, el botón **Secciones** abre el índice con los nombres completos. **Guardar** queda siempre en la cabecera fija.
- Autoguardado en el equipo y aviso al salir sin guardar. Si se llegó desde Inicio o Pendientes, lo dice y al guardar o cerrar vuelve ahí. «Duplicar como base» crea un documento nuevo a partir de otro.
- **Diagrama en vivo**: en el editor, abre al costado (o abajo en pantallas chicas) el diagrama y la revisión del modelo, que se actualizan mientras escribes; tocar un paso lleva a su campo. Si nunca lo abriste o cerraste a mano, en pantallas anchas aparece solo cuando el documento ya tiene pasos.
- **Pasos**: cada paso puede llevar ★ punto crítico (pide «cómo se sabe que cumple»), ⚠ riesgo (pide «riesgo y cómo evitarlo») o ✋ punto clave, y «Si este paso no resulta» (qué se hace y a dónde sigue). El diagrama lo dibuja como decisión con una flecha roja, también en el BPMN.
- **Documento PDF / Word**: portada, tabla de firmas, encabezado con logo, código y versión en cada página y marca de agua BORRADOR mientras no esté aprobado.
- **Ficha de estación (hoja POEV)**: hoja A4 horizontal con el formato «POEV · Procedimiento Operacional Estándar Visual»: N° de registro (código y versión) con el código QR que abre el modo capacitación; descripción, miembros del equipo, área/línea/equipo, fecha y pilar TPM asociado (SSOMA, Q, CO, GE, DP) marcado con X; EPP obligatorio con los íconos del formato (se eligen por el nombre: cofia, mascarilla, guantes, protección auditiva, casco, lentes, botas, bata, pechera, arnés, faja, bloqueo; si no se reconoce, el ícono general de EPP) y herramientas/equipos de trabajo; hasta 12 pasos en dos bloques de 6, cada uno con foto, tiempo en minutos, descripción (con ★, ⚠ y ✋) y documento relacionado (POE, POES, LUP u otro); y aprobaciones (especialista que revisa, responsable del área, SSOMA y Q). Se imprime una o todas las de la lista.
  - De dónde sale cada casilla: los miembros del equipo y el pilar TPM se completan en «Tipo, etapa y título» (sin miembros, se usan los nombres de las firmas); el tiempo y el documento relacionado, en cada paso (sin documento relacionado, se usa la fuente del paso); las herramientas, en la tabla de equipos, herramientas e insumos (los insumos y químicos no se muestran); las firmas SSOMA y Q, en «Elaboración, revisión y aprobación». «Revisó» va como especialista que revisa y «Aprobó» como responsable del área, con la firma electrónica cuando el documento está aprobado.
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

## Asistente
Para cuando no recuerdas cómo se hace algo. Se abre desde **Ayuda y guía → Preguntar al asistente**, desde el menú (**Asistente**, en el grupo de ayuda), desde el botón **Ayuda de esta pantalla** (enlace «Preguntar al asistente», que recuerda en qué pantalla estabas) o desde **Buscar** (/ o Ctrl+K): escribe lo que quieres hacer y elige «¿No sabes cómo hacerlo? Pregúntale al asistente».
- Escribe la pregunta como te salga («¿cómo apruebo un documento?», «no me acuerdo dónde se cambia el logo») y pulsa **Preguntar** o Enter (Mayús + Enter agrega una línea). También hay preguntas de ejemplo para tocar.
- Responde con los pasos y el nombre de los botones, y con enlaces a la pantalla donde se hace. Debajo dice de qué parte de la ayuda sacó la respuesta.
- Puedes seguir preguntando sobre lo mismo («¿y después?»): recuerda las últimas preguntas de la conversación. **Nueva conversación** la borra. La conversación se conserva mientras la pestaña esté abierta, aunque abras un enlace y vuelvas.
- Las respuestas las redacta una IA gratuita (Google Gemini o Groq) a partir de esta misma ayuda, y pueden equivocarse. Solo se envía tu pregunta y la pantalla en que estabas, nunca tus documentos ni los datos de la empresa: no escribas contraseñas ni datos personales.
- Si la instalación no tiene una clave de IA, o el servicio no responde, muestra las secciones de la ayuda que más se parecen a tu pregunta. Necesita conexión a internet.
- Cada persona puede hacer hasta 30 preguntas por hora (200 por empresa), para cuidar la cuota gratuita.

## Más
- **Lista maestra**, **Fuentes** (de dónde sale cada dato, F-001…) y **Guía** de redacción (editable por el supervisor).
- **Configuración** por temas: *Empresa* (empresa y formato; mapa y límites), *Documentos* (tipos, secciones, plantillas) y *Datos* (tablas y columnas, campos de fichas). En escritorio el índice va a la izquierda; bajo 1100 px es un selector «Ajuste». Las filas de Secciones, Tablas y Campos se pliegan con un resumen (título, contenido y marcas) y se pueden abrir o plegar todas. La barra de guardado queda fija al pie y dice **Cambios sin guardar** o **Guardado**. Se exporta, importa o restablece en *Respaldo*.
- **Respaldo**: completo (ZIP con datos y archivos) o solo datos (JSON). El supervisor restaura cualquiera de los dos.
- **Auditoría**: el servidor anota cada creación, cambio, aprobación, borrado, subida, ingreso, intento fallido y cambio de usuarios. Filtros y descarga CSV. Los errores de la app en los navegadores quedan como «Errores de la app».
- **Borrar datos**: procesos, documentos con sus versiones, etapas, productos y fuentes, con confirmación escrita. Un creador de documentos solo borra borradores que nunca se aprobaron.
- **Estado del sistema** (supervisor): espacio usado, accesos y archivos sin uso. «Liberar espacio» borra solo los que llevan más de 30 días sin uso.

## Uso sin conexión y actualizaciones
- Cada equipo descarga solo lo que cambió y guarda una copia local: si se corta la red en planta, se siguen consultando los documentos en modo lectura.
- Cuando se publica una versión nueva, los equipos abiertos muestran «Hay una versión nueva · Actualizar». La app instalada en el teléfono se actualiza igual: no hay que volver a descargarla.

## Privacidad y seguridad
- Sin dependencias externas: librerías y tipografía alojadas en `public/vendor/`; la CSP solo permite el propio dominio.
- El servidor solo habla con la Supersuite de Aether, si se configura, y solo envía ids (nunca nombres, correos ni contenido). Con una clave de IA configurada, también con Google Gemini o Groq: el Asistente envía solo la pregunta y la ayuda de Kairoth, y el análisis de procedimientos, el material que la organización autorizó enviar.
- `robots.txt`, cabecera `X-Robots-Tag` y meta `noindex` evitan que los buscadores indexen la plataforma.
