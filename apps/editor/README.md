# Editor de contenidos

En `/editor.html`, una cuenta autorizada de Jiāyóu edita palabras, caracteres, temas y listas públicas. El editor lee la última versión de SQLite. Consulta la [guía de publicación en Konae](../../konae/README.md) para dar acceso a una cuenta o iniciar una base local vacía.

Para probar el editor en local, ejecuta `npm run editor` desde la raíz y abre `/editor.html` en la dirección que imprima Konae.

## Navegar entre fichas

Desde una palabra puedes abrir sus caracteres. Desde un carácter puedes volver a las palabras que lo contienen. Abre "Recursos publicados" para comprobar los audios, los trazos y las grafías de la última publicación. Los cambios del borrador aparecerán ahí cuando publiques.

Pulsa "Usar una frase existente" para compartirla con otra ficha. El editor muestra las fichas que se verán afectadas al corregir la frase. "Quitar frase" elimina el enlace de la ficha actual. Si quieres una variante, quita el enlace y añade una frase nueva.

En una palabra activa de HSK 1 puedes elegir su posición en "Orden inicial". El editor reajusta las demás posiciones y las conserva cuando cambia el pinyin.

## Editar

- **Palabras**: busca por chino, pinyin o traducción, filtra por nivel HSK y corrige la lectura, la traducción y los temas. En la ficha, el pinyin se edita sílaba a sílaba con su tono (o como texto, para lecturas con erhua) y los temas son fichas que se marcan con un clic. La escritura de una palabra publicada no cambia. "Lista" elige entre Extra y HSK 1 a 6, también para palabras publicadas: el identificador se conserva, así que el progreso sigue. "Nueva palabra" crea la entrada en el nivel del filtro activo, la pone arriba de la lista con la etiqueta "Nueva" y, si esa palabra ya existe, muestra sus datos con un botón para editarla en vez de duplicarla. El filtro Extra muestra las palabras sin nivel.
- En **Caracteres** puedes buscar entre las 6.500 fichas por carácter, pinyin o traducción. Elige un nivel HSK o **Fuera de HSK** para ver las 3.850 fichas sin nivel. La ficha conserva su identificador y su nivel. Puedes corregir el pinyin, la forma tradicional, el significado, el radical, el número de trazos y los índices de frecuencia y del estándar general. Si incluyes una frase, escribe el carácter en ella y añade el pinyin y la traducción.
- En **Componentes** elige el par de significado y sonido o el desglose por piezas. Asigna cada trazo a una pieza siguiendo el orden de escritura. En **Historia del carácter** puedes editar la nota y elegir hasta dos grafías, incluida la forma tradicional. Al quitar una nota, la siguiente publicación conserva la ficha sin esa nota.
- En **Temas** puedes crear y modificar temas y subtemas, cambiar su orden, elegir el tema padre y asignar palabras en bloque o una a una. El recuento incluye las palabras de los subtemas. En la ficha se editan las asignaciones directas. Puedes asignar una palabra a varios temas y subtemas. Los caracteres del tema son opcionales.
- En **Listas** puedes crear, modificar y ocultar listas públicas. En la ficha del libro, pulsa "Nueva sublista" para crear una lección o "Añadir lista existente" para agrupar una lista independiente. Las flechas cambian el orden de las sublistas en la app. "Separar" conserva la lista y sus palabras.
- Para elegir las palabras de una lista, combina filtros por tema, subtema y nivel HSK, pulsa "Añadir resultados" y ajusta la selección con las casillas. La lista conserva las palabras elegidas aunque cambien los temas o los niveles. Las listas personales y Favoritas pertenecen al perfil del navegador de cada alumno.
- Las flechas recorren la lista activa. El borrador se guarda solo un momento después de cada cambio; Cmd+S lo guarda al instante. Un punto dorado marca las entradas modificadas.

El editor guarda una copia local mientras envía el borrador privado a SQLite. Si falla el envío, conserva la copia local. Si dos dispositivos cambian la misma versión, exporta la copia pendiente antes de elegir qué cambios conservar.

## Revisar y publicar

Revisar muestra una entrada cada vez con las columnas Publicado y Propuesta. Puedes filtrar por HSK 1 a 6, Extra o Fuera de HSK, elegir palabras, caracteres, temas o listas, y buscar en el texto anterior y propuesto. El filtro usa el nivel del borrador. Anterior y Siguiente recorren las entradas visibles; Editar ficha abre la entrada seleccionada.

La comparación incluye traducciones, frases propias y relaciones, como sinónimos y antónimos. Las frases y relaciones sin cambios aparecen en Se conserva. Un borrador puede incluir frases de referencia por palabra; el editor las muestra al revisar y no las publica.

Escribe una nota y pulsa "Publicar versión". El editor valida el borrador completo, aunque hayas filtrado la revisión. Una corrección conserva los identificadores de las palabras publicadas, incluso si cambias su nivel. Si otra persona publica antes, vuelve a cargar la base y revisa tu borrador.

El despliegue normal incluye los trazos y las grafías. Para publicar una colección de medios en Konae Files, abre "Actualizar archivos del diccionario" y selecciona el archivo de transferencia que genera `npm run resources:konae`. No hace falta para corregir texto. El editor comprueba los paquetes antes de publicar y reutiliza los que ya coincidan. Una exportación JSON permite trasladar un borrador entre dispositivos. Solo el editor conectado a Konae puede publicar.

## Comprobaciones y distribución

```bash
npm test -w @jiayou/editor
npm run build -w @jiayou/editor
npm run preview -w @jiayou/editor
```
