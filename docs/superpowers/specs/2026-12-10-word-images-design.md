# Pictures for new words

## Why

The owner wants learners to remember new words more easily. With a picture, a concrete word like 苹果, 猫 or 书 sticks better, as in Duolingo.

## Approaches

- **Chosen: A, an open emoji graphics set**, mapped by hand to the concrete HSK 1–4 words, with the owner reviewing the map.
- **Not chosen: B, AI-drawn pictures.** Costly, needs storage, and the quality is uneven.
- **Later: C, teacher uploads** in the lesson editor.

## Decisions

- **Graphics: Twemoji**, via the npm package `@twemoji/svg` 15.0.0. The graphics are CC BY 4.0, which is less restrictive than OpenMoji's CC BY-SA, and the pictures are familiar. Only the mapped SVGs are copied into `public/word-images/<code>.svg`, at build time or by a small script, so they work offline in the PWA. Credit goes next to the other data sources ("Graphics: Twemoji, CC BY 4.0").
- **Map: `src/data/wordImages.ts`**, `Record<string, string>`, from a word's or character's hanzi to a Twemoji file code such as `"1f34e"`.
  - Only concrete, picturable meanings: food, animals, objects, people and family, places, weather, body, transport, colours, numbers 1–10 (keycaps), and clear actions where a single emoji is unmistakable (喝 🥤? no; 睡觉 😴 yes).
  - When in doubt, leave the word out. A wrong picture is worse than none.
  - Every entry carries a one-line comment with the meaning, so the review is easy.
- **Review:** the map is shown to the owner as a page of picture + hanzi + meaning before it ships.
- **App:**
  1. The new-word card (lesson intro step, and the word page) shows the picture above the hanzi when the word has one. The image has `alt=""`, because the meaning is already in the text.
  2. A new lesson exercise, **picture choice**: "Chọn hình đúng với từ" shows the hanzi (and plays it when the device can speak), and the learner picks one of 4 pictures. It is built only when the word and at least 3 others (lesson words first, then the pool) have pictures. It counts as a drill (the drill rank in steps.ts).
- **Out of scope:** pictures in the practice sessions outside lessons, teacher uploads, and abstract words.
