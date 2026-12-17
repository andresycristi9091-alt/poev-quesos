# Guía de supervisión

## Preparar la práctica

El perfil **Supervisor** administra la empresa completa. Elige **Supervisión de práctica** para limitar el acceso a un solo autor.

1. Inicia sesión con la cuenta administradora de tu empresa. En **Mi cuenta → Usuarios** crea una cuenta individual con el permiso **Supervisión de práctica** y cambio de contraseña obligatorio. Entrega la clave inicial por un canal privado. La cuenta consume un cupo interno.
2. En **Supervisión de práctica → Asignaciones y permisos** busca la cuenta recién creada, selecciona tu usuario como autor y guarda. Cada supervisor tiene un autor a la vez. Para retirar el acceso, selecciona **Sin acceso**. Los cambios de rol también quitan las asignaciones.
3. Deja **Crear productos propios** desactivado para una revisión sin edición. Si lo activas, la supervisora puede guardar borradores POEV propios con título, etapa, pasos y puntos clave desde su panel. El editor especializado y los catálogos de la empresa quedan fuera de ese permiso. Si el autor trabaja como editor, el administrador puede delegarle el control de este interruptor.
4. Los productos nuevos registran al creador. Para los documentos clásicos y multirrubro anteriores a la instalación, abre cada ficha en Supervisión, selecciona al autor y usa **Asignar autor**. La asignación se bloquea al iniciar el historial de la ficha. Las tareas de otras pantallas y los archivos no asociados quedan fuera de la bandeja.
5. Mantén un administrador de confianza. Este perfil conserva la administración de usuarios y asignaciones de toda la empresa. Si se requiere independencia entre la administración y el autor, usa cuentas separadas.

## Trabajar a distancia

- En la bandeja se pueden filtrar productos por autor, título, código y estado. La proporción de aprobados mide productos terminados sobre los visibles. Los contadores de actividad indican la última modificación de cada producto.
- Selecciona **Enviar avance** en un borrador. Cada envío mantiene una copia. La lista permite alternar el trabajo actual y las entregas, así como comparar entregas consecutivas.
- La supervisora abre el envío y puede seleccionar pasos, datos, fotografías y nodos del diagrama clásico. La referencia conserva el texto o ubicación de esa ronda. Los puntos sobre una fotografía se expresan como porcentajes desde la esquina superior izquierda.
- La supervisora valida el avance o pide cambios con un motivo. El autor edita en el documento original, responde y marca la corrección como atendida. La supervisora confirma o reabre la observación. Para continuar con una entrega pendiente se puede retirar y reenviar.
- **Solicitar revisión final** aplica los controles documentales y exige que las correcciones obligatorias estén resueltas. El supervisor puede pedir cambios, rechazar con motivo o aprobar la entrega exacta. Si el contenido cambió, retira o devuelve la solicitud y envía una nueva. La firma queda en el archivo de versiones del módulo correspondiente.
- El chat general es entre el autor y su supervisor. Los hilos por producto forman parte del historial del producto. Los participantes pueden responder o crear una tarea con fecha para el autor. Los avisos se consultan cada 20 segundos con la pestaña visible. Se necesita conexión. Una conversación no equivale a una decisión formal.

## Compartir por QR

En un producto aprobado y con autor, el administrador abre **Revisar y publicar por QR**. Comprueba la vista pública y verifica que las instrucciones sean completas y seguras para los operadores. Las fotos son opcionales. Publica y descarga el QR en SVG. Pruébalo en una ventana privada antes de imprimirlo.

Quien posea el enlace podrá consultar código, título, versión, acciones, puntos clave y fotos incluidas sin cuenta. Evita datos privados. La ficha es un resumen operativo y puede omitir información del procedimiento completo. El servidor consulta la publicación y el estado de la empresa en cada solicitud. Las vistas abiertas vuelven a comprobar la vigencia cada minuto. Las copias descargadas o fotografiadas por terceros no se pueden retirar.

Una nueva aprobación requiere volver a publicar para actualizar la ficha. Se conserva el QR al actualizar una publicación activa. **Retirar publicación** invalida el enlace y una publicación posterior genera otro. Los QR internos impresos antes de esta función siguen abriendo la capacitación privada. Sustitúyelos por los QR generados desde Supervisión.

## Despliegue y verificación

La primera ejecución de la API instala las tablas sv_vinculos, sv_productos y sv_envios. Inclúyelas en las copias de seguridad de PostgreSQL junto con documentos, usuarios, archivos y tablas multirrubro. El respaldo documental del cliente no reemplaza esa copia. El cambio de formato de la cookie exige volver a iniciar sesión. Multirrubro requiere las migraciones de ese módulo y el permiso de licencia de control.

Para probar localmente usa npm test y npm run test:e2e con Playwright y Chromium disponibles. Si Chromium está instalado en el sistema se puede indicar su ruta mediante CHROMIUM_PATH. El servidor local usa una base temporal con datos ficticios. Las pruebas no aplican cambios sobre la empresa de producción.
