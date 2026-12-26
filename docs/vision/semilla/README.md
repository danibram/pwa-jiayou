# Jiāyóu · El río y Mi progreso

[Abre el prototipo](index.html) en un navegador. Elige un nivel HSK y mueve la barra o pulsa una etapa. Los seis pinos usan cifras de ejemplo que se borran al recargar. El simulador funciona sin conexión y no accede al perfil.

## Qué ve el alumno

La pantalla "Hoy" muestra el río y los seis niveles. Al tocar un nivel, la cámara se acerca y aparece la ronda de ese nivel. "El río" devuelve la vista general. Las nubes de cada nivel se aclaran con las palabras vistas y se separan con las recordadas. El prototipo usa la [misma fórmula de apertura que la app](../../../apps/web/src/utils/mistMap.ts). Antes de ver la primera palabra de un nivel, la niebla cubre la ladera y la etiqueta sigue visible. Al revelar la respuesta aparece la semilla, incluso si el alumno sale de la ronda. Si empieza por escribir un carácter de memoria, verá directamente el brote. De día, tres mariposas de tinta aletean entre la bruma. De noche, tres luciérnagas doradas siguen el mismo recorrido. Se turnan para visitar los niveles por descubrir y cambian de sitio cuando se desvanecen. Si solo queda un nivel, dos vuelan junto a su etiqueta. Cuando ya se han explorado todos, vuelven al río. El prototipo incluye la textura de [las nubes de la app](../../../apps/web/src/assets/nubes.webp) en [niebla.css](niebla.css) para que el navegador la pueda usar como máscara al abrir el archivo local.

Una capa de bruma baja se desplaza detrás de cada semilla. Se aclara al recordar palabras y al escribir los primeros caracteres del nivel. Desaparece cuando salen las primeras ramas o al completar el vocabulario. Las nubes pasan delante de las ramas y por detrás de las etiquetas. Dos nubes finas siguen cruzando las cumbres cuando el alumno ha despejado la niebla de todos los niveles. La barca se mece con las olas y el reflejo de la vela ondula bajo el casco. De noche, la luz del farol se refleja en el agua. Si el sistema reduce el movimiento, el paisaje permanece quieto y los cambios son inmediatos.

"Mi progreso" abre el pino del nivel seleccionado. El alumno puede elegir cualquiera de los seis, ver la siguiente etapa o compartir la tarjeta. "Ver cifras" permite alternar entre caracteres escritos de memoria y palabras recordadas, comparar los seis niveles y volver al pino elegido.

El simulador usa datos de ejemplo. Las rondas breves y el lienzo de trazos permiten probar los cambios en el mapa. El alumno indica si acertó. El prototipo no evalúa los trazos ni programa repasos. Las listas y la búsqueda usan el vocabulario de los seis niveles y los temas de ejemplo proceden de HSK 1 a 3.

Las tarjetas, el jardín y el simulador comparten las ilustraciones de las ocho etapas. Los pinos del manantial y de las nubes crecen en dos laderas, y los otros cuatro junto a la orilla. Los árboles del fondo se ven más pequeños que los del primer plano. La etiqueta del nivel también permite seleccionar el árbol, incluso mientras es una semilla. "Mi progreso" amplía el dibujo para ver los brotes, las agujas y la tablilla. Al anochecer, los pinos toman los tonos azulados del río.

En el simulador, "Empezar de cero" cubre los seis niveles de niebla y oculta las semillas. "Ver jardín completo" muestra los seis pinos milenarios. "Volver al ejemplo anterior" recupera el progreso anterior a la vista previa. "Restaurar ejemplo" recupera los valores iniciales.

## Flores doradas

La escritura hace crecer el pino. Las palabras que el alumno recuerda otro día sin pistas despejan la niebla del mapa y abren hasta cuatro flores por nivel. La primera se abre con la primera palabra. Las tres siguientes aparecen al recordar el 30 %, el 60 % y el 100 % del vocabulario de ese nivel. Redondeamos hacia arriba. Cada palabra distinta cuenta una sola vez. Cada flor tiene un tamaño propio que se conserva al compartir la tarjeta. Las flores permanecen al cambiar de etapa y pueden crecer junto a una semilla si el alumno solo estudia vocabulario.

