# Design

How Mashq looks and why. The values live in `src/tokens.css`; change this file and that one together. `src/tokens.test.ts` checks contrast, that both dark copies match, and that no colour is written anywhere else. Name, voice and logo are in [docs/BRAND.md](docs/BRAND.md).

## Context
- **Who:** Pakistani students preparing for entry tests, mostly on mid-range Android phones, often on mobile data, often at night.
- **Job:** paste questions, take a timed test, see what went wrong. The question is always the loudest thing on the screen.
- **Limits:** no server, 320 to 2560 px wide, English and Urdu questions side by side, maths everywhere.

## Aesthetic
- **Idea:** *mashq* is the sheet a calligrapher practises letters on. The app is a student's desk: clean white paper and a few pens.
- **Brand words:** hand-marked, focused, honest, warm, local.
- **Signature: each colour is a pen with one job.** Dark bottle-green ink is what the student writes. Emerald is for things to press. Bright green and red are the marker's pens, and always come with a ✓ or ✗. Yellow is the highlighter. The brand is green, so a chosen answer uses dark ink with a grey wash, never emerald, and can't be mistaken for a right one.
- **Not:** cream-and-serif "study" looks, gradients, glass, mascots, flags, patterns behind text.

## Typography
| Role | Font | Why |
|---|---|---|
| Headings | Alegreya Sans 800 | Drawn from pen strokes, sturdy at small sizes |
| Everything else | Andika 400 and 700 | Made for reading and learning. `I`, `l` and `1` differ, and `0` is plain |
| Urdu | Noto Nastaliq Urdu 400 and 700 | The script Urdu readers expect, with full letter support |
| Pasted text | System monospace | Costs nothing to download |

- Atkinson Hyperlegible was tried first and dropped: its slashed zero reads as ∅ in maths.
- Headings use lining numbers and slightly wider word spaces, because the font's default numbers are uneven.
- Latin fonts add about 63 KB (three files). `font-display: swap`, so text is never hidden.
- Scale (ratio 1.2, in rem so the text-size setting works): `--text-xs` .8, `sm` .9, `md` 1, `lg` 1.2, `xl` 1.44, `2xl` 2.07, `3xl` 2.49. Line height 1.5 for text, 1.2 for headings.

## Color
Written as hex in the code because older phones can't read `oklch()`. OKLCH (lightness, chroma, hue) is given for tuning.

| Token | Light | Dark | Use |
|---|---|---|---|
| `--paper` | #f6faf8 · 98% .005 165 | #0c1612 · 19% .017 168 | Page |
| `--card` | #ffffff · 100% 0 0 | #14211b · 23% .022 164 | Cards, inputs |
| `--line` | #d3e1da · 90% .018 165 | #283c33 · 34% .030 165 | Card edges, dividers |
| `--edge` | #6f877c · 60% .032 166 | #6b8579 · 59% .035 165 | Edges of inputs |
| `--ink` | #0f3d2f · 32% .055 169 | #eaf4ef · 96% .012 165 | Bottle green: text, logo tile, a chosen answer |
| `--on-ink` | #ffffff · 100% 0 0 | #0c1612 · 19% .017 168 | The logo's tick, a chosen letter |
| `--ink-soft` | #e6ecea · 94% .007 174 | #2a3a33 · 33% .024 166 | Chosen answer background |
| `--muted` | #4c675c · 49% .037 168 | #a2b9ae · 77% .030 165 | Secondary text |
| `--accent` | #16805a · 53% .109 163 | #4fc98a · 75% .143 157 | Emerald: buttons, links, the ق |
| `--accent-ink` | #ffffff · 100% 0 0 | #0c1612 · 19% .017 168 | Text on emerald |
| `--accent-soft` | #e3f3ea · 95% .021 161 | #1a3a2a · 32% .048 160 | Selected setting, calm boxes |
| `--tint` | #eff8f3 · 97% .012 162 | #1a2b23 · 27% .027 164 | Option under the pointer |
| `--good` | #14703f · 48% .113 154 | #72d79b · 80% .129 156 | Right answers only |
| `--good-ink` | #ffffff · 100% 0 0 | #0c1612 · 19% .017 168 | Text on right-answer green |
| `--good-soft` | #dcf2e4 · 94% .030 158 | #173d28 · 33% .058 157 | Right background |
| `--bad` | #b3261e · 50% .178 29 | #f4938b · 76% .119 25 | Wrong answers, deleting |
| `--bad-ink` | #ffffff · 100% 0 0 | #2c0d0a · 21% .052 28 | Text on red |
| `--bad-soft` | #fbe5e3 · 94% .024 24 | #3e2021 · 28% .047 18 | Wrong background |
| `--warn` | #835400 · 49% .104 72 | #f2c14e · 83% .141 85 | Warnings, marked for later |
| `--warn-soft` | #fdf1c9 · 96% .053 93 | #3a2f12 · 31% .047 89 | Warning background |

