# Revisión humana de frases y tarjetas (jiayou)

Registro incremental de la revisión de frases de ejemplo y tarjetas asociadas (orden: HSK 1 → HSK 6, por orden en `apps/web/src/data/vocabulary/hsk*.json`).
Total de frases en el catálogo HSK 1–6: **5652** (HSK1: 324, HSK2: 316, HSK3: 608, HSK4: 601, HSK5: 1302, HSK6: 2501).

---

## 2026-12-25 17:14 CET — Lote 1 (Completado)
- **Rango revisado**: HSK 1, palabras 1–20 (`爱` → `东西`), 41 frases (acumulado: 41 / 5652).
- **Archivos tocados**: `apps/web/src/data/vocabulary/hsk1.json`, `apps/web/src/data/hsk1.json`, `content/snapshot.json`, `apps/web/src/data/vocabulary/published-ids.json`.
- **Cambios**:
  1. Palabra `电脑` (`word-7535-8111-dian4-nao3`): acepciones `ordenador; computadora` → `ordenador` (eliminado latinoamericanismo `computadora`; español de España).
  2. Carácter `谁` (aparece en frases de `打电话` y `电脑`): pinyin `shuí` → `shéi` (y en `content/snapshot.json` ejemplo `shuí de` → `shéi de`) para unificar con la tarjeta de palabra `谁` (`shéi`).
- **Frases sin cambios**: las 41 frases de ejemplo de palabras 1–20 son naturales, acordes a HSK 1, con sandhi de `一/不` y tonos neutros correctos (`Bú kèqi`, `yì běn`, `Zhège`, `xǐhuan`, `zhuōzi shang`), tradicional correcto y español de España natural.
- **Dudas para Dani**:
  - En la tarjeta de palabra `不客气`, el pinyin de la entrada es `bù kè qi` (tono de cita en `不`), mientras que en las frases ya aparece con sandhi hablado `Bú kèqi`. Dejado así de momento por consistencia con citas de diccionario; dime si prefieres también `bú kè qi` en la tarjeta de palabra.
- **Validación**: `npm run published-ids` + `vitest --run tests/vocabularyData.test.ts tests/vocabularyQuality.test.ts tests/contentManifest.test.ts` (35/35 OK).
- **Siguiente lote**: HSK 1, palabra 21 (`都`).


---

## 2026-12-25 17:36 CET — Lote 2 (Completado)
- **Rango revisado**: HSK 1, palabras 21–40 (`都` → `后面`), 43 frases (acumulado: 84 / 5652).
- **Archivos tocados**: `apps/web/src/data/vocabulary/hsk1.json`, `content/snapshot.json`, `apps/web/src/data/vocabulary/published-ids.json`.
- **Cambios**:
  1. Palabra `狗` (`word-72d7-gou3`), frase 1: `小狗在椅子下。` (`Xiǎo gǒu zài yǐzi xià.`) → `小狗在椅子下面。` (`Xiǎo gǒu zài yǐzi xiàmian.`) — en mandarín oral natural `在椅子下` suena cortado/forzado; con muebles se dice `在椅子下面` (ambos caracteres `下` y `面` son HSK 1).
- **Frases sin cambios**: las otras 42 frases de palabras 21–40 son naturales, acordes a HSK 1, con pinyin correcto, tradicional Taiwán coherente y español de España natural (`¿Vais todos?`, `ver la tele`, `¿Tenéis perro en casa?`, `colegio`).
- **Nota técnica (sandhi/hint)**: revisado `packages/content/src/phrases.ts` y el esquema de `examples` — todavía no existe ningún campo `sandhi` o `hint` en el esquema que rellenar; se respetan los sandhi existentes en frases (`yìdiǎn`, `yí ge`, `yìdiǎnr`) sin introducir nuevos.
- **Dudas para Dani**:
  - En la tarjeta de carácter `子`, el pinyin es `zi` (tono neutro, reflejando su uso como sufijo en `儿子/孩子`), mientras que el tono de cita de diccionario es `zǐ`. Lo dejo en `zi` de momento; dime si prefieres tono de cita `zǐ`.
- **Validación**: `npm run published-ids` + `vitest --run tests/vocabularyData.test.ts tests/vocabularyQuality.test.ts tests/contentManifest.test.ts` (35/35 OK).
- **Siguiente lote**: HSK 1, palabra 41 (`回`).

---

## 2026-12-25 17:44 CET — Lote 3 (Completado)
- **Rango revisado**: HSK 1, palabras 41–60 (`回` → `妈妈`), 43 frases (acumulado: 127 / 5652).
- **Archivos tocados**: `apps/web/src/data/hsk1.json`, `apps/web/src/data/vocabulary/hsk1.json`, `content/snapshot.json`, `apps/web/src/data/vocabulary/published-ids.json`.
- **Cambios**:
  1. Carácter `里` (tarjeta de carácter en `hsk1.json` y `content/snapshot.json`): tradicional `里` → `裡` (acepción «dentro; interior», norma Taiwán OpenCC s2tw; unificado con la tarjeta de palabra `里` que ya tenía `裡`).
  2. Palabra `零` (`word-96f6-ling2`), frase 1: `现在是九点零三。` (`Xiànzài shì jiǔ diǎn líng sān.`) → `现在是九点零三分。` (`Xiànzài shì jiǔ diǎn líng sān fēn.`) — al dar la hora con minutos de un dígito (`零三`), en mandarín natural se incluye `分` (`分` también es HSK 1).
- **Frases sin cambios**: las otras 42 frases de palabras 41–60 son naturales, acordes a HSK 1, con pinyin coherente (se respetan los sandhi existentes `yì běn`, `bú zài` sin introducir nuevos), tradicional Taiwán correcto y español de España natural (`ordenador`, `colegio`, `¿A qué día estamos hoy?`, `Profe`).
- **Dudas para Dani**: ninguna en este lote.
- **Validación**: `npm run published-ids` + `vitest --run tests/vocabularyData.test.ts tests/vocabularyQuality.test.ts tests/contentManifest.test.ts` (35/35 OK).
- **Siguiente lote**: HSK 1, palabra 61 (`吗`).

---

