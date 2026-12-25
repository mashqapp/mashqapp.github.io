# Updates

A running log of the work: what changed, what was tested, what failed. Newest first. What to do next is in [MASTER-PROMPT.md](MASTER-PROMPT.md).

---

## 26 December 2026 · First visit, offline, public pages, quality pass (Steps 10 to 12, in part)

**New for students**
- **Home button** in the header of every app page, except during a test.
- **First-visit guide** (`#/guide`): copy a prompt, paste a sample, answer three questions, see the score. Offered once on Home to someone with no quizzes, and always in Settings and Help. It leaves no quiz, result or mistake behind. The last step can save an exam and subjects as prompt defaults.
- **Works offline and can be installed.** A new version waits for a tap on Refresh and is never offered during a test.
- **Public pages** with their own addresses: Help, About, Privacy, Terms, Licences and one page per calculator. Sitemap, robots.txt, and a title and description for each.
- **Sample tests** made of original questions: ECAT (30), NUST NET Engineering (30), MDCAT (40).

**Exam facts checked on official pages** (source and date in `src/lib/exams.ts`): ECAT has five subject combinations; PIEAS corrected to 30, 30, 30 and 10 with four papers; FAST takes off marks for wrong answers. FAST's and GIKI's counts and times aren't published, so both are labelled as not confirmed. The UET (ECAT) calculator stays unpublished.

**Fixed:** text at 200% no longer makes Import, the start page or Progress wider than the screen; Import has a main heading; messages no longer use em dashes.

**Tested**
- 157 unit tests and 237 browser tests (79 at each of three widths).
- An update from the live version (`22aced8`) with a finished and an unfinished test: every record identical afterwards.
- axe accessibility scan: no violations in 186 scans, covering three themes, light and dark, and three test looks.
- Lighthouse on the front page, app home, Help and the NUST calculator: 96 or more in every category. On slow 3G the app is usable in about 4 seconds.
- 52 of the 100 sample answers were recomputed by a script. The others were checked by reading.

**Not done:** real phones, Safari, Firefox, a screen reader used by a person. Real AI replies. The feedback form: its address goes in `src/links.ts`, and everything about feedback stays hidden until then. `npm audit` reports problems in build tools only; nothing that reaches visitors.

---

## 26 December 2026 · Sounds and feel (Step 6)

- **Sounds** for a tap, right, wrong, submit and finish. Off until turned on in Settings. No files to download.
- **Vibration** for right and wrong in Practice, on phones that can. Off with reduced motion.
- **Celebration:** 80% or more, or a new best, gets a line and a pen stroke on the result, once.

## 26 December 2026 · Paper (Step 6)

- **New look of the test:** a printed booklet and an answer sheet. Press and hold a bubble for 0.4 seconds to fill it. It can't be changed or cleared, one per question, also after a reload or a change of look.
- A quick tap or the start of a scroll leaves no ink. On a keyboard or with a screen reader, press the same bubble twice.
- The rule is explained once before the first Paper test, and again from **How Paper works**. Paper always runs in Test mode; retests of mistakes use it when answers are shown at the end.
- **Print**, on a quiz's start page: questions, answer sheet, and the key on its own page, with or without the key.
- **No database change:** one optional field, `paper`, on attempts.

## 26 December 2026 · Landing page

- `/` is now a short front page; the app moved to `/mcqs/`. Old links to quizzes, results and shared tests still open, and saved data is untouched.
- **Continue your test** appears when one is under way.

## 26 December 2026 · Site themes

- The whole site has a theme: **Mashq green** (default), **Notebook** or **Minimal**, each light and dark. Pick it in Settings.
- The look of the test is a separate choice: same as the site, NUST-like or Paper.
- **Changed for current users:** the test page was Notebook by default and is now green, unless Notebook is chosen as the theme.

**Tested, all four parts:** 151 unit tests and 213 browser tests (71 at each of three widths). Looked at in Edge from 320 to 2560 px.

**Not done:** not tried on a real phone, in Safari or in Firefox. The sounds were not listened to.

---

## 26 December 2026 · NUST-like redrawn

