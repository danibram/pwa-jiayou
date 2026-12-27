# Revisar el vocabulario con Chino Simplificado

Desde la raíz, con Node 24 o posterior, abre Ardia y ejecuta `npm run chinosimplificado`. La primera descarga necesita la CLI `ardia` y acceso a las listas HSK en el navegador. El script compara las fichas activas de `content/seed.sqlite`, incluidas las que no tienen nivel HSK. Escribe en `.cache/chinosimplificado/` y deja el catálogo intacto.

```sh
npm run chinosimplificado
npm run chinosimplificado -- --nivel 2
npm run chinosimplificado -- --local
npm run chinosimplificado -- --nivel 2 --actualizar
```

El [buscador](https://www.chinosimplificado.com/buscador.php) admite caracteres, pinyin sin tonos, traducciones y componentes. Envía el formulario a `resultados.php`, que el sitio excluye en [robots.txt](https://www.chinosimplificado.com/robots.txt). Para obtener palabras completas, Ardia recorre [las listas HSK](https://www.chinosimplificado.com/hsk.php) por nivel e inicial. Lee la glosa de cada carácter en el título de su enlace, sin abrir la ficha. Las glosas individuales no determinan el significado ni la lectura de la palabra.

Ardia abre una pestaña temporal por nivel y espera un segundo entre consultas. El script reutiliza los niveles completos. Si falla una inicial durante la primera descarga, al repetir el comando continúa con las que faltan. Si Ardia se cierra durante la descarga, puede tener que repetir el nivel en curso. Tras un error 429, espera antes de reanudar.

- `--local` exige todas las listas solicitadas en caché y funciona sin Ardia.
- `--actualizar` vuelve a descargar las listas. Si falla un nivel, conserva su copia anterior.
- `--nivel 2` compara únicamente las fichas y la lista de ese nivel. Guarda los informes en `nivel-2/`. Una palabra ausente puede figurar en otro nivel. La ejecución completa cruza los seis niveles y las fichas extra a la vez.

## Comprobar la cobertura de la versión 21

Ejecuta `npm run chinosimplificado:verificar` desde la raíz. Funciona sin red, sin Ardia y sin caché. También se ejecuta al principio de `npm run check`.

Abre el [registro de la segunda revisión](../../docs/data/revision-significados-v21.tsv) como texto UTF-8 separado por tabuladores. Incluye las 5.049 fichas activas. Tres subagentes de Codex leyeron cada uno un tramo distinto de 1.683 fichas sin consultar las decisiones de la primera revisión. Entre los tres revisaron las 9.053 acepciones y 2.158 notas que había en la versión 20.

Cada subagente registró los bloques que terminó de leer y las propuestas para palabras concretas. `Revisor` y `Bloque` identifican la lectura de la ficha. Las fichas de un bloque completo sin propuesta de cambio figuran como `mantener`. Codex contrastó las propuestas, ajustó el texto y tomó la decisión final. No hubo validación docente.

| Filtro en `Decisión` | Fichas | Qué revisar |
| --- | ---: | --- |
| `acepciones` | 756 | Cambió la traducción, el orden o la categoría gramatical. Pueden haber cambiado también las notas. |
| `notas` | 110 | Solo cambió la explicación de uso. |
| `mantener` | 4.183 | Se conservaron las acepciones y las notas. |

Para revisar un cambio, compara `Antes` con `Resultado` y lee `Motivo`. Las fichas conservadas llevan `Antes` vacío. El verificador comprueba los ID, las asignaciones, los datos de las fichas y la coherencia de las decisiones. La huella incluye todos los ejemplos para detectar modificaciones posteriores. La comprobación de cobertura no mide la calidad de una traducción.

## Consultar la primera revisión

El [registro de decisiones](../../docs/data/revision-significados-v20.tsv) tiene una fila por ID. Ábrelo como texto UTF-8 separado por tabuladores. Puedes ordenar las filas sin perder la relación con el catálogo. Dos fichas de 还, por ejemplo, tienen lecturas e identificadores diferentes.

| Filtro | Qué permite comprobar |
| --- | --- |
| `Decisión = cambiar` | Compara `Antes` y `Después` en 392 fichas. Cambian las traducciones en 209 y solo las notas en 183. |
| `Decisión = mantener` | Lee el ejemplo y comprueba por qué se conservan las acepciones en las otras 4.657 fichas. |
| `Inicial` distinto de `-` | Compara las 33 propuestas originales con el resultado. Se aceptaron 19, se ajustaron 9 y se descartaron 5. |
| `HSK = extra` | Comprueba las 44 fichas sin nivel. Carecen de frases de ejemplo propias. |
| `Duda` con texto | Las consultas de 骑 y 棒 se resolvieron en la [versión 21](../lexico/README.md). |
| `Contraste` igual a `otra lectura`, `varias entradas` o `sin entrada` | Prioriza las 260 fichas que requieren más contexto para cotejarlas con Chino Simplificado. |

El verificador reconstruye la versión 20 con sus acepciones históricas y contrasta las decisiones de la versión 21 con el vocabulario de `content/seed.sqlite` tras deshacer las revisiones posteriores. Falla si falta o se repite un ID, si la decisión contradice el cambio o si varían la grafía, la lectura, el nivel, las acepciones, las notas o los ejemplos. Comprueba también las huellas de las acepciones de la versión 19 y de las 33 propuestas. Si cambia el catálogo, identifica las fichas afectadas y revísalas antes de actualizar el registro. Conserva el registro de la versión 20 como histórico al preparar el de otra versión.

Codex revisó las glosas. El script generó los resúmenes de `Motivo` a partir de las diferencias, las notas y los ejemplos. `Contraste` describe la comparación anterior a los cambios. `CC-CEDICT` indica las líneas que comparten grafía y lectura en la copia local, incluso si corresponden a otra acepción. La cobertura por ID no acredita una segunda revisión humana ni una comprobación individual de todas las notas y frases.

## Cómo leer el informe

Abre `comparacion.tsv` en una hoja de cálculo y filtra por estado. Cada fila muestra las acepciones actuales, la propuesta, la referencia en español, otras lecturas, los caracteres, un ejemplo y la URL. El archivo `informe.json` incluye todos los ejemplos y la revisión del catálogo.

El script exige la misma grafía simplificada y la misma lectura con tonos. Solo propone cambios si encuentra una entrada inequívoca y la ficha tiene una sola acepción sin nota. Para añadir un significado, la primera traducción debe coincidir y la alternativa debe aparecer en un ejemplo de Jiayou. Para añadir una nota, busca una aclaración breve entre paréntesis tras la misma traducción.

El estado `comparar` indica una diferencia de texto. Puede deberse a un sinónimo, a puntuación o a una acepción distinta. Por ejemplo, la entrada de 信封 incluye "carta", pero el ejemplo habla del sobre que contiene una foto. El estado `coincide` indica que el texto de la referencia coincide con una acepción. Ninguno de los dos estados certifica la traducción.

## Revisar un lote

Cada ejecución regenera `propuestas.json` con los cambios automáticos en estado `pendiente`. Trabaja sobre una copia para conservar tus decisiones. El archivo histórico [seleccion.json](seleccion.json) conserva las doce propuestas editoriales que se sumaron a las 21 automáticas del primer lote. Las 33 ya tienen una decisión en el registro. El script omite las propuestas descartadas mientras la ficha y la propuesta sigan iguales.

```sh
npm run lexico -- comprobar .cache/chinosimplificado/propuestas.json
node --test scripts/chinosimplificado/*.test.mjs
```

La comprobación simula los cambios con el editor. Revisa la categoría y el contexto antes de marcar una propuesta como aprobada. El [flujo de revisión del léxico](../lexico/README.md) explica cómo registrar al revisor y generar un borrador. Los datos extraídos quedan fuera de Git y de los paquetes de la app.
