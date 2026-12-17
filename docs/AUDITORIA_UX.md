# KAIROTH · Auditoría de experiencia de uso
**17 de diciembre de 2026** · Revisión de la interfaz de administrador en ALSUR SPA

## Decisión de diseño

Adoptar una barra lateral izquierda plegable en escritorio. Mantener una barra inferior simplificada en celular y un menú que se abra sobre el contenido en tablet. El mayor beneficio de la barra lateral es que permite ver dónde están los pendientes y separar el trabajo en planta de la administración. El cambio con más impacto en el primer uso es llevar a la persona hasta su primer borrador sin obligarla a salir a buscar requisitos.

La barra horizontal actual funciona para pasar de Inicio a Procesos o Máquinas en un clic. Hay que conservar esa rapidez. Su límite aparece al buscar una hoja de ruta, una fuente, una tarea pendiente o una herramienta dentro de «Más». Si la nueva barra obliga a abrir varios grupos para una tarea frecuente, se pierde la ventaja.

### Alcance y límites

Inspección directa de pantallas, formularios y navegación. Se probaron anchos efectivos de 1578, 1024, 390 y 320 px en navegador de escritorio. Los dos últimos simulan espacio reducido. Falta validar con un teléfono físico, teclado en pantalla y cámara. La organización estaba sin etapas, máquinas ni documentos. No se crearon registros, no se cargaron archivos ni se ejecutaron aprobaciones, restauraciones o borrados. Los flujos con datos, los otros permisos y los tiempos reales de usuarios quedan por probar. Las prioridades son juicios de diseño.

## 1. Resolver primero los bloqueos de entrada

| Punto de partida | Qué encuentra hoy la persona | Cambio propuesto | Cómo comprobarlo |
|---|---|---|---|
| Inicio sin datos | «Ingresar proceso», «+ Nuevo documento» y «Crear la primera etapa» compiten. Más abajo dice «Nada pendiente». La bienvenida añade un cuarto camino. | Unir «Primeros pasos» y «Próxima acción». Un único botón principal «Crear primera etapa» abre el formulario corto. Conservar «Registrar una nota» como alternativa. | Una persona nueva abre la creación en un clic. No ve indicadores 0 de 0 ni instrucciones incompatibles. |
| Ingresar proceso | «Una etapa existente» viene seleccionada aunque el selector no tenga opciones. La prioridad de nueva línea viene marcada. | Preseleccionar «Crear una etapa nueva» cuando corresponda. Explicar qué implica la prioridad y pedir confirmarla si no se conoce. | Se puede comenzar sin buscar una etapa inexistente. Al cancelar se vuelve a la pantalla de origen. |
| Subir y armar | Se puede elegir material antes de descubrir que «Armar borrador» exige una etapa. El mensaje dice «Elige una etapa para continuar». | Mostrar en el mismo lugar «Aún no hay etapas. Crea una para organizar este material». Permitir crearla sin abandonar la pantalla, autoseleccionarla y conservar archivos, título y tipo. | Adjuntar una foto de prueba, crear etapa y volver al borrador sin volver a elegir el archivo. Si se cancela la creación, el material sigue disponible. |
| Nuevo documento | Se abre el editor completo con «Elegir etapa…», sin un acceso visible para crear una. | Reutilizar el mismo selector con «+ Crear etapa». Antes del editor solicitar solo tipo, etapa y título. Mantener los controles de calidad para la revisión. | Se puede iniciar un manual sin conocer la estructura de KAIROTH. Un usuario sin permiso recibe una indicación de a quién solicitar la etapa. |
| Inicio, panel azul | El enlace «Crear la primera» usa #2B4C9B sobre #0E1A3A. El contraste calculado es 2,13 a 1. | Usar blanco subrayado, con foco visible, o retirar la repetición al simplificar el inicio. | Comprobar el enlace normal, visitado y enfocado. Objetivo de diseño de al menos 4,5 a 1 para texto normal. |

**Ejemplo de recorrido.** En una visita a planta, la persona tiene una foto de una envasadora. Entra a «Capturar», elige «Foto» y puede dejarla en «Por clasificar». Cuando crea un manual elige «Envasado» o la crea ahí mismo. Selecciona «Manual de maquinaria», revisa el título y abre el borrador. La pantalla indica qué viene de una fuente y qué debe verificarse con el operador.

**Ejemplo de vocabulario.** «Proceso» es el trabajo completo, por ejemplo, elaboración de queso. «Etapa» es una parte del flujo, como envasado. «Máquina» es el equipo, por ejemplo, envasadora 1. «Documento» explica una tarea, como el cambio de bobina. Presentar este ejemplo junto a la primera alta y validar la relación real entre proceso y etapa. El asistente actual también admite equipos y líneas como procesos nuevos.

## 2. Distribuir la navegación