- The skin now matches SailToNUST's public simulator closely: photograph panel, boxed clock with hours, minutes and seconds, number list, eight glossy buttons in the same order, and the red "not official" line.
- The question number restarts in each section, as there. The number list beside the clock counts through the whole paper.
- The question grid is gone: the real test has none. The number list replaces it.
- "Answer saved" and "not saved" are no longer written on screen; the Save button turns blue or grey instead. Screen readers still hear it, and leaving an unsaved answer still shows a message.
- **Different on purpose:** no university name, Review can be pressed again to unmark, and practice mode shows the right answer.


## 26 December 2026 · Skins (Step 5)

**New on screen**
- **Look of the test**, on the start page and in Settings. It is remembered, and a test can change look halfway without losing an answer.
- **Notebook** (Default): the original quiz page's look, now with a dark version.
- **NUST-like:** one question at a time. An answer counts only after **Save**; moving on without saving drops it and says so. Save, Review, Prev, Next, First, Last, section buttons, a filter, minutes remaining, and swipe on phones.
- **Jump buttons** in Notebook: ↓ goes to the next unanswered question, ↑ to the nearest skipped one above.
- **Keyboard:** A–F or 1–6 choose, N and P move, M marks, J and K jump, S saves, ? shows the list.

**In the project**
- `Take.tsx` is split into `src/lib/engine.ts` and `src/skins/`. **No database change:** two optional fields on attempts, and the skin sits in `appearance`.
- Time per question is counted for the question on screen in one-at-a-time skins, so coming back to a question adds to it.
- Fonts added: Caveat and Patrick Hand, hosted with the site.

**Different from the brief**
- No Bookmark button in NUST-like: the simulator we compared with has only Review.
- The question grid is folded away and labelled as practice only, because that simulator says the real test has none.

**Fixed in review**
- In Notebook, after scrolling with Space or the scrollbar, a key could answer or mark a question that was off screen. Keys now act only on a question in view.
- A very quick Esc right after a dialog opened was missed.

**Tested:** 143 unit tests and 141 browser tests (47 at each of three widths), all passing. Looked at in Edge at 320, 360, 768, 1366 and 2560 px, with maths and long Urdu; Notebook in light and dark.

**Not done**
- **NUST's official demo was not checked:** it opens on a sign-in form. The behaviour comes from SailToNUST's public simulator, which says it is about 90% like the real one.
- Not tried on a real phone.

## 24 December 2026 · Mistake bank and spaced review (Step 9)

**New on screen**
- **Due today**, at the top of Home, only when something is due: questions you got wrong, 20 at most at a time. If you stop halfway it says **Continue** instead.
- **Your mistakes** (linked from Home, Progress and results): every question still to be learned, how often it was missed and when it comes back.
- A question returns after 1, 3 and 7 days. Wrong again starts it over; right at 7 days and it leaves. A right answer before its day changes nothing.
- **Retest my mistakes** any time, by subject, with answers after each question or at the end.
- **Explain my weak topics:** a prompt with your own mistakes, for your AI to find what they have in common.
- Skipped questions count only if you tick the box.
- Deleting a quiz deletes its mistakes, and the message says so.

**In the project**
- `src/lib/mistakes.ts`, `src/pages/Mistakes.tsx`. **No database change:** the bank is worked out from saved attempts, so mistakes from before today are already in it, and backups needed no new part.
- Retests are hidden quizzes holding copies of questions. Correcting an answer key in either place corrects both, re-scores both and updates the bank.
- Reviews count towards the daily goal and progress. New saved choice: `mistakes`.

**Tested:** 128 unit tests and 111 browser tests (37 at each of three widths), all passing. The browser tests move the clock through days 1, 2, 5 and 12. A backup restores the same bank. No sideways scrolling at 320, 640 and 2560 px. Looked at in Edge at 360 and 1280 px, light and dark.

**Not done**
- No reminder outside the app: Mashq has no server, so a student sees what is due only when they open it.
- Not tried on a real phone.

## 24 December 2026 · Results, progress, calculators, score picture (Step 8)

**New on screen**
- **Results** now answer "what next?": score by subject and topic, the one topic to work on (with a button that fills in the prompt builder), "slow but right" and "fast but wrong", time on each question, and a chart of your attempts.
- **Progress** (chart icon in the header): today's questions against a daily goal you choose, totals, days in a row, the last 7 days, accuracy by subject. A missed day is never mentioned.
- **Aggregate calculators** for NUST, MDCAT, FAST, GIKI and PIEAS. School marks are typed once. Each shows its official source and the date it was checked.
- A mock of 30 or more questions shows what the score would mean for your aggregate.
- **Share score:** a 1080 × 1920 picture for WhatsApp status and Instagram stories. Never questions or answers.

