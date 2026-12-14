# Roadmap

## Vision

Start with MCQ practice for Pakistani entry tests. Grow into a place where any student can understand, learn and practise any subject, including practical and interactive learning.

## Status (2026-12-14)

Built, not yet deployed: lenient importer (plain text, Aiken, JSON, answer keys, LaTeX backslash repair) with 18 tests, import review with problems and **Copy issue for AI**, start page (Test / Practice, timer choices, shuffle), Default test look (saved as you go, survives reloads, auto-submit at 0:00, mark for review), results with **Copy mistakes for AI**, starter prompt (request, count, explanations), library, light and dark themes. Checked at 320, 375, 768, 1440 and 2560 px wide.

Next: full prompt builder, first-visit guide, NUST look, export/import, share links, share nudge, PWA.

## v1

**Getting questions in**
- Prompt builder: request textbox, exclude textbox, toggles, split large requests, Copy prompt, Open in ChatGPT / Claude.
- Import: plain text (default) and JSON, auto-detected, lenient, with messages and **Copy issue for AI**.
- **Add to quiz**: join multi-part replies, replace fixed questions.

**Taking a test**
- Looks: **Default** (as in the current quiz tool) and **NUST style** (question palette, mark for review, one question per screen).
- Modes: **Test** (answers hidden until submit) and **Practice** (instant right/wrong + explanation).
- Timer: whole-test or per-question; pause and resume; shuffle questions and options.

**After a test**
- Score, time per question, slow vs wrong, subject/topic breakdown.
- **Copy errors** prompt for the AI.
- History per quiz and score trend.

**Everywhere**
- First-visit guide (copy prompt → paste a sample → 3-question demo → results).
- Share links (quiz compressed into the link, answers scrambled).
- Share nudge after the 3rd completed test (once, no verification).
- Export / import with a checklist of groups (see [DATA.md](DATA.md)).
- Preferences and named presets remembered.
- Works offline (PWA), installable.
- Responsive: phone, tablet, desktop, very wide screens; checked at fixed widths before every release.

## v2

- Paper look (printable, bubble sheet).
- Mistake bank and "retest my mistakes".
- Spaced review (wrong questions return after 1, 3, 7 days).
- Onboarding: pick exam, subjects and sub-topics once.
- Urdu interface.

## Later

- More question types: multi-correct, numeric, true/false, error identification, match the columns.
- Notes and interactive explanations linked to questions.
- Curated content packs in the repo, open to contributions.
- Optional sync (GitHub Gist, or an account service) and a custom domain.
- Aiken export for Moodle.

## Planned libraries

| Need | Library |
|---|---|
| UI | Preact + Vite + TypeScript |
| Maths | KaTeX |
| Storage | Dexie (IndexedDB) |
| Lenient JSON | jsonrepair |
| Share links | lz-string |
| Offline / install | vite-plugin-pwa |
| Responsive checks | Playwright screenshots at fixed widths |
