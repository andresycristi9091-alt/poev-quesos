# Kairoth en el ecosistema Aether: la Supersuite como habilitante

Kairoth es un producto de Aether. Una sola instalación (www.kairoth.online) atiende a **varias empresas**: cada una ve solo sus documentos, procesos, fotos, configuración y auditoría, y tiene un cupo de **3 usuarios por defecto**, ampliable por orden firmada.

Igual que en Aether, **Kairoth no tiene superusuarios ni pantalla de plataforma**. Crear una empresa y su primer acceso, suspenderla, reactivarla, ajustar su tope de accesos o recuperar el acceso de su administrador son **órdenes firmadas que manda la Supersuite**. Dentro de cada empresa, su administrador crea y administra a sus propios usuarios hasta completar el tope.

---

## 1. Configuración (Vercel → Settings → Environment Variables, tipo «Sensitive»)

| Variable | Obligatoria | Para qué |
|---|---|---|
| `SUPERSUITE_WEBHOOK_SECRET` | Sí, para recibir órdenes | Secreto compartido con la Supersuite para firmar las órdenes. Sin ella, `/api/supersuite/ordenes` responde 503 y no se puede crear ninguna empresa. Generarlo con `openssl rand -base64 48`. |
| `SUPERSUITE_URL` | No | Dirección de la Supersuite para la telemetría (fichas de empresa, eventos y presencia). |
| `SUPERSUITE_KEY` | No | Llave de ingesta de Kairoth en la Supersuite (cabecera `X-Api-Key`). Sin `SUPERSUITE_URL` y `SUPERSUITE_KEY` la telemetría no hace nada. |
| `KAIROTH_MAX_ACCESOS` | No | Techo de accesos para las órdenes **sin plan** (una orden con `plan` usa el cupo del plan). Admite entre 3 y 100000, por defecto 3. Las empresas existentes mantienen su cupo hasta recibir una orden. |
| `KAIROTH_URL` | No | Dirección pública para armar los enlaces de activación (por ejemplo `https://www.kairoth.online`). Si falta, se usa el dominio por el que llegó la orden. |

En la Supersuite, Kairoth se registra como un proyecto más del ecosistema con:

- **URL de órdenes:** `https://www.kairoth.online/api/supersuite/ordenes`
- **Secreto de firma:** el mismo valor de `SUPERSUITE_WEBHOOK_SECRET`.
- **Llave de ingesta** (opcional): la que se pone en `SUPERSUITE_KEY`.

> Nunca escribir estos valores en el código, en un correo ni en un chat. Si el secreto se filtra, cambiarlo en Vercel y en la Supersuite a la vez.

## 2. Contrato de las órdenes

Es el mismo protocolo con el que la Supersuite manda órdenes a Aether.

**Pedido:** `POST /api/supersuite/ordenes`

```json
{ "id": "ord_123", "tipo": "empresa.crear", "clienteId": null,
  "datos": { "razonSocial": "Panadería Las Rosas", "usuario": "camila.rojas" },
  "creadaEn": "2026-12-15T12:00:00.000Z", "intento": 1 }
```

Cabecera `X-Supersuite-Firma: t=<segundos unix>,v1=<firma>`, donde `firma = HMAC-SHA256(SUPERSUITE_WEBHOOK_SECRET, "<t>.<cuerpo exacto>")` en hexadecimal. Se rechaza una firma de más de 5 minutos.

**Respuesta:** `200 { "ok": true|false, "mensaje": "…", "datos": { … } }`. `ok: false` con 200 significa que la orden llegó bien pero no se pudo aplicar (el mensaje dice por qué). `401` firma inválida o vencida, `400` cuerpo inválido, `413` cuerpo de más de 256 KB, `503` Kairoth sin `SUPERSUITE_WEBHOOK_SECRET`.

Todas las órdenes son **idempotentes**: si la confirmación se pierde y la Supersuite reentrega la misma orden (mismo `id`), no se vuelve a aplicar, aunque llegue mucho después. Las que cambian algo quedan registradas en la tabla `ordenes` (en las de sesiones y claves, dentro de la misma transacción que el cambio): un `cuenta.suspender` que llega tarde no deshace un `cuenta.reactivar` posterior, y un `usuario.restablecer` reentregado no borra la clave que la persona ya creó (si aún no la creaba, responde un enlace nuevo y el anterior deja de servir). Un `id` ya usado por otro tipo de orden se rechaza. El registro nunca guarda enlaces de activación. Cada orden aplicada queda además en la auditoría de la empresa como usuario `supersuite`.

### Órdenes que entiende Kairoth

