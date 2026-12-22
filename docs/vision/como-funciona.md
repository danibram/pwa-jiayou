# Cómo funciona la app

Jiayou enseña palabras chinas a hispanohablantes. Las palabras vienen de las listas HSK 2.0 (niveles 1 a 6) y de la lista Extra, que se cura en el editor de contenidos. Cada palabra tiene su página y cada carácter su drawer; las normas de esas dos vistas están en [palabra-y-caracter.md](palabra-y-caracter.md).

## Qué entra en el plan

El alumno elige los niveles HSK y Extra desde Inicio u Opciones. El plan reúne esas palabras y las favoritas, sin duplicados. Quitar una favorita que queda fuera de las listas activas pausa sus repasos y conserva su progreso.

En [Temas](temas-y-listas.md) se puede explorar todo el catálogo y practicar listas públicas o personales. Fuera del plan, practicar una palabra deja intactos el cupo de nuevas y la fecha de repaso. Si la palabra está en el plan y toca repasarla, calificarla desde una lista resuelve el repaso de Hoy.

## Qué trae la app y qué se descarga

| Contenido | Dónde vive | Cuándo llega |
| --- | --- | --- |
| Palabras de HSK 1 y de Extra | En el JS de la app (`apps/web/src/data/vocabulary/hsk1.json`, `extra.json`) | Siempre, con la app |
| Palabras de HSK 2 a 6 | `packs/hskN/words.json`, servido desde `apps/web/src/data/vocabulary/hskN.json` | Al activar el nivel, abrir Temas, cargar una ficha que falta o recuperar listas personales |
| Caracteres de HSK 1 | En el JS (`apps/web/src/data/hsk1.json`) | Siempre |
| Caracteres de HSK 2 a 6 | `apps/web/public/packs/hskN.json` | Cuando lo necesitan las palabras activas |
| Trazos y audios | `apps/web/public/packs/hskN/strokes`, `apps/web/public/packs/hskN/audio`, `apps/web/public/audio` | Solo los de las palabras activas, en segundo plano |
| Cuántas palabras tiene cada nivel | Contado al compilar (`__WORD_COUNTS__` en `vite.config.ts`) | Siempre, para que el selector diga el tamaño antes de descargar |

Las listas de palabras y las de caracteres no van por el mismo nivel. Las palabras de HSK 3 usan caracteres de HSK 2 y de HSK 4, y cinco palabras de HSK 1 usan caracteres de HSK 2. Por eso activar HSK 1 descarga la lista de caracteres de HSK 2 (unos 9 KB), pero no sus palabras. De sus trazos y audios solo baja lo de los caracteres que aparecen en palabras de HSK 1.

## Activar y desactivar una lista

Al activar una lista, `prepareListMedia` (`apps/web/src/utils/levelPacks.ts`) hace esto, en orden:

1. Descarga las palabras de la lista (`loadLevelWords`). Si falla una, las demás siguen y el error se avisa al final.
2. Mira qué caracteres usan las palabras activas y descarga las listas de caracteres de esos niveles.
3. Guarda los trazos y audios de esos caracteres, seis a la vez, con una barra de progreso en Home.

Desactivar un nivel lo quita del plan al momento. Las favoritas se mantienen. Al cambiar la selección en Elegir niveles, la app conserva los paquetes que necesita para las palabras del plan y las listas personales y libera los que ya no usa. El progreso se conserva.

## Arranque y uso sin conexión

Antes de pintar la primera pantalla, `apps/web/src/index.tsx` carga las palabras de las listas activas desde la caché (`loadSelectedWords`). Así un enlace a `/palabras/<id>` o una sesión a medias encuentran su palabra. La espera dura como mucho un segundo y medio. Si la red va lenta, por ejemplo tras una actualización que cambia un pack, la app abre igual y las palabras aparecen al llegar. Si no hay red, abre con lo que tenga y reintenta la descarga cuando vuelve la conexión.

Al abrir un enlace a una palabra de un nivel inactivo, la app intenta cargar la ficha sin activar ese nivel. Si hay listas personales con palabras, al arrancar carga el texto del catálogo para localizar sus identificadores aunque hayan cambiado de nivel.

Cada pack tiene su caché, con el hash de sus archivos en el nombre (`jiayou-pack-hsk4-<hash>`). Las palabras de un nivel forman parte de su pack, así que un cambio en ellas cambia el hash de ese pack y de ningún otro. Si una actualización no se puede descargar, la app usa la copia anterior marcada como antigua y la cambia en cuanto hay red.

El service worker precachea el JS, el CSS, las fuentes y los trazos de HSK 1. Los packs quedan fuera de la precaché (`globIgnores` en `vite.config.ts`), y se descargan según lo que se estudie o consulte.

## Qué lee cada pantalla