| Lugar | Destinos y acciones |
|---|---|
| Cabecera compacta | Empresa activa, ruta de la pantalla, búsqueda global y cuenta. Conservar el acceso por teclado. |
| Trabajo diario | Inicio, Pendientes, Procesos, Máquinas y Documentos. Mantenerlos visibles con icono y texto. Contar solo pendientes accionables. |
| Acción destacada | «Capturar» reúne foto, nota, archivo y análisis de material. Darle una posición estable y usar un solo botón dorado principal por pantalla. |
| Procesos | Etapas como vista inicial. Pestañas para Puesta en marcha, Productos y Diagramas. Dentro de Diagramas, ofrecer mapa y tabla SIPOC. Dar acceso al análisis de procedimientos desde Capturar y desde Procesos con el mismo nombre. |
| Documentos | Biblioteca, Lista maestra y Fuentes. Mostrar la Guía de redacción donde se escribe y mantenerla accesible desde Ayuda. |
| Administración | Configuración, Auditoría, Respaldo y Estado del sistema. Reservar el borrado a «Gestión de datos» dentro de Administración y conservar las confirmaciones. Mostrar destinos según permiso. |
| Parte inferior en celular | Inicio, Procesos, Capturar, Documentos y Menú. Dejar Pendientes visible en Inicio y Máquinas a un toque desde Capturar. Si el uso en planta se concentra en máquinas, comparar una variante que sustituya Procesos por Máquinas. |

**Tamaños para prototipar.** Desde 1200 px probar un lateral de 224 px que pueda reducirse a 64 px, recordando la preferencia. Entre 768 y 1199 px abrir un panel superpuesto con etiquetas. Por debajo de 768 px probar la barra inferior de cinco accesos. Son puntos iniciales. El cambio de modo debe ocurrir antes de que se recorten los controles. En el editor y los diagramas, plegar la navegación general y ofrecer «Volver a Documentos» o «Volver a Procesos» con los filtros previos.

## 3. Mejora por pantalla

| Área | Observación | Recomendación de diseño |
|---|---|---|
| Inicio con actividad | Se separan aprobación y avance de captura, una distinción valiosa que ocupa bastante espacio. | Abrir con «Continuar trabajando» y «Qué necesita tu atención». Mantener separados «Contenido por completar» y «Estado de aprobación». Al tocar un número, abrir la lista filtrada. |
| Pendientes | Las tarjetas de Inicio llevan a «Datos por validar» y «Pasos sin foto». El texto promete volver al mismo lugar al guardar. | Hacer visible Pendientes en el escritorio, con ambos filtros. Mantener el salto al campo exacto y comprobar la vuelta con registros reales. |
| Procesos | Hay cinco controles junto al título, más dos acciones de puesta en marcha. En móvil el alta de proceso queda junto al borde inferior. | Organizar por vistas y elegir una acción por vista. En Etapas, «Crear etapa». En Puesta en marcha, «Iniciar proceso». Sustituir «0 de 0» por una ayuda breve. |
| Nueva etapa | Cinco grupos mezclan identificación, levantamiento, SIPOC, actividades y conexiones. Varios campos aparecen sin nombre en la vista de accesibilidad inspeccionada. | Pedir nombre y sugerir código único y orden editables. Plegar los otros grupos, indicar campos obligatorios y vincular cada rótulo a su control. Comprobar foco y lectura por teclado. |
| Puesta en marcha | La hoja de ruta ya explica definir, levantar, validar y capacitar, pero se llega desde «Ver hojas de ruta». | Reutilizar esas cuatro fases como guía del proceso. Al volver, abrir la fase incompleta y explicar quién interviene a continuación. |
| Diagramas y SIPOC | Se ofrecen orientación, zoom, pantalla completa y varios formatos aun sin etapas. A 1024 px BPMN cae a otra fila. La tabla SIPOC vacía muestra solo encabezados. | Mientras falten etapas, mostrar «Crear etapa». Con datos, dejar visibles Ajustar y Pantalla completa. Agrupar los formatos en «Exportar» y explicar «SIPOC» con los cinco conceptos al abrirlo. |
| Productos y catálogos | El usuario encuentra «Productos», «Tipos de producto» y «Productos y servicios». Hay altas de etapas en más de una ruta. | Si comparten registros, usar un único formulario y nombre. Si pertenecen a ámbitos distintos, indicar «Catálogo de la empresa» o «Flujo de esta planta», con el efecto de editar cada uno. |
| Máquinas | «Anotar» ya permite escribir sin clasificar. La ventana de alta muestra siete campos aunque solo el nombre lleva asterisco. | Mantener el registro rápido. Pedir nombre, ofrecer una foto y plegar «Datos técnicos opcionales». Permitir abrir Capturar con la máquina ya seleccionada. |
| Captura, análisis y fuentes | «Subir», «Anotar», «Procedimientos importados» y «Fuentes» admiten material parecido. El análisis admite Excel y CSV. Subir anuncia otro conjunto de formatos. | Una entrada común con elección de propósito. Mostrar formatos y límite antes de seleccionar. Hacer explícito si se conserva el original, qué se analizará y si se enviará a IA externa. Mantener el consentimiento separado. |
| Biblioteca | A 390 y 1024 px se cortan valores de filtros. La biblioteca vacía informa que no hubo coincidencias aunque no hay documentos. | Mantener búsqueda y botón «Filtros» con cantidad activa. Usar filas completas en pantallas angostas. Distinguir «Crea tu primer documento» de «Sin resultados · Limpiar filtros». Aclarar qué genera «Fichas de la lista». |
| Lista maestra | Hay siete contadores, filtros y exportación incluso sin registros. | Tratarla como vista de control documental. Destacar vencidos y próximos a vencer cuando existan. Dejar exportaciones en un menú y explicar la diferencia entre aprobación y vigencia. |
| Editor POEV | Presenta 24 secciones. Indica 2 de 17 obligatorias con contenido y 7 automáticas. La vista amplia dedica espacio al diagrama sin pasos. En móvil hay una tira horizontal de secciones. | Usar grupos plegables, ir al siguiente pendiente y mostrar el diagrama al agregar pasos o solicitarlo. En móvil, «Secciones» abre un índice con nombres completos. Mantener Guardar siempre accesible. |
| Guía | Contiene ejemplos útiles y 12 reglas. El usuario debe salir a buscarlas. | Llevar al campo de acción el ejemplo «Así sí» y un contador según el límite configurado. Mantener la guía completa en Ayuda. |
| Configuración | Siete pestañas. A 1024 px Plantillas queda fuera de la primera vista. Secciones llegó a 5782 px de alto con una ventana de 768 px. | Índice de ajustes por tema, selector visible en tablet, filas plegables con resumen y acciones de guardado persistentes. Diferenciar «Cambios sin guardar» y «Guardado». |
| Administración y cuenta | «Borrar datos» aparece al mismo nivel que otras tareas de administración. La cuenta reúne sesión y contraseña. | Separar recuperación, importación y eliminación. Mostrar el alcance antes de aplicar un respaldo o activar un paquete. Mantener auditoría y acceso a la cuenta en lugares estables. |
| Búsqueda | La búsqueda global admite códigos, títulos, pasos y fuentes. | Mantenerla visible y agregar resultados agrupados de navegación, por ejemplo «Plantillas» o «Lista maestra». Conservar Escape, flechas y Enter. |

