# Jiāyóu en Konae

La PWA se publica como una app pública. En `/editor.html`, una cuenta de la app con permiso de edición puede corregir palabras, caracteres y temas. Revisar → Publicar guarda el diccionario en SQLite y activa la versión completa. Quien estudie la recibe al abrir la PWA con conexión. Las listas descargadas se pueden seguir usando sin conexión.

## Cuentas de alumnos

La bienvenida y **Opciones → Cuenta** permiten entrar o crear una cuenta. Como invitado puedes estudiar sin registrarte. El navegador guarda tu progreso y tus listas hasta que inicies sesión o borres los datos del sitio.

En **Crear cuenta → Sin contraseña** escribe tu nombre y guarda la clave de acceso que te ofrece el dispositivo. Para volver, elige **Iniciar sesión → Entrar sin contraseña**. Si prefieres usar correo, elige **Con correo electrónico** al registrarte y **Entrar con correo** al volver. Crear otra cuenta con el mismo nombre abre un perfil distinto. Para añadir una clave a tu cuenta, abre **Opciones → Cuenta → Gestionar claves de acceso**. Usa el dominio donde registraste la clave.

Jiāyóu consulta los métodos disponibles con `miniapp.auth.options()`. En una instalación existente, abre **Access → Sign-in**, elige **Open** y activa **Let people create an account with only a passkey**. Conserva el acceso con correo y contraseña. El primer despliegue usa [konae.json](konae.json). Los siguientes conservan los ajustes de Konae. La beta privada mantiene el acceso por invitación y no sincroniza el progreso.

Para activar Google en `jiayou.konae.app`:

1. Crea un cliente OAuth de aplicación web en Google Cloud. Registra `https://jiayou.konae.app/_konae/auth/google/callback` como URI de redirección. Para otro dominio, consulta `modules.auth.current.redirectUris` en `modules_read`.
2. Guarda el ID y el secreto en **Access → Sign-in** o usa estos comandos. El CLI pide cada valor por separado.

   ```sh
   konae secret set google_client_id --dir konae
   konae secret set google_client_secret --dir konae
   ```

3. Activa Google en Konae. Al volver a abrir **Cuenta**, Jiāyóu mostrará **Continuar con Google** sin tener que publicar otra versión.

Las acciones de aprendizaje y de listas usan el ID de la sesión de Konae. Al entrar, Jiāyóu combina el historial por ID de evento y las listas por ID de lista y palabra. Si dos listas distintas se llaman igual, la segunda recibe un número. La cuenta conserva sus niveles y su ritmo de estudio si ya los tenía. En una cuenta nueva, Jiāyóu copia los del navegador.

`study.read` devuelve los cambios desde la última sincronización. `study.save` guarda una fila por palabra y lista. Al quitar una palabra, la fila conserva el cambio para que los demás dispositivos también la quiten al volver a conectarse. Cerrar sesión abre un perfil de invitado vacío. Las descargas y las sesiones a medias quedan en el dispositivo. La sincronización no da permisos sobre el diccionario.

## Primera publicación

Desde la raíz del repositorio, con Node.js 24 o posterior y el CLI de Konae 0.30.0 o posterior:

```sh
npm ci
npm run build:konae
npm run seed:konae
konae login --dir konae --url https://app.konae.es --browser
konae publish --dir konae
konae push --dir konae
```

Comprueba que la publicación apunta a `jiayou.konae.app` y que la base publicada está vacía antes de ejecutar `konae push --dir konae --yes`. La base inicial combina `content/snapshot.json` con las fichas sin nivel de `apps/web/src/data/commonCharacters.json`.

## Actualizar el formato de caracteres

En una base local anterior a la división por nivel, para el servidor de desarrollo y ejecuta `npm run migrate:konae-characters`. El comando crea una copia en `konae/.konae/backups/` y migra las publicaciones en una transacción. Comprueba que cada ficha conserve sus campos y su posición. Puedes repetirlo sin volver a convertir las publicaciones. Las bases nuevas ya usan este formato.

