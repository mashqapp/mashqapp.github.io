# Mashq: master plan prompt

**How to use this file.** Start a new Claude Code session in the `Mashq` folder and send:

> Read docs/MASTER-PROMPT.md and do Step 3.

Change the step number each time. One step per session keeps each chat small and saves usage. Everything below is written to the AI doing the work.

---

## 1. Your role and the goal

You are building **Mashq** (مشق, "practice"), a free website where students turn any AI's multiple-choice questions into a real timed test.

**How a student uses it:** describe what they want → Mashq writes a strict prompt → they paste it into any AI → they paste the reply back → Mashq reads it, repairs small mistakes and runs it as a test → score, records, and a prompt that sends their mistakes back to the AI for explanations and new practice.

- **Audience:** Pakistani entry-test students first (NUST NET, ECAT, MDCAT, FAST, GIKI, PIEAS). Later, any student learning any subject. Assume a cheap Android phone, slow internet and a free AI account.
- **Live site:** https://mashqapp.github.io (repo `mashqapp/mashqapp.github.io`; a push to `main` deploys it)
- **Launch:** Friday 1 January 2027.
- **Why it wins:** any topic instantly, free, no sign-up, private, and a learning loop. It does not compete on the size of a question bank.

## 2. Rules that never bend

1. **User-friendly above all.** Do what is best for students and the long term, not only what was literally asked.
2. **Works on every screen**, 320 to 2560 px wide, by touch, mouse and keyboard.
3. **Never lose a student's data.** Only their own Reset deletes it. Never delete or recreate the database. Each change to the database's stores or indexes, or to the shape of saved records, is a new Dexie version with an in-place upgrade and a migration test. New optional fields need no new version.
4. **Be lenient with AI output.** Repair what is safe, warn about major problems, block only when nothing can be read. Every import problem offers **Copy issue for AI**.
5. **Ask AIs for less.** Fewer tokens mean fewer mistakes: plain text by default, explanations off by default.
6. **No server, no accounts, no tracking of answers.** Everything stays in the browser.
7. **No false affiliation.** Say "NUST NET-style". No university logos, names or colours that suggest Mashq is official.
8. **No generic AI look.** Use the project skill `frontend-design-deslop` for all interface work, and follow `DESIGN.md` once it exists.
9. **All interface text lives in `src/strings/en.ts`**, so an Urdu interface can follow.
10. **Report honestly.** Say what was tested, what wasn't and what failed.

## 3. How to work on each step

1. **Read** `CLAUDE.md`, this file, and the docs the step names. Run `git status`. Leave changes you didn't make alone, and mention them.
2. **Brief:** in a few lines, say what you will build. Ask only the questions listed under "Ask first" for that step; use sensible defaults for everything else and name them.
3. **Logic first:** write the rules as plain functions in `src/lib/` with unit tests. Build the screens on top.
4. **Browser tests** (`tests/e2e/`) for every main path, at 320, 768 and 1440 px.
5. **Look at it** in a real browser: phone and desktop, light and dark. Tests don't catch ugly.
6. **Update the docs:** mark the step done in `docs/PLAN.md` and correct anything that changed.
7. **Show the result, then ask to commit and push.** After a push, confirm the deploy passed and check the live site.

**Done means:** musts complete, unit and browser tests pass, no sideways scrolling at any width, usable by keyboard, readable in every theme, docs match the code.

**Save usage:** run only the affected browser tests while working and the full set once before shipping. Read the parts of files you need. If a step grows too large, finish its musts and list the rest.

**Commands:** `npm run dev` · `npm test` · `npm run test:e2e` · `npm run build`. Browser tests use the installed Microsoft Edge locally and Chromium on GitHub.

**Commits:** the repo's own git identity is already set to the `mashqapp` account. Don't change it.

## 4. How it is built

