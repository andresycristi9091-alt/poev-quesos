# Kairoth · Auditoría de diseño y experiencia de uso
**22 de diciembre de 2026** · Sistema completo: 43 pantallas, los diálogos principales, el inicio de sesión y Kairoth Terreno

## Cómo se hizo

- Cada pantalla se abrió con datos ficticios y se midió en el navegador: ancho sobrante, contraste (WCAG AA), letra menor de 12 px, textos cortados y zonas de toque.
- Se revisó además a la vista en teléfono, tablet y computador, en tema claro y oscuro.
- Los mismos programas midieron el antes y el después, con los mismos datos.
- **Límite:** se usó Chromium con pantalla táctil simulada. Falta comprobarlo en teléfonos físicos y con personas que trabajen en planta (ver «Pendiente»).

## Resultado medido

42 pantallas, usuario supervisor:

| | Antes | Después |
|---|--:|--:|
| **Teléfono (390 px)** | | |
| Textos de menos de 12 px | 261 | 0 |
| Botones y enlaces de menos de 44 px | 150 | 54 |
| Textos con contraste insuficiente (claro + oscuro) | 5 | 0 |
| Alto de Inicio | 6.615 px | 4.787 px |
| Pantallas sin título principal | 1 | 0 |
| **Computador (1440 px)** | | |
| Textos de menos de 12 px | 300 | 0 |
| Textos con contraste insuficiente (claro + oscuro) | 5 | 0 |

De los 54 que siguen bajo 44 px, 29 son enlaces de 38 a 42 px de alto. Los otros son las 14 columnas del gráfico de actividad (19 px de ancho por 169 de alto) y 11 enlaces dentro de un diagrama, que se amplía con los botones de zoom o a pantalla completa.

**Ancho:** 43 pantallas en 11 tamaños (de 320×640 a 1920×1080, incluido el teléfono acostado) son 473 combinaciones, y ninguna se sale del ancho. También se probó con la letra al 125 %.

## Hallazgos y cambios

### Errores que afectaban el trabajo
| Hallazgo | Cambio |
|---|---|
| **El cursor saltaba solo.** Al abrir un formulario, el foco volvía al primer campo un instante después. Quien ya escribía en otro juntaba dos respuestas en uno (ej.: «Jefe de recepciónLeche cruda» como responsable). Era más fácil que pasara en un equipo lento | Todos los formularios usan la misma función, que respeta a quien ya empezó a escribir |
| **Los avisos nunca llegaban en Android**, aunque se activaran: el sistema rechaza la forma en que se pedían, sin mostrar el error | Se envían por el service worker y al tocarlos abren su pantalla |
| **«Atrás» de Android salía de la pantalla** con un formulario o el menú abiertos, y se perdía lo que se estaba viendo | Cierra primero lo que está encima. Un editor con cambios pregunta antes |
| En tema oscuro algunos botones no se distinguían del fondo | Colores propios para el tema oscuro, comprobados |
| La cabecera se salía del ancho en tablet | Reordenada. El buscador conserva su tamaño |
| En el teléfono se cortaba la matriz de riesgos | Se ajusta al ancho |
| Si el servidor no respondía, quedaban una barra vacía y un buscador que no funcionaba | Solo el motivo y «Reintentar» |
| El aviso de versión nueva salía cortado en el teléfono, no llegaba a una pantalla abierta por primera vez y aparecía de más justo después de publicar | Se lee completo y avisa solo a la pantalla que quedó atrás |

### Navegación
- **Teléfono**: cabecera con el nombre de la pantalla y una flecha para volver a la lista con sus filtros; barra inferior con cinco accesos; el menú sube desde abajo con todas las secciones, el buscador y la cuenta.
- **Tablet y teléfono acostado**: columna de accesos al costado, siempre a la vista.
- **Computador**: lateral por grupos, con la ayuda y la app en su propio grupo.

### Sistema visual
- Una sola escala de letra, espacios, bordes y sombras. Todo lo que se despliega usa el mismo signo.
- **El dorado marca la acción principal**: el botón Capturar del menú y una sola acción en el contenido de cada pantalla. Dentro de los menús las opciones son neutras.
- Los estados llevan siempre su nombre, nunca solo color. Las barras de avance usan colores distinguibles con daltonismo, comprobados con un validador.
- Íconos dibujados en vez de emojis, que cada teléfono mostraba distinto.
- Una tipografía variable reemplaza cuatro archivos.

### Pantallas
- **Inicio**: la tarea siguiente ocupa el primer lugar, con su avance; después las cifras que llevan a su lista.
- **Tablas**: en el teléfono cada fila es una tarjeta con sus datos rotulados.
- **Formularios**: los campos de una misma fila tienen el mismo ancho y alineación. Los cuadros cortos ya no se estiran a todo el ancho del computador.
- **Flujos de aprobación**: el formulario usa los nombres de los permisos (Supervisor, Creador de documentos) en vez de los códigos internos.
- **Mapa de procesos, mapa de calor, ficha de etapa y ficha de documento**: rediseñados para leerse de un vistazo.

### App del teléfono
Todo el sistema se instala como app en Android y iPhone. Qué hace: [`FUNCIONES.md`](FUNCIONES.md), «App del teléfono». Cómo está armada: [`MOVIL.md`](MOVIL.md).

## Qué no cambió
Servidor, base de datos, permisos, reglas de aprobación, firmas, versiones, direcciones de las pantallas y formato de los documentos impresos.

## Pendiente
1. **Teléfonos físicos.** Instalar la app en un Android y un iPhone, recibir un aviso, sacar una foto y usar «atrás».
2. **Personas.** Las metas de la prueba con cinco usuarios de [`AUDITORIA_UX.md`](AUDITORIA_UX.md) siguen sin medirse. Son la única forma de saber si el cambio ayuda de verdad.
3. **Play Store.** El archivo de Android se descarga del sitio. Publicarlo en la tienda requiere una cuenta de desarrollador ([`android/README.md`](../android/README.md)).
