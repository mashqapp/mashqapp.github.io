# Launch plan: 15 Dec 2026 → 1 Jan 2027

**Launch: Friday 1 January 2027.**
**Feature-complete: end of Thursday 24 December** (one week before launch). After that, no new features; only fixes, polish and feedback.

| Phase | Dates | Goal |
|---|---|---|
| 1. Build | Tue 15 – Thu 24 Dec (10 days) | Every v1 feature done, tested, live |
| 2. Polish & feedback | Fri 25 – Thu 31 Dec (7 days) | Device testing, real AI outputs, beta users, launch prep |
| Launch | Fri 1 Jan | Announce, watch feedback, hotfix |

## Rules for every day

- **Each day ends with a working site pushed live.** The site isn't announced until launch, so daily deploys are safe, and nothing piles up for the last day.
- **Definition of done** for a feature: works on phone, tablet and desktop (320–2560 px), light and dark, keyboard usable, tested, docs updated.
- **Never lose user data:** any storage change gets a migration test before it ships.
- **Each day has a must and a nice-to-have.** If a day slips, the nice-to-have moves to the cut list (bottom), never the must.
- Days already include time for testing; there's no separate "testing day" for features.

---

## Phase 1: Build

### Tue 15 Dec · Safety net
- **Must:** run parser tests on every push (deploy blocked if they fail). Playwright smoke test of the full flow at 320 / 768 / 1440 px in CI. Data-migration test harness.
- **Must:** error screen that never loses work + **Report a problem** button (copies page, browser, device and error for the user to send).
- **Nice:** load KaTeX only when a quiz has maths (faster first load on slow phones).

### Wed 16 Dec · Full prompt builder
- **Must:** every toggle in [PROMPT.md](PROMPT.md): count, difficulty, exam style, explanations, options, notation, language; exclude textbox; choices remembered.
- **Must:** split requests over 25 into "Part 1 of N" prompts. **Open in ChatGPT / Claude** buttons.
- **Nice:** named presets ("ECAT Maths drill").

### Thu 17 Dec · Managing quizzes
- **Must:** **Add to quiz** (join multi-part replies; replace questions that were fixed). Edit quiz: rename, subject, topics.
- **Must:** library search and grouping by subject.
- **Nice:** duplicate a quiz; delete with undo.

### Fri 18 Dec · NUST look
- **Must:** one question per screen, numbered question palette (answered / marked / current), mark for review, previous / next, swipe on phones. Look switcher on the start page (remembered).
- **Must:** time spent per question recorded (all looks).

### Sat 19 Dec · Paper look + branding
- **Must:** Paper look: all questions on one page with a bubble sheet; prints cleanly (questions, then answer key on a separate page).
- **Must:** final logo, favicon set, app icons, social share image, GitHub avatar. **Needs your approval** (see Decisions).

### Sun 20 Dec · Better results
- **Must:** time per question, "slow but right" vs "fast but wrong", subject/topic breakdown, attempt history and score trend per quiz.
- **Nice:** compare with your previous attempt.

### Mon 21 Dec · Mistake bank + spaced review
- **Must:** every wrong answer goes to a mistake bank; **Retest my mistakes** builds a quiz from it.
- **Must:** spaced review: wrong questions come back after 1, 3 and 7 days until answered right; "Due today" on the home page.

### Tue 22 Dec · Your data
- **Must:** Export with a checklist of groups; Import showing only the groups in the file; Merge / Replace; automatic backup before Replace; Reset with typed confirmation. As specified in [DATA.md](DATA.md).
- **Must:** persistent-storage request + gentle backup reminder every 10 attempts.
- **Must:** migration tests: data from today's version survives every later version.

### Wed 23 Dec · Sharing
- **Must:** share links (quiz packed into the link, answers scrambled); opening a link previews the quiz and imports it in one tap. Phone share sheet where available.
- **Must:** share nudge after the 3rd completed test (once, dismissable, no verification).
- **Nice:** QR code for a share link (handy in classrooms).

