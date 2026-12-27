# Keep list practice separate from study plan membership

Learners can practise a topic or any list without committing to daily reviews. Of the choices in the list picker, only Favoritas adds individual words to the plan. The plan also includes words from active HSK levels and Extra when selected.

Practice outside the plan stays available after the daily allowance runs out. It consumes no allowance and schedules no reviews, so a learner can prepare for a trip without changing tomorrow's workload.

If a word already has a review due in Hoy, grading it during list practice counts as that review. The word has one review history across all lists, so switching lists cannot create a second copy of the same task.

## Rounds of words

Word practice of a topic or a list moves forward round by round. After the reviews due in the list and the words waiting to be recalled, it takes the words never met, in the order of the list, or from HSK 1 up in a topic. Words of the plan met without a rating come next, and Hoy also teaches those again. The ones met longest ago fill what is left. The learning log says which words were met, so no position is stored. A round used to pick words outside the plan at random. A simulation of 139 words needed about 35 rounds to show them all, against 10 in order.

Words of the plan are taught while the plan has room and spend the daily allowance. When the allowance runs out, tomorrow is full or reviews are pending in Hoy, they come as free practice, like characters when writing a list. The learner came for this lesson and gets it whole. Free practice spends nothing and schedules nothing, so Hoy still teaches those words later.

## One progress per word

A word recalled in a list is recalled everywhere: in its HSK level on the map, in the list and the lists around it, and in its topics. Before this, only reviews of the plan counted, so a learner who worked through a book saw no progress at all. Lists keep no progress of their own, because the same word would then have several.

The rule is the same in Hoy and in lists. The first time the word comes up on a later day than the one it was met, the learner gives its meaning, or produces it from its meaning, without hints. List practice used to ask only options and typing, so a word without reviews now comes back on another day asking its meaning, until it is recalled once. After that it goes on with the other exercises. Up to a third of each round is kept for those words. Without that share a round fills with new words, and a book of 187 would take thirteen rounds before the first one could be recalled. For the same reason a round left on another day is planned again, not resumed, because its stored questions would come before the meaning.

This changes nothing in the plan. The answer is still free practice, with no allowance spent and no review scheduled, and the weekly score counts only reviews. Recalled therefore means at least once: the app asks a word again on its own only when it is in the plan.

## The river leads to Hoy, and a level started there joins the plan

Home is a map of the six HSK levels. A learner who opens a level expects its words to come back, and only words of the plan have reviews, so starting a level adds it to the plan. Looking at it does not. The plan can be changed in Opciones.

The button of the river and the one of a level start Hoy while Hoy has cards in that level. A round of the level has its own, larger allowance, and starting with it would ignore the pace the learner chose. Once the daily words are done, the level offers another round. With two levels in the plan Hoy may mix them. A water opens Hoy only while Hoy has words of its level, and otherwise starts a round of that level. A button and its session come from one value, `riverStart.ts`, after an architecture review on 2026-12-23 found them disagreeing.

Two proposals from that review remain open. Waters could be named by group instead of by HSK level, which would let public lists join the river as tributaries. A right answer could be one event that the ink, the vibration and a future sound listen to.

Hoy also offers writing reviews and resumes the general writing session. Once the daily words are done, writing takes the main button ahead of optional practice. The review count includes characters whose packs have yet to load.

The store keeps one session per mode. When a list or single character is paused, Hoy opens the Trazos overview so the tap cannot replace that session. Storing sessions by mode and scope would let learners switch between a list and daily writing without losing their place.

Words seen already thin the clouds, so the first session changes the map. Only recalled words move them apart.

## Sentences set the order of new words

New words come sentence by sentence, and the end of a session shows the sentences it completed. Home does not lead with them, because the app is about characters and reviews. The sentences are the examples already in the catalog, so nobody writes or reviews new ones. Each one asks for one to three new words where it can and shares a word with the one before it. Words without a sentence are spread among the others. The levels of the plan make one path, so a sentence of HSK 2 waits until its HSK 1 words are taught.

This changes only which new words come first. The daily allowance, the reviews and tomorrow's limit still decide how many come, and nothing new is stored. A learner who starts at HSK 3 is taken to know HSK 1 and 2. Any other unmet word counts as missing, also one a topic round would never teach. The plan has sentences only while every level under its lowest one is on the device, so the app also downloads the words of those levels. A missing level would drop some sentences and change the next one when it arrives.

HSK 4, 5 and 6 have no examples yet, and lists keep their own order. Both go on with rounds of words.

An architecture review on 2026-12-23 left two changes for before the first HSK 4 examples. Working out the path when the dictionary is published would let the editor see which examples qualify and why others do not, and the app would no longer need the levels under the plan. Giving sentences their own ids would let editors own the opening of HSK 1, which is a constant in the app, and group sentences in scenes. A path for each list would bring sentences to lists.

## Writing a list

Any level, list or topic can also be written: each new character is watched, traced and written from memory before the next one. New characters of the plan are taught while the daily allowance for characters lasts. After that, and for every character outside the plan, writing is free practice. It spends no allowance and schedules nothing. A character already due counts as its review.

As with words, a review pending elsewhere never holds the list back, because the learner came to write this list. A round takes up to ten characters. It starts with the ones never written, in the order of the list, and goes on with the ones written longest ago. That order comes from the learning log, so a long list moves forward without storing a position. Watching the strokes does not count as writing. The size of a round does not follow the length chosen for word sessions.

An unfinished round is planned again on another day, because a character traced the day before may be due by then. A character written as free practice is still taught later, when the allowance has room.

An HSK level offers its own characters. Its words also use characters of earlier levels, and those belong to their level. Characters outside HSK, such as 娜 in a name, have no study item. The list leaves them out and says so.

## Character progress and the backup

A character has one state wherever it appears. `utils/characterProgress.ts` derives it from the learning log, and Tus caracteres, lists, levels and topics share the grid that draws it. A list stores no progress of its own.

The daily number in Opciones is what Hoy teaches. The cap for the whole day is twice that, so the river and Temas have room after Hoy. One choice of three sets the length of a session, because the separate numbers for cards and new words confused learners.

The backup file wraps the learning log and adds a `preferences` record with levels, lists and pace. The learning package passes that record through without reading it. Merging joins levels and lists, and keeps a pace the learner already changed. Replacing takes the file's.

An architecture review on 2026-12-23 left two changes for later. Download state is worked out in several places and could have one owner in `levelPacks.ts`. Strokes of levels outside the plan live in a cache beside the level packs. Storing which levels to keep would remove that second cache and let a failed cleanup try again.

## Catalogue and storage

Public collections keep stable word IDs in the topics part of the dictionary. This keeps the current nine-part publication format and prevents later changes to a topic from changing a reviewed list. A collection may name another collection as its parent, at any depth and never in a circle, so a book can hold its lessons. Most lists have no parent. A list also counts the words of the lists inside it. When a list is hidden, its visible lists move up to the closest visible one around it, or to Temas. Clients must understand the collection kind before editors publish public lists. A future dictionary format could give collections their own part so a list update can ship independently of topic changes.

Personal lists belong to the browser profile. Looking up saved IDs across all HSK levels keeps them valid when an editor moves a word. The current pack cache groups word data and media by level. Separating text from media would let a device retain saved words while freeing unused audio and stroke files.
