# Mashq

**Turn any AI's questions into a real test.**

Ask ChatGPT, Claude, Gemini or any AI for MCQs, paste them into Mashq, and take them as a proper timed test: tap to answer, instant score, saved progress, and a one-tap way to send your mistakes back to the AI for explanations.

Free, no sign-up, works offline, on any screen.

🌐 **https://mashqapp.github.io** (the app itself is at [/mcqs/](https://mashqapp.github.io/mcqs/))

## How it works

1. **Build a prompt.** Describe what you want ("50 MCQs on complex numbers for ECAT"), pick a few options, copy the prompt.
2. **Ask any AI.** Paste the prompt into your AI and copy its reply.
3. **Paste into Mashq.** It reads the questions, fixes small mistakes and warns you about real ones.
4. **Take the test.** Timer, progress, review flags, in the look you like.
5. **Learn from mistakes.** See your score, then copy your wrong answers back to the AI for explanations.

Your quizzes and results stay in your browser. Export a backup any time.

## Docs

- [Question format](docs/FORMAT.md): plain text and JSON
- [Prompt builder](docs/PROMPT.md)
- [Data, export and import](docs/DATA.md)
- [Roadmap](docs/ROADMAP.md) · [Launch plan](docs/PLAN.md)

## Pages

- `index.html` → `/`, the landing page. It passes old `/#/…` links on to the app.
- `mcqs/index.html` → `/mcqs/`, the app.
- `help/`, `about/`, `privacy/`, `terms/`, `licences/`, `calculators/…/`: public pages. Their text is in `src/site/pages.ts` and is written into the HTML at build time.
- `head.html` is the shared `<head>`; `vite.config.ts` puts it in every page.

## Develop

```
npm install
npm run dev
```

`npm test` runs the unit tests and `npm run test:e2e` the browser tests. Every push to `main` builds and deploys to GitHub Pages.

## Licence

© 2026 Mashq, all rights reserved. See [LICENSE.md](LICENSE.md). Fonts and libraries keep [their own licences](https://mashqapp.github.io/licences/).
