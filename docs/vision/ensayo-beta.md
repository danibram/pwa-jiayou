# Cómo probar la beta de Jiāyóu

El [diseño de producto](beta-privada.md) define qué medimos. En Wuwei, el proyecto se llama `jiayou`. Cada ficha incluye archivos, preparación, criterios de aceptación y un comando de prueba. Los agentes pueden repetir cualquier prueba en un checkout que contenga la implementación, sin abrir la app, iniciar sesión ni ejecutar las demás pruebas antes.

Desde la raíz, usa Node 24 o posterior. Si faltan dependencias, ejecuta `npm ci` en un checkout nuevo. Consulta las fichas con `wuwei jiayou board --all` y `wuwei jiayou ticket JY-04`. Para cada criterio, anota el resultado observado y cualquier paso pendiente con `wuwei jiayou note JY-04 "…"`. Para vincular la prueba a un commit en un checkout limpio usa `wuwei jiayou verify JY-04 -- npm run test -w @jiayou/learning -- tests/progress/recall.test.ts`.

## Pruebas independientes

Los nombres de archivo de la columna web se ejecutan con `npm run test -w @jiayou/web -- --run tests/beta/ARCHIVO`. Las pruebas web crean su propio historial en memoria. El cálculo usa eventos de prueba. El validador de acceso trabaja con copias de la configuración.

| Ficha | Preparación y resultado esperado | Archivo web o comando completo |
|---|---|---|
| JY-01 Mi plan | Abre un perfil con 15 nuevas y favoritas. Cambia el ritmo, recarga y fuerza un fallo al guardar. Conserva los demás límites y muestra el aviso. | `studyPlan.test.tsx` |
| JY-02 Bienvenida | Con el navegador vacío entra en 你 y continúa por 今天 tras recargar. Comprueba el enlace a un tema, una copia y un perfil anterior. | `welcome.test.tsx` |
| JY-03 Selección de nivel | Cancela, prueba "No sé mi nivel" y simula que HSK 2 falla al descargar. Solo el reintento correcto debe crear una sesión. | `initialLevels.test.tsx` |
| JY-04 Recuerdo | Invierte los eventos de las cinco palabras del diseño. El resultado debe ser 2 de 4. Prueba también pistas, anulaciones y una pausa de varios días. | `npm run test -w @jiayou/learning -- tests/progress/recall.test.ts` |
| JY-05 Primer repaso | Destapa una tarjeta de significado. La ayuda desaparece y no vuelve después de un repaso válido. | `firstRecall.test.tsx` |
| JY-06 Mi progreso | Abre y recarga /progreso. Una favorita que también pertenece al nivel cuenta una vez. Cambiar de nivel conserva el recuerdo histórico. | `progressPage.test.tsx` |
| JY-07 Cierre | Prueba una recuperación, una repetición y un día con trabajo pendiente. El cierre cuenta el primer intento y da prioridad a Hoy. | `studyRecap.test.tsx` |
| JY-08 Informe voluntario | Simula dos semanas con respuestas anuladas. Fuera de la beta no se registran fechas. Dentro, el alumno ve el texto y puede copiarlo a mano. | `betaReport.test.tsx` |
| JY-09 Acceso privado | Cambia identidad, visibilidad, acceso y permisos por separado. El validador debe rechazar cada configuración incorrecta. | `node --test scripts/test-beta-access.test.mjs scripts/test-beta-media.test.mjs` |
| JY-09 Descargas | Usa el entorno de la beta. Dos niveles que usan el mismo MP3 comparten la lectura. Una consulta fallida admite reintento. La app pública lee las cuatro voces desde Konae. | `betaMedia.test.ts` |
| JY-09 Copia en iOS | Simula el selector nativo. Comprueba el archivo JSON y que cancelar deja el historial intacto y evita otra descarga. | `npm run test -w @jiayou/web -- --run tests/learning/ui/learningBackup.test.tsx` |
| JY-10 Recorrido | Empieza, interrumpe, reanuda y vuelve los días 2 y 14. Los dos repasos dan 5 de 5. El informe cuenta dos días de respuesta la primera semana y uno la segunda. | `betaJourney.test.tsx` |

