# Búsqueda y fichas de caracteres en Konae

Quien estudia HSK 1 debe poder buscar 龙, 龍, lóng o dragón y abrir la misma ficha de HSK 5. Consultarla no cambia las listas, el progreso ni los repasos. A los 2.650 caracteres publicados de HSK 1 a 6 se suman [3.850 fichas de uso general](diccionario-castellano.md). Las palabras de varias sílabas mantienen el alcance actual.

## Antes del cambio

Pruebas exploratorias en `jiayou.konae.app` con Chromium, pantalla de 390 × 844 y CPU ralentizada cuatro veces. Usé perfiles de prueba e intercepté las descargas de medios para evitar la descarga masiva. Los tiempos de búsqueda van desde el evento de entrada hasta el fotograma siguiente al cambio de resultados. Son muestras de laboratorio.

| Prueba | Resultado |
| --- | --- |
| Buscar 京 con HSK 1 | 195 y 196 ms en dos ejecuciones. La lista espera 180 ms antes de filtrar. |
| Buscar 龙 con HSK 1 | La caché contiene 龙 entre los 2.650 registros. La pantalla muestra cero resultados. |
| Abrir Buscar con HSK 1 y 6 y escribir `j` | La lista inicial monta 2.658 palabras. Los resultados tardaron 455 ms. Al anular la espera de 180 ms en el navegador aún tardaron 339 ms. |
| Abrir 哀 con su archivo en la caché del paquete HSK 6 | Al retrasar 300 ms el fallo de la petición a `/strokes/哀.json`, el título apareció a los 74 ms y los trazos a los 363 ms. El panel terminó de subir a los 560 ms. |

En el diccionario publicado, 2.033 fichas tienen `stroke_count` a cero. El repositorio incluye los 2.650 archivos de trazos. Los 617 recuentos ya informados coinciden con la longitud de `strokes` en esos archivos.

## Qué cambió

- Buscar usa el índice local para los 6.500 caracteres y las palabras de las listas elegidas. Calcula las claves de búsqueda una vez por registro y monta las filas visibles con un margen de cuatro filas por lado. Al escribir con un teclado chino espera a que termine la composición.
- La ficha muestra los datos de Konae sin esperar a la animación. La compilación calcula los recuentos que faltan. Fuera del plan, se puede calcar sin registrar respuestas.
- Al entrar a estudiar, la app lee la última publicación guardada. Si Konae ofrece una nueva, la app valida y guarda los datos antes de cambiar de versión al recargar. Mientras tanto, la sesión conserva la anterior.
- La animación comprueba la memoria y las copias locales antes de pedir los trazos. Si faltan, pide solo los de ese carácter y los guarda. Una descarga fallida permite reintentar sin cerrar la ficha.
- En Opciones → Usar sin internet puedes descargar el plan, elegir niveles o guardar solo sus trazos. Los textos de HSK 1 vienen con la app. Konae guarda el índice y las fichas de los niveles que pides. Las descargas explícitas sobreviven a los cambios de listas. Los archivos que también necesita el estudio pueden ocupar espacio en ambas cachés.

## Verificación local

Compilación de Konae en Chromium con la misma pantalla y ralentización de CPU. La prueba simula las respuestas del diccionario con `content/snapshot.json` y bloquea los medios para aislar el tiempo de la interfaz. Cada celda muestra el percentil 95 de 30 repeticiones en milisegundos. Para la búsqueda se esperan dos fotogramas desde la entrada. Para la ficha se espera al fotograma posterior a la entrada del título en pantalla.

| Niveles | j | jing | 京 | 龙 | 龍 | dragón | Sin resultados | Borrar | Abrir 京 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| HSK 1 | 20 | 18 | 20 | 19 | 20 | 19 | 20 | 19 | 36 |
| HSK 1 y 6 | 18 | 18 | 20 | 18 | 19 | 19 | 19 | 19 | 39 |
| HSK 1 a 6 | 23 | 22 | 32 | 20 | 20 | 19 | 23 | 19 | 40 |

