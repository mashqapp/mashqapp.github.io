# Brand

Look, colours and type are in [DESIGN.md](../DESIGN.md). This file covers the name, the voice and the logo.

## In one line
Mashq turns questions from any AI into a proper timed test, free, on your own phone.

## Name
- **Mashq** in English, **مشق** in Urdu. It means practice, and also the sheet a calligrapher practises letters on.
- One capital: Mashq. Not MASHQ, mashq or MashQ. The *a* is short, like the *u* in "cup".
- Side by side, English is on the left and Urdu on the right. In Urdu text use مشق only.
- Not "the Mashq app" in the interface. Just Mashq, and only when the sentence needs it.

## Words that guide us
Hand-marked, focused, honest, warm, local.

## Tagline
**Roz ki mashq, pakki tayyari** (daily practice, solid preparation). Chosen by the owner on 21 December 2026.

- Written exactly like that: Roman Urdu, one capital, no full stop. It stays in Roman Urdu when the interface is English.
- Shown at the foot of the home page, in the page description and in the app's install details.

## Voice
Like a senior who already passed the test: plain, kind, straight to the point.

| Do | Don't |
|---|---|
| "3 of 8 right. Copy your mistakes for AI." | "Oops! Better luck next time!" |
| "No answer given. This question won't be scored." | "Error: null answer key" |
| Say what happened, then what to do | Blame the student |
| "aap" in Urdu and Roman Urdu | "tu" or "tum" |
| Short, everyday words | Exam-coaching hype, "guaranteed marks" |

- Never shame a low score, a missed day or a skipped question.
- Never promise results.
- No em dashes (a few older messages still have them; they go in the copy review), at most one exclamation mark on a screen, no emoji in the interface.

## Local, without clichés
Local comes from the Urdu script, the Roman Urdu line and knowing the exams. Not from flags, crescents or truck art. The brand is green and white, used as bottle green and emerald, never as a flag motif.

## Other people's names
Exam looks are "NUST NET-style", "ECAT-style" and so on. No university logos or crests, and never a hint that Mashq is approved by them.

## Logo
Chosen by the owner on 21 December 2026: a **thick tick in a rounded tile**, with the wordmark **Mashق** ("Mash" in General Sans Bold, then a ق in Vazirmatn Black). The brand kit is not in this repo: it is on the owner's computer in `E:\Claude\Personal\Data\Branding\Mashq`. The full rules are in `Brand Spec.md` and `Mashq Brand Kit.pdf`, and every version is in `Logo\`. Don't use the first logo (thin ink tick, Nastaliq ق).

| | On light | On dark |
|---|---|---|
| Tile and "Mash" | bottle green #0f3d2f | soft white #eaf4ef |
| Tick | white #ffffff | #0c1612 |
| ق | emerald #16805a | mint #4fc98a |

- **In plain text it is always "Mashq"**: page titles, links, labels for screen readers, app stores. Never type "Mashق" in a sentence.
- Clear space on every side: a quarter of the tile. Smallest size: tile 16 px, tile with word 24 px high.
- On white, the page colour or the dark page only. On mid-grey it fades.
- Don't stretch, tilt, outline, recolour or add shadow. The bowl of the ق hangs below the line; never crop it.

| File | For |
|---|---|
| `src/logoPaths.ts` | The outlines, used by the three below |
| `src/logo.tsx` | Header. Green in every theme: its colours are the `--logo` tokens |
| `vite.config.ts` | Landing page |
| `src/lib/scoreCard.ts` | Score picture |
| `public/favicon.svg` | Browser tab, follows the device's light or dark |
| `public/icon-192.png`, `icon-512.png` | Installed app |
| `public/icon-maskable-512.png` | Android: the tick stays inside every icon shape |
| `public/apple-touch-icon.png` | iPhone home screen |
| `public/link-preview.png` | Picture shown when the link is shared (WhatsApp, Facebook, X) |

`Source\build-icons.mjs` in the brand kit makes the icons in `public/`; the link preview is a copy of `Website\Link Preview 1200x630.png`. Illustrator writes the computer owner's name into `.ai` and `.eps` files: remove it before sharing them.

## Fonts and licences
General Sans (logo and brand headlines) has its own licence from Fontshare. Only outlines of it are used on the site, and its font files must not go in this public repo.

The rest are free under the SIL Open Font License: Alegreya Sans, Andika, Noto Nastaliq Urdu (used in the app); Vazirmatn (the ق in the logo); Lalezar, Lexend, Reem Kufi (logo options only).