**In the project**
- `src/lib/stats.ts` (all numbers, from saved attempts), `src/lib/aggregate.ts` (formulas as data), `src/lib/scoreCard.ts` (the picture), `src/pages/charts.tsx`.
- The time per question is now saved during a test. For older attempts it is worked out from when each answer was tapped.
- No database change. New saved choices: `dailyGoal` and `aggregate`.
- The filter buttons on results wrap on small screens instead of scrolling out of sight.

**Tested:** 111 unit tests and 93 browser tests (31 at each of three widths), all passing. No sideways scrolling on the new pages from 320 to 2560 px. Looked at in Edge at 360 and 1280 px, light and dark.

**Not done**
- **UET (ECAT) calculator.** The 2025 prospectus says ECAT 33%, First Year 50%, Matric 17%, but UET's current FAQ names only First Year and ECAT, and the 2026 prospectus would not download. The page says "Not confirmed yet" and links to UET.
- Calculators can't be found by search engines yet: that needs the real addresses planned in Step 10.
- Milestones (first 100 questions, 7-day streak).
- The phone share sheet with the picture has not been tried on a real phone.

## 23 December 2026 · Link preview, and brand kit moved out of the project

- **New:** sharing the Mashq link now shows a picture with the logo and tagline.
- `docs/brand/` is now on the owner's computer; [BRAND.md](BRAND.md) says where. Older entries below still name the old place.
- The kit was reorganized: new file names, a 2-page brand kit and one `Brand Spec.md`. The old logo and the 13-page guide are gone from it.
- Its two build scripts now find this project by its full path (or `MASHQ_REPO`).

## 22 December 2026 · Ready-made tests

**New for students**
- **Ready-made tests**, from a card on the home page: tests that come with the site, by collection and subject. The first is Maths, Number Systems & Complex Numbers: 150 MCQs with explanations.
- Take the whole test or **one part** of it (7 parts of 20 to 24 questions).
- It opens as a normal quiz, so timer, marking, results and "Answer key wrong?" all work. Opening it again returns to the same saved copy.

**New in the project**
- `library/`: one file per test. To add one, drop in a file ([README](../library/README.md)). The build stops if a file has a problem.
- Only the list loads with the site. Questions download when a test is opened.
- The repo is public, so `.gitignore` lets in only `Mashq Tests`. Copyrighted questions stay out.

## 21 December 2026 · New logo on the site

**New on screen**
- The new logo in the header of every page, light and dark.
- New browser tab icon, Android icons (including the maskable one) and iPhone icon.

**New in the project**
- `docs/brand/Brand Kit/Source/build-icons.mjs` makes the icons from the kit. `src/logo.tsx` holds the logo as one drawing.
- [BRAND.md](BRAND.md), [DESIGN.md](../DESIGN.md) and MASTER-PROMPT now describe the new logo.

**Tested**
- 61 unit tests and 42 browser tests, all passing.
- Looked at in Edge at 320 and 1280 px, light and dark, and the icons in circle and rounded shapes.

**Not done:** headings stay in Alegreya Sans until the General Sans licence is confirmed for a public repo. Real phones are not tested. Social media images and the link preview picture come later.

## 21 December 2026 · New logo and brand kit (not on the site yet)

**The owner chose:** a rounder tile with a thick tick, "Mash" in General Sans Bold, and the ق in Vazirmatn Black. Same bottle green and emerald, same tagline.

**New in the project:** `docs/brand/Brand Kit/`
- `Mashq Brand Guide.pdf`: 13 pages covering the logo and its rules, colours, type, voice and examples. `Source/build-guide.mjs` builds it.
- `Logo/`: full logo, icon, with tagline and stacked, each in light, dark, black and white, as SVG and PNG. There is an Illustrator master with live text and an EPS with outlines.

**Tested**
- Every page of the PDF was looked at. The master and the EPS were reopened in Illustrator, and all 16 versions were checked for stray shapes.
- Illustrator writes the computer owner's name into `.ai` and `.eps` files. It was removed. Check for it again after every save, before a commit.

