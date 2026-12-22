# Diccionario de caracteres en castellano

## Cobertura comprobada

Las 2.650 fichas HSK y las [3.850 fichas de uso general](../apps/web/src/data/commonCharacters.json) suman 6.500 caracteres distintos. Cubren las 5.005 palabras del catálogo y los 3.711 ejemplos distintos de la ampliación. El recuento usa las formas simplificadas y el campo [kTGH de Unihan](https://www.unicode.org/reports/tr38/#kTGH) de la tabla de 2013 de China continental. La tabla no abarca todos los caracteres históricos ni todas las variantes tradicionales.

| Repertorio acumulado | Con ficha | Pendientes |
| --- | ---: | ---: |
| 3.500 comunes | 3.500 | 0 |
| 6.500 de uso general | 6.500 | 0 |
| 8.105 de la tabla completa | 6.500 | 1.605 |

Faltaban 873 caracteres comunes. Las 5.005 palabras usaban 26 caracteres sin ficha, de los que 22 ya estaban entre esos 873. Los otros cuatro eran 嗯, 踌, 飙 y 躇. Al revisar los ejemplos añadimos 25 fichas más del segundo nivel de la tabla.

## Segunda ampliación

Se incorporaron otros 600 caracteres en tres lotes de 200. La selección dio prioridad a las fichas que faltaban en los ejemplos de HSK, seguidas de las formas más frecuentes según los recuentos en chino de [wordfreq](https://github.com/rspeer/wordfreq). Se eligieron caracteres con trazos disponibles y ejemplos que se pueden consultar completos. Esos filtros dejan fuera algunos caracteres frecuentes que aún necesitan datos.

La versión 5 del contenido revisa 555 fichas existentes, sin añadir elementos a los mazos de estudio. Las 444 fichas de HSK 4 se revisaron una por una. En HSK 5 se corrigieron 34 y en HSK 6 otras 77. En conjunto cambiaron 42 lecturas principales y 44 formas tradicionales. El registro conserva las revisiones anteriores.

- 棒 significa "palo" y también "estupendo". El ejemplo 冰棒 significa "polo, helado de palo".
- [琢磨](https://zdic.net/hans/%E7%90%A2%E7%A3%A8) se lee zuó mo cuando alguien le da vueltas a una idea. Zhuó mó corresponde a tallar y pulir jade o pulir un texto.
- 脏 se lee zāng en 肮脏, "sucio", y se escribe 髒 en tradicional. En el sentido de órgano interno se lee zàng y se escribe 臟.
- En 13 fichas de HSK 4 a 6 la sílaba del ejemplo pierde el tono de cita. La definición señala el tono neutro, como en 胳膊, gē bo, "brazo".

Las 555 glosas revisadas ocupan como máximo 30 caracteres. El índice incluye la definición cuando difiere de la glosa. La ficha y la búsqueda conservan así las acepciones secundarias sin alargar la tarjeta.

## Tercera ampliación y revisión de HSK 5 y 6

La ampliación añade 848 caracteres de uso general. Tras seleccionar 800 por frecuencia y disponibilidad de trazos, incorporamos otros 48 para completar palabras como 馄饨, "wonton", y 蹒跚, "caminar tambaleándose". Las 2.350 fichas generales de esa etapa tienen trazos en Hanzi Writer Data. Todos los caracteres de los ejemplos tienen ficha.

La versión 6 completa la primera revisión semántica de las fichas de HSK 5 y 6. Las columnas de cambios cuentan fichas distintas, aunque se hayan modificado varios campos en la misma ficha.

| Nivel | Caracteres revisados en v5 | Revisados en v6 | Con cambios en v6 | Palabras revisadas en v6 | Palabras con cambios |
| --- | ---: | ---: | ---: | ---: | ---: |
| HSK 5 | 34 | 585 | 371 | 1.298 | 295 |
| HSK 6 | 77 | 893 | 562 | 2.500 | 405 |
| Total | 111 | 1.478 | 933 | 3.798 | 700 |

En el vocabulario cambiaron 691 entradas por sus acepciones o notas, 15 por la lectura y 11 por la forma tradicional. Algunas cambiaron en varios campos. Se conservaron los identificadores y las revisiones previas. En las tarjetas aparece primero el significado de la lectura elegida. Las notas de la ficha distinguen las demás lecturas.

- 上旬 son los primeros diez días del mes. 旬 expresa un periodo de diez días.
- 台风 se lee tái fēng. La acepción meteorológica, "tifón", se escribe 颱風. La [presencia escénica de un artista](https://zdic.net/hans/%E8%87%BA%E9%A2%A8) se escribe 臺風.
- 裁缝 se lee cái feng al hablar de un sastre o una modista. Cái féng expresa la acción de confeccionar ropa.
- En 媳妇, xí fù significa "nuera". La lectura coloquial xí fu significa "esposa". La ficha de 媳 ilustra la primera y el vocabulario recoge la segunda como lectura principal.
- En [斯文](https://dict.revised.moe.edu.tw/dictView.jsp?ID=143228&la=0&powerMode=0) usamos sī wen para describir a una persona de modales refinados y sī wén para la acepción literaria. En [恁般](https://zdic.net/hant/%E6%81%81%E8%88%AC) elegimos nèn bān. También se documenta rèn bān.

Los archivos TSV de caracteres de HSK 5 y 6 conservan la glosa breve en la segunda columna. Cuando la definición es más extensa, la sexta columna guarda el texto completo. Al importar un archivo de cinco columnas, `scripts/apply-gloss-tsv.mjs` sigue usando la glosa como definición. La prueba de reimportación de las 1.589 filas reprodujo las fichas, las glosas y los paquetes de ambos niveles.

## Cuarta ampliación

Las últimas 1.500 fichas completan los dos primeros niveles de la tabla. Comparamos los 6.500 caracteres con las posiciones 1 a 6.500 de Unihan, una por una. Cada ficha nueva incluye la forma tradicional, el pinyin, el significado en castellano, el radical, el número de trazos y un ejemplo con su lectura y traducción. Hay 1.440 ejemplos distintos en esta tanda. Cuando dos fichas comparten una palabra con la misma lectura, usamos la misma traducción.

Una segunda lectura independiente cubrió las 1.500 propuestas. Estas decisiones ilustran cómo resolvimos algunas discrepancias entre fuentes.

- [麦稃](https://zdic.net/hans/%E9%BA%A6%E7%A8%83) se refiere al salvado de trigo. La entrada de 稃 explica el sentido más amplio de cascarilla de un cereal.
- En [犄角](https://dict.revised.moe.edu.tw/dictView.jsp?ID=87333), elegimos jī jiao con tono neutro para "cuerno" y jī jiǎo para "esquina". También se documenta [jī jiǎo para ambos sentidos](https://dict.concised.moe.edu.tw/dictView.jsp?ID=21197&la=0&powerMode=0).
- En [箪食壶浆](https://ctext.org/dictionary.pl?char=%E7%B0%9E%E9%A3%9F%E5%A3%BA%E6%BC%BF&if=gb&remap=gb) leemos 食 como sì. Traducimos la expresión completa como "recibir a las tropas con comida y bebida".
- [𥻗子](https://zidian.odict.net/1176076049083/) puede referirse a distintos cereales partidos. El ejemplo 大𥻗子 recoge el uso para el maíz partido en trozos gruesos.
- [霨](https://zdic.net/hans/%E9%9C%A8) describe el aspecto de las nubes al elevarse. El ejemplo [李霨](https://ctext.org/dictionary.pl?char=%E9%9C%A8&if=gb) ilustra su uso en un nombre propio.

Hanzi Writer Data ofrece animaciones para 6.371 formas principales. Las otras 129 fichas muestran el carácter y el número de trazos de Unihan. El botón de práctica aparece solo cuando hay datos de trazos. Las dos fuentes de la app cubren las 6.500 formas principales y las variantes tradicionales de las 3.850 fichas generales.

## Revisión en contexto

La [comparación con textos chinos](traducciones-en-contexto.md) recoge 44 fichas de uso general y las 3.798 palabras de HSK 5 y 6. Ajustamos 22 fichas generales. En la versión 7 del catálogo corregimos cuatro palabras y el ejemplo de 敷. En la versión 8 ajustamos 26 palabras más y en la versión 9, otras 43.

Para la versión 10 [contrastamos 200 palabras más](traducciones-en-contexto.md#cuarta-revisión-de-hsk-5-y-6). Cambiamos 37 de HSK 5 y 43 de HSK 6. El catálogo conserva los identificadores y las revisiones anteriores.

Para la versión 11 [contrastamos las 3.437 palabras pendientes](traducciones-en-contexto.md#quinta-revisión-de-hsk-5-y-6). Ajustamos 83 fichas de HSK 5 y 214 de HSK 6. El [registro por palabra](revision-hsk-11.csv) recoge las fuentes y permite comparar cada cambio con la versión anterior.

| Nivel | Palabras del catálogo | Con textos documentados | Pendientes de este contraste |
| --- | ---: | ---: | ---: |
| HSK 5 | 1.298 | 1.298 | 0 |
| HSK 6 | 2.500 | 2.500 | 0 |
| Total | 3.798 | 3.798 | 0 |

El recuento exige al menos un ejemplo externo por palabra. Una misma palabra puede tener otras acepciones o lecturas que el ejemplo elegido no ilustra.

- 土地 se lee tǔ dì cuando significa "terreno" y tǔ di cuando nombra al dios local de la tierra.
- 做功课 significa "hacer los deberes". Al planear un viaje, puede significar "informarse de antemano".
- En 拿我开心, la persona que habla es el blanco de la broma. En 别拿我开心 traducimos la expresión completa como "no me tomes el pelo".
- En 一户人家, rén jiā significa "una familia". Como pronombre, rén jia puede referirse a los demás o al propio hablante.
- En 我难得有时间, 难得 expresa frecuencia. La frase significa "rara vez tengo tiempo".
- En 敷衍, fū yan corresponde a hacer algo por cumplir o dar largas a alguien. También se documenta la pronunciación plena fū yǎn, que en textos literarios puede significar "exponer y desarrollar una idea".
- El ejemplo de 蘧 pasa a ser 蘧然觉, "despertarse sobresaltado". La frase de Zhuangzi permite distinguir esta lectura del sentido de sorpresa agradable.

## Plan de trabajo

1. Pedir a un revisor bilingüe que contraste las acepciones de HSK 5 y 6 con varias lecturas. Priorizar las palabras que cambian de significado al perder el tono de la segunda sílaba.
2. Contrastar con un revisor bilingüe las variantes regionales y los términos especializados de la última ampliación. Buscar datos de animación para los 129 caracteres pendientes y verificar el orden de los trazos.
3. Revisar los 1.605 restantes por especialidad. Distinguir nombres, topónimos, términos técnicos y usos clásicos. Verificar los casos dudosos con un revisor bilingüe antes de darlos por cerrados.

## Revisión de cada lote

- Comprobar la forma principal, la tradicional y la lectura en el contexto del ejemplo. Si una forma corresponde a varias entradas, conservar la búsqueda de ambas.
- Escribir el significado en castellano y traducir el ejemplo como una expresión completa. Si el carácter solo aporta una sílaba, explicar en qué palabra aparece. Marcar los usos literarios y los apellidos.
- Contrastar las lecturas y los compuestos con [CC-CEDICT](https://www.mdbg.net/chinese/dictionary?page=cc-cedict). Revisar a mano las discrepancias, los tonos neutros y las palabras con más de una lectura.
- Hacer una segunda lectura independiente. Comprobar que la ficha, el ejemplo y las palabras que ya estudia el alumno concuerdan. Si hay dudas, documentar la lectura elegida y el sentido que queda fuera.
- Comprobar la cobertura, los duplicados, los trazos y el buscador con y sin conexión antes de publicar.

## Decisiones de esta edición

- Las fichas destacan la lectura que usa el catálogo. En 钥匙, la segunda sílaba es neutra y la palabra significa "llave". La ficha de 匙 también recoge chí, "cuchara". En 糖葫芦, 芦 forma parte de 葫芦 y se pronuncia lu. La lectura lú y el significado "carrizo" corresponden a otra acepción.
- El buscador conserva 著 y la variante tradicional de 着. Al escribir 著 presenta primero la coincidencia literal. La ficha de 姜 distingue 薑, "jengibre", del apellido 姜.
- El ejemplo y su pinyin coinciden con una entrada completa de CC-CEDICT en 3.027 de las 3.850 fichas de uso general. Para las otras 823 se revisaron las palabras y sílabas por separado, incluidas las lecturas que difieren de CC-CEDICT. En la última tanda, 731 ejemplos coinciden y 769 necesitaron ese cotejo adicional. Entre ellas hay expresiones con partículas, apellidos e importes. La sílaba final de 胳膊 es neutra y la respuesta afirmativa [嗯 se transcribe ǹg](https://zdic.net/hans/%E5%97%AF), igual que en el catálogo.
- Una segunda lectura contrastó las propuestas de los agentes con las fichas y los ejemplos. Falta la validación de una persona bilingüe. Las fichas seleccionan acepciones útiles para estudiar y pueden quedar lecturas especializadas por incorporar.
- El buscador añade las fichas generales al catálogo al iniciar la app. Si Konae publica un carácter que ya tiene ficha local, prevalece la publicación. Las fichas generales no entran en los repasos y sus trazos se guardan al consultarlos. Para actualizar esas fichas hay que compilar la app.
- Una mejora futura es guardar cada lectura con sus propias acepciones, forma tradicional y ejemplos. Así la ficha podría seleccionar el sentido de la palabra de origen cuando dos palabras del catálogo requieran lecturas distintas.

## Fuentes

El proyecto adapta y traduce al castellano lecturas, acepciones y ejemplos de [CC-CEDICT, edición del 11 de diciembre de 2026](https://www.mdbg.net/chinese/dictionary?page=cc-cedict). Las traducciones y adaptaciones se distribuyen bajo [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). El orden, los radicales y las variantes se cotejaron con [Unihan y CJKRadicals de Unicode 18](https://www.unicode.org/Public/18.0.0/ucd/) bajo la [licencia de Unicode](https://www.unicode.org/license.txt). Los recuentos de trazos proceden de [Hanzi Writer Data 2.0.1](https://github.com/chanind/hanzi-writer-data) cuando existe animación y del campo kTotalStrokes de Unihan en los demás casos. Para resolver dudas de lectura y uso consultamos también [Hàndiǎn](https://zdic.net/), [Xinhua](https://github.com/pwxcoo/chinese-xinhua) y el [diccionario del Ministerio de Educación de Taiwán](https://dict.revised.moe.edu.tw/).
