# Kairoth para Android

Proyecto mínimo que empaqueta la app web como aplicación de Android. No tiene pantallas propias: abre
https://www.kairoth.online a pantalla completa con [Trusted Web Activity](https://developer.chrome.com/docs/android/trusted-web-activity),
la misma técnica que usa Bubblewrap. Por eso **no hay que publicar un APK nuevo cuando cambia la app**: se actualiza sola con cada despliegue.

- Archivo publicado: `public/descargas/kairoth.apk` (se descarga desde *Menú → App del teléfono*).
- Identificador: `online.kairoth.app`. Android 7 o posterior.
- Atajos del ícono (Capturar, Pendientes, Documentos, Terreno): `app/src/main/res/xml/accesos.xml`.

## La clave de firma

El APK va firmado con una clave privada que **no está en el repositorio** (`.gitignore` la excluye). La guarda el responsable del proyecto.
Sin esa clave no se puede publicar una actualización que se instale encima de la actual: quien ya tenga la app tendría que desinstalarla.

El sitio declara qué certificado reconoce en `public/.well-known/assetlinks.json`. Si la firma y ese archivo no calzan, la app se abre con
la barra del navegador a la vista. `test/app-telefono.test.js` compara los dos y falla si dejan de calzar.

## Cuándo hay que generar un APK nuevo

Solo si cambia algo de este proyecto: el ícono, el nombre, los atajos, el dominio o la versión de Android que exige Play Store.

1. Instala JDK 17 y el SDK de Android (plataforma 36 y build-tools 36). Acepta sus licencias.
2. En `app/build.gradle` sube `versionCode` (entero, siempre mayor) y `versionName`.
3. Crea `android/firma.properties` con la ubicación y la contraseña de la clave:
   ```
   archivo=/ruta/segura/kairoth-app.keystore
   alias=kairoth
   clave=…
   ```
4. Compila desde `android/`:
   ```bash
   gradle assembleRelease
   ```
5. Copia el resultado y comprueba que el sitio lo reconoce:
   ```bash
   cp app/build/outputs/apk/release/app-release.apk ../public/descargas/kairoth.apk
   ```
   ```bash
   node --test ../test/app-telefono.test.js
   ```

## Si se publica en Play Store

Play Store vuelve a firmar la app con su propia clave. Copia la huella SHA-256 que muestra en *Integridad de la app* y agrégala a la lista
`sha256_cert_fingerprints` de `assetlinks.json`, sin quitar la que ya está. Play Store pide un archivo `.aab`: `gradle bundleRelease`.

## iPhone

No hay archivo para instalar: Apple solo admite apps desde App Store. En iPhone y iPad la app se agrega desde Safari
(Compartir → Agregar a inicio) y funciona igual, a pantalla completa.
