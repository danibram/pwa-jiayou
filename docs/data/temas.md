# Temas del vocabulario

El catálogo tiene 17 temas. Los subtemas permiten acotar una búsqueda dentro de un tema. Por ejemplo, quien abre Comida y bebida puede elegir Restaurante y filtrar por HSK 3 para encontrar 菜单, "menú".

## Clasificación del catálogo local v12

Las 5.005 palabras de HSK y las 44 de Extra tienen tema. Hay 58 subtemas. Verbos agrupa 125 palabras de HSK y 7 de Extra. Por ejemplo, 吃, "comer", aparece en Verbos y en Alimentos, dentro de Comida y bebida. En el [editor](../vision/temas-y-listas.md#gestionar-temas-y-listas-desde-el-editor) se pueden cambiar los nombres, la jerarquía y las asignaciones.

La tabla cuenta solo las palabras de HSK. Cada tema cuenta las palabras de sus subtemas una sola vez. Hay 217 palabras de HSK en varios temas. La última columna recoge una palabra de cada nivel presente en el tema, en orden de HSK 1 a 6. Sociedad y leyes empieza en HSK 4. Verbos incluye palabras de HSK 1 a 3.

| Tema | Palabras | Subtemas | Muestra por nivel |
|---|---:|---|---|
| Personas y relaciones | 454 | Familia, Relaciones, Gente, Personalidad | 名字 · 帮助 · 聪明 · 保护 · 彼此 · 霸道 |
| Casa y rutina | 206 | Ropa, Vivienda, Muebles, Rutina, Objetos cotidianos | 东西 · 穿 · 搬 · 打扮 · 包裹 · 把手 |
| Comida y bebida | 139 | Alimentos, Bebidas, Sabores, Cocina, Restaurante | 杯子 · 好吃 · 饱 · 尝 · 油炸 · 品尝 |
| Viajes y transporte | 195 | Direcciones, Lugares, Vehículos, Turismo | 北京 · 船 · 北方 · 当地 · 操场 · 场所 |
| Cuerpo y salud | 212 | Medicina | 看 · 身体 · 鼻子 · 打针 · 病毒 · 癌症 |
| Naturaleza y clima | 185 | Animales, Clima | 狗 · 晴 · 种 · 风景 · 岸 · 北极 |
| Trabajo, compras y dinero | 350 | Tiendas, Dinero, Trabajo, Empresas y economía | 工作 · 便宜 · 换 · 表格 · 办理 · 把关 |
| Estudios, ciencia y tecnología | 305 | Ciencia, Tecnología, Materiales, Habilidades | 电脑 · 手机 · 班 · 报名 · 安装 · 奥秘 |
| Cultura y ocio | 176 | Arte y tradiciones, Tiempo libre, Deportes | 电影 · 打篮球 · 比赛 · 弹 · 鞭炮 · 把戏 |
| Sociedad y leyes | 290 | Justicia y seguridad, Política, Valores | 安全 · 朝代 · 案件 |
| Pensamiento y emociones | 476 | Sentimientos, Ideas y memoria | 高兴 · 懂 · 办法 · 猜 · 把握 · 安详 |
| Comunicación | 320 | Saludos, Conversación, Medios y mensajes, Lengua | 不客气 · 报纸 · 节目 · 保证 · 报告 · 呵 |
| Tiempo, espacio y cantidades | 330 | Fechas y duración, Posición y distancia, Medidas y cantidades, Números | 多 · 百 · 先 · 按时 · 傍晚 · 百分点 |
| Cualidades y comparaciones | 401 | Colores, Comparaciones, Forma y tamaño | 大 · 错 · 差 · 暗 · 棒 · 凹凸 |
| Acciones y cambios | 552 | Movimiento, Cambios, Procesos, Causas y consecuencias | 来 · 事情 · 变化 · 安排 · 摆 · 挨 |
| Gramática y uso | 516 | Partículas y estructuras, Preguntas, Clasificadores, Conectores, Adverbios, Expresiones | 本 · 一起 · 几乎 · 按照 · 包含 · 爱不释手 |
| Verbos | 125 | Sin subtemas | 爱 · 帮助 · 搬 |

## Criterios para revisar la clasificación

- Clasificar la palabra por lo que significa. 薪水, "sueldo", pertenece a Trabajo, compras y dinero. El carácter 水 se consulta desde la ficha de 薪水.
- Preferir un tema específico cuando lo haya. 治疗, "tratar una enfermedad", encaja en Cuerpo y salud. Reservar Acciones y cambios para acciones generales como 展开, "desplegar".
- Aceptar varios temas si el alumno buscaría la palabra en ambos. Por ejemplo, 留学, "estudiar en el extranjero", puede aparecer en Estudios, ciencia y tecnología y en Viajes y transporte.
- Conservar la palabra en su lista de nivel si el tema es dudoso. Anotar los casos pendientes para revisarlos antes de ampliar la clasificación.

## Revisión antes de publicar

La comparación con `ca4ebdb` distingue 3.675 palabras que carecían de tema, 320 que perdieron al menos una asignación directa y 137 que ampliaron su clasificación sin perder las anteriores. Al comparar, un subtema conserva el vínculo con su tema padre.

La muestra original de 16 temas cubría 93 entradas. Queda pendiente la revisión editorial de los cambios y de estas cinco dudas iniciales.

| Palabra | Primera acepción | Ubicación propuesta |
|---|---|---|
| 风险 | riesgo | Acciones y cambios, Causas y consecuencias |
| 使命 | misión | Trabajo, compras y dinero, Trabajo |
| 周折 | contratiempos | Acciones y cambios, Procesos |
| 场面 | escena | Cultura y ocio, Arte y tradiciones. También Sociedad y leyes por su uso para actos públicos. |
| 内容 | contenido | Comunicación |

Para corregir una entrada, busca la palabra en Palabras del editor. En Temas puedes revisar las palabras de cada subtema con "Solo asignadas". Revisa los cambios del borrador antes de promoverlo.

## Prueba inicial

De las 5.005 palabras del catálogo local, 3.675 carecían de tema. En una primera lectura de 100 de esas entradas encontré un tema plausible para 95. Dejé cinco pendientes de revisar por su significado en contexto. La muestra no permite dar por clasificado el catálogo completo.

Para repetir la prueba, ordenar las entradas sin tema de `content/snapshot.json` por el hash SHA-256 de su identificador en orden hexadecimal ascendente y tomar las primeras 100. Las cinco dudas fueron 风险, 使命, 周折, 场面 y 内容.

## Mantenimiento del catálogo

La app y el editor leen las antiguas etiquetas como temas. Verbos conserva el identificador `verbos`, así que las palabras mantienen sus asignaciones y los enlaces a `/temas/verbos` siguen funcionando.

La prueba de catálogo compara los temas de la app con `content/snapshot.json`. Generar los temas al compilar evitaría mantener una segunda copia en `topics.ts`. Otra mejora pendiente es definir tipos distintos para temas, subtemas y listas públicas en `@jiayou/content`. Así TypeScript detectaría un subtema sin padre o un tema con una selección fija de palabras antes de publicar.
