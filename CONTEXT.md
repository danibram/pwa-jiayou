# 加油 · Hanzi HSK

Purpose: a phone-first PWA where a Spanish-speaking learner picks one or several HSK levels, or one topic, and learns and reviews Chinese vocabulary (words), with each word's characters and strokes one tap away, so each day they know what to study and can see it stick.

Jobs the app must do well:

1. Choose study lists, mark individual words as favourites or practise one topic on its own. Editors curate HSK 1 to 6 and Extra in the content editor (`apps/editor/`) and publish them with the app. Learners pick existing words from that catalogue. Each word has one progress record across all lists. Ticking a list downloads the strokes its words use, including characters from other levels and, for Extra words outside HSK, from the CDN.
2. Learn new words (meaning, pinyin, audio, examples).
3. From a word, open each character: meaning, radical, other words with it.
4. Watch and write a word's characters stroke by stroke.
5. Review what is due today, quickly, with honest grading.
6. See progress: what is mastered, what is weak, streak.

The judged viewport is a phone in portrait (~390px). Desktop is a secondary check.

## Language

The [agreed design for topics, lists and favourites](docs/vision/temas-y-listas.md) describes how the learner app and the editor handle the catalogue.

**Study plan**

The distinct words in the learner's active HSK levels, Extra if selected, and Favoritas. Removing a word from Favoritas pauses its reviews if no active level or Extra still includes it, and the learner keeps their progress.

**Favoritas**

A learner's special list for adding individual words to the study plan. Each word keeps its existing review date, even if its HSK level is inactive.

**Local profile**

The personal lists, favourites and study progress shared by anyone using the same browser profile. A learner can study without signing in.

**Learner account**

An optional identity for syncing a learner's favourites and progress across devices in a future release.

**Hoy**

The part of the study plan scheduled for today, including due reviews and a daily allowance of new words. New favourites wait their turn in the regular queue and count towards the same allowance.

**Temas**

The view for exploring words by topic across the whole catalogue. Learners open characters from a word's detail page and can browse outside their active lists without changing their daily study plan.

**Level list**

All the words assigned to one HSK level, including words without a topic. Extra contains the words outside HSK.

**Editorial list**

A public list that editors create and maintain for all learners. Editors combine topic and HSK filters to make a first selection and can revise the name and word selection after publication.

**Sublist**

A public list inside another one, such as a lesson inside its book. It is optional and has no fixed depth. The outer list appears in Temas and opens its sublists first.

**Personal list**

A collection of catalogue words that a learner creates and edits in their own profile. Naming a new list from a word saves that word as its first entry.

**Explorador**

The catalogue view where "+" opens a list picker showing all the places a learner has saved a word. Learners can select or deselect several lists at once, including Favoritas, or create a new list.

**List practice**

A session for a topic or any list where words outside the study plan use no daily allowance and generate no scheduled reviews. Grading a review already due in Hoy counts once towards Hoy.

**Recordar significado**

The word exercise of a level, list or topic. The learner sees a word and recalls what it means.

**Escribir caracteres**

The writing exercise of a level, list or topic. The learner watches each new character, traces it and writes it from memory before the next one, in rounds of up to ten. A character counts as written after a drawing, not after watching it. Characters outside the study plan spend no allowance and schedule no reviews.

**Topic**

A group of whole words that editors classify by meaning or use. Editors can revise the topic hierarchy and word assignments independently of public and personal lists.

**Subtopic**

A narrower group of words within one of the [16 initial topics](docs/data/temas.md). Learners can filter Comida y bebida by Restaurante without adding another topic to the main screen.

**HSK filter**

A way to narrow the words shown in a list by HSK level. Filtering a list leaves the learner's study plan unchanged.

**Mis niveles**

The HSK filter preset for the learner's active levels. Each topic shows words from every level by default.
