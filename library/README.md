# Ready-made tests

Every test here is **public**: it is shown on the site under "Ready-made tests" and can be read in this repo.

- Layout: `library/<Collection>/<Subject>/<NN Title>.json` (or `.txt`). Both formats are in [docs/FORMAT.md](../docs/FORMAT.md).
- To add a test, put the file in place and push. The build reads every file and **stops if one has a problem** (missing answer, two options the same and so on).
- Only add questions we wrote or may publish. Questions from books and academies are copyrighted: keep those files outside this repo and paste them into Mashq yourself, so they stay in your own browser.
- `.gitignore` lets in only `Mashq Tests`. A new public collection needs its own line there.