**Not done yet**
- The site, [BRAND.md](BRAND.md) and [DESIGN.md](../DESIGN.md) still use the Step 4 logo and Alegreya Sans headings.
- Social media images, new app icons, and extras such as a poster.
- Print sizes and CMYK colours have not been tried on paper.
- General Sans has its own licence (Fontshare), so its font files are not in this repo.

## 21 December 2026 · Step 4 finished: brand

**The owner chose:** the ink tick with "Mashق", in bottle green and emerald, and the tagline "Roz ki mashq, pakki tayyari".

**New on screen**
- The logo in the header, the browser tab icon, and app icons for Android (including the maskable one) and iPhone. `manifest.webmanifest` gives an installed app its name, icon and colours.
- The tagline at the foot of the home page.
- Green and white colours, light and dark. A chosen answer is dark ink, because green would look like "correct" before marking.
- ✓ on the right option and ✗ on a wrong choice, so marking never depends on colour.
- New fonts: Alegreya Sans for headings, Andika for text. About 63 KB more to download, once.
- Letters on right and wrong options are readable in dark mode. Input boxes have a clearer edge. Cards lost their shadow, the header is solid, and warning icons match the theme instead of being emoji.

**New in the project**
- [DESIGN.md](../DESIGN.md) (colours, type, spacing, motion, icons) and [BRAND.md](BRAND.md) (name, voice, tagline, logo rules, font licences).
- `src/tokens.css`: every colour, size and space in one place. `src/tokens.test.ts` checks readable contrast in both themes, that no colour is written anywhere else, and that the icon files use the same colours.
- `docs/brand/`: the chosen logo as SVG, and `logos.html`, which keeps the options that were not used.

**Tested**
- 61 unit tests (7 new) and 42 browser tests (14 paths at 320, 768 and 1440 px), all passing. One browser test now expects the new dark background.
- Looked at in Edge at 375 and 1280 px, light and dark: all eight screens, and the icons at 16, 32, 192 and 512 px.

**Failed and fixed on the way**
- The bottom of the ق was cut off in the first version.
- Atkinson Hyperlegible was dropped as the text font: its slashed zero looks like ∅ in maths.

**Not tested:** real phones, Safari and Firefox (Step 11).
**Not built yet:** working offline and an "Install" button (a later step). The manifest only prepares the name and icons.

## 21 December 2026 · Step 3 finished: managing quizzes, marking, answer disputes

**New for students**
- **Library:** quizzes are grouped by subject, else exam, else "Other". Headings show only when there is more than one group. The search box appears from 4 quizzes and looks in titles, subjects, topics and exams.
- **Add more questions** to a saved quiz, and edit its name, subject and topics.
- **Marking** per quiz, with presets including a new "ECAT-style: 4 marks each, no negative marking". A mock paper brings its exam's marking along.
- **Answer key wrong?** on results: change the key, leave the question out, ask an AI, undo.

**Fixed before release**
- Every new attempt stores its marking. Attempts from before marking existed count 1 mark each, even if the quiz's marking changes later.
- AI corrections and resent questions now re-score finished attempts, as a dispute does.
- If a correction reorders or rewords options, saved answers follow the option the student picked. If that option no longer exists, the question counts as skipped and the results page says why.
- An unfinished test survives corrections, new keys and added questions, even when they happen in another tab while the test is open.
- Adding a new set could overwrite an unrelated question that only started the same way ("Which of the following…"). Matching is now strict.
- A correction settles an open dispute about that question. An AI that sends unchanged questions back no longer reports "Updated".
- `--tint` (the option under the pointer while picking a new key) is defined for light and dark.
- Home: the "Copy prompt" row no longer touches the menus above it.
- The same message shown twice ("Saved", "Saved") no longer stacks up over the page.

**Tested**
- 54 unit tests and 42 browser tests (14 paths at 320, 768 and 1440 px), all passing.
- Looked at in Edge at 375 and 1280 px, light and dark: home, import, start, test, results, picking a new key, settings, prompt builder.

**Not tested:** real phones, Safari and Firefox (Step 11).
**Not built:** the two optional extras, duplicating a quiz and delete with undo.
**To check in Step 11:** the plan said ECAT was +4/−1, but `exams.ts` says +4 with no negative marking. The app follows `exams.ts`; confirm it on the official UET page.