### Índice propuesto para el editor

1. **Identificación.** Tipo, etapa, título, productos y alcance.
2. **Preparación y seguridad.** Equipo, componentes, condiciones previas y protección personal.
3. **Paso a paso.** Acciones, fotos, decisiones, controles y diagrama bajo demanda.
4. **Evidencia y validación.** Parámetros, fuentes, registros, anexos, contradicciones y datos pendientes.
5. **Revisión y firmas.** Responsables, revisión, aprobación y vista final.

Esta agrupación cambia la navegación del editor. Conservar las secciones del formato final, su orden de salida, los campos obligatorios, la trazabilidad y las reglas de firma. Diferenciar «Contenido de plantilla», «Revisado» y «Por completar» para que el avance inicial sea comprensible.

## 4. Orden de implementación y prueba

**Primera entrega.** Resolver la etapa vacía en las tres rutas, simplificar Inicio, corregir el enlace oscuro y los filtros recortados. Separar biblioteca vacía de búsqueda sin resultados. Estas correcciones se pueden hacer con la navegación actual.

**Segunda entrega.** Probar el lateral y la barra inferior, unificar Capturar con rutas que conserven el contexto y simplificar Nueva etapa. Mantener las direcciones actuales de los enlaces y los permisos.

**Tercera entrega.** Reorganizar editor, diagramas y ajustes. Comprobar que un documento existente conserva todas sus secciones, adjuntos, origen, historial y criterios de aprobación.

### Prueba comparativa sugerida

Comparar la versión actual y la propuesta con cinco personas que no conozcan KAIROTH. Alternar cuál usan primero. Usar datos de ejemplo equivalentes en un entorno de prueba y registrar primer clic, tiempo, retrocesos, solicitudes de ayuda y resultado por tarea.

| Tarea sin ayuda | Criterio propuesto |
|---|---|
| Empezar un manual de envasado sin etapas creadas | Al menos 4 de 5 llegan al primer borrador en menos de tres minutos. |
| Registrar una nota sin saber a qué máquina corresponde | Al menos 4 de 5 encuentran la captura y guardan la nota en menos de 30 segundos. |
| Abrir una validación pendiente y volver | Se conserva el filtro y la posición en la lista. |
| Encontrar la versión vigente y distinguirla de un borrador completo | Las cinco personas identifican correctamente la versión aprobada. |
| Buscar una máquina y abrir su documentación | Comparar el tiempo en móvil con Máquinas en la barra y dentro de Menú. Mantener el acceso directo si ocultarlo perjudica el trabajo en terreno. |
| Encontrar Plantillas y volver sin cambiar nada | La opción es visible a 1024 px y el regreso conserva el contexto. |

Estas metas sirven para decidir qué versión adoptar. Aún no hay resultados de pruebas con usuarios.