| `tipo` | `clienteId` | `datos` | Qué hace |
|---|---|---|---|
| `ping` | — | — | Comprueba la conexión. Responde la versión de Kairoth. |
| `empresa.crear` | — | `razonSocial` (o `nombre`); usuario del administrador en `usuario`, `adminUsuario`, `correoDueno`, `adminCorreo` o `nombreDueno`; opcionales `rut`, `plan` (`basico` 3, `equipo` 25, `organizacion` 250 o `corporativo` 5000 accesos), `usuariosMax` (hasta el cupo del plan, que es el valor por omisión; sin plan, 1 a `KAIROTH_MAX_ACCESOS`, por omisión 3) y `adminClave` | Crea la empresa y su administrador. **Sin `adminClave`** la respuesta trae `enlaceActivacion` (un solo uso, vence en 7 días) para que la persona cree su contraseña. **Con `adminClave`** entra con esa clave y debe cambiarla en el primer ingreso (hasta entonces es solo lectura). Responde `datos.empresaId` (por ejemplo `emp_1a2b3c4d5e`), que es el `clienteId` de las demás órdenes. Si la misma orden llega de nuevo y el administrador aún no activa su cuenta, responde un enlace nuevo. Si trae `correoDueno` (o `adminCorreo`) válido y libre, queda además como correo de inicio de sesión de esa cuenta. |
| `limites.ajustar` | empresa | `plan` y/o `usuariosMax` (hasta el cupo del plan indicado o, si no se indica, del que ya tiene la empresa; sin plan, 1 a `KAIROTH_MAX_ACCESOS`) | Cambia el plan y el tope de accesos. No baja de los usuarios que ya tiene la empresa: primero su administrador debe borrar alguno. No existe «sin tope». |
| `cuenta.suspender` | empresa | `motivo` (opcional) | Sus usuarios pierden el acceso en segundos (como máximo 15; al entrar ven «El acceso de tu empresa a Kairoth está suspendido»). No se borra nada. |
| `cuenta.reactivar` | empresa | — | Devuelve el acceso con todo como estaba. |
| `sesiones.cerrar` | empresa | `usuario` (opcional) | Cierra las sesiones de toda la empresa o de un usuario: deben volver a entrar. |
| `usuario.restablecer` (o `acceso.restablecer`) | empresa | `usuario` (opcional; sin él, el primer administrador) | Para quien perdió su clave (por ejemplo el único administrador): la clave anterior deja de servir, se cierran sus sesiones, se le quita el bloqueo por intentos fallidos y la respuesta trae un enlace de activación nuevo. |
| `planes.listar` | — | — | Responde los planes con su cupo de accesos y el techo para empresas sin plan. |
| `ficha.sincronizar` | empresa u omitido (todas) | — | Reenvía a la Supersuite la ficha de la empresa (o de todas). Necesita `SUPERSUITE_URL` y `SUPERSUITE_KEY`. |
| `modulos.listar` | — | — | Kairoth no tiene planes ni módulos: responde una lista vacía y el tope de accesos. |
| `modulo.activar`, `modulo.desactivar`, `plan.cambiar` | — | — | Responden `ok: false`: cada empresa tiene Kairoth completo; lo único ajustable es el tope de accesos. |

Cualquier otro `tipo` responde `ok: false` («Kairoth todavía no sabe aplicar…»).

## 3. Ciclo de vida de una empresa

1. **La Supersuite manda `empresa.crear`.** Kairoth responde el `empresaId` y el enlace de activación.
2. **Se entrega el enlace al administrador** (por ejemplo, al compañero que va a usar Kairoth). Al abrirlo, ve el nombre de su empresa y su usuario, crea su contraseña y entra. El enlace sirve una sola vez.
3. **El administrador crea hasta 2 usuarios más** en su botón de usuario (arriba a la derecha) → *Usuarios*, con el rol que corresponda (administrador, aprobador, editor o solo lectura). La pantalla muestra «1 de 3 accesos»; al completar el tope ya no ofrece agregar. Borrar un usuario libera su acceso.
4. **Configura su empresa:** *Más → Configuración → Empresa y formato* (razón social, logo, firmantes) y, si quiere, importa la configuración estándar desde otra empresa (*Más → Respaldo → Configuración de la planta*). Una empresa nueva parte con valores genéricos, no con los de otra empresa.
5. **Durante el uso:** `limites.ajustar`, `cuenta.suspender`, `cuenta.reactivar`, `sesiones.cerrar` y `usuario.restablecer` desde la Supersuite, cuando haga falta.

Los **nombres de usuario son únicos en toda la plataforma** (se ingresa solo con usuario y contraseña, sin código de empresa). Se recomienda `nombre.apellido` o el correo.

## 4. La empresa que ya existía (`principal`)

Al desplegar esta versión, la primera llamada a la API migra la base **una sola vez** (en una transacción, con candado para que dos instancias no lo hagan a la vez):