El simulador permite probar los tres recuentos por separado. En HSK 1, con 158 palabras, los hitos son 1, 48, 95 y 158. La aplicación puede usar el mismo recuento de palabras que [el mapa](../../../apps/web/src/utils/mistMap.ts).

Al terminar una sesión, el resumen muestra como máximo un cambio de etapa. Por ejemplo, "Tu semilla ha brotado. Hoy has escrito 人 de memoria por primera vez". Si cambian varios pinos, el resumen destaca el primero que cambió y enlaza al jardín. Durante el ejercicio no aparece ningún aviso.

## Compartir mi jardín

El botón "Compartir mi jardín" abre una vista previa con los datos del simulador. El alumno elige uno de los doce animales del zodiaco chino y puede añadir un nombre o alias. Cada animal aparece en una escena distinta del río, con su carácter, su nombre en español y su lectura en pinyin.

La tarjeta muestra cuántos caracteres ha escrito de memoria el alumno, la etapa de cada pino y el avance en cada lista. Cada nivel sin explorar figura como "Por descubrir". La tarjeta cuenta primero las semillas descubiertas y después las que han germinado. En cuanto un pino llega a milenario, destaca cuántos han alcanzado esa etapa.

Los tres diseños conservan los mismos datos, incluidas las palabras recordadas y las flores ganadas. "Río" dedica la mitad superior al paisaje. "Herbario" reúne las seis ilustraciones botánicas en dos filas de tres. "Cuaderno" enmarca el animal en un círculo y reserva una fila por nivel. El alumno puede cambiar de diseño sin perder el animal ni la firma.

El navegador genera un PNG de 1080 × 1350 píxeles sin conexión. "Descargar PNG" guarda la imagen. Si el dispositivo admite compartir archivos desde el navegador, "Compartir" abre el menú del sistema. El prototipo no pide la fecha de nacimiento ni envía el nombre o los recuentos a un servidor.

## Ritmo de crecimiento

El [catálogo de la app](../../../apps/web/src/data/characterLevels.json) asigna cada carácter a un solo HSK. HSK 6 tiene 5,6 veces más caracteres que HSK 1. Con un primer hito al 10 %, un principiante tendría que escribir 18 distintos para ver el primer cambio. Quien empezara en HSK 6 tendría que escribir 97.

La primera palabra vista de cada nivel descubre su semilla. Con el primer carácter escrito de memoria aparece el brote, con 5 salen las agujas y con 12 crecen las primeras ramas. Así alguien que avanza de uno en uno ve el primer cambio el primer día que consigue escribir de memoria. A partir de ahí el árbol cambia al cubrir el 20 %, el 40 %, el 70 % y el 100 % del nivel. Redondeamos hacia arriba.

| HSK | Brote | Primeras agujas | Primeras ramas | Pino joven | Copa abierta | Pino maduro | Pino milenario |
| --- | ----: | --------------: | -------------: | ---------: | -----------: | ----------: | -------------: |
| 1   |     1 |               5 |             12 |         35 |           70 |         122 |            174 |
| 2   |     1 |               5 |             12 |         35 |           70 |         122 |            173 |
| 3   |     1 |               5 |             12 |         54 |          108 |         189 |            270 |
| 4   |     1 |               5 |             12 |         89 |          178 |         311 |            444 |
| 5   |     1 |               5 |             12 |        124 |          248 |         434 |            619 |
| 6   |     1 |               5 |             12 |        194 |          388 |         679 |            970 |

La barra bajo el recuento indica qué parte del nivel ha escrito de memoria el alumno. El texto distingue cuántos caracteres faltan para el próximo cambio y qué total hace falta para la siguiente etapa. Cada 10 caracteres desde el comienzo de la etapa aparece un grupo de agujas doradas. Al cambiar de etapa, esas agujas vuelven a ser verdes. Si coinciden ambos cambios, solo mostramos la etapa nueva. Cuando el alumno ha escrito todos los caracteres del nivel de memoria, el pino se vuelve milenario. La copa se tiñe de oro y de una rama cuelga una tablilla roja con el nombre del pino. En el jardín, la tablilla lleva el carácter del agua que identifica el nivel. La etiqueta bajo el árbol indica el grado en chino. La ficha conserva la referencia HSK en español. Cada pino recibe su propia tablilla.