## 2026-12-25 17:46 CET — Lote 4 (Completado)
- **Rango revisado**: HSK 1, palabras 61–80 (`吗` → `前面`), 43 frases (acumulado: 170 / 5652).
- **Archivos tocados**: `apps/web/src/data/vocabulary/hsk1.json`, `apps/web/src/data/hsk1.json`, `content/snapshot.json`, `apps/web/src/data/vocabulary/published-ids.json`.
- **Cambios**:
  1. Palabra `七` (`word-4e03-qi`), frase 2 (`今天七月七号。`): traducción «Hoy es el siete de julio.» → «Hoy es siete de julio.» (más natural en español de España y coherente con `六` «Hoy es seis de junio.» y `日` «Hoy es uno de mayo.»).
  2. Carácter `漂` (tarjeta de carácter en `hsk1.json` y `content/snapshot.json`): definición `flotar; (en 漂亮) bonito` → `bonito (en 漂亮); flotar (piāo)` (la tarjeta lleva pinyin `piào`, que corresponde a `漂亮`; «flotar» es `piāo`).
- **Frases sin cambios**: las otras 42 frases de palabras 61–80 son naturales, acordes a HSK 1, con pinyin coherente (se respetan los sandhi existentes `yí ge`, `yìdiǎnr` sin introducir nuevos; tonos neutros correctos en `Duìbuqǐ`, `néng bu néng`, `zhuōzi shang`, `péngyou`, `piàoliang`, `qiánmian`), tradicional Taiwán correcto (`沒關係`, `女兒`, `蘋果`) y español de España natural (`hacer la compra`, `colegio`, `ha vuelto`, `ordenador`, `¿Te apetece...?`, `¿A cuánto sale...?`).
- **Dudas para Dani**: ninguna en este lote.
- **Validación**: `npm run published-ids` + `vitest --run tests/vocabularyData.test.ts tests/vocabularyQuality.test.ts tests/contentManifest.test.ts` (35/35 OK).
- **Siguiente lote**: HSK 1, palabra 81 (`钱`).

---

## 2026-12-25 17:52 CET — Lote 5 (Completado)
- **Rango revisado**: HSK 1, palabras 81–100 (`钱` → `水果`), 41 frases (acumulado: 211 / 5652).
- **Archivos tocados**: `apps/web/src/data/vocabulary/hsk1.json`, `content/snapshot.json`, `apps/web/src/data/vocabulary/published-ids.json`.
- **Cambios**:
  1. Palabra `少` (`word-5c11-shao3`), frase 2 (`今天的菜太少了。`): traducción «Hoy no hay suficiente comida.» → «Hoy hay muy poca comida.» (`太少了` expresa «demasiado poca / muy poca», no «no hay suficiente» `不够`; natural en español de España).
- **Frases sin cambios**: las otras 40 frases de palabras 81–100 (y sus 24 tarjetas de carácter asociadas) son naturales, acordes a HSK 1, con pinyin correcto (se respetan los sandhi/neutros existentes `bú qù`, `zhuōzi shang`, `dōngxi`, `rènshi`, `shíhou`, `shì bu shì`, `shí'èr` sin introducir nuevos), tradicional Taiwán correcto (`錢`, `請`, `熱`, `認識`, `什麼`, `時候`, `書`, `誰`) y español de España natural (`colegio`, `ordenador`, `no me apetece`, `Me acuesto`, `Ya no queda agua en el vaso`).
- **Dudas para Dani**: ninguna en este lote.
- **Validación**: `npm run published-ids` + `vitest --run tests/vocabularyData.test.ts tests/vocabularyQuality.test.ts tests/contentManifest.test.ts` (35/35 OK).
- **Siguiente lote**: HSK 1, palabra 101 (`睡觉`).

---

## 2026-12-25 17:56 CET — Lote 6 (Completado)
- **Rango revisado**: HSK 1, palabras 101–120 (`睡觉` → `现在`), 40 frases (acumulado: 251 / 5652).
- **Archivos tocados**: `apps/web/src/data/vocabulary/hsk1.json`, `apps/web/src/data/hsk1.json`, `content/snapshot.json`, `apps/web/src/data/vocabulary/published-ids.json`.
- **Cambios**:
  1. Palabra `下` (`word-4e0b-xia4`), frase 1: `桌子下有什么？` (`Zhuōzi xià yǒu shénme?`) → `桌子下面有什么？` (`Zhuōzi xiàmian yǒu shénme?`) — en mandarín oral natural `桌子下` suena cortado/escrito; con muebles se dice `桌子下面` (mismo criterio que `在椅子下` → `在椅子下面` en el lote 2; ambos caracteres `下` y `面` son HSK 1).
  2. Carácter `觉` (tarjeta de carácter en `hsk1.json` y `content/snapshot.json`): definición `sentir; (en 睡觉) sueño` → `sentir; sueño (jiào, en 睡觉)` — la tarjeta lleva pinyin `jué`, mientras que en `睡觉` (`shuìjiào`) se pronuncia `jiào`.
- **Frases sin cambios**: las otras 39 frases de palabras 101–120 (y sus otras 26 tarjetas de carácter asociadas) son naturales, acordes a HSK 1, con pinyin correcto (tonos de cita y tonos neutros genuinos coherentes: `wǒ men`, `xǐ huan`, `xiān sheng`, `rènshi`, `péngyou`, `māma`, `érzi`; se respetan `Zhège`, `sì ge`, `Xià ge` existentes sin introducir sandhi nuevos), tradicional Taiwán correcto (`睡覺`, `說話`, `歲`, `天氣`, `聽`, `同學`, `我們`, `喜歡`, `現在`) y español de España natural (`No me apetece hablar`, `Pekín`, `colegio`, `¿Qué te apetece hacer...?`, `Mi marido`).
- **Dudas para Dani**: ninguna en este lote.
- **Validación**: `npm run published-ids` + `vitest --run tests/vocabularyData.test.ts tests/vocabularyQuality.test.ts tests/contentManifest.test.ts` (35/35 OK).
- **Siguiente lote**: HSK 1, palabra 121 (`想`).

---

## 2026-12-25 18:00 CET — Lote 7 (Completado)
- **Rango revisado**: HSK 1, palabras 121–140 (`想` → `怎么`), 40 frases (acumulado: 291 / 5652).
- **Archivos tocados**: `apps/web/src/data/glosses/hsk1.json`, `content/snapshot.json`, `apps/web/src/data/vocabulary/published-ids.json`.
- **Cambios**:
  1. Carácter `小` (ejemplo de glosa en `apps/web/src/data/glosses/hsk1.json` y `content/snapshot.json`): `小姐` `xiǎo jiě` → `xiǎo jie` (tono neutro genuino en `小姐`, unificado con la tarjeta de palabra `小姐` y sus frases de ejemplo `Qián xiǎojie`).