Para cambios en paralelo, separa los checkouts si dos agentes editan App, Opciones o el cierre. JY-03 usa la entrada de JY-02. JY-06 y JY-08 usan el cálculo de JY-04. JY-07 comparte la vista de resultado con JY-06. JY-10 comprueba la integración. Al reunir los cambios ejecuta `npm run check`. Este comando incluye `npm run check:beta`, que comprueba la configuración privada y los archivos de los seis niveles. CI usa la misma orden. La prueba del servidor requiere `JIAYOU_BETA_PORT` y un Kernel local en marcha.

## Preparar el ensayo local

```sh
node --test scripts/test-beta-access.test.mjs scripts/test-beta-media.test.mjs
node scripts/build-konae.mjs --beta
```

El segundo comando imprime la ruta temporal de la beta. Guarda esa ruta en `BETA_DIR`. Comprueba que apunta a la carpeta temporal antes de arrancar Konae.

```sh
konae build --dir "$BETA_DIR"
konae dev --dir "$BETA_DIR" --port 53187 --events-port 53188
```

Con el servidor en marcha, ejecuta `JIAYOU_BETA_PORT=53187 npm run check:beta` en otra terminal. Sin la variable de puerto, Node omite el caso de servidor, ejecuta las dos pruebas de configuración y compara los recursos de los seis niveles con los originales. Abre la dirección que imprime Konae, con el nombre de host de la beta.

La carpeta contiene un proyecto nuevo sin el identificador de producción, con acceso por invitación y tres consultas de lectura para usuarios autenticados. El paquete omite el editor, los datos de producción y las credenciales. La opción `--beta` activa el informe voluntario y prepara en `data/database.sqlite` el diccionario del repositorio y la tabla `study_media`. En este ensayo la base ocupó unos 81 MiB.

La consulta `media.read` devuelve hasta 24 recursos del mismo origen por petición. Los niveles que comparten una sílaba usan el mismo archivo por voz. La app mantiene las claves de caché de cada nivel. Si cambia un paquete, la prueba de Node comprueba que cada MP3 coincide byte a byte y que cada carácter mantiene los trazos y sus coordenadas.

Para probar una actualización, conserva la carpeta de la primera versión, su identidad, su origen y su base de datos. Compila la segunda en otra carpeta temporal. Si ambas tienen el mismo esquema, acciones y contenido, detén el servidor y sustituye solo `app/public` y `app/index.html` del primer ensayo por los de la segunda. Reinicia en el mismo puerto. No copies una base de datos nueva sobre una con usuarios. La primera instalación de la beta necesita el diccionario y la tabla de recursos, además del código.

Mantén el ensayo en local. No uses `deploy:konae`, `push` ni el directorio `konae/` de producción. Si el servidor crea una invitación de prueba, úsala solo en ese entorno. No guardes su enlace, contraseñas ni copias de alumnos en el repositorio.

## Probar el acceso y la actualización con Chrome

Desde la raíz, ejecuta [la prueba de actualización](../../scripts/probe-beta-update.mjs) con Node 24 o posterior, Chrome, Konae y OpenSSL. Estos comandos usan el Kernel de prueba instalado en el Mac de desarrollo. Ajusta `KONAE_KERNEL_BIN` a la versión que usa tu CLI. La variable permite crear la cuenta ficticia si el primer arranque bloquea el buzón. Si no usas el Chrome del sistema, indica su ejecutable en `CHROME_PATH`.

```sh
(
  set -eu
  tools=$(mktemp -d)
  trap 'rm -rf "$tools"' EXIT
  npm install --prefix "$tools" --no-audit --no-fund --ignore-scripts playwright-core@1.58.2
  export PLAYWRIGHT_CORE="$tools/node_modules/playwright-core/index.mjs"
  export KONAE_KERNEL_BIN="$HOME/.cache/konae/kernels/0.14.2/kernel-0.14.2-darwin-arm64"
  node scripts/probe-beta-update.mjs --https --audio
)
```

