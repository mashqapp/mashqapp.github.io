# Data, export and import

Mashq has no server. Everything is stored in the user's browser (IndexedDB, via Dexie), so it stays on that device until the user exports it. The screen is **Settings → Your data** (`#/data`, `src/pages/Data.tsx`); the logic is in `src/lib/dataFile.ts`.

## What is stored

Three Dexie stores: `quizzes`, `attempts` and `kv` (key/value). Export groups map onto them like this:

| Group (file key) | Shown as | Comes from |
|---|---|---|
| `quizzes` | Quizzes | every row of `quizzes` |
| `records` | Results | `attempts` with status `done` |
| `progress` | Unfinished tests | `attempts` with status `active` |
| `preferences` | Choices | every `kv` key not listed below (prompt builder, timer, marking, `dailyGoal`, `aggregate` marks…) |
| `settings` | Settings | `kv` keys `appearance` (`theme` = system/light/dark, `size`, `look` = site theme, `skin` = test look) and `nudges` (reminder state, last backup date). Files from before `look` get the default theme |

Private `kv` keys are never exported or imported: `backup:<time>` (automatic copies) and `aside:<group>` (unknown groups kept from a newer file).

**The mistake bank and review schedule are not stored.** They are replayed from finished attempts (`src/lib/mistakes.ts`), so a backup needs only `quizzes` and `records` to bring them back exactly. Retests are ordinary rows in `quizzes`, with an id starting `retest-` and each question's original in `extra.mashq_from`. They are hidden from the quiz list but are in backups, and in the Quizzes count of the checklist. The choices on the mistakes page are the `kv` key `mistakes`.

An unfinished attempt may carry `current` (the question on screen) and `booked_sec` (how far the clock has been shared out between questions). Both are optional, so older files and rows need no change.

A Paper test carries `paper: true`, set when it starts. The engine then refuses to change an answer, and the test always opens in the Paper look, whatever is chosen in Settings. It is optional too.

