# Learner app UI refresh

## Why

The owner asked for a UI/UX review of the learner app, against Duolingo and SuperChinese. The review and its mockups were approved: https://claude.ai/artifact/MCt61uBrX4r2SKaDqb5Qtd (artboards Main, Home, Lesson, Summary, Word, Review).

The main problems are:
- The course page is a flat text list. A textbook course shows 46 rows, each repeating "🔒 Locked" and "Test out", with no progress and no "you are here".
- Home has no "continue where I left off".
- Answer feedback in a lesson is weak: it only changes the colour of the text.
- The word page has no listen button.
- Practice makes the learner go through 8 checkboxes before starting.
- The install banner covers the bottom of every page from the first visit.

## Approaches

- **Chosen: restyle the existing screens in place.** It uses the existing data: course progress, the lesson parts `<id>~k`, the streak in `src/features/progress/streak.ts`, and `speak`.
- **Not chosen: a new navigation or app shell.** It would cost too much for now.

The default UI language already follows the browser: Vietnamese when the browser's first language is Vietnamese. It stays as it is.

## What changes

1. **Install banner.** It is not shown until the learner has finished at least one lesson or practice session. It is never shown on lesson or practice pages.
2. **Course page as a path** (mockup Main).
   - The header has a course progress bar ("a/b bài": textbook lessons with every part done) and the day streak.
   - Each chapter is a band.
   - Each textbook lesson is one round node. The parts `<id>~1..n` are grouped back under their lesson.
   - Node states: **done** (green with a tick), **current** (accent colour), **locked** (grey with a lock), **open but not current** (outlined).
   - The current lesson shows a card with its title, the next part ("Phần k/n · m từ") and a "Học tiếp" link to that part.
   - Test-out is offered only for the current lesson. Placement stays in the header while the course has no progress.
   - Lists stay lists and links stay links, so keyboard and screen readers keep working.
3. **Home** (mockup Home).
   - When a course is in progress, a "Học tiếp" card comes first: course name, lesson title, "Phần k/n", a progress bar, and the "Học tiếp" link.
   - The day streak is shown next to the page title.
   - Beginner onboarding (beginner / placement) shows only when no course has progress.
4. **Lesson** (mockup Lesson and Summary).
   - The feedback panel at the bottom gets a full green or red background, an icon, the answer with pinyin and meaning, and a full-width continue button in the same colour.
   - Choice options in lesson questions become large cards with clear borders.
   - The summary shows tiles (accuracy, new words, streak), the "Cần ôn thêm" list, and a primary "Học phần tiếp" when a next lesson or part exists. Otherwise the primary is "Về lộ trình khoá".
5. **Word page** (mockup Word).
   - A "Nghe" button (hidden without a voice) and an "Thêm vào ôn tập" button that introduces the item into the learner's review.
   - A compact back link replaces the full-width "Dictionary" button.
6. **Practice** (mockup Review). One primary "Bắt đầu ôn" starts with the saved exercise types. The list of 8 types folds into a `<details>` "Chọn dạng bài tập".

## Out of scope

- Vietnamese meanings in the dictionary. This needs a data source or an AI translation pass.
- Speaking practice (project 3).
- Sound effects.
- Merging the Progress and Profile pages.

## Constraints

- Use the existing tokens in `src/index.css` (`paper`, `surface`, `ink`, `accent`, `success`, `danger`, `line`) and the existing UI components (`Button`, `Card`, `ProgressBar`).
- Light and dark themes both work.
- Touch targets are at least 44 px. Text contrast is at least 4.5:1.
- Every string in `src/i18n/vi.ts` and `en.ts`.
- Existing behaviour (progress, unlocking, resume, test-out, placement) is unchanged.
