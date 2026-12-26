# Qué probar en Jiayou después del repaso

26 de diciembre de 2026 · Catálogo local v21 · HSK 2.0

Probaría **un diálogo de dos turnos al terminar el repaso**. El alumno lee palabras que ya ha visto, toca una si se atasca y responde a una pregunta sobre la escena. La respuesta permite comprobar si ha entendido la frase aunque reconozca cada palabra por separado.

[Abrir la demo local](dialogos.html) · [Explorar 210 frases candidatas de HSK 1](frases-hsk1.csv)

La demo tiene tres diálogos y una prueba de oído con 买 y 卖. Abre el HTML desde el repositorio para cargar la fuente y el audio. La demo usa ejemplos de Jiayou y preguntas nuevas. No lee la cuenta, guarda respuestas en disco ni cambia Hoy.

## Qué probaría primero

| Orden | Cambio | Dónde encaja | Qué observar |
| --- | --- | --- | --- |
| 1 | Tocar una palabra completa, desplegar pinyin y español por separado y responder una pregunta | En el resumen, debajo de la frase que ya aparece | Si el alumno entiende otra frase con esas palabras sin abrir la traducción |
| 2 | Contrastar dos palabras después de confundirlas | En la corrección de una respuesta y en "Suena parecido" | Si distingue el mismo par otro día, con el orden cambiado |
| 3 | Dar una explicación breve en español cuando el error es de uso | Bajo la respuesta, junto al ejemplo que explica la diferencia | Si aplica la pista a un ejemplo distinto |
| 4 | Encontrar un carácter a partir de dos componentes | En el buscador de caracteres, desde "No sé cómo se lee" | Si encuentra 信 a partir de 亻 y 言 sin conocer xìn |
| 5 | Comparar el trazo propio con el modelo tras escribir de memoria | En Trazos, aprovechando "Tu trazo" | Si identifica qué cambiaría antes de volver a escribir |

El orden refleja el trabajo que ya hace la app y el coste de probar cada idea. No hay datos de uso que demuestren una mejora.

## Cuánto se puede hacer con el catálogo actual

El repositorio contiene 5.049 fichas y 5.759 textos de ejemplo distintos. Para la primera prueba conté solo las 158 fichas de [HSK 1](../../apps/web/src/data/vocabulary/hsk1.json). Agrupé los ejemplos por texto chino y apliqué [phraseParts y phrasePath](../../packages/content/src/phrases.ts) con [la apertura de la app](../../apps/web/src/data/phrases.ts) y el nivel 1 como único nivel activo.

| Frases distintas | En la ruta de aprendizaje | Fuera de la ruta | Total |
| --- | ---: | ---: | ---: |
| Todas las palabras tienen ficha | 103 | 210 | 313 |
| Algún fragmento aporta contexto sin ficha propia | 7 | 10 | 17 |
| Total | 110 | 220 | 330 |

Las 210 candidatas pueden aparecer ya en fichas. Para evaluar comprensión habría que evitar repetirle al alumno el ejemplo que acaba de ver. Una frase que el programa puede dividir en palabras aún necesita revisión de sentido y naturalidad.

El [CSV](frases-hsk1.csv) incluye la frase, el pinyin, la traducción, la segmentación y las últimas palabras que introduce la ruta. Para calcular el paso mínimo tomé el mayor de los índices de primera aparición de sus palabras, empezando en 1. Al paso 12 hay 3 candidatas, al 20 hay 11 y al 50 hay 82. **Los pasos son frases de la ruta, no días de estudio.** Las listas, los repasos y el progreso de cada alumno cambian el orden real.

### Tres escenas que ya se pueden montar

| Paso mínimo | Intercambio | Pregunta | Qué distingue |
| --- | --- | --- | --- |
| 24 | 我的钱在哪儿？ / 钱在桌子上。 | ¿Dónde buscarías el dinero? | 桌子 identifica la mesa. 上 indica la posición. |
| 31 | 你在哪儿工作？ / 我在医院工作。 | ¿Sabemos dónde trabaja o qué profesión tiene? | La respuesta da el lugar. Trabajar en un hospital no implica ser médico. |
| 46 | 你喜欢喝茶吗？ / 我不喝茶。我想喝水。 | ¿Qué le servirías? | Quien responde rechaza el té y pide agua. Reconocer 茶 puede llevar a elegir mal. |