`--focus` equals `--accent`. `--scrim` and `--float` are for dialogs and messages.

## Spacing, radius, shadow
- **Spacing:** 2, 4, 8, 12, 16, 24, 32, 48 px (`--s-05` to `--s-7`). Nothing in between.
- **Corners:** 12 px for cards and dialogs, 8 px for everything inside them, and a full round for tags, tabs and the timer. No others.
- **Shadow:** only on things that float (dialogs, messages). Cards have an edge instead.

## Layout
- One column, up to 760 px (820 to 900 px on very wide screens), so a line of a question stays readable. Two columns of options only when there is room.
- Space around a group is larger than the space inside it.
- Tap targets: 44 px or more, main actions 48 px.

## Components and states
- **Buttons:** one emerald button per card at most. Others are outlined or plain text. Red only for deleting.
- **Options:** edge, letter and background change together when chosen. After marking, the right option carries a ✓ and a wrong choice a ✗, never colour alone.
- **Inputs:** card background, `--edge` border (3:1 or more), label always visible above.
- **Charts:** one series, drawn in `--ink` on a `--line` track, so green and red keep meaning right and wrong. Every value is also written as text. No legend, no second axis.
- **Every control** has hover, keyboard focus (visible ring), pressed and disabled states.
- **Empty, error and loading** screens say what happened and what to do next.

## Motion
- 120 ms for touch feedback, 200 ms for things that move, `cubic-bezier(.23, 1, .32, 1)`. Nothing moves during a test except the timer and progress.
- "Reduce motion" on the device turns movement off.

## Iconography
- 24 px grid, 2 px line, round ends, `currentColor`, drawn inline in `src/ui.tsx`.
- No emoji as icons: they look different on every phone and ignore the theme.
- An icon without a word beside it needs a label for screen readers.

## Imagery
None for now. Empty-screen drawings (later) use ink lines and at most one pen colour.

## Dark mode
The same desk at night: green-black paper, not pure black, and lighter pens. Cards are lighter than the page. Text on green and red fills is dark, because white on those lighter fills can't be read.

## Accessibility
Text needs 4.5:1 and input edges 3:1, in both modes. Measured:

| Pair | Light | Dark |
|---|---|---|
| ink on paper | 11.5 | 16.4 |
| muted on paper | 5.8 | 8.8 |
| accent on paper | 4.6 | 8.8 |
| text on an emerald button | 4.9 | 8.8 |
| chosen letter | 12.1 | 16.4 |
| good on good-soft | 5.2 | 6.8 |
| bad on bad-soft | 5.4 | 6.5 |
| warn on warn-soft | 5.7 | 7.8 |
| input edge on card | 3.8 | 4.1 |

## Tokens
Use a token for every colour, size, space and corner. If none fits, question the design first, then add one here and in `src/tokens.css`. Skins override tokens inside their own folder and never edit these.

