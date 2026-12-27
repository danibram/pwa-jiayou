# Revisión del léxico de Jiayou

Ejecuta `npm run lexico` desde la raíz con Node 24 o posterior. El script lee `content/seed.sqlite` y escribe sus resultados en `.cache/lexico/`. No cambia la app. Funciona sin conexión una vez que tiene las dos fuentes en caché.

## Seguimiento de las 49 fichas de la versión 18

La versión 19 corrigió 15 fichas, mantuvo 32 y dejó dos consultas abiertas. La [segunda revisión del catálogo](../../docs/data/revision-significados-v21.tsv) resolvió ambas en la versión 21. El [registro de decisiones](decisiones.tsv) conserva la decisión sobre cada aviso. La marca `conservada` se refiere al uso o la lectura que provocó ese aviso. La ficha puede haber recibido otras mejoras. Ningún docente ha validado estas decisiones.

- En 骑, los ejemplos de HSK 3 usan el verbo qí. El alumno ve la diferencia entre montar a caballo, ir en bici e ir en autobús. Los textos históricos también emplean 骑 para contar jinetes. [Han Dian](https://www.zdic.net/hans/骑) registra jì como lectura antigua y [el diccionario de Taiwán](https://dict.revised.moe.edu.tw/dictView.jsp?ID=43771) conserva esa lectura en 單騎. Hemos dejado el uso histórico fuera de la ficha inicial.
- En 棒 añadimos el sustantivo "relevo". El [diccionario de Taiwán](https://dict.revised.moe.edu.tw/dictView.jsp?ID=296&la=0&powerMode=0) recoge el uso para el corredor. La [crónica deportiva](https://www.sport.gov.cn/n20001280/n20067662/n20067613/c30085309/content.html) muestra cómo el ordinal puede identificar al atleta o al relevo que corre. La nota distingue ambos usos sin añadir otro clasificador.

Las referencias MOE breve y MOE revisado indican las filas de los diccionarios [abreviado](https://language.moe.gov.tw/001/Upload/Files/site_content/M0001/respub/dict_concised_download.html) y [revisado](https://language.moe.gov.tw/001/Upload/Files/site_content/M0001/respub/dict_reviseddict_download.html) de Taiwán. Las ediciones del 29 de septiembre de 2026 figuran en [el manifiesto de fuentes](../textbooks/advanced.json). Los siete nombres de Extra proceden de los personajes del primer volumen de [New Practical Chinese Reader](https://file.purpleculture.net/file/pdfpreview/9787561942772.pdf). El registro identifica las ediciones consultadas.

## Componentes y familias en la ficha

Tres subagentes revisaron las 1.498 parejas de Make Me a Hanzi. En el [registro por carácter](../../docs/data/revision-componentes.tsv), A cubre las filas 1 a 500, B las 501 a 1.000 y C las 1.001 a 1.498. La decisión final incluye una revisión posterior de los casos dudosos. Ningún docente ha validado el lote.

La columna `línea` apunta al diccionario original. Las ocho primeras columnas identifican la propuesta. Las demás recogen la decisión, las piezas que se muestran en la ficha y el motivo. En `trazos`, cada letra sigue el orden de escritura. La `s` marca la pista de significado y la `p` la de pronunciación. Una pista puede aludir a un sentido antiguo. La lectura del componente se elige para esa pareja y puede diferir de la que encabeza su ficha.

La primera revisión conservó 1.346 parejas, corrigió 12 y descartó 140. Por ejemplo, en [颗](https://www.zdic.net/hans/颗) se intercambiaron las funciones de 页 y 果. En [惫](https://www.zdic.net/hans/惫) y [荒](https://www.zdic.net/hans/荒) cambiaron los límites entre las piezas. Se excluyó el análisis fonético de [叛](https://humanum.arts.cuhk.edu.hk/Lexis/lexi-mf/search.php?word=叛) por desacuerdo entre fuentes.

### Segunda revisión de los caracteres sin desglose

El [segundo registro](../../docs/data/revision-desgloses.tsv) cubre los 1.292 caracteres que quedaban, incluidos los 140 descartados. Tres subagentes revisaron las filas 1 a 430, 431 a 861 y 862 a 1.292, identificadas por D, E y F. El registro recoge la decisión final tras contrastar las propuestas con el dibujo. Las 158 filas sin desglose explican el motivo. La revisión de ambos lotes es de IA.

Cada letra de `funciones` corresponde a una pieza de `piezas` y a una de las pistas separadas por barras. Los dígitos de `trazos` indican el índice de la pieza que contiene cada trazo, empezando en cero. El orden de la escritura puede intercalar piezas. En 辩 las siete primeras y las siete últimas líneas del dibujo pertenecen a 辡, con los dos trazos de 讠 en medio.

| Funciones | Ejemplo | Uso en la ficha |
| --- | --- | --- |
| `sp` | 辩 | 讠 aporta significado y 辡 orienta la pronunciación. La familia reúne otras fichas con la misma pista de sonido. |
| `ss`, `sss` | 休, 森 | Varias piezas aportan significado. La ficha agrupa las repeticiones de 木 en 森. |
| `vv` y otras combinaciones de `v` | 青 | Las piezas ayudan a reconocer la grafía. La ficha evita atribuirles un origen o sonido. |
| `s` y `v` | 家 | 宀 aporta la idea de techo. 豕 se identifica por su forma. |
| `-` | 人 | El carácter queda sin dividir. Puede dar una pista de sonido en otros caracteres. |

El segundo lote añadió 316 parejas fonéticas, 103 desgloses de significado, 597 gráficos y 118 mixtos. Antes del contraste independiente, los dos lotes sumaban 2.492 desgloses y 382 familias con al menos dos derivados. La ficha de una pieza también muestra su único derivado cuando lo hay.

Para las formas abreviadas se contrastaron el [diccionario de variantes de Taiwán](https://dict.variants.moe.edu.tw/dictView.jsp?ID=82914), [Han Dian](https://www.zdic.net/hans/𢀖) y las [estructuras de CJKVI](https://github.com/cjkvi/cjkvi-ids). Para las funciones se consultaron también entradas del [diccionario de la Universidad China de Hong Kong](https://humanum.arts.cuhk.edu.hk/Lexis/lexi-mf/search.php?word=罪). La lectura de una pieza rara puede diferir de la que se enseña para el mismo carácter usado como palabra.

### Contraste independiente de las 2.650 fichas

Tres subagentes nuevos revisaron el catálogo completo. G cubrió los caracteres 1 a 883, H los 884 a 1.766 e I los 1.767 a 2.650. Cada uno recibió el carácter, su pinyin, una glosa breve y una sugerencia de estructura gráfica de [CJKVI](https://github.com/cjkvi/cjkvi-ids). Escribieron sus propuestas antes de consultar los dos registros anteriores. El contraste posterior incluyó [Dong Chinese](https://www.dong-chinese.com/wiki), el [Shuowen Jiezi](https://github.com/shuowenjiezi/shuowen), [Han Dian](https://www.zdic.net/) y el diccionario de la [Universidad China de Hong Kong](https://humanum.arts.cuhk.edu.hk/Lexis/lexi-mf/), abreviado como CUHK. La revisión es de IA.

El [registro independiente](../../docs/data/revision-independiente.tsv) conserva las dos propuestas y la decisión final de cada carácter. Para comprobar un cambio, filtra por `corregir` en la columna `decisión`. La columna `referencia` indica una fuente de contraste, un dibujo de Hanzi Writer o la fila de origen. A, B y C remiten a `revision-componentes.tsv`. D, E y F remiten a `revision-desgloses.tsv`. El número corresponde a la columna `n` de cada registro.

| Ejemplo en `a_ciegas` o `anterior` | Interpretación |
| --- | --- |
| `讠青` | La primera pieza da significado y la segunda sugiere el sonido. Algunas propuestas a ciegas contienen más piezas. |
| `=木木木` | Las piezas aportan significado. |
| `:宀豕` | La propuesta incluye al menos una pieza gráfica. |
| `-` | Se deja el carácter sin dividir. |
| `?方` | El revisor identificó 方 y dejó la otra pieza por resolver. La decisión final de 旁 distingue cuatro piezas. |

Coincidieron 2.096 propuestas y difirieron 554. El recuento incluye variantes como 竹 y ⺮ y diferencias en el orden de las piezas. El contraste de las fuentes y las lecturas también detectó cambios en fichas cuyas piezas coincidían. Se corrigieron 75 análisis y se conservaron 2.575. De las fichas corregidas, 54 ganaron una pista de sonido, 10 cambiaron la lectura de un componente y 11 cambiaron la división gráfica o las pistas de significado. Hay 2.493 desgloses, 157 caracteres sin división, 1.728 fichas con pista de sonido y 397 familias con al menos dos derivados. Desde 1.800 fichas se puede abrir otro carácter de la familia fonética.

La decisión final usa las mismas letras que los lotes anteriores y añade `a` para un fonético abreviado. En [撤](https://humanum.arts.cuhk.edu.hk/Lexis/lexi-mf/search.php?word=撤), `sa` indica la mano y una abreviatura de 徹. El dibujo resalta solo los trazos presentes. En [静](https://humanum.arts.cuhk.edu.hk/Lexis/lexi-mf/search.php?word=靜), `pp` enlaza las familias de 青 y 争. En [梁](https://humanum.arts.cuhk.edu.hk/Lexis/lexi-mf/search.php?word=梁), `sps` distingue el agua, el sonido de 刅 y la madera. Las familias reúnen variantes como 刂 y 刀 aunque cada dibujo conserve su forma.

### Notas de los caracteres sin desglose

Tres subagentes revisaron uno por uno los 157 caracteres que quedaron sin dividir. El [registro de orígenes](../../docs/data/revision-origenes.tsv) recoge la decisión, el motivo y la fuente de cada caso. J revisó las filas 1 a 52, K las 53 a 104 y L las 105 a 157. Tras el contraste quedaron 100 notas de origen y 18 de forma. Se omitieron 39 explicaciones porque repetían la ficha, se basaban en hipótesis discutidas o aportaban poco para aprender el carácter. Ningún docente ha validado las notas.

- `origen` explica una grafía o un uso antiguo. [即](https://humanum.arts.cuhk.edu.hk/Lexis/lexi-mf/search.php?word=即) y [既](https://humanum.arts.cuhk.edu.hk/Lexis/lexi-mf/search.php?word=既) muestran a una persona ante la comida en dos momentos distintos.
- `forma` explica una simplificación o indica dónde mirar. En 士 la horizontal larga está arriba y en 土 está abajo.
- `omitir` deja la nota vacía. La decisión queda en el registro.

### Grafías históricas

El [registro de grafías](../../docs/data/revision-grafias.tsv) reúne 290 fichas. Los lotes 00 a 11 contienen los 120 caracteres que Make Me a Hanzi clasifica como `pictographic`. Para los lotes 12 a 28, tres subagentes revisaron el catálogo completo en grupos de 884, 883 y 883 caracteres. Después cotejaron las historias y las imágenes seleccionadas en lotes de diez.

El [cribado inicial](../../docs/data/cribado-grafias.tsv) conserva las 2.650 decisiones. La columna `lote` enlaza cada ficha con la revisión final. Un guion indica que el carácter quedó fuera de la selección. Las etiquetas describen la primera lectura. La evidencia de cada ficha puede matizarla.

| Cribado | Criterio inicial | Revisados | Con evolución |
| --- | --- | ---: | ---: |
| `previo` | Ya tenía ficha | 120 | 120 |
| `directo` | El signo completo parecía representar una figura u objeto | 107 | 107 |
| `derivado` | Conserva o modifica un dibujo anterior | 44 | 24 |
| `compuesto` | Combina varios elementos para expresar una idea o una escena | 276 | 21 |
| `dudoso` | Hay distintas lecturas del dibujo o de su relación con la forma actual | 88 | 18 |
| `excluir` | El cribado no encontró indicios suficientes para proponer una ficha | 2.015 | 0 |

La selección incluye escenas como [采](https://humanum.arts.cuhk.edu.hk/Lexis/lexi-mf/search.php?word=采), una mano que recoge frutos. En [丑](https://humanum.arts.cuhk.edu.hk/Lexis/lexi-mf/search.php?word=丑), 余, 于 y 广 una línea separa la grafía antigua de la forma tradicional para evitar que la flecha sugiera una descendencia directa. La simplificación reunió usos distintos. Las hipótesis que recoge cada nota se pueden contrastar en el apartado "Fuentes".

El lote 00 conserva las diez primeras fichas. Once subagentes revisaron los lotes 01 a 11, con diez caracteres por lote. Cada fila identifica el carácter del catálogo, la entrada consultada en la Universidad China de Hong Kong, las fuentes de contraste, las etapas comprobadas y el criterio de selección. La ficha compara dos o tres formas. Por ejemplo, [网](https://humanum.arts.cuhk.edu.hk/Lexis/lexi-mf/search.php?word=网) recuperó una grafía antigua tras pasar por [網](https://humanum.arts.cuhk.edu.hk/Lexis/lexi-mf/search.php?word=網). Los ejemplos de hueso, bronce y sello ilustran las diferencias entre escrituras. Pueden coexistir varias formas en una misma época.

En la segunda revisión, otros doce subagentes cotejaron las grafías de los lotes 00 a 11 con las inscripciones y las notas. Cambiaron cuatro selecciones.

- La [primera imagen de 京](https://commons.wikimedia.org/wiki/File:京-oracle.svg) citaba B08320, una referencia de bronce. La [imagen actual](https://commons.wikimedia.org/wiki/File:ACC-j13508.svg) corresponde a la forma oracular J13508.
- [主](https://humanum.arts.cuhk.edu.hk/Lexis/lexi-mf/search.php?word=主) y [示](https://humanum.arts.cuhk.edu.hk/Lexis/lexi-mf/search.php?word=示) comparten el dibujo oracular en T. Ambas fichas enlazan el mismo archivo y explican la relación. La imagen anterior de 主 llevaba la etiqueta de bronce y remitía al oráculo J12540.
- El [bronce de 羽](https://commons.wikimedia.org/wiki/File:羽-bronze.svg) permite distinguir las dos plumas de la explicación.
- El [bronce de 曲](https://commons.wikimedia.org/wiki/File:曲-bronze.svg) conserva las divisiones interiores de la inscripción de la vasija 曲父丁爵.

En la revisión histórica de los 29 lotes, tres subagentes cotejaron las 290 fichas con las reproducciones de la app y las fuentes de cada entrada. La revisión cambió 73 fichas, incluidas 62 notas para los alumnos. Se conservaron los 456 dibujos. Ningún especialista ha revisado el conjunto.

- La Academia Sínica identifica [心](https://xiaoxue.iis.sinica.edu.tw/char?fontcode=42.ECBF) como 42.ECBF y [月](https://xiaoxue.iis.sinica.edu.tw/char?fontcode=42.EEB0) como 42.EEB0. La página de [心 en Commons](https://commons.wikimedia.org/wiki/File:心-oracle.svg) cita la inscripción correcta y el código de 月. Las fichas enlazan con ambos registros por separado.
- La impronta de [西 en el bronce 師酉簋](https://xiaoxue.iis.sinica.edu.tw/char/?fontcode=38.E9F8) permite cotejar los seis huecos y el remate curvo. La ficha incluye este enlace porque el código de Commons no abría el registro.
- La Academia Sínica clasifica [la figura que corre](https://xiaoxue.iis.sinica.edu.tw/char/?fontcode=43.E6CF) bajo 夭 y [la que baila](https://xiaoxue.iis.sinica.edu.tw/char/?fontcode=42.EA06) bajo 舞. La CUHK lee [走 en la inscripción 合集 17230](https://humanum.arts.cuhk.edu.hk/Lexis/lexi-mf/search.php?word=走) y explica que [無 y 舞 compartían grafía](https://humanum.arts.cuhk.edu.hk/Lexis/lexi-mf/search.php?word=舞).
- En [若](https://humanum.arts.cuhk.edu.hk/Lexis/lexi-mf/search.php?word=若) una línea separa la figura oracular del signo que la sustituyó. En 串 separa el recorte de 患 de la grafía actual. En ambos casos una flecha sugeriría una evolución directa entre las imágenes.

De los [456 SVG locales](../../apps/web/src/components/origin/forms), 444 proceden de Wikimedia Commons. Cada ficha enlaza la página del archivo, como [魚 en hueso](https://commons.wikimedia.org/wiki/File:魚-oracle.svg). La última columna indica la procedencia de los archivos en el mismo orden que las descripciones.

- `commons` identifica 40 originales que Commons marca como de dominio público. En `commons/ACC-j13508`, el código identifica el original cuando su nombre difiere del archivo local. En 告, 率, 舊 y 衰 se amplió el margen del SVG sin modificar el trazado.
- `hanzi-life` identifica 404 trazados de dominio público de Commons que [Hanzi Life](https://github.com/luoke-ai/hanzi-life/tree/9be4cbd89f7057ade3a161ef2d0a6f28f66b38ff) centró y escaló. Se comprobó la referencia de cada trazado con el campo `src` y la página del archivo original. El [ejemplo de 串](https://commons.wikimedia.org/wiki/File:串-bigseal.svg) aísla el componente superior de 患 en el Liushutong. La ficha lo identifica con el nombre del diccionario.
- `kaiyuan` identifica el [sello de 錄](https://github.com/frankslin/kaiyuan-small-seal-font/blob/97433695858330ec9fdb7de9c4604da2f635eba6/glyphs/u3F98D.svg), entrada C-10434 de la edición de Chen Changzhi del Shuowen. Otros ocho sellos indican el código de Kaiyuan después de la barra. Entre ellos están las variantes 𦞅 de 胃, 朶 de 朵 y 𧗄 de 監. La app incluye la [licencia OFL y los avisos](../../apps/web/public/licenses/kaiyuan).
- `glyphwiki` identifica las variantes tipográficas de 亮, 歹 y 丐. La ficha separa cada variante de la forma actual sin indicar que una desciende de la otra. Se incluye la [licencia de GlyphWiki](../../apps/web/public/licenses/glyphwiki/LICENSE.txt).
- En [伞](https://humanum.arts.cuhk.edu.hk/Lexis/lexi-mf/search.php?word=傘) solo se comparan 傘 y 伞. No se pudo confirmar una forma anterior en las fuentes consultadas.

Para cambiar una nota, edita la ficha en [Konae](../../konae/README.md#historia-de-los-caracteres). Documenta el cambio en `revision-grafias.tsv` si el carácter figura allí y en `revision-origenes.tsv` en los demás casos. Cuando actualices la base inicial, ejecuta `npm run lexico:componentes`. El script compara las notas, las etapas, las fuentes y las descripciones del registro con las fichas de SQLite.

La ficha presenta la nota histórica y el análisis de componentes por separado. Ambos aparecen en 177 fichas. Las menciones de otros caracteres en las notas no crean enlaces fonéticos. El desplegable carga las grafías desde un módulo que la app incluye en su lista de recursos sin conexión.

### Verificación

1. Ejecuta `npm run lexico:componentes` para comprobar el registro, la correspondencia con los trazos y las fichas de la base inicial. Funciona sin red y forma parte de `npm run check`.
2. Para contrastar la cobertura con el diccionario, ejecuta `npm run lexico` una vez y luego `npm run lexico:componentes -- --fuente`. El script vuelve a calcular las propuestas y comprueba la asignación de los trazos cuando conserva la estructura original. Para las divisiones corregidas a mano comprueba el número de trazos, los índices de las piezas y los trazos del radical cuando coincide con una de ellas.
3. Corrige el desglose en el editor. Actualiza las columnas a partir de `decisión` en el registro independiente. Conserva los lotes de origen y las seis primeras columnas, que el script comprueba mediante una huella digital. Los registros y los desgloses adaptan el diccionario bajo [LGPL 3 o posterior](../../apps/web/public/licenses/makemeahanzi/LGPL.txt).
4. La prueba [characterParts.test.tsx](../../apps/web/tests/characterParts.test.tsx) recorre las fichas HSK y compara cada sección y sus enlaces con los datos de SQLite. Las pruebas detectan omisiones y errores de integración. La atribución de cada función requiere criterio lingüístico.

## Propuestas del lote de prueba

[El lote de prueba](piloto.json) conserva ocho propuestas ajenas a las 49 fichas. La versión 19 ya incorpora las correcciones de 场, 家 y 辆.

| Ficha | Qué cambia | Por qué |
| --- | --- | --- |
| [请 qǐng](https://www.zdic.net/hans/请) | Añade "pedir" a la palabra. | La ficha del carácter ya recoge esta acepción. |
| 书, 桌子 y 商店 | Enlaza libro con [本](https://www.zdic.net/hans/本), mesa con [张](https://www.zdic.net/hans/张) y tienda con [家](https://www.zdic.net/hans/家). | La versión 19 ya recoge el uso de 家 para contar tiendas. |
| [请](https://www.zdic.net/hans/请), [情](https://www.zdic.net/hans/情), [晴](https://www.zdic.net/hans/晴) y [清](https://www.zdic.net/hans/清) | Comparten la pista fonética 青. Las pistas de significado son 讠 habla, 忄 corazón, 日 sol y 氵 agua. | La ficha ya muestra los cuatro desgloses y su familia fonética. |

## Informes

- `pendientes.tsv` muestra las dudas y los avisos nuevos. Cada decisión usa el ID y una huella de la ficha, los motivos del aviso, la glosa del carácter y las entradas de CC-CEDICT. Un cambio en esos datos vuelve a abrir la revisión. Mover una entrada de línea en el diccionario no la reabre. Para registrar una decisión, usa la huella de `avisos.tsv` y actualiza la fila del ID en `decisiones.tsv`. Los estados son `pendiente`, `conservada` y `corregida`. Solo `conservada` retira un aviso vigente de la lista de pendientes.
- `avisos.tsv` reúne diferencias de lectura, escritura tradicional, acepciones y posibles usos como clasificador. Una ficha puede omitir a propósito un sentido poco frecuente. La falta de entrada puede corresponder a un nombre propio.
- `palabras.tsv` muestra el castellano de Jiayou junto a las acepciones en inglés de todas las lecturas del diccionario. El script compara la glosa breve de un carácter con las acepciones de la palabra de un solo carácter cuando cambia la lectura. No traduce ni certifica los significados.
- `clasificadores.tsv` exige que coincidan la escritura simplificada, la tradicional y la lectura del sustantivo. Busca la forma simplificada y la lectura del clasificador que indica el diccionario. Si falta su ficha o su categoría, explica el bloqueo. Por ejemplo, 只 zhǐ no puede sustituir a 只 zhī.
- `componentes.tsv` conserva la descripción de la forma. ⿰ indica izquierda y derecha, y ⿱ indica arriba y abajo. El script propone funciones solo si la fuente identifica dos partes distintas que encajan en el desglose. Las pistas en castellano traducen etiquetas de la fuente. Una pista no explica por sí sola el origen del carácter.
- `familias.tsv` agrupa dos o más caracteres por el mismo componente fonético explícito. La comparación de sílabas en `componentes.tsv` ignora el tono y se limita a las lecturas disponibles.
- `informe.json` guarda la revisión del catálogo, las huellas SHA-256 de las fuentes, las líneas de origen, los identificadores de las palabras que contienen cada carácter y los caracteres sin ficha HSK. El informe no incluye las frases del curso ni las de Jiayou.

## Correcciones

1. Crea un lote como `piloto.json` con el valor actual de `baseRevision` de `informe.json`. Indica la ficha, el campo completo antes y después, el motivo y la URL de consulta. Si el catálogo cambia, revisa las diferencias antes de actualizar la revisión.
2. Ejecuta `npm run lexico -- comprobar scripts/lexico/piloto.json`. Simula los cambios pendientes y aprobados con las validaciones del editor. No exporta el borrador.
3. Tras la revisión lingüística, registra `status` como `aprobado` y `reviewer` con el nombre del revisor en cada cambio aceptado. Usa `rechazado` para descartarlo o `pendiente` para aplazarlo. El script comprueba que existe el registro, pero no puede verificar la identidad del revisor ni leer su dictamen.
4. Ejecuta `npm run lexico -- borrador ruta/al/lote.json`. Solo los cambios aprobados pasan a `.cache/lexico/lote-…/`. Conserva el lote original como registro. El archivo `revision.json` incluye la procedencia y los componentes. Para llevar los componentes a la ficha, usa el registro por carácter descrito arriba. Si cambian las palabras o las glosas, `borrador.json` contiene una copia completa para el editor con las frases originales intactas. Publicar requiere otro paso.

El lote permite `senses` y `relations` en palabras, `gloss` y `definition` en caracteres, y `components` en el registro aparte. El editor valida los tipos de relación. El script solo propone clasificadores automáticamente. Para sinónimos, antónimos y otras relaciones hace falta una propuesta con fuente y revisión.

## Fuentes y pruebas

El script reutiliza el CC-CEDICT local de `scripts/textbooks` si está disponible. Si falta, descarga la edición disponible en MDBG. Para repetir un resultado conserva `cedict.gz` junto a su huella. [CC-CEDICT](https://www.mdbg.net/chinese/dictionary?page=cc-cedict) publica sus datos bajo CC BY-SA 4.0. El [diccionario de Make Me a Hanzi](https://github.com/skishore/makemeahanzi/blob/bddc96d41bef78427ed0e034e9f7e31d71fd1b92/COPYING) usa LGPL 3 o posterior. Los informes de trabajo quedan fuera de Git y de los paquetes que descarga la app.

Ejecuta `node --test scripts/lexico/lexico.test.mjs` para probar las reglas sin red.
