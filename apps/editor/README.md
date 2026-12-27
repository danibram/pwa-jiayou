# Editor de contenidos

Herramienta de escritorio para editar el vocabulario, los caracteres, los temas y las listas públicas de Jiāyóu. Funciona en el navegador, guarda borradores locales y promueve cada borrador a la siguiente versión del contenido escribiendo los archivos del repo. No toca el código de la app.

En Konae, el mismo editor publica desde `/editor.html` con una cuenta autorizada. Consulta la [guía de publicación en Konae](../../konae/README.md).

## Abrir el editor

Desde la raíz del repo, con sus dependencias instaladas:

```bash
npm run editor
```

Abre `http://127.0.0.1:4318`. El comando copia `content/snapshot.json`, `content/version.json` y la fuente WenKai a `apps/editor/public/base/` y arranca Vite. El mismo servidor atiende la promoción; sin él, el editor solo puede descargar archivos.

## Editar

- **Palabras**: busca por chino, pinyin o traducción, filtra por nivel HSK y corrige la lectura, la traducción y los temas. En la ficha, el pinyin se edita sílaba a sílaba con su tono (o como texto, para lecturas con erhua) y los temas son fichas que se marcan con un clic. La escritura de una palabra publicada no cambia. "Lista" elige entre Extra y HSK 1 a 6, también para palabras publicadas: el identificador se conserva, así que el progreso sigue. "Nueva palabra" crea la entrada en el nivel del filtro activo, la pone arriba de la lista con la etiqueta "Nueva" y, si esa palabra ya existe, muestra sus datos con un botón para editarla en vez de duplicarla. El filtro Extra muestra las palabras sin nivel.
- En **Caracteres** puedes buscar entre las 6.500 fichas por carácter, pinyin o traducción. Elige un nivel HSK o **Fuera de HSK** para ver las 3.850 fichas sin nivel. Puedes corregir el significado breve, la definición y el ejemplo. Si incluyes un ejemplo, completa la palabra, el pinyin y la traducción.
- En **Temas** puedes crear y modificar temas y subtemas, cambiar su orden, elegir el tema padre y asignar palabras en bloque o una a una. El recuento incluye las palabras de los subtemas. En la ficha se editan las asignaciones directas. Puedes asignar una palabra a varios temas y subtemas. Los caracteres del tema son opcionales.
- En **Listas** puedes crear, modificar y ocultar listas públicas. En la ficha del libro, pulsa "Nueva sublista" para crear una lección o "Añadir lista existente" para agrupar una lista independiente. Las flechas cambian el orden de las sublistas en la app. "Separar" conserva la lista y sus palabras.
- Para elegir las palabras de una lista, combina filtros por tema, subtema y nivel HSK, pulsa "Añadir resultados" y ajusta la selección con las casillas. La lista conserva las palabras elegidas aunque cambien los temas o los niveles. Las listas personales y Favoritas pertenecen al perfil del navegador de cada alumno.
- Las flechas recorren la lista activa. El borrador se guarda solo un momento después de cada cambio; Cmd+S lo guarda al instante. Un punto dorado marca las entradas modificadas.

"Guardar borrador" conserva el trabajo en este navegador. "Exportar borrador" descarga una copia que puedes importar en otro. Si el navegador no permite guardar o el borrador corresponde a otra versión de la base, el editor muestra el error y permite descargar la copia guardada antes de descartarla.

## Revisar y promover

Revisar muestra una entrada cada vez con las columnas Publicado y Propuesta. Puedes filtrar por HSK 1 a 6, Extra o Fuera de HSK, elegir palabras, caracteres, temas o listas, y buscar en el texto anterior y propuesto. El filtro usa el nivel del borrador. Anterior y Siguiente recorren las entradas visibles; Editar ficha abre la entrada seleccionada.

La comparación incluye traducciones, frases propias y relaciones, como sinónimos y antónimos. Las frases y relaciones sin cambios aparecen en Se conserva. Un borrador puede incluir frases de referencia por palabra; el editor las muestra al revisar y no las publica.

Promover publica el borrador completo, aunque la lista de revisión esté filtrada.

"Revisar" muestra cada cambio campo a campo, los archivos del repo que se escribirán y la versión actual del contenido junto a la siguiente. Escribe qué cambia en esta versión y pulsa "Promover a la versión N". El servidor de desarrollo entonces:

1. Valida el borrador contra `content/snapshot.json` (identificadores, niveles, temas, ejemplos).
2. Escribe los archivos afectados en sus rutas del repo: `apps/web/src/data/vocabulary/hskN.json`, `apps/web/src/data/topics.ts`, `apps/web/src/data/hsk1.json`, `apps/web/public/packs/hskN.json`, `apps/web/src/data/hskN.json`, las glosas de `apps/web/src/data/glosses/`, `content/snapshot.json` y el registro de identificadores `apps/web/src/data/vocabulary/published-ids.json`, con la revisión de cada entrada.
3. Sube `content/version.json` (número, fecha y notas) y regenera `apps/web/src/data/searchIndex.json` si cambió algún carácter.
4. Refresca `apps/editor/public/base/` y vacía el borrador local, de modo que el editor parte de la nueva base.

Después, revisa el diff con git, haz commit y despliega. La app muestra la versión del contenido en Opciones y, como los datos van en el build, ofrece la actualización con su aviso habitual a quien la tenga instalada. Las listas HSK 2 a 6 se sirven desde `apps/web/public/packs/`, cuyo hash entra en el nombre de la caché, así que una lista corregida se vuelve a descargar.

Sin servidor (por ejemplo, el build estático de `apps/editor/dist/`), "Prefiero descargar el archivo" guarda `jiayou-publicacion.json`. Desde la raíz del repo:

```bash
npm run promote -w @jiayou/editor -- /ruta/jiayou-publicacion.json --notes "Qué cambia"
```

`npm run export -w @jiayou/editor -- archivo.json` sigue existiendo: genera los mismos archivos en `apps/editor/export/` sin tocar el repo.

## Compatibilidad actual

Las correcciones de vocabulario HSK, caracteres y temas se promueven con los formatos actuales del proyecto. Una palabra nueva en un nivel HSK toma el identificador de catálogo (caracteres y lectura) y entra en `apps/web/src/data/vocabulary/hskN.json`. Los recuentos por nivel de la app salen de esas listas. Las palabras en Extra van a `apps/web/src/data/vocabulary/extra.json`. En la app, Extra es una lista de estudio más, junto a HSK 1 a 6, y aparece siempre en el selector de listas, aunque esté vacía: quien la marca recibe las palabras que traigan las siguientes versiones. Todo el vocabulario de la app sale del editor: el alumno no crea ni corrige palabras.

Los generadores antiguos (`build-vocabulary`, `localize-hsk`, `fetch-hsk`) reconstruyen datos desde sus fuentes externas y pueden pisar correcciones. Revisa el diff si los ejecutas después de promover.

## Comprobaciones y distribución

```bash
npm test -w @jiayou/editor
npm run build -w @jiayou/editor
npm run preview -w @jiayou/editor
```

El build genera una web estática en `apps/editor/dist/`. Sirve para editar y descargar borradores; promover requiere el servidor de desarrollo.