- **Frases sin cambios**: las 40 frases de ejemplo de palabras 121–140 (y sus 26 tarjetas de carácter asociadas) son naturales, acordes a HSK 1, con pinyin coherente (se respetan los sandhi/neutros existentes `xiǎng bu xiǎng`, `xiǎojie`, `duōshao ge`, `xuésheng`, `yí ge`, `yì běn`, `yīfu`, `Yǐzi shang`, `Zhuōzi shang` sin introducir nuevos), tradicional Taiwán correcto (`寫`, `謝`, `學`, `習`, `醫`, `見`, `麼`) y español de España natural (`¿Te apetece...?`, `He comprado algo de fruta.`, `colegio`, `médica`, `Vale, hasta mañana.`, `¡Adiós, profe!`).
- **Dudas para Dani**: ninguna en este lote.
- **Validación**: `npm run published-ids` + `vitest --run tests/vocabularyData.test.ts tests/vocabularyQuality.test.ts tests/contentManifest.test.ts` (35/35 OK).
- **Siguiente lote**: HSK 1, palabra 141 (`怎么样`).

---

## 2026-12-25 18:08 CET — Lote 8 (Completado)
- **Rango revisado**: HSK 1, palabras 141–158 (`怎么样` → `一点儿`, cierre de HSK 1), 39 frases (acumulado: 330 / 5652).
- **Archivos tocados**: ninguno en datos (solo este registro).
- **Cambios**: 0 correcciones necesarias.
- **Frases sin cambios**: las 39 frases de ejemplo de palabras 141–158 (y sus 28 tarjetas de carácter y glosas asociadas) son naturales, acordes a HSK 1, con pinyin coherente (tonos de cita y neutros genuinos correctos como `Nǐhǎo`, `māma`, `bēizi`, `zhuōzi`, `qiánmian`, `péngyou`, `bàba`; se respetan los sandhi/neutros existentes `Zhège`, `jǐ ge`, `sān ge`, `yìdiǎnr` y la glosa `一个 yí ge` sin introducir nuevos; tarjeta `子` mantenida en `zi`), tradicional Taiwán correcto (`怎麼樣`, `這`, `國`, `號`, `飯店`, `沒有`, `哪兒`, `那兒`, `說`, `一點兒`) y español de España natural (`ordenador`, `Pekín`, `¿Qué te apetece...?`, `¿Qué te parece si...?`).
- **Dudas para Dani**: ninguna en este lote.
- **Hito**: HSK 1 completado al 100 % (158/158 palabras, 330 frases).
- **Siguiente lote**: HSK 2, palabra 1 (`吧`).

---

## 2026-12-25 18:20 CET — Lote 9 (Completado)
- **Rango revisado**: HSK 2, palabras 1–20 (`吧` → `得`), 48 frases (acumulado: 378 / 5652).
- **Archivos tocados**: `apps/web/src/data/vocabulary/hsk2.json`, `content/snapshot.json`, `apps/web/src/data/vocabulary/published-ids.json`, `apps/web/public/packs/content.json`.
- **Cambios**:
  1. Palabra `船` (`word-8239-chuan2`): tradicional `舩` → `船` (variante rara/arcaica corregida a la norma tradicional de Taiwán; pendiente conocido).
  2. Palabra `从` (`word-4ece-cong2`): tradicional `从` → `從` (forma tradicional sin convertir corregida a la norma de Taiwán; pendiente conocido).
  3. Palabra `别` (`word-522b-bie2`), frase 1 (`别着急，还有时间。`): traducción «No te preocupes, todavía hay tiempo.» → «No tengas prisa, todavía hay tiempo.» (`着急` expresa prisa/agobio, no preocupación `担心`, y encaja mejor con `还有时间`).
  4. Palabra `打篮球` (`word-6253-7bee-7403-da3-lan2-qiu2`), frase 1 (`我每天下午打篮球。`): pinyin `Wǒ měi tiān xiàwǔ dǎlánqiú.` → `Wǒ měi tiān xiàwǔ dǎ lánqiú.` (unificado con la frase 2 `dǎ lánqiú` y con el espaciado verbo + objeto del lote).
- **Frases sin cambios**: las otras 46 frases de palabras 1–20 (y sus 28 tarjetas de carácter asociadas en `content/snapshot.json`) son naturales, acordes a HSK 2, con pinyin coherente (se respetan los sandhi/neutros existentes `yìqǐ`, `yí jiàn`, `yì bǎi`, `yìdiǎnr`, `bú yào`, `bú huì`, `piányi`, `xuésheng`, `yīfu`, `shíhou` sin introducir nuevos), tradicional Taiwán correcto (`幫助`, `報紙`, `別`, `錯`, `打籃球`) y español de España natural (`colegio`, `Perdona`, `la tele`).
- **Dudas para Dani**: ninguna en este lote.
- **Validación**: `npm run published-ids` + actualización de `apps/web/public/packs/content.json` + `vitest --run tests/vocabularyData.test.ts tests/vocabularyQuality.test.ts tests/contentManifest.test.ts` (35/35 OK).
- **Siguiente lote**: HSK 2, palabra 21 (`弟弟`).

---

## 2026-12-25 18:25 CET — Lote 10 (Completado)
- **Rango revisado**: HSK 2, palabras 21–40 (`弟弟` → `欢迎`), 41 frases (acumulado: 419 / 5652).
- **Archivos tocados**: ninguno en datos (solo este registro).
- **Cambios**: 0 correcciones necesarias.
- **Frases sin cambios**: las 41 frases de ejemplo de palabras 21–40 (y sus 32 tarjetas de carácter asociadas en `content/snapshot.json`) son naturales, acordes a HSK 2, con clasificadores correctos (`一张床`, `两杯水`, `件新衣服`, `一家小公司`, `两个孩子`), pinyin coherente con tonos neutros genuinos correctos (`dìdi`, `yìsi`, `gèzi`, `gàosu`, `māma`, `gēge`, `yīfu`, `duōshao`, `dōngxi`, `háizi`; se respetan los sandhi/neutros existentes `yìqǐ`, `yì zhāng`, `yì bēi`, `yì gōngjīn`, `yì jiā`, `Zhège`, `Nàge`, `liǎng ge` sin introducir nuevos), tradicional Taiwán correcto (`房間`, `服務員`, `告訴`, `給`, `公共汽車`, `貴`, `還`, `紅`, `歡迎`) y español de España natural (`colegio`, `Te echo muchísimo de menos`, `Póngame un café, por favor`, `He comprado`, `Ya se lo he dicho`).
- **Dudas para Dani**: ninguna en este lote.
- **Siguiente lote**: HSK 2, palabra 41 (`回答`).

---