Las cuatro primeras etapas son comunes. Desde la etapa de pino joven, cada nivel tiene su propia silueta. Al abrirse la copa y madurar el pino, el tronco se ensancha y las ramas crecen en la misma dirección. El pino milenario conserva esa forma y recibe la tablilla. El del manantial tiene el tronco arqueado y el del arroyo dibuja una curva en S. El del río se divide en dos troncos. El del lago abre una copa ancha y baja. El del mar se inclina con el viento y el de las nubes crece en pisos. El jardín, la vista de cerca y las tarjetas muestran la misma silueta para cada nivel.

Los nombres de los pinos combinan el carácter del [mapa de Jiāyóu](../../../apps/web/src/data/waters.ts) con 松, pino. La vista "Pino" muestra el nombre completo en vertical, con la lectura y la traducción al pie. Son nombres propios del jardín.

| Nivel | Grado | Tablilla | Lectura   | Nombre             |
| ----- | ----- | -------- | --------- | ------------------ |
| HSK 1 | 一级  | 泉松     | Quánsōng  | Pino del manantial |
| HSK 2 | 二级  | 溪松     | Xīsōng    | Pino del arroyo    |
| HSK 3 | 三级  | 江松     | Jiāngsōng | Pino del río       |
| HSK 4 | 四级  | 湖松     | Húsōng    | Pino del lago      |
| HSK 5 | 五级  | 海松     | Hǎisōng   | Pino del mar       |
| HSK 6 | 六级  | 云松     | Yúnsōng   | Pino de las nubes  |

Por ejemplo, con 18 caracteres de HSK 1 faltan 4 para que broten agujas doradas y 17 para el pino joven. Con 18 de HSK 6 también faltan 4 para las agujas doradas, aunque queden 176 para el pino joven. Con 35, quien estudia HSK 1 o 2 ya tiene un pino joven. Quien estudia HSK 6 ha visto dos grupos de agujas y sigue en las primeras ramas.

## Qué cuenta

Usar los [caracteres escritos de memoria](../../../apps/web/src/utils/characterProgress.ts) del historial completo y agruparlos por [nivel de catálogo](../../../apps/web/src/data/catalog.ts). Para conceder el hito, comprobar que el repaso fue correcto y sin pistas. Si la escritura con ayuda figura como correcta, excluirla también en el contador de "Mi progreso" para que ambas vistas coincidan.

- Cada carácter distinto cuenta una vez. Repetirlo, verlo, calcarlo o acertar una palabra que lo contiene no suma.
- Un fallo posterior, una pausa o un cambio de plan conservan el avance. Al deshacer un intento, el recuento refleja el historial corregido.
- El historial anterior cuenta desde el primer día. Al sincronizar dos dispositivos se combinan los identificadores únicos. No se suman los contadores.
- Los caracteres sin nivel HSK siguen en "Mi progreso". Ningún pino exige estudiar una lista ajena a su nivel.

Pino milenario significa que el alumno ha escrito cada carácter de la lista de memoria al menos una vez. El planificador sigue decidiendo qué repasar. El jardín no certifica el nivel de chino ni afirma que el alumno recuerde todos los caracteres hoy.

## Qué probaría en la beta

La dificultad de los primeros niveles es una hipótesis. Durante dos semanas compararía cuántos días con práctica de escritura necesita cada alumno para ver el brote, las primeras agujas y las primeras ramas. Separaría a quienes empiezan chino de quienes ya lo estudiaban, aunque elijan el mismo HSK.

Si un principiante vuelve a practicar pero tarda más de una semana de práctica en llegar a 5, probaría 3 para las primeras agujas. En HSK 5 y 6 preguntaría si se percibe el cambio de las agujas doradas y mediría los días de práctica entre cambios. Si pasan demasiadas sesiones sin que el alumno perciba avances, probaría grupos de 5. Comprobaría también si vuelve a repasar y si recuerda lo estudiado en días posteriores.
