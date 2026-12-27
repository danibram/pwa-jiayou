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

Comprueba que la publicación apunta a `jiayou.konae.app` y que la base publicada está vacía antes de ejecutar `konae push --dir konae --yes`. El comando `npm run seed:konae` aplica el esquema actual y copia la publicación de `content/seed.sqlite`. Si ya hay una publicación local, el comando se detiene.

## Actualizar la base inicial

Usa una copia SQLite que contenga la publicación revisada que quieras distribuir. Para exportar la última versión de una instalación local, ejecuta desde la raíz del proyecto:

```sh
npm run seed:export -- konae/data/database.sqlite content/candidata.sqlite
```

El destino debe ser un archivo nuevo. Para probar esa copia en otra carpeta, ejecuta `npm run seed:konae -- .cache/prueba-diccionario content/candidata.sqlite`. El exportador comprueba las fichas, las listas y el índice. Copia las relaciones de la publicación actual, el índice de archivos y el orden de las palabras. Conserva el historial de identificadores de la base inicial para que un cambio de lectura o de nivel respete el progreso. Si faltan palabras ya publicadas, revisa la base de origen antes de continuar. Las cuentas, el progreso, los borradores y las versiones anteriores quedan fuera. Si la publicación depende de archivos remotos de Konae Files, el exportador se detiene porque el catálogo debe funcionar con los recursos locales.

Comprueba la fecha y las notas de la versión antes de sustituir `content/seed.sqlite`. Los números de versión de producción y del catálogo local pertenecen a historiales distintos. Conserva una copia de la base anterior, cambia el nombre de la candidata a `seed.sqlite` y ejecuta `npm run check`. Si cambia el catálogo, actualiza el registro de identificadores con `npm run published-ids` y el manifiesto con `npm run media-packs`. Revisa los cambios antes de incorporarlos al repositorio.

Las pruebas y la compilación local leen la base en modo de solo lectura. Actualizarla deja intactas las instalaciones existentes y la publicación pública.

## Diccionario relacional en SQLite

Las instalaciones nuevas leen `content/seed.sqlite`. Cada palabra tiene un identificador estable y cada carácter se identifica por su grafía. Las claves externas incluyen la revisión para que una corrección conserve las versiones anteriores. `word_characters` guarda cada posición, incluidas las repeticiones. `sentence_words` y `sentence_characters` apuntan a una misma frase. El contexto pertenece a la palabra que usa esa frase.

Las lecturas, acepciones, temas, listas, componentes, grafías y el orden inicial de HSK 1 tienen tablas propias. `dictionary.media` consulta las lecturas y los índices de archivos de audio, trazos y grafías. Los archivos se distribuyen con la app. Las nueve frases de `legacy_examples` mantienen la compatibilidad con las versiones anteriores.

El editor prepara los bloques de descarga de una revisión y cierra la carga antes de crear sus relaciones. SQLite comprueba las cantidades y las referencias antes de publicar. La app y el editor leen los bloques inmutables de `dictionary_parts` y `dictionary_cards`. Si se interrumpe una actualización, la app conserva la última versión completa en el dispositivo. Al instalar, el proceso vuelve a generar los bloques a partir de las relaciones de la base inicial.

Para migrar una instalación con fichas y recursos locales, detén el servidor y ejecuta `npm run migrate:konae-relations`. El comando comprueba la copia de seguridad en `konae/.konae/backups/`, reconstruye las fichas y las compara antes de confirmar la transacción. Puedes repetirlo. La versión anterior sigue disponible.

Si modificas las tablas de `scripts/relational-sql.mjs` o las consultas de medios, ejecuta `node scripts/relational-actions.mjs` para regenerar el esquema, las acciones de Konae y la secuencia de publicación. Comprueba el resultado con `npm run check`.

## Importar fichas de versiones anteriores

En una base local con las listas HSK y la lista `characters`, ejecuta `npm run migrate:konae-cards`. El comando guarda una copia de la base en `konae/.konae/backups/` y crea una versión a partir de la última publicación. Incorpora los componentes, los desgloses y las frases de la base inicial. Conserva las correcciones y todas las versiones anteriores. Si el manifiesto ya indica `charIndex.cards = 1`, termina sin importar nada.

Para corregir una ficha, abre `/editor.html`, elige Caracteres, edita y publica desde Revisar. La PWA pública recibe las fichas de SQLite. Los dibujos históricos y los trazos de Hanzi Writer se distribuyen como recursos gráficos.

## Actualizar el formato de caracteres

En una base local anterior a la división por nivel, para el servidor de desarrollo y ejecuta `npm run migrate:konae-characters`. El comando crea una copia en `konae/.konae/backups/` y migra las publicaciones en una transacción. Comprueba que cada ficha conserve sus campos y su posición. Puedes repetirlo sin volver a convertir las publicaciones. Las bases nuevas ya usan este formato.

La migración local no toca la instalación pública. Para una instalación existente, publica juntos el esquema, las acciones, el editor y la PWA. El nuevo lector admite publicaciones antiguas. La siguiente publicación desde el editor genera las seis listas y el índice a partir de los datos de esa instalación. Evita sustituir la base pública con una copia local que pueda tener otra versión o carecer de progresos recientes.

## Caracteres fuera de HSK