**Stack:** Preact 11, Vite 8, TypeScript 7, Dexie 4 (browser database), KaTeX (maths, loaded only when needed), jsonrepair, Noto Nastaliq Urdu font, Vitest, Playwright, GitHub Pages.

| Part | Where | What it does |
|---|---|---|
| Reading questions | `src/lib/parse.ts` | Text or JSON → a quiz, plus problems and repairs, each with a code |
| Prompts | `src/lib/prompts.ts`, `exams.ts` | Practice prompts, mock papers, fix-this, double-check, explain-my-mistakes, explain-my-weak-topics |
| Corrections, merging | `src/lib/corrections.ts` | Applies AI corrections; joins new questions into a saved quiz |
| Scoring | `src/lib/grade.ts` | Score, right/wrong/skipped, negative marking, disputed questions, re-scoring, moving answers when options change |
| Statistics | `src/lib/stats.ts` | Subject and topic scores, weak spot, pace, attempt history, progress and streak. Worked out from saved attempts, never stored |
| Mistake bank, review | `src/lib/mistakes.ts` | What is still to be learned and when it is due, replayed from saved attempts, never stored. Builds retests, and keeps their copied questions in step with the originals |
| Aggregate formulas | `src/lib/aggregate.ts` | One entry per exam, with official source and date checked |
| Score picture | `src/lib/scoreCard.ts` | Draws the shareable 1080 × 1920 image |
| Library | `src/lib/library.ts` | Search and grouping of saved quizzes on Home |
| Ready-made tests | `library/`, `src/lib/readyMade.ts`, `vite.config.ts` | Public tests shipped with the site; each opens as a normal saved quiz ([rules](../library/README.md)) |
| Storage | `src/lib/db.ts` | Three stores: quizzes, attempts, and `kv` for settings |
| Appearance | `src/lib/appearance.ts` | Theme, text size and skin, applied before the first paint |
| Test engine | `src/lib/engine.ts` | Everything about a running test except how it looks: answers, clock, marks, saving, submitting, time per question |
| Skins | `src/skins/` | `index.ts` lists them. Each folder has a component, its styles and its own token values. An unknown skin falls back to Default ("Same as the site") |
| Screens | `src/pages/` | Home, Library (ready-made tests), Ask, Import, Start, Take, Result, Print, Mistakes, Progress, Aggregate, Shared, Data, Settings |
| First-visit guide | `src/pages/Guide.tsx`, `src/demo.ts` | Runs in memory and never touches the database, except to save the exam and subjects |
| Offline and updates | `src/lib/offline.ts`, `src/UpdateBar.tsx`, `offline()` in `vite.config.ts` | Saves the site’s files; a new version waits for a tap and never reloads during a test |
| Public pages | `src/site/`, `help/`, `about/`, `privacy/`, `terms/`, `licences/`, `calculators/` | Plain HTML made at build time. Their words are in `src/site/pages.ts`, not `en.ts`, so they don’t ship inside the app |
| Feedback address | `src/links.ts` | One place. Empty means everything about feedback is hidden |
| Shared pieces | `src/ui.tsx` | Routing, dialogs, messages, rich text (maths and right-to-left Urdu) |

**Traps already found:**
- Saved choices load a moment after the page opens and can overwrite what the student just typed or tapped. Show the form only once they have loaded.
- Theme and text size are mirrored in localStorage, and **the mirror wins on load**. Anything that imports settings must update it too.
- Attempts refer to questions by **position** in the quiz. Never reorder or remove questions in a saved quiz; add at the end or replace in place.
- Change a saved quiz only through `changeQuiz` (`db.ts`). It moves saved answers when options change and re-scores finished attempts, in one transaction.
- A retest is a hidden quiz (id `retest-…`) holding **copies** of questions. Anything that lists or counts quizzes must decide about `isRetest`.
- A skin never writes to the database. Every answer goes through the engine, which is also where Paper's "no changing an answer" rule belongs.
- `t` is the text object. Don't reuse the name for a local variable.