- Todos los datos, fotos, usuarios y la auditoría que ya existían quedan en la empresa **`principal`** («ALSUR SPA»). Nadie pierde nada ni su sesión.
- Los valores de la planta de quesos que antes estaban fijos en el código (nombre de la empresa, firmantes, lema, campos de producto, ejemplos de la guía) se guardaron en la configuración de `principal` solo donde no tenía valores propios. Así `principal` se ve igual que antes y las empresas nuevas parten genéricas. Desde la Fase 3 el código ya no los trae: la migración nombra «Empresa principal» a una base de una sola planta, y esos valores se aplican a mano con `node scripts/legado-principal.js` si alguna vez se restaura una base así.
- Si `principal` ya tenía más de 3 usuarios, los conserva todos, pero no puede agregar más hasta bajar de 3.
- **Solo la aplica producción.** En Vercel, las vistas previas de cada rama usan la misma base que producción: si una vista previa migrara, www.kairoth.online seguiría con el código anterior contra el esquema nuevo y dejaría de guardar. Por eso una vista previa (o `vercel dev`) sobre una base sin migrar responde error y no toca nada; la migración ocurre con el primer pedido después de publicar en `main`. Para migrar una base de prueba propia (por ejemplo una rama de Neon), definir `KAIROTH_MIGRAR=1` en ese entorno.
- **Después de migrar no se puede volver a la versión anterior** (rollback en Vercel): el código anterior no entiende el esquema por empresa. Si hiciera falta, restaurar también la base al momento previo (*Neon → Branches → Restore*). Antes de publicar, conviene crear una rama de respaldo en Neon.

Para que la Supersuite la conozca, mandar `ficha.sincronizar` sin `clienteId` (envía las fichas de todas las empresas) y usar `principal` como `clienteId` en sus órdenes.

## 5. Camino manual (sin los botones de la Supersuite)

`scripts/orden.js` firma y manda una orden igual que la Supersuite. El secreto se lee **solo** de la variable de entorno (nunca como argumento, para que no quede en el historial):

```bash
export SUPERSUITE_WEBHOOK_SECRET='<el mismo valor que tiene Kairoth en Vercel>'
```

```bash
npm run orden -- --url https://www.kairoth.online --tipo ping
```

```bash
npm run orden -- --url https://www.kairoth.online --tipo empresa.crear --datos '{"razonSocial":"Panadería Las Rosas","usuario":"camila.rojas"}'
```

```bash
npm run orden -- --url https://www.kairoth.online --tipo usuario.restablecer --empresa emp_1a2b3c4d5e
```

```bash
npm run orden -- --url https://www.kairoth.online --tipo cuenta.suspender --empresa emp_1a2b3c4d5e --datos '{"motivo":"terminó el semestre"}'
```

Con `--id <id>` se repite una orden anterior: `empresa.crear` con el mismo id no crea otra empresa (y, si el administrador no ha activado su cuenta, entrega un enlace nuevo).

## 6. Telemetría hacia la Supersuite

Solo con `SUPERSUITE_URL` y `SUPERSUITE_KEY`. Nunca frena ni hace fallar a Kairoth: cada envío tiene 4 segundos de tope y un fallo solo queda en el registro del servidor.

- **Ficha de cada empresa** (`/ingesta/clientes`): id de la empresa, nombre, estado (activa o suspendida), fecha de alta, áreas de Kairoth y usuarios usados / tope. Se envía al crearla, al cambiar su estado o su tope y al crear o borrar usuarios.
- **Eventos** (`/ingesta/eventos`): id de la empresa, id numérico del usuario, área (procesos, documentos, productos, fuentes, archivos o plataforma) y operación (crear, modificar, aprobar…). Salen de la auditoría; los intentos de ingreso fallidos y los errores del navegador no se envían.
- **Presencia** (`/ingesta/presencia`): id de la empresa y del usuario, como máximo una vez por minuto.

**Nunca salen** nombres de personas, correos, contenido de documentos, fotos ni archivos.

## 7. Pruebas

`npm test` corre las pruebas con un Postgres en memoria (PGlite), sin tocar Neon: migración desde el esquema anterior (y que repetirla no cambia nada), aislamiento entre empresas (documentos, configuración, fotos, auditoría, usuarios y estado del sistema), tope de 3 accesos, órdenes de la Supersuite (firma, reentrega, enlace de un solo uso, límites, suspensión, sesiones, restablecer) y que la telemetría solo lleve ids.

## Cuentas que trabajan en varias empresas

Una persona tiene **una sola cuenta** (usuario, contraseña y, si quiere, un correo con el que también entra). Para trabajar en otra empresa, el supervisor de esa empresa crea en «Mi cuenta → Usuarios» un **enlace de invitación** (un solo uso, 7 días) con el permiso que tendrá allí. La persona lo abre, entra con su cuenta de siempre y queda como miembro: ocupa un acceso de esa empresa y cambia de empresa desde «Mi cuenta». Los datos de cada empresa siguen separados.

- `usuario.restablecer` y el enlace de activación solo actúan sobre cuentas **propias** de la empresa (no sobre quienes se unieron desde otra); `datos.usuario` puede ser el nombre o el correo.
- `sesiones.cerrar` también cierra las sesiones que los miembros externos tienen abiertas **en esa empresa**, sin tocar las de su empresa de origen.
- Las cuentas de la ficha (`usuarios`) cuentan a los miembros externos, porque usan un acceso.