En una base local que ya separa los niveles, ejecuta `npm run migrate:konae-common` para incorporar las 3.850 fichas sin nivel. El comando guarda una copia en `konae/.konae/backups/` y crea una versión del diccionario. Si esa versión ya incluye las fichas, repetir el comando conserva las correcciones del editor. Las bases nuevas las incluyen desde el principio.

La app y el editor leen las fichas sin nivel de la lista `characters` de SQLite. El manifiesto de cada versión guarda su recuento en `charIndex.common.count`. El índice `charIndex` conserva los 2.650 caracteres HSK para que los lectores anteriores puedan seguir usándolo.

## Historia de los caracteres

Cada ficha completa de `char1` a `char6` puede llevar una nota en `origin`. El campo `origin.evolution` contiene las etapas, descripciones y fuentes cuando hay grafías para comparar. El índice de búsqueda conserva su tamaño. La PWA incluye los SVG para poder consultarlos sin conexión.

En una base local dividida por niveles, `npm run migrate:konae-origins` guarda una copia en `konae/.konae/backups/` y añade las notas que faltan en una nueva versión de SQLite. Repetir el comando conserva las notas publicadas. Las bases nuevas las reciben con `npm run seed:konae`.

Para una instalación pública que ya tenga diccionario, despliega la PWA y el editor. En **Revisar**, pulsa **Añadir notas históricas al borrador**. Revisa los cambios antes de publicar, ya que el editor publica el borrador completo. El botón aparece solo si faltan notas. Hasta entonces, la PWA usa las notas incluidas en la app para las fichas que aún no las tengan.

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

`seed:konae` se ejecuta una vez sobre una base local vacía. Usa la cuenta de prueba de `konae dev` y añade su ID a `dictionary_editors` con `konae sql --dir konae`.

## Archivos del diccionario

### Trazos incluidos en la app

`npm run build:konae` empaqueta los trazos de [hanzi-writer-data](https://github.com/chanind/hanzi-writer-data#usage) junto con la app. Basta la credencial de despliegue. El compilador agrupa hasta 64 caracteres del mismo nivel, codifica las diferencias entre coordenadas y comprime cada paquete con gzip. Si una coordenada tiene decimales, conserva el registro original. Antes de publicar comprueba que al decodificar se recuperan todos los campos de cada carácter.

[Hanzi Writer](https://hanziwriter.org/docs.html) recibe un `charDataLoader` que lee `/strokes/<sha256>.gz` del mismo dominio y comprueba el hash. Los usuarios descargan los paquetes que consultan o eligen guardar. Al actualizar la app, el lector vuelve a descargar los paquetes guardados que hayan cambiado. La licencia Arphic queda en `public/licenses/makemeahanzi/`. Las grafías históricas viajan en el módulo de la ficha. Las cuatro voces siguen disponibles en `study_media` durante la transición.

El límite del despliegue es de 16 MiB. Comprueba el tamaño con `konae publish --dir konae --plan`. Para actualizar solo la biblioteca de trazos no necesitas entrar al editor ni activar Files.

### Publicar los medios mediante Files

1. Activa Files en el proyecto Jiāyóu. Comprueba con `modules_read` que la opción permite archivos públicos. Las cuentas con sesión pueden subir archivos. Solo las de `dictionary_editors` pueden publicar el índice. La sesión del propietario en el MCP permite listar archivos con `project_files_list`. Para subirlos, inicia sesión en la app.
2. En una instalación existente, conserva una exportación de las publicaciones y verifica los audios contra los originales. Ejecuta `npm run build:konae` y revisa `konae publish --dir konae --plan`. La actualización añade `dictionary_resources`, `dictionary_drafts` y `dictionary_draft_parts`. Despliega el código con `konae publish --dir konae`. No ejecutes `push`, una importación completa ni la semilla sobre una base con datos.
3. Ejecuta `npm run resources:konae`. Lee las cuatro voces locales, los SVG, los datos de referencia y el paquete instalado de [hanzi-writer-data](https://github.com/chanind/hanzi-writer-data#usage). En **Revisar → Actualizar archivos del diccionario**, elige `.cache/konae-resources.json`. Para migrar sin cambios de texto, comprueba que la revisión muestra cero cambios. Publica con una nota.
4. El editor sube paquetes gzip públicos, vuelve a leerlos sin credenciales y verifica su SHA-256. Si se corta la conexión, repite el paso anterior desde el mismo navegador. SQLite conserva los identificadores de Files, los hashes y las referencias de cada versión. Solo los archivos del diccionario son públicos. Los borradores y el progreso pertenecen a cada cuenta.
5. Comprueba que `dictionary.current` incluye `charIndex.resources` en el manifiesto. Abre una ficha como invitado y comprueba el sonido y los trazos. Cuando todos los clientes usen el índice de Files, `npm run build:konae -- --files-only` permite desplegar sin incluir los trazos y grafías en el código. Conserva `study_media` mientras haya clientes antiguos. La beta privada usa su propia base y sus propias reglas.

Con el índice de Files activo, el cargador obtiene los paquetes desde la caché o desde `/_konae/files/` en el mismo dominio.

La PWA comprueba la versión al abrirse, al recuperar la conexión, al volver a primer plano y cada hora. Compara los hashes de las listas y archivos, guarda los cambios y activa la revisión al abrir de nuevo o al volver a Inicio desde un repaso de vocabulario. Si falla una descarga necesaria, conserva la versión anterior. Para revertir una corrección, publica otra versión con los valores anteriores y los mismos identificadores. Conserva todas las versiones publicadas y los archivos a los que apuntan.
