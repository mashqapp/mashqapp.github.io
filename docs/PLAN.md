# Launch plan: 15 Dec 2026 → 1 Jan 2027

**Launch: Friday 1 January 2027.**
**Feature-complete: end of Thursday 24 December** (one week before launch). After that, no new features; only fixes, polish, brand rollout and feedback.

| Phase | Dates | Goal |
|---|---|---|
| 1. Build | Tue 15 – Thu 24 Dec (10 days) | Every feature below done, tested, live |
| 2. Polish & feedback | Fri 25 – Thu 31 Dec (7 days) | Device testing, real AI outputs, beta users, brand kit, launch prep |
| Launch | Fri 1 Jan | Announce, watch feedback, hotfix |

## Workstreams at a glance

| Workstream | What ships by launch |
|---|---|
| **Core** | Prompt builder, lenient import, Test & Practice, results, library *(core already live)* |
| **Brand** | Brand guide, logo (English + مشق), colours, type, icons, app icons, social images, share cards, sound family, voice & tone, launch kit |
| **Exam simulators** | NUST NET-style (all 5 streams: 200 MCQs, 180 min, real button set), ECAT- and MDCAT-style presets; marking schemes incl. negative marking; full-mock builder; subject-wise results; aggregate calculators |
| **Looks** | **Site themes**, each light and dark: Mashq green (default), Notebook, Minimal. **Test looks:** same as the site, NUST-like, Paper (OMR). Text size |
| **Learning** | Mistake bank, spaced review, answer disputes, "double-check answers" prompt, progress page, streaks, daily goal |
| **Feel** | Keyboard shortcuts, sounds, haptics, celebrations, smooth motion (respecting reduced-motion) |
| **Data** | Export/import with checklists, backups, reset, persistent storage, migration tests |
| **Growth** | Share links, QR codes, result share cards, share nudge, starter packs, SEO, social previews |
| **Trust** | Help/FAQ, About, Privacy, Terms, Report a problem, accessibility, offline app |
| **Languages** | Urdu questions shown right-to-left in a Nastaliq font from day 1; all UI text in one file so the Urdu interface can follow |

## Rules for every day

- **Each day ends with a working site pushed live.** The site isn't announced until launch, so daily deploys are safe, and nothing piles up for the last day.
- **Definition of done** for a feature: works on phone, tablet and desktop (320–2560 px), in every colour theme, keyboard usable, tested, docs updated.
- **Never lose user data:** any storage change gets a migration test before it ships.
- **Each day has musts and nice-to-haves.** If a day slips, nice-to-haves move to the cut list (bottom), never the musts.

---

## Phase 1: Build

### Tue 15 Dec · Foundations ✅
- **Must:** parser tests on every push (deploy blocked if they fail); Playwright test of the full flow at 320 / 768 / 1440 px in CI; data-migration test harness.
- **Must:** error screen that never loses work + **Report a problem** (copies page, browser, device and error).
- **Must:** all UI text moved into one strings file (Urdu interface later = translate one file).
- **Must:** Urdu/Arabic text in questions shown right-to-left automatically, in Noto Nastaliq Urdu.
- **Must:** Settings page: theme (System / Light / Dark), text size, reset placeholder.
- **Nice:** load KaTeX only when a quiz has maths.

### Wed 16 Dec · Full prompt builder ✅
- **Must:** every toggle in [PROMPT.md](PROMPT.md) (count, difficulty, exam style, explanations, options, notation, language) + exclude textbox; choices remembered.
- **Must:** requests over 25 split into "Part 1 of N"; **Open in ChatGPT / Claude** buttons.
- **Must:** **Full-mock builder**: pick an exam blueprint (e.g. NUST NET Engineering = 200 MCQs: Maths 50%, Physics 30%, English 20%) and get the part-by-part prompts for the whole paper, each part tagged with its subject.
- **Must:** **Ask AI to double-check answers** prompt (AI answer keys are often wrong; this catches it before the test).
- **Nice:** named presets ("ECAT Maths drill").

### Thu 17 Dec · Managing quizzes + answer disputes ✅ (finished 21 Dec)
- **Must:** **Add to quiz** (join multi-part replies; replace fixed questions). Edit quiz: rename, subject, topics. Library search and grouping by subject.
- **Must:** **marking schemes**: marks per correct answer and negative marking per wrong answer, set per quiz or by exam preset (e.g. ECAT-style: 4 marks each, no negative marking). Results show raw and marked scores. Each attempt keeps the marking it was taken with.
- **Must:** **"I think this answer is wrong"** on results: mark a question's key as disputed or change it; the score updates and a prompt to ask the AI is offered.
- **Nice (not built):** duplicate a quiz; delete with undo.