La prueba crea un proyecto temporal con su propia cuenta de desarrollo y usa los puertos 53285 y 53286. Si están ocupados, define `JIAYOU_BETA_PORT` con el primero de dos puertos libres. La prueba arranca su propio servidor y borra el proyecto al terminar. El buzón de desarrollo solo recibe correo en local.

Con `--https`, [el servidor de prueba](../../scripts/beta-local-https.mjs) escucha en un puerto libre de `127.0.0.1` y reenvía las peticiones al Kernel local por HTTP. Genera un certificado temporal para `jiayou-beta.localhost`. Solo el Chrome de prueba acepta la clave pública de ese certificado. El script no modifica el llavero del Mac. Para probar por HTTP, omite `--https`.

Un perfil limpio debe recibir el formulario de acceso en la portada, `/progreso` y `/editor.html`. La prueba confirma que Chrome ha negociado TLS al usar `--https`. En otro perfil, la cuenta local debe tener el rol `member` y poder estudiar sin recibir el editor. Tras actualizar, la prueba repite las tres visitas anónimas en un perfil nuevo. Para validar el certificado público, los permisos del despliegue y las sesiones de los teléfonos, repite la tabla de comprobaciones en la instancia privada autorizada.

Chrome abre una ventana de 390 × 844, empieza Hoy, guarda una favorita y cambia el límite de cinco a diez nuevas. La prueba modifica una etiqueta del HTML y la revisión que guarda el service worker. Pulsa "Actualizar" y comprueba que la etiqueta nueva llegó al navegador, que reaparece 今天 y que coinciden los datos de IndexedDB y las preferencias. Este cambio comprueba el mecanismo de actualización con el mismo esquema de datos. Una migración de esquema necesita su propio ensayo.

Después, Chrome corta la red, recarga desde el service worker, reproduce 今天 y comprueba los cuatro trazos de 今. Al elegir "No lo sé" debe guardar un único evento de práctica. Tras reconectar y abrir Opciones deben coincidir los registros, el límite de diez nuevas y la favorita. Con `--audio`, Chrome también pide cada MP3 a `media.read`, lo descodifica y busca señal en el primer canal. Esta comprobación detecta archivos rotos o silenciosos. La pronunciación y el volumen se comprueban de oído.

## Repetir JY-09 en simuladores

Usa un perfil de prueba vacío y la cuenta ficticia del servidor local. Los comandos presuponen el puerto 53187. Comprueba también el subdominio que imprime Konae. El servidor de desarrollo restringe las conexiones externas y el acceso anónimo debe llevar al formulario.

### iOS con Safari

1. Elige un simulador de prueba con `xcrun simctl list devices available`. Guarda su identificador en `IOS_UDID`, arráncalo con `xcrun simctl boot "$IOS_UDID"` y espera con `xcrun simctl bootstatus "$IOS_UDID"`.
2. Abre `xcrun simctl openurl "$IOS_UDID" http://jiayou-beta.localhost:53187/`. Inicia sesión. Antes de estudiar, usa Compartir y "Añadir a pantalla de inicio". Abre el icono e inicia sesión de nuevo si lo pide. Comprueba por separado la bienvenida en Safari y en la app instalada. En iOS 18.4 observamos historiales separados.
3. Entra en Hoy y avanza de 你 a 今天. Espera la descarga. Para cerrar la PWA usa `xcrun simctl terminate "$IOS_UDID" com.apple.webapp`. Detén el servidor y vuelve a entrar desde el icono. Comprueba la reanudación, el botón de audio y los trazos. Reinicia el servidor al terminar.
4. Si hay una actualización, cierra la ficha de trazos y pulsa "Actualizar". Comprueba que sigues en 今天 o que "Continuar sesión" lleva a esa tarjeta. Para automatizar la interacción, XCTest puede abrir el icono 加油 en `com.apple.springboard` y buscar el control "Escuchar" en `com.apple.webapp` como interruptor.

### Android con Chrome