## Site themes
A theme changes colours, background, borders, corners and the heading font on every page. Layouts and menus stay the same, green and red keep meaning only right and wrong, and the logo stays green. Each has light and dark. They live in `src/themes/<id>/`, under `[data-look='<id>']` on `<html>`.
- **Mashq green (default):** everything above. Its values are in `src/tokens.css`.
- **Notebook:** dotted paper and Caveat headings, purple for things to press. Text outside a test stays in Andika: handwriting is hard to read in tables.
- **Minimal:** black on white, larger text, thin lines instead of cards.

## Landing page
`/` is plain HTML with one small script. The headline shows without waiting for a script or saved data, and nothing animates. "Continue your test" appears only when a test is under way.

## Skins (test looks)
A skin changes only the test page. Each one lives in `src/skins/<id>/`; the only colours are in its `tokens.css`, and the tests check their contrast.
- **Same as the site (default):** all questions on one page in the site theme. In Notebook it is the owner's original quiz page: Caveat title with a highlighter line, Patrick Hand text, round letters, dashed dividers, purple for a chosen answer.
- **NUST-like:** matches SailToNUST's public simulator as closely as we can (user, 26 December 2026): square blue frame, photograph panel, typewriter text in plain boxes, `HH : MM : SS` clock, number and filter lists, eight glossy buttons in the same order, red line underneath. The buttons and icons are drawn for Mashq, not copied. Light only, so it stays light in dark mode. No logo or university name. Its own extra colours start with `--nust-`. On phones the photograph is hidden and the buttons make two rows.
- **Paper:** a white booklet and an answer sheet on a grey desk, in the device's own serif font, printed in black. The only colour is the pen's blue-black ink. Light only, so it stays light in dark mode. From 900 px the answer sheet stands beside the questions and keeps the one being read in view; below that, bubbles sit under each question. Ink is solid and slightly uneven, and its shape comes from the question number, so it never changes. While a bubble is held, the pen spirals outwards for 0.4 seconds; with reduced motion the ring thickens instead.
- **Jump buttons** have their own strip at the bottom, or sit beside the column from 1100 px. They never cover an option.

## Slop audit
Checked 21 December 2026, phone and desktop, light and dark.

| Looked for | Result |
|---|---|
| System font as the main face | Replaced |
| Coloured stripe down the side of a box | Removed from explanations |
| Border and shadow on the same card | Shadow removed |
| See-through blurred header | Now solid |
| Emoji as icons | Replaced on the import page |
| Many corner sizes (six) | Two, plus full round |
| Emerald for "chosen" | Dark ink instead |
| Placeholder logo | Replaced by the owner's choice |

## Sound and celebration
- Five short sounds (tap, right, wrong, submit, finish), made in the browser from plain tones. **Off by default.** In Test mode every answer makes the same tap, so a sound never gives an answer away.
- On phones, Practice gives one short buzz for right and two for wrong. It can be turned off.
- 80% or more, or a new best, gets one line and a pen stroke under it, on the result just handed in and never again. Not for fewer than 5 questions. No confetti.

## Changelog
- **26 December 2026, last:** site themes, landing page, Paper, sounds and celebration added, each with its own section above.
- **26 December 2026, later:** NUST-like redrawn to match the simulator. This skin alone may use gradients and its own colours.
- **26 December 2026:** skins added, with their own section above.
- **24 December 2026:** charts added (bars, attempt line, 7-day columns). Rule under Components.
- **21 December 2026, new logo:** thicker tick, rounder tile, wordmark in General Sans and Vazirmatn as outlines. Colours, fonts and layout did not change.
- **21 December 2026, final:** the owner chose the green logo and shades. Blue became bottle green and emerald, chosen answers dark ink, and right and wrong got ✓ and ✗.
- **21 December 2026:** first version, in blue. Tokens, fonts and rules above. No behaviour changed.
