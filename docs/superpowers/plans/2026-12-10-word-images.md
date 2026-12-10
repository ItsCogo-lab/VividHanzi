# Word Images Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Concrete HSK 1–4 words get a Twemoji picture on the new-word card and in a new picture-choice lesson exercise.

**Architecture:**
- A reviewed map `src/data/wordImages.ts` (hanzi → Twemoji code).
- The mapped SVGs are copied from `@twemoji/svg` into `public/word-images/`.
- `wordImageUrl(hanzi)` is the single lookup.
- The lesson step builder adds a picture-choice exercise.

**Tech Stack:** TypeScript, React 19, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-10-word-images-design.md`

## Global Constraints

- `@twemoji/svg@15.0.0` is a devDependency. Copy only the mapped files into `public/word-images/<code>.svg`, and commit them, so production needs no build-time step.
- Credit "Twemoji, CC BY 4.0" wherever CVDICT and CC-CEDICT are credited: README, `docs/DATA_SOURCES.md`, Settings › About the data (vi and en).
- When unsure, leave the word unmapped. Every map entry has a one-line meaning comment.
- Images use `alt=""` and a fixed size (no layout shift), and are never the only way to tell options apart for assistive tech: each picture option's accessible name is its meaning.
- Code style of each touched file. Tokens only. Strings in both `vi.ts` and `en.ts`. Lint stays at 7 warning lines. Full suite, `tsc -b` and `npm run build` must pass.

## Review Focus

- A word whose hanzi is also a mapped character, such as 茶 the word versus 茶 the character: the lookup is by hanzi, so both show the same picture, which is fine.
- A lesson with fewer than 4 pictured items in the lesson and pool: no picture-choice exercise is built, and nothing breaks.
- The picture-choice options never include two items with the same picture code.
- Offline (PWA): the images are under `public/`, so check whether the service worker's precache needs them added, and do so if the app precaches public assets.

---

### Task 1: The map, the assets and the credit

**Files:**
- `src/data/wordImages.ts` (new), `scripts/copy-word-images.mjs` (new; copies the mapped SVGs from node_modules into `public/word-images/`, and is idempotent), `public/word-images/*.svg`, `package.json` (devDependency plus the script `data:word-images`), the credit places, and a test `src/data/wordImages.test.ts`.

**Produces:**
- `export const WORD_IMAGES: Readonly<Record<string, string>>`
- `export function wordImageUrl(hanzi: string): string | undefined`. It returns `` `${import.meta.env.BASE_URL}word-images/${code}.svg` ``. Check how other public assets such as strokes are addressed, and do the same.

Steps:
- [ ] Go through every HSK 1–4 word and character (`src/data/hsk1..4/words.ts` and `characters.ts`, with their en/vi meanings). Map only the clearly picturable ones.
- [ ] Write the test: every code has a file in `public/word-images/` and in `@twemoji/svg`, every key is an HSK 1–4 hanzi, and there are no duplicate keys.
- [ ] Copy the files and add the credit.
- [ ] Write `/private/tmp/claude-501/s/020456433350/scratchpad/word-images-list.md`: the count, plus a table of hanzi | pinyin | meaning | code, for the owner's review.
- [ ] Commit: "Word images: Twemoji map for concrete HSK 1-4 words".

### Task 2: Pictures on the new-word card and a picture-choice exercise

**Files:**
- `src/features/lessons/components/IntroStep.tsx`, the word page (`src/pages/EntryDetailPage.tsx` / `EntryDetails.tsx`), `src/features/lessons/steps.ts` and `exercises.ts`, `src/features/lessons/types.ts`, a new `PictureChoiceQuestion.tsx`, `LessonStepView.tsx`, i18n, and tests.

**Consumes:** `wordImageUrl` from Task 1.

**Produces:**
- Intro card and word page show the picture when there is one.
- `LessonExercise` gains `{ type: 'picture-choice'; item: StudyItem; options: StudyItem[] }`.
- `buildPictureChoice(item, pool, random)` returns null without 4 distinct pictured items. Lesson words come first, then the pool.
- `buildLessonSteps` adds it for pictured words at the drill rank, alternating with the existing meaning and listen drills. Do not crowd out the dialogue or questions: keep the budget rules.
- `PictureChoiceQuestion` shows the hanzi (plus pinyin), plays the word if it can speak, and shows 4 picture cards of at least 96 px, each named by its meaning. It uses `LessonFeedback` like the other questions.

Steps:
- [ ] Write the tests: the builder (null without enough pictures, distinct codes, includes the answer); the steps (built only for pictured words); the component (right and wrong answers, accessible names); the intro card shows the image.
- [ ] Implement.
- [ ] Commit: "Lessons: pictures on new words and a picture-choice exercise".