**Reference docs:** [FORMAT.md](FORMAT.md) (question format), [PROMPT.md](PROMPT.md) (prompt builder), [DATA.md](DATA.md) (storage, export, import), [PLAN.md](PLAN.md) (original day-by-day plan), [UPDATES.md](UPDATES.md) (running log of every change), [ROADMAP.md](ROADMAP.md) (after launch).

## 5. Where things stand (26 December 2026)

| Step | Work | Status |
|---|---|---|
| 1 | Foundations: tests, error screen, settings, Urdu, text file | ✅ Live |
| 2 | Prompt builder, mock papers, double-check answers | ✅ Live |
| 3 | Managing quizzes, marking, answer disputes, library | ✅ Live |
| 4 | Brand | ✅ Live: thick tick in a green tile with "Mashق", tagline "Roz ki mashq, pakki tayyari" ([BRAND.md](BRAND.md)) |
| 7 | Your data and sharing: export, import, automatic copies, reset, backup reminder, share links | ✅ Done 22 December |
| 8 | Results, progress, calculators, score picture | ✅ Done 24 December, except the UET (ECAT) calculator: formula not confirmed |
| 9 | Mistake bank, spaced review, retests, weak topics prompt | ✅ Done 24 December |
| 5 | Skin system, Default and NUST-like skins, jump buttons, keyboard | ✅ Built 26 December |
| 6 | Paper skin, sounds, site themes (Mashq green, Notebook, Minimal) | ✅ Live 26 December |
| 10 | First visit, offline, public pages, Home button | ✅ Built and tested 26 December. Feature freeze from here. Waiting for the feedback form address (`src/links.ts`) |
| 11 | Quality pass | 🟡 Exam facts, accessibility, speed and design done 26 December. Left: real AI replies, real phones |
| 12 | Beta, starter packs | 🟡 Three sample tests done. Left: the beta |
| 13–15 | Launch kit, release, launch | ⬜ Not started |

### Proposed schedule

The original plan froze features on 24 December. Seven build steps and the end of Step 3 remain, so that date no longer fits. This version **keeps the 1 January launch** and moves the freeze to 27 December. That leaves four days for polish instead of seven.

| Date | Step |
|---|---|
| Mon 21 | 3. Finish managing quizzes · 4. Brand (logo choice needed from the owner) |
| Tue 22 | Ready-made tests (first 150 Maths questions) ✅ |
| Tue 22 – Wed 23 | 7. Export, import, reset, sharing ✅ |
| Wed 23 – Thu 24 | 8. Results, progress, calculators ✅ |
| Thu 24 | 9. Mistake bank, spaced review ✅ |
| Fri 25 | 5. Skin system, Default skin, NUST-like skin ✅ |
| Sat 26 | 6. Paper (OMR) skin, Minimal skin, sounds |
| Sun 27 | 10. First visit, offline, public pages. **Feature freeze** |
| Mon 28 | 11. Quality pass, exam fact-check, real AI replies |
| Tue 29 | 12. Private beta, round 1 fixes |
| Wed 30 | 13. Round 2 fixes, launch kit |
| Thu 31 | 14. Release candidate, `v1.0.0` |
| Fri 1 Jan | 15. Launch 🚀 |

**Why this order:** the owner moved the skins later (22 December). Data safety, results and the mistake bank come first; the skins follow on 25–26 December, before the freeze. Step numbers stay the same, so "do Step 7" still means export and import. Students must be able to protect their data before launch; calculators can follow later if time runs out.

---

## 6. The steps

### Step 3: Managing quizzes and answer disputes ✅ Done 21 December

*Kept for reference. What was built and tested is in [UPDATES.md](UPDATES.md). The two extras (duplicate, delete with undo) were not built.*

**Brief.** Large sets arrive in several replies, and AI answer keys are sometimes wrong. Students need to join parts, fix answers and keep a growing library tidy.