1. Usa `emulator -list-avds` y elige una imagen de prueba con Chrome. Arranca `emulator -avd "$AVD" -read-only -no-snapshot`. Identifica el emulador con `adb devices` y guarda su serie en `ANDROID_SERIAL`. No uses un dispositivo personal.
2. Ejecuta `adb -s "$ANDROID_SERIAL" reverse tcp:53187 tcp:53187` y después `adb -s "$ANDROID_SERIAL" shell am start -a android.intent.action.VIEW -d http://jiayou-beta.localhost:53187/ com.android.chrome`. Comprueba la bienvenida, comienza una sesión y avanza hasta 今天.
3. En Opciones espera el mensaje de listas preparadas sin conexión. Abre "Descargar trazos por nivel" y guarda HSK 2. Espera a que coincidan el número guardado y el total. Instala desde el menú de Chrome y confirma la creación del icono.
4. Corta el acceso al servidor con `adb -s "$ANDROID_SERIAL" reverse --remove tcp:53187`. Vuelve a abrir desde el icono, reanuda y comprueba la misma tarjeta. Repite con conexión y una actualización en el mismo origen. Al terminar retira la redirección y cierra el emulador de prueba.

### Pasar el historial de iOS a Android

1. En la app instalada en iOS, abre Opciones, pulsa "Exportar progreso" y elige "Guardar en Archivos". Guarda el JSON en el dispositivo de prueba. En el simulador puedes localizarlo con `find "$HOME/Library/Developer/CoreSimulator/Devices/$IOS_UDID/data/Containers" -name 'jiayou-progreso*.json'`.
2. Guarda la ruta de esa copia ficticia en `IOS_COPY`. Transfiérela con `adb -s "$ANDROID_SERIAL" push "$IOS_COPY" /sdcard/Download/jiayou-progreso.json`. En un perfil de prueba vacío de Android, pulsa "Importar progreso" en la bienvenida y luego "Importar copia". Elige el archivo desde Descargas con el selector del sistema. Comprueba el número de registros y pulsa "Combinar con mi progreso".
3. Exporta en Android. Recupera el archivo nuevo con `adb -s "$ANDROID_SERIAL" pull "/sdcard/Download/jiayou-progreso (1).json" ./android.json` en una carpeta temporal. Ajusta el nombre si Chrome eligió otro. Compara los dos archivos con `jq -e -s 'map(.learning | {schemaVersion,events,configs}) | .[0] == .[1]' "$IOS_COPY" ./android.json`. El dispositivo y la fecha de exportación pueden cambiar.
4. Vuelve a importar la misma copia en Opciones. Debe indicar que ya tenías todos los registros. Borra las copias ficticias al terminar.

### Comprobar el primer toque al reanudar

Cierra el navegador en la tarjeta 今天 y vuelve a abrir `/repaso` sin acceso al servidor. Espera al menos dos segundos sin tocar la página. El control "Escuchar" debe estar inactivo. Tócalo una vez. Debe activarse y desactivarse al terminar la palabra. Abre la ficha y pulsa "Repetir los trazos de 今". Comprueba que se dibujen los cuatro. En Safari, XCTest expone "Escuchar" como un interruptor. En Chrome, comprueba los eventos `playing` y `ended` del audio.

Para repetir la prueba de componentes, ejecuta `npm run test -w @jiayou/web -- --run tests/learning/components/learningCard.test.tsx tests/speech.test.ts`. Cubre tanto la lección como la pregunta de escucha al abrir una página sin interacción previa.

## Qué probar antes de invitar

Repite la tabla en la instancia privada autorizada. Registra versión, fecha, dispositivo, sistema, navegador y evidencia de cada comprobación. Deja como pendiente lo que no hayas observado. Un reloj simulado no prueba que una persona vuelva y un validador de configuración no comprueba el control de acceso del servidor.