### Fri 18 Dec · Brand day
- **How:** run the installed **frontend-design-deslop** skill: commit to brand words first, then a `DESIGN.md` of tokens every screen follows, so Mashq doesn't look like a generic AI-made site.
- **Must:** brand guide ([BRAND.md](BRAND.md)): name usage, tagline (English + Roman Urdu), voice and tone, colours, type, spacing, do/don't.
- **Must:** **3 logo directions** for you to choose from: mark + wordmark in English and **مشق**.
- **Must:** colour system as design tokens (feeds every skin), icon set style, illustration style for empty states.
- **Nice:** first empty-state illustrations (no quizzes yet, all caught up, offline).

### Sat 19 Dec · Skins 1: skin system + Default + NUST-like ✅ (built 26 Dec; NUST-like has no Bookmark)
- **Must:** skin system: each skin is a layout + its own tokens (light and dark where it has them), picked on the start page and in Settings, remembered; built so more skins can be added later without touching the others.
- **Must:** **Default skin** = the original quiz page (`Start Quiz.bat`): dotted notebook paper, handwritten title and text (Caveat, Patrick Hand), ink-blue text, purple accent, round letter badges, dashed dividers, sticky time and progress bar. Plus a matching **dark** version.
- **Must:** **NUST-like skin**: one question per screen; the real exam's button set (Save, Review, Bookmark, First, Prev, Next, Last); a clock with hours, minutes and seconds; a question-number list (no grid, as in the real test); swipe on phones.
- **Must:** **unsolved-jump buttons** (floating, for scrolling skins): **↓** scrolls so the next unanswered question sits at the top, showing as many as fit on screen; **↑** snaps the nearest unanswered question *above* to the top (the one you skipped). Answered questions are passed over; keyboard shortcuts too.
- **Must:** time spent per question (all looks); keyboard shortcuts (A–D / 1–4 choose, N / P next / previous, M mark, ? help).
- **Must:** apply the approved logo: favicon set, app icons (incl. maskable), header, GitHub avatar.

### Sun 20 Dec · Skins 2: Paper (OMR) + Minimal + feel ✅ (built 26 Dec; Notebook and Minimal are now themes for the whole site)
- **Must:** **Paper (OMR) skin**: a printed question paper and an OMR answer sheet marked with a pen. Rules like the real thing: a filled bubble **can't be erased or changed**, **only one bubble per question** (no double marking), and bubbles fill as solid, slightly hand-made ink circles. Prints cleanly (paper, then answer key on its own page).
- **Must:** **Minimal skin**: one clean column, no decoration, large readable text; light and dark.
- **Must:** sound family (tap, correct, wrong, submit, finish) made to match the brand, off by default; vibration on phones for right/wrong in Practice.
- **Must:** celebration on a high score or a new best (skipped when the device asks for reduced motion).

### Mon 21 Dec · Results & progress
- **Must:** **subject-wise results** for mocks (score per subject against its weight), and **your share of the aggregate** (e.g. NUST: NET 75%, FSc 15%, Matric 10%) after entering your marks once.
- **Must:** aggregate / merit calculators for NUST, ECAT (UET), MDCAT, FAST, GIKI, PIEAS, as their own pages (useful to share and easy to find in search).
- **Must:** results: time per question, "slow but right" vs "fast but wrong", subject/topic breakdown, attempt history and score trend.
- **Must:** **Progress page**: questions done, accuracy by subject, time studied, day streak, gentle daily goal.
- **Must:** **result share card**: a branded image of the score for WhatsApp status / Instagram story (no answers in it).
- **Nice:** compare with your previous attempt; milestones (first 100 questions, 7-day streak).

### Tue 22 Dec · Mistake bank + spaced review
- **Must:** every wrong answer goes to a mistake bank; **Retest my mistakes** builds a quiz from it; filter by subject.
- **Must:** spaced review: wrong questions come back after 1, 3 and 7 days until answered right; **Due today** card on the home page.
- **Nice:** **Explain my weak topics** prompt built from the mistake bank.

### Wed 23 Dec · Your data + sharing
- **Must:** Export with a checklist of groups; Import showing only groups in the file; Merge / Replace; automatic backup before Replace; Reset with typed confirmation ([DATA.md](DATA.md)). Persistent storage + backup reminder every 10 attempts. Migration tests.
- **Must:** share links (quiz packed into the link, answers scrambled), one-tap import from a link, phone share sheet, **QR code** for classrooms.
- **Must:** share nudge after the 3rd completed test (once, dismissable, no verification).

### Thu 24 Dec · First visit, offline, pages — FEATURE FREEZE
- **Must:** first-visit guide (copy a prompt → paste the sample → 3-question demo → results), skippable, replayable from Help.
- **Must:** light onboarding: exam and subjects (prompt-builder defaults, starter-pack suggestions).
- **Must:** works offline and installs as an app (branded splash and icon); updates show "New version, tap to refresh" and **never touch saved data**.
- **Must:** Help / FAQ, About, Privacy ("everything stays on your device"), Terms, open-source licences page.
- **Must:** SEO: titles, descriptions, social preview image per page, sitemap, robots.
- **End of day: every feature above is live. Freeze.**

---

## Phase 2: Polish & feedback