| Pantalla | De dónde saca las palabras |
| --- | --- |
| Hoy y repaso | Las palabras del plan, incluidas las favoritas |
| Buscar | Las palabras del plan y los caracteres de los niveles activos |
| Temas | Todo el catálogo, con filtros por nivel y subtema |
| Página de palabra | La ficha y las palabras relacionadas que estén disponibles en el dispositivo |
| Drawer de carácter | Las palabras del plan y los caracteres de los niveles activos |
| Trazos y audios | `apps/web/public/packs/hskN/strokes`, `apps/web/public/packs/hskN/audio`, `apps/web/public/audio` | Solo los de las palabras activas, en segundo plano |
| Cuántas palabras tiene cada nivel | Contado al compilar (`__WORD_COUNTS__` en `vite.config.ts`) | Siempre, para que el selector diga el tamaño antes de descargar |

Las listas de palabras y las de caracteres no van por el mismo nivel. Las palabras de HSK 3 usan caracteres de HSK 2 y de HSK 4, y cinco palabras de HSK 1 usan caracteres de HSK 2. Por eso activar HSK 1 descarga la lista de caracteres de HSK 2 (unos 9 KB), pero no sus palabras. De sus trazos y audios solo baja lo de los caracteres que aparecen en palabras de HSK 1.

## Activar y desactivar una lista

Al activar una lista, `prepareListMedia` (`apps/web/src/utils/levelPacks.ts`) hace esto, en orden:

1. Descarga las palabras de la lista (`loadLevelWords`). Si falla una, las demás siguen y el error se avisa al final.
2. Mira qué caracteres usan las palabras activas y descarga las listas de caracteres de esos niveles.
3. Guarda los trazos y audios de esos caracteres, seis a la vez, con una barra de progreso en Home.

Desactivar un nivel lo quita del plan al momento. Las favoritas se mantienen. Al cambiar la selección en Elegir niveles, la app conserva los paquetes que necesita para las palabras del plan y las listas personales y libera los que ya no usa. El progreso se conserva.

## Arranque y uso sin conexión

Antes de pintar la primera pantalla, `apps/web/src/index.tsx` carga las palabras de las listas activas desde la caché (`loadSelectedWords`). Así un enlace a `/palabras/<id>` o una sesión a medias encuentran su palabra. La espera dura como mucho un segundo y medio. Si la red va lenta, por ejemplo tras una actualización que cambia un pack, la app abre igual y las palabras aparecen al llegar. Si no hay red, abre con lo que tenga y reintenta la descarga cuando vuelve la conexión.

Al abrir un enlace a una palabra de un nivel inactivo, la app intenta cargar la ficha sin activar ese nivel. Si hay listas personales con palabras, al arrancar carga el texto del catálogo para localizar sus identificadores aunque hayan cambiado de nivel.

Cada pack tiene su caché, con el hash de sus archivos en el nombre (`jiayou-pack-hsk4-<hash>`). Las palabras de un nivel forman parte de su pack, así que un cambio en ellas cambia el hash de ese pack y de ningún otro. Si una actualización no se puede descargar, la app usa la copia anterior marcada como antigua y la cambia en cuanto hay red.

El service worker precachea el JS, el CSS, las fuentes y los trazos de HSK 1. Los packs quedan fuera de la precaché (`globIgnores` en `vite.config.ts`), y se descargan según lo que se estudie o consulte.

## Qué lee cada pantalla

| Pantalla | De dónde saca las palabras |
| --- | --- |
| Hoy y repaso | Las listas activas (`vocabularyStore.getSelectedWords`) |
| Buscar | Palabras de las listas activas y caracteres de los niveles HSK activos. Debajo del buscador dice en qué listas busca ("en HSK 1 y 6") |
| Temas | Las listas activas, más las palabras de Extra con tema |
| Página de palabra | Solo abre palabras de las listas activas (`findSelectedWord`). Palabras cercanas, Suena parecido y Cómo se forma también salen de ahí |
| Drawer de carácter | Palabras con X y Suena parecido salen de las listas activas; el radical muestra caracteres de los niveles HSK activos |
| Trazos | Una lista o un tema se escribe con los caracteres de sus palabras, y un nivel HSK con los suyos, estén o no en el plan. Los de otros niveles se descargan al abrir la ronda. Un carácter suelto, abierto desde un drawer, se puede practicar aunque su nivel esté apagado |

## Comprobarlo

- `apps/web/tests/activeLists.test.tsx` comprueba el alcance de Buscar, Temas y las fichas.
- `apps/web/tests/explorerLists.test.tsx` cubre los filtros, el guardado en varias listas y la programación de repasos.
- `apps/web/tests/levelPacks.test.ts` comprueba la descarga, la lectura sin red y la retirada de niveles.