La PWA local descargó los cinco paquetes opcionales con los archivos del repositorio. Tras recargar con y sin conexión, 哀 mostró sus nueve trazos sin peticiones de red. En un perfil nuevo, la ficha de 龙 pidió un solo archivo al origen remoto y volvió a mostrar sus cinco trazos sin conexión. Las pruebas de almacenamiento cubren el reintento tras un fallo de descarga y la conservación de la publicación anterior cuando falta espacio.

## Decisiones de arquitectura

Las mediciones cumplen el objetivo de 100 ms sin un Web Worker. Si cambia el catálogo base, conviene generar el índice, el reparto de caracteres por nivel y los recuentos de trazos a partir de una sola fuente. Hoy la publicación de Konae y los archivos del paquete se actualizan por vías distintas, así que un carácter nuevo podría aparecer en Buscar antes de que su paquete incluya los trazos.

## Comprobación con las 902 fichas adicionales

Con HSK 1 y el índice incluido en la compilación local de Konae, Chromium a 375 × 812 y la CPU ralentizada cuatro veces, la primera búsqueda de 著 tardó 73, 68 y 70 ms en tres perfiles nuevos. En otra ejecución con la suite de pruebas en marcha tardó 104 ms. Para cada perfil repetimos 30 veces las consultas 著, cuchara, 龍, 钥匙, 匙 y el borrado del texto. El percentil 95 de cada consulta quedó entre 17 y 21 ms, medido hasta el segundo fotograma tras la entrada.

Al buscar "cuchara", la ficha de 匙 mostró las dos acepciones y cargó los trazos del CDN. Tras cortar la red y recargar la página, la ficha volvió a abrirse con los trazos en caché. Los paquetes completos por nivel siguen cubriendo el HSK. Fuera del HSK, el usuario necesita conexión la primera vez que consulta los trazos de un carácter que no haya guardado al estudiar una palabra.

## Pruebas con las 4.152 fichas

Con la versión 5 del catálogo y la misma pantalla de 375 × 812, se simularon las respuestas de Konae a partir de los datos locales. La primera búsqueda de 著 tardó 101, 72 y 77 ms en tres perfiles de Chromium con la CPU ralentizada cuatro veces. Tras la primera consulta, el percentil 95 de 30 repeticiones por consulta quedó entre 18 y 20 ms al buscar 著, cuchara, 龍, pulir jade y 喱, y al borrar el texto. Una medición inicial superó en 1 ms el objetivo. Conviene repetir la prueba con cada ampliación.

La búsqueda "pulir jade" encontró 琢 por su segunda acepción. Tras recargar sin conexión, la ficha recuperó los trazos de la caché del nivel HSK 6. La búsqueda "curry" encontró 喱, que no pertenece a un nivel HSK, y sus trazos se conservaron en la caché del CDN.

## Pruebas con las 5.000 fichas

Con la versión 6 compilada en local, simulamos las respuestas de Konae en Chromium a 375 × 812 y ralentizamos la CPU cuatro veces. La primera búsqueda de 著 tardó 108, 148 y 71 ms en tres perfiles nuevos. En 30 repeticiones por consulta y perfil, el percentil 95 quedó entre 18 y 21 ms al buscar 著, cuchara, 龍, pulir jade y 琥, y al borrar el texto. Medimos hasta el segundo fotograma tras escribir.

Para comprobar la variación de la primera búsqueda, repetimos la prueba con otros ocho perfiles. Alternamos entre escribir al abrir el buscador y esperar 600 ms. 著 tardó entre 67 y 85 ms y "ámbar" entre 70 y 97 ms. La primera búsqueda todavía supera los 100 ms en algunas ejecuciones. Las mediciones corresponden al entorno local.

