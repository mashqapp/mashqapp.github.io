# Updates

A running log of the work: what changed, what was tested, what failed. Newest first. What to do next is in [MASTER-PROMPT.md](MASTER-PROMPT.md).

---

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