## 2026-12-25 18:32 CET — Lote 11 (Completado)
- **Rango revisado**: HSK 2, palabras 41–50 (`回答` → `就`), 20 frases (acumulado: 439 / 5652).
- **Archivos tocados**: ninguno en datos (solo este registro).
- **Cambios**: 0 correcciones necesarias.
- **Frases sin cambios**: las 20 frases de ejemplo de palabras 41–50 (y sus 15 tarjetas de carácter asociadas en `content/snapshot.json`) son naturales, acordes a HSK 2, con clasificadores correctos (`一个鸡蛋`, `几个鸡蛋`, `这两件衣服`, `这件事`, `一个人`, `一个朋友`), pinyin coherente con tonos neutros genuinos correctos (`zǎoshang`, `yīfu`, `duōshao`, `péngyou`, `bàba`, `jiějie`, `xǐhuan`; se respetan los sandhi/neutros existentes `bú huì`, `yí ge`, `jǐ ge`, `yíxià` sin introducir nuevos), tradicional Taiwán correcto (`機場`, `雞蛋`, `介紹`, `進`) y español de España natural (`me he comido`, `Profe`, `Pekín`, `colegio`, `Pasa, por favor. ¿Qué te apetece tomar?`).
- **Dudas para Dani**: en la tarjeta de carácter `教` (`content/snapshot.json` / `overrides/hsk2.json`), el pinyin es `jiào` (coherente con su ejemplo `教室 jiào shì` y compuestos de HSK 4–6) pero la definición es «enseñar» (verbo que en mandarín se pronuncia `jiāo`, como en la palabra HSK 3 `教`). ¿La dejamos así o preferirías «enseñanza; enseñar (jiāo)»?
- **Siguiente lote**: HSK 2, palabra 51 (`觉得`).
\n---\n\n## 2026-12-25 18:35 CET — Lote 12 (Completado)\n- **Rango revisado**: HSK 2, palabras 51–61 ( → ), 26 frases (acumulado: 465 / 5652).\n- **Archivos tocados**: , , , .\n- **Cambios**:\n  1. Palabra  (): tradicional  →  (forma tradicional sin convertir corregida a la norma de Taiwán; pendiente conocido).\n- **Frases sin cambios**: las 26 frases de ejemplo de palabras 51–61 (y sus 16 tarjetas de carácter y glosas asociadas en ) son naturales, acordes a HSK 2, con clasificadores correctos (, , , ), pinyin coherente con tonos neutros genuinos correctos (, , , , , , , ; se respetan los sandhi/neutros existentes , , , , ,  sin introducir nuevos), tradicional Taiwán correcto (, , , , , ) y español de España natural (, , , ).\n- **Dudas para Dani**: ninguna en este lote.\n- **Validación**: 
> jiayou@1.0.0 published-ids
> node scripts/published-ids.mjs

published-ids: 5049 words (0 new), 2650 characters + actualización de  + 
 RUN  v1.6.1 /Users/dbr/htdocs/pwa-jiayou-next (35/35 OK).\n- **Siguiente lote**: HSK 2, palabra 62 ().\n
---

## 2026-12-25 18:42 CET — Lote 13 (Completado)
- **Rango revisado**: HSK 2, palabras 62–71 (`两` → `男人`), 21 frases (acumulado: 486 / 5652).
- **Frases del lote (palabras 62–71)**: 0 correcciones necesarias. Las 21 frases de ejemplo y sus 12 tarjetas de carácter asociadas (`两`, `路`, `旅`, `游`, `卖`, `慢`, `忙`, `每`, `妹`, `门`, `男`, `人`) son naturales, acordes a HSK 2, con clasificadores correctos (`两个哥哥`, `两个人`, `这家商店`, `一本书`, `两张电影票`), tonos neutros genuinos correctos (`gēge`, `xiūxi`, `zǎoshang`, `mèimei`, `xǐhuan`, `bàba`; sin convertir los sandhi existentes `yìqǐ`, `yì běn`), tradicional Taiwán correcto (`兩`, `旅遊`, `賣`, `門`) y español de España natural (`Pekín`, `Se han agotado`, `entradas de cine`, `baloncesto`).
- **Pendientes conocidos corregidos en este lote (18 cambios)**:
  1. Tarjeta carácter `教` (`overrides/hsk2.json`, `packs/hsk2.json`, `content/snapshot.json`): definición y glosa «enseñar» → «enseñanza (jiào); enseñar (jiāo)» (aprobado por Dani).
  2. Tarjeta carácter `绩` (`overrides/hsk3.json`, `packs/hsk3.json`, `content/snapshot.json`): pinyin `jī` → `jì`.
  3. HSK 2 `笑` (`vocabulary/hsk2.json`, `snapshot.json`): tradicional `咲` → `笑`.
  4. HSK 2 `手机` (`vocabulary/hsk2.json`, `curated/gloss-editorial-es.json`, `snapshot.json`): eliminada acepción «celular» (queda «teléfono móvil»).
  5. HSK 3 `裤子`, `万`, `云` (`vocabulary/hsk3.json`, `snapshot.json`): tradicional `袴子` → `褲子`, `万` → `萬`, `云` → `雲`.
  6. HSK 4 `干`, `笔记本`, `酸` (`vocabulary/hsk4.json`, `snapshot.json`): tradicional `乹` → `幹`; «computadora portátil» → «ordenador portátil»; «dolorido, adolorido» → «dolorido».
  7. HSK 5 `目录`, `丝绸`, `桃`, `消化`, `影子` (`vocabulary/hsk5.json`, `snapshot.json`): nota «en una computadora» → «en un ordenador»; ejemplo `这条裙子是丝绸做的。` «Este vestido es de seda.» → «Esta falda es de seda.»; «melocotón, durazno» → «melocotón»; notas «fig.» → «sentido figurado».
  8. HSK 6 `动力`, `色彩`, `颇` (`vocabulary/hsk6.json`, `snapshot.json`): notas «fig.» → «sentido figurado»; ejemplo `这本书颇有意思。` pinyin `yǒuyìsī` → `yǒu yìsi`.
- **Dudas para Dani**: los dos pendientes de HSK 3 (`他比我长两岁` en la ficha de `长 zhǎng` y `银行在超市和医院中间` en la ficha de `中间`) no se han tocado todavía porque sustituir `长→大` o `中间→之间` eliminaría la palabra lema de su propia frase de ejemplo; ¿prefieres redactar frases de ejemplo nuevas que mantengan `长 (zhǎng)` y `中间`?
- **Validación**: `npm run published-ids` OK (5049 words, 2650 characters) + `apps/web/public/packs/content.json` actualizado + `revision.test.ts` hash actualizado + vitest (34/34 OK).
- **Siguiente lote**: HSK 2, palabra 72.

