# Question format

Mashq takes questions in two formats and detects which one was pasted:

1. **Plain text** (the main one). This is what the prompt builder asks AIs for, because free AIs make far fewer mistakes with it than with JSON.
2. **JSON**: for existing files, power users and Mashq's own exports.

Both turn into the same quiz inside Mashq.

## 1. Plain text

```
Title: Complex Numbers Practice

Q1. What is $i^2$?
A) 1
B) -1
C) i
D) 0
Answer: B

Q2. The conjugate of $3 + 4i$ is:
A) $3 - 4i$
B) $-3 + 4i$
C) $4 + 3i$
D) $-3 - 4i$
Answer: A
Explanation: Change the sign of the imaginary part.
```

### Lines the parser understands

| Line | Accepted forms |
|---|---|
| Title (optional) | `Title: …`, or a first line that is not a question |
| Section (optional) | `Section: …`, `## …` |
| Question start | `Q1.` `Q1:` `Q1)` `1.` `1)` `Question 1:` `**Q1.**` |
| Option | `A)` `A.` `A:` `(A)` `a)` `(a)` `- A)`; letters A–F |
| Answer | `Answer: B`, `Ans: B`, `Correct answer: (b)`, `Answer: B) -1`, `✅ B` |
| Explanation (optional) | `Explanation: …`, `Reason: …`, `Why: …` (may continue onto following lines) |

Anything else is ignored: text before the first question ("Sure! Here are your MCQs…"), text after the last one, code fences, `**bold**` wrappers, blank lines, horizontal rules.

A question's text may run over several lines until its first option.

**Aiken compatible.** This is a lenient superset of Moodle's [Aiken format](https://docs.moodle.org/en/Aiken_format) (`ANSWER: B` is accepted), so question banks teachers already keep in Aiken import as they are, and Mashq can export Aiken for Moodle later.

## 2. JSON

### Minimum

```json
{
  "title": "Complex Numbers Practice",
  "questions": [
    { "q": "What is $i^2$?", "options": ["1", "-1", "i", "0"], "answer": "B" }
  ]
}
```

### Quiz fields

| Field | Meaning |
|---|---|
| `schema` | Format version. `1`; assumed if missing. |
| `id` | Unique ID. Made from the title and content if missing. |
| `title` | Shown on the quiz card and results. If missing: first words of Q1. |
| `subtitle` | Second line, e.g. the chapter. |
| `subject`, `topics[]` | Library grouping and the subject breakdown in results. |
| `level` | `"entry"`, `"boards"`, `"o-level"`, … |
| `exam` | Exam style it was written for: `"nust-net"`, `"ecat"`, `"mdcat"`, … |
| `time_limit` | Seconds for the whole test. If missing: 60 s per question. |
| `source` | `"ai"`, `"academy"`, a book name, … |
| `note` | Free text, shown in the quiz info panel. |
| `sections[]` or `questions[]` | Sections have a `name` and their own `questions[]`. `mcqs[]` is also accepted. |

### Question fields

| Field | Meaning |
|---|---|
| `q` | Question text. `question` also accepted. |
| `options` | Array (`["…", "…"]` → A, B, C…) or object (`{"A": "…", "B": "…"}`). 2 to 6 options. |
| `answer` | Letter. Also accepted: lowercase, `"(B)"`, the option's text, a 0-based index. |
| `explanation` | Optional. `null` is fine. |
| `n` | Original number, kept for references like "Q15 in the paper". |
| `topic`, `difficulty` | Optional tags. `difficulty`: `easy`, `medium`, `hard`. |
| `image` | Optional image URL (diagrams). |
| `type` | `"mcq"` (default). Reserved for later: `"multi"`, `"numeric"`, `"tf"`, `"error"`. |

Unknown fields are kept and ignored (e.g. `total`, `board_key_wrong`), so older files keep working.

## Text formatting (both formats)

- `$…$` LaTeX, inline. `$$…$$` LaTeX on its own line.
- `**bold**`
- `~CH4~` chemical formula (numbers become subscripts).

In **JSON** LaTeX backslashes must be doubled (`\\frac`). In **plain text** they must not; that is one reason plain text is the default.

## Leniency

The importer repairs what it safely can, and reports the rest without blocking the test whenever possible.

**Repaired silently**
- Chatter before or after the questions; code fences.
- JSON: trailing commas, smart quotes, comments, single backslashes before LaTeX commands (`\frac` → `\\frac`).
- Answers like `b`, `(B)`, `B)`, `Option B`, `B. -1`, or the full option text.
- Numbering gaps and restarts (questions are renumbered; the original is kept in `n`).

**Messages**

| Level | When | Effect |
|---|---|---|
| 🔴 Blocks | No question could be read at all. | Nothing imported. Shows what went wrong and **Copy issue for AI**. |
| 🟠 Major (shown at the top) | A question has no answer · the answer is not one of its options · the last question looks cut off · fewer questions than the prompt asked for · fewer than 2 options. | Test still runs. Ungraded questions are marked and left out of the score. |
| ⚪ Minor (folded away) | Duplicate question · duplicate options · options that look like the answer key leaked into the question. | Informational. |

Every message names the question ("Q7: answer is E but there are only 4 options").

**Copy issue for AI** builds a prompt with the problem questions and asks the AI to resend only those, fixed, in the same plain-text format. For a cut-off reply it builds a *"continue from Q38"* prompt instead. The fixed text can be pasted into **Add to quiz**, which replaces the questions it matches.

## Attempts

Saved in the browser per attempt:

```json
{
  "quiz_id": "…", "attempt": 3, "mode": "test",
  "started": "2026-12-14T10:02:11Z", "submitted": "2026-12-14T10:31:40Z",
  "seconds": 1769, "score": 41, "graded": 48, "total": 50,
  "answers": { "1": { "choice": "B", "correct": true, "time_sec": 22 } }
}
```

`graded` excludes questions without a usable answer.