### Fri 25 Dec · Device and quality pass
- Fact-check every exam preset (question counts, time, subject weights, marking, aggregate formulas) against official university pages.
- Real devices: a low-end Android phone (Chrome), Samsung Internet, iPhone (Safari), Firefox, desktop Chrome/Edge, a tablet — every skin, light and dark.
- Accessibility: keyboard-only run, screen-reader labels, contrast in every theme, text size 200%.
- Design audit with the deslop skill's slop checklist on every screen, look and theme.
- Lighthouse 90+ on performance, accessibility, best practices, SEO. Slow-3G test. Print test of the Paper look.

### Sat 26 Dec · Real AI outputs
- Replies from ChatGPT, Claude, Gemini, Copilot, DeepSeek and Meta AI (free tiers): Maths, Physics, Chemistry, Biology, English; English and Urdu; small and large counts.
- Every reply becomes a parser test; fix every miss. Target: 95%+ import with no major issue.

### Sun 27 Dec · Private beta + brand kit
- 10–20 students start using it; in-app feedback link.
- Starter packs on the home page: ECAT, NUST NET, MDCAT samples.
- Social brand kit: profile picture, banners (GitHub, Instagram, WhatsApp channel, Facebook), post and story templates.

### Mon 28 Dec · Beta fixes, round 1
- Fix everything from the first 24 hours. Watch where people get stuck in the first-visit guide and the prompt → paste step.
- **Nice:** Urdu interface (translate the strings file), if beta users ask for it.

### Tue 29 Dec · Beta fixes, round 2 + copy
- Second round of fixes. Copy review in the brand voice: every message, button and empty state.
- Performance pass on the slowest phone.

### Wed 30 Dec · Launch kit
- **Demo video** (30–45 s, vertical + horizontal) in the brand style.
- Launch posts for WhatsApp, Instagram, Facebook groups, Reddit; social previews checked on WhatsApp / Instagram / X.
- README, GitHub profile and repo page final. Custom domain live, if chosen.

### Thu 31 Dec · Release candidate
- Code freeze at noon. Full regression on all devices, looks and themes. Tag `v1.0.0`.
- Launch checklist: data-loss test, offline test, update-without-data-loss test, share-link test, print test.

### Fri 1 Jan · Launch 🚀
- Announce. Watch feedback and problem reports all day; fix critical bugs the same day, everything else goes into the post-launch list.

---

## Positioning

The closest existing product is [Dareecha](https://www.dareecha.online/): a large built-in question bank (140,000+ MCQs), NUST NET and VU simulators, merit calculators, paid passes and sign-up. Mashq does not compete on bank size. It wins on:
- **Any topic, instantly:** bring questions from any AI, on exactly what you're studying today.
- **Free, no sign-up, private:** nothing leaves the device.
- **Learning loop:** mistakes go back to the AI for explanations and new practice, then into spaced review.

Rules: exam looks are described as "NUST NET-style", "VU-style" and so on, never with university logos or names that suggest we are official; the About page says Mashq is not affiliated with any university or board. Exam rules (counts, timing, weights, marking) are checked against the official sources before launch (Fri 25 Dec).

## Decisions needed from you

| By | Decision |
|---|---|
| Wed 16 Dec | Exam-style list (default: General, NUST NET, ECAT, MDCAT, FAST, GIKI, PIEAS). |
| Fri 18 Dec | Tagline in Roman Urdu: approve or reword. |
| Sat 19 Dec | **Logo**: pick one of the 3 directions. |
| Sun 20 Dec | Sounds on or off by default. |
| Tue 22 Dec | Visitor statistics: none, or a privacy-friendly counter with no cookies (e.g. GoatCounter, free). |
| Thu 24 Dec | Where feedback goes: Google Form, GitHub issues, or an email. Code licence: open source (MIT) or all rights reserved. |
| Sat 26 Dec | Beta testers: who and how to reach them. Social accounts (e.g. Instagram `@mashqapp`): you create them. |
| Mon 28 Dec | Custom domain (e.g. `mashq.app` / `mashq.pk`): yes or no. You buy it; I set it up. |

## Cut list (if we fall behind, in this order)

1. Urdu interface → post-launch (Urdu *questions* still work).
2. Calculators beyond NUST, ECAT and MDCAT.
3. Sounds and vibration.
4. Milestones and compare-with-previous.
5. Named prompt presets.
6. Empty-state illustrations (keep text-only empty states).
7. Printing the Paper (OMR) skin (keep it on screen).

Nothing on a **Must** line is cut; if a must slips, the next day's nice-to-haves make room.

## After launch

Custom sidebars (question palette, notes, timer, settings) with their own floating controls; more skins (VU-style, Focus, Notebook, Sepia, high contrast, accent colours), Urdu interface (if not done), full onboarding, class mode without a server (teacher shares a test link, students send back a result code, teacher pastes codes to see a class table), more question types (multi-correct, numeric, true/false, error identification), flashcards from questions, notes and interactive explanations, curated content packs, optional sync, Aiken export for Moodle.
