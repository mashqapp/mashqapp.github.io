# Data, export and import

Mashq has no server. Everything is stored in the user's browser (IndexedDB), so it stays on that device until the user exports it.

## What is stored

| Group | Contains |
|---|---|
| Quizzes | Imported quizzes (questions, answers, tags). |
| Records | Attempts and scores. |
| Progress | Unfinished attempts, the mistake bank, review schedule (later). |
| Preferences | Subjects, sub-topics, prompt builder choices, look (Default / NUST / Paper), mode, timer rules. |
| Presets | Saved prompt-builder presets and exam styles. |
| Settings | Theme, text size, sounds, first-visit guide done, share-nudge state. |

## Export

**Export** opens a checklist of the groups above, each with a count ("Records · 37 attempts"). All are ticked by default. The user unticks what they don't want and saves one `.json` file:

```json
{
  "mashq_export": 1,
  "exported": "2026-12-14T10:40:00Z",
  "app_version": "0.1.0",
  "groups": {
    "quizzes": [ … ],
    "records": [ … ]
  }
}
```

Only ticked groups are written.

## Import

**Import** reads the file and shows the same checklist, but **only for groups the file contains**, with their counts. For each ticked group the user picks:

- **Merge** (default): add what is new; for the same item, keep the newer one.
- **Replace**: delete this group on this device first, then load the file's.

Unknown groups from a newer Mashq version are kept aside and reported, never silently dropped. A file from an older version is upgraded on import.

## Safety

**Updates never lose data.** Only the user's own **Reset** deletes local data. In code:
- The database is never deleted or recreated. Each schema change adds a new Dexie version whose `upgrade()` converts old records in place; old versions stay declared.
- The service worker only caches app files; it never touches IndexedDB or localStorage.
- Every record keeps unknown fields, so data written by a newer version survives an older tab.
- Old export files stay importable forever.
- Reset is in Settings, needs a typed confirmation, and offers an export first.

- Before a **Replace**, Mashq saves an automatic backup of what it is about to delete, available under Import for 7 days.
- Browsers can clear site data when storage runs low. Mashq asks the browser for persistent storage, and gently reminds the user to export a backup after every 10 attempts (once, dismissable).