### Thu 24 Dec · First visit, offline, pages — FEATURE FREEZE
- **Must:** first-visit guide (copy a prompt → paste the sample → 3-question demo → results), skippable, replayable from Help.
- **Must:** light onboarding: exam and subjects (feeds the prompt builder defaults; full onboarding is post-launch).
- **Must:** works offline and installs as an app. Updates show "New version, tap to refresh" and **never touch saved data**.
- **Must:** Help / FAQ, About, Privacy ("everything stays on your device") pages; Settings (theme, text size, sounds, reset).
- **End of day: every feature in [ROADMAP.md](ROADMAP.md) v1 is live. Freeze.**

---

## Phase 2: Polish & feedback

### Fri 25 Dec · Device and quality pass
- Real devices: a low-end Android phone (Chrome), Samsung Internet, iPhone (Safari), Firefox, desktop Chrome/Edge, a tablet.
- Accessibility: keyboard-only run, screen-reader labels, contrast, text size 200%.
- Lighthouse 90+ on performance, accessibility, best practices, SEO. Slow-3G test.

### Sat 26 Dec · Real AI outputs
- Collect replies from ChatGPT, Claude, Gemini, Copilot, DeepSeek and Meta AI (free tiers) across Maths, Physics, Chemistry, Biology, English, in English and Urdu, small and large counts.
- Every reply becomes a parser test; fix every miss. Target: 95%+ of replies import with no major issue.

### Sun 27 Dec · Private beta starts
- 10–20 students try it (your classmates, academy friends). A short in-app feedback link.
- Ready-made starter packs for the home page: ECAT, NUST NET, MDCAT samples.

### Mon 28 Dec · Beta fixes, round 1
- Fix everything from the first 24 hours of beta. Watch where people get stuck in the first-visit guide.

### Tue 29 Dec · Beta fixes, round 2
- Second round of fixes. Copy review: every message, button and empty state in plain words.
- **Nice:** Urdu interface, if beta users ask for it (otherwise post-launch).

### Wed 30 Dec · Launch prep
- Launch posts (WhatsApp, Instagram, Facebook groups, Reddit) and a 30–45 s demo video.
- Social preview checked on WhatsApp / Instagram / X. README and GitHub profile final.
- Custom domain live, if you decide on one.

### Thu 31 Dec · Release candidate
- Code freeze at noon. Full regression on all devices. Tag `v1.0.0`.
- Launch checklist: data-loss test, offline test, share-link test, update-without-data-loss test.

### Fri 1 Jan · Launch 🚀
- Announce. Watch feedback and problem reports all day; fix critical bugs the same day, everything else goes into a post-launch list.

---

## Decisions needed from you

| By | Decision |
|---|---|
| Wed 16 Dec | Exam-style list for the prompt builder (default: General, NUST NET, ECAT, MDCAT, FAST, GIKI, PIEAS). |
| Sat 19 Dec | Logo and colours: approve one of the options I prepare. |
| Tue 22 Dec | Visitor statistics: none, or a privacy-friendly counter with no cookies (e.g. GoatCounter, free). |
| Thu 24 Dec | Where feedback goes: a Google Form, GitHub issues, or an email. |
| Sat 26 Dec | Beta testers: who and how to reach them. |
| Mon 28 Dec | Custom domain (e.g. `mashq.app` / `mashq.pk`): yes or no. You buy it; I set it up. |

## Cut list (if we fall behind, in this order)

1. Urdu interface → post-launch.
2. QR codes for share links.
3. Named prompt presets.
4. Compare-with-previous-attempt on results.
5. Paper look's bubble sheet (keep the printable page).

Nothing on the **Must** lines is cut; if a must slips, the next day's nice-to-haves make room.

## After launch

Urdu interface, full onboarding, more question types (multi-correct, numeric, true/false, error identification), notes and interactive explanations, curated content packs, optional sync.
