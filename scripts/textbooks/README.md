# Contrastar las frases de Jiayou con manuales de chino

Estos scripts reúnen textos de docentes e instituciones, localizan construcciones y buscan referencias para las frases de HSK 1, 2 y 3. Escriben en `.scratchpad/textbooks/`. No cambian las fichas ni envían datos de Jiayou a terceros.

## Cómo ejecutarlos

Desde la raíz del proyecto, con Node.js 24 o posterior, curl y `pdftotext` de Poppler disponibles en el terminal, ejecuta lo siguiente.

```sh
node --test scripts/textbooks/*.test.mjs
node scripts/textbooks/collect.mjs && node scripts/textbooks/compare.mjs
```

La primera ejecución descarga los PDF de [sources.json](sources.json). Las siguientes aprovechan las copias guardadas en `pdf/`. Para trabajar sin red, añade `--offline` a la orden de recogida.

```sh
node scripts/textbooks/collect.mjs --offline && node scripts/textbooks/compare.mjs
```

El extractor comprueba la cabecera y el SHA-256 de cada archivo. Guarda los resultados y los fallos en `collection.json`. Si falta un documento, cambia la edición o falla la extracción, el proceso termina con error. En ese caso, los CSV de una ejecución anterior pueden seguir en el directorio. Vuelve a ejecutar ambas órdenes tras resolver el problema.

## Qué fuentes elegir