---

## 2026-12-25 18:47 CET — Lote 14 (Completado)
- **Rango revisado**: HSK 2, palabras 72–80 (`您` → `千`), 20 frases (acumulado: 506 / 5652).
- **Archivos tocados**: ninguno en datos (solo este registro).
- **Cambios**: 0 correcciones necesarias.
- **Frases sin cambios**: las 20 frases de ejemplo de palabras 72–80 y sus 15 tarjetas de carácter asociadas (`您`, `牛`, `奶`, `女`, `人`, `旁`, `边`, `跑`, `步`, `票`, `妻`, `子`, `起`, `床`, `千`) en `content/snapshot.json` son naturales, acordes a HSK 2, con clasificadores correctos (`这杯牛奶`, `两张火车票`, `这件衣服`), tonos neutros genuinos correctos (`zǎoshang`, `yīfu`, `rènshi`, `duōshao`, `qīzi`, `zi`; se respetan los sandhi/neutros existentes `Nàge`, `nà ge`, `shì bu shì`, `yìqǐ`, `bú dào`, `yì qiān` sin introducir nuevos), tradicional Taiwán correcto (`旁邊`, `邊`) y español de España natural (`billetes`, `entradas`, `He comprado`, `te has levantado hoy`, `hacer la compra`, `¿vale?`).
- **Dudas para Dani**: ninguna en este lote.
- **Siguiente lote**: HSK 2, palabra 81 (`晴`).

---

## 2026-12-25 18:51 CET — Lote 15 (Completado)
- **Rango revisado**: HSK 2, palabras 81–90 (`晴` → `手表`), 21 frases (acumulado: 527 / 5652), más los 2 pendientes aprobados por Dani en HSK 3.
- **Archivos tocados**: `apps/web/src/data/vocabulary/hsk3.json`, `content/snapshot.json`, `apps/web/src/data/vocabulary/published-ids.json`, `docs/data/human-review-log.md`.
- **Cambios** (2 en pendientes HSK 3; 0 en el lote HSK 2 palabras 81–90):
  1. HSK 3 `长` (`word-957f-zhang3`, `zhǎng`): ejemplo `他比我长两岁。` (`Tā bǐ wǒ zhǎng liǎng suì.` / «Es dos años mayor que yo.») → `他比我长得高。` (`Tā bǐ wǒ zhǎng de gāo.` / «Ha crecido más que yo.») — cambio aprobado por Dani para mantener la palabra lema con un uso natural de `长 zhǎng`.
  2. HSK 3 `中间` (`word-4e2d-95f4-zhong-jian`, `zhōng jiān`): ejemplo `银行在超市和医院中间。` (`Yínháng zài chāoshì hé yīyuàn zhōngjiān.` / «El banco está entre el supermercado y el hospital.») → `我坐在爸爸和妈妈中间。` (`Wǒ zuò zài bàba hé māma zhōngjiān.` / «Me siento entre papá y mamá.») — cambio aprobado por Dani para un uso natural de `中间`.
- **Frases sin cambios (HSK 2, palabras 81–90)**: las 21 frases de ejemplo de `晴`, `去年`, `让`, `上班`, `身体`, `生病`, `生日`, `时间`, `事情`, `手表` y sus 17 tarjetas de carácter asociadas (`晴`, `去`, `年`, `让`, `上`, `班`, `身`, `体`, `生`, `病`, `日`, `时`, `间`, `事`, `情`, `手`, `表`) en `content/snapshot.json` son naturales, acordes a HSK 2, con clasificadores correctos (`这件事情`, `这块手表`, `一块手表`), tonos neutros genuinos correctos (`rènshi`, `Māma`, `zǎoshang`, `bàba`, `wǎnshang`, `shìqing`, `gàosu`, `piányi`; se respetan los sandhi/neutros existentes `zhè ge`, `yí cì`, `yí jiàn`, `yìdiǎnr`, `yí kuài` sin introducir nuevos), tradicional Taiwán correcto (`讓`, `身體`, `時間`, `手錶`) y español de España natural (`me ha dicho que me acueste`, `colegio`, `le has contado`, `teléfono móvil`).
- **Validación**: `npm run published-ids` OK (5049 words, 2650 characters) + `vitest` (`vocabularyData.test.ts` 18/18, `revision.test.ts` 13/13 OK).
- **Dudas para Dani**: ninguna en este lote.
- **Siguiente lote**: HSK 2, palabra 91 (`手机`).

---

## 2026-12-25 18:59 CET — Lote 16 (Completado)
- **Rango revisado**: HSK 2, palabras 91–100 (`手机` → `玩`), 20 frases (acumulado: 547 / 5652).
- **Archivos tocados**: ninguno en datos (solo este registro).
- **Cambios**: 0 correcciones necesarias.
- **Frases sin cambios (HSK 2, palabras 91–100)**: las 20 frases de ejemplo de `手机`, `送`, `所以`, `它` (ya lleva `note: "cosa o animal"`), `踢`, `题`, `跳舞`, `外`, `完`, `玩` y sus 13 tarjetas de carácter asociadas (`手`, `机`, `送`, `所`, `以`, `它`, `踢`, `题`, `跳`, `舞`, `外`, `完`, `玩`) en `content/snapshot.json` son naturales, acordes a HSK 2, con clasificadores correctos (`一本书`, `三道题`, `两个学生`), tonos neutros genuinos correctos (`xǐhuan`, `yǐzi`, `Mèimei`, `wǎnshang`, `xuésheng`, `Háizimen`; se respetan los sandhi/neutros existentes `yì běn`, `yìqǐ`, `liǎng ge` sin introducir nuevos), tradicional Taiwán correcto (`手機`, `題`) y español de España natural (`móvil`, `No le des patadas a mi silla`, `deberes`, `¿Adónde te apetece ir a pasar el rato?`).
- **Validación**: `npm run published-ids` OK (5049 words, 2650 characters) + `vitest` (`vocabularyData.test.ts` y `revision.test.ts` OK).
- **Dudas para Dani**: ninguna en este lote.
- **Siguiente lote**: HSK 2, palabra 101 (`晚上`).

---

