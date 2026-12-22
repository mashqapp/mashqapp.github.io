// Your data: save a backup, restore one (Merge or Replace per group), automatic copies, and Reset.
// All rules live in src/lib/dataFile.ts; this screen only asks and shows.
import { useEffect, useRef, useState } from 'preact/hooks';
import { adoptStoredAppearance } from '../lib/appearance';
import {
  applyImport,
  buildExport,
  clearEverything,
  countGroups,
  downloadFile,
  exportFileName,
  GROUPS,
  listBackups,
  readExportText,
  readSnapshot,
  type Backup,
  type Group,
  type ImportPlan,
  type Mode,
  type ReadOk,
} from '../lib/dataFile';
import { markExported } from '../lib/nudges';
import { clearPending, setPending } from '../lib/pending';
import { APP_VERSION } from '../lib/report';
import { t } from '../strings';
import { Dialog, fmtDate, go, Header, toast } from '../ui';

const MAX_FILE = 50 * 1024 * 1024;
const groupNames = (gs: Group[]) => gs.map(g => t.data.groups[g]).join(', ');

type ImportState =
  | { step: 'idle' }
  | { step: 'error'; message: string; questions?: string }
  | { step: 'review'; file: ReadOk; ticked: Set<Group>; modes: Partial<Record<Group, Mode>>; from: 'file' | 'backup' }
  | { step: 'done'; plan: ImportPlan; newer: boolean };

async function saveBackup(groups: Group[]) {
  const now = new Date();
  const file = buildExport(await readSnapshot(), groups, now.toISOString(), APP_VERSION);
  downloadFile(exportFileName(now), JSON.stringify(file, null, 1));
  if (groups.length === GROUPS.length) await markExported(now.toISOString());
  toast(t.data.exported);
}

