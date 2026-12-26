# Vocabulary data

The app ships the HSK 2.0 word lists for levels 1–6. The original source has 150 / 147 / 298 / 598 / 1298 / 2500 words; editorial additions and level changes alter those counts. Word levels do not describe the level of each character.

The lists also include words checked against the cumulative Asia Idiomas lists for [HSK 1](https://www.asiaidiomas.es/descargas/HSK1-VOCABULARIO.pdf), [HSK 2](https://www.asiaidiomas.es/descargas/HSK2-VOCABULARIO.pdf), and [HSK 3](https://www.asiaidiomas.es/descargas/HSK3-VOCABULARIO.pdf). These sources differ in some word forms and level assignments. Seven existing words were moved to lower levels while retaining their IDs. Selected HSK 1 example sentences appear in `apps/web/src/data/vocabulary/examples.json`, with Spanish translations.

To compare the HSK 3 PDF again, run `node scripts/compare-hsk3-pdf.mjs --pdf /path/to/HSK3-VOCABULARIO.pdf > /tmp/hsk3-report.json`. This needs `pdftotext` from Poppler. For text already extracted from the PDF, use `--text /path/to/file.txt`. When the text preserves the four columns, each result includes `sourceSpanish` beside the catalog's `entries[].meaning`. The report also lists missing words, words filed above level 3, missing characters, duplicates and fragments the parser could not resolve. A `found` status confirms the written form and level only, not the reading or translation. If the text has lost its columns, `sourceSpanish` is null and `source` keeps the unsplit row. Check `translationsExtracted`, duplicates, unresolved fragments and row totals before treating the report as complete. Run `node --test scripts/compare-hsk3-pdf.test.mjs` to check the parser.

Add `--tsv` to produce a tab-separated table with the PDF and catalog meanings side by side, suitable for opening in a spreadsheet.

The lists, traditional forms and readings were retrieved from [Complete HSK Vocabulary, exclusive old levels](https://github.com/drkameleon/complete-hsk-vocabulary/tree/main/wordlists/exclusive/old), by Yanis Zafirópulos. The project identifies `old-N` as HSK 2.0 level N and distributes the data under the MIT license. Each entry keeps one reading and one sense (the first form and first meaning in the source). Spanish meanings translate that sense. The source attributes its definitions to [CC-CEDICT](https://www.mdbg.net/chinese/dictionary?page=cc-cedict), licensed [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The translated meanings are shared under the same license. The source includes more readings and senses than this selection.

Per-level JSON lives in `apps/web/src/data/vocabulary/hsk{1..6}.json`. Rebuild with `npm run build-vocabulary`, then `npm run localize-vocabulary`. For large remaining batches when Translate APIs throttle, `scripts/localize-vocabulary-bulk.py` (venv + `translators`) can fill the EN→ES cache. Curated Spanish overrides (including the original pilot senses) live under `apps/web/src/data/vocabulary/curated/`.

The checked-in `apps/web/src/data/vocabulary/source-fixture.json` records eight selected source forms for reading checks. Topic IDs refer to the existing topics in `apps/web/src/data/topics.ts` and describe the selected word sense for a subset of level 1. Words with no suitable topic have an empty list.

The word 东西 uses `dōng xi` for "thing", 多少 uses `duō shao` for "how many", and 对不起 uses `duì bu qǐ`. These readings belong to the words and must not be reconstructed from character readings. The `characters` array contains the simplified characters in order, including repetitions.

Word list JSON is bundled with the app. Stroke and syllable audio still come from the character packs (`apps/web/public/strokes`, `apps/web/public/audio`, `apps/web/public/packs/hskN/`).

Sentences live in `VocabularyEntry.examples`, a list of `{ chinese, pinyin?, spanish, context? }`, read through `wordExamples` in `packages/content/src/vocabulary.ts`. When a word has the list, the app shows it even if it is empty; otherwise it falls back to the single legacy `example` field and then to the `examples.json` sidecar. The editor edits the list (add, edit, remove) and writes it instead of the legacy field. Sentences are not part of a word's revision, so editing them never resets anyone's progress. Draft references (example sentences shown while reviewing in the editor) are not published.

Content version 25 updates 419 examples on 411 word cards. Nine Codex reviewers checked the 5,801 examples outside the version 23 batch. They covered 339, 338, 635, 655, 1,327 and 2,507 sentences in HSK 1 through 6 respectively. The [correction log](revision-frases-v25.tsv) records each edit by word ID and example position. The review changed Chinese text in 91 sentences, pinyin in 267, Spanish in 183 and context links in 169. These counts overlap. In 33 sentences only the pinyin spacing, punctuation or capitalization changed. Another 27 changed only context links. A teacher has yet to review these edits.

The review follows the app's HSK 2.0 lists. Four HSK 3 sentences use 起来 as a complement, a construction in Xindongfang's HSK 3 grammar guide. The guides end at HSK 4. For HSK 5 and 6 the reviewers used the app's vocabulary and readings. For example, 行 in 两行脚印 means "rows" and reads háng. The sentence marks it as context to avoid linking it to xíng.

Content version 24 corrects 61 vocabulary examples and 51 character sentences. Three new Codex reviewers checked all 474 sentences added in version 23. Reviewer A covered 160 HSK 1 to 3 word examples. B covered 89 HSK 4 word examples and 70 HSK 6 character sentences. C covered 155 character sentences for HSK 1 to 5. The [correction log](revision-frases-v24.tsv) records the final edits after integration, including the previous wording and the reason for each change. A blank position identifies a character sentence. A teacher has yet to review the changes.

The HSK 4 examples no longer use HSK 5 words as context. Four HSK 3 examples keep 起来, 不但 or 只要 as grammar from Xindongfang HSK 3, points 1, 23, 39 and 62. The app teaches those words separately in HSK 4. The version 23 log records the original sources, even when the revision uses a different construction.

Content version 23 adds 249 sentences to 249 word cards, bringing the vocabulary lists to 6,050 distinct examples. HSK 1 gains 35, HSK 2 gains 45, HSK 3 gains 80 and HSK 4 gains 89. Three Codex agents wrote the examples using Xindongfang's grammar guides, vocabulary lists and HSK 1 exam preparation booklet. The [review log](revision-xindongfang-v23.tsv) records the source for each example. The app keeps its existing HSK 2.0 levels. A teacher has yet to review the new sentences.

The [character supplement](../../apps/web/src/data/characterSentences.json) gives 267 characters their own examples when the vocabulary at that level lacks a word with the right reading. The 225 sentences can each illustrate several characters. They include original examples for levels 5 and 6 beyond the guides. The [coverage test](../../apps/web/tests/exampleSentences.test.ts) checks all 2,650 characters one level at a time. For 觉, the example uses 觉得 to teach jué. Xindongfang lists 觉得 at number 96 in HSK 1. The app introduces 得 in HSK 2.

The character sheet opens with the current word's example when available. Otherwise it prefers the character's own level. With all six lists active, 1,725 characters have a second sentence, including 1,410 with one from a higher level. If the character sheet still has only one example, it checks other active cards at the same level for the same word and reading. Word cards can also show an example from a higher selected level when the complete word and its reading match. These extra examples stay outside the lesson sequence.

Content version 22 adds 42 examples to 42 HSK 1 to 5 cards, bringing the catalog to 5,801 distinct sentences. The new examples cover uses such as 开 for driving, 想 for missing someone and 收 for putting things away. The [review log](revision-chinoesfera-v22.tsv) links each example to its source and explains the choice. The [extraction guide](../../scripts/chinoesfera/README.md) covers all 65 Chinoesfera PDFs. No teacher has checked these adaptations.

Content version 21 revises 866 cards. Three Codex subagents each read 1,683 different cards from version 20 without the prior decisions. The [second review log](revision-significados-v21.tsv) records the reviewer, block and result for each word ID. Of the 866 changes, 756 affect the senses, their order or their parts of speech. The other 110 change usage notes alone. The examples, headword readings and word IDs stay the same. The [lexical review](../../scripts/lexico/README.md) explains the decisions on 骑 and 棒. No teacher has checked the second pass.

Content version 20 revises 372 HSK words and 20 extra cards. The [review log](revision-significados-v20.tsv) covers all 5,049 active word IDs. Run `npm run chinosimplificado:verificar` to check the snapshot and the seven lists against it. Codex reviewed the glosses and generated the reasons from the comparisons and examples. A teacher has yet to check them. The classifier questions for 骑 and 棒 were still open at this stage. Three HSK 1 examples now mark 面 or 分 as context. The short gloss for 着 keeps the full explanation in the definition.

Content version 19 revises 15 HSK 1 to 5 word cards, including the readings of 种 and 场 in usage notes. The [lexical review](../../scripts/lexico/README.md) records all 49 decisions, including the two questions about 骑 and 棒 that were resolved in version 21. The review preserved the examples and word IDs.

Content version 18 adds 107 examples and revises 33 on 133 cards across HSK 1 to 6. The catalog now has 5,759 distinct examples. Three agents reviewed 132 examples from IberoChino grammar notes and supplied 60 missing Spanish translations. Six redundant progressive forms share examples with other rows. The [change log](revision-iberochino-v18.csv) links each Jiayou adaptation to the lesson and paragraph that inspired it. The original course materials and the translations stay outside the app. No teacher has verified these adaptations.

Content version 17 covers the 4,404 examples on 4,393 HSK 4 to 6 cards. Three agents split the review into 44 batches. The update changes the text of 771 examples and adjusts the reading context of two more. In the latter pair, 冲 reads chòng and 扎 reads zā. The [review log](revision-hsk456-v17.csv) records the old and new examples, decisions and sources. The [advanced comparison script](../../scripts/textbooks/advanced.py) checks published material separately from the learning content. HSK 1 to 3 and the vocabulary IDs are unchanged.

Content version 16 reviews all 1,248 examples for HSK 1 to 3. Of these, 439 have changes to Chinese, pinyin or Spanish, 134 have only segmentation changes and 675 remain unchanged. The [review log](revision-hsk123-v16.csv) records each decision and the [reference guide](../../scripts/textbooks/README.md) explains how to check the sources. The 5,005 HSK cards still have 5,652 distinct sentences.

For a season such as 春天, the pinyin stays chūntiān. An explicit 天 in `context` lets the reader associate 春 with the season card. This also applies to the directional suffix 边 and the suffix in 带子. The catalog tests check that every example can teach its own card at its level, including different readings of 还.

Content version 15 adds 12 examples across HSK 1 to 3, revises four Spanish translations and updates both readings of 一边 in context. The 5,005 HSK cards now have 5,652 distinct sentences. The [change log](textbook-review-v15.csv) links the adaptations to source pages. The [textbook scripts](../../scripts/textbooks/README.md) compare local sentences with published teaching material. The matches do not certify a translation or imply that a teacher reviewed the Jiayou adaptation.

Content version 14 covers all 5,005 HSK cards with 5,640 distinct sentences. We wrote 4,384 examples for the remaining HSK 4 to 6 cards, restored the older examples for 抱歉 and 恶心 with pinyin, and reviewed the 1,236 sentences for HSK 1 to 3. We also corrected 11 dictionary readings and kept the existing word IDs.

An example can list words in `context` when they have no card for that use. For example, 种 in 种茶 reads zhòng, while the card for a type of thing reads zhǒng. The sentence shows the verb without counting the noun as learned. Spaces in the pinyin delimit contextual words. Every character in an example occurs in a word from its level or an earlier one. The tests in `packages/content/tests/phrases.test.ts` check this and verify coverage for each level and the combined path.

Content version 4 gave every HSK 1 to 3 word (612) two sentences with pinyin and Spanish. Haiku agents wrote them from scratch, using the Asia Idiomas sentences only to see how each word is used, and restricted to characters that appear in HSK 1 to 3 words. A script checked each one: the word appears literally, every character is in that set, 4 to 20 characters, the pinyin has one syllable per character (erhua 儿 may share one) and contains the word's reading. Two Sonnet reviewers then read all 1,224 sentences and flagged 35 for unnatural Chinese, a word in the wrong sense (东 inside 东西, 还 read hái for huán) or a loose translation; the fixes passed the same checks. Words that already had a sentence keep it first.

The same version compared the meanings against the Asia Idiomas PDFs. Only the HSK 1 PDF has parts of speech and sentences; the HSK 2 and HSK 3 PDFs are plain lists, and the HSK 3 one is a machine translation from English with errors. Of the 39 differences agents reported, 21 were applied by hand (for example 做 "preparar", 下 "caer" for rain and snow, 关 "apagar" instead of "relación", 生气 "enfadarse") and 18 were rejected as wrong, marginal or literary (没关系 "de nada", 云 "decir"). Words in the PDFs that the lists lack, such as 只 zhī as a classifier and 这儿, were not added.

## Where the Spanish comes from

The HSK translations and the HSK 4 to 6 character definitions start from CC-CEDICT senses. The split into uses, the parts of speech, the usage notes, the subtopics and the final wording are this project's. The licenses below describe the original vocabulary sources.

## Source license

MIT License

Copyright (c) 2026 Yanis Zafirópulos

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

## Significados por uso

Cada palabra guarda `senses`, una lista de usos `{ pos, text, note }`, en lugar de un texto con punto y coma. El modelo y sus ayudas están en `packages/content/src/senses.ts`; el editor valida la categoría contra la misma lista cerrada. La migración desde `meaning` está en `scripts/migrate-word-senses.mjs`: `split` analiza cada texto con `scripts/word-senses.mjs` y escribe lotes en `.cache/senses/`, y `apply` junta las categorías asignadas y escribe un borrador para `content-publish.mjs promote`. El texto lo separa el script; un modelo solo asignó la categoría de los 7563 usos que no la traían escrita. Los scripts antiguos `localize-vocabulary.mjs`, `fix-vocabulary-data.mjs` y `compare-hsk3-pdf.mjs` siguen leyendo `meaning` y solo sirven para las listas de origen.