## 2026-12-25 19:03 CET — Lote 17 (Completado)
- **Rango revisado**: HSK 2, palabras 101–110 (`晚上` → `笑`), 20 frases (acumulado: 567 / 5652).
- **Archivos tocados**: ninguno en datos (solo este registro).
- **Cambios**: 0 correcciones necesarias.
- **Frases sin cambios (HSK 2, palabras 101–110)**: las 20 frases de ejemplo de `晚上`, `为`, `问`, `问题`, `希望`, `洗`, `西瓜`, `向`, `小时`, `笑` y sus 14 tarjetas de carácter asociadas (`晚`, `上`, `为`, `问`, `题`, `希`, `望`, `洗`, `西`, `瓜`, `向`, `小`, `时`, `笑`) en `content/snapshot.json` son naturales, acordes a HSK 2, con clasificadores correctos (`一个问题`, `这个问题`, `这个西瓜`, `八个小时`, `一个小时`), tonos neutros genuinos correctos (`wǎnshang`, `míngzi`, `yīfu`, `Wǒmen`, `xiào zhe`; se respetan los sandhi/neutros existentes `yí ge`, `zhè ge`, `yìdiǎnr`, `bā ge` sin introducir nuevos), tradicional Taiwán correcto (`為`, `問`, `問題`, `小時`, `笑`) y español de España natural (`me apetece`, `he preparado`, `ordenador`, `cinco kilos`, `Hoy he trabajado`, `«¡Hola!»`).
- **Dudas para Dani**: ninguna en este lote.
- **Siguiente lote**: HSK 2, palabra 111 (`新`).


---

## 2026-12-25 19:10 CET — Lote 18 (Completado)
- **Rango revisado**: HSK 2, palabras 111–119 (`新` → `要`), 20 frases (acumulado: 587 / 5652).
- **Archivos tocados**: `apps/web/src/data/vocabulary/hsk2.json`, `content/snapshot.json`, `apps/web/tests/learning/content/revision.test.ts`, `docs/data/human-review-log.md`.
- **Cambios** (1 corrección):
  1. Palabra `药` (`word-836f-yao4`): tradicional `葯` → `藥` (variante no estándar corregida a la norma tradicional de Taiwán, coherente con la tarjeta de carácter `药` que ya usaba `藥`). Actualizado el hash esperado en `apps/web/tests/learning/content/revision.test.ts` (`29122f74006640b8` → `186a0c531e1a368a`).
- **Frases sin cambios (HSK 2, palabras 111–119)**: las 20 frases de ejemplo de `新`, `姓`, `休息`, `雪`, `颜色`, `眼睛`, `羊肉`, `药`, `要` y sus 13 tarjetas de carácter asociadas (`新`, `姓`, `休`, `息`, `雪`, `颜`, `色`, `眼`, `睛`, `羊`, `肉`, `药`, `要`) en `content/snapshot.json` son naturales, acordes a HSK 2, con clasificadores correctos (`这件衣服`, `这家饭馆`, `一杯茶`), tonos neutros genuinos correctos (`shíhou`, `xiūxi`, `wǎnshang`, `xǐhuan`, `yīfu`, `piàoliang`, `yǎnjing`, `guo`, `yào bu yào`; se respetan los sandhi existentes `yíxià`, `yì bēi` y `bú yào` en el ejemplo de la tarjeta `要` sin introducir nuevos), tradicional Taiwán correcto (`顏色`, `藥`) y español de España natural (`móvil nuevo`, `¿Descansamos un rato?`, `está buenísimo`, `¿Te has tomado la medicina?`).
- **Validación**: `npm run published-ids` OK (5049 words, 2650 characters) + `vitest` (`vocabularyData.test.ts` y `revision.test.ts` OK, 31/31).
- **Dudas para Dani**: ninguna en este lote.
- **Siguiente lote**: HSK 2, palabra 120 (`也`).


---

## 2026-12-25 19:16 CET — Lote 19 (Completado)
- **Rango revisado**: HSK 2, palabras 120–129 (`也` → `元`), 21 frases (acumulado: 608 / 5652).
- **Archivos tocados**: `docs/data/human-review-log.md` (sin cambios en datos).
- **Cambios** (0 correcciones): todas las frases y tarjetas revisadas están correctas.
- **Frases sin cambios (HSK 2, palabras 120–129)**: las 21 frases de ejemplo de `也`, `一起`, `已经`, `意思`, `因为`, `阴`, `游泳`, `右边`, `鱼`, `元` y sus 16 tarjetas de carácter asociadas (`也`, `一`, `起`, `已`, `经`, `意`, `思`, `因`, `为`, `阴`, `游`, `泳`, `右`, `边`, `鱼`, `元`) en `content/snapshot.json` son naturales, acordes a HSK 2, con clasificadores correctos (`这本书`, `这件衣服`), tonos neutros genuinos correctos (`xǐhuan`, `péngyou`, `yìsi`, `wǎnshang`, `yòubian`, `zuǒbian`, `yīfu`, `piányi`; se respetan los sandhi existentes `yìqǐ`, `yìdiǎnr` y `yí ge` en la tarjeta `一` sin introducir nuevos), tradicional Taiwán correcto (`已經`, `因為`, `陰`, `右邊`, `魚`, `為`) y español de España natural (`Ya he comido`, `colegio`, `deprisa`, `pescado` / `peces`, `Esta prenda`).
- **Dudas para Dani**: ninguna en este lote.
- **Siguiente lote**: HSK 2, palabra 130 (`远`).

---

## 2026-12-25 19:23 CET — Lote 20 (Completado)
- **Rango revisado**: HSK 2, palabras 130–139 (`远` → `真`), 20 frases (acumulado: 628 / 5652).
- **Archivos tocados**: `apps/web/src/data/overrides/hsk2.json`, `apps/web/public/packs/hsk2.json`, `content/snapshot.json`, `docs/data/human-review-log.md`.
- **Cambios** (1 corrección en tarjeta de carácter):
  1. Tarjeta carácter `长` (`overrides/hsk2.json`, `packs/hsk2.json`, `content/snapshot.json`): definición «crecer; jefe; mayor» → «crecer; jefe; mayor (zhǎng); largo (cháng)» y glosa «crecer; jefe» → «crecer; jefe (zhǎng); largo (cháng)». Motivo: en HSK 2 la palabra enseñada es `长` (`cháng`, largo), mientras que la tarjeta solo listaba la lectura `zhǎng` (`长大`); se etiquetan ambas lecturas siguiendo el patrón polifónico aprobado por Dani.