Con HSK 1, "ámbar" encontró 琥 y "periodo de diez días" encontró 旬. Al recargar sin conexión, ambas fichas recuperaron los trazos. Al elegir también HSK 5 y 6 y cortar el acceso a la red y a los datos remotos, el buscador conservó las traducciones y lecturas de 台风, 裁缝, 节 y 琢磨.

## Pruebas con las 6.500 fichas

El archivo principal superó el límite de 2 MiB que aplica Workbox a cada archivo de la caché inicial. Vite ahora empaqueta las fichas generales por separado. En esa prueba, el archivo principal medía 1,26 MB y el de las fichas 0,86 MB antes de comprimir. La caché inicial incluía ambos y la fuente complementaria de 1,40 MB. La app precargaba la fuente HSK.

En tres perfiles nuevos de Chromium, con respuestas simuladas de Konae, pantalla de 375 × 812 y CPU ralentizada cuatro veces, la primera búsqueda de 著 tardó 105, 72 y 73 ms. En 30 repeticiones por consulta y perfil, el percentil 95 quedó entre 17 y 20 ms al buscar 著, cuchara, 龍, pulir jade y 瞟, y al borrar el texto. En otros ocho perfiles, la primera consulta tardó de 73 a 83 ms para 著 y de 31 a 37 ms para "mirar de reojo". Una de las once primeras búsquedas superó los 100 ms.

"Mirar de reojo" encontró 瞟 con HSK 1. Los tres perfiles recuperaron sus trazos de la caché tras recargar sin conexión. En otro perfil abrimos 𥻗, 𬉼 y 㸆 por primera vez sin conexión. Las tres fichas mostraron el carácter y el recuento sin solicitar animaciones al CDN.

## Arranque y descargas bajo demanda

Medimos la compilación web de producción en Chrome local, con perfiles nuevos, pantalla de 393 × 852, CPU ralentizada cuatro veces, 4 Mbit/s de bajada y 80 ms de latencia. El servidor comprimió HTML, JavaScript, CSS y JSON con gzip. Bloqueamos las peticiones externas y el service worker durante las pruebas de tiempo. Cada cifra es la mediana de tres ejecuciones desde la navegación. Un observador registró el primer botón en el DOM. Para la tarjeta pulsamos "Empezar con 5 palabras" en cuanto apareció y esperamos a ver "Enséñamela".

| Medición | Antes | Con carga bajo demanda |
| --- | ---: | ---: |
| Primer botón de bienvenida | 3,38 s | 0,76 s |
| Primer botón de inicio con HSK 1 | 3,39 s | 0,82 s |
| Primera tarjeta desde la bienvenida | 4,42 s | 1,70 s |

Después de cronometrar el arranque añadimos el índice de palabras por nivel, que solo se pide si falta una palabra, y ajustamos la conservación de cachés antiguas. En la compilación final, el JavaScript que pide el HTML bajó de 902.906 a 198.827 bytes con gzip. La precarga de Workbox bajó de 650 archivos y 10.315 KiB a 12 archivos y 684 KiB sin comprimir. La primera descarga explícita incluye las pantallas, las fuentes y los trazos comunes. Esos recursos ocupan 9,37 MB sin comprimir antes de sumar los niveles elegidos.

Con el service worker activo y sin limitar la red, abrimos HSK 1 y guardamos HSK 1 y 2 desde Opciones. El plan siguió en HSK 1. Borramos un MP3 de la caché y repetimos la descarga. Chrome pidió un solo audio y recuperó el archivo que faltaba. Después de cortar la red y recargar, pudimos abrir una tarjeta de HSK 2, ver sus ejemplos y leer un intervalo del MP3 desde la caché.

## Fichas por nivel en SQLite

Konae guarda las 2.650 fichas en `char1` a `char6` dentro de `dictionary_parts`. La clave primaria permite leer un nivel de una sola revisión. La primera búsqueda global pide `charIndex`, que contiene las dos grafías, el pinyin, el nivel, el radical, la definición, la glosa y el número de trazos. Los ejemplos se quedan en las fichas. Los 3.850 caracteres de uso general siguen en un archivo aparte que la búsqueda global carga bajo demanda.

