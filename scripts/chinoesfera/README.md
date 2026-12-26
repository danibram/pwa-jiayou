# Frases de Chinoesfera

Desde la raíz del proyecto, con Ardia abierto y Poppler instalado, ejecuta:

```sh
mkdir -p .scratchpad/chinoesfera
ardia browse script --timeout 5m --close --out "$PWD/.scratchpad/chinoesfera/pdfs.json" < scripts/chinoesfera/descargar.js
python3 scripts/chinoesfera/extraer.py
```

Ardia descarga los [PDF de Chinoesfera](https://www.chinoesfera.com/pdfs/1.pdf) del 1 al 65. Para repetir la extracción sin red basta con el último comando. Los originales y los dos TSV quedan en `.scratchpad/chinoesfera/`, fuera de Git y de los paquetes de la app.

- `indice.tsv` recoge el título impreso, el enlace y los recuentos de páginas y filas para cada PDF. Los 17 documentos sin ejemplos contienen vocabulario, explicaciones o ejercicios de escritura.
- `frases.tsv` conserva una fila por intervención, ejemplo o verso. Ordena por número de PDF y orden para seguir cada conversación. El enlace apunta a la página donde empieza la intervención. Los PDF 57 y 61 omiten el pinyin. Los demás alternan tonos numéricos y tildes. Las observaciones señalan errores del original que conviene revisar.

La extracción usa las líneas con texto de `pdftotext -layout` de Poppler 26.10.0. Si cambia un documento o la distribución de las columnas, coteja las líneas con la página antes de reutilizar la tabla. En los PDF 19 y 55, la capa de texto pierde o repite caracteres. La transcripción de esas líneas sigue los glifos visibles.

El [registro de la versión 22](../../docs/data/revision-chinoesfera-v22.tsv) enlaza cada adaptación con su PDF, página y orden. La columna Posición indica dónde aparece el ejemplo en la ficha, contando desde 1. La selección excluye canciones, poemas, respuestas que dependen del diálogo y ejemplos que repiten un uso ya cubierto.

`npm run chinosimplificado:verificar` comprueba cada incorporación en el catálogo y en las listas de la app. Para cotejar las huellas de las versiones 20 y 21, el verificador retira esos 42 ejemplos en memoria. Los registros históricos se conservan intactos.
