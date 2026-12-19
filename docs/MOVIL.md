# Kairoth Terreno · la app del celular

Dirección: **`/movil/`** (en producción, https://www.kairoth.online/movil/). En el PC, **Capturar** muestra un código QR que abre esta dirección.

## Para qué sirve
En el celular se anota. En el PC se ordena.

| Botón | Qué hace |
|---|---|
| **Foto** | Abre la cámara. Se pueden sumar más fotos y una descripción. «Elegir fotos de la galería» acepta varias a la vez |
| **Nota** | Texto de hasta 2.000 caracteres, que se puede dictar con el micrófono del teclado, y fotos opcionales |
| **Proceso** | Nombre del proceso y pasos en orden, cada uno con su texto y sus fotos. Los pasos se suben, bajan o quitan. Se guarda mientras se escribe |
| **Archivo** | PDF, Word, Excel, CSV o texto de hasta 4 MB. Una imagen elegida aquí se guarda como foto |

«Anotando para» fija una etapa o máquina para lo que se anote después. Lo mismo se puede cambiar en cada registro.

## Cómo instalarla
- **Android (Chrome):** abre `/movil/` y toca «Instalar en el teléfono» o, en el menú del navegador, «Agregar a la pantalla principal».
- **iPhone (Safari):** botón Compartir → «Agregar a inicio».

Se instala como una app aparte, llamada «Terreno», con accesos directos a Foto, Proceso y Nota. Se entra con el mismo usuario y la misma contraseña del PC.

## Sin conexión
- Todo se guarda primero en el teléfono, en IndexedDB y con las fotos. Con red se envía al momento. Sin red queda en cola y se envía solo cuando vuelve la conexión, al volver a la app, cada 30 segundos o al tocar el indicador de arriba.
- La app abre sin red: el service worker guarda `/movil/` y sus archivos.
- Un registro a medio hacer sobrevive a que el teléfono cierre la app: al volver, se ofrece «Continuar».
- Las fotos se reducen a 1.600 px en el teléfono antes de guardarlas.

## Qué llega al PC
Cada registro se convierte en una nota de `config/notas` en estado `por-clasificar`, con el mismo formato que «Anotar» de la app completa. Aparece en **Bandeja → Por clasificar** de la misma persona. Lleva además estos campos:

- `origen: 'movil'`, `tipo` (`foto`, `nota`, `proceso` o `archivo`) y `ctx` (`etapa`, `maquina` y `desde: 'movil'`);
- `fotos`: todas las fotos, cuando hay más de una (`foto` sigue siendo la primera);
- `titulo` y `pasos: [{texto, fotos}]` en un proceso; `texto` lleva además un resumen numerado;
- `archivo: {id, nombre, mime, tam}` en un archivo.

Al clasificar en el PC:
- un **proceso** pasa al documento elegido como pasos, en el mismo orden y con la primera foto de cada uno. Quedan en el documento cuando se toca Guardar;
- un **archivo** se propone como evidencia: se crea una fuente «Observado en planta», por revisar, con el archivo adjunto.

El celular muestra después si lo enviado quedó «Ordenado en el PC» o «Descartado en el PC».

## Seguridad
- Usa las mismas sesiones, permisos y API que la app completa (`/api/auth`, `/api/blob`, `/api/db`). No cambia el servidor, el esquema ni la CSP.
- Cada registro lleva la persona y la empresa de la sesión, y solo se envía con esa misma sesión. Si otra persona entra en el teléfono, lo de la anterior espera a que esa persona vuelva a entrar.
- Reenviar no duplica: la nota se escribe con `previos: {id: null}`. Si el servidor ya la tiene, la app lo detecta y la da por enviada.
- Los usuarios de consulta, y quien debe cambiar su contraseña, no pueden anotar.

## Pruebas
`test-e2e/movil.test.js` cubre:
- nota, foto y proceso de principio a fin hasta los pasos guardados en el documento;
- un proceso a medio hacer que sobrevive a cerrar la app;
- sin red: foto en cola, la app que abre igual y el envío al volver la conexión;
- la separación entre personas en un mismo teléfono;
- el usuario de consulta.