**Already written, not yet checked in a browser:**
- `corrections.ts` → `mergeQuestions`: adds new parts at the end, replaces a resent copy of the same question.
- `grade.ts` → marked scores, disputed questions, re-scoring of finished attempts.
- Start page: edit details, marking menu, "Add more questions".
- Results page: marked score, "Answer key wrong?" with change, leave out, ask AI and undo.

**Still to build:**
1. **Library** on Home: search by title, subject, topic or exam. Group by subject, else exam, else "Other". Show headings only when there is more than one group, and the search box only from about four quizzes. The text (`library` in `en.ts`) and styles (`.lib-*`) already exist.
2. **Exam marking carries over:** a mock paper built from an exam with marking rules sets the quiz's marking on import (through `pending.ts`).

**Check these in the written code:**
- Old attempts must keep the marking they were taken with. An attempt taken before any marking was set currently falls back to the quiz's *current* marking.
- `applyCorrections` and a replaced question in `mergeQuestions` change the answer key but don't re-score finished attempts. They should, as a dispute does.
- Applying corrections, merging or changing the key while a test is unfinished must not break that test.
- ECAT's marking (+4, 0) matches no preset, so the menu shows "Custom". Add a preset.
- The `--tint` colour used while picking a new key isn't defined anywhere.

**Tests:** add part 2 to a quiz; +4/−1 score; change a key, see the score change, undo it; leave a question out; rename and set a subject; search and group.
**Extra if quick:** duplicate a quiz; delete with undo.

### Step 4: Brand ✅ Done 21 December

**Brief.** Give Mashq one recognisable, local character that every later screen follows. This comes before the skins because it supplies their colours, type and icons.

**Approach**
1. Load `frontend-design-deslop`. Choose three to five brand words first, then make every choice serve them. Starting point: a student's desk, a practice notebook, ink, a hand-made tick. Local through the Urdu script and tone of voice, not through flags or clichés.
2. Write `DESIGN.md`: colour tokens (light and dark), type scale, spacing, corners, borders, motion, icon style.
3. Write `docs/BRAND.md`: name usage (Mashq, مشق), tagline in English and Roman Urdu, voice, do and don't.
4. Draw **three clearly different logo directions** as SVG, each with a symbol, English and مشق wordmarks. Show each at 16, 32 and 192 px and on light and dark. Convert Urdu lettering to outlines so it looks the same everywhere, and check that the word is joined and dotted correctly.
5. Move the current styles onto the new tokens without changing how anything works.