Two more `kv` keys under Choices: `feel` (sound, vibration) and `paperRule` (Paper's rule has been explained).

Presets will join these groups when they are built, with their own group key.

## Export

The checklist shows each group with its count. Empty groups are greyed out; the rest are ticked. **Save backup file** downloads `mashq-backup-YYYY-MM-DD.json`:

```json
{
  "mashq_export": 1,
  "exported": "2026-12-22T10:40:00.000Z",
  "app_version": "0.1.0",
  "groups": {
    "quizzes": [ … ],
    "records": [ … ],
    "settings": [ { "key": "appearance", "value": { … } } ]
  }
}
```

Only ticked groups are written. Groups kept aside from a newer version are always written back out, so they survive a round trip. An export of every group records the date as "Last backup" in Settings.

## Import

1. **Read and check the whole file first** (`readExportText`). Nothing is written yet. The file is refused, with a plain message, if it is not JSON, is a questions file (the user is offered "Open the questions" instead), is not a Mashq backup, is empty, or has **any** damaged item (the message names the group and the item). Repeated ids are damage. A question with too few or many options is **not** damage: a cut-off AI reply is saved that way, and Mashq must always read its own backups. Safe repairs are made: a missing question count, type or date is filled in; unknown fields are kept; an attempt filed under the wrong group is moved by its status.
2. **Review.** Only the groups the file contains are shown, with counts. Each has **Add to mine** (merge, the default) or **Replace mine**. Restoring an automatic copy defaults to Replace.
3. **Plan** (`planImport`) per group, shown as "added, updated, kept, removed":
   - **Merge, quizzes:** new ids are added; for the same id the newer `updated` wins.
   - **Merge, results and unfinished tests:** for the same id the more complete attempt wins (finished > submitted time > time spent > answers given). A finished attempt is never overwritten by an unfinished copy.
   - **Merge, choices and settings:** the file's value wins; identical values count as kept.
   - **Replace:** device items in that group that are not in the file are deleted, then the file's items are written.
   Merging the same file twice adds nothing the second time.
4. **Write in one transaction** (`applyImport`) over all three stores: the automatic copy, deletes, writes, groups kept aside and pruning of expired copies. If anything fails, nothing changes.
5. If settings were imported, the theme and text size are applied at once and the localStorage mirror `mashq.appearance` is rewritten (it wins on page load).

**Old files import forever.** `upgradeFile` holds one branch per export version; version 1 is today's. A file from a newer version is read as far as it can be: known groups are imported, unknown groups are kept aside in `kv` (`aside:<group>`), reported, and exported again later.

## Automatic copies

Before a **Replace**, Mashq saves what it is about to change in `kv` as `backup:<time>` (in the same transaction). Copies are kept **7 days**, listed under "Automatic copies" with **Put back** (imports the copy, Replace by default) and **Save as file**. Expired copies are pruned during the next import.

## Reset

"Delete everything…" opens a dialog that offers **Save a backup first** and needs the word **DELETE** typed (any case). It clears the three stores (quizzes, results, settings and automatic copies) and resets the appearance. It never deletes or recreates the database.

## Reminders

- **Backup reminder** (Home): after every 10 finished tests since the last dismissal or backup. "Back up now" opens Your data; "Not now" waits another 10. State: `kv nudges.backupAt`.
- **Share nudge** (Result page): once, after the 3rd finished test. Marked as shown when it appears. State: `kv nudges.shareShown`. No verification.

## Share links

The **Share** button on a quiz (`src/pages/ShareDialog.tsx`, logic in `src/lib/share.ts`):

- The link is `<site>/mcqs/#/s/<payload>` (older links have no `/mcqs`; the landing page passes them on), where the payload is lz-string `compressToEncodedURIComponent` of a compact JSON: `{v, t, st, s, tp, l, e, tl, m, q:[[question, options, scrambled answer, explanation?, topic?, section?, difficulty?]]}`. Notes, images, ids and extra fields are never sent.
- **Answers are scrambled** per question so they can't be read at a glance. The dialog says honestly that a determined person could still find them.
- **Length:** links up to 8,000 characters are offered (share sheet or Copy link). A QR code (error level L) is shown only up to 1,000 characters, about 10–15 questions. Longer quizzes are sent as a file: a one-quiz export without the note, `<title>.mashq.json`, which the friend opens through Your data. Measured: 10 questions ≈ 700 characters, 30 ≈ 1,500, 30 with explanations ≈ 2,300, 100 ≈ 3,400 (real questions compress less well).
- **Preview before saving** (`src/pages/Shared.tsx`): title, details, the first 3 questions and a note that the quiz came from someone else. **Save and open** adds it once (id from its content); opening the same link again offers "Open it".
- **Untrusted content:** `decodeShare` never throws. It refuses input over 200 KB, over 500 questions or with a broken structure; strips control and bidi characters; caps text lengths; needs 2–6 options and a valid answer (the share dialog offers a file when a quiz would fail these checks); rebuilds the quiz from known fields only; and the text is rendered by the same safe renderer as every quiz (no HTML).

## Safety

**Updates never lose data.** Only the user's own **Reset** deletes local data. In code:
- The database is never deleted or recreated. Each schema change adds a new Dexie version whose `upgrade()` converts old records in place; old versions stay declared.
- The service worker only caches app files; it never touches IndexedDB or localStorage.
- Every record keeps unknown fields, so data written by a newer version survives an older tab.
- Old export files stay importable forever.
- Imports are checked in full before anything is written, and written in one transaction.
- Browsers can clear site data when storage runs low. Mashq asks the browser for persistent storage and reminds the user to save a backup every 10 finished tests.

## Tests

- `src/lib/dataFile.test.ts`: export → reset → import gives identical data; merging twice adds nothing; a damaged file changes nothing; a v1 file reads forever; unknown groups survive; automatic copies restore and expire; a failure part-way leaves no change.
- `src/lib/share.test.ts`: round trip, scrambling, nothing private sent, link lengths, hostile inputs.
- `tests/e2e/data.spec.ts` at 320, 768 and 1440 px: the same flows in a real browser, plus a hostile share link and both reminders.