| Caso | Resultado necesario |
|---|---|
| Navegador limpio sin invitación | Al abrir la raíz o /progreso, el servidor exige acceso. No se puede iniciar el estudio ni leer el diccionario privado. El registro libre está cerrado. |
| Cuenta de alumno | Puede estudiar. /editor.html no entrega el editor y la instancia no ofrece acciones de escritura del diccionario. |
| Safari en iOS y Chrome en Android | Instala la PWA, abre desde el icono, completa la bienvenida y reproduce audio. Comprueba también un nivel descargado. |
| Sin conexión | Espera a que termine la descarga. Activa modo avión, abre de nuevo, responde y reanuda. Recupera la red y comprueba que la respuesta sigue registrada una sola vez. |
| Actualización | Con una sesión en pausa, instala la siguiente versión de prueba. Se conservan tarjeta, historial, favoritas y ritmo. Comprueba la vuelta al día siguiente. |
| Salida | Exporta en Opciones antes de retirar el acceso. Importa en otro perfil vacío y compara el historial. Las listas personales, favoritas y preferencias quedan fuera de la copia. |

### Comprobación en teléfonos físicos

Usa dos cuentas internas de prueba en el origen HTTPS privado autorizado. Instala la app desde Safari en el iPhone y desde Chrome en Android. En cada dispositivo, anota la versión del sistema, el navegador y las dos versiones de la app que vas a comparar.

1. Empieza con cinco palabras. Avanza de 你 a 今天 y escucha sus dos sílabas. Comprueba el sonido por el altavoz con la voz continental y los dos turnos de Taiwán. Abre los trazos y repite la animación.
2. Deja la sesión pendiente. Guarda una palabra en Favoritas, cambia "Nuevas en Hoy" a diez y descarga los trazos de HSK 2. Espera al mensaje de listas preparadas y comprueba la cantidad guardada.
3. Exporta una copia. Actualiza la app en el mismo origen, vuelve a 今天 y compara la nueva copia con la anterior mediante el comando de `jq` del apartado de traslado. Revisa también los niveles, las listas, Favoritas y el ritmo, que van en el mismo archivo.
4. Activa el modo avión y desactiva el wifi. Cierra la app, ábrela desde el icono y repite el audio y los trazos. Avanza hasta la primera práctica, pulsa "No lo sé" una vez y continúa. Exporta una copia antes de recuperar la red y otra tras volver a abrir la app. Compara los eventos y comprueba que la respuesta aparece una sola vez.
5. Anota en JY-09 los resultados y cualquier fallo por dispositivo. Guarda solo las evidencias del ensayo sin enlaces de acceso, credenciales ni datos de alumnos.

## Decisión de ampliación

Observa primero a cinco personas con niveles distintos. No guíes su primera sesión. Si dos se atascan en el mismo paso, corrígelo y repite la prueba. Detén la ampliación ante cualquier pérdida de historial o acceso indebido.

Para ampliar a veinte, registra por separado invitaciones, aperturas y cierres de Hoy. Evita recordatorios individuales la primera semana. Al día 14 pide el resumen voluntario y pregunta "¿Qué palabra recuerdas ahora que antes te costaba?" y "¿Qué crees que mide esta cifra?". Distingue a quien confirma que lo dejó de quien no comparte datos.

De veinte personas que abran la app, buscamos que quince completen Hoy, diez repasen otro día y seis respondan en al menos tres días de la segunda semana. Si los datos ausentes impiden decidir, repite el ensayo antes de ampliar.

## Resultado local de JY-09 del 17 de diciembre de 2026

La primera compilación fallaba al descargar recursos externos con la política local de Konae. La versión con `media.read` pasó las comprobaciones siguientes. No hubo publicación ni participantes externos.