La migración local no toca la instalación pública. Para una instalación existente, publica juntos el esquema, las acciones, el editor y la PWA. El nuevo lector admite publicaciones antiguas. La siguiente publicación desde el editor genera las seis listas y el índice a partir de los datos de esa instalación. Evita sustituir la base pública con una copia local que pueda tener otra versión o carecer de progresos recientes.

## Caracteres fuera de HSK

En una base local que ya separa los niveles, ejecuta `npm run migrate:konae-common` para incorporar las 3.850 fichas sin nivel. El comando guarda una copia en `konae/.konae/backups/` y crea una versión del diccionario. Si esa versión ya incluye las fichas, repetir el comando conserva las correcciones del editor. Las bases nuevas las incluyen desde el principio.

La app y el editor leen las fichas sin nivel de la lista `characters` de SQLite. El manifiesto de cada versión guarda su recuento en `charIndex.common.count`. El índice `charIndex` conserva los 2.650 caracteres HSK para que los lectores anteriores puedan seguir usándolo.

## Dar o quitar acceso al editor

Cualquier persona puede estudiar. Para entrar en `/editor` o `/editor.html` hace falta una cuenta de Jiāyóu cuyo ID esté en `dictionary_editors`. El servidor comprueba ese ID en cada operación que modifica el diccionario.

1. En **Access → Users**, copia el ID de la cuenta. Las cuentas con passkey pueden compartir nombre. Comprueba el ID con la persona antes de concederle acceso. Si aún no tiene cuenta, la persona puede registrarse en Jiāyóu.
2. En **Data → Live app**, abre la tabla `dictionary_editors`.
3. Para dar acceso, pulsa **Insert row** y pega el ID en `user_id`. Para retirarlo, usa **Delete row** en la fila de esa cuenta. La persona conserva su cuenta, sus listas y su progreso.

Al volver a **Opciones**, las personas con permiso verán **Editor de contenidos**. Si retiras el permiso mientras alguien edita, el servidor rechazará la siguiente publicación.

Desde el MCP de Konae, usa `app_users_list` con `manage_users` para localizar el ID por correo. Si ya tienes el ID, puedes ir directamente a `database_execute` con `write`. Para conceder acceso, ejecuta:

```sql
INSERT OR IGNORE INTO dictionary_editors (user_id) VALUES ('ID_DE_LA_CUENTA');
```

Para retirarlo, ejecuta:

```sql
DELETE FROM dictionary_editors WHERE user_id = 'ID_DE_LA_CUENTA';
```

Comprueba el resultado en la misma tabla. Los permisos del MCP controlan lo que puede hacer el agente en Konae. Jiāyóu decide qué acciones requieren el permiso de edición.

## Desplegar cambios de código

Desde la raíz del repositorio, ejecuta `npm run deploy:konae`. El comando compila la PWA y el editor, y reutiliza la credencial local de Konae mientras siga vigente. Konae conserva el diccionario publicado. Publica las correcciones del diccionario desde `/editor.html`.

## Prueba local

```sh
npm run build:konae
npm run seed:konae
konae dev --dir konae
```

`seed:konae` se ejecuta una vez sobre una base local vacía. Usa la cuenta de prueba de `konae dev` y añade su ID a `dictionary_editors` con `konae sql --dir konae`. El Kernel de desarrollo limita las conexiones al mismo origen, por lo que audio y trazos remotos se comprueban en un Kernel con la configuración de publicación.

La app guarda los MP3 en `study_media`. La consulta pública `media.read` devuelve hasta 24 audios por petición. Publicar el código conserva los MP3. Para actualizar las grabaciones, consulta [las instrucciones de audio](../docs/audio.md). Solo los trazos de los paquetes opcionales usan la revisión fijada del repositorio. Los diccionarios, las cuentas editoriales y las reglas de acceso viajan al exportar la app desde Konae.
