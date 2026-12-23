// Aggregate calculators: #/aggregate lists them, #/aggregate/<exam> is one. Formulas and sources: src/lib/aggregate.ts.
import { useEffect, useState } from 'preact/hooks';
import {
  aggregate,
  type AggregateMarks,
  chosenRoute,
  entryPercent,
  type Formula,
  FORMULAS,
  formulaById,
  isConfirmed,
  type MarkEntry,
  type MarkKey,
  percentsFor,
  readMarks,
} from '../lib/aggregate';
import { getSetting, setSetting } from '../lib/db';
import { t } from '../strings';
import { Header } from '../ui';

const longDate = (iso: string) => new Date(iso + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

function Calculator({ f }: { f: Formula }) {
  // Shown only once the saved marks have loaded, so they can't overwrite what is being typed.
  const [m, setM] = useState<AggregateMarks | null>(null);
  useEffect(() => {
    getSetting<unknown>('aggregate', null).then(v => setM(readMarks(v)));
  }, []);
  if (!m) return null;

  const update = (next: AggregateMarks) => {
    setM(next);
    setSetting('aggregate', next);
  };
  const route = chosenRoute(f, m);
  const entry = (key: MarkKey): MarkEntry => (key === 'test' ? m.tests[f.id] ?? { got: '', of: String(f.testTotal ?? '') } : m.marks[key]) ?? { got: '', of: '' };
  const change = (key: MarkKey, e: Partial<MarkEntry>) => {
    const next = { ...entry(key), ...e };
    update(key === 'test' ? { ...m, tests: { ...m.tests, [f.id]: next } } : { ...m, marks: { ...m.marks, [key]: next } });
  };
  const label = (key: MarkKey) => (key === 'test' ? t.aggregate.tests[f.id] : t.aggregate.parts[key]);
  const percents = percentsFor(f, m);
  const total = aggregate(route, percents);

  return (
    <>
      <section class="card">
        {f.routes.length > 1 && (
          <fieldset class="segmented">
            <legend>{t.aggregate.routeLabel}</legend>
            <div class="seg">
              {f.routes.map(r => (
                <label key={r.id} class={r.id === route.id ? 'on' : ''}>
                  <input type="radio" name="route" checked={r.id === route.id} onChange={() => update({ ...m, routes: { ...m.routes, [f.id]: r.id } })} />
                  {t.aggregate.routes[`${f.id}/${r.id}`]}
                </label>
              ))}
            </div>
          </fieldset>
        )}
        {route.parts.map(({ key, weight }) => {
          const percentile = key === 'test' && f.percentile;
          const e = entry(key);
          const v = entryPercent(e, percentile);
          const problem = v === 'number' || v === 'over' ? v : null;
          const id = `problem-${key}`;
          const input = (name: 'got' | 'of', text: string) => (
            <label class="field inline">
              <span>{text}</span>
              <input
                inputMode="decimal"
                autocomplete="off"
                value={e[name]}
                aria-invalid={!!problem}
                aria-describedby={problem ? id : undefined}
                onInput={x => change(key, { [name]: (x.target as HTMLInputElement).value })}
              />
            </label>
          );
          return (
            <fieldset key={key} class="mark">
              <legend>
                {label(key)} <span class="muted small">{t.aggregate.weight(weight)}</span>
              </legend>
              <div class="mark-in">
                {input('got', percentile ? t.aggregate.percentile : t.aggregate.got)}
                {!percentile && input('of', t.aggregate.of)}
              </div>
              {problem && (
                <p class="problem small" id={id} role="alert">
                  {t.aggregate.problems[problem]}
                </p>
              )}
            </fieldset>
          );
        })}
        {t.aggregate.notes[f.id] && <p class="muted small">{t.aggregate.notes[f.id]}</p>}
      </section>

      <section class="card" aria-live="polite">
        <h2>{t.aggregate.result}</h2>
        {total === null ? (
          <p class="muted">{t.aggregate.missing}</p>
        ) : (
          <>
            <p class="big-score">
              {total.toFixed(2)}
              <small>%</small>
            </p>
            <table class="blueprint">
              <thead>
                <tr>
                  <th>{t.aggregate.tablePart}</th>
                  <th>{t.aggregate.tableYou}</th>
                  <th>{t.aggregate.tableGives}</th>
                </tr>
              </thead>
              <tbody>
                {route.parts.map(({ key, weight }) => (
                  <tr key={key}>
                    <td>{label(key)}</td>
                    <td>{percents[key]!.toFixed(1)}%</td>
                    <td class="nowrap">
                      {((percents[key]! * weight) / 100).toFixed(2)} <span class="muted small">/ {weight}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </section>
      <p class="muted small">
        {t.aggregate.sourceLine}{' '}
        <a href={f.source} target="_blank" rel="noopener noreferrer">
          {f.sourceName}
        </a>
        . {t.aggregate.checked(longDate(f.checked))} {t.aggregate.honest}
      </p>
    </>
  );
}

export function Aggregate({ id }: { id?: string }) {
  const f = formulaById(id);
  const title = f ? t.aggregate.pageTitle(t.aggregate.names[f.id]) : t.aggregate.title;
  useEffect(() => {
    const before = document.title;
    document.title = `${title} · ${t.appName}`;
    return () => {
      document.title = before;
    };
  }, [title]);

  return (
    <>
      <Header />
      <main class="page narrow">
        <a class="back" href={f ? '#/aggregate' : '#/'}>
          {f ? t.aggregate.back : t.common.backToQuizzes}
        </a>
        <h1>{title}</h1>
        {!f ? (
          <>
            <p class="muted">{t.aggregate.intro}</p>
            <ul class="calc-list">
              {FORMULAS.map(x => (
                <li key={x.id}>
                  <a class="btn full" href={'#/aggregate/' + x.id}>
                    {t.aggregate.names[x.id]}
                    {!isConfirmed(x) && <span class="muted small">{t.aggregate.notYet}</span>}
                  </a>
                </li>
              ))}
            </ul>
          </>
        ) : isConfirmed(f) ? (
          <Calculator f={f} />
        ) : (
          <section class="card">
            <h2>{t.aggregate.notYet}</h2>
            <p>{t.aggregate.unconfirmed}</p>
            <a class="btn" href={f.source} target="_blank" rel="noopener noreferrer">
              {t.aggregate.unconfirmedGo}
            </a>
          </section>
        )}
      </main>
    </>
  );
}