| Entorno | Evidencia |
|---|---|
| Código y paquete | `npm run check` pasó con 997 pruebas. Omitió una simulación y el caso que necesita el Kernel en marcha. Con el servidor activo pasaron los cuatro casos de `npm run check:beta`, incluido el que se había omitido. `konae build` terminó con avisos de rutas absolutas. El ensayo usó la raíz del subdominio. |
| Acceso | Sin sesión, Konae mostró el formulario en la raíz, /progreso y /editor.html. La cuenta de prueba pudo leer audios y trazos. El paquete carece de editor y de acciones de escritura. |
| Acceso en Chrome por HTTPS local | Chrome negoció TLS con el servidor temporal. Antes y después de actualizar, dos perfiles sin sesión recibieron el formulario de acceso en la portada, /progreso y /editor.html. La cuenta ficticia obtuvo el rol `member`, estudió y no recibió el editor. Repetimos el recorrido por HTTP local con el mismo resultado. |
| Chromium de escritorio | La primera descarga obtuvo 486 recursos en 34 lecturas sin peticiones a GitHub. Tras cortar la red y recargar, el reproductor inició ambas sílabas de 你好 y la ficha de 你 mostró trazos. |
| Chrome 159 de escritorio con pantalla móvil simulada | La prueba automática de actualización conservó la tarjeta 我, el historial, la sesión, la configuración, una favorita y el límite de diez nuevas. Sin red, el service worker respondió a la recarga, el audio llegó al final y la app dibujó los siete trazos. Al reconectar siguió habiendo tres exposiciones y una sola respuesta de práctica. |
| Comprobación de MP3 | Chrome recuperó los 3171 archivos de las tres voces mediante la consulta autenticada y descodificó todos con señal. Las cuatro pruebas de acceso y recursos pasaron con Konae en marcha. |
| iPhone 16 simulado con iOS 18.4 | Safari guardó 485 audios y 173 de 173 caracteres de HSK 2. Descodificó el audio de 我, de 1,224 s. Una página de diagnóstico local automatizó este recorrido. En otra prueba, XCTest instaló la PWA y reanudó 我 desde el icono tras terminar la app y detener el acceso al servidor. El control de audio pasó de activo a inactivo y la ficha mostró los siete trazos. La actualización conservó la tarjeta. |
| Emulador de Android 15 con Chrome 124 | Guardó 485 audios y 173 de 173 caracteres de HSK 2. Sin acceso al servidor, Chrome reprodujo 我 y abrió los trazos. Desde el icono instalado reanudó la misma tarjeta sin redirección. Chrome conservó 我 al actualizar. Hubo avisos de falta de respuesta del sistema durante el arranque del emulador. |
| iPhone 17 simulado con iOS 26.3 | Tras cerrar Safari y detener el servidor, 我 reapareció con el control de audio activo. El primer toque lo apagaba. Tras la corrección, XCTest comprobó que el control empezó inactivo, se activó con un toque y volvió a quedar inactivo. La ficha repitió los siete trazos. La grabación de pantalla no incluye sonido. |
| Segunda prueba en Android 15 | El emulador de un núcleo dejó de responder. Con cuatro núcleos y 3 GiB de memoria, Chrome volvió a abrir 我 sin servidor después de que Android terminara el proceso. Un toque produjo `playing` y `ended` a los 1,224 segundos. La ficha dibujó siete trazos. |
| Modo avión y reconexión en Android 15 | Activamos el modo avión y retiramos la redirección de ADB. Chrome indicó que estaba sin red. Tras pulsar "No lo sé" una vez y continuar, IndexedDB contenía tres exposiciones y una respuesta. Al restaurar la red y reabrir /repaso, Chrome mostró la misma pregunta y coincidió el SHA-256 de los cuatro eventos. |
| Copia entre sistemas | La descarga directa falló en la app instalada en iOS. Tras añadir el selector nativo, "Guardar en Archivos" creó un JSON de 1432 bytes con un evento. Android lo combinó y al repetir añadió cero registros. Al restaurar en un perfil vacío desde la bienvenida y volver a exportar coincidieron eventos, configuraciones y versión del formato. |

El corte local impidió llegar a la beta. Queda repetir la tabla en un iPhone y un Android físicos con la versión privada por HTTPS. Comprueba el sonido por el altavoz, la vuelta en modo avión, una respuesta sin duplicar al recuperar la red y la conservación del historial, favoritas y ritmo tras actualizar. Verifica los permisos en esa instancia antes de repartir el enlace.

Si el Kernel local avisa de que otro proceso bloquea la invitación ficticia, detén ese servidor. Usa la orden de invitación que imprimió el CLI únicamente en la carpeta temporal y con el buzón local de desarrollo. Reinicia el servidor y abre el enlace del buzón de prueba. En el ensayo se usó `test@example.com` con `KONAE_EXECUTION_MODE=test` y `KONAE_MAIL_TRANSPORT=development`.