**Ask first:** pick a logo; approve the Roman Urdu tagline (offer three).
**Done when:** the chosen logo is the favicon, app icon (including Android's maskable version) and header, and no screen uses a colour outside the tokens.

### Step 5: Skin system, Default skin, NUST-like skin ✅ Built 26 December

**Brief.** A skin changes how the test looks and is laid out, never how it scores or saves. More skins must be easy to add later.

**Approach**
1. **Split `Take.tsx`** into a shared test engine (answers, timer, marks, saving, submitting, time per question) and skins that only draw it. Do this first, with no visible change and the existing tests passing.
2. Each skin has a folder in `src/skins/<id>/` with its component, styles and a small description: name, light/dark support, one question or many, allowed actions. One list registers them all. Load each skin only when used.
3. Choose the skin on the start page (small previews) and in Settings. Remember it.

**Default skin:** matches the owner's original quiz page. The reference is `E:\Claude\Personal\Study\Entry Test\System\Tools\quiz.mjs`; read its CSS, don't guess. Dotted notebook paper (`#fcfaf5`), ink blue (`#24304f`), purple accent (`#7466c2`), Caveat title with a highlighter underline, Patrick Hand text, round letter badges, dashed dividers, sticky time and progress. Design a matching dark version. Host the fonts in the project. Maths and long Urdu text must stay readable.

**NUST-like skin:** one question per screen; Save, Review, Bookmark, First, Previous, Next, Last; a clock with hours, minutes and seconds; a question-number list instead of a grid; swipe on phones. Check the current real interface before copying its behaviour.
*As built:* an answer counts only after Save, and there is no Bookmark, because that is how a public simulator of the test behaves. The official demo opens on a sign-in form, so **it has not been checked** (Step 11).

**Jump buttons** (only on skins that show many questions):
- **↓** puts the next unanswered question at the top, showing as many as fit.
- **↑** puts the nearest skipped question above at the top.
- Skip answered questions, dim the button when there are none, allow for the sticky header, and never cover an option.

**Keyboard:** A–D or 1–4 choose, N and P move, M marks, ? shows help. Ignore these keys while the student is typing in a box.

**Tests:** the same test can be started in one skin and finished in another without losing an answer; jump buttons with a skipped question in the middle; keyboard-only run.

### Step 6: Paper (OMR) skin, Minimal, feel ✅ Built 26 December

*As built:* Minimal and Notebook became **site themes** for every page (owner, 26 December), with Mashq green as the default; NUST-like and Paper are looks of the test page only. The landing page is `/` and the app `/mcqs/`. Not tried on a real phone (Step 11).

**Paper brief.** Practise as if on the printed paper with a pen. The point is commitment: no second chances.
- A filled bubble can't be changed or cleared, and each question takes only one.
- Bubbles fill as solid, slightly uneven ink circles with a short pen motion. Vary the shape by question so it stays the same after a reload.
- The rule lives in the engine, so the keyboard and a reload can't get round it either.
- Explain the rule once before the first Paper test.
- Practice mode would reveal answers, so Paper always runs in Test mode.
- Prints cleanly: paper, answer sheet, then the key on its own page.

**Decided (owner, 26 December):** press and hold for about 0.4 seconds to fill a bubble; a separate answer sheet beside the questions on wide screens, bubbles under each question on phones. The options were:
1. **Accidental taps:** (a) one tap is final, (b) press and hold to fill, (c) pencil first, then pen. *Recommended: (b), a short hold of about 0.4 seconds with the ink filling as you hold.* It feels like a pen and stops scrolling mistakes. The keyboard needs an equivalent, such as pressing the key twice.
2. **Layout:** (a) booklet and separate answer sheet, (b) bubbles under each question. *Recommended: both sides on wide screens, bubbles under each question on phones.*

**Minimal brief.** One clean column, large text, no decoration, light and dark. It should be the fastest and most readable skin, and the fallback on weak phones.

**Feel:** short sounds for tap, right, wrong, submit and finish; vibration in Practice; a small celebration for a high score or new best. Sounds are **off by default**. Nothing moves when the device asks for reduced motion.

### Step 7: Your data and sharing ✅ Done 22 December

**Brief.** With no server, the export file is the student's only backup. This step needs the most careful testing in the project.

**Export, import, reset** (follow `DATA.md`)
1. Export: checklist of groups with counts, all ticked → one `.json` file.
2. Import: the same checklist, showing only what the file contains. Each group can Merge (default) or Replace.
3. Check the whole file before writing anything, then write in one transaction so a failure changes nothing.
4. Back up automatically before a Replace, and keep it for 7 days.
5. Reset: offer an export, then ask for a typed confirmation.
6. Remind about backups every 10 attempts; easy to dismiss.

**Sharing**
1. Share link: the quiz compressed (lz-string) into the part of the address after `#`, which never reaches a server. Answers are scrambled, which stops casual peeking but isn't real security; don't claim it is.
2. Links have practical length limits. Measure them, and offer a file instead when a quiz is too long.
3. Phone share sheet where available, and a QR code only when the link is short enough to scan.
4. Opening a link shows a preview and asks before saving. Treat the contents as untrusted: check every field and never insert raw HTML.
5. Share nudge once, after the third finished test. No verification.

**Tests:** export → reset → import gives back exactly the same data; an old file still imports; a damaged file changes nothing; merging twice makes no duplicates; imported theme survives a reload; a hostile share link does nothing harmful.

### Step 8: Results, progress, calculators ✅ Done 24 December

*Kept for reference. Still open: the UET (ECAT) formula. Read UET's official page again, then replace the `unconfirmed` entry in `src/lib/aggregate.ts`. Re-check every formula there when a new admission year opens.*

**Brief.** Turn a score into "what should I do next?".

1. **Results:** score by subject and topic, time per question, "slow but right" and "fast but wrong", history and trend for the quiz.
2. **Progress page:** questions done, accuracy by subject, time studied, day streak, gentle daily goal. Never shame a missed day.
3. **Share card:** an image of the score, made in the browser, sized for WhatsApp status and Instagram stories. No questions or answers on it.
4. **Aggregate calculators:** NUST, ECAT and MDCAT first, then FAST, GIKI, PIEAS. Keep each formula as data with its official source and the date it was checked. If a formula can't be confirmed, don't publish that calculator.

**Approach:** compute everything from saved attempts instead of storing totals that can drift. Use the student's local day for streaks. Load the `dataviz` skill before drawing charts, if available. Ignore very small samples when naming a weak topic.

### Step 9: Mistake bank and spaced review ✅ Done 24 December

*Kept for reference. Built without a new database store: the bank is replayed from saved attempts, so there was nothing to migrate and nothing that can drift.*

**Brief.** The reason to come back tomorrow.

1. Every wrong answer enters the mistake bank automatically. Skipped questions are optional.
2. **Retest my mistakes** builds a test, with a filter by subject.
3. **Spaced review:** a question returns after 1, 3 and 7 days. A wrong answer restarts it; a right answer at 7 days retires it.
4. A **Due today** card on Home, shown only when something is due.
5. **Explain my weak topics** prompt built from the bank.

**Original approach:** add a store in a new Dexie version, and fill it from existing attempts on upgrade so early users start with their past mistakes. Write the migration test first. Keep the schedule as a plain function that takes the current date, so tests can move time. Decide what happens when a quiz is deleted (default: its mistakes go too, and the delete message says so). Correcting an answer key must also correct the bank.

### Step 10: First visit, offline, public pages. Then freeze

1. **First-visit guide:** copy a prompt → paste a sample → three-question demo → results. Under a minute, skippable at any time, replayable from Help. Demo results never enter the student's records.
2. **Light setup:** exam and subjects, used as defaults. Optional.
3. **Offline and installable** (vite-plugin-pwa): a new version shows "Tap to refresh" and **never reloads during a test**. The service worker never touches saved data. Test an update from the previous live version with real data in place.
4. **Pages:** Help/FAQ, About (with "not affiliated"), Privacy, Terms, licences.
5. **Being found:** titles, descriptions, social preview image, sitemap. Search engines and link previews ignore the part of an address after `#`, so these pages and the calculators need real addresses of their own.

**Ask first:** where feedback goes (form, GitHub or email); code licence (MIT or all rights reserved); visitor statistics (none, or a cookie-free counter).
**After this step, no new features.**

### Step 11: Quality pass

1. **Exam facts:** check every count, time, weight, marking rule and formula in `exams.ts` against official pages. Record the source and date. Remove or label anything unconfirmed.
2. **Real AI replies:** collect replies from the free versions of ChatGPT, Claude, Gemini, Copilot, DeepSeek and Meta AI, across five subjects, English and Urdu, small and large sets. Each becomes a parser test. Target: at least 95% import with no major problem. The owner needs to supply replies from accounts they are signed in to.
3. **Devices:** a cheap Android phone, Samsung Internet, iPhone Safari, Firefox, a tablet. The owner tests real phones from a short checklist you write.
4. **Accessibility:** keyboard only, screen-reader labels, contrast in every theme, 200% text.
5. **Speed:** Lighthouse 90 or more in every category; usable on slow 3G.
6. **Design:** run the deslop skill's checklist on every screen and skin.

### Step 12: Private beta

- 10 to 20 students use the site unaided. Ask them to do one thing: "make a 10-question test on something you're studying".
- Watch where they stop, above all between copying the prompt and pasting the reply.
- Fix in this order: lost data, blocked, confusing, ugly.
- Add starter packs (ECAT, NUST NET, MDCAT samples) made of original questions, never copied from past papers or books.

**Ask first:** who the testers are and how to reach them.

### Step 13: Fixes and launch kit

- Second round of fixes, and a review of every message in the brand voice.
- Demo video of 30 to 45 seconds, vertical and horizontal, showing the real product.
- Launch posts for WhatsApp, Instagram, Facebook groups and Reddit. Check each group's rules on promotion.
- Social pictures and banners, README, GitHub profile.

**Ask first:** custom domain or not; the owner buys it and creates social accounts. Moving to a new domain gives the browser a new, empty storage, so **decide before launch** or students will need export and import to move their data.

### Step 14: Release candidate

Code freeze at noon. Then check on the live site, in every skin: a full test, export → reset → import, an update without losing data, offline use, a share link, printing. Set the version to 1.0.0, tag `v1.0.0`, and write down how to return to the previous version.

**Going back:** `git revert` the bad commits and push; the site redeploys and open pages offer Refresh. Never force-push, and never go back to a version from before a database change: an old version can’t open a newer database. Don’t delete `sw.js` either: visitors who have it would keep the bad version.

### Step 15: Launch

Announce. Watch feedback all day. Fix lost data and blocked users the same day; everything else goes on the after-launch list. Any urgent fix still passes all tests before it goes live.

---

## 7. Decisions needed from the owner

| Before | Decision | Recommended |
|---|---|---|
| Step 4 | Logo, Roman Urdu tagline | ✅ Chosen: thick tick in a green tile, "Roz ki mashq, pakki tayyari" |
| Step 6 | Paper skin: accidental taps | ✅ Chosen: press and hold, about 0.4 seconds |
| Step 6 | Paper skin: layout | ✅ Chosen: separate sheet on wide screens, bubbles under each question on phones |
| Step 6 | Sounds | Off by default |
| Step 10 | Feedback channel | A simple form: students may not have GitHub |
| Step 10 | Code licence | MIT if contributions are welcome, otherwise all rights reserved |
| Step 10 | Visitor statistics | A cookie-free counter, mentioned on the Privacy page |
| Step 12 | Beta testers, social accounts | Owner arranges |
| Step 13 | Custom domain | Decide before launch, because it affects saved data |

## 8. If time runs short, cut in this order

1. Urdu interface (Urdu *questions* already work)
2. Calculators for FAST, GIKI and PIEAS
3. Sounds and vibration
4. Milestones and comparison with the previous attempt
5. Saved prompt presets
6. Illustrations for empty screens
7. Printing the Paper skin
8. QR codes

**Never cut:** data safety, export and import, working on every screen, the first-visit guide, the exam fact-check.

## 9. Main risks

| Risk | What to do |
|---|---|
| A student loses their data | Migration tests, automatic backup before Replace, persistent storage request, export reminders |
| Free AIs change how they reply | Lenient reading, a test for every real reply, Copy issue for AI |
| AI answer keys are wrong | Double-check prompt, "Answer key wrong?", re-scoring |
| Exam patterns are wrong or change | Official sources with dates, a visible "check the official site" note |
| Skins multiply bugs | One shared engine; skins only draw |
| The schedule slips | One step a day, the cut list above, no new features after the freeze |

## 10. After launch

Custom sidebars, more skins (VU-style, Focus, Sepia, high contrast), Urdu interface, class mode without a server, more question types, flashcards, notes, interactive explanations, content packs, optional sync, Aiken export.

---

**Begin now:** follow section 3 for the step you were asked to do. If no step was named, take the first one in the schedule in section 5 that isn't finished.