- **Frases sin cambios (HSK 2, palabras 130–139)**: las 20 frases de ejemplo de `远`, `运动`, `再`, `早上`, `张`, `长`, `丈夫`, `找`, `着`, `真` y las otras 12 tarjetas de carácter asociadas (`远`, `运`, `动`, `再`, `早`, `上`, `张`, `丈`, `夫`, `找`, `着`, `真`) son naturales, acordes a HSK 2, con clasificadores correctos (`一张纸`, `这张桌子`, `这件衣服`), tonos neutros genuinos correctos (`xǐhuan`, `zǎoshang`, `yīfu`, `zhuōzi`, `duōshao`, `zhàngfu`, `zhe`; se respetan los sandhi existentes `yí cì`, `yì zhāng`, `bú shàngbān` sin introducir nuevos), tradicional Taiwán correcto (`遠`, `運動`, `張`, `長`, `著`) y español de España natural (`móvil`, `prenda`, `riquísimo`).
- **Pendientes ya aplicados comprobados**: `中间` y `长` (HSK 3) ya tenían aplicados los reemplazos aprobados por Dani.
- **Dudas para Dani**: en la tarjeta `长` (HSK 2) se ha mantenido `pinyin: "zhǎng"` y ejemplo `长大` añadiendo `largo (cháng)` en definición y glosa; confirmar si prefieres cambiar la lectura principal de la tarjeta a `cháng` (con ejemplo HSK 2 como `很长`) o dejarla así con ambas lecturas etiquetadas.
- **Siguiente lote**: HSK 2, palabra 140 (`正在`).

## 2026-12-25 19:32 CET — Lote HSK 2 (palabras 140–149)
- **Rango revisado**: HSK 2, palabras 140–149 (`正在` → `作业`), 20 frases (acumulado: 648 / 5652).
- **Archivos tocados**: `apps/web/src/data/overrides/hsk2.json`, `apps/web/public/packs/hsk2.json`, `content/snapshot.json`, `docs/data/human-review-log.md`.
- **Cambios** (3 correcciones en tarjetas de carácter):
  1. Tarjeta carácter `着` (`overrides/hsk2.json`, `packs/hsk2.json`, `content/snapshot.json`): definición «partícula de continuidad o estado» → «partícula de continuidad o estado; alcanzar, sentir (zháo, en 着急)» y glosa «(partícula de continuidad)» → «(partícula de continuidad); sentir (zháo, en 着急)». Motivo: `着急` (`zháo jí`) es palabra de HSK 2 y la tarjeta solo cubría la lectura `zhe`; se añade la segunda lectura siguiendo el patrón polifónico aprobado por Dani.
  2. Tarjeta carácter `知` (`overrides/hsk2.json`, `packs/hsk2.json`, `content/snapshot.json`): ejemplo `知道` `zhī dao` → `zhī dào`. Motivo: unificar con la tarjeta de palabra `知道` (`zhī dào`) y las 19 apariciones en frases del repositorio (todas `zhīdào`), manteniendo los tonos de citación en tarjetas.
  3. Tarjeta carácter `道` (`overrides/hsk2.json`, `packs/hsk2.json`, `content/snapshot.json`): ejemplo `知道` `zhī dao` → `zhī dào`. Mismo motivo.
- **Frases sin cambios (HSK 2, palabras 140–149)**: las 20 frases de ejemplo de `正在`, `知道`, `准备`, `自行车`, `走`, `最`, `左边`, `为什么`, `着急`, `作业` y las otras 17 tarjetas de carácter asociadas son naturales, acordes a HSK 2, con clasificadores correctos (`这家饭馆`), tonos neutros genuinos correctos (`wǎnshang`, `míngzi`, `māma`, `xǐhuan`, `zuǒbian`, `guo`, `zhème`; se respeta el sandhi existente `bú qù` en `你为什么不去？` sin introducir nuevos), tradicional Taiwán correcto (`準備`, `自行車`, `左邊`, `為什麼`, `著急`, `作業`) y español de España natural (`deberes`, `No te agobies`, `Vamos andando`).
- **Dudas para Dani**: ninguna en este lote.
- **Siguiente lote**: HSK 2, palabra 150 (`等`, últimas 5 palabras / 13 frases de HSK 2) + inicio de HSK 3.

---

## 2026-12-25 19:39 CET — Lote 21 (Completado)
- **Rango revisado**: HSK 2, palabras 150–154 (`等` → `这儿`, fin de HSK 2: 13 frases) + HSK 3, palabras 1–5 (`阿姨` → `安静`: 12 frases) — total 25 frases (acumulado: 673 / 5652).
- **Archivos tocados**: `apps/web/src/data/overrides/hsk2.json`, `apps/web/public/packs/hsk2.json`, `apps/web/src/data/hsk1.json`, `apps/web/src/data/glosses/hsk1.json`, `apps/web/src/data/overrides/hsk3.json`, `apps/web/public/packs/hsk3.json`, `apps/web/public/packs/content.json`, `content/snapshot.json`, `docs/data/human-review-log.md`.
- **Cambios** (3 correcciones en tarjetas de carácter):
  1. Tarjeta carácter `等` (`overrides/hsk2.json`, `packs/hsk2.json`, `content/snapshot.json`): ejemplo `等一下` `děng yí xià` → `děng yī xià`. Motivo: aplicar la regla de tonos de citación en tarjetas (`一 yī`, sin sandhi incrustado).
  2. Tarjeta carácter `好` (`hsk1.json`, `glosses/hsk1.json`, `content/snapshot.json`): definición «bueno; bien» → «bueno; bien; gustar, afición (hào, en 爱好)» y glosa «bueno; bien» → «bueno; bien; afición (hào, en 爱好)». Motivo: `爱好` (`ài hào`, HSK 3) usa la lectura `hào` y la tarjeta solo recogía `hǎo`; se aplica el patrón polifónico aprobado por Dani.
  3. Tarjeta carácter `啊` (`overrides/hsk3.json`, `packs/hsk3.json`, `content/snapshot.json`): definición «partícula exclamativa» → «partícula exclamativa; ¡ah! (interjección, ā)» y glosa «(partícula exclamativa)» → «(partícula exclamativa); ¡ah! (ā)». Motivo: la tarjeta de carácter refleja la lectura neutra `a` (`好啊 hǎo a`), mientras que la tarjeta de palabra de HSK 3 usa la interjección `ā` («¡ah!»); se documentan ambas lecturas siguiendo el patrón polifónico aprobado por Dani.