export function Data() {
  const [counts, setCounts] = useState<Record<Group, number> | null>(null);
  const [ticked, setTicked] = useState<Set<Group>>(new Set(GROUPS));
  const [imp, setImp] = useState<ImportState>({ step: 'idle' });
  const [backups, setBackups] = useState<Backup[]>([]);
  const [resetOpen, setResetOpen] = useState(false);
  const [word, setWord] = useState('');
  const [busy, setBusy] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const refresh = async () => {
    setCounts(countGroups(await readSnapshot()));
    setBackups(await listBackups());
  };
  useEffect(() => {
    refresh();
  }, []);

  const exportGroups = GROUPS.filter(g => ticked.has(g) && (counts?.[g] ?? 0) > 0);

  const review = (file: ReadOk, from: 'file' | 'backup') => {
    const present = GROUPS.filter(g => file.groups[g]);
    const mode: Mode = from === 'backup' ? 'replace' : 'merge';
    setImp({ step: 'review', file, ticked: new Set(present), modes: Object.fromEntries(present.map(g => [g, mode])), from });
  };

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    if (f.size > MAX_FILE) return setImp({ step: 'error', message: t.data.errors.tooBig });
    const text = await f.text();
    const r = readExportText(text);
    if (r.kind === 'ok') return review(r, 'file');
    const e = t.data.errors;
    const message =
      r.kind === 'damaged' ? e.damaged(t.data.groups[r.group as Group] ?? r.group, r.index, r.field) : r.kind === 'questions' ? e.questions : e[r.kind];
    setImp({ step: 'error', message, ...(r.kind === 'questions' ? { questions: text } : {}) });
  };

  const bringIn = async () => {
    if (imp.step !== 'review' || busy) return;
    const choices = Object.fromEntries([...imp.ticked].map(g => [g, imp.modes[g] ?? 'merge'])) as Partial<Record<Group, Mode>>;
    setBusy(true);
    try {
      const plan = await applyImport(imp.file, choices, APP_VERSION);
      // The appearance mirror wins on load, so it must follow what was imported.
      if (imp.ticked.has('settings')) await adoptStoredAppearance();
      setImp({ step: 'done', plan, newer: imp.file.newer });
      toast(t.data.imported);
    } catch {
      setImp({ step: 'error', message: t.data.errors.failed });
    } finally {
      setBusy(false);
      refresh();
    }
  };

  const reset = async () => {
    if (word.trim().toUpperCase() !== t.data.resetWord || busy) return;
    setBusy(true);
    try {
      await clearEverything();
      clearPending();
      await adoptStoredAppearance();
      setResetOpen(false);
      setWord('');
      toast(t.data.resetDone);
      await refresh();
    } finally {
      setBusy(false);
    }
  };

  if (!counts) return <Header />;

  return (
    <>
      <Header />
      <main class="page narrow">
        <a class="back" href="#/settings">
          {t.data.back}
        </a>
        <h1>{t.data.title}</h1>
        <p class="muted">{t.data.intro}</p>

        <section class="card">
          <h2>{t.data.exportTitle}</h2>
          <p class="muted small">{t.data.exportHelp}</p>
          <ul class="data-groups">
            {GROUPS.map(g => (
              <li key={g}>
                <label class="check data-check">
                  <input
                    type="checkbox"
                    checked={ticked.has(g) && counts[g] > 0}
                    disabled={counts[g] === 0}
                    onChange={e => {
                      const next = new Set(ticked);
                      (e.target as HTMLInputElement).checked ? next.add(g) : next.delete(g);
                      setTicked(next);
                    }}
                  />
                  <span class="data-name">
                    <b>{t.data.groups[g]}</b>
                    <small class="muted">{t.data.groupHelp[g]}</small>
                  </span>
                  <span class="data-count">{t.data.count(counts[g])}</span>
                </label>
              </li>
            ))}
          </ul>
          <button class="btn primary" disabled={!exportGroups.length} onClick={() => saveBackup(exportGroups)}>
            {exportGroups.length ? t.data.exportButton : t.data.exportNothing}
          </button>
        </section>

        <section class="card">
          <h2>{t.data.importTitle}</h2>
          {imp.step !== 'review' && (
            <>
              <p class="muted small">{t.data.importHelp}</p>
              <input
                ref={fileInput}
                type="file"
                accept=".json,application/json"
                class="visually-hidden"
                aria-label={t.data.chooseFile}
                onChange={e => {
                  const input = e.target as HTMLInputElement;
                  onFile(input.files?.[0]);
                  input.value = '';
                }}
              />
              <button class="btn" onClick={() => fileInput.current?.click()}>
                {t.data.chooseFile}
              </button>
            </>
          )}

          {imp.step === 'error' && (
            <div class="notice bad-notice" role="alert">
              <span>{imp.message}</span>
              {imp.questions && (
                <button
                  class="btn"
                  onClick={() => {
                    setPending(imp.questions!);
                    go('import');
                  }}
                >
                  {t.data.openAsQuiz}
                </button>
              )}
            </div>
          )}

          {imp.step === 'done' && (
            <div class="data-done" role="status">
              <p>
                <b>{t.data.imported}</b>
              </p>
              <ul class="small">
                {GROUPS.filter(g => imp.plan.summary[g]).map(g => {
                  const s = imp.plan.summary[g]!;
                  return <li key={g}>{t.data.summaryLine(t.data.groups[g], s.added, s.updated, s.removed)}</li>;
                })}
              </ul>
              {imp.newer && <p class="small muted">{t.data.newerFile}</p>}
            </div>
          )}

          {imp.step === 'review' && (
            <div class="data-review">
              {imp.file.exported && <p class="muted small">{t.data.fileFrom(fmtDate(imp.file.exported))}</p>}
              <h3>{t.data.pick}</h3>
              <ul class="data-groups">
                {GROUPS.filter(g => imp.file.groups[g]).map(g => {
                  const on = imp.ticked.has(g);
                  const mode = imp.modes[g] ?? 'merge';
                  return (
                    <li key={g} class={on ? '' : 'off'}>
                      <label class="check data-check">
                        <input
                          type="checkbox"
                          checked={on}
                          onChange={e => {
                            const next = new Set(imp.ticked);
                            (e.target as HTMLInputElement).checked ? next.add(g) : next.delete(g);
                            setImp({ ...imp, ticked: next });
                          }}
                        />
                        <span class="data-name">
                          <b>{t.data.groups[g]}</b>
                          <small class="muted">{t.data.groupHelp[g]}</small>
                        </span>
                        <span class="data-count">{t.data.count(imp.file.counts[g] ?? 0)}</span>
                      </label>
                      {on && (
                        <fieldset class="segmented data-mode">
                          <legend class="visually-hidden">{t.data.groups[g]}</legend>
                          <div class="seg">
                            {(['merge', 'replace'] as Mode[]).map(m => (
                              <label class={mode === m ? 'on' : ''} title={m === 'merge' ? t.data.mergeHelp : t.data.replaceHelp}>
                                <input type="radio" name={'mode-' + g} checked={mode === m} onChange={() => setImp({ ...imp, modes: { ...imp.modes, [g]: m } })} />
                                {m === 'merge' ? t.data.merge : t.data.replace}
                              </label>
                            ))}
                          </div>
                        </fieldset>
                      )}
                    </li>
                  );
                })}
              </ul>
              <p class="muted small">{t.data.mergeHelp}</p>
              {(() => {
                const rep = GROUPS.filter(g => imp.ticked.has(g) && imp.modes[g] === 'replace');
                return rep.length ? <p class="notice">{t.data.replaceWarn(groupNames(rep))}</p> : null;
              })()}
              <div class="row wrap">
                <button class="btn primary" disabled={!imp.ticked.size || busy} onClick={bringIn}>
                  {imp.ticked.size ? t.data.importButton : t.data.importNothing}
                </button>
                <button class="btn ghost" onClick={() => setImp({ step: 'idle' })}>
                  {t.data.cancel}
                </button>
              </div>
            </div>
          )}
        </section>

        {backups.length > 0 && (
          <section class="card">
            <h2>{t.data.backupsTitle}</h2>
            <p class="muted small">{t.data.backupsHelp}</p>
            <ul class="data-backups">
              {backups.map(b => (
                <li key={b.key}>
                  <span class="small">{t.data.backupLine(fmtDate(b.created), groupNames(GROUPS.filter(g => b.file.groups[g])))}</span>
                  <span class="row wrap">
                    <button
                      class="btn"
                      onClick={() => {
                        const r = readExportText(JSON.stringify(b.file));
                        if (r.kind === 'ok') {
                          review(r, 'backup');
                        } else setImp({ step: 'error', message: t.data.errors.failed });
                        scrollTo(0, 0);
                      }}
                    >
                      {t.data.restore}
                    </button>
                    <button class="btn ghost" onClick={() => downloadFile(exportFileName(new Date(b.created)), JSON.stringify(b.file, null, 1))}>
                      {t.data.download}
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section class="card">
          <h2>{t.data.resetTitle}</h2>
          <p class="muted small">{t.data.resetHelp}</p>
          <button class="btn danger-outline" onClick={() => setResetOpen(true)}>
            {t.data.resetButton}
          </button>
        </section>
      </main>

      <Dialog
        open={resetOpen}
        title={t.data.resetDialog}
        confirm={t.data.resetConfirm}
        danger
        confirmDisabled={word.trim().toUpperCase() !== t.data.resetWord || busy}
        onCancel={() => {
          setResetOpen(false);
          setWord('');
        }}
        onConfirm={reset}
      >
        <p>{t.data.resetBody}</p>
        <button class="btn" onClick={() => saveBackup(GROUPS.filter(g => counts[g] > 0))}>
          {t.data.resetExportFirst}
        </button>
        <label class="field reset-word">
          <span>{t.data.resetType(t.data.resetWord)}</span>
          <input
            value={word}
            autoComplete="off"
            autoCapitalize="characters"
            spellcheck={false}
            onInput={e => setWord((e.target as HTMLInputElement).value)}
            onKeyDown={e => e.key === 'Enter' && reset()}
          />
        </label>
      </Dialog>
    </>
  );
}