Comparamos la versión 11 local con su copia anterior a la migración. Medimos la consulta `dictionary.read` y la conversión del JSON con Node y SQLite. La tabla muestra bytes de JSON sin comprimir y la mediana de 100 lecturas tras diez de calentamiento. Estas cifras excluyen la red y el dibujo de la pantalla.

| Lectura | Bytes | Tiempo local |
| --- | ---: | ---: |
| Lista anterior | 745.403 | 2,79 ms |
| Índice HSK | 204.773 | 1,01 ms |
| Fichas de HSK 1 | 43.615 | 0,18 ms |
| Fichas de HSK 5 | 179.990 | 0,67 ms |
| Fichas de HSK 6 | 277.935 | 1,03 ms |

En Chrome conectamos la beta a las consultas de la SQLite local. Inicio y la pantalla de búsqueda vacía pidieron cero listas de caracteres. Buscar 龍, dragón y 龙 pidió el índice una vez. Abrir la ficha pidió solo `char5`. Tras guardar HSK 1 y 2, cortar la red y recargar, la búsqueda y la ficha ya consultada funcionaron sin más lecturas remotas. La descarga también guardó `char3` porque algunas palabras de HSK 2 usan caracteres de ese nivel.

## Descargas en producción, revisión 29

En perfiles nuevos de Chrome medimos desde el clic en "Descargar selección" hasta el aviso de que se puede estudiar sin internet. La revisión 28 tardó 89,4 s en la repetición de control con HSK 1 a 6. Hizo 217 consultas de audio. Los lotes de hasta 24 archivos y la espera de 400 ms entre ellos explican casi todo el tiempo.

La revisión 29 pidió los mismos 4.175 audios en 29 consultas. El navegador guardó también 2.476 trazos. Los niveles 4 a 6 usaron un archivo comprimido por nivel. La primera prueba incluyó una búsqueda antes de descargar. En las otras dos entramos directamente en Opciones.

| Selección | Tiempo de descarga | Repetición con todo guardado |
|---|---|---|
| HSK 1 y 2 | 3,2 s | 986 ms |
| HSK 1 a 6 | 11,4 s, 10,9 s y 10,4 s | 544 ms |

Al repetir la descarga, el navegador no pidió audios. Cuando quitamos 12 MP3 de la caché de prueba, recuperó solo esos 12. Al cortar la red y volver a abrir la app comprobamos el audio, la búsqueda y la ficha de 龙. En una primera visita, antes de recargar, el reproductor lee los MP3 desde Cache Storage porque el trabajador de servicio aún no controla la página.

## Actualizaciones del diccionario

Las mediciones anteriores corresponden al lector de medios antiguo. El nuevo lector guarda por SHA-256 listas completas y paquetes gzip de Files. La versión de SQLite fija qué paquetes y datos de referencia usa cada sesión. La limpieza de borradores conserva todas las publicaciones.

## Trabajo pendiente

- Si crece la base, compartir partes idénticas entre publicaciones de SQLite reduciría las escrituras. Antes de borrar paquetes de Files hay que comprobar las referencias de todas las versiones que se puedan recuperar y de los clientes que aún las usen.

- Si las mediciones en móviles muestran que la decodificación o las escrituras frenan la descarga, comparar paquetes binarios con el formato actual. Habría que mantener la reproducción individual, las cuatro voces y la reparación de archivos sin volver a bajar todo un nivel.

- Separar la lectura y la caché de paquetes de las decisiones del plan permitiría coordinar descargas entre pestañas y detectar cuándo una actualización cambia las pantallas necesarias sin conexión.
- La sincronización de cuenta exporta todo el historial de IndexedDB. Leer solo los eventos posteriores al último envío confirmado limitaría el coste en cuentas antiguas. Hay que probar los reintentos y las escrituras simultáneas desde dos pestañas antes de cambiar el protocolo.