Cada escena combina una frase de la ruta y al menos una candidata. Un editor elige qué líneas forman una conversación y revisa que solo haya una respuesta defendible. Si aún faltan palabras, se conserva el resumen actual. Para probar antes del paso 24, al paso 8 ya se pueden enlazar 你是中国人吗？ y 我是中国人。 Es una buena demostración de la interfaz, aunque la repetición hace que la pregunta sea fácil de adivinar.

## Qué aporta cada referencia

Abrí en Ardia el aula de Iberochino y las fichas, el buscador y las lecturas de Chino Simplificado. Algunas páginas piden iniciar sesión. Para las demás referencias revisé sus páginas oficiales, documentación y ejemplos públicos. No probé los cursos de pago ni medí resultados de alumnos. Para Mandarin Master usé la página de destino del anuncio.

| Referencia | Qué ofrece | Qué probaría en Jiayou |
| --- | --- | --- |
| [Tongtong](https://www.tongtong.app/es) y su [gramática](https://www.tongtong.app/es/grammar) | Selecciona historias según las palabras conocidas. Permite consultar palabras y comparar expresiones que se confunden. | Elegir por las palabras vistas en el perfil. En una segunda prueba, admitir una palabra nueva y explicarla antes de leer. |
| [Iberochino, ejercicios de frases](https://www.iberochino.com/aula/ejercicios.php?lec=1&tipo=fra) y [fonética](https://www.iberochino.com/aula/practicas.php?fon=1) | Ofrece nueve combinaciones de pregunta y respuesta entre audio, hanzi, pinyin y español. En fonética se escucha una sílaba y se elige el tono. | Reutilizar una escena para leer y, después, escuchar con el texto oculto. Reservar la escucha para escenas con voz de frase completa. |
| Chino Simplificado, [lecturas](https://www.chinosimplificado.com/lecturas.php), [ficha de 信](https://www.chinosimplificado.com/hanzi.php?nord=11927) y [buscador](https://www.chinosimplificado.com/buscador.php) | Admite textos propios y permite volver a la lectura tras consultar un carácter. La ficha agrupa vocabulario por orden de estudio. El buscador combina componentes. | Abrir primero la palabra, luego sus caracteres. Mantener el punto de lectura al volver. Ofrecer búsqueda por componentes aunque el alumno desconozca el pinyin. |
| [Mandarin Master](https://www.cursodechino.online/mandarin-master/) | Propone crear frases desde la primera semana y enviar un monólogo en la tercera. Dedica prácticas a dificultades de hispanohablantes. | Tras leer 我在医院工作, pedir que diga dónde trabaja cambiando el lugar. Mostrar un ejemplo posible y dejar que se compare. |
| [Duolingo](https://blog.duolingo.com/guide-to-duolingo-practice-hub/) | Permite elegir práctica de errores o escucha fuera de la lección. La oferta depende del curso. | En "Te cuestan", distinguir un fallo de escucha de uno de significado cuando se conozca el tipo de ejercicio. |
| [ChineseSkill](https://blog.chineseskill.com/about/) | Combina explicaciones breves, patrones de frase, audio, escritura y relatos graduados. | Reutilizar el patrón 在 + lugar + 工作 en una frase distinta al día siguiente. |
| [HelloChinese](https://www.hellochinese.cc/es) | Presenta vídeos de hablantes nativos y ejercicios con reconocimiento de voz. | Grabar dos versiones de una conversación corta y probar si el alumno entiende otra voz antes de asumir el coste del vídeo. |
| [Drops](https://languagedrops.com/welcome) y [Review Dojo](https://support.languagedrops.com/hc/en-us/articles/19334419328275-Dojo-Feature-What-is-it-and-How-to-Review-Words) | Acota el tiempo de práctica y separa el repaso espaciado. | Ofrecer una sola escena opcional al terminar. Mantener visible la salida y evitar otra cola de tareas. |
| [Skritter](https://docs.skritter.com/article/281-writing-modes) | Permite dejar el trazo tal como se dibujó y retirar pistas y corrección automática. | Probar una ronda libre con corrección al final usando la tinta que Jiayou ya recoge. |
| [Du Chinese](https://duchinese.net/blog/2019/10/28/53-addressing-colleagues-in-the-workplace-hsk-6-reading-practice/) | Se puede ocultar el pinyin, consultar una palabra y guardarla mientras se lee. | Separar las dos ayudas. Dejar que el alumno guarde la palabra en una lista personal sin añadirla automáticamente a Favoritas. |
| [ChinesePod](https://www.chinesepod.com/start-learning-mandarin) | Desglosa un diálogo en vocabulario, variaciones, gramática y ejercicios. | Tras el diálogo, cambiar solo un elemento y preguntar cómo cambia el sentido. |
| [Arch Chinese](https://archchinese.com/mandarin_chinese_tone_drill.html) | Pasa de sílabas sueltas a palabras de varias sílabas y permite volver a escuchar cambios de tono. | Empezar por pares aislados con grabaciones verificadas y probar más tarde el mismo contraste dentro de una frase grabada. |
| [HanziHero](https://hanzihero.com/docs/characters) | Relaciona los componentes y los sonidos con una ayuda para recordar el carácter. | Ofrecer una nota personal junto al desglose de componentes. Distinguir la regla para recordar de la etimología. |
| [Mandarin Bean](https://mandarinbean.com/) | Organiza lecturas por nivel con audio de docentes. | Encargar primero la lectura de las escenas que los alumnos repiten. Comprobar pronunciación y velocidad antes de ampliar el lote. |

## Dónde encaja en el código

- [PhraseReward](../../apps/web/src/components/learning/summary/PhraseReward.tsx) ya ofrece audio y "¿Qué dice?", que revela a la vez pinyin y español. Separaría ambas ayudas y dejaría la escena como acción secundaria del resumen.
- [PhraseLine](../../apps/web/src/components/PhraseLine.tsx) conoce los límites de las palabras, pero su acción actual abre caracteres individuales. En el lector, tocar 医院 debería aclarar "hospital". Desde allí se podrían consultar 医 y 院. Conservaría el comportamiento actual en las demás pantallas.
- [phraseFocus](../../apps/web/src/utils/phraseFocus.ts) distingue palabras vistas y pendientes. Para empezar usaría escenas revisadas con todos sus identificadores disponibles, al menos una palabra de la sesión y ninguna pendiente. El filtro da por vistos los niveles anteriores al elegido. No presentaría esa suposición como dominio demostrado.
- [ChoiceCard](../../apps/web/src/components/learning/ChoiceCard.tsx) ya identifica la opción equivocada. [SoundAlike](../../apps/web/src/components/SoundAlike.tsx) separa palabras que suenan igual, tonos distintos y confusiones editoriales. Solo propondría una prueba de oído cuando el audio distinga las opciones. Para 他 y 她 hace falta contexto escrito.
- [speech](../../apps/web/src/utils/speech.ts) puede encadenar sílabas o usar la voz del dispositivo. La demo usa dos [grabaciones locales de Chen Wang](../../apps/web/public/audio/NOTICE.txt). Para evaluar entonación de una conversación usaría grabaciones completas. Si falta el audio, quedaría disponible la lectura.
- [CharacterParts](../../apps/web/src/components/CharacterParts.tsx) reúne piezas y formas abreviadas. Antes de ofrecer filtros comprobaría qué caracteres tienen un desglose fiable. [StrokeCanvas](../../apps/web/src/components/StrokeCanvas.tsx) ya conserva el dibujo para compararlo con el modelo.

## Cómo decidir si merece la pena

Probaría seis escenas revisadas con alumnos de HSK 1. Para cada persona alternaría el resumen actual y la práctica con diálogo en dos grupos de palabras de dificultad parecida. Cambiaría el orden entre alumnos. En la siguiente sesión mostraría una frase distinta de cada grupo y pediría interpretar la escena antes de revelar pistas.

La medida principal sería la proporción de primeros intentos correctos sin ayuda sobre todas las preguntas presentadas en la segunda sesión. Anotaría por separado consultas de palabras, uso de pinyin, traducciones y abandonos. Descartaría preguntas que puedan resolverse por una palabra repetida o una opción absurda. Si solo mejora el resultado en las frases repetidas, revisaría los ejercicios antes de escribir más.

Durante la prueba, salir, consultar o equivocarse deja intactos el cupo de palabras nuevas, las fechas de repaso y el progreso de escritura. El prototipo no registra métricas. Para una primera prueba observada basta una hoja de recuento.
