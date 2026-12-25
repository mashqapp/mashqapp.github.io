# Prompt builder

The user describes what they want in their own words; Mashq turns it, plus a few toggles, into a strict prompt that any AI (free ones included) can follow. The prompt asks for the plain-text format in [FORMAT.md](FORMAT.md), because it is the least error-prone.

## The menu

**Textbox (main):** *"I want 50 MCQs on complex numbers for ECAT"*

**Exclude textbox:** topics or question kinds to leave out, e.g. *"De Moivre's theorem, questions I already did on modulus"*. AIs forget earlier chats, so this replaces any "avoid repeats" memory.

**Toggles**

| Toggle | Choices | Default |
|---|---|---|
| Number of questions | 10 · 20 · 30 · 50 · custom | 20 |
| Difficulty | Mixed · Easy · Medium · Hard · Exam-level | Mixed |
| Exam style | General · NUST NET · ECAT · MDCAT · FAST · GIKI · PIEAS | General |
| Explanations | Off · One line · Detailed | Off |
| Options per question | 4 · 5 | 4 |
| Maths/science notation | Auto · On · Off | Auto |
| Language | English · Urdu · Both | English |

Every choice is remembered as the user's preference. Named **presets** ("ECAT Maths drill") can be saved and picked later. Full onboarding (pick your exam, subjects and sub-topics once) comes later; the toggles above are the v1 version of it.

**Why explanations default to Off:** fewer tokens means fewer AI mistakes and fewer cut-off replies. The **Copy errors** button on the results page asks the AI to explain only the questions the user got wrong.

## Full mock papers

The **Full mock paper** tab builds a whole paper from an exam blueprint (`src/lib/exams.ts`: NUST NET's 5 streams, ECAT's 5 subject combinations, MDCAT, FAST, GIKI, PIEAS's 4 papers). Each subject is split into parts of at most 25, numbered across the paper (Q1–Q200), and each part asks the AI to start with `Section: {subject}` so the paper imports with its sections. The paper gets the exam's title and time limit. Blueprints were checked on official pages on 26 December 2026; each names its source and date. What the official page doesn’t give (FAST’s and GIKI’s counts and times) is marked `unconfirmed` and labelled on the screen.

## Double-check answers

AI answer keys are sometimes wrong. **Ask AI to double-check answers** (import and start screens) asks the AI to solve every question again and resend only the wrong ones, keeping their numbers. Pasting that reply into **Got corrections back?** on the start screen updates those questions (matched by number, or by text/options if the AI renumbered).

## Splitting large requests

Free AIs often stop around 25–30 questions. Above **25**, the builder makes several prompts ("Part 1 of 2: questions 1–25", "Part 2 of 2: questions 26–50") with the same settings, and Part 2 is told not to repeat Part 1's sub-topics. The user pastes each reply into **Add to quiz**, which joins them into one test.

## Buttons

- **Copy prompt** (always).
- **Open in ChatGPT** / **Open in Claude**: opens a new chat with the prompt filled in, where the site supports a prompt in the link. Other AIs: copy and paste.

## Template

Placeholders in `{braces}`; lines in `[brackets]` appear only when their toggle needs them.

```
Write {count} multiple-choice questions.

Request: {user textbox}
[Do not include: {exclude textbox}]
[Style: match the {exam} entry test: its difficulty, length and the way it phrases questions.]
Difficulty: {difficulty}.
[Language: {language}.]

Rules:
- Exactly {options} options per question, labelled A) to {last letter}).
- Exactly one correct option. Check each answer before writing it.
- No "all of the above" or "none of the above".
- Spread the correct letter across A to {last letter}.
[- Write maths with LaTeX between single dollar signs, e.g. $x^2$. Do not double the backslashes.]

Format: plain text only, inside one code block, nothing before or after it. Use exactly this layout:

Title: {short title}

Q1. {question}
A) {option}
B) {option}
C) {option}
D) {option}
Answer: {letter}
[Explanation: {one line | a short worked explanation}]

(blank line between questions)
```

### Follow-up prompts Mashq also writes

| Prompt | When | Asks the AI to |
|---|---|---|
| Continue | Reply was cut off | Continue from Q{n} in the same format and settings. |
| Fix issues | Importer found problems | Resend only the listed questions, fixed, same format. |
| Explain errors | Results page, **Copy errors** | Explain each wrong answer (the question, the user's choice, the correct one) and why; then add {k} similar practice questions in the same format. |
