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
- Al iniciar, la app lee la última publicación guardada. Si Konae ofrece una nueva, la app valida y guarda los datos antes de cambiar de versión al recargar. Mientras tanto, la sesión conserva la anterior.
- La ficha comprueba la memoria y las copias locales antes de pedir el archivo. Si falta, pide solo ese carácter y lo guarda. Una descarga fallida permite reintentar sin cerrar la ficha.
- En Opciones, "Sin conexión" permite descargar, reanudar o borrar los trazos por nivel y descargar todos juntos. HSK 1 viene incluido. El diccionario de caracteres se guarda entero al abrir con conexión. Las descargas explícitas sobreviven a los cambios de listas. Los archivos que también necesita el estudio pueden ocupar espacio en ambas cachés.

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

El archivo principal superó el límite de 2 MiB que aplica Workbox a cada archivo de la caché inicial. Vite ahora empaqueta las fichas generales por separado. El archivo principal mide 1,26 MB y el de las fichas 0,86 MB antes de comprimir. Ambos figuran en la caché inicial junto a la fuente complementaria de 1,40 MB. La app conserva la precarga de la fuente HSK.

En tres perfiles nuevos de Chromium, con respuestas simuladas de Konae, pantalla de 375 × 812 y CPU ralentizada cuatro veces, la primera búsqueda de 著 tardó 105, 72 y 73 ms. En 30 repeticiones por consulta y perfil, el percentil 95 quedó entre 17 y 20 ms al buscar 著, cuchara, 龍, pulir jade y 瞟, y al borrar el texto. En otros ocho perfiles, la primera consulta tardó de 73 a 83 ms para 著 y de 31 a 37 ms para "mirar de reojo". Una de las once primeras búsquedas superó los 100 ms.

"Mirar de reojo" encontró 瞟 con HSK 1. Los tres perfiles recuperaron sus trazos de la caché tras recargar sin conexión. En otro perfil abrimos 𥻗, 𬉼 y 㸆 por primera vez sin conexión. Las tres fichas mostraron el carácter y el recuento sin solicitar animaciones al CDN.