| Para qué | Fuente | PDF | Pasajes |
| --- | --- | ---: | ---: |
| Contrastar el español con el diálogo original | [Chino de la Junta de Andalucía](https://www.juntadeandalucia.es/educacion/permanente/materiales/index.php?etapa=14), [ejemplo bilingüe](https://www.juntadeandalucia.es/educacion/permanente/materiales/chino1/pdf/u1/ch_u1_t1_dialogos.pdf#page=3) | 33 | 640 |
| Comprobar el chino con textos revisados por docentes | [Learning Chinese, de Julian K. Wheatley](https://ocw.mit.edu/courses/res-21g-003-learning-chinese-a-foundation-course-in-mandarin-spring-2011/), [lecturas de la unidad 1](https://ocw.mit.edu/courses/res-21g-003-learning-chinese-a-foundation-course-in-mandarin-spring-2011/MITRES_21G_003S11_char01.pdf#page=14) | 7 | 686 |
| Comprobar el nivel de una pregunta o una construcción | Guías de [HSK 1](https://www.chinesetest.cn/userfiles/file/dagang/HSK1.pdf#page=16), [HSK 2](https://www.chinesetest.cn/userfiles/file/dagang/HSK2.pdf#page=19) y [HSK 3](https://www.chinesetest.cn/userfiles/file/dagang/HSK3.pdf#page=20), más [modelos de examen](https://admin.chinesetest.cn/godownload.do) | 6 | 443 |
| Buscar otro contexto de uso | [Beginning Chinese, de Lin Hong](https://openoregon.org/resources/#:~:text=Beginning%20Chinese%20textbook%20by%20Lin%20Hong), [ocho unidades en PDF](https://drive.google.com/drive/folders/1bSOIvGgl0SEc7M8hxOIwJw3mMigMROgT?usp=sharing) | 8 | 204 |

Wheatley explica cómo Tong Chen, Jin Zhang y Min-min Liang corrigieron textos y señalaron errores en los [agradecimientos del manual](https://ocw.mit.edu/courses/res-21g-003-learning-chinese-a-foundation-course-in-mandarin-spring-2011/MITRES_21G_003S11_ack_pfe.pdf#page=3). Esa información se refiere al manual. En los demás materiales la autoría o la procedencia institucional no acredita una segunda revisión de cada frase. Los cursos A1, A2 y B1 siguen otra escala. Solo las guías y pruebas de Chinese Test reciben un nivel HSK en el catálogo.

También consultamos las muestras de [HSK Standard Course](https://www.blcup.com/SeriesBook/index/8), de Jiang Liping. Las de [HSK 1](https://file.purpleculture.net/file/pdfpreview/hsk_standard_course_overview.pdf#page=6) y [HSK 3](https://file.purpleculture.net/file/pdfpreview/9787561938188.pdf#page=17) son PDF escaneados. La de [HSK 2](https://www.purpleculture.net/hsk-standard-course-2-with-1-mp3-p-17659/) ofrece imágenes. Las dejamos para consulta visual porque el reconocimiento puede confundir caracteres y tonos.

## Cómo revisar una ficha

1. Filtra `contraste.csv` por la ficha y el nivel. Cada ejemplo puede tener hasta cuatro referencias, una por grupo de la tabla. El comparador descarta las pruebas de niveles superiores. Dentro de cada grupo da prioridad a los mismos caracteres, después al solapamiento de pares de caracteres y a las construcciones compartidas.
2. Abre el enlace a la página. Lee el turno anterior y comprueba el hablante, el sentido de la palabra, la unidad de medida y el registro. En `pasajes.csv` puedes buscar la fuente, la escena y el turno. El extractor normaliza espacios y puntuación. Puede separar mal una línea, y los originales también contienen erratas de pinyin.
3. Consulta `estructuras.csv` para ver qué patrones aparecen en cada nivel y qué matiz conviene revisar. Las 57 reglas buscan secuencias de caracteres. Pueden confundir sentidos y omitir variantes. Cada columna cuenta textos chinos distintos dentro de ese grupo. Una casilla a cero solo describe esta muestra.
4. Filtra `ejercicios.csv` por nivel y patrón. Contiene 180 audiciones agrupadas por documento, página y número. En 80 aparece una pregunta marcada con 问. Para ver las imágenes, las opciones o el solucionario consulta el PDF. El script no deduce respuestas.
5. Comprueba los créditos, la edición y las condiciones de uso en `fuentes.csv` y en el original. Guarda los PDF y sus transcripciones en el directorio local excluido de Git. Para la aplicación, redacta un ejemplo propio, comprueba los tonos y el vocabulario de ese nivel y registra la página de referencia. Pide una lectura bilingüe antes de marcarlo como revisado por una persona.

En la versión 15, el comparador encontró 10 de las 1.248 frases tras quitar la puntuación y aplicar las equivalencias de caracteres tradicionales del diccionario local. Cuatro de esas coincidencias tienen traducción en el PDF. Otras 643 comparten léxico o una construcción y 595 quedan sin referencia. El español de un ejemplo parecido solo traduce su propio original.

El [registro de cambios de la versión 15](../../docs/data/textbook-review-v15.csv) recoge las adaptaciones de Jiayou, el motivo y las páginas consultadas. En 我一边吃饭，一边看电视。 la traducción anterior daba por hecho que era la cena. La nueva dice "Veo la tele mientras como". El lector puede comprobar el uso de 一边 en la [guía de HSK 3, página 21](https://www.chinesetest.cn/userfiles/file/dagang/HSK3.pdf#page=21).

## Cómo incorporar otro PDF

Comprueba la autoría, la revisión, el permiso de uso y la presencia de texto seleccionable. Da preferencia a obras con revisión docente documentada. Registra la serie en `books` de `collect.mjs` y añade a `sources.json` un identificador único, la serie, la URL HTTPS, la huella SHA-256 y el formato. Usa `pages` para delimitar un intervalo de páginas del PDF, contando desde 1. Reserva `level` para material que indique expresamente el HSK.

| Formato | Disposición que reconoce |
| --- | --- |
| `parallel` | Letra de turno, pinyin, chino y español |
| `speaker` | Nombre chino del hablante, pinyin y traducción con letra de turno |
| `listening` | Audiciones numeradas con voces 男, 女 y preguntas 问 |
| `reading` | Frases chinas en una o varias columnas |
| `dialogue` | Diálogo con iniciales y glosario lateral |

Comprueba varias páginas del PDF junto a sus filas extraídas, en especial las que contienen saltos de línea o columnas. Si añades una serie, revisa también los grupos que devuelve `compare` y las pruebas de `textbooks.test.mjs`. Si la huella de un PDF cambia, coteja la nueva edición antes de sustituirla.

## Ampliación de fuentes y revisión de la versión 16

El [registro de las 1.248 decisiones](../../docs/data/revision-hsk123-v16.csv) conserva el texto de cada versión, el motivo del cambio o de la conservación y los enlaces de consulta. La columna "Sin referencia en v15" delimita las 595 frases pendientes del primer cruce. Las columnas sobre el texto anterior permiten comprobar el resultado aunque una frase haya cambiado.

| HSK | Revisadas | Cambió el chino, el pinyin o el español | Solo cambió la segmentación | Sin cambios |
| --- | ---: | ---: | ---: | ---: |
| 1 | 324 | 67 | 11 | 246 |
| 2 | 316 | 118 | 39 | 159 |
| 3 | 608 | 254 | 84 | 270 |
| Total | 1.248 | 439 | 134 | 675 |

En el grupo de 595, las fuentes nuevas dieron 19 coincidencias de caracteres, 12 secuencias completas dentro de un texto más largo, 262 fragmentos y 302 referencias solo a la palabra. Cambiamos el texto de 223 de esas 595. Los agentes revisaron las fichas. Ninguna de las instituciones citadas ha aprobado las adaptaciones de Jiayou.

Después de ejecutar `compare.mjs`, usa Python 3.11 o posterior con los mismos programas de descarga y lectura de PDF.

```sh
python3 -m unittest scripts.textbooks.test_expand
python3 scripts/textbooks/expand.py
python3 scripts/textbooks/expand.py --offline
```

El primer uso descarga unos 130 MB en `.scratchpad/textbooks/extra/`. El script guarda las huellas en `extra/sources.json`. Tatoeba actualiza sus archivos semanalmente. Para comparar nuevas ediciones, mueve la carpeta de caché completa y conserva la anterior si quieres reproducir los resultados. El programa admite `--input` para leer otro contraste y `--output` para elegir un archivo de salida. Por defecto crea `.scratchpad/textbooks/ampliacion.csv` para la versión local del catálogo.

- El Instituto Confucio de Leipzig ofrece fichas de [HSK 1](https://www.konfuziusinstitut-leipzig.de/fileadmin/user_upload/HSK/Vokabelkarten/HSK1_A7.pdf), [HSK 2](https://www.konfuziusinstitut-leipzig.de/fileadmin/user_upload/HSK/Vokabelkarten/HSK2_A7.pdf) y [HSK 3](https://www.konfuziusinstitut-leipzig.de/fileadmin/user_upload/HSK/Vokabelkarten/HSK3_A7.pdf). El extractor lee cada columna por separado. Solo acepta fichas del nivel de Jiayou o de uno anterior.
- El [diccionario del Ministerio de Educación de Taiwán](https://dict.concised.moe.edu.tw/page.jsp?ID=6&powerMode=1) aporta definiciones y ejemplos. El archivo [entries.json](entries.json) contiene enlaces a las entradas. La clave `3:长` distingue zhǎng de cháng. Los usos y la pronunciación pueden variar entre regiones.
- [OPUS TED2020](https://opus.nlpl.eu/datasets/TED2020) reúne subtítulos traducidos por voluntarios. [TED describe su revisión](https://www.ted.com/participate/translate/guidelines). El localizador señala la línea del par español y chino simplificado en la distribución Moses v1. El alineamiento puede cortar una oración o agrupar varias. Ambas traducciones pueden proceder de un tercer idioma.
- [Tatoeba](https://tatoeba.org/en/downloads) aporta ejemplos de la comunidad. Seleccionamos las cuentas con nivel declarado 5, fechas válidas de creación y edición anteriores a 2022, sin etiquetas de incidencia que empiecen por @ ni votos negativos. Solo vinculamos el español cuando hay un enlace directo y ambos textos pasan los filtros. La columna de revisión indica si otra cuenta de nivel 5 votó a favor del chino. El nivel es autodeclarado y la procedencia de cada contribución no está certificada.

La ampliación compara secuencias chinas normalizadas. Un fragmento debe incluir la palabra objetivo, abarcar al menos tres caracteres y cubrir como mínimo la mitad del ejemplo. Un fragmento puede formar parte de otra palabra o tener un sentido distinto. "Solo ficha" indica que hay material para consultar el término. Incluso cuando coincide todo el chino, el español requiere una lectura aparte. Los textos de terceros permanecen en la caché local.

## Revisión de HSK 4, 5 y 6 en la versión 17

El [registro de las 4.404 frases](../../docs/data/revision-hsk456-v17.csv) contiene una fila por ejemplo. Filtra por "Decisión" para separar los cambios de texto de las correcciones de contexto. El ID de ficha permite distinguir palabras que se escriben igual. El registro incluye el criterio editorial de los cambios y las referencias localizadas para el texto final.

| Nivel | Frases revisadas | Cambios de texto | Solo contexto | Sin cambios |
| --- | ---: | ---: | ---: | ---: |
| HSK 4 | 601 | 110 | 0 | 491 |
| HSK 5 | 1.302 | 225 | 1 | 1.076 |
| HSK 6 | 2.501 | 436 | 1 | 2.064 |
| Total | 4.404 | 771 | 2 | 3.631 |

Tres agentes revisaron 44 bloques de frases y volvieron a consultar casos dudosos con materiales publicados. La revisión de Jiayou no cuenta con la aprobación de los autores de esos materiales.

### Repetir la consulta

Ejecuta estas órdenes desde la raíz con Python 3.11 o posterior, curl y Poppler. El script funciona por separado del comparador de HSK 1 a 3.

```sh
python3 -m unittest scripts.textbooks.test_advanced
python3 scripts/textbooks/advanced.py
python3 scripts/textbooks/advanced.py --offline
```

La primera ejecución guarda unos 120 MB en `.scratchpad/textbooks/advanced/`. Las URL, páginas y huellas están en [advanced.json](advanced.json). CC-CEDICT se actualiza periódicamente. Si la primera descarga recibe una edición más reciente, el programa avisa y guarda su huella en la caché. Los archivos ya descargados deben conservar su huella. Usa `--snapshot` y `--output` para comparar otras versiones sin sobrescribir el informe local.

Abre `.scratchpad/textbooks/avanzado.csv` para cotejar las frases con el material de consulta. Los textos de terceros permanecen en la carpeta local. La referencia de cada PDF indica la página del archivo, la de cada diccionario señala la fila del XLSX y la de cada corpus bilingüe indica la línea de los archivos paralelos en formato Moses. Todos los índices empiezan en 1.

### Elegir una referencia

- Para comprobar el nivel, el extractor usa las lecturas de las guías de [HSK 4](https://www.chinesetest.cn/userfiles/file/dagang/HSK4.pdf#page=16), [HSK 5](https://www.chinesetest.cn/userfiles/file/dagang/HSK5.pdf#page=16) y [HSK 6](https://www.chinesetest.cn/userfiles/file/dagang/HSK6.pdf#page=19), los modelos de [nivel 4](https://download.chinesetest.cn/newhsk-site/model/HSK4_yj.pdf#page=13), [nivel 5](https://download.chinesetest.cn/newhsk-site/model/HSK5_yj.pdf#page=12) y [nivel 6](https://download.chinesetest.cn/newhsk-site/model/HSK6_yj.pdf#page=15) y las [fichas HSK 4 del Instituto Confucio de Leipzig](https://www.konfuziusinstitut-leipzig.de/fileadmin/user_upload/HSK/Vokabelkarten/HSK4_A7.pdf). Descarta las preguntas y opciones de respuesta de las lecturas y los niveles superiores al de la ficha.
- Para precisar un sentido, consulta las ediciones [abreviada](https://language.moe.gov.tw/001/Upload/Files/site_content/M0001/respub/dict_concised_download.html) y [revisada](https://language.moe.gov.tw/001/Upload/Files/site_content/M0001/respub/dict_reviseddict_download.html) de los diccionarios del Ministerio de Educación de Taiwán. El [equipo editorial](https://dict.revised.moe.edu.tw/page.jsp?ID=13) documenta la elaboración de la segunda obra. La columna de ejemplos conserva las ilustraciones marcadas con [例], que pueden ser frases, expresiones o listas de palabras. El pinyin de Taiwán puede diferir del continental. Verifica la acepción cuando haya varias lecturas.
- Para contrastar la pronunciación y el vocabulario, [CC-CEDICT](https://cc-cedict.org/editor/editor.php?handler=Main) aporta entradas que revisa su equipo editorial. En 系领带 el informe enlaza los dos términos por separado. Para 纽扣儿 enlaza la forma 纽扣 sin el sufijo 儿.
- Para estudiar combinaciones de palabras en conversaciones y artículos, el script consulta [TED2020](https://opus.nlpl.eu/datasets/TED2020), [Global Voices](https://opus.nlpl.eu/datasets/GlobalVoices) y [News Commentary](https://opus.nlpl.eu/datasets/News-Commentary) a través de [OPUS, J. Tiedemann, 2012](https://aclanthology.org/L12-1246/). Comprueba el contexto antes de usar el español. El alineamiento es automático, puede mezclar oraciones y a veces ambos idiomas traducen una tercera lengua.

En la versión 17 coinciden los caracteres de 5 frases completas. Otras 15 aparecen dentro de textos más largos y 3.284 comparten un fragmento. El fragmento incluye la palabra objetivo y al menos un carácter adicional, con un mínimo de tres caracteres seguidos dentro de la misma cláusula. Las 1.100 restantes tienen referencias léxicas. Una coincidencia de caracteres no acredita que el sentido, el registro o la traducción sean los mismos.
