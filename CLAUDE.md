# Mashq

Static site (GitHub Pages, account `mashqapp`, repo `mashqapp.github.io`): paste AI-written MCQs, take them as a timed test, keep records in the browser. Read `docs/` before changing behaviour; keep docs and code in step.

## Product rules (user, 2026-12-14)
- **User-friendly above all.** Do what is best for users and the long term, not just what was literally asked. Keep asking the user questions as the work progresses.
- **Responsive on every screen** (phone, tablet, desktop, very wide). Check before calling UI done.
- **Lenient with AI output.** Repair what is safe, warn on major issues, block only when nothing can be read. Every problem gets a **Copy issue for AI** button.
- **Fewer tokens for the AI = fewer mistakes.** Plain-text format by default; explanations off by default.
- **No server.** Everything runs and is stored in the browser. Export/import lets the user pick groups; import shows only groups the file has.
- **Updates never lose user data (user, 2026-12-14).** Local data is deleted only when the user resets it themselves. Never delete or recreate the database on upgrade; every schema change is a Dexie version with an in-place `upgrade()` that keeps old data; never clear storage from the service worker; read old export files forever.
- **Ready-made tests (user, 2026-12-22):** `library/<Collection>/<Subject>/` is public, on the site and in this repo. The user's own MCQs go in `library/Mashq Tests/`. **Copyrighted MCQs (books, academies) never enter this repo**, not even their names: they stay on the user's computer and are pasted into Mashq.
- First-visit guide; share nudge after the 3rd test, no verification.
- Preferences, subjects, sub-topics and presets are saved. Full onboarding comes later.

## Design
- For any UI work, use the project skill **frontend-design-deslop** (`.claude/skills/`) and follow `DESIGN.md` once it exists. No generic AI look.
- **Site themes (user, 2026-12-26):** the whole site has a theme, each in light and dark: **Mashq green** (default), **Notebook** (the original quiz page, `Start Quiz.bat` / `quiz.mjs`) and **Minimal**. They live in `src/themes/`.
- **Test looks (skins):** only the test page. **Same as the site** (default), **NUST-like**, and **Paper (OMR)**: printed paper marked with a pen by pressing and holding, no erasing, no double marking, solid filled circles. More later.
- **Addresses (user, 2026-12-26):** the landing page is `/`, the app is `/mcqs/`. Old links to `/#/…` must keep working forever.
- Exam looks are "NUST NET-style", "VU-style", etc.: no university logos, no implied affiliation. Exam rules must be checked against official sources.

## Stack
Preact + Vite + TypeScript. Planned: KaTeX, Dexie, jsonrepair, lz-string, vite-plugin-pwa, Playwright for viewport screenshots. Push to `main` deploys via `.github/workflows/deploy.yml`.

## Related
The original local quiz tool is `E:\Claude\Personal\Study\Entry Test\System\Tools\quiz.mjs`; its `Questions.json` files must keep importing.