- **Frases sin cambios (25 frases)**: las 13 frases finales de HSK 2 (`等`, `对`, `过`, `踢足球`, `这儿`) y las 12 primeras de HSK 3 (`阿姨`, `啊`, `矮`, `爱好`, `安静`), junto con las otras 13 tarjetas de carácter asociadas, son naturales, acordes al nivel, con clasificadores correctos (`这家商店`, `这张桌子`), tradicional Taiwán correcto (`對`, `過`, `這兒`, `愛好`, `安靜`) y español de España natural (`colegio`, `Espera un momento, que aún no he terminado de comer`, `se hizo el silencio en el aula`). Se respetan los sandhi existentes en frases (`yíxià`, `yìdiǎn`, `yí jìn lái`) sin introducir nuevos.
- **Dudas para Dani**: ninguna en este lote.
- **Validación**: `npm run published-ids` + `vitest --run tests/vocabularyData.test.ts tests/vocabularyQuality.test.ts tests/contentManifest.test.ts` (35/35 OK).
- **Siguiente lote**: HSK 3, palabra 6 (`把`).

---

## 2026-12-25 19:48 CET — Lote 22 (Completado)
- **Rango revisado**: HSK 3, palabras 6–13 (`把` → `包`): 20 frases (acumulado: 693 / 5759).
- **Archivos tocados**: `apps/web/src/data/overrides/hsk3.json`, `apps/web/public/packs/hsk3.json`, `apps/web/public/packs/content.json`, `content/snapshot.json`, `docs/data/human-review-log.md`.
- **Cambios** (1 corrección en tarjeta de carácter):
  1. Tarjeta carácter `把` (`overrides/hsk3.json`, `packs/hsk3.json`, `content/snapshot.json`): ejemplo `一把伞` `yì bǎ sǎn` → `yī bǎ sǎn`. Motivo: aplicar la regla de tonos de citación en tarjetas (`一 yī`, sin sandhi incrustado).
- **Frases sin cambios (20 frases)**: las 20 frases de ejemplo de `把`, `班`, `搬`, `办法`, `办公室`, `半`, `帮忙`, `包` y las otras 10 tarjetas de carácter asociadas (`班`, `搬`, `办`, `法`, `公`, `室`, `半`, `帮`, `忙`, `包`) son naturales, acordes a HSK 3, con clasificadores correctos (`这张桌子`), tonos neutros genuinos correctos (`guān shang`, `xuésheng`, `shíhou`, `piàoliang`, `kě bu kěyǐ`; se respetan los sandhi existentes `yìqǐ`, `yíxià` sin introducir nuevos), tradicional Taiwán correcto (`辦法`, `辦公室`, `幫忙`) y español de España natural (`deberes`, `móvil`, `viendo la tele`, `¿Me envuelves el regalo, por favor?`).
- **Dudas para Dani**: ninguna en este lote.
- **Validación**: `npm run published-ids` + `vitest --run tests/vocabularyData.test.ts tests/vocabularyQuality.test.ts tests/contentManifest.test.ts` (35/35 OK).
- **Siguiente lote**: HSK 3, palabra 14 (`饱`).


---

## 2026-12-25 19:58 CET — Lote 23 (Completado)
- **Rango revisado**: HSK 3, palabras 14–23 (`饱` → `表演`): 20 frases (acumulado: 713 / 5759).
- **Archivos tocados**: ninguno en datos (solo este registro).
- **Cambios**: 0 correcciones necesarias.
- **Frases sin cambios (20 frases)**: las 20 frases de ejemplo de `饱`, `北方`, `被`, `鼻子`, `比较`, `比赛`, `必须`, `变化`, `表示`, `表演` y sus 16 tarjetas de carácter asociadas (`饱`, `北`, `方`, `被`, `鼻`, `子`, `比`, `较`, `赛`, `必`, `须`, `变`, `化`, `表`, `示`, `演`) en `apps/web/src/data/vocabulary/hsk3.json` y `content/snapshot.json` son naturales, acordes a HSK 3, con clasificadores correctos (`半个` para `面包`, `这两个包`, `这家饭馆`, `一场足球比赛`), tonos de citación correctos en tarjetas y neutros genuinos correctos (`xièxie`, `dìdi`, `bízi`, `shūfu`, `xǐhuan`, `piányi`; se respetan los sandhi existentes `yì chǎng`, `bú rènshi` sin introducir nuevos), tradicional Taiwán correcto (`飽`, `比較`, `比賽`, `必須`, `變化`, `表示`, `表演`) y español de España natural (`panecillo`, `bolsos`, `se te ha puesto roja la nariz`, `partido de fútbol`).
- **Dudas para Dani**: ninguna en este lote.
- **Siguiente lote**: HSK 3, palabra 24 (`别人`).

---

## 2026-12-25 20:01 CET — Lote 24 (Completado)
- **Rango revisado**: HSK 3, palabras 24–33 (`别人` → `超市`): 21 frases (acumulado: 734 / 5759).
- **Archivos tocados**: `apps/web/src/data/vocabulary/hsk3.json`, `content/snapshot.json`, `apps/web/tests/learning/content/revision.test.ts`, `docs/data/human-review-log.md`.
- **Cambios** (1 corrección):
  1. Palabra `草` (`word-8349-cao3`): tradicional `艸` → `草` (variante arcaica/radical corregida a la norma tradicional de Taiwán, coherente con la tarjeta de carácter `草` que ya usaba `草`). Actualizado el hash esperado en `apps/web/tests/learning/content/revision.test.ts` (`32dc38338284df68` → `f82a7798c02bfef7`).
- **Frases sin cambios (21 frases)**: las 21 frases de ejemplo de `别人`, `宾馆`, `冰箱`, `才`, `菜单`, `参加`, `草`, `层`, `差`, `超市` y sus 16 tarjetas de carácter asociadas (`别`, `人`, `宾`, `馆`, `冰`, `箱`, `才`, `菜`, `单`, `参`, `加`, `草`, `层`, `差`, `超`, `市`) son naturales, acordes a HSK 3, con clasificadores correctos (`几次比赛`, `四层`, `三层`, `这个蛋糕`), tonos neutros genuinos correctos (`biéren`, `dōngxi`, `háishi`, `péngyou`, `Wǒmen`, `guo`, `cǎo shang`, `xiāng zi`, `chà bu duō`; se respetan los sandhi/neutros existentes `bú yào`, `Zhège` sin introducir nuevos), tradicional Taiwán correcto (`別人`, `賓館`, `菜單`, `參加`, `層`, y ahora `草`) y español de España natural (`móvil`, `No cojas`, `nevera`, `Se me ha estropeado`, `carta`, `competición`, `colegio`, `plantas`, `tarta`, `ocho menos cinco`).
- **Dudas para Dani**: ninguna en este lote.
- **Validación**: `npm run published-ids` + `vitest --run tests/vocabularyData.test.ts tests/vocabularyQuality.test.ts tests/learning/content/revision.test.ts` (45/45 OK).
- **Siguiente lote**: HSK 3, palabra 34 (`衬衫`).
